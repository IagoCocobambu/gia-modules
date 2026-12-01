import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { Store } from 'lucide-react'
import { DataReport, EmptyState, SegmentedControl, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarComparativoLojas } from '../exportar'
import {
  EXPORTAR_SO_ICONE,
  formatMoeda,
  formatMoedaInteira,
  formatPeriodo,
  formatQuantidade,
  formatUnidade,
} from '../helpers'
import { itensDasLinhas, useArvore, type LinhaDe } from '../hooks/use-arvore'
import type {
  ComparativoLojasResposta,
  Consulta,
  ItemPorLoja,
  MedidaComparativo,
  ValoresNaLoja,
} from '../types'
import { BotaoCategorias, CartaoCategoria, CelulaItem } from './PecasDaArvore'
import { SeloMarca } from './SeloMarca'

// Plano Comparativo, sub-aba Loja (docs/conceito.md §13): as operações escolhidas na barra
// de filtros lado a lado (L1), uma coluna por operação com compra no período, e UMA medida
// por vez (L4): o preço médio pago (L2), a quantidade ou o total que a loja pagou (L3). A
// árvore por categoria é a mesma das outras abas.

type Linha = LinhaDe<ItemPorLoja>

// Rótulos curtos, para a barra da tabela caber numa linha.
const MEDIDAS: { value: MedidaComparativo; label: string }[] = [
  { value: 'total', label: 'Total' },
  { value: 'preco', label: 'Preço' },
  { value: 'quantidade', label: 'Qtd.' },
]

const vazio = <span className="text-muted-foreground">—</span>

function valorDe(v: ValoresNaLoja | undefined, medida: MedidaComparativo): number | null {
  if (!v) return null
  const [preco, quantidade, total] = v
  if (medida === 'preco') return preco
  if (preco === null) return null
  return medida === 'quantidade' ? quantidade : total
}

function Valor({ v, medida, un }: { v: number | null; medida: MedidaComparativo; un: string }) {
  if (v === null) return vazio
  if (medida === 'preco')
    return <span className="whitespace-nowrap tabular-nums">{formatMoeda(v)}</span>
  if (medida === 'quantidade')
    return (
      <span className="whitespace-nowrap tabular-nums">
        {formatQuantidade(v)}
        {un && <span className="ml-1 text-xs text-muted-foreground">{un}</span>}
      </span>
    )
  return <span className="whitespace-nowrap tabular-nums">{formatMoedaInteira(v)}</span>
}

interface Props {
  consulta: Consulta
  dados: ComparativoLojasResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** As sub-abas Ano/Loja, coladas no alto da tabela. */
  abas?: ReactNode
  comTour: boolean
}

export function ComparativoLojas({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  abas,
  comTour,
}: Props) {
  const itens = useMemo(() => dados?.itens ?? [], [dados])
  // Uma coluna por loja que o handler trouxe: as operações escolhidas com dado no período.
  const lojas = useMemo(() => dados?.lojas ?? [], [dados])
  const posicao = useMemo(() => new Map(lojas.map((l, i) => [l, i])), [lojas])
  const [medida, setMedida] = useState<MedidaComparativo>('total')

  const valor = useCallback(
    (i: ItemPorLoja, coluna: string): number | string | null => {
      if (coluna === 'marca') return i.marca
      const p = posicao.get(coluna)
      return p === undefined ? null : valorDe(i.valores[p], medida)
    },
    [posicao, medida]
  )
  const arvore = useArvore(itens, valor)

  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(
    () => [
      {
        id: 'item',
        header: 'Item',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.descricao : l.categoria.nome),
        size: 320,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => <CelulaItem linha={row.original} onAlternar={arvore.alternar} />,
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
      ...lojas.map<ColumnDef<Linha, unknown>>((loja) => {
        const p = posicao.get(loja)!
        return {
          id: loja,
          header: loja,
          accessorFn: (l) =>
            l.tipo === 'item'
              ? valorDe(l.item.valores[p], medida)
              : medida === 'total'
                ? l.categoria.itens.reduce((s, i) => s + (valorDe(i.valores[p], 'total') ?? 0), 0)
                : null,
          meta: { mobile: 'detail', calculadora: medida === 'quantidade' ? 'numero' : 'moeda' },
          cell: ({ row, getValue }) => {
            const l = row.original
            const v = getValue() as number | null
            if (l.tipo === 'categoria')
              return medida === 'total' ? (
                <span className="block whitespace-nowrap text-right font-semibold tabular-nums">
                  {formatMoedaInteira(v ?? 0)}
                </span>
              ) : null
            return (
              <span className="block text-right">
                <Valor v={v} medida={medida} un={formatUnidade(l.item.medida)} />
              </span>
            )
          },
        }
      }),
    ],
    [lojas, posicao, medida, arvore.alternar]
  )

  const exportar = async (visiveis: Linha[]) => {
    const lista = itensDasLinhas(visiveis)
    if (lista.length === 0 || lojas.length === 0 || !dados) {
      toast.error('Nada para exportar.')
      return
    }
    try {
      await exportarComparativoLojas(lista, lojas, dados, consulta)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel do comparativo por loja:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  return (
    <div className={cn('flex min-w-0 flex-col', compacto ? 'shrink-0' : 'min-h-0 flex-1')}>
      {/* As sub-abas coladas no alto da tabela. */}
      {abas}
      <div
        className={cn('min-w-0', EXPORTAR_SO_ICONE, compacto ? 'shrink-0' : 'min-h-0 flex-1')}
        data-tour={comTour ? 'plano-preco-comparativo-lojas' : undefined}
      >
        <DataReport<Linha>
          fillHeight={!compacto}
          title="Comparativo por loja"
          loading={carregando}
          data={lojas.length > 0 ? arvore.linhas : []}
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
          searchPlaceholder="Buscar item ou categoria…"
          filters={
            <SegmentedControl<MedidaComparativo>
              value={medida}
              onChange={setMedida}
              ariaLabel="Medida da tabela"
              options={MEDIDAS}
            />
          }
          columnVisibilityToggle
          fullscreenToggle={!compacto}
          pageSize={500}
          actions={
            <BotaoCategorias
              todasFechadas={arvore.todasFechadas}
              onAlternar={arvore.alternarTodas}
              desligado={carregando || arvore.categorias.length === 0}
              compacto={compacto}
              soIcone
            />
          }
          onRefresh={onAtualizar}
          refreshing={carregando}
          onExport={exportar}
          calculadora={{
            rotulo: 'Comparativo por loja',
            contexto: `${consulta.de}|${consulta.ate}|${medida}`,
            linhaNoIntervalo: (l) => l.tipo === 'item' || !l.aberta,
          }}
          renderCard={(l, card) =>
            l.tipo === 'categoria' ? (
              <CartaoCategoria
                categoria={l.categoria}
                aberta={l.aberta}
                onAlternar={arvore.alternar}
              />
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-foreground">{l.item.descricao}</span>
                  {card.columnVisible('marca') && <SeloMarca marca={l.item.marca} />}
                </div>
                <dl className="grid grid-cols-1 gap-y-1 text-sm">
                  {lojas
                    .filter((loja) => card.columnVisible(loja))
                    .map((loja) => (
                      <div key={loja} className="flex items-baseline justify-between gap-3">
                        <dt className="min-w-0 truncate text-muted-foreground">{loja}</dt>
                        <dd className="text-right">
                          <Valor
                            v={valorDe(l.item.valores[posicao.get(loja)!], medida)}
                            medida={medida}
                            un={formatUnidade(l.item.medida)}
                          />
                        </dd>
                      </div>
                    ))}
                </dl>
              </div>
            )
          }
          emptyState={
            <EmptyState
              icon={Store}
              title="Sem plano de preço no período"
              description={`Não há preços das operações escolhidas em ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período ou outras operações e pesquise de novo.`}
            />
          }
        />
      </div>
    </div>
  )
}
