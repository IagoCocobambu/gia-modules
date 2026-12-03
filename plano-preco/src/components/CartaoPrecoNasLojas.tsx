import { useMemo, useState } from 'react'
import { SearchableSelect, Skeleton } from '@gia-cb/ui'
import { useGraficoLojas } from '../api/plano-preco'
import { camposLojaItem, type LinhaLojaItem } from '../colunas-do-painel'
import {
  formatMes,
  formatMoeda,
  formatMoedaCurta,
  formatQuantidade,
  formatUnidade,
} from '../helpers'
import type { Consulta, ItemDoGrafico, PrecoNaLoja } from '../types'
import { CartaoPainel } from './CartaoPainel'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { MensagemErro } from './MensagemErro'
import { TabelaDoCartao } from './TabelaDoCartao'

// Cartão "Preço do item nas lojas" do painel (docs/conceito.md §22.1): o que eram o Plano
// Individual e os Gráficos Comparativos por loja. Na página: o item escolhido e o ranking das
// lojas pelo preço médio pago, com a régua no preço médio das operações escolhidas. Expandido:
// a tabela das lojas daquele item; em "Todos os itens", cada loja em cada item (o que a loja
// comprou, por quanto e quanto pagou acima do melhor preço da rede).
//
// Os dados são os do `grafico-lojas` (todos os itens de uma vez — trocar o item é imediato). O
// gasto a mais usa o menor preço da REDE no mês, a mesma conta da Visão geral (VG2).

const TODOS = '__todos'

const chaveDoItem = (i: { indice: string; descricao: string }) => `${i.indice}|${i.descricao}`

/** Pago ÷ quantidade; sem quantidade, a média dos preços lançados. */
const precoMedio = (l: PrecoNaLoja) => (l.quantidade > 0 ? l.pago / l.quantidade : l.medio)

const linha = (i: ItemDoGrafico, l: PrecoNaLoja): LinhaLojaItem => ({
  loja: l.loja,
  item: i.descricao,
  categoria: i.categoriaNome,
  medida: i.medida,
  quantidade: l.quantidade,
  pago: l.pago,
  pelo: l.pelo,
  minimo: l.minimo,
  maximo: l.maximo,
  meses: l.meses,
  medio: precoMedio(l),
  indice: i.indice,
  marca: i.marca,
  mediaRede: i.mediaRede,
  primeiro: l.primeiro,
  ultimo: l.ultimo,
})

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

interface Props {
  consulta: Consulta
  /** O item que abre escolhido (o de maior gasto a mais), pela descrição. */
  itemInicial: string | null
  compacto: boolean
  tourId?: string
}

export function CartaoPrecoNasLojas({ consulta, itemInicial, compacto, tourId }: Props) {
  const q = useGraficoLojas(consulta)
  const itens = useMemo(() => q.data?.itens ?? [], [q.data])
  const [escolhido, setEscolhido] = useState<string | null>(null)

  const inicial = itens.find((i) => i.descricao === itemInicial) ?? itens[0]
  const chave = escolhido ?? (inicial ? chaveDoItem(inicial) : TODOS)
  const item = chave === TODOS ? null : (itens.find((i) => chaveDoItem(i) === chave) ?? null)
  const un = item ? formatUnidade(item.medida) : ''
  const porUn = un ? `/${un}` : ''

  const opcoes = useMemo(
    () => [
      { value: TODOS, label: 'Todos os itens' },
      ...itens.map((i) => ({
        value: chaveDoItem(i),
        label: i.descricao,
        description: i.categoriaNome,
      })),
    ],
    [itens]
  )

  // Todos os itens: cada loja em cada item, as lojas pelo número e os itens na ordem do plano.
  const todasAsLinhas = useMemo(() => {
    const out: LinhaLojaItem[] = []
    for (const i of itens) for (const l of i.lojas) out.push(linha(i, l))
    const ordem = new Map(itens.map((i, k) => [i.descricao, k]))
    return out.sort(
      (a, b) =>
        numeroDaLoja(a.loja) - numeroDaLoja(b.loja) ||
        a.loja.localeCompare(b.loja, 'pt-BR') ||
        (ordem.get(a.item) ?? 0) - (ordem.get(b.item) ?? 0)
    )
  }, [itens])

  // O ranking: no item, as lojas pelo preço médio (régua = pago ÷ quantidade de todas); em
  // Todos os itens, as lojas pelo gasto a mais somado.
  const { ranking, referencia } = useMemo(() => {
    if (item) {
      const pago = item.lojas.reduce((s, l) => s + l.pago, 0)
      const qtd = item.lojas.reduce((s, l) => s + l.quantidade, 0)
      const ranking: ItemRanking[] = [...item.lojas]
        .sort((a, b) => precoMedio(b) - precoMedio(a))
        .map((l) => ({
          chave: l.loja,
          rotulo: l.loja,
          valor: precoMedio(l),
          valorFormatado: `${formatMoeda(precoMedio(l))}${porUn}`,
          detalhe: `${formatQuantidade(l.quantidade)}${un ? ` ${un}` : ''} · pago ${formatMoedaCurta(l.pago)} · ${formatMoedaCurta(l.pago - l.pelo)} a mais`,
        }))
      return { ranking, referencia: qtd > 0 ? pago / qtd : null }
    }
    const porLoja = new Map<string, { pago: number; pelo: number; itens: number }>()
    for (const l of todasAsLinhas) {
      const t = porLoja.get(l.loja) ?? { pago: 0, pelo: 0, itens: 0 }
      t.pago += l.pago
      t.pelo += l.pelo
      t.itens += 1
      porLoja.set(l.loja, t)
    }
    const ranking: ItemRanking[] = [...porLoja]
      .sort((a, b) => b[1].pago - b[1].pelo - (a[1].pago - a[1].pelo))
      .map(([loja, t]) => ({
        chave: loja,
        rotulo: loja,
        valor: t.pago - t.pelo,
        valorFormatado: formatMoedaCurta(t.pago - t.pelo),
        detalhe: `${t.itens} itens · pago ${formatMoedaCurta(t.pago)}`,
      }))
    return { ranking, referencia: null }
  }, [item, todasAsLinhas, porUn, un])

  const linhasDoItem = useMemo(
    () =>
      item
        ? [...item.lojas].sort((a, b) => precoMedio(b) - precoMedio(a)).map((l) => linha(item, l))
        : [],
    [item]
  )
  const campos = useMemo(() => camposLojaItem(item === null), [item])

  const extremos = item
    ? [
        item.melhor &&
          `melhor preço ${formatMoeda(item.melhor.preco)}${porUn} (${item.melhor.loja}, ${item.melhor.meses.map(formatMes).join(', ')})`,
        item.pior &&
          `pior ${formatMoeda(item.pior.preco)}${porUn} (${item.pior.loja}, ${item.pior.meses.map(formatMes).join(', ')})`,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  const seletor = (
    <div className="w-full min-w-0 sm:w-72">
      <SearchableSelect<string>
        options={opcoes}
        value={chave}
        onChange={(v) => setEscolhido(v)}
        placeholder="Escolha o item"
        searchPlaceholder="Buscar item…"
        disabled={itens.length === 0}
        triggerProps={{ 'aria-label': 'Item' }}
      />
    </div>
  )

  return (
    <CartaoPainel
      titulo="Preço do item nas lojas"
      descricao={
        item
          ? `Preço médio pago por loja (pago ÷ quantidade). A régua é o preço médio das operações escolhidas${item.mediaRede > 0 ? `; o da rede inteira é ${formatMoeda(item.mediaRede)}${porUn}` : ''}.${extremos ? ` ${extremos[0].toUpperCase()}${extremos.slice(1)}.` : ''}`
          : 'Gasto a mais de cada loja, somando os itens. Expandido: cada loja em cada item — o que comprou, por quanto e quanto pagou acima do melhor preço da rede.'
      }
      acao={seletor}
      compacto={compacto}
      tourId={tourId}
      grafico={(cheia) =>
        q.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : q.error ? (
          <div className="flex justify-center py-6">
            <MensagemErro
              erro={q.error}
              origem="Preço do item nas lojas"
              onTentarDeNovo={() => void q.refetch()}
            />
          </div>
        ) : (
          <BarrasRanking
            itens={ranking}
            referencia={referencia}
            referenciaFormatada={
              referencia === null ? undefined : `${formatMoeda(referencia)}${porUn}`
            }
            rotuloReferencia="operações escolhidas"
            substantivoPlural="lojas"
            // Em tela cheia, menos barras por página: sobra altura para a tabela.
            porPagina={cheia && !compacto ? 5 : 10}
          />
        )
      }
      tabela={
        q.data
          ? ({ preencher }) => (
              <TabelaDoCartao<LinhaLojaItem>
                key={chave}
                campos={campos}
                dados={item ? linhasDoItem : todasAsLinhas}
                nome={item ? `Lojas - ${item.descricao}` : 'Lojas e itens'}
                contexto="gasto a mais = pago − as mesmas compras pelo menor preço da rede no mês"
                countNoun={item ? 'lojas' : 'linhas'}
                busca={item ? 'Buscar loja…' : 'Buscar loja ou item…'}
                preencher={preencher}
                consulta={consulta}
              />
            )
          : undefined
      }
    />
  )
}
