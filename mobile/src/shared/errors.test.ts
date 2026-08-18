import { describe, expect, it } from "vitest";
import { getDisplayErrorMessage } from "./errors";

describe("getDisplayErrorMessage", () => {
  it("translates Amplify unknown auth errors to the provided pt-BR fallback", () => {
    expect(
      getDisplayErrorMessage(new Error("An unknown error has occurred"), {
        fallback: "Nao foi possivel entrar agora."
      })
    ).toBe("Nao foi possivel entrar agora.");
  });

  it("translates Cognito auth error codes", () => {
    expect(getDisplayErrorMessage({ name: "NotAuthorizedException" })).toBe(
      "E-mail ou senha invalidos. Confira os dados e tente novamente."
    );
  });

  it("translates API error messages", () => {
    expect(
      getDisplayErrorMessage({
        response: {
          status: 404,
          data: {
            error: {
              message: "Trip not found"
            }
          }
        }
      })
    ).toBe("Viagem nao encontrada.");
  });

  it("uses status-based messages when the API does not send a known message", () => {
    expect(
      getDisplayErrorMessage({
        response: {
          status: 403,
          data: {
            error: {
              message: "Forbidden"
            }
          }
        }
      })
    ).toBe("Voce nao tem permissao para realizar esta acao.");
  });

  it("translates flight integration errors", () => {
    expect(
      getDisplayErrorMessage({
        response: {
          status: 502,
          data: {
            error: {
              message: "Flight provider authentication failed"
            }
          }
        }
      })
    ).toBe("Nao foi possivel autenticar no provedor de voos.");
  });

  it("translates flight search provider errors", () => {
    expect(
      getDisplayErrorMessage({
        response: {
          status: 503,
          data: {
            error: {
              message: "Flight search provider rate limit exceeded"
            }
          }
        }
      })
    ).toBe("Limite de buscas de voo atingido. Tente novamente em instantes.");
  });

  it("preserves local pt-BR messages", () => {
    expect(getDisplayErrorMessage(new Error("Configure mobile/src/config/env.ts."))).toBe(
      "Configure mobile/src/config/env.ts."
    );
  });
});
