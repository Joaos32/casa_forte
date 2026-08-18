# Casa Forte AWS Infra

Infraestrutura inicial em AWS CDK para a plataforma serverless.

## Recursos criados

- Amazon Cognito User Pool com grupos `CLIENT`, `SELLER` e `ADMIN`.
- Cognito App Client para o app mobile.
- DynamoDB single-table com `PK`, `SK`, TTL e GSIs `GSI1`, `GSI2`, `GSI3`.
- S3 privado para documentos.
- S3 privado para futura interface web/admin.
- Lambdas de viagens, documentos e roteiros.
- API Gateway HTTP API com rotas protegidas por JWT:

```http
GET /trips
POST /trips/{tripId}/itineraries
GET /trips/{tripId}/documents
POST /trips/{tripId}/documents/upload-url
POST /trips/{tripId}/documents/{documentId}/download-url
GET /integrations/airports
GET /integrations/carriers
GET /integrations/flights/{flightNumber}/status
```

## Requisitos

- AWS CLI configurado.
- Node.js instalado.
- Permissao para criar recursos AWS.
- CDK bootstrap executado na conta/regiao alvo.

No Windows, instale o AWS CLI v2 antes de configurar credenciais:

```powershell
msiexec.exe /i https://awscli.amazonaws.com/AWSCLIV2.msi
```

Depois feche e abra o PowerShell novamente para atualizar o `PATH`.

Valide a conta AWS antes do deploy:

```bash
aws sts get-caller-identity
```

Se esse comando falhar, configure credenciais com `aws configure` ou faca login no perfil SSO usado pelo projeto. Com perfil nomeado, passe `--profile` nos comandos CDK:

```bash
aws sso login --profile seu-perfil
npx cdk bootstrap --profile seu-perfil
npx cdk deploy --profile seu-perfil -c stage=dev
```

## Comandos

```bash
npm install
npm run build
npm run synth
```

Primeiro deploy por ambiente:

```bash
npm run build
npx cdk bootstrap
npx cdk deploy -c stage=dev
```

Para criar uma conta de teste `CLIENT` no ambiente `dev`, faca o deploy com o seed habilitado:

```bash
npm run build
npx cdk deploy -c stage=dev -c seedTestUser=true -c testUserEmail="cliente.teste@example.com" -c testUserPassword="CasaForte#2026"
```

Use o e-mail informado em `testUserEmail` e a senha informada em `testUserPassword` no app mobile. Troque a senha do exemplo por uma senha descartavel de desenvolvimento com pelo menos 12 caracteres, letra maiuscula, letra minuscula, numero e simbolo. O seed de usuario de teste e bloqueado em `prod`. Como valores de contexto CDK aparecem no template de deploy, use apenas senha descartavel de desenvolvimento, nunca uma senha real ou reutilizada.

Para producao:

```bash
npm run build
npx cdk deploy -c stage=prod -c allowedOrigins='["https://admin.seudominio.com"]'
```

## Conectar o mobile

Apos o deploy, copie os outputs para `mobile/src/config/env.ts`:

- `ApiBaseUrl` -> `apiBaseUrl`
- `CognitoUserPoolId` -> `cognitoUserPoolId`
- `CognitoUserPoolClientId` -> `cognitoUserPoolClientId`
- regiao AWS do deploy -> `awsRegion`

Depois de alterar `mobile/src/config/env.ts`, reinicie o Expo para o bundle carregar a nova configuracao.

## Configurar FlightAware AeroAPI

O deploy cria o secret `casa-forte/<stage>/flightaware/api-key` no AWS Secrets Manager.
Depois de obter a API key da FlightAware, atualize o valor do secret:

```bash
aws secretsmanager put-secret-value \
  --secret-id casa-forte/dev/flightaware/api-key \
  --secret-string "SUA_FLIGHTAWARE_API_KEY" \
  --profile seu-perfil \
  --region us-east-1
```

A rota inicial de status de voo fica protegida por Cognito:

```http
GET /integrations/flights/{flightNumber}/status?date=YYYY-MM-DD
Authorization: Bearer <cognito-access-token>
```

## Configurar Skyscanner

O deploy cria o secret `casa-forte/<stage>/skyscanner/api-key` no AWS Secrets Manager.
Depois de obter a API key da Skyscanner, atualize o valor do secret:

```bash
aws secretsmanager put-secret-value \
  --secret-id casa-forte/dev/skyscanner/api-key \
  --secret-string "SUA_SKYSCANNER_API_KEY" \
  --profile seu-perfil \
  --region us-east-1
```

As rotas iniciais de consulta ficam protegidas por Cognito:

```http
GET /integrations/airports?query=Lisboa&locale=pt-BR
GET /integrations/carriers
Authorization: Bearer <cognito-access-token>
```

## Observacoes de seguranca

- Em `prod`, os recursos usam `RemovalPolicy.RETAIN`.
- Em `prod`, `allowedOrigins` nao pode usar wildcard (`*`); informe os dominios reais.
- Em `dev`, buckets podem ser removidos automaticamente para facilitar iteracao.
- Buckets sao privados, usam SSE-KMS e exigem SSL.
- A rota inicial usa JWT Authorizer do API Gateway e validacao fina na Lambda.
- A HTTP API gera access logs no CloudWatch.
- A Lambda inicial possui alarme de erros no CloudWatch.
