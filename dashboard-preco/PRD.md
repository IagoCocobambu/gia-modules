# PRD — Dashboard de Preço (`dashboard-preco`)

## Metadata (obrigatório)

| Campo                  | Valor                                                              |
| ---------------------- | ------------------------------------------------------------------ |
| **module_id**          | `dashboard-preco`                                                  |
| **Label visível**      | Dashboard de Preço (menu Dashboards › Planos › Dashboard de Preço) |
| **Categoria**          | outros                                                             |
| **Autor**              | Iago Pereira                                                       |
| **Versão do PRD**      | 1.0                                                                |
| **Status**             | em-review                                                          |
| **Última atualização** | 2026-12-07                                                         |
| **SDK version mínima** | `@gia-cb/*` `0.1.0-alpha.74` (fixada)                              |

> As decisões com data ficam em `docs/conceito.md`, no repositório do módulo (não vai no pacote).

## 1. Problema / Contexto (obrigatório)

### 1.1 Qual o problema?

Os preços de compra dos itens do plano de preço (camarão, peixes, carnes, hortifrúti,
laticínios, secos e bebidas) de toda a rede são acompanhados num painel do Superset com 9
abas. O painel fica fora do portal, e a aba **Plano Consolidado** junta numa mesma linha
itens diferentes das lojas Vasto, que usam os mesmos números de conta para outros produtos
(ex.: o melhor preço de “2.1 BACALHAU LOMBO” era o de BIJUPIRA).

### 1.2 Como é feito hoje?

No Superset, uma query sobre `planos_superset.fato_plano_precos_mat` (DW) agrupada pela
conta (`nivel_2`), com o ano como filtro. A query usa `ELEMENT_AT` (Trino) e não roda no
Postgres; a versão corrigida está em `docs/dados/consolidado-superset-postgres.sql`.

### 1.3 Por que vale a pena resolver?

Traz o painel para o portal (permissões, tour, FAQ, Excel), corrige a mistura de itens CB
× Vasto e o gasto a mais sobre faturamento, e junta as abas num painel de cartões que expandem
com a tabela completa.

## 2. Personas e cenários (obrigatório)

### 2.1 Personas

- **Compras / suprimentos** (suposição): acha a loja que paga mais caro e negocia pelo
  melhor preço da rede.
- **Diretoria e regionais** (suposição): acompanha o gasto da rede por categoria.

### 2.2 Cenários primários

1. Escolhe as operações e o período, pesquisa e vê quanto se pagou acima do melhor preço da
   rede: no total, mês a mês, por categoria, por item e por loja.
2. Escolhe um item e vê o preço médio que cada loja pagou (e o consumo por faturamento), com o
   melhor e o pior preço; expande o cartão para a tabela completa.
3. Abre os preços fora do padrão para mandar corrigir na loja.
4. Exporta o Excel do painel ou da tabela de um cartão para tratar fora do portal.

### 2.3 Edge cases / Cenários secundários

- Período além do último mês carregado no DW: os meses sem dado não entram nas contas.
- Período sem nenhum dado: estado vazio no painel.
- Preço fora da curva (ex.: R$ 1.340,00/kg): mostrado como vem do DW.
- DW fora do ar ou lento: `MensagemErro` com Tentar de novo (503/504).

## 3. Requisitos funcionais (obrigatório)

### RF-1: Período e operações

Mês inicial e final (`SeletorDeCompetencia` do SDK); abre de janeiro do ano corrente até o
mês corrente. Antes dele, o primeiro campo da barra, **Operações** (docs/conceito.md §14): as
operações do escopo do usuário, todas marcadas ao abrir; vale para todo o painel. Com a chave
`dashboard-preco.ler-rede` (§5.2), o campo lista **todas as lojas da rede** (RPCs do portal
`operacoes_da_rede` e `empresas_da_rede`, o mesmo caminho do Dashboard de Contas) e os handlers
aceitam as de fora do escopo. Nada é consultado antes do Pesquisar.

### RF-2: Painel de cartões

A aba **Visão geral** (as 9 abas do painel de origem saíram em 03/12/2026 e o conteúdo delas está
nos cartões — docs/conceito.md §21 e §22.1; as abas Comparativos e Por índice vieram em 04/12/2026,
RF-4a e RF-4b): 4 números (pago, gasto a mais,
% acima do melhor preço da rede, gasto a mais ÷ faturamento) com a variação contra o **ano
anterior** ou o **período anterior** (Comparar com), nas mesmas lojas; evolução mês a mês (pago ×
melhor preço; % acima com a comparação); gasto por categoria (barras com o pago dividido em pelo
melhor preço + gasto a mais, e o % acima — proposta B de `docs/artefatos/gasto-categoria-propostas.html`;
expandido, a árvore categoria → item na ordem do plano, com menor e maior preço e a loja de cada um)
e itens com mais gasto a mais (com
seletor de categoria: o ranking e a tabela só da categoria escolhida); preço
do item nas lojas; preço do item mês a mês; consumo; desempenho das lojas e regiões pelo gasto a
mais ÷ faturamento; preços fora do padrão. Handler `visao-geral` (e `grafico-lojas`, `item-meses` e
`consumo` nos cartões com seletor).

### RF-3: Cartão que expande com a tabela completa

Cada cartão de gráfico **expande em tela cheia** (`TelaCheia` do SDK) com o gráfico no alto e o
`DataReport` completo embaixo (proposta B de `docs/artefatos/painel-cartoes-propostas.html`):
busca, filtros, ordenação, calculadora, botão de colunas (colunas escondidas de início, como o
Nº no plano, vão sempre no Excel) e Exportar das linhas filtradas. Mês a mês; itens por
categoria; itens (pago, quantidade e preço médio do período e da comparação, com a variação;
menor e maior preço com a loja e o mês; marca; lojas; preços fora do padrão; Nº no plano); lojas
ou regiões, no período ou mês a mês, com o gasto total ÷ faturamento. Esc sai.

### RF-4: Exportar

No alto do painel, Excel com 5 planilhas (Mês a mês, Categorias, Itens, Lojas, Preços fora do
padrão); na tabela de cada cartão expandido, Excel das linhas à vista, com as mesmas colunas. Com
a permissão `.ler` (padrão 20).

### RF-4a: Aba Comparativos

Abas **Visão geral | Comparativos** (`Tabs` do SDK) depois da pesquisa. A Comparativos compara as
**lojas escolhidas entre si** (conceito §23): plano em árvore nas linhas, uma coluna por operação,
região ou estado, com Preço, Δ e Ganho R$ contra a média, a melhor ou a pior loja da seleção;
Mostrar, Colunas, busca, Abrir/Fechar todos, tela cheia e Exportar (uma linha por item e por
categoria, com os números que o Mostrar escolheu). No celular, `mobileLayout="table"`: o dado é
uma matriz itens × lojas, e o cartão por linha do `DataReport` teria centenas de campos — exceção
prevista pelo SDK, justificada aqui.

**Resumo das colunas** (conceito §23.4): botão **Resumo das N colunas** que abre uma faixa de
cartões, um por coluna, do maior Ganho R$ para o menor (proposta B de
`docs/artefatos/resumo-colunas-propostas.html`) — a posição, o Ganho R$ com o Δ contra a
referência, o item onde a coluna mais perde (ou mais economiza), o Ganho ÷ faturamento, o pago e os
preços fora do padrão das lojas dela. Abre sozinho com até 8 colunas e só se a grade ainda mostrar 5 linhas (padrão 10).

### RF-4b: Aba Por índice

Terceira aba (conceito §24, proposta A, 04/12/2026): o **ranking** das lojas escolhidas — uma
linha por operação, região ou estado e uma coluna por índice (total do plano, categoria ou item,
escolhidos no `MultiSelect`; abre com as 7 categorias e o total). Mostrar **% fat.** (pago ÷
faturamento, só os meses com faturamento), R$, Δ média (p.p.) ou A mais; clique no cabeçalho
ordena; linha **Média das linhas** no alto (uma média, não um total — padrão 3); gráfico de
ranking do índice que ordena; ⚠ quando o pago no plano passa de 50% do faturamento; tela cheia e
Exportar (pago, % e A mais de cada índice). Abaixo de 1.136 px de aba, Ajustes e Ver tabela ou
gráfico; no celular, cartões e **Ordenar por**. Handler `por-indice`.

### RF-5: Celular e telas estreitas

Filtros recolhem ao pesquisar (padrão 1); barra enxuta depois da pesquisa a partir de 900 px de
área (padrão 8); números um por linha; botão de expandir sempre à vista; na tela cheia, a página
rola inteira e as linhas da tabela viram cartões do `DataReport`.

### RF-6: Cartão Preço do item nas lojas

No lugar do Plano Individual, dos Gráficos Comparativos e da Tabela Comparativa: o item escolhido
(abre em "Todos os itens", pedido do usuário de 03/12/2026), o ranking das lojas pelo preço médio
pago (pago ÷ quantidade) com a régua das operações escolhidas e o melhor e o pior preço (loja e
mês) e o preço médio da rede inteira no subtítulo; expandido, as lojas do item, com o preço médio
da rede, Vs. média da rede, a Faixa ±40% (contra a média da rede), o preço atual (último mês com
compra) e a variação do 1º ao último mês; em Todos os itens ou numa categoria (seletor por
categoria, RF-6b), o ranking pelo gasto a mais e a árvore loja → categoria → item. Dados do `grafico-lojas` (o gasto a mais bate com o do
painel).

### RF-6a: Cartão Preço do item mês a mês

No lugar do Gráfico Meses e da parte mensal do Plano Individual. Abre em **Todos os itens**
(pedido do usuário, 03/12/2026): o % pago acima do melhor preço da rede em cada mês e, expandido, a
árvore categoria → item com um mês por coluna (preço médio, % acima, pago ou quantidade) e o
Período. Com uma categoria, o mesmo só dela. Com um item: o preço médio pago pelas operações escolhidas em cada mês e o menor preço da rede no
mês (tracejado); preço atual, variação desde o 1º mês e preço médio da rede no subtítulo.
Expandido, cada loja em cada mês do item (handler `item-meses`, só com o cartão expandido).

### RF-6c: Mês a mês Geral | Por loja

Na tabela dos cartões Pago × melhor preço da rede e Acima do melhor preço (tela cheia), o botão
Geral | Por loja. Geral (o padrão) é um mês por linha, as lojas somadas. Por loja é a árvore loja
→ mês (proposta A de `docs/artefatos/pago-por-loja-propostas.html`, escolha do usuário em
03/12/2026): uma linha por loja com o período, ordenada pelo número da loja; abrindo, os meses dela
com as mesmas colunas, e a comparação do mês da própria loja. Dados do `visao-geral` (nada novo
no servidor).

### RF-6b: Seletor por categoria e tabela em árvore

Nos cartões Preço do item nas lojas e Preço do item mês a mês, o seletor lista Todos os
itens, cada categoria (ordem do plano) e, abaixo dela, os itens. Em Todos os itens ou numa
categoria, a tabela expandida é uma árvore em acordeão (linhas de grupo e de item no `data` do
`DataReport`, como a doc do SDK indica para árvores): categoria → item no mês a mês; loja →
categoria → item no Preço do item nas lojas, começando com uma linha por loja. A linha do grupo
mostra só o que se soma (pago, gasto a mais, % acima). Busca própria da
tabela (mantém o caminho e abre os grupos com resultado), filtro por coluna do `DataReport` sobre a
árvore inteira (o item fica se casa, o grupo se ele ou algum item dele casa, mesmo fechado; cada
grupo fica aberto ou fechado como o usuário deixou, e Abrir/Fechar todos seguem livres), ordenação dentro de cada grupo, Abrir
todos / Fechar todos, Exportar com uma linha por item e uma coluna por nível, respeitando busca e
filtros (do grupo fechado, os itens que passam nos filtros).

### RF-7: Cartão Consumo

No lugar da Análise de Consumo; sempre **um item** (pedido do usuário, 07/12/2026): o seletor
lista só os itens, na ordem do plano, com a categoria embaixo do nome (a busca acha pelos dois),
sem Todos os itens nem categorias — o consumo de itens diferentes não se soma (kg, litro,
unidade). Abre no item que mais lojas consumiram. O ranking das lojas pelo consumo por R$ 1 mi
faturado (quantidade ÷ faturamento × 1 milhão), com a régua das operações escolhidas (Σ
quantidade ÷ Σ faturamento); expandido, uma linha por loja. Loja sem faturamento fica com o
consumo vazio e fora do gráfico. Dados do `consumo`.

### RF-8: Preços fora do padrão

Aviso laranja com a quantidade (abaixo de 40% da mediana do item no mês, na rede) e o último
cartão do painel (só com algum no período): ranking das lojas pela quantidade; expandido, a lista
(item, loja, mês, preço lançado, mediana, preço ÷ mediana, quantidade, unidade). O aviso abre o
cartão expandido. ⚠ no item com preço fora do padrão.

## 4. Telas e fluxos (obrigatório)

### 4.1 Mapa de telas

Uma tela (`/dashboard-preco`): barra de filtros → abas **Visão geral** (painel de cartões; cada um expande em tela cheia com a tabela), **Comparativos** (RF-4a) e **Por índice** (RF-4b).

### 4.2 Fluxos principais

Operações e período → Pesquisar → painel → escolher o item (Preço nas lojas, Consumo) → expandir um cartão → buscar, filtrar, ordenar → Exportar.

Operações e período → Pesquisar → aba Comparativos (Comparar com, Mostrar, Colunas, Resumo das colunas) ou aba Por índice (Índices, Mostrar, Linhas, ordenar pelo cabeçalho) → Exportar.

### 4.3 Wireframes / Mockups

`docs/artefatos/visao-geral-propostas.html` (proposta B) e `docs/artefatos/painel-cartoes-propostas.html` (proposta B), escolhidas em 03/12/2026; `docs/artefatos/comparativos-propostas.html` (A), `por-indice-propostas.html` (A) e `resumo-colunas-propostas.html` (B), em 04/12/2026; `gasto-categoria-cores-propostas.html` (cores do Gasto por categoria), em 07/12/2026.

## 5. Requisitos técnicos

### 5.1 Schema de banco

Nenhum no portal (só leitura do DW).

### 5.2 Permissões (obrigatório)

- `dashboard-preco.ler` — abrir, consultar as operações do seu escopo e exportar.
- `dashboard-preco.ler-rede` — consultar **todas as lojas da rede**, e não só as do escopo
  (pedido do usuário, 07/12/2026: os diretores veem a rede inteira; a auditoria, só as lojas do
  seu acesso). Só funciona junto com a `.ler`. O nome termina em `.ler-rede` porque é a única
  forma que as RPCs do portal aceitam.
- `dashboard-preco.exportar` — reservada (o `gia validate` exige uma chave de ação).

### 5.3 Integrações externas

DW (Postgres) por `GIA_SERVER_DATABASE_URL`, pelos handlers `visao-geral`, `grafico-lojas`,
`item-meses`, `consumo` e `por-indice` em `src/server/`, e `operacoes` (as operações do escopo).

### 5.4 BFF / processamento em segundo plano

Nenhum.

### 5.5 Realtime

Nenhum.

## 6. Regras de negócio (obrigatório)

As regras completas, com exemplos, estão no `docs/conceito.md` §5 e §21.2. Em resumo:

- R1: um item = número + descrição (não a conta `nivel_2`), separando CB e Vasto.
- VG1: pago = Σ preço × quantidade (o que se pagou de fato; o total "média com zeros ×
  quantidade" saiu em 03/12/2026).
- VG2: gasto a mais = pago − as mesmas compras pelo menor preço pago na **rede inteira** pelo
  mesmo produto no mês; acima do melhor preço = pago ÷ pelo melhor − 1.
- Preço médio = pago ÷ quantidade (sem quantidade, a média dos preços lançados).
- VG3: preço fora do padrão = abaixo de 40% da mediana do item no mês, na rede; entra na conta.
- VG4/VG5: Comparar com o ano anterior ou o período anterior, nas mesmas lojas.
- VG6: gasto a mais ÷ faturamento só nos meses com faturamento.
- Consumo por R$ 1 mi = quantidade ÷ faturamento da loja no período × 1 milhão.
- R13: na tela, item sem o número do plano.
- Fora: a loja de teste (999), as linhas de categoria e de total e, nos planos das lojas
  Coco Bambu, os itens do cardápio Vasto (zerados). Fonte: schema `plano_preco` (§20).

## 7. Critérios de aceite (obrigatório)

- [x] “2.1 BACALHAU LOMBO” e “2.1 BIJUPIRA” como itens separados.
- [x] No celular, os filtros recolhem ao pesquisar e a seta os reabre; FAQ explica.
- [x] Gasto a mais corrigido (docs/gasto-a-mais-correcao.md): 01–10/2026 = 6,23% do
      faturamento.
- [x] Campo Operações ao lado do período, abrindo com todas as do escopo marcadas.
- [x] Fonte oficial (`plano_preco` + faturamento do `plano_conta`), 01/12/2026.
- [ ] Operação fora do escopo no corpo do pedido → 403; nenhuma → 422 (conferido no código,
      não na homologação).
- [x] Com `dashboard-preco.ler-rede`: o campo Operações lista as lojas da rede e os 5 handlers
      aceitam as de fora do escopo (200); sem ela, as mesmas → 403. Nome e região de uma loja do
      escopo são sempre os do cadastro (conferido no `gia dev` em 07/12/2026, com as RPCs
      simuladas). Desde a 0.1.1 a porta é o `requireOperacao` em modo leitura: no `gia dev`
      (10/12/2026) escopo inteiro e só lojas do escopo → 200, loja de fora sem a chave → 403, sem a
      `.ler` → 403.
- [x] Caso da diretoria (poucas lojas no acesso **e** a `.ler-rede`), conferido em 10/12/2026 com
      o `gia dev` com o modo simulado — cópia local, desfeita depois, do trecho do wrapper de produção no `requireOperacao` do dev-shell (Q-04 §5): os 5 handlers devolvem a mesma resposta de quem tem o acesso inteiro (byte a
      byte); na tela, 94 lojas no Comparativo sem erro (sem a chave, as 3 do acesso); ref que não
      existe → 403. O `gia install` (dry-run) mostra o aviso dos 5 handlers.
- [ ] Com `.ler-rede` na homologação: o campo lista a rede inteira (depende das RPCs
      `operacoes_da_rede` e `empresas_da_rede` do portal).
- [x] Painel, todas as operações, 01–11/2026 × 01–11/2025: pago R$ 278,5 mi (+6,5% nas
      mesmas lojas), gasto a mais R$ 97,5 mi, 53,9% acima do melhor preço, 6,22% do faturamento;
      Período anterior compara com 02–12/2025.
- [x] Preço do item nas lojas: a soma das lojas bate com o pago e o gasto a mais do item no
      painel (4 itens conferidos, ex.: gordura vegetal).
- [x] Consumo, 2026: gordura vegetal em 86 lojas, régua 95,4 un por R$ 1 mi; Todos os itens com
      6.564 linhas.
- [x] Preços fora do padrão, 2026: 554 no aviso; o aviso abre o cartão em tela cheia com os 554;
      Exportar do cartão baixa a lista.
- [x] Na Visão geral, depois do Pesquisar só são chamados `visao-geral`, `grafico-lojas` e `consumo`
      (`item-meses` só ao expandir o cartão do mês a mês com um item).
- [x] Cartões cobrem as tabelas das abas antigas (03/12/2026, 01–11/2026): gordura vegetal mês a
      mês com 605 linhas (loja × mês), a soma dos meses = o pago do item (R$ 14.823.104); Todos os
      itens com 1.227 linhas (item × mês); comparação por item preenchida (pago +9,24%, preço
      médio −5,39% contra 2025); média da rede R$ 102,55/un = pago ÷ quantidade; melhor preço
      83.CB AMAZONAS 05/2026, pior 26.CB UBERLANDIA 01/2026; desempenho mês a mês com 931 linhas.
- [x] Árvore (03/12/2026, 01–12/2026): mês a mês abre em Todos os itens com 7 categorias (CAMARÃO
      8 itens, pago da categoria = soma dos itens); CAMARÃO pelo seletor abre só ela; Preço nas
      lojas em Todos os itens com 94 lojas (01.CB GOIANIA: 78 itens, CAMARÃO 5 itens) e Excel com
      6.564 itens; Consumo em CAMARÃO com as categorias abertas; busca "salmao" acha 2 itens e o
      Excel sai só com eles; celular abre e fecha pelo toque; sem erros no console.
- [x] Por loja (03/12/2026, 01–11/2026): 94 lojas, 03.CB JK no topo (pago R$ 17.575.939,01, gasto
      a mais R$ 10.791.512,34, 159,06%); 01.CB GOIANIA 01/2026 = R$ 715.995,09 pago e R$ 164.484,09
      a mais, igual ao cartão de desempenho; Geral volta às 11 linhas; celular e 1440 escuro sem
      erros.
- [x] Sem rolagem lateral em 1440, 1024, 820 e 390 px, antes e depois da pesquisa, claro e
      escuro; tela cheia com a tabela em 1440, 1024 e 390 px.
- [x] Comparativos (04/12/2026, todas as operações, 01–12/2026): 94 colunas (8 operações sem plano
      avisadas), Média do CAMARAO 08/10 INTEIRO R$ 73,85; Colunas: Região = 5 colunas (NE +40,8%
      no item); Abrir todos com 94 lojas em Tudo em 0,9 s (janela de colunas); dica com todos os
      números; Excel baixado; sem rolagem lateral nem erros em 1440 claro, 1024 escuro e 390.
- [x] Resumo das colunas (04/12/2026): 94 colunas = fechado; Colunas: Região = 5 cartões (NCO
      R$ 57,5 mi, Δ −3,6%, Ganho −2,1 mi, 61/117 · 52%; SPISE Maior pago, SUL Menor pago);
      abre sozinho em 1440×900 (grade com 5,5 linhas), fica fechado em 1440×680 e 1024×768;
      aberto pelo botão, a escolha manda; nenhum número cortado; sem rolagem lateral nem erros em
      1440 claro/escuro, 1024 escuro e 390 escuro.
- [x] Resumo das colunas, proposta B (04/12/2026, todas as operações, 01–12/2026): 1ª 03.CB JK
      +R$ 2,7 mi (+18,1%), mais perde em gordura vegetal +2,1 mi, ganho ÷ fat. +12,84%, ⚠ 10;
      Colunas: Região = NE 1ª de 5 (+R$ 2,1 mi) … NCO 5ª (−R$ 2,2 mi); sem rolagem lateral nem
      erros em 1440 claro/escuro, 1024 escuro e 390 claro.

- [x] Por índice (04/12/2026, todas as operações, 01–12/2026): 94 operações × 8 índices; Camarão
      média 5,08% com 89.CB RECREIO no topo (13,68%); Total média 17,70%; ordem maior → menor →
      lista pelo cabeçalho; ⚠ em 17.VST RECIFE (288,88%) e 03.CB JK (83,34%); Linhas: Região = 5
      linhas; Δ média, R$ e A mais com a régua do gráfico; Excel com a Média das linhas e 94
      lojas; sem rolagem lateral nem erros em 1440 claro/escuro, 1280, 1024 escuro, 820 e 390
      claro/escuro.

## 8. Fora de escopo

Gravar ou editar o plano; corrigir dados do DW; marcar a linha da tabela ao clicar na barra do gráfico (o `BarrasRanking` é cópia — a melhoria vai antes na referência, `dashboard-contas`).

## 9. Métricas / Telemetria

Sem telemetria própria (o portal registra o acesso à tela).

## 10. Riscos e mitigações

- **Faturamento duvidoso no DW** (aba Por índice, 04/12/2026): 17.VST RECIFE tem pago no plano
  2,9 vezes o faturamento, e 03.CB JK 83% dele; o % fat. dessas lojas não é confiável. Mitigação:
  o ⚠ ao lado do nome (pago > 50% do faturamento), na FAQ, para conferir na origem.

- **Preços fora do padrão** (preço de outra unidade): entram na conta como vêm (decisão do usuário,
  03/12/2026) e podem virar o “menor preço da rede”, aumentando o gasto a mais (~R$ 27 mi em
  01–10/2026). Mitigação: aviso, cartão com a lista e planilha no Excel, para corrigir na origem.
- **O que as abas mostravam e os cartões não** (03/12/2026): só a Análise Marcas (decisão do
  usuário); o resto virou coluna ou cartão no mesmo dia. Diferença de conta: a comparação **por
  item** usa todas as operações escolhidas nos dois períodos (não só as mesmas lojas, como os 4
  números), e a Faixa ±40% passou a ser medida contra a média da **rede inteira**. Mitigação: FAQ
  explica as duas contas.
- **Fonte oficial** (desde 01/12/2026): o módulo lê o schema `plano_preco` e o faturamento do
  `plano_conta` (não mais a auxiliar do Superset). O usuário do banco precisa de `SELECT` nessas
  tabelas (INTEGRATION §2.1) — sem ele, o painel responde com erro do banco. Já liberado em
  homologação e em produção (informado em 07/12/2026).
- **Q-01 e Q-02 respondidos** (SDK, 09/12/2026): célula fixada da `linhaFixa` e barras de
  rolagem do `DataReport` corrigidas na alpha.73; os contornos saíram na 0.1.1 (SDK alpha.74).
- **Q-03 aberto** (SDK, 10/12/2026): a `custom-scrollbar` não pinta o canto entre as duas barras
  (quadrado branco no tema escuro) — contornado com uma classe no `WidthFrame`.
- **Q-04 aberto** (SDK, 10/12/2026): o `requireOperacao` em modo leitura confere uma loja por
  chamada (cada uma busca a tabela de operações inteira) e o `gia dev` não simula o modo. O módulo
  confere só a primeira loja de fora do escopo em cada consulta (decisão do usuário); o caso da
  diretoria foi testado com o modo simulado localmente (critério de aceite acima).
- **Gráficos sem componente no SDK** (questionamento Q-01 do `dashboard-plano-adega`,
  `componentes-de-grafico`, aberto): a devolutiva de 09/12/2026 confirmou que continua em aberto e
  que as cópias do Dashboard de Contas seguem sendo o caminho. O módulo usa as cópias sem
  alteração (padrão 16) — `BarrasRanking`, `ColunasAgrupadas`, `LinhasNoTempo`, `Sparkline`,
  `CartaoKpi`, `DicaGrafico`, `PaginacaoGrafico`, `contexto-grafico`, `paginar`, `graficos.ts`,
  `use-tamanho`, `use-entrada` e o trecho de `formato.ts` — e um gráfico próprio
  (`BarrasEmpilhadas`). Risco: melhoria ou correção num gráfico vai primeiro na referência
  (`dashboard-contas`) e depois é copiada para cá; quando o SDK tiver gráficos, trocar as cópias
  numa versão nova do módulo.
- **Checkbox do SDK com "−" desfaz o próprio clique** (Selecionar todas, grupos por estado e
  região): questionamento Q-05 do módulo `dashboard-plano-adega`, aberto; contornado no painel
  das operações. Conferido na subida para a alpha.74 (09/12/2026): o `Checkbox` é o mesmo da
  alpha.72, o contorno fica — conferir de novo a cada subida do SDK.
- **Q-03 do `couvert` aberto** (SDK): módulo só de leitura precisa declarar uma chave de ação;
  `dashboard-preco.exportar` fica reservada (não libera nada) até a resposta.
- **Escopo por operação**: cada pessoa vê só as operações do seu acesso, ou a rede inteira com
  a `dashboard-preco.ler-rede`; o **menor preço** do gasto a mais continua o da rede inteira (o
  valor aparece só dentro da conta, não por loja).
- **Lista da rede depende do portal** (`.ler-rede`): as RPCs `operacoes_da_rede` e
  `empresas_da_rede` precisam existir no ambiente. Sem elas, o campo Operações mostra só o
  escopo (a tela segue funcionando). Mitigação: INTEGRATION §4 e o aviso de entrega.
- **Nome e região da loja de fora do escopo vêm da tela** (`.ler-rede`): o servidor não tem como
  listar a rede pela SDK (`ctx.operacoes()` devolve só o escopo); usa o nome e a região que a
  tela mandou, só como rótulo. Quem não tem a chave não consegue pedir loja de fora (403).
- **Operação × plano**: pela `loc_ref` do plano, igual à ref da operação (docs/conceito.md §20).
  Um plano com `loc_ref` que não exista no cadastro só entra nas referências da rede.

## 11. Dependências

### Outros módulos do GIA

Nenhum (componentes `Dica` e `MensagemErro` copiados das referências do workspace).

### Serviços externos

DW (Postgres), leitura dos schemas `plano_preco` (planos, resumo, indices) e `plano_conta`
(planos, resumo — o faturamento).

### Decisões pendentes

- Nenhuma (públicos das permissões definidos no aviso de entrega de 07/12/2026).

## 12. Insumo pra FAQ (obrigatório)

Período, operações e Pesquisar; o painel (os 4 números, Comparar com, preços fora do padrão,
evolução, composição com a comparação por item, preço do item nas lojas com a média da rede e a
faixa ±40%, preço do item mês a mês, consumo, desempenho das lojas no período ou mês a mês, gasto
total ÷ faturamento); expandir um cartão (tabela completa, busca, filtros, colunas, Exportar); itens das lojas Vasto; os dois Exportar; celular. Aba Comparativos (Comparar com, Mostrar, Colunas, Ganho R$, Resumo das colunas) e aba Por índice (% fat., ⚠ de faturamento, Média das linhas, Linhas por região/estado); as dicas com a conta (só com mouse); permissões.

## 13. Insumo pra Tour (obrigatório)

Operações → período → Pesquisar → abas (Visão geral, Comparativos, Por índice) → os 4 números → mês a mês (e o botão Expandir) → composição → preço do item nas lojas → preço do item mês a mês → consumo → desempenho das lojas.

## 14. Histórico

### 2026-11-30 — v1.0 inicial

Plano Consolidado (aba 1 de 9) e Plano Individual (aba 2), a partir das queries do Superset.
O gasto a mais sobre faturamento foi corrigido: a conta do Superset dava ~−0,18% todo mês
(menor preço zero, sinal trocado, faturamento somado 101 vezes); ver
`docs/gasto-a-mais-correcao.md`.

### 2026-12-03 — painel de cartões

As 9 abas saíram (decisão do usuário): a tela é o painel de cartões, cada um expandindo em tela
cheia com o gráfico e a tabela completa. Saíram os handlers `consolidado`, `individual`,
`gasto-faturamento`, `comparativo`, `comparativo-lojas`, `marcas`, `grafico-meses` e
`tabela-comparativa`. RF-3 a RF-13 da v1.0 (uma por aba) viraram RF-2 a RF-8.

### 2026-12-03 — cartões cobrem as tabelas das abas

O que só as abas mostravam virou coluna ou cartão: comparação por item, marca, Nº no plano (coluna
escondida), loja e mês do menor e do maior preço; média da rede, Vs. média, Faixa ±40%, preço atual
e variação no período por loja; desempenho mês a mês e gasto total ÷ faturamento; o cartão Preço do
item mês a mês (handler novo `item-meses`). Fica de fora só a Análise Marcas. RF-6a novo.

### 2026-12-03 — seletor por categoria e tabela em árvore

Pedido do usuário: o mês a mês abre em Todos os itens com a árvore categoria → item (um mês por
coluna); os seletores listam categorias e itens; em Todos os itens ou numa categoria, Preço nas lojas
e Consumo mostram a árvore loja → categoria → item ("só para testar"). Em seguida o usuário pediu que
Preço nas lojas e Consumo também abram em Todos os itens. RF-6b novo.

### 2026-12-03 — mês a mês por loja

Botão Geral | Por loja na tabela dos cartões da Evolução; Por loja = árvore loja → mês (proposta A,
escolha do usuário). RF-6c novo.

### 2026-12-04 — abas Comparativos e Por índice

Pedido do usuário: a tela volta a ter abas — Visão geral (o painel), **Comparativos** (RF-4a,
proposta A) e **Por índice** (RF-4b, proposta A, handler novo `por-indice`). A linha Média das
linhas da Por índice fica na tabela por decisão do usuário.

### 2026-12-07 — nome, cores e dicas

Id e nome novos (`dashboard-preco`, “Dashboard de Preço”); Gasto por categoria em azul (pelo
melhor preço) e amarelo de alerta (gasto a mais); dicas com a conta nos quatro números e nos
cabeçalhos das tabelas (só com mouse). Revisão de entrega: textos do PRD, README, INTEGRATION e
FAQ alinhados à tela atual.

### 2026-12-07 — Consumo por item

Pedido do usuário: o cartão Consumo mostra sempre um item; o seletor lista só os itens (sem Todos
os itens nem categorias) e a árvore loja → categoria → item saiu do cartão. RF-6b e RF-7 ajustados.

### 2026-12-07 — lojas da rede para a diretoria

Pedido do usuário: os diretores consultam todas as lojas; a auditoria, só as do seu acesso.
Chave nova `dashboard-preco.ler-rede` (§5.2), no modelo do Dashboard de Contas: a lista da rede
vem das RPCs do portal e os handlers aceitam as lojas de fora do escopo só com a chave. RF-1,
critérios de aceite e riscos ajustados.

### 2026-12-10 — 0.1.1: SDK alpha.74 e devolutiva do SDK

Devolutiva da equipe do SDK (09/12/2026): Q-01 (célula fixada da linha fixa) e Q-02 (barra de
rolagem do `DataReport`) corrigidos na alpha.73. O módulo subiu para a alpha.74 e tirou os dois
contornos (`z-[16]` e `ROLAGEM_FINA`); as áreas que rolam usam a `custom-scrollbar` do SDK. No
tema escuro apareceu o canto branco entre as barras: contornado no `WidthFrame` e perguntado no
Q-03. O questionamento dos gráficos (Q-01 do `dashboard-plano-adega`) entrou nos riscos. Na revisão de
entrega, a porta da `.ler-rede` passou a ser o modo de leitura do SDK (`requireOperacao` com
`modo: 'leitura'`, uma checagem por consulta — decisão do usuário), para o `gia install` mostrar
que o módulo lê fora do escopo; Q-04 ao SDK. Nada muda nas regras, nos números nem no que cada
permissão libera.
