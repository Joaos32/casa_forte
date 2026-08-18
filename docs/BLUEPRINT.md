# Blueprint de Engenharia - Plataforma Mobile de Viagens Premium

## 1. Visao geral da arquitetura serverless AWS

A arquitetura e composta por frontends hospedados de forma estatica, APIs serverless e microsservicos desacoplados por dominio.

Fluxo ponta a ponta:

1. O app React Native autentica o usuario no Amazon Cognito e recebe tokens JWT.
2. O app chama o Amazon API Gateway enviando `Authorization: Bearer <access_token>`.
3. O API Gateway encaminha a requisicao para AWS Lambda, preferencialmente com authorizer JWT nativo ou validacao dentro do handler quando for necessario controle fino.
4. A Lambda valida o JWT, interpreta grupos Cognito/RBAC, executa regras de negocio e persiste no DynamoDB.
5. PDFs sao enviados ao S3 por Presigned URL. A API apenas autoriza e gera URLs temporarias; o arquivo trafega diretamente entre app/admin e S3.
6. Metadados dos documentos ficam no DynamoDB com `s3Key`, proprietario, viagem e regras de acesso.
7. Mudancas relevantes, como alteracao de voo, portao, horario, transporte ou atividade, publicam eventos para SNS/EventBridge e disparam push via Pinpoint, SNS Mobile Push ou Firebase Cloud Messaging.
8. CloudWatch centraliza logs estruturados, metricas, alarmes, trilhas de auditoria e dashboards operacionais.
9. A interface web/admin pode ser hospedada em S3 com CloudFront, WAF, OAC e TLS.

Servicos principais:

- S3: hosting estatico web/admin, PDFs, vouchers, relatorios e exports.
- Cognito: autenticacao, grupos, claims, RBAC e emissao de tokens.
- API Gateway: entrada HTTP, throttling, authorizers, CORS, versionamento e roteamento.
- Lambda: microsservicos `users`, `trips`, `documents`, `flights`, `itineraries`, `notifications`, `audit`.
- DynamoDB: banco operacional NoSQL em Single-Table Design.
- CloudWatch: logs, metricas, alarmes, tracing e auditoria tecnica.
- SNS/Pinpoint/FCM: notificacoes transacionais e push mobile.

## 2. Fluxo de autenticacao e autorizacao

Cognito User Pool:

- Grupos: `CLIENT`, `SELLER`, `ADMIN`.
- Claims relevantes: `sub`, `username`, `email`, `cognito:groups`, `scope`, `token_use`, `client_id`, `exp`, `iat`.
- Access Token: enviado para APIs e usado em autorizacao.
- ID Token: usado pelo app para dados de perfil exibiveis.
- Refresh Token: usado para renovar sessao sem novo login.

Fluxo:

1. Usuario faz login no app.
2. Cognito retorna Access Token, ID Token e Refresh Token.
3. App armazena tokens com mecanismo seguro do SO, como Keychain/Keystore via biblioteca confiavel.
4. Chamadas ao API Gateway recebem `Bearer <access_token>`.
5. API Gateway pode validar assinatura, issuer, audience e expiracao com JWT Authorizer.
6. Lambdas aplicam autorizacao fina: cliente so acessa suas viagens; vendedor so acessa sua carteira; admin acessa tudo.

RBAC recomendado:

- `CLIENT`: leitura de suas viagens, documentos e roteiros; criacao/edicao de seus roteiros personalizados.
- `SELLER`: CRUD de clientes e viagens sob sua carteira; anexo de documentos; atualizacao de dados operacionais.
- `ADMIN`: acesso total, gestao de usuarios, dashboards, auditoria e politicas.

## 3. Modelagem Single-Table Design no DynamoDB

Tabela unica: `TravelPlatformTable`

Chaves:

- `PK`: particao principal.
- `SK`: ordenacao e tipo de entidade.
- `entityType`: discriminador.
- `GSI1PK/GSI1SK`: consultas por usuario.
- `GSI2PK/GSI2SK`: consultas por vendedor/status/data.
- `GSI3PK/GSI3SK`: consultas operacionais por voo, documento ou notificacao.

Exemplos de itens:

```json
{
  "PK": "USER#u_123",
  "SK": "PROFILE",
  "entityType": "User",
  "role": "CLIENT",
  "name": "Ana Silva",
  "email": "ana@example.com",
  "status": "ACTIVE",
  "GSI1PK": "ROLE#CLIENT",
  "GSI1SK": "USER#Ana Silva"
}
```

```json
{
  "PK": "TRIP#t_001",
  "SK": "META",
  "entityType": "Trip",
  "clientId": "u_123",
  "sellerId": "u_900",
  "status": "CONFIRMED",
  "destination": "Paris",
  "startDate": "2026-09-10",
  "endDate": "2026-09-18",
  "GSI1PK": "USER#u_123",
  "GSI1SK": "TRIP#2026-09-10#t_001",
  "GSI2PK": "SELLER#u_900",
  "GSI2SK": "TRIP#CONFIRMED#2026-09-10"
}
```

```json
{
  "PK": "TRIP#t_001",
  "SK": "FLIGHT#fl_001",
  "entityType": "Flight",
  "flightNumber": "LA8068",
  "origin": "GRU",
  "destination": "CDG",
  "status": "SCHEDULED",
  "gate": "212",
  "GSI3PK": "FLIGHT#LA8068",
  "GSI3SK": "DEPARTURE#2026-09-10T22:30:00Z"
}
```

```json
{
  "PK": "TRIP#t_001",
  "SK": "DOC#doc_001",
  "entityType": "Document",
  "documentType": "VOUCHER",
  "fileName": "hotel-voucher.pdf",
  "s3Bucket": "travel-documents-prod",
  "s3Key": "tenants/casa-forte/trips/t_001/documents/doc_001.pdf",
  "contentType": "application/pdf",
  "createdBy": "u_900",
  "GSI1PK": "USER#u_123",
  "GSI1SK": "DOCUMENT#2026-09-01#doc_001"
}
```

```json
{
  "PK": "TRIP#t_001",
  "SK": "ITINERARY#it_001",
  "entityType": "Itinerary",
  "title": "Roteiro Paris familia",
  "createdByUserId": "u_123",
  "days": [],
  "documentRefs": [{ "documentId": "doc_001", "s3Key": "..." }]
}
```

```json
{
  "PK": "AUDIT#2026-05",
  "SK": "TS#2026-05-26T12:00:00.000Z#01J...",
  "entityType": "AuditLog",
  "actorUserId": "u_900",
  "action": "ITINERARY_CREATED",
  "resourcePk": "TRIP#t_001",
  "resourceSk": "ITINERARY#it_001"
}
```

Padroes de acesso:

- Buscar perfil: `PK=USER#<userId>, SK=PROFILE`.
- Listar viagens do cliente: `GSI1PK=USER#<clientId>, begins_with(GSI1SK, TRIP#)`.
- Listar viagens por vendedor: `GSI2PK=SELLER#<sellerId>`.
- Buscar todos os itens da viagem: `PK=TRIP#<tripId>`.
- Buscar documentos da viagem: `PK=TRIP#<tripId>, begins_with(SK, DOC#)`.
- Buscar roteiros da viagem: `PK=TRIP#<tripId>, begins_with(SK, ITINERARY#)`.
- Monitorar voo: `GSI3PK=FLIGHT#<flightNumber>`.
- Consultar auditoria mensal: `PK=AUDIT#YYYY-MM`.

## 4. Codigo backend

Codigo inicial em `backend/itinerary-service`.

A Lambda `createItinerary` faz:

- Extracao e validacao do JWT Cognito.
- Identificacao de `sub`, `username` e grupos.
- Verificacao de permissao por `CLIENT`, `SELLER` ou `ADMIN`.
- Validacao do payload com Zod.
- Verificacao da existencia da viagem.
- Validacao de documentos ja cadastrados no S3 via metadados DynamoDB.
- Persistencia transacional do roteiro e log de auditoria.
- Resposta padronizada.

Variaveis de ambiente esperadas:

- `TABLE_NAME`
- `USER_POOL_ID`
- `USER_POOL_CLIENT_ID`
- `AWS_REGION`

Endpoint sugerido:

```http
POST /trips/{tripId}/itineraries
Authorization: Bearer <access_token>
```

## 5. Codigo frontend mobile

Codigo inicial em `mobile`.

Organizacao:

- `src/config`: configuracoes de ambiente.
- `src/services/auth`: autenticacao Cognito.
- `src/services/api`: cliente HTTP com interceptor.
- `src/features/itineraries`: tipos, chamadas de API e hooks do modulo de roteiros.
- `src/features/auth`: provider de sessao.
- `src/app`: composicao do app.

O mobile usa `aws-amplify` para Cognito e `axios` para API Gateway. O interceptor injeta automaticamente o Access Token.

## 6. Seguranca e LGPD

Boas praticas obrigatorias:

- Criptografia em repouso: DynamoDB SSE, S3 SSE-KMS e secrets em Secrets Manager/SSM.
- Criptografia em transito: TLS em CloudFront, API Gateway e S3.
- Buckets S3 privados, bloqueio de acesso publico, politicas por prefixo e CloudFront OAC.
- Presigned URLs com expiracao curta, idealmente de 5 a 15 minutos para download e upload.
- Validacao de `contentType`, tamanho maximo e extensao para PDFs.
- IAM least privilege por Lambda e por ambiente.
- Logs sem dados sensiveis completos; mascarar CPF, passaporte, telefone e email quando possivel.
- Auditoria para login administrativo, criacao/alteracao de viagens, documentos e permissoes.
- Separacao de ambientes e contas AWS.
- Retencao e descarte de dados conforme finalidade, consentimento e obrigacoes legais.
- Controle de acesso por perfil e por propriedade do recurso.

## 7. Plano de desenvolvimento por etapas

MVP:

- Cognito com grupos.
- CRUD de usuarios, clientes e viagens.
- Visualizacao mobile de viagens, voos, hospedagens e servicos.
- Criacao de roteiros.
- Upload/download seguro de PDFs.

Integracoes externas:

- FlightAware, Aviationstack ou equivalente.
- Google Maps API ou Mapbox.
- Jobs Lambda/EventBridge para atualizar status de voos.

Area administrativa:

- Web admin em S3/CloudFront.
- Gestao de usuarios, acessos, vendedores e carteiras.
- Auditoria e operacoes de suporte.

Notificacoes:

- Registro de device token.
- SNS/Pinpoint/FCM.
- Templates por tipo de evento.
- Preferencias de notificacao.

Documentos:

- Antivírus via pipeline assíncrono se exigido.
- Versionamento e trilha de acesso.
- Expiracao de URLs e politica de retencao.

Dashboards:

- Indicadores por vendedor, destino, receita, status e proximas viagens.
- Exportacao de relatorios.

Melhorias futuras:

- Multi-tenant.
- Offline-first no app.
- Recomposicao automatica de roteiros.
- Regras de recomendacao de experiencias.
- Step Functions para fluxos longos de viagem/documentos.

## 8. Regras de negocio principais

- Cliente acessa apenas viagens em que `clientId` corresponde ao seu `sub`.
- Vendedor acessa apenas clientes/viagens vinculados ao seu `sellerId`.
- Admin acessa todos os recursos e gerencia perfis.
- Documento pertence a uma viagem e nunca deve ser publico.
- Presigned URL so e gerada apos autorizacao no recurso.
- Roteiro pode referenciar apenas documentos da mesma viagem.
- Alteracoes relevantes de voo devem gerar notificacao e auditoria.
- Viagens bloqueadas, canceladas ou arquivadas podem restringir alteracoes.
- Voo deve ser consultado por numero real e data operacional.
- Notificacoes devem ser idempotentes para evitar duplicidade.
- Logs de auditoria nao devem ser alterados por usuarios finais.

## 9. Entregaveis finais esperados

Este pacote inicial entrega:

- Blueprint tecnico serverless.
- Arquitetura cloud AWS.
- Modelagem DynamoDB Single-Table Design.
- Lambda inicial em Node.js + TypeScript.
- Estrutura mobile React Native + TypeScript.
- Fluxos principais de autenticacao, autorizacao, documentos e roteiros.
- Recomendacoes de seguranca, escalabilidade, LGPD e manutencao.
