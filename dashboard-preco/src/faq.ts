import type { ModuleFaq } from '@gia-cb/sdk/modules'

export const faq: ModuleFaq = {
  summary:
    'O **Dashboard de Preço** mostra os preços de compra dos itens do plano (camarão, peixes, carnes, hortifrúti, laticínios, secos e bebidas) nas **operações do seu acesso** escolhidas na barra de filtros, em três abas. A **Visão geral** é um **painel de cartões**: o pago e o **gasto a mais** sobre o melhor preço da rede, a evolução mês a mês, as categorias, os itens, o preço de cada item nas lojas, o desempenho das lojas, o **consumo** por faturamento e os **preços fora do padrão**. Cada cartão **expande** em tela cheia com a **tabela completa** (busca, filtros e Exportar). A aba **Comparativos** compara as **lojas escolhidas entre si**: cada item do plano com uma coluna por loja (ou região, estado), contra a **média**, a **melhor** ou a **pior** loja da seleção. A aba **Por índice** é o **ranking** das lojas escolhidas: uma linha por loja (ou região, estado) e uma coluna por categoria, item ou o total do plano, em **% do faturamento**, R$, Δ média ou A mais — clique no nome da coluna para ordenar. É só consulta: nada é gravado.',
  sections: [
    {
      id: 'primeiros-passos',
      title: 'Primeiros passos',
      content: `
## Consultando o plano de preço

1. Confira as **Operações**: o campo abre com **todas as operações do seu acesso**
   marcadas (veja abaixo como escolher outras).
2. Escolha o **Período**: o mês inicial, a palavra **até** e o mês final. O botão de
   calendário à esquerda troca entre **um mês só** e **um período** (de um mês até outro).
3. Clique em **Pesquisar**.

A tela abre de **janeiro do ano corrente até o mês corrente**. Nada é consultado antes do
**Pesquisar**. Depois da pesquisa, a barra de filtros fica numa linha só, para sobrar
espaço para o painel; para pesquisar outro período ou outras operações, troque e clique em
**Pesquisar** de novo.

## Escolhendo as operações

O campo **Operações**, o primeiro da barra (antes do período), vale para **todo o painel**. Ele lista as
operações do **seu acesso** e abre com todas marcadas. Quem tem a permissão de **consultar todas
as lojas da rede** vê no campo **todas as lojas da rede**, e não só as do seu acesso.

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
      id: 'visao-geral',
      title: 'O painel',
      content: `
## O desempenho do período em uma tela

Depois do **Pesquisar**, a tela mostra o **painel**: ele junta as operações escolhidas e
mostra, de cima para baixo: os números do período, a evolução mês a mês, a composição do gasto,
o preço de cada item nas lojas, o preço do item mês a mês, o consumo, o desempenho de cada loja e,
quando houver, os preços fora do padrão. O painel rola; os gráficos ficam parados.

## Expandir um cartão: o gráfico e a tabela completa

Cada cartão de gráfico tem, no canto direito, o botão **Expandir** (aparece ao passar o mouse no
cartão; no celular, fica sempre à vista). Ele abre o cartão em **tela cheia**: o gráfico no alto e,
embaixo, a **tabela completa** com os números, com busca, filtros por coluna, ordenação (clique no
cabeçalho), calculadora, o botão de **colunas** (mostra ou esconde colunas; algumas, como o **Nº
no plano**, começam escondidas) e **Exportar** (baixa em Excel só as linhas que a tabela mostra, com
a busca e os filtros, e **todas** as colunas, mesmo as escondidas). O botão do canto ou a tecla **Esc** fecham a tela cheia. O que cada cartão mostra
expandido:

- **Pago × melhor preço** e **Acima do melhor preço**: o **mês a mês** — lojas, pago, pelo melhor
  preço, gasto a mais, % acima, faturamento, gasto a mais ÷ faturamento e o % acima do mesmo mês
  da comparação. O botão **Geral / Por loja** troca entre as lojas somadas (Geral, o padrão) e a
  **árvore loja → mês**: uma linha por loja com o período, pelo **número da loja** (01, 02, …;
  clique no cabeçalho para ordenar por outra coluna); abrindo a loja, os meses dela com as mesmas colunas (a comparação é a do mês da própria
  loja);
- **Gasto por categoria**: a **árvore categoria → item**, na ordem do plano (CAMARÃO, PEIXES E
  FRUTOS DO MAR…): cada categoria numa linha, com o gasto a mais, o % acima, o pago e a variação
  do pago somados, e os itens dela ao abrir (a seta ou **Abrir todos**); as colunas abaixo valem
  para cada item;
- **Itens com mais gasto a mais**: **todos os itens** (ou só os da categoria escolhida no seletor
  do cartão), do maior gasto a mais para o menor, com
  o pago, a quantidade e o preço médio **do período e da comparação** e a variação de cada um,
  unidade, **menor** e **maior preço** lançados nas lojas escolhidas (com a loja e o mês de cada
  um), categoria, **marca** (Coco Bambu ou Vasto), quantas lojas compraram e quantos preços fora do
  padrão;
- **Gasto a mais ÷ faturamento**: **todas as lojas** (ou regiões), com pago, gasto a mais, % acima,
  faturamento, **gasto total ÷ faturamento** e a porcentagem; o botão **Período / Mês a mês** troca
  para cada loja em cada mês;
- **Preço do item nas lojas**: as lojas do item escolhido (em **Todos os itens** ou numa
  categoria, a **árvore** loja → categoria → item);
- **Consumo**: as lojas do item escolhido;
- **Preço do item mês a mês**: cada loja em cada mês do item escolhido (em **Todos os itens** ou
  numa categoria, a **árvore** categoria → item, com um mês por coluna);
- **Preços fora do padrão, por loja**: a lista dos preços fora do padrão.

No celular, a tela cheia rola inteira e cada linha da tabela vira um cartão (toque em **Ver mais**
para os outros campos).

## O seletor de item: categorias e itens

Os cartões **Preço do item nas lojas** e **Preço do item mês a mês** têm um seletor com três
tipos de opção: **Todos os itens**; cada **categoria** (marcada com o ícone de camadas e
“Categoria inteira”); e, logo abaixo de cada categoria, os **itens** dela. Dá para buscar pelo nome
da categoria ou do item. O seletor do **Consumo** lista **só os itens**, com a categoria embaixo do
nome (a busca também acha pela categoria).

- **Todos os itens** ou uma **categoria**: a tabela expandida vira uma **árvore** (veja abaixo).
- Um **item**: o gráfico e a lista daquele item.

## A tabela em árvore

Em **Todos os itens** ou numa categoria, a tabela expandida agrupa as linhas em **acordeão**:

- **Preço do item mês a mês**: uma linha por **categoria**; abrindo, os **itens** dela;
- **Preço do item nas lojas**: uma linha por **loja**; abrindo a loja, as **categorias** do que ela
  comprou; abrindo a categoria, os **itens**;
- **Pago × melhor preço** e **Acima do melhor preço**, em **Por loja**: uma linha por **loja**;
  abrindo, os **meses** dela.

Clique na linha (ou na seta) para abrir ou fechar; **Abrir todos** / **Fechar todos** fazem isso em
tudo de uma vez. A linha do grupo mostra só o que se soma entre itens — o **pago**, o **gasto a
mais** e o **% acima do melhor preço**; preço e quantidade
ficam vazios ali, porque misturariam unidades (kg, litro, unidade). A **busca** da tabela procura
loja, categoria e item e abre sozinha os grupos com resultado. Clicar no cabeçalho ordena **dentro
de cada grupo** (os grupos se reordenam pela coluna que tem valor no grupo, como o gasto a mais).
O **Filtrar por coluna** (o funil da barra) usa a mesma escrita das outras tabelas e olha **todos
os itens**, com o grupo aberto ou fechado: a loja (ou a categoria) fica na tabela quando algum item
dela casa, ou quando o valor dela (a soma dos itens) casa. Cada uma continua **como você deixou**:
aberta, mostra só os itens que casam; fechada, fica fechada — abra para ver os itens. **Abrir
todos** / **Fechar todos** continuam valendo com o filtro. Ex.: **02/2026** na 1ª coluna do Por
loja deixa só as lojas que têm esse mês; abrindo a loja, aparece o 02/2026 dela. **>4000000** no
gasto a mais deixa as lojas que gastaram mais de R$ 4 milhões a mais no período (mesmo que nenhum
mês sozinho passe disso) e as que têm algum mês acima disso. Filtrar a 1ª coluna pelo nome da loja
mantém os itens dela. Fechar o funil limpa os filtros. O **Exportar** baixa uma linha por item, com a loja e a
categoria em colunas, respeitando a busca e os filtros (do grupo fechado, os itens dele que passam
nos filtros).

## Os quatro números

Com o mouse, passe sobre um cartão para ver o que o número é e a conta dele. O mesmo vale para os
**cabeçalhos das tabelas**, nas três abas: o título da coluna mostra a explicação e a conta. No
celular não há essa dica — as contas estão aqui, na ajuda.

- **Pago no período**: a soma de **preço × quantidade** de tudo o que as lojas compraram.
- **Gasto a mais**: o que se pagou acima do **menor preço da rede**. Para cada item e mês, o
  preço que a loja pagou menos o menor preço pago pelo mesmo produto na rede, vezes a quantidade.
  O menor preço é sempre o da **rede inteira**, mesmo com poucas operações escolhidas.
- **Acima do melhor preço**: pago ÷ o que as mesmas compras custariam pelo menor preço da rede,
  menos 1. Ex.: 53,9% = pagou-se R$ 1,54 para cada R$ 1,00 que custaria pelo melhor preço.
- **Gasto a mais ÷ faturamento**: o gasto a mais dividido pelo faturamento das lojas, contando só
  os meses em que a loja tem faturamento.

Nas tabelas dos cartões há também o **gasto total ÷ faturamento**: tudo o que a loja pagou no plano
dividido pelo faturamento dela, nos mesmos meses com faturamento.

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

O último cartão do painel, **Preços fora do padrão, por loja**, ordena as lojas por quantos preços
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

- **Gasto por categoria**: uma barra por categoria, da que mais pagou para a que menos pagou. A
  barra inteira é o **pago** no período; a parte **azul** é o que as mesmas compras custariam
  pelo melhor preço da rede, e a **amarela** é o **gasto a mais**. À direita, o pago e o **% acima do
  melhor preço** (gasto a mais ÷ pelo melhor preço). Ex.: CAMARÃO é a categoria que mais pesa, mas
  quase toda azul (perto de 10% acima); numa categoria com mais amarelo que azul, pagou-se mais
  que o dobro do melhor preço. Passando o mouse, a dica traz os valores, a parte da categoria no
  pago, quantos itens e preços fora do padrão ela tem e o **item com mais gasto a mais** nela. No
  celular não há dica: os valores de cada item estão no cartão expandido.
- **Itens com mais gasto a mais**: o ranking dos itens — onde negociar primeiro. O **⚠** marca o
  item que tem preço fora do padrão no período; passe o mouse na barra para ver o pago, quanto ficou
  acima do melhor preço e quantos preços fora do padrão. As setas embaixo mostram os outros itens.
  O seletor do cartão escolhe a **categoria**: **Todas as categorias** (o padrão, com a categoria
  de cada item ao passar o mouse) ou uma só, como **CARNES** — o ranking e a tabela expandida
  passam a mostrar só os itens dela.

Na tabela dos itens (cartão expandido), as colunas da **comparação** mostram o pago, a quantidade e
o preço médio do item no período de **Comparar com**, e a variação de cada um (ex.: **+9,24%** no
pago). Essa comparação por item usa **todas as operações escolhidas** nos dois períodos — não só as
mesmas lojas, como nos quatro números do alto —, então um item comprado por uma loja nova sobe na
variação. Item sem compra na comparação fica com a comparação vazia.

## Preço do item nas lojas

O cartão abre em **Todos os itens** (veja abaixo). Escolha um item no seletor (dá para buscar pelo
nome ou pela categoria): o gráfico ordena as lojas pelo **preço médio pago** no período — o pago dividido pela quantidade —
e a linha tracejada é o preço médio das operações escolhidas juntas. Embaixo do título aparecem o
**melhor** e o **pior preço** lançados no período, com a loja e o mês. Passe o mouse na barra para
ver a quantidade, o pago e o gasto a mais da loja.

O subtítulo traz também o **preço médio da rede inteira** no item (todas as lojas, não só as
escolhidas).

Expandido, a tabela traz cada loja no item: preço médio, gasto a mais, quanto ficou acima do
melhor preço, pago, quantidade, unidade, menor e maior preço lançados, em quantos meses comprou e:

- **Preço médio da rede** e **Vs. média da rede**: quanto o preço médio da loja ficou acima (+) ou
  abaixo (−) do preço médio da rede inteira;
- **Faixa ±40%**: marca **Acima da faixa** a loja que pagou mais de 40% acima da média da rede e
  **Abaixo da faixa** a que pagou menos de 40% abaixo dela (em geral, preço lançado em outra
  unidade); entre as duas, **Dentro**;
- **Preço atual** e **Mês do preço atual**: o preço médio do último mês em que a loja comprou;
- **Variação no período**: do preço do primeiro mês em que a loja comprou para o do último.

Em **Todos os itens** (como o cartão abre) ou numa **categoria**, o gráfico ordena as lojas
pelo **gasto a mais** somado dos itens (todos ou só os da categoria), e a tabela expandida é a
**árvore** loja → categoria → item: abra a loja para ver o que ela comprou no período, por categoria.
Escolhendo uma categoria, as categorias já vêm abertas: abrir a loja mostra direto os itens. O gasto
a mais é sempre contra o **menor preço da rede no mês**, a mesma conta dos números do alto.

## Preço do item mês a mês

O cartão abre em **Todos os itens**: o gráfico mostra quanto se pagou **acima do melhor preço da
rede** em cada mês (o pago ÷ as mesmas compras pelo menor preço da rede, menos 1) e a tabela
expandida é a **árvore** categoria → item, com **um mês por coluna** e o **Período** no fim. O botão
**Preço médio / % acima / Pago / Quantidade**, na barra da tabela, escolhe o que as colunas dos meses
mostram; na linha da categoria aparecem o pago e o % acima (preço e quantidade não se somam entre
itens). Escolhendo uma **categoria**, o gráfico e a tabela ficam só com ela (e ela já vem aberta).

Escolhendo um **item**, a linha azul é o
**preço médio pago** pelas operações escolhidas em cada mês (o pago dividido pela quantidade) e a
tracejada é o **menor preço pago na rede** no mês — a distância entre as duas é o que se pagou acima
do melhor preço. O subtítulo traz o **preço atual** (o do último mês), a variação desde o primeiro
mês do período e o preço médio da rede inteira.

Expandido, a tabela traz **cada loja em cada mês** do item: preço médio, menor preço da rede no
mês, quanto ficou acima do melhor preço, preço médio da rede no mês e quanto ficou acima ou abaixo
dele, quantidade, pago e gasto a mais. Busque a loja para ver a evolução do preço dela.


## Desempenho das lojas

O botão **Lojas / Regiões** escolhe o que aparece. O gráfico ordena pelo **gasto a mais ÷
faturamento** da loja, com a régua das operações escolhidas juntas; a tabela traz o pago, o gasto a
mais, quanto ficou acima do melhor preço, o faturamento e a porcentagem — ela fica no cartão
expandido (botão **Expandir**), com o **gasto total ÷ faturamento** ao lado. Na tabela, o botão
**Período / Mês a mês** troca entre o período inteiro e **cada loja (ou região) em cada mês**. Loja
que **compra para outras** aparece com porcentagem bem alta (o gasto é dela, o
faturamento das outras lojas não).

## Consumo

Quanto cada loja **consumiu** de um item para cada **R$ 1 milhão faturado** no período: a
quantidade dividida pelo faturamento da loja, vezes 1 milhão. Assim dá para comparar lojas de
tamanhos diferentes. O cartão mostra sempre **um item**: abre no item que **mais lojas
consumiram** e o seletor lista só os itens (dá para buscar pelo nome ou pela categoria). Não há
“Todos os itens” nem categorias, porque somar kg com litros e unidades não faz sentido. No gráfico,
a linha tracejada é o consumo das operações escolhidas juntas (a soma das quantidades dividida pela
soma dos faturamentos). Passe o mouse na barra para ver a quantidade e o faturamento da loja.

Expandido, a tabela traz cada loja no item: o consumo por R$ 1 mi, a quantidade, a unidade e o
faturamento. Loja **sem faturamento** no período fica com o consumo vazio e fora do gráfico.

## Exportar e atualizar

**Exportar**, no alto do painel, baixa um Excel com cinco planilhas: **Mês a mês** (com a comparação),
**Categorias**, **Itens**, **Lojas** e **Preços fora do padrão**. O botão de **atualizar** busca os
mesmos dados de novo.

## No celular

Os quatro números ficam um embaixo do outro, os gráficos ocupam a largura toda e cada loja vira um
cartão com o gasto a mais e a porcentagem (toque em **Ver mais** para os outros campos).
      `,
    },
    {
      id: 'comparativos',
      title: 'Aba Comparativos',
      content: `
## As lojas escolhidas, lado a lado

Depois do **Pesquisar**, as abas **Visão geral** e **Comparativos** aparecem embaixo da barra de
filtros. A **Comparativos** compara as **lojas escolhidas entre si**: nada de fora da seleção
entra na conta.

A grade **Comparativo** traz o plano nas linhas — cada **categoria**, que abre nos **itens**, na
ordem do plano — e **uma coluna por loja**. Antes das lojas, o bloco **Lojas selecionadas** mostra
a **Média**, o **Melhor** (menor) e o **Pior** (maior) preço do item entre as lojas escolhidas; o
número em azul é a referência em uso.

Em cada loja:

- **Preço** — o preço médio que a loja pagou no item no período: o pago ÷ a quantidade. Loja que
  lançou o preço sem quantidade fica com a média dos preços lançados.
- **Δ** — quanto o preço da loja está **acima** (+) ou **abaixo** (−) da referência.
- **Ganho R$** — quanto a loja **economizaria** se pagasse o preço da referência: (preço da loja −
  referência) × quantidade da loja. **+** é economia possível (a loja paga mais caro); **−** é o
  que ela já economiza. Abaixo de R$ 100, a célula fica em branco.

A **linha da categoria** não tem preço, porque somaria itens de unidades diferentes (kg, litro,
unidade). Ela mostra o **pago** da loja na categoria, o **Δ** da categoria inteira (o pago ÷ o
que as mesmas quantidades custariam na referência − 1) e o **Ganho R$** somado.

**Cores:** **verde** é mais barato que a referência e **vermelho** é mais caro, mais forte quanto
mais longe — os degraus são 2%, 5%, 10% e 20%. Menos de 2% fica cinza. Passe o mouse numa célula
para ver todos os números dela juntos.

## Controles

Ficam acima da grade, numa linha só: o **Resumo das N colunas** à esquerda e, à direita, o
**Comparar com** (botões) e as listas **Mostrar** e **Colunas**:

- **Comparar com** — a referência: **Média** (o pago somado ÷ a quantidade somada das lojas que
  compraram o item; loja que compra mais pesa mais), **Melhor** (o menor preço entre as lojas) ou
  **Pior** (o maior).
- **Mostrar** — **Preço**, **Δ**, **Ganho R$** ou **Tudo** (os três, como a grade abre). Com
  muitas lojas, um número só deixa cada coluna mais estreita e a grade mais leve para percorrer.
- **Colunas** — uma coluna por **Operação**, por **Região** ou por **Estado**. A região e o estado
  somam as lojas deles (pago somado ÷ quantidade somada); o cabeçalho diz quantas (**NE · 16**).
  A referência continua sendo de **lojas**.

Na grade: a **busca** acha a categoria ou o item, **Abrir todos** / **Fechar todos** abrem as
categorias, **tela cheia** amplia a grade e **Exportar** baixa o Excel.

## Resumo das colunas

O botão **Resumo das N colunas**, à esquerda dos controles, abre uma faixa com **um cartão por
coluna** da grade (loja, região ou estado), que rola para o lado. Os cartões vêm **do maior Ganho
R$ para o menor**: primeiro as colunas que mais pagam acima da referência. Cada cartão traz só o
que a grade não mostra:

- a **posição** (**1ª de 94**) pelo Ganho R$;
- o **Ganho R$** da coluna (o número grande): quanto ela economizaria pagando a referência em
  **todos** os itens. **+** é economia possível; **−** é o que ela já economiza. Ao lado, o **Δ vs
  média** (ou **vs melhor**, **vs pior**, conforme o **Comparar com**): o preço de **todos os itens
  juntos** contra a referência — o pago ÷ o que as mesmas quantidades custariam na referência − 1.
  Verde abaixo, vermelho acima;
- **Mais perde em** — o item com o maior Ganho R$ da coluna: por onde começar a negociar. Quando
  a coluna está abaixo da referência, vira **Mais economiza em** (o item em que ela mais
  economiza: a referência para as outras);
- **Ganho ÷ fat.** — o Ganho R$ dividido pelo **faturamento** das lojas da coluna no período:
  quanto da receita vai no que se paga acima. Loja que compra para outras, ou com faturamento
  faltando em algum mês, fica com esse número alto;
- **Pago** — o que a coluna pagou no período;
- **Fora padrão** — quantos **preços fora do padrão** as lojas da coluna lançaram no período
  (**⚠** quando há algum). Muitos deles querem dizer que o Δ e o Ganho podem estar distorcidos por
  preço lançado em outra unidade: confira no cartão **Preços fora do padrão** da Visão geral.

Em região e estado, o cartão diz quantas lojas a coluna soma (**· 17 lojas**); com o mouse em
cima, aparecem os nomes.

**Quando a faixa abre sozinha:** com até **8 colunas** e só enquanto a grade, com ela aberta,
ainda mostra **umas 5 linhas** — em tela baixa ela fica fechada para sobrar espaço à grade. Com
mais de 8 colunas (as lojas uma a uma), começa fechada. O botão abre ou fecha a qualquer momento,
e a sua escolha vale até recarregar a página.

A linha acima da grade diz quantas colunas e lojas entraram, quanto as lojas pagaram **acima da
referência** (a soma do Ganho R$ de quem está acima), a coluna **mais cara** no total e as
operações escolhidas **sem plano** no período, que ficam de fora.

## Item comprado por uma loja só

Média, melhor e pior precisam de **duas lojas ou mais**. Item que só uma loja comprou mostra
**—** na referência, no Δ e no Ganho — comparar a loja com ela mesma daria zero, e zero pareceria
resultado. Com **uma operação só** escolhida (ou só uma com plano), a aba pede para escolher
mais operações.
      `,
    },
    {
      id: 'por-indice',
      title: 'Aba Por índice',
      content: `
## O ranking das lojas em cada índice

A aba **Por índice** responde “quem é o maior e o menor **neste** índice?”. Cada **linha** é uma
loja escolhida (ou uma região, um estado, em **Linhas**) e cada **coluna** é um índice: o **TOTAL
DO PLANO**, uma **categoria** (Camarão, Peixes e frutos do mar…) ou um **item**. A aba abre com
as 7 categorias e o total; o seletor **Índices** marca e desmarca (a busca acha o item pelo nome
ou pelo número; **Selecionar todas**, no pé da lista, marca tudo — ou só o que a busca achou). As colunas ficam sempre na ordem do plano.

**Para ordenar**, clique no nome da coluna: a 1ª vez, do maior para o menor; a 2ª, do menor para
o maior; a 3ª volta à ordem das lojas. A aba abre ordenada pela primeira coluna, do maior. Quem
não tem valor no índice fica sempre no fim.

## O que cada número é (Mostrar)

- **% fat.** — o que a loja **pagou** nos itens do índice **÷ o faturamento** dela, contando só
  os meses em que ela tem faturamento. Compara loja grande com loja pequena. Loja sem faturamento
  mostra **—**.
- **R$** — o **pago** no índice, no período.
- **Δ média** — o % fat. da loja **menos a média das linhas**, em pontos percentuais (**+2,10
  p.p.** = 2,10 pontos acima da média). Vermelho acima, verde abaixo, mais forte quanto mais
  longe da média.
- **A mais** — o que a loja pagou **acima do menor preço da rede** no mês, nas mesmas compras (o
  gasto a mais da Visão geral).

No **% fat.** e no **A mais**, o **vermelho** marca o maior e o **verde** o menor de cada coluna.

## A média das linhas e o gráfico

A linha **Média das linhas**, no alto da tabela, é a régua de cada coluna: no %, o pago somado ÷
o faturamento somado das linhas que compraram o índice; em R$ e A mais, a média simples das
linhas. Em **Linhas: Região**, a régua é a das regiões.

O **gráfico** ao lado mostra o ranking do índice que ordena a tabela (sem ordem, o primeiro), na
mesma ordem, com a média tracejada. **Só a tabela** dá a largura toda para a tabela. Em tela
mais estreita, a aba mostra a tabela **ou** o gráfico (**Ver**) e os controles ficam no botão
**Ajustes**.

## O aviso ⚠ ao lado do nome

Aparece quando o pago no plano inteiro passa de **metade do faturamento** da loja no período.
Não é normal: costuma ser faturamento faltando ou baixo demais no DW, ou um preço lançado na
unidade errada. A loja continua na tabela; confira o faturamento e os preços dela.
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

Por isso, o painel separa os itens pelo **produto**: **BACALHAU LOMBO** e **BIJUPIRA** são
itens diferentes, cada um com o seu preço, o seu menor preço da rede e o seu gasto a mais.
Assim, o preço de um produto nunca é comparado com o de outro. Como o mesmo número vale
produtos diferentes nas duas listas, a tela mostra só o nome do item, sem o número. Quando é
o **mesmo produto** nas duas listas, as lojas das duas marcas são comparadas juntas. Uma loja
é da Vasto quando o nome dela tem **VST** ou **VASTO** (ex.: 17.VST RECIFE, 48.CB VASTO SUL).
      `,
    },
    {
      id: 'exportar',
      title: 'Exportar para o Excel',
      content: `
## Quatro jeitos de exportar

- **Exportar**, no alto do painel: um Excel com cinco planilhas — **Mês a mês** (com a
  comparação), **Categorias**, **Itens**, **Lojas** e **Preços fora do padrão**.
- **Exportar** da grade da aba **Comparativos**: uma linha por item e uma linha de total por
  categoria, com as referências e, para cada coluna (loja, região ou estado), os números que o
  **Mostrar** escolheu. A 2ª linha do arquivo diz a referência, as colunas e a busca usadas.
- **Exportar** da tabela da aba **Por índice**: uma linha por loja (ou região, estado), na ordem
  da tela, com o faturamento e, para cada índice marcado, o **pago**, o **% do faturamento** e o
  **A mais**. A primeira linha é a **Média das linhas**.
- **Exportar** da tabela de um cartão expandido: só as linhas que a tabela mostra (com a
  busca e os filtros de coluna), com as mesmas colunas. O título do arquivo diz o cartão e o
  período, e a 2ª linha diz as operações e a conta usada.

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

## O painel no celular

Os quatro números ficam um embaixo do outro e os gráficos ocupam a largura toda. O botão de
**expandir** fica sempre à vista no canto de cada cartão; expandido, a tela cheia rola inteira
e cada linha da tabela vira um cartão (toque em **Ver mais** para os outros campos). O seletor
de item dos cartões Preço do item nas lojas, Preço do item mês a mês e Consumo fica embaixo do
título.

## A aba Comparativos no celular

Os controles viram listas, dois a dois (**Comparar com**, **Mostrar** e **Colunas**), o **Resumo das colunas**
fica acima deles (os cartões rolam para o lado com o dedo) e a grade continua uma tabela: o nome da categoria ou do item fica fixo à esquerda e as lojas rolam para o lado. Não há
dica ao tocar numa célula — o que cada número quer dizer está nesta página, na seção **Aba
Comparativos**.

## A aba Por índice no celular

Os controles (**Índices**, **Mostrar**, **Linhas** e **Ordenar por**) ficam no botão **Ajustes**,
que diz quantos índices estão marcados. Como a lista vira cartões, sem cabeçalho para tocar, a
ordem se escolhe em **Ordenar por** (e **Primeiro: o maior / o menor**). **Ver** troca entre a
**tabela** — cada loja vira um cartão com a posição e um índice por linha — e o **gráfico** do
índice que ordena.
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
          a: 'Até o último mês carregado no DW, que costuma ser o mês passado. Os meses sem dado não entram nas contas; no gráfico mês a mês, o mês corrente costuma aparecer baixo porque poucas lojas lançaram o plano — passe o mouse para ver quantas.',
        },
        {
          q: 'Apareceu um preço muito fora do normal. Está errado?',
          a: 'A tela mostra o preço **como está no DW**, sem corrigir. Um preço muito acima dos outros (ex.: R$ 1.340,00 o kg num item que costuma custar R$ 60,00) costuma ser erro de lançamento na loja: no cartão **Preço do item nas lojas**, escolha o item: o subtítulo traz o **pior preço** com a loja e o mês, e o cartão expandido traz o menor e o maior preço de cada loja.',
        },
        {
          q: 'O que é um “preço fora do padrão”?',
          a: 'Um preço lançado **abaixo de 40% da mediana** do mesmo item no mesmo mês, na rede — em geral o preço de outra unidade (ex.: o do **kg** num item comprado por **balde**). Ele entra nas contas como foi lançado e aparece no aviso laranja do alto do painel; clique no aviso para abrir o cartão **Preços fora do padrão, por loja** com a lista, e corrija no plano da loja.',
        },
        {
          q: 'Por que a variação do painel não bate com a diferença dos totais?',
          a: 'Porque a variação compara **as mesmas lojas** nos dois períodos. Uma loja que abriu no período (sem plano na comparação) entra no número do período, mas fica fora da variação — a linha do título diz quantas.',
        },
        {
          q: 'Quais lojas aparecem?',
          a: 'As **operações do seu acesso** (ou todas as lojas da rede, para quem tem a permissão de **consultar todas as lojas da rede**), escolhidas no campo **Operações** (abre com todas marcadas). A única conta que olha a **rede inteira** é o **menor preço** usado no gasto a mais: ele é sempre o da rede, para a referência não mudar com a escolha.',
        },
        {
          q: 'Por que o Pesquisar ficou desativado?',
          a: 'Porque o período e as operações são os mesmos da pesquisa na tela. Troque um deles para pesquisar de novo, ou use o botão de **atualizar** do painel para buscar os mesmos dados outra vez.',
        },
        {
          q: 'A loja de teste entra no painel?',
          a: 'Não. A loja de teste da tecnologia (**999.VST TECH HOMOLOG**) fica fora, assim como as linhas de total do plano.',
        },
      ],
    },
    {
      category: 'Permissões',
      items: [
        {
          q: 'Por que o Dashboard de Preço não aparece no meu menu?',
          a: 'Porque o seu acesso ainda não tem a permissão de **consultar o Dashboard de Preço**. Peça ao seu gestor para incluí-la no seu grupo; depois de liberada, o módulo aparece em **Dashboards › Planos**.',
        },
        {
          q: 'Por que algumas lojas não aparecem no campo Operações?',
          a: 'O campo mostra só as **operações do seu acesso**. Se falta uma loja que você acompanha, peça ao seu gestor para incluí-la no seu acesso.',
        },
        {
          q: 'Como vejo todas as lojas da rede?',
          a: 'Com a permissão **consultar todas as lojas da rede** do Dashboard de Preço, junto com a de consultar. Com ela, o campo **Operações** lista todas as lojas da rede e o painel, as abas e o Excel valem para todas as que você escolher. Sem ela, valem só as lojas do seu acesso. É só consulta: a permissão não libera nenhuma alteração.',
        },
        {
          q: 'Preciso de outra permissão para exportar para o Excel?',
          a: 'Não. Quem consulta o Dashboard de Preço também pode usar o **Exportar** do painel, das abas e de cada cartão expandido. O Excel leva só as operações que você escolheu.',
        },
      ],
    },
    {
      category: 'Uso',
      items: [
        {
          q: 'Contra o que cada loja é comparada na aba Comparativos?',
          a: 'Contra as **outras lojas escolhidas**, na referência de **Comparar com**: a **Média** (pago somado ÷ quantidade somada das lojas que compraram o item), a **Melhor** (o menor preço entre elas) ou a **Pior** (o maior). Nada de fora da seleção entra na conta.',
        },
        {
          q: 'O que é o Ganho R$ da aba Comparativos?',
          a: 'Quanto a loja economizaria se pagasse o preço da referência no item: (preço da loja − referência) × quantidade que ela comprou. **+** é economia possível; **−** é o que ela já economiza. Na linha da categoria, é a soma dos itens. Abaixo de R$ 100, fica em branco.',
        },
        {
          q: 'Por que um item mostra “—” na Média, no Δ e no Ganho?',
          a: 'Porque só uma das lojas escolhidas comprou o item no período: não há com quem comparar. Escolha mais operações ou um período maior.',
        },
        {
          q: 'Por que o Resumo das colunas fechou (ou não abriu) sozinho?',
          a: 'Ele abre sozinho só com até **8 colunas** e enquanto a grade, com os cartões abertos, ainda mostra umas **5 linhas**. Em tela baixa, ou com as lojas uma a uma (mais de 8 colunas), ele fica fechado para sobrar espaço à grade. Clique em **Resumo das N colunas** para abrir ou fechar quando quiser: a sua escolha vale até recarregar a página.',
        },
        {
          q: 'Em que ordem vêm os cartões do Resumo das colunas?',
          a: 'Do **maior Ganho R$ para o menor**: primeiro as colunas que mais pagam acima da referência do **Comparar com** (a posição aparece no canto, **1ª de 94**). O fim da faixa são as que mais economizam — as que servem de referência para as outras.',
        },
        {
          q: 'O que é o “Ganho ÷ fat.” do Resumo das colunas?',
          a: 'O **Ganho R$** da coluna dividido pelo **faturamento** das lojas dela no período: quanto da receita vai no que se paga acima da referência. Ex.: **+1,87%** = de cada R$ 100 faturados, R$ 1,87 foram pagos acima da média. Fica alto (às vezes acima de 10%) em loja que **compra para outras** (o gasto é dela, o faturamento das outras) ou que tem **faturamento faltando** em algum mês do período.',
        },
        {
          q: 'Como vejo qual região compra mais caro?',
          a: 'Na aba **Comparativos**, escolha **Colunas: Região**. Cada coluna soma as lojas da região (pago somado ÷ quantidade somada) e é medida contra a média das lojas escolhidas; a linha acima da grade diz a coluna mais cara.',
        },
        {
          q: 'Como vejo as lojas que mais gastam com camarão (ou outro índice)?',
          a: 'Na aba **Por índice**, clique no nome da coluna **CAMARÃO**: a tabela ordena do maior para o menor % do faturamento, e o gráfico ao lado mostra o ranking. Para um item, marque-o no seletor **Índices** (a busca acha pelo nome ou pelo número).',
        },
        {
          q: 'O que é o % fat. da aba Por índice?',
          a: 'O que a loja pagou nos itens do índice dividido pelo faturamento dela, contando só os meses em que ela tem faturamento (um mês sem faturamento somaria no pago sem somar no faturamento). Loja sem faturamento no período mostra **—**.',
        },
        {
          q: 'Por que uma loja tem ⚠ ao lado do nome na aba Por índice?',
          a: 'Porque o pago no plano inteiro passa de **metade do faturamento** dela no período — o que não é normal. Costuma ser faturamento faltando ou baixo demais, ou um preço lançado na unidade errada. A loja continua na tabela para ser conferida.',
        },
        {
          q: 'Por que a média das linhas muda quando troco Linhas para Região?',
          a: 'Porque a régua é a das linhas da tabela. Por operação, a média soma só as lojas que compraram o índice; por região, cada região soma o faturamento de todas as suas lojas, inclusive as que não compraram aquele índice.',
        },
        {
          q: 'Como vejo a tabela com todos os números de um gráfico?',
          a: 'Clique em **Expandir**, no canto do cartão (aparece ao passar o mouse; no celular, fica sempre à vista). O cartão abre em tela cheia com o gráfico no alto e a **tabela completa** embaixo, com busca, filtros, ordenação, calculadora e **Exportar**. **Esc** ou o mesmo botão fecham.',
        },
        {
          q: 'Como vejo tudo o que uma loja comprou no período?',
          a: 'No cartão **Preço do item nas lojas**, escolha **Todos os itens** e expanda: a tabela traz uma linha por loja. Abra a loja (clique na linha) para ver as categorias e abra a categoria para ver os itens. A busca da tabela acha a loja.',
        },
        {
          q: 'Como vejo o preço de um item mês a mês, loja por loja?',
          a: 'No cartão **Preço do item mês a mês**, escolha o item e expanda: a tabela traz cada loja em cada mês, com o menor preço e o preço médio da rede no mês. Busque a loja para ver só ela.',
        },
        {
          q: 'Como comparo cada item com o ano anterior?',
          a: 'Expanda o cartão **Itens com mais gasto a mais**: a tabela traz o pago, a quantidade e o preço médio do período e da comparação (o que estiver em **Comparar com**), com a variação de cada um. Essa comparação usa todas as operações escolhidas, sem limitar às mesmas lojas.',
        },
        {
          q: 'Onde está o Nº do item no plano?',
          a: 'Na coluna **Nº no plano**, que começa escondida nas tabelas de itens: abra o botão de **colunas** da tabela e marque-a. O Excel da tabela sempre traz essa coluna.',
        },
        {
          q: 'O que é a Faixa ±40% no Preço do item nas lojas?',
          a: 'Marca a loja que pagou mais de 40% acima (**Acima da faixa**) ou menos de 40% abaixo (**Abaixo da faixa**) do **preço médio da rede inteira** no item. Abaixo da faixa costuma ser preço lançado em outra unidade; acima, um preço a negociar ou um erro de lançamento.',
        },
        {
          q: 'Como vejo os itens com mais gasto a mais de uma categoria só?',
          a: 'No cartão **Itens com mais gasto a mais**, escolha a categoria no seletor (ex.: **CARNES**). O ranking e a tabela expandida mostram só os itens dela; **Todas as categorias** volta a juntar tudo.',
        },
        {
          q: 'Como vejo só o gasto de cada categoria?',
          a: 'O cartão **Gasto por categoria** tem uma barra por categoria: a barra inteira é o pago, a parte azul é o que custaria pelo melhor preço da rede e a amarela é o gasto a mais; à direita, o pago e o % acima. Expandido, ele traz a árvore categoria → item, na ordem do plano: cada categoria com os totais dela e, ao abrir, os itens com menor e maior preço (e a loja de cada um), preço médio, quantidade e pago.',
        },
        {
          q: 'O que é a parte amarela das barras do Gasto por categoria?',
          a: 'É o **gasto a mais**: o que se pagou acima do que as mesmas compras custariam pelo menor preço pago na rede por produto, no mês. A parte azul é esse custo pelo melhor preço; somadas, dão o pago. Quanto maior a parte amarela da barra, mais a categoria ficou acima do melhor preço. Um item com preço fora do padrão (ex.: o preço do kg num item comprado por balde) pode inflar a parte amarela — a dica mostra quantos a categoria tem.',
        },
        {
          q: 'Por que o cartão Consumo não tem Todos os itens nem categorias?',
          a: 'Porque o consumo de itens diferentes não se soma: seriam kg com litros e unidades. O cartão mostra sempre um item — abre no que mais lojas consumiram — e o seletor lista só os itens, com a categoria embaixo do nome (digite a categoria na busca para ver os itens dela).',
        },
        {
          q: 'Como vejo o mês a mês de cada loja?',
          a: 'Expanda o cartão **Pago × melhor preço da rede** (ou **Acima do melhor preço, mês a mês**) e clique em **Por loja**, na barra da tabela. Aparece uma linha por loja com o período; clique na loja para ver os meses dela. **Geral** volta às lojas somadas.',
        },
        {
          q: 'Como vejo só uma categoria (ex.: camarão) nos cartões?',
          a: 'Nos cartões **Preço do item nas lojas** e **Preço do item mês a mês**, escolha no seletor a **categoria** (a opção com “Categoria inteira”), não um item. O gráfico e a tabela ficam só com os itens dela; expandida, a tabela vem com a categoria aberta.',
        },
        {
          q: 'Por que a linha da categoria (ou da loja) não mostra preço nem quantidade?',
          a: 'Porque somaria itens de unidades diferentes (kg, litro, unidade). A linha do grupo mostra só o que se soma: o pago, o gasto a mais e o % acima do melhor preço. Abra o grupo para ver o preço e a quantidade de cada item.',
        },
      ],
    },
  ],
}
