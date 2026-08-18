import { describe, expect, it } from "vitest";
import { HttpError, created, errorResponse, ok } from "../src/shared/http.js";

describe("http response helpers", () => {
  it("formats successful responses consistently", () => {
    expect(JSON.parse(ok({ value: 1 }, "req_1").body ?? "{}")).toEqual({
      success: true,
      data: { value: 1 },
      requestId: "req_1"
    });

    expect(created({ id: "itinerary_1" }).statusCode).toBe(201);
  });

  it("formats known HttpError responses", () => {
    const response = errorResponse(new HttpError(403, "Forbidden", { role: "CLIENT" }), "req_2");
    const body = JSON.parse(response.body ?? "{}");

    expect(response.statusCode).toBe(403);
    expect(body).toEqual({
      success: false,
      error: {
        message: "Forbidden",
        details: { role: "CLIENT" }
      },
      requestId: "req_2"
    });
  });
});
