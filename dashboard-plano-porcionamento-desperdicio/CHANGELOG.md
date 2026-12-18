# Changelog — Dashboards de Porcionamento e Desperdícios (`dashboard-plano-porcionamento-desperdicio`)

## 0.1.1 — em desenvolvimento

As quatro primeiras mudanças vêm da devolutiva do time do Portal GIA de 18/12/2026: dois itens bloqueantes e dois
que não bloqueiam (a loja pela operação e o nome da loja).

- **Sem a chave `.ler-rede` e sem a visão da rede**: a tela e os seis handlers mostram só as lojas do acesso da
  pessoa, também no escopo total. Cada loja do pedido passa por `ctx.requireOperacoes(refs)`; antes, com o
  escopo total ou a `.ler-rede`, qualquer número entrava sem conferência. Saiu também a leitura ampla do
  pacote. A visão da rede volta quando o time liberar o novo padrão das chaves de rede.
- **Só as lojas do portal**: a lista trazia todo número que existisse no DW, e a loja sem cadastro aparecia com
  o código (`49 CONC`). Agora o código do plano no DW (`loc_ref`) tem de ser o `operacao_ref` de uma operação do
  acesso, e as consultas filtram por ele, e não pelo número.
- **A loja casa pela operação, nunca só pelo número**: o número do `loc_ref` se repete entre as redes do portal, e
  um plano da `01 cj loja` somaria na loja 01 do Coco Bambu. Agora o plano entra pela operação do `loc_ref` inteiro
  e soma na **Empresa** dela, e a chave da loja na tela e nos seis handlers é o id da Empresa. CB e Vasto da mesma
  loja continuam somando juntas, porque são operações da mesma Empresa. Loja do acesso sem plano no DW responde
  vazio, e não mais 403.
- **O nome da loja vem do servidor**: o handler `lojas` devolve nome, região e estado da Empresa de cada operação
  do acesso. Saiu da tela o `useCadastroDaRede`, que buscava a RPC `empresas_da_rede` (as Empresas de todas as
  redes que a chave alcança) e casava o nome pelo número.
- **SDK `@gia-cb/*` 0.1.0-alpha.78** (era alpha.77), pelo `requireOperacoes`.
- Para quem tem acesso às lojas, nenhum total muda: as 96 lojas com plano no DW têm operação no portal.

## 0.1.0 — 11/12/2026

Primeira versão: migração do painel **Plano de Porcionamento e Desperdícios** do Superset.

- **Visão geral no modelo dos dashboards de plano** (Contas, Preço, Manutenção; pedido do usuário
  em 14/12/2026, proposta A de `docs/artefatos/visao-geral-propostas.html`): depois de consultar,
  os quatro números do plano com a variação contra o ano anterior ou o período anterior (mesma
  loja, mesmo mês) e os cartões de Evolução, Composição e Desempenho das lojas. As tabelas viraram
  gráficos: cada cartão abre em tela cheia com a tabela completa embaixo. Novo handler
  `visao-geral`. A barra de abas de baixo saiu.
- **No celular, as abas num seletor** (16/12/2026, pedido do usuário): Visão geral, Comparativos, Por índice e
  Validações saem da faixa que rolava para o lado. No computador, as abas continuam.
- **No celular, as opções das tabelas só com o ícone** (16/12/2026, pedido do usuário; padrão 27): Abrir
  todas, os Ajustes da Por índice e o baixar em Excel dos gráficos ficam do tamanho dos outros ícones da
  barra, numa linha só. A ajuda diz o que cada ícone faz. O computador não muda.
- **No celular, cartões no lugar das tabelas** (16/12/2026, pedido do usuário): a Comparativos, as
  tabelas da tela cheia dos cartões e as listas de Desperdício por conta e por loja. Na Comparativos, cada
  linha do plano mostra as três referências e as lojas de maior Ganho R$ primeiro. Nas visões por mês ou
  loja, um seletor escolhe o mês ou a loja. O computador e o Excel não mudam. Sem mudança nos handlers.
- **Os cartões da Visão geral surgem conforme a tela rola** (16/12/2026, pedido do usuário, como no
  Dashboard de Contas): o cartão aparece e o gráfico se desenha quando a rolagem chega nele. O gráfico
  só é montado perto da tela, e a Visão geral deixa de desenhar tudo ao abrir. Sem mudança nos handlers.
- **Tela baixa: toda tabela mostra pelo menos 4 linhas** (15/12/2026, pedido do usuário; padrão 26): o
  que passar da tela rola no corpo do módulo, ou na tela cheia do cartão. Antes a tabela encolhia até
  sobrar só o cabeçalho, sem como rolar.
- **Topo das tabelas mais enxuto** (15/12/2026, pedido do usuário): saíram o período, as lojas e as
  contagens que a barra de filtros e o rodapé já mostram. Ficou só o que não está em outro lugar. O
  Excel continua com o período e as lojas.
- **Baixar os dados em Excel também no gráfico da aba Por índice** (15/12/2026).
- **Baixar os dados em Excel em cada cartão da Visão geral** (15/12/2026, pedido do usuário, como no
  Dashboard de Contas): os números do gráfico, com todas as linhas e o recorte escolhido no cartão, e a
  imagem do desenho quando ele existe. Vale a `.ler`. O Exportar das tabelas não muda. Sem mudança nos
  handlers.
- **Kg liberado, mês a mês: coluna dividida** (15/12/2026, proposta B de
  `docs/artefatos/kg-liberado-mes-a-mes-propostas.html`): no lugar das colunas lado a lado, uma
  coluna por mês com as lojas que têm plano também no mês da comparação embaixo e as que não tinham
  em cima, um risco no que as mesmas lojas liberaram na comparação, o total e a variação delas
  escritos em cada mês. O mês em andamento aparece como parcial. Sem mudança nos handlers.
- **Rendimento por item: a divisão do liberado** (15/12/2026, proposta A de
  `docs/artefatos/rendimento-por-item-propostas.html`): no lugar da barra que parava no
  Aproveitamento Global, uma faixa com todo o liberado, com a **perda** em cinza, e o peso de
  Nobre, Secundário, Subproduto e Perda escrito em colunas, em t, kg ou g conforme o tamanho (no celular,
  embaixo da faixa). Nada depende mais do mouse. Na tela cheia do computador a lista rola por dentro e a
  tabela completa continua à vista. Corrigido o texto “t liberados”, que sumia no tema escuro. Sem
  mudança nos handlers.
- **Aproveitamento real por loja: as piores e as melhores** (15/12/2026, proposta B de
  `docs/artefatos/aproveitamento-por-loja-propostas.html`): no lugar do ranking em barras, as cinco
  lojas mais abaixo e as cinco mais acima das lojas escolhidas juntas, cada uma com a linha dos
  meses; todas na tela cheia. Vale também para um item só. A loja com menos de 10% do Kg liberado
  médio e a com aproveitamento de 0% ou acima de 100% saem da comparação, com aviso no cartão. O
  handler `visao-geral` passa a mandar, por loja e item, o liberado e o real de cada mês.
- **Preço real do Kg por loja contra o esperado** (15/12/2026, proposta A de
  `docs/artefatos/preco-real-por-loja-propostas.html`): no lugar do ranking em barras, cada loja
  contra o preço das lojas escolhidas nos mesmos itens que ela porcionou, da mais cara para a mais
  barata. Não entram os preços de compra fora da curva (regra da Validações); ficam fora do
  gráfico, e no fim da tabela com o motivo, as lojas com menos de 10% do Kg médio, com
  aproveitamento fora de 0–100% ou sem preço. A tabela ganhou Esperado, Diferença e No gráfico. O
  handler `visao-geral` passa a mandar, por loja e item, as somas sem os preços fora da curva.
- **Aproveitamento, mês a mês: número com linha** (15/12/2026, proposta B de
  `docs/artefatos/aproveitamento-mes-a-mes-propostas.html`): no lugar das duas linhas numa escala do
  0%, o percentual do período em destaque, a diferença em pontos contra a comparação (nas mesmas
  lojas), o melhor e o pior mês, e a linha dos meses numa escala perto dos valores, escrita na
  legenda. O mês em andamento sai com o ponto vazado. Na tela cheia, o percentual aparece escrito em
  cada mês. Sem mudança nos handlers.
- **Tabelas da tela cheia: a conta abre e fecha** (15/12/2026, pedido do usuário): cada conta do plano
  é uma linha com os itens dentro, com a soma deles (no desperdício, só o valor), no lugar das duas
  colunas Conta e Item. Botão Abrir todas / Fechar todas; a busca abre sozinha. O Excel não muda. Sem
  mudança nos handlers.
- **Desperdício mês a mês: coluna dividida** (15/12/2026, proposta B de
  `docs/artefatos/desperdicio-mes-a-mes-propostas.html`): no lugar das colunas lado a lado, uma
  coluna por mês com as lojas em mês normal embaixo e, listradas em cima, as lojas com o mês fora da
  curva (a regra da Validações), o total em R$ mil e a variação escritos. A variação é das mesmas
  lojas, sem os meses fora da curva dos dois lados. O `ColunaDividida` passou a servir aos dois
  planos. Sem mudança nos handlers; a seta do topo continua com todos os lançamentos.
- **Desperdício por conta: lista com tendência** (15/12/2026, proposta A de
  `docs/artefatos/desperdicio-por-conta-propostas.html`): no lugar da barra de categorias e do
  ranking em duas páginas, todas as contas numa lista, com a linha dos meses, o valor, a parte do
  total e a variação nas mesmas lojas, sem os meses fora da curva. A categoria continua na tabela da
  tela cheia. O handler `visao-geral` passa a mandar o valor de cada conta por loja e mês.
- **Desperdício por loja: duas listas** (15/12/2026, proposta A de
  `docs/artefatos/desperdicio-por-loja-propostas.html`): no lugar do ranking em barras, quem mais
  desperdiça num mês normal (a linha dos meses, o valor por mês, quantas vezes a média e a variação) e,
  ao lado, os meses fora da curva a conferir. Um lançamento errado não põe mais a loja no topo. O
  seletor Por mês / No período saiu; o total de cada loja está na tabela da tela cheia. Sem mudança
  nos handlers.
- **Ano a ano: o que mudou, por conta ou por loja** (15/12/2026, variante D+E de
  `docs/artefatos/desperdicio-ano-a-ano-variantes.html`): no lugar das barras com o total de cada
  ano, os dois totais com a variação e, pelo botão **Contas | Lojas**, quanto cada conta ou loja
  subiu ou caiu, com a barra para a direita (mais) ou para a esquerda (menos). São as mesmas lojas
  nos mesmos meses, sem os meses fora da curva. Compara sempre com o ano anterior, também com o
  Comparar com em Período anterior. No handler `visao-geral`, o valor de cada conta por loja e mês
  passa a trazer também o ano anterior, e o total de cada ano saiu.
- **Mês fora da curva em período curto** (16/12/2026, decisão do usuário): com menos de 4 meses, a
  mediana da loja usa os meses do período e da comparação juntos, e um lançamento errado não entra mais
  na conta. Vale nos cartões Desperdício mês a mês, por conta, por loja e Ano a ano (jan–mar/2026 contra
  2025: de −75,5% para −17,7%). Sem mudança nos handlers nem na aba Validações.
- **A variação ignora o mês em andamento** (15/12/2026, decisão do usuário): as setas dos números do
  topo, nos dois planos, e a do cartão Aproveitamento, mês a mês comparam só os meses já terminados
  com os correspondentes a eles; contra um mês inteiro, o mês corrente parecia uma queda. Os números
  continuam com ele, e a linha do Desempenho geral diz qual mês ficou fora. O handler `visao-geral`
  passa a mandar também os itens com perda só dos meses terminados.
- **Aba Comparativos** (14/12/2026, proposta A de `docs/artefatos/comparativos-propostas.html`):
  o plano em árvore e uma coluna por loja, região ou estado, contra a média, a melhor ou a pior
  loja da seleção — Kg liberado, aproveitamento real, Δ e Ganho R$ em compra no porcionamento; R$,
  R$ por mês, Δ e Ganho R$ em desperdícios —, com o resumo das colunas em cartões e Exportar.
  Aproveitamento fora de 0–100%, e loja que liberou menos de 10% do Kg médio por loja na linha,
  ficam fora do Melhor e do Pior; o Melhor do desperdício só conta a
  loja com perda na linha em ao menos metade dos meses dela. Novo handler `comparativos`; o
  handler `lojas` passa a mandar o estado da loja.
- **Aba Por índice** (14/12/2026, proposta A de `docs/artefatos/por-indice-propostas.html`): o
  ranking das lojas, regiões ou estados em cada índice — sete no porcionamento (aproveitamentos,
  rendimentos, preço real do Kg e Kg liberado), o R$ por mês no total e em cada conta em
  desperdícios —, com a média das linhas fixa, o gráfico do índice que ordena, Mostrar valor ou
  Δ média e Exportar. Abre com os piores primeiro; a loja com menos de 10% do Kg liberado médio
  vai para o fim, sem cor. Usa a consulta dos Comparativos (sem handler novo).
- **Aba Validações** (14/12/2026, proposta E de `docs/artefatos/validacoes-propostas.html`): o
  que não fecha nos próprios planos. **Lançamentos**: uma linha por mês e loja, uma coluna por
  regra e os casos ao clicar — somas de Kg, aproveitado maior que o liberado, liberado sem
  aproveitamento, sem preço, preço fora da curva e mês sem plano no porcionamento; mês fora da
  curva e mês sem plano em desperdícios. **Cadastro**: os itens de desperdício sem custo (entram
  com R$ 0) ou com o custo do plano longe do cadastro, e os itens do porcionamento com problema de
  preço. Novo handler `validacoes`.
- **Dois planos, oito visões** (estrutura A): o plano (Porcionamento | Desperdícios) na barra de
  filtros e as quatro visões de cada um, hoje nas telas cheias dos cartões da Visão geral. Porcionamento: Plano
  Consolidado, Plano Individual (todos os atributos, mês a mês), Plano Comparativo (todos os atributos,
  loja a loja) e BD Porcionamento. Desperdícios: Plano Consolidado (menor, média e maior
  perda), Plano Individual, Comparativo Anos e Comparativo Lojas.
- **Filtros**: lojas (várias, por região) e **período** — um mês, ou de um mês até outro
  (`SeletorDeCompetencia` do SDK; pedido do usuário em 11/12/2026, no lugar do ano). A tela abre
  com as lojas do acesso e de janeiro até o mês atual, como os outros dashboards de plano; o
  Comparativo Anos mostra os mesmos meses do período em cada ano; trocar o plano ou a aba não pede nova consulta.
- **Contas corrigidas** em relação ao Superset (R1, R2, R6, R7, R8 do `docs/conceito.md`): % pela
  soma dos Kg ÷ liberado, Preço de Compra e Preço Real no lugar da coluna “R$”, valor do
  desperdício em todas as categorias, perdas no período e nas lojas da consulta.
- **Tabelas no formato do Superset** (pedido do usuário em 14/12/2026, para comparar os dados com o painel): uma
  linha por item, dentro da conta, que abre e fecha; no Consolidado, os
  blocos % · Kg · R$; no Individual, todos os atributos de cada mês (sem o seletor de Medida); no
  Comparativo, todos os atributos de cada loja, com o nome inteiro dela; no BD, Loja, Mês, Conta, Item, Atributo, %, Kg, Liberado e
  os dois preços. Os números seguem R1 e R2.
- Tabela sobre o `DataReport`, com dica em cada título de coluna
  (padrão 25), Exportar em Excel pela permissão `.ler` (padrão 20) e `.ler-rede` para a rede
  inteira (padrão 24, pelo `hasPermission` — Q-03 do `acompanhamento-consumo`).
- Fonte: os schemas de origem dos planos no DW, `plano_porcionamento` e `plano_desperdicio`
  (`planos` na versão final, `resumo` e `indices`), pelo `GIA_SERVER_DATABASE_URL` (pedido do
  usuário em 14/12/2026, no lugar das tabelas do Superset `planos_superset.fato_*_mat`). Loja
  pelo número do código da operação (CB e Vasto juntas); nome e região do cadastro de Empresas.
  Custo do desperdício pelo cadastro do item. Só leitura.
- **SDK `@gia-cb/*` 0.1.0-alpha.77** (fixada; subida da alpha.74 em 15/12/2026). As novidades são
  acréscimos: nome do anexo pelo tipo real (o módulo não usa anexos), o portal com mais de uma rede
  (Coco Bambu e Cajú Limão) e o componente `Indicador`. O que mudou no módulo:
  - os seis handlers consideram só as Empresas do grupo Coco Bambu (`organizacao` `GCB`). A loja é
    casada pelo número do nome, e uma Empresa de outra rede com o mesmo número abriria a loja do
    Coco Bambu. No portal de hoje nada muda para quem usa;
  - o `CartaoKpi` da Visão geral fica: o `Indicador` do SDK não tem o minigráfico nem a variação em
    pontos percentuais;
  - continuam os contornos do canto da barra de rolagem, do `Checkbox` e da `.ler-rede` por
    Empresa, que a alpha.77 não resolve.
