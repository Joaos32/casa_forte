import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { z } from "zod";
import { authenticate, hasRole } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { toTripDto, type Trip } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  nextToken: z.string().min(1).max(4096).optional()
});

type CursorScope = "ADMIN" | "SELLER" | "CLIENT";
type DynamoKey = Record<string, unknown>;

const decodeCursor = (token: string | undefined, userId: string, scope: CursorScope) => {
  if (!token) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as {
      userId?: unknown;
      scope?: unknown;
      key?: unknown;
    };

    if (
      parsed.userId !== userId ||
      parsed.scope !== scope ||
      typeof parsed.key !== "object" ||
      parsed.key === null ||
      Array.isArray(parsed.key)
    ) {
      throw new Error("Invalid cursor scope");
    }

    const key = parsed.key as DynamoKey;

    if (typeof key.PK !== "string" || typeof key.SK !== "string") {
      throw new Error("Invalid cursor key");
    }

    if (
      scope === "CLIENT" &&
      (key.GSI1PK !== `USER#${userId}` ||
        typeof key.GSI1SK !== "string" ||
        !key.GSI1SK.startsWith("TRIP#"))
    ) {
      throw new Error("Invalid client cursor partition");
    }

    if (
      scope === "SELLER" &&
      (key.GSI2PK !== `SELLER#${userId}` ||
        typeof key.GSI2SK !== "string" ||
        !key.GSI2SK.startsWith("TRIP#"))
    ) {
      throw new Error("Invalid seller cursor partition");
    }

    return key;
  } catch {
    throw new HttpError(400, "Invalid nextToken");
  }
};

const encodeCursor = (key: DynamoKey | undefined, userId: string, scope: CursorScope) =>
  key
    ? Buffer.from(JSON.stringify({ userId, scope, key }), "utf8").toString("base64url")
    : undefined;

const queryClientTrips = async (
  userId: string,
  limit: number,
  exclusiveStartKey?: DynamoKey
) => {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: config.tableName,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :userPk AND begins_with(GSI1SK, :tripPrefix)",
      FilterExpression: "entityType = :tripEntity",
      ExpressionAttributeValues: {
        ":userPk": `USER#${userId}`,
        ":tripPrefix": "TRIP#",
        ":tripEntity": "Trip"
      },
      Limit: limit,
      ExclusiveStartKey: exclusiveStartKey
    })
  );

  return { trips: (result.Items ?? []) as Trip[], lastEvaluatedKey: result.LastEvaluatedKey };
};

const querySellerTrips = async (userId: string, limit: number, exclusiveStartKey?: DynamoKey) => {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: config.tableName,
      IndexName: "GSI2",
      KeyConditionExpression: "GSI2PK = :sellerPk",
      FilterExpression: "entityType = :tripEntity",
      ExpressionAttributeValues: {
        ":sellerPk": `SELLER#${userId}`,
        ":tripEntity": "Trip"
      },
      Limit: limit,
      ExclusiveStartKey: exclusiveStartKey
    })
  );

  return { trips: (result.Items ?? []) as Trip[], lastEvaluatedKey: result.LastEvaluatedKey };
};

const scanAdminTrips = async (limit: number, exclusiveStartKey?: DynamoKey) => {
  const result = await dynamo.send(
    new ScanCommand({
      TableName: config.tableName,
      FilterExpression: "entityType = :tripEntity AND SK = :meta",
      ExpressionAttributeValues: {
        ":tripEntity": "Trip",
        ":meta": "META"
      },
      Limit: limit,
      ExclusiveStartKey: exclusiveStartKey
    })
  );

  return { trips: (result.Items ?? []) as Trip[], lastEvaluatedKey: result.LastEvaluatedKey };
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const query = querySchema.parse(event.queryStringParameters ?? {});

    if (hasRole(user, "ADMIN")) {
      const cursor = decodeCursor(query.nextToken, user.userId, "ADMIN");
      const result = await scanAdminTrips(query.limit, cursor);
      return ok(
        {
          trips: result.trips.map(toTripDto),
          nextToken: encodeCursor(result.lastEvaluatedKey, user.userId, "ADMIN")
        },
        requestId
      );
    }

    if (hasRole(user, "SELLER")) {
      const cursor = decodeCursor(query.nextToken, user.userId, "SELLER");
      const result = await querySellerTrips(user.userId, query.limit, cursor);
      return ok(
        {
          trips: result.trips.map(toTripDto),
          nextToken: encodeCursor(result.lastEvaluatedKey, user.userId, "SELLER")
        },
        requestId
      );
    }

    if (hasRole(user, "CLIENT")) {
      const cursor = decodeCursor(query.nextToken, user.userId, "CLIENT");
      const result = await queryClientTrips(user.userId, query.limit, cursor);
      return ok(
        {
          trips: result.trips.map(toTripDto),
          nextToken: encodeCursor(result.lastEvaluatedKey, user.userId, "CLIENT")
        },
        requestId
      );
    }

    throw new HttpError(403, "User does not have a supported role");
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(new HttpError(400, "Invalid query parameters", error.flatten()), requestId);
    }

    return errorResponse(error, requestId);
  }
};
