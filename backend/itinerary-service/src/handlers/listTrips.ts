import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { z } from "zod";
import { authenticate, hasRole } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { toTripDto, type Trip } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

const queryClientTrips = async (userId: string, limit: number): Promise<Trip[]> => {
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
      Limit: limit
    })
  );

  return (result.Items ?? []) as Trip[];
};

const querySellerTrips = async (userId: string, limit: number): Promise<Trip[]> => {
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
      Limit: limit
    })
  );

  return (result.Items ?? []) as Trip[];
};

const scanAdminTrips = async (limit: number): Promise<Trip[]> => {
  const result = await dynamo.send(
    new ScanCommand({
      TableName: config.tableName,
      FilterExpression: "entityType = :tripEntity AND SK = :meta",
      ExpressionAttributeValues: {
        ":tripEntity": "Trip",
        ":meta": "META"
      },
      Limit: limit
    })
  );

  return (result.Items ?? []) as Trip[];
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const query = querySchema.parse(event.queryStringParameters ?? {});

    if (hasRole(user, "ADMIN")) {
      const trips = await scanAdminTrips(query.limit);
      return ok({ trips: trips.map(toTripDto) }, requestId);
    }

    if (hasRole(user, "SELLER")) {
      const trips = await querySellerTrips(user.userId, query.limit);
      return ok({ trips: trips.map(toTripDto) }, requestId);
    }

    if (hasRole(user, "CLIENT")) {
      const trips = await queryClientTrips(user.userId, query.limit);
      return ok({ trips: trips.map(toTripDto) }, requestId);
    }

    throw new HttpError(403, "User does not have a supported role");
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(new HttpError(400, "Invalid query parameters", error.flatten()), requestId);
    }

    return errorResponse(error, requestId);
  }
};
