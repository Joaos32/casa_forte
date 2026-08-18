import { apiClient } from "@services/api/apiClient";
import type {
  ApiResponse,
  FlightSearchAirport,
  FlightSearchCarrier,
  FlightStatus,
  GetFlightStatusResponse,
  ListCarriersResponse,
  SearchAirportsResponse
} from "./types";

export const flightsApi = {
  async getStatus(flightNumber: string, date?: string): Promise<FlightStatus> {
    const response = await apiClient.get<ApiResponse<GetFlightStatusResponse>>(
      `/integrations/flights/${encodeURIComponent(flightNumber)}/status`,
      {
        params: date ? { date } : undefined
      }
    );

    return response.data.data.flight;
  },

  async searchAirports(query: string, locale = "pt-BR"): Promise<FlightSearchAirport[]> {
    const response = await apiClient.get<ApiResponse<SearchAirportsResponse>>(
      "/integrations/airports",
      {
        params: {
          query,
          locale
        }
      }
    );

    return response.data.data.airports;
  },

  async listCarriers(): Promise<FlightSearchCarrier[]> {
    const response =
      await apiClient.get<ApiResponse<ListCarriersResponse>>("/integrations/carriers");

    return response.data.data.carriers;
  }
};
