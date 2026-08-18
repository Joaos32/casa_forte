import { describe, expect, it } from "vitest";
import { extractBearerToken } from "../src/auth/cognitoAuth.js";
import { HttpError } from "../src/shared/http.js";

describe("extractBearerToken", () => {
  it("extracts bearer token case-insensitively", () => {
    expect(extractBearerToken({ authorization: "Bearer abc.def" })).toBe("abc.def");
    expect(extractBearerToken({ Authorization: "bearer token" })).toBe("token");
  });

  it("throws 401 when the authorization header is missing", () => {
    expect(() => extractBearerToken({})).toThrow(HttpError);
    expect(() => extractBearerToken({})).toThrow("Missing Bearer token");
  });
});
