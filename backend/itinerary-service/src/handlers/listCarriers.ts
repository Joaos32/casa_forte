import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { getCarriersFromSkyscanner } from "../integrations/skyscanner.js";
import { getSecretString } from "../integrations/secrets.js";
import { authenticate } from "../auth/cognitoAuth.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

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

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    await authenticate(event.headers);

    const apiKey = await getSkyscannerApiKey();
    const carriers = await getCarriersFromSkyscanner({
      apiKey,
      baseUrl: config.skyscannerBaseUrl
    });

    return ok({ carriers }, requestId);
  } catch (error) {
    return errorResponse(error, requestId);
  }
};
