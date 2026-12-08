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
- **Média**: média simples das razões dos meses do período (mês sem lançamento não entra).
- **Último trimestre**: média das razões dos três últimos meses do período.
- **Evolução**: (último trimestre − média) ÷ média. Negativa = a loja está gastando menos do
  que a média do período.
- **Meta**: último trimestre × % da meta da loja (padrão 95%).
- **Selo**: **Meta batida** quando a razão do último mês é menor ou igual à meta; **Não
  batida** quando passa; **Sem dado** quando falta consumo ou faturamento para a conta (ou a
  loja não usa aquela utilidade).

Exemplo: trimestre 1,1258 × 95% = meta 1,0695; razão do mês 1,0948 é maior → **não batida**.

## Gráfico

Mostra a razão de cada mês do período (linha forte) contra os mesmos meses do ano anterior
(linha clara). Escolha a utilidade acima do gráfico.
A linha cheia é o período pesquisado; a tracejada, o mesmo mês do ano anterior. Mês sem
lançamento ou sem faturamento fica sem ponto, e a linha é interrompida.

## Botão Totais

O botão **Totais** abre e fecha os cartões. No celular eles começam fechados, para sobrar
espaço para a grade.

## Grade mês a mês e mapa de calor

Cada linha é um mês, com o total de cada utilidade, a razão e o faturamento. A **cor** compara
a **média por dia** do mês com a **referência diária** da loja: diferença = (média por dia −
referência) ÷ referência. Dentro do limite (padrão 5%), sem cor; **acima** da referência,
vermelho; **abaixo**, verde — mais forte quanto mais longe (até 20 pontos além do limite).
Sem referência configurada, sem cor. A seta e a porcentagem na célula dizem o mesmo em texto.
Passe o mouse na célula para ver o total, a média por dia, os dias do mês, a referência e a
diferença.

## Mês sem dado e faturamento que faltou

Mês sem nenhum lançamento aparece com **—** (sem dado), nunca como zero. Quando o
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

## Leitura ou consumo

Cada utilidade pode ser lançada de dois jeitos, conforme a configuração da loja:

- **Leitura** (padrão): você digita o número do relógio e o consumo é calculado.
- **Consumo**: você digita o consumo do dia e a leitura é montada somando o consumo à leitura
  anterior.

Mudar o modo nas configurações não reescreve o que já foi gravado.

## Vários relógios e medidores internos

Com os **relógios extras** ligados, a loja lança cada relógio (até 5 de água e 2 de gás de
cozinha) e o total da utilidade é a **soma** deles. Os **medidores internos de energia**
(cozinha, bar…) servem para acompanhar áreas da loja e **nunca entram** no total de energia.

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
      title: 'Valores de conta: faturas, tarifas e desvios',
      content: `
## Contas

As contas são cadastradas pelo **mês de pagamento**, com **uma fatura por utilidade**. Cada
fatura tem o **mês de referência** (o consumo a que ela se refere), o **início e o fim da
leitura**, o **consumo** e o **valor**. A energia tem duas partes: **concessionária** e
**mercado livre**.

**Tarifa = valor ÷ consumo.** Na energia, cada parte é dividida pelo próprio consumo.

Meses do período sem conta aparecem como **pendentes**.
Clique em **Cadastrar** na linha pendente para lançar a conta daquele mês. Um mês que já tem
conta é aberto para **editar** (clique na linha); o mês de pagamento não muda na edição.

## Regras do formulário

- Utilidade em branco fica de fora. Utilidade preenchida precisa do mês de referência, do
  início e do fim da leitura (início antes do fim), do consumo **e** do valor.
- A energia tem um período de leitura só, com concessionária e mercado livre em separado.
- Numa conta já gravada, não dá para apagar a fatura de uma utilidade pela edição.
- Números negativos não são aceitos. O mês de pagamento não pode passar do mês atual.

## Enviar faturas (leitura por IA)

1. Clique em **Enviar faturas** e escolha um ou mais arquivos (PDF ou foto: JPG, PNG, WEBP).
   Cada arquivo pode ter até 7 MB; a IA lê um por vez, e a tela mostra a situação de cada um.
2. A IA lê cada fatura e **preenche** o formulário: utilidade, mês de referência, período de
   leitura, consumo e valor.
3. O que ela **não conseguiu ler** fica em branco e destacado. **Confira tudo** com a fatura.
4. Clique em **Aprovar e salvar**. Nada é gravado antes da sua aprovação.

A Auditoria registra que os dados vieram da leitura por IA e quem aprovou. Se a IA falhar ou
não conseguir ler, a tela mostra a mensagem e o formulário continua para você preencher à mão.
Os arquivos não ficam guardados.
Se chegar uma segunda fatura da mesma utilidade, ela **substitui** o consumo e o valor
preenchidos (com aviso), para um arquivo enviado duas vezes não contar em dobro.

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
      `,
    },
    {
      id: 'agua',
      title: 'Análise de Água',
      content: `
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
As lojas de fora do seu acesso aparecem com o selo **rede** e pelo código da loja (ex.: 35 cb pa). A tabela é atualizada logo depois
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
## O que se configura

- **Modo de lançamento** de cada utilidade: leitura ou consumo.
- **Relógios de água** (até 5) e **de gás de cozinha** (até 2), com o nome de cada um.
- **Medidores internos de energia**: nome, ordem, ativo e modo. Remover um medidor o
  **desativa** (o histórico continua).
- **Referências diárias** do mapa de calor (padrão: energia 1.500 kWh, água 25 m³, gás de
  cozinha 115 m³, gás do ar 50 m³).
- **Limites de cor** do mapa de calor (padrão 5%).
- **Metas** (padrão 95% do último trimestre).

Metas e limites vão de 0 a 100%; referências não podem ser negativas. Toda alteração fica na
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
| Contas | enviar faturas (IA), aprovar e editar as contas |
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
          a: 'Não há consumo ou faturamento suficiente para comparar com a meta, ou a loja não usa aquela utilidade no período.',
        },
      ],
    },
    {
      category: 'Contas e IA',
      items: [
        {
          q: 'A IA leu a fatura errado. E agora?',
          a: 'Corrija o campo no formulário antes de aprovar. Nada é gravado sem a sua aprovação, e o que a IA não leu fica em branco e destacado.',
        },
        {
          q: 'A leitura por IA falhou. Perdi o que já tinha?',
          a: 'Não. A tela mostra o motivo e o formulário continua aberto para você preencher à mão.',
        },
      ],
    },
    {
      category: 'Acesso e ambiente',
      items: [
        {
          q: 'Apareceu "Este ambiente é de teste". O que é?',
          a: 'Você está no ambiente de testes do portal: lá só a loja de teste pode ser alterada. As outras lojas podem ser consultadas, mas não alteradas. No portal de uso normal isso não acontece.',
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
