import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { activateCognitoClient, enforceActivationRateLimit } from "../services/cognitoClientActivation.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

export const handler = async (event: APIGatewayProxyEventV2) => {
  try {
    await enforceActivationRateLimit(event.requestContext.http.sourceIp);
    if (!event.body || event.body.length > 4096) throw new HttpError(400, "Dados de ativação inválidos.");
    let input: unknown;
    try { input = JSON.parse(event.body); } catch { throw new HttpError(400, "Dados de ativação inválidos."); }
    return ok(await activateCognitoClient(input), event.requestContext.requestId);
  } catch (error) {
    return errorResponse(error, event.requestContext.requestId);
  }
};
