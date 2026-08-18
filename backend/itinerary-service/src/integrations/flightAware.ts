import { HttpError } from "../shared/http.js";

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

type AirportLike = {
  code?: unknown;
  code_iata?: unknown;
  code_icao?: unknown;
  name?: unknown;
};

type FlightAwareFlight = {
  ident?: unknown;
  ident_iata?: unknown;
  fa_flight_id?: unknown;
  status?: unknown;
  origin?: AirportLike;
  destination?: AirportLike;
  scheduled_out?: unknown;
  estimated_out?: unknown;
  actual_out?: unknown;
  scheduled_off?: unknown;
  estimated_off?: unknown;
  actual_off?: unknown;
  scheduled_on?: unknown;
  estimated_on?: unknown;
  actual_on?: unknown;
  scheduled_in?: unknown;
  estimated_in?: unknown;
  actual_in?: unknown;
  gate_origin?: unknown;
  gate_destination?: unknown;
  terminal_origin?: unknown;
  terminal_destination?: unknown;
  aircraft_type?: unknown;
};

type FlightAwareResponse = {
  flights?: FlightAwareFlight[];
};

const getString = (value: unknown) =>
  typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;

const getAirportCode = (airport?: AirportLike) =>
  getString(airport?.code_iata) ?? getString(airport?.code) ?? getString(airport?.code_icao);

const dateFields: Array<keyof FlightAwareFlight> = [
  "scheduled_out",
  "estimated_out",
  "actual_out",
  "scheduled_off",
  "estimated_off",
  "actual_off",
  "scheduled_on",
  "estimated_on",
  "actual_on",
  "scheduled_in",
  "estimated_in",
  "actual_in"
];

const matchesOperationalDate = (flight: FlightAwareFlight, date?: string) => {
  if (!date) {
    return true;
  }

  return dateFields.some((field) => getString(flight[field])?.startsWith(date));
};

const toCasaForteStatus = (status?: string) => {
  const normalized = status?.toLowerCase() ?? "";

  if (normalized.includes("cancel")) {
    return "CANCELLED";
  }

  if (normalized.includes("delay")) {
    return "DELAYED";
  }

  if (normalized.includes("arriv")) {
    return "ARRIVED";
  }

  if (normalized.includes("depart") || normalized.includes("en route")) {
    return "IN_FLIGHT";
  }

  if (normalized.includes("scheduled") || normalized.includes("filed")) {
    return "SCHEDULED";
  }

  return status ? status.toUpperCase().replace(/\s+/g, "_") : "UNKNOWN";
};

const getPositiveDelayMinutes = (scheduled?: string, estimated?: string, actual?: string) => {
  const operationalTime = actual ?? estimated;

  if (!scheduled || !operationalTime) {
    return undefined;
  }

  const scheduledDate = new Date(scheduled);
  const operationalDate = new Date(operationalTime);

  if (Number.isNaN(scheduledDate.getTime()) || Number.isNaN(operationalDate.getTime())) {
    return undefined;
  }

  return Math.max(0, Math.round((operationalDate.getTime() - scheduledDate.getTime()) / 60_000));
};

const getDelayMinutes = (...values: Array<number | undefined>) => {
  const delays = values.filter((value): value is number => typeof value === "number" && value > 0);

  return delays.length > 0 ? Math.max(...delays) : undefined;
};

const getPunctuality = ({
  status,
  departureDelayMinutes,
  arrivalDelayMinutes
}: {
  status: string;
  departureDelayMinutes?: number;
  arrivalDelayMinutes?: number;
}): FlightStatus["punctuality"] => {
  if (status === "CANCELLED") {
    return "UNKNOWN";
  }

  if (status === "DELAYED" || getDelayMinutes(departureDelayMinutes, arrivalDelayMinutes)) {
    return "DELAYED";
  }

  if (departureDelayMinutes !== undefined || arrivalDelayMinutes !== undefined) {
    return "ON_TIME";
  }

  return "UNKNOWN";
};

const getObservation = ({
  status,
  providerStatus,
  delayMinutes,
  punctuality
}: {
  status: string;
  providerStatus?: string;
  delayMinutes?: number;
  punctuality: FlightStatus["punctuality"];
}) => {
  if (status === "CANCELLED") {
    return "Voo cancelado. Confirme alternativas com a companhia aerea.";
  }

  if (punctuality === "DELAYED") {
    return delayMinutes
      ? `Voo atrasado em aproximadamente ${delayMinutes} minutos.`
      : "Voo com indicacao de atraso pelo provedor.";
  }

  if (status === "ARRIVED") {
    return "Voo chegou ao destino.";
  }

  if (status === "IN_FLIGHT") {
    return "Voo em andamento.";
  }

  if (status === "SCHEDULED" && punctuality === "ON_TIME") {
    return "Voo confirmado e previsto no horario.";
  }

  if (status === "SCHEDULED") {
    return "Voo confirmado pelo provedor.";
  }

  return providerStatus
    ? `Status do provedor: ${providerStatus}.`
    : "Sem observacoes operacionais no provedor.";
};

export const normalizeFlightAwareFlight = (
  flight: FlightAwareFlight,
  fallbackFlightNumber: string,
  now = new Date()
): FlightStatus => {
  const flightNumber = getString(flight.ident_iata) ?? getString(flight.ident) ?? fallbackFlightNumber;
  const providerStatus = getString(flight.status);
  const status = toCasaForteStatus(providerStatus);
  const scheduledDeparture = getString(flight.scheduled_out) ?? getString(flight.scheduled_off);
  const estimatedDeparture = getString(flight.estimated_out) ?? getString(flight.estimated_off);
  const actualDeparture = getString(flight.actual_out) ?? getString(flight.actual_off);
  const scheduledArrival = getString(flight.scheduled_in) ?? getString(flight.scheduled_on);
  const estimatedArrival = getString(flight.estimated_in) ?? getString(flight.estimated_on);
  const actualArrival = getString(flight.actual_in) ?? getString(flight.actual_on);
  const departureDelayMinutes = getPositiveDelayMinutes(
    scheduledDeparture,
    estimatedDeparture,
    actualDeparture
  );
  const arrivalDelayMinutes = getPositiveDelayMinutes(
    scheduledArrival,
    estimatedArrival,
    actualArrival
  );
  const delayMinutes = getDelayMinutes(departureDelayMinutes, arrivalDelayMinutes);
  const departureGate = getString(flight.gate_origin);
  const arrivalGate = getString(flight.gate_destination);
  const departureTerminal = getString(flight.terminal_origin);
  const arrivalTerminal = getString(flight.terminal_destination);
  const punctuality = getPunctuality({
    status,
    departureDelayMinutes,
    arrivalDelayMinutes
  });

  return {
    provider: "flightaware",
    providerFlightId: getString(flight.fa_flight_id),
    flightNumber,
    status,
    providerStatus,
    isConfirmed: status !== "CANCELLED" && status !== "UNKNOWN",
    isCancelled: status === "CANCELLED",
    isDelayed: punctuality === "DELAYED",
    punctuality,
    originIata: getAirportCode(flight.origin),
    destinationIata: getAirportCode(flight.destination),
    scheduledDeparture,
    estimatedDeparture,
    actualDeparture,
    scheduledArrival,
    estimatedArrival,
    actualArrival,
    departureDelayMinutes,
    arrivalDelayMinutes,
    delayMinutes,
    departureGate,
    arrivalGate,
    gate: departureGate ?? arrivalGate,
    departureTerminal,
    arrivalTerminal,
    terminal: departureTerminal ?? arrivalTerminal,
    aircraftType: getString(flight.aircraft_type),
    observation: getObservation({
      status,
      providerStatus,
      delayMinutes,
      punctuality
    }),
    lastUpdatedAt: now.toISOString()
  };
};

export const selectFlightAwareFlight = (flights: FlightAwareFlight[], date?: string) =>
  flights.find((flight) => matchesOperationalDate(flight, date)) ?? flights[0];

export type GetFlightStatusInput = {
  apiKey: string;
  baseUrl: string;
  flightNumber: string;
  date?: string;
  fetchImpl?: typeof fetch;
};

export const getFlightStatusFromFlightAware = async ({
  apiKey,
  baseUrl,
  flightNumber,
  date,
  fetchImpl = fetch
}: GetFlightStatusInput): Promise<FlightStatus> => {
  const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const url = new URL(`flights/${encodeURIComponent(flightNumber)}`, normalizedBaseUrl);
  url.searchParams.set("max_pages", "1");

  const response = await fetchImpl(url, {
    headers: {
      accept: "application/json",
      "x-apikey": apiKey
    }
  });

  if (response.status === 401 || response.status === 403) {
    throw new HttpError(502, "Flight provider authentication failed");
  }

  if (response.status === 404) {
    throw new HttpError(404, "Flight not found");
  }

  if (response.status === 429) {
    throw new HttpError(503, "Flight provider rate limit exceeded");
  }

  if (!response.ok) {
    throw new HttpError(502, "Flight provider request failed", {
      provider: "flightaware",
      statusCode: response.status
    });
  }

  const payload = (await response.json()) as FlightAwareResponse;
  const flights = Array.isArray(payload.flights) ? payload.flights : [];
  const flight = selectFlightAwareFlight(flights, date);

  if (!flight) {
    throw new HttpError(404, "Flight not found");
  }

  return normalizeFlightAwareFlight(flight, flightNumber);
};
