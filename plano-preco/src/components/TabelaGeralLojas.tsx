import { useCallback, useMemo, type ReactNode } from 'react'
import { Store } from 'lucide-react'
import { DataReport, EmptyState, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarGraficoLojasGeral } from '../exportar'
import { EXPORTAR_SO_ICONE, formatMoeda, formatUnidade } from '../helpers'
import { itensDasLinhas, useArvore, type LinhaDe } from '../hooks/use-arvore'
import type { Consulta, ItemNaLoja } from '../types'
import { CartaoCategoria, CelulaItem } from './PecasDaArvore'

// Gráfico Comparativo (Lojas), modo “Geral” (todos os itens — pedido do usuário, 01/12/2026,
// docs/conceito.md §17, GL5): a árvore da Análise de Consumo — a LOJA é o grupo e abre com os
// itens que ela comprou, cada um com o preço médio pago, o mínimo, o máximo, os meses e quanto
// a loja paga acima ou abaixo da média das lojas no MESMO item (vs. média), com o selo “fora da
// faixa” (±40%). Comparar dentro do item evita misturar unidades.

type Linha = LinhaDe<ItemNaLoja>

const vazio = <span className="text-muted-foreground">—</span>

function VsMedia({ l }: { l: ItemNaLoja }) {
  if (l.vsMedia === null) return vazio
  const pct = `${l.vsMedia > 0 ? '+' : ''}${(l.vsMedia * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        l.fora ? 'font-semibold text-warning' : 'text-muted-foreground'
      )}
    >
      {pct}
    </span>
  )
}

function Preco({ v, un }: { v: number; un: string }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatMoeda(v)}
      {un && <span className="ml-1 text-xs text-muted-foreground">/ {un}</span>}
    </span>
  )
}

const foraDoGrupo = (itens: ItemNaLoja[]) => {
  const n = itens.filter((i) => i.fora).length
  return n === 0 ? 'nenhum fora da faixa' : `${n} fora da faixa`
}

interface Props {
  consulta: Consulta
  linhas: ItemNaLoja[]
  /** Quantas linhas a pesquisa tem (sem o filtro do indicador), para o Excel. */
  total: number
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** A tabela ocupa a altura da área (com a área larga). */
  preencher: boolean
  /** O seletor do item, à direita na barra (o mesmo do modo por item). */
  seletor: ReactNode
  /** O botão Totais. */
  acoes: ReactNode
  comTour: boolean
}

export function TabelaGeralLojas({
  consulta,
  linhas,
  total,
  carregando,
  onAtualizar,
  compacto,
  preencher,
  seletor,
  acoes,
  comTour,
}: Props) {
  const valor = useCallback((i: ItemNaLoja, coluna: string): number | string | null => {
    if (coluna === 'conta') return i.conta
    if (coluna === 'medio') return i.medio
    if (coluna === 'vsMedia') return i.vsMedia
    if (coluna === 'minimo') return i.minimo
    if (coluna === 'maximo') return i.maximo
    if (coluna === 'meses') return i.meses
    return null
  }, [])
  const arvore = useArvore(linhas, valor)
  const detalhe = useCallback((g: { itens: ItemNaLoja[] }) => foraDoGrupo(g.itens), [])

  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(() => {
    const preco = (id: 'medio' | 'minimo' | 'maximo', header: string, forte = false) =>
      ({
        id,
        header,
        accessorFn: (l: Linha) => (l.tipo === 'item' ? l.item[id] : null),
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }: { row: { original: Linha } }) =>
          row.original.tipo === 'item' ? (
            <span className={cn('block text-right', forte && 'font-semibold')}>
              <Preco v={row.original.item[id]} un={formatUnidade(row.original.item.medida)} />
            </span>
          ) : null,
      }) as ColumnDef<Linha, unknown>
    return [
      {
        id: 'item',
        header: 'Loja / item',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.descricao : l.categoria.nome),
        size: 340,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <CelulaItem linha={row.original} onAlternar={arvore.alternar} detalhe={detalhe} />
        ),
      },
      {
        id: 'conta',
        header: 'Categoria',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.conta : null),
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block truncate">{row.original.item.conta}</span>
          ) : null,
      },
      preco('medio', 'Preço médio', true),
      {
        id: 'vsMedia',
        header: 'Vs. média',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.vsMedia : null),
        meta: { mobile: 'detail', calculadora: 'percentual' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block text-right">
              <VsMedia l={row.original.item} />
            </span>
          ) : null,
      },
      preco('minimo', 'Mínimo'),
      preco('maximo', 'Máximo'),
      {
        id: 'meses',
        header: 'Meses',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.meses : null),
        meta: { mobile: 'detail', calculadora: 'numero' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block text-right tabular-nums">{row.original.item.meses}</span>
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
      await exportarGraficoLojasGeral(lista, consulta, total)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel do comparativo entre lojas:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  return (
    <div
      className={cn('min-w-0', EXPORTAR_SO_ICONE, preencher ? 'min-h-0 flex-1' : 'shrink-0')}
      data-tour={comTour ? 'plano-preco-grafico-geral' : undefined}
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
          rotulo: 'Comparativo entre lojas · todos os itens',
          contexto: `${consulta.de}|${consulta.ate}|geral`,
          linhaNoIntervalo: (l) => l.tipo === 'item',
        }}
        renderCard={(l, card) =>
          l.tipo === 'categoria' ? (
            <CartaoCategoria
              categoria={l.categoria}
              aberta={l.aberta}
              onAlternar={arvore.alternar}
              detalhe={foraDoGrupo(l.categoria.itens)}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <span className="font-medium text-foreground">{l.item.descricao}</span>
              <dl className="grid grid-cols-1 gap-y-1 text-sm">
                {card.columnVisible('medio') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Preço médio</dt>
                    <dd className="text-right font-semibold">
                      <Preco v={l.item.medio} un={formatUnidade(l.item.medida)} />
                    </dd>
                  </div>
                )}
                {card.columnVisible('vsMedia') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Vs. média das lojas</dt>
                    <dd className="text-right">
                      <VsMedia l={l.item} />
                    </dd>
                  </div>
                )}
                {card.columnVisible('minimo') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Mínimo · máximo</dt>
                    <dd className="text-right tabular-nums">
                      {formatMoeda(l.item.minimo)} · {formatMoeda(l.item.maximo)}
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
            title="Nenhuma loja"
            description="Nenhum item fora da faixa nas operações escolhidas."
          />
        }
      />
    </div>
  )
}
