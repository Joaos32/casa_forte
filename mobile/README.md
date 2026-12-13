# Casa Forte Travel Mobile

Aplicativo React Native + TypeScript para Android e iOS.

## iOS e testes no Windows

Consulte [iOS: build e testes](IOS_TESTING.md) para gerar um app de simulador,
testar pelo navegador sem Mac/iPhone e preparar uma futura versao TestFlight.
O APK e o Android Studio executam a versao Android; o iOS usa outro artefato.

Validacao local de TypeScript, testes e bundle iOS:

```powershell
npm.cmd run check:ios
```

Esse comando nao compila o projeto nativo nem executa telas iOS.
O [roteiro de QA iOS](../docs/qa/ios-test-plan.md) cobre a validacao no simulador.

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

Configure as variáveis `EXPO_PUBLIC_*` antes de iniciar ou compilar o app:

- Regiao AWS.
- Cognito User Pool ID.
- Cognito App Client ID.
- Base URL do API Gateway.

Exemplo para desenvolvimento:

```powershell
$env:EXPO_PUBLIC_AUTH_PROVIDER = "local"
$env:EXPO_PUBLIC_API_BASE_URL = "http://10.0.2.2:3333" # emulador Android
```

O valor padrão no Android já usa `10.0.2.2`, que encaminha ao computador hospedeiro no emulador. Para dispositivo físico, configure `EXPO_PUBLIC_API_BASE_URL` com o endereço acessível da API.

Para usar Cognito, defina `EXPO_PUBLIC_AUTH_PROVIDER=cognito`, `EXPO_PUBLIC_AWS_REGION`,
`EXPO_PUBLIC_COGNITO_USER_POOL_ID` e `EXPO_PUBLIC_COGNITO_USER_POOL_CLIENT_ID`. Use HTTPS para
endpoints acessados por dispositivos ou redes compartilhadas. O app suporta configuração e
confirmação de MFA TOTP durante o login.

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
