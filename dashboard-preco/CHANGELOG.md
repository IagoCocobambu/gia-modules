# Changelog — Dashboard de Preço (`dashboard-preco`)

## 0.1.1 — 10/12/2026

- **SDK alpha.74 (09/12/2026)**: os quatro pacotes `@gia-cb/*` passaram de `0.1.0-alpha.72` para
  `0.1.0-alpha.74` (fixados), depois da devolutiva da equipe do SDK sobre o Q-01 e o Q-02. As docs da
  alpha.73/74 só acrescentam o que o módulo não usa (pessoas que podem ser designadas, arquivo na
  rota pública, TS2 do Simphony); a interface do `DataReport` não mudou.
- **Contornos do `DataReport` retirados (09/12/2026)**: corrigidos no SDK na alpha.73.
  - Q-01: o `[&>td:first-child]:!z-[16]` saiu do `rowClassName` das categorias em
    `AbaComparativos.tsx` e `TabelaEmArvore.tsx` — o nome da categoria na linha fixa continua à vista
    ao rolar para o lado, agora pelo próprio `DataReport`.
  - Q-02: a `ROLAGEM_FINA` saiu do `WidthFrame` e de `helpers.ts`. O corpo da tabela usa a barra do
    design system (`custom-scrollbar`, 8 px, trilho transparente), escolha do usuário depois de ver
    os prints.
    As outras áreas que rolam e são do módulo — o painel da Visão geral, a lista de operações, o
    resumo das colunas (Comparativos), os estados vazios e de erro e a página no celular —, que a
    `ROLAGEM_FINA` também deixava finas, passaram a usar a mesma `custom-scrollbar` do SDK (sem ela
    voltavam à barra do navegador, com setas). Conferido no `gia dev` na alpha.74.
- **Canto da barra no tema escuro (10/12/2026)**: conferido no escuro e no celular (390 px). A
  `custom-scrollbar` do SDK não pinta o canto entre a barra vertical e a horizontal, e no escuro a
  tabela que rola nas duas direções mostrava um quadrado branco de 8 px. O `WidthFrame` leva
  `[&_*::-webkit-scrollbar-corner]:bg-transparent` (escolha do usuário) e foi aberto o Q-03 ao SDK
  (`docs/questionamentos-sdk/Q-03-custom-scrollbar-canto-no-tema-escuro.md`).
- **Leitura da rede pelo modo do SDK (10/12/2026)**: achado da revisão de entrega
  (api-reference §1.12). Os cinco handlers de leitura liberavam as lojas de fora do escopo com
  `ctx.hasPermission('dashboard-preco.ler-rede')`, e o pacote dizia que nenhum handler lia a rede
  (`leitura_ampla` vazio). Agora a porta é `ctx.requireOperacao(ref, { modo: 'leitura' })`, **uma
  vez por consulta**, na primeira loja pedida de fora do escopo (escolha do usuário: conferir loja
  por loja custaria uma busca da tabela de operações por loja). O `_meta.json` lista os cinco
  handlers, o `gia validate` dá 1 aviso por isso e o `gia install` mostra antes de instalar. Para
  quem usa, nada muda. O `gia dev` da alpha.74 não simula o modo (a persona com poucas lojas **e** a
  `.ler-rede` recebe 403 nas lojas de fora); o caso foi testado com o `gia dev` com o modo simulado — cópia local, desfeita depois, do trecho do wrapper de produção no `requireOperacao` do dev-shell (Q-04 §5): respostas iguais às
  do acesso inteiro, 94 lojas na tela, e o aviso no dry-run do `gia install`. Q-04
  ao SDK (`docs/questionamentos-sdk/Q-04-modo-leitura-em-lote-e-no-gia-dev.md`).
- **Revisão de entrega (10/12/2026)**: conferência contra as docs do SDK alpha.74 e os padrões do
  workspace. O `conceito.md` passou a citar a alpha.74 e a 2ª chave reservada (a alpha.74 ainda
  exige uma chave de ação no `gia validate`, padrão 20). Layout conferido de 1440 a 390 px, antes e
  depois da pesquisa (padrão 19), no claro e no escuro. Segunda revisão no mesmo dia, contra os
  padrões novos do workspace (22 barra de rolagem, 23 devolutiva do SDK, 24 leitura da rede): o
  INTEGRATION passou a listar por nome os handlers que leem fora do acesso.

## 0.1.0 — 30/11/2026

Primeira versão, a partir do painel **Plano de Preços** do Superset sobre
`planos_superset.fato_plano_precos_mat`.

- **Todas as lojas da rede (07/12/2026)**: pedido do usuário — os diretores consultam todas as
  lojas e a auditoria só as do seu acesso. Chave nova **`dashboard-preco.ler-rede`** (só com a
  `.ler`): o campo **Operações** lista a rede inteira (RPCs do portal `operacoes_da_rede` e
  `empresas_da_rede`, como no Dashboard de Contas) e os cinco handlers aceitam as lojas de fora do
  escopo, com o nome e a região que a tela manda (as do escopo seguem com os do cadastro). Sem a
  chave, nada muda (fora do escopo → 403). Mocks das duas RPCs no `gia.config.ts`, com uma lista de lojas de teste
  (`LOJAS_DE_TESTE`) para o acesso da persona no `gia dev`. A lista de operações é pedida de
  novo quando o acesso da pessoa muda (o escopo entra na chave da consulta). FAQ, tour, PRD
  e INTEGRATION atualizados.

- **Consumo por item (07/12/2026)**: pedido do usuário. O cartão **Consumo** mostra sempre um
  item: o seletor lista só os itens (categoria embaixo do nome; a busca acha pelos dois), sem
  “Todos os itens” nem categorias, e abre no item que mais lojas consumiram. A árvore loja →
  categoria → item saiu do cartão (segue no Preço do item nas lojas). FAQ, tour, PRD e guia
  atualizados.
- **Revisão de entrega (07/12/2026)**: conferência contra as docs do SDK alpha.72 e os padrões do
  workspace. A FAQ ganhou a categoria **Permissões** (menu, operações do acesso e Exportar —
  `conventions.md` §14); a descrição do módulo diz “nas operações do seu acesso” (não mais “em toda
  a rede”); PRD (telas, fluxos, insumos de FAQ e tour, riscos com o Q-03 do `couvert`, histórico),
  README (as três abas) e INTEGRATION (o id antigo `plano-preco`) alinhados à tela atual.
- **Nome e id novos (07/12/2026)**: pedido do usuário. O módulo passou de `plano-preco`
  (“Dashboard de Preços”) para **`dashboard-preco`** (“**Dashboard de Preço**”), como o
  `dashboard-plano-adega`. Mudam as permissões (`dashboard-preco.ler` e `dashboard-preco.exportar`),
  o endereço da tela (`/dashboard-preco`), os handlers (`/dashboard-preco/<handler>`), as marcas do
  tour, a pasta e a branch (`feat/dashboard-preco-0.1.0`). As tabelas do DW (`plano_preco.*`) não
  mudam. O módulo ainda não foi empacotado: nenhuma permissão instalada a migrar.
- **Aba Comparativos (04/12/2026)**: pedido do usuário, proposta A de
  `docs/artefatos/comparativos-propostas.html` (igual ao modelo do Dashboard de Contas). A tela
  volta a ter abas: **Visão geral** (o painel de cartões) e **Comparativos**, a comparação entre
  as lojas escolhidas — plano em árvore nas linhas, uma coluna por operação, região ou estado,
  Preço · Δ · Ganho R$ contra a média, a melhor ou a pior loja da seleção (conceito §23). Sem
  handler novo (usa o `grafico-lojas`). Cópias do `dashboard-contas`: `DicaDaGrade` e a janela de
  colunas (só as colunas à vista são desenhadas). FAQ, tour e guia do módulo atualizados.
- **Cores do Gasto por categoria (07/12/2026)**: pedido do usuário, para seguir as cores da
  Visão geral. O pelo melhor preço no **azul do tema, chapado** (o do ranking de itens ao lado), e o
  gasto a mais e o "% acima" no **amarelo de alerta do tema** (`--color-warning`, o mesmo tom do
  aviso "operações sem plano" da aba Comparativos), que troca sozinho entre claro e escuro. Azul ×
  amarelo se distingue em todo tipo de daltonismo. Antes vieram o laranja (saturado), o
  verde-azulado × azul (sem contraste, 1,03 : 1), o azul suave × vermelho (proposta G de
  `docs/artefatos/gasto-categoria-cores-propostas.html`), o amarelo-claro (#fdc700) e o cobre
  (#e7963d). O aviso laranja dos preços fora do padrão não mudou.
- **Dicas com a conta nos cartões e nos cabeçalhos (07/12/2026)**: pedido do usuário. Com o
  mouse, os quatro cartões do alto da Visão geral e os cabeçalhos das tabelas (cartões
  expandidos, Comparativos e Por índice) mostram uma frase sobre o número e a conta usada; nos
  cartões, também o que a seta compara. Só com mouse (padrão 2): no celular, a FAQ explica.
- **Aba Por índice (04/12/2026)**: pedido do usuário, proposta A de
  `docs/artefatos/por-indice-propostas.html` (igual ao modelo do Dashboard de Contas, em % do
  faturamento). O ranking das lojas escolhidas: uma linha por operação, região ou estado e uma
  coluna por índice (total do plano, categoria ou item), em % fat., R$, Δ média ou A mais;
  ordena pelo cabeçalho, linha Média das linhas, gráfico de ranking ao lado, ⚠ de faturamento a
  conferir, tela cheia e Exportar (conceito §24). Handler novo `por-indice` (só leitura). No
  celular, cartões e Ordenar por; as abas do topo ficam sem ícone abaixo de 640 px para caberem as
  três. FAQ, tour e guia atualizados.
- **Selecionar todas na lista de Índices (04/12/2026)**: pedido do usuário. O “Selecionar todas”
  do `MultiSelect` do SDK, que segue a busca (com texto, marca só o que está à vista). Com os 127
  índices marcados, a tabela abria em ~3,4 s; agora em ~0,7 s: o `formatPercentual` reaproveita
  um formatador só, e os cartões do celular deixaram de ser montados no computador.
- **Controles da aba Comparativos como no Dashboard de Contas (04/12/2026)**: pedido do
  usuário. Uma fileira só: **Resumo das N colunas** à esquerda; à direita, **Comparar com** em
  botões e **Mostrar** e **Colunas** em listas. Em área estreita, listas dois a dois. Cópia do
  `Escolha` do `dashboard-contas`; a explicação da grade foi para o lado do título.
- **Resumo das colunas sem repetir a grade (04/12/2026)**: pedido do usuário ("os cartões estão
  redundantes com a tabela"), proposta B de `docs/artefatos/resumo-colunas-propostas.html`. Os
  cartões vêm do maior Ganho R$ para o menor e trazem a posição ("1ª de 94"), o Ganho R$ com o Δ,
  o item onde a coluna mais perde (ou mais economiza), o Ganho ÷ faturamento (faturamento da
  Visão geral, já em cache — sem consulta nova), o pago e os preços fora do padrão das lojas dela.
  Saíram os selos Maior/Menor pago e os Itens acima.
- **Resumo das colunas na aba Comparativos (04/12/2026)**: pedido do usuário, no modelo do
  Dashboard de Contas. O botão **Resumo das N colunas** abre uma faixa de cartões que rola de
  lado, um por coluna: o pago (selos Maior pago / Menor pago), o Δ de todos os itens contra a
  referência, o Ganho R$ e quantos itens ficaram 2% ou mais acima. Abre sozinho com até 8 colunas e
  só se a grade ainda mostrar 5 linhas (padrão 10); depois do botão, vale a escolha do usuário.
  FAQ, conceito §23.4 e guia atualizados.
- **Nome do módulo: Dashboard de Preço (04/12/2026)**: pedido do usuário. Muda o que aparece no
  menu (Dashboards › Planos › Dashboard de Preço), no título da tela, no grupo das permissões
  (Planos › Dashboard de Preço) e no nome dos arquivos do Exportar. O id (`dashboard-preco`), a rota
  (`/dashboard-preco`) e as chaves das permissões (`dashboard-preco.ler`…) continuam os mesmos.
- **Cartões que expandem com a tabela completa (03/12/2026)**: ideia do usuário — no lugar das
  abas, um painel de cartões em que cada um abre em tela cheia com o gráfico no alto e o
  `DataReport` embaixo (proposta B de `docs/artefatos/painel-cartoes-propostas.html`, conceito
  §22.1). Componente novo `CartaoPainel` (`TelaCheia` + `DataReport` do SDK; o SDK não tem o
  cartão pronto) e `colunas-do-painel.tsx` (cada campo vira a coluna da tabela e a do Excel).
  Aplicado aos cartões da Visão geral: mês a mês, itens por categoria, itens e lojas/regiões. A
  tabela das lojas saiu da página e foi para o cartão expandido. O `visao-geral` passou a devolver,
  em cada item e categoria, a quantidade, o menor e o maior preço e quantas lojas compraram.
  Clicar numa barra ainda não marca a linha na tabela (o `BarrasRanking` é cópia e não avisa o
  clique). As abas antigas seguem no trilho até virarem cartões.
- **Cartão Preço do item nas lojas (03/12/2026)**: no lugar do Plano Individual e dos Gráficos
  Comparativos. Seletor do item (abre no de maior gasto a mais; "Todos os itens" no topo), ranking
  das lojas pelo preço médio pago (pago ÷ quantidade) com a régua das operações escolhidas, melhor e
  pior preço no subtítulo. Expandido: as lojas do item; em Todos os itens, cada loja em cada item
  (6.563 linhas em jan–out/2026). O `grafico-lojas` passou a devolver, por loja e item, a
  quantidade, o pago e as mesmas compras pelo menor preço da rede no mês — conferido: a soma das
  lojas bate com o gasto a mais e o pago dos itens da Visão geral. Em tela cheia o ranking mostra
  5 barras por página (sobra altura para a tabela num notebook de 768 px); no celular o botão de
  expandir fica na linha do título.
- **Sem abas: só o painel de cartões (03/12/2026)**: decisão do usuário. Saíram o trilho das 9
  abas, as telas delas (Plano Consolidado, Plano Individual, Gasto vs. Faturamento, Plano
  Comparativo, Análise de Consumo, Análise Marcas, Gráficos Comparativos e Tabela Comparativa), os
  handlers `consolidado`, `individual`, `gasto-faturamento`, `comparativo`, `comparativo-lojas`,
  `marcas`, `grafico-meses` e `tabela-comparativa` e o que só elas usavam (Excel de cada aba,
  `BarraIndicadores`, `Recolhivel`, árvore por categoria). Depois do Pesquisar a tela chama só
  `visao-geral`, `grafico-lojas` e `consumo`. Ficaram de fora dos cartões: a Análise Marcas, a
  variação do preço do 1º ao último mês (Tabela Comparativa) e o gasto total ÷ faturamento por
  loja. FAQ, tour, PRD e INTEGRATION reescritos para o painel; subtítulo e descrição do módulo
  novos.
- **Cartões Consumo e Preços fora do padrão (03/12/2026)**: Consumo no lugar da Análise de
  Consumo — seletor do item (abre no de maior gasto a mais), ranking das lojas pelo consumo por
  R$ 1 mi faturado com a régua das operações escolhidas (Σ quantidade ÷ Σ faturamento); em Todos os
  itens, sem gráfico (somaria kg com litros) e a tabela com cada loja em cada item. Preços fora do
  padrão vira o último cartão da Visão geral (ranking das lojas pela quantidade, a lista no cartão
  expandido); o aviso laranja abre esse cartão em tela cheia, no lugar da janela da lista.
- **Categoria nos Itens com mais gasto a mais (03/12/2026)**: pedido do usuário. Seletor de
  categoria no cartão (Todas as categorias ou uma só, no mesmo `SearchableSelect` dos outros
  cartões): o ranking e a tabela expandida mostram só os itens da categoria; o Exportar da tabela
  leva a categoria no título. Em Todas as categorias, a dica de cada barra traz a categoria.
- **Mês a mês Geral | Por loja (03/12/2026)**: pedido do usuário. Na tabela dos cartões Pago ×
  melhor preço da rede e Acima do melhor preço, o botão Geral | Por loja. Geral é a tabela de antes
  (padrão); Por loja é a árvore loja → mês (proposta A de
  `docs/artefatos/pago-por-loja-propostas.html`): uma linha por loja com o período, pelo número
  da loja (01.CB GOIANIA primeiro), e os meses dela ao abrir. Componente novo `TabelaMesAMes`; o
  `TabelaEmArvore` ganhou `contagem` e `colunaDoItem`. Sem mudança no servidor.
- **Tabelas alinhadas à esquerda (04/12/2026)**: pedido do usuário (padrão 21 do workspace).
  Títulos e valores de todas as colunas à esquerda, inclusive números (com `tabular-nums`):
  saiu o `text-right` do `valorDoCampo` e das células do Consumo e dos Preços fora do padrão.
- **Gasto por categoria expandido em árvore (04/12/2026)**: pedido do usuário ("onde encontro o
  plano consolidado?"). A tabela do cartão expandido virou a árvore categoria → item
  (`TabelaEmArvore`), na ordem do plano, como o Plano Consolidado: a linha da categoria soma o
  gasto a mais, o % acima, o pago (e o da comparação), a variação do pago e os preços fora do
  padrão; a coluna Categoria saiu (é o grupo). O ⚠ de preço fora do padrão continua antes do nome
  (prop nova `antesDoNome` da `TabelaEmArvore`). Excel: uma linha por item, com a categoria.
- **Gasto por categoria em barras (03/12/2026)**: pedido do usuário. A tabela pequena do cartão
  virou barras (proposta B de `docs/artefatos/gasto-categoria-propostas.html`): uma por categoria,
  o pago dividido em pelo melhor preço (verde) + gasto a mais (laranja), com o pago e o % acima à
  direita; a dica (só com mouse) traz os valores, itens, preços fora do padrão e o item com mais
  gasto a mais. Componente novo do módulo `BarrasEmpilhadas` (o SDK não tem gráfico e as cópias
  não dividem a barra). A tabela expandida não mudou.
- **Filtrar por coluna na árvore (03/12/2026)**: pedido do usuário ("cadê os outros itens do data
  report?"). As tabelas em árvore voltam a ter o filtro por coluna do `DataReport`, como as
  outras: linha a linha (o grupo pelo valor somado, o item pelo dele), o nome do item com o
  caminho dos grupos (filtrar a loja mantém os itens dela). O Exportar segue busca e filtros; o
  grupo fechado entra com todos os itens.
- **Filtro da árvore olha os grupos fechados (03/12/2026)**: pedido do usuário ("só traz das
  lojas que estavam com o acordeão aberto"). O filtro por coluna considera os itens de todos os
  grupos: o grupo fica se ele ou algum item debaixo dele casa, mesmo fechado; o item fica se casa.
  Cada grupo continua aberto ou fechado como o usuário deixou, e Abrir todos / Fechar todos seguem
  livres (pedido do usuário). O Exportar leva, do grupo fechado, os itens que passam nos filtros. A
  comparação continua a do `DataReport`. Vale para as quatro árvores do módulo (Por loja, mês a mês
  por item, Preço nas lojas, Consumo).
- **Seletor por categoria e tabela em árvore (03/12/2026)**: pedido do usuário. O cartão Preço do
  item mês a mês abre em **Todos os itens**: gráfico do % acima do melhor preço em cada mês e, na
  tela cheia, a árvore categoria → item com um mês por coluna (Preço médio / % acima / Pago /
  Quantidade). Os seletores dos três cartões com item listam Todos os itens, as categorias e os
  itens de cada uma; escolher a categoria recorta o cartão. Em Todos os itens ou numa categoria,
  Preço nas lojas e Consumo mostram a árvore loja → categoria → item (para teste do usuário).
  Componente novo `TabelaEmArvore` (o `DataReport` do SDK com linhas de grupo no `data` e
  ordenação controlada, como a doc do SDK indica), `src/arvore.ts` e
  `src/seletor-por-categoria.tsx`. A lista plana item × mês e loja × item saiu das tabelas.
  Depois, a pedido do usuário, Preço do item nas lojas e Consumo também abrem em Todos os itens
  (antes abriam no item de maior gasto a mais).
- **Cartões cobrem as tabelas das abas (03/12/2026, "Sim, cobrir todas")**: o que só as abas
  mostravam virou coluna ou cartão (mapa no conceito §22.1). Cartão novo **Preço do item mês a
  mês** (preço médio pago × menor preço da rede no mês; expandido, loja × mês do item pelo handler
  novo `item-meses`, ou item × mês em Todos os itens). Itens: pago, quantidade e preço médio da
  comparação com a variação (todas as operações escolhidas), marca, loja e mês do menor e do maior
  preço e o Nº no plano (coluna escondida, sempre no Excel). Preço do item nas lojas: preço médio
  da rede, Vs. média, Faixa ±40% (contra a média da rede), preço atual e variação do 1º ao último
  mês. Desempenho das lojas: botão Período / Mês a mês e o gasto total ÷ faturamento. Botão de
  colunas nas tabelas dos cartões. `visao-geral` e `grafico-lojas` devolvem os dados novos (~1,8 s
  e ~2,1 s). Conferido: a soma dos meses do item = o pago dele (gordura vegetal, R$ 14.823.104).
  Fica de fora só a Análise Marcas.
- **Aba Visão geral (03/12/2026)**: começo do redesenho no modelo do Dashboard de Contas
  (docs/conceito.md §21–22). Primeira aba, a tela abre nela (proposta B de
  `docs/artefatos/visao-geral-propostas.html`): cartões de pago, gasto a mais, % acima do melhor
  preço e gasto a mais ÷ faturamento com a variação contra o ano anterior ou o período anterior
  (mesmas lojas); aviso e lista dos preços fora do padrão (abaixo de 40% da mediana do item no
  mês — entram na conta como vêm); evolução mês a mês; gasto por categoria e itens com mais gasto
  a mais; lojas e regiões. Handler novo `visao-geral`; Excel com 5 planilhas. Cópias novas do
  dashboard-contas: `CartaoKpi`, `ColunasAgrupadas`, trecho de `formato.ts`.

- **Correção do Selecionar todas (02/12/2026)**: com alguma operação marcada (caixa com "−"), o
  clique na caixa marcava todas e desmarcava no mesmo clique — o `Checkbox` do SDK troca o ícone e
  o `<label>` repetia o clique (Q-05 do `dashboard-plano-adega`). Vale também para os grupos Por
  estado / Por região. A loja de teste (999) continua fora do “todas” (decisão O2, mantida pelo
  usuário em 02/12/2026).
- **Fonte oficial (01/12/2026)**: todas as abas leem o schema `plano_preco` do DW (o último
  plano válido de cada operação e mês) e o faturamento do Plano de Contas, no lugar da tabela
  auxiliar do Superset. A operação casa pela `loc_ref` (a própria ref) e o nome da loja é o do
  cadastro. Os números são os mesmos, menos o ano anterior (2025) do Comparativo por ano, em que
  a auxiliar duplicava compras de 8 lojas CB como itens Vasto. Só leitura.
- **Aba Tabela Comparativa (01/12/2026)**: o painel juntava todos os itens (o “preço mínimo”
  era a água 330 ml, a média misturava unidades) e o mês do melhor e do pior preço saía vazio.
  Agora (proposta B de `docs/artefatos/tabela-comparativa-propostas.html`): abre em Geral = loja →
  itens com o preço atual (último mês com compra), o minigráfico do mês a mês (Sparkline, cópia
  do dashboard-contas), médio, mínimo e variação; com um item, cada loja com o vs. média da rede.
  Indicadores recolhíveis (subiram/caíram filtram). Handler novo `tabela-comparativa`; Excel. As 9
  abas do painel estão no módulo. A dica dos indicadores que filtram não repete mais o “Clique…”.
- **Aba Gráfico Comparativo (Meses) (01/12/2026)**: o painel somava os preços de todos os itens do
  mês (seguia a quantidade de itens, não o preço) e comparava com o menor preço de qualquer item.
  Agora (proposta B de `docs/artefatos/grafico-meses-propostas.html`): abre em Geral = % pago
  acima do melhor preço da rede, mês a mês; com um item, o preço pago × o menor preço da rede.
  Indicadores recolhíveis, gráfico de linhas (LinhasNoTempo, cópia do dashboard-contas) e tabela
  loja × mês com o item na barra. Handler novo `grafico-meses`; Excel.
- **Exportar só com o ícone em tabela estreita (01/12/2026)**: em todas as abas, quando a tabela
  fica com menos de ~58rem, o botão Exportar mostra só o ícone, para a barra caber numa linha
  (`EXPORTAR_SO_ICONE`; o DataReport não tem prop para isso).
- **Gráfico Comparativo (Lojas) com o modo Geral (01/12/2026)**: o campo do item abre em
  “Geral (todos os itens)” — cada loja abre com os seus itens (preço médio, mínimo, máximo,
  meses e quanto paga acima ou abaixo da média das lojas no mesmo item, com o destaque de fora
  da faixa ±40%), com indicadores próprios; escolhendo um item, a visão por item de antes.
  Excel do Geral.
- **Aba Gráfico Comparativo (Lojas) (01/12/2026)**: por item (o painel tirava uma média só de
  todos os itens e unidades), proposta B de `docs/artefatos/grafico-lojas-propostas.html`:
  indicadores (melhor, pior, média das lojas, faixa ±40%, lojas fora da faixa — filtra a
  tabela), ranking das lojas com a régua na média e a tabela das lojas, com o item escolhido ao
  lado do título dela e a barra da tabela numa linha só. Os totais abrem sozinhos só em monitor
  grande (janela ≥ 1600 px, com 5 linhas cabendo — padrão 10); no notebook, tablet e celular
  começam fechados (botão Totais). Gráfico copiado do
  dashboard-contas (`BarrasRanking` e as peças dele — padrão 16; o SDK não tem gráfico).
  Handler novo `grafico-lojas`; Excel.
- **Aba Análise Marcas (01/12/2026)**: por loja, em árvore (proposta B de
  `docs/artefatos/marcas-propostas.html`): o melhor preço de cada item no período, a marca
  desse preço (todas, no empate; “não informada” para #N/D, 0 ou vazio) e o mês. Item pelo
  nome real do produto. Handler novo `marcas`; Excel.
- **Aba Análise de Consumo (01/12/2026)**: por loja, em árvore (proposta B de
  `docs/artefatos/consumo-propostas.html`): a loja com o faturamento do período e os itens que
  ela consumiu, com a quantidade e o consumo por R$ 1 mi faturado. Itens pelo nome real do
  produto (nas lojas Vasto, a consulta do painel mostrava o nome do catálogo CB), sem as
  linhas de quantidade zero. Handler novo `consumo`; Excel.

- **Lojas Vasto primeiro no comparativo por loja (01/12/2026)**: as 7 colunas Vasto logo
  depois da Marca, depois as CB (os itens Vasto só têm valor nelas); o Excel segue a ordem.
- **Sub-abas Ano/Loja discretas (30/11/2026)**: menores, sem o fundo nas inativas e coladas no
  alto da tabela (antes, uma linha própria acima do conteúdo).
- **Comparativo por ano sem seletor de medida (30/11/2026)**: a tabela mostra Total gasto,
  Preço médio e Quantidade lado a lado, em grupos de colunas (ano anterior, atual e
  variação); o painel de melhor e pior continua ao lado da tabela (numa faixa acima, com a
  área estreita). A sub-aba Loja
  continua com o seletor (uma coluna por operação).
- **Melhor e pior loja e mês (30/11/2026)**: no Plano Comparativo, o painel mostra o menor e
  o maior preço pago no período entre todos os itens das operações escolhidas, com a loja,
  o mês e, abaixo, o item e a unidade — sem escolher item (saiu a lista de itens e o clique
  na linha).
- **Operações em todas as abas (30/11/2026)**: campo **Operações** antes do período (na
  barra completa e na enxuta), com as operações do escopo do usuário (`ctx.operacoes()`,
  handler novo `operacoes`), todas marcadas ao abrir. Seletor derivado do Dashboard de Contas
  (`EscolhaDeOperacoes`: busca, por estado, por região), sem o interruptor de consolidar.
  Os cinco handlers do DW recebem as operações, conferem o escopo (403/422) e filtram a fato
  pelo número da loja e pela marca; o menor preço do gasto a mais continua o da rede
  inteira. Na sub-aba Loja do Comparativo, uma coluna por operação escolhida (saiu o campo
  Lojas). O Excel diz as operações escolhidas. `gia.config.ts` com as 105 operações do
  cadastro e a UF e a região das Empresas.

- **Período no padrão do SDK (30/11/2026)**: o `SeletorDeCompetencia` do SDK, como entregue
  (proposta A de `docs/artefatos/periodo-propostas.html`). Os atalhos com De/Até (proposta C)
  foram testados e desfeitos: o usuário preferiu o padrão do SDK.
- **Barras de rolagem finas (30/11/2026)**: a `ROLAGEM_FINA` do Plano de Adega em toda a tela
  (~4 px, sem as setinhas do Windows), no lugar da barra do navegador; questionamento Q-02 ao
  SDK.
- **Aba Plano Comparativo (30/11/2026)**: sub-aba **Ano** — o período contra o mesmo período
  do ano anterior (só os meses com dado), com a variação, uma medida por vez, e o painel de
  **melhor e pior preço** do item escolhido (corrigido: no Superset comparava todos os itens,
  com a unidade errada e o mês vazio); sub-aba **Loja** — as lojas escolhidas lado a lado, com
  o preço médio pago e o total que a loja pagou (no Superset, os meses sem compra entravam como
  preço zero). Preço negativo do DW conta como sem compra.
- **Tabelas sem subtítulo (30/11/2026)**: nas três abas, a tabela mostra só o título; saem
  “Toda a rede”, o período, “dados até” e as contagens (o período já está na barra de
  filtros).
- **Aba Gasto vs. Faturamento (30/11/2026)**: cada loja, mês a mês, sobre o próprio
  faturamento — **gasto a mais** (pago acima do menor preço da rede, a conta corrigida) ou
  **gasto total** com os itens do plano, num seletor; tabela simples (proposta A de
  `docs/artefatos/gasto-faturamento-propostas.html`) e Excel com os valores e as duas
  porcentagens. A conta do Superset dava ~−0,2% em todas as lojas; agora 01.CB GOIANIA, 01/2026
  = 4,85% (gasto total 21,10%).
- **Barra da tabela do Plano Individual numa linha (30/11/2026)**: a busca fica só no celular,
  nas duas abas (no computador, o filtro das colunas) e, abaixo de ~1120 px de área, o seletor de medida usa
  rótulos curtos (Total, Preço, Qtd.). Cabe numa linha de 1024 a 1920 px.
- **Aba Plano Individual (30/11/2026)**: a rede inteira mês a mês — barra de indicadores
  com o **gasto a mais sobre faturamento** e a % de cada mês, e tabela por categoria com uma
  medida por vez (Total gasto, Preço, Quantidade), um mês por coluna e o Período; Excel com as
  planilhas Mês a mês e Gasto a mais. O gasto a mais foi **corrigido**: a conta do Superset dava
  ~−0,18% todo mês; agora 01/2026 = 5,37% e 01–10/2026 = 6,23% (`docs/gasto-a-mais-correcao.md`).
- **Coluna Marca (30/11/2026)**: cada item diz se é da lista do **CB**, da **Vasto** ou das
  duas (o mesmo produto), pelas lojas que o têm; também no cartão do celular e no Excel.
- **Sem o número do plano na tela (30/11/2026)**: itens e categorias só pelo nome (“MIX 26-50”,
  “CAMARÃO”), na ordem do plano; o número fica no Excel, na coluna **Nº no plano**.
- As 9 abas do painel no trilho de `Tabs` do SDK, abaixo dos filtros, dentro da `ScrollTrack`
  do SDK: setas no lugar da barra de rolagem do navegador (proposta C de
  `docs/artefatos/abas-propostas.html`, 30/11/2026); só o **Plano
  Consolidado** com conteúdo (as outras, “em breve”).
- **Plano Consolidado**: período por intervalo de meses; árvore por categoria no
  `DataReport` (proposta A de `docs/artefatos/categorias-propostas.html`) com o total gasto
  e o número de itens da categoria, presa no topo ao rolar; Abrir/Fechar todas; ordenação
  dentro da categoria; busca; Excel.
- Diferenças em relação à query do Superset: um item por número + descrição (as lojas Vasto
  não se misturam com as CB); loja **e mês** do melhor e do pior preço; a query corrigida
  para o Postgres (`ELEMENT_AT` do Trino) em `docs/dados/`.
- Preço médio (média simples) e total gasto (média com zeros × quantidade) iguais ao
  Superset, por decisão do usuário.
