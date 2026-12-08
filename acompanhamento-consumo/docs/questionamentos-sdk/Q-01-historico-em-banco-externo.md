# Q-01 — Histórico de alterações (§16) em módulo que grava em banco externo

|                    |                                                      |
| ------------------ | ---------------------------------------------------- |
| Módulo             | `acompanhamento-consumo` — Acompanhamento de Consumo |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.72`                         |
| Data               | 07/12/2026                                           |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA        |
| Situação           | aberto                                               |
| Bloqueia o módulo? | não — há solução provisória (seção 6)                |

## 1. Contexto

O Acompanhamento de Consumo registra todo dia a leitura dos medidores de energia, água e
gás de cada loja, além das faturas do mês e das configurações da loja. Os dados ficam num
**banco externo** (o data-warehouse, por `GIA_SERVER_DATABASE_URL`), lidos e gravados por
handlers de `src/server/`. Esse banco já é usado por outra aplicação, que continua no ar
durante a migração. O módulo cria, altera e importa dados, então cai no §16 do
`conventions.md`: “histórico de alterações — obrigatório em módulos que escrevem dados”.

## 2. O que precisamos

Saber qual é o jeito aceito de cumprir o §16 quando a tabela editada **não está no banco do
portal**: quem, quando, onde e o que mudou, sem escrita que escape, e uma tela de histórico
na UI.

## 3. Onde procuramos

| Onde                                            | O que encontramos                                                                                                                                                                          | Por que não serve                                                                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev-shell/docs/conventions.md` §16             | camada 1: trigger no banco, com o autor por `auth.uid()`; camada 2: `logAudit` para eventos semânticos                                                                                     | `auth.uid()` só existe no banco do portal: no banco externo não há trigger que saiba quem é o usuário, e a migration do módulo não roda lá    |
| `dev-shell/docs/api-reference.md` §1.8          | `logAudit` de `@gia-cb/sdk/audit`, chamado no navegador; grava em `audit_log_app` com `actor_id = auth.uid()`                                                                              | roda **depois** da gravação, fora da transação do handler: se o navegador fecha, a gravação fica sem evento. Não há `ctx.logAudit` no handler |
| `dev-shell/docs/delivery-checklists.md`         | “Módulo que altera dados registra histórico (trigger + `logAudit`)”, nível ❌ error                                                                                                        | não diz o que vale para banco externo                                                                                                         |
| `dev-shell/docs/dados-externos.md`              | handler, `ctx.requireOperacao`, `ctx.empresas()`, credenciais                                                                                                                              | nada sobre histórico                                                                                                                          |
| `@gia-cb/sdk` `0.1.0-alpha.72` — `dist/audit/*` | só o `logAudit` do navegador                                                                                                                                                               | —                                                                                                                                             |
| Outros módulos do workspace                     | `fechamento-ifood-mensal` 0.1.2 criou uma tabela de histórico no próprio banco externo (`sql-maestro/001_historico.sql`), gravada pelo handler na mesma transação, mais `logAudit` na tela | funciona, mas é uma decisão de cada módulo; não há confirmação de que atende o §16                                                            |

## 4. Impacto

Sem uma resposta, cada módulo que grava em banco externo resolve o histórico do seu jeito
(tabela própria, formato de antes/depois próprio, tela própria), e a revisão da entrega não
tem como saber se o §16 foi cumprido. Aqui, o banco já tem uma trilha da aplicação antiga
(antes e depois em `jsonb`), que o módulo novo vai continuar alimentando.

## 5. Propostas

- **A** — Aceitar, para banco externo, a **trilha gravada pelo handler na mesma transação**
  (autor = `ctx.user`, data, antes e depois), com `logAudit` no navegador como complemento.
  Documentar isso no §16.
- **B** — O SDK oferecer um `ctx.logAudit(...)` no handler, que grave em `audit_log_app` com o
  usuário da sessão, para o evento sair do servidor junto com a gravação.
- **C** — O SDK oferecer um componente de tela de histórico (lista com antes → depois) que
  receba os eventos do módulo — o `AuditDiff` já desenha o antes e depois de um evento.

## 6. Solução provisória no módulo

Como o `fechamento-ifood-mensal`: cada handler que grava registra o evento na tabela de
auditoria que já existe no banco externo, **na mesma transação**, com o usuário da sessão e
o antes e depois; depois da resposta, a tela chama `logAudit`
(`acompanhamento-consumo.<entidade>.<acao>`). A aba **Auditoria** lista essa trilha com o
`AuditDiff`. Trocar depois: se vier o `ctx.logAudit` (B), uma linha a mais por handler; se
vier uma tela pronta (C), a aba Auditoria passa a usá-la.

## 7. Perguntas

1. Para banco externo, a trilha gravada pelo handler na mesma transação + `logAudit` na tela
   cumpre o §16? (sim / não)
2. O SDK vai oferecer `logAudit` no handler (`ctx.logAudit`)? (sim / não / previsão)
3. O `audit_log_app` deve receber também os eventos de banco externo, ou basta a trilha do
   próprio banco?
4. Até lá, a solução provisória (seção 6) é aceitável?

## 8. Resposta

_(preencher quando a equipe responder: data, quem respondeu, decisão, versão do SDK que
resolve)_
