import type { ModuleFaq } from '@gia-cb/sdk/modules'
import { DICA_DA_REF, dicaDoSub, TITULO_SUB, type Sub } from './comparativos'
import {
  DICA_KPI,
  TEXTO_DESPERDICIO,
  TEXTO_LOJA,
  TEXTO_PCT,
  TEXTO_PORCIONAMENTO,
  TEXTO_CONTA,
  TEXTO_RENDIMENTO,
} from './helpers'
import { INDICES_PORCIONAMENTO } from './por-indice'
import { TEXTO_DIFERENCA, TEXTO_ESPERADO } from './preco-esperado'
import { REGRAS, REGRAS_DO_CADASTRO } from './validacoes'

// A FAQ é o treinamento de quem usa a tela (padrão 4: sem comparar com o sistema anterior).
// Os textos das colunas são os MESMOS das dicas dos títulos (padrão 25), de `helpers.ts`: no
// celular não há dica, e a explicação de cada coluna fica aqui.

const linhas = (textos: Record<string, { nome: string; dica: string }>) =>
  Object.values(textos)
    .map((t) => `- **${t.nome}** — ${t.dica}`)
    .join('\n')

/** As colunas de cada loja na aba Comparativos, com o mesmo texto das dicas (padrão 25). */
const colunasDoComparativo = (plano: 'porcionamento' | 'desperdicio') =>
  (['base', 'valor', 'delta', 'ganho'] as Sub[])
    .map(
      (sub) =>
        `- **${TITULO_SUB[plano][sub]}** — ${dicaDoSub(plano, sub, 'a referência').replace(/\n/g, ' ')}`
    )
    .join('\n')
/** Os índices do Porcionamento na aba Por índice, com o mesmo texto das dicas (padrão 25). */
const indicesDoPorcionamento = INDICES_PORCIONAMENTO.map(
  (e) =>
    `- **${e.rotulo}** — ${e.dica}${e.bom === 0 ? ' Sem cor: nem maior nem menor é melhor.' : e.bom === 1 ? ' Maior é melhor.' : ' Menor é melhor.'}`
).join('\n')

/** As regras da aba Validações, com o mesmo texto das dicas das colunas (padrão 25). */
const regrasDe = (lista: { rotulo: string; curto: string; dica: string }[]) =>
  lista.map((r) => `- **${r.rotulo}** (coluna **${r.curto}**) — ${r.dica}`).join('\n')

const referenciasDoComparativo = (plano: 'porcionamento' | 'desperdicio') =>
  (['media', 'melhor', 'pior'] as const)
    .map(
      (k) =>
        `- **${k === 'media' ? 'Média' : k === 'melhor' ? 'Melhor' : 'Pior'}** — ${DICA_DA_REF[plano][k].replace(/\n/g, ' ')}`
    )
    .join('\n')

export const faq: ModuleFaq = {
  summary:
    'Os **Dashboards de Porcionamento e Desperdícios** mostram, por loja e por mês, o **porcionamento** das proteínas (quanto do Kg liberado virou porção e o preço real do Kg) e o **desperdício** (o que foi jogado fora, em quantidade e em R$). Escolha o **plano**, as **lojas** e o **período** e clique em **Consultar**: a **Visão geral** mostra os números do período e os gráficos, e cada gráfico abre em **tela cheia** com a tabela completa; a aba **Comparativos** põe as lojas lado a lado, item a item, contra a média, a melhor ou a pior loja da seleção; a **Por índice** faz o ranking das lojas em cada índice, com um gráfico ao lado; e a **Validações** aponta o que não fecha nos planos (somas, preços, custos, meses sem plano). A tela só consulta: nada é gravado.',
  sections: [
    {
      id: 'como-usar',
      title: 'Como consultar',
      content: `
## Plano, lojas e período

1. No alto, escolha o **plano**: **Porcionamento** ou **Desperdícios**.
2. Em **Selecionar lojas**, marque as lojas. Dá para buscar pelo nome, pelo número ou pela
   região, e marcar uma região inteira em **Por região**. A loja de teste (999) não entra no
   **Selecionar todas**.
3. Escolha o **período**: um mês, ou de um mês até outro — o botão de calendário ao lado do
   mês abre o **até** e, de novo, volta para um mês só. Depois, clique em **Consultar**.

A tela abre com as lojas do seu acesso marcadas e o período de janeiro até o mês atual. Trocar
o plano **não** pede nova consulta: o período e as lojas valem para os dois planos. Depois da primeira
consulta, a barra de filtros fica numa linha só, para sobrar espaço para a Visão geral.

## A Visão geral

Depois de consultar, a tela mostra a **Visão geral** do plano, de cima para baixo:

1. **Desempenho geral**: quatro números do período (ver **Os números do topo**, abaixo), cada um
   com a seta da variação e, no computador, o risquinho do mês a mês.
2. **Evolução**: o mês a mês do período ao lado do mesmo mês da comparação.
3. **Composição**: do que é feito o resultado (as partes do rendimento, ou as contas
   e os itens do desperdício).
4. **Desempenho das lojas**: cada loja ao lado das outras. No
   aproveitamento, as lojas **mais abaixo** e **mais acima** (ver **Aproveitamento real por loja**,
   em *Como as contas são feitas*); no preço do Kg, cada loja contra o **esperado** (ver **Preço real do Kg por loja**, em *Como as contas são
   feitas*). Em Desperdícios, **quem mais desperdiça num mês normal** e os **meses a conferir** (ver
   **Desperdício por loja**, na mesma seção).

Os gráficos aparecem conforme você rola a tela: cada um se desenha quando chega à vista.

## Comparar com

Em **Comparar com**, escolha **Ano anterior** (os mesmos meses, um ano antes) ou **Período
anterior** (os meses logo antes do período, a mesma quantidade). A variação compara **cada loja
com ela mesma, no mês correspondente**: o loja-mês que não tem o mês da comparação (loja nova,
plano ainda não lançado) fica fora da variação, e a linha do Desempenho geral diz quantos. O **mês
em andamento** também fica fora da variação, porque ainda não terminou; os números continuam com ele.

## Baixar os dados de um cartão

O botão **Baixar os dados em Excel** (a seta para baixo), no canto de cada cartão, baixa os números
daquele gráfico. Com mouse ele aparece ao passar no cartão; no celular está sempre à vista. O que vem
em cada arquivo está em **Exportar para o Excel**.

## A tela cheia de cada cartão

O botão **⤢** no canto de cada cartão abre a **tela cheia**: o gráfico no alto e, embaixo, a
**tabela completa**, com busca, filtros, calculadora, colunas e **Exportar**. Cada cartão leva a
uma tabela:

- **Porcionamento**: *Aproveitamento, mês a mês* → **Plano Individual** (todos os percentuais, Kg
  e preços, mês a mês); *Kg liberado, mês a mês* → **BD Porcionamento** (a lista por loja, mês e
  item); *Rendimento por item* → **Plano Consolidado** (o período inteiro); *Aproveitamento real
  por loja* → **Plano Comparativo** (todos os atributos, loja a loja); *Preço real do Kg por
  loja* → a lista das lojas com o liberado, o aproveitamento, os dois preços, o esperado, a
  diferença e se a loja entra no gráfico.
- **Desperdícios**: *Desperdício mês a mês* → **Plano Individual**; *Ano a ano* → **Comparativo
  Anos** (todos os anos com dado, sempre nos **mesmos meses** do período: escolhendo jan a
  mar/2026, cada ano mostra o seu jan a mar); *Desperdício por conta* → **Plano Consolidado**
  (com a menor, a média e a maior perda entre as lojas); *Itens que mais pesam* → a lista dos
  itens, do maior valor para o menor; *Desperdício por loja* → **Comparativo Lojas** (loja a loja).

A tabela é buscada quando a tela cheia abre; ao abrir de novo, ela aparece na hora. Para voltar,
use o botão de fechar ou a tecla Esc.

## Rendimento por item

O cartão mostra, para cada item, em que virou o que foi **liberado**. A faixa tem sempre o mesmo
comprimento, para comparar a proporção entre os itens: azul é a porção nobre, verde a secundária, amarelo o subproduto e **cinza a perda**.
Os itens com mais Kg liberado vêm primeiro; a tela cheia mostra todos.

${Object.values(TEXTO_RENDIMENTO)
  .map((t) => `- **${t.titulo}** — ${t.dica}`)
  .join('\n')}

Cada peso aparece na unidade do tamanho dele: **t** a partir de mil Kg, **kg** a partir de 1 Kg e **g**
abaixo disso. Um traço (—) quer dizer que o plano não lançou nada naquela parte. Perda alta não é sempre
problema: parte dela é a limpeza do item (casca, osso, gordura). **Perda negativa** quer dizer que
o plano lançou mais Kg aproveitado do que liberado: confira na aba **Validações**. No celular, os
pesos ficam embaixo da faixa, com **Sec.** para secundário e **Sub.** para subproduto.

## Contas e itens

Nas tabelas da tela cheia, cada **conta** do plano (1 PROTEÍNAS, 2 CALDAS…) é uma linha que abre e
fecha, com os **itens** dela dentro. As contas começam fechadas: clique na linha (ou na seta) para
abrir uma, ou em **Abrir todas** para ver todos os itens. A coluna Conta / item fica parada quando
você rola para o lado, e a conta aberta fica no alto enquanto os itens dela rolam. No celular não há
tabela: cada conta e cada item é um **cartão** (veja **No celular**).

A linha da conta mostra a **conta inteira**, mesmo durante uma busca:

- **Porcionamento**: os Kg somados; os percentuais e os preços são calculados sobre essas somas (não
  é a média dos itens).
- **Desperdícios**: só o **Valor** em reais. A quantidade, o custo, a menor e a maior perda são de
  cada item e ficam com um traço (—) na conta, porque os itens têm medidas diferentes (kg, litro,
  unidade).

A **busca** procura no nome da conta e do item, e abre sozinha as contas que têm o que você procura.
Os **filtros por coluna** olham só as linhas que estão à vista: use **Abrir todas** antes de filtrar
os itens. O **BD Porcionamento** continua uma lista, com uma linha por loja, mês e item.
      `,
    },
    {
      id: 'numeros',
      title: 'Os números do topo',
      content: `
## Porcionamento

- **Aproveitamento real** — ${DICA_KPI.real} A seta vem em **pontos percentuais** (p.p.).
- **Aproveitamento global** — ${DICA_KPI.global} A seta vem em pontos percentuais.
- **Kg liberado** — ${DICA_KPI.liberado}
- **Preço real do Kg** — ${DICA_KPI.precoReal} Cair é bom (seta verde).

## Desperdícios

- **Valor desperdiçado** — ${DICA_KPI.valor} Cair é bom (seta verde).
- **Por loja, por mês** — ${DICA_KPI.porLojaMes} A seta compara com a mesma média na comparação.
- **Itens com perda** — ${DICA_KPI.itens}
- **Lojas com perda** — ${DICA_KPI.lojas} Este não tem seta: ao lado aparece quantas lojas lançaram na comparação.

## A seta

Verde é melhora e vermelho é piora: no aproveitamento, subir é bom; no preço e no desperdício,
cair é bom. Sem a comparação (nenhum plano no período comparado), aparece um traço.

A seta compara só os **meses já terminados**. O número ao lado é do período inteiro, com o mês em
andamento. Se o período tem só o mês em andamento, aparece “mês em andamento, sem variação”.
      `,
    },
    {
      id: 'contas',
      title: 'Como as contas são feitas',
      content: `
## Percentuais (porcionamento)

O percentual de uma linha que junta várias lojas ou meses é **a soma do Kg ÷ a soma do Kg
liberado**. Ele nunca é a soma (nem a média simples) dos percentuais de cada loja: uma loja que
porcionou 10 Kg não pesa o mesmo que uma que porcionou 10 toneladas.

- **Aproveitamento Real** = Rendimento Nobre + Rendimento Secundário.
- **Aproveitamento Global** = Aproveitamento Real + Rendimento Subproduto.

## Aproveitamento real por loja

O cartão mostra as cinco lojas **mais abaixo** e as cinco **mais acima** das lojas escolhidas
juntas. Escolha um item para ver só ele.

- Ao lado do nome, a **linha dos meses** da loja no período; a **tracejada** são as lojas escolhidas
  juntas no período inteiro. Ela diz se a loja está sempre assim ou se foi um mês só. Cada loja tem
  a sua escala: para comparar duas lojas, use o percentual.
- À direita, o **Aproveitamento Real** da loja e, embaixo, a diferença em **pontos percentuais**:
  vermelho com **−** aproveita menos; verde com **+** aproveita mais.
- **Fora da comparação**: a loja que liberou menos de **10% do Kg liberado médio por loja** (com
  poucos quilos, o percentual não diz nada) e a com aproveitamento de **0%** ou **acima de 100%**,
  que é lançamento a conferir (⚠). O cartão diz quantas são. Elas continuam no percentual das lojas
  juntas e na tabela.
- O mês com aproveitamento de 0% ou acima de 100% interrompe a linha da loja, mas conta no
  percentual dela.
- Em **tela cheia** aparecem todas as lojas, em páginas, e os nomes das que ficaram de fora.

## Preço do Kg

- **Preço de Compra**: com mais de uma loja ou mês, é a média ponderada pelo Kg liberado (as
  linhas sem preço não entram).
- **Preço Real** = Preço de Compra ÷ Aproveitamento Real (%). É quanto custa o Kg que virou
  porção: com 80% de aproveitamento, o Kg de R$ 64,00 sai a R$ 80,00.

## Aproveitamento, mês a mês

- **O número grande**: o aproveitamento do período inteiro. Escolha **Real**, **Global** ou **Nobre**.
- **A seta**: a diferença em pontos percentuais (p.p.) contra a comparação, só nas lojas que têm plano
  nos dois meses e sem o mês em andamento, como no topo. Verde = subiu; vermelho = caiu.
- **Melhor mês** e **Pior mês**: o maior e o menor percentual do período. O mês em andamento não conta.
- **A linha**: o percentual de cada mês. A **tracejada** é o mês correspondente da comparação, com
  todas as lojas que tinham plano nele. Uma loja nova muda a linha, mas não a seta; por isso as duas
  podem dizer coisas diferentes.
- **A escala não começa no 0%**: ela fica perto dos valores, para a diferença aparecer. Embaixo do
  gráfico está escrito de quanto a quanto ela vai.
- **Ponto vazado**: o mês em andamento, que ainda pode mudar.

Para ver o percentual escrito em cada mês, abra o cartão em tela cheia. Com um mês só no período,
aparece o número, sem a linha.

## Kg liberado, mês a mês

Cada mês é uma coluna, com o **total do mês** escrito em cima. A coluna tem duas partes, para loja
nova não parecer aumento:

- **Embaixo, o azul forte**: as lojas que têm plano no mês **e** no mês correspondente do ano
  anterior (ou do período anterior, conforme o **Comparar com**).
- **Em cima, o azul apagado**: as lojas que não tinham plano naquele mês da comparação.
- **O risco**: quanto as **mesmas lojas** (o azul forte) liberaram no mês da comparação. Azul forte
  acima do risco = elas liberaram mais.
- **O %** embaixo do mês é a variação só dessas lojas. Conta: Kg das mesmas lojas no mês ÷ Kg delas
  no mês da comparação − 1.
- O **mês em andamento** sai apagado, sem risco e com **parcial** no lugar do %, porque ainda
  não terminou. Um **—** quer dizer que nenhuma loja tem plano nos dois meses.

No celular, cada mês é uma barra deitada, com o total e o % à direita. Com muitos meses, só parte
deles leva os números escritos; os outros estão na tabela da tela cheia.

## Preço real do Kg por loja

O cartão compara cada loja com o **esperado**, porque o preço do Kg depende do que a loja
porciona: quem só trabalha itens baratos pareceria barata sem ser.

- **Esperado** — ${TEXTO_ESPERADO} Com um item só escolhido, é o preço das lojas escolhidas juntas
  naquele item.
- **Diferença** — ${TEXTO_DIFERENCA} Vermelho com **+** é mais cara; verde com **−** é mais barata.
- A linha do meio é o esperado de cada loja; a barra para a **direita** é mais cara, para a
  **esquerda**, mais barata. A lista começa pela mais cara.
- **Fora da conta**: os preços de compra **fora da curva** (abaixo de ⅓ ou acima de 3× a mediana do
  item, a regra da aba **Validações**). Um preço digitado errado mudaria a loja e o esperado.
- **Fora do gráfico**: a loja que liberou menos de **10% do Kg liberado médio por loja**, a que tem
  o aproveitamento **fora de 0–100%** e a que não tem preço. Elas ficam no fim da tabela do cartão
  expandido, com o motivo na coluna **No gráfico**.

## Desperdício mês a mês

Cada mês é uma coluna, com o **total do mês** escrito em cima, em R$ mil. A coluna tem duas partes,
para um lançamento errado não parecer desperdício da rede inteira:

- **Embaixo, o azul cheio**: as lojas em **mês normal**.
- **Em cima, o listrado**: as lojas com o **mês fora da curva**, acima de 3× a mediana dos meses
  dela no período. É a regra da aba **Validações** e costuma ser lançamento a conferir. Precisa de
  4 meses ou mais com desperdício. Num **período curto** (menos de 4 meses), vale a mediana dos meses
  do período e da comparação **juntos**; com um mês só, nada aparece listrado.
- **O %** embaixo do mês compara com o mês correspondente do ano anterior (ou do período anterior,
  conforme o **Comparar com**). Entram só as lojas com os **dois meses normais**. Conta: R$ dessas
  lojas no mês ÷ R$ delas no mês da comparação − 1.
- O **mês em andamento** sai apagado e com **parcial** no lugar do %. Um **—** quer dizer que não
  há o que comparar.

A seta do **Valor desperdiçado**, no topo, conta **todos** os lançamentos, também os fora da curva.
Por isso ela pode ser bem diferente dos % do gráfico. Para ver quais são as lojas e os meses, abra a
aba **Validações**; com o mouse sobre a coluna, aparecem as três maiores do mês.

## Ano a ano

O cartão compara o período com os **mesmos meses do ano anterior**, sempre, mesmo com o
**Comparar com** em **Período anterior**. Em cima, o valor dos dois anos e quanto mudou: **▼ verde**
quer dizer que caiu, **▲ vermelho** que subiu. Embaixo, o botão escolhe o que ver:

- **Contas**: quanto cada conta do plano subiu ou caiu, da que mais subiu para a que mais caiu. As
  diferenças somam a mudança dos dois totais de cima.
- **Lojas**: quantas lojas desperdiçaram menos e quantas desperdiçaram mais, com as que **mais
  subiram** e as que **mais caíram**. Entra a loja com ao menos **metade dos meses** para comparar.

Em cada linha, a barra parte do meio: para a **direita**, em vermelho, desperdiçou **mais**; para a
**esquerda**, em verde, desperdiçou **menos**. Ao lado ficam o valor de cada ano (no celular, só a
diferença), a **Diferença** em reais e o **%**. Conta do %: valor deste ano ÷ valor do ano anterior
− 1. Quando o valor triplicou ou mais, aparece quantas **vezes** ele é (**9,6×**); **nova** quer dizer
que não havia valor no ano anterior.

A comparação usa **cada loja com ela mesma, no mesmo mês**. Ficam fora o **mês em andamento**, os
meses **fora da curva** (acima de 3× a mediana dos meses da loja no ano, a regra da aba
**Validações**) e o mês que a loja só tem num dos dois anos. O **Total lançado**, embaixo, é tudo o
que foi lançado nos mesmos meses, com esses casos. Num **período curto**
(menos de 4 meses), a mediana é a dos meses dos **dois anos juntos**; com um mês só, não há como separar
um lançamento errado, e o cartão avisa. Num período com mais de 12 meses, valem os 12
últimos.

## Desperdício por conta

Uma linha para cada conta do plano, da que mais pesa para a que menos pesa:

- **Conta** — ${TEXTO_CONTA.conta}
- **A linha dos meses** — ${TEXTO_CONTA.meses} No celular, fica ao lado do nome da conta.
- **Valor** — ${TEXTO_CONTA.valor}
- **%** — ${TEXTO_CONTA.parte}
- **A variação** (**vs. 2025**, por exemplo) — ${TEXTO_CONTA.variacao} São as mesmas lojas do
  **Desperdício mês a mês**. **Sem base** quer dizer que não houve essa conta na comparação.

O **Valor** e a **linha** contam todos os lançamentos, também os **fora da curva**: um salto na
linha pode ser lançamento a conferir na aba **Validações**. Com o mouse sobre a conta, aparecem o
valor inteiro, o mês de pico e quanto veio de meses fora da curva. Na tela cheia, a tabela mostra a
**categoria** de cada item.

## Desperdício por loja

O cartão tem duas listas, com páginas. No celular, uma fica embaixo da outra.

**Quem mais desperdiça num mês normal**, da que mais joga fora para a que menos joga:

- **Loja** — ${TEXTO_LOJA.loja}
- **A linha dos meses** — ${TEXTO_LOJA.meses} No celular, fica ao lado do nome da loja.
- **Por mês** — ${TEXTO_LOJA.valor}
- **× média** — ${TEXTO_LOJA.vezes}
- **A variação** (**vs. 2025**, por exemplo) — ${TEXTO_LOJA.variacao} Precisa de 4 meses em comum
  (ou de todos, num período menor); sem isso, aparece **—**.

**Meses a conferir**, do maior valor para o menor:

- **Mês** — ${TEXTO_LOJA.mes}
- **Valor** — ${TEXTO_LOJA.valorDoMes}
- **Passou** — ${TEXTO_LOJA.passou}

É a regra do **Mês fora da curva** da aba **Validações**: precisa de 4 meses ou mais com desperdício
na loja. Num **período curto**, os meses do período e da comparação contam juntos; a aba **Validações**
olha só o período e, com menos de 4 meses, não marca nenhum. Esses meses ficam fora da primeira lista, para um lançamento errado não pôr a loja no topo.
O **mês em andamento** também não entra no valor por mês, a não ser quando a loja só tem ele. O
total lançado, com todos os meses, está na tabela da **tela cheia**.

## Desperdícios

- **Valor** = quantidade jogada fora × custo da unidade, em **todas as categorias**
  (DESPERDÍCIO, INSUMO, ITEM DE PRODUÇÃO, SOBREMESA). O custo é o do **cadastro do item**, o mesmo
  em todos os meses e lojas; item sem custo no cadastro sai com R$ 0,00.
- A quantidade de cada item está na medida dele (Kg, litro, unidade, fatia). Por isso o resumo ao
  lado do título soma só o **valor em R$**.
- **Menor perda**, **Perda média** e **Maior perda** são calculadas entre as lojas da consulta
  que perderam algo do item, **no período escolhido**. A média é o total do item ÷ essas lojas.
- Os valores aparecem como estão lançados no plano: um mês com valor muito acima dos outros
  costuma ser lançamento a conferir na loja.
      `,
    },
    {
      id: 'colunas',
      title: 'O que é cada coluna',
      content: `
## Porcionamento

${linhas(TEXTO_PORCIONAMENTO)}

Os percentuais: ${TEXTO_PCT}

No **Plano Consolidado**, as colunas vêm em três blocos: **%** (os percentuais), **Kg** (as
quantidades, com a Quantidade Liberada) e **R$** (o Preço de Compra e o Preço Real do Kg). No
**Plano Individual**, cada mês traz os mesmos atributos, um ao lado do outro: Aprov. Global (%)
e (Kg), Aprov. Real (%) e (Kg), Liberado (Kg), os três rendimentos em % e Kg e os dois preços. O
nome do mês fica no meio do bloco dele; o menu de colunas (o botão de colunas da barra) mostra o
mês de cada coluna. No **Plano Comparativo**, cada loja traz os mesmos 13 atributos do mês no Plano Individual.
Com muitas lojas, a tabela fica com centenas de colunas e leva alguns segundos para aparecer
e para responder à busca; para comparar poucas lojas, escolha só elas no filtro de lojas. No **BD Porcionamento**, cada linha é uma loja, um mês e um item, com o Atributo
(Aproveitamento Real), o %, o Kg, o Liberado e os dois preços.

## Desperdícios

${linhas(TEXTO_DESPERDICIO)}

No **Plano Individual**, cada mês mostra Quantidade, Valor e Custo médio; no **Comparativo
Anos**, cada ano mostra Quantidade e Valor; no **Comparativo Lojas**, cada loja mostra Valor e
Quantidade.

Passe o mouse no título de uma coluna para ver o mesmo texto na tela.
      `,
    },
    {
      id: 'comparativos',
      title: 'A aba Comparativos',
      content: `
## O que ela mostra

As abas **Visão geral**, **Comparativos**, **Por índice** e **Validações** ficam logo abaixo da barra
de filtros. A **Comparativos** compara as **lojas escolhidas entre si**: o plano fica nas linhas — o **Total do
plano** no alto e cada **conta**, que abre (na seta ou num clique na linha) nos itens dela — e
cada loja vira uma **coluna**. **Abrir todas** abre as contas de uma vez; a busca acha uma conta
ou um item pelo nome.

## Lojas selecionadas: Média, Melhor e Pior

O bloco azul, antes das lojas, traz a régua de cada linha, sempre calculada **com as lojas**
(mesmo com as colunas por região ou estado). Linha com menos de duas lojas não tem régua (—).

**Porcionamento**
${referenciasDoComparativo('porcionamento')}

**Desperdícios**
${referenciasDoComparativo('desperdicio')}

## As colunas de cada loja

**Porcionamento**
${colunasDoComparativo('porcionamento')}

**Desperdícios**
${colunasDoComparativo('desperdicio')}

O **Ganho R$** de **R$ 500 ou menos** (para mais ou para menos) fica em branco: é pequeno demais
para pesar.

## As cores

**Verde** = a coluna está **melhor** que a referência (aproveita mais, ou desperdiça menos);
**vermelho** = pior; quanto mais forte, mais longe. No Porcionamento, os degraus são **0,5**, **2**,
**5** e **10 p.p.**; em Desperdícios, a distância relativa (Δ ÷ referência) de **5%**, **10%**,
**25%** e **50%**. Perto da referência, sem cor.

## O ⚠ no aproveitamento

Uma loja com o aproveitamento real **em 0% ou acima de 100%** num item tem o lançamento a
conferir (aproveitado em branco, ou maior que o liberado). Ela aparece com **⚠**, continua na
**Média** (o Kg soma), mas **não entra no Melhor nem no Pior** e fica sem Δ, sem cor e sem Ganho.
A linha acima da grade diz quantos loja-item estão assim.

## Os controles

- **Comparar com** — a régua do Δ e do Ganho: **Média**, **Melhor** ou **Pior**. A coluna
  escolhida fica em destaque no bloco azul.
- **Mostrar** — **Tudo** (três colunas por loja), só o **% real** (ou o **R$/mês**), só o **Δ**,
  ou só o **Ganho R$**.
- **Colunas** — uma coluna por **Loja**, por **Região** ou por **Estado** (as lojas somadas).
- **Resumo das N colunas** — um cartão por coluna, do maior Ganho R$ para o menor: o Ganho, o Δ
  no total do plano, o item que mais pesa (ou onde a coluna mais economiza) e os números do
  total. Abre sozinho com até 8 colunas, enquanto a grade ainda mostra umas 5 linhas; o botão o
  abre ou fecha a qualquer momento.

A linha acima da grade soma o Ganho das colunas do lado ruim (“aproveitamento abaixo da média
das lojas em 41 colunas: R$ 1,3 mi em compra”) e avisa as lojas escolhidas sem plano no período,
que ficam de fora. Passe o mouse numa célula para ver todos os números dela.
      `,
    },
    {
      id: 'por-indice',
      title: 'A aba Por índice',
      content: `
## O que ela mostra

O **ranking das lojas escolhidas em cada índice**: uma **linha por loja** (ou por região, ou por
estado, com as lojas somadas) e uma **coluna por índice**. Ao lado, o **gráfico** do índice que
ordena a tabela, com a **média das linhas** como régua tracejada. A aba abre com os **piores
primeiro**: no Porcionamento, o menor Aproveitamento real; em Desperdícios, o maior desperdício
total.

## Os índices do Porcionamento

${indicesDoPorcionamento}

## Os índices de Desperdícios

- **Total** — quanto a loja jogou fora **por mês**, somando todas as contas. Conta: valor jogado
  fora (quantidade × custo do cadastro) ÷ meses com perda lançada na loja.
- **Uma coluna por conta** do plano (Proteínas, Caldas, Pré-preparos…) — o mesmo R$ por mês, só
  com os itens da conta, dividido pelos mesmos meses da loja. Menor é melhor.

Região e estado somam as lojas: Σ valor ÷ Σ meses.

## A média das linhas

A primeira linha da tabela, fixa no alto: a **mesma conta com as linhas somadas** (Σ Kg ÷ Σ Kg
liberado; Σ valor ÷ Σ meses). No **Kg liberado**, a média simples das linhas.

## Cores, ordem e pouco volume

- **Verde** marca o melhor e **vermelho** o pior de cada coluna. **Rendimento Secundário**,
  **Subproduto** e **Kg liberado** ficam sem cor: mais não é melhor nem pior.
- **Clique no nome de um índice** para ordenar pelos **piores** dele; de novo, pelos melhores; e
  uma terceira vez para voltar à ordem da lista. A seta mostra o sentido.
- **Pouco volume** (Porcionamento): a loja que liberou menos de **10% do Kg liberado médio por
  linha** ganha a marca **pouco volume**, vai para o **fim da ordem** e fica **sem cor** —
  continua na tabela e na média. Com poucos quilos, o percentual não diz nada (ex.: 15 kg no
  ano, com tudo aproveitado, dão 100%).
- O aproveitamento em **0%** ou **acima de 100%** aparece com **⚠** (lançamento a conferir), sem
  cor e fora do melhor e do pior.
- Linha sem valor no índice fica com **—** e sempre no fim.

## Os controles

- **Índices** — quais índices viram coluna (todos, ao abrir).
- **Mostrar** — o **valor** (no Desperdício, **R$/mês**) ou o **Δ média**: a distância até a
  média das linhas (em pontos percentuais nos %, em R$ no preço e no desperdício). No Δ, a cor
  segue os degraus dos Comparativos (**0,5**, **2**, **5** e **10 p.p.**; **5%**, **10%**, **25%**
  e **50%** de distância relativa).
- **Linhas** — por **Loja**, **Região** ou **Estado**.
- **Com gráfico** | **Só a tabela** — liga ou desliga o gráfico ao lado. Numa tela mais estreita,
  **Ver: Tabela | Gráfico** mostra um de cada vez, e os controles ficam em **Ajustes**.

Passe o mouse numa célula para ver os números dela (o valor, a média, o Δ, o Kg liberado ou o R$ no
período e os meses com perda).
      `,
    },
    {
      id: 'validacoes',
      title: 'A aba Validações',
      content: `
## O que ela mostra

O que **não fecha nos próprios planos**, para a loja conferir e corrigir o lançamento. Valem as
lojas e o período da consulta e o plano escolhido na barra. **Ver** troca entre duas vistas:

- **Lançamentos** — o que é **da loja**: uma linha por **mês e loja** com algo a conferir, a
  coluna **Conferir** (“2 de 6” = 2 das 6 regras com caso; **✓ ok** = nada) e uma coluna por
  regra com a **quantidade de casos** (**✓** quando não há). O **clique na linha** abre os casos,
  item a item, com o que foi lançado e com o que foi comparado; **Abrir todas** abre todas.
- **Cadastro** — o que é **do item** e se corrige uma vez só, no cadastro do plano: uma linha por
  item, com quantos lançamentos e quantas lojas têm o problema.

## As regras do Porcionamento (Lançamentos)

${regrasDe(REGRAS.porcionamento)}

Os Kg são somados por loja, mês e item (Coco Bambu e Vasto do mesmo número juntos).

## As regras de Desperdícios (Lançamentos)

${regrasDe(REGRAS.desperdicio)}

## A vista Cadastro

No **Porcionamento**, os itens com problema de preço, juntos:

${regrasDe(REGRAS_DO_CADASTRO.porcionamento)}

Em **Desperdícios**:

${regrasDe(REGRAS_DO_CADASTRO.desperdicio)}

O item **sem custo no cadastro** entra com **R$ 0** em toda a tela (Visão geral, Comparativos e
Por índice). A coluna **Perda pelo custo do plano** mostra quanto essa perda daria pelo custo
lançado no plano (quantidade × custo do plano), só como referência: ela **não entra** nos números.

## Os controles

- **Regras** — quais regras contam no **Conferir** e viram coluna (todas, ao abrir).
- **Mostrar** — **Só com casos** (ao abrir) ou **Todas** as lojas e meses, inclusive os que
  batem.
- A busca da tabela procura loja, mês ou item.

O **Mês sem plano** vale do primeiro mês da loja no período até o **mês corrente**: o mês que ainda
está em entrega aparece enquanto o plano não chega.
      `,
    },
    {
      id: 'exportar',
      title: 'Exportar para o Excel',
      content: `
## Baixar os dados de um cartão

Na **Visão geral** e no gráfico da aba **Por índice**, o botão **Baixar os dados em Excel** no canto
do cartão baixa os **números do
gráfico**, com o período e as lojas da consulta:

- **Todas as linhas**, também as que não cabem na página do cartão, e número como número: dá para
  somar e ordenar no Excel.
- O que estiver escolhido no cartão vale no arquivo: o aproveitamento **Real, Global ou Nobre** e o
  **item** dos cartões por loja (ele aparece na 2ª linha da planilha).
- **Desperdício por loja** traz duas planilhas, **Mês normal** e **Meses a conferir**. **Ano a ano**
  também: **Contas** e **Lojas**.
- Nos cartões com gráfico desenhado (os mês a mês e o **Itens que mais pesam**), a planilha
  **Gráfico** traz a imagem dele como estava na tela.
- No **Preço real do Kg por loja**, a soma do Kg pode ser menor que a dos outros cartões: entram só os
  Kg que têm preço, sem os meses com o preço fora da curva.
- No mês a mês, a coluna **Situação** diz se o mês já terminou ou está em andamento.

Para a tabela completa do plano, com todos os atributos, abra a **tela cheia** e use o **Exportar**.

## Exportar

O botão **Exportar** da barra da tabela, na tela cheia de cada cartão, baixa a tabela em Excel: uma linha por item, com a
conta numa coluna (para filtrar e somar no Excel) e as mesmas colunas da tela. Ele leva os
itens da **busca** da tabela, também os das contas fechadas. No **BD Porcionamento**,
leva as linhas que os filtros da tabela deixam. O Excel sai com a mesma permissão de ver a
tela.

Na aba **Comparativos**, o **Exportar** baixa todas as linhas do plano (abertas ou não, ou só as
da busca), com a Média, a Melhor e a Pior e as colunas que o **Mostrar** deixa, contra a régua do
**Comparar com**. O Δ do Porcionamento vai em pontos percentuais.

Na aba **Por índice**, o **Exportar** baixa a **média das linhas** e todas as linhas, na ordem da
tela, com a posição, o valor e o Δ média de cada índice escolhido (o Δ dos % em pontos
percentuais) e, no Porcionamento, a marca de **pouco volume**; em Desperdícios, também o
desperdício total no período e os meses com perda.

Na aba **Validações**, o **Exportar** de **Lançamentos** baixa **um caso por linha** (mês, loja,
regra, item, o que conferir, o valor lançado e a referência), das linhas da busca e só das regras
marcadas. O de **Cadastro** baixa um item por linha, com as mesmas colunas da tela.
      `,
    },
    {
      id: 'celular',
      title: 'No celular',
      content: `
## Filtros que recolhem

No celular, os filtros ficam um embaixo do outro. Ao clicar em **Consultar**, a barra de
filtros **se recolhe** para a tela ficar com a Visão geral; a **seta** do cabeçalho a reabre para
uma nova consulta. Se faltar algo (nenhuma loja marcada), a barra fica aberta.

## A escolha da aba

**Visão geral**, **Comparativos**, **Por índice** e **Validações** ficam num seletor logo abaixo dos
filtros: toque nele e escolha a aba.

## Sem dicas

No celular não aparecem as dicas dos números, dos títulos e dos botões: a explicação de cada
número está em **Os números do topo** e a de cada coluna em **O que é cada coluna**, acima. Os
cartões ficam um embaixo do outro e a tela rola inteira (com o aparelho deitado também).

## Os ícones

No celular, as opções da tabela aparecem só com o ícone, na mesma linha. Cada tabela mostra os que valem
para ela:

- **setas em círculo** — **Atualizar**, busca os números de novo;
- **colunas** — escolhe o que cada cartão mostra;
- **calculadora** — soma os números que você tocar;
- **duas setas, para cima e para baixo** — **Abrir todas** as contas; toque de novo para fechar;
- **duas setas para os cantos** — abre em tela cheia; na tela cheia, as setas para dentro voltam;
- **seta para baixo** — baixa em Excel: na linha da tabela é o **Exportar**, com a tabela inteira; no
  canto do gráfico, são os números dele;
- **controles deslizantes** — os **Ajustes** da aba **Por índice**.

## Cartões no lugar das tabelas

Com o celular em pé, nenhuma tabela precisa rolar para o lado: cada linha vira um **cartão**, com o
nome de cada número em cima dele.

Na **tela cheia** de um cartão da Visão geral, toque no nome da **conta** para ver os cartões dos
itens dela. Quando a tabela tem muitos meses ou lojas, um seletor no alto (**Mês** ou **Loja**)
escolhe qual deles os cartões mostram: começa no último mês, ou na primeira loja. **Ver mais** abre
os outros números do cartão. O **Exportar** leva todos os meses e todas as lojas, não só os escolhidos.
Com o aparelho deitado, se a tela for larga o bastante, a tabela volta.

Na aba **Comparativos**, os controles viram seletores, dois por linha. Há um cartão para o total, um
para cada conta e, tocando no nome da conta, um para cada item. Ele mostra a **Média**, a **Melhor**
e a **Pior** e, embaixo, as lojas (ou regiões, estados) com o **maior Ganho R$ primeiro**. Com mais
de cinco, aparecem três, e **Ver as N lojas** abre todas. Os números e as réguas estão explicados em
**A aba Comparativos**.

Na aba **Por índice**, cada linha vira um **cartão** com os índices um embaixo do outro. Os
controles ficam em **Ajustes** (o ícone dos controles deslizantes), com **Ordenar por** e **Primeiro** (o maior ou o menor) no lugar
do clique no título, e **Ver: Tabela | Gráfico** troca a tabela pelo ranking.

Na aba **Validações**, cada mês e loja vira um **cartão** com as regras que têm caso; **Ver os
casos** abre a lista, item a item. A vista **Cadastro** mostra um cartão por item.
      `,
    },
  ],
  qa: [
    {
      category: 'Dados',
      items: [
        {
          q: 'De onde vêm os números?',
          a: 'Dos planos de **porcionamento** e de **desperdícios** lançados pelas lojas, guardados no **DW** (a base de dados da rede). Vale a **última versão** de cada plano, e os dados são lidos no momento em que você clica em **Consultar** ou em **atualizar**: um plano corrigido depois muda os números. A loja junta os planos do Coco Bambu e do Vasto do mesmo número.',
        },
        {
          q: 'Por que o percentual de um item não é a soma dos percentuais de cada loja ou mês?',
          a: 'Porque o percentual é sempre **Kg ÷ Kg liberado** do conjunto: soma o Kg aproveitado de todas as lojas e meses e divide pelo Kg liberado de todos eles. Somar percentuais daria números acima de 100% (ex.: 636%). Para conferir com outra fonte, compare as colunas em **Kg**: elas são somas e batem.',
        },
        {
          q: 'A Visão geral apareceu vazia. O que houve?',
          a: 'As lojas escolhidas não têm plano lançado no período. O porcionamento tem dado desde 2024 (em 2024, de poucas lojas) e o desperdício desde 2025; o mês atual costuma ainda não ter dado. Troque o período ou as lojas e consulte de novo.',
        },
        {
          q: 'Por que o número do topo inclui o mês em andamento, mas a seta não?',
          a: 'O número mostra tudo o que já foi lançado no período. A seta compara com o ano anterior (ou o período anterior), e um mês que ainda não terminou, contra um mês inteiro, pareceria uma queda. Por isso a seta usa só os **meses já terminados** e os meses correspondentes a eles; a linha do **Desempenho geral** diz qual mês ficou fora. Quando o mês virar, ele entra na conta sozinho.',
        },
        {
          q: 'Por que uma loja aparece com ⚠ na aba Comparativos?',
          a: 'O aproveitamento real dela no item ficou em **0%** ou **acima de 100%**: o Kg aproveitado está em branco ou maior que o liberado. É lançamento a conferir. Ela continua na Média, mas não entra no Melhor nem no Pior e fica sem Δ, sem cor e sem Ganho.',
        },
        {
          q: 'No Porcionamento, por que uma loja com 100% não é o Melhor?',
          a: 'Porque o Melhor e o Pior só consideram as lojas que liberaram ao menos **10% do Kg liberado médio por loja** na linha. Uma loja que liberou poucos quilos no período (ex.: 15 kg no ano, com tudo aproveitado) teria um aproveitamento que não diz nada e viraria uma régua que ninguém alcança. Ela continua na grade e na Média; passe o mouse no nome do item para ver o mínimo e quantas lojas ficaram abaixo dele.',
        },
        {
          q: 'Por que algumas lojas aparecem no fim da aba Por índice, com a marca “pouco volume”?',
          a: 'Porque liberaram menos de **10% do Kg liberado médio por linha** no período. Com tão poucos quilos, o aproveitamento não compara (uma loja com 15 kg no ano e tudo aproveitado teria 100%). Elas continuam na tabela e na média, mas ficam no **fim da ordem** e **sem cor**.',
        },
        {
          q: 'Na aba Validações, por que quase toda loja tem o 4.1 Frango em “Somas”?',
          a: 'Em muitos lançamentos do Frango, o **Aproveitamento real** já inclui o **Subproduto** (fica igual ao Global), e Nobre + Secundário não chegam a ele. A aba mostra os casos para a loja conferir o lançamento.',
        },
        {
          q: 'Por que o Ano a ano mostra um valor menor que o Valor desperdiçado do topo?',
          a: 'Porque o Ano a ano compara só **as mesmas lojas nos mesmos meses**, sem os meses **fora da curva** e sem o mês em andamento. O **Valor desperdiçado** soma tudo o que foi lançado. O **Total lançado**, embaixo do cartão, mostra a soma inteira dos dois anos: um lançamento errado de um mês pode mudar esse total em milhões.',
        },
        {
          q: 'Num período curto, uma loja que cresceu muito pode aparecer como fora da curva?',
          a: 'Pode. Com menos de 4 meses, o normal da loja sai dos meses do período e da comparação juntos. Se ela passou a desperdiçar **mais de 3 vezes** o que desperdiçava, o mês é separado como a conferir e sai da variação. Consulte um período de **4 meses ou mais** para ver se a alta é mesmo da loja.',
        },
        {
          q: 'Por que um item de desperdício aparece com R$ 0?',
          a: 'O item está com **custo zerado no cadastro** do plano, e a perda é sempre valorizada pelo custo do cadastro. A aba **Validações**, em **Ver: Cadastro**, lista esses itens e quanto a perda daria pelo custo lançado no plano. A correção é no cadastro.',
        },
        {
          q: 'Em Desperdícios, por que o Melhor não é a loja com a menor perda de todas?',
          a: 'Porque o Melhor só considera as lojas que lançaram perda no item (ou na conta) em **ao menos metade dos meses** delas. Uma loja que lançou o item uma vez só teria um R$ por mês quase zero e viraria uma régua que ninguém alcança.',
        },
        {
          q: 'Por que o Preço real do Kg de uma loja no cartão é diferente do que vejo nas outras tabelas?',
          a: 'O cartão **Preço real do Kg por loja** deixa de fora os preços de compra **fora da curva** (provável erro de digitação), para a comparação ser justa. O número do topo, as outras tabelas e as outras abas mostram o plano **como foi lançado**. A aba **Validações** lista esses preços, para a loja corrigir.',
        },
        {
          q: 'Por que a seta do Valor desperdiçado não combina com os % do Desperdício mês a mês?',
          a: 'A seta do topo conta **todos** os lançamentos. O gráfico compara só as lojas com o mês **dentro da curva** nos dois anos. Um lançamento muito alto (provável erro de digitação) no ano anterior faz a seta mostrar uma queda grande que as outras lojas não tiveram. O listrado do gráfico e a aba **Validações** mostram onde conferir.',
        },
        {
          q: 'Por que uma loja com um total alto não aparece no topo do Desperdício por loja?',
          a: 'Porque a lista usa só os **meses normais** da loja. Um mês muito acima dos outros (provável erro de digitação) vai para a lista **Meses a conferir**, ao lado, e não conta no valor por mês. O total lançado está na tabela da **tela cheia**.',
        },
        {
          q: 'Apareceu uma mensagem de erro. O que faço?',
          a: 'A mensagem diz se o problema foi de conexão, do banco ou de acesso. Use **Tentar de novo**; se continuar, **Ver detalhes técnicos** mostra o que copiar para o suporte.',
        },
      ],
    },
    {
      category: 'Acesso',
      items: [
        {
          q: 'Por que vejo só algumas lojas e um colega vê a rede inteira?',
          a: 'Sem permissão extra, a tela mostra as lojas do **seu acesso** no portal. Quem compara a rede (diretoria, controladoria) recebe também a permissão **Consultar todas as lojas da rede**, que mostra todas as lojas. Peça ao seu gestor se precisar dela.',
        },
        {
          q: 'A janela está baixa e a tabela mostra poucas linhas. Como vejo o resto?',
          a: 'A tabela sempre mantém umas 4 linhas à vista. Role a tela para chegar até ela e, com o mouse sobre as linhas, role a própria tabela para ver as outras. A **tela cheia** também ajuda.',
        },
        {
          q: 'Quem pode exportar o Excel?',
          a: 'Quem pode ver a tela: o **Exportar** e o **Baixar os dados em Excel** usam a mesma permissão de consultar os dashboards.',
        },
      ],
    },
  ],
}
