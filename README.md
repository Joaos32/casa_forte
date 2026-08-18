# Casa Forte Travel Platform

Plataforma da Casa Forte Turismo para gerenciamento de pacotes de viagem, com aplicativo mobile para clientes, painel web para operacao e um backend local que pode rodar 24x7 em uma maquina da empresa.

O objetivo do projeto e centralizar a experiencia do passageiro e da equipe comercial: viagens, dados de embarque, hospedagem, documentos PDF, roteiros e acompanhamento operacional ficam acessiveis em um unico ambiente.

## Visao geral

Este repositorio contem quatro partes principais:

- `mobile`: aplicativo React Native/Expo para clientes acessarem suas viagens, documentos, dados de voo, hotel e roteiros.
- `web`: painel React/Vite usado por administradores, vendedores e clientes no navegador.
- `backend/itinerary-service`: API Node.js/TypeScript com servidor local, autenticacao, usuarios, viagens e documentos.
- `infra`: alternativa serverless em AWS CDK com Cognito, DynamoDB, S3, API Gateway e Lambdas.

Hoje o caminho principal de uso e a pilha local: um servidor Node roda na rede interna, serve a API, entrega o web depois do build e persiste dados em arquivos locais. A pasta `infra` permanece como base para evoluir a operacao para AWS quando necessario.

## Perfis de acesso

- `ADMIN`: gerencia usuarios, vendedores, clientes, viagens e configuracoes gerais.
- `SELLER`: acompanha a propria carteira de clientes, cadastra viagens e anexa documentos.
- `CLIENT`: acessa suas viagens, documentos, informacoes de voo/hotel e roteiros.

## Funcionalidades

- Login local para desenvolvimento e operacao interna.
- Listagem e cadastro de viagens por cliente, vendedor ou admin.
- Dados de embarque, voo, hotel, destino e periodo da viagem.
- Upload, download e exclusao de documentos PDF vinculados a viagens.
- Painel web com areas de cliente e administracao.
- App mobile com experiencia focada no passageiro.
- Base AWS/CDK preparada para Cognito, DynamoDB, S3 e API Gateway.
- CI no GitHub Actions com typecheck, testes, build e synth da infra.

## Arquitetura local

Quando a pilha local esta ativa:

```text
mobile/web
   |
   v
API local em http://localhost:3333
   |
   +-- backend/local-data/db.json
   +-- backend/local-data/uploads
   +-- web/dist
```

O servidor local substitui, no ambiente atual, servicos como Cognito, DynamoDB e S3. Ele cria usuarios iniciais, guarda sessoes, persiste viagens em JSON e armazena PDFs em uma pasta local.

## Requisitos

- Node.js 20 ou superior.
- npm.
- Windows com PowerShell para os scripts locais.
- Android Studio/SDK ou EAS Build apenas se for gerar/rodar APK.
- AWS CLI e credenciais AWS apenas para usar a pasta `infra`.

## Instalacao

Instale as dependencias dos pacotes que serao usados:

```powershell
cd backend\itinerary-service
npm.cmd ci

cd ..\..\web
npm.cmd ci

cd ..\mobile
npm.cmd ci

cd ..\infra
npm.cmd ci
```

## Rodando o servidor local

Na raiz do projeto:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local-stack.ps1
```

Ou abra:

```text
scripts/start-local-stack.cmd
```

O script faz o build do web, faz o build da API local e inicia o servidor na porta `3333`.

Depois acesse:

```text
http://127.0.0.1:3333
```

Health check:

```text
http://127.0.0.1:3333/health
```

## Usuarios iniciais

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Admin | `george.lira@casaforteturismo.com.br` | `CasaForte#2026` |
| Vendedor | `vendedor@casaforteturismo.com.br` | `CasaForte#2026` |
| Cliente | `maria.silva@email.com` | `CasaForte#2026` |
| Cliente | `cliente.teste@example.com` | `CasaForte#2026` |

Essas credenciais sao de desenvolvimento/demonstracao. Troque-as antes de qualquer uso real.

## Iniciar junto com o Windows

Para registrar uma tarefa agendada que inicia a pilha local no login do Windows:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-local-stack-task.ps1
Start-ScheduledTask -TaskName CasaForteLocalStack
```

Use esse modo na maquina que ficara ligada como servidor local 24x7.

## Aplicativo mobile

O app mobile fica em `mobile` e usa React Native, Expo e TypeScript.

Comandos principais:

```powershell
cd mobile
npm.cmd run typecheck
npm.cmd test
npm.cmd run start
```

Para um celular fisico acessar a API local, ele precisa estar na mesma rede da maquina que roda o servidor. Ajuste `mobile/src/config/env.ts`:

```ts
apiBaseUrl: "http://IP_DO_SERVIDOR:3333"
```

Para emulador Android, use:

```ts
apiBaseUrl: "http://10.0.2.2:3333"
```

Para gerar APK via EAS:

```powershell
cd mobile
npm.cmd run updates:configure
npm.cmd run build:android:apk
```

Atualizacoes OTA de JS/assets podem ser publicadas com:

```powershell
npm.cmd run update:production -- --message "Resumo da versao"
```

Mudancas nativas exigem novo APK.

## Painel web

O painel web fica em `web` e usa React, Vite, Tailwind e TypeScript.

Durante o uso da pilha local, o web e servido por `http://127.0.0.1:3333` depois do build. Para desenvolvimento isolado:

```powershell
cd web
npm.cmd run dev
```

Build de producao:

```powershell
cd web
npm.cmd run build
```

## Backend local

O backend fica em `backend/itinerary-service`.

Comandos principais:

```powershell
cd backend\itinerary-service
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Principais rotas locais:

```http
POST /auth/login
POST /users
GET /trips
POST /trips
GET /trips/{tripId}/documents
POST /trips/{tripId}/documents/upload-url
POST /trips/{tripId}/documents/{documentId}/download-url
DELETE /trips/{tripId}/documents/{documentId}
PUT /uploads/{uploadId}
GET /downloads/{downloadId}
GET /health
```

Os dados locais ficam em:

- `backend/local-data/db.json`
- `backend/local-data/uploads`

Esses arquivos nao devem ser versionados. Para reiniciar a base local, pare o servidor e remova `backend/local-data`.

## Infra AWS

A pasta `infra` contem a versao AWS/CDK da plataforma, preparada para:

- Amazon Cognito com grupos `CLIENT`, `SELLER` e `ADMIN`.
- DynamoDB single-table.
- S3 privado para documentos.
- S3 privado para web/admin.
- API Gateway HTTP API.
- Lambdas para usuarios, viagens, documentos, voos e roteiros.
- Secrets Manager para chaves de integracoes externas.

Comandos principais:

```powershell
cd infra
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run synth
```

Deploy de desenvolvimento:

```powershell
npx cdk bootstrap
npx cdk deploy -c stage=dev
```

Deploy de producao exige `allowedOrigins` sem wildcard:

```powershell
npx cdk deploy -c stage=prod -c allowedOrigins='["https://admin.seudominio.com"]'
```

Mais detalhes estao em `infra/README.md` e `docs/BLUEPRINT.md`.

## Validacao

Comandos usados para validar o projeto:

```powershell
cd mobile
npm.cmd test
npm.cmd run typecheck

cd ..\web
npm.cmd run build

cd ..\backend\itinerary-service
npm.cmd test
npm.cmd run typecheck
npm.cmd run build

cd ..\..\infra
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd run synth
```

O workflow `.github/workflows/ci.yml` executa validacoes equivalentes no GitHub Actions quando ha push na branch `main` ou pull request.

## Estrutura do repositorio

```text
.
|-- backend/
|   `-- itinerary-service/   API local e Lambdas TypeScript
|-- docs/                    Blueprint tecnico e notas de integracao
|-- infra/                   AWS CDK
|-- mobile/                  App React Native/Expo
|-- scripts/                 Scripts Windows da pilha local
|-- web/                     Painel React/Vite
`-- .github/workflows/       CI do GitHub Actions
```

## Observacoes de seguranca

- Nao commitar `.env`, tokens, chaves AWS, certificados ou dados reais de clientes.
- As senhas listadas no README sao apenas para ambiente local/demo.
- PDFs e banco local ficam fora do Git em `backend/local-data`.
- Em producao, CORS nao deve usar `*`.
- Buckets S3 na infra AWS sao privados, criptografados e exigem SSL.

## Documentacao complementar

- `docs/BLUEPRINT.md`: arquitetura serverless, RBAC, modelagem DynamoDB, seguranca e fases futuras.
- `docs/EXTERNAL_APIS.md`: notas sobre integracoes externas.
- `mobile/README.md`: detalhes do app mobile, APK e updates.
- `backend/itinerary-service/README.md`: endpoints e variaveis do backend.
- `infra/README.md`: deploy AWS/CDK e configuracoes de seguranca.
