import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.TABLE_NAME = "TravelPlatformTable";
  process.env.DOCUMENTS_BUCKET_NAME = "documents";
  process.env.USER_POOL_ID = "us-east-1_testpool";
  process.env.USER_POOL_CLIENT_ID = "test-client";
  process.env.AWS_REGION = "us-east-1";

  return {
    authenticate: vi.fn(),
    cognitoSend: vi.fn()
  };
});

vi.mock("../src/auth/cognitoAuth.js", () => ({
  authenticate: mocks.authenticate,
  hasRole: (user: { roles: string[] }, role: string) => user.roles.includes(role)
}));

vi.mock("../src/data/cognito.js", () => ({
  cognito: {
    send: mocks.cognitoSend
  }
}));

const { handler: createUser } = await import("../src/handlers/createUser.js");

const baseEvent = (body: unknown): APIGatewayProxyEventV2 =>
  ({
    version: "2.0",
    routeKey: "POST /users",
    rawPath: "/users",
    rawQueryString: "",
    headers: {
      authorization: "Bearer valid-token"
    },
    requestContext: {
      accountId: "local",
      apiId: "local",
      domainName: "localhost",
      domainPrefix: "local",
      requestId: "req_123",
      routeKey: "POST /users",
      stage: "$default",
      time: "04/Jun/2026:12:00:00 +0000",
      timeEpoch: 1,
      http: {
        method: "POST",
        path: "/users",
        protocol: "HTTP/1.1",
        sourceIp: "127.0.0.1",
        userAgent: "vitest"
      }
    },
    isBase64Encoded: false,
    body: JSON.stringify(body)
  }) as APIGatewayProxyEventV2;

describe("user handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authenticate.mockResolvedValue({
      userId: "admin_001",
      roles: ["ADMIN"],
      rawClaims: {}
    });
    mocks.cognitoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "AdminCreateUserCommand") {
        return {
          User: {
            Username: "cliente@example.com",
            UserCreateDate: new Date("2026-06-04T12:00:00.000Z"),
            Attributes: [
              { Name: "sub", Value: "cognito-client-001" },
              { Name: "email", Value: "cliente@example.com" }
            ]
          }
        };
      }

      if (
        command.constructor.name === "AdminSetUserPasswordCommand" ||
        command.constructor.name === "AdminAddUserToGroupCommand"
      ) {
        return {};
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });
  });

  it("creates a Cognito client user for mobile sign-in", async () => {
    const response = await createUser(
      baseEvent({
        name: "Cliente App",
        email: "cliente@example.com",
        password: "CasaForte#2026",
        role: "CLIENT"
      })
    );
    const body = JSON.parse(response.body ?? "{}");
    const createCall = mocks.cognitoSend.mock.calls.find(
      ([command]) => command.constructor.name === "AdminCreateUserCommand"
    );
    const passwordCall = mocks.cognitoSend.mock.calls.find(
      ([command]) => command.constructor.name === "AdminSetUserPasswordCommand"
    );
    const groupCall = mocks.cognitoSend.mock.calls.find(
      ([command]) => command.constructor.name === "AdminAddUserToGroupCommand"
    );

    expect(response.statusCode).toBe(201);
    expect(body.data.user).toEqual(
      expect.objectContaining({
        userId: "cognito-client-001",
        clientId: "cognito-client-001",
        email: "cliente@example.com",
        role: "CLIENT",
        mode: "client"
      })
    );
    expect(createCall?.[0].input.MessageAction).toBe("SUPPRESS");
    expect(passwordCall?.[0].input.Permanent).toBe(true);
    expect(groupCall?.[0].input.GroupName).toBe("CLIENT");
  });

  it("blocks non-admin users from creating Cognito users", async () => {
    mocks.authenticate.mockResolvedValue({
      userId: "seller_001",
      roles: ["SELLER"],
      rawClaims: {}
    });

    const response = await createUser(
      baseEvent({
        name: "Cliente App",
        email: "cliente@example.com",
        password: "CasaForte#2026",
        role: "CLIENT"
      })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body.error.message).toBe("Only administrators can create users");
    expect(mocks.cognitoSend).not.toHaveBeenCalled();
  });
});
