import { apiClient } from "@services/api/apiClient";
import type {
  ApiResponse,
  CreateDocumentDownloadUrlInput,
  CreateDocumentUploadUrlInput,
  SignedUrl,
  TravelDocument
} from "./types";

type ListDocumentsResponse = {
  documents: TravelDocument[];
};

type UploadUrlResponse = {
  document: TravelDocument;
  upload: SignedUrl;
};

type DownloadUrlResponse = {
  document: TravelDocument;
  download: SignedUrl;
};

export const documentsApi = {
  async listForTrip(tripId: string): Promise<TravelDocument[]> {
    const response = await apiClient.get<ApiResponse<ListDocumentsResponse>>(
      `/trips/${tripId}/documents`
    );

    return response.data.data.documents;
  },

  async createUploadUrl(input: CreateDocumentUploadUrlInput): Promise<UploadUrlResponse> {
    const { tripId, ...payload } = input;
    const response = await apiClient.post<ApiResponse<UploadUrlResponse>>(
      `/trips/${tripId}/documents/upload-url`,
      payload
    );

    return response.data.data;
  },

  async createDownloadUrl(input: CreateDocumentDownloadUrlInput): Promise<DownloadUrlResponse> {
    const response = await apiClient.post<ApiResponse<DownloadUrlResponse>>(
      `/trips/${input.tripId}/documents/${input.documentId}/download-url`,
      {}
    );

    return response.data.data;
  }
};
