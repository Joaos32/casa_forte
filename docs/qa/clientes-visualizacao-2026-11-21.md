# Revalidação e clientes para visualização

Rodada de 21/11/2026. Foram criados quatro clientes fictícios no ambiente isolado da API local, com cenários diferentes para comparação. Nenhum código de aplicação foi alterado ou defeito corrigido nesta rodada.

## Clientes incluídos

| Cliente | E-mail | Viagens | Documentos/cenário |
| --- | --- | --- | --- |
| Ana Costa - Demonstracao | ana.visualizacao@example.test | Paris, 15 a 21/01/2027, confirmada | Quatro PDFs liberados; voo, hotel, transfer, seguro e dois pontos turísticos |
| Bruno Lima - Demonstracao | bruno.visualizacao@example.test | Cancun, 10 a 17/03/2027, planejamento | Um PDF de voo pendente, sem acesso ao download |
| Carla Souza - Demonstracao | carla.visualizacao@example.test | Buenos Aires concluída; Roma confirmada | Duas viagens distintas e um voucher de hotel de Roma liberado |
| Diego Alves - Demonstracao | diego.visualizacao@example.test | Nenhuma | Conta vazia para conferir ausência de dados de outros clientes |

Os nomes, contatos, reservas, prestadores e documentos são fictícios. Os PDFs não têm validade de reserva ou contrato. Os dados detalhados dos serviços foram cadastrados pela API administrativa depois da liberação dos anexos; essa preparação não valida a extração automática desses PDFs.

## Resultados da revalidação

- **42/42 testes automatizados aprovados:** backend 32/32, mobile 10/10; oito arquivos no total, todos com exit 0.
- **22/22 verificações adicionais da API aprovadas:** quatro listagens de viagens, quatro consultas de documentos, 12 consultas cruzadas entre clientes bloqueadas com 403, PDF pendente bloqueado com 409 e e-mail duplicado rejeitado com 409.
- Os oito registros de preparação em `multi-client-results.json` descrevem cadastro/login e criação de viagens. Não devem ser somados aos testes automatizados como casos independentes.
- Visualização web conferida com sessões CLIENT separadas: Ana com uma viagem e quatro documentos liberados; Bruno com uma viagem em planejamento e documento pendente; Carla com duas viagens; Diego com zero viagens.
- Detalhes web de Ana conferidos: voo CF7010, 20:45, assento 18A, portão C12, hotel Jardin, reserva ANAHOTEL1, quarto Duplo superior, transfer 10:15 e seguro Europa Demo.
- A biblioteca web de Bruno mostra o PDF pendente sem oferecer botão de download.
- As janelas dos quatro clientes ficam autenticadas e identificadas pelos nomes, para revisão sem expor senhas.
- Android: login de Ana pelo formulário aprovado; Home mostra “Olá, Ana”, Paris, 15/01/2027 a 21/01/2027 e Confirmada. O app conta sete dias e o portal seis, repetindo a divergência de duração já documentada.

Comandos executados por QA, sequencialmente e com bases temporárias/mocks:

```powershell
# backend/itinerary-service — 32/32, 29,48 s
npm.cmd test -- tests/localServer.test.ts tests/tripsAndDocuments.test.ts tests/users.test.ts --maxWorkers=1 --no-file-parallelism

# mobile — 10/10, 3,65 s
npm.cmd test -- src/features/admin/adminApi.test.ts src/features/trips/tripsApi.test.ts src/features/documents/documentsApi.test.ts src/features/documents/documentGroups.test.ts src/features/itineraries/itineraryApi.test.ts --maxWorkers=1 --no-file-parallelism
```

As suítes não acessaram as portas 3333/3334 nem modificaram as contas de demonstração. Cobrem contratos e permissões; não substituem os testes de interface. Houve um aviso não bloqueante sobre compatibilidade futura do carregador Vite com `vitest.config.ts`.

## Novo problema reproduzido

**Contagem regressiva do portal usa uma data congelada.** A viagem de Ana, em 15/01/2027, mostrou “Faltam 201 dias”. Em 21/11/2026 seriam 55 dias.

`web/src/mock.ts:335` usa `new Date("2026-06-28T12:00:00")` como padrão. `web/src/pages/client/HomePage.tsx:59` chama a função sem informar a data atual. O mesmo padrão é usado em outros consumidores do portal. `getTripProgress`, em `mock.ts:314`, também usa esse relógio fixo; para a viagem futura testada, 0% continua correto, portanto não foi declarado percentual visual incorreto nesse caso.

Os problemas anteriores de leitura de PDF, perda de extração ao recarregar o ADM, cache de documentos, mensagem de download pendente, duração divergente e roteiro estruturado permanecem registrados em [admin-cliente-2026-11-21.md](admin-cliente-2026-11-21.md). O resultado positivo das suítes não demonstra que essas falhas foram corrigidas.

## Ambiente e evidências

- Painel de demonstração: `http://127.0.0.1:3334/admin/clients`.
- Banco isolado: `.tmp/admin-client-e2e-20261120/continuation-data`.
- Evidências estruturadas: `.tmp/admin-client-e2e-20261120/multi-client-results.json`.
- Acessos dos quatro novos clientes armazenados em `.tmp/admin-client-e2e-20261120/visualization-credentials.clixml`, com senhas protegidas por SecureString/DPAPI do usuário Windows. Nenhuma senha foi incluída neste relatório ou nos resultados JSON.
- O Android apresentou uma falha de sistema durante a troca de login. O emulador foi reiniciado com 3072 MB de memória nesta execução, preservando seu armazenamento; essa ocorrência não foi classificada como defeito de autenticação do app.
- API local, portal web e Android são o escopo desta rodada. As quatro contas foram conferidas visualmente no portal. No Android desta rodada, foram conferidos login e Home de Ana; a navegação automatizada até a aba Documentos não foi concluída. Não houve validação em AWS, S3, Cognito, iOS, OCR ou ambiente publicado.

O app ficou aberto com Ana e a viagem de Paris. O painel administrativo e quatro janelas autenticadas de clientes ficaram disponíveis para revisão. A API temporária foi mantida em uma sessão de terminal independente da memória do agente; sua porta é 3334. Metro usa 8081, e o emulador redireciona sua porta 3333 para a API de demonstração.

SHA-256 da base original comparado antes/depois desta rodada: inalterado. Não houve commit, push ou deploy. Os novos cadastros ficaram somente no ambiente de demonstração.
