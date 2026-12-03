import type { ModuleFaq } from '@gia-cb/sdk/modules'

export const faq: ModuleFaq = {
  summary:
    'O **Plano de Preço** mostra os preços de compra dos itens do plano (camarão, peixes, carnes, hortifrúti, laticínios, secos e bebidas) nas **operações do seu acesso**: todas as abas valem para as operações escolhidas na barra de filtros. A **Visão geral** resume o período: o pago, o gasto a mais sobre o melhor preço da rede, a evolução mês a mês, as categorias, os itens e as lojas. A aba **Plano Consolidado** traz, para cada item e no período escolhido, o **melhor** e o **pior preço** com a loja e o mês, o **preço médio**, a **quantidade** e o **total gasto**, agrupados por categoria. É só consulta: nada é gravado.',
  sections: [
    {
      id: 'primeiros-passos',
      title: 'Primeiros passos',
      content: `
## Consultando o Plano Consolidado

1. Confira as **Operações**: o campo abre com **todas as operações do seu acesso**
   marcadas (veja abaixo como escolher outras).
2. Escolha o **Período**: o mês inicial, a palavra **até** e o mês final. O botão de
   calendário à esquerda troca entre **um mês só** e **um período** (de um mês até outro).
3. Clique em **Pesquisar**.

A tela abre de **janeiro do ano corrente até o mês corrente**. Nada é consultado antes do
**Pesquisar**. Depois da pesquisa, a barra de filtros fica numa linha só, para sobrar
espaço para a tabela; para pesquisar outro período ou outras operações, troque e clique em
**Pesquisar** de novo.

## Escolhendo as operações

O campo **Operações**, o primeiro da barra (antes do período), vale para **todas as abas**. Ele lista as
operações do **seu acesso** e abre com todas marcadas.

- Clique no campo para abrir a lista. **Selecionar todas** marca ou desmarca todas de uma vez
  (a loja de teste da tecnologia não entra no “todas”).
- **Buscar**: pelo nome, pelo código, pelo estado ou pela região.
- **Por estado** e **Por região** agrupam as operações: a caixa do grupo marca todas as
  operações dele, e o “3 de 12” mostra quando o grupo está só em parte.
- A escolha vale no próximo **Pesquisar**. Sem nenhuma operação marcada, a pesquisa não é
  feita.

O botão do campo resume a escolha: **Todas as operações**, o nome da operação, a região ou o
estado inteiro (ex.: **SPC · 20 operações**) ou a quantidade.
      `,
    },
    {
      id: 'abas',
      title: 'As abas',
      content: `
## Abas abaixo dos filtros

O trilho de abas fica logo abaixo da barra de filtros: **Visão geral** (a tela abre nela),
**Plano Consolidado**, Plano Individual, Gasto vs. Faturamento, Plano Comparativo, Análise de Consumo, Análise Marcas,
Gráfico Comparativo (Lojas), Gráfico Comparativo (Meses) e Tabela Comparativa. Quando as
abas não cabem, as **setas** ‹ › nas pontas do trilho mostram as outras; ao abrir uma aba,
o trilho rola até ela. No celular, arraste o trilho com o dedo.

      `,
    },
    {
      id: 'visao-geral',
      title: 'A aba Visão geral',
      content: `
## O desempenho do período em uma tela

A **Visão geral** é a primeira aba e a tela abre nela. Ela junta as operações escolhidas e
mostra, de cima para baixo: os números do período, a evolução mês a mês, a composição do gasto,
o preço de cada item nas lojas, o desempenho de cada loja, o consumo e, quando houver, os preços
fora do padrão. A aba rola; os gráficos ficam parados.

## Expandir um cartão: o gráfico e a tabela completa

Cada cartão de gráfico tem, no canto direito, o botão **Expandir** (aparece ao passar o mouse no
cartão; no celular, fica sempre à vista). Ele abre o cartão em **tela cheia**: o gráfico no alto e,
embaixo, a **tabela completa** com os números, com busca, filtros por coluna, ordenação (clique no
cabeçalho), calculadora e **Exportar** (baixa em Excel só as linhas que a tabela mostra, com a busca
e os filtros). O botão do canto ou a tecla **Esc** fecham a tela cheia. O que cada cartão mostra
expandido:

- **Pago × melhor preço** e **Acima do melhor preço**: o **mês a mês** — lojas, pago, pelo melhor
  preço, gasto a mais, % acima, faturamento, gasto a mais ÷ faturamento e o % acima do mesmo mês
  da comparação;
- **Gasto por categoria**: **todos os itens**, da categoria que mais pagou para a que menos pagou;
- **Itens com mais gasto a mais**: **todos os itens**, do maior gasto a mais para o menor, com
  quantidade, unidade, preço médio, **menor** e **maior preço** lançados nas lojas escolhidas,
  categoria, quantas lojas compraram e quantos preços fora do padrão;
- **Gasto a mais ÷ faturamento**: **todas as lojas** (ou regiões), com pago, gasto a mais, % acima,
  faturamento e a porcentagem;
- **Preço do item nas lojas** e **Consumo**: as lojas do item escolhido (em **Todos os itens**, cada
  loja em cada item);
- **Preços fora do padrão, por loja**: a lista dos preços fora do padrão.

No celular, a tela cheia rola inteira e cada linha da tabela vira um cartão (toque em **Ver mais**
para os outros campos).

## Os quatro números

- **Pago no período**: a soma de **preço × quantidade** de tudo o que as lojas compraram.
- **Gasto a mais**: o que se pagou acima do **menor preço da rede**. Para cada item e mês, o
  preço que a loja pagou menos o menor preço pago pelo mesmo produto na rede, vezes a quantidade.
  O menor preço é sempre o da **rede inteira**, mesmo com poucas operações escolhidas.
- **Acima do melhor preço**: pago ÷ o que as mesmas compras custariam pelo menor preço da rede,
  menos 1. Ex.: 53,9% = pagou-se R$ 1,54 para cada R$ 1,00 que custaria pelo melhor preço.
- **Gasto a mais ÷ faturamento**: o gasto a mais dividido pelo faturamento das lojas, contando só
  os meses em que a loja tem faturamento.

## Comparar com

Ao lado do título, **Comparar com** escolhe contra o que a variação é feita:

- **Ano anterior**: os mesmos meses do ano anterior (ex.: jan a nov/2026 contra jan a nov/2025);
- **Período anterior**: o mesmo número de meses logo antes do período (ex.: jan a nov/2026
  contra fev a dez/2025).

Só entram os meses do período que **já têm plano**. A variação compara **as mesmas lojas** nos
dois períodos: loja com plano só no período atual fica fora da variação (a linha do título diz
quantas) e continua nos números do período. Seta para cima em vermelho = piorou (pagou mais);
para baixo em verde = melhorou. Os percentuais variam em **pontos** (p.p.).

## Preços fora do padrão

O aviso laranja **“preços fora do padrão”** conta os preços lançados **abaixo de 40% da mediana**
do mesmo item no mesmo mês, na rede — em geral o preço de outra unidade (ex.: o preço do **kg**
num item comprado por **balde**). Esses preços **entram nas contas como foram lançados**: como um
deles pode virar o “menor preço da rede”, eles aumentam o gasto a mais. Corrija no plano da loja.

O último cartão da aba, **Preços fora do padrão, por loja**, ordena as lojas por quantos preços
fora do padrão lançaram. Clicar no aviso laranja abre esse cartão **expandido**: o gráfico no alto
e a lista embaixo — item, loja, mês, o preço lançado, a mediana da rede, quanto o preço é da
mediana, a quantidade e a unidade. Busque a loja ou o item e use **Exportar** para mandar a lista
a quem corrige. Sem nenhum preço fora do padrão no período, o aviso e o cartão não aparecem.

## Evolução

- **Pago × melhor preço da rede**: o que as lojas pagaram em cada mês (azul) e quanto as mesmas
  compras custariam pelo menor preço da rede (verde). A diferença entre as duas é o gasto a mais.
- **Acima do melhor preço, mês a mês**: a porcentagem de cada mês; a linha tracejada é o mesmo mês
  da comparação.

Um mês com poucos planos lançados (ex.: o mês corrente) aparece baixo: passe o mouse para ver
quantas lojas entraram.

## Composição

- **Gasto por categoria**: o pago de cada categoria, a parte dela no total e o gasto a mais.
- **Itens com mais gasto a mais**: o ranking dos itens — onde negociar primeiro. O **⚠** marca o
  item que tem preço fora do padrão no período; passe o mouse na barra para ver o pago, quanto ficou
  acima do melhor preço e quantos preços fora do padrão. As setas embaixo mostram os outros itens.

## Preço do item nas lojas

Escolha o item no seletor do cartão (abre no item com mais gasto a mais; dá para buscar pelo nome).
O gráfico ordena as lojas pelo **preço médio pago** no período — o pago dividido pela quantidade —
e a linha tracejada é o preço médio das operações escolhidas juntas. Embaixo do título aparecem o
**melhor** e o **pior preço** lançados no período, com a loja e o mês. Passe o mouse na barra para
ver a quantidade, o pago e o gasto a mais da loja.

Expandido, a tabela traz cada loja no item: preço médio, gasto a mais, quanto ficou acima do
melhor preço, pago, quantidade, unidade, menor e maior preço lançados e em quantos meses comprou.

Em **Todos os itens** (a primeira opção do seletor), o gráfico ordena as lojas pelo **gasto a mais**
somado de todos os itens, e a tabela expandida traz **cada loja em cada item** — busque a loja para
ver tudo o que ela comprou no período, ou o item para comparar as lojas. O gasto a mais é sempre
contra o **menor preço da rede no mês**, a mesma conta dos números do alto.

## Desempenho das lojas

O botão **Lojas / Regiões** escolhe o que aparece. O gráfico ordena pelo **gasto a mais ÷
faturamento** da loja, com a régua das operações escolhidas juntas; a tabela traz o pago, o gasto a
mais, quanto ficou acima do melhor preço, o faturamento e a porcentagem — ela fica no cartão
expandido (botão **Expandir**). Loja que **compra para outras** aparece com porcentagem bem alta (o gasto é dela, o
faturamento das outras lojas não).

## Consumo

Quanto cada loja **consumiu** de um item para cada **R$ 1 milhão faturado** no período: a
quantidade dividida pelo faturamento da loja, vezes 1 milhão. Assim dá para comparar lojas de
tamanhos diferentes. Escolha o item no seletor do cartão (abre no item com mais gasto a mais;
dá para buscar pelo nome); a linha tracejada é o consumo das operações escolhidas juntas (a
soma das quantidades dividida pela soma dos faturamentos). Passe o mouse na barra para ver a
quantidade e o faturamento da loja.

Expandido, a tabela traz cada loja no item: o consumo por R$ 1 mi, a quantidade, a unidade e o
faturamento. Em **Todos os itens** não há gráfico (somar kg com litros e unidades não faz
sentido): a tabela expandida traz **cada loja em cada item**. Loja **sem faturamento** no período
fica com o consumo vazio e fora do gráfico.

## Exportar e atualizar

**Exportar**, no alto da aba, baixa um Excel com cinco planilhas: **Mês a mês** (com a comparação),
**Categorias**, **Itens**, **Lojas** e **Preços fora do padrão**. O botão de **atualizar** busca os
mesmos dados de novo.

## No celular

Os quatro números ficam um embaixo do outro, os gráficos ocupam a largura toda e cada loja vira um
cartão com o gasto a mais e a porcentagem (toque em **Ver mais** para os outros campos).
      `,
    },
    {
      id: 'tabela',
      title: 'A tabela do Plano Consolidado',
      content: `
## Uma linha por item, agrupada por categoria

A tabela é uma **árvore**: cada **categoria** (ex.: **CAMARÃO**) é uma linha com o
número de itens e o **total gasto** da categoria (a soma do total gasto dos itens). Logo
abaixo dela, os itens.

- **Abrir e fechar**: clique na linha da categoria (ou na seta ao lado do nome). Os botões
  **Abrir todas** e **Fechar todas**, na barra da tabela, abrem ou fecham todas de uma vez.
  Com todas fechadas, a tabela vira um resumo do gasto por categoria.
- **Ao rolar**, a linha da categoria fica **presa no topo**, para você saber de que
  categoria são os itens na tela.
- **Ordenar**: clique no cabeçalho de uma coluna. A ordem vale **dentro de cada categoria**
  (as categorias ficam na ordem delas).
- **Achar um item**: no computador, use o **filtro das colunas** (o funil, na barra da tabela)
  na coluna Item. No celular, a barra da tabela tem o campo de **busca**, que acha o item ou a
  categoria pelo nome; a categoria continua à vista quando um item dela aparece.

## As colunas

- **Item**: o nome do item no plano (ex.: **MIX 26-50**). Os itens seguem a ordem do plano;
  o número do item no plano não aparece na tela, só no Excel (coluna **Nº no plano**).
- **Marca**: de que lista de compras é o item — **CB** (Coco Bambu), **Vasto**, ou **CB e
  Vasto** quando o mesmo produto está nas duas listas (veja “Itens das lojas Vasto”).
- **Melhor preço**: o **menor** preço pago pelo item no período, entre as operações escolhidas e
  meses. Preço zero (a loja não comprou) não conta.
- **Loja do melhor preço**: a loja e o **mês** desse preço (ex.: **73.PLUS CE · 03/2026**).
  Se duas lojas empatam, vale a primeira em ordem alfabética; na mesma loja, o primeiro
  mês.
- **Pior preço** e **Loja do pior preço**: o **maior** preço, do mesmo jeito.
- **Preço médio**: a **média simples** dos preços do item em cada loja e mês (sem os
  zeros). Cada loja e mês pesa igual, comprando 10 kg ou 5.000 kg.
- **Quantidade**: a soma das quantidades compradas no período, na unidade do item (kg, un,
  L…).
- **Total gasto**: o **preço médio contando os zeros** (as lojas e meses sem compra) vezes
  a **quantidade**. Não é a soma do que cada loja pagou.

Item sem nenhuma compra no período aparece com os preços em branco, quantidade 0 e total
R$ 0,00.
      `,
    },
    {
      id: 'plano-individual',
      title: 'A aba Plano Individual',
      content: `
## As operações escolhidas, mês a mês

A aba **Plano Individual** mostra as **operações escolhidas** somadas, mês a mês, no período
da barra de filtros. Os itens são os mesmos do Plano Consolidado: um produto por
linha, com a **Marca**, agrupados por categoria (as categorias abrem e fecham e ficam presas
no topo ao rolar).

## Uma medida por vez

Na barra da tabela, escolha o que ela mostra:

- **Total gasto**: preço do mês × quantidade do mês. Na linha da categoria, a soma dos itens.
- **Preço**: a média dos preços pagos pelas lojas que compraram o item no mês (cada loja
  pesa igual; as lojas que não compraram não entram).
- **Quantidade**: a soma do que as lojas compraram no mês, na unidade do item.

Cada mês é uma coluna; a última, **Período**, resume o item no período: a soma do total
gasto e da quantidade dos meses, e a média dos preços pagos.

Para achar um item no computador, use o **filtro das colunas** (o funil, na barra da tabela)
na coluna Item. No celular, a barra da tabela tem o campo de **busca**.

O total gasto desta aba usa a média só das lojas que compraram. O do Plano Consolidado usa a
média contando também as lojas que não compraram (preço zero) — por isso os dois não batem.

## Gasto a mais sobre faturamento

A barra de indicadores, acima da tabela, mostra **quanto as operações escolhidas pagaram a
mais** por não comprar pelo menor preço da rede. O **menor preço** é sempre o da **rede
inteira**, mesmo com só algumas operações escolhidas — assim a referência não muda com a
escolha:

- **Gasto a mais sobre faturamento**: o que foi pago a mais no período ÷ o faturamento das
  operações escolhidas no período.
- **Pago acima do menor preço**: para cada item e mês, quanto cada loja pagou acima da loja
  que comprou mais barato o mesmo produto, vezes a quantidade, somando tudo.
- **Faturamento das lojas**: o faturamento das operações escolhidas no período.
- **Mês com mais gasto a mais**: o mês de maior porcentagem.

Logo abaixo, a porcentagem de cada mês. Exemplo: se uma loja pagou R$ 60,00 o kg do camarão e
a loja que comprou mais barato pagou R$ 40,00, cada kg custou R$ 20,00 a mais.

O botão **Totais** mostra ou esconde os indicadores. Eles ficam abertos enquanto a tabela
ainda mostra umas 5 linhas; com a janela baixa, fecham sozinhos (o botão abre de novo). No
celular, começam fechados.

## Exportar

O Excel desta aba tem duas planilhas: **Mês a mês** (uma linha por item e mês, com o preço,
a quantidade e o total gasto, para filtrar ou montar tabela dinâmica) e **Gasto a mais** (cada
mês e o período).
      `,
    },
    {
      id: 'gasto-faturamento',
      title: 'A aba Gasto vs. Faturamento',
      content: `
## Cada loja sobre o próprio faturamento

Uma linha por loja, um mês por coluna e o **Período** no fim. O seletor na barra da tabela
escolhe o que as porcentagens mostram:

- **Gasto a mais**: o que a loja pagou acima do **menor preço da rede** (para cada item e mês,
  o preço que ela pagou menos o menor preço pago pelo mesmo produto, vezes a quantidade),
  dividido pelo **faturamento da loja** no mês.
- **Gasto total**: tudo o que a loja gastou com os itens do plano de preço (preço ×
  quantidade), dividido pelo faturamento da loja.

O **Período** soma os meses com faturamento: o total do período dividido pelo faturamento do
período. Mês sem faturamento no DW fica com **—**.

## Números muito altos

Algumas lojas aparecem com porcentagens bem acima das outras — por exemplo, uma loja que
**compra para outras** (o gasto é dela, o faturamento das outras lojas não) ou um mês com o
**faturamento incompleto** no DW. A tela mostra o número como sai da conta; confira com a loja
antes de concluir.

## Exportar

O Excel traz, para cada loja e mês (e o período), o **pago a mais**, o **gasto total**, o
**faturamento** e as duas porcentagens.
      `,
    },
    {
      id: 'plano-comparativo',
      title: 'A aba Plano Comparativo',
      content: `
## Sub-aba Ano: o período contra o mesmo período do ano anterior

Para cada item, o período da barra de filtros ao lado do **mesmo período do ano anterior**, e
a **variação**. Os dois períodos usam só os meses que já têm dado: com o período de janeiro a
novembro e dado até outubro, compara-se janeiro a outubro com janeiro a outubro do ano
anterior.

A tabela mostra as três medidas lado a lado, cada uma com o **ano anterior**, o **atual** e a
**variação** (**Var.**):

- **Total gasto**: a mesma conta do Plano Consolidado. Na linha da categoria, a soma dos itens.
- **Preço médio**: o preço médio **pago** — a média dos preços das lojas que compraram.
- **Quantidade**: a quantidade comprada, na unidade do item.

O cabeçalho mostra o ano de cada período (ex.: **2025** e **2026**); os meses comparados estão
no painel de melhor e pior. Em telas menores, role a tabela para o lado para ver as outras
medidas (a coluna Item fica fixa). No celular, cada item mostra as três medidas como
**anterior → atual** e a variação.

Na variação do preço, a seta para cima fica em alerta (ficou mais caro) e a seta para baixo,
em verde.

## Melhor e pior loja e mês

O painel ao lado da tabela mostra o **menor** e o **maior** preço pago no período entre **todos os
itens** das operações escolhidas, com a **loja** e o **mês** em que aconteceram. Embaixo de
cada cartão, o item e a unidade do preço (ex.: **VINHO BRANCO (COZINHA) · preço por L**) —
os itens têm unidades diferentes, então confira de que item é o preço. Para ver o melhor e o
pior preço de um item só, use o **Plano Consolidado**. Em telas menores, o painel fica acima da tabela.

## Sub-aba Loja: operações lado a lado

Cada **operação escolhida** no campo **Operações**, na barra de filtros, vira uma coluna (as
que não compraram nada no período não aparecem). As lojas **Vasto** vêm primeiro, logo depois
da Marca, e depois as CB: os itens Vasto só têm valor nas lojas Vasto. Para comparar só algumas, escolha-as no
campo e clique em **Pesquisar**. A medida é a mesma da sub-aba Ano: **Total** (o que a loja pagou: preço ×
quantidade de cada mês), **Preço** (a média do que ela pagou, só nos meses em que comprou) ou
**Qtd.**. Na linha da categoria, o total de cada loja.

## Exportar

Na sub-aba Ano, o Excel traz os dois períodos com as três medidas, as variações e o melhor e
o pior preço de cada item. Na sub-aba Loja, uma linha por item e loja escolhida.

Preço negativo no DW é erro de lançamento: a tela o trata como “sem compra”.
      `,
    },
    {
      id: 'analise-consumo',
      title: 'A aba Análise de Consumo',
      content: `
## Quanto cada loja consome

Uma linha por **loja** (as operações escolhidas na barra), que abre e fecha como as categorias
das outras abas. A linha da loja mostra quantos itens ela consumiu e o **faturamento da loja**
no período. Dentro dela, cada item que a loja consumiu, com:

- **Categoria** e **Marca** (CB, Vasto ou as duas);
- **Quantidade**: o que a loja consumiu no período, na unidade do item;
- **Consumo por R$ 1 mi**: a quantidade dividida pelo faturamento da loja, vezes 1 milhão — quanto
  a loja consome a cada R$ 1 milhão faturado. Ex.: Goiânia consumiu 21.580 kg de MIX 26-50 com
  R$ 33,5 mi de faturamento: **644,6 kg** a cada R$ 1 mi. Serve para comparar lojas de tamanhos
  diferentes.

Só aparecem os itens que a loja **consumiu** (quantidade acima de zero). Nas lojas **Vasto**, o
item é o produto que a loja comprou de verdade (ex.: SALMAO INTEIRO, BIJUPIRA).

- **Ordenar**: clique no cabeçalho; a ordem vale dentro de cada loja (ex.: o que a loja mais
  consome por R$ 1 mi no topo).
- **Fechar todas**: a tabela vira a lista das lojas com o faturamento de cada uma.
- **Comparar lojas**: escolha as lojas no campo **Operações** e pesquise; ou exporte e compare no
  Excel.
- **Exportar**: uma linha por loja e item à vista, com o faturamento da loja, a quantidade e o
  consumo por R$ 1 mi (a loja fechada vai inteira).
      `,
    },
    {
      id: 'analise-marcas',
      title: 'A aba Análise Marcas',
      content: `
## O melhor preço de cada loja e a marca

Uma linha por **loja** (as operações escolhidas na barra), que abre e fecha como na Análise de
Consumo. Dentro dela, cada item que a loja comprou no período, com:

- **Melhor preço**: o **menor** preço que a loja pagou pelo item no período (preço zero não
  conta), com a unidade;
- **Marca**: a marca (o fornecedor) desse preço, **como a loja digitou**. Se o melhor preço
  saiu com marcas diferentes (em meses diferentes), aparecem **todas**, separadas por vírgula;
- **Mês**: o mês (ou os meses) em que a loja pagou esse preço — ex.: **01, 02 e 04/2026**;
  três ou mais meses seguidos aparecem como faixa (**01 a 04/2026**).

**Marca não informada**: quando a loja deixou a marca em branco, com “#N/D” ou “0”, aparece
*não informada*, em cinza. Se no mesmo melhor preço houver outra compra com a marca
preenchida, vale a preenchida.

Como cada loja digita a marca do seu jeito, a mesma marca pode aparecer escrita de formas
diferentes (ex.: “AQUAFORT” e “AQUAFORT - CBAF”).

- **Ordenar**: clique no cabeçalho; a ordem vale dentro de cada loja.
- **Achar uma marca**: no computador, o filtro da coluna Marca (o funil); no celular, a busca.
- **Exportar**: uma linha por loja e item à vista (a loja fechada vai inteira).
      `,
    },
    {
      id: 'grafico-lojas',
      title: 'A aba Gráfico Comparativo (Lojas)',
      content: `
## Geral: cada loja com os seus itens

O campo do item, à direita na barra da tabela **Lojas**, abre em **Geral (todos os itens)**. Nele, cada
**loja** é uma linha que abre e fecha (como na Análise de Consumo), com o número de itens e quantos
estão fora da faixa; dentro dela, cada item que a loja comprou, com o **preço médio** pago, o
**mínimo**, o **máximo**, os **meses** com compra e o **Vs. média**: quanto a loja paga acima (+) ou
abaixo (−) da **média das lojas no mesmo item**. Mais de 40% para cima ou para baixo fica em
destaque (fora da faixa). Não há gráfico no Geral: ele misturaria itens de unidades diferentes.

Os indicadores do Geral mostram o **melhor** e o **pior** preço entre todos os itens (cada um na
unidade do seu item — o nome do item, a loja, o mês e a marca estão na dica), quantas **lojas**
compraram, quantos **itens** foram comprados e quantos itens de loja estão **fora da faixa**
(clique para ver na tabela só eles).

## Um item, todas as lojas

Escolha um item no mesmo campo para comparar as lojas nele: os preços ficam todos na mesma
unidade. Para voltar, escolha **Geral (todos os itens)**.

A barra de indicadores (os totais) abre sozinha em **monitor grande** (1600 px ou mais), enquanto
a tabela ainda mostrar umas 5 linhas. No **notebook**, no tablet e no celular ela começa
**fechada**: abra e feche pelo botão **Totais** (o ícone de gráfico na barra da tabela Lojas). Ela
mostra:

- **Melhor** e **pior**: o menor e o maior preço pago pelo item no período, com a loja e o mês
  (a marca aparece na dica, com o mouse);
- **Média das lojas**: a média de todos os preços pagos pelo item no período, nas operações
  escolhidas (os meses sem compra não entram);
- **Faixa ±40% da média**: de 40% abaixo a 40% acima da média;
- **Fora da faixa**: quantas lojas têm o preço médio fora dela. Clique para ver na tabela só
  essas lojas; clique de novo para tirar o filtro.

Embaixo:

- **Preço médio por loja**: o gráfico com as lojas da que pagou mais caro para a mais barata; a
  linha tracejada é a média das lojas. Passe o mouse numa barra para ver o mínimo, o máximo e os
  meses. As setas embaixo do gráfico mostram as outras lojas.
- **Lojas**: a tabela com o preço médio, o mínimo, o máximo e os meses com compra de cada loja,
  com o selo **acima da faixa** ou **abaixo da faixa**. O Exportar baixa a tabela do item
  escolhido.

Em telas menores, o gráfico e a tabela ficam um embaixo do outro e a aba rola inteira.
      `,
    },
    {
      id: 'grafico-meses',
      title: 'A aba Gráfico Comparativo (Meses)',
      content: `
## Geral: quanto se pagou acima do melhor preço, mês a mês

O campo do item, à direita na barra da tabela **Lojas**, abre em **Geral (todos os itens)**. Para
cada mês, a conta é: o que as operações escolhidas **pagaram** (preço × quantidade de cada compra)
dividido pelo que as mesmas compras custariam pagando o **menor preço da rede** daquele produto
naquele mês, menos 1. Ex.: jan a out/2026, todas as operações, R$ 276,2 mi pagos contra R$ 179,1 mi
pelo melhor preço = **54,2% acima**. O menor preço é sempre o da **rede inteira**, mesmo com poucas
operações escolhidas.

- **Gráfico**: a linha mês a mês, com as operações escolhidas juntas;
- **Tabela**: cada loja em cada mês, e o **Período** (a mesma conta com todos os meses);
- **Indicadores**: o % do período, o que foi pago, quanto custaria pelo melhor preço, o mês mais
  acima e o mês mais perto.

## Um item, mês a mês

Escolhendo um item no mesmo campo:

- **Gráfico**: o preço médio pago pelas operações escolhidas (linha cheia) e o **menor preço da
  rede** no mês (tracejada);
- **Tabela**: o preço médio que cada loja pagou em cada mês (— = não comprou no mês) e a média
  dos meses no **Período**;
- **Indicadores**: o preço médio das operações escolhidas, a **média da rede**, quanto uma fica
  acima ou abaixo da outra, o menor preço da rede (com o mês) e quantas lojas compraram.

A barra de indicadores abre sozinha só em monitor grande; no notebook, tablet e celular, use o
botão **Totais**. O Exportar baixa a tabela à vista (no item, com a média e o menor preço da rede
no fim).
      `,
    },
    {
      id: 'tabela-comparativa',
      title: 'A aba Tabela Comparativa',
      content: `
## Geral: cada loja com os seus itens, mês a mês

O campo do item, à direita na barra da tabela **Lojas**, abre em **Geral (todos os itens)**. Cada
loja abre com os itens que comprou no período, e cada item mostra:

- **Preço atual**: o preço do **último mês em que a loja comprou** o item, com o mês embaixo;
- **Mês a mês**: o minigráfico do preço nos meses com compra (cada ponto é uma compra; o ponto
  azul é a última), com o maior e o menor preço ao lado. Com uma compra só, aparece o mês dela;
- **Médio** e **Mínimo**: dos meses com compra;
- **Var.**: quanto o preço da última compra ficou acima (laranja) ou abaixo (verde) do da
  primeira.

Nos indicadores, o melhor e o pior preço entre todos os itens (cada um na sua unidade), quantos
itens de loja **subiram** e quantos **caíram** de preço — clique para ver na tabela só eles — e
quantas lojas e itens há na pesquisa.

## Um item, loja por loja

Escolhendo um item no mesmo campo, cada linha é uma **loja**, com as mesmas colunas e o
**Vs. média da rede**: quanto o preço médio da loja fica acima ou abaixo da média de **todas as
lojas da rede** no item (a média da rede não muda com as operações escolhidas). Os indicadores
trazem o melhor e o pior preço (com a loja e o mês), a média da rede, a média das operações
escolhidas e quantas lojas compraram.

A barra de indicadores abre sozinha só em monitor grande; no notebook, tablet e celular, use o
botão **Totais**. O Exportar baixa a tabela à vista, com o preço de cada mês numa coluna.
      `,
    },
    {
      id: 'itens-vasto',
      title: 'Itens das lojas Vasto',
      content: `
## Mesmo número, item diferente

As lojas **Vasto** (17.VST RECIFE, 18.VASTO BSB, 25.VST BH, 48.CB VASTO SUL,
60.CB VASTO FORTALEZA, 69.VST SÃO JOSE DOS CAMPOS e 86.VST BARRA) têm uma lista de itens
própria, que usa os **mesmos números** da lista do Coco Bambu para outros produtos (o
**2.1** é BACALHAU LOMBO no Coco Bambu e BIJUPIRA na Vasto).

Por isso, a tabela separa os itens pelo **produto**: **BACALHAU LOMBO** e **BIJUPIRA** são
linhas diferentes, cada uma com o seu melhor e pior preço. Assim, o preço de um produto
nunca é comparado com o de outro. Como o mesmo número vale produtos diferentes nas duas
listas, a tela mostra só o nome do item, sem o número.

A coluna **Marca** diz de que lista é cada linha: **CB**, **Vasto**, ou **CB e Vasto** quando
é o mesmo produto nas duas (aí as lojas das duas marcas são comparadas juntas, numa linha
só). Use o filtro da coluna Marca para ver só os itens de uma delas. Uma loja é da Vasto
quando o nome dela tem **VST** ou **VASTO** (ex.: 17.VST RECIFE, 48.CB VASTO SUL).
      `,
    },
    {
      id: 'exportar',
      title: 'Exportar para o Excel',
      content: `
## O que vai no arquivo

O botão **Exportar**, na barra da tabela, baixa um Excel com **uma linha por item**: a
categoria, o **número do item no plano** (coluna **Nº no plano**, para cruzar com o plano de
cada marca), o item, a marca, a unidade, o melhor e o pior preço (com a loja e o mês em
colunas separadas), o preço médio, a quantidade e o total gasto.

Vai o que a tabela mostra: com uma **busca** ou um **filtro de coluna**, só os itens
filtrados. De uma categoria **fechada**, vão **todos os itens** dela. O título do arquivo
diz o período, e a 2ª linha diz quantos itens foram.

Quem tem acesso ao módulo pode exportar; não precisa de outra permissão.
      `,
    },
    {
      id: 'celular',
      title: 'No celular',
      content: `
## Filtros recolhem ao pesquisar

No celular, ao clicar em **Pesquisar**, a barra de filtros **se recolhe** para sobrar tela
para o resultado. A **seta** no cabeçalho reabre a barra para uma nova pesquisa.

## Cartões no lugar da tabela

Cada **categoria** vira um cabeçalho com o número de itens, o total gasto e o botão
**Abrir** / **Fechar**. Cada **item** vira um cartão com o melhor e o pior preço (com a
loja e o mês logo abaixo), o preço médio, a quantidade e o total gasto. As abas rolam para
o lado.
      `,
    },
  ],
  qa: [
    {
      category: 'Dados',
      items: [
        {
          q: 'De onde vêm os preços?',
          a: 'Do **plano de preço** gravado no **DW** (a base de dados da rede). Os dados são lidos no momento em que você clica em **Pesquisar** ou em **atualizar**.',
        },
        {
          q: 'Até que mês há dados?',
          a: 'Até o último mês carregado no DW, que costuma ser o mês passado. Nas abas mês a mês, só os meses com dado viram coluna; no Plano Consolidado, os meses sem dado simplesmente não entram na conta.',
        },
        {
          q: 'Por que o Total gasto não bate com a soma do que as lojas pagaram?',
          a: 'Porque a conta é **preço médio contando os zeros × quantidade**. As lojas e meses sem compra entram na média com preço zero, então o total fica abaixo da soma do que foi pago.',
        },
        {
          q: 'Apareceu um preço muito fora do normal. Está errado?',
          a: 'A tela mostra o preço **como está no DW**, sem corrigir. Um preço muito acima dos outros (ex.: R$ 1.340,00 o kg num item que costuma custar R$ 60,00) costuma ser erro de lançamento na loja: confira com a loja do pior preço, que aparece ao lado com o mês.',
        },
        {
          q: 'O que é um “preço fora do padrão”?',
          a: 'Um preço lançado **abaixo de 40% da mediana** do mesmo item no mesmo mês, na rede — em geral o preço de outra unidade (ex.: o do **kg** num item comprado por **balde**). Ele entra nas contas como foi lançado e aparece no aviso laranja da **Visão geral**; clique no aviso para abrir o cartão **Preços fora do padrão, por loja** com a lista, e corrija no plano da loja.',
        },
        {
          q: 'Por que a variação da Visão geral não bate com a diferença dos totais?',
          a: 'Porque a variação compara **as mesmas lojas** nos dois períodos. Uma loja que abriu no período (sem plano na comparação) entra no número do período, mas fica fora da variação — a linha do título diz quantas.',
        },
        {
          q: 'Quais lojas aparecem?',
          a: 'As **operações do seu acesso**, escolhidas no campo **Operações** (abre com todas marcadas). A única conta que olha a **rede inteira** é o **menor preço** usado no gasto a mais: ele é sempre o da rede, para a referência não mudar com a escolha.',
        },
        {
          q: 'Por que o Pesquisar ficou desativado?',
          a: 'Porque o período e as operações são os mesmos da pesquisa na tela. Troque um deles para pesquisar de novo, ou use o botão de **atualizar** da tabela para buscar os mesmos dados outra vez.',
        },
        {
          q: 'A loja de teste entra no consolidado?',
          a: 'Não. A loja de teste da tecnologia (**999.VST TECH HOMOLOG**) fica fora, assim como as linhas de total do plano.',
        },
      ],
    },
    {
      category: 'Uso',
      items: [
        {
          q: 'Por que o botão Pesquisar está apagado?',
          a: 'Porque o período não mudou desde a última pesquisa. Para buscar os dados de novo, use o botão de **atualizar** da tabela.',
        },
        {
          q: 'Como vejo só o gasto de cada categoria?',
          a: 'Clique em **Fechar todas** na barra da tabela: ficam só as categorias, cada uma com o número de itens e o total gasto.',
        },
        {
          q: 'Por que o total gasto do Plano Individual não bate com o do Plano Consolidado?',
          a: 'Porque as contas são diferentes. No Plano Individual, o total do mês é o preço médio **das lojas que compraram** × a quantidade. No Plano Consolidado, a média conta também as lojas que não compraram (com preço zero), o que deixa o total menor.',
        },
      ],
    },
  ],
}
