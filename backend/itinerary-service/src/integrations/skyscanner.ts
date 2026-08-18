import { HttpError } from "../shared/http.js";

export type SkyscannerCarrier = {
  provider: "skyscanner";
  carrierId: string;
  name?: string;
  iata?: string;
  icao?: string;
  displayCode?: string;
};

export type SkyscannerAirport = {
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

type ProviderCarrier = {
  name?: unknown;
  iata?: unknown;
  icao?: unknown;
  displayCode?: unknown;
};

type ProviderPlace = {
  entityId?: unknown;
  parentId?: unknown;
  name?: unknown;
  type?: unknown;
  iata?: unknown;
  coordinates?: {
    latitude?: unknown;
    longitude?: unknown;
  };
};

type ProviderPlaceRecord = {
  entityId: string;
  place: ProviderPlace;
};

type CarriersResponse = {
  carriers?: Record<string, ProviderCarrier> | ProviderCarrier[];
};

type GeoResponse = {
  places?: Record<string, ProviderPlace> | ProviderPlace[];
};

const getString = (value: unknown) =>
  typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;

const getNumber = (value: unknown) => {
  const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(numeric) ? numeric : undefined;
};

const normalizeBaseUrl = (baseUrl: string) => (baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);

const normalizePlaceType = (value: unknown) => {
  const normalized = getString(value)?.toLowerCase().replace(/^place_type_/, "");

  if (normalized?.includes("airport")) {
    return "airport";
  }

  if (normalized?.includes("city")) {
    return "city";
  }

  if (normalized?.includes("country")) {
    return "country";
  }

  return normalized;
};

const toProviderPlaceRecords = (places: GeoResponse["places"]): ProviderPlaceRecord[] => {
  if (!places) {
    return [];
  }

  if (Array.isArray(places)) {
    return places.flatMap((place) => {
      const entityId = getString(place.entityId);
      return entityId ? [{ entityId, place }] : [];
    });
  }

  return Object.entries(places).map(([entityId, place]) => ({
    entityId: getString(place.entityId) ?? entityId,
    place
  }));
};

const getParentByType = (
  place: ProviderPlace,
  placesById: Map<string, ProviderPlace>,
  type: "city" | "country"
) => {
  let parentId = getString(place.parentId);
  const seen = new Set<string>();

  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = placesById.get(parentId);

    if (!parent) {
      return undefined;
    }

    if (normalizePlaceType(parent.type) === type) {
      return parent;
    }

    parentId = getString(parent.parentId);
  }

  return undefined;
};

const getCoordinates = (place: ProviderPlace) => {
  const latitude = getNumber(place.coordinates?.latitude);
  const longitude = getNumber(place.coordinates?.longitude);

  return latitude === undefined || longitude === undefined ? undefined : { latitude, longitude };
};

const matchesQuery = (airport: SkyscannerAirport, query: string) => {
  const normalizedQuery = query.toLowerCase();
  const searchable = [
    airport.entityId,
    airport.iata,
    airport.name,
    airport.city,
    airport.country
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return searchable.includes(normalizedQuery);
};

const handleProviderError = (response: Response, operation: string) => {
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(502, "Flight search provider authentication failed", {
      provider: "skyscanner",
      operation
    });
  }

  if (response.status === 429) {
    throw new HttpError(503, "Flight search provider rate limit exceeded", {
      provider: "skyscanner",
      operation
    });
  }

  if (!response.ok) {
    throw new HttpError(502, "Flight search provider request failed", {
      provider: "skyscanner",
      operation,
      statusCode: response.status
    });
  }
};

export const normalizeSkyscannerCarriers = (payload: CarriersResponse): SkyscannerCarrier[] => {
  const carriers = payload.carriers;

  if (!carriers) {
    return [];
  }

  const records = Array.isArray(carriers)
    ? carriers.map((carrier, index) => [String(index), carrier] as const)
    : Object.entries(carriers);

  return records
    .map(([carrierId, carrier]) => ({
      provider: "skyscanner" as const,
      carrierId,
      name: getString(carrier.name),
      iata: getString(carrier.iata),
      icao: getString(carrier.icao),
      displayCode: getString(carrier.displayCode)
    }))
    .filter((carrier) => carrier.name || carrier.iata || carrier.displayCode)
    .sort((a, b) => (a.displayCode ?? a.iata ?? a.name ?? "").localeCompare(b.displayCode ?? b.iata ?? b.name ?? ""));
};

export const normalizeSkyscannerAirports = (
  payload: GeoResponse,
  query: string,
  limit = 20
): SkyscannerAirport[] => {
  const records = toProviderPlaceRecords(payload.places);
  const placesById = new Map(records.map(({ entityId, place }) => [entityId, place]));

  return records
    .flatMap(({ entityId, place }) => {
      const type = normalizePlaceType(place.type);

      if (type !== "airport" && type !== "city") {
        return [];
      }

      const name = getString(place.name);

      if (!name) {
        return [];
      }

      const city = type === "city" ? place : getParentByType(place, placesById, "city");
      const country = getParentByType(type === "city" ? place : city ?? place, placesById, "country");
      const airport: SkyscannerAirport = {
        provider: "skyscanner",
        entityId,
        iata: getString(place.iata),
        name,
        type,
        city: getString(city?.name),
        country: getString(country?.name),
        coordinates: getCoordinates(place)
      };

      return matchesQuery(airport, query) ? [airport] : [];
    })
    .sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === "airport" ? -1 : 1;
      }

      return a.name.localeCompare(b.name);
    })
    .slice(0, limit);
};

export type SkyscannerClientInput = {
  apiKey: string;
  baseUrl: string;
  fetchImpl?: typeof fetch;
};

export const getCarriersFromSkyscanner = async ({
  apiKey,
  baseUrl,
  fetchImpl = fetch
}: SkyscannerClientInput): Promise<SkyscannerCarrier[]> => {
  const url = new URL("flights/carriers", normalizeBaseUrl(baseUrl));
  const response = await fetchImpl(url, {
    headers: {
      accept: "application/json",
      "x-api-key": apiKey
    }
  });

  handleProviderError(response, "carriers");

  return normalizeSkyscannerCarriers((await response.json()) as CarriersResponse);
};

export const getAirportsFromSkyscanner = async ({
  apiKey,
  baseUrl,
  locale,
  query,
  limit,
  fetchImpl = fetch
}: SkyscannerClientInput & {
  locale: string;
  query: string;
  limit?: number;
}): Promise<SkyscannerAirport[]> => {
  const url = new URL(`geo/hierarchy/flights/${encodeURIComponent(locale)}`, normalizeBaseUrl(baseUrl));
  const response = await fetchImpl(url, {
    headers: {
      accept: "application/json",
      "x-api-key": apiKey
    }
  });

  handleProviderError(response, "geo");

  return normalizeSkyscannerAirports((await response.json()) as GeoResponse, query, limit);
};
