import { env } from "../config/env";
import type { AuthMode, AuthState } from "../types";

const STORAGE_KEY = "casa-forte-cognito-session-v1";

type CognitoInitiateAuthResponse = {
  AuthenticationResult?: {
    AccessToken?: string;
    IdToken?: string;
    ExpiresIn?: number;
  };
  ChallengeName?: string;
};

type LocalLoginResponse = {
  success?: boolean;
  data?: {
    accessToken?: string;
    idToken?: string;
    expiresAt?: number;
    user?: {
      clientId?: string;
      email?: string;
      mode?: AuthMode;
      username?: string;
      userId?: string;
    };
  };
  error?: {
    message?: string;
  };
};

const decodeBase64Url = (value: string) => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  return window.atob(padded);
};

const parseJwtPayload = (token: string): Record<string, unknown> => {
  const [, payload] = token.split(".");

  if (!payload) {
    return {};
  }

  try {
    return JSON.parse(decodeBase64Url(payload)) as Record<string, unknown>;
  } catch {
    return {};
  }
};

const claimAsString = (claims: Record<string, unknown>, key: string) => {
  const value = claims[key];
  return typeof value === "string" ? value : undefined;
};

const getGroups = (claims: Record<string, unknown>) => {
  const groups = claims["cognito:groups"];

  if (Array.isArray(groups)) {
    return groups.filter((group): group is string => typeof group === "string");
  }

  return typeof groups === "string" ? [groups] : [];
};

const getAuthMode = (groups: string[]): AuthMode => {
  if (groups.includes("ADMIN")) {
    return "admin";
  }

  if (groups.includes("SELLER")) {
    return "seller";
  }

  return "client";
};

const buildSession = (
  email: string,
  accessToken: string,
  idToken: string,
  expiresInSeconds: number
): AuthState => {
  const accessClaims = parseJwtPayload(accessToken);
  const idClaims = parseJwtPayload(idToken);
  const groups = getGroups(accessClaims);
  const mode = getAuthMode(groups);
  const username =
    claimAsString(idClaims, "name") ??
    claimAsString(idClaims, "email") ??
    claimAsString(accessClaims, "username") ??
    email;
  const clientId = claimAsString(accessClaims, "sub") ?? claimAsString(idClaims, "sub") ?? email;

  return {
    mode,
    username,
    email: claimAsString(idClaims, "email") ?? email,
    clientId,
    accessToken,
    idToken,
    expiresAt: Date.now() + expiresInSeconds * 1000,
    isRemote: true,
  };
};

export const loadStoredAuthSession = (): AuthState | null => {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const session = raw ? (JSON.parse(raw) as AuthState) : null;

    if (!session?.accessToken || !session.expiresAt || session.expiresAt <= Date.now()) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return session;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
};

export const saveAuthSession = (session: AuthState) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
};

export const clearAuthSession = () => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
};

export const signInWithCognito = async (email: string, password: string): Promise<AuthState> => {
  if (env.authProvider === "local") {
    const response = await fetch(`${env.apiBaseUrl.replace(/\/+$/, "")}/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as LocalLoginResponse;
    const user = body.data?.user;
    const accessToken = body.data?.accessToken;

    if (!response.ok || !accessToken || !user) {
      throw new Error(body.error?.message ?? "Nao foi possivel autenticar no servidor local.");
    }

    return {
      mode: user.mode ?? "client",
      username: user.username ?? user.email ?? email.trim(),
      email: user.email ?? email.trim().toLowerCase(),
      clientId: user.clientId ?? user.userId ?? user.email ?? email.trim().toLowerCase(),
      accessToken,
      idToken: body.data?.idToken ?? accessToken,
      expiresAt: body.data?.expiresAt ?? Date.now() + 7 * 24 * 60 * 60 * 1000,
      isRemote: true,
    };
  }

  const response = await fetch(`https://cognito-idp.${env.awsRegion}.amazonaws.com/`, {
    method: "POST",
    headers: {
      "content-type": "application/x-amz-json-1.1",
      "x-amz-target": "AWSCognitoIdentityProviderService.InitiateAuth",
    },
    body: JSON.stringify({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: env.cognitoUserPoolClientId,
      AuthParameters: {
        USERNAME: email.trim(),
        PASSWORD: password,
      },
    }),
  });

  const body = (await response.json().catch(() => ({}))) as CognitoInitiateAuthResponse & {
    message?: string;
  };

  if (!response.ok) {
    throw new Error(body.message ?? "Nao foi possivel autenticar no Cognito.");
  }

  if (body.ChallengeName) {
    throw new Error(`Login exige desafio Cognito ainda nao suportado: ${body.ChallengeName}`);
  }

  const accessToken = body.AuthenticationResult?.AccessToken;
  const idToken = body.AuthenticationResult?.IdToken;
  const expiresIn = body.AuthenticationResult?.ExpiresIn ?? 3600;

  if (!accessToken || !idToken) {
    throw new Error("Resposta de autenticacao sem tokens.");
  }

  return buildSession(email.trim().toLowerCase(), accessToken, idToken, expiresIn);
};
