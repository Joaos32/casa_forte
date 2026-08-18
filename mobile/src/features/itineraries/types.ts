export type ItineraryActivityType =
  | "FLIGHT"
  | "HOTEL"
  | "TRANSFER"
  | "TOUR"
  | "RESTAURANT"
  | "FREE_TIME"
  | "DOCUMENT"
  | "OTHER";

export type ItineraryLocation = {
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
};

export type ItineraryActivityInput = {
  time?: string;
  title: string;
  type: ItineraryActivityType;
  location?: ItineraryLocation;
  notes?: string;
};

export type ItineraryDayInput = {
  date: string;
  summary?: string;
  activities: ItineraryActivityInput[];
};

export type CreateItineraryInput = {
  tripId: string;
  title: string;
  days: ItineraryDayInput[];
  documentIds?: string[];
};

export type Itinerary = {
  itineraryId: string;
  tripId: string;
  title: string;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: string;
  documentRefs: Array<{
    documentId: string;
    fileName: string;
    s3Bucket: string;
    s3Key: string;
    contentType: string;
  }>;
};

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  requestId?: string;
};
