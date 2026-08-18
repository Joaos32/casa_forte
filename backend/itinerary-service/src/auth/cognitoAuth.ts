import { CognitoJwtVerifier } from "aws-jwt-verify";
import { config } from "../shared/config.js";
import { HttpError } from "../shared/http.js";

export type Role = "CLIENT" | "SELLER" | "ADMIN";

export type AuthenticatedUser = {
  userId: string;
  username?: string;
  roles: Role[];
  rawClaims: Record<string, unknown>;
};

const verifier = CognitoJwtVerifier.create({
  userPoolId: config.userPoolId,
  tokenUse: "access",
  clientId: config.userPoolClientId
});

const toRoles = (groupsClaim: unknown): Role[] => {
  const groups = Array.isArray(groupsClaim)
    ? groupsClaim
    : typeof groupsClaim === "string"
      ? [groupsClaim]
      : [];

  return groups.filter((group): group is Role =>
    typeof group === "string" && ["CLIENT", "SELLER", "ADMIN"].includes(group)
  );
};

export const extractBearerToken = (headers: Record<string, string | undefined>) => {
  const header = headers.authorization ?? headers.Authorization;
  const match = header?.match(/^Bearer\s+(.+)$/i);

  if (!match?.[1]) {
    throw new HttpError(401, "Missing Bearer token");
  }

  return match[1];
};

export const authenticate = async (
  headers: Record<string, string | undefined>
): Promise<AuthenticatedUser> => {
  const token = extractBearerToken(headers);

  try {
    const claims = await verifier.verify(token);
    const userId = claims.sub;

    if (!userId) {
      throw new HttpError(401, "Token does not contain user subject");
    }

    return {
      userId,
      username: claims.username,
      roles: toRoles(claims["cognito:groups"]),
      rawClaims: claims as Record<string, unknown>
    };
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }

    throw new HttpError(401, "Invalid or expired token");
  }
};

export const hasRole = (user: AuthenticatedUser, role: Role) =>
  user.roles.includes(role);
