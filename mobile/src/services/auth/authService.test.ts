import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  configure: vi.fn(),
  fetchAuthSession: vi.fn(),
  signIn: vi.fn(),
  confirmSignIn: vi.fn(),
  signOut: vi.fn(),
  getCurrentUser: vi.fn(),
  secureStore: {
    deleteItemAsync: vi.fn(),
    getItemAsync: vi.fn(),
    setItemAsync: vi.fn()
  },
  fetch: vi.fn()
}));

vi.mock("aws-amplify", () => ({
  Amplify: {
    configure: mocks.configure
  }
}));

vi.mock("aws-amplify/auth", () => ({
  fetchAuthSession: mocks.fetchAuthSession,
  signIn: mocks.signIn,
  confirmSignIn: mocks.confirmSignIn,
  signOut: mocks.signOut,
  getCurrentUser: mocks.getCurrentUser
}));

vi.mock("expo-secure-store", () => mocks.secureStore);

vi.mock("@config/env", () => ({
  env: {
    authProvider: "cognito",
    awsRegion: "us-east-1",
    cognitoUserPoolId: "us-east-1_testpool",
    cognitoUserPoolClientId: "test-client",
    apiBaseUrl: "https://api.test",
    supportWhatsAppPhone: ""
  }
}));

const { env } = await import("@config/env");
const { authService } = await import("./authService");

describe("authService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.authProvider = "cognito";
    mocks.secureStore.getItemAsync.mockResolvedValue(null);
    vi.stubGlobal("fetch", mocks.fetch);
  });

  it("signs in using username and password", async () => {
    mocks.signIn.mockResolvedValue({ isSignedIn: true });

    await expect(
      authService.signIn({ username: "ana@example.com", password: "Secret123!" })
    ).resolves.toEqual({ isSignedIn: true });

    expect(mocks.signIn).toHaveBeenCalledWith({
      username: "ana@example.com",
      password: "Secret123!",
      options: {
        authFlowType: "USER_PASSWORD_AUTH"
      }
    });
  });

  it("returns access and id tokens from the current session", async () => {
    mocks.fetchAuthSession.mockResolvedValue({
      tokens: {
        accessToken: { toString: () => "access-token" },
        idToken: { toString: () => "id-token" }
      }
    });

    await expect(authService.getAccessToken()).resolves.toBe("access-token");
    await expect(authService.getIdToken()).resolves.toBe("id-token");
  });

  it("returns null when a session token is not available", async () => {
    mocks.fetchAuthSession.mockResolvedValue({ tokens: undefined });

    await expect(authService.getAccessToken()).resolves.toBeNull();
    await expect(authService.getIdToken()).resolves.toBeNull();
  });

  it("uses Cognito for sign-in instead of local demo credential matching", async () => {
    mocks.signIn.mockResolvedValue({ isSignedIn: true, nextStep: { signInStep: "DONE" } });

    await authService.signIn({
      username: "ana@example.com",
      password: "Secret123!"
    });

    expect(mocks.signIn).toHaveBeenCalledWith({
      username: "ana@example.com",
      password: "Secret123!",
      options: { authFlowType: "USER_PASSWORD_AUTH" }
    });
  });

  it("signs in against the shared local server and stores the returned session", async () => {
    env.authProvider = "local";
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          accessToken: "local-access-token",
          idToken: "local-id-token",
          expiresAt: 1783987199000,
          user: {
            clientId: "client-local-1",
            email: "cliente.novo@example.com",
            username: "Cliente Novo",
            role: "CLIENT"
          }
        }
      })
    });

    await expect(
      authService.signIn({
        username: "cliente.novo@example.com",
        password: "LocalPass123!"
      })
    ).resolves.toEqual({
      isSignedIn: true,
      nextStep: {
        signInStep: "DONE"
      }
    });

    expect(mocks.fetch).toHaveBeenCalledWith("https://api.test/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        email: "cliente.novo@example.com",
        password: "LocalPass123!"
      })
    });

    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(mocks.secureStore.setItemAsync).toHaveBeenCalledWith(
      "casa_forte_local_session_v1",
      JSON.stringify({
        accessToken: "local-access-token",
        idToken: "local-id-token",
        expiresAt: 1783987199000,
        user: {
          username: "Cliente Novo",
          userId: "client-local-1",
          role: "CLIENT"
        }
      })
    );
  });

  it("returns the role from a local session", async () => {
    env.authProvider = "local";
    mocks.secureStore.getItemAsync.mockResolvedValue(
      JSON.stringify({
        accessToken: "seller-token",
        expiresAt: Date.now() + 60_000,
        user: { username: "Vendedor", userId: "seller-001", role: "SELLER" }
      })
    );

    await expect(authService.getCurrentUser()).resolves.toEqual({
      username: "Vendedor",
      userId: "seller-001",
      role: "SELLER"
    });
  });

  it("allows Cognito sessions for client-only accounts", async () => {
    mocks.fetchAuthSession.mockResolvedValue({
      tokens: { accessToken: { payload: { "cognito:groups": ["CLIENT"] } } }
    });
    mocks.getCurrentUser.mockResolvedValue({ username: "cliente@example.com" });

    await expect(authService.getCurrentUser()).resolves.toEqual({
      username: "cliente@example.com",
      role: "CLIENT"
    });
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it.each([
    { groups: ["ADMIN"], role: "ADMIN" },
    { groups: ["SELLER"], role: "SELLER" },
    { groups: ["CLIENT"], role: "CLIENT" },
    { groups: ["CLIENT", "ADMIN"], role: "ADMIN" }
  ])("maps Cognito role groups $groups to $role", async ({ groups, role }) => {
      mocks.fetchAuthSession.mockResolvedValue({
        tokens: { accessToken: { payload: { "cognito:groups": groups } } }
      });
      mocks.getCurrentUser.mockResolvedValue({ username: "usuario@example.com" });

      await expect(authService.getCurrentUser()).resolves.toEqual({
        username: "usuario@example.com",
        role
      });
      expect(mocks.signOut).not.toHaveBeenCalled();
      expect(mocks.getCurrentUser).toHaveBeenCalledOnce();
    });

  it("clears Cognito sessions without a supported app role", async () => {
    mocks.fetchAuthSession.mockResolvedValue({
      tokens: { accessToken: { payload: { "cognito:groups": [] } } }
    });

    await expect(authService.getCurrentUser()).rejects.toThrow(
      "A conta não tem um perfil de acesso válido para o app Casa Forte."
    );
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.getCurrentUser).not.toHaveBeenCalled();
  });

  it("revokes a local session before clearing it from secure storage", async () => {
    env.authProvider = "local";
    mocks.secureStore.getItemAsync.mockResolvedValue(
      JSON.stringify({
        accessToken: "local-access-token",
        expiresAt: Date.now() + 60_000,
        user: { username: "Cliente", userId: "client-001" }
      })
    );
    mocks.fetch.mockResolvedValue({ ok: true });

    await authService.signOut();

    expect(mocks.fetch).toHaveBeenCalledWith("https://api.test/auth/logout", {
      method: "POST",
      headers: { authorization: "Bearer local-access-token" }
    });
    expect(mocks.secureStore.deleteItemAsync).toHaveBeenCalledWith("casa_forte_local_session_v1");
  });

  it("does not bypass Cognito for the old local demo account", async () => {
    mocks.signIn.mockResolvedValue({ isSignedIn: true });

    await expect(
      authService.signIn({ username: "legacy-demo@example.com", password: "NotLocalDemo123!" })
    ).resolves.toEqual({ isSignedIn: true });

    expect(mocks.signIn).toHaveBeenCalledWith({
      username: "legacy-demo@example.com",
      password: "NotLocalDemo123!",
      options: {
        authFlowType: "USER_PASSWORD_AUTH"
      }
    });
  });

  it("returns a TOTP challenge to the authentication provider", async () => {
    const challenge = {
      isSignedIn: false,
      nextStep: { signInStep: "CONFIRM_SIGN_IN_WITH_TOTP_CODE" }
    };
    mocks.signIn.mockResolvedValue(challenge);

    await expect(
      authService.signIn({ username: "ana@example.com", password: "Secret123!" })
    ).resolves.toEqual(challenge);
  });

  it("confirms a six-digit TOTP code", async () => {
    mocks.confirmSignIn.mockResolvedValue({ isSignedIn: true, nextStep: { signInStep: "DONE" } });

    await authService.confirmMfaCode("123 456");

    expect(mocks.confirmSignIn).toHaveBeenCalledWith({ challengeResponse: "123456" });
  });

  it("rejects invalid TOTP input before contacting Cognito", async () => {
    await expect(authService.confirmMfaCode("123")).rejects.toThrow(
      "Informe o código de seis dígitos do aplicativo autenticador."
    );
    expect(mocks.confirmSignIn).not.toHaveBeenCalled();
  });
});
