import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "../data/dynamo.js";
import { config } from "../shared/config.js";
import { HttpError } from "../shared/http.js";

export type DocumentStatus = "PENDING_UPLOAD" | "AVAILABLE" | "ARCHIVED";

export type DocumentItem = {
  PK: string;
  SK: string;
  entityType: "Document";
  documentId: string;
  tripId: string;
  fileName: string;
  documentType?: string;
  s3Bucket: string;
  s3Key: string;
  contentType: string;
  sizeBytes: number;
  status: DocumentStatus;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  GSI1PK: string;
  GSI1SK: string;
};

export const getDocument = async (tripId: string, documentId: string): Promise<DocumentItem> => {
  const result = await dynamo.send(
    new GetCommand({
      TableName: config.tableName,
      Key: {
        PK: `TRIP#${tripId}`,
        SK: `DOC#${documentId}`
      }
    })
  );

  if (!result.Item || result.Item.entityType !== "Document") {
    throw new HttpError(404, "Document not found");
  }

  return result.Item as DocumentItem;
};

export const toDocumentDto = (document: DocumentItem) => ({
  documentId: document.documentId,
  tripId: document.tripId,
  fileName: document.fileName,
  documentType: document.documentType,
  contentType: document.contentType,
  sizeBytes: document.sizeBytes,
  status: document.status,
  createdAt: document.createdAt,
  updatedAt: document.updatedAt
});

export const buildDocumentS3Key = (tripId: string, documentId: string) =>
  `tenants/casa-forte/trips/${tripId}/documents/${documentId}.pdf`;

export const toSafePdfFileName = (fileName: string) => {
  const withoutPath = fileName.replaceAll("\\", "/").split("/").at(-1) ?? "document.pdf";
  const normalized = withoutPath.replace(/[^a-zA-Z0-9._ -]/g, "_").trim();
  const withExtension = normalized.toLowerCase().endsWith(".pdf") ? normalized : `${normalized}.pdf`;

  return withExtension.length > 0 ? withExtension : "document.pdf";
};
