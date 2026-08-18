import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  configure: vi.fn(),
  fetchAuthSession: vi.fn(),
  signIn: vi.fn(),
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
    supportWhatsAppPhone: "",
    demoUsers: [
      {
        username: "vendedor@casaforteturismo.com.br",
        password: "CasaForte#2026",
        displayName: "Consultor Casa Forte",
        userId: "demo-seller-casa-forte"
      }
    ],
    demoUser: {
      enabled: true,
      username: "cliente.teste@casaforte.local",
      password: "CasaForte#2026",
      displayName: "Cliente Teste",
      userId: "demo-client-test"
    }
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

  it("signs in with the configured local demo account without calling Cognito", async () => {
    await expect(
      authService.signIn({
        username: "cliente.teste@casaforte.local",
        password: "CasaForte#2026"
      })
    ).resolves.toEqual({
      isSignedIn: true,
      nextStep: {
        signInStep: "DONE"
      }
    });

    expect(mocks.signIn).not.toHaveBeenCalled();
    await expect(authService.getCurrentUser()).resolves.toEqual({
      username: "Cliente Teste",
      userId: "demo-client-test"
    });
    await expect(authService.getAccessToken()).resolves.toBeNull();
    await authService.signOut();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("signs in with a web demo seller account without calling Cognito", async () => {
    await expect(
      authService.signIn({
        username: "vendedor@casaforteturismo.com.br",
        password: "CasaForte#2026"
      })
    ).resolves.toEqual({
      isSignedIn: true,
      nextStep: {
        signInStep: "DONE"
      }
    });

    expect(mocks.signIn).not.toHaveBeenCalled();
    await expect(authService.getCurrentUser()).resolves.toEqual({
      username: "Consultor Casa Forte",
      userId: "demo-seller-casa-forte"
    });
    await authService.signOut();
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
            username: "Cliente Novo"
          }
        }
      })
    });

    await expect(
      authService.signIn({
        username: "cliente.novo@example.com",
        password: "CasaForte#2026"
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
        password: "CasaForte#2026"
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
          userId: "client-local-1"
        }
      })
    );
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

  it("shows a pt-BR message when Cognito requires an unsupported next step", async () => {
    mocks.signIn.mockResolvedValue({
      isSignedIn: false,
      nextStep: {
        signInStep: "CONFIRM_SIGN_IN_WITH_TOTP_CODE"
      }
    });

    await expect(
      authService.signIn({ username: "ana@example.com", password: "Secret123!" })
    ).rejects.toThrow(
      "Este acesso precisa do codigo do aplicativo autenticador. Fale com a equipe Casa Forte para concluir."
    );
  });
});
