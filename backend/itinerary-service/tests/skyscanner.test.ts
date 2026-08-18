import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/shared/http.js";
import {
  getAirportsFromSkyscanner,
  getCarriersFromSkyscanner,
  normalizeSkyscannerAirports,
  normalizeSkyscannerCarriers
} from "../src/integrations/skyscanner.js";

describe("Skyscanner integration", () => {
  it("normalizes provider carriers to the Casa Forte contract", () => {
    const carriers = normalizeSkyscannerCarriers({
      carriers: {
        "-32677": {
          name: "TAP Air Portugal",
          iata: "TP",
          icao: "TAP",
          displayCode: "TP"
        }
      }
    });

    expect(carriers).toEqual([
      {
        provider: "skyscanner",
        carrierId: "-32677",
        name: "TAP Air Portugal",
        iata: "TP",
        icao: "TAP",
        displayCode: "TP"
      }
    ]);
  });

  it("filters airports and keeps city/country context", () => {
    const airports = normalizeSkyscannerAirports(
      {
        places: {
          "27546010": {
            entityId: "27546010",
            name: "Portugal",
            type: "PLACE_TYPE_COUNTRY"
          },
          "27544008": {
            entityId: "27544008",
            name: "Lisboa",
            parentId: "27546010",
            type: "PLACE_TYPE_CITY"
          },
          "95565050": {
            entityId: "95565050",
            name: "Lisboa",
            parentId: "27544008",
            type: "PLACE_TYPE_AIRPORT",
            iata: "LIS",
            coordinates: {
              latitude: 38.7742,
              longitude: -9.1342
            }
          }
        }
      },
      "lis"
    );

    expect(airports).toEqual([
      {
        provider: "skyscanner",
        entityId: "95565050",
        iata: "LIS",
        name: "Lisboa",
        type: "airport",
        city: "Lisboa",
        country: "Portugal",
        coordinates: {
          latitude: 38.7742,
          longitude: -9.1342
        }
      },
      {
        provider: "skyscanner",
        entityId: "27544008",
        iata: undefined,
        name: "Lisboa",
        type: "city",
        city: "Lisboa",
        country: "Portugal",
        coordinates: undefined
      }
    ]);
  });

  it("calls Skyscanner carriers with x-api-key", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        carriers: {
          "1": {
            name: "Azul",
            iata: "AD",
            displayCode: "AD"
          }
        }
      })
    });

    const carriers = await getCarriersFromSkyscanner({
      apiKey: "test-key",
      baseUrl: "https://partners.api.skyscanner.net/apiservices/v3/",
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://partners.api.skyscanner.net/apiservices/v3/flights/carriers"),
      {
        headers: {
          accept: "application/json",
          "x-api-key": "test-key"
        }
      }
    );
    expect(carriers[0]?.displayCode).toBe("AD");
  });

  it("calls Skyscanner geo hierarchy using the requested locale", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        places: {
          "1": {
            entityId: "1",
            name: "Recife",
            type: "PLACE_TYPE_CITY",
            iata: "REC"
          }
        }
      })
    });

    const airports = await getAirportsFromSkyscanner({
      apiKey: "test-key",
      baseUrl: "https://partners.api.skyscanner.net/apiservices/v3/",
      locale: "pt-BR",
      query: "rec",
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://partners.api.skyscanner.net/apiservices/v3/geo/hierarchy/flights/pt-BR"),
      {
        headers: {
          accept: "application/json",
          "x-api-key": "test-key"
        }
      }
    );
    expect(airports[0]?.name).toBe("Recife");
  });

  it("maps provider authentication failure to an upstream error", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({})
    });

    await expect(
      getCarriersFromSkyscanner({
        apiKey: "bad-key",
        baseUrl: "https://partners.api.skyscanner.net/apiservices/v3/",
        fetchImpl: fetchMock as unknown as typeof fetch
      })
    ).rejects.toMatchObject<HttpError>({
      statusCode: 502,
      message: "Flight search provider authentication failed"
    });
  });
});
