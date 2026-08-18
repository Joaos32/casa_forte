export type DocumentStatus = "PENDING_UPLOAD" | "AVAILABLE" | "ARCHIVED";

export type TravelDocument = {
  documentId: string;
  tripId: string;
  fileName: string;
  documentType?: string;
  contentType: string;
  sizeBytes: number;
  status: DocumentStatus;
  createdAt: string;
  updatedAt: string;
};

export type CreateDocumentUploadUrlInput = {
  tripId: string;
  fileName: string;
  documentType?: string;
  contentType: "application/pdf";
  sizeBytes: number;
  status?: "PENDING_UPLOAD" | "AVAILABLE";
};

export type CreateDocumentDownloadUrlInput = {
  tripId: string;
  documentId: string;
};

export type SignedUrl = {
  method: "GET" | "PUT";
  url: string;
  expiresAt: string;
  headers?: Record<string, string>;
};

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  requestId?: string;
};
