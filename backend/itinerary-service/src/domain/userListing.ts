import { z } from "zod";
import type { Role } from "../auth/cognitoAuth.js";
import { HttpError } from "../shared/http.js";

export type UserListRole = Extract<Role, "CLIENT" | "SELLER">;

const userListQuerySchema = z.object({
  role: z.enum(["CLIENT", "SELLER"]),
  limit: z.coerce.number().int().min(1).max(60).default(25),
  nextToken: z.string().min(1).max(8192).optional()
}).strict();

const userListCursorSchema = z.discriminatedUnion("provider", [
  z.object({
    version: z.literal(1),
    provider: z.literal("cognito"),
    role: z.enum(["CLIENT", "SELLER"]),
    token: z.string().min(1).max(4096)
  }).strict(),
  z.object({
    version: z.literal(1),
    provider: z.literal("local"),
    role: z.enum(["CLIENT", "SELLER"]),
    offset: z.number().int().min(0).max(2_147_483_647)
  }).strict()
]);

export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const parseUserListQuery = (parameters: URLSearchParams): UserListQuery => {
  const keys = new Set<string>();

  for (const [key] of parameters) {
    if (keys.has(key)) {
      throw new HttpError(400, "Invalid query parameters");
    }
    keys.add(key);
  }

  const parsed = userListQuerySchema.safeParse(Object.fromEntries(parameters));

  if (!parsed.success) {
    throw new HttpError(400, "Invalid query parameters", parsed.error.flatten());
  }

  return parsed.data;
};

type UserListCursor = z.infer<typeof userListCursorSchema>;

const encodeCursor = (cursor: UserListCursor) =>
  Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");

export const encodeCognitoUserCursor = (role: UserListRole, token: string) =>
  encodeCursor({ version: 1, provider: "cognito", role, token });

export const encodeLocalUserCursor = (role: UserListRole, offset: number) =>
  encodeCursor({ version: 1, provider: "local", role, offset });

export const decodeCognitoUserCursor = (value: string | undefined, role: UserListRole) => {
  if (!value) return undefined;

  const cursor = decodeCursor(value, "cognito", role);
  if (cursor.provider !== "cognito") throw new HttpError(400, "Invalid nextToken");
  return cursor.token;
};

export const decodeLocalUserCursor = (value: string | undefined, role: UserListRole) => {
  if (!value) return 0;

  const cursor = decodeCursor(value, "local", role);
  if (cursor.provider !== "local") throw new HttpError(400, "Invalid nextToken");
  return cursor.offset;
};

const decodeCursor = (value: string, provider: UserListCursor["provider"], role: UserListRole) => {
  try {
    if (value.length > 8192 || !/^[A-Za-z0-9_-]+$/.test(value)) {
      throw new Error("Invalid cursor encoding");
    }

    const decoded = Buffer.from(value, "base64url");
    if (decoded.toString("base64url") !== value) {
      throw new Error("Invalid cursor encoding");
    }

    const parsed = userListCursorSchema.safeParse(JSON.parse(decoded.toString("utf8")));
    if (!parsed.success || parsed.data.provider !== provider || parsed.data.role !== role) {
      throw new Error("Invalid cursor scope");
    }

    return parsed.data;
  } catch {
    throw new HttpError(400, "Invalid nextToken");
  }
};
