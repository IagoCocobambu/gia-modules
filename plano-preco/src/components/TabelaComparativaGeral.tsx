import { useCallback, useMemo, type ReactNode } from 'react'
import { Store } from 'lucide-react'
import { DataReport, EmptyState, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarTabelaComparativa } from '../exportar'
import { EXPORTAR_SO_ICONE } from '../helpers'
import { itensDasLinhas, useArvore, type LinhaDe } from '../hooks/use-arvore'
import type { Consulta, LinhaComparativa } from '../types'
import { CartaoCategoria, CelulaItem } from './PecasDaArvore'
import { MesAMes, Percentual, Preco, PrecoAtual } from './PecasTabelaComparativa'

// Tabela Comparativa, modo “Geral” (todos os itens — docs/conceito.md §19, TC1): a árvore da
// Análise de Consumo — a LOJA é o grupo e abre com os itens que ela comprou, cada um com o preço
// atual (último mês com compra), o minigráfico do mês a mês, o médio, o mínimo e a variação do
// primeiro ao último mês com compra. Comparar dentro do item evita misturar unidades.

type Linha = LinhaDe<LinhaComparativa>

const subiramNoGrupo = (itens: LinhaComparativa[]) => {
  const n = itens.filter((i) => (i.variacao ?? 0) > 0).length
  return `${n} ${n === 1 ? 'subiu' : 'subiram'}`
}

interface Props {
  consulta: Consulta
  meses: string[]
  linhas: LinhaComparativa[]
  /** Quantas linhas a pesquisa tem (sem o filtro do indicador), para o Excel. */
  total: number
  /** O nome do filtro do indicador ligado, para o Excel. */
  filtro?: string
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** A tabela ocupa a altura da área. */
  preencher: boolean
  /** O seletor do item, à direita na barra. */
  seletor: ReactNode
  /** O botão Totais. */
  acoes: ReactNode
  comTour: boolean
}

export function TabelaComparativaGeral({
  consulta,
  meses,
  linhas,
  total,
  filtro,
  carregando,
  onAtualizar,
  compacto,
  preencher,
  seletor,
  acoes,
  comTour,
}: Props) {
  const valor = useCallback((i: LinhaComparativa, coluna: string): number | string | null => {
    if (coluna === 'atual') return i.atual
    if (coluna === 'medio') return i.medio
    if (coluna === 'minimo') return i.minimo
    if (coluna === 'variacao') return i.variacao
    return null
  }, [])
  const arvore = useArvore(linhas, valor)
  const detalhe = useCallback((g: { itens: LinhaComparativa[] }) => subiramNoGrupo(g.itens), [])

  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(() => {
    const doItem = <T,>(l: Linha, f: (i: LinhaComparativa) => T): T | null =>
      l.tipo === 'item' ? f(l.item) : null
    return [
      {
        id: 'item',
        header: 'Loja / item',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.descricao : l.categoria.nome),
        size: 300,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <CelulaItem linha={row.original} onAlternar={arvore.alternar} detalhe={detalhe} />
        ),
      },
      {
        id: 'atual',
        header: 'Preço atual',
        accessorFn: (l) => doItem(l, (i) => i.atual),
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? <PrecoAtual l={row.original.item} /> : null,
      },
      {
        id: 'mesAMes',
        header: 'Mês a mês',
        enableSorting: false,
        accessorFn: (l) => doItem(l, (i) => i.meses),
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? <MesAMes l={row.original.item} /> : null,
      },
      {
        id: 'medio',
        header: 'Médio',
        accessorFn: (l) => doItem(l, (i) => i.medio),
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block text-right">
              <Preco v={row.original.item.medio} medida={row.original.item.medida} />
            </span>
          ) : null,
      },
      {
        id: 'minimo',
        header: 'Mínimo',
        accessorFn: (l) => doItem(l, (i) => i.minimo),
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block text-right">
              <Preco v={row.original.item.minimo} medida={row.original.item.medida} />
            </span>
          ) : null,
      },
      {
        id: 'variacao',
        header: 'Var.',
        accessorFn: (l) => doItem(l, (i) => i.variacao),
        meta: { mobile: 'detail', calculadora: 'percentual' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block text-right">
              <Percentual v={row.original.item.variacao} />
            </span>
          ) : null,
      },
    ]
  }, [arvore.alternar, detalhe])

  const exportar = async (visiveis: Linha[]) => {
    const lista = itensDasLinhas(visiveis)
    if (lista.length === 0) {
      toast.error('Nada para exportar.')
      return
    }
    try {
      await exportarTabelaComparativa(
        lista,
        meses,
        { titulo: 'todos os itens', total, filtro },
        consulta
      )
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel da tabela comparativa:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  return (
    <div
      className={cn('min-w-0', EXPORTAR_SO_ICONE, preencher ? 'min-h-0 flex-1' : 'shrink-0')}
      data-tour={comTour ? 'plano-preco-tabela-comparativa' : undefined}
    >
      <DataReport<Linha>
        fillHeight={preencher}
        title="Lojas"
        filters={seletor}
        loading={carregando}
        data={arvore.linhas}
        columns={colunas}
        getRowId={(l) => l.id}
        columnPinning={{ left: ['item'] }}
        sorting={arvore.sorting}
        onSortingChange={arvore.setSorting}
        linhaFixa={(l) => l.tipo === 'categoria' && l.aberta}
        secaoDaLinha={(l) => (l.tipo === 'item' ? l.item.categoria : l.categoria.num)}
        zebra={false}
        rowClassName={(l) =>
          l.tipo === 'categoria' ? '[&>td]:!bg-muted [&>td:first-child]:!z-[16]' : undefined
        }
        onRowClick={(l) => {
          if (l.tipo === 'categoria') arvore.alternar(l.categoria.num)
        }}
        countNoun="linhas"
        globalSearch={compacto}
        searchPlaceholder="Buscar loja ou item…"
        fullscreenToggle={false}
        pageSize={500}
        actions={acoes}
        onRefresh={onAtualizar}
        refreshing={carregando}
        onExport={exportar}
        calculadora={{
          rotulo: 'Tabela comparativa · todos os itens',
          contexto: `${consulta.de}|${consulta.ate}|geral`,
          linhaNoIntervalo: (l) => l.tipo === 'item',
        }}
        renderCard={(l, card) =>
          l.tipo === 'categoria' ? (
            <CartaoCategoria
              categoria={l.categoria}
              aberta={l.aberta}
              onAlternar={arvore.alternar}
              detalhe={subiramNoGrupo(l.categoria.itens)}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-foreground">{l.item.descricao}</span>
                {card.columnVisible('atual') && <PrecoAtual l={l.item} />}
              </div>
              {card.columnVisible('mesAMes') && <MesAMes l={l.item} />}
              <dl className="grid grid-cols-1 gap-y-1 text-sm">
                {card.columnVisible('medio') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Médio · mínimo</dt>
                    <dd className="text-right tabular-nums">
                      <Preco v={l.item.medio} medida={l.item.medida} /> ·{' '}
                      <Preco v={l.item.minimo} medida={l.item.medida} />
                    </dd>
                  </div>
                )}
                {card.columnVisible('variacao') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Var. no período</dt>
                    <dd className="text-right">
                      <Percentual v={l.item.variacao} />
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )
        }
        emptyState={
          <EmptyState
            icon={Store}
            title="Nenhum item"
            description="Nenhum item de loja neste recorte. Tire o filtro dos indicadores."
          />
        }
      />
    </div>
  )
}
