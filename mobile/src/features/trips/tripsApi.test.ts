import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn()
}));

vi.mock("@services/api/apiClient", () => ({
  apiClient: {
    get: mocks.get
  }
}));

const { tripsApi } = await import("./tripsApi");

describe("tripsApi", () => {
  it("lists trips through the API Gateway route", async () => {
    mocks.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          trips: [
            {
              tripId: "trip_001",
              destination: "Paris",
              status: "CONFIRMED",
              clientId: "client_001"
            }
          ]
        }
      }
    });

    await expect(tripsApi.list(10)).resolves.toEqual([
      {
        tripId: "trip_001",
        destination: "Paris",
        status: "CONFIRMED",
        clientId: "client_001"
      }
    ]);

    expect(mocks.get).toHaveBeenCalledWith("/trips", {
      params: { limit: 10 }
    });
  });
});
