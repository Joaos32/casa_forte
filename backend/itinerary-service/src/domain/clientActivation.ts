import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { clientActivationContract, type ActivateClientInput, type InviteClientInput } from "../contracts/clientActivation.js";
import { HttpError } from "../shared/http.js";

const invitation = clientActivationContract.InviteClientInput.properties;
const activation = clientActivationContract.ActivateClientInput.properties;

const invitationSchema = z.object({
  name: z.string().trim().min(invitation.name.minLength).max(invitation.name.maxLength),
  email: z.string().trim().email().max(invitation.email.maxLength).transform((value) => value.toLowerCase()),
  role: z.literal("CLIENT")
}).strict();

const activationSchema = z.object({
  token: z.string().min(activation.token.minLength).max(activation.token.maxLength)
    .regex(new RegExp(activation.token.pattern)),
  password: z.string().min(activation.password.minLength).max(activation.password.maxLength)
    .regex(new RegExp(activation.password.pattern))
}).strict();

export const activationTtlMs = 24 * 60 * 60 * 1000;
export const invalidActivationMessage = "Link de ativacao invalido, expirado ou ja utilizado. Solicite um novo convite a Casa Forte.";

export const parseClientInvitation = (input: unknown): InviteClientInput => {
  const result = invitationSchema.safeParse(input);
  if (!result.success) throw new HttpError(400, "Informe nome e e-mail validos. A senha deve ser definida pelo proprio cliente.");
  return result.data;
};

export const parseClientActivation = (input: unknown): ActivateClientInput => {
  const result = activationSchema.safeParse(input);
  if (!result.success) {
    const passwordIssue = result.error.issues.some((issue) => issue.path[0] === "password");
    throw new HttpError(400, passwordIssue
      ? "A senha deve ter entre 12 e 128 caracteres, maiuscula, minuscula, numero e simbolo, sem espacos."
      : invalidActivationMessage);
  }
  return result.data;
};

export const hashActivationToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const createActivationToken = () => {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashActivationToken(token), expiresAt: Date.now() + activationTtlMs };
};

export const activationUrl = (token: string) => {
  const raw = process.env.CLIENT_ACTIVATION_BASE_URL?.trim();
  try {
    if (!raw) throw new Error();
    const url = new URL(raw);
    const isDevelopmentLoopback = process.env.NODE_ENV !== "production" &&
      url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !isDevelopmentLoopback) || url.username || url.password ||
      (raw !== url.origin && raw !== `${url.origin}/`)) throw new Error();
    return `${url.origin}/activate-account#token=${encodeURIComponent(token)}`;
  } catch {
    throw new HttpError(503, "Configure a URL publica HTTPS do portal para enviar os convites de acesso.");
  }
};
