# INTEGRATION.md — handoff de `Plano de Preço` (`plano-preco`)

## 1. Identificação

- **Módulo**: `plano-preco` — Plano de Preço
- **Versão do pacote**: 0.1.0
- **Autor / contato**: Iago Pereira
- **Versão do SDK usada**: `@gia-cb/*` 0.1.0-alpha.72 (fixada)

## 2. Fontes de dados

Módulo **só leitura** — não cria tabela nem migration no portal e não grava nada.

| Handler (`src/server/`) | Fonte                                                                                                                                                                                                                                                                      | Acesso                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `comparativo.ts`        | a mesma tabela, por item: o período e o mesmo período do ano anterior (preço médio pago, quantidade, total) e o melhor e o pior preço do período                                                                                                                           | `GIA_SERVER_DATABASE_URL` |
| `comparativo-lojas.ts`  | a mesma tabela, por item e loja: preço médio pago, quantidade e total pago (as operações escolhidas com dado no período)                                                                                                                                                   | `GIA_SERVER_DATABASE_URL` |
| `tabela-comparativa.ts` | a mesma tabela, por item, loja e mês: o menor preço > 0 das operações escolhidas; e a média dos preços > 0 da rede inteira por item no período                                                                                                                             | `GIA_SERVER_DATABASE_URL` |
| `grafico-meses.ts`      | a mesma tabela, por item, loja e mês: preço médio pago, pago (preço × qtd) e quantidade das operações escolhidas; e a média e o menor preço da rede inteira por item e mês                                                                                                 | `GIA_SERVER_DATABASE_URL` |
| `grafico-lojas.ts`      | a mesma tabela, por item e loja: soma, quantidade, mínimo e máximo dos preços > 0, os meses com compra, o pago e as mesmas compras pelo menor preço da rede no mês (cartão Preço do item nas lojas); e as linhas do menor e do maior preço de cada item (loja, mês, marca) | `GIA_SERVER_DATABASE_URL` |
| `marcas.ts`             | a mesma tabela, por loja e item: o menor preço > 0 do período, as marcas e os meses desse preço                                                                                                                                                                            | `GIA_SERVER_DATABASE_URL` |
| `consumo.ts`            | a mesma tabela, por loja e item: a quantidade consumida no período (> 0) e o faturamento da loja (uma vez por mês)                                                                                                                                                         | `GIA_SERVER_DATABASE_URL` |
| `gasto-faturamento.ts`  | a mesma tabela, por loja e mês: pago acima do menor preço da rede, gasto total com os itens e o faturamento da loja (uma vez por mês)                                                                                                                                      | `GIA_SERVER_DATABASE_URL` |
| `individual.ts`         | a mesma tabela, por item e mês (preço médio sem zeros, quantidade, total) e o gasto a mais sobre faturamento (menor preço pago por produto e mês; faturamento da coluna `faturamento`, uma vez por loja e mês)                                                             | `GIA_SERVER_DATABASE_URL` |
| `operacoes.ts`          | `ctx.operacoes()` + `ctx.empresas()` (UF e `regiaoCb`): as operações do escopo do usuário, para o campo Operações — sem consulta ao DW                                                                                                                                     | —                         |
| `visao-geral.ts`        | a mesma tabela, por loja e mês (o período e até 12 meses antes): pago e pago pelo menor preço da rede no mês, e o faturamento; por categoria e item no período; e os preços abaixo de 40% da mediana do item no mês                                                        | `GIA_SERVER_DATABASE_URL` |
| `consolidado.ts`        | o plano de preço (DW, schema `plano_preco`), agrupado por item (`indice_formatado` + descrição) no período                                                                                                                                                                 | `GIA_SERVER_DATABASE_URL` |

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
  O nome da loja na tela é o do cadastro do portal. O **menor preço** do gasto a mais e a
  média da rede continuam os da rede inteira.
- Ficam fora a loja de teste (`999 …`), as linhas de categoria e de total (`is_group`) e, nos
  planos das lojas Coco Bambu, os itens do cardápio Vasto (zerados).
- Só **leitura**: o módulo não grava em nenhum desses schemas.

### 2.1 Secrets / credenciais

- [ ] **`GIA_SERVER_DATABASE_URL`** — conexão com o **DW** (Postgres), com um usuário que tenha
      **só** `SELECT` nas tabelas do plano de preço e do faturamento (o usuário de homologação já
      lê, conferido em 01/12/2026). **Confira em produção antes de instalar**: até a 0.1.0 de
      30/11 o módulo lia só a `planos_superset.fato_plano_precos_mat`.

  ```sql
  GRANT USAGE ON SCHEMA plano_preco, plano_conta TO <usuario_do_modulo>;
  GRANT SELECT ON plano_preco.planos, plano_preco.resumo, plano_preco.indices TO <usuario_do_modulo>;
  GRANT SELECT ON plano_conta.planos, plano_conta.resumo TO <usuario_do_modulo>;
  ```

**Trava de teste**: não se aplica — o módulo não cria, altera nem exclui dado.

## 3. Posição no menu

- **Grupo**: `dashboards` → sub-grupo **Planos** → **Plano de Preço** (ao lado do Plano de
  Adega). O grupo e o sub-grupo são montados na `NAV_TREE` do host.

| Tela      | path           | label          | ícone (lucide) | permissão         | faqId         |
| --------- | -------------- | -------------- | -------------- | ----------------- | ------------- |
| Principal | `/plano-preco` | Plano de Preço | `tags`         | `plano-preco.ler` | `plano-preco` |

## 4. Permissões e erros

- `plano-preco.ler` — abrir a tela, consultar as **operações do escopo** do usuário e **exportar** em Excel.
- `plano-preco.exportar` — **reservada**: não libera nada (não precisa atribuir). Só existe
  porque o `gia validate` exige uma chave de ação.

Grupo na árvore de Grupos e Papéis: Planos › Plano de Preço.

**Erros do handler**: 422 (período ausente ou inválido; nenhuma operação), 403 (sem permissão;
operação fora do escopo), 503 (falha no
banco do DW), 504 (DW passou de 30 s). O detalhe técnico fica no log com o prefixo
`[plano-preco]`.

## 5. Observações

- Substitui o painel **Plano de Preços** do Superset. Na 0.1.0, as abas **Plano
  Consolidado**, **Plano Individual**, **Gasto vs. Faturamento**, **Plano Comparativo**,
  **Análise de Consumo**, **Análise Marcas**, os **Gráficos Comparativos (Lojas e Meses)** e a
  **Tabela Comparativa** — as 9 abas do painel.
- **Gasto a mais sobre faturamento corrigido** (decisão do usuário, 30/11/2026): a conta do
  Superset dava ~−0,18% todo mês (menor preço zero das lojas que não compraram, sinal trocado,
  faturamento somado uma vez por item). Explicação em `docs/gasto-a-mais-correcao.md`.
- Diferenças em relação à query do Superset (decisões do usuário, 30/11/2026): um item por
  número + descrição (as lojas Vasto não se misturam com as CB), o mês ao lado da loja do
  melhor e do pior preço, e o período por intervalo de meses. O preço médio (média simples)
  e o total gasto (média com zeros × quantidade) seguem a query.
- Excel gerado no navegador com `exceljs` (import dinâmico).
- **Redesenho no modelo do Dashboard de Contas** (03/12/2026, em andamento — docs/conceito.md
  §22): a aba **Visão geral** já está no módulo; as 9 abas antigas viram Plano de preço,
  Comparativos e Por item nas próximas entregas.
- Cópias do `dashboard-contas` para a Visão geral: `CartaoKpi`, `ColunasAgrupadas` e o trecho de
  `formato.ts` (o mesmo do `dashboard-plano-adega`), sem alteração (padrão 16).
- `Dica` (ref. `fechamento-maestro`) e `MensagemErro` (ref. `fechamento-ifood-mensal`) são
  cópias sem alteração (padrão 16).

## 6. Questionamentos ao SDK

- **Q-01** (no repositório do módulo): no `DataReport`, a célula da coluna fixada na
  `linhaFixa` fica por baixo das outras ao rolar para o lado. Aberto, não bloqueia:
  `rowClassName` com `[&>td:first-child]:!z-[16]` — apagar quando o SDK corrigir.

- **Q-02**: as barras de rolagem do corpo do `DataReport` não têm o estilo do SDK. Aberto, não
  bloqueia: `ROLAGEM_FINA` (cópia do Plano de Adega) no `WidthFrame`.

Vale também o Q-03 do `couvert` (chave de ação em módulo só de leitura).
