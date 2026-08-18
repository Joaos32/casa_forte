import { apiClient } from "@services/api/apiClient";
import type { ApiResponse, ListTripsResponse, Trip } from "./types";

export const tripsApi = {
  async list(limit = 20): Promise<Trip[]> {
    const response = await apiClient.get<ApiResponse<ListTripsResponse>>("/trips", {
      params: { limit }
    });

    return response.data.data.trips;
  }
};
