import { Amplify } from "aws-amplify";
import { confirmSignIn, fetchAuthSession, signIn, signOut, getCurrentUser } from "aws-amplify/auth";
import * as SecureStore from "expo-secure-store";
import { env } from "@config/env";

const localSessionKey = "casa_forte_local_session_v1";

type LocalSession = {
  accessToken: string;
  idToken?: string;
  expiresAt: number;
  user: {
    username: string;
    userId: string;
    role?: "CLIENT" | "SELLER" | "ADMIN";
  };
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
      username?: string;
      userId?: string;
      role?: "CLIENT" | "SELLER" | "ADMIN";
    };
  };
  error?: {
    message?: string;
  };
};

export type MobileAuthRole = "ADMIN" | "SELLER" | "CLIENT";

const isMobileAuthRole = (value: unknown): value is MobileAuthRole =>
  value === "ADMIN" || value === "SELLER" || value === "CLIENT";

const getRoleFromGroups = (groups: unknown): MobileAuthRole | undefined => {
  const groupNames = Array.isArray(groups)
    ? groups.filter((group): group is string => typeof group === "string")
    : typeof groups === "string"
      ? [groups]
      : [];

  if (groupNames.includes("ADMIN")) return "ADMIN";
  if (groupNames.includes("SELLER")) return "SELLER";
  if (groupNames.includes("CLIENT")) return "CLIENT";
  return undefined;
};

const isPlaceholder = (value: string) =>
  !value.trim() || value.includes("xxxxxxxx") || value.includes("example.com");

const assertAuthConfigured = () => {
  if (isPlaceholder(env.cognitoUserPoolId) || isPlaceholder(env.cognitoUserPoolClientId)) {
    throw new Error(
      "Configure EXPO_PUBLIC_COGNITO_USER_POOL_ID e EXPO_PUBLIC_COGNITO_USER_POOL_CLIENT_ID com os outputs do deploy."
    );
  }
};

const isLocalAuthEnabled = () => env.authProvider === "local";

const getStoredLocalSession = async () => {
  const raw = await SecureStore.getItemAsync(localSessionKey);

  if (!raw) {
    return null;
  }

  try {
    const session = JSON.parse(raw) as LocalSession;

    if (!session.accessToken || session.expiresAt <= Date.now()) {
      await SecureStore.deleteItemAsync(localSessionKey);
      return null;
    }

    return session;
  } catch {
    await SecureStore.deleteItemAsync(localSessionKey);
    return null;
  }
};

const signInLocal = async (input: SignInInput) => {
  const response = await fetch(`${env.apiBaseUrl.replace(/\/+$/, "")}/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify({
      email: input.username.trim(),
      password: input.password
    })
  });
  const body = (await response.json().catch(() => ({}))) as LocalLoginResponse;
  const user = body.data?.user;
  const accessToken = body.data?.accessToken;

  if (!response.ok || !user || !accessToken) {
    throw new Error(body.error?.message ?? "Nao foi possivel entrar no servidor local.");
  }

  const session: LocalSession = {
    accessToken,
    idToken: body.data?.idToken ?? accessToken,
    expiresAt: body.data?.expiresAt ?? Date.now() + 7 * 24 * 60 * 60 * 1000,
    user: {
      username: user.username ?? user.email ?? input.username,
      userId: user.clientId ?? user.userId ?? user.email ?? input.username,
      role: user.role
    }
  };

  await SecureStore.setItemAsync(localSessionKey, JSON.stringify(session));

  return {
    isSignedIn: true as const,
    nextStep: {
      signInStep: "DONE" as const
    }
  };
};

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: env.cognitoUserPoolId,
      userPoolClientId: env.cognitoUserPoolClientId,
      loginWith: {
        email: true,
        username: true
      }
    }
  }
});

export type SignInInput = {
  username: string;
  password: string;
};

const signInStepMessages: Record<string, string> = {
  CONFIRM_SIGN_IN_WITH_EMAIL_CODE:
    "Este acesso precisa de um codigo enviado por e-mail. Fale com a equipe Casa Forte para concluir.",
  CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED:
    "Este acesso precisa definir uma nova senha antes de entrar.",
  CONFIRM_SIGN_IN_WITH_PASSWORD: "Informe a senha para continuar.",
  CONFIRM_SIGN_IN_WITH_SMS_CODE:
    "Este acesso precisa de um codigo enviado por SMS. Fale com a equipe Casa Forte para concluir.",
  CONFIRM_SIGN_IN_WITH_TOTP_CODE:
    "Este acesso precisa do codigo do aplicativo autenticador. Fale com a equipe Casa Forte para concluir.",
  CONFIRM_SIGN_UP:
    "Seu cadastro ainda precisa ser confirmado. Verifique seu e-mail ou fale com a Casa Forte.",
  CONTINUE_SIGN_IN_WITH_EMAIL_SETUP:
    "Este acesso precisa configurar e-mail antes de entrar. Fale com a equipe Casa Forte.",
  CONTINUE_SIGN_IN_WITH_FIRST_FACTOR_SELECTION:
    "Este acesso precisa escolher uma forma de entrada. Fale com a equipe Casa Forte.",
  CONTINUE_SIGN_IN_WITH_MFA_SELECTION:
    "Este acesso precisa escolher uma verificacao de seguranca. Fale com a equipe Casa Forte.",
  CONTINUE_SIGN_IN_WITH_MFA_SETUP_SELECTION:
    "Este acesso precisa configurar verificacao de seguranca. Fale com a equipe Casa Forte.",
  CONTINUE_SIGN_IN_WITH_TOTP_SETUP:
    "Este acesso precisa configurar um aplicativo autenticador. Fale com a equipe Casa Forte.",
  RESET_PASSWORD: "Este acesso precisa redefinir a senha antes de entrar."
};

export const getSignInStepMessage = (step?: string) =>
  step
    ? signInStepMessages[step] ??
      "Nao foi possivel concluir a entrada automaticamente. Fale com a equipe Casa Forte."
    : "Nao foi possivel concluir a entrada agora.";

export const authService = {
  async signIn(input: SignInInput) {
    if (isLocalAuthEnabled()) {
      return signInLocal(input);
    }

    assertAuthConfigured();

    try {
      await signOut();
    } catch {
      // Ignore stale or missing sessions before starting a fresh sign-in.
    }

    let output = await signIn({
      username: input.username,
      password: input.password,
      options: {
        authFlowType: "USER_PASSWORD_AUTH"
      }
    });

    if (
      !output.isSignedIn &&
      output.nextStep.signInStep === "CONTINUE_SIGN_IN_WITH_MFA_SELECTION" &&
      output.nextStep.allowedMFATypes?.includes("TOTP")
    ) {
      output = await confirmSignIn({ challengeResponse: "TOTP" });
    }

    return output;
  },

  async confirmMfaCode(code: string) {
    const normalizedCode = code.replace(/\s/g, "");

    if (!/^\d{6}$/.test(normalizedCode)) {
      throw new Error("Informe o código de seis dígitos do aplicativo autenticador.");
    }

    return confirmSignIn({ challengeResponse: normalizedCode });
  },

  async signOut() {
    if (isLocalAuthEnabled()) {
      const session = await getStoredLocalSession();
      if (session) {
        try {
          await fetch(`${env.apiBaseUrl.replace(/\/+$/, "")}/auth/logout`, {
            method: "POST",
            headers: {
              authorization: `Bearer ${session.accessToken}`
            }
          });
        } catch {
          // Clear the client session even when the local server cannot be reached.
        }
      }
      await SecureStore.deleteItemAsync(localSessionKey);
      return;
    }

    await signOut();
  },

  async getCurrentUser() {
    if (isLocalAuthEnabled()) {
      const session = await getStoredLocalSession();

      if (!session) {
        throw new Error("Sessao local nao encontrada");
      }

      if (!isMobileAuthRole(session.user.role)) {
        await authService.signOut();
        throw new Error("A conta não tem um perfil de acesso válido para o app Casa Forte.");
      }

      return session.user;
    }

    assertAuthConfigured();

    const session = await fetchAuthSession();
    const role = getRoleFromGroups(session.tokens?.accessToken?.payload["cognito:groups"]);

    if (!role) {
      await authService.signOut();
      throw new Error("A conta não tem um perfil de acesso válido para o app Casa Forte.");
    }

    return { ...(await getCurrentUser()), role };
  },

  async getAccessToken() {
    if (isLocalAuthEnabled()) {
      const session = await getStoredLocalSession();
      return session?.accessToken ?? null;
    }

    assertAuthConfigured();

    const session = await fetchAuthSession();
    return session.tokens?.accessToken?.toString() ?? null;
  },

  async getIdToken() {
    if (isLocalAuthEnabled()) {
      const session = await getStoredLocalSession();
      return session?.idToken ?? session?.accessToken ?? null;
    }

    assertAuthConfigured();

    const session = await fetchAuthSession();
    return session.tokens?.idToken?.toString() ?? null;
  }
};
