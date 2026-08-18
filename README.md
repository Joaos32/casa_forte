# Casa Forte Travel Platform Blueprint

Blueprint tecnico e codigo inicial para um aplicativo mobile premium de gerenciamento de pacotes de viagens.

## Servidor local 24x7

A pilha local substitui AWS/Cognito/Dynamo/S3 por um servidor Node local com:

- API em `http://localhost:3333`
- web servido pelo mesmo endereco depois do build
- banco em `backend/local-data/db.json`
- PDFs em `backend/local-data/uploads`

Para iniciar manualmente:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local-stack.ps1
```

Ou abra `scripts/start-local-stack.cmd`.

Depois acesse:

```text
http://127.0.0.1:3333
```

Usuarios iniciais:

```text
george.lira@casaforteturismo.com.br / CasaForte#2026  admin
vendedor@casaforteturismo.com.br / CasaForte#2026      vendedor
maria.silva@email.com / CasaForte#2026                 cliente
cliente.teste@example.com / CasaForte#2026             cliente
```

Para iniciar automaticamente quando o Windows fizer login:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-local-stack-task.ps1
Start-ScheduledTask -TaskName CasaForteLocalStack
```

Para APK em celular fisico, o celular precisa estar na mesma rede do servidor.
O IP detectado nesta maquina foi `192.168.1.105`, entao o mobile esta apontando para
`http://192.168.1.105:3333`. Para emulador Android, use `http://10.0.2.2:3333`.

## Estrutura

- `docs/BLUEPRINT.md`: arquitetura, RBAC, DynamoDB Single-Table Design, seguranca/LGPD, fases e regras de negocio.
- `infra`: AWS CDK com Cognito, DynamoDB, S3, API Gateway e Lambda, mantido como alternativa.
- `backend/itinerary-service`: Lambdas Node.js + TypeScript e servidor local para usuarios, viagens e PDFs.
- `mobile`: React Native + TypeScript apontando para o mesmo servidor local usado pelo web.

## Principais escolhas

- Servidor local Node.js 24x7 como infraestrutura principal.
- Banco operacional em JSON local versionado por ambiente da maquina.
- Documentos PDF armazenados em `backend/local-data/uploads`.
- Web e mobile compartilham a mesma API e os mesmos usuarios.
- AWS Serverless continua no repositorio como caminho alternativo futuro.

## Proximos passos recomendados

1. Rodar `scripts/start-local-stack.ps1` no servidor que ficara ligado 24x7.
2. Executar `scripts/install-local-stack-task.ps1` como administrador para iniciar junto com o Windows.
3. Ajustar `mobile/src/config/env.ts` com o IP da maquina antes de gerar APK para celular fisico.
4. Gerar o APK depois de confirmar que o celular acessa `http://IP_DO_SERVIDOR:3333/health`.
