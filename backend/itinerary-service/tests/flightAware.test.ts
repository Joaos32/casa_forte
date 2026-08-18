import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/shared/http.js";
import {
  getFlightStatusFromFlightAware,
  normalizeFlightAwareFlight,
  selectFlightAwareFlight
} from "../src/integrations/flightAware.js";

describe("FlightAware integration", () => {
  it("normalizes provider flight data to the Casa Forte contract", () => {
    const status = normalizeFlightAwareFlight(
      {
        ident_iata: "TP12",
        fa_flight_id: "TP12-20260911",
        status: "Scheduled",
        origin: { code_iata: "REC" },
        destination: { code_iata: "LIS" },
        scheduled_out: "2026-09-11T21:45:00Z",
        estimated_out: "2026-09-11T21:55:00Z",
        scheduled_in: "2026-09-12T09:20:00Z",
        gate_origin: "08",
        terminal_origin: "1",
        aircraft_type: "A321"
      },
      "TP12",
      new Date("2026-06-18T01:30:00Z")
    );

    expect(status).toEqual({
      provider: "flightaware",
      providerFlightId: "TP12-20260911",
      flightNumber: "TP12",
      status: "SCHEDULED",
      providerStatus: "Scheduled",
      isConfirmed: true,
      isCancelled: false,
      isDelayed: true,
      punctuality: "DELAYED",
      originIata: "REC",
      destinationIata: "LIS",
      scheduledDeparture: "2026-09-11T21:45:00Z",
      estimatedDeparture: "2026-09-11T21:55:00Z",
      actualDeparture: undefined,
      scheduledArrival: "2026-09-12T09:20:00Z",
      estimatedArrival: undefined,
      actualArrival: undefined,
      departureDelayMinutes: 10,
      arrivalDelayMinutes: undefined,
      delayMinutes: 10,
      departureGate: "08",
      arrivalGate: undefined,
      gate: "08",
      departureTerminal: "1",
      arrivalTerminal: undefined,
      terminal: "1",
      aircraftType: "A321",
      observation: "Voo atrasado em aproximadamente 10 minutos.",
      lastUpdatedAt: "2026-06-18T01:30:00.000Z"
    });
  });

  it("marks cancelled flights and exposes a clear passenger observation", () => {
    const status = normalizeFlightAwareFlight(
      {
        ident_iata: "TP12",
        status: "Cancelled",
        scheduled_out: "2026-09-11T21:45:00Z"
      },
      "TP12",
      new Date("2026-06-18T01:30:00Z")
    );

    expect(status).toMatchObject({
      status: "CANCELLED",
      providerStatus: "Cancelled",
      isConfirmed: false,
      isCancelled: true,
      isDelayed: false,
      punctuality: "UNKNOWN",
      observation: "Voo cancelado. Confirme alternativas com a companhia aerea."
    });
  });

  it("selects the flight matching the requested operational date", () => {
    const selected = selectFlightAwareFlight(
      [
        { ident: "TP12", scheduled_out: "2026-09-10T21:45:00Z" },
        { ident: "TP12", scheduled_out: "2026-09-11T21:45:00Z" }
      ],
      "2026-09-11"
    );

    expect(selected?.scheduled_out).toBe("2026-09-11T21:45:00Z");
  });

  it("calls FlightAware with x-apikey and returns normalized flight status", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        flights: [
          {
            ident: "TP12",
            status: "En Route",
            origin: { code_iata: "REC" },
            destination: { code_iata: "LIS" },
            actual_out: "2026-09-11T21:47:00Z"
          }
        ]
      })
    });

    const status = await getFlightStatusFromFlightAware({
      apiKey: "test-key",
      baseUrl: "https://aeroapi.flightaware.com/aeroapi/",
      flightNumber: "TP12",
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://aeroapi.flightaware.com/aeroapi/flights/TP12?max_pages=1"),
      {
        headers: {
          accept: "application/json",
          "x-apikey": "test-key"
        }
      }
    );
    expect(status.status).toBe("IN_FLIGHT");
    expect(status.observation).toBe("Voo em andamento.");
  });

  it("maps provider authentication failure to an upstream error", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({})
    });

    await expect(
      getFlightStatusFromFlightAware({
        apiKey: "bad-key",
        baseUrl: "https://aeroapi.flightaware.com/aeroapi/",
        flightNumber: "TP12",
        fetchImpl: fetchMock as unknown as typeof fetch
      })
    ).rejects.toMatchObject<HttpError>({
      statusCode: 502,
      message: "Flight provider authentication failed"
    });
  });
});
