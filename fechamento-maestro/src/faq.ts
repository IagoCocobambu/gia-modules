import type { ModuleFaq } from '@gia-cb/sdk/modules'
import { COLUNAS_ATIVAS, COLUNAS_DESLIGADAS, linhasDaFaq } from './colunas'

export const faq: ModuleFaq = {
  summary:
    'O **Fechamento Maestro** monta o fechamento diário dos **pedidos de delivery** de uma loja num período: soma o que foi pago em cada dia e divide em **Online** (pago no app ou no parceiro), **Adquirentes** (vale-refeição e benefícios, o tipo ONLINE VR) e **Offline** (pago na entrega). Também confere cada pedido — se as formas de pagamento somam o total pago e se os descontos somam o desconto total — e aponta as **divergências**. Os pedidos vêm da API do DW na hora da pesquisa e os vales, do cadastro de formas de pagamento do Maestro; nada é gravado no portal.',
  sections: [
    {
      id: 'primeiros-passos',
      title: 'Primeiros passos',
      content: `
## Montando o fechamento

1. Escolha a **Loja** no seletor (dá para digitar parte do nome). A primeira loja
   da lista já vem selecionada.
2. Informe a **Data inicial** e a **Data final** — as duas começam em *ontem*.
3. Clique em **Pesquisar**.

No alto da tela fica a barra com o título do módulo, a **loja**, as **datas**, o
**Canal** e o **Pesquisar**, numa linha só. Ela é a mesma antes e depois de
pesquisar; em tela mais estreita, as datas, o Canal e o Pesquisar descem juntos
para a segunda linha. No computador, passe o mouse no título para ler o que o
módulo faz. Depois de pesquisar, a tela mostra, de
cima para baixo:

- a **seção de canais e totais**: os **canais** de venda e os **totais** do
  período inteiro — ou só do **canal** escolhido (no celular, ela abre pelo
  botão **Totais**);
- a **tabela de pedidos**: uma linha por pedido, com número, cliente, origem, status, total pago, forma de pagamento e o
  **Tipo** de cada forma (ONLINE, ONLINE VR, OFFLINE). Outras colunas (valores
  por grupo, checks, endereço...) se ligam no botão de colunas. **Clique num
  pedido** para abrir o detalhe da conciliação, com os valores e os checks.

Para ver os valores de um dia só, pesquise com a **data inicial e a final iguais**
àquele dia. O fechamento somado dia a dia de um período está na aba
**Fechamento diário** do Excel.

## Só divergências

O botão **Só divergências** mostra apenas os pedidos (não
cancelados) com algum check **Divergente**. O número no botão é quantos pedidos
do período têm divergência — em vermelho quando há algum. Clique de novo para
voltar a ver todos. Nas linhas da tabela, pedido com divergência fica com o
fundo levemente vermelho.

## Canais (iFood, App, 99Food...)

À esquerda da seção de totais (em cima, no celular) fica o **anel de canais**:
cada fatia é um canal de venda (App Coco Bambu, iFood, 99Food, Pedido
manual...), do tamanho da parte dele no **total pago**. No meio do anel ficam o
total pago e quantos pedidos entraram nele. As cores são as mesmas das
etiquetas da coluna *Origem* da tabela. Entram só os pedidos **não
cancelados**.

No computador, **passe o mouse** sobre uma fatia: a dica mostra o **nome do
canal**, o **valor pago**, a **porcentagem** do total e quantos **pedidos** ele
teve.

Clique (ou toque) numa fatia — por exemplo, a do **iFood** — e **tudo passa a
ser só dele**: os **14 totais** ao lado, a **tabela**, o número do **Só
divergências** e o **Exportar**. Assim dá para ver, por exemplo, quanto entrou em
Adquirentes online só no iFood. O anel apaga os outros canais, o meio dele passa
a mostrar o nome, o valor, a porcentagem e os pedidos do canal escolhido, e os
totais mostram o aviso *Totais só de iFood · 230 de 410 pedidos* — quantos
pedidos do canal entraram, de quantos da pesquisa. Para voltar à pesquisa inteira, clique no **meio do anel** (*ver
todos*) ou na fatia escolhida de novo.

O seletor **Canal**, na barra de filtros, à esquerda do **Pesquisar**, faz o
mesmo — é por ele que se escolhe um canal com a seção de totais fechada, um canal
que só teve cancelados (que não tem fatia no anel) ou um canal pelo teclado. O
seletor e o anel andam juntos: escolher num muda o outro. Diferente da loja e das
datas, o canal **vale na hora**, sem precisar pesquisar de novo. Ele fica
desativado antes da primeira pesquisa e quando a pesquisa só tem pedidos de um
canal. Ao pesquisar outra loja ou período, o canal escolhido continua — se a
pesquisa nova não tiver pedidos daquele canal, volta a **Todos os canais**. O anel é sempre da pesquisa inteira: ele não muda de tamanho quando
você escolhe um canal. Pedido sem origem informada aparece como **Sem origem**.

## Totais do período

O botão **Totais**, na barra da tabela, abre e fecha a seção acima da tabela,
com os canais e os **14 indicadores** do fechamento do período inteiro. Cada indicador tem
um ícone, o **valor** em destaque e o nome embaixo. Os 14 ficam sempre à vista,
ao lado do anel: primeiro os grupos de pagamento — **Online**, **Adquirentes
online**, **Offline total** com as duas partes dele (**Offline entrega própria** e
**Offline entrega parceiro**) e **Adquirentes offline** —, depois os 4
**cancelados**, **Descontos loja**, **Descontos parceiro** e os dois **sem
classificação**. **No celular** a seção fica acima da lista de pedidos, com os indicadores em
duas colunas, e começa fechada: toque em **Totais** para abri-la.

As cores ajudam a ler de relance: os grupos de pagamento têm cada um a sua cor;
os **cancelados** ficam vermelhos quando há valor e **sem classificação** fica
amarelo quando há valor — o normal é zero. No computador, **passe o mouse** sobre
um indicador para ver a explicação da conta (a tabela abaixo traz a mesma
explicação de cada um).

**Cada indicador é um filtro da tabela.** Clique (ou toque) num indicador e a
tabela passa a mostrar **só os pedidos que entram naquela conta** — por exemplo,
em **Adquirentes online**, só os pedidos não cancelados com vale pago antes; em
**Cancelado offline**, só os cancelados com parte paga na entrega. O indicador
fica marcado e aparece, na barra da tabela, um botão com o nome dele: clique nele
(ou no indicador de novo) para voltar a ver todos os pedidos. Pesquisar de novo
também tira o filtro. Os valores da barra de totais **não mudam** com o filtro do
indicador — se mudassem, os outros indicadores zerariam. Eles seguem só o
**Canal** escolhido. Indicador zerado não tem pedido para mostrar
e não filtra. O filtro combina com **Só divergências** (mostra os divergentes
dentro do indicador) e vale para o **Exportar**: o Excel sai com os pedidos
filtrados e o subtítulo de cada aba diz qual filtro estava ligado.

Os indicadores, na ordem:

| Indicador | O que soma |
|---|---|
| **Online** | formas ONLINE (pagas antes, no app ou no parceiro), **menos** o benefício que foi para Descontos parceiro |
| **Adquirentes online** | vales ONLINE VR pagos antes, no app ou no parceiro (o nome termina em *PRE PAGO*). No 99Food, **sem** o incentivo da 99 que vem junto |
| **Offline total** | tudo o que foi pago na entrega, em dinheiro ou na maquininha (tipo OFFLINE) |
| **Offline entrega própria** | a parte do Offline total recebida pelo entregador **da loja**: fica no caixa. Pedido sem entregador informado entra aqui |
| **Offline entrega parceiro** | a parte do Offline total recebida pelo entregador **do iFood ou da 99**: vem no repasse |
| **Adquirentes offline** | vales ONLINE VR passados na entrega, sem *PRE PAGO* (ex.: *VR Refeição*) |
| **Cancelado online / adquirentes online / adquirentes offline / offline** | o mesmo, só dos pedidos **cancelados** |
| **Descontos loja** | desconto total dos pedidos **despachados ou entregues** (venda concluída) |
| **Descontos parceiro** | benefício do iFood ao cliente (formas *BENEFICIO IFOOD...*), **sem o frete**, nos pedidos que têm alguma forma ONLINE VR ou OFFLINE; e, no 99Food pago com vale, o **incentivo da 99** menos a taxa de serviço |
| **Valor sem classificação** | valor em formas de pagamento que vieram sem nome (o normal é zero) |
| **Pagamentos sem classificação** | quantas formas de pagamento ficaram sem classificação |

**Offline total** é a soma de **entrega própria** e **entrega parceiro**: não some os
três, senão o mesmo dinheiro conta duas vezes. No fechamento de caixa, a entrega
parceiro conta como **online**. O detalhe do pedido e o Excel mostram quem entregou
(*Entregue por*).

A coluna **Descontos parceiro** da tabela mostra o valor de cada pedido.
O benefício que entra em **Descontos parceiro** sai do
**Online** quando o pedido tem parte online: ele foi pago pelo parceiro, não
pelo cliente. Por isso Online + Adquirentes online + Adquirentes offline +
Offline total + Sem classificação pode ficar abaixo do total pago, pela diferença do
que foi para Descontos parceiro.

No **99Food pago com vale**, o incentivo da 99 vem com o mesmo nome do vale, como se o
cliente tivesse pago. O módulo separa: **Adquirentes online** fica com o que passou no
vale, o mesmo valor do portal da operadora, e o resto vai para **Descontos parceiro**.
A conta do vale é: soma das parcelas − incentivo da 99 + taxa de serviço. Exemplo:
R$ 100,00 em parcelas, R$ 20,00 de incentivo e R$ 5,00 de taxa dão R$ 85,00 no vale e
R$ 15,00 em Descontos parceiro. No 99Food pago **online** ou na entrega, o incentivo
continua dentro de Online e Offline.

Quando há **pagamento sem classificação**, o último indicador fica **vermelho**:
clique nele para ver na tabela os pedidos com forma de pagamento sem nome, e num
pedido para abrir o detalhe com cada forma. Sem nenhum, ele mostra **0** em verde.

No computador, a seção fica **aberta** enquanto, com ela aberta, a tabela ainda
mostra umas **5 linhas** de pedidos; numa janela mais baixa ela fica **fechada**,
para sobrar espaço para a tabela — e acompanha a janela se você mudar o tamanho
dela. Depois que você clica em **Totais**, vale a sua
escolha até recarregar a página. Numa janela muito baixa, a tabela mantém umas **4
linhas** à vista e a tela inteira rola. A barra mostra o período inteiro do **Canal**
escolhido (ou de todos) — o *Só divergências*, a busca e os filtros de coluna
não mudam os totais. Para recortar os totais, escolha um **canal** no anel ou no seletor **Canal**.

## Limites do período

- As datas **não podem ser futuras**.
- A data final **não pode ser menor** que a inicial.
- O intervalo é de **no máximo 31 dias**.

Períodos longos demoram: 31 dias de uma loja movimentada levam cerca de 25 a 30
segundos. Enquanto carrega, o botão **Pesquisar** fica girando — não precisa
clicar de novo.

Se você mudar a loja ou as datas depois de pesquisar, a tela continua mostrando
a pesquisa anterior até você clicar em **Pesquisar** de novo. Se nada mudou, o
botão fica desativado.
      `,
    },
    {
      id: 'conciliacao',
      title: 'Como a conciliação funciona',
      content: `
## Tipo das formas de pagamento → Online, Adquirentes, Offline

Cada pedido traz as formas de pagamento num texto como
*PIX ONLINE PIX - PRE PAGO (144.9), BENEFICIO IFOOD ENTREGA - PRE PAGO (4.31)*.
O módulo separa cada forma com o seu valor e dá a ela um **tipo**, por estas
regras, nesta ordem (a primeira que servir vale):

| Tipo | Soma em | Quando | Exemplos |
|---|---|---|---|
| **SEM CLASSIFICAÇÃO** | Sem classificação | a forma veio sem nome ou como *DESCONHECIDO* | — |
| **ONLINE VR** | Adquirentes online (com *PRE PAGO*) ou Adquirentes offline (sem) | o nome contém uma forma marcada como *ONLINE VR* no **cadastro de formas de pagamento** do Maestro (a da mesma origem do pedido, ou sem origem) | online: *MEAL_VOUCHER ONLINE ALELO - PRE PAGO*, *PLUXEE - PRE PAGO*; offline: *VR Refeição*, *Alelo Refeição* |
| **ONLINE** | Online | o nome termina em *- PRE PAGO* | *PIX - PRE PAGO*, *CREDIT ONLINE VISA - PRE PAGO*, *BENEFICIO IFOOD - PRE PAGO* |
| **OFFLINE** | Offline | qualquer outra forma | *CREDIT OFFLINE*, *DEBIT OFFLINE*, *CASH OFFLINE* |

A coluna **Tipo** da tabela mostra os tipos de cada pedido (ex.: *ONLINE; ONLINE
VR* quando o pedido foi pago parte no cartão e parte no vale). Use o filtro da
coluna para ver, por exemplo, só os pedidos com ONLINE VR.

Os benefícios do iFood (*BENEFICIO IFOOD...*) contam como **ONLINE**: são pagos
pelo iFood, não pelo cliente na entrega.

A lista do que é ONLINE VR vem do **cadastro de formas de pagamento** do Maestro,
lido a cada pesquisa. Uma forma nova de vale que não
esteja no cadastro entra como ONLINE (se for pré-paga) ou OFFLINE — peça ao time
de TI para incluí-la no cadastro.

## Os dois checks

Cada pedido passa por dois checks:

| Check | Fica **OK** quando | Fica **Divergente** quando |
|---|---|---|
| **Check pagamentos** | todas as formas têm valor e classificação, e a soma delas é igual ao **Total pago** | alguma forma está *SEM CLASSIFICAÇÃO* ou sem valor, ou a soma não bate com o total pago |
| **Check descontos** | a soma dos descontos listados é igual ao **Desconto total** | a soma não bate, ou algum desconto veio sem valor |

A comparação é **centavo a centavo** — não há tolerância. O detalhe do pedido
(clique na linha) mostra o motivo exato de cada divergência, por exemplo
*Soma das formas de pagamento (R$ 120,00) diferente do total pago (R$ 125,00)*.

## Venda concluída

Um pedido é **venda concluída** quando o status é *Despachado* (DISPATCHED) ou
*Entregue* (DELIVERED) — o pedido saiu da loja. *Concluído* (COMPLETED) é o prato
pronto na cozinha, ainda não despachado, e **não** conta. A coluna *Venda
concluída* e o Excel mostram isso, e só os pedidos com venda concluída entram
em **Descontos loja**. Os demais pedidos não cancelados entram no fechamento
normalmente.

## Pedidos cancelados

Pedidos **cancelados** aparecem na tabela de pedidos, mas ficam **fora dos
valores de venda** do fechamento (Online, Adquirentes, Offline, descontos, sem
classificação) e da contagem de divergências. O que foi cancelado tem
indicadores próprios: **Cancelado online, adquirentes online, adquirentes
offline e offline**. No Excel eles vão numa aba à parte.

## Em que dia o pedido cai

O dia do fechamento é a **data de criação** do pedido, no horário de São Paulo.
Um pedido criado às 23h50 do dia 10 e entregue no dia 11 entra no dia **10**.
      `,
    },
    {
      id: 'colunas',
      title: 'O que cada campo mostra',
      content: `
## Tabela de pedidos

No computador, passe o mouse no **título de uma coluna** para ver o que ela mostra
e, nas calculadas, a conta. São os mesmos textos das tabelas abaixo.

De cara, a tabela mostra: **Nº
pedido, Data criação, Nº parceiro, Nº conta, Nome cliente, Origem, Status do
pedido, Total pago, Desconto total, Descontos parceiro, Forma de pagamento
e Tipo**. As outras
colunas começam **desligadas**: ligue-as no botão de **colunas** da barra da
tabela. Nº pedido, Data criação, Nome cliente, Origem, Status do pedido, Forma
de pagamento e Tipo são **obrigatórias** e não podem ser escondidas.

**Forma de pagamento** e **Descontos** têm largura máxima: o texto comprido termina
em "…". Passe o mouse nele para ler tudo, ou clique no pedido e veja cada item no
detalhe.

Colunas que aparecem de cara:

| Coluna | O que é |
|---|---|
${linhasDaFaq(COLUNAS_ATIVAS)}

Colunas desligadas (ligue pelo botão de colunas):

| Coluna | O que é |
|---|---|
${linhasDaFaq(COLUNAS_DESLIGADAS)}

Mesmo com os checks desligados, o pedido com divergência fica com o fundo
levemente vermelho, e o botão **Só divergências** continua funcionando.

## Busca, ordenação e colunas

No computador, filtre pelo **funil** de cada coluna (por exemplo, o Tipo ONLINE
VR ou um número de pedido) e clique no cabeçalho para **ordenar**. No celular
há um **campo de busca** que procura em todas as colunas de uma vez. O botão de
**colunas** liga e desliga as colunas (vale até recarregar a página; ao abrir
de novo, volta ao padrão). A **calculadora** soma os valores em que você clicar na
tabela (Alt + clique subtrai; Shift + clique pega um intervalo).

## Dados pessoais do cliente

CPF, e-mail, telefone, número e referência do endereço só aparecem completos
para quem tem a permissão **Ver os dados pessoais completos do cliente**. Para
os demais, eles chegam **mascarados** do servidor:

| Campo | Completo | Mascarado |
|---|---|---|
| **CPF cliente** | 123.456.789-01 | \\*\\*\\*.456.789-\\*\\* |
| **Email cliente** | joao.silva@gmail.com | jo\\*\\*\\*@gmail.com |
| **Telefone cliente** | (11) 98765-4321 | (11) \\*\\*\\*\\*\\*-4321 |
| **Número / Referência** | 120 / Ap. 42 | \\*\\*\\* |

O nome do cliente e o nome da rua aparecem sempre. O mascaramento é feito no
servidor: sem a permissão, o dado completo nem chega ao seu navegador.

## No celular

No celular, toque em **Totais** para abrir, acima da lista, a seção com os
**canais** e os **totais** (ela começa fechada, para sobrar espaço para a lista).
Toque numa fatia do anel para ver só aquele canal (o meio do anel mostra o
nome e os números dele; toque no meio para voltar a todos), e num indicador para
filtrar a lista pelos pedidos dele. A explicação de cada indicador está em *Totais do período*, nesta
ajuda.
O título fica em cima, com a loja e as datas embaixo. Ao tocar em **Pesquisar**,
a loja e as datas **se recolhem** para a tela ficar com o resultado; toque na
**seta** ao lado do título para abri-las de novo e fazer outra pesquisa. Se a
pesquisa for recusada (por exemplo, data final antes da inicial), elas ficam
abertas para você corrigir.

Os botões da barra da tabela aparecem **só com o ícone**, para caberem numa linha:

| Ícone | O que faz |
|---|---|
| **Funil com um número** | **Só divergências**: mostra só os pedidos com divergência; o número é quantos são |
| **Gráfico de pizza** | **Totais**: abre e fecha a seção de canais e totais |
| **Folha de papel** | **PDF por canal**: baixa o PDF com os totais de cada canal |
| **Colunas** | liga e desliga os campos que aparecem no *ver mais* |
| **Calculadora** | soma os valores em que você tocar na lista |
| **Seta para baixo** | **Exportar**: baixa a planilha em Excel |

A tabela de pedidos vira **cartões** com número, data,
total pago e tipo: toque em **ver mais** para os outros campos ligados, e no
cartão para abrir o detalhe. Use o **campo de busca** para achar um pedido. O
botão de **colunas** também funciona no celular: as colunas que você ligar
aparecem no *ver mais*. Só divergências, Exportar e PDF por canal funcionam igual ao
computador.
      `,
    },
    {
      id: 'exportar',
      title: 'Exportando para Excel',
      content: `
Com a permissão de exportação, o botão **Exportar** da barra da tabela baixa um
arquivo **.xlsx** com **3 abas**:

| Aba | O que tem |
|---|---|
| **Fechamento diário** | uma linha por dia, com a linha **Total** |
| **Pedidos** | os pedidos **não cancelados**, com **todas as colunas da tabela** (inclusive as desligadas, como Nº parceiro, Nº conta e os dados do cliente), a conciliação de cada um e as divergências por extenso |
| **Cancelados** | os pedidos cancelados, à parte |

O que vai para o arquivo segue a tabela: os pedidos que estão nela — com o
*Só divergências*, a busca e os filtros de coluna. A aba **Fechamento diário**
soma esses mesmos pedidos por dia; sem nenhum filtro, a linha **Total** de cada
aba bate com os totais do período. Por isso a coluna **Online** do arquivo é o
Online **líquido** (sem o benefício que foi para Descontos parceiro), e os
descontos saem em duas colunas, **Descontos loja** e **Descontos parceiro**, com
a mesma regra dos cards. Com algum filtro ligado, o subtítulo de cada aba avisa
quantos pedidos entraram (ex.: *filtrado: 12 de 340 pedidos*).

As abas de pedidos levam todas as colunas, mesmo as que estão desligadas na
tela. CPF, e-mail, telefone, número e referência saem como você os vê: sem a
permissão de dados pessoais, **mascarados** também no arquivo. A coluna
**Online (bruto)** é o online do pedido sem abatimento; **Online (líquido)** é
o que soma no card Online.

As linhas **Total** usam a fórmula SUBTOTAL: se você filtrar no próprio Excel,
o total acompanha. O nome do arquivo segue o padrão do portal:
*GIA - Fechamento Maestro - &lt;loja&gt; - &lt;período&gt;.xlsx*.
      `,
    },
    {
      id: 'pdf-por-canal',
      title: 'PDF com os totais de cada canal',
      content: `
Com a permissão de exportação, o botão **PDF por canal**, na barra da tabela antes
do **Exportar**, baixa um **PDF** (A4) com os totais separados por canal —
pronto para enviar ou imprimir. Ele aparece quando os pedidos da pesquisa terminam
de carregar (não aparece durante a pesquisa nem quando ela não traz pedidos).

- No alto: **Fechamento Maestro**, a **loja**, o **período** e quando o PDF foi
  gerado.
- Depois, uma seção para **cada canal** da pesquisa (iFood, App Coco Bambu,
  Pedido manual...), do que mais vendeu para o que menos vendeu: o **anel** com a
  fatia do canal em destaque, o total pago, a porcentagem e os pedidos dele, e os
  **14 indicadores só daquele canal** — os mesmos números que a tela mostra
  quando você escolhe o canal no anel ou no seletor **Canal**.
- Canal que só teve pedidos cancelados também entra, com venda zero e os
  cancelados nos indicadores dele.

O PDF é sempre da **pesquisa inteira**: o canal escolhido, o clique num
indicador, o *Só divergências* e os filtros de coluna não mudam o arquivo. Para
baixar a tabela como está na tela, use o **Exportar** (Excel). No celular o
botão funciona igual. O nome do arquivo segue o padrão do portal:
*GIA - Fechamento Maestro - &lt;loja&gt; - Totais por canal - &lt;período&gt;.pdf*.
      `,
    },
    {
      id: 'origem-dos-dados',
      title: 'De onde vêm os dados',
      content: `
Os pedidos vêm da **API do DW** (\`api-dw.cocobambu.com\`, consulta *Delivery*),
que lê o Maestro — a mesma fonte do **Reports Maestro**. A lista de formas
**ONLINE VR** vem do **cadastro de formas de pagamento** do Maestro. A cada **Pesquisar** o portal busca os dois na hora e faz a
conciliação; nada é gravado no portal.

A loja é identificada pelo **número da loja** no cadastro da Empresa no portal.
Ele vem do **vínculo da Empresa com a BI do Simphony**, que começa sempre pelo
número (ex.: *01 CB Go* → loja **01**). Se a Empresa não tiver esse vínculo, vale o
**número no começo do nome** (ex.: *01.CB GOIANIA* → loja **01**).

O resultado de uma pesquisa fica guardado por **30 minutos**: pesquisar de novo a
mesma loja e o mesmo período nesse prazo mostra o resultado na hora. Para buscar
dados atualizados antes disso, recarregue a página (F5) e pesquise de novo.

Cada rede do portal usa a **própria credencial** da API. Se a rede da loja ainda não
tem uma, a pesquisa avisa em vez de trazer os pedidos de outra loja com o mesmo
número.

O seletor mostra só as lojas do **seu escopo** de Empresas no portal, e só as
cadastradas como **empresa** (com CNPJ) — operações/propriedades sem CNPJ
próprio, como escritório e centro de distribuição, ficam de fora. O servidor
confere isso de novo a cada pesquisa. Se uma loja do seletor não tiver número em
nenhum dos dois lugares, a pesquisa avisa que falta o número no cadastro.
      `,
    },
  ],
  qa: [
    {
      category: 'Conciliação',
      items: [
        {
          q: 'O que significa um pedido "Divergente"?',
          a: 'Que a conta do pedido não fechou: ou a soma das formas de pagamento é diferente do total pago, ou alguma forma veio sem nome (SEM CLASSIFICAÇÃO), ou a soma dos descontos é diferente do desconto total. Clique no pedido para ver o motivo exato e os valores de cada item.',
        },
        {
          q: 'O que significa a coluna Tipo?',
          a: 'É o tipo de cada forma de pagamento do pedido: ONLINE (pago antes, no app ou no parceiro), ONLINE VR (vale-refeição e benefícios, que somam em Adquirentes), OFFLINE (pago na entrega) e SEM CLASSIFICAÇÃO. Um pedido pago de duas formas mostra os dois tipos, separados por ponto e vírgula. Use o filtro da coluna para ver só um tipo.',
        },
        {
          q: 'Apareceu valor em "Sem classificação". O que faço?',
          a: 'É uma forma de pagamento que veio do Maestro sem nome ou como DESCONHECIDO — não dá para saber o tipo dela. Abra o pedido e confira-o no Maestro. O valor fica fora de Online, Adquirentes e Offline, mas continua no total pago, e o pedido fica divergente.',
        },
        {
          q: 'Por que os benefícios do iFood contam como Online?',
          a: 'Porque não são pagos pelo cliente na entrega: o iFood banca o valor e repassa à loja, como um pagamento online. Eles vêm com "PRE PAGO" no nome (ex.: BENEFICIO IFOOD ENTREGA - PRE PAGO) e não estão no cadastro como ONLINE VR, então contam como ONLINE.',
        },
        {
          q: 'Qual a diferença entre Adquirentes e Offline?',
          a: 'Adquirentes (ONLINE VR) é o que foi pago com vale-refeição ou benefício que está no cadastro de formas de pagamento como ONLINE VR. Offline é o resto do que é pago na entrega e não é pré-pago: dinheiro (CASH OFFLINE) e cartão na maquininha (CREDIT OFFLINE, DEBIT OFFLINE).',
        },
        {
          q: 'Qual a diferença entre Offline entrega própria e Offline entrega parceiro?',
          a: 'É quem recebeu o dinheiro na entrega. Entrega própria: o entregador é da loja, e o valor fica no caixa dela. Entrega parceiro: o entregador é do iFood ou da 99, e o valor chega no repasse, então conta como online no fechamento de caixa. Os dois somam o Offline total. Pedido sem entregador informado, comum nos lançados à mão, entra em entrega própria. Para saber quem entregou, abra o detalhe do pedido e veja Entregue por.',
        },
        {
          q: 'Qual a diferença entre Adquirentes online e Adquirentes offline?',
          a: 'Os dois são vales ONLINE VR. Adquirentes online é o vale pago antes, no app ou no parceiro — o nome termina em PRE PAGO (ex.: MEAL_VOUCHER ONLINE ALELO - PRE PAGO, PLUXEE - PRE PAGO). Adquirentes offline é o vale passado na entrega, sem PRE PAGO (ex.: VR Refeição, Alelo Refeição, Ticket Refeição).',
        },
        {
          q: 'Um vale-refeição entrou em Online ou Offline em vez de Adquirentes. Por quê?',
          a: 'Porque o nome dele não está no cadastro de formas de pagamento do Maestro como ONLINE VR (para a origem do pedido ou para todas). Sem isso, a forma pré-paga entra como ONLINE e a não pré-paga como OFFLINE. Peça ao time de TI para incluir a forma no cadastro; a mudança vale na próxima pesquisa.',
        },
        {
          q: 'Posso cadastrar ou mudar a classificação de uma forma de pagamento?',
          a: 'Não por esta tela. A lista ONLINE VR vem do cadastro de formas de pagamento do Maestro. Para incluir ou mudar uma forma, peça ao time de TI; a mudança vale para todas as lojas a partir da próxima pesquisa.',
        },
        {
          q: 'Pedidos cancelados entram no fechamento?',
          a: 'Não nos valores de venda. Eles aparecem na tabela de pedidos, mas ficam fora de Online, Adquirentes, Offline, dos descontos e da contagem de divergências. O valor cancelado aparece nos indicadores Cancelado online, Cancelado adquirentes online, Cancelado adquirentes offline e Cancelado offline. No Excel vão numa aba Cancelados à parte.',
        },
        {
          q: 'Como são calculados Descontos loja e Descontos parceiro?',
          a: 'Descontos loja soma o desconto total dos pedidos despachados ou entregues (status Despachado ou Entregue); pedido só Concluído (prato pronto) ou cancelado fica de fora. Descontos parceiro soma o benefício que o iFood deu ao cliente (formas BENEFICIO IFOOD) nos pedidos que têm alguma forma ONLINE VR ou OFFLINE; esse valor sai do Online. No 99Food pago com vale, soma o incentivo da 99 menos a taxa de serviço; esse valor sai de Adquirentes online. Nos dois casos, foi o parceiro, não o cliente, que pagou.',
        },
        {
          q: 'Por que a soma das formas de pagamento de um pedido do 99Food é maior que Adquirentes online?',
          a: 'Porque o incentivo da 99 vem em parcelas com o mesmo nome do vale. Adquirentes online mostra só o que passou no vale, para bater com o portal da operadora. A diferença aparece no detalhe do pedido, em Incentivo da 99 dentro do vale, e soma em Descontos parceiro.',
        },
        {
          q: 'O frete que o iFood paga entra em Descontos parceiro?',
          a: 'Não. Quando o iFood banca parte do frete da loja, isso é um acerto entre os dois no repasse: não está na conta do cliente e não conta como desconto da venda. No detalhe do pedido, Incentivo parceiro (com frete) mostra tudo o que o iFood bancou, e Vai para Descontos parceiro, só o que entra no card.',
        },
        {
          q: 'Por que Online + Adquirentes + Offline total não dá o total pago?',
          a: 'Porque o que vai para Descontos parceiro sai do Online (iFood) ou de Adquirentes online (vale no 99Food). Some Descontos parceiro e Sem classificação aos grupos de pagamento e a conta fecha com o total pago dos pedidos não cancelados — o mesmo total do meio do anel de canais.',
        },
        {
          q: 'O indicador "Pagamentos sem classificação" ficou vermelho. O que faço?',
          a: 'Clique ou toque nele (no celular, ele está no botão Totais): a tabela passa a mostrar só os pedidos com forma de pagamento sem nome ou DESCONHECIDO. Clique num pedido para abrir o detalhe, veja qual forma ficou sem classificação e confira-o no Maestro. O valor aparece em Valor sem classificação e o pedido fica divergente.',
        },
        {
          q: 'Um pedido entregue depois da meia-noite cai em qual dia?',
          a: 'No dia em que foi criado. O fechamento usa a data de criação do pedido, no horário de São Paulo: um pedido feito às 23h50 do dia 10 e entregue no dia 11 entra no fechamento do dia 10.',
        },
        {
          q: 'O que é "Venda concluída"?',
          a: 'É Sim quando o pedido está com status Despachado (DISPATCHED) ou Entregue (DELIVERED) — o pedido já saiu da loja. Concluído (COMPLETED) é o prato pronto na cozinha, ainda não despachado, e fica como Não. Só os pedidos com venda concluída entram em Descontos loja.',
        },
      ],
    },
    {
      category: 'Operações',
      items: [
        {
          q: 'Como vejo o fechamento de um dia específico?',
          a: 'Pesquise com a data inicial e a final iguais àquele dia: os totais passam a mostrar só ele. Para ver todos os dias de um período lado a lado, exporte o Excel e abra a aba Fechamento diário.',
        },
        {
          q: 'O que significam as cores na barra de totais?',
          a: 'Cada grupo de pagamento (Online, Adquirentes, Offline) tem a sua cor; Offline entrega parceiro usa a do Online, porque conta como online no caixa. Os indicadores de alerta só ganham cor quando há algo a olhar: os cancelados ficam vermelhos quando há valor, Valor sem classificação fica amarelo quando há valor e Pagamentos sem classificação fica vermelho quando há algum. Passe o mouse num indicador para ver a explicação da conta; clique nele para filtrar a tabela pelos pedidos dele. Para esconder a barra, clique no botão Totais.',
        },
        {
          q: 'Como vejo quais pedidos formam um total?',
          a: 'Clique (ou toque) no indicador na barra de totais: a tabela mostra só os pedidos que entram naquela conta — em Descontos parceiro, por exemplo, só os pedidos com benefício do iFood que entram nele. Um botão com o nome do indicador aparece na barra da tabela; clique nele (ou no indicador de novo) para voltar a ver todos. Os totais não mudam com o filtro do indicador (só com o Canal), e o Exportar sai com os pedidos filtrados.',
        },
        {
          q: 'Onde vejo os totais no celular?',
          a: 'Toque no botão Totais, na barra da tabela: a seção com os canais e os 14 indicadores abre acima da lista (no celular ela começa fechada). Toque numa fatia do anel para ver só aquele canal e num indicador para filtrar a lista pelos pedidos dele. O fechamento dia a dia está na aba Fechamento diário do Excel.',
        },
        {
          q: 'Quanto cada canal (iFood, app, 99Food) vendeu no período?',
          a: 'Na seção de totais (botão Totais): o anel mostra a fatia de cada canal no total pago. Passe o mouse numa fatia para ver o nome do canal, o valor, a porcentagem e os pedidos; no celular, toque na fatia e o meio do anel mostra esses números. Pedidos cancelados não entram.',
        },
        {
          q: 'Como vejo os totais só do iFood (ou de outro canal)?',
          a: 'Depois de pesquisar, clique na fatia do canal no anel, à esquerda dos totais, ou escolha no seletor Canal da barra de filtros (ao lado do Pesquisar). Os 14 totais, a tabela, o Só divergências e o Exportar passam a ser só daquele canal, e a barra de totais avisa: Totais só de iFood · 230 de 410 pedidos. Clique no meio do anel (ver todos) ou escolha Todos os canais no seletor para ver a pesquisa inteira.',
        },
        {
          q: 'Os totais não mudaram quando filtrei. Está certo?',
          a: 'Depende do filtro. O canal (anel ou seletor Canal) muda os totais: eles passam a ser só do canal escolhido. Já o Só divergências, o clique num indicador, a busca e os filtros de coluna (o funil de cada coluna) mudam só a tabela de pedidos. Para ver a soma de outro recorte, exporte o Excel: a aba Fechamento diário soma só os pedidos que estão na tabela.',
        },
        {
          q: 'Por que a consulta demora?',
          a: 'A API do DW monta os pedidos na hora, com pagamentos e descontos. Um dia sai em 2 a 3 segundos; 31 dias de uma loja movimentada levam de 25 a 30 segundos. Se passar de 90 segundos, a tela avisa e pede um período menor.',
        },
        {
          q: 'Por que o período é limitado a 31 dias?',
          a: 'Acima disso a API do DW passa do tempo limite e a consulta falha. Para fechar meses inteiros, pesquise um mês por vez e exporte cada um.',
        },
        {
          q: 'Mudei as datas, mas a tabela continua igual. Por quê?',
          a: 'A tela mostra sempre a última pesquisa. Depois de mudar a loja ou as datas, clique em Pesquisar de novo. Se o botão estiver desativado, é porque a loja e as datas são as mesmas da pesquisa na tela.',
        },
      ],
    },
    {
      category: 'Permissões',
      items: [
        {
          q: 'Por que não vejo o botão Exportar nem o PDF por canal?',
          a: 'Os dois exigem a permissão `fechamento-maestro.exportar`. Com apenas `fechamento-maestro.ler` você consulta o fechamento na tela, mas não baixa a planilha nem o PDF. Peça a permissão ao gestor do seu grupo.',
        },
        {
          q: 'Por que vejo o CPF, o e-mail e o telefone com asteriscos (***)?',
          a: 'Porque você não tem a permissão "Ver os dados pessoais completos do cliente" (fechamento-maestro.ver-dados-cliente). Sem ela, CPF, e-mail, telefone, número e referência do endereço chegam mascarados. O nome do cliente e o nome da rua continuam visíveis. Se o seu trabalho exige os dados completos, peça a permissão ao gestor do seu grupo.',
        },
        {
          q: 'Por que minha loja não aparece no seletor?',
          a: 'O seletor lista todas as lojas com CNPJ do seu escopo de Empresas no portal. Escritórios, centros de distribuição e outros lugares sem CNPJ próprio ficam de fora. Se a sua loja tem CNPJ e mesmo assim não aparece, ela não está no seu escopo — peça ao gestor para conferir.',
        },
      ],
    },
    {
      category: 'Erros comuns',
      items: [
        {
          q: 'Apareceu uma mensagem de erro no lugar da tabela. Como leio?',
          a: 'O topo da mensagem diz de onde veio ("Lista de lojas" ou "Pedidos do delivery (Maestro)") e o tipo do problema. Embaixo vem a frase do servidor, que diz o motivo. Sem conexão: verifique a internet; a pesquisa é refeita sozinha quando ela volta. Um sistema que não respondeu (por exemplo, "A API de delivery demorou demais"): tente de novo em alguns minutos ou com um período menor. Revise a pesquisa (período inválido, loja sem número no cadastro): ajuste os filtros e pesquise de novo. Falta de acesso: fale com o gestor. Falha do serviço (por exemplo, "A API de delivery respondeu 5xx" ou "Não foi possível ler o cadastro de formas de pagamento"): clique em Tentar de novo e, se continuar, avise o suporte. Em "Ver detalhes técnicos" estão o que foi pedido e o que voltou, com os botões Copiar tudo e Baixar diagnóstico — mande isso ao suporte. Senhas, tokens e dados pessoais não aparecem ali.',
        },
        {
          q: 'A pesquisa voltou sem nenhum pedido. Está certo?',
          a: 'Pode estar: a loja pode não ter tido delivery no período. Se você esperava pedidos, confira as datas e a loja. Se mesmo assim nada aparecer, avise o suporte informando loja e período.',
        },
        {
          q: 'Apareceu "A loja não tem número de loja no cadastro". O que faço?',
          a: 'A API de delivery identifica a loja pelo número (ex.: "01"). Ele vem do vínculo da Empresa com a BI do Simphony ou, na falta, do começo do nome (ex.: "01.CB GOIANIA"). Se a Empresa não tem nenhum dos dois, não há como buscar os pedidos dela — peça ao time do Portal GIA para completar o cadastro.',
        },
      ],
    },
  ],
}
