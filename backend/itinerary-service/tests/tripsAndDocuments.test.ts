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
    dynamoSend: vi.fn(),
    getSignedUrl: vi.fn(),
    s3Send: vi.fn()
  };
});

vi.mock("../src/auth/cognitoAuth.js", () => ({
  authenticate: mocks.authenticate,
  hasRole: (user: { roles: string[] }, role: string) => user.roles.includes(role)
}));

vi.mock("../src/data/dynamo.js", () => ({
  dynamo: {
    send: mocks.dynamoSend
  }
}));

vi.mock("../src/data/s3.js", () => ({
  s3: {
    send: mocks.s3Send
  }
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: mocks.getSignedUrl
}));

const { handler: listTrips } = await import("../src/handlers/listTrips.js");
const { handler: upsertTrip } = await import("../src/handlers/upsertTrip.js");
const { handler: listTripDocuments } = await import("../src/handlers/listTripDocuments.js");
const { handler: createDocumentUploadUrl } = await import(
  "../src/handlers/createDocumentUploadUrl.js"
);
const { handler: createDocumentDownloadUrl } = await import(
  "../src/handlers/createDocumentDownloadUrl.js"
);
const { handler: deleteTripDocument } = await import("../src/handlers/deleteTripDocument.js");

const baseEvent = (
  options: {
    body?: unknown;
    pathParameters?: Record<string, string>;
    queryStringParameters?: Record<string, string>;
  } = {}
): APIGatewayProxyEventV2 =>
  ({
    version: "2.0",
    routeKey: "GET /test",
    rawPath: "/test",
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
      routeKey: "GET /test",
      stage: "$default",
      time: "04/Jun/2026:12:00:00 +0000",
      timeEpoch: 1,
      http: {
        method: "GET",
        path: "/test",
        protocol: "HTTP/1.1",
        sourceIp: "127.0.0.1",
        userAgent: "vitest"
      }
    },
    pathParameters: options.pathParameters,
    queryStringParameters: options.queryStringParameters,
    isBase64Encoded: false,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  }) as APIGatewayProxyEventV2;

const trip = {
  PK: "TRIP#trip_001",
  SK: "META",
  entityType: "Trip",
  tripId: "trip_001",
  clientId: "client_001",
  sellerId: "seller_001",
  status: "CONFIRMED",
  destination: "Paris",
  startDate: "2026-09-10",
  endDate: "2026-09-18"
};

const document = {
  PK: "TRIP#trip_001",
  SK: "DOC#doc_001",
  entityType: "Document",
  documentId: "doc_001",
  tripId: "trip_001",
  fileName: "voucher.pdf",
  s3Bucket: "documents",
  s3Key: "tenants/casa-forte/trips/trip_001/documents/doc_001.pdf",
  contentType: "application/pdf",
  sizeBytes: 1234,
  status: "AVAILABLE",
  createdByUserId: "seller_001",
  createdAt: "2026-06-04T12:00:00.000Z",
  updatedAt: "2026-06-04T12:00:00.000Z",
  GSI1PK: "USER#client_001",
  GSI1SK: "DOCUMENT#2026-06-04T12:00:00.000Z#doc_001"
};

describe("trip and document handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authenticate.mockResolvedValue({
      userId: "client_001",
      roles: ["CLIENT"],
      rawClaims: {}
    });
    mocks.getSignedUrl.mockResolvedValue("https://signed.example.com");
    mocks.s3Send.mockResolvedValue({});
    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        return { Item: trip };
      }

      if (command.constructor.name === "QueryCommand") {
        return { Items: [trip] };
      }

      if (command.constructor.name === "ScanCommand") {
        return { Items: [trip] };
      }

      if (command.constructor.name === "TransactWriteCommand") {
        return {};
      }

      if (command.constructor.name === "PutCommand") {
        return {};
      }

      if (command.constructor.name === "DeleteCommand") {
        return {};
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });
  });

  it("lists client trips through the user GSI", async () => {
    const response = await listTrips(baseEvent({ queryStringParameters: { limit: "10" } }));
    const body = JSON.parse(response.body ?? "{}");
    const queryCall = mocks.dynamoSend.mock.calls.find(
      ([command]) => command.constructor.name === "QueryCommand"
    );

    expect(response.statusCode).toBe(200);
    expect(body.data.trips).toEqual([
      expect.objectContaining({
        tripId: "trip_001",
        destination: "Paris",
        status: "CONFIRMED"
      })
    ]);
    expect(queryCall?.[0].input.IndexName).toBe("GSI1");
    expect(queryCall?.[0].input.ExpressionAttributeValues[":userPk"]).toBe("USER#client_001");
  });

  it("lists documents only after validating trip access", async () => {
    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        return { Item: trip };
      }

      if (command.constructor.name === "QueryCommand") {
        return { Items: [document] };
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });

    const response = await listTripDocuments(
      baseEvent({ pathParameters: { tripId: "trip_001" } })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(200);
    expect(body.data.documents).toEqual([
      expect.objectContaining({
        documentId: "doc_001",
        fileName: "voucher.pdf"
      })
    ]);
  });

  it("creates a trip for an admin in the shared table", async () => {
    mocks.authenticate.mockResolvedValue({
      userId: "admin_001",
      roles: ["ADMIN"],
      rawClaims: {}
    });

    const response = await upsertTrip(
      baseEvent({
        body: {
          title: "Paris 2026",
          destination: "Paris",
          startDate: "2026-09-10",
          endDate: "2026-09-18",
          status: "CONFIRMED",
          clientId: "client_001",
          clientName: "Cliente Teste",
          sellerId: "seller_001"
        }
      })
    );
    const body = JSON.parse(response.body ?? "{}");
    const putCall = mocks.dynamoSend.mock.calls.find(
      ([command]) => command.constructor.name === "PutCommand"
    );

    expect(response.statusCode).toBe(201);
    expect(body.data.trip).toEqual(
      expect.objectContaining({
        destination: "Paris",
        status: "CONFIRMED",
        clientId: "client_001",
        sellerId: "seller_001"
      })
    );
    expect(putCall?.[0].input.Item.GSI1PK).toBe("USER#client_001");
    expect(putCall?.[0].input.Item.GSI2PK).toBe("SELLER#seller_001");
  });

  it("forces seller-owned trips to the authenticated seller", async () => {
    mocks.authenticate.mockResolvedValue({
      userId: "seller_001",
      roles: ["SELLER"],
      rawClaims: {}
    });

    const response = await upsertTrip(
      baseEvent({
        body: {
          title: "Lisboa 2026",
          destination: "Lisboa",
          startDate: "2026-10-10",
          endDate: "2026-10-18",
          status: "DRAFT",
          clientId: "client_001"
        }
      })
    );
    const putCall = mocks.dynamoSend.mock.calls.find(
      ([command]) => command.constructor.name === "PutCommand"
    );

    expect(response.statusCode).toBe(201);
    expect(putCall?.[0].input.Item.sellerId).toBe("seller_001");
    expect(putCall?.[0].input.Item.GSI2PK).toBe("SELLER#seller_001");
  });

  it("blocks sellers from updating trips assigned to another seller", async () => {
    mocks.authenticate.mockResolvedValue({
      userId: "seller_999",
      roles: ["SELLER"],
      rawClaims: {}
    });

    const response = await upsertTrip(
      baseEvent({
        body: {
          tripId: "trip_001",
          title: "Paris 2026",
          destination: "Paris",
          startDate: "2026-09-10",
          endDate: "2026-09-18",
          status: "CONFIRMED",
          clientId: "client_001"
        }
      })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body.error.message).toBe("Seller cannot update trips assigned to another seller");
  });

  it("blocks clients from creating trips", async () => {
    const response = await upsertTrip(
      baseEvent({
        body: {
          title: "Paris 2026",
          destination: "Paris",
          startDate: "2026-09-10",
          endDate: "2026-09-18",
          status: "CONFIRMED",
          clientId: "client_001"
        }
      })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body.error.message).toBe("User is not allowed to manage trips");
  });

  it("creates a PDF upload URL for the seller that manages the trip", async () => {
    mocks.authenticate.mockResolvedValue({
      userId: "seller_001",
      roles: ["SELLER"],
      rawClaims: {}
    });

    const response = await createDocumentUploadUrl(
      baseEvent({
        pathParameters: { tripId: "trip_001" },
        body: {
          fileName: "voucher.pdf",
          documentType: "VOUCHER",
          contentType: "application/pdf",
          sizeBytes: 1234,
          status: "AVAILABLE"
        }
      })
    );
    const body = JSON.parse(response.body ?? "{}");
    const transactionCall = mocks.dynamoSend.mock.calls.find(
      ([command]) => command.constructor.name === "TransactWriteCommand"
    );

    expect(response.statusCode).toBe(201);
    expect(body.data.upload.url).toBe("https://signed.example.com");
    expect(transactionCall?.[0].input.TransactItems).toHaveLength(3);
    expect(transactionCall?.[0].input.TransactItems[0].Put.Item.entityType).toBe("Document");
    expect(transactionCall?.[0].input.TransactItems[0].Put.Item.documentType).toBe("VOUCHER");
    expect(transactionCall?.[0].input.TransactItems[0].Put.Item.status).toBe("AVAILABLE");
    expect(transactionCall?.[0].input.TransactItems[1].Update.UpdateExpression).toContain(
      "destinationImageKey = if_not_exists(destinationImageKey, :destinationImageKey)"
    );
    expect(
      transactionCall?.[0].input.TransactItems[1].Update.ExpressionAttributeValues[
        ":destinationImageKey"
      ]
    ).toBe("paris");
  });

  it("blocks clients from creating document upload URLs", async () => {
    const response = await createDocumentUploadUrl(
      baseEvent({
        pathParameters: { tripId: "trip_001" },
        body: {
          fileName: "voucher.pdf",
          contentType: "application/pdf",
          sizeBytes: 1234
        }
      })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body.error.message).toBe("User is not allowed to manage documents for this trip");
  });

  it("creates a download URL for an accessible document", async () => {
    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        const key = (command as any).input.Key;
        return key.SK === "META" ? { Item: trip } : { Item: document };
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });

    const response = await createDocumentDownloadUrl(
      baseEvent({ pathParameters: { tripId: "trip_001", documentId: "doc_001" } })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(200);
    expect(body.data.download.url).toBe("https://signed.example.com");
    expect(body.data.document.documentId).toBe("doc_001");
  });

  it("deletes a trip document for the managing seller", async () => {
    mocks.authenticate.mockResolvedValue({
      userId: "seller_001",
      roles: ["SELLER"],
      rawClaims: {}
    });
    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        const key = (command as any).input.Key;
        return key.SK === "META" ? { Item: trip } : { Item: document };
      }

      if (command.constructor.name === "DeleteCommand" || command.constructor.name === "PutCommand") {
        return {};
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });

    const response = await deleteTripDocument(
      baseEvent({ pathParameters: { tripId: "trip_001", documentId: "doc_001" } })
    );
    const deleteCall = mocks.dynamoSend.mock.calls.find(
      ([command]) => command.constructor.name === "DeleteCommand"
    );

    expect(response.statusCode).toBe(200);
    expect(deleteCall?.[0].input.Key).toEqual({ PK: "TRIP#trip_001", SK: "DOC#doc_001" });
    expect(mocks.s3Send).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          Bucket: "documents",
          Key: document.s3Key
        })
      })
    );
  });
});
