import { useMemo, useState } from 'react'
import {
  ChartColumn,
  Equal,
  Network,
  Store,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Trophy,
} from 'lucide-react'
import { Button, DataReport, EmptyState, SearchableSelect, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarTabelaComparativa } from '../exportar'
import {
  EXPORTAR_SO_ICONE,
  formatMeses,
  formatMoeda,
  formatPeriodo,
  formatUnidade,
} from '../helpers'
import {
  extremoDoItem,
  linhaComparativa,
  mediaDasEscolhidas,
  type ExtremoDaTabela,
} from '../tabela-comparativa'
import type { Consulta, ItemDaTabela, LinhaComparativa, TabelaComparativaResposta } from '../types'
import { useCabemTotais } from '../hooks/use-medidas-tela'
import { useTelaGrande } from '../hooks/use-tela-grande'
import { BarraIndicadores, type Indicador } from './BarraIndicadores'
import { Dica } from './Dica'
import { MesAMes, Percentual, Preco, PrecoAtual } from './PecasTabelaComparativa'
import { Recolhivel } from './Recolhivel'
import { TabelaComparativaGeral } from './TabelaComparativaGeral'

// Tabela Comparativa — proposta B de docs/artefatos/tabela-comparativa-propostas.html
// (usuário, 01/12/2026), docs/conceito.md §19. O campo do item, na barra da tabela, abre em
// GERAL: a árvore loja → itens (TabelaComparativaGeral), cada item com o preço atual (último mês
// com compra, TC2), o minigráfico do mês a mês, o médio, o mínimo e a variação no período;
// indicadores: melhor e pior preço entre todos os itens (com o item), itens de loja que subiram
// e que caíram (clique filtra), lojas e itens. Com um ITEM, cada linha é uma loja, com o
// vs. média da rede (TC3); indicadores: melhor e pior (loja e mês), média da rede, média das
// escolhidas e lojas com compra. A barra de indicadores (padrão 3, cópia) recolhe pelo botão
// Totais e pela regra das 5 linhas (padrão 10), aberta sozinha só em monitor grande.

/** O valor do seletor para “todos os itens”. */
const GERAL = '__geral'

const chaveDoItem = (i: { indice: string; descricao: string }) => `${i.indice}|${i.descricao}`

const NOME_DO_FILTRO: Record<string, string> = {
  subiram: 'itens que subiram',
  caíram: 'itens que caíram',
}

const textoDoExtremo = (e: ExtremoDaTabela | null) =>
  e ? `${e.loja} · ${formatMeses(e.meses)}` : ''

interface Props {
  consulta: Consulta
  dados: TabelaComparativaResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  estreito: boolean
  comTour: boolean
}

export function AbaTabelaComparativa({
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
  const [escolhido, setEscolhido] = useState<string>(GERAL)
  const [filtro, setFiltro] = useState<string | null>(null)
  const item = useMemo<ItemDaTabela | null>(
    () => (escolhido === GERAL ? null : (itens.find((i) => chaveDoItem(i) === escolhido) ?? null)),
    [itens, escolhido]
  )
  const geral = item === null

  // Geral: uma linha por loja e item — as lojas pelo número, os itens na ordem do plano.
  const todasAsLinhas = useMemo<LinhaComparativa[]>(() => {
    const porLoja = new Map<string, LinhaComparativa[]>()
    for (const i of itens)
      for (const l of i.lojas) {
        const linha = linhaComparativa(i, l, meses)
        if (!linha) continue
        const lista = porLoja.get(l.loja) ?? []
        lista.push(linha)
        porLoja.set(l.loja, lista)
      }
    const numero = (loja: string) => Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Infinity)
    return [...porLoja.entries()]
      .sort(([a], [b]) => numero(a) - numero(b) || a.localeCompare(b, 'pt-BR'))
      .flatMap(([, ls]) => ls)
  }, [itens, meses])
  const subiram = useMemo(() => todasAsLinhas.filter((l) => (l.variacao ?? 0) > 0), [todasAsLinhas])
  const cairam = useMemo(() => todasAsLinhas.filter((l) => (l.variacao ?? 0) < 0), [todasAsLinhas])
  const linhasGerais = filtro === 'subiram' ? subiram : filtro === 'caíram' ? cairam : todasAsLinhas

  const linhasDoItem = useMemo<LinhaComparativa[]>(
    () =>
      item
        ? item.lojas.flatMap((l) => {
            const linha = linhaComparativa(item, l, meses)
            return linha ? [linha] : []
          })
        : [],
    [item, meses]
  )
  const un = item ? formatUnidade(item.medida) : ''
  const porUn = un ? `/${un}` : ''

  // Geral: o menor e o maior preço entre TODOS os itens (cada um na unidade do seu item).
  const extremosGerais = useMemo(() => {
    let melhor: { i: ItemDaTabela; e: ExtremoDaTabela } | null = null
    let pior: { i: ItemDaTabela; e: ExtremoDaTabela } | null = null
    for (const i of itens) {
      const m = extremoDoItem(i, meses, 'melhor')
      const p = extremoDoItem(i, meses, 'pior')
      if (m && (!melhor || m.preco < melhor.e.preco)) melhor = { i, e: m }
      if (p && (!pior || p.preco > pior.e.preco)) pior = { i, e: p }
    }
    return { melhor, pior }
  }, [itens, meses])
  const indicadorGeral = (tipo: 'melhor' | 'pior'): Indicador => {
    const a = extremosGerais[tipo]
    const unA = a ? formatUnidade(a.i.medida) : ''
    return {
      id: tipo,
      rotulo: a ? `${tipo} · ${a.i.descricao} · ${a.e.loja}` : tipo,
      dica: a
        ? `O ${tipo === 'melhor' ? 'menor' : 'maior'} preço pago entre todos os itens no período: ${a.i.descricao}, em ${a.e.loja}, ${formatMeses(a.e.meses)}. Cada item tem a sua unidade.`
        : 'Sem compras no período.',
      icone: tipo === 'melhor' ? Trophy : TriangleAlert,
      tom: tipo === 'melhor' ? 'success' : 'warning',
      valor: a ? `${formatMoeda(a.e.preco)}${unA ? `/${unA}` : ''}` : '—',
    }
  }
  const nLojas = useMemo(() => new Set(todasAsLinhas.map((l) => l.loja)).size, [todasAsLinhas])

  const melhor = useMemo(() => (item ? extremoDoItem(item, meses, 'melhor') : null), [item, meses])
  const pior = useMemo(() => (item ? extremoDoItem(item, meses, 'pior') : null), [item, meses])
  const mediaEscolhidas = useMemo(() => (item ? mediaDasEscolhidas(item) : null), [item])

  const indicadores: Indicador[] = geral
    ? [
        indicadorGeral('melhor'),
        indicadorGeral('pior'),
        {
          id: 'subiram',
          rotulo: 'subiram de preço',
          dica: 'Itens, somando todas as lojas, com o preço do último mês com compra maior que o do primeiro',
          icone: TrendingUp,
          tom: subiram.length > 0 ? 'warning' : 'neutro',
          valor: subiram.length.toLocaleString('pt-BR'),
          filtra: true,
          zerado: subiram.length === 0,
        },
        {
          id: 'caíram',
          rotulo: 'caíram de preço',
          dica: 'Itens, somando todas as lojas, com o preço do último mês com compra menor que o do primeiro',
          icone: TrendingDown,
          tom: cairam.length > 0 ? 'success' : 'neutro',
          valor: cairam.length.toLocaleString('pt-BR'),
          filtra: true,
          zerado: cairam.length === 0,
        },
        {
          id: 'lojas',
          rotulo: 'lojas · itens',
          dica: `Quantas das operações escolhidas compraram no período e quantos itens do plano foram comprados: ${todasAsLinhas.length.toLocaleString('pt-BR')} itens de loja na tabela.`,
          icone: Store,
          tom: 'info',
          valor: `${nLojas.toLocaleString('pt-BR')} · ${itens.length.toLocaleString('pt-BR')}`,
        },
      ]
    : [
        {
          id: 'melhor',
          rotulo: `melhor · ${textoDoExtremo(melhor)}`,
          dica: 'O menor preço pago pelo item no período, entre as operações escolhidas, com a loja e o mês.',
          icone: Trophy,
          tom: 'success',
          valor: melhor ? `${formatMoeda(melhor.preco)}${porUn}` : '—',
        },
        {
          id: 'pior',
          rotulo: `pior · ${textoDoExtremo(pior)}`,
          dica: 'O maior preço pago pelo item no período, entre as operações escolhidas, com a loja e o mês.',
          icone: TriangleAlert,
          tom: 'warning',
          valor: pior ? `${formatMoeda(pior.preco)}${porUn}` : '—',
        },
        {
          id: 'rede',
          rotulo: 'preço médio da rede',
          dica: 'A média de todos os preços pagos pelo item no período, em todas as lojas da rede (não muda com as operações escolhidas). É a base da coluna “Vs. média da rede”.',
          icone: Network,
          tom: 'info',
          valor: item?.mediaRede ? `${formatMoeda(item.mediaRede)}${porUn}` : '—',
        },
        {
          id: 'escolhidas',
          rotulo: 'preço médio das escolhidas',
          dica: 'A média dos preços pagos pelo item no período, só nas operações escolhidas.',
          icone: Equal,
          tom: 'neutro',
          valor: mediaEscolhidas !== null ? `${formatMoeda(mediaEscolhidas)}${porUn}` : '—',
        },
        {
          id: 'lojas',
          rotulo: 'lojas compraram',
          dica: 'Quantas das operações escolhidas compraram o item no período.',
          icone: Store,
          tom: 'neutro',
          valor: linhasDoItem.length.toLocaleString('pt-BR'),
        },
      ]

  const opcoes = useMemo(
    () => [
      {
        value: GERAL,
        label: 'Geral (todos os itens)',
        description: `${itens.length.toLocaleString('pt-BR')} itens · cada loja com os seus itens`,
      },
      ...itens.map((i) => ({
        value: chaveDoItem(i),
        label: i.descricao,
        description: `${i.categoriaNome} · ${i.lojas.length} ${i.lojas.length === 1 ? 'loja' : 'lojas'}${formatUnidade(i.medida) ? ` · ${formatUnidade(i.medida)}` : ''}`,
      })),
    ],
    [itens]
  )

  const colunas = useMemo<ColumnDef<LinhaComparativa, unknown>[]>(
    () => [
      {
        id: 'loja',
        header: 'Loja',
        accessorKey: 'loja',
        size: 240,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => <span className="block truncate">{row.original.loja}</span>,
      },
      {
        id: 'atual',
        header: 'Preço atual',
        accessorKey: 'atual',
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }) => <PrecoAtual l={row.original} />,
      },
      {
        id: 'mesAMes',
        header: 'Mês a mês',
        accessorKey: 'meses',
        enableSorting: false,
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) => <MesAMes l={row.original} />,
      },
      {
        id: 'medio',
        header: 'Médio',
        accessorKey: 'medio',
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }) => (
          <span className="block text-right">
            <Preco v={row.original.medio} medida={row.original.medida} />
          </span>
        ),
      },
      {
        id: 'minimo',
        header: 'Mínimo',
        accessorKey: 'minimo',
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }) => (
          <span className="block text-right">
            <Preco v={row.original.minimo} medida={row.original.medida} />
          </span>
        ),
      },
      {
        id: 'variacao',
        header: 'Var.',
        accessorKey: 'variacao',
        meta: { mobile: 'detail', calculadora: 'percentual' },
        cell: ({ row }) => (
          <span className="block text-right">
            <Percentual v={row.original.variacao} />
          </span>
        ),
      },
      {
        id: 'vsRede',
        header: 'Vs. média da rede',
        accessorKey: 'vsRede',
        meta: { mobile: 'detail', calculadora: 'percentual' },
        cell: ({ row }) => (
          <span className="block text-right">
            <Percentual v={row.original.vsRede} forte />
          </span>
        ),
      },
    ],
    []
  )

  const exportarItem = async (visiveis: LinhaComparativa[]) => {
    if (!item || visiveis.length === 0) {
      toast.error('Nada para exportar.')
      return
    }
    try {
      await exportarTabelaComparativa(
        visiveis,
        meses,
        { titulo: item.descricao, total: linhasDoItem.length },
        consulta
      )
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel da tabela comparativa:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  // Indicadores: em monitor grande, abrem e fecham sozinhos pela regra das 5 linhas (padrão
  // 10); no notebook, no tablet e no celular começam fechados (botão Totais). Depois do botão,
  // vale a escolha.
  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const [painel, setPainel] = useState<HTMLDivElement | null>(null)
  const cabemTotais = useCabemTotais(area, painel)
  const [totaisEscolhidos, setTotaisEscolhidos] = useState<boolean | null>(null)
  const grande = useTelaGrande()
  const totaisAbertos = totaisEscolhidos ?? (grande && !compacto && !estreito && cabemTotais)

  if (!carregando && itens.length === 0)
    return (
      <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
        <EmptyState
          icon={Store}
          title="Sem compras no período"
          description={`As operações escolhidas não têm preço em ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período ou outras operações e pesquise de novo.`}
        />
      </div>
    )

  const acoes = (
    <Dica content={totaisAbertos ? 'Ocultar os indicadores' : 'Mostrar os indicadores'}>
      <Button
        variant={totaisAbertos ? 'default' : 'outline'}
        className={cn('px-2.5 [@media(hover:none)]:px-4', compacto && 'h-11')}
        aria-label="Totais"
        aria-pressed={totaisAbertos}
        disabled={itens.length === 0}
        onClick={() => setTotaisEscolhidos(!totaisAbertos)}
      >
        <ChartColumn className="h-4 w-4" />
        <span className="hidden [@media(hover:none)]:inline">Totais</span>
      </Button>
    </Dica>
  )
  const seletor = (
    <div
      className={cn(compacto ? 'w-full' : 'w-56')}
      data-tour={comTour ? 'plano-preco-tabela-item' : undefined}
    >
      <SearchableSelect<string>
        options={opcoes}
        value={item ? chaveDoItem(item) : GERAL}
        onChange={(v) => {
          setEscolhido(v)
          setFiltro(null)
        }}
        placeholder="Escolha o item"
        searchPlaceholder="Buscar item…"
        disabled={itens.length === 0}
        triggerProps={{ 'aria-label': 'Item' }}
      />
    </div>
  )

  return (
    <div ref={setArea} className={cn('flex flex-col gap-3', !compacto && 'min-h-0 flex-1')}>
      <Recolhivel className="shrink-0" visivel={totaisAbertos}>
        <div ref={setPainel} data-tour={comTour ? 'plano-preco-tabela-totais' : undefined}>
          <BarraIndicadores
            itens={indicadores}
            rotulo="Preços na tabela comparativa"
            filtro={filtro}
            onFiltroChange={setFiltro}
            carregando={carregando || itens.length === 0}
            // Melhor e pior trazem item, loja e mês no rótulo: mais largura para eles.
            className={
              geral
                ? '[&_[role=group]]:@5xl:grid-cols-[1.6fr_1.6fr_0.9fr_0.9fr_0.8fr]'
                : '[&_[role=group]]:@5xl:grid-cols-[1.4fr_1.4fr_1fr_1fr_0.8fr]'
            }
          />
        </div>
      </Recolhivel>
      {geral ? (
        <TabelaComparativaGeral
          consulta={consulta}
          meses={meses}
          linhas={linhasGerais}
          total={todasAsLinhas.length}
          filtro={filtro ? NOME_DO_FILTRO[filtro] : undefined}
          carregando={carregando}
          onAtualizar={onAtualizar}
          compacto={compacto}
          preencher={!compacto}
          seletor={seletor}
          acoes={acoes}
          comTour={comTour}
        />
      ) : (
        <div
          className={cn('min-w-0', EXPORTAR_SO_ICONE, !compacto ? 'min-h-0 flex-1' : 'shrink-0')}
          data-tour={comTour ? 'plano-preco-tabela-comparativa' : undefined}
        >
          <DataReport<LinhaComparativa>
            key={chaveDoItem(item)}
            fillHeight={!compacto}
            title="Lojas"
            loading={carregando}
            data={linhasDoItem}
            columns={colunas}
            getRowId={(l) => l.loja}
            countNoun="lojas"
            globalSearch={compacto}
            searchPlaceholder="Buscar loja…"
            fullscreenToggle={false}
            pageSize={200}
            actions={acoes}
            onRefresh={onAtualizar}
            refreshing={carregando}
            onExport={exportarItem}
            filters={seletor}
            calculadora={{
              rotulo: `Tabela comparativa · ${item.descricao}`,
              contexto: `${consulta.de}|${consulta.ate}|${chaveDoItem(item)}`,
            }}
            renderCard={(l, card) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium text-foreground">{l.loja}</span>
                  {card.columnVisible('atual') && <PrecoAtual l={l} />}
                </div>
                {card.columnVisible('mesAMes') && <MesAMes l={l} />}
                <dl className="grid grid-cols-1 gap-y-1 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Médio · mínimo</dt>
                    <dd className="text-right tabular-nums">
                      {formatMoeda(l.medio)} · {formatMoeda(l.minimo)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Var. · vs. média da rede</dt>
                    <dd className="text-right">
                      <Percentual v={l.variacao} /> · <Percentual v={l.vsRede} forte />
                    </dd>
                  </div>
                </dl>
              </div>
            )}
            emptyState={
              <EmptyState
                icon={Store}
                title="Nenhuma loja"
                description="Nenhuma loja comprou este item no período."
              />
            }
          />
        </div>
      )}
    </div>
  )
}
