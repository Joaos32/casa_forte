import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { ulid } from "ulid";
import { z } from "zod";
import { authenticate, hasRole } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { s3 } from "../data/s3.js";
import { getDocument, toDocumentDto } from "../domain/documents.js";
import { assertCanManageTripDocuments, getTrip } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const maxPdfSizeBytes = 25 * 1024 * 1024;
const updateDocumentStatusSchema = z.object({
  status: z.enum(["AVAILABLE", "ARCHIVED"])
});

const getPathParam = (event: APIGatewayProxyEventV2, name: string) => {
  const value = event.pathParameters?.[name];

  if (!value) {
    throw new HttpError(400, `Path parameter ${name} is required`);
  }

  return value;
};

const parseJsonBody = (body?: string) => {
  if (!body) {
    throw new HttpError(400, "Request body is required");
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
};

const validateUploadedPdf = async (bucket: string, key: string) => {
  const metadata = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));

  if (
    !Number.isSafeInteger(metadata.ContentLength) ||
    !metadata.ContentLength ||
    metadata.ContentLength > maxPdfSizeBytes
  ) {
    throw new HttpError(409, "Uploaded document has an invalid size");
  }

  if (metadata.ContentType !== "application/pdf") {
    throw new HttpError(409, "Uploaded document must be a PDF");
  }

  const firstBytes = await s3.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: "bytes=0-4"
    })
  );

  if (!firstBytes.Body) {
    throw new HttpError(409, "Uploaded document could not be read");
  }

  const signature = Buffer.from(await firstBytes.Body.transformToByteArray()).toString("ascii");

  if (!signature.startsWith("%PDF-")) {
    throw new HttpError(409, "Uploaded document is not a valid PDF");
  }

  return metadata.ContentLength;
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const tripId = getPathParam(event, "tripId");
    const documentId = getPathParam(event, "documentId");
    const payload = updateDocumentStatusSchema.parse(parseJsonBody(event.body));
    const trip = await getTrip(tripId);

    assertCanManageTripDocuments(user, trip);

    if (payload.status === "AVAILABLE" && config.requireDocumentReview && !hasRole(user, "ADMIN")) {
      throw new HttpError(403, "Only administrators can approve documents while review is required");
    }

    if (payload.status === "ARCHIVED" && !hasRole(user, "ADMIN")) {
      throw new HttpError(403, "Only administrators can archive documents");
    }

    const document = await getDocument(tripId, documentId);
    const sizeBytes = payload.status === "AVAILABLE"
      ? await validateUploadedPdf(document.s3Bucket, document.s3Key)
      : document.sizeBytes;
    const now = new Date().toISOString();
    await dynamo.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: config.tableName,
              Key: {
                PK: document.PK,
                SK: document.SK
              },
              UpdateExpression: "SET #status = :status, sizeBytes = :sizeBytes, updatedAt = :updatedAt",
              ConditionExpression: "attribute_exists(PK) AND attribute_exists(SK)",
              ExpressionAttributeNames: {
                "#status": "status"
              },
              ExpressionAttributeValues: {
                ":status": payload.status,
                ":sizeBytes": sizeBytes,
                ":updatedAt": now
              }
            }
          },
          {
            Put: {
              TableName: config.tableName,
              Item: {
                PK: `AUDIT#${now.slice(0, 7)}`,
                SK: `TS#${now}#${ulid()}`,
                entityType: "AuditLog",
                actorUserId: user.userId,
                actorRoles: user.roles,
                action: payload.status === "AVAILABLE" ? "DOCUMENT_APPROVED" : "DOCUMENT_ARCHIVED",
                resourcePk: document.PK,
                resourceSk: document.SK,
                requestId,
                sourceIp: event.requestContext.http.sourceIp,
                createdAt: now
              }
            }
          }
        ]
      })
    );

    const updatedDocument = {
      ...document,
      status: payload.status,
      sizeBytes,
      updatedAt: now
    };

    return ok({ document: toDocumentDto(updatedDocument as typeof document) }, requestId);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(new HttpError(400, "Invalid request payload", error.flatten()), requestId);
    }

    if (typeof error === "object" && error !== null && "name" in error && error.name === "NotFound") {
      return errorResponse(new HttpError(404, "Uploaded document not found in storage"), requestId);
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "name" in error &&
      error.name === "TransactionCanceledException"
    ) {
      return errorResponse(new HttpError(409, "Document changed while updating its status"), requestId);
    }

    return errorResponse(error, requestId);
  }
};
