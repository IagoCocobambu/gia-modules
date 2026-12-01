import { useMemo, useState } from 'react'
import {
  CalendarArrowDown,
  CalendarArrowUp,
  ChartColumn,
  Equal,
  Percent,
  Store,
  TrendingDown,
  Wallet,
} from 'lucide-react'
import { Button, DataReport, EmptyState, SearchableSelect, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarGraficoMeses } from '../exportar'
import {
  EXPORTAR_SO_ICONE,
  formatMoeda,
  formatMoedaCurta,
  formatPeriodo,
  formatUnidade,
} from '../helpers'
import { useCabemTotais } from '../hooks/use-medidas-tela'
import { useTamanho } from '../hooks/use-tamanho'
import { useTelaGrande } from '../hooks/use-tela-grande'
import type { Consulta, GraficoMesesResposta, LinhaLojaMes } from '../types'
import { BarraIndicadores, type Indicador } from './BarraIndicadores'
import { Dica } from './Dica'
import { LinhasNoTempo, type MesDaLinha, type SerieDeLinha } from './graficos/LinhasNoTempo'
import { Recolhivel } from './Recolhivel'

// Gráfico Comparativo (Meses) — proposta B de docs/artefatos/grafico-meses-propostas.html
// (usuário, 01/12/2026), docs/conceito.md §18. O mesmo desenho do Gráfico Comparativo (Lojas):
// - no alto, a barra de indicadores (padrão 3), recolhível pelo botão Totais (abre sozinha só
//   em monitor grande, com 5 linhas cabendo — padrão 10);
// - embaixo, lado a lado: o gráfico de linhas mês a mês (LinhasNoTempo, cópia do
//   dashboard-contas — o SDK não tem gráfico) e a tabela loja × mês, com o campo do item na
//   barra dela.
// O campo abre em GERAL (GM1): quanto as operações escolhidas pagaram acima do melhor preço da
// rede, mês a mês (pago ÷ o que custaria pelo menor preço de cada produto no mês − 1), numa
// linha só. Com um item (GM2): o preço médio pago pelas operações escolhidas × a média e o
// menor preço da rede inteira; na tabela, o preço de cada loja em cada mês.

const GERAL = '__geral'

const chaveDoItem = (i: { indice: string; descricao: string }) => `${i.indice}|${i.descricao}`

/** `2026-01` → `jan/26`. */
function mesCurto(m: string): string {
  const [ano, mes] = m.split('-')
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return `${nomes[Number(mes) - 1] ?? mes}/${(ano ?? '').slice(2)}`
}

const pct = (v: number | null) =>
  v === null
    ? '—'
    : `${v > 0 ? '+' : ''}${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

/** Pago ÷ pelo menor preço − 1; `null` sem base. */
const acima = (pago: number, pelo: number) => (pelo > 0 ? pago / pelo - 1 : null)

interface Props {
  consulta: Consulta
  dados: GraficoMesesResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** Área estreita: o gráfico e a tabela, um embaixo do outro, e a aba rola inteira. */
  estreito: boolean
  comTour: boolean
}

export function AbaGraficoMeses({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  estreito,
  comTour,
}: Props) {
  const meses = useMemo(() => dados?.meses ?? [], [dados])
  const itens = useMemo(() => dados?.itens ?? [], [dados])
  const geralLojas = useMemo(() => dados?.geral ?? [], [dados])
  const [escolhido, setEscolhido] = useState<string>(GERAL)
  const item = useMemo(
    () => (escolhido === GERAL ? null : (itens.find((i) => chaveDoItem(i) === escolhido) ?? null)),
    [itens, escolhido]
  )
  const geral = item === null
  const un = item ? formatUnidade(item.medida) : ''
  const porUn = un ? `/${un}` : ''

  // Geral: o total das operações escolhidas em cada mês (pago e pelo menor preço da rede).
  const totais = useMemo(
    () =>
      meses.map((_, i) => {
        let pago = 0
        let pelo = 0
        for (const l of geralLojas) {
          const v = l.meses[i]
          if (v) {
            pago += v[0]
            pelo += v[1]
          }
        }
        return { pago, pelo, acima: acima(pago, pelo) }
      }),
    [meses, geralLojas]
  )
  const pagoPeriodo = totais.reduce((s, t) => s + t.pago, 0)
  const peloPeriodo = totais.reduce((s, t) => s + t.pelo, 0)

  const linhas = useMemo<LinhaLojaMes[]>(() => {
    if (geral)
      return geralLojas.map((l) => {
        let pago = 0
        let pelo = 0
        for (const v of l.meses)
          if (v) {
            pago += v[0]
            pelo += v[1]
          }
        return {
          loja: l.loja,
          valores: l.meses.map((v) => (v ? acima(v[0], v[1]) : null)),
          periodo: acima(pago, pelo),
        }
      })
    return item!.lojas.map((l) => {
      const com = l.precos.filter((p): p is number => p !== null)
      return {
        loja: l.loja,
        valores: l.precos,
        periodo: com.length > 0 ? com.reduce((s, p) => s + p, 0) / com.length : null,
      }
    })
  }, [geral, geralLojas, item])

  const mesesDaLinha = useMemo<MesDaLinha[]>(
    () => meses.map((m) => ({ rotulo: mesCurto(m), noPeriodo: true })),
    [meses]
  )
  const series = useMemo<SerieDeLinha[]>(
    () =>
      geral
        ? [
            {
              id: 'acima',
              nome: 'Pago acima do melhor preço da rede',
              valores: totais.map((t) => (t.acima === null ? null : t.acima * 100)),
            },
          ]
        : [
            // Duas linhas, como no painel (preço pago × melhor preço): as séries de contexto do
            // gráfico copiado têm todas o mesmo traço, e a média da rede fica nos indicadores.
            { id: 'escolhidas', nome: 'Operações escolhidas', valores: item!.escolhidas },
            { id: 'menor', nome: 'Menor preço da rede', valores: item!.menorRede },
          ],
    [geral, totais, item]
  )

  // ── Indicadores ──
  const extremoDoMes = (tipo: 'mais' | 'menos') => {
    let k = -1
    totais.forEach((t, i) => {
      if (t.acima === null) return
      if (k < 0 || (tipo === 'mais' ? t.acima > totais[k].acima! : t.acima < totais[k].acima!))
        k = i
    })
    return k
  }
  const media = (vs: Array<number | null>) => {
    const com = vs.filter((v): v is number => v !== null)
    return com.length > 0 ? com.reduce((s, v) => s + v, 0) / com.length : null
  }
  let indicadores: Indicador[]
  if (geral) {
    const mais = extremoDoMes('mais')
    const menos = extremoDoMes('menos')
    indicadores = [
      {
        id: 'acima',
        rotulo: 'pago acima do melhor preço da rede',
        dica: 'No período: o que as operações escolhidas pagaram ÷ o que custaria pelo menor preço da rede de cada produto, em cada mês, − 1.',
        icone: Percent,
        tom: 'warning',
        valor: pct(acima(pagoPeriodo, peloPeriodo)),
      },
      {
        id: 'pago',
        rotulo: 'pago no período',
        dica: 'Soma de preço × quantidade de tudo o que as operações escolhidas compraram no período.',
        icone: Wallet,
        tom: 'neutro',
        valor: formatMoedaCurta(pagoPeriodo),
      },
      {
        id: 'pelo',
        rotulo: 'pelo melhor preço da rede',
        dica: 'Quanto as mesmas compras custariam pagando, em cada mês, o menor preço da rede por produto.',
        icone: TrendingDown,
        tom: 'success',
        valor: formatMoedaCurta(peloPeriodo),
      },
      {
        id: 'mais',
        rotulo: mais >= 0 ? `mês mais acima · ${mesCurto(meses[mais])}` : 'mês mais acima',
        dica: 'O mês em que as operações escolhidas pagaram mais acima do melhor preço da rede.',
        icone: CalendarArrowUp,
        tom: 'warning',
        valor: mais >= 0 ? pct(totais[mais].acima) : '—',
      },
      {
        id: 'menos',
        rotulo: menos >= 0 ? `mês mais perto · ${mesCurto(meses[menos])}` : 'mês mais perto',
        dica: 'O mês em que as operações escolhidas pagaram mais perto do melhor preço da rede.',
        icone: CalendarArrowDown,
        tom: 'success',
        valor: menos >= 0 ? pct(totais[menos].acima) : '—',
      },
    ]
  } else {
    const esc = media(item!.escolhidas)
    const med = media(item!.mediaRede)
    let kMenor = -1
    item!.menorRede.forEach((v, i) => {
      if (v !== null && (kMenor < 0 || v < item!.menorRede[kMenor]!)) kMenor = i
    })
    indicadores = [
      {
        id: 'escolhidas',
        rotulo: 'preço médio das operações escolhidas',
        dica: 'A média, nos meses com compra, do preço médio pago pelas operações escolhidas.',
        icone: Store,
        tom: 'info',
        valor: esc === null ? '—' : `${formatMoeda(esc)}${porUn}`,
      },
      {
        id: 'media',
        rotulo: 'média da rede',
        dica: 'A média, nos mesmos meses, do preço médio pago por todas as lojas da rede.',
        icone: Equal,
        tom: 'neutro',
        valor: med === null ? '—' : `${formatMoeda(med)}${porUn}`,
      },
      {
        id: 'vs',
        rotulo: 'escolhidas vs. média da rede',
        dica: 'Quanto o preço médio das operações escolhidas fica acima (+) ou abaixo (−) da média da rede.',
        icone: Percent,
        tom: esc !== null && med !== null && esc > med ? 'warning' : 'success',
        valor: esc !== null && med ? pct(esc / med - 1) : '—',
      },
      {
        id: 'menor',
        rotulo:
          kMenor >= 0 ? `menor preço da rede · ${mesCurto(meses[kMenor])}` : 'menor preço da rede',
        dica: 'O menor preço pago pelo item em toda a rede no período, e o mês.',
        icone: TrendingDown,
        tom: 'success',
        valor: kMenor >= 0 ? `${formatMoeda(item!.menorRede[kMenor]!)}${porUn}` : '—',
      },
      {
        id: 'lojas',
        rotulo: 'lojas escolhidas compraram',
        dica: 'Quantas das operações escolhidas compraram o item no período.',
        icone: Store,
        tom: 'neutro',
        valor: item!.lojas.length.toLocaleString('pt-BR'),
      },
    ]
  }

  const opcoes = useMemo(
    () => [
      {
        value: GERAL,
        label: 'Geral (todos os itens)',
        description: `${itens.length.toLocaleString('pt-BR')} itens · pago × melhor preço da rede`,
      },
      ...itens.map((i) => ({
        value: chaveDoItem(i),
        label: i.descricao,
        description: `${i.categoriaNome} · ${i.lojas.length} ${i.lojas.length === 1 ? 'loja' : 'lojas'}${formatUnidade(i.medida) ? ` · ${formatUnidade(i.medida)}` : ''}`,
      })),
    ],
    [itens]
  )

  const colunas = useMemo<ColumnDef<LinhaLojaMes, unknown>[]>(() => {
    const celula = (v: number | null, forte = false) => (
      <span
        className={cn(
          'block whitespace-nowrap text-right tabular-nums',
          forte && 'font-semibold',
          v === null && 'text-muted-foreground'
        )}
      >
        {v === null ? '—' : geral ? pct(v) : formatMoeda(v)}
      </span>
    )
    return [
      {
        id: 'loja',
        header: 'Loja',
        accessorKey: 'loja',
        size: 240,
        meta: { mobile: 'primary', calculadora: false },
      },
      ...meses.map<ColumnDef<LinhaLojaMes, unknown>>((m, i) => ({
        id: m,
        header: mesCurto(m),
        accessorFn: (l) => l.valores[i],
        meta: { mobile: 'detail', calculadora: geral ? 'percentual' : 'moeda' },
        cell: ({ getValue }) => celula(getValue() as number | null),
      })),
      {
        id: 'periodo',
        header: 'Período',
        accessorKey: 'periodo',
        meta: { mobile: 'detail', calculadora: geral ? 'percentual' : 'moeda' },
        cell: ({ getValue }) => celula(getValue() as number | null, true),
      },
    ]
  }, [meses, geral])

  const exportar = async (visiveis: LinhaLojaMes[]) => {
    if (visiveis.length === 0) {
      toast.error('Nada para exportar.')
      return
    }
    try {
      await exportarGraficoMeses(
        visiveis,
        meses,
        geral
          ? {
              titulo: 'Geral (todos os itens)',
              contexto: '% pago acima do melhor preço da rede (pago ÷ pelo menor preço − 1)',
              percentual: true,
            }
          : {
              titulo: item!.descricao,
              contexto: `preço médio pago${un ? ` por ${un}` : ''}`,
              percentual: false,
              rede: [
                {
                  loja: 'Média da rede',
                  valores: item!.mediaRede,
                  periodo: media(item!.mediaRede),
                },
                {
                  loja: 'Menor preço da rede',
                  valores: item!.menorRede,
                  periodo: Math.min(...item!.menorRede.filter((v): v is number => v !== null)),
                },
              ],
            },
        consulta
      )
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel do comparativo entre meses:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  // A altura que sobra no cartão do gráfico (com ele ao lado da tabela).
  const { ref, altura } = useTamanho<HTMLDivElement>()

  // Totais: abrem sozinhos só em monitor grande, com 5 linhas cabendo (padrão 10).
  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const [painel, setPainel] = useState<HTMLDivElement | null>(null)
  const cabemTotais = useCabemTotais(area, painel)
  const [totaisEscolhidos, setTotaisEscolhidos] = useState<boolean | null>(null)
  const grande = useTelaGrande()
  const totaisAbertos = totaisEscolhidos ?? (grande && !compacto && !estreito && cabemTotais)

  if (!carregando && meses.length === 0)
    return (
      <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
        <EmptyState
          icon={Store}
          title="Sem compras no período"
          description={`As operações escolhidas não têm preço em ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período ou outras operações e pesquise de novo.`}
        />
      </div>
    )

  const lado = !compacto && !estreito

  const grafico = (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3',
        lado && 'min-h-0 overflow-hidden'
      )}
      aria-label="Mês a mês"
      data-tour={comTour ? 'plano-preco-grafico-meses' : undefined}
    >
      <div>
        <h2 className="text-sm font-semibold text-foreground">Mês a mês</h2>
        <p className="text-xs text-muted-foreground">
          {geral
            ? 'Quanto as operações escolhidas pagaram acima do melhor preço da rede, em cada mês (todos os itens).'
            : `${item!.descricao} · ${item!.categoriaNome}: o preço médio pago pelas operações escolhidas × o menor preço da rede no mês${un ? `, em R$ por ${un}` : ''}.`}
        </p>
      </div>
      {/* Legenda: linha cheia = a série principal; tracejada = o contexto. */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map((s, i) => (
          <span key={s.id} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn(
                'inline-block w-4 border-t-2',
                i === 0 ? 'border-primary' : 'border-dashed border-muted-foreground'
              )}
            />
            {s.nome}
          </span>
        ))}
      </div>
      <div ref={ref} className={cn('min-h-0', lado && 'flex-1')}>
        {carregando && meses.length === 0 ? (
          <div className="h-40 animate-pulse rounded-md bg-muted" />
        ) : (
          <LinhasNoTempo
            meses={mesesDaLinha}
            series={series}
            formatar={(v) =>
              v === null
                ? '—'
                : geral
                  ? `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
                  : formatMoeda(v)
            }
            // Com o gráfico ao lado da tabela, ele ocupa a altura do cartão.
            altura={lado ? Math.max(220, Math.floor(altura) - 4) : 220}
          />
        )}
      </div>
    </section>
  )

  const tabela = (
    <div className={cn('min-w-0', EXPORTAR_SO_ICONE, lado ? 'min-h-0 flex-1' : 'shrink-0')}>
      <DataReport<LinhaLojaMes>
        key={item ? chaveDoItem(item) : GERAL}
        fillHeight={lado}
        title="Lojas"
        loading={carregando}
        data={linhas}
        columns={colunas}
        getRowId={(l) => l.loja}
        columnPinning={{ left: ['loja'] }}
        countNoun="lojas"
        globalSearch={compacto}
        searchPlaceholder="Buscar loja…"
        fullscreenToggle={false}
        pageSize={200}
        filters={
          <div
            className={cn(compacto ? 'w-full' : 'w-56')}
            data-tour={comTour ? 'plano-preco-grafico-meses-item' : undefined}
          >
            <SearchableSelect<string>
              options={opcoes}
              value={item ? chaveDoItem(item) : GERAL}
              onChange={setEscolhido}
              placeholder="Escolha o item"
              searchPlaceholder="Buscar item…"
              disabled={itens.length === 0}
              triggerProps={{ 'aria-label': 'Item' }}
            />
          </div>
        }
        actions={
          <Dica content={totaisAbertos ? 'Ocultar os indicadores' : 'Mostrar os indicadores'}>
            <Button
              variant={totaisAbertos ? 'default' : 'outline'}
              className={cn('px-2.5 [@media(hover:none)]:px-4', compacto && 'h-11')}
              aria-label="Totais"
              aria-pressed={totaisAbertos}
              disabled={meses.length === 0}
              onClick={() => setTotaisEscolhidos(!totaisAbertos)}
            >
              <ChartColumn className="h-4 w-4" />
              <span className="hidden [@media(hover:none)]:inline">Totais</span>
            </Button>
          </Dica>
        }
        onRefresh={onAtualizar}
        refreshing={carregando}
        onExport={exportar}
        calculadora={{
          rotulo: item ? `Meses · ${item.descricao}` : 'Meses · Geral',
          contexto: `${consulta.de}|${consulta.ate}|${item ? chaveDoItem(item) : GERAL}`,
        }}
        emptyState={
          <EmptyState
            icon={Store}
            title="Nenhuma loja"
            description="Nenhuma das operações escolhidas comprou no período."
          />
        }
      />
    </div>
  )

  return (
    <div
      ref={setArea}
      className={cn(
        'flex flex-col gap-3',
        !compacto && 'min-h-0 flex-1',
        !compacto && !lado && 'overflow-y-auto pr-1'
      )}
    >
      <Recolhivel className="shrink-0" visivel={totaisAbertos}>
        <div ref={setPainel} data-tour={comTour ? 'plano-preco-grafico-meses-totais' : undefined}>
          <BarraIndicadores
            itens={indicadores}
            rotulo="Mês a mês"
            carregando={carregando || meses.length === 0}
          />
        </div>
      </Recolhivel>
      {lado ? (
        // A tabela com pelo menos 50rem (abaixo de 48rem o DataReport vira cartões).
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(50rem,1.3fr)] gap-3">
          {grafico}
          {tabela}
        </div>
      ) : (
        <>
          {grafico}
          {tabela}
        </>
      )}
    </div>
  )
}
