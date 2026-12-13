# Itinerary Service

Lambdas Node.js + TypeScript para os fluxos iniciais de viagens, documentos e roteiros.

## Responsabilidades

- Listar viagens acessiveis por cliente, vendedor ou admin.
- Validar Access Token do Amazon Cognito.
- Identificar usuario autenticado e grupos RBAC.
- Autorizar `CLIENT`, `SELLER` ou `ADMIN` conforme propriedade da viagem.
- Validar payload de roteiro.
- Associar documentos ja cadastrados no S3 e registrados no DynamoDB.
- Persistir roteiro e log de auditoria em transacao DynamoDB.
- Listar documentos da viagem.
- Gerar Presigned URLs para upload/download seguro de PDFs.
- Consultar status de voo via FlightAware AeroAPI por rota interna protegida.
- Consultar aeroportos/cidades e companhias via Skyscanner por rotas internas protegidas.

## Variaveis de ambiente

```bash
TABLE_NAME=TravelPlatformTable
DOCUMENTS_BUCKET_NAME=travel-documents-dev
USER_POOL_ID=us-east-1_xxxxxxxxx
USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
AWS_REGION=us-east-1
FLIGHTAWARE_API_KEY_SECRET_ID=arn:aws:secretsmanager:...
SKYSCANNER_API_KEY_SECRET_ID=arn:aws:secretsmanager:...
```

## Endpoints

```http
GET /trips
Authorization: Bearer <cognito-access-token>
```

```http
POST /trips/{tripId}/itineraries
Authorization: Bearer <cognito-access-token>
Content-Type: application/json
```

```http
GET /trips/{tripId}/documents
Authorization: Bearer <cognito-access-token>
```

```http
POST /trips/{tripId}/documents/{documentId}/status
Authorization: Bearer <cognito-access-token>
Content-Type: application/json
```

Use `{"status":"AVAILABLE"}` to release or `{"status":"ARCHIVED"}` to archive a document. The API enforces role, trip ownership and review policy before changing the status.

```http
POST /trips/{tripId}/documents/upload-url
Authorization: Bearer <cognito-access-token>
Content-Type: application/json
```

```http
POST /trips/{tripId}/documents/{documentId}/download-url
Authorization: Bearer <cognito-access-token>
```

```http
GET /integrations/flights/{flightNumber}/status?date=2026-09-11
Authorization: Bearer <cognito-access-token>
```

Retorna status operacional via FlightAware, incluindo confirmacao do voo,
cancelamento, atraso, portao/terminal quando o provedor informar e uma
observacao pronta para exibicao ao passageiro.

```http
GET /integrations/airports?query=Lisboa&locale=pt-BR
Authorization: Bearer <cognito-access-token>
```

```http
GET /integrations/carriers
Authorization: Bearer <cognito-access-token>
```

## Payload

```json
{
  "title": "Roteiro Paris premium",
  "days": [
    {
      "date": "2026-09-11",
      "summary": "Chegada e ambientacao",
      "activities": [
        {
          "time": "10:30",
          "title": "Transfer para o hotel",
          "type": "TRANSFER",
          "location": {
            "name": "Charles de Gaulle Airport",
            "placeId": "google-or-mapbox-place-id"
          }
        }
      ]
    }
  ],
  "documentIds": ["doc_001"]
}
```

## Scripts

```bash
npm install
npm run typecheck
npm run build
```

## Servidor local

Clientes novos definem a própria senha por um convite enviado automaticamente por SMTP. Consulte [ativação de clientes](../../docs/client-activation.md) para configurar o remetente, a URL pública, as credenciais de envio e a alternativa AWS. Sem a configuração, o cadastro mostra erro de envio e não cria uma conta com senha definida pelo administrador.

O servidor local escuta somente em loopback (`127.0.0.1`). No primeiro uso, configure `LOCAL_BOOTSTRAP_ADMIN_EMAIL` e `LOCAL_BOOTSTRAP_ADMIN_PASSWORD`; a senha exige pelo menos 12 caracteres, maiuscula, minuscula, numero e simbolo. As contas de demonstracao antigas sao desativadas na migracao sem apagar viagens ou documentos.

Use `LOCAL_PUBLIC_BASE_URL=https://...` somente atras de um proxy TLS local. O proxy deve sobrescrever `X-Real-IP`. `LOCAL_CORS_ORIGINS` aceita uma lista separada por virgulas de origens exatas; wildcard nao e permitido. O padrao permite apenas as origens locais do Vite.

`LOCAL_REQUIRE_DOCUMENT_REVIEW=true` exige que um administrador libere documentos pendentes. Por padrao (`false`), vendedores podem liberar documentos das proprias viagens; arquivar continua restrito a administradores. Upload local usa `POST /uploads/{uploadId}` com `multipart/form-data` e o campo `file`, limitado a 25 MiB.
