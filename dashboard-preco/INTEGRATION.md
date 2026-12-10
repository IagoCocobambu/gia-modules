# INTEGRATION.md — handoff de `Dashboard de Preço` (`dashboard-preco`)

## 1. Identificação

- **Módulo**: `dashboard-preco` — Dashboard de Preço
- **Versão do pacote**: 0.1.1
- **Autor / contato**: Iago Pereira
- **Versão do SDK usada**: `@gia-cb/*` 0.1.0-alpha.74 (fixada; era a alpha.72 até a 0.1.0)

## 2. Fontes de dados

Módulo **só leitura** — não cria tabela nem migration no portal e não grava nada.

| Handler (`src/server/`) | Fonte                                                                                                                                                                                                                                                                                                                                                                              | Acesso                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `grafico-lojas.ts`      | o plano de preço (DW, schema `plano_preco`), por item e loja: soma, quantidade, mínimo e máximo dos preços > 0, os meses com compra, o preço do 1º e do último mês, o pago e as mesmas compras pelo menor preço da rede no mês (cartão Preço do item nas lojas); o preço médio de cada item na rede inteira; e as linhas do menor e do maior preço de cada item (loja, mês, marca) | `GIA_SERVER_DATABASE_URL` |
| `consumo.ts`            | a mesma tabela, por loja e item: a quantidade consumida no período (> 0) e o faturamento da loja (uma vez por mês)                                                                                                                                                                                                                                                                 | `GIA_SERVER_DATABASE_URL` |
| `item-meses.ts`         | a mesma tabela, de **um item** (pela descrição): por loja escolhida e mês, o preço médio, a quantidade, o pago, as mesmas compras pelo menor preço da rede no mês, o menor e o preço médio da rede no mês (cartão Preço do item mês a mês, só expandido)                                                                                                                           | `GIA_SERVER_DATABASE_URL` |
| `por-indice.ts`         | a mesma tabela, por loja escolhida e item: o pago, as mesmas compras pelo menor preço da rede no mês e o pago só dos meses com faturamento; e o faturamento de cada loja (uma vez por mês, só os meses que têm) — aba Por índice                                                                                                                                                   | `GIA_SERVER_DATABASE_URL` |
| `operacoes.ts`          | `ctx.operacoes()` + `ctx.empresas()` (UF e `regiaoCb`): as operações do escopo do usuário, para o campo Operações — sem consulta ao DW                                                                                                                                                                                                                                             | —                         |
| `visao-geral.ts`        | a mesma tabela, por loja e mês (o período e até 12 meses antes): pago e pago pelo menor preço da rede no mês, e o faturamento; por categoria e item no período; por item e mês (pago, pelo menor preço, quantidade) e o menor e o preço médio de cada item na rede em cada mês; e os preços abaixo de 40% da mediana do item no mês                                                | `GIA_SERVER_DATABASE_URL` |

- **Fonte oficial** (decisão do usuário, 01/12/2026; `docs/conceito.md` §20): o schema
  `plano_preco` do DW — `planos` (o último plano válido de cada operação e mês: `is_last` e
  sem `deletado_em`), `resumo` (preço, quantidade e marca de cada item) e `indices` (o cadastro
  dos itens, com as categorias). O faturamento é o do Plano de Contas: `plano_conta.planos` +
  `plano_conta.resumo`, índice **1000 FATURAMENTO**. Antes, o módulo lia a tabela auxiliar do
  Superset (`planos_superset.fato_plano_precos_mat`), que é montada a partir dessas; os números
  são os mesmos, menos um erro da auxiliar em 2025 (§20.3). Cada consulta leva de 2 a 3,5 s no
  `gia dev`.
- **Por operação**: os handlers recebem `operacoes` (as refs escolhidas no campo Operações),
  conferem contra o `ctx.operacoes()` (fora do escopo → 403; nenhuma → 422) e filtram os
  planos pela **`loc_ref`, que é a própria ref da operação** (`01 cb`, `36 conc`, `17 vst`).
  O nome da loja na tela é o do cadastro do portal. Com `dashboard-preco.ler-rede`, aceitam
  também as refs de fora do escopo que vierem em `lojas` (ref, nome e região, mandados pela tela a
  partir das RPCs do portal) — o escopo ganha quando a ref está nos dois. Desde a 0.1.1 a porta é o
  modo de leitura do SDK: **uma** chamada `ctx.requireOperacao(ref, { modo: 'leitura' })` por
  consulta, na primeira loja pedida de fora do escopo (sem a chave, 403). Por isso o
  `leitura_ampla` do `_meta.json` lista os cinco handlers de leitura, o `gia validate` dá **1 aviso**
  (“Leitura FORA do escopo de loja”) e o `gia install` mostra a lista antes de instalar. Conferir
  loja por loja custaria uma busca da tabela de operações por loja (Q-04). O **menor preço** do gasto a mais e a
  média da rede continuam os da rede inteira.
- Ficam fora a loja de teste (`999 …`), as linhas de categoria e de total (`is_group`) e, nos
  planos das lojas Coco Bambu, os itens do cardápio Vasto (zerados).
- Só **leitura**: o módulo não grava em nenhum desses schemas.

### 2.1 Secrets / credenciais

- [ ] **`GIA_SERVER_DATABASE_URL`** — conexão com o **DW** (Postgres), com um usuário que tenha
      `SELECT` nas tabelas do plano de preço e do faturamento. Leitura já liberada: em
      homologação, conferida em 01/12/2026; em produção, o usuário do DW lê todas as tabelas de
      todos os schemas (informado pelo responsável em 07/12/2026). Os GRANTs abaixo ficam só como
      referência, se o módulo passar a usar um usuário próprio.

  ```sql
  GRANT USAGE ON SCHEMA plano_preco, plano_conta TO <usuario_do_modulo>;
  GRANT SELECT ON plano_preco.planos, plano_preco.resumo, plano_preco.indices TO <usuario_do_modulo>;
  GRANT SELECT ON plano_conta.planos, plano_conta.resumo TO <usuario_do_modulo>;
  ```

**Trava de teste**: não se aplica — o módulo não cria, altera nem exclui dado.

## 3. Posição no menu

- **Grupo**: `dashboards` → sub-grupo **Planos** → **Dashboard de Preço** (ao lado do Plano de
  Adega). O grupo e o sub-grupo são montados na `NAV_TREE` do host.

| Tela      | path               | label              | ícone (lucide) | permissão             | faqId             |
| --------- | ------------------ | ------------------ | -------------- | --------------------- | ----------------- |
| Principal | `/dashboard-preco` | Dashboard de Preço | `tags`         | `dashboard-preco.ler` | `dashboard-preco` |

## 4. Permissões e erros

- `dashboard-preco.ler` — abrir a tela, consultar as **operações do escopo** do usuário e **exportar** em Excel.
- `dashboard-preco.ler-rede` — consultar **todas as lojas da rede**, e não só as do escopo. Só
  funciona **junto com a `.ler`**. Depende das RPCs do portal **`public.operacoes_da_rede`** e
  **`public.empresas_da_rede`** (as mesmas do Dashboard de Contas; aceitam só chaves terminadas em
  `.ler-rede` e conferem que quem chama tem a chave). Sem elas no ambiente, o campo Operações
  mostra só o escopo — a tela não quebra. Público (aviso de 07/12/2026): diretores; a auditoria fica
  só com a `.ler` (as lojas do seu acesso). No `gia install`, os cinco handlers de leitura
  (`consumo`, `grafico-lojas`, `item-meses`, `por-indice` e `visao-geral`; o `operacoes` não)
  aparecem como **leitura fora do escopo** (ampliada só para quem tem esta chave; nenhum grava) — conferido
  no dry-run do `gia install` em 10/12/2026. O `gia dev` da alpha.74 não simula o modo de leitura
  (Q-04): o caso de uma pessoa com poucas lojas **e** esta chave foi testado com o modo simulado
  localmente (PRD, critérios de aceite). Na homologação falta só a lista da rede (as RPCs acima).
- `dashboard-preco.exportar` — **reservada**: não libera nada (não precisa atribuir). Só existe
  porque o `gia validate` exige uma chave de ação.

Grupo na árvore de Grupos e Papéis: Planos › Dashboard de Preço. Durante o desenvolvimento o
módulo se chamou `plano-preco`; o id, a rota e as chaves mudaram para `dashboard-preco` em
07/12/2026, antes da primeira entrega — não há permissão antiga instalada a migrar.

**Erros do handler**: 422 (período ausente ou inválido; nenhuma operação; item vazio ou com mais
de 200 caracteres no `item-meses`), 403 (sem permissão;
operação fora do escopo), 503 (falha no
banco do DW), 504 (DW passou de 30 s). O detalhe técnico fica no log com o prefixo
`[dashboard-preco]`.

## 5. Observações

- Substitui o painel **Plano de Preços** do Superset. As 9 abas dele viraram, na 0.1.0, um
  **painel de cartões** (decisão do usuário, 03/12/2026; `docs/conceito.md` §22.1): cada cartão
  expande em tela cheia com o gráfico e a tabela completa (`DataReport`). O que cada aba mostrava
  está nos cartões (mapa em `docs/artefatos/painel-cartoes-propostas.html`) — comparação por item,
  marca, Nº no plano, loja e mês do melhor/pior preço, média da rede, Faixa ±40%, variação do 1º
  ao último mês, gasto total ÷ faturamento e o mês a mês do item; saíram de vez a Análise Marcas e
  o total "média com zeros × quantidade" (o total é o pago de fato). A comparação por item usa
  todas as operações escolhidas nos dois períodos, e a Faixa ±40% é medida contra a média da rede
  inteira.
- **Gasto a mais sobre faturamento corrigido** (decisão do usuário, 30/11/2026): a conta do
  Superset dava ~−0,18% todo mês (menor preço zero das lojas que não compraram, sinal trocado,
  faturamento somado uma vez por item). Explicação em `docs/gasto-a-mais-correcao.md`.
- Diferenças em relação à query do Superset (decisões do usuário, 30/11/2026): um item por
  número + descrição (as lojas Vasto não se misturam com as CB) e o período por intervalo de
  meses. O preço médio é o pago ÷ a quantidade (sem quantidade, a média dos preços lançados).
- **Aba Comparativos** (04/12/2026, `docs/conceito.md` §23): a comparação entre as lojas
  escolhidas, no modelo da Comparativos do Dashboard de Contas. Não tem handler novo: usa o
  `grafico-lojas` e a região/estado do `operacoes`.
- **Aba Por índice** (04/12/2026, `docs/conceito.md` §24): o ranking das lojas escolhidas em cada
  categoria, item ou no total do plano, no modelo da aba Por índice do Dashboard de Contas.
  Handler novo **`por-indice`** (só leitura, mesma conexão e mesmos erros dos outros), chamado só
  quando a aba é aberta. Usa também a `BarrasRanking` (cópia do `dashboard-contas`, já no módulo).
- Excel gerado no navegador com `exceljs` (import dinâmico).
- Cópias do `dashboard-contas` para a Visão geral: `CartaoKpi`, `ColunasAgrupadas` e o trecho de
  `formato.ts` (o mesmo do `dashboard-plano-adega`), sem alteração (padrão 16).
- Cópias do `dashboard-contas` para a aba Comparativos: `DicaDaGrade`, `janela-de-colunas.ts` e
  `hooks/use-janela-de-colunas.ts`, sem alteração (padrão 16).
- `Dica` (ref. `fechamento-maestro`) e `MensagemErro` (ref. `fechamento-ifood-mensal`) são
  cópias sem alteração (padrão 16).

## 6. Questionamentos ao SDK

- **Q-01** (no repositório do módulo): no `DataReport`, a célula da coluna fixada na
  `linhaFixa` ficava por baixo das outras ao rolar para o lado. **Respondido**: corrigido na
  alpha.73; o contorno (`[&>td:first-child]:!z-[16]`) saiu na 0.1.1.

- **Q-02**: as barras de rolagem do corpo do `DataReport` não tinham o estilo do SDK.
  **Respondido**: corrigido na alpha.73 (`custom-scrollbar`); a `ROLAGEM_FINA` saiu na 0.1.1.

- **Q-03**: a `custom-scrollbar` não pinta o canto entre as duas barras; no tema escuro fica um
  quadrado branco no canto do `DataReport`. Aberto, não bloqueia:
  `[&_*::-webkit-scrollbar-corner]:bg-transparent` no `WidthFrame` — apagar quando o SDK corrigir.

- **Q-04**: o `requireOperacao` em modo leitura confere uma loja por chamada (cada uma busca a
  tabela de operações inteira) e o dev-shell não simula o modo. Aberto, não bloqueia: uma checagem
  por consulta, na primeira loja de fora do escopo; o caso da diretoria foi testado com o modo
  simulado localmente (Q-04 §6).

Vale também o Q-03 do `couvert` (chave de ação em módulo só de leitura).
