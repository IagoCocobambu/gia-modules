import type { ModuleFaq } from '@gia-cb/sdk/modules'

// Treinamento de quem usa a tela (padrão 4: sem comparar com sistema anterior). Cada número,
// regra e aviso da tela tem explicação aqui — no celular não há dica ao passar o mouse.

export const faq: ModuleFaq = {
  summary:
    'O **Acompanhamento de Consumo** guarda a leitura diária dos relógios de **energia, água, gás de cozinha e gás do ar** de cada loja e mostra o consumo do dia e do mês, o **consumo para cada R$ 1.000 vendidos**, a comparação com a **meta**, as **contas pagas** (com leitura das faturas por IA), a **análise de água** entre lojas e a **auditoria** de tudo o que foi alterado. Escolha a loja e o período e clique em **Pesquisar**; as abas ficam embaixo da tela.',
  sections: [
    {
      id: 'como-usar',
      title: 'Como usar a tela',
      content: `
## Pesquisar

1. Escolha a **loja** (só aparecem as lojas do seu acesso).
2. Escolha o **período**: mês inicial e final, até **12 meses**, sem passar do mês atual.
3. Clique em **Pesquisar**. Com a mesma loja e o mesmo período na tela, o botão vira
   **Atualizar** e busca tudo de novo.

A loja e o período valem para todas as abas. Depois da pesquisa, a barra de filtros fica
numa linha só, para sobrar espaço para os dados.

## As abas

As abas ficam **embaixo**, na barra inferior: **Painel**, **Diário**, **Valores de conta**,
**Análise de Água** e **Auditoria**. Em tela estreita, as abas que não cabem rolam pelas setas
(o botão de lista à esquerda mostra todas). O contador **Total** à direita mostra quantas
linhas a aba aberta tem.

A **Análise de Água** aparece apagada e não abre por enquanto: o acompanhamento começa pelas
contas de **gás**. Ela será liberada numa próxima versão.

## Configurações da loja

O botão de **engrenagem** na barra de filtros abre as configurações da loja escolhida. Ele só
aparece para quem pode configurar (time central).
      `,
    },
    {
      id: 'painel',
      title: 'Painel: cartões, gráfico e mapa de calor',
      content: `
Período sem nenhuma leitura nem faturamento: o Painel mostra só o aviso **Nenhuma leitura**,
sem cartões, gráfico nem grade. As leituras do dia são lançadas na aba **Diário**.

## Consumo por R$ 1.000 vendidos (razão)

**Razão do mês = consumo do mês ÷ faturamento do mês × 1.000.** É quanto a loja gastou de
cada utilidade para cada R$ 1.000 vendidos. Ex.: 669,99 m³ de água com R$ 612.000 de
faturamento → 669,99 ÷ 612.000 × 1.000 = **1,0948 m³ por R$ 1.000**.

## Os números de cada cartão

- **Razão do mês**: a do último mês do período.
- **Consumo do mês** (em negrito): a soma dos consumos lançados no Diário no último mês do
  período, na unidade da utilidade (kWh, m³).
- **Consumo em dd/mm** (em negrito): o consumo do **último dia lançado** no Diário nesse mês;
  o rótulo diz qual dia. Leitura sem a do dia anterior não tem consumo e não conta. Sem
  nenhum dia lançado no mês, aparece **—**.
- **Média**: média simples das razões dos meses do período (mês sem lançamento não entra).
- **Último trimestre**: média das razões dos três últimos meses do período.
- **Evolução**: (último trimestre − média) ÷ média. Negativa = a loja está gastando menos do
  que a média do período.
- **Meta por dia**: o consumo por dia que a loja quer não passar (ex.: energia 1.500 kWh/dia),
  configurado na aba **Metas**. É um número fixo: não muda de um mês para o outro.
- **Selo**: **Meta batida** quando a **média por dia** do último mês (consumo do mês ÷ dias com
  consumo lançado) é menor ou igual à meta por dia; **Não batida** quando passa; **Sem dado**
  quando não há lançamento no mês, quando a loja não usa aquela utilidade ou quando a meta é 0.

Exemplo: meta de água 25 m³/dia; no mês, 203 m³ em 7 dias lançados = 29 m³/dia, maior que a
meta → **não batida**. A comparação é sempre por dia, para o mês em andamento valer pelos dias
que já têm leitura.

## Consumo ou Faturamento

A chave **Mostrar: Consumo | Faturamento** fica no cabeçalho do módulo, antes da loja e do
período. **Faturamento** é o consumo **por R$ 1.000 de faturamento** (a razão). Ela vale
para o módulo inteiro na hora, sem pesquisar de novo: troca os cartões, o gráfico e a grade
**Resumo mês a mês** juntos. No celular, a barra recolhe ao pesquisar: abra-a pela seta do
cabeçalho para trocar.

- **Consumo** (padrão): o número grande é o **consumo do mês** (kWh, m³); embaixo vêm o consumo do
  último dia lançado e a **média**, o **último trimestre** e a **evolução** calculados sobre o
  consumo de cada mês. O mês em andamento entra com o que já foi lançado, então ele puxa a
  média e o trimestre para baixo até o mês fechar.
- **Faturamento**: o número grande é a razão do mês (consumo por R$ 1.000 de faturamento), e
  média, trimestre e evolução são da razão.
- A **meta por dia** e o selo **Meta batida** são os mesmos nos dois modos: sempre o consumo
  por dia contra a meta por dia. Por isso o cartão mostra sempre a **média por dia** do mês. No
  modo Consumo, o cartão mostra também a linha **por R$ 1.000** (a razão do mês), só como
  informação.
- Na grade **Resumo mês a mês**, o modo **Consumo** mostra só o consumo de cada utilidade (as
  colunas **Razão** saem, também do Excel do **Exportar**); em **Faturamento**, o consumo e a
  razão aparecem lado a lado.

## Mensal ou Diário

Ao lado, a chave **Mensal | Diário** (depois da pesquisa, **Mês | Dia**) também vale para o
módulo inteiro, sem pesquisar de novo.

- **Mensal** (padrão): o consumo do mês inteiro.
- **Diário**: a **média por dia** = consumo do mês ÷ **dias com consumo lançado** no Diário.
  O mês em andamento vale pelos dias que já têm leitura (ex.: 1.249,05 kWh em 7 dias lançados
  = 178,44 kWh por dia). Em **Consumo + Diário**, o número grande do cartão é a média por dia
  do último mês, e média, trimestre e evolução são calculados sobre a média por dia de cada
  mês; o cartão mostra também o consumo do mês e o do último dia lançado. O gráfico mostra a
  média por dia de cada mês, e a grade mostra a coluna **kWh/dia** (m³/dia) e cada mês abre
  os dias lançados (veja "Grade mês a mês e mapa de calor").
- A **razão por R$ 1.000** por dia é igual à do mês (consumo ÷ dias sobre faturamento ÷ dias),
  então ela não muda; em **Faturamento + Diário**, a linha em negrito do cartão passa a ser a
  **média por dia**.
- A cor da grade (mapa de calor) não muda com a chave: ela sempre compara a média por dia (a
  mesma conta) com a meta por dia.
- O Excel do **Exportar** traz o total e a média por dia de cada utilidade.

## Gráfico

Mostra o valor de cada mês do período (linha forte) contra os mesmos meses do ano anterior
(linha clara). Escolha a utilidade acima do gráfico. A chave **Consumo | Faturamento** do
cabeçalho troca a linha: **Consumo** mostra quanto a loja consumiu em cada mês (kWh, m³);
**Faturamento**, a razão (consumo por R$ 1.000 de faturamento). No eixo, valores de 10 mil para cima aparecem abreviados ("12,3 mil").

A frase embaixo do gráfico traz o último mês do período: o valor contra o do ano anterior,
o **consumo do mês**, o **consumo do último dia lançado** e o faturamento.
A linha cheia é o período pesquisado; a tracejada, o mesmo mês do ano anterior. Mês sem
lançamento ou sem faturamento fica sem ponto, e a linha é interrompida.

## Botão Totais

O botão **Totais** abre e fecha os cartões. No celular eles começam fechados, para sobrar
espaço para a grade.

## Grade mês a mês e mapa de calor

Cada linha é um mês. Em cada utilidade há três colunas: o **consumo** (kWh, m³; em **Diário**,
a média por dia), a **vs meta** (a diferença contra a meta por dia, em %) e a **Razão** (só em
**Faturamento**). Por último, o faturamento. A coluna **vs meta** compara
a **média por dia** do mês (total ÷ **dias com consumo lançado** no Diário — o mês em andamento
vale pelos dias que já têm leitura) com a **meta por dia** da loja: diferença = (média por dia −
meta) ÷ meta. Dentro da tolerância (padrão 5%), sem cor; **acima** da meta,
vermelho; **abaixo**, verde — mais forte quanto mais longe (até 20 pontos além da tolerância).
Sem meta configurada (0), a coluna fica com **—**. A seta e a porcentagem dizem o mesmo que a
cor, em texto. Passe o mouse no % para ver o total, a média por dia, os dias lançados, a
meta e a diferença.

Cada número tem a sua coluna, então a **calculadora** da grade lê todos: some consumos, tire a
média das diferenças (ex.: clique no % de energia de três meses e a calculadora mostra a soma e
a média) ou calcule com a razão e o faturamento. O Excel do **Exportar** traz também a coluna
"vs meta".

**Com a chave em Diário, a grade vira um acordeão.** Cada mês do período fica numa linha (com a
média por dia e quantos dias foram lançados); clique no mês (ou na seta ao lado dele) para abrir
os **dias** daquele mês, um por linha, com o consumo do dia e a diferença do dia contra a mesma
meta por dia. Clique de novo para fechar. **Abrir todos** / **Fechar todos** abre ou fecha os
meses de uma vez. No dia não há razão nem faturamento (o faturamento é do mês). Com um mês
aberto, a calculadora conta os dias dele e deixa a linha do mês de fora no Shift + clique, para
não somar o mês e os dias juntos. Em Diário, o Excel leva cada mês seguido de **todos** os dias
dele, abertos ou não. Em **Mensal**, a grade continua com um mês por linha.

## Mês sem dado e faturamento que faltou

Mês sem nenhum lançamento aparece com **—** (sem dado), nunca como zero. O mesmo vale para
cada utilidade: se no mês nenhum dia tem consumo dela — a loja não lançou, ou lançou leituras
soltas, sem a do dia anterior (o consumo do dia é a leitura menos a da véspera) —, ela fica
**—** e o selo diz **Sem dado**. Quando o
**faturamento** de um mês não veio, a tela avisa e a razão desse mês fica vazia — ela nunca é
calculada com zero, como se a loja não tivesse vendido.
      `,
    },
    {
      id: 'diario',
      title: 'Diário: leituras, consumo em 24 h e evolução',
      content: `
## O que cada coluna mostra

- **Leitura**: o número do relógio no dia.
- **Consumo em 24 h**: leitura do dia − leitura do **dia anterior**. Só é calculado entre dias
  seguidos; o dia 1 usa o último dia do mês anterior. Sem o dia anterior, fica vazio. Ex.:
  7.844,90 − 7.819,60 = **25,30 m³**.
- **Evolução**: (consumo do dia − consumo do dia anterior) ÷ consumo do dia anterior. Se o
  consumo anterior foi zero, a evolução é 0%. Ex.: (25,30 − 22,54) ÷ 22,54 = **12,2%**.
- **Responsável**: quem leu o relógio (texto livre). **Usuário**: o login de quem gravou.

Escolha o **mês** no seletor da aba (os meses do período pesquisado; começa no último).
Consumo negativo aparece em vermelho; campo vazio é **—**, nunca zero. Com a utilidade
lançada por consumo, a coluna de leitura vira **Leitura calculada**. A evolução de cada
relógio começa escondida (mostre pelo menu de colunas).

## Dados: água e gás de cozinha em tabela e gráfico

O botão **Dados**, na barra da tabela, abre uma seção acima dela com três quadros (escolha no
seletor). Ela começa fechada; o mesmo botão fecha. Com a seção aberta, ou em tela baixa, a aba
**rola**: a tabela do Diário guarda espaço para pelo menos 5 linhas.

- **Água - Mensal**: um mês do período por linha — **consumo** de água do mês (soma dos dias),
  **dias** do mês no calendário, **m³/dia** (consumo ÷ dias do mês) e **faturamento** do mês.
  Mês sem lançamento aparece com 0. O gráfico mostra o faturamento em colunas verdes ao fundo
  (escala à direita, em R$ mil) e a média m³/dia numa linha laranja (escala à esquerda).
- **Água - Diário** e **Gás Coz - Diário**: um dia lançado do mês escolhido no seletor da aba
  por linha — **leitura anterior** (a do dia lançado antes; no 1º dia, a do último dia lançado
  no mês anterior, ou 0 se não houver), **leitura atual**, **consumo** do dia e
  **faturamento**. O gráfico mostra o consumo de cada dia em colunas laranja.

A cor do m³/dia e do consumo do dia compara com as **referências da loja**: água no mês
(padrão 25 m³/dia), água por dia (padrão 25 m³) e gás de cozinha por dia (padrão 115 m³), com
a tolerância de cor de cada utilidade (padrão 5%). Diferença menor que a tolerância, sem cor;
acima da referência, vermelho; abaixo, verde, mais forte quanto maior a diferença. Sem
referência, sem cor. O faturamento por dia ainda não está disponível: a coluna mostra **—**.

## Leitura ou consumo

Cada utilidade pode ser lançada de dois jeitos, conforme a configuração da loja:

- **Leitura** (padrão): você digita o número do relógio e o consumo é calculado.
- **Consumo**: você digita o consumo do dia e a leitura é montada somando o consumo à leitura
  anterior.

Mudar o modo nas configurações não reescreve o que já foi gravado.

## Vários relógios e medidores internos

Com os **relógios extras** ligados (até 5 de água e 2 de gás de cozinha) ou os **medidores
internos de energia** ligados nas configurações (cozinha, bar, shopping…), a loja lança cada
relógio ou medidor e o total da utilidade é a **soma** deles.

- No **Novo lançamento**, o campo do total (ex.: **Energia — soma dos medidores**) continua à
  vista, vai somando enquanto você digita e **não aceita digitação**: preencha só os relógios
  ou medidores logo abaixo dele.
- No modo **leitura**, preencha a leitura de **todos** os relógios ou medidores do dia (ou de
  nenhum): com um vazio, a soma cairia e o consumo do dia sairia errado. No modo **consumo**,
  o que ficar vazio só não entra na soma.
- Os medidores de energia seguem o **modo de lançamento da energia** (leitura ou consumo).
- Na **importação de planilha**, com os medidores ligados, a coluna do total de energia não é
  lida: o total sai da soma das colunas dos medidores.
- Ao incluir ou desativar um relógio ou medidor, a soma das leituras muda de patamar: confira
  o consumo do primeiro dia depois da mudança.

## Lançar, corrigir e excluir

- **Novo lançamento**: data, hora, responsável e as leituras (ou consumos). Datas futuras não
  são aceitas.
- Cada loja tem **um lançamento por dia**. Se o dia já foi lançado, a tela pergunta se você
  quer **substituir**.
- **Editar**: clique no lápis da linha. Qualquer dia pode ser corrigido; tudo fica na
  Auditoria.
- **Excluir**: a lixeira da linha apaga o dia (com confirmação).

Ao salvar, editar ou excluir, o consumo e a evolução do mês **e do mês seguinte** são
recalculados — corrigir o último dia do mês acerta também o dia 1 do mês seguinte.

## Avisos antes de salvar

- **Falta o dia anterior**: o consumo do dia que você está lançando ficará vazio. Você pode
  confirmar e salvar assim mesmo, e lançar o dia que falta depois.
- **Leitura atípica**: consumo negativo, ou acima de **5 vezes a mediana** dos últimos 15
  consumos positivos (com pelo menos 3). Ex.: mediana de 24 m³ → avisa acima de 120 m³. Confira
  o número; se estiver certo, confirme e salve.

## Trocas de medidor

Quando a concessionária troca o relógio, registre a troca: a leitura final do medidor que saiu e a
inicial do novo. A diferença fica **só registrada** — ela não entra na conta, e o consumo do dia
da troca sai como a diferença das leituras (pode ficar negativo). Quem pode lançar pode
registrar, editar e excluir trocas.

## Importar planilha

**Importar planilha** aceita **.xlsx** ou **.csv** (o formato .xls não serve: abra e salve como
.xlsx). Vale a **1ª aba**, com o **ano na célula A3** e os dados a partir da linha com **DATA**:
três colunas por utilidade, e "n/a" ou vazio fica sem dado. Sem hora, vale 09:00; data
repetida, vale a última linha. O botão de **baixar o modelo** traz o mês pronto para
preencher.

A tela pede para **confirmar o ano** e mostra a **prévia**: dias novos e dias que vão
**substituir** um lançamento já gravado. Linhas com erro aparecem com o motivo; você pode
corrigir o arquivo ou importar só as válidas. A gravação é **tudo ou nada**: se o servidor
recusar alguma linha, nada é gravado.

## Exportar e PDF

**Exportar** baixa a planilha do mês na tela (com os filtros da tabela). No celular, a tabela
vira cartões, com Editar e Excluir em cada um. **PDF** gera o diário
do mês para imprimir, com a loja e o mês no cabeçalho.
      `,
    },
    {
      id: 'valores',
      title: 'Valores de conta: faturas, tarifas, desvios e detalhamentos',
      content: `
O seletor no alto da aba (com **Enviar faturas** e **Nova conta** à direita, no mesmo lugar
em todas as visões) troca entre quatro visões: **Contas** (as contas pagas, para
cadastrar e editar), **Desvios** (cada mês contra o mesmo mês do ano anterior), **Mercados**
(energia da concessionária ao lado da do mercado livre) e **Detalhamento** (faturamento,
consumo e valor de cada utilidade por mês). O contador **Total** conta os meses; em
**Mercados**, as contas de energia.

## Contas

As contas são cadastradas pelo **mês de pagamento**, com **uma fatura por utilidade**. Cada
fatura tem o **mês de referência** (o consumo a que ela se refere), o **início e o fim da
leitura**, o **consumo** e o **valor**. A energia tem duas partes: **concessionária** e
**mercado livre**.

**Tarifa = valor ÷ consumo.** Na energia, cada parte é dividida pelo próprio consumo.

**Gás comprado mais de uma vez no mês**: as notas de gás (de cozinha e do ar) do mesmo mês de
pagamento **somam**. Pelo **Enviar faturas**, cada nota é somada ao que o mês já tem — pode
enviar uma por vez, conforme chegam, ou várias juntas. O período da conta vai do início da
primeira nota ao fim da última. Enviar de novo a mesma nota (mesmo período, consumo e valor)
é recusado, para não contar duas vezes — e a mesma nota duas vezes no mesmo envio também. Na **Nova conta** ou no **Editar**, informe a soma das
notas. Energia e água continuam com uma fatura por mês: a segunda troca a primeira.

Meses do período sem conta aparecem como **pendentes**. O aviso acima da tabela conta só os
meses **já fechados**: o mês atual fica Pendente na tabela, porque a conta dele ainda não
chegou, mas não entra no aviso. Ele some quando todos os meses anteriores ao atual, dentro do
período pesquisado, têm conta.
Clique em **Cadastrar** na linha pendente para lançar a conta daquele mês. Um mês que já tem
conta é aberto para **editar** (clique na linha); o mês de pagamento não muda na edição.

O formulário tem o **mês de pagamento** e o total no alto e **uma aba por utilidade**
(Energia, Água, Gás de cozinha, Gás do ar). Na conta nova, **Próxima** passa de aba em aba e,
na última, vira **Salvar conta**; dá para clicar direto em qualquer aba. Um Salvar grava
todas as utilidades. Se algo estiver errado, a tela abre a aba do problema e marca a aba com
um **ponto vermelho**.

## Regras do formulário

- Utilidade em branco fica de fora. Utilidade preenchida precisa do mês de referência, do
  início e do fim da leitura (início antes do fim), do consumo **e** do valor.
- A energia tem um período de leitura só. Em **Compra de energia**, marque de quem a loja
  compra: **Concessionária**, **Mercado livre** ou as duas. Aparecem o consumo e o valor só do
  que está marcado, e pelo menos uma fica marcada. O que foi desmarcado não entra na conta (o
  que você digitou volta se marcar de novo antes de salvar).
- A escolha fica **guardada neste navegador**: a próxima **Nova conta** já abre com ela. Na
  edição, a conta abre com o que ela já tem. Só a energia tem essa escolha; água e gás não
  mudam.
- Numa conta já gravada, não dá para apagar a fatura de uma utilidade pela edição.
- Números negativos não são aceitos. O mês de pagamento não pode passar do mês atual.

## Enviar faturas (assistente com leitura automática)

1. Clique em **Enviar faturas** e escolha um ou mais arquivos: PDF ou foto (JPG, PNG, WEBP),
   até 7 MB cada. Arquivo de outro tipo ou maior fica de fora, e o último passo diz qual foi.
2. Abre o **assistente de faturas**, já no passo 1, e cada fatura é lida e preenche os
   campos: utilidade (e se a energia é do **mercado livre**), mês de pagamento, mês de
   referência, início e fim da leitura, consumo e valor.
   - **PDF da concessionária** com um **modelo** conhecido (ex.: Comgás, Bahiagás, Ultragaz,
     nota fiscal de GLP): os campos saem do texto do PDF, na hora, e a tela confere as contas
     da própria fatura (consumo × tarifa = valor, leitura atual − anterior = consumo). Acima
     dos campos aparece **"lidos do PDF pelo modelo …"**.
   - **Foto, PDF escaneado ou concessionária sem modelo**, ou quando uma conta da fatura não
     bate: quem lê é a **IA**, **três faturas ao mesmo tempo** (acima dos campos: **"lidos pela
     IA"**). Enquanto lê uma, dá para conferir outra.
   Se a IA estiver **sobrecarregada** (pico de uso no Google), o passo mostra
   "Tentando de novo" e a leitura é repetida sozinha até 3 vezes, com alguns segundos entre
   uma e outra. Se ainda assim não der, o passo fica vermelho: clique em **Ler de novo** mais
   tarde ou preencha à mão.
3. **Um passo por fatura**: a fatura fica à esquerda e os campos à direita. No celular, o
   botão **Campos | Fatura** troca as duas. O que foi lido tem um ícone ao lado do nome do
   campo (✦ quando foi a IA); o que **não** foi lido fica em branco e destacado em amarelo — no
   mês, aparece **Escolher o mês**: clique e escolha na grade. **Confira tudo** com a fatura.
   Para a IA ler a fatura (ex.: o modelo ou a IA deixou campos em branco), clique em **Ler com
   a IA** (fatura lida pelo modelo) ou **Ler de novo** (fatura lida pela IA), embaixo dos
   campos. Se você já mudou ou preencheu algum campo, a tela pergunta antes, porque a nova
   leitura troca o que você fez.
   - Na **nota fiscal de GLP**, o consumo vem em **kg**, como na nota, e o vencimento e o
     período de leitura só aparecem quando a nota os traz: senão, preencha.
   - **Fatura lida pela IA: a IA pode cometer erros.** Um aviso azul acima dos campos
     lembra disso. Confira **cada campo** com a fatura (utilidade, meses, datas da leitura,
     consumo e valor), corrija o que estiver diferente e marque **Conferi os campos com a
     fatura**: sem essa marca, a fatura não é confirmada. O que você envia entra nos
     indicadores da loja.
4. Clique em **Confirmar e próxima**. O botão só liga com todos os campos preenchidos e
   certos. Ele leva à próxima fatura ainda não conferida; a seta **‹** volta.
5. No último passo, **Revisar e enviar**, as faturas aparecem por **mês de pagamento** (cada
   mês é uma conta), com o total. Clique em **Enviar** para gravar tudo de uma vez. Nada é
   gravado antes disso.

**As bolinhas do rodapé** são os passos, uma por fatura, e a última é o **Revisar e
enviar**. Clique numa delas para ir àquele passo. A cor diz o estado:

- **verde com ✓**: conferida;
- **contorno azul**: pronta para conferir;
- **amarela**: falta campo;
- **vermelha**: a IA não conseguiu ler — preencha olhando a fatura ou clique em **Ler de
  novo**;
- **girando**: a IA ainda está lendo.

**No Revisar e enviar** aparecem também:

- **o que falta conferir**, com o atalho para cada fatura;
- **as faturas lidas pela IA**, com o atalho para cada uma: confira de novo os valores antes
  de enviar;
- **fatura repetida**: duas de energia (ou duas de água) no mesmo mês de pagamento. O envio
  fica parado até você corrigir o mês de uma delas ou clicar em **Tirar do envio** (lixeira).
  Notas de gás no mesmo mês não são repetidas: elas somam. Mas **a mesma nota de gás duas
  vezes** no envio (mesmo período, consumo e valor) também para o envio, com o aviso das duas
  faturas: tire uma delas, senão ela contaria em dobro;
- **mês que já tem conta gravada**: mostra o valor de hoje e o novo de cada fatura; no gás,
  o valor de hoje mais as notas do envio.

**Cada fatura troca só a sua utilidade.** Exemplo: enviar só a fatura de água de nov/2026
muda a água desse mês. A energia e o gás que já estavam gravados continuam como estavam. Na
energia, a fatura da concessionária e a do **mercado livre** são partes separadas. A do
mercado livre sozinha não muda o período de leitura que a energia do mês já tem.

**Enviar** grava tudo ou nada: se der erro, nada é gravado, e o que você conferiu continua no
assistente. Fechar o assistente antes de enviar pergunta se você quer **descartar** as
faturas. Os arquivos não ficam guardados.

A Auditoria registra cada mês gravado, que os dados vieram da leitura por IA e quem conferiu.

**A fatura está pequena para ler?** Clique em **Tela cheia**, no alto da fatura: ela ocupa a tela
toda, ajustada à largura. **Esc** ou **Sair da tela cheia** voltam para o passo, sem perder nada.
Onde o aparelho não tem tela cheia (iPhone), use **Abrir em outra aba**.

**A fatura não aparece ao lado dos campos?** Alguns celulares não mostram PDF dentro da tela:
clique em **Abrir a fatura** (ou em **Abrir em outra aba**, no alto da fatura).

**Consumo como vem na fatura**: a IA copia o consumo na unidade impressa — kWh na energia, m³
na água e no gás encanado, e **kg** na nota de GLP vendido por peso. Não há conversão.
**Nota de GLP a granel** (entrega no tanque) não tem período de leitura: a IA deixa o
**início e o fim** em branco, e você preenche (por exemplo, as datas entre uma entrega e a
seguinte).

## Desvios

Compara cada **mês de referência** do período com o **mesmo mês do ano anterior**:

- **Diferença** = ano anterior − atual. Positiva = a loja reduziu.
- **Variação** = soma das diferenças ÷ soma do **ano anterior**. Ex.: 44.700 ÷ 733.920 =
  **6,09%** de redução.
- **Tarifa média** = valor total ÷ consumo total.

Escolha a utilidade acima da tabela. A variação considera só os meses que têm conta nos dois
anos; mês sem fatura mostra **Sem conta**. Faturas com o mesmo mês de referência são somadas.

## Mercados (concessionária × mercado livre)

Duas tabelas lado a lado, só de energia: **Concessionária** (mercado regulado) à esquerda e
**Mercado livre** à direita. Cada linha é uma **conta paga no período**, pelo **mês de
referência** da fatura de energia (o Exportar traz também o mês de pagamento). Conta só de gás
ou de água não entra.

- Cada tabela mostra o **consumo (kWh)**, a **tarifa** e o **valor** daquele mercado.
- **Tarifa** = valor do mercado ÷ consumo do próprio mercado.
- Os **cards** de cima trazem o **valor** e a **tarifa média** de cada mercado. Tarifa média =
  valor total ÷ consumo total, só das contas com os dois preenchidos.
- Cada tabela tem a **sua busca, ordenação e Exportar**: ordenar ou filtrar uma não muda a
  outra. No celular, as duas ficam uma embaixo da outra, em cartões.

Acima das tabelas, **dois gráficos** mês a mês, pelo mês de referência:

- **Consumo por mercado**: uma coluna por mês, com a parte da **concessionária** (âmbar)
  embaixo e a do **mercado livre** (verde) em cima. O texto acima do gráfico diz quanto do
  consumo do período veio do mercado livre (ex.: "mercado livre = 26,5% do total").
- **Tarifa de cada mercado**: uma linha por mercado, em R$/kWh. O texto diz quanto o mercado
  livre saiu **mais barato** (ou mais caro) que a concessionária no período, pelas tarifas
  médias dos cards. Ex.: R$ 0,4110 ÷ R$ 0,9279 → **55,7% mais barato**.

Duas contas com o mesmo mês de referência somam no mesmo mês do gráfico.

## Detalhamento

Uma linha por **mês de pagamento**: o **faturamento** do mês (o mesmo do Painel) e, de cada
utilidade, o **consumo** e o **valor da conta**. A **energia** é a soma da concessionária com o
mercado livre. Mês sem conta aparece apagado, com "—".

Os **cards** de cima mostram:

- **faturamento**: soma do faturamento dos meses do período;
- **energia (conc. + ML)**: soma do consumo de energia das contas;
- **valor das contas**: soma de todas as utilidades;
- **contas ÷ faturamento**: valor das contas ÷ faturamento, só dos meses que têm os dois. Ex.:
  R$ 93.475,77 de contas num mês de R$ 3.501.000,00 = **2,67%**.

Mês sem faturamento mostra "—" na coluna e fica fora da porcentagem.

Acima da tabela, **dois gráficos** mês a mês, pelo mês de pagamento:

- **De onde vem o valor das contas**: uma coluna por mês, dividida por utilidade (energia em
  âmbar, água em azul, gás de cozinha em rosa, gás do ar em violeta). O texto diz qual
  utilidade pesa mais no período (ex.: "energia = 71,1% do total").
- **Contas ÷ faturamento**: a porcentagem de cada mês, numa linha. Mês sem conta ou sem
  faturamento fica sem ponto.

## Gráficos de Mercados e Detalhamento

- O botão **Gráfico**, ao lado das visões, abre e fecha os gráficos. Ele vale para as duas
  visões.
- Com o botão intocado, os gráficos ficam **abertos enquanto a tabela ainda mostra umas 5
  linhas**. Em tela mais baixa, eles fecham sozinhos e voltam quando o espaço volta. Depois que
  você usa o botão, vale a sua escolha até recarregar a página.
- Passe o mouse num mês para ver os números dele. Os mesmos números estão na tabela.
- Em tela muito baixa, cada tabela guarda uma altura mínima e a visão **rola** para mostrar o
  resto.
      `,
    },
    {
      id: 'agua',
      title: 'Análise de Água',
      content: `
> **Desativada por enquanto.** O acompanhamento começa pelas contas de gás; esta aba será
> liberada numa próxima versão. O que está abaixo é como ela vai funcionar.

## O que compara

Para cada loja escolhida, o período pesquisado contra o **mesmo período do ano anterior**, em
quatro séries: **consumo do diário** (soma dos lançamentos), **consumo da conta** e **valor da
conta** (faturas de água) e **faturamento**.

## Variação e Redução

- **Variação** = (atual − anterior) ÷ anterior. Ex.: 1.420 → 1.265 m³ = **−10,92%**.
- **Redução** = (anterior − atual) ÷ atual. No mesmo exemplo, **+12,25%**. No faturamento,
  (atual − anterior) ÷ atual.

A cor diz se o número é bom: no consumo e no valor da conta, **cair é bom** (verde); no
faturamento, **subir é bom**.
A seta (▲/▼) diz para onde o número foi. **Sem base** quer dizer que falta o número de um dos
períodos (por exemplo, a conta do ano anterior não foi cadastrada) ou que o divisor é zero.

## Totais

Os cartões no alto somam as lojas escolhidas que têm o número **nos dois períodos**; a loja
sem o número em um deles fica fora do total daquela série.

## Quais lojas

O filtro de lojas da aba começa com a loja da pesquisa. Você pode escolher outras lojas do seu
acesso; quem tem a permissão de ver a rede pode comparar **todas as lojas da rede** (somente
leitura).
As lojas de fora do seu acesso aparecem com o selo **rede** e pelo código da loja no sistema de consumo. A tabela é atualizada logo depois
que você termina de marcar as lojas.
      `,
    },
    {
      id: 'auditoria',
      title: 'Auditoria',
      content: `
## O que fica registrado

Toda gravação deixa um registro: **quem**, **quando**, a **tela** (Diário, Contas,
Configurações, Trocas de medidor), a **ação** (criação, alteração, exclusão, importação) e o
**antes e depois** de cada campo que mudou. Clique numa linha para ver as mudanças.

Filtre por tela, ação ou texto, e exporte a lista. O período é o da pesquisa. Quando há mais
de 1.000 registros, a lista mostra os mais novos e avisa.
      `,
    },
    {
      id: 'configuracoes',
      title: 'Configurações da loja',
      content: `
## As abas

As configurações ficam em **3 abas**: **Lançamento**, **Medidores** (relógios de água e de gás
de cozinha e medidores internos de energia) e **Metas** (no celular, os
nomes encurtam e as abas rolam para o lado). Mude
o que precisar em qualquer aba e clique em **Salvar** uma vez só: ele grava todas as abas
juntas. Se algum campo estiver errado, a tela abre a aba do problema, e a aba ganha um ponto
vermelho.

Na **loja sem configuração**, o botão principal vira **Próxima** e leva de aba em aba; na
última, vira **Salvar configuração**. Até salvar, valem os valores padrão.

## O que se configura

- **Modo de lançamento** de cada utilidade: leitura ou consumo.
- **Relógios de água** (até 5) e **de gás de cozinha** (até 2), com o nome de cada um.
- **Medidores internos de energia**: nome, ordem e ativo. Ligados, o total de energia da loja
  passa a ser a **soma** dos medidores ativos, e eles seguem o modo de lançamento da energia.
  Remover um medidor o **desativa** (o histórico continua).
- **Meta por dia** de cada utilidade (padrão: energia 1.500 kWh, água 25 m³, gás de cozinha
  115 m³, gás do ar 50 m³). É com ela que o selo **Meta batida** e as cores da grade comparam
  a média por dia de cada mês. 0 = sem meta (sem cor e sem selo).
- **Tolerância de cor** (padrão 5%): até quantos % acima ou abaixo da meta a célula da grade
  fica sem cor.

A tolerância vai de 0 a 100%; a meta não pode ser negativa. Toda alteração fica na
Auditoria.
      `,
    },
    {
      id: 'celular',
      title: 'No celular',
      content: `
## Filtros que recolhem

No celular, ao pesquisar, a barra de filtros **recolhe** e a tela fica para o resultado. Toque
na **seta** do cabeçalho para reabrir os filtros e fazer outra pesquisa. Se faltar a loja ou o
período estiver errado, a barra continua aberta para você corrigir.

## Gráficos

Em Mercados e Detalhamento, os gráficos começam **fechados**. Toque em **Gráfico** para
abri-los acima das tabelas. No toque não há dica sobre o mês: os números estão na tabela.

## Dados do Diário

No Diário, toque em **Dados** para abrir a água mês a mês e a água e o gás de cozinha dia a
dia. As tabelas da seção rolam para o lado quando não cabem.

## Tabelas em cartões

As tabelas viram **cartões**, um por linha. Todos os botões mostram o nome (não há dica ao
passar o dedo): a explicação de cada número está nesta FAQ.

## Lançar pelo celular

O Diário e o Novo lançamento funcionam igual no celular — é o jeito mais rápido de lançar a
leitura na frente do relógio.
      `,
    },
    {
      id: 'permissoes',
      title: 'Permissões',
      content: `
| Permissão | O que libera |
| --- | --- |
| Consultar | todas as abas das lojas do seu acesso, **Exportar** e **PDF** |
| Lançar | novo lançamento, editar, excluir, importar planilha, trocas de medidor |
| Contas | enviar faturas (assistente com IA), conferir, gravar e editar as contas |
| Configurar | configurações da loja |
| Ver a rede | Análise de Água com todas as lojas da rede (somente leitura) |

Sem a permissão, o botão não aparece. Peça ao seu gestor a permissão que faltar.
      `,
    },
  ],
  qa: [
    {
      category: 'Diário',
      items: [
        {
          q: 'Por que o consumo do dia ficou vazio?',
          a: 'Porque falta o lançamento do **dia anterior** (o consumo é a diferença entre dias seguidos). Lance o dia que falta e o consumo aparece.',
        },
        {
          q: 'Corrigi o último dia do mês. O mês seguinte muda?',
          a: 'Sim. Ao salvar, o consumo do dia 1 do mês seguinte e o total dele são recalculados juntos.',
        },
        {
          q: 'Lancei um dia que já existia. O que acontece?',
          a: 'A tela pergunta se você quer **substituir** o lançamento daquele dia. Cada loja tem um lançamento por dia.',
        },
        {
          q: 'Por que a tela avisou "leitura atípica"?',
          a: 'O consumo ficou negativo ou mais de 5 vezes acima da mediana dos últimos 15 consumos. Confira o número no relógio; se estiver certo, confirme e salve.',
        },
        {
          q: 'Posso lançar um dia futuro?',
          a: 'Não. Só dias que já passaram (pelo horário de Brasília).',
        },
        {
          q: 'A troca de medidor corrige o consumo?',
          a: 'Não. A troca fica só registrada (leitura final do medidor que saiu, inicial do novo e a diferença). O consumo do dia da troca continua sendo a diferença das leituras.',
        },
      ],
    },
    {
      category: 'Painel',
      items: [
        {
          q: 'Por que a razão do mês está vazia?',
          a: 'Falta o consumo ou o **faturamento** daquele mês. A tela avisa quando o faturamento não veio — a razão nunca é calculada com zero.',
        },
        {
          q: 'O que é "Sem dado" no selo da meta?',
          a: 'Não há consumo lançado no último mês do período, a loja não usa aquela utilidade ou a meta por dia dela é 0 (sem meta). Configure a meta na aba Metas das Configurações.',
        },
      ],
    },
    {
      category: 'Contas e IA',
      items: [
        {
          q: 'A fatura foi lida errado. E agora?',
          a: 'Corrija o campo no passo da fatura antes de confirmar, ou clique em Ler com a IA / Ler de novo (embaixo dos campos) para a IA ler outra vez. Se você já mudou algum campo, a tela pergunta antes de trocar. Nada é gravado antes do Enviar, no último passo, e o que a IA não leu fica em branco e destacado.',
        },
        {
          q: 'Por que algumas faturas são lidas na hora e outras demoram?',
          a: 'O PDF de uma concessionária que já tem modelo é lido direto do texto do arquivo, em menos de um segundo, sem a IA. Foto, PDF escaneado, concessionária sem modelo ou fatura em que uma conta não bateu vão para a IA, que leva alguns segundos. Acima dos campos, a tela diz quem leu. Novos modelos entram conforme chegam faturas de exemplo de cada concessionária.',
        },
        {
          q: 'A leitura por IA falhou. Perdi o que já tinha?',
          a: 'Não. O passo daquela fatura fica vermelho, com Ler de novo e Ver o motivo, e você pode preencher os campos à mão olhando a fatura. As outras faturas seguem normalmente.',
        },
        {
          q: 'Mandei duas faturas do mesmo mês e da mesma utilidade. O que acontece?',
          a: 'O Revisar e enviar avisa a repetida e não deixa enviar. Corrija o mês de pagamento de uma delas ou clique em Tirar do envio (lixeira).',
        },
        {
          q: 'O mês já tinha conta. Enviar a fatura apaga o resto?',
          a: 'Não. Cada fatura troca só a sua utilidade naquele mês; o Revisar e enviar mostra o valor de hoje e o novo. As outras utilidades ficam como estavam.',
        },
        {
          q: 'Posso enviar faturas de vários meses de uma vez?',
          a: 'Sim. O assistente separa por mês de pagamento, e o Enviar grava todos os meses juntos (tudo ou nada).',
        },
      ],
    },
    {
      category: 'Acesso e ambiente',
      items: [
        {
          q: 'Apareceu "Este ambiente é de teste". O que é?',
          a: 'Você está no ambiente de testes do portal: lá só a loja de teste pode ser alterada. As outras lojas podem ser consultadas, mas não alteradas. No portal de uso normal isso não acontece; se aparecer nele, avise o time do Portal GIA: a liberação da gravação não foi configurada.',
        },
        {
          q: 'Por que não vejo o botão de lançar (ou de contas, ou a engrenagem)?',
          a: 'Cada ação tem a sua permissão (veja a seção Permissões). Peça ao seu gestor a que faltar.',
        },
        {
          q: 'Por que só aparecem algumas lojas na Análise de Água?',
          a: 'Você vê as lojas do seu acesso. A comparação com a rede inteira depende da permissão de ver a rede.',
        },
        {
          q: 'O Exportar respeita os filtros?',
          a: 'Sim: baixa o que a tabela da aba mostra, com os filtros aplicados.',
        },
      ],
    },
  ],
}
