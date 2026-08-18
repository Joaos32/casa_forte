import { env } from "../config/env";
import type { AuthMode, TravelDocument, Trip, TripStatus } from "../types";

type ApiResponse<T> = {
  success: boolean;
  data: T;
  error?: {
    message?: string;
  };
};

type RemoteTrip = Partial<Trip> & {
  destinationImageKey?: string;
  imageUrl?: string;
};

type RemoteDocument = {
  documentId?: string;
  tripId?: string;
  fileName?: string;
  documentType?: string;
  contentType?: string;
  sizeBytes?: number;
  status?: TravelDocument["status"];
  createdAt?: string;
  updatedAt?: string;
};

type SignedUrl = {
  method: "GET" | "PUT";
  url: string;
  expiresAt: string;
  headers?: Record<string, string>;
};

type UpsertTripInput = Omit<Trip, "tripId"> & { tripId?: string };

export type PortalUserRole = "CLIENT" | "SELLER" | "ADMIN";

export type CreatedPortalUser = {
  userId: string;
  clientId: string;
  username: string;
  email: string;
  role: PortalUserRole;
  mode: AuthMode;
  active: boolean;
  createdAt: string;
};

const apiBaseUrl = env.apiBaseUrl.replace(/\/+$/, "");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const apiRequest = async <T>(
  accessToken: string,
  path: string,
  options: RequestInit = {}
): Promise<T> => {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${accessToken}`,
      ...options.headers,
    },
  });
  const body = (await response.json().catch(() => ({}))) as ApiResponse<T>;

  if (!response.ok || body.success === false) {
    throw new Error(body.error?.message ?? "Nao foi possivel acessar a API Casa Forte.");
  }

  return body.data;
};

const asText = (value: unknown, fallback = "") =>
  typeof value === "string" && value.trim() ? value : fallback;

const asTripStatus = (value: unknown): TripStatus => {
  const statuses: TripStatus[] = [
    "DRAFT",
    "CONFIRMED",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
    "BLOCKED",
  ];

  return statuses.includes(value as TripStatus) ? (value as TripStatus) : "DRAFT";
};

const asDocumentStatus = (value: unknown): TravelDocument["status"] => {
  const statuses: TravelDocument["status"][] = ["AVAILABLE", "PENDING_UPLOAD", "ARCHIVED"];
  return statuses.includes(value as TravelDocument["status"])
    ? (value as TravelDocument["status"])
    : "PENDING_UPLOAD";
};

const mapTrip = (trip: RemoteTrip): Trip => {
  const imageKey = asText(trip.imageKey, asText(trip.destinationImageKey, "lisbon"));
  const destination = asText(trip.destination, "Viagem Casa Forte");

  return {
    tripId: asText(trip.tripId, `remote-${crypto.randomUUID()}`),
    title: asText(trip.title, `Viagem para ${destination}`),
    destination,
    imageKey,
    destinationImageKey: trip.destinationImageKey,
    imageUrl: trip.imageUrl,
    airportName: trip.airportName,
    airline: trip.airline,
    flightNumber: trip.flightNumber,
    boardingDate: trip.boardingDate,
    boardingTime: trip.boardingTime,
    seat: trip.seat,
    boardingGate: trip.boardingGate,
    flightStatus: trip.flightStatus,
    hotelName: trip.hotelName,
    roomNumber: trip.roomNumber,
    floor: trip.floor,
    checkInDate: trip.checkInDate,
    checkOutDate: trip.checkOutDate,
    startDate: asText(trip.startDate, new Date().toISOString().slice(0, 10)),
    endDate: asText(trip.endDate, new Date().toISOString().slice(0, 10)),
    status: asTripStatus(trip.status),
    clientId: asText(trip.clientId),
    clientName: trip.clientName,
    sellerId: trip.sellerId,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
  };
};

const mapDocument = (document: RemoteDocument): TravelDocument => ({
  documentId: asText(document.documentId, `remote-doc-${crypto.randomUUID()}`),
  tripId: asText(document.tripId),
  fileName: asText(document.fileName, "documento.pdf"),
  documentType: asText(document.documentType, "OTHER"),
  mimeType: asText(document.contentType, "application/pdf"),
  sizeBytes: typeof document.sizeBytes === "number" ? document.sizeBytes : 0,
  status: asDocumentStatus(document.status),
  createdAt: asText(document.createdAt, new Date().toISOString()),
});

export const portalApi = {
  async listTrips(accessToken: string): Promise<Trip[]> {
    const data = await apiRequest<{ trips?: RemoteTrip[] }>(accessToken, "/trips?limit=50");
    return Array.isArray(data.trips) ? data.trips.map(mapTrip) : [];
  },

  async listDocumentsForTrip(accessToken: string, tripId: string): Promise<TravelDocument[]> {
    const data = await apiRequest<{ documents?: RemoteDocument[] }>(
      accessToken,
      `/trips/${encodeURIComponent(tripId)}/documents`
    );

    return Array.isArray(data.documents) ? data.documents.map(mapDocument) : [];
  },

  async upsertTrip(accessToken: string, trip: UpsertTripInput): Promise<Trip> {
    const { destinationImageKey, imageKey, ...tripPayload } = trip;
    const explicitImageKey =
      destinationImageKey ?? (imageKey && imageKey !== "lisbon" ? imageKey : undefined);
    const payload = {
      ...tripPayload,
      tripId: trip.tripId || undefined,
      ...(explicitImageKey
        ? {
            destinationImageKey: explicitImageKey,
            imageKey: explicitImageKey,
          }
        : {}),
    };
    const data = await apiRequest<{ trip?: RemoteTrip }>(accessToken, "/trips", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    return mapTrip(isRecord(data.trip) ? data.trip : payload);
  },

  async createDocumentUploadUrl(
    accessToken: string,
    input: {
      tripId: string;
      fileName: string;
      documentType: string;
      contentType: "application/pdf";
      sizeBytes: number;
      status: "PENDING_UPLOAD" | "AVAILABLE";
    }
  ) {
    const { tripId, ...payload } = input;
    const data = await apiRequest<{
      document?: RemoteDocument;
      upload?: SignedUrl;
    }>(accessToken, `/trips/${encodeURIComponent(tripId)}/documents/upload-url`, {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!data.document || !data.upload?.url) {
      throw new Error("Resposta de upload sem documento ou URL assinada.");
    }

    return {
      document: mapDocument(data.document),
      upload: data.upload,
    };
  },

  async uploadToSignedUrl(upload: SignedUrl, file: File) {
    const response = await fetch(upload.url, {
      method: upload.method,
      headers: upload.headers ?? { "content-type": "application/pdf" },
      body: file,
    });

    if (!response.ok) {
      throw new Error("Nao foi possivel enviar o PDF para o S3.");
    }
  },

  async createDocumentDownloadUrl(accessToken: string, tripId: string, documentId: string) {
    const data = await apiRequest<{
      download?: SignedUrl;
    }>(
      accessToken,
      `/trips/${encodeURIComponent(tripId)}/documents/${encodeURIComponent(
        documentId
      )}/download-url`,
      {
        method: "POST",
        body: JSON.stringify({}),
      }
    );

    if (!data.download?.url) {
      throw new Error("Resposta de download sem URL assinada.");
    }

    return data.download;
  },

  async deleteDocument(accessToken: string, tripId: string, documentId: string) {
    await apiRequest<{ documentId?: string }>(
      accessToken,
      `/trips/${encodeURIComponent(tripId)}/documents/${encodeURIComponent(documentId)}`,
      {
        method: "DELETE",
      }
    );
  },

  async createUser(
    accessToken: string,
    input: {
      name: string;
      email: string;
      password: string;
      role: PortalUserRole;
    }
  ): Promise<CreatedPortalUser> {
    const data = await apiRequest<{ user?: CreatedPortalUser }>(accessToken, "/users", {
      method: "POST",
      body: JSON.stringify(input),
    });

    if (!data.user) {
      throw new Error("Resposta de criacao de usuario sem dados do usuario.");
    }

    return data.user;
  },
};
