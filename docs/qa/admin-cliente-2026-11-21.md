# Testes ADM → cliente no app Android

Validação executada em 20 e 21/11/2026. Resultado: **aprovação parcial**. Dados da viagem e dos serviços chegam ao cliente, mas o fluxo de PDFs e a atualização dos documentos têm falhas reproduzidas.

## Ambiente e preservação dos dados

- Android 14, emulador CasaForteSession; app React Native/Expo com cliente de teste autenticado.
- Cliente: `cliente.mobile@example.test`, criado com autorização do usuário.
- API temporária em `127.0.0.1:3334`, com revisão de documentos habilitada. Somente dados sintéticos e cópia da conta de teste; nenhuma conta de terceiros foi usada.
- Fixtures: `.tmp/admin-client-e2e-20261120/data` e `continuation-data`. Evidências estruturadas: `.tmp/admin-client-e2e-20261120/results.json`.
- Portal compilado em diretório isolado `web-dist`, servido pela API local. Comparação da extração feita também com Vite em `127.0.0.1:5173`.
- Nenhum código de aplicação foi alterado nesta etapa de testes. A alteração anterior de `mobile/app.json` para abrir o app no emulador permanece separada deste relatório.
- SHA-256 da base original comparado antes/depois da continuação: inalterado. Nenhum teste deste relatório gravou viagens ou documentos na base original.

## O que passou

| Fluxo | Evidência observada | Tipo de verificação |
| --- | --- | --- |
| ADM cadastra viagem para o cliente | Lisboa QA, 01/02/2027 a 05/02/2027, Confirmada apareceram no app após atualizar | UI web → emulador |
| ADM altera dados básicos | Lisboa QA Atualizada, término 07/02/2027 e Em planejamento apareceram após atualizar | UI web → emulador |
| Editar viagem preserva os serviços | Voo CF1234, hotel, transfer e seguro permaneceram no registro | UI web + API |
| Dados de voo | Aeroporto, companhia, data, 09:35, CF1234, E2E123, bagagens, 12A, B7 e status corretos | Cadastro administrativo pela API → UI Android |
| Dados de hotel | Nome, endereço, check-in 01/02 14:00, check-out 05/02 11:00, reserva, quantidade, telefone, quarto 204 e andar 2 corretos | Cadastro administrativo pela API → UI Android |
| Dados de transfer | Prestador, data, 11:45, origem, destino, contato e TRAQA123 corretos | Cadastro administrativo pela API → UI Android |
| Dados de seguro | Seguradora, plano, vigência, cobertura e emergência corretos nos detalhes | Cadastro administrativo pela API → UI Android |
| Ponto turístico alterado | Torre de Belém QA Atualizada, novo endereço e coordenadas 38.6916, -9.216 corretos | UI web → Roteiro Android |
| Extração e liberação na mesma página | PDF de hotel reconhecido pelo portal Vite; liberar sem recarregar aplicou Hotel Imediato QA, reserva NOWQA01 e 16:20 | UI web + API |
| Cliente só consulta sua viagem | Lista retornou somente a viagem daquele cliente | API com sessão CLIENT real |
| Isolamento entre clientes | Consultar documentos e alterar campos de outra viagem retornaram 403 | API com sessão CLIENT real |
| Cliente não cria viagem | Operação recusada com 403 | API com sessão CLIENT real, etapa anterior |
| PDF liberado | Download autenticado devolveu os mesmos 904 bytes enviados pelo ADM | API, comparação byte a byte |
| PDF pendente/arquivado | Download recusado com 409 nos dois estados | API com sessão CLIENT real |

Os campos de voo, hotel, transfer e seguro foram também comparados individualmente com o retorno persistido de `GET /trips`. O envio desses campos pela API testa persistência, autorização e renderização; não demonstra que os PDFs desses quatro tipos sejam extraídos corretamente em todas as situações.

## Falhas e limitações reproduzidas

### 1. Leitura de PDF falha no portal servido pela API local — prioridade alta

1. Abrir o portal compilado servido pela API local e anexar um PDF textual válido de voo ou hotel.
2. O arquivo é enviado e pode ser liberado.
3. O navegador bloqueia `pdf.worker.min-Dswkl-cV.mjs`: resposta HTTP 200 com `Content-Type: application/octet-stream`.
4. Os campos não são extraídos/aplicados. Para anexo pendente, a mensagem final diz apenas que aguarda liberação, sem informar essa falha de leitura.

O mesmo mecanismo de extração de hotel funcionou pelo servidor Vite, que entrega os módulos com o tipo correto. A falha aqui é específica da entrega de arquivos pelo servidor local; não foi extrapolada para AWS.

Referência: `backend/itinerary-service/src/local-server.ts:1333`, tabela de tipos sem `.mjs`.

### 2. Recarregar o ADM perde os campos reconhecidos do PDF pendente — prioridade alta

1. Pelo portal Vite, enviar `hotel-cache-qa.pdf` como Pendente, com hotel Hotel Extraido Novo QA e check-in 16:20.
2. Confirmar a mensagem de que houve dados reconhecidos.
3. Recarregar a página, reabrir documentos e liberar.
4. Documento fica AVAILABLE, mas a viagem continua com Hotel Teste E2E e 14:00.

Controle: enviar outro PDF equivalente e liberar sem recarregar aplicou Hotel Imediato QA e 16:20 corretamente. O próprio aviso do portal limita a aplicação à tela ainda aberta; a extração não é persistida para revisão posterior.

Referências: `web/src/pages/admin/TripsPage.tsx:232`, `:480` e `:657` — dados pendentes mantidos apenas em `useRef(Map)`.

### 3. Atualizar a viagem não atualiza seus documentos

Após inserir/liberar seis documentos, atualizar a Home trouxe destino, datas e status novos, mas os Detalhes continuaram mostrando somente os dois documentos antigos, inclusive um hotel como Pendente já liberado na API. A atualização de documentos tem fluxo próprio; a Home recarrega apenas as viagens.

Referências: `mobile/src/application/App.tsx:1316`, `:1325` e `:1329`.

### 4. Documento pendente oferece Abrir e mostra mensagem incorreta

No emulador, o PDF pendente foi listado com botão Abrir ativo. O clique foi recusado pela API, mas o app mostrou: “Nao foi possivel salvar porque os dados mudaram. Atualize e tente novamente.”

O defeito é a interação/mensagem inadequada. A presença de metadados pendentes não prova vazamento: o conteúdo do PDF permaneceu bloqueado.

Referência: `mobile/src/shared/errors.ts:147`, mensagem genérica para HTTP 409.

### 5. Duração difere entre ADM e app

- 01/02/2027 a 05/02/2027: ADM 4 dias; app 5 dias.
- Após editar o término para 07/02/2027: ADM 6 dias; app 7 dias.

O app conta os dois extremos e o portal calcula a diferença. É necessário definir se o produto apresenta dias inclusivos ou noites e padronizar os rótulos/cálculos.

Referências: `web/src/mock.ts:212` e `mobile/src/features/trips/tripDates.ts:29`.

### 6. Roteiro estruturado não está integrado à consulta mobile

`POST /trips/:id/itineraries` criou um roteiro com atividade às 10:30 e retornou 201. Não existe GET correspondente na API local: a tentativa retornou 200 `text/html`, com a página do portal. O app Roteiro usa `touristDestinations`, não esse roteiro de dias/atividades.

Trata-se de uma lacuna de integração distinta do cadastro de pontos turísticos, que passou no teste visual.

Referências: `backend/itinerary-service/src/local-server.ts:1439` e `mobile/src/application/App.tsx:841`.

## Verificações automatizadas da etapa anterior

Executadas por QA em 20/11/2026, sem reexecução nesta continuação:

```powershell
# Em backend/itinerary-service
npm.cmd test -- tests/localServer.test.ts tests/tripsAndDocuments.test.ts --maxWorkers=1 --no-file-parallelism
# Resultado: 27/27, 2 arquivos, 42,29 s

# Em mobile
npm.cmd test -- src/features/admin/adminApi.test.ts src/features/trips/tripsApi.test.ts src/features/documents/documentsApi.test.ts src/features/documents/documentGroups.test.ts src/features/itineraries/itineraryApi.test.ts --maxWorkers=1 --no-file-parallelism
# Resultado: 10/10, 5 arquivos, 6,35 s
```

Build web isolado: `npm.cmd run build -- --outDir D:\Casa_Forte\.tmp\admin-client-e2e-20261120\web-dist`, com TypeScript e Vite aprovados. Os 37 testes automatizados aprovados não cobrem todos os problemas visuais e de integração encontrados aqui. As linhas de `results.json` incluem verificações sobrepostas; não são uma contagem de testes automatizados independentes.

## Limites da validação

- Escopo local/Android. AWS/Cognito, S3, iOS e ambientes publicados não foram testados.
- OCR de PDF escaneado e extração automática de voo/transfer/seguro no ambiente Vite não foram validados.
- O seletor de arquivos do conector recusou o caminho local; os PDFs dos testes web foram gerados com dados sintéticos no próprio navegador e enviados pelo handler normal. A escolha de arquivo no diálogo do sistema não foi coberta.
- Tipo do quarto não foi conferido visualmente no scroll; demais campos de hotel listados acima foram.
- Botão de mapa foi renderizado, mas a navegação externa não foi testada.
- Download e integridade foram comprovados pela API. Abertura em visualizador externo Android e recarga específica da aba Documentos não foram concluídas nesta continuação; os toques da automação na barra inferior não navegaram. Isso não foi classificado como defeito do produto sem separar o comportamento da automação.
- Não há atualização automática por push/polling nos fluxos conferidos. Os resultados de atualização informados exigiram pull-to-refresh ou recarga.

## Estado para revisão

O emulador permanece com o cliente de teste no ambiente isolado. A API temporária usa a porta 3334 e o app acessa essa API pelo redirecionamento ADB da porta 3333; Metro usa 8081. O Vite temporário da porta 5173 foi encerrado. Os dados sintéticos foram preservados para reprodução. Nenhum commit, push ou deploy foi realizado.

Rodada posterior em 21/11: quatro clientes adicionais foram incluídos, 42 testes automatizados foram reexecutados com sucesso e 22 verificações adicionais da API passaram. O estado de visualização mais recente e a nova falha de contagem regressiva estão em [clientes-visualizacao-2026-11-21.md](clientes-visualizacao-2026-11-21.md).
