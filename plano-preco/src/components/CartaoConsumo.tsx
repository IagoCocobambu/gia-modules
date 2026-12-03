import { useMemo, useState } from 'react'
import { SearchableSelect, Skeleton } from '@gia-cb/ui'
import { useConsumo } from '../api/plano-preco'
import { porLojaECategoria } from '../arvore'
import { camposConsumo, type LinhaConsumo } from '../colunas-do-painel'
import { formatConsumo, formatMoedaCurta, formatQuantidade, formatUnidade } from '../helpers'
import { lerEscolha, opcoesPorCategoria, TODOS } from '../seletor-por-categoria'
import type { Consulta } from '../types'
import { CartaoPainel } from './CartaoPainel'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { MensagemErro } from './MensagemErro'
import { TabelaDoCartao } from './TabelaDoCartao'
import { TabelaEmArvore } from './TabelaEmArvore'

// Cartão "Consumo" do painel (docs/conceito.md §22.1): o que era a Análise de Consumo (§15). Na
// página: o item escolhido e o ranking das lojas pelo CONSUMO POR R$ 1 MI FATURADO (quantidade ÷
// faturamento da loja × 1.000.000 — A2), com a régua na média das operações escolhidas (a soma
// das quantidades ÷ a soma dos faturamentos das lojas que consumiram o item). Expandido: as
// lojas do item; em "Todos os itens", cada loja em cada item — sem gráfico, porque somaria kg
// com litros e unidades.
//
// Em "Todos os itens" ou numa categoria (o seletor lista as categorias e os itens de cada uma —
// pedido do usuário, 03/12/2026), a tabela expandida é a árvore loja → categoria → item, com o
// faturamento da loja na linha dela.
//
// Dados do `consumo` (A1–A4): só os itens que a loja consumiu; loja sem faturamento no DW fica
// com o consumo vazio e fora do ranking.

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

/** Na árvore, a loja e a categoria são os grupos: saem das colunas. */
const FORA_DA_ARVORE = new Set(['loja', 'item', 'categoria'])

interface Props {
  consulta: Consulta
  /** O item que abre escolhido, pela descrição. */
  itemInicial: string | null
  compacto: boolean
  tourId?: string
}

export function CartaoConsumo({ consulta, itemInicial, compacto, tourId }: Props) {
  const q = useConsumo(consulta)
  const [escolhido, setEscolhido] = useState<string | null>(null)

  // Cada loja em cada item, as lojas pelo número e os itens na ordem do plano.
  const todasAsLinhas = useMemo(() => {
    const out: LinhaConsumo[] = []
    for (const l of q.data?.lojas ?? [])
      for (const i of l.itens)
        out.push({
          loja: l.loja,
          item: i.descricao,
          categoria: i.categoriaNome,
          indice: i.indice,
          medida: i.medida,
          quantidade: i.quantidade,
          faturamento: l.faturamento,
          porMilhao:
            l.faturamento !== null && l.faturamento > 0
              ? (i.quantidade / l.faturamento) * 1_000_000
              : null,
        })
    return out.sort(
      (a, b) =>
        numeroDaLoja(a.loja) - numeroDaLoja(b.loja) ||
        a.loja.localeCompare(b.loja, 'pt-BR') ||
        a.item.localeCompare(b.item, 'pt-BR')
    )
  }, [q.data])

  // Os itens, pela ordem alfabética, com a unidade.
  const itens = useMemo(() => {
    const porNome = new Map<string, { medida: string; categoria: string; indice: string }>()
    for (const l of todasAsLinhas)
      if (!porNome.has(l.item))
        porNome.set(l.item, { medida: l.medida, categoria: l.categoria, indice: l.indice })
    return [...porNome].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  }, [todasAsLinhas])

  const inicial = itens.find(([nome]) => nome === itemInicial)?.[0] ?? itens[0]?.[0]
  const chave = escolhido ?? inicial ?? TODOS
  const escolha = lerEscolha(chave)
  const item = escolha.tipo === 'item' ? escolha.valor : null
  const categoria = escolha.tipo === 'categoria' ? escolha.nome : null

  const arvore = useMemo(
    () =>
      item
        ? []
        : porLojaECategoria(
            categoria ? todasAsLinhas.filter((l) => l.categoria === categoria) : todasAsLinhas,
            (l) => l.loja,
            (l) => l.categoria,
            (l) => l.indice
          ),
    [item, categoria, todasAsLinhas]
  )
  const medida = itens.find(([nome]) => nome === item)?.[1].medida ?? ''
  const un = formatUnidade(medida)

  const linhasDoItem = useMemo(
    () =>
      item
        ? todasAsLinhas
            .filter((l) => l.item === item)
            .sort((a, b) => (b.porMilhao ?? -1) - (a.porMilhao ?? -1))
        : [],
    [item, todasAsLinhas]
  )

  const { ranking, referencia } = useMemo(() => {
    const comFat = linhasDoItem.filter((l) => l.porMilhao !== null)
    const qtd = comFat.reduce((s, l) => s + l.quantidade, 0)
    const fat = comFat.reduce((s, l) => s + (l.faturamento ?? 0), 0)
    const ranking: ItemRanking[] = comFat.map((l) => ({
      chave: l.loja,
      rotulo: l.loja,
      valor: l.porMilhao,
      valorFormatado: `${formatConsumo(l.porMilhao ?? 0)}${un ? ` ${un}` : ''}`,
      detalhe: `${formatQuantidade(l.quantidade)}${un ? ` ${un}` : ''} · faturamento ${formatMoedaCurta(l.faturamento ?? 0)}`,
    }))
    return { ranking, referencia: fat > 0 ? (qtd / fat) * 1_000_000 : null }
  }, [linhasDoItem, un])

  const opcoes = useMemo(
    () =>
      opcoesPorCategoria(
        itens.map(([nome, i]) => ({ valor: nome, nome, categoria: i.categoria, indice: i.indice }))
      ),
    [itens]
  )
  const campos = useMemo(() => camposConsumo(false), [])
  const camposDaArvore = useMemo(
    () =>
      camposConsumo(true)
        .filter((c) => !FORA_DA_ARVORE.has(c.id))
        // O faturamento é da loja: na árvore, só na linha dela (o Excel leva em cada item).
        .map((c) => (c.id === 'faturamento' ? { ...c, celula: () => null } : c)),
    []
  )

  return (
    <CartaoPainel
      titulo="Consumo"
      descricao={
        item
          ? `Quanto cada loja consumiu do item para cada R$ 1 milhão que faturou no período (quantidade ÷ faturamento × 1.000.000). A régua é a das operações escolhidas.`
          : `Escolha um item para ver o gráfico (somar itens de unidades diferentes não faz sentido). Expandido: uma linha por loja; abra a loja para ver as categorias e a categoria para ver os itens, com a quantidade e o consumo por R$ 1 mi faturado.`
      }
      acao={
        <div className="w-full min-w-0 sm:w-72">
          <SearchableSelect<string>
            options={opcoes}
            value={chave}
            onChange={(v) => setEscolhido(v)}
            placeholder="Escolha o item"
            searchPlaceholder="Buscar categoria ou item…"
            disabled={itens.length === 0}
            triggerProps={{ 'aria-label': 'Item do consumo' }}
          />
        </div>
      }
      compacto={compacto}
      tourId={tourId}
      grafico={(cheia) =>
        q.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : q.error ? (
          <div className="flex justify-center py-6">
            <MensagemErro erro={q.error} origem="Consumo" onTentarDeNovo={() => void q.refetch()} />
          </div>
        ) : item ? (
          <BarrasRanking
            itens={ranking}
            referencia={referencia}
            referenciaFormatada={
              referencia === null ? undefined : `${formatConsumo(referencia)}${un ? ` ${un}` : ''}`
            }
            rotuloReferencia="operações escolhidas"
            substantivoPlural="lojas"
            porPagina={cheia && !compacto ? 5 : 10}
          />
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {arvore.length.toLocaleString('pt-BR')} lojas
            {categoria ? ` com ${categoria}` : ''} — expanda o cartão para ver a tabela.
          </p>
        )
      }
      tabela={
        q.data
          ? ({ preencher }) =>
              item ? (
                <TabelaDoCartao<LinhaConsumo>
                  key={chave}
                  campos={campos}
                  dados={linhasDoItem}
                  nome={`Consumo - ${item}`}
                  contexto="consumo por R$ 1 mi faturado = quantidade ÷ faturamento da loja no período × 1.000.000"
                  countNoun="lojas"
                  busca="Buscar loja…"
                  preencher={preencher}
                  consulta={consulta}
                />
              ) : (
                <TabelaEmArvore<LinhaConsumo>
                  key={chave}
                  grupos={arvore}
                  campos={camposDaArvore}
                  tituloNome="Loja / categoria / item"
                  nomeDoItem={(l) => l.item}
                  niveis={['Loja', 'Categoria']}
                  abertosDeInicio={
                    categoria ? arvore.flatMap((g) => g.grupos.map((c) => c.id)) : undefined
                  }
                  nome={categoria ? `Consumo - ${categoria}` : 'Consumo'}
                  contexto="consumo por R$ 1 mi faturado = quantidade ÷ faturamento da loja no período × 1.000.000"
                  busca="Buscar loja, categoria ou item…"
                  preencher={preencher}
                  consulta={consulta}
                />
              )
          : undefined
      }
    />
  )
}
