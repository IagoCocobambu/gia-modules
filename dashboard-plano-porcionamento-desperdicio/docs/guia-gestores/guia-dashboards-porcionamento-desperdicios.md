# Dashboards de Porcionamento e Desperdícios

**Guia para gestores** · versão 0.1.0 do módulo · dezembro de 2026

Este guia explica cada dashboard do módulo: que pergunta ele responde, o que significa cada informação e como ler o resultado. Não é preciso conhecer a tela antes.

Os prints são de exemplo: todas as lojas, de janeiro a dezembro de 2026, consultados em 15/12/2026. Os números são reais, mas **os nomes das lojas foram trocados** por “Loja 01”, “Loja 02” etc.

## Em um minuto

O módulo responde a duas perguntas sobre a cozinha, cada uma com o seu **plano**:

| Plano | Pergunta | Unidade |
| --- | --- | --- |
| **Porcionamento** | De cada quilo de proteína que saiu para a cozinha, quanto virou porção? E quanto custou, de verdade, o quilo que foi para o prato? | Kg, % e R$ por Kg |
| **Desperdícios** | Quanto dinheiro foi jogado fora, em quê e em quais lojas? | R$ |

Cada plano tem quatro abas:

| Aba | Para que serve |
| --- | --- |
| **Visão geral** | Ver como está a rede e onde olhar primeiro: 4 números e 5 gráficos. |
| **Comparativos** | Pôr as lojas lado a lado, item a item, e ver quanto dinheiro a diferença representa. |
| **Por índice** | Ver o ranking das lojas em cada indicador. |
| **Validações** | Achar os lançamentos que não fecham, para a loja corrigir. |

O módulo **só consulta**. Ninguém altera um plano por aqui.

## Qual dashboard abrir para cada dúvida

| Quero saber… | Plano | Onde olhar |
| --- | --- | --- |
| Se estamos aproveitando melhor ou pior que no ano passado | Porcionamento | Aproveitamento, mês a mês |
| Se a cozinha está porcionando mais volume | Porcionamento | Kg liberado, mês a mês |
| Em qual proteína se perde mais | Porcionamento | Rendimento por item |
| Quais lojas aproveitam menos | Porcionamento | Aproveitamento real por loja |
| Quais lojas pagam mais caro pelo quilo aproveitado | Porcionamento | Preço real do Kg por loja |
| Se o desperdício está subindo ou caindo | Desperdícios | Desperdício mês a mês |
| O que mudou em relação ao ano passado | Desperdícios | Ano a ano |
| Em que grupo de produto está o dinheiro perdido | Desperdícios | Desperdício por conta |
| Quais produtos atacar primeiro | Desperdícios | Itens que mais pesam |
| Quais lojas mais desperdiçam | Desperdícios | Desperdício por loja |
| Quanto vale a diferença entre duas lojas | os dois | aba Comparativos |
| A posição de uma loja em cada indicador | os dois | aba Por índice |
| Se dá para confiar no número de uma loja | os dois | aba Validações |

## Como usar a tela

1. Escolha o **plano**: Porcionamento ou Desperdícios.
2. Marque as **lojas**. Dá para buscar pelo nome ou marcar uma região inteira.
3. Escolha o **período**: um mês, ou de um mês até outro.
4. Clique em **Consultar**.

Três botões valem para quase todos os gráficos:

- **Comparar com**, no alto: compara com o **ano anterior** (os mesmos meses, um ano antes) ou com o **período anterior** (os meses logo antes).
- **Baixar os dados em Excel**, no canto do cartão: baixa os números do gráfico. Com mouse, aparece ao passar sobre o cartão.
- **Tela cheia** (⤢), ao lado: abre o gráfico grande, com a tabela completa embaixo.

---

# Porcionamento

Mostra o caminho da proteína dentro da cozinha: o que foi **liberado** (saiu para porcionar), o que **virou porção** e o que se **perdeu**.

## As palavras do porcionamento

| Termo | O que é |
| --- | --- |
| **Kg liberado** | A matéria-prima que saiu para porcionar. |
| **Rendimento nobre** | O que virou a porção principal do item. |
| **Rendimento secundário** | As aparas aproveitadas em outros pratos. |
| **Rendimento subproduto** | O que virou caldo ou base. |
| **Perda** | O que não virou nada: o liberado menos as três partes acima. |
| **Aproveitamento real** | Nobre + secundário, em % do liberado. É o que virou porção. |
| **Aproveitamento global** | Aproveitamento real + subproduto, em % do liberado. É tudo o que foi aproveitado. |
| **Preço de compra do Kg** | O que se pagou pelo quilo. |
| **Preço real do Kg** | Quanto custou o quilo que virou porção: preço de compra ÷ aproveitamento real. |

**Exemplo do preço real**: um quilo comprado a R$ 64,00, com 80% de aproveitamento, custa R$ 80,00 por quilo aproveitado. Aproveitar mais derruba o custo, mesmo sem negociar o preço de compra.

## Visão geral do Porcionamento

![Visão geral do Porcionamento](imagens/porcionamento-tela.png)

### Os quatro números do topo

| Número | O que representa | Como ler a seta |
| --- | --- | --- |
| **Aproveitamento real** | De cada 100 Kg liberados, quantos viraram porção. | Subir é bom. Vem em pontos percentuais (p.p.). |
| **Aproveitamento global** | O mesmo, somando o subproduto. | Subir é bom. |
| **Kg liberado** | O volume porcionado (t = mil Kg). | É volume: subir não é bom nem ruim. |
| **Preço real do Kg** | O custo médio do quilo que virou porção. | Cair é bom. |

No print, o aproveitamento real é de **77,17%**, 0,85 ponto acima de 2025, e o preço real do Kg é de **R$ 80,26**, 20,1% acima. Como o aproveitamento melhorou, a alta não veio da cozinha: veio do preço de compra ou dos itens porcionados.

A seta compara **cada loja com ela mesma, no mesmo mês**, e deixa de fora o mês em andamento.

### Aproveitamento, mês a mês

![Aproveitamento, mês a mês](imagens/porcionamento-aproveitamento-mes-a-mes.png)

**Pergunta que responde:** estamos aproveitando melhor ou pior a proteína ao longo do ano?

**O que mostra:**

- **Número grande**: o aproveitamento do período inteiro. Os botões trocam entre **Real**, **Global** e **Nobre**.
- **Linha azul**: o percentual de cada mês.
- **Linha tracejada**: o mesmo mês do ano anterior.
- **Melhor mês e pior mês**: os extremos do período.
- **Ponto vazado**: o mês em andamento, que ainda pode mudar.

**Como ler:** azul acima da tracejada quer dizer aproveitamento melhor que no ano anterior. Atenção à escala: ela não começa no zero, e a diferença parece maior do que é. No print, o gráfico vai de 72% a 82%.

### Kg liberado, mês a mês

![Kg liberado, mês a mês](imagens/porcionamento-kg-liberado-mes-a-mes.png)

**Pergunta que responde:** estamos porcionando mais, ou só temos mais lojas?

**O que mostra:**

- **Número em cima da coluna**: o total do mês, em toneladas.
- **Azul forte**: as lojas que também tinham plano no mesmo mês do ano anterior.
- **Azul claro**: as lojas sem plano naquele mês do ano anterior, como as lojas novas.
- **Risco preto**: quanto as lojas do azul forte liberaram no ano anterior.
- **% embaixo do mês**: a variação só dessas lojas.

**Como ler:** azul forte acima do risco quer dizer que as mesmas lojas porcionaram mais. No print, as mesmas lojas liberaram 22% a mais em fevereiro e 3% a mais em novembro.

### Rendimento por item

![Rendimento por item](imagens/porcionamento-rendimento-por-item.png)

**Pergunta que responde:** em qual proteína se perde mais?

**O que mostra:** uma faixa por item, sempre do mesmo comprimento, dividida em **nobre** (azul), **secundário** (verde), **subproduto** (amarelo) e **perda** (cinza). Ao lado, o peso de cada parte. Os itens com mais volume vêm primeiro.

**Como ler:** quanto mais cinza, maior a perda. Parte dela é natural, como casca, osso e gordura, então vale comparar o item com ele mesmo em outras lojas ou meses, e não um item com outro.

No print, o filé mignon teve 326,4 t liberadas e 32,3 t de perda, cerca de 10%. O polvo teve 45,9 t liberadas e 28,0 t de perda, cerca de 61%.

### Aproveitamento real por loja

![Aproveitamento real por loja](imagens/porcionamento-aproveitamento-real-por-loja.png)

**Pergunta que responde:** quais lojas puxam o aproveitamento para baixo, e quais servem de exemplo?

**O que mostra:**

- As cinco lojas **mais abaixo** e as cinco **mais acima** das lojas escolhidas juntas. Dá para escolher um item só.
- **Linha de cada loja**: o mês a mês dela. A tracejada é o resultado das lojas juntas.
- **Percentual e diferença**: o aproveitamento da loja e quantos pontos ela está abaixo (vermelho) ou acima (verde).

**Como ler:** a linha diz se a loja é sempre assim ou se foi um mês ruim. Lojas com pouco volume ficam fora da comparação, e as que têm aproveitamento de 0% ou acima de 100% aparecem com ⚠, porque o lançamento precisa ser conferido. No print, uma loja tem 107,51%: não dá para aproveitar mais do que foi liberado.

### Preço real do Kg por loja

![Preço real do Kg por loja](imagens/porcionamento-preco-real-do-kg-por-loja.png)

**Pergunta que responde:** quais lojas gastam mais do que deveriam por quilo aproveitado?

**O que mostra:**

- **Preço real**: quanto custou o quilo que virou porção na loja.
- **Esperado**: quanto custaria se ela comprasse e aproveitasse como as lojas escolhidas juntas, **nos mesmos itens**.
- **Diferença**: quanto ela está acima (vermelho, barra à direita) ou abaixo (verde, barra à esquerda) do esperado.

**Como ler:** olhe a diferença, e não o preço. Uma loja que só trabalha itens caros tem preço alto sem estar errada, e o esperado já desconta isso. No print, a Loja 19 paga R$ 98,88 onde o esperado seria R$ 84,16: **17,5% a mais**. A causa é compra mais cara, aproveitamento menor ou as duas.

---

# Desperdícios

Mostra o que foi jogado fora, em reais. O **valor** é a quantidade jogada fora × o custo da unidade no cadastro do item.

Os itens ficam em grupos, chamados de **contas**: proteínas, caldas e empanados, pré-preparos, guarnições, sobremesas, bebidas, hortifruti, grãos e massas, leites e manteigas.

## Duas ideias que aparecem em vários gráficos

- **Mês fora da curva**: o mês em que a loja lançou mais de **3 vezes** o normal dela (a mediana dos meses do período). Costuma ser erro de digitação. Vários gráficos separam esses meses, para um erro de uma loja não parecer desperdício da rede inteira.
- **Mês normal**: todos os outros.

## Visão geral de Desperdícios

![Visão geral de Desperdícios](imagens/desperdicios-tela.png)

### Os quatro números do topo

| Número | O que representa | Como ler a seta |
| --- | --- | --- |
| **Valor desperdiçado** | Quanto custou tudo o que foi jogado fora no período. | Cair é bom. |
| **Por loja, por mês** | O desperdício médio de uma loja num mês. É o melhor para comparar períodos com quantidade diferente de lojas. | Cair é bom. |
| **Itens com perda** | Quantos produtos tiveram algum desperdício. | Cair é bom. |
| **Lojas com perda** | Quantas lojas lançaram desperdício. | Não tem seta: mostra quantas lançaram na comparação. |

No print, foram **R$ 6,1 milhões** no período, cerca de R$ 6 mil por loja, por mês.

**Cuidado com a seta do valor:** ela conta todos os lançamentos, também os errados. No print ela mostra queda de 45,1%, mas, tirando os meses fora da curva, a queda é de **7,3%** (ver *Ano a ano*). Para falar de tendência, use o *Ano a ano*.

### Desperdício mês a mês

![Desperdício mês a mês](imagens/desperdicios-desperdicio-mes-a-mes.png)

**Pergunta que responde:** o desperdício está subindo ou caindo?

**O que mostra:**

- **Número em cima da coluna**: o total do mês, em milhares de reais.
- **Azul cheio**: as lojas em mês normal.
- **Listrado**: as lojas com o mês fora da curva, a conferir.
- **% embaixo do mês**: a variação contra o mesmo mês do ano anterior, só nas lojas com os dois meses normais.

**Como ler:** olhe o azul cheio para ver a tendência, e o listrado para saber o que conferir. No print, junho chega a R$ 1,009 milhão, mas mais da metade é listrada: uma loja sozinha lançou R$ 508 mil. Sem ela e as outras fora da curva, junho ficou igual ao de 2025 (0%).

### Ano a ano

![Ano a ano](imagens/desperdicios-ano-a-ano.png)

**Pergunta que responde:** o que mudou de verdade contra o ano passado?

**O que mostra:**

- **No alto**: o valor dos dois anos e a variação, comparando as mesmas lojas nos mesmos meses, sem os fora da curva.
- **Contas**: quanto cada grupo de produto subiu ou caiu.
- **Lojas** (o outro botão): quantas lojas melhoraram e pioraram, com as maiores mudanças de cada lado.
- **Barras**: à direita, em vermelho, desperdiçou mais. À esquerda, em verde, desperdiçou menos.
- **Total lançado**, no rodapé: a soma de tudo, com os fora da curva.

**Como ler:** é o gráfico mais justo para dizer se melhoramos. A comparação é sempre com o ano anterior, qualquer que seja o **Comparar com**. No print, o desperdício caiu de R$ 3,6 para R$ 3,3 milhões (7,3%), puxado por hortifruti, proteínas e caldas. Grãos e sobremesas subiram.

### Desperdício por conta

![Desperdício por conta](imagens/desperdicios-desperdicio-por-conta.png)

**Pergunta que responde:** em que grupo de produto está o dinheiro perdido?

**O que mostra:** uma linha por conta, da que mais pesa para a que menos pesa, com o andamento dos meses, o **valor**, o **%** do total e a **variação** contra o ano anterior.

**Como ler:** comece pelo topo. No print, proteínas são **61%** de todo o desperdício. Reduzir um pouco ali vale mais que zerar bebidas, que são 0,1%. A linha de cada conta tem a própria escala: serve para ver o andamento, não para comparar uma conta com a outra.

### Itens que mais pesam

![Itens que mais pesam](imagens/desperdicios-itens-que-mais-pesam.png)

**Pergunta que responde:** por quais produtos começar?

**O que mostra:** os produtos em ordem de valor jogado fora. As setas do rodapé passam as páginas.

**Como ler:** os primeiros da lista são o alvo. No print, só o camarão 36/40 soma R$ 877 mil, cerca de 14% do total. O valor considera todos os lançamentos, então confira na aba Validações se um item muito alto não veio de um erro.

### Desperdício por loja

![Desperdício por loja](imagens/desperdicios-desperdicio-por-loja.png)

**Pergunta que responde:** quais lojas desperdiçam mais no dia a dia, e quais só têm um lançamento errado?

São duas listas. A primeira é **quem mais desperdiça num mês normal**:

- **Por mês**: quanto a loja joga fora num mês normal.
- **× média**: quantas vezes a média das lojas.
- **vs. 2025**: se melhorou ou piorou contra o ano anterior.

A segunda são os **meses a conferir**:

- **Valor**: o que foi lançado naquele mês.
- **Passou**: quantas vezes o normal da loja.

**Como ler:** a primeira lista é conversa sobre **operação**; a segunda, sobre **lançamento**. No print, a Loja 69 joga fora R$ 38 mil por mês, 7,2 vezes a média: acontece todo mês. Já a Loja 38 lançou R$ 508 mil em junho, 59 vezes o normal dela: é um mês só, e o primeiro passo é conferir o lançamento.

---

# As abas de análise

Existem nos dois planos, com a mesma lógica.

## Comparativos

**Pergunta que responde:** onde exatamente uma loja é diferente das outras, e quanto isso vale em dinheiro?

![Comparativos do Porcionamento](imagens/porcionamento-comparativos.png)

As **linhas** são o plano: o total, as contas e os itens dentro delas (clique para abrir). Cada **loja** é um bloco de colunas. O bloco azul é a régua:

| Régua | Porcionamento | Desperdícios |
| --- | --- | --- |
| **Média** | O aproveitamento das lojas juntas | O R$ por mês das lojas juntas |
| **Melhor** | O maior aproveitamento | O menor R$ por mês |
| **Pior** | O menor aproveitamento | O maior R$ por mês |

Em cada loja:

| Informação | Porcionamento | Desperdícios |
| --- | --- | --- |
| **Tamanho** | Kg liberado no período | R$ jogado fora no período |
| **Resultado** | % de aproveitamento real | R$ por mês |
| **Δ (diferença)** | Pontos acima ou abaixo da régua | R$ por mês acima ou abaixo da régua |
| **Ganho R$** | Quanto deixaria de comprar se aproveitasse como a régua | Quanto deixaria de jogar fora se desperdiçasse como a régua |

**Como ler:** verde é melhor que a régua, vermelho é pior, e cor forte é distância maior. O **Ganho R$** aparece em **Mostrar** e no **Resumo das colunas**, e dá o tamanho do problema em dinheiro.

No print, a Loja 38 aproveita 50,14% dos frutos do mar, 10,70 pontos abaixo da média. A linha acima da tabela resume: 40 lojas abaixo da média, com **R$ 1,3 milhão** em compra que poderia ser evitada se chegassem a ela.

![Comparativos de Desperdícios](imagens/desperdicios-comparativos.png)

Em Desperdícios, a mesma linha mostra 24 lojas acima da média, com R$ 2,3 milhões. Esse valor **inclui lançamentos a conferir**: antes de cobrar uma loja, veja a aba Validações.

As colunas também podem ser por **região** ou por **estado**.

## Por índice

**Pergunta que responde:** em que posição cada loja está, em cada indicador?

![Por índice do Porcionamento](imagens/porcionamento-por-indice.png)

Uma linha por loja e uma coluna por indicador, com o gráfico do indicador escolhido ao lado.

- **No Porcionamento**: aproveitamento real e global, rendimento nobre, secundário e subproduto, preço real do Kg e Kg liberado.
- **Em Desperdícios**: o R$ por mês total e o de cada conta.
- **Média das linhas**: a primeira linha, para comparar.

![Por índice de Desperdícios](imagens/desperdicios-por-indice.png)

**Como ler:** a tela abre com **os piores primeiro**. Clique no título de uma coluna para ordenar por ela. Verde é o melhor e vermelho é o pior de cada coluna. A loja com a marca **pouco volume** vai para o fim da lista, porque com poucos quilos o percentual não diz nada.

Em Desperdícios, o R$ por mês conta todos os lançamentos. No print, a Loja 38 aparece em primeiro por causa daquele junho de R$ 508 mil; no gráfico *Desperdício por loja*, que olha só os meses normais, quem lidera é a Loja 69.

**Diferença para os Comparativos:** aqui se vê a posição da loja; lá, em que item está a diferença.

## Validações

**Pergunta que responde:** dá para confiar nos números desta loja?

![Validações do Porcionamento](imagens/porcionamento-validacoes.png)

Cada linha é uma loja num mês, com uma coluna por regra. **✓** quer dizer que está tudo certo; um número é a quantidade de casos. O clique na linha mostra o item e o que conferir.

**Regras do Porcionamento:**

| Coluna | O que aponta |
| --- | --- |
| **Somas** | As partes não somam o total: nobre + secundário diferente do aproveitamento real, ou real + subproduto diferente do global. |
| **> liberado** | Aproveitou mais do que foi liberado. |
| **Sem aprov.** | Liberou, mas não lançou aproveitamento. |
| **Sem preço** | Liberou sem preço de compra, e o preço real não sai. |
| **Preço** | Preço de compra muito fora do normal do item: abaixo de um terço ou acima de 3 vezes a mediana. |
| **Sem plano** | A loja entregou o plano em outros meses, mas não neste. |

**Regras de Desperdícios:**

| Coluna | O que aponta |
| --- | --- |
| **Mês alto** | O mês passou de 3 vezes o normal da loja. |
| **Sem plano** | A loja entregou o plano em outros meses, mas não neste. |

![Validações de Desperdícios](imagens/desperdicios-validacoes.png)

**Como ler:** é uma lista de conferência, não uma lista de culpados. No print acima, filtrado em junho, a Loja 38 aparece com R$ 508 mil num mês em que o normal dela é R$ 9 mil.

- O mês atual aparece como **Sem plano** enquanto a loja não entrega. Isso é esperado.
- O botão **Cadastro** mostra os problemas que são do item, e não da loja: sem preço de compra ou com preço fora do normal, no Porcionamento; sem custo ou com custo do plano muito diferente do cadastro, em Desperdícios. Item sem custo entra com **R$ 0** em todos os gráficos.

---

# Cuidados ao interpretar

1. **Os números são o que as lojas lançaram.** O módulo aponta o que parece errado, mas não corrige. Quando a loja corrige o plano, o número muda na próxima consulta.
2. **O mês atual está incompleto.** Ele entra nos totais, mas fica fora das setas e das variações.
3. **Percentual não se soma nem se tira média simples.** O percentual de várias lojas é sempre a soma dos quilos aproveitados ÷ a soma dos quilos liberados. Quem porciona mais pesa mais.
4. **Dois números parecidos podem ser diferentes de propósito.** O *Valor desperdiçado* soma tudo, e o *Ano a ano* compara só o que é comparável.
5. **Antes de cobrar uma loja, abra a aba Validações.** Um erro de digitação pode colocá-la no topo da lista.
6. **Coco Bambu e Vasto de mesmo número aparecem juntos**, como uma loja só.

# Um roteiro rápido para a reunião

1. **Validações**: veja se alguma loja tem mês fora da curva ou sem plano.
2. **Visão geral**: leia os quatro números do topo e o gráfico mês a mês.
3. **Desperdícios › Ano a ano**: confirme se melhorou de verdade.
4. **Desperdícios › Por conta** e **Itens que mais pesam**: escolha dois ou três produtos.
5. **Porcionamento › Aproveitamento** e **Preço real por loja**: escolha as lojas para conversar.
6. **Comparativos**: leve para a conversa o item e o valor em R$.

# Acesso e origem dos dados

- **Onde fica**: no portal GIA, em **Dashboards › Planos › Dashboards de Porcionamento e Desperdícios**. Funciona no computador e no celular.
- **Quem vê o quê**: cada pessoa vê as lojas do próprio acesso. A permissão **Consultar todas as lojas da rede** libera todas, só para consulta.
- **Excel**: quem vê a tela pode baixar.
- **De onde vêm os números**: dos planos lançados pelas lojas, sempre na última versão de cada um. O porcionamento tem dados desde 2024 (naquele ano, de poucas lojas), e o desperdício, desde 2025.
- **Dúvidas na tela**: a ajuda do próprio módulo explica cada coluna e cada conta.
