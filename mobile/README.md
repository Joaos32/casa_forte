# Casa Forte Travel Mobile

Aplicativo React Native + TypeScript para Android e iOS.

## Estrutura

```text
src/
  application/          composicao raiz do app
  config/               variaveis de ambiente
  features/
    auth/               estado de autenticacao
    documents/          chamadas para metadados e URLs assinadas de PDFs
    itineraries/        modulo de roteiros
    trips/              listagem de viagens do usuario
  services/
    api/                axios client para API Gateway
    auth/               Cognito via Amplify
  shared/               componentes, utilitarios e tema compartilhados
```

## Configuracao inicial

Atualize `src/config/env.ts` com:

- Regiao AWS.
- Cognito User Pool ID.
- Cognito App Client ID.
- Base URL do API Gateway.

## Scripts

```bash
npm install
npm run typecheck
npm run start
```

## APK e atualizacoes

O app esta preparado para gerar um APK Android via EAS Build e receber atualizacoes OTA com `expo-updates`.

Primeira configuracao do projeto Expo/EAS:

```bash
npm run updates:configure
```

Esse comando vincula o app a um projeto EAS e grava o `updates.url`/`extra.eas.projectId` no `app.json`.

Gerar o APK de producao:

```bash
npm run build:android:apk
```

Publicar uma atualizacao de JS/assets para quem ja tem o APK instalado:

```bash
npm run update:production -- --message "Resumo da versao"
```

O app verifica updates ao abrir, baixa a atualizacao compativel e recarrega automaticamente. Mudancas nativas, como novas permissoes, dependencias nativas, icone/splash ou alteracoes no runtime, exigem um novo APK instalado; Android nao permite que um APK comum instale silenciosamente outro APK fora da Play Store.

## Exemplo de criacao de roteiro

```ts
import { itineraryApi } from "@features/itineraries/itineraryApi";

await itineraryApi.create({
  tripId: "t_001",
  title: "Roteiro Paris premium",
  days: [
    {
      date: "2026-09-11",
      activities: [
        {
          time: "10:30",
          title: "Transfer para o hotel",
          type: "TRANSFER",
          location: { name: "Charles de Gaulle Airport" }
        }
      ]
    }
  ],
  documentIds: ["doc_001"]
});
```
