# Validação do acesso inicial de clientes

Data: 28/11/2026.

Fluxo alterado: cadastro administrativo de cliente com nome/e-mail, convite SMTP, definição de senha pelo próprio cliente em página pública e reenvio para contas pendentes. Contas existentes são preservadas.

## Comandos e resultados

| Área | Comando | Resultado |
| --- | --- | --- |
| Backend | `npm.cmd test` | 11 arquivos, 83 testes aprovados |
| Backend | `npm.cmd run typecheck` | Aprovado |
| Backend | `npm.cmd run build` | Aprovado |
| Web | `npm.cmd run build` | TypeScript e Vite aprovados |
| Mobile | `npm.cmd test` | 11 arquivos, 53 testes aprovados |
| Mobile | `npm.cmd run typecheck` | Aprovado |
| Infra | `npm.cmd run typecheck` | Aprovado |
| Infra | `npm.cmd test` | 19 testes aprovados e 1 falhou por capitalização das propriedades de throttling no template |
| Infra, após correção | `npm.cmd test -- -t "exposes token activation publicly"` | Teste aprovado; outros 19 não repetidos |
| Contrato, raiz | `node scripts/generate-client-activation-contract.mjs --check` | Gerados consistentes com o contrato |

A falha de infraestrutura foi corrigida para gerar `ThrottlingBurstLimit` e `ThrottlingRateLimit` no mapa da rota. O teste focado verificou o template sintetizado, a rota pública de ativação e a proteção JWT do reenvio. Não houve implantação AWS.

## Cobertura e limites

Os testes locais usam HTTP real contra servidor e armazenamento temporários, com transporte de e-mail substituído. Cobrem login pendente, política de senha, ativação, repetição, expiração, concorrência, reenvio, falha de envio, autorização, validação e preservação de contas legadas. SMTP e TLS são verificados com transporte simulado; não houve envio de e-mail real.

A alternativa Cognito/DynamoDB é testada com clientes simulados. Inclui consumo condicional, recuperação de execução interrompida, falha de SMTP e resposta de banco perdida após publicação do convite, preservando contas que já se tornaram ativáveis.

Após atualizar o build, a API local foi reiniciada com backup e conferência de integridade da base. Verificação HTTP no servidor em execução: `/health` 200, página `/activate-account` 200, token inexistente 400 e criação sem autenticação 401. A base existente foi preservada. Não houve automação visual nesta validação.

O envio real depende da configuração de SMTP, remetente autorizado e origem pública HTTPS, conforme `docs/client-activation.md`.
