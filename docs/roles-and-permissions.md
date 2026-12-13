# Papéis e permissões

Esta matriz define o acesso esperado no portal e no aplicativo. A API deve aplicar as mesmas regras; ocultar uma tela no cliente não substitui autorização no servidor.

| Recurso | Administrador | Vendedor | Cliente |
| --- | --- | --- | --- |
| Contas de clientes e vendedores | Consultar e criar contas | Sem acesso à administração de contas | Sem acesso |
| Viagens | Consultar e gerenciar todas | Gerenciar viagens atribuídas à própria carteira | Consultar somente as próprias viagens |
| Destinos turísticos | Cadastrar e atualizar destinos vinculados a qualquer viagem | Gerenciar destinos das viagens atribuídas | Consultar destinos das próprias viagens |
| Documentos e dados extraídos | Gerenciar documentos e revisar/liberar informações | Gerenciar documentos das viagens atribuídas, conforme a política de revisão | Consultar e baixar somente documentos próprios liberados |
| Configurações administrativas | Acesso administrativo | Sem acesso | Sem acesso |
| Perfil e atendimento | Acesso conforme as telas disponíveis | Acesso conforme as telas disponíveis | Consultar a própria conta e solicitar atendimento |

## Regras de autorização

- O Administrador tem escopo global dentro da operação.
- O Vendedor permanece restrito às viagens associadas à sua conta e aos clientes dessa carteira.
- O Cliente não administra contas, viagens ou documentos. A consulta é limitada ao `clientId` da sessão autenticada.
- Viagens, destinos e documentos devem validar o papel e o vínculo no backend em toda leitura ou alteração.
- A interface pode ocultar opções sem permissão para facilitar o uso, mas o backend continua sendo a autoridade final.

## Estado da implementação

- A listagem e a criação de contas são feitas pela API; vendedores e clientes não podem listar ou criar contas administrativas.
- As viagens e os documentos são filtrados no servidor conforme o papel e o vínculo do usuário com a viagem.
- O aplicativo mobile oferece uma área administrativa para `ADMIN` e a experiência de viagem para `CLIENT`; `SELLER` continua usando o painel web.
- Preferências salvas somente no navegador não alteram permissões do servidor e não são controles de segurança.
