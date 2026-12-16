# INTEGRATION.md — handoff de `Dashboards de Porcionamento e Desperdícios` (`dashboard-plano-porcionamento-desperdicio`)

## 1. Identificação

- **Módulo**: `dashboard-plano-porcionamento-desperdicio` — Dashboards de Porcionamento e Desperdícios
- **Versão do pacote**: 0.1.0
- **Autor / contato**: Iago Pereira
- **Versão do SDK usada**: `@gia-cb/*` 0.1.0-alpha.77 (fixada)

## 2. Fontes de dados

Módulo **só leitura** — não cria tabela nem migration no portal e não grava nada.

| Handler (`src/server/`) | Fonte                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Acesso                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `lojas.ts`              | as lojas (número do `loc_ref` dos `planos` dos dois schemas) e o primeiro e o último mês com dado de cada plano, até o mês atual; nome, região e estado (`endereco.uf`) do cadastro de Empresas (`ctx.empresas()`), que também marca as do acesso                                                                                                                                                                                                        | `GIA_SERVER_DATABASE_URL` |
| `porcionamento.ts`      | `plano_porcionamento.planos` + `resumo` + `indices`: por conta e item (e por loja e/ou mês, conforme a visão) as somas em Kg da Quantidade Liberada, dos aproveitamentos e dos rendimentos, e o Preço de Compra × Kg liberado (para o preço médio ponderado)                                                                                                                                                                                             | `GIA_SERVER_DATABASE_URL` |
| `desperdicio.ts`        | `plano_desperdicio.planos` + `resumo` + `indices`: por conta e item (e por loja, mês ou ano) a quantidade e o valor (quantidade × custo do cadastro do item, em todas as categorias); no Consolidado, a menor, a média e a maior perda entre as lojas da consulta, com a loja de cada extremo                                                                                                                                                            | `GIA_SERVER_DATABASE_URL` |
| `visao-geral.ts`        | os dois schemas acima, numa chamada, para a Visão geral: as somas por loja e mês no período e na janela da comparação (mesmos meses do ano anterior, ou os meses logo antes) e, no período, por loja e item (porcionamento, também sem os preços de compra fora da curva e com o liberado e o real de cada mês) ou por item, os itens com perda e o valor de cada conta por loja e mês nas duas janelas e nos mesmos meses do ano anterior (desperdício) | `GIA_SERVER_DATABASE_URL` |
| `comparativos.ts`       | os dois schemas acima, para as abas Comparativos e Por índice: as somas por loja e item no período (porcionamento) ou o valor e os meses com perda por loja e item, loja e conta e loja (desperdício, `grouping sets`)                                                                                                                                                                                                                                   | `GIA_SERVER_DATABASE_URL` |
| `validacoes.ts`         | os dois schemas acima, para a aba Validações: os meses com plano de cada loja (no desperdício, com a perda do mês); no porcionamento, as loja × mês × item que não fecham (somas, liberado, preço contra a mediana do item); no desperdício, os itens sem custo no cadastro ou com o custo do plano longe dele                                                                                                                                           | `GIA_SERVER_DATABASE_URL` |

- **Fonte** (pedido do usuário em 14/12/2026): os schemas de origem dos planos,
  `plano_porcionamento` e `plano_desperdicio`, no lugar das tabelas auxiliares do Superset
  (`planos_superset.fato_*_mat`, a fonte até essa data). Vale a versão final de cada plano
  (`is_last` e não excluída, uma por operação e mês). As linhas de grupo (`indices.is_group`, a
  conta) saem.
- **Custo do desperdício** (decisão do usuário, 14/12/2026): o do **cadastro do item**
  (`plano_desperdicio.indices.custo`). O custo gravado em cada plano (`resumo.custo`) vem zerado
  em quase todo 2025 e tem valores fora da realidade em 2026.
- **Loja pelo número**: a chave da loja é o número do código da operação (`loc_ref`: `01 cb` →
  1, `17 vst` → 17). CB e Vasto da mesma loja somam juntas (lojas 08, 17, 25, 69 e 86 têm as
  duas). O nome e a região vêm do cadastro de Empresas do portal, casados pelo número antes do
  ponto (`01.CB GOIANIA` → 1). Para quem tem a `.ler-rede`, a loja fora do próprio cadastro
  ganha nome e região pela RPC `empresas_da_rede` do portal (padrão 24); sem a RPC no ambiente,
  aparece o código da operação (`49 CONC`).
- **Só o grupo Coco Bambu** (`organizacao` `GCB`, SDK alpha.76): os planos do DW são dele, e a loja
  é casada pelo número do nome. Os handlers ignoram as Empresas de outras redes (a 1 da Cajú Limão
  não abre a 01 do Coco Bambu). **Não liberar o módulo para outra rede** sem uma versão que trate
  isso: a chave `.ler-rede-cjl` responde como a `.ler-rede` e abriria as lojas do Coco Bambu.
- **Meses**: há planos de porcionamento criados para meses futuros (até 2028); o seletor vai só
  até o mês atual.
- **Período**: um mês ou de um mês até outro (`{ de, ate }` em `AAAA-MM`, pedido do usuário em
  11/12/2026, no lugar do ano). No Comparativo Anos de desperdícios valem os mesmos meses do
  ano em todos os anos.
- **Uma visão por chamada** (padrão 14): a tela pede só a aba aberta. Tempo medido no `gia dev`
  em 14/12/2026, com as 93 lojas: de 0,4 s (Consolidado do porcionamento) a 4,7 s (Comparativo
  Anos de desperdícios, todos os anos); a lista de lojas, 2,7 s. Tempo limite de 30 s por
  consulta.
- No BD Porcionamento ficam fora as linhas sem Kg liberado nem aproveitado.

### 2.1 Secrets / credenciais

- [ ] **`GIA_SERVER_DATABASE_URL`** — conexão com o **DW** (Postgres), com um usuário que tenha
      `SELECT` nos dois schemas. É a mesma conexão dos outros dashboards de plano (Plano de
      Adega, Dashboard de Preço, Dashboard de Contas). Se o módulo passar a usar um usuário
      próprio:

  ```sql
  GRANT USAGE ON SCHEMA plano_porcionamento, plano_desperdicio TO <usuario_do_modulo>;
  GRANT SELECT ON plano_porcionamento.planos, plano_porcionamento.resumo, plano_porcionamento.indices TO <usuario_do_modulo>;
  GRANT SELECT ON plano_desperdicio.planos, plano_desperdicio.resumo, plano_desperdicio.indices TO <usuario_do_modulo>;
  ```

**Trava de teste**: não se aplica — o módulo não cria, altera nem exclui dado.

## 3. Posição no menu

- **Grupo**: `dashboards` → sub-grupo **Planos** → **Dashboards de Porcionamento e
  Desperdícios** (ao lado do Plano de Adega e do Dashboard de Preço). O grupo e o sub-grupo são
  montados na `NAV_TREE` do host.

| Tela      | path                                         | label                                      | ícone (lucide) | permissão                                       | faqId                                       |
| --------- | -------------------------------------------- | ------------------------------------------ | -------------- | ----------------------------------------------- | ------------------------------------------- |
| Principal | `/dashboard-plano-porcionamento-desperdicio` | Dashboards de Porcionamento e Desperdícios | `ChefHat`      | `dashboard-plano-porcionamento-desperdicio.ler` | `dashboard-plano-porcionamento-desperdicio` |

## 4. Permissões e erros

- `dashboard-plano-porcionamento-desperdicio.ler` — abrir a tela, consultar as **lojas do
  acesso** do usuário (as Empresas do escopo, pelo número) e **exportar** em Excel (padrão 20).
  Quem tem o acesso a todas as Empresas vê a rede inteira.
- `dashboard-plano-porcionamento-desperdicio.ler-rede` — consultar **todas as lojas da rede**, e
  não só as do acesso. Só funciona **junto com a `.ler`**. Público sugerido: diretoria,
  controladoria e quem compara a rede. A lista de lojas vem das próprias tabelas do DW; a RPC
  `empresas_da_rede` do portal só completa o nome, a região e o estado das lojas fora do acesso. Sem
  ela no ambiente, a loja aparece com o código da operação (`49 CONC`) e a tela funciona igual.
  - **Aviso para a instalação**: a chave do módulo é a loja (Empresa), e o SDK ainda não tem o
    modo de leitura por Empresa
    (`acompanhamento-consumo/docs/questionamentos-sdk/Q-03-leitura-da-rede-por-empresa.md`,
    respondido em 14/12/2026: a solução virá do SDK, sem data). A decisão fica nos handlers, com `ctx.hasPermission('…ler-rede')` (padrão 24), e por isso o
    **`gia install` não mostra** que o módulo lê fora do escopo. Os seis handlers ampliam a
    leitura para quem tem a chave: `lojas`, `porcionamento`, `desperdicio`, `visao-geral`,
    `comparativos` e `validacoes`. Nenhum grava.
- `dashboard-plano-porcionamento-desperdicio.exportar` — **reservada**: não libera nada (não
  precisa atribuir). Só existe porque o `gia validate` exige uma chave de ação
  (`couvert/docs/questionamentos-sdk/Q-03-permissao-modulo-so-leitura.md`).

Grupo na árvore de Grupos e Papéis: Planos › Dashboards de Porcionamento e Desperdícios.

**Erros do handler**: 422 (período ausente ou inválido, mês inicial depois do final, visão ou plano inválido, nenhuma loja, lojas demais),
403 (sem permissão; loja fora do acesso sem a `.ler-rede`), 503 (falha no banco do DW), 504 (DW
passou de 30 s). O detalhe técnico fica no log com o prefixo
`[dashboard-plano-porcionamento-desperdicio]`.

## 5. Observações

- Substitui o painel **Plano de Porcionamento e Desperdícios** do Superset (8 visões), com o
  plano escolhido na barra de filtros (estrutura **A**, `docs/artefatos/estrutura-propostas.html`).
  Desde 14/12/2026 a tela segue o modelo dos dashboards de plano (Contas, Preço, Manutenção): a
  **Visão geral** com os números do topo e cartões de gráfico, e as 8 visões abrem na tela cheia
  dos cartões (`docs/artefatos/visao-geral-propostas.html`, proposta A). As tabelas só são
  buscadas quando a tela cheia abre. A aba **Comparativos**
  (`docs/artefatos/comparativos-propostas.html`, proposta A) busca só quando é aberta; a aba
  **Por índice** (`docs/artefatos/por-indice-propostas.html`, proposta A) usa a mesma consulta
  (o mesmo cache), sem handler novo. A aba **Validações**
  (`docs/artefatos/validacoes-propostas.html`, proposta E) busca pelo handler `validacoes` só
  quando é aberta. A lista de lojas da rede (RPC `empresas_da_rede`) passou a ler também o `estado`,
  para as colunas por estado.
- **Contas corrigidas em relação ao Superset** (decisões do usuário, 11/12/2026;
  `docs/conceito.md` §5):
  - o percentual de várias lojas ou meses é a soma do Kg ÷ a soma do liberado (o Superset
    somava os percentuais: Filé mignon “636,33%” em 2026, quando o certo é 89,87%);
  - a coluna “R$” (que repetia o número do %) virou **Preço de Compra** (médio, ponderado pelo
    liberado) e **Preço Real** (Compra ÷ Aproveitamento Real);
  - o valor do desperdício conta **todas as categorias** (o Superset contava só DESPERDÍCIO);
  - as abas de desperdício do Superset saíam vazias (o filtro nativo do painel “Aproveitamento
    Real (%)” valia também para a tabela de desperdício, que não tem esse atributo); aqui elas
    têm dado;
  - menor/maior perda calculadas no período e nas lojas da consulta (o Superset usava a tabela
    inteira, de todos os anos);
  - acima do item (conta), só o valor em R$ é somado no desperdício.
- Excel gerado no navegador com `exceljs` (import dinâmico). O dos cartões da Visão geral leva também a
  imagem do gráfico, tirada do SVG da tela (`data:` numa `Image`, depois `canvas`). Se a CSP do portal
  barrar `data:` em `img-src`, o arquivo sai sem a planilha Gráfico, com todos os números.
- `Dica` (ref. `fechamento-maestro`) e `MensagemErro` (ref. `fechamento-ifood-mensal`) são
  cópias sem alteração (padrão 16). `DicaDaGrade`, `Escolha`, `janela-de-colunas.ts` e os hooks
  `use-janela-de-colunas`, `use-cabe-o-resumo` e `use-com-hover` são cópias sem alteração das do
  `dashboard-plano-manutencao` (iguais às do `dashboard-preco`). `CartoesDoComparativo` é próprio
  (o `CartoesDasColunas` da Manutenção lê o faturamento), com outro nome. `EscolhaDeLojasDoPlano` é **derivada** da `EscolhaDeLojas`
  do `dashboard-plano-adega` (chave pelo número da loja, sem o agrupamento por estado), com outro
  nome.

## 6. Questionamentos ao SDK

Aberto por este módulo:

- **Q-01** (`docs/questionamentos-sdk/Q-01-alinhamento-do-titulo-do-grupo-de-colunas.md`): o
  título do grupo de colunas do `DataReport` fica centrado, sem prop para alinhar à esquerda. Sem
  contorno (padrão 21).

Valem os de outros módulos:

- **`acompanhamento-consumo` Q-03** (leitura da rede por Empresa): respondido em 14/12/2026 — procede, e a
  solução virá do SDK, ainda sem data. Até lá vale o contorno: a `.ler-rede` decidida no handler com
  `hasPermission` (§4).
- **`dashboard-preco` Q-03** (canto entre as barras de rolagem no tema escuro): aberto.
  Contorno: `[&_*::-webkit-scrollbar-corner]:bg-transparent` no `WidthFrame` — apagar quando o
  SDK pintar o canto.
- **`dashboard-plano-contas-planilha` Q-01** (altura mínima do `DataReport`): aberto. Contorno: o hook
  `src/hooks/use-altura-minima.ts` (padrão 26).
- **`dashboard-plano-adega` Q-05** (`Checkbox` indeterminado dentro de `<label>` repete o clique): aberto.
  Contorno: `preventDefault` na caixa, em `src/components/EscolhaDeLojasDoPlano.tsx`.
- **`plano-adega` Q-01** (o SDK não tem gráfico): os gráficos de `src/components/graficos/` são cópias do
  `dashboard-contas` ou próprios do módulo.
- **`couvert` Q-03** (chave de ação em módulo só de leitura): aberto. Contorno: a `.exportar`
  reservada.
