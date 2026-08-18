import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { authenticate } from "../auth/cognitoAuth.js";
import { getFlightStatusFromFlightAware } from "../integrations/flightAware.js";
import { getSecretString } from "../integrations/secrets.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const flightNumberPattern = /^[A-Z0-9]{2,8}[0-9]{1,5}[A-Z]?$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const getFlightNumber = (event: APIGatewayProxyEventV2) => {
  const flightNumber = event.pathParameters?.flightNumber?.trim().toUpperCase();

  if (!flightNumber || !flightNumberPattern.test(flightNumber)) {
    throw new HttpError(400, "Flight number is invalid");
  }

  return flightNumber;
};

const getOperationalDate = (event: APIGatewayProxyEventV2) => {
  const date = event.queryStringParameters?.date?.trim();

  if (!date) {
    return undefined;
  }

  if (!datePattern.test(date)) {
    throw new HttpError(400, "Query parameter date must use YYYY-MM-DD format");
  }

  return date;
};

let cachedFlightAwareApiKey: string | undefined;

const getFlightAwareApiKey = async () => {
  if (config.flightAwareApiKey) {
    return config.flightAwareApiKey;
  }

  if (!config.flightAwareApiKeySecretId) {
    throw new HttpError(503, "Flight provider is not configured");
  }

  cachedFlightAwareApiKey ??= await getSecretString(config.flightAwareApiKeySecretId);

  return cachedFlightAwareApiKey;
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    await authenticate(event.headers);

    const flightNumber = getFlightNumber(event);
    const date = getOperationalDate(event);
    const apiKey = await getFlightAwareApiKey();
    const flight = await getFlightStatusFromFlightAware({
      apiKey,
      baseUrl: config.flightAwareBaseUrl,
      flightNumber,
      date
    });

    return ok({ flight }, requestId);
  } catch (error) {
    return errorResponse(error, requestId);
  }
};
