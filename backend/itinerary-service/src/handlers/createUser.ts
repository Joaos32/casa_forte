import type { APIGatewayProxyEventV2 } from "aws-lambda";
import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand
} from "@aws-sdk/client-cognito-identity-provider";
import { z } from "zod";
import { authenticate, hasRole, type Role } from "../auth/cognitoAuth.js";
import { cognito } from "../data/cognito.js";
import { config } from "../shared/config.js";
import { created, errorResponse, HttpError } from "../shared/http.js";
import { inviteCognitoClient } from "../services/cognitoClientActivation.js";

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/;

const createUserSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().regex(passwordPattern, {
    message:
      "Password must have at least 12 characters, uppercase, lowercase, number and symbol"
  }),
  role: z.enum(["CLIENT", "SELLER", "ADMIN"])
});

const parseJsonBody = (body?: string) => {
  if (!body) {
    throw new HttpError(400, "Request body is required");
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
};

const getAttribute = (
  attributes: Array<{ Name?: string; Value?: string }> | undefined,
  name: string
) => attributes?.find((attribute) => attribute.Name === name)?.Value;

const roleToMode = (role: Role) => role.toLowerCase();

const isUserExistsError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  error.name === "UsernameExistsException";

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const actor = await authenticate(event.headers);

    if (!hasRole(actor, "ADMIN")) {
      throw new HttpError(403, "Only administrators can create users");
    }

    const input = parseJsonBody(event.body);
    if (typeof input === "object" && input !== null && "role" in input && input.role === "CLIENT") {
      return created(await inviteCognitoClient(input), requestId);
    }
    const payload = createUserSchema.parse(input);
    const email = payload.email.toLowerCase();
    const createResult = await cognito.send(
      new AdminCreateUserCommand({
        UserPoolId: config.userPoolId,
        Username: email,
        MessageAction: "SUPPRESS",
        UserAttributes: [
          { Name: "email", Value: email },
          { Name: "email_verified", Value: "true" },
          { Name: "name", Value: payload.name }
        ]
      })
    );

    await cognito.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: config.userPoolId,
        Username: email,
        Password: payload.password,
        Permanent: true
      })
    );

    await cognito.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: config.userPoolId,
        Username: email,
        GroupName: payload.role
      })
    );

    const userId = getAttribute(createResult.User?.Attributes, "sub");

    if (!userId) {
      throw new HttpError(500, "Cognito did not return user subject");
    }

    return created(
      {
        user: {
          userId,
          clientId: userId,
          username: payload.name,
          email,
          role: payload.role,
          mode: roleToMode(payload.role),
          active: true,
          createdAt: createResult.User?.UserCreateDate?.toISOString() ?? new Date().toISOString()
        }
      },
      requestId
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(new HttpError(400, "Invalid request payload", error.flatten()), requestId);
    }

    if (isUserExistsError(error)) {
      return errorResponse(new HttpError(409, "User already exists in Cognito"), requestId);
    }

    return errorResponse(error, requestId);
  }
};
