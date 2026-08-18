import type { APIGatewayProxyStructuredResultV2 } from "aws-lambda";

type JsonBody = Record<string, unknown> | unknown[];

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export const jsonResponse = (
  statusCode: number,
  body: JsonBody
): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: {
    "content-type": "application/json"
  },
  body: JSON.stringify(body)
});

export const ok = (data: unknown, requestId?: string) =>
  jsonResponse(200, { success: true, data, requestId });

export const created = (data: unknown, requestId?: string) =>
  jsonResponse(201, { success: true, data, requestId });

export const errorResponse = (error: unknown, requestId?: string) => {
  if (error instanceof HttpError) {
    return jsonResponse(error.statusCode, {
      success: false,
      error: {
        message: error.message,
        details: error.details
      },
      requestId
    });
  }

  console.error("Unhandled error", error);

  return jsonResponse(500, {
    success: false,
    error: {
      message: "Internal server error"
    },
    requestId
  });
};
