import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { authenticate } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { type DocumentItem, toDocumentDto } from "../domain/documents.js";
import { assertCanAccessTrip, getTrip } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const getTripId = (event: APIGatewayProxyEventV2) => {
  const tripId = event.pathParameters?.tripId;

  if (!tripId) {
    throw new HttpError(400, "Path parameter tripId is required");
  }

  return tripId;
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const tripId = getTripId(event);
    const trip = await getTrip(tripId);

    assertCanAccessTrip(user, trip);

    const result = await dynamo.send(
      new QueryCommand({
        TableName: config.tableName,
        KeyConditionExpression: "PK = :tripPk AND begins_with(SK, :documentPrefix)",
        ExpressionAttributeValues: {
          ":tripPk": `TRIP#${tripId}`,
          ":documentPrefix": "DOC#"
        }
      })
    );

    const documents = (result.Items ?? []) as DocumentItem[];

    return ok({ documents: documents.map(toDocumentDto) }, requestId);
  } catch (error) {
    return errorResponse(error, requestId);
  }
};
