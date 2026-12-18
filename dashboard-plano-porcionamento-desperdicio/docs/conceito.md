# Dashboards de Porcionamento e Desperdícios — conceito

> Módulo `dashboard-plano-porcionamento-desperdicio` · SDK `0.1.0-alpha.78` · template `rich-api` (leitura do DW por handler)
> Situação: **confirmado em 11/12/2026** (ok para implementar)
> Marque com **(suposição)** tudo que não veio do usuário.

## 1. Para que serve

Traz para o portal o painel **“Plano de Porcionamento e Desperdícios”** do Superset. São
dois planos:

- **Porcionamento**: quanto de cada proteína (filé, bacalhau, camarão…) liberada para a
  cozinha virou porção (aproveitamento e rendimentos), em Kg e em %, e o preço real do Kg
  depois da perda.
- **Desperdícios**: quanto se jogou fora de cada item (proteínas, molhos, guarnições,
  sobremesas, bebidas…), em quantidade e em R$, e qual loja perde mais e menos.

O painel vem **com as contas corrigidas** (seção 5): o Superset soma percentuais de loja
com loja (aparece “Aproveitamento Global 636,33%”) e as quatro abas de desperdício saem
vazias por causa de um filtro.

## 2. Quem usa

| Perfil                                 | Para quê                                                      | Onde                 |
| -------------------------------------- | ------------------------------------------------------------- | -------------------- |
| Diretoria / operações **(suposição)**  | comparar o aproveitamento e o desperdício entre lojas e meses | computador           |
| Gerente da loja e chef **(suposição)** | acompanhar o porcionamento e o desperdício da própria loja    | computador e celular |
| Controladoria / custos **(suposição)** | conferir o preço real do Kg e o valor desperdiçado            | computador           |

## 3. Fluxo de uso

1. Abre o módulo em **Dashboards › Planos › Dashboards de Porcionamento e Desperdícios**.
2. Escolhe o **período** — um mês, ou de um mês até outro (pedido do usuário em 11/12/2026, no
   lugar do ano; abre de janeiro até o mês atual, como os outros dashboards de plano) e as **lojas** (todas as do acesso, por padrão,
   ou só algumas). O filtro de atributo do Superset sai (R5). **Confirmado em 11/12/2026.**
3. **Consultar**: abre a aba escolhida. As abas são as do Superset, nos dois planos:

   | Plano         | Aba (Superset)            | O que mostra                                                                                                                                                                                       |
   | ------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Porcionamento | Plano Consolidado (`[M]`) | Conta e Item nas colunas fixas; os blocos **%** · **Kg** · **R$** (Preço de Compra e Real), como no Superset (14/12/2026)                                                                          |
   | Porcionamento | Plano Individual          | **todos os atributos** de cada **mês** (13 colunas por mês: % e Kg de cada um, Liberado, os dois preços), como no Superset. O seletor de medida de 11/12/2026 saiu em 14/12/2026                   |
   | Porcionamento | Plano Comparativo         | **todos os atributos** de cada item (13 colunas: % e Kg, Liberado, os dois preços), com as **lojas** nas colunas, como no Superset. Era só o Aproveitamento Real (11/12/2026); mudou em 14/12/2026 |
   | Porcionamento | BD Porcionamento          | a lista crua: loja, mês, conta, item, atributo, %, Kg, Liberado e os dois preços — para buscar, filtrar e exportar                                                                                 |
   | Desperdícios  | Plano Consolidado         | por item: menor perda e a loja, perda média, maior perda e a loja, total em R$ e em quantidade                                                                                                     |
   | Desperdícios  | Plano Individual          | por item e **mês**: quantidade, medida, valor e custo                                                                                                                                              |
   | Desperdícios  | Comparativo › Anos        | por item e **ano**: quantidade e valor desperdiçados                                                                                                                                               |
   | Desperdícios  | Comparativo › Lojas       | por item e **loja**: quantidade e valor desperdiçados                                                                                                                                              |

4. Ordena, busca, filtra pelas colunas e **Exportar** baixa o Excel do que está na tela.

No celular: a barra de filtros recolhe ao consultar (padrão 1) e toda tabela vira cartões (§28).

## 4. Dados

| Dado             | Fonte                                                                                            | Chave e período                                                | Lê ou grava |
| ---------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ----------- |
| Porcionamento    | DW, schema `plano_porcionamento` (`planos`, `resumo`, `indices`), pelo `GIA_SERVER_DATABASE_URL` | `loc_ref` da operação + `ano`/`mes` do plano                   | só lê       |
| Desperdícios     | DW, schema `plano_desperdicio` (`planos`, `resumo`, `indices`)                                   | `loc_ref` da operação + `ano`/`mes` do plano                   | só lê       |
| Lojas do seletor | cadastro de Empresas do portal (`ctx.empresas()`, escopo do usuário)                             | `operacao_ref` = `loc_ref` do plano; o id da Empresa é a chave | só lê       |

- **Não grava nada.** Sem trava de teste (padrão 12 não se aplica) e sem migrations.
- **Fonte**: até 14/12/2026, as tabelas do Superset (`planos_superset.fato_porcionamento_mat` e
  `fato_desperdicio_mat`, “inicialmente”, palavra do usuário em 11/12/2026). Em 14/12/2026 o
  usuário pediu a troca pelos schemas de origem, `plano_porcionamento` e `plano_desperdicio`, como
  no Plano de Adega. Só os handlers mudaram. Vale a versão final de cada plano (`is_last`, não
  excluída). Conferido em 14/12/2026:
  - porcionamento: os Kg batem com a tabela do Superset nos planos que não mudaram depois da
    última carga dela. Diferem planos alterados depois (ex.: 02, 25, 69, 86 em 2026) e os meses
    que a carga ainda não tinha (nov e dez/2026). A fonte nova também tem planos de meses futuros
    (até 2028), e o seletor vai só até o mês atual;
  - desperdício: as quantidades batem. O **custo** não: o do plano (`resumo.custo`) vem zerado em
    quase todo 2025 e fora da realidade em 2026 (até R$ 8.874,82 o Kg de pescada). **Decisão do
    usuário, 14/12/2026: custo do cadastro do item** (`indices.custo`), que é o que a tabela do
    Superset tinha na maioria dos itens. Valor jan–nov/2026: R$ 6,13 mi (era R$ 3,54 mi na tabela
    do Superset, que tinha custo zero ou desatualizado em parte dos itens).
- **Loja = Empresa da operação do `loc_ref`** (18/12/2026; até então era o número, `01 cb` → 1): CB e Vasto da
  mesma loja somam juntas (08, 17, 25, 69 e 86 têm as duas), como já acontecia na tabela do Superset. Ver §31. O DW não tem
  nome nem região da loja: vêm do cadastro de Empresas (`regiaoCb`).
- **Loja ↔ portal pela operação** (18/12/2026, devolutiva do time do Portal GIA; até a 0.1.0 era pelo
  número do nome da Empresa): o `loc_ref` tem de ser um `operacao_ref` do portal. Ver §31.

### O que há no DW (medido em 11/12/2026, na tabela do Superset — a fonte até 14/12/2026)

| Tabela        | Anos                                        | Lojas | Linhas (2026) |
| ------------- | ------------------------------------------- | ----- | ------------- |
| Porcionamento | 2024 (só 1 loja, fev), 2025, 2026 (jan–nov) | 89    | 275 mil       |
| Desperdícios  | 2025, 2026 (jan–nov)                        | 92    | 438 mil       |

**Porcionamento** — uma linha por loja × mês × item × atributo (sem repetição). 7 contas
(`1 CARNES` … `7 OUTROS`), 50 itens em 2026. Atributos:

| Atributo                                        | Unidade | Como é na linha da loja                                  |
| ----------------------------------------------- | ------- | -------------------------------------------------------- |
| Quantidade Liberada (Kg)                        | Kg      | o que saiu para porcionar                                |
| Rendimento Nobre / Secundário / Subproduto (Kg) | Kg      | o que virou cada tipo de porção                          |
| Aproveitamento Real (Kg)                        | Kg      | = Nobre + Secundário (16.359 de 16.359 linhas)           |
| Aproveitamento Global (Kg)                      | Kg      | = Real + Subproduto (16.359 de 16.359)                   |
| cada um dos acima em **(%)**                    | fração  | = Kg ÷ Quantidade Liberada (8.497 de 8.498 com liberado) |
| Preço de Compra (R$)                            | R$/Kg   | o preço do Kg comprado                                   |
| Preço Real (R$)                                 | R$/Kg   | = Preço de Compra ÷ Aproveitamento Real (%)              |

- Há linhas de **grupo** (item = nome da conta, ex.: item `1 CARNES`), todas zeradas. O
  Superset tira as de 1 a 5, mas esquece `6 CAMARÕES` e `7 OUTROS`. O módulo tira todas.
- Cerca de metade das linhas de 2026 tem **liberado zero** (o item não foi porcionado
  naquele mês na loja).
- 17 linhas de 2026 têm % acima de 100% (ex.: Subproduto 126,6), e há valores fora da
  curva (Alcatra, 85.CB Estação BH, jun/2026: 4.840 Kg liberados). O módulo mostra como
  vem.

**Desperdícios** — uma linha por loja × mês × item. 9 contas (`1 PROTEÍNAS` … `9 LEITES E
MANTEIGAS`), 454 itens. Colunas: `valor` = **quantidade** desperdiçada, `tipo_valor` = a
**medida** dela (KG, L, UNIDADE, FATIA, INTEIRO, PORÇÃO, “200 g”…), `custo` = custo de uma
unidade dessa medida, e `atributo` = a **categoria** do item (cada item tem uma só):

| Categoria        | Contas                                                      |
| ---------------- | ----------------------------------------------------------- |
| DESPERDÍCIO      | proteínas, pré-preparos, bebidas                            |
| INSUMO           | proteínas (queijos…), guarnições, hortifruti, grãos, leites |
| ITEM DE PRODUÇÃO | molhos, guarnições, pré-preparos, hortifruti                |
| SOBREMESA        | sobremesas prontas                                          |

- Meses fora da curva (custo do cadastro, 14/12/2026): mar/2025 (R$ 3,28 mi), mai/2025
  (R$ 1,27 mi) e jun/2026 (R$ 1,01 mi), contra R$ 350–600 mil nos outros. O módulo mostra como vem
  **(suposição)**.

## 5. Regras de negócio

| #   | Regra                                                                                                                                                                                                                                                                                                                                                                                  | Exemplo                                                                                                                                                                                            | Origem                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| R1  | **Percentual de mais de uma loja ou mês = soma dos Kg ÷ soma do liberado**, nunca a soma dos percentuais. O Superset soma as frações de cada loja e de cada mês. **Confirmado em 11/12/2026.**                                                                                                                                                                                         | Filé mignon, 2026: Aproveitamento Global = 277.761,71 ÷ 309.065,22 = **89,87%**. O Superset mostra 636,33%. Jan/2026, Aproveitamento Real = 23.781,85 ÷ 28.496,30 = **83,46%** (Superset: 54,71%). | análise do DW, 11/12/2026 |
| R2  | A coluna **R$** do Superset repete o número do % com R$ na frente (54,71% → R$ 54,71) e não é dinheiro. Os preços de verdade (**Preço de Compra** e **Preço Real**, R$/Kg) existem e o Superset não os mostra. **Confirmado em 11/12/2026: a coluna R$ sai e entram Preço de Compra e Preço Real.** Preço de vários meses ou lojas = média ponderada pelo liberado **(suposição)**.    | Goiânia, jan/2026, filé: compra R$ 75,56/Kg; com 84,66% de aproveitamento, o Kg aproveitado sai a R$ 89,25.                                                                                        | análise do DW             |
| R3  | Linhas de grupo (item = nome da conta) saem de todas as abas.                                                                                                                                                                                                                                                                                                                          | `1 CARNES`, `6 CAMARÕES`, `7 OUTROS`                                                                                                                                                               | query do Superset + DW    |
| R4  | ~~Comparativo e BD do porcionamento mostram só o **Aproveitamento Real**.~~ Em 14/12/2026 o **Comparativo** passou a mostrar **todos os atributos** de cada loja, como o Superset mostra sem o filtro de atributo; o **BD** continua só com o Aproveitamento Real.                                                                                                                     | —                                                                                                                                                                                                  | query do Superset         |
| R5  | As abas de desperdício **não usam o filtro de atributo** “Aproveitamento Real (%)”. Ele é do porcionamento, o painel o aplica em todas as abas, e por isso as quatro saem vazias (a tabela de desperdício não tem esse atributo).                                                                                                                                                      | 2026: 438 mil linhas de desperdício; com o filtro, zero.                                                                                                                                           | análise do DW             |
| R6  | **Valor desperdiçado = quantidade × custo**. O Superset só conta no valor os itens da categoria DESPERDÍCIO; insumos, itens de produção e sobremesas entram na quantidade mas não no valor. **Confirmado em 11/12/2026: todas as categorias contam.**                                                                                                                                  | out/2026, Goiânia: purê de macaxeira 47,16 Kg × R$ 5,70 = R$ 268,81, que hoje fica fora do valor.                                                                                                  | análise do DW             |
| R7  | **Quantidade só se soma na mesma medida.** O Superset soma Kg com litro, unidade e fatia. O total em quantidade fica por item (cada item tem uma medida); acima do item (conta e total), só o valor em R$. **Confirmado em 11/12/2026.**                                                                                                                                               | —                                                                                                                                                                                                  | análise do DW             |
| R8  | **Menor perda, maior perda, perda média e as lojas**: calculadas por item, entre as lojas da consulta, **no período escolhido** (era o ano até a troca do filtro, 11/12/2026), em R$ com todas as categorias (R6). **Confirmado em 11/12/2026.** O Superset calcula sobre a tabela inteira (todos os anos, todas as lojas) e só com a categoria DESPERDÍCIO, e ignora lojas sem perda. | —                                                                                                                                                                                                  | query do Superset         |
| R9  | **Custo** no Plano Individual de desperdício = custo médio da unidade (valor ÷ quantidade) **(suposição)**. O Superset soma o custo unitário de loja com loja.                                                                                                                                                                                                                         | —                                                                                                                                                                                                  | query do Superset         |
| R10 | **Comparativo › Anos** compara os anos que existem (2025 × 2026), lado a lado, **nos mesmos meses do período** (jan–mar/2026 → jan–mar de cada ano; decisão do usuário em 11/12/2026, com a troca do ano pelo período). **Confirmado em 11/12/2026.** No Superset, o filtro de ano deixa um ano só.                                                                                    | —                                                                                                                                                                                                  | query do Superset         |

## 6. Permissões

| Chave                                           | O que libera                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| `dashboard-plano-porcionamento-desperdicio.ler` | ver o módulo e exportar o Excel (padrão 20), nas lojas do próprio acesso |

## 7. Fora do escopo

- Gravar ou editar o plano (é do sistema de lançamento).
- Gráficos: o painel do Superset só tem tabelas.
- PDF **(suposição)**.

## 8. Componentes

Inventário feito em 11/12/2026 contra o `@gia-cb/ui`/`@gia-cb/sdk` alpha.74, os padrões do
`AGENTS.md` e os dashboards de plano já feitos.

| Peça                                                     | Onde existe                                                                          | Decisão                                                                                                                                                                                                                                                                                                                                                                | Artefato                             |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Estrutura da tela (como passar entre as 8 visões)        | composição de peças do SDK                                                           | **proposta A, escolhida em 11/12/2026**: plano no `SegmentedControl` da barra de filtros, as 4 visões do Superset no `GridTabsBar` embaixo                                                                                                                                                                                                                             | `artefatos/estrutura-propostas.html` |
| Barra de filtros (completa → enxuta, recolhe no celular) | SDK — `ListHeader`; workspace — padrões 1, 8 e 19                                    | usar do SDK, como nos outros dashboards                                                                                                                                                                                                                                                                                                                                | —                                    |
| Período (um mês ou de um mês até outro)                  | SDK — `SeletorDeCompetencia` (`PeriodoDeMeses`)                                      | usar do SDK, como no Dashboard de Preço — **troca do `Select` de ano pelo período, pedido do usuário em 11/12/2026**                                                                                                                                                                                                                                                   | —                                    |
| Lojas (várias, por região)                               | módulo `dashboard-plano-adega` — `EscolhaDeLojas` (por Empresa)                      | **derivado** em `EscolhaDeLojasDoPlano` (implementação, 11/12/2026): a chave é o id da Empresa (até 18/12/2026, o número da loja do DW) e não há Por estado (fica Por loja / Por região); outro nome, por não ser cópia (padrão 16)                                                                                                                                    | —                                    |
| Plano (Porcionamento / Desperdícios)                     | SDK — `SegmentedControl`                                                             | usar do SDK, na barra de filtros (estrutura A)                                                                                                                                                                                                                                                                                                                         | —                                    |
| Abas das visões                                          | SDK — `GridTabsBar` (padrão 7, embaixo)                                              | usar do SDK, como entregue: Porcionamento = Plano Consolidado, Plano Individual, Plano Comparativo, BD Porcionamento; Desperdícios = Plano Consolidado, Plano Individual, Comparativo Anos, Comparativo Lojas                                                                                                                                                          | —                                    |
| Tabela (conta → item, grupos de colunas, colunas fixas)  | SDK — `DataReport` (`linhaFixa`, `columnPinning`, `secaoDaLinha`)                    | usar do SDK numa composição própria, `TabelaPorConta`: **a conta é uma linha que abre e fecha, com os itens dentro** (§24, pedido do usuário em 15/12/2026; de 14 a 15/12, Conta e Item em duas colunas, como no Superset). Título do grupo centrado pelo SDK: Q-01. No celular, cartões com seletor de mês ou loja (§28; até 15/12/2026, a tabela rolava para o lado) | —                                    |
| Dica no título de cada coluna                            | workspace — padrão 25 + `Dica` (padrão 2)                                            | cópia da referência                                                                                                                                                                                                                                                                                                                                                    | —                                    |
| Mensagem de erro                                         | workspace — padrão 11, `MensagemErro`                                                | cópia da referência                                                                                                                                                                                                                                                                                                                                                    | —                                    |
| Estado vazio (“Escolha as lojas e o período”)            | SDK — `EmptyState`                                                                   | usar do SDK                                                                                                                                                                                                                                                                                                                                                            | —                                    |
| Exportar (Excel)                                         | SDK — `nomeArquivoExport` + exceljs, como nos outros                                 | `.ler` libera (padrão 20)                                                                                                                                                                                                                                                                                                                                              | —                                    |
| Barra de rolagem                                         | SDK — `custom-scrollbar` (padrão 22) + contorno do canto (Q-03 do `dashboard-preco`) | usar do SDK                                                                                                                                                                                                                                                                                                                                                            | —                                    |
| Cards de totais (padrão 3)                               | workspace — `BarraIndicadores`                                                       | **fora por ora**: o Superset não tem totais; a estrutura A não os pede                                                                                                                                                                                                                                                                                                 | —                                    |

## 9. Questionamentos ao SDK

Aberto por este módulo:

| Nº   | Tema                                                            | Situação | Solução provisória                                                                               |
| ---- | --------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------ |
| Q-01 | alinhar à esquerda o título do grupo de colunas do `DataReport` | aberto   | nenhuma: fica centrado como o SDK entrega (padrão 21); o mês aparece no menu de colunas e na FAQ |

Os que valem para este módulo e já foram abertos por outros:

| Nº                                     | Tema                                                         | Situação | Solução provisória                                        |
| -------------------------------------- | ------------------------------------------------------------ | -------- | --------------------------------------------------------- |
| `dashboard-preco` Q-03                 | canto entre as barras de rolagem no tema escuro              | aberto   | classe no `WidthFrame` (padrão 22)                        |
| `dashboard-plano-contas-planilha` Q-01 | altura mínima do `DataReport`                                | aberto   | o hook `use-altura-minima.ts` (padrão 26)                 |
| `dashboard-plano-adega` Q-05           | `Checkbox` indeterminado dentro de `<label>` repete o clique | aberto   | `preventDefault` na caixa, em `EscolhaDeLojasDoPlano.tsx` |

## 10. Perguntas em aberto

- [x] R1 — percentual pela soma dos Kg ÷ liberado (11/12/2026).
- [x] R2 — coluna R$ trocada por Preço de Compra e Preço Real (11/12/2026).
- [x] R6 — valor desperdiçado contando todas as categorias (11/12/2026).
- [x] Permissão `.ler-rede` para comparar a rede (11/12/2026). **Saiu na 0.1.1** (§31).
- [x] Filtros: ano + lojas (11/12/2026).
- [x] R7, R8 e R10 (11/12/2026).
- [ ] Suposições que restam: R9 (custo médio), perfis de uso, celular, outliers mostrados como vêm, PDF fora.

## 11. Padrão dos dashboards (14/12/2026)

Pedido do usuário: deixar o módulo no mesmo esquema do Dashboard de Contas, do Plano de Adega e
do Dashboard de Manutenção. As tabelas viram gráficos, e o `DataReport` aparece quando o gráfico
é expandido (o `CartaoPainel` do `dashboard-preco`: tela cheia com o gráfico no alto e a tabela
completa embaixo).

Propostas com dados reais (jan–nov/2026 × jan–nov/2025, todas as lojas menos a 999) em
`docs/artefatos/visao-geral-propostas.html`:

- **A — como o modelo** (recomendada). O plano fica na barra de filtros. Abas em cima: Visão
  geral, Comparativos e Por índice. A Visão geral tem 4 números com a variação contra o ano
  anterior (mesma loja, mesmo mês) e os cartões de Evolução, Composição e Desempenho das lojas.
  Cada visão de hoje abre em tela cheia a partir de um cartão (o mapa está no artefato).
  Comparativos e Por índice vêm em fases, como na Manutenção.
- **B** — só a Visão geral de A, sem as abas Comparativos e Por índice.
- **C** — os dois planos na mesma Visão geral, sem o seletor de plano.
- **D** — um cartão por visão de hoje, com o mesmo nome.
- **E** — painel compacto, com 6 números, 2 cartões e um menu de tabelas.

Números propostos para os cartões (jan–nov/2026):

- **Porcionamento**: Aproveitamento real 77,18% (+0,47 p.p.), Aproveitamento global 79,78%
  (+0,63 p.p.), Kg liberado 1.038,3 t (+6,0%), Preço real do Kg R$ 80,06 (+20,7%). As variações
  comparam só os 597 loja-mês pareados de 812.
- **Desperdícios**: Valor desperdiçado R$ 6,13 mi (−45,1% pareado; mar/2025 tem R$ 3,28 mi
  lançados num mês só), por loja e por mês R$ 6 mil, 410 itens com perda, 91 lojas.

As contas R1–R10 não mudam.

**Escolha do usuário (14/12/2026):** proposta **A** (como o modelo) e **Visão geral primeiro**.
As abas Comparativos e Por índice vêm depois, cada uma com a sua rodada de propostas. Feito na
0.1.0:

- a barra de abas de baixo (`GridTabsBar`) saiu; depois de consultar, a tela mostra a **Visão
  geral** do plano escolhido (`AbaVisaoGeral.tsx`), sem abas em cima enquanto só ela existe;
- os números e os cartões vêm do handler `visao-geral` (uma chamada com o período e a janela da
  comparação; as contas em `src/visao-geral.ts`);
- cada cartão abre em tela cheia (`CartaoPainel`) com a tabela de antes (`TabelaDaVisao.tsx`, a
  mesma busca por visão, montada só na tela cheia) ou com uma lista simples (`TabelaPlana.tsx`:
  o preço por loja e os itens que mais pesam);
- os gráficos e o cartão são cópias do Dashboard de Manutenção / Preço (padrão 16, Q-01 do
  `plano-adega`); a comparação em colunas usa a cor apagada (a recessiva some no tema escuro);
- "Kg liberado" não tem cor neutra no `CartaoKpi` (só `maior`/`menor`): subir fica verde;
- "Lojas com perda" não tem seta (mais lojas lançando não é melhor nem pior): mostra quantas
  lançaram na comparação;
- "Por loja, por mês" compara a média de todos os loja-mês das duas janelas (com o par, a
  variação seria a mesma do valor).

**VG1 — A variação ignora o mês em andamento** (decisão do usuário, 15/12/2026). As setas dos números
do topo, nos dois planos, e a do cartão Aproveitamento, mês a mês (§19) comparam só os meses já
terminados (horário de São Paulo) com os correspondentes a eles. Com dezembro de 2026 incompleto
contra dezembro de 2025 inteiro, o Kg liberado mostrava −1,4%, e as mesmas lojas tinham subido 6,8%
até novembro. O número do cartão continua com o mês em andamento, e a linha do Desempenho geral diz
qual ficou fora. Só com o mês em andamento no período, não há seta.

## 12. Aba Comparativos (fase 2, 14/12/2026)

A comparação **entre as lojas selecionadas**, item a item, no modelo da aba Comparativos dos
Dashboards de Contas, Preço e Manutenção. Cinco propostas com dados reais (jan–nov/2026, 82 lojas
no porcionamento e 92 em desperdícios) em `docs/artefatos/comparativos-propostas.html`.

| Proposta                            | O que é                                                                                                                                                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A — Como o modelo** (recomendada) | Árvore conta → item nas linhas; uma coluna por loja, região ou estado; Porcionamento: Kg liberado · Aproveitamento real · Δ; Desperdícios: R$ · R$ por mês · Δ; Comparar com Média/Melhor/Pior; Mostrar; Resumo das colunas num botão |
| B — Uma medida por vez              | A grade da A com o seletor Medida (real, global, nobre, secundário, subproduto, preço real) e só a medida e o Δ                                                                                                                       |
| C — Mapa de calor                   | Um número por loja, célula pintada; Kg, Δ e Ganho só na dica e no Exportar                                                                                                                                                            |
| D — Com a Rede ao lado              | A + bloco e opção Rede (todas as lojas com plano), como a Média do grupo do Contas                                                                                                                                                    |
| E — Por região, resumo aberto       | A com Colunas: Região e os cartões do Resumo das colunas abertos                                                                                                                                                                      |

Contas propostas (iguais nas cinco):

| Nº  | Regra                                                                                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CP1 | Aproveitamento real = Σ Kg aproveitado ÷ Σ Kg liberado (R1); Média = a mesma conta nas lojas selecionadas que liberaram o item; Melhor/Pior = o maior/menor % entre elas. Rede jan–nov/2026: 77,18%.                   |
| CP2 | Δ = % da coluna − referência (p.p.); verde = aproveita mais. Degraus 0,5 / 2 / 5 / 10 p.p. (confirmado).                                                                                                               |
| CP3 | Ganho R$ = (Kg liberado − Kg aproveitado ÷ % da referência) × Preço de Compra; abaixo de R$ 500 em branco.                                                                                                             |
| CD1 | R$ por mês = valor ÷ meses com desperdício lançado na loja; Média = Σ valor ÷ Σ meses das lojas com perda no item (rede: R$ 6,4 mil por loja-mês); Melhor = a menor, Pior = a maior; loja sem perda no item fica fora. |
| CD2 | Δ = R$ por mês − referência; cor pela distância relativa 5 / 10 / 25 / 50% (confirmado); Ganho R$ = Δ × meses da loja.                                                                                                 |
| CR1 | Região e estado = as lojas somadas, pelo cadastro de Empresas.                                                                                                                                                         |

Para decidir junto: os degraus da cor; os 6 loja-item com aproveitamento fora de 0–100% (viram o
Melhor e o Pior: 394,88% e 0,00%); um mínimo para o Melhor do desperdício (a menor perda é de loja
que lança quase nada); desperdício ÷ faturamento (precisa de outra fonte, fica para depois).

**Escolha do usuário (14/12/2026):** proposta **A** (como o modelo), com:

- **fora de 0–100%**: o loja-item com aproveitamento real ≤ 0% ou > 100% continua na grade (com
  aviso) e na Média (o Kg soma), mas **não entra no Melhor nem no Pior**;
- **mínimo para o Melhor do desperdício**: só entra a loja com perda lançada no item em **ao menos
  metade dos meses** dela (os meses com desperdício lançado na loja, no período);
- **degraus da cor** como propostos: 0,5 / 2 / 5 / 10 p.p. no porcionamento; 5 / 10 / 25 / 50% de
  distância relativa em desperdícios.

**Implementação (14/12/2026):** handler `comparativos` (loja × item; no desperdício, os meses com
perda por item, conta e loja numa consulta com `grouping sets`), contas em `src/comparativos.ts`,
tela em `src/components/AbaComparativos.tsx` e cartões em `CartoesDoComparativo.tsx` (próprio: o
`CartoesDasColunas` da Manutenção lê o faturamento). Cópias sem alteração da Manutenção:
`DicaDaGrade`, `Escolha`, `janela-de-colunas.ts`, `use-janela-de-colunas`, `use-cabe-o-resumo`,
`use-com-hover`. As abas Visão geral | Comparativos ficam logo abaixo da barra de filtros, como na
Manutenção. O handler `lojas` passou a mandar o estado (`endereco.uf`; na rede, o `estado` da RPC).
Ao lado do Kg e do R$, o "⚠" marca o aproveitamento fora de 0–100%.

**Mínimo de volume (decisão do usuário, 14/12/2026):** no porcionamento, o Melhor e o Pior de
cada linha só consideram as lojas que liberaram ao menos **10% do Kg liberado médio por loja**
naquela linha (`MINIMO_DO_VOLUME`). Motivo: as lojas 33, 75 e 97 liberaram de 15 a 51 kg em 2026,
com o aproveitado igual ao liberado, e o Melhor do total ficava em 100%. Com o mínimo
(jan–nov/2026, rede), o Melhor do total vai a 96,71% (Carnes 96,71%, Peixes 96,52%); 5% dava o mesmo
Melhor, e 20% mudava o Pior de Carnes de 48,75% para 67,75%. A loja abaixo do mínimo continua na
grade, na Média, no Δ e no Ganho; a dica do item diz quantas ficaram fora.

## 13. Aba Por índice (fase 3, 14/12/2026)

Pedido de 14/12/2026, depois dos Comparativos: o ranking das lojas em cada índice, no modelo da
aba Por índice dos Dashboards de Contas, Preço e Manutenção. Propostas em
`docs/artefatos/por-indice-propostas.html` (dados reais do DW, jan–nov/2026; ano anterior
jan–nov/2025):

| Proposta                            | O que é                                                                                                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **A — como o modelo** (recomendada) | uma linha por loja (região, estado), uma coluna por índice e o gráfico de ranking do índice que ordena; Mostrar: valor ou Δ média |
| B — A + Δ ano anterior              | o índice agora menos o dos mesmos meses do ano anterior (consulta a mais, só quando escolhido)                                    |
| C — só a tabela, com barrinha       | sem gráfico; barrinha proporcional ao maior da coluna em cada célula                                                              |
| D — por conta (e categoria)         | uma Medida no alto; colunas = as contas do plano (porcionamento) ou as categorias (desperdício)                                   |
| E — um índice, mês a mês            | colunas = os meses, célula pintada pela distância da média do mês                                                                 |

Índices da A:

- **Porcionamento**: Aproveitamento real, Aproveitamento global, Nobre, Secundário, Subproduto,
  Preço real do Kg e Kg liberado (soma do Kg ÷ soma do liberado da loja, R1; preço real, R2).
  Média das linhas = a mesma conta somando as lojas (Kg liberado: média simples). Verde o melhor e
  vermelho o pior da coluna; Secundário, Subproduto e Kg liberado sem cor. Rede jan–nov/2026:
  aproveitamento real 77,18%, global 79,78%, preço real R$ 80,06.
- **Desperdícios**: R$ por mês no total e em cada uma das 9 contas (valor ÷ meses com perda na
  loja, como nos Comparativos). Média das linhas = Σ valor ÷ Σ meses: R$ 6,4 mil por loja-mês.
- Abre com os piores primeiro; linha sem valor fica com "—" e no fim.

Para decidir junto: as **12 lojas com pouco volume** (menos de 10% do Kg médio por loja; três com
15 a 39 kg e 100% de aproveitamento, duas com 53% e 58%) vão para o fim da ordem e sem cor, ou ficam
no ranking; a ordem inicial (piores ou melhores primeiro); em Desperdícios, as 9 contas como
colunas ou só o total e as maiores.

**Escolha do usuário (14/12/2026):** proposta **A** (como o modelo), com:

- **pouco volume**: a loja que liberou menos de 10% do Kg liberado médio por loja (no índice que
  ordena) vai para o **fim da ordem, sem cor** — continua na tabela e na Média das linhas;
- **ordem inicial**: os **piores primeiro** (menor aproveitamento real; maior desperdício);
- **Desperdícios**: o **Total e as 9 contas** como colunas; o seletor Índices esconde as que o
  usuário não quiser.

**Implementação (14/12/2026):** contas em `src/por-indice.ts` (PI1–PI6) e tela em
`src/components/AbaPorIndice.tsx`, adaptada da aba Por índice da Manutenção (seletor de índices,
Mostrar, Linhas, Com gráfico | Só a tabela, Ajustes e cartões no celular, tela cheia, Exportar).
Sem handler novo: a aba usa a consulta dos Comparativos (`comparativos`, o mesmo cache). Os tons
do Δ vêm dos Comparativos (`tomDoNivel`, `degrau`). Conferido no `gia dev` (jan–dez/2026, rede):
83 lojas no porcionamento, média 77,17%, 12 com pouco volume; 92 em desperdícios, média R$ 6,4 mil.

## 14. Aba Validações (fase 4, 14/12/2026)

Pergunta do usuário em 14/12/2026: “Conseguimos aplicar validações assim como nos outros
dashboards?”. A Validações da Manutenção compara dois planos que devem ser iguais (Plano de Contas ×
Plano de Manutenção, zero exato). Aqui isso não se repete: o Plano de Contas (`plano_conta`) só tem
as **compras** 2.1.4 Carnes, 2.1.5 Peixes e 2.1.3 Camarão, que não batem com o Kg liberado × preço
de compra do porcionamento (Carnes: mediana 86%, p10–p90 33%–164%; Frutos do mar ÷ Camarão ≈ 4%),
e nada de desperdício. As validações propostas são **dos próprios planos** (resposta do usuário:
“Sim, com todas”). Propostas em `docs/artefatos/validacoes-propostas.html` (dados reais,
jan–nov/2026, rede).

Regras (todas **propostas**, a confirmar; tolerâncias também):

| Plano         | Regra                        | O que pega                                                         | Casos  |
| ------------- | ---------------------------- | ------------------------------------------------------------------ | ------ |
| Porcionamento | Rendimentos ≠ aproveitamento | Nobre + Secundário ≠ Real, ou Real + Subproduto ≠ Global (0,01 kg) | 341    |
| Porcionamento | Aproveitado > liberado       | Real ou Global maior que o Kg liberado                             | 26     |
| Porcionamento | Liberado sem aproveitado     | Kg liberado e Real zerado                                          | 6      |
| Porcionamento | Sem preço de compra          | Kg liberado e preço zerado (o preço real não sai)                  | 107    |
| Porcionamento | Preço fora da curva          | abaixo de ⅓ ou acima de 3× a mediana do item na consulta           | 24     |
| Porcionamento | Mês sem plano                | sem plano no mês, depois do primeiro mês da loja no período        | 7      |
| Desperdícios  | Item sem custo no cadastro   | perda num item com `indices.custo` zerado: entra com R$ 0          | 31.567 |
| Desperdícios  | Custo do plano ≠ cadastro    | custo do plano abaixo de ½ ou acima de 2× o do cadastro            | 3.560  |
| Desperdícios  | Mês fora da curva            | perda do mês acima de 3× a mediana dos meses da loja (≥ 4 meses)   | 50     |
| Desperdícios  | Mês sem plano                | idem                                                               | 16     |

Achados para o usuário:

- os 341 casos de “Rendimentos ≠ aproveitamento” são **todos do 4.1 Frango** (341 das ~750
  linhas do item): nessas linhas o Real já inclui o Subproduto (Real = Global). Regra do plano para
  o Frango ou erro? Se for erro, o Aproveitamento real do Frango está alto nessas lojas;
- **235 itens de desperdício sem custo no cadastro** (36% das linhas com perda) entram com R$ 0;
  pelo custo lançado no plano seriam ~R$ 1,3 mi (ex.: 1.88 Pc File Peixe Prato 400g, R$ 480 mil).

| Proposta                                         | O que é                                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------------------- |
| A — como na Manutenção (o mapa)                  | uma linha por mês e loja, coluna Conferir e uma por regra; o clique abre os casos |
| B — indicadores + lista de casos                 | um cartão por regra (filtra) e uma linha por caso, com lançado e esperado         |
| C — uma linha por loja no período                | total de casos, meses e uma coluna por regra por loja                             |
| D — árvore regra › loja › casos                  | `DataReport` em árvore, a regra explicada na linha                                |
| **E — A, com o cadastro separado** (recomendada) | Ver: Lançamentos (o mapa da A, só regras da loja) \| Cadastro (um item por linha) |

Para decidir junto: o Frango; os itens sem custo (só aviso, ou usar o custo do plano nesses itens);
as tolerâncias; o mês corrente no “Mês sem plano”.

**Escolha do usuário (14/12/2026):** proposta **E** (o mapa da A para os lançamentos da loja e uma
vista à parte, por item, com o cadastro), com:

- **Frango**: não se sabe se é regra do plano; os casos **continuam na validação** (conferir com
  quem cuida do plano antes de mudar qualquer conta);
- **itens sem custo**: **só aviso** nas Validações; os números da tela continuam pelo custo do
  cadastro;
- **tolerâncias** como propostas (⅓–3× da mediana do item; 3× a mediana da loja; ½–2× do
  cadastro; mês sem plano depois do 1º mês da loja, incluindo o mês corrente).

**Implementação (14/12/2026):** handler `validacoes` (os casos já filtrados no DW: ~1,7 s com a
rede no ano), `src/validacoes.ts` (as regras e os textos, os mesmos das dicas e da FAQ) e
`src/components/AbaValidacoes.tsx` (o `DataReport` do SDK, como na Manutenção, com Ver,
Regras e Mostrar). A vista Cadastro do porcionamento junta por item os casos de preço (sem preço
e fora da curva). Visto no `gia dev` com a rede, jan–dez/2026: o mês corrente (dez) aparece como
“Mês sem plano” em quase toda loja de desperdício, como combinado.

## 15. Preço real do Kg por loja contra o esperado (15/12/2026)

Pergunta do usuário: “tem opção melhor de gráfico para preço real do kg por loja?”. Propostas com
dados reais em `docs/artefatos/preco-real-por-loja-propostas.html`. **Escolha (15/12/2026): A —
Preço contra o esperado** (modelo 2A do dicionário de gráficos).

O ranking em barras comparava preços que não se comparam: com “Todos os itens”, o preço depende do
que a loja porciona; três das oito “mais baratas” tinham liberado de 15 a 51 Kg no ano; e um preço
digitado errado dobrava o preço de uma loja.

| #   | Regra                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PE1 | Esperado da loja = Σ (preço real do item nas lojas escolhidas juntas × Kg aproveitado do item na loja) ÷ Σ Kg aproveitado. Com um item, o preço dele   |
| PE2 | Preço real da loja = R2, só nos itens com preço e Kg aproveitado                                                                                       |
| PE3 | Diferença = Preço real ÷ Esperado − 1. Vermelho com + = mais cara; verde com − = mais barata                                                           |
| PE4 | Preço de compra fora da curva (regra da §14) não entra, nem na loja nem no esperado                                                                    |
| PE5 | Fora do gráfico, no fim da tabela com o motivo: menos de 10% do Kg liberado médio por loja, aproveitamento fora de 0–100% (regras da §13) ou sem preço |

O esperado é das **lojas escolhidas**: muda com a seleção. Com menos de duas lojas comparáveis, o
cartão pede mais lojas no lugar do gráfico. O **Preço real do Kg** do topo não mudou: segue o plano
como foi lançado, com os preços fora da curva (decisão em aberto).

Feito em `src/preco-esperado.ts` (a conta), `src/components/graficos/DesvioDoEsperado.tsx` (o
gráfico) e `semForaDaCurva` no handler `visao-geral`.

## 16. Kg liberado, mês a mês, em coluna dividida (15/12/2026)

Pergunta do usuário: “tem outra opção melhor de gráfico para kg liberado, mês a mês?”. Propostas com
dados reais em `docs/artefatos/kg-liberado-mes-a-mes-propostas.html`. **Escolha (15/12/2026): B —
Coluna dividida com a marca de 2025.**

As colunas lado a lado somavam todas as lojas de cada ano. Como entraram lojas no plano, a diferença
parecia aumento: de janeiro a novembro de 2026, +28,7% no total e +6,8% nas mesmas lojas.

| #   | Regra                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------- |
| KL1 | Mesmas lojas = as que têm plano no mês e no mês correspondente da comparação (a mesma regra da variação do topo), mês a mês |
| KL2 | Coluna = Kg de todas as lojas do mês: mesmas lojas embaixo, as demais em cima. Risco = Kg das mesmas lojas no mês comparado |
| KL3 | Variação = Kg das mesmas lojas no mês ÷ Kg delas no mês comparado − 1, em número inteiro e sem verde ou vermelho            |
| KL4 | Mês corrente (horário de São Paulo) ou depois dele = “parcial”: apagado, sem risco e sem variação                           |

A seta do **Kg liberado** no topo também ignora o mês corrente (§11, VG1): as duas contam a mesma
história.

Feito em `src/visao-geral.ts` (`mesmasPorMes`) e `src/components/graficos/ColunaDividida.tsx` (o
gráfico). O handler `visao-geral` não mudou.

## 17. Rendimento por item, de cada 100 kg (15/12/2026)

Pergunta do usuário: “tem alguma opção melhor de gráfico para rendimento por item?”. Propostas com
dados reais em `docs/artefatos/rendimento-por-item-propostas.html`. **Escolha (15/12/2026): A — De
cada 100 kg** (modelos 4A e 4B do dicionário de gráficos).

A barra empilhada só tinha o total escrito: as partes dependiam do mouse (que o celular não tem) e
a perda não aparecia, a barra só acabava antes.

| #   | Regra                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------- |
| RI1 | Faixa = Kg da parte ÷ Kg liberado, no período e nas lojas escolhidas (a R1)                                            |
| RI2 | Perda = Liberado − Nobre − Secundário − Subproduto. Inclui a limpeza normal do item (casca, osso, gordura)             |
| RI3 | Perda negativa = mais Kg aproveitado do que liberado: aparece com o sinal e um aviso que leva às Validações            |
| RI4 | Traço (—) = o plano não lançou nada na parte; menos de meio grama também é traço                                       |
| RI5 | Os números são o peso de cada parte, cada um na sua unidade: t a partir de mil Kg, kg a partir de 1 Kg, g abaixo disso |

**Mudança (15/12/2026, pedido do usuário):** as colunas mostravam quantos kg de cada 100 (61,2) e
passaram a mostrar o peso (199,6 t), na unidade do tamanho dele (`pesoCurto`). A proporção ficou na
faixa.

Em aberto: o cadastro tem um campo `referencia` por item (Filé mignon 85%, Polvo 35%) que o módulo
não usa. Se quem cuida do plano confirmar que é o aproveitamento esperado, a proposta **B** (Real
contra a referência) pode entrar junto.

Feito em `src/components/graficos/FaixaDeCem.tsx` (o gráfico) e `TEXTO_RENDIMENTO` em
`src/helpers.ts` (as dicas e a FAQ). O handler `visao-geral` não mudou.

## 18. Aproveitamento real por loja: as piores e as melhores (15/12/2026)

Pergunta do usuário: “tem alguma opção melhor de gráfico para aproveitamento real por loja?”.
Propostas com dados reais em `docs/artefatos/aproveitamento-por-loja-propostas.html`. **Escolha
(15/12/2026): B — As piores e as melhores** (modelo 2B do dicionário de gráficos).

No ranking em barras, a primeira loja passava de 100% (lançamento errado), seis das oito primeiras
quase não porcionaram no ano e as lojas com problema só apareciam na última página.

| #   | Regra                                                                                                                                                                            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AL1 | Valor da loja = R1 (Σ Kg real ÷ Σ Kg liberado), com todos os itens ou só o escolhido                                                                                             |
| AL2 | A referência são as lojas escolhidas juntas, o mesmo número do topo: inclui as lojas que ficam fora da comparação, como a Média das abas Comparativos e Por índice               |
| AL3 | Fora da comparação: menos de 10% do Kg liberado médio por loja (no item, se houver um escolhido) e aproveitamento de 0% ou acima de 100% (regras da §13). O cartão avisa quantas |
| AL4 | Linha dos meses: do menor ao maior mês da loja, com a tracejada dentro. Cada loja tem a sua escala. Mês sem plano, de 0% ou acima de 100% interrompe a linha (a dica diz qual)   |
| AL5 | Cinco de cada lado no cartão; na tela cheia, todas, em páginas, com o Plano Comparativo embaixo. Com uma loja só na comparação, o cartão mostra a loja, sem a diferença          |

Feito em `src/visao-geral.ts` (`aproveitamentoPorLoja`), `src/components/graficos/PioresEMelhores.tsx`
(deriva do `AcimaEAbaixo` do `dashboard-plano-manutencao`) e `meses` no handler `visao-geral`.

## 19. Aproveitamento, mês a mês, em número com linha (15/12/2026)

Pergunta do usuário: “tem alguma outra opção de gráfico para a sessão aproveitamento mês a mês?”.
Propostas com dados reais em `docs/artefatos/aproveitamento-mes-a-mes-propostas.html`. **Escolha
(15/12/2026): B — Número com linha** (modelo 5A do dicionário de gráficos).

O gráfico de antes começava a escala no 0%. O aproveitamento muda poucos pontos no ano, e as duas
linhas viravam dois riscos colados.

- **Número**: o percentual do período inteiro (R1), o mesmo do topo em Real e Global.
- **Diferença**: em pontos percentuais, só nas **mesmas lojas** com plano no mês correspondente, como
  no topo. A tracejada é de **todas** as lojas da comparação; por isso a distância entre as linhas
  não é igual à diferença escrita (em jun/2026, no Nobre, 4,5 p.p. entre as linhas e 1,8 p.p. nas
  mesmas lojas).
- **Melhor e pior mês**: sem o mês em andamento, que sai com o ponto vazado.
- **Escala**: perto dos valores, com as pontas escritas na legenda.
- **Um mês só**: o número e a diferença, com o aviso de escolher de um mês até outro.

Feito em `src/components/graficos/NumeroComLinha.tsx`. O `LinhasNoTempo` saiu do módulo: só este
cartão usava.

## 20. Desperdício mês a mês, em coluna dividida (15/12/2026)

Pergunta do usuário: “tem um gráfico melhor para desperdício mês a mês”. Propostas com dados reais em
`docs/artefatos/desperdicio-mes-a-mes-propostas.html`. **Escolha (15/12/2026): B — Coluna dividida,
com o fora da curva à parte.**

Dois lançamentos de 2025 puxavam a escala e achatavam os outros meses: 46.859 de Camarão 36/40 na
03.CB JK em março (R$ 2,9 mi) e 18.036 de Filé de salmão na 33.CB ELDORADO em maio (R$ 902 mil). Nas
mesmas lojas, de janeiro a novembro, a variação é de −45,1% com eles e de −7,3% sem os meses fora da
curva.

| #   | Regra                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- |
| DM1 | Fora da curva = a regra da Validações (§14): mês acima de 3× a mediana dos meses da loja, com 4 meses ou mais                          |
| DM2 | A mediana é a de cada janela: os meses do período para o período, os da comparação para a comparação; em período curto, as duas juntas |
| DM3 | Coluna = R$ de todas as lojas do mês: mês normal embaixo, fora da curva em cima, listrado                                              |
| DM4 | Variação = R$ das lojas com os dois meses normais no mês ÷ R$ delas no mês comparado − 1, em número inteiro e sem verde/vermelho       |
| DM5 | Mês corrente = “parcial”, sem variação, como no Kg liberado (§16)                                                                      |

**Setas do topo (decisão do usuário, 15/12/2026): ficam como estão.** A do **Valor desperdiçado** e a
do Por loja, por mês contam todos os lançamentos, também os fora da curva; a FAQ explica por que elas
diferem dos % do gráfico.

**Período curto (decisão do usuário, 16/12/2026):** com menos de 4 meses com dado na janela, a mediana
não existia e o lançamento errado voltava à conta. Agora ela usa os meses das **duas janelas juntos**
(`limitesDasJanelas`), nos quatro cartões de Desperdícios que usam a regra: mês a mês, por conta, por
loja e Ano a ano. Com um mês só, continua sem separar. A aba Validações não muda: olha só o período.
Nas mesmas lojas, contra 2025, antes e depois: jan–mar −75,5% → **−17,7%**; abr–jun −21,1% → **+3,5%**;
jul–set +17,2% → **+6,9%**; jan–nov continua em −7,3%. Custo: a loja que de fato passou de 3× o que
desperdiçava sai da variação nesses períodos (a 31.CB OSASCO, em fev e mar/2026).

Feito em `src/visao-geral.ts` (`curvaPorMes`), `src/validacoes.ts` (`curvaDaLoja`, a mesma conta do
mapa) e `src/components/graficos/ColunaDividida.tsx`, que passou a servir ao Kg liberado e ao
desperdício. O handler não mudou.

## 21. Desperdício por conta, em lista com tendência (15/12/2026)

Pergunta do usuário: “tem um grafico melhor para desperdicio por conta?”. Propostas com dados reais
em `docs/artefatos/desperdicio-por-conta-propostas.html`. **Escolha (15/12/2026): A — Lista com
tendência** (modelo 1A do dicionário de gráficos).

Proteínas é 61% do total: na mesma régua, as outras barras ficavam quase iguais, e três das nove
contas só apareciam na página 2. A barra de categorias repetia as contas (98% da categoria
DESPERDÍCIO é Proteínas, e SOBREMESA é a conta 5) e saiu; a categoria continua na tabela da tela
cheia.

| #   | Regra                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- |
| DC1 | Todas as contas com valor no período, da maior para a menor, sem páginas                                                            |
| DC2 | Linha dos meses = R$ de cada mês **já terminado**, do zero, com escala própria em cada conta. Com menos de dois meses, a coluna sai |
| DC3 | Variação = R$ da conta nas lojas com os dois meses normais (a DM4, §20) ÷ R$ delas na comparação − 1, só em meses terminados        |
| DC4 | A loja que não lançou a conta num dos dois meses conta como zero nele: a loja é a mesma, e a conta pode ter sumido ou aparecido     |
| DC5 | Valor e linha contam todos os lançamentos; a dica do mouse diz quanto da conta veio de meses fora da curva                          |

**A conferir com a loja:** a 02.CB ANALIA FRANCO lançou R$ 495 mil de Proteínas em jun/2026, de
R$ 781 mil da rede; a segunda loja do mês lançou R$ 25 mil.

Feito em `src/visao-geral.ts` (`contasDoDesperdicio`), `src/components/graficos/ListaComTendencia.tsx`,
`TEXTO_CONTA` em `src/helpers.ts` (as dicas e a FAQ) e `contaLoja` no handler `visao-geral`. O
`BarrasEmpilhadas` saiu do módulo: só este cartão usava.

## 22. Desperdício por loja: o mês normal e os meses a conferir (15/12/2026)

Pergunta do usuário: “tem um gráfico melhor para desperdício por loja?”. Propostas com dados reais em
`docs/artefatos/desperdicio-por-loja-propostas.html`. **Escolha (15/12/2026): A — Duas listas.**

Um lançamento só mandava no gráfico: com R$ 508 mil em jun/2026, a 02.CB ANALIA FRANCO ficava no topo
e as outras barras sumiam. Agora a lista da esquerda compara as lojas pelo mês normal, e a da direita
mostra o que conferir. O seletor Por mês / No período saiu: o total de cada loja, com todos os
lançamentos, está no Comparativo Lojas da tela cheia e na dica do mouse.

| #   | Regra                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| DL1 | Mês a conferir = mês fora da curva, a regra da §20 e da Validações: acima de 3× a mediana dos meses da loja na janela, com 4 meses ou mais          |
| DL2 | Por mês = Σ R$ dos meses normais já terminados ÷ quantidade deles. A loja que só tem o mês em andamento usa esse mês                                |
| DL3 | × média = Por mês da loja ÷ média; média = Σ dos meses normais de todas as lojas ÷ quantidade de loja-mês                                           |
| DL4 | Variação = R$ por mês nos meses normais das duas janelas, já terminados. Precisa de 4 meses em comum (ou de todos, em período menor); sem isso, “—” |
| DL5 | A linha dos meses começa no zero, tem escala própria e para no mês a conferir e no mês sem plano                                                    |
| DL6 | Meses a conferir: do maior valor para o menor; “passou” = valor do mês ÷ Por mês da loja. O mês em andamento entra, se passar do limite             |
| DL7 | Loja com plano e R$ 0,00 no período não aparece na lista, mas conta em Lojas com perda                                                              |

Com jan–nov/2026 e a rede toda: 91 lojas, média de R$ 5,3 mil, 50 meses a conferir.

Feito em `src/visao-geral.ts` (`desperdicioPorLoja`),
`src/components/graficos/NormalEAConferir.tsx` e `TEXTO_LOJA` em `src/helpers.ts` (as dicas e a FAQ).
O handler não mudou.

## 23. Ano a ano, por contas e lojas (15/12/2026)

Pergunta do usuário: “tem um grafico melhor para desperdicio ano a ano?”. Propostas com dados reais
em `docs/artefatos/desperdicio-ano-a-ano-propostas.html` e variantes em
`docs/artefatos/desperdicio-ano-a-ano-variantes.html`. **Escolha (15/12/2026): D+E, com botão** — as
contas (modelo 6B do dicionário de gráficos) e as lojas no mesmo cartão.

As barras com o total de cada ano misturavam a mudança de verdade com lançamento errado e com loja
que entrou no plano: de jan a nov, R$ 8,2 mi em 2025 e R$ 6,1 mi em 2026 (−26%); nas mesmas lojas,
sem os meses fora da curva, −7,3%. Sobre a proposta B, o usuário observou que barra sempre para a
direita e sem sinal não diz se o valor é queda ou aumento: aqui o lado, a cor e o sinal escrito dizem
o mesmo.

| #   | Regra                                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AA1 | Compara sempre com os mesmos meses do ano anterior, também com o “Comparar com” em Período anterior. Período maior que 12 meses: os 12 últimos              |
| AA2 | Só meses já terminados, e só o loja-mês que existe nos dois anos e está dentro da curva nos dois (acima de 3× a mediana da loja no ano = fora da curva)     |
| AA3 | Contas: da que mais subiu para a que mais caiu; as diferenças somam a dos dois totais. Conta que a loja não lançou num dos anos conta como zero nele        |
| AA4 | Lojas: entra a que tem ao menos metade dos meses para comparar. O placar conta todas elas; a página mostra 4 de cada lado (3 no celular; 8 na tela cheia)   |
| AA5 | O % vira “quantas vezes” a partir do triplo (9,6×)                                                                                                          |
| AA6 | O total lançado dos dois anos fica escrito embaixo, com o que ficou fora da comparação                                                                      |
| AA7 | Em período curto (menos de 4 meses com dado num ano), a mediana usa os dois anos juntos (§20). Com um mês só, o cartão avisa que um lançamento errado entra |

Conferido na rede, jan–nov (657 loja-mês): R$ 3,55 mi → R$ 3,29 mi; 85 lojas com algum mês, 59 com 6
ou mais, 24 subiram e 35 caíram. A variação de cada conta é a mesma do Desperdício por conta (§21).

Feito em `src/ano-a-ano.ts` (`compararAnos`), `src/components/graficos/MudancaNoAno.tsx`,
`CartaoAnoAAno` em `src/components/AbaVisaoGeral.tsx` e `contaLoja` no handler `visao-geral` (que
passou a trazer também o ano anterior; o `anos` saiu). A tela cheia continua com o Comparativo Anos.

## 24. Tabelas da tela cheia: a conta abre e fecha (15/12/2026)

Pedido do usuário: “na tabela quero que a categoria, por exemplo proteínas, seja uma linha accordion
com as proteínas dentro. Aplique as outras categorias também”. Vale para as sete tabelas por conta e
item dos dois planos, que usam o mesmo componente. Substitui o formato de 14/12 (Conta e Item em duas
colunas, sem linha da conta). O BD Porcionamento continua lista: a linha dele é loja, mês e item.

| #   | Regra                                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- |
| TC1 | As contas começam fechadas, como na Comparativos. Abrem na seta, num clique na linha, no Abrir todas e sozinhas na busca                |
| TC2 | A linha da conta é a soma dos itens dela, também durante a busca. Porcionamento: % e preços saem das somas, não da média dos itens      |
| TC3 | Desperdício: na conta, só o valor. Quantidade, custo, medida, categoria e perdas por loja são do item (medidas diferentes não se somam) |
| TC4 | O Excel não muda: uma linha por item, com a conta numa coluna, também das contas fechadas; respeita a busca                             |
| TC5 | Calculadora (Shift + clique): a conta aberta não entra junto com os itens dela                                                          |

Feito em `src/components/TabelaPorConta.tsx`, `contaDoPorcionamento`, `contaDoDesperdicio` e `soNoItem`
em `src/colunas.ts`. Os handlers não mudaram.

## 25. Baixar os dados em Excel em cada cartão (15/12/2026)

Pedido do usuário: o botão que o Dashboard de Contas tem no canto de cada gráfico.

| #   | Regra                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| BX1 | Vai o que o gráfico mostra, dos mesmos resumos que o desenham: nenhuma conta refeita. A tabela completa do plano continua no Exportar     |
| BX2 | Todas as linhas, também as das outras páginas e as lojas fora da comparação (com o motivo), e número como número, com o formato na célula |
| BX3 | Vale o que está escolhido no cartão (aproveitamento, item). Ano a ano e Desperdício por loja levam as duas vistas, cada uma numa planilha |
| BX4 | Cartão com desenho leva a imagem na planilha Gráfico, como no Contas. Cartão que é lista leva só os números                               |
| BX5 | O botão aparece ao passar o mouse no cartão, ao lado do de expandir; no toque, sempre à vista e com o rótulo “Excel” (padrão 2)           |
| BX6 | Vale a `.ler`, como o Exportar (padrão 20). No Contas é a `.exportar`, que aqui é só reservada                                            |

O gráfico da aba Por índice tem o mesmo botão: as barras, na ordem delas, na medida do Mostrar.

Feito em `src/components/CartaoComExcel.tsx`, `src/planilhas-da-visao.ts`, `src/imagem-do-grafico.ts`
(trecho do Contas) e `src/exportar.ts` (`exportarFolhas`). O botão entra pela prop `botoes` do
`CartaoPainel`, que a referência (`dashboard-preco` 0.1.4) ganhou no mesmo dia.

## 26. Tela baixa e topo das tabelas (15/12/2026)

Pedidos do usuário: em tela muito baixa, a tabela mostrava só o cabeçalho, sem como rolar; e o topo das
tabelas repetia o período.

| #   | Regra                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TB1 | Toda tabela mostra pelo menos 4 linhas, fora as presas no alto (o Total do plano). O que passar da tela rola no corpo do módulo (padrão 26)                                                                                     |
| TB2 | No cartão em tela cheia, quem rola é o cartão: gráfico em cima, tabela embaixo com as 4 linhas                                                                                                                                  |
| TB3 | A Visão geral para em 20rem de altura, e as listas da tela cheia, em 12 a 14rem, pelo mesmo motivo                                                                                                                              |
| TB4 | O topo da tabela não repete o período, as lojas nem as contagens (estão na barra de filtros e no rodapé). Fica só o que não está em outro lugar: o total desperdiçado, o aproveitamento, o item escolhido, os avisos a conferir |
| TB5 | O Comparativo Anos diz os meses que entram em cada ano quando não é o ano inteiro: a barra de filtros não diz isso                                                                                                              |
| TB6 | O Excel continua com o período e as lojas na 2ª linha                                                                                                                                                                           |

Feito em `src/components/MolduraDaTabela.tsx` e `src/hooks/use-altura-minima.ts` (cópia).

## 27. Os cartões surgem conforme a tela rola (16/12/2026)

Pedido do usuário: o efeito do Dashboard de Contas, e os gráficos montados aos poucos, e não todos ao abrir.
O `use-entrada.ts` já estava no módulo, mas só os quatro números do topo eram marcados para a entrada.

| #   | Regra                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AR1 | O cartão à vista quando os dados chegam entra em cascata; o que está mais abaixo surge quando a rolagem chega nele, e as marcas do gráfico crescem junto. Uma vez só: rolar de volta não repete |
| AR2 | O gráfico só é montado a 200 px de entrar na tela. No Contas ele já nasce montado e só o efeito espera a rolagem. Até lá, fica um espaço com a altura que ele costuma ter                       |
| AR3 | O título e os botões do cartão existem desde o começo, para a navegação pelo teclado. Aberto em tela cheia antes de surgir, o cartão aparece na hora                                            |
| AR4 | Vale a rolagem da Visão geral no computador e a do corpo do módulo no celular                                                                                                                   |
| AR5 | Com movimento reduzido no aparelho, nada desliza nem espera a rolagem para aparecer; a montagem continua aos poucos. Na impressão, tudo é montado                                               |
| AR6 | As outras abas não mudam: são uma tabela que ocupa a tela                                                                                                                                       |

Feito em `src/components/CartaoComExcel.tsx` e `src/hooks/use-montar-ao-rolar.ts`; o `use-entrada.ts` continua
cópia sem alteração (padrão 16).

## 28. No celular, cartões no lugar das tabelas (16/12/2026)

Pedido do usuário: no celular não dá para ler tabela. Até aqui a Comparativos e as tabelas da tela cheia
rolavam para o lado, por terem dezenas ou centenas de colunas. Por índice e Validações já eram cartões.

| #   | Regra                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CC1 | Comparativos: um cartão por linha do plano (o total, cada conta e, com a conta aberta, os itens), com a Média, a Melhor e a Pior e as colunas da comparação. Mostrar, Comparar com e Colunas valem como na grade                                             |
| CC2 | As colunas vão do maior Ganho R$ para o menor, como no resumo das colunas; sem Ganho (% fora de 0–100% ou sem referência), no fim. Com mais de 5, ficam 3 à vista e o resto no botão. Ganho abaixo de R$ 500 diz “menos de R$ 500”, em vez do vazio da grade |
| CC3 | Tabelas por conta (tela cheia): um cartão por conta e por item. Com mais de 8 valores repartidos por mês, ano ou loja, um seletor escolhe qual aparece: começa no último mês ou na primeira loja. Sem lançamento nele, o cartão diz isso                     |
| CC4 | Cartão com mais de 10 valores mostra 6 e abre o resto no “Ver mais”                                                                                                                                                                                          |
| CC5 | BD Porcionamento, Preço real do Kg por loja e Itens que mais pesam: um cartão por linha, com todos os números à vista. O cartão automático do SDK deixaria só o nome                                                                                         |
| CC6 | Desperdício por conta e Desperdício por loja: um bloco por linha abaixo de ~440 px de cartão, com a linha dos meses ao lado do nome (antes ela sumia no celular)                                                                                             |
| CC7 | O limite é o do SDK: cartões abaixo de 768 px de área. Celular grande deitado passa disso e mostra a tabela                                                                                                                                                  |
| CC8 | O Exportar leva tudo, e não só o mês, a loja ou as lojas à vista                                                                                                                                                                                             |

É o `renderCard` do `DataReport`, sem componente de tabela novo. O conteúdo dos cartões está em
`src/components/CartaoDaTabela.tsx`, `CabecalhoDaConta.tsx` e `CartaoDaLinha` (em `AbaComparativos.tsx`).

## 29. No celular, as opções das tabelas só com o ícone (16/12/2026)

Pedido do usuário, pelo padrão 27: os botões com texto ocupavam mais de uma linha da barra da tabela.

| #   | Regra                                                                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IC1 | Abaixo de 768 px de área, **Abrir todas** (Comparativos e tabelas da tela cheia) mostra só o ícone, de 36 px como os do SDK, com o nome no `aria-label`                     |
| IC2 | **Ajustes** da Por índice também, com 44 px, a altura do seletor **Ver** ao lado. A quantidade de índices vai no `aria-label`                                               |
| IC3 | O baixar em Excel do gráfico perde o rótulo “Excel” e fica ao lado do botão de tela cheia, do mesmo tamanho. Na Por índice, que não tem esse botão, fica no canto do quadro |
| IC4 | Continuam com texto: os seletores, “Ver as N lojas”, “Ver os casos”, “Ver mais” e “Resumo das N colunas”, que abre uma seção e não é opção da tabela                        |
| IC5 | O **Exportar** é do SDK: ele mesmo tira o texto quando a tabela é estreita                                                                                                  |

## 30. No celular, as abas num seletor (16/12/2026)

Pedido do usuário: no celular a faixa de abas rolava para o lado e escondia parte delas. Com a área abaixo
de 640 px, as quatro abas ficam no `Select` do SDK, na largura toda e com 44 px de altura. Acima disso, as
abas (522 px) cabem inteiras e continuam como estavam; o usuário reforçou que o computador não muda.

## 31. Só as lojas do portal (18/12/2026, 0.1.1)

Devolutiva do time do Portal GIA, bloqueante: a lista de lojas trazia todo número que existisse no DW, e a
loja sem cadastro aparecia com o código (`49 CONC`).

| Nº  | Regra                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LP1 | A loja entra se o `loc_ref` do plano é o `operacao_ref` de uma operação do acesso da pessoa (`ctx.operacoes()`), também no escopo total                                      |
| LP2 | A regra vale nos seis handlers. Loja sem operação e loja fora do acesso dão o mesmo 403                                                                                      |
| LP3 | As consultas filtram pelos `loc_ref` conferidos, e não pelo número: se só a `17 cb` existir no portal, a `17 vst` não entra na soma                                          |
| LP4 | A loja da tela é a Empresa da operação, e a chave é o id dela, nunca o número. CB e Vasto da mesma Empresa somam juntas; lojas de redes diferentes com o mesmo número, nunca |

**A rede saiu.** Outro item bloqueante da mesma devolutiva: as chaves de rede foram renomeadas
(`-gcb`/`-cjl`), a `.ler-rede` passou a valer para todas as redes do portal, e o time não aceita módulo novo com
ela. Saíram a chave, o modo de leitura e a RPC `empresas_da_rede`. Cada loja do pedido passa por
`ctx.requireOperacoes(refs)` (SDK alpha.78). Quando o time liberar o novo padrão, a rede volta por
`ctx.empresasDaRede()` e `requireOperacoes(refs, { modo: 'leitura' })` (api-reference, "Ler a rede por
organização").

**A loja casa pela operação.** Quarto item da devolutiva, que não bloqueava agora, mas tinha de estar pronto antes de
haver plano do Cajú Limão no DW. A loja era o número do `loc_ref`, e o número se repete entre as redes: a `01 cj loja`
somaria na loja 01 do Coco Bambu. As consultas passaram a juntar cada plano ao par operação → Empresa das lojas
pedidas (`operacoesDasLojas`, nos cinco handlers), e não leem mais o número. Escolhida a Empresa, e não a operação
solta, para a loja da tela: cinco lojas têm plano no CB e no Vasto, e separá-los mudaria os números e a leitura da
tela. A ordem das lojas passou a ser a do nome do cadastro. A loja de teste é marcada pelo servidor, pela
operação `999`. Conferido em 18/12/2026: 112 consultas iguais às de antes, com a chave traduzida, e o texto das telas
idêntico. Com a `17 vst` posta numa Empresa do Cajú no `gia.config.ts`, os 6.477 Kg de out–nov/2025 que somavam na loja
17 se dividem em duas lojas (3.128 e 3.349), e quem só tem uma das redes recebe 403 na outra.

**O nome vem do servidor.** Terceiro item da devolutiva, que não bloqueava: a tela casava o nome da loja pelo
número, com a RPC `empresas_da_rede`, que devolve as Empresas de todas as redes que a chave alcança. O
`useCadastroDaRede` saiu. O handler `lojas` devolve nome, região e estado da Empresa da operação conferida, e a tela
não chama mais nenhuma RPC de cadastro. Conferido em 18/12/2026: nome, região e estado das 93 lojas iguais aos da
0.1.0.

Medido em 18/12/2026: as 96 lojas com plano no DW têm operação com o mesmo código, sempre na Empresa do mesmo
número. Nenhum total mudou.
