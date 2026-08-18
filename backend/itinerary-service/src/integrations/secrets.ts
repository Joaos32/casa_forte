import { config } from "../shared/config.js";

type SecretsManagerModule = {
  SecretsManagerClient: new (input: { region: string }) => {
    send: (command: unknown) => Promise<{ SecretString?: string }>;
  };
  GetSecretValueCommand: new (input: { SecretId: string }) => unknown;
};

const loadSecretsManager = async (): Promise<SecretsManagerModule> => {
  const moduleName = "@aws-sdk/client-secrets-manager";
  return import(moduleName) as Promise<SecretsManagerModule>;
};

const secretCache = new Map<string, string>();

export const getSecretString = async (secretId: string) => {
  const cached = secretCache.get(secretId);

  if (cached) {
    return cached;
  }

  const { SecretsManagerClient, GetSecretValueCommand } = await loadSecretsManager();
  const client = new SecretsManagerClient({ region: config.awsRegion });
  const result = await client.send(new GetSecretValueCommand({ SecretId: secretId }));

  if (!result.SecretString) {
    throw new Error(`Secret ${secretId} does not contain a string value`);
  }

  secretCache.set(secretId, result.SecretString);

  return result.SecretString;
};
