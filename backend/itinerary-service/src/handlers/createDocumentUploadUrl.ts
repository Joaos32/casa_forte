import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { ulid } from "ulid";
import { z } from "zod";
import { authenticate } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { resolveDestinationImage } from "../domain/destinationImages.js";
import { s3 } from "../data/s3.js";
import { buildDocumentS3Key, toDocumentDto, toSafePdfFileName } from "../domain/documents.js";
import {
  assertCanManageTripDocuments,
  assertTripAllowsDocumentUpload,
  buildTripMutationCondition,
  getTrip
} from "../domain/trips.js";
import { config } from "../shared/config.js";
import { created, errorResponse, HttpError } from "../shared/http.js";

const uploadUrlTtlSeconds = 10 * 60;
const maxPdfSizeBytes = 25 * 1024 * 1024;

const createDocumentUploadUrlSchema = z.object({
  fileName: z.string().min(1).max(180),
  documentType: z.enum(["FLIGHT", "HOTEL", "TRANSFER", "INSURANCE", "ITINERARY", "CRUISE", "TICKET", "OTHER"]).default("OTHER"),
  contentType: z.literal("application/pdf"),
  sizeBytes: z.number().int().min(1).max(maxPdfSizeBytes)
});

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

const getTripId = (event: APIGatewayProxyEventV2) => {
  const tripId = event.pathParameters?.tripId;

  if (!tripId) {
    throw new HttpError(400, "Path parameter tripId is required");
  }

  return tripId;
};

const isTransactionCanceledError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  error.name === "TransactionCanceledException";

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const tripId = getTripId(event);
    const payload = createDocumentUploadUrlSchema.parse(parseJsonBody(event.body));
    const trip = await getTrip(tripId);

    assertCanManageTripDocuments(user, trip);
    assertTripAllowsDocumentUpload(trip);

    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + uploadUrlTtlSeconds * 1000).toISOString();
    const documentId = ulid();
    const fileName = toSafePdfFileName(payload.fileName);
    const s3Key = buildDocumentS3Key(tripId, documentId);
    const tripUpdateCondition = buildTripMutationCondition(trip);
    const destinationImage = resolveDestinationImage(trip);
    const tripUpdateAssignments = ["updatedAt = :now", "lastDocumentId = :documentId"];
    const tripUpdateValues: Record<string, unknown> = {
      ":now": now,
      ":documentId": documentId,
      ...tripUpdateCondition.expressionAttributeValues
    };

    if (destinationImage) {
      tripUpdateAssignments.push(
        "destinationImageKey = if_not_exists(destinationImageKey, :destinationImageKey)"
      );
      tripUpdateValues[":destinationImageKey"] = destinationImage.key;

      if (destinationImage.imageUrl) {
        tripUpdateAssignments.push("imageUrl = if_not_exists(imageUrl, :imageUrl)");
        tripUpdateValues[":imageUrl"] = destinationImage.imageUrl;
      }
    }

    const document = {
      PK: `TRIP#${tripId}`,
      SK: `DOC#${documentId}`,
      entityType: "Document" as const,
      documentId,
      tripId,
      fileName,
      documentType: payload.documentType,
      s3Bucket: config.documentsBucketName,
      s3Key,
      contentType: payload.contentType,
      sizeBytes: payload.sizeBytes,
      status: "PENDING_UPLOAD" as const,
      createdByUserId: user.userId,
      createdAt: now,
      updatedAt: now,
      GSI1PK: `USER#${trip.clientId}`,
      GSI1SK: `DOCUMENT#${now}#${documentId}`,
      ...(trip.sellerId
        ? {
            GSI2PK: `SELLER#${trip.sellerId}`,
            GSI2SK: `DOCUMENT#${now}#${documentId}`
          }
        : {})
    };

    const upload = await createPresignedPost(s3, {
      Bucket: config.documentsBucketName,
      Key: s3Key,
      Expires: uploadUrlTtlSeconds,
      Fields: {
        "Content-Type": payload.contentType
      },
      Conditions: [
        ["content-length-range", 1, maxPdfSizeBytes],
        ["eq", "$Content-Type", payload.contentType]
      ]
    });

    await dynamo.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: config.tableName,
              Item: document,
              ConditionExpression: "attribute_not_exists(PK) AND attribute_not_exists(SK)"
            }
          },
          {
            Update: {
              TableName: config.tableName,
              Key: {
                PK: `TRIP#${tripId}`,
                SK: "META"
              },
              UpdateExpression: `SET ${tripUpdateAssignments.join(", ")}`,
              ConditionExpression: tripUpdateCondition.conditionExpression,
              ExpressionAttributeNames: tripUpdateCondition.expressionAttributeNames,
              ExpressionAttributeValues: tripUpdateValues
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
                action: "DOCUMENT_UPLOAD_URL_CREATED",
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

    return created(
      {
        document: toDocumentDto(document),
        upload: {
          method: "POST",
          url: upload.url,
          expiresAt,
          fields: upload.fields
        }
      },
      requestId
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(new HttpError(400, "Invalid request payload", error.flatten()), requestId);
    }

    if (isTransactionCanceledError(error)) {
      return errorResponse(
        new HttpError(409, "Trip changed while creating document upload URL; please retry"),
        requestId
      );
    }

    return errorResponse(error, requestId);
  }
};
