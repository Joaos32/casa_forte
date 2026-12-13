import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { ListUsersInGroupCommand } from "@aws-sdk/client-cognito-identity-provider";
import { authenticate, hasRole } from "../auth/cognitoAuth.js";
import { cognito } from "../data/cognito.js";
import { decodeCognitoUserCursor, encodeCognitoUserCursor, parseUserListQuery } from "../domain/userListing.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const getAttribute = (
  attributes: Array<{ Name?: string; Value?: string }> | undefined,
  name: string
) => attributes?.find((attribute) => attribute.Name === name)?.Value;

const getRequestParameters = (event: APIGatewayProxyEventV2) => {
  if (event.rawQueryString) {
    return new URLSearchParams(event.rawQueryString);
  }

  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(event.queryStringParameters ?? {})) {
    if (value !== undefined && value !== null) parameters.append(key, value);
  }
  return parameters;
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const actor = await authenticate(event.headers);

    if (!hasRole(actor, "ADMIN")) {
      throw new HttpError(403, "Only administrators can list users");
    }

    const query = parseUserListQuery(getRequestParameters(event));
    const result = await cognito.send(
      new ListUsersInGroupCommand({
        UserPoolId: config.userPoolId,
        GroupName: query.role,
        Limit: query.limit,
        NextToken: decodeCognitoUserCursor(query.nextToken, query.role)
      })
    );

    const users = (result.Users ?? []).flatMap((user) => {
      const userId = getAttribute(user.Attributes, "sub");
      if (!userId) return [];

      return [{
        userId,
        clientId: userId,
        username: getAttribute(user.Attributes, "name") ?? user.Username ?? userId,
        email: getAttribute(user.Attributes, "email") ?? "",
        role: query.role,
        mode: query.role.toLowerCase(),
        active: user.Enabled ?? true,
        passwordSetupRequired: query.role === "CLIENT" && user.UserStatus === "FORCE_CHANGE_PASSWORD",
        createdAt: user.UserCreateDate?.toISOString() ?? ""
      }];
    });

    return ok(
      {
        users,
        nextToken: result.NextToken
          ? encodeCognitoUserCursor(query.role, result.NextToken)
          : undefined
      },
      requestId
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return errorResponse(error, requestId);
    }

    return errorResponse(error, requestId);
  }
};
