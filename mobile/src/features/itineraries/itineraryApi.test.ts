import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  post: vi.fn()
}));

vi.mock("@services/api/apiClient", () => ({
  apiClient: {
    post: mocks.post
  }
}));

const { itineraryApi } = await import("./itineraryApi");

describe("itineraryApi", () => {
  it("creates an itinerary through the API Gateway route", async () => {
    mocks.post.mockResolvedValue({
      data: {
        success: true,
        data: {
          itineraryId: "it_001",
          tripId: "trip_001",
          title: "Roteiro Paris",
          status: "ACTIVE",
          createdAt: "2026-05-30T12:00:00.000Z",
          documentRefs: []
        }
      }
    });

    await expect(
      itineraryApi.create({
        tripId: "trip_001",
        title: "Roteiro Paris",
        days: [
          {
            date: "2026-09-11",
            activities: [
              {
                time: "10:30",
                title: "Transfer",
                type: "TRANSFER"
              }
            ]
          }
        ],
        documentIds: ["doc_001"]
      })
    ).resolves.toEqual({
      itineraryId: "it_001",
      tripId: "trip_001",
      title: "Roteiro Paris",
      status: "ACTIVE",
      createdAt: "2026-05-30T12:00:00.000Z",
      documentRefs: []
    });

    expect(mocks.post).toHaveBeenCalledWith("/trips/trip_001/itineraries", {
      title: "Roteiro Paris",
      days: [
        {
          date: "2026-09-11",
          activities: [
            {
              time: "10:30",
              title: "Transfer",
              type: "TRANSFER"
            }
          ]
        }
      ],
      documentIds: ["doc_001"]
    });
  });
});
