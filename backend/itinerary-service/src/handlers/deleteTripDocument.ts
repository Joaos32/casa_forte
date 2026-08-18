import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { DeleteCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { ulid } from "ulid";
import { authenticate } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { s3 } from "../data/s3.js";
import { getDocument } from "../domain/documents.js";
import { assertCanManageTripDocuments, getTrip } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const getPathParam = (event: APIGatewayProxyEventV2, name: string) => {
  const value = event.pathParameters?.[name];

  if (!value) {
    throw new HttpError(400, `Path parameter ${name} is required`);
  }

  return value;
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const tripId = getPathParam(event, "tripId");
    const documentId = getPathParam(event, "documentId");
    const trip = await getTrip(tripId);

    assertCanManageTripDocuments(user, trip);

    const document = await getDocument(tripId, documentId);
    const now = new Date().toISOString();

    await dynamo.send(
      new DeleteCommand({
        TableName: config.tableName,
        Key: {
          PK: `TRIP#${tripId}`,
          SK: `DOC#${documentId}`
        },
        ConditionExpression: "attribute_exists(PK) AND attribute_exists(SK)"
      })
    );

    await dynamo.send(
      new PutCommand({
        TableName: config.tableName,
        Item: {
          PK: `AUDIT#${now.slice(0, 7)}`,
          SK: `TS#${now}#${ulid()}`,
          entityType: "AuditLog",
          actorUserId: user.userId,
          actorRoles: user.roles,
          action: "DOCUMENT_DELETED",
          resourcePk: document.PK,
          resourceSk: document.SK,
          requestId,
          sourceIp: event.requestContext.http.sourceIp,
          createdAt: now
        }
      })
    );

    await s3.send(
      new DeleteObjectCommand({
        Bucket: config.documentsBucketName,
        Key: document.s3Key
      })
    );

    return ok({ documentId }, requestId);
  } catch (error) {
    return errorResponse(error, requestId);
  }
};
