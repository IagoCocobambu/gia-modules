# Q-03 — Leitura da rede (`.ler-rede`) em módulo cuja chave é a Empresa

|                    |                                                        |
| ------------------ | ------------------------------------------------------ |
| Módulo             | `acompanhamento-consumo` — Acompanhamento de Consumo   |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.72`                           |
| Data               | 08/12/2026                                             |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA          |
| Situação           | respondido — procede; a solução virá do SDK (sem data) |
| Bloqueia o módulo? | não — há solução provisória (seção 6)                  |

## 1. Contexto

O Acompanhamento de Consumo guarda os dados de cada loja num banco externo (o DW), com a
chave `loc_ref` = o vínculo **TS2** da Empresa no cadastro (`gia.empresas_integracoes`, o
`GiaEmpresa.locRefs.TS2` do SDK). A chave é da **Empresa**, não da operação: o código TS2
(ex.: `35 cb pa`) não é a ref de nenhuma operação (`35 cb`). Por isso o módulo escolhe a
Empresa na tela e confere o acesso com `ctx.requireEmpresa(id)`.

Uma das abas (Análise de Água) compara várias lojas. Quem tem
`acompanhamento-consumo.ler-rede` pode comparar **todas as lojas da rede**, só leitura —
como prevê o `requireOperacao(ref, { modo: 'leitura' })`.

## 2. O que precisamos

Para uma pessoa com escopo restrito e com `<moduleId>.ler-rede`: saber quais Empresas da rede
existem, com o **nome** e o **`locRefs`** de cada uma, e conferir o acesso de leitura a uma
Empresa fora do escopo, do mesmo jeito que o `modo: 'leitura'` faz para operações — com o
registro no `_meta.json` e o aviso no `gia validate`/`gia install`.

## 3. Onde procuramos

| Onde                                                | O que encontramos                                                                                | Por que não serve                                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `sdk/dist/server/index.d.ts` — `requireOperacao`    | `modo: 'leitura'` amplia o alcance para quem tem `.ler-rede`; devolve a `GiaOperacao`            | a operação traz `empresaId` e os vínculos **da operação** (`integracoes`), não o TS2 da Empresa        |
| `sdk/dist/server/index.d.ts` — `requireEmpresa`     | `(empresaId) => Promise<void>`                                                                   | sem `modo`: não há leitura da rede por Empresa                                                         |
| `sdk/dist/server/index.d.ts` — `ctx.empresas()`     | Empresas **do escopo**, com `locRefs`                                                            | fora do escopo, a Empresa não vem — nem com `.ler-rede`                                                |
| `dev-shell/docs/api-reference.md` (`GiaEmpresa`)    | `locRefs` é `{ TS2: '994_cb_l', … }`                                                             | idem                                                                                                   |
| RPC `operacoes_da_rede` (Dashboard de Contas/Preço) | lista de operações da rede (`operacao_ref`, `nome_operacao`)                                     | sem Empresa nem TS2                                                                                    |
| `gia validate` (regra "loja no body")               | aceita `requireOperacao`, `operacoes`, `requireEmpresa`, `empresaScope`; avisa `modo: 'leitura'` | leitura da rede feita pelo módulo com `hasPermission` não aparece no aviso de "Leitura FORA do escopo" |

## 4. Impacto

- Sem o TS2 das Empresas fora do escopo, a lista da rede sai do próprio DW, e as lojas de fora
  do escopo aparecem **pelo código** (`35 cb pa`), sem o nome do cadastro.
- A ampliação da leitura é decidida no módulo (`ctx.hasPermission('<id>.ler-rede')`), não pelo
  SDK: o `gia install` não mostra que o módulo lê fora do escopo.

## 5. Propostas

1. `requireEmpresa(id, { modo: 'leitura' })` devolvendo a `GiaEmpresa` (com `locRefs`), com a
   mesma regra do `requireOperacao`: amplia só para quem tem `<moduleId>.ler-rede`, registra no
   `_meta.json` e avisa no `gia validate`.
2. `ctx.empresasDaRede()` (ou `ctx.empresas({ modo: 'leitura' })`): todas as Empresas com
   `id`, `nome` e `locRefs` para quem tem `.ler-rede`; sem a permissão, igual a `ctx.empresas()`.
3. Alternativa mínima: a RPC `operacoes_da_rede` devolver também o `empresaId` e os `locRefs`
   da Empresa de cada operação.

## 6. Solução provisória no módulo

- Seletor da tela: as Empresas do escopo com TS2 (handler `lojas`, `ctx.empresas()` +
  `ctx.empresaScope()`). Cada handler confere com `ctx.requireEmpresa(id)` e busca o TS2 no
  cadastro (nunca do corpo).
- Análise de Água: handler `lojas-rede` lista os `loc_ref` do DW para quem tem `.ler-rede`
  (`ctx.hasPermission`); com escopo total, a lista do escopo já é a rede. O handler
  `analise-agua` aceita código fora do escopo só com `.ler-rede` (403 sem ela). Loja de fora
  do escopo aparece pelo código.
- O `INTEGRATION.md` diz, à mão, que `.ler-rede` amplia a leitura da Análise de Água.

## 7. Perguntas

1. Há (ou haverá) um jeito de ler a rede **por Empresa**, com o `locRefs`, como o
   `requireOperacao(..., { modo: 'leitura' })` faz por operação? Qual das propostas da seção 5?
2. Enquanto não houver, a leitura da rede decidida no módulo com `hasPermission('<id>.ler-rede')`
   é aceita? Precisa de alguma marca para o `gia install` mostrar?
3. O TS2 da Empresa é a forma recomendada de chegar ao `loc_ref` de bancos externos que já
   usam esse código, em vez da ref da operação?

## 8. Resposta

**14/12/2026, time do Portal GIA (devolutiva fora da Central de Módulos).**

- **Decisão**: o questionamento procede. A porta de leitura do SDK
  (`requireOperacao(ref, { modo: 'leitura' })`) trabalha com operação, e a leitura da rede por
  Empresa tem de vir do lado do SDK. Ainda não há versão nem proposta escolhida (seção 5).
- **Até lá**: o módulo mantém a solução provisória da seção 6 (`ctx.hasPermission('…ler-rede')`
  no handler `lojas-rede` e no `analise-agua`). É a resposta à pergunta 2.
- **Em aberto**: a pergunta 1 (qual proposta e quando) e a pergunta 3 (TS2 como caminho para o
  `loc_ref`) não foram respondidas. O questionamento continua nos riscos do `PRD.md`.
- **O que muda no módulo agora**: nada. Quando o SDK trouxer o modo por Empresa, a decisão sai do
  `hasPermission` e passa para ele numa versão nova (padrão 23), e o `INTEGRATION.md` deixa de
  avisar que o `gia install` não mostra a leitura ampla.
