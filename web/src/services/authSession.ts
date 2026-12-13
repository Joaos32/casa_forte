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
  Session?: string;
};

type CognitoApiError = {
  message?: string;
  __type?: string;
};

export type MfaChallenge = {
  type: "totp";
  step: "setup" | "verify";
  username: string;
  secretCode?: string;
};

export type LoginResult =
  | { kind: "authenticated"; session: AuthState }
  | { kind: "challenge"; challenge: MfaChallenge };

type PendingMfaChallenge = MfaChallenge & { session: string };

let pendingMfaChallenge: PendingMfaChallenge | null = null;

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

export const revokeLocalSession = async (accessToken?: string) => {
  if (env.authProvider !== "local" || !accessToken) {
    return;
  }

  try {
    await fetch(`${env.apiBaseUrl.replace(/\/+$/, "")}/auth/logout`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
      },
    });
  } catch {
    // Client logout still completes when the local server is unavailable.
  }
};

const cognitoRequest = async <T extends object>(target: string, payload: object) => {
  const response = await fetch(`https://cognito-idp.${env.awsRegion}.amazonaws.com/`, {
    method: "POST",
    headers: {
      "content-type": "application/x-amz-json-1.1",
      "x-amz-target": `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => ({}))) as T & CognitoApiError;

  if (!response.ok) {
    throw new Error(body.message ?? "Nao foi possivel concluir a autenticacao Cognito.");
  }

  return body;
};

const authenticatedSession = (email: string, result?: CognitoInitiateAuthResponse["AuthenticationResult"]) => {
  const accessToken = result?.AccessToken;
  const idToken = result?.IdToken;

  if (!accessToken || !idToken) {
    throw new Error("Resposta de autenticacao sem tokens.");
  }

  return buildSession(email, accessToken, idToken, result?.ExpiresIn ?? 3600);
};

export const signInWithCognito = async (email: string, password: string): Promise<LoginResult> => {
  pendingMfaChallenge = null;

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
      kind: "authenticated",
      session: {
        mode: user.mode ?? "client",
        username: user.username ?? user.email ?? email.trim(),
        email: user.email ?? email.trim().toLowerCase(),
        clientId: user.clientId ?? user.userId ?? user.email ?? email.trim().toLowerCase(),
        accessToken,
        idToken: body.data?.idToken ?? accessToken,
        expiresAt: body.data?.expiresAt ?? Date.now() + 7 * 24 * 60 * 60 * 1000,
        isRemote: true,
      },
    };
  }

  const body = await cognitoRequest<CognitoInitiateAuthResponse>("InitiateAuth", {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: env.cognitoUserPoolClientId,
      AuthParameters: {
        USERNAME: email.trim(),
        PASSWORD: password,
      },
  });

  if (body.ChallengeName) {
    if (!body.Session || !["MFA_SETUP", "SOFTWARE_TOKEN_MFA"].includes(body.ChallengeName)) {
      throw new Error("O Cognito solicitou uma etapa de autenticacao ainda nao suportada.");
    }

    if (body.ChallengeName === "SOFTWARE_TOKEN_MFA") {
      const challenge: PendingMfaChallenge = {
        type: "totp",
        step: "verify",
        username: email.trim(),
        session: body.Session,
      };
      pendingMfaChallenge = challenge;
      return { kind: "challenge", challenge };
    }

    const setup = await cognitoRequest<{ SecretCode?: string; Session?: string }>(
      "AssociateSoftwareToken",
      { Session: body.Session }
    );

    if (!setup.SecretCode || !setup.Session) {
      throw new Error("O Cognito nao retornou os dados para configurar o autenticador.");
    }

    const challenge: PendingMfaChallenge = {
      type: "totp",
      step: "setup",
      username: email.trim(),
      session: setup.Session,
      secretCode: setup.SecretCode,
    };
    pendingMfaChallenge = challenge;
    return { kind: "challenge", challenge };
  }

  return {
    kind: "authenticated",
    session: authenticatedSession(email.trim().toLowerCase(), body.AuthenticationResult),
  };
};

export const completeMfaChallenge = async (code: string): Promise<AuthState> => {
  const challenge = pendingMfaChallenge;

  if (!challenge) {
    throw new Error("A etapa de autenticacao expirou. Entre novamente.");
  }

  const cleanCode = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error("Informe o codigo de 6 digitos do autenticador.");
  }

  let challengeName: "MFA_SETUP" | "SOFTWARE_TOKEN_MFA";
  let session = challenge.session;
  let responses: Record<string, string>;

  if (challenge.step === "setup") {
    const verification = await cognitoRequest<{ Session?: string; Status?: string }>(
      "VerifySoftwareToken",
      { Session: session, UserCode: cleanCode, FriendlyDeviceName: "Casa Forte Portal" }
    );

    if (verification.Status !== "SUCCESS" || !verification.Session) {
      throw new Error("Nao foi possivel validar o codigo do autenticador. Confira o horario do celular e tente novamente.");
    }

    challengeName = "MFA_SETUP";
    session = verification.Session;
    responses = { USERNAME: challenge.username };
  } else {
    challengeName = "SOFTWARE_TOKEN_MFA";
    responses = {
      USERNAME: challenge.username,
      SOFTWARE_TOKEN_MFA_CODE: cleanCode,
    };
  }

  const response = await cognitoRequest<CognitoInitiateAuthResponse>("RespondToAuthChallenge", {
    ChallengeName: challengeName,
    ClientId: env.cognitoUserPoolClientId,
    Session: session,
    ChallengeResponses: responses,
  });

  if (response.ChallengeName) {
    throw new Error("O Cognito solicitou outra etapa de autenticacao nao suportada.");
  }

  pendingMfaChallenge = null;
  return authenticatedSession(challenge.username.toLowerCase(), response.AuthenticationResult);
};

export const cancelMfaChallenge = () => {
  pendingMfaChallenge = null;
};
