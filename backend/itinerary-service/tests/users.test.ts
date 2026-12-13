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
    cognitoSend: vi.fn(),
    dynamoSend: vi.fn(),
    sendActivationEmail: vi.fn(),
    assertActivationEmailConfigured: vi.fn()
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
vi.mock("../src/data/dynamo.js", () => ({ dynamo: { send: mocks.dynamoSend } }));
vi.mock("../src/services/activationEmail.js", () => ({
  sendActivationEmail: mocks.sendActivationEmail,
  assertActivationEmailConfigured: mocks.assertActivationEmailConfigured
}));

const { handler: createUser } = await import("../src/handlers/createUser.js");
const { handler: listUsers } = await import("../src/handlers/listUsers.js");

const baseEvent = (body: unknown, rawQueryString = ""): APIGatewayProxyEventV2 =>
  ({
    version: "2.0",
    routeKey: "POST /users",
    rawPath: "/users",
    rawQueryString,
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
    process.env.CLIENT_ACTIVATION_BASE_URL = "https://portal.example.test";
    mocks.dynamoSend.mockResolvedValue({});
    mocks.sendActivationEmail.mockResolvedValue(undefined);
    mocks.assertActivationEmailConfigured.mockResolvedValue(undefined);
    mocks.authenticate.mockResolvedValue({
      userId: "admin_001",
      roles: ["ADMIN"],
      rawClaims: {}
    });
    mocks.cognitoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "ListUsersInGroupCommand") {
        return {
          Users: [{
            Username: "cliente@example.com",
            Enabled: true,
            UserCreateDate: new Date("2026-06-04T12:00:00.000Z"),
            Attributes: [
              { Name: "sub", Value: "cognito-client-001" },
              { Name: "email", Value: "cliente@example.com" },
              { Name: "name", Value: "Cliente App" }
            ]
          }],
          NextToken: "opaque-cognito-page-token"
        };
      }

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

  it("invites a Cognito client without an administrator-defined password", async () => {
    const response = await createUser(
      baseEvent({
        name: "Cliente App",
        email: "cliente@example.com",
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
    expect(passwordCall).toBeUndefined();
    expect(createCall?.[0].input.UserAttributes).toContainEqual({ Name: "email_verified", Value: "false" });
    expect(body.data.invitationSent).toBe(true);
    expect(body.data.user.passwordSetupRequired).toBe(true);
    expect(mocks.sendActivationEmail).toHaveBeenCalledOnce();
    expect(JSON.stringify(body)).not.toContain("#token=");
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
        password: "BackendFixture#2026",
        role: "CLIENT"
      })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body.error.message).toBe("Only administrators can create users");
    expect(mocks.cognitoSend).not.toHaveBeenCalled();
  });

  it("lists only the requested Cognito group with a role-scoped opaque cursor", async () => {
    const response = await listUsers(baseEvent(undefined, "role=CLIENT&limit=10"));
    const body = JSON.parse(response.body ?? "{}");
    const [command] = mocks.cognitoSend.mock.calls[0] ?? [];

    expect(response.statusCode).toBe(200);
    expect(command.constructor.name).toBe("ListUsersInGroupCommand");
    expect(command.input).toMatchObject({
      UserPoolId: "us-east-1_testpool",
      GroupName: "CLIENT",
      Limit: 10
    });
    expect(body.data.users).toEqual([{
      userId: "cognito-client-001",
      clientId: "cognito-client-001",
      username: "Cliente App",
      email: "cliente@example.com",
      role: "CLIENT",
      mode: "client",
      active: true,
      passwordSetupRequired: false,
      createdAt: "2026-06-04T12:00:00.000Z"
    }]);
    expect(Object.keys(body.data.users[0])).not.toContain("passwordHash");
    expect(Object.keys(body.data.users[0])).not.toContain("activationTokenHash");
    expect(JSON.parse(Buffer.from(body.data.nextToken, "base64url").toString("utf8"))).toEqual({
      version: 1,
      provider: "cognito",
      role: "CLIENT",
      token: "opaque-cognito-page-token"
    });
  });

  it("uses the supplied Cognito page cursor and rejects invalid query values", async () => {
    const cursor = Buffer.from(JSON.stringify({
      version: 1,
      provider: "cognito",
      role: "SELLER",
      token: "opaque-previous-page"
    })).toString("base64url");
    const response = await listUsers(baseEvent(undefined, `role=SELLER&nextToken=${cursor}`));
    const [command] = mocks.cognitoSend.mock.calls[0] ?? [];

    expect(response.statusCode).toBe(200);
    expect(command.input).toMatchObject({ GroupName: "SELLER", NextToken: "opaque-previous-page" });

    vi.clearAllMocks();
    mocks.authenticate.mockResolvedValue({ userId: "admin_001", roles: ["ADMIN"], rawClaims: {} });
    const invalidRole = await listUsers(baseEvent(undefined, "role=ADMIN"));
    const invalidCursor = await listUsers(baseEvent(undefined, "role=CLIENT&nextToken=not-a-cursor"));

    expect(invalidRole.statusCode).toBe(400);
    expect(invalidCursor.statusCode).toBe(400);
    expect(mocks.cognitoSend).not.toHaveBeenCalled();
  });

  it("blocks non-admin users from listing Cognito users", async () => {
    mocks.authenticate.mockResolvedValue({ userId: "seller_001", roles: ["SELLER"], rawClaims: {} });

    const response = await listUsers(baseEvent(undefined, "role=CLIENT"));
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body.error.message).toBe("Only administrators can list users");
    expect(mocks.cognitoSend).not.toHaveBeenCalled();
  });
});
