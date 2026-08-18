export type TripStatus =
  | "DRAFT"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "BLOCKED";

export type Trip = {
  tripId: string;
  title?: string;
  destination?: string;
  destinationImageKey?: string;
  imageKey?: string;
  imageUrl?: string;
  airportName?: string;
  airline?: string;
  boardingDate?: string;
  boardingTime?: string;
  flightNumber?: string;
  seat?: string;
  boardingGate?: string;
  flightStatus?: string;
  roomNumber?: string;
  floor?: string;
  hotelName?: string;
  checkInDate?: string;
  checkOutDate?: string;
  startDate?: string;
  endDate?: string;
  status: TripStatus;
  clientId: string;
  clientName?: string;
  sellerId?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ListTripsResponse = {
  trips: Trip[];
};

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  requestId?: string;
};
