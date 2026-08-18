import { apiClient } from "@services/api/apiClient";
import type { ApiResponse, CreateItineraryInput, Itinerary } from "./types";

export const itineraryApi = {
  async create(input: CreateItineraryInput): Promise<Itinerary> {
    const { tripId, ...payload } = input;
    const response = await apiClient.post<ApiResponse<Itinerary>>(
      `/trips/${tripId}/itineraries`,
      payload
    );

    return response.data.data;
  }
};
