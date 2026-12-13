import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { z } from "zod";
import { authenticate } from "../auth/cognitoAuth.js";
import { dynamo } from "../data/dynamo.js";
import { getDocument } from "../domain/documents.js";
import { travelDetailsSchemas, travelDocumentTypeSchema } from "../domain/travelDetails.js";
import { assertCanManageTripDocuments, getTrip, toTripDto, type Trip } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const requestSchema = z.object({
  documentType: travelDocumentTypeSchema,
  fields: z.unknown()
}).strict();

const parseJsonBody = (body?: string) => {
  if (!body) throw new HttpError(400, "Request body is required");
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
};

const getPathParam = (event: APIGatewayProxyEventV2, name: string) => {
  const value = event.pathParameters?.[name];
  if (!value) throw new HttpError(400, `Path parameter ${name} is required`);
  return value;
};

const hasFields = (fields: Record<string, unknown>) => Object.values(fields).some(
  (value) => (typeof value === "string" && value.trim().length > 0)
    || (Array.isArray(value) && value.length > 0)
);

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const tripId = getPathParam(event, "tripId");
    const documentId = getPathParam(event, "documentId");
    const trip = await getTrip(tripId);
    assertCanManageTripDocuments(user, trip);

    const parsedRequest = requestSchema.safeParse(parseJsonBody(event.body));
    if (!parsedRequest.success) {
      throw new HttpError(400, "Extracted travel details are invalid", parsedRequest.error.flatten());
    }
    const request = parsedRequest.data;
    const document = await getDocument(tripId, documentId);
    if (document.status !== "AVAILABLE" || document.documentType !== request.documentType) {
      throw new HttpError(409, "The document must be available and match the selected travel service");
    }

    const fieldsResult = travelDetailsSchemas[request.documentType].safeParse(request.fields);
    if (!fieldsResult.success) {
      throw new HttpError(400, "Extracted travel details are invalid", fieldsResult.error.flatten());
    }
    const fields = Object.fromEntries(
      Object.entries(fieldsResult.data).filter(([, value]) =>
        (typeof value === "string" && value.trim().length > 0)
        || (Array.isArray(value) && value.length > 0)
      )
    );

    if (!hasFields(fields)) {
      throw new HttpError(400, "No travel details were recognized");
    }

    const now = new Date().toISOString();
    const attributes = Object.fromEntries(
      Object.entries(fields).map(([field, value], index) => [`#field${index}`, value])
    );
    const values = Object.fromEntries(
      Object.entries(fields).map(([, value], index) => [`:value${index}`, value])
    );
    const fieldNames = Object.keys(fields);
    const expression = [
      ...fieldNames.map((_, index) => `#field${index} = :value${index}`),
      "updatedAt = :updatedAt"
    ].join(", ");

    const result = await dynamo.send(new UpdateCommand({
      TableName: config.tableName,
      Key: { PK: trip.PK, SK: "META" },
      UpdateExpression: `SET ${expression}`,
      ConditionExpression: "attribute_exists(PK) AND #entityType = :tripEntity",
      ExpressionAttributeNames: { ...attributes, "#entityType": "entityType" },
      ExpressionAttributeValues: { ...values, ":updatedAt": now, ":tripEntity": "Trip" },
      ReturnValues: "ALL_NEW"
    }));

    if (!result.Attributes) throw new HttpError(404, "Trip not found");
    return ok({ trip: toTripDto(result.Attributes as Trip) }, requestId);
  } catch (error) {
    return errorResponse(error, requestId);
  }
};
