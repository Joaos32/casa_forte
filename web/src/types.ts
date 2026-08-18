export type TripStatus =
  | "DRAFT"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "BLOCKED";

export type Trip = {
  tripId: string;
  title: string;
  destination: string;
  imageKey: string;
  destinationImageKey?: string;
  imageUrl?: string;
  airportName?: string;
  airline?: string;
  flightNumber?: string;
  boardingDate?: string;
  boardingTime?: string;
  seat?: string;
  boardingGate?: string;
  flightStatus?: string;
  hotelName?: string;
  roomNumber?: string;
  floor?: string;
  checkInDate?: string;
  checkOutDate?: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  clientId: string;
  clientName?: string;
  sellerId?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type TravelDocument = {
  documentId: string;
  tripId: string;
  fileName: string;
  documentType: string;
  fileDataUrl?: string;
  mimeType?: string;
  contentType?: string;
  sizeBytes: number;
  status: "AVAILABLE" | "PENDING_UPLOAD" | "ARCHIVED";
  createdAt: string;
  updatedAt?: string;
};

export type ItineraryPace = "LEVE" | "EQUILIBRADO" | "INTENSO";

export type ItineraryActivityType =
  | "TOUR"
  | "RESTAURANT"
  | "TRANSFER"
  | "FREE_TIME"
  | "EXPERIENCE";

export type ItineraryActivity = {
  time: string;
  title: string;
  type: ItineraryActivityType;
  location: string;
  notes: string;
};

export type ItineraryDay = {
  date: string;
  title: string;
  summary: string;
  activities: ItineraryActivity[];
};

export type ItineraryRequest = {
  itineraryId: string;
  tripId: string;
  destination: string;
  destinationCity: string;
  destinationCountry: string;
  dayCount?: number;
  pace: ItineraryPace;
  interests: string[];
  notes: string;
  days: ItineraryDay[];
  createdAt: string;
  status: "DRAFT" | "REQUESTED";
};

export type Client = {
  clientId: string;
  name: string;
  email: string;
  phone: string;
  tripsCount: number;
  lastTripDate?: string;
};

export type AuthMode = "client" | "admin" | "seller";

export type AuthState = {
  mode: AuthMode;
  username: string;
  email: string;
  clientId: string;
  accessToken?: string;
  idToken?: string;
  expiresAt?: number;
  isRemote?: boolean;
};

export type PortalUser = AuthState & {
  password: string;
  active?: boolean;
  createdAt?: string;
};
