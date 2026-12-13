import nodemailer from "nodemailer";
import { z } from "zod";
import { HttpError } from "../shared/http.js";

export type ActivationEmail = { email: string; name: string; activationUrl: string; expiresAt: number };

const unavailable = () => new HttpError(503, "Nao foi possivel enviar o convite de acesso. Verifique a configuracao do servico de e-mail e tente novamente.");
const smtpSchema = z.object({
  SMTP_HOST: z.string().trim().min(1).max(253).regex(/^[a-zA-Z0-9.:-]+$/),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: z.preprocess((value) => typeof value === "boolean" ? String(value) : value, z.enum(["true", "false"]).optional()),
  SMTP_USER: z.string().min(1),
  SMTP_PASSWORD: z.string().min(1),
  MAIL_FROM: z.string().trim().email().max(254)
});

const smtpConfiguration = async () => {
  try {
    let source: Record<string, unknown> = process.env;
    if (process.env.SMTP_CONFIG_SECRET_ID) {
      const { getSecretString } = await import("../integrations/secrets.js");
      const secret: unknown = JSON.parse(await getSecretString(process.env.SMTP_CONFIG_SECRET_ID));
      if (typeof secret !== "object" || secret === null || Array.isArray(secret)) throw new Error();
      source = secret as Record<string, unknown>;
    }
    const config = smtpSchema.parse(source);
    const secure = config.SMTP_SECURE === undefined ? config.SMTP_PORT === 465 : config.SMTP_SECURE === "true";
    if (config.SMTP_PORT === 465 && !secure) throw new Error();
    return { ...config, secure };
  } catch {
    throw unavailable();
  }
};

export const assertActivationEmailConfigured = async (): Promise<void> => {
  await smtpConfiguration();
};

export const sendActivationEmail = async (input: ActivationEmail): Promise<void> => {
  try {
    const config = await smtpConfiguration();
    const transport = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.secure,
      requireTLS: !config.secure,
      auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD },
      tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
      logger: false,
      debug: false,
      disableFileAccess: true,
      disableUrlAccess: true
    });
    try {
      const result = await transport.sendMail({
        from: config.MAIL_FROM,
        to: { address: input.email, name: input.name },
        subject: "Defina sua senha - Casa Forte Turismo",
        text: `Ola, ${input.name}!\n\nSeu acesso ao portal Casa Forte Turismo foi cadastrado.\n` +
          `Defina sua propria senha pelo link abaixo:\n\n${input.activationUrl}\n\n` +
          `O link e valido por 24 horas e pode ser utilizado uma unica vez.\n` +
          `Depois, use seu e-mail e a senha escolhida no portal ou no aplicativo.\n` +
          `Se voce nao esperava este convite, ignore esta mensagem.\n\nCasa Forte Turismo`
      });
      if (result.rejected?.length || !result.accepted?.some((value) =>
        value.toLowerCase() === input.email.toLowerCase()
      )) throw new Error();
    } finally {
      transport.close();
    }
  } catch {
    throw unavailable();
  }
};
