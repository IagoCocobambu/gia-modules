import { useMemo, useState } from 'react'
import { Store } from 'lucide-react'
import { DataReport, EmptyState, SegmentedControl, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarGastoFaturamento } from '../exportar'
import { formatMes, formatPercentual, formatPeriodo } from '../helpers'
import type {
  Consulta,
  GastoFaturamentoResposta,
  LojaGasto,
  MedidaGasto,
  ValoresDaLoja,
} from '../types'

// Aba Gasto vs. Faturamento — proposta A de docs/artefatos/gasto-faturamento-propostas.html
// (usuário, 30/11/2026): o `DataReport` do SDK com uma linha por loja, um mês por coluna e o
// Período; um `SegmentedControl` troca a medida entre o gasto A MAIS (pago acima do menor
// preço da rede — conta corrigida, docs/gasto-a-mais-correcao.md) e o gasto TOTAL com os
// itens do plano, os dois sobre o faturamento da loja (docs/conceito.md §12). Números fora
// da curva aparecem como vêm (G5); mês sem faturamento fica vazio (G6). A busca fica só no
// celular (no computador, o filtro das colunas), como nas outras abas.

const MEDIDAS: { value: MedidaGasto; label: string }[] = [
  { value: 'aMais', label: 'Gasto a mais' },
  { value: 'gasto', label: 'Gasto total' },
]

const vazio = <span className="text-muted-foreground">—</span>

/** A medida sobre o faturamento (fração; 0,0485 = 4,85%); `null` sem faturamento. */
function percentual(v: ValoresDaLoja | undefined, medida: MedidaGasto): number | null {
  if (!v || v.faturamento === null) return null
  return (medida === 'aMais' ? v.aMais : v.gasto) / v.faturamento
}

function Percentual({ v, forte }: { v: number | null; forte?: boolean }) {
  if (v === null) return vazio
  return (
    <span className={cn('whitespace-nowrap tabular-nums', forte && 'font-semibold')}>
      {formatPercentual(v)}
    </span>
  )
}

interface Props {
  consulta: Consulta
  dados: GastoFaturamentoResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  comTour: boolean
}

export function AbaGastoFaturamento({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  comTour,
}: Props) {
  const lojas = useMemo(() => dados?.lojas ?? [], [dados])
  const meses = useMemo(() => dados?.meses ?? [], [dados])
  const [medida, setMedida] = useState<MedidaGasto>('aMais')
  // Uma lista NOVA a cada troca de medida: o DataReport guarda os valores das células por
  // linha enquanto o `data` não muda, e só trocar as colunas não recalculava a tabela.
  const linhas = useMemo(() => (medida ? [...lojas] : lojas), [lojas, medida])

  const colunas = useMemo<ColumnDef<LojaGasto, unknown>[]>(() => {
    const deMes = (mes: string, titulo: string): ColumnDef<LojaGasto, unknown> => ({
      id: mes,
      header: titulo,
      accessorFn: (l) => percentual(mes === 'periodo' ? l.periodo : l.meses[mes], medida),
      meta: { mobile: 'detail', calculadora: 'percentual' },
      cell: ({ getValue }) => (
        <span className="block text-right">
          <Percentual v={getValue() as number | null} forte={mes === 'periodo'} />
        </span>
      ),
    })
    return [
      {
        id: 'loja',
        header: 'Loja',
        accessorFn: (l) => l.loja,
        // Pelo número da loja (01, 02 … 99), como chega do servidor.
        sortingFn: (a, b) =>
          Number(/^\s*(\d+)/.exec(a.original.loja)?.[1] ?? Number.POSITIVE_INFINITY) -
            Number(/^\s*(\d+)/.exec(b.original.loja)?.[1] ?? Number.POSITIVE_INFINITY) ||
          a.original.loja.localeCompare(b.original.loja, 'pt-BR'),
        size: 280,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => <span className="block truncate font-medium">{row.original.loja}</span>,
      },
      ...meses.map((m) => deMes(m, formatMes(m))),
      deMes('periodo', 'Período'),
    ]
  }, [meses, medida])

  const exportar = async (visiveis: LojaGasto[]) => {
    if (visiveis.length === 0 || !dados) {
      toast.error('Nenhuma loja para exportar.')
      return
    }
    try {
      await exportarGastoFaturamento(visiveis, dados, consulta, lojas.length)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel do Gasto vs. Faturamento:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  const ultimoMes = meses.at(-1)
  const subtitulo = [
    'Sobre o faturamento de cada loja',
    formatPeriodo(consulta.de, consulta.ate),
    ultimoMes && ultimoMes < consulta.ate ? `dados até ${formatMes(ultimoMes)}` : null,
    lojas.length > 0 ? `${lojas.length.toLocaleString('pt-BR')} lojas` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div
      className={cn(compacto ? 'shrink-0' : 'min-h-0 flex-1')}
      data-tour={comTour ? 'plano-preco-gasto-tabela' : undefined}
    >
      <DataReport<LojaGasto>
        fillHeight={!compacto}
        title="Gasto vs. Faturamento"
        subtitle={subtitulo}
        loading={carregando}
        data={linhas}
        columns={colunas}
        getRowId={(l) => l.loja}
        columnPinning={{ left: ['loja'] }}
        countNoun="lojas"
        // Busca só no celular (pedido do usuário em 30/11/2026), como nas outras abas.
        globalSearch={compacto}
        searchPlaceholder="Buscar loja…"
        filters={
          <div data-tour={comTour ? 'plano-preco-gasto-medida' : undefined}>
            <SegmentedControl<MedidaGasto>
              value={medida}
              onChange={setMedida}
              ariaLabel="Medida da tabela"
              options={MEDIDAS}
            />
          </div>
        }
        columnVisibilityToggle
        fullscreenToggle={!compacto}
        pageSize={500}
        onRefresh={onAtualizar}
        refreshing={carregando}
        onExport={exportar}
        calculadora={{
          rotulo: 'Gasto vs. Faturamento',
          contexto: `${consulta.de}|${consulta.ate}|${medida}`,
        }}
        renderCard={(l, card) => (
          <div className="flex flex-col gap-2">
            <span className="font-medium text-foreground">{l.loja}</span>
            <dl className="grid grid-cols-1 gap-y-1 text-sm">
              {[...meses, 'periodo']
                .filter((m) => card.columnVisible(m))
                .map((m) => (
                  <div key={m} className="flex items-baseline justify-between gap-3">
                    <dt
                      className={cn(
                        'text-muted-foreground',
                        m === 'periodo' && 'font-semibold text-foreground'
                      )}
                    >
                      {m === 'periodo' ? 'Período' : formatMes(m)}
                    </dt>
                    <dd className="text-right">
                      <Percentual
                        v={percentual(m === 'periodo' ? l.periodo : l.meses[m], medida)}
                        forte={m === 'periodo'}
                      />
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        )}
        emptyState={
          <EmptyState
            icon={Store}
            title="Sem dados no período"
            description={`Não há preços nem faturamento no DW de ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período e pesquise de novo.`}
          />
        }
      />
    </div>
  )
}
