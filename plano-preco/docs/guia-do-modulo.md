# Dashboard de Preços — guia do módulo

> Para quem vai usar a tela, sem precisar saber de sistema. Cada parte responde três perguntas:
> **o que é**, **o que mostra** e **para que serve** (qual problema resolve).
>
> Onde fica no portal: **Dashboards › Planos › Dashboard de Preços**.

---

## 1. Em uma frase

O módulo mostra **quanto a rede pagou pelos itens de compra** (camarão, peixes, carnes,
hortifrúti, laticínios, secos e bebidas) e **quanto desse valor foi pago a mais** do que o melhor
preço que alguma loja da própria rede conseguiu.

## 2. Qual dor ele resolve

Cada loja compra os mesmos produtos de fornecedores e em condições diferentes. Uma paga
R$ 40,00 no kg do camarão, outra paga R$ 60,00 pelo mesmo produto, no mesmo mês. Sem uma tela que
junte isso, ninguém sabe:

- **quanto dinheiro a rede está deixando na mesa** por não comprar pelo melhor preço;
- **em quais produtos** a diferença é maior, ou seja, onde vale negociar primeiro;
- **quais lojas** pagam mais caro e **quem já consegue** o melhor preço, para servir de
  referência;
- **se a situação está melhorando ou piorando** com o tempo;
- **onde há erro de lançamento**, como o preço do kg digitado num item comprado por balde.

O módulo responde essas perguntas numa tela só, com gráficos para enxergar rápido e tabelas
completas para conferir e exportar. **Ele só consulta: nada é alterado.**

## 3. As palavras que aparecem em toda a tela

Entender estas palavras é entender o módulo. Elas se repetem em quase todos os cartões.

Um **exemplo**, usado em todo o guia: a loja A comprou **100 kg de camarão a R$ 50,00/kg** em março.
Naquele mês, o **menor preço pago por alguma loja da rede** pelo mesmo camarão foi **R$ 40,00/kg**.

| Palavra                        | O que é                                                                                                                                       | No exemplo                                   | Por que importa                                                                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Plano de preço**             | O registro mensal que cada loja faz do que comprou: item, preço e quantidade.                                                                 | —                                            | É a fonte de todos os números da tela.                                                                               |
| **Operação / loja**            | Cada restaurante da rede (ex.: 01.CB GOIANIA).                                                                                                | Loja A                                       | Você escolhe quais entram na conta.                                                                                  |
| **Pago**                       | O que a loja pagou de fato: preço × quantidade.                                                                                               | 100 × R$ 50 = **R$ 5.000**                   | É o gasto real.                                                                                                      |
| **Melhor preço da rede**       | O **menor preço** pago pelo mesmo produto, no mesmo mês, por **qualquer loja da rede** (mesmo as que você não escolheu).                      | **R$ 40,00/kg**                              | É a prova de que dava para comprar mais barato: alguém da casa conseguiu.                                            |
| **Pelo melhor preço**          | Quanto as mesmas compras custariam se fossem feitas pelo melhor preço da rede.                                                                | 100 × R$ 40 = **R$ 4.000**                   | É o "custo ideal".                                                                                                   |
| **Gasto a mais**               | Pago − pelo melhor preço. O dinheiro que poderia ter ficado no caixa.                                                                         | R$ 5.000 − R$ 4.000 = **R$ 1.000**           | É **o** número do módulo: mostra a oportunidade de economia em reais.                                                |
| **Acima do melhor preço (%)**  | Quanto se pagou a mais, em porcentagem do custo ideal (pago ÷ pelo melhor preço − 1).                                                         | 5.000 ÷ 4.000 − 1 = **25%**                  | Permite comparar itens e lojas de tamanhos diferentes: 25% é ruim tanto num item de R$ 1 mil quanto num de R$ 1 mi.  |
| **Faturamento**                | O que a loja vendeu no período.                                                                                                               | —                                            | Serve de régua para comparar loja grande com loja pequena.                                                           |
| **Gasto a mais ÷ faturamento** | O gasto a mais dividido pelo faturamento (só os meses em que a loja tem faturamento).                                                         | R$ 1.000 ÷ R$ 200.000 = **0,5%**             | Diz quanto da receita está "vazando" por comprar caro. Compara lojas de portes diferentes de forma justa.            |
| **Gasto total ÷ faturamento**  | Tudo o que a loja pagou nos itens do plano, dividido pelo faturamento.                                                                        | R$ 5.000 ÷ R$ 200.000 = **2,5%**             | Mostra o peso das compras do plano na receita da loja.                                                               |
| **Preço médio**                | Pago ÷ quantidade. Quando a loja compra o mesmo item a preços diferentes ao longo do período, é o preço "na média ponderada".                 | R$ 5.000 ÷ 100 kg = **R$ 50,00/kg**          | Um número só para comparar o preço de cada loja.                                                                     |
| **Preço fora do padrão** (⚠)   | Preço lançado **abaixo de 40% da mediana** do mesmo item no mesmo mês, na rede. Quase sempre é preço de outra unidade (kg num item de balde). | Lançar R$ 11,00 num item que custa R$ 170,00 | Ele entra na conta como foi lançado e pode virar um "melhor preço" falso, inflando o gasto a mais. Precisa corrigir. |
| **Comparar com**               | Contra qual período a variação é feita: o **ano anterior** (mesmos meses) ou o **período anterior** (os meses logo antes).                    | jan–nov/2026 × jan–nov/2025                  | Responde "estamos melhorando?".                                                                                      |
| **p.p. (pontos percentuais)**  | Diferença entre duas porcentagens. De 20% para 25% = **+5 p.p.**                                                                              | —                                            | Evita confusão com "aumentou 25%".                                                                                   |

### Como o melhor preço é definido quando há vários itens

O melhor preço **não é um número só para tudo**. Ele é calculado **para cada item, em cada mês**:
é o **menor preço maior que zero** que alguma loja da **rede inteira** pagou por **aquele mesmo
produto naquele mês**. Depois, cada compra é comparada com o melhor preço do seu item e do seu mês,
e o gasto a mais de cada compra é somado.

Exemplo de março, com dois itens:

| Item              | Loja   | Preço pago | Quantidade | Melhor preço da rede no mês | Gasto a mais                   |
| ----------------- | ------ | ---------- | ---------- | --------------------------- | ------------------------------ |
| Camarão MIX 26-50 | Loja A | R$ 50/kg   | 100 kg     | R$ 40/kg (pago pela Loja C) | (50 − 40) × 100 = **R$ 1.000** |
| Camarão MIX 26-50 | Loja B | R$ 45/kg   | 200 kg     | R$ 40/kg                    | (45 − 40) × 200 = **R$ 1.000** |
| Camarão MIX 26-50 | Loja C | R$ 40/kg   | 150 kg     | R$ 40/kg                    | **R$ 0** (ela é a referência)  |
| Filé de salmão    | Loja A | R$ 70/kg   | 50 kg      | R$ 60/kg (pago pela Loja B) | (70 − 60) × 50 = **R$ 500**    |
| **Total**         |        |            |            |                             | **R$ 2.500**                   |

Regras que valem sempre:

- **Mês a mês**: em abril, o camarão terá outro melhor preço, o menor de abril.
- **Rede inteira**: o melhor preço olha todas as lojas, mesmo as que você não marcou em
  Operações. Assim a referência não muda com o filtro.
- **Mesmo produto**: o item é identificado pelo número e pelo nome no plano. Produtos diferentes
  (ex.: bacalhau e bijupirá, que têm o mesmo número no Coco Bambu e na Vasto) nunca são
  comparados entre si.
- **Preço zero ou vazio não conta** como melhor preço (é compra que não houve).
- **Preço fora do padrão conta como foi lançado.** Se uma loja digitou o preço do kg num item
  comprado por balde, esse preço baixo vira o "melhor preço" do mês e aumenta o gasto a mais de
  todas as outras. Por isso vale corrigir a lista de preços fora do padrão (ver 5.10).

**Cores e setas**: nas variações, **seta para cima em vermelho = piorou** (pagou mais) e **seta
para baixo em verde = melhorou**. No Gasto por categoria, **azul-claro** é o que custaria pelo melhor preço e
**vermelho** é o gasto a mais (o mesmo vermelho de "pagou mais" das setas).

## 4. Como usar a tela, em 4 passos

1. **Operações**: o primeiro campo da barra. Abre com todas as lojas do seu acesso marcadas. Dá
   para buscar pelo nome, código, estado ou região e marcar grupos inteiros (por estado ou por região).
2. **Período**: o mês inicial e o final (ou um mês só, pelo botão de calendário).
3. **Pesquisar**: nada é buscado antes disso.
4. **Expandir** um cartão (botão no canto): ele abre em **tela cheia**, com o gráfico em cima e a
   **tabela completa** embaixo.

Na tabela completa, você tem: **busca**, **filtro por coluna** (o funil), **ordenar** (clique no
cabeçalho), **mostrar/esconder colunas**, **calculadora** (soma o que você selecionar) e
**Exportar** para Excel (só as linhas que estão na tela, com todas as colunas).

**Tabela em árvore**: algumas tabelas agrupam as linhas como pastas (por exemplo, categoria → item
ou loja → categoria → item). A seta abre e fecha cada grupo, e **Abrir todos** / **Fechar todos**
fazem isso de uma vez. A linha do grupo mostra só o que pode ser somado (pago, gasto a mais, % acima).
Preço e quantidade ficam vazios ali, porque somar kg com litro e unidade não faz sentido.

---

## 5. Os painéis (cartões), um por um

A tela é um painel com seções, de cima para baixo. Para cada cartão: o que mostra, a pergunta
que responde e o que é cada coluna da tabela completa.

### 5.1 Desempenho geral — os 4 números do topo

**Pergunta que responde**: "Como foi o período, em resumo?"

| Número                         | O que é                                                                                                                                                    | Para que serve                                                    |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Pago no período**            | A soma de preço × quantidade de **todos os itens, de todas as categorias, de todas as lojas escolhidas** no campo Operações, em todos os meses do período. | Tamanho do gasto.                                                 |
| **Gasto a mais**               | Quanto se pagou acima do melhor preço da rede.                                                                                                             | O tamanho da oportunidade de economia, em reais.                  |
| **Acima do melhor preço**      | Gasto a mais ÷ **pelo melhor preço** (não ÷ pago). Ex.: R$ 400 a mais sobre R$ 600 pelo melhor preço = 66,7%.                                              | Mostra se a rede compra bem ou mal, independente do tamanho.      |
| **Gasto a mais ÷ faturamento** | O gasto a mais como parte da receita.                                                                                                                      | Traduz o problema para a linguagem do resultado: "x% da receita". |

Cada número vem com a **variação** contra o período de **Comparar com**. A variação compara
**só as lojas que existem nos dois períodos**, para uma loja nova não distorcer. A linha do título
diz quantas lojas ficaram de fora da variação.

Se houver preços fora do padrão no período, aparece um **aviso laranja** aqui. Clicando nele, abre
a lista para corrigir (ver 5.9).

### 5.2 Evolução — "Pago × melhor preço da rede"

**O que mostra**: duas colunas por mês, uma com o que se pagou e outra com o que custaria pelo
melhor preço. A distância entre elas é o gasto a mais do mês.

**Pergunta que responde**: "Em que meses pagamos mais caro? O problema é constante ou pontual?"

### 5.3 Evolução — "Acima do melhor preço, mês a mês"

**O que mostra**: a linha do % acima do melhor preço em cada mês e, tracejado, o mesmo mês do
período de comparação.

**Pergunta que responde**: "Estamos melhorando em relação ao ano (ou período) passado?"

> O mês corrente costuma aparecer baixo porque poucas lojas lançaram o plano ainda. Passe o mouse
> para ver quantas lojas entraram.

**Tabela completa dos dois cartões de evolução** (uma linha por mês). O botão **Geral / Por loja**
troca entre a rede somada e uma árvore **loja → mês** (as lojas em ordem de número: 01, 02…).

| Coluna                                            | O que é                                                                                                       | Para que serve                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Mês** (ou **Loja / mês** no Por loja)           | O mês (e a loja, no Por loja).                                                                                | Identifica a linha.                                               |
| **Lojas**                                         | Quantas lojas lançaram plano no mês.                                                                          | Avisa quando o mês está incompleto (poucas lojas = número baixo). |
| **Pago**                                          | O que se pagou no mês.                                                                                        | Gasto real.                                                       |
| **Pelo melhor preço**                             | O que as mesmas compras custariam pelo melhor preço da rede.                                                  | Custo ideal.                                                      |
| **Gasto a mais**                                  | Pago − pelo melhor preço.                                                                                     | Economia possível no mês.                                         |
| **Acima do melhor preço**                         | Gasto a mais ÷ **pelo melhor preço** (não ÷ pago). Ex.: R$ 400 a mais sobre R$ 600 pelo melhor preço = 66,7%. | Compara meses entre si.                                           |
| **Faturamento**                                   | O que as lojas venderam no mês.                                                                               | Régua de tamanho.                                                 |
| **Gasto a mais ÷ faturamento**                    | Quanto da receita do mês foi gasto a mais.                                                                    | Impacto no resultado.                                             |
| **Gasto total ÷ faturamento**                     | Quanto da receita do mês foi gasto nos itens do plano.                                                        | Peso das compras na receita.                                      |
| **Mês do ano anterior** / **do período anterior** | O mês com que a linha é comparada.                                                                            | Mostra contra o que se está comparando.                           |
| **Acima do melhor preço (comparação)**            | O % acima naquele mês de comparação.                                                                          | O "antes".                                                        |
| **Diferença do acima**                            | % acima de agora − % acima da comparação, em pontos (p.p.).                                                   | Negativo = melhorou; positivo = piorou.                           |

### 5.4 Composição — "Gasto por categoria"

**O que mostra**: uma barra por categoria, da que mais pagou para a que menos pagou. A **barra
inteira é o pago**; a parte **azul-clara** é o que custaria pelo melhor preço e a **vermelha** é o
gasto a mais. À direita, o valor pago e o **% acima**.

**Pergunta que responde**: "Onde está o dinheiro e onde está o desperdício?" Uma categoria pode
ser a que mais custa e mesmo assim estar quase toda azul-clara (compra bem). Outra pode ser menor, mas
com mais vermelho que azul, ou seja, pagou-se mais que o dobro do melhor preço.

Passando o mouse, a dica mostra quantos itens a categoria tem, quantos preços fora do padrão e
**qual item tem o maior gasto a mais** dentro dela.

**Tabela completa**: a árvore **categoria → item**, na ordem do plano. A linha da categoria soma o
que pode ser somado. Abrindo, aparece cada item com as colunas da tabela de itens (abaixo, em 5.5).

### 5.5 Composição — "Itens com mais gasto a mais"

**O que mostra**: o ranking dos itens pelo gasto a mais, do maior para o menor. O ⚠ marca o
item que teve preço fora do padrão. O seletor do cartão filtra **uma categoria** (ex.: só CARNES).

**Pergunta que responde**: "**Onde negociar primeiro?**" O topo da lista é onde uma negociação
rende mais dinheiro.

**Tabela completa dos itens** (é a mesma do Gasto por categoria, sem a árvore):

| Coluna                                  | O que é                                                              | Para que serve                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Item**                                | O produto. O ⚠ indica preço fora do padrão no período.               | Identifica o produto e alerta para dado suspeito.                                                      |
| **Gasto a mais**                        | Quanto se pagou acima do melhor preço nesse item.                    | Tamanho da oportunidade no item.                                                                       |
| **Acima do melhor preço**               | O gasto a mais do item em %.                                         | Mostra se o item é caro "proporcionalmente", mesmo sendo pequeno.                                      |
| **Pago**                                | O que se pagou no item.                                              | Peso do item no gasto.                                                                                 |
| **Pago do ano/período anterior**        | O que se pagou no item no período de comparação.                     | O "antes".                                                                                             |
| **Variação do pago**                    | Quanto o pago subiu (+) ou caiu (−).                                 | Mostra se o gasto no item está crescendo.                                                              |
| **Quantidade**                          | Quanto se comprou (na unidade do item).                              | Volume de compra. Ajuda a saber se o pago subiu por preço ou por volume.                               |
| **Quantidade do ano/período anterior**  | A quantidade na comparação.                                          | O "antes" do volume.                                                                                   |
| **Unidade**                             | kg, litro, unidade, balde…                                           | Evita comparar coisas diferentes.                                                                      |
| **Preço médio**                         | Pago ÷ quantidade.                                                   | O preço "de verdade" que a rede pagou no item.                                                         |
| **Preço médio do ano/período anterior** | O preço médio na comparação.                                         | O "antes" do preço.                                                                                    |
| **Variação do preço**                   | Quanto o preço médio subiu ou caiu.                                  | Separa aumento de preço de aumento de consumo.                                                         |
| **Menor preço** / **Loja** / **Mês**    | O preço mais baixo lançado no período, por qual loja e em que mês.   | Mostra **quem é a referência**: quem comprou mais barato e quando. Bom ponto de partida para negociar. |
| **Maior preço** / **Loja** / **Mês**    | O preço mais alto lançado no período, por qual loja e em que mês.    | Mostra quem pagou mais caro (ou um possível erro de lançamento).                                       |
| **Categoria**                           | A categoria do item (some na árvore, onde a categoria já é o grupo). | Agrupar e filtrar.                                                                                     |
| **Marca**                               | Coco Bambu, Vasto ou as duas.                                        | As lojas Vasto têm lista própria de itens.                                                             |
| **Lojas**                               | Quantas lojas compraram o item.                                      | Item comprado por poucas lojas tem menos poder de negociação.                                          |
| **Preços fora do padrão**               | Quantos lançamentos suspeitos o item teve.                           | Indica que o gasto a mais do item pode estar inflado por erro.                                         |
| **Nº no plano** (escondida)             | O número do item na lista do plano (ex.: 1.1).                       | Para quem trabalha com a numeração. Sempre vai no Excel.                                               |

> A comparação **por item** usa todas as lojas escolhidas nos dois períodos, não só as mesmas
> lojas, como nos 4 números do topo. Um item comprado por uma loja nova sobe na variação.

### 5.6 Lojas — "Preço do item nas lojas"

**O que mostra**: escolhendo um item, uma barra por loja com o **preço médio** que ela pagou,
da mais cara para a mais barata. A linha tracejada é a média das lojas escolhidas. O subtítulo
traz o **melhor** e o **pior preço** do período, com a loja e o mês, e a **média da rede inteira**.
Em **Todos os itens** (ou numa categoria), as barras mostram o **gasto a mais de cada loja**.

**Pergunta que responde**: "**Quem paga caro e quem paga barato** neste item?" e "Qual loja tem
o maior gasto a mais somando tudo?"

**Tabela completa** (uma linha por loja; em Todos os itens, a árvore **loja → categoria → item**,
que mostra tudo o que cada loja comprou):

| Coluna                                      | O que é                                                                                                  | Para que serve                                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Loja** (e **Item** na árvore)             | A loja (e o item).                                                                                       | Identifica a linha.                                                                      |
| **Preço médio**                             | Pago ÷ quantidade da loja no item.                                                                       | O preço que a loja pagou.                                                                |
| **Gasto a mais**                            | O que a loja pagou acima do melhor preço da rede no mês.                                                 | Quanto a loja poderia ter economizado.                                                   |
| **Acima do melhor preço**                   | O mesmo, em %.                                                                                           | Compara lojas de tamanhos diferentes.                                                    |
| **Pago** / **Quantidade** / **Unidade**     | O que a loja pagou, quanto comprou e em que unidade.                                                     | Tamanho da compra.                                                                       |
| **Menor preço** / **Maior preço**           | O menor e o maior preço que a loja lançou no período.                                                    | Mostra se a loja oscila muito de preço.                                                  |
| **Meses com compra**                        | Em quantos meses a loja comprou o item.                                                                  | Compra rara pesa menos na análise.                                                       |
| **Preço médio da rede**                     | O preço médio do item na rede inteira.                                                                   | A régua de comparação.                                                                   |
| **Vs. média da rede**                       | Quanto a loja ficou acima (+) ou abaixo (−) da média da rede.                                            | Diz se a loja está cara ou barata em relação ao normal da casa.                          |
| **Faixa ±40%**                              | **Acima da faixa** (mais de 40% acima da média), **Dentro** ou **Abaixo da faixa** (mais de 40% abaixo). | Separa o que é preço a negociar (acima) do que provavelmente é erro de unidade (abaixo). |
| **Preço atual** / **Mês do preço atual**    | O preço médio no último mês em que a loja comprou.                                                       | Mostra o preço de hoje, não só a média do período.                                       |
| **Variação no período**                     | Do preço do primeiro mês com compra para o do último.                                                    | Mostra se o preço da loja está subindo ou caindo.                                        |
| **Categoria** / **Marca** / **Nº no plano** | Na árvore: a categoria, a marca e o número do item.                                                      | Agrupar e identificar.                                                                   |

### 5.7 Mês a mês do item — "Preço do item mês a mês"

**O que mostra**:

- em **Todos os itens** (ou numa categoria): o **% acima do melhor preço** de cada mês;
- escolhendo **um item**: o **preço médio pago** em cada mês (linha cheia) e o **menor preço da
  rede** no mês (tracejado). A distância entre as duas linhas é o quanto se pagou acima.

**Pergunta que responde**: "O preço deste item está subindo? A distância para o melhor preço
está diminuindo?"

**Tabela completa em Todos os itens**: a árvore **categoria → item**, com **um mês por coluna** e
o **Período** no fim. O botão **Preço médio / % acima / Pago / Quantidade** escolhe o que as
colunas dos meses mostram. Também tem a **Unidade** e o **Nº no plano** (escondida).

**Tabela completa com um item** (cada loja em cada mês):

| Coluna                    | O que é                                           | Para que serve                                   |
| ------------------------- | ------------------------------------------------- | ------------------------------------------------ |
| **Loja** / **Mês**        | A loja e o mês.                                   | Identifica a linha.                              |
| **Preço médio**           | O preço que a loja pagou no mês.                  | Preço de cada mês.                               |
| **Menor preço da rede**   | O melhor preço pago na rede naquele mês.          | A meta do mês.                                   |
| **Acima do melhor preço** | Quanto a loja ficou acima da meta, em %.          | Distância para a meta.                           |
| **Preço médio da rede**   | O preço médio da rede no mês.                     | O "normal" do mês.                               |
| **Vs. média da rede**     | Quanto a loja ficou acima ou abaixo do normal.    | Mostra se a loja está fora da curva naquele mês. |
| **Quantidade** / **Pago** | Quanto comprou e quanto pagou.                    | Tamanho da compra.                               |
| **Gasto a mais**          | Quanto a loja pagou acima do melhor preço no mês. | Economia possível naquele mês.                   |

### 5.8 Consumo — "Consumo"

**O que mostra**: escolhendo um item, quanto cada loja **consumiu para cada R$ 1 milhão
faturado** (quantidade ÷ faturamento × 1.000.000). A linha tracejada é o consumo das lojas
escolhidas juntas. Em Todos os itens não há gráfico, porque somar kg com litro não faz sentido.

**Pergunta que responde**: "**Esta loja usa mais (ou menos) do item do que as outras**, para o
tamanho dela?" Consumo muito acima pode indicar desperdício, porção diferente ou erro de lançamento.
Muito abaixo pode indicar compra fora do plano.

| Coluna                           | O que é                                 | Para que serve                                          |
| -------------------------------- | --------------------------------------- | ------------------------------------------------------- |
| **Loja** (e **Item** na árvore)  | A loja (e o item).                      | Identifica a linha.                                     |
| **Consumo por R$ 1 mi faturado** | Quantidade ÷ faturamento × 1 milhão.    | Compara o uso do item entre lojas de portes diferentes. |
| **Quantidade** / **Unidade**     | Quanto a loja comprou e em que unidade. | Volume.                                                 |
| **Faturamento da loja**          | O que a loja vendeu no período.         | A régua da conta.                                       |
| **Categoria**                    | Na árvore: a categoria do item.         | Agrupar.                                                |

Loja **sem faturamento** no período fica com o consumo vazio e fora do gráfico.

### 5.9 Desempenho das lojas — "Gasto a mais ÷ faturamento"

**O que mostra**: o ranking das lojas (ou das **regiões**, pelo botão Lojas / Regiões) pelo gasto
a mais dividido pelo faturamento. A régua é a média das lojas escolhidas.

**Pergunta que responde**: "**Quais lojas mais perdem dinheiro** comprando caro, considerando o
tamanho de cada uma?"

> Uma loja que **compra para outras** aparece com porcentagem muito alta: o gasto é dela, mas o
> faturamento é das outras lojas.

**Tabela completa** (o botão **Período / Mês a mês** troca entre o período inteiro e cada loja em
cada mês):

| Coluna                                           | O que é                                         | Para que serve                             |
| ------------------------------------------------ | ----------------------------------------------- | ------------------------------------------ |
| **Loja** ou **Região**                           | A loja ou a região.                             | Identifica a linha.                        |
| **Mês** (só no Mês a mês)                        | O mês.                                          | Ver a evolução da loja.                    |
| **Região** (nas lojas) / **Lojas** (nas regiões) | A região da loja / quantas lojas a região tem.  | Agrupar e dar contexto.                    |
| **Pago**                                         | O que a loja pagou.                             | Gasto real.                                |
| **Gasto a mais**                                 | Quanto pagou acima do melhor preço.             | Economia possível.                         |
| **Acima do melhor preço**                        | O mesmo, em %.                                  | Eficiência de compra.                      |
| **Faturamento**                                  | O que a loja vendeu.                            | Régua de tamanho.                          |
| **Gasto a mais ÷ faturamento**                   | Quanto da receita foi gasto a mais.             | O ranking do cartão: impacto no resultado. |
| **Gasto total ÷ faturamento**                    | Quanto da receita foi gasto nos itens do plano. | Peso das compras na receita.               |

### 5.10 Preços fora do padrão — "Preços fora do padrão, por loja"

Só aparece quando há algum no período.

**O que mostra**: as lojas que mais lançaram preços suspeitos (abaixo de 40% da mediana da rede).

**Pergunta que responde**: "**Onde corrigir o plano?**" Esses preços distorcem o "melhor preço" e
aumentam o gasto a mais de todo mundo. Corrigir na origem deixa os outros números confiáveis.

| Coluna                       | O que é                                                 | Para que serve                                        |
| ---------------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| **Item**                     | O produto com o preço suspeito.                         | O que corrigir.                                       |
| **Loja** / **Mês**           | Quem lançou e quando.                                   | Onde corrigir.                                        |
| **Preço lançado**            | O preço que está no plano.                              | O valor suspeito.                                     |
| **Mediana da rede**          | O preço "do meio" do item na rede, no mesmo mês.        | O valor de referência.                                |
| **Preço ÷ mediana**          | Quanto o preço lançado representa da mediana (ex.: 6%). | Quanto menor, mais provável que seja erro de unidade. |
| **Quantidade** / **Unidade** | Quanto foi lançado e em que unidade.                    | Ajuda a ver se a unidade está trocada.                |

Use o **Exportar** desta tabela para mandar a lista a quem corrige.

---

## 5b. A aba Comparativos — as lojas lado a lado

**O que mostra**: o plano nas linhas (cada **categoria**, que abre nos **itens**, na ordem do plano)
e **uma coluna por loja** (ou por região, ou por estado). Cada loja é comparada com as **outras
lojas escolhidas** — nada de fora da seleção entra na conta. Verde = a loja paga **mais barato**
que a referência; vermelho = **mais caro**; quanto mais forte, mais longe (degraus de 2%, 5%, 10%
e 20%).

**Pergunta que responde**: "Neste item, **quais das minhas lojas pagam mais caro que as outras**,
e quanto dinheiro isso dá?" e "Qual **região** compra mais caro?"

**Os três controles de cima** (à direita, na linha do **Resumo das N colunas**; **Comparar com** em
botões, **Mostrar** e **Colunas** em listas):

| Botão            | Opções                      | O que muda                                                                                                                          |
| ---------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Comparar com** | Média · Melhor · Pior       | A régua: o preço médio das lojas escolhidas (quem compra mais pesa mais), o menor preço entre elas ou o maior.                      |
| **Mostrar**      | Preço · Δ · Ganho R$ · Tudo | Quais números aparecem em cada loja. **Tudo** mostra os três; um só deixa a grade estreita, bom para olhar muitas lojas de uma vez. |
| **Colunas**      | Operação · Região · Estado  | Uma coluna por loja, ou as lojas somadas por região ou estado (o cabeçalho diz quantas: **NE · 16**).                               |

**As colunas da grade**:

| Coluna                            | O que é                                                                                                    | Para que serve                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Categoria / item**              | A categoria (abre nos itens) e o item, com a unidade.                                                      | Identifica a linha.                                                        |
| **Média** / **Melhor** / **Pior** | No bloco **Lojas selecionadas**: o preço médio, o menor e o maior preço do item entre as lojas escolhidas. | Mostra a régua; o número em azul é a que está em uso.                      |
| **Preço** (por loja)              | Pago ÷ quantidade da loja no item. Na linha da categoria, o **pago** da loja na categoria.                 | O preço que a loja pagou.                                                  |
| **Δ** (por loja)                  | Quanto o preço da loja está acima (+) ou abaixo (−) da régua.                                              | Compara lojas de tamanhos diferentes.                                      |
| **Ganho R$** (por loja)           | (preço da loja − régua) × quantidade da loja. **+** = economia possível; **−** = o que ela já economiza.   | Mostra **onde está o dinheiro**: o mesmo % pesa mais em quem compra muito. |

**Resumo das colunas**: o botão **Resumo das N colunas** abre uma faixa com um cartão por coluna
(rola para o lado), **do maior Ganho R$ para o menor**. Cada cartão traz só o que a grade não
mostra: a **posição** (**1ª de 94**), o **Ganho R$** da coluna inteira com o **Δ** ao lado, o
**item onde ela mais perde** (por onde começar a negociar; abaixo da régua, onde mais economiza),
o **Ganho ÷ faturamento** (quanto da receita vai no que se paga acima), o **pago** e os **preços
fora do padrão** das lojas dela (⚠: o Δ pode estar distorcido por preço em outra unidade). Abre sozinho com até 8 colunas (por
região ou estado, por exemplo) e só se a grade ainda mostrar umas 5 linhas; o botão abre e fecha
quando quiser.

**Exemplo**: a régua é a média, R$ 79,47 o kg de filé mignon. A loja pagou R$ 81,99 e comprou
3.500 kg: **Δ +3,2%** e **Ganho +R$ 8,8 mil** — o que ela economizaria pagando a média.

**Cuidados**: item que **uma loja só** comprou não tem régua ("—"). A linha da categoria não tem
preço (somaria kg com litro); ela mostra o Δ e o Ganho da categoria inteira. A linha acima da
grade diz quanto as lojas pagaram acima da régua, a coluna mais cara e as operações escolhidas
**sem plano** no período (que ficam de fora).

---

## 5c. A aba Por índice — o ranking das lojas

**O que mostra**: **uma linha por loja** (ou por região, ou por estado) e **uma coluna por
índice** — o **TOTAL DO PLANO**, uma **categoria** (Camarão, Carnes…) ou um **item**. Abre com as 7
categorias e o total, ordenada pela primeira coluna, do maior para o menor. Ao lado, o **gráfico**
com o ranking do índice que ordena a tabela.

**Pergunta que responde**: "**Quem gasta mais** com camarão (ou carnes, ou um item) **para o
tamanho que tem**?" e "Quem paga **mais acima do melhor preço** da rede neste índice?"

**Os controles de cima**:

| Controle    | Opções                           | O que muda                                                                                      |
| ----------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Índices** | o total, as categorias, os itens | Quais colunas a tabela tem (a busca acha o item pelo nome ou pelo número).                      |
| **Mostrar** | % fat. · R$ · Δ média · A mais   | O número de cada célula (ver abaixo).                                                           |
| **Linhas**  | Operação · Região · Estado       | Uma linha por loja, ou as lojas somadas por região ou estado (o nome diz quantas: **NE · 16**). |
| **Gráfico** | Com gráfico · Só a tabela        | Mostra o ranking ao lado ou dá a largura toda à tabela.                                         |

**Os números (Mostrar)**:

| Opção       | O que é                                                                           | Para que serve                                    |
| ----------- | --------------------------------------------------------------------------------- | ------------------------------------------------- |
| **% fat.**  | O pago nos itens do índice ÷ o faturamento da loja (só os meses com faturamento). | Compara loja grande com pequena.                  |
| **R$**      | O pago no índice, no período.                                                     | Onde está o dinheiro.                             |
| **Δ média** | O % fat. da loja − a média das linhas, em pontos (**+2,10 p.p.**).                | Quanto cada loja está acima ou abaixo das outras. |
| **A mais**  | O que se pagou acima do menor preço da rede no mês, nas mesmas compras.           | Quanto a loja deixou na mesa por preço.           |

**Ordenar**: clique no nome da coluna — 1ª vez do maior, 2ª do menor, 3ª volta à lista. Quem não
tem valor fica sempre no fim. **Média das linhas**, no alto: no %, o pago somado ÷ o faturamento
somado; em R$ e A mais, a média simples — é a linha tracejada do gráfico. **Vermelho** = o maior e
**verde** = o menor da coluna (no % fat. e no A mais).

**Exemplo**: Camarão, 01–12/2026 — média 5,08% do faturamento; 89.CB RECREIO no topo com 13,68%
(gasta com camarão quase três vezes o que a média gasta, para o tamanho dela).

**Cuidados**: **⚠** ao lado do nome = o pago no plano passa de metade do faturamento no DW
(17.VST RECIFE e 03.CB JK em 2026) — confira o faturamento antes de comparar. Loja sem
faturamento mostra **—** no %. Em tela estreita, a aba mostra a tabela **ou** o gráfico (**Ver**)
e os controles ficam em **Ajustes**; no celular, cada loja vira um cartão e a ordem fica em
**Ordenar por**.

---

## 6. Exportar para o Excel

- **Exportar no alto do painel**: um arquivo com 5 planilhas (**Mês a mês**, **Categorias**,
  **Itens**, **Lojas** e **Preços fora do padrão**).
- **Exportar da aba Comparativos**: a grade, uma linha por item e uma de total por categoria, com
  a régua e os números que o **Mostrar** escolheu em cada loja (ou região, estado).
- **Exportar da aba Por índice**: uma linha por loja (ou região, estado), na ordem da tela, com o
  faturamento e o **pago**, o **% do faturamento** e o **A mais** de cada índice marcado; a
  primeira linha é a **Média das linhas**.
- **Exportar de um cartão expandido**: só aquela tabela, com as linhas que estão na tela (busca e
  filtros aplicados) e todas as colunas, inclusive as escondidas.

Quem pode abrir o módulo pode exportar.

## 7. Cuidados ao ler os números

1. **Preço fora do padrão infla o gasto a mais.** Se um item tem ⚠, confira a lista de preços
   fora do padrão antes de concluir que ele é caro.
2. **O melhor preço é sempre da rede inteira**, mesmo que você escolha poucas lojas. Assim a
   referência não muda com o filtro.
3. **O mês corrente aparece baixo** porque nem todas as lojas lançaram o plano. Veja a coluna
   **Lojas**.
4. **Loja que compra para outras** fica com o gasto ÷ faturamento muito alto. Não é
   necessariamente um problema.
5. **Lojas Vasto têm lista própria.** O mesmo número no plano pode ser outro produto (o 2.1 é
   bacalhau no Coco Bambu e bijupirá na Vasto). Por isso a tela separa os itens pelo **nome do
   produto**, e um produto nunca é comparado com outro.
6. **Linha de grupo não mostra preço nem quantidade**, porque somaria unidades diferentes.
7. **Variação dos 4 números = mesmas lojas; variação por item = todas as lojas escolhidas.**

## 8. De onde vêm os dados e quem acessa

- **Fonte**: o plano de preço que as lojas lançam, guardado no **DW** (a base de dados da rede).
  Os dados são lidos na hora em que você clica em **Pesquisar** ou em **atualizar**, e vão até o
  último mês carregado (normalmente o mês passado).
- **Fora da conta**: a loja de teste da tecnologia e as linhas de total do plano.
- **Permissão**: `plano-preco.ler` libera abrir, consultar as lojas do seu acesso e exportar. A
  `plano-preco.exportar` existe só por exigência técnica e hoje não libera nada.
- **É só consulta**: o módulo não grava nem altera nada.
