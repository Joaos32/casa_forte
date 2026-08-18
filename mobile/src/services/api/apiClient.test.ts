import type { AxiosHeaders, AxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn()
}));

vi.mock("@services/auth/authService", () => ({
  authService: {
    getAccessToken: mocks.getAccessToken
  }
}));

const { apiClient } = await import("./apiClient");

const getHeader = (headers: AxiosRequestConfig["headers"], key: string) => {
  const maybeAxiosHeaders = headers as AxiosHeaders | undefined;

  if (typeof maybeAxiosHeaders?.get === "function") {
    return maybeAxiosHeaders.get(key);
  }

  return (headers as Record<string, string> | undefined)?.[key];
};

describe("apiClient", () => {
  beforeEach(() => {
    apiClient.defaults.adapter = async (config) => ({
      data: {
        authorization: getHeader(config.headers, "Authorization")
      },
      status: 200,
      statusText: "OK",
      headers: {},
      config
    });
  });

  it("injects the access token as a Bearer token", async () => {
    mocks.getAccessToken.mockResolvedValue("jwt-token");

    const response = await apiClient.get("/health");

    expect(response.data.authorization).toBe("Bearer jwt-token");
  });

  it("does not inject Authorization when no token is available", async () => {
    mocks.getAccessToken.mockResolvedValue(null);

    const response = await apiClient.get("/health");

    expect(response.data.authorization).toBeUndefined();
  });
});
