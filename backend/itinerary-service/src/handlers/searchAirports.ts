import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { getAirportsFromSkyscanner } from "../integrations/skyscanner.js";
import { getSecretString } from "../integrations/secrets.js";
import { authenticate } from "../auth/cognitoAuth.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const localePattern = /^[a-z]{2}-[A-Z]{2}$/;
const maxLimit = 50;

let cachedSkyscannerApiKey: string | undefined;

const getSkyscannerApiKey = async () => {
  if (config.skyscannerApiKey) {
    return config.skyscannerApiKey;
  }

  if (!config.skyscannerApiKeySecretId) {
    throw new HttpError(503, "Flight search provider is not configured");
  }

  cachedSkyscannerApiKey ??= await getSecretString(config.skyscannerApiKeySecretId);
  return cachedSkyscannerApiKey;
};

const getSearchQuery = (event: APIGatewayProxyEventV2) => {
  const query = event.queryStringParameters?.query?.trim();

  if (!query || query.length < 2) {
    throw new HttpError(400, "Airport search query is required");
  }

  return query;
};

const getLocale = (event: APIGatewayProxyEventV2) => {
  const locale = event.queryStringParameters?.locale?.trim() ?? "pt-BR";

  if (!localePattern.test(locale)) {
    throw new HttpError(400, "Locale is invalid");
  }

  return locale;
};

const getLimit = (event: APIGatewayProxyEventV2) => {
  const rawLimit = event.queryStringParameters?.limit;

  if (!rawLimit) {
    return 20;
  }

  const limit = Number(rawLimit);

  if (!Number.isInteger(limit) || limit < 1) {
    throw new HttpError(400, "Limit is invalid");
  }

  return Math.min(limit, maxLimit);
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    await authenticate(event.headers);

    const apiKey = await getSkyscannerApiKey();
    const airports = await getAirportsFromSkyscanner({
      apiKey,
      baseUrl: config.skyscannerBaseUrl,
      locale: getLocale(event),
      query: getSearchQuery(event),
      limit: getLimit(event)
    });

    return ok({ airports }, requestId);
  } catch (error) {
    return errorResponse(error, requestId);
  }
};
