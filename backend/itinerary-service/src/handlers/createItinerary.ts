import type { APIGatewayProxyEventV2 } from "aws-lambda";
import {
  BatchGetCommand,
  TransactWriteCommand,
  type BatchGetCommandInput
} from "@aws-sdk/lib-dynamodb";
import { ulid } from "ulid";
import { z } from "zod";
import { authenticate, hasRole, type AuthenticatedUser } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import {
  assertTripAllowsChanges,
  buildTripMutationCondition,
  getTrip,
  type Trip
} from "../domain/trips.js";
import { config } from "../shared/config.js";
import { created, errorResponse, HttpError } from "../shared/http.js";

const locationSchema = z.object({
  name: z.string().min(1).max(160),
  address: z.string().max(300).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  placeId: z.string().max(160).optional()
});

const activitySchema = z.object({
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  title: z.string().min(1).max(160),
  type: z.enum([
    "FLIGHT",
    "HOTEL",
    "TRANSFER",
    "TOUR",
    "RESTAURANT",
    "FREE_TIME",
    "DOCUMENT",
    "OTHER"
  ]),
  location: locationSchema.optional(),
  notes: z.string().max(1200).optional()
});

const createItinerarySchema = z.object({
  title: z.string().min(3).max(120),
  days: z.array(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      summary: z.string().max(500).optional(),
      activities: z.array(activitySchema).min(1).max(30)
    })
  ).min(1).max(45),
  documentIds: z.array(z.string().min(3).max(80)).max(25).default([]).refine(
    (documentIds) => new Set(documentIds).size === documentIds.length,
    "documentIds must be unique"
  )
});

const maxDocumentBatchGetAttempts = 3;

type DocumentItem = {
  PK: string;
  SK: string;
  entityType: "Document";
  documentId: string;
  fileName: string;
  s3Bucket: string;
  s3Key: string;
  contentType: string;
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

const getTripId = (event: APIGatewayProxyEventV2) => {
  const tripId = event.pathParameters?.tripId;

  if (!tripId) {
    throw new HttpError(400, "Path parameter tripId is required");
  }

  return tripId;
};

const assertCanCreateItinerary = (user: AuthenticatedUser, trip: Trip) => {
  if (hasRole(user, "ADMIN")) {
    return;
  }

  if (hasRole(user, "SELLER") && trip.sellerId === user.userId) {
    return;
  }

  if (hasRole(user, "CLIENT") && trip.clientId === user.userId) {
    return;
  }

  throw new HttpError(403, "User is not allowed to create itinerary for this trip");
};

const getDocuments = async (tripId: string, documentIds: string[]): Promise<DocumentItem[]> => {
  if (documentIds.length === 0) {
    return [];
  }

  let requestItems: NonNullable<BatchGetCommandInput["RequestItems"]> = {
    [config.tableName]: {
      Keys: documentIds.map((documentId) => ({
        PK: `TRIP#${tripId}`,
        SK: `DOC#${documentId}`
      }))
    }
  };
  const documents: DocumentItem[] = [];

  for (let attempt = 1; attempt <= maxDocumentBatchGetAttempts; attempt += 1) {
    const result = await dynamo.send(
      new BatchGetCommand({
        RequestItems: requestItems
      })
    );

    documents.push(...((result.Responses?.[config.tableName] ?? []) as DocumentItem[]));

    const unprocessedKeys = result.UnprocessedKeys?.[config.tableName]?.Keys;
    if (!unprocessedKeys || unprocessedKeys.length === 0) {
      break;
    }

    if (attempt === maxDocumentBatchGetAttempts) {
      throw new HttpError(503, "Could not load all documents; please retry");
    }

    requestItems = {
      [config.tableName]: {
        Keys: unprocessedKeys
      }
    };
  }

  const foundIds = new Set(documents.map((document) => document.documentId));
  const missingIds = documentIds.filter((documentId) => !foundIds.has(documentId));

  if (missingIds.length > 0) {
    throw new HttpError(400, "Some documents do not belong to this trip", { missingIds });
  }

  return documents;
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
    const payload = createItinerarySchema.parse(parseJsonBody(event.body));
    const trip = await getTrip(tripId);

    assertCanCreateItinerary(user, trip);
    assertTripAllowsChanges(trip);

    const documents = await getDocuments(tripId, payload.documentIds);
    const tripUpdateCondition = buildTripMutationCondition(trip);
    const now = new Date().toISOString();
    const itineraryId = ulid();
    const itineraryKey = {
      PK: `TRIP#${tripId}`,
      SK: `ITINERARY#${itineraryId}`
    };

    const itinerary = {
      ...itineraryKey,
      entityType: "Itinerary",
      itineraryId,
      tripId,
      title: payload.title,
      days: payload.days,
      documentRefs: documents.map((document) => ({
        documentId: document.documentId,
        fileName: document.fileName,
        s3Bucket: document.s3Bucket,
        s3Key: document.s3Key,
        contentType: document.contentType
      })),
      createdByUserId: user.userId,
      createdByRoles: user.roles,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
      GSI1PK: `USER#${user.userId}`,
      GSI1SK: `ITINERARY#${now}#${itineraryId}`
    };

    await dynamo.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: config.tableName,
              Item: itinerary,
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
              UpdateExpression: "SET updatedAt = :now, lastItineraryId = :itineraryId",
              ConditionExpression: tripUpdateCondition.conditionExpression,
              ExpressionAttributeNames: tripUpdateCondition.expressionAttributeNames,
              ExpressionAttributeValues: {
                ":now": now,
                ":itineraryId": itineraryId,
                ...tripUpdateCondition.expressionAttributeValues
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
                action: "ITINERARY_CREATED",
                resourcePk: itineraryKey.PK,
                resourceSk: itineraryKey.SK,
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
        itineraryId,
        tripId,
        title: itinerary.title,
        status: itinerary.status,
        documentRefs: itinerary.documentRefs,
        createdAt: now
      },
      requestId
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(new HttpError(400, "Invalid request payload", error.flatten()), requestId);
    }

    if (isTransactionCanceledError(error)) {
      return errorResponse(
        new HttpError(409, "Trip changed while creating itinerary; please retry"),
        requestId
      );
    }

    return errorResponse(error, requestId);
  }
};
