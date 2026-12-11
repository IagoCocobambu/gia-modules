import type { ModuleFaq } from '@gia-cb/sdk/modules'
import { TEXTO_DESPERDICIO, TEXTO_PCT, TEXTO_PORCIONAMENTO } from './helpers'

// A FAQ é o treinamento de quem usa a tela (padrão 4: sem comparar com o sistema anterior).
// Os textos das colunas são os MESMOS das dicas dos títulos (padrão 25), de `helpers.ts`: no
// celular não há dica, e a explicação de cada coluna fica aqui.

const linhas = (textos: Record<string, { nome: string; dica: string }>) =>
  Object.values(textos)
    .map((t) => `- **${t.nome}** — ${t.dica}`)
    .join('\n')

export const faq: ModuleFaq = {
  summary:
    'Os **Dashboards de Porcionamento e Desperdícios** mostram, por loja e por mês, o **porcionamento** das proteínas (quanto do Kg liberado virou porção e o preço real do Kg) e o **desperdício** (o que foi jogado fora, em quantidade e em R$). Escolha o **plano**, as **lojas** e o **ano** e clique em **Consultar**; as visões de cada plano ficam nas **abas embaixo da tabela**. A tela só consulta: nada é gravado.',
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
o plano ou a aba **não** pede nova consulta: o período e as lojas valem para os dois planos. Depois da primeira
consulta, a barra de filtros fica numa linha só, para sobrar espaço para a tabela.

## As abas, embaixo da tabela

Cada plano tem quatro visões, nas abas da barra **embaixo** da tabela. À direita da barra, o
contador **Total** diz quantos itens (ou linhas) a aba mostra. Só a aba aberta é buscada; ao
voltar a uma aba já vista, ela aparece na hora.

- **Porcionamento**: **Plano Consolidado** (o período inteiro), **Plano Individual** (uma medida
  mês a mês — escolha a medida no seletor **Medida**, na barra da tabela), **Plano
  Comparativo** (o Aproveitamento Real em % e Kg, loja a loja) e **BD Porcionamento** (a lista
  por loja, mês e item, para buscar, filtrar e exportar).
- **Desperdícios**: **Plano Consolidado** (o período, com a menor, a média e a maior perda entre
  as lojas), **Plano Individual** (mês a mês), **Comparativo Anos** (todos os anos com dado, lado
  a lado, sempre nos **mesmos meses** do período: escolhendo jan a mar/2026, cada ano mostra o
  seu jan a mar) e **Comparativo Lojas** (loja a loja).

## Contas e itens

As tabelas mostram cada **conta** (1 CARNES, 2 PEIXES…) com os itens embaixo. Clique na conta
(ou na seta) para fechar ou abrir os itens; **Fechar todas** / **Abrir todas** fazem o mesmo
com todas. A busca da tabela procura no nome do item e da conta e abre as contas com resultado.
      `,
    },
    {
      id: 'contas',
      title: 'Como as contas são feitas',
      content: `
## Percentuais (porcionamento)

O percentual de uma linha que junta várias lojas ou meses é **a soma do Kg ÷ a soma do Kg
liberado**. Ele nunca é a soma (nem a média simples) dos percentuais de cada loja: uma loja que
porcionou 10 Kg não pesa o mesmo que uma que porcionou 10 toneladas. Na linha da **conta**, o
percentual junta todos os itens dela do mesmo jeito.

- **Aproveitamento Real** = Rendimento Nobre + Rendimento Secundário.
- **Aproveitamento Global** = Aproveitamento Real + Rendimento Subproduto.

## Preço do Kg

- **Preço de Compra**: com mais de uma loja ou mês, é a média ponderada pelo Kg liberado (as
  linhas sem preço não entram).
- **Preço Real** = Preço de Compra ÷ Aproveitamento Real (%). É quanto custa o Kg que virou
  porção: com 80% de aproveitamento, o Kg de R$ 64,00 sai a R$ 80,00.

## Desperdícios

- **Valor** = quantidade jogada fora × custo da unidade, em **todas as categorias**
  (DESPERDÍCIO, INSUMO, ITEM DE PRODUÇÃO, SOBREMESA).
- Na linha da **conta**, só o **valor em R$** é somado: a conta junta itens em medidas
  diferentes (Kg, litro, unidade, fatia), e somar as quantidades não faria sentido.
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

No **Plano Individual**, cada mês mostra a medida escolhida em Kg e em % (os preços, em R$/Kg).
No **Plano Comparativo**, cada loja mostra o Aproveitamento Real em % e em Kg.

## Desperdícios

${linhas(TEXTO_DESPERDICIO)}

No **Plano Individual**, cada mês mostra Quantidade, Valor e Custo médio; no **Comparativo
Anos**, cada ano mostra Quantidade e Valor; no **Comparativo Lojas**, cada loja mostra Valor e
Quantidade.

Passe o mouse no título de uma coluna para ver o mesmo texto na tela.
      `,
    },
    {
      id: 'exportar',
      title: 'Exportar para o Excel',
      content: `
## Exportar

O botão **Exportar** da barra da tabela baixa a aba aberta em Excel: uma linha por item, com a
conta numa coluna (para filtrar e somar no Excel) e as mesmas colunas da tela. Ele leva os
itens da **busca** da tabela, de todas as contas (abertas e fechadas). No **BD Porcionamento**,
leva as linhas que os filtros da tabela deixam. O Excel sai com a mesma permissão de ver a
tela.
      `,
    },
    {
      id: 'celular',
      title: 'No celular',
      content: `
## Filtros que recolhem

No celular, os filtros ficam um embaixo do outro. Ao clicar em **Consultar**, a barra de
filtros **se recolhe** para a tela ficar com a tabela; a **seta** do cabeçalho a reabre para
uma nova consulta. Se faltar algo (nenhuma loja marcada), a barra fica aberta.

## Sem dicas

No celular não aparecem as dicas dos títulos e dos botões: a explicação de cada coluna está em
**O que é cada coluna**, acima. A tabela rola para o lado; a coluna do item fica fixa.
      `,
    },
  ],
  qa: [
    {
      category: 'Dados',
      items: [
        {
          q: 'De onde vêm os números?',
          a: 'Dos planos de **porcionamento** e de **desperdícios** lançados pelas lojas, guardados no **DW** (a base de dados da rede). Os dados são lidos no momento em que você clica em **Consultar** ou em **atualizar**.',
        },
        {
          q: 'Por que o percentual da conta não é a soma dos percentuais dos itens?',
          a: 'Porque o percentual é sempre **Kg ÷ Kg liberado** do conjunto: a conta soma o Kg aproveitado de todos os itens e divide pelo Kg liberado de todos eles. Somar percentuais daria números acima de 100%.',
        },
        {
          q: 'Por que a linha da conta de desperdícios não tem quantidade?',
          a: 'A conta junta itens em medidas diferentes (Kg, litro, unidade, fatia). O valor em R$ se soma; a quantidade, não.',
        },
        {
          q: 'A aba apareceu vazia. O que houve?',
          a: 'As lojas escolhidas não têm plano lançado no período. O porcionamento tem dado desde 2024 (em 2024, de poucas lojas) e o desperdício desde 2025; o mês atual costuma ainda não ter dado. A própria mensagem diz até que mês há dado. Troque o período ou as lojas e consulte de novo.',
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
          q: 'Quem pode exportar o Excel?',
          a: 'Quem pode ver a tela: o **Exportar** usa a mesma permissão de consultar os dashboards.',
        },
      ],
    },
  ],
}
