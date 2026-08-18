# Integracoes externas de voos

Este documento consolida o plano inicial para integrar Skyscanner e FlightAware
na plataforma Casa Forte. As chaves dos provedores nunca devem ir para o app
mobile; todas as chamadas externas devem passar por Lambdas no backend.

## Fontes oficiais consultadas

- Skyscanner Travel APIs introduction: https://developers.skyscanner.net/docs/intro
- Skyscanner Geo API: https://developers.skyscanner.net/docs/geo/overview
- Skyscanner Flights Live Prices: https://developers.skyscanner.net/docs/flights-live-prices/overview
- Skyscanner Flights Live Prices quick start: https://developers.skyscanner.net/docs/flights-live-prices/quick-start
- Skyscanner Flights Live Prices query object: https://developers.skyscanner.net/docs/flights-live-prices/query-object
- Skyscanner Carriers API: https://developers.skyscanner.net/docs/carriers/overview
- FlightAware AeroAPI: https://pt.flightaware.com/commercial/aeroapi/

## Responsabilidade por provedor

### Skyscanner

Uso principal:

- Buscar aeroportos, cidades e paises para cadastro de origem/destino.
- Consultar companhias aereas e seus codigos.
- Pesquisar precos e opcoes de voos.
- Gerar deep links de compra quando o fluxo comercial estiver habilitado.

Endpoints relevantes:

- `GET https://partners.api.skyscanner.net/apiservices/v3/geo/hierarchy/flights/{locale}`
- `POST https://partners.api.skyscanner.net/apiservices/v3/geo/hierarchy/flights/nearest`
- `GET https://partners.api.skyscanner.net/apiservices/v3/flights/carriers`
- `POST https://partners.api.skyscanner.net/apiservices/v3/flights/live/search/create`
- `POST https://partners.api.skyscanner.net/apiservices/v3/flights/live/search/poll/{sessionToken}`

Autenticacao:

- Header `x-api-key`.

Observacoes de fluxo:

- Flights Live Prices usa fluxo `create` e `poll`.
- `create` inicia a busca e retorna resultados parciais mais rapidamente.
- `poll` busca resultados mais completos usando o `sessionToken` retornado pelo
  `create`.
- O `sessionToken` expira em aproximadamente uma hora.
- Query basica usa `market`, `locale`, `currency`, `queryLegs`, `adults` e
  opcionalmente `childrenAges`, `cabinClass`, filtros de carriers/agentes,
  `nearbyAirports` e `includeSustainabilityData`.
- `queryLegs` aceita origem/destino por IATA ou `entityId`.
- A propria documentacao recomenda Autosuggest para obter `entityId` quando IATA
  nao existir.

### FlightAware AeroAPI

Uso principal:

- Status operacional de voo.
- Atualizacao de portao, horarios e previsao de chegada.
- Historico e rastreamento de voos.
- Consultas por aeroporto.
- Futuramente, alertas de eventos de voo.

Base URL:

- `https://aeroapi.flightaware.com/aeroapi/`

Autenticacao:

- Header `x-apikey`.

Exemplos oficiais relevantes:

- `GET /airports/{airport}/flights`
- `GET /flights/{ident}`

Observacoes:

- A pagina comercial informa que a AeroAPI entrega dados REST/JSON de status,
  rastreamento, dados atuais e historicos, aeroportos, rotas, posicao,
  altitude, velocidade, ETAs preditivos e alertas.
- A referencia completa/portal interativo pode exigir conta FlightAware.

## Arquitetura proposta

Criar um dominio backend de integracoes, sem expor provedores ao mobile:

```text
mobile/web
  -> API Gateway JWT
    -> Lambda integrations-service
      -> Secrets Manager
      -> Skyscanner / FlightAware
      -> DynamoDB cache
```

Secrets sugeridos:

- `casa-forte/dev/skyscanner/api-key`
- `casa-forte/dev/flightaware/api-key`
- `casa-forte/prod/skyscanner/api-key`
- `casa-forte/prod/flightaware/api-key`

Variaveis de ambiente das Lambdas:

- `TABLE_NAME`
- `SKYSCANNER_API_KEY_SECRET_ARN`
- `FLIGHTAWARE_API_KEY_SECRET_ARN`
- `SKYSCANNER_BASE_URL`
- `FLIGHTAWARE_BASE_URL`

Permissoes IAM:

- `secretsmanager:GetSecretValue` apenas nos secrets necessarios.
- `dynamodb:GetItem`, `PutItem`, `UpdateItem`, `Query` na tabela da plataforma.
- Logs CloudWatch.

## Endpoints internos Casa Forte

Primeira versao recomendada:

```http
GET /integrations/airports?query=Lisboa&locale=pt-BR
GET /integrations/carriers
GET /integrations/flights/{flightNumber}/status?date=2026-09-11
POST /integrations/flights/search
```

Payload interno para busca de precos:

```json
{
  "market": "BR",
  "locale": "pt-BR",
  "currency": "BRL",
  "originIata": "REC",
  "destinationIata": "LIS",
  "departureDate": "2026-09-11",
  "returnDate": "2026-09-18",
  "adults": 1,
  "childrenAges": [],
  "cabinClass": "ECONOMY"
}
```

Resposta normalizada para aeroportos:

```json
{
  "airports": [
    {
      "provider": "skyscanner",
      "entityId": "string",
      "iata": "LIS",
      "name": "Lisboa",
      "type": "airport",
      "city": "Lisboa",
      "country": "Portugal",
      "coordinates": {
        "latitude": 38.7742,
        "longitude": -9.1342
      }
    }
  ]
}
```

Resposta normalizada para status de voo:

```json
{
  "flight": {
    "provider": "flightaware",
    "flightNumber": "TP012",
    "status": "SCHEDULED",
    "providerStatus": "Scheduled",
    "isConfirmed": true,
    "isCancelled": false,
    "isDelayed": true,
    "punctuality": "DELAYED",
    "originIata": "REC",
    "destinationIata": "LIS",
    "scheduledDeparture": "2026-09-11T21:45:00Z",
    "estimatedDeparture": "2026-09-11T21:55:00Z",
    "scheduledArrival": "2026-09-12T09:20:00Z",
    "estimatedArrival": "2026-09-12T09:35:00Z",
    "departureDelayMinutes": 10,
    "arrivalDelayMinutes": 15,
    "delayMinutes": 15,
    "departureGate": "08",
    "arrivalGate": "14",
    "gate": "08",
    "departureTerminal": "1",
    "arrivalTerminal": "2",
    "terminal": "1",
    "observation": "Voo atrasado em aproximadamente 15 minutos.",
    "lastUpdatedAt": "2026-06-18T01:30:00Z"
  }
}
```

## Cache DynamoDB

Itens sugeridos:

```text
PK=PROVIDER#SKYSCANNER#GEO
SK=LOCALE#pt-BR
ttl=30 dias

PK=PROVIDER#SKYSCANNER#CARRIERS
SK=ALL
ttl=7 a 30 dias

PK=PROVIDER#FLIGHTAWARE#STATUS
SK=FLIGHT#TP012#DATE#2026-09-11
ttl=1 a 5 minutos

PK=PROVIDER#SKYSCANNER#LIVE_SEARCH
SK=HASH#<hash-da-busca>
ttl=10 a 30 minutos
```

Regras de cache:

- Geo e carriers podem ser cacheados por dias.
- Status de voo deve ter TTL curto.
- Resultados de preco devem respeitar contrato/TOS do provedor e expirar rapido.
- Nunca cachear API key, tokens ou payload sensivel de fornecedor.

## Ordem de implementacao

1. Criar secrets no Secrets Manager. **Implementado para FlightAware e Skyscanner.**
2. Criar clients HTTP isolados no backend. **Implementado para FlightAware e parte inicial do Skyscanner.**
3. Adicionar Lambda e rotas CDK para:
   - `GET /integrations/flights/{flightNumber}/status`
   - `GET /integrations/carriers`
   - `GET /integrations/airports`
   **Implementado.**
4. Implementar cache DynamoDB.
5. Adicionar tela/admin para cadastrar dados reais de voo na viagem.
6. Atualizar app mobile para exibir status real do voo.
7. Implementar busca Skyscanner `create` + `poll`.
8. Adicionar EventBridge agendado para atualizar voos das viagens futuras.
9. Adicionar notificacoes push para mudanca de horario, portao, cancelamento ou
   atraso.

## Cuidados

- Confirmar limites de uso e termos comerciais antes de usar em producao.
- Tratar 401/403 de provedor como erro de configuracao interna, nao como erro do
  cliente final.
- Tratar 429 com backoff e cache.
- Logar `provider`, `route`, `statusCode` e `requestId`, mas nunca API keys.
- Normalizar todos os dados antes de salvar ou expor ao app.
