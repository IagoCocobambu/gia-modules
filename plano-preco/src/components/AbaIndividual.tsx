import { useCallback, useMemo, useState } from 'react'
import {
  CalendarArrowUp,
  ChartColumn,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Percent,
  Store,
  Tags,
  TrendingUp,
} from 'lucide-react'
import {
  Button,
  DataReport,
  EmptyState,
  SegmentedControl,
  toast,
  type ColumnDef,
  type SortingState,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarIndividual } from '../exportar'
import {
  formatMes,
  formatMoeda,
  formatMoedaCurta,
  formatMoedaInteira,
  formatPercentual,
  formatPeriodo,
  formatQuantidade,
  formatUnidade,
  quantosItens,
} from '../helpers'
import { useCabemTotais } from '../hooks/use-medidas-tela'
import type {
  Consulta,
  GastoDoMes,
  IndividualResposta,
  ItemMensal,
  Medida,
  ValoresDoMes,
} from '../types'
import { BarraIndicadores, type Indicador } from './BarraIndicadores'
import { Dica } from './Dica'
import { Recolhivel } from './Recolhivel'
import { SeloMarca } from './SeloMarca'

// Aba Plano Individual — proposta B de docs/artefatos/plano-individual-propostas.html
// (usuário, 30/11/2026), a rede inteira mês a mês (docs/conceito.md §11):
// - em cima, a barra de indicadores (padrão 3, cópia) com o gasto a mais sobre faturamento
//   CORRIGIDO (docs/gasto-a-mais-correcao.md) e, logo abaixo, a % de cada mês. Os indicadores
//   só informam (não filtram). Abre e fecha pelo botão Totais e pela regra das 5 linhas
//   (padrão 10); no celular começa fechada;
// - embaixo, o `DataReport` em árvore por categoria, como no Consolidado, com UMA medida
//   por vez (Total gasto, Preço ou Quantidade — `SegmentedControl` do SDK), um mês por
//   coluna e a coluna Período (I7). Na categoria, só o Total gasto (soma dos itens).

/** Botões da barra da tabela: só o ícone na largura média, com o rótulo no toque. */
const BOTAO_TOOLBAR = 'px-2.5 @max-lg:px-4 @5xl:px-4 [@media(hover:none)]:px-4'
const ROTULO_TOOLBAR = '@lg:hidden @5xl:inline [@media(hover:none)]:inline'

const MEDIDAS: { value: Medida; label: string; curto: string }[] = [
  { value: 'total', label: 'Total gasto', curto: 'Total' },
  { value: 'preco', label: 'Preço', curto: 'Preço' },
  { value: 'quantidade', label: 'Quantidade', curto: 'Qtd.' },
]

const vazio = <span className="text-muted-foreground">—</span>

interface Categoria {
  num: string
  nome: string
  itens: ItemMensal[]
}

type Linha =
  | { tipo: 'categoria'; id: string; categoria: Categoria; aberta: boolean }
  | { tipo: 'item'; id: string; item: ItemMensal }

/** O valor da medida num mês (ou no período) — `null` = sem compra. */
function valorDe(v: ValoresDoMes | undefined, medida: Medida): number | null {
  if (!v) return null
  if (medida === 'preco') return v.preco
  if (medida === 'quantidade') return v.preco === null && v.quantidade === 0 ? null : v.quantidade
  return v.preco === null ? null : v.total
}

/** Soma do Total gasto da categoria num mês (`'periodo'` = no período). */
function totalDaCategoria(c: Categoria, mes: string): number {
  return c.itens.reduce(
    (s, i) => s + (mes === 'periodo' ? i.periodo.total : (i.meses[mes]?.total ?? 0)),
    0
  )
}

function Valor({ v, medida, item }: { v: number | null; medida: Medida; item: ItemMensal }) {
  if (v === null) return vazio
  if (medida === 'preco')
    return <span className="whitespace-nowrap tabular-nums">{formatMoeda(v)}</span>
  if (medida === 'quantidade') {
    const un = formatUnidade(item.medida)
    return (
      <span className="whitespace-nowrap tabular-nums">
        {formatQuantidade(v)}
        {un && <span className="ml-1 text-xs text-muted-foreground">{un}</span>}
      </span>
    )
  }
  return <span className="whitespace-nowrap tabular-nums">{formatMoedaInteira(v)}</span>
}

function agrupar(itens: ItemMensal[]): Categoria[] {
  const porNum = new Map<string, Categoria>()
  for (const i of itens) {
    let c = porNum.get(i.categoria)
    if (!c) {
      c = { num: i.categoria, nome: i.categoriaNome, itens: [] }
      porNum.set(i.categoria, c)
    }
    c.itens.push(i)
  }
  return [...porNum.values()]
}

/** Ordena os itens de UMA categoria pela coluna (sorting controlado, como no Consolidado). */
function ordenar(
  itens: ItemMensal[],
  coluna: string | null,
  desc: boolean,
  medida: Medida
): ItemMensal[] {
  if (!coluna || coluna === 'item') return desc ? [...itens].reverse() : itens
  const valor = (i: ItemMensal): number | string | null =>
    coluna === 'marca'
      ? i.marca
      : valorDe(coluna === 'periodo' ? i.periodo : i.meses[coluna], medida)
  return [...itens].sort((a, b) => {
    const va = valor(a)
    const vb = valor(b)
    if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1
    const d =
      typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va).localeCompare(String(vb), 'pt-BR')
    return desc ? -d : d
  })
}

interface Props {
  consulta: Consulta
  dados: IndividualResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** Área estreita (menos de ~1120 px): o seletor de medida usa rótulos curtos, para a
   *  barra da tabela caber numa linha. */
  estreito: boolean
  comTour: boolean
}

export function AbaIndividual({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  estreito,
  comTour,
}: Props) {
  const itens = useMemo(() => dados?.itens ?? [], [dados])
  const meses = useMemo(() => dados?.meses ?? [], [dados])
  const categorias = useMemo(() => agrupar(itens), [itens])
  const [medida, setMedida] = useState<Medida>('total')
  const [fechadas, setFechadas] = useState<ReadonlySet<string>>(() => new Set())
  const [sorting, setSorting] = useState<SortingState>([])
  const ordem = sorting[0]

  const linhas = useMemo<Linha[]>(() => {
    const out: Linha[] = []
    for (const c of categorias) {
      const aberta = !fechadas.has(c.num)
      out.push({ tipo: 'categoria', id: `c:${c.num}`, categoria: c, aberta })
      if (aberta)
        for (const item of ordenar(c.itens, ordem?.id ?? null, ordem?.desc ?? false, medida))
          out.push({ tipo: 'item', id: `i:${c.num}|${item.indice}|${item.descricao}`, item })
    }
    return out
  }, [categorias, fechadas, ordem, medida])

  const alternar = useCallback(
    (num: string) =>
      setFechadas((atual) => {
        const nova = new Set(atual)
        if (nova.has(num)) nova.delete(num)
        else nova.add(num)
        return nova
      }),
    []
  )
  const todasFechadas = categorias.length > 0 && fechadas.size === categorias.length

  // Barra de indicadores: fora do celular abre e fecha sozinha pela regra das 5 linhas
  // (padrão 10); no celular começa fechada. Depois do botão Totais, vale a escolha.
  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const [painel, setPainel] = useState<HTMLDivElement | null>(null)
  const cabemTotais = useCabemTotais(area, painel)
  const [totaisEscolhidos, setTotaisEscolhidos] = useState<boolean | null>(null)
  const totaisAbertos = totaisEscolhidos ?? (cabemTotais && !compacto)

  const gasto = dados?.gasto
  const piorMes = useMemo(() => {
    let pior: GastoDoMes | null = null
    for (const g of gasto?.meses ?? [])
      if (g.percentual !== null && (pior === null || (pior.percentual ?? -1) < g.percentual))
        pior = g
    return pior
  }, [gasto])

  const indicadores: Indicador[] = [
    {
      id: 'percentual',
      rotulo: 'gasto a mais sobre faturamento',
      dica: 'O que a rede pagou acima do menor preço da rede, item a item e mês a mês, dividido pelo faturamento das lojas no período',
      icone: Percent,
      tom: 'warning',
      valor: formatPercentual(gasto?.periodo.percentual ?? null),
    },
    {
      id: 'aMais',
      rotulo: 'pago acima do menor preço',
      dica: 'Soma de (preço pago − menor preço pago na rede pelo mesmo produto no mês) × quantidade, de todas as lojas e itens',
      icone: TrendingUp,
      tom: 'warning',
      valor: formatMoedaCurta(gasto?.periodo.aMais ?? 0),
    },
    {
      id: 'faturamento',
      rotulo: 'faturamento das lojas',
      dica: 'Faturamento das lojas no período, contado uma vez por loja e mês',
      icone: Store,
      tom: 'neutro',
      valor: formatMoedaCurta(gasto?.periodo.faturamento ?? 0),
    },
    {
      id: 'piorMes',
      rotulo: 'mês com mais gasto a mais',
      dica: 'O mês do período com a maior porcentagem de gasto a mais sobre o faturamento',
      icone: CalendarArrowUp,
      tom: 'primary',
      valor: piorMes ? `${formatMes(piorMes.mes)} · ${formatPercentual(piorMes.percentual)}` : '—',
    },
  ]

  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(() => {
    const deMes = (mes: string, titulo: string): ColumnDef<Linha, unknown> => ({
      id: mes,
      header: titulo,
      accessorFn: (l) =>
        l.tipo === 'item'
          ? valorDe(mes === 'periodo' ? l.item.periodo : l.item.meses[mes], medida)
          : medida === 'total'
            ? totalDaCategoria(l.categoria, mes)
            : null,
      meta: {
        mobile: 'detail',
        calculadora: medida === 'quantidade' ? 'numero' : 'moeda',
      },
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
          <span className={cn('block text-right', mes === 'periodo' && 'font-semibold')}>
            <Valor v={v} medida={medida} item={l.item} />
          </span>
        )
      },
    })
    return [
      {
        id: 'item',
        header: 'Item',
        accessorFn: (l) =>
          l.tipo === 'item'
            ? l.item.descricao
            : [l.categoria.nome, ...l.categoria.itens.map((i) => i.descricao)].join(' '),
        size: 360,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'categoria')
            return (
              <span className="flex min-w-0 items-center gap-1.5">
                <button
                  type="button"
                  className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-expanded={l.aberta}
                  aria-label={`${l.aberta ? 'Fechar' : 'Abrir'} ${l.categoria.nome}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    alternar(l.categoria.num)
                  }}
                >
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 transition-transform duration-fast ease-default',
                      l.aberta && 'rotate-90'
                    )}
                  />
                </button>
                <span className="truncate font-semibold text-foreground">{l.categoria.nome}</span>
                <span className="shrink-0 text-xs font-normal text-muted-foreground">
                  {quantosItens(l.categoria.itens.length)}
                </span>
              </span>
            )
          return <span className="block truncate pl-7">{l.item.descricao}</span>
        },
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
      ...meses.map((m) => deMes(m, formatMes(m))),
      deMes('periodo', 'Período'),
    ]
  }, [meses, medida, alternar])

  const exportar = async (visiveis: Linha[]) => {
    const paraExportar: ItemMensal[] = []
    for (const l of visiveis) {
      if (l.tipo === 'item') paraExportar.push(l.item)
      else if (!l.aberta) paraExportar.push(...l.categoria.itens)
    }
    if (paraExportar.length === 0 || !dados) {
      toast.error('Nenhum item para exportar.')
      return
    }
    try {
      await exportarIndividual(paraExportar, dados, consulta, itens.length)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel do Plano Individual:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  const ultimoMes = meses.at(-1)
  const subtitulo = [
    'Toda a rede',
    formatPeriodo(consulta.de, consulta.ate),
    ultimoMes && ultimoMes < consulta.ate ? `dados até ${formatMes(ultimoMes)}` : null,
    itens.length > 0 ? quantosItens(itens.length) : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const acoes = (
    <>
      <Dica content={totaisAbertos ? 'Ocultar os indicadores' : 'Mostrar os indicadores'}>
        <Button
          variant={totaisAbertos ? 'default' : 'outline'}
          className={cn(BOTAO_TOOLBAR, compacto && 'h-11')}
          aria-label="Totais"
          aria-pressed={totaisAbertos}
          disabled={!dados}
          onClick={() => setTotaisEscolhidos(!totaisAbertos)}
          data-tour={comTour ? 'plano-preco-individual-totais' : undefined}
        >
          <ChartColumn className="h-4 w-4" />
          <span className={ROTULO_TOOLBAR}>Totais</span>
        </Button>
      </Dica>
      <Dica
        content={
          todasFechadas
            ? 'Abrir todas as categorias'
            : 'Fechar todas as categorias: só as categorias e o total gasto de cada uma'
        }
      >
        <Button
          variant={todasFechadas ? 'default' : 'outline'}
          className={cn(BOTAO_TOOLBAR, compacto && 'h-11')}
          aria-label={todasFechadas ? 'Abrir todas' : 'Fechar todas'}
          aria-pressed={todasFechadas}
          disabled={carregando || categorias.length === 0}
          onClick={() =>
            setFechadas(todasFechadas ? new Set() : new Set(categorias.map((c) => c.num)))
          }
        >
          {todasFechadas ? (
            <ChevronsUpDown className="h-4 w-4" />
          ) : (
            <ChevronsDownUp className="h-4 w-4" />
          )}
          <span className={ROTULO_TOOLBAR}>{todasFechadas ? 'Abrir todas' : 'Fechar todas'}</span>
        </Button>
      </Dica>
    </>
  )

  return (
    <div ref={setArea} className={cn('flex flex-col gap-3', !compacto && 'min-h-0 flex-1')}>
      <Recolhivel className="shrink-0" visivel={totaisAbertos}>
        {/* Medido pelo useCabemTotais: a altura natural da seção, mesmo fechada. */}
        <div
          ref={setPainel}
          className="flex flex-col gap-2"
          data-tour={comTour ? 'plano-preco-individual-indicadores' : undefined}
        >
          <BarraIndicadores
            itens={indicadores}
            rotulo="Gasto a mais sobre faturamento"
            carregando={carregando || !dados}
            className="[&_[role=group]]:@5xl:grid-cols-4"
          />
          {gasto && gasto.meses.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-muted-foreground"
              aria-label="Gasto a mais sobre faturamento por mês"
            >
              <span>Por mês:</span>
              {gasto.meses.map((g) => (
                <span
                  key={g.mes}
                  className="rounded-full border border-border px-2 py-0.5 whitespace-nowrap"
                >
                  {formatMes(g.mes)}{' '}
                  <b className="font-semibold text-foreground tabular-nums">
                    {formatPercentual(g.percentual)}
                  </b>
                </span>
              ))}
            </div>
          )}
        </div>
      </Recolhivel>
      <div
        className={cn(compacto ? 'shrink-0' : 'min-h-0 flex-1')}
        data-tour={comTour ? 'plano-preco-individual-tabela' : undefined}
      >
        <DataReport<Linha>
          fillHeight={!compacto}
          title="Plano Individual Mensal"
          subtitle={subtitulo}
          loading={carregando}
          data={linhas}
          columns={colunas}
          getRowId={(l) => l.id}
          columnPinning={{ left: ['item'] }}
          sorting={sorting}
          onSortingChange={setSorting}
          linhaFixa={(l) => l.tipo === 'categoria' && l.aberta}
          secaoDaLinha={(l) => (l.tipo === 'item' ? l.item.categoria : l.categoria.num)}
          zebra={false}
          rowClassName={(l) =>
            l.tipo === 'categoria' ? '[&>td]:!bg-muted [&>td:first-child]:!z-[16]' : undefined
          }
          onRowClick={(l) => {
            if (l.tipo === 'categoria') alternar(l.categoria.num)
          }}
          countNoun="linhas"
          // Busca só no celular (pedido do usuário em 30/11/2026): lá não há filtro por coluna;
          // no computador, a barra não cabia numa linha com o seletor de medida.
          globalSearch={compacto}
          searchPlaceholder="Buscar item ou categoria…"
          filters={
            <div data-tour={comTour ? 'plano-preco-individual-medida' : undefined}>
              <SegmentedControl<Medida>
                value={medida}
                onChange={setMedida}
                ariaLabel="Medida da tabela"
                options={MEDIDAS.map((m) => ({
                  value: m.value,
                  label: estreito && !compacto ? m.curto : m.label,
                }))}
              />
            </div>
          }
          columnVisibilityToggle
          fullscreenToggle={!compacto}
          pageSize={500}
          actions={acoes}
          onRefresh={onAtualizar}
          refreshing={carregando}
          onExport={exportar}
          calculadora={{
            rotulo: 'Plano Individual',
            contexto: `${consulta.de}|${consulta.ate}|${medida}`,
            linhaNoIntervalo: (l) => l.tipo === 'item' || !l.aberta,
          }}
          renderCard={(l, card) =>
            l.tipo === 'categoria' ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground">{l.categoria.nome}</div>
                  <div className="text-xs text-muted-foreground">
                    {quantosItens(l.categoria.itens.length)} ·{' '}
                    <span className="tabular-nums">
                      {formatMoedaInteira(totalDaCategoria(l.categoria, 'periodo'))} no período
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  className="h-11 shrink-0 px-3"
                  aria-expanded={l.aberta}
                  onClick={(e) => {
                    e.stopPropagation()
                    alternar(l.categoria.num)
                  }}
                >
                  {l.aberta ? 'Fechar' : 'Abrir'}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-foreground">{l.item.descricao}</span>
                  {card.columnVisible('marca') && <SeloMarca marca={l.item.marca} />}
                </div>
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
                        <dd className={cn('text-right', m === 'periodo' && 'font-semibold')}>
                          <Valor
                            v={valorDe(m === 'periodo' ? l.item.periodo : l.item.meses[m], medida)}
                            medida={medida}
                            item={l.item}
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
              icon={Tags}
              title="Sem plano de preço no período"
              description={`Não há preços no DW de ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período e pesquise de novo.`}
            />
          }
        />
      </div>
    </div>
  )
}
