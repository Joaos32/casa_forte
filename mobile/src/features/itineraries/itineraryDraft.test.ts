import { describe, expect, it } from "vitest";
import {
  buildCreateItineraryInput,
  buildItineraryTitle,
  buildQuoteRequestMessage,
  itineraryDestinationOptions,
  validateItineraryDraft,
  type ItineraryDraft
} from "./itineraryDraft";
import type { Trip } from "@features/trips/types";

const draft: ItineraryDraft = {
  country: "Portugal",
  city: "Lisboa",
  requestedStartDate: "2026-07-10",
  requestedEndDate: "2026-07-20",
  selectedActivityKeys: ["tour-city", "restaurant", "transfer"],
  notes: "Preferencia por guia privativo"
};

const trip: Trip = {
  tripId: "trip_001",
  destination: "Lisboa - Portugal",
  status: "CONFIRMED",
  clientId: "client_001"
};

describe("itineraryDraft", () => {
  it("lists the full ISO country and territory set for destination selection", () => {
    expect(itineraryDestinationOptions.length).toBeGreaterThanOrEqual(249);
  });

  it("uses readable country names instead of country codes as primary labels", () => {
    expect(
      itineraryDestinationOptions.filter((option) => option.country === option.countryCode)
    ).toEqual([]);
    expect(itineraryDestinationOptions).toEqual(
      expect.arrayContaining([expect.objectContaining({ countryCode: "BR", country: "Brasil" })])
    );
  });

  it("builds the itinerary title from city and country", () => {
    expect(buildItineraryTitle(draft)).toBe("Roteiro Lisboa - Portugal");
  });

  it("validates destination, requested dates and selected activities", () => {
    expect(validateItineraryDraft({ ...draft, country: "" })).toBe(
      "Selecione o pais do roteiro."
    );
    expect(validateItineraryDraft({ ...draft, city: "" })).toBe(
      "Selecione a cidade do roteiro."
    );
    expect(validateItineraryDraft({ ...draft, requestedStartDate: "" })).toBe(
      "Selecione o dia de inicio e o dia final da viagem."
    );
    expect(validateItineraryDraft({ ...draft, requestedEndDate: "2026-07-01" })).toBe(
      "O dia final da viagem deve ser depois do inicio."
    );
    expect(validateItineraryDraft({ ...draft, selectedActivityKeys: [] })).toBe(
      "Selecione pelo menos uma atividade."
    );
  });

  it("builds the API payload from the guided quote request", () => {
    expect(buildCreateItineraryInput("trip_001", draft)).toEqual({
      tripId: "trip_001",
      title: "Roteiro Lisboa - Portugal",
      days: [
        {
          date: "2026-07-10",
          summary:
            "Periodo solicitado: 2026-07-10 a 2026-07-20. Observacoes: Preferencia por guia privativo",
          activities: [
            {
              title: "City tour",
              type: "TOUR",
              location: { name: "Lisboa, Portugal" }
            },
            {
              title: "Restaurantes",
              type: "RESTAURANT",
              location: { name: "Lisboa, Portugal" }
            },
            {
              title: "Transfer privativo",
              type: "TRANSFER",
              location: { name: "Lisboa, Portugal" }
            }
          ]
        }
      ]
    });
  });

  it("summarizes the request for the consultant quote message", () => {
    const message = buildQuoteRequestMessage(trip, draft);

    expect(message).toContain("Destino desejado: Lisboa, Portugal");
    expect(message).toContain("Periodo desejado: 10/07/2026 a 20/07/2026");
    expect(message).toContain("- City tour");
    expect(message).toContain("- Restaurantes");
    expect(message).toContain("Observacoes: Preferencia por guia privativo");
  });

  it("accepts a city typed by the client even when it is not in suggestions", () => {
    const customDraft: ItineraryDraft = {
      ...draft,
      country: "Islandia",
      city: "Akureyri"
    };

    expect(buildCreateItineraryInput("trip_001", customDraft).days[0].activities[0].location).toEqual({
      name: "Akureyri, Islandia"
    });
    expect(buildQuoteRequestMessage(trip, customDraft)).toContain(
      "Destino desejado: Akureyri, Islandia"
    );
  });
});
