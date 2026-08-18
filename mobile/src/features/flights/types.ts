export type FlightStatus = {
  provider: "flightaware";
  providerFlightId?: string;
  flightNumber: string;
  status: string;
  providerStatus?: string;
  isConfirmed: boolean;
  isCancelled: boolean;
  isDelayed: boolean;
  punctuality: "ON_TIME" | "DELAYED" | "UNKNOWN";
  originIata?: string;
  destinationIata?: string;
  scheduledDeparture?: string;
  estimatedDeparture?: string;
  actualDeparture?: string;
  scheduledArrival?: string;
  estimatedArrival?: string;
  actualArrival?: string;
  departureDelayMinutes?: number;
  arrivalDelayMinutes?: number;
  delayMinutes?: number;
  departureGate?: string;
  arrivalGate?: string;
  gate?: string;
  departureTerminal?: string;
  arrivalTerminal?: string;
  terminal?: string;
  aircraftType?: string;
  observation: string;
  lastUpdatedAt: string;
};

export type GetFlightStatusResponse = {
  flight: FlightStatus;
};

export type FlightSearchCarrier = {
  provider: "skyscanner";
  carrierId: string;
  name?: string;
  iata?: string;
  icao?: string;
  displayCode?: string;
};

export type FlightSearchAirport = {
  provider: "skyscanner";
  entityId: string;
  iata?: string;
  name: string;
  type: "airport" | "city";
  city?: string;
  country?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
};

export type ListCarriersResponse = {
  carriers: FlightSearchCarrier[];
};

export type SearchAirportsResponse = {
  airports: FlightSearchAirport[];
};

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  requestId?: string;
};
