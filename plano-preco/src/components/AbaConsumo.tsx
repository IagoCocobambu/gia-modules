import { useCallback, useMemo } from 'react'
import { Gauge } from 'lucide-react'
import { DataReport, EmptyState, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarConsumo } from '../exportar'
import {
  EXPORTAR_SO_ICONE,
  formatConsumo,
  formatMoedaCurta,
  formatPeriodo,
  formatQuantidade,
  formatUnidade,
} from '../helpers'
import { itensDasLinhas, useArvore, type LinhaDe } from '../hooks/use-arvore'
import type { Consulta, ConsumoResposta, ItemDaLoja } from '../types'
import { BotaoCategorias, CartaoCategoria, CelulaItem } from './PecasDaArvore'
import { SeloMarca } from './SeloMarca'

// Análise de Consumo — proposta B de docs/artefatos/consumo-propostas.html (usuário,
// 01/12/2026), docs/conceito.md §15: árvore no DataReport em que o GRUPO é a LOJA (as
// operações escolhidas): a linha da loja traz o número de itens e o faturamento do período,
// uma vez só; dentro, os itens que ela consumiu com a categoria, a marca, a quantidade e o
// consumo por R$ 1 mi faturado (A2). A árvore é a mesma das outras abas (abre e fecha, fica
// presa no topo ao rolar, ordena dentro do grupo).

type Linha = LinhaDe<ItemDaLoja>

const vazio = <span className="text-muted-foreground">—</span>

/** Número com a unidade do item ao lado, em cinza. */
function ComUnidade({ texto, un }: { texto: string; un: string }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {texto}
      {un && <span className="ml-1 text-xs text-muted-foreground">{un}</span>}
    </span>
  )
}

const faturamentoDe = (itens: ItemDaLoja[]) => {
  const f = itens[0]?.faturamento ?? null
  return f === null ? 'sem faturamento' : `faturamento ${formatMoedaCurta(f)}`
}

interface Props {
  consulta: Consulta
  dados: ConsumoResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  comTour: boolean
}

export function AbaConsumo({ consulta, dados, carregando, onAtualizar, compacto, comTour }: Props) {
  // Uma linha por loja e item; o grupo da árvore (`categoria`) é a loja.
  const itens = useMemo<ItemDaLoja[]>(
    () =>
      (dados?.lojas ?? []).flatMap((l) =>
        l.itens.map((i) => ({
          categoria: l.loja,
          categoriaNome: l.loja,
          indice: i.indice,
          descricao: i.descricao,
          conta: i.categoriaNome,
          marca: i.marca,
          medida: i.medida,
          quantidade: i.quantidade,
          porMi: l.faturamento ? (i.quantidade / l.faturamento) * 1e6 : null,
          faturamento: l.faturamento,
        }))
      ),
    [dados]
  )

  const valor = useCallback((i: ItemDaLoja, coluna: string): number | string | null => {
    if (coluna === 'conta') return i.conta
    if (coluna === 'marca') return i.marca
    if (coluna === 'quantidade') return i.quantidade
    if (coluna === 'porMi') return i.porMi
    return null
  }, [])
  const arvore = useArvore(itens, valor)
  const detalhe = useCallback((g: { itens: ItemDaLoja[] }) => faturamentoDe(g.itens), [])

  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(
    () => [
      {
        id: 'item',
        header: 'Loja / item',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.descricao : l.categoria.nome),
        size: 400,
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
      {
        id: 'marca',
        header: 'Marca',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.marca : null),
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="flex justify-center">
              <SeloMarca marca={row.original.item.marca} />
            </span>
          ) : null,
      },
      {
        id: 'quantidade',
        header: 'Quantidade',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.quantidade : null),
        meta: { mobile: 'detail', calculadora: 'numero' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block text-right">
              <ComUnidade
                texto={formatQuantidade(row.original.item.quantidade)}
                un={formatUnidade(row.original.item.medida)}
              />
            </span>
          ) : null,
      },
      {
        id: 'porMi',
        header: 'Consumo por R$ 1 mi',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.porMi : null),
        meta: { mobile: 'detail', calculadora: 'numero' },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo !== 'item') return null
          return (
            <span className="block text-right font-semibold">
              {l.item.porMi === null ? (
                vazio
              ) : (
                <ComUnidade texto={formatConsumo(l.item.porMi)} un={formatUnidade(l.item.medida)} />
              )}
            </span>
          )
        },
      },
    ],
    [arvore.alternar, detalhe]
  )

  const exportar = async (visiveis: Linha[]) => {
    const lista = itensDasLinhas(visiveis)
    if (lista.length === 0) {
      toast.error('Nada para exportar.')
      return
    }
    try {
      await exportarConsumo(lista, consulta, itens.length)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel da análise de consumo:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  return (
    <div
      className={cn('min-w-0', EXPORTAR_SO_ICONE, compacto ? 'shrink-0' : 'min-h-0 flex-1')}
      data-tour={comTour ? 'plano-preco-consumo' : undefined}
    >
      <DataReport<Linha>
        fillHeight={!compacto}
        title="Análise de consumo"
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
        columnVisibilityToggle
        fullscreenToggle={!compacto}
        pageSize={500}
        actions={
          <BotaoCategorias
            todasFechadas={arvore.todasFechadas}
            onAlternar={arvore.alternarTodas}
            desligado={carregando || arvore.categorias.length === 0}
            compacto={compacto}
            grupos="lojas"
          />
        }
        onRefresh={onAtualizar}
        refreshing={carregando}
        onExport={exportar}
        calculadora={{
          rotulo: 'Análise de consumo',
          contexto: `${consulta.de}|${consulta.ate}`,
          linhaNoIntervalo: (l) => l.tipo === 'item',
        }}
        renderCard={(l, card) =>
          l.tipo === 'categoria' ? (
            <CartaoCategoria
              categoria={l.categoria}
              aberta={l.aberta}
              onAlternar={arvore.alternar}
              detalhe={faturamentoDe(l.categoria.itens)}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium text-foreground">{l.item.descricao}</span>
                {card.columnVisible('marca') && <SeloMarca marca={l.item.marca} />}
              </div>
              <dl className="grid grid-cols-1 gap-y-1 text-sm">
                {card.columnVisible('conta') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Categoria</dt>
                    <dd className="text-right">{l.item.conta}</dd>
                  </div>
                )}
                {card.columnVisible('quantidade') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Quantidade</dt>
                    <dd className="text-right">
                      <ComUnidade
                        texto={formatQuantidade(l.item.quantidade)}
                        un={formatUnidade(l.item.medida)}
                      />
                    </dd>
                  </div>
                )}
                {card.columnVisible('porMi') && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Consumo por R$ 1 mi</dt>
                    <dd className="text-right font-semibold">
                      {l.item.porMi === null ? (
                        vazio
                      ) : (
                        <ComUnidade
                          texto={formatConsumo(l.item.porMi)}
                          un={formatUnidade(l.item.medida)}
                        />
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )
        }
        emptyState={
          <EmptyState
            icon={Gauge}
            title="Sem consumo no período"
            description={`As operações escolhidas não têm consumo em ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período ou outras operações e pesquise de novo.`}
          />
        }
      />
    </div>
  )
}
