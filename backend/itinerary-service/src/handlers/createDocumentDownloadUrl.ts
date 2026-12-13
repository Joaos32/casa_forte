import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { authenticate } from "../auth/cognitoAuth.js";
import { s3 } from "../data/s3.js";
import { getDocument, toDocumentDto, toSafePdfFileName } from "../domain/documents.js";
import { assertCanAccessTrip, getTrip } from "../domain/trips.js";
import { config } from "../shared/config.js";
import { errorResponse, HttpError, ok } from "../shared/http.js";

const downloadUrlTtlSeconds = 10 * 60;

const getPathParam = (event: APIGatewayProxyEventV2, name: string) => {
  const value = event.pathParameters?.[name];

  if (!value) {
    throw new HttpError(400, `Path parameter ${name} is required`);
  }

  return value;
};

export const handler = async (event: APIGatewayProxyEventV2) => {
  const requestId = event.requestContext.requestId;

  try {
    const user = await authenticate(event.headers);
    const tripId = getPathParam(event, "tripId");
    const documentId = getPathParam(event, "documentId");
    const trip = await getTrip(tripId);

    assertCanAccessTrip(user, trip);

    const document = await getDocument(tripId, documentId);

    if (document.status !== "AVAILABLE") {
      throw new HttpError(409, "Document is not available for download");
    }

    const fileName = toSafePdfFileName(document.fileName).replaceAll("\"", "_");
    const expiresAt = new Date(Date.now() + downloadUrlTtlSeconds * 1000).toISOString();
    const downloadUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: config.documentsBucketName,
        Key: document.s3Key,
        ResponseContentType: document.contentType,
        ResponseContentDisposition: `attachment; filename="${fileName}"`
      }),
      { expiresIn: downloadUrlTtlSeconds }
    );

    return ok(
      {
        document: toDocumentDto(document),
        download: {
          method: "GET",
          url: downloadUrl,
          expiresAt
        }
      },
      requestId
    );
  } catch (error) {
    return errorResponse(error, requestId);
  }
};
