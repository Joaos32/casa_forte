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
    dynamoSend: vi.fn()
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

const { handler } = await import("../src/handlers/createItinerary.js");

const baseEvent = (body: unknown, tripId = "trip_001"): APIGatewayProxyEventV2 =>
  ({
    version: "2.0",
    routeKey: "POST /trips/{tripId}/itineraries",
    rawPath: `/trips/${tripId}/itineraries`,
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
      routeKey: "POST /trips/{tripId}/itineraries",
      stage: "$default",
      time: "30/May/2026:12:00:00 +0000",
      timeEpoch: 1,
      http: {
        method: "POST",
        path: `/trips/${tripId}/itineraries`,
        protocol: "HTTP/1.1",
        sourceIp: "127.0.0.1",
        userAgent: "vitest"
      }
    },
    pathParameters: { tripId },
    isBase64Encoded: false,
    body: JSON.stringify(body)
  }) as APIGatewayProxyEventV2;

const validBody = {
  title: "Roteiro Paris premium",
  days: [
    {
      date: "2026-09-11",
      summary: "Chegada e ambientacao",
      activities: [
        {
          time: "10:30",
          title: "Transfer para o hotel",
          type: "TRANSFER",
          location: {
            name: "Charles de Gaulle Airport",
            placeId: "cdg"
          }
        }
      ]
    }
  ],
  documentIds: ["doc_001"]
};

const trip = {
  PK: "TRIP#trip_001",
  SK: "META",
  entityType: "Trip",
  tripId: "trip_001",
  clientId: "client_001",
  sellerId: "seller_001",
  status: "CONFIRMED"
};

const document = {
  PK: "TRIP#trip_001",
  SK: "DOC#doc_001",
  entityType: "Document",
  documentId: "doc_001",
  fileName: "voucher.pdf",
  s3Bucket: "documents",
  s3Key: "trips/trip_001/documents/doc_001.pdf",
  contentType: "application/pdf"
};

describe("createItinerary handler", () => {
  beforeEach(() => {
    mocks.authenticate.mockResolvedValue({
      userId: "client_001",
      roles: ["CLIENT"],
      rawClaims: {}
    });

    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        return { Item: trip };
      }

      if (command.constructor.name === "BatchGetCommand") {
        return { Responses: { TravelPlatformTable: [document] } };
      }

      if (command.constructor.name === "TransactWriteCommand") {
        return {};
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });
  });

  it("creates an itinerary for the authenticated client and writes audit log", async () => {
    const response = await handler(baseEvent(validBody));
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(201);
    expect(body.success).toBe(true);
    expect(body.data.tripId).toBe("trip_001");
    expect(body.data.title).toBe(validBody.title);
    expect(body.data.documentRefs).toEqual([
      {
        documentId: "doc_001",
        fileName: "voucher.pdf",
        s3Bucket: "documents",
        s3Key: "trips/trip_001/documents/doc_001.pdf",
        contentType: "application/pdf"
      }
    ]);

    const transactionCall = mocks.dynamoSend.mock.calls.find(
      ([command]) => command.constructor.name === "TransactWriteCommand"
    );

    expect(transactionCall).toBeDefined();
    expect(transactionCall?.[0].input.TransactItems).toHaveLength(3);
    expect(transactionCall?.[0].input.TransactItems[0].Put.Item.entityType).toBe("Itinerary");
    expect(transactionCall?.[0].input.TransactItems[1].Update.ConditionExpression).toBe(
      "attribute_exists(PK) AND attribute_exists(SK) AND #status IN (:draftStatus, :confirmedStatus, :inProgressStatus) AND clientId = :clientId AND sellerId = :sellerId"
    );
    expect(transactionCall?.[0].input.TransactItems[1].Update.ExpressionAttributeValues).toMatchObject({
      ":clientId": "client_001",
      ":sellerId": "seller_001",
      ":draftStatus": "DRAFT",
      ":confirmedStatus": "CONFIRMED",
      ":inProgressStatus": "IN_PROGRESS"
    });
    expect(transactionCall?.[0].input.TransactItems[2].Put.Item.action).toBe("ITINERARY_CREATED");
  });

  it("blocks users that do not own or manage the trip", async () => {
    mocks.authenticate.mockResolvedValue({
      userId: "other_client",
      roles: ["CLIENT"],
      rawClaims: {}
    });

    const response = await handler(baseEvent(validBody));
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body.success).toBe(false);
    expect(body.error.message).toBe("User is not allowed to create itinerary for this trip");
  });

  it("rejects documents that are not associated with the trip", async () => {
    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        return { Item: trip };
      }

      if (command.constructor.name === "BatchGetCommand") {
        return { Responses: { TravelPlatformTable: [] } };
      }

      return {};
    });

    const response = await handler(baseEvent(validBody));
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(400);
    expect(body.error.message).toBe("Some documents do not belong to this trip");
    expect(body.error.details.missingIds).toEqual(["doc_001"]);
  });

  it("retries document batch reads when DynamoDB returns unprocessed keys", async () => {
    let batchAttempts = 0;

    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string }; input: any }) => {
      if (command.constructor.name === "GetCommand") {
        return { Item: trip };
      }

      if (command.constructor.name === "BatchGetCommand") {
        batchAttempts += 1;

        if (batchAttempts === 1) {
          return {
            Responses: { TravelPlatformTable: [] },
            UnprocessedKeys: command.input.RequestItems
          };
        }

        return { Responses: { TravelPlatformTable: [document] } };
      }

      if (command.constructor.name === "TransactWriteCommand") {
        return {};
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });

    const response = await handler(baseEvent(validBody));

    expect(response.statusCode).toBe(201);
    expect(batchAttempts).toBe(2);
  });

  it("rejects duplicate document IDs before calling DynamoDB", async () => {
    const response = await handler(
      baseEvent({
        ...validBody,
        documentIds: ["doc_001", "doc_001"]
      })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(400);
    expect(body.error.message).toBe("Invalid request payload");
    expect(
      mocks.dynamoSend.mock.calls.some(([command]) => command.constructor.name === "BatchGetCommand")
    ).toBe(false);
  });

  it("blocks changes for completed, cancelled, or blocked trips", async () => {
    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        return { Item: { ...trip, status: "BLOCKED" } };
      }

      return {};
    });

    const response = await handler(baseEvent(validBody));
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(409);
    expect(body.error.message).toBe("Trip status BLOCKED does not allow itinerary changes");
  });

  it("returns a conflict when the trip changes during the transaction", async () => {
    mocks.dynamoSend.mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === "GetCommand") {
        return { Item: trip };
      }

      if (command.constructor.name === "BatchGetCommand") {
        return { Responses: { TravelPlatformTable: [document] } };
      }

      if (command.constructor.name === "TransactWriteCommand") {
        throw Object.assign(new Error("transaction cancelled"), {
          name: "TransactionCanceledException"
        });
      }

      throw new Error(`Unexpected command ${command.constructor.name}`);
    });

    const response = await handler(baseEvent(validBody));
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(409);
    expect(body.error.message).toBe("Trip changed while creating itinerary; please retry");
  });

  it("rejects invalid payloads before persisting data", async () => {
    const response = await handler(
      baseEvent({
        title: "x",
        days: []
      })
    );
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(400);
    expect(body.error.message).toBe("Invalid request payload");
    expect(
      mocks.dynamoSend.mock.calls.some(([command]) => command.constructor.name === "TransactWriteCommand")
    ).toBe(false);
  });
});
