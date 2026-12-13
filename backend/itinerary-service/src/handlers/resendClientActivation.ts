import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { authenticate, hasRole } from "../auth/cognitoAuth.js";
import { resendCognitoClientActivation } from "../services/cognitoClientActivation.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

export const handler = async (event: APIGatewayProxyEventV2) => {
  try {
    const actor = await authenticate(event.headers);
    if (!hasRole(actor, "ADMIN")) throw new HttpError(403, "Somente administradores podem reenviar convites.");
    const userId = event.pathParameters?.userId;
    if (!userId) throw new HttpError(400, "Cliente inválido.");
    return ok(await resendCognitoClientActivation(userId), event.requestContext.requestId);
  } catch (error) {
    return errorResponse(error, event.requestContext.requestId);
  }
};
