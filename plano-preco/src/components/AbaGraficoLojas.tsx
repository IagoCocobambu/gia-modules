import { useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  ChartColumn,
  CircleAlert,
  Equal,
  Package,
  Store,
  TriangleAlert,
  Trophy,
} from 'lucide-react'
import {
  Badge,
  Button,
  DataReport,
  EmptyState,
  SearchableSelect,
  toast,
  type ColumnDef,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarGraficoLojas } from '../exportar'
import {
  EXPORTAR_SO_ICONE,
  formatMeses,
  formatMoeda,
  formatPeriodo,
  formatUnidade,
} from '../helpers'
import type {
  Consulta,
  Extremo,
  GraficoLojasResposta,
  ItemDoGrafico,
  ItemNaLoja,
  PrecoNaLoja,
} from '../types'
import { useCabemTotais } from '../hooks/use-medidas-tela'
import { useTelaGrande } from '../hooks/use-tela-grande'
import { BarraIndicadores, type Indicador } from './BarraIndicadores'
import { Dica } from './Dica'
import { Recolhivel } from './Recolhivel'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { TabelaGeralLojas } from './TabelaGeralLojas'

// Gráfico Comparativo (Lojas) — proposta B de docs/artefatos/grafico-lojas-propostas.html
// (usuário, 01/12/2026), docs/conceito.md §17. POR ITEM (GL1): escolhe-se o item na barra da tabela; no alto, a
// barra de indicadores (padrão 3, cópia; recolhível pelo botão Totais e pela regra das 5
// linhas — padrão 10) com a melhor e a pior loja (mês; marca na dica), a
// média das lojas, a faixa ±40% dela e quantas lojas ficam fora (clique = só elas na
// tabela). Embaixo, lado a lado: o ranking das lojas pelo preço médio pago, com a régua na
// média (BarrasRanking, cópia do dashboard-contas — o SDK não tem gráfico), e o DataReport
// das lojas com o selo “fora da faixa”. Com a área estreita, um embaixo do outro, e a aba
// rola inteira.
// O seletor abre em “Geral” (todos os itens — GL5, pedido do usuário, 01/12/2026): sem o
// gráfico (misturaria unidades), a árvore loja → itens (TabelaGeralLojas) na largura toda,
// com indicadores próprios (melhor e pior preço entre todos os itens, lojas, itens e quantos
// itens de loja ficam fora da faixa do próprio item).

/** O valor do seletor para “todos os itens”. */
const GERAL = '__geral'

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

/** A faixa: ±40% da média das lojas (os cartões do painel). */
const FAIXA = 0.4

const chaveDoItem = (i: { indice: string; descricao: string }) => `${i.indice}|${i.descricao}`

function foraDaFaixa(l: PrecoNaLoja, media: number): 'acima' | 'abaixo' | null {
  if (media <= 0) return null
  if (l.medio > media * (1 + FAIXA)) return 'acima'
  if (l.medio < media * (1 - FAIXA)) return 'abaixo'
  return null
}

function textoDoExtremo(e: Extremo | null): string {
  if (!e) return ''
  return `${e.loja} · ${formatMeses(e.meses)}`
}

function marcasDoExtremo(e: Extremo | null): string {
  if (!e) return ''
  return e.marcas.length > 0 ? `Marca: ${e.marcas.join(', ')}.` : 'Marca não informada.'
}

interface Props {
  consulta: Consulta
  dados: GraficoLojasResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** Área estreita: o ranking e a tabela, um embaixo do outro. */
  estreito: boolean
  comTour: boolean
}

export function AbaGraficoLojas({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  estreito,
  comTour,
}: Props) {
  const itens = useMemo(() => dados?.itens ?? [], [dados])
  // Abre em Geral; escolhido um item que não está na pesquisa, também Geral.
  const [escolhido, setEscolhido] = useState<string>(GERAL)
  const [filtro, setFiltro] = useState<string | null>(null)
  const item = useMemo(
    () => (escolhido === GERAL ? null : (itens.find((i) => chaveDoItem(i) === escolhido) ?? null)),
    [itens, escolhido]
  )
  const geral = item === null

  // Modo Geral: uma linha por loja e item, as lojas pelo número e os itens na ordem do plano.
  const todasAsLinhas = useMemo<ItemNaLoja[]>(() => {
    const out: ItemNaLoja[] = []
    for (const i of itens)
      for (const l of i.lojas) {
        const f = foraDaFaixa(l, i.media)
        out.push({
          categoria: l.loja,
          categoriaNome: l.loja,
          indice: i.indice,
          descricao: i.descricao,
          conta: i.categoriaNome,
          medida: i.medida,
          medio: l.medio,
          minimo: l.minimo,
          maximo: l.maximo,
          meses: l.meses,
          media: i.media,
          vsMedia: i.media > 0 ? l.medio / i.media - 1 : null,
          fora: f,
        })
      }
    const ordemDoItem = new Map(itens.map((i, k) => [chaveDoItem(i), k]))
    return out.sort(
      (a, b) =>
        numeroDaLoja(a.categoria) - numeroDaLoja(b.categoria) ||
        a.categoria.localeCompare(b.categoria, 'pt-BR') ||
        (ordemDoItem.get(chaveDoItem(a)) ?? 0) - (ordemDoItem.get(chaveDoItem(b)) ?? 0)
    )
  }, [itens])
  const foraGeral = useMemo(() => todasAsLinhas.filter((l) => l.fora), [todasAsLinhas])
  const linhasGerais = filtro === 'fora' ? foraGeral : todasAsLinhas
  const un = item ? formatUnidade(item.medida) : ''
  const porUn = un ? `/${un}` : ''
  const media = item?.media ?? 0
  const fora = useMemo(
    () => (item ? item.lojas.filter((l) => foraDaFaixa(l, item.media) !== null) : []),
    [item]
  )
  const linhas = useMemo(
    () => (!item ? [] : filtro === 'fora' ? fora : [...item.lojas]),
    [item, filtro, fora]
  )

  // Geral: o menor e o maior preço entre TODOS os itens (cada um na unidade do seu item).
  const extremoGeral = (tipo: 'melhor' | 'pior') => {
    let achado: { i: ItemDoGrafico; e: Extremo } | null = null
    for (const i of itens) {
      const e = i[tipo]
      if (!e) continue
      if (!achado || (tipo === 'melhor' ? e.preco < achado.e.preco : e.preco > achado.e.preco))
        achado = { i, e }
    }
    return achado
  }
  const indicadorGeral = (tipo: 'melhor' | 'pior'): Indicador => {
    const a = extremoGeral(tipo)
    const unA = a ? formatUnidade(a.i.medida) : ''
    return {
      id: tipo,
      rotulo: a ? `${tipo} · ${a.i.descricao} · ${a.e.loja}` : tipo,
      dica: a
        ? `O ${tipo === 'melhor' ? 'menor' : 'maior'} preço pago entre todos os itens no período: ${a.i.descricao}, em ${a.e.loja}, ${formatMeses(a.e.meses)}. ${marcasDoExtremo(a.e)}`
        : 'Sem compras no período.',
      icone: tipo === 'melhor' ? Trophy : TriangleAlert,
      tom: tipo === 'melhor' ? 'success' : 'warning',
      valor: a ? `${formatMoeda(a.e.preco)}${unA ? `/${unA}` : ''}` : '—',
    }
  }
  const nLojas = useMemo(() => new Set(todasAsLinhas.map((l) => l.categoria)).size, [todasAsLinhas])
  const indicadoresGerais: Indicador[] = [
    indicadorGeral('melhor'),
    indicadorGeral('pior'),
    {
      id: 'lojas',
      rotulo: 'lojas compraram',
      dica: 'Quantas das operações escolhidas compraram algum item no período.',
      icone: Store,
      tom: 'info',
      valor: nLojas.toLocaleString('pt-BR'),
    },
    {
      id: 'itens',
      rotulo: 'itens comprados',
      dica: 'Quantos itens do plano foram comprados no período, nas operações escolhidas.',
      icone: Package,
      tom: 'neutro',
      valor: itens.length.toLocaleString('pt-BR'),
    },
    {
      id: 'fora',
      rotulo: 'fora da faixa',
      dica: 'Quantos itens, somando todas as lojas, têm o preço médio da loja fora da faixa ±40% da média das lojas no mesmo item. Clique para ver na tabela só eles.',
      icone: CircleAlert,
      tom: foraGeral.length > 0 ? 'warning' : 'neutro',
      valor: foraGeral.length.toLocaleString('pt-BR'),
      filtra: true,
      zerado: foraGeral.length === 0,
    },
  ]

  const indicadores: Indicador[] = geral
    ? indicadoresGerais
    : item
      ? [
          {
            id: 'melhor',
            rotulo: `melhor · ${textoDoExtremo(item.melhor)}`,
            dica: `O menor preço pago pelo item no período, entre as operações escolhidas, com a loja e o mês. ${marcasDoExtremo(item.melhor)}`,
            icone: Trophy,
            tom: 'success',
            valor: item.melhor ? `${formatMoeda(item.melhor.preco)}${porUn}` : '—',
          },
          {
            id: 'pior',
            rotulo: `pior · ${textoDoExtremo(item.pior)}`,
            dica: `O maior preço pago pelo item no período, com a loja e o mês. ${marcasDoExtremo(item.pior)}`,
            icone: TriangleAlert,
            tom: 'warning',
            valor: item.pior ? `${formatMoeda(item.pior.preco)}${porUn}` : '—',
          },
          {
            id: 'media',
            rotulo: 'média das lojas',
            dica: 'A média de todos os preços pagos pelo item no período (sem os meses sem compra), nas operações escolhidas. É a régua tracejada do gráfico.',
            icone: Equal,
            tom: 'info',
            valor: `${formatMoeda(media)}${porUn}`,
          },
          {
            id: 'faixa',
            rotulo: 'faixa ±40% da média',
            dica: 'De 40% abaixo a 40% acima da média das lojas. A loja com preço médio fora dela merece conferência.',
            icone: ArrowLeftRight,
            tom: 'neutro',
            valor: `${formatMoeda(media * (1 - FAIXA))} a ${formatMoeda(media * (1 + FAIXA))}`,
          },
          {
            id: 'fora',
            rotulo: 'fora da faixa',
            dica: 'Lojas com o preço médio fora da faixa ±40%. Clique para ver na tabela só elas.',
            icone: CircleAlert,
            tom: fora.length > 0 ? 'warning' : 'neutro',
            valor: `${fora.length.toLocaleString('pt-BR')} ${fora.length === 1 ? 'loja' : 'lojas'}`,
            filtra: true,
            zerado: fora.length === 0,
          },
        ]
      : []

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

  const barras = useMemo<ItemRanking[]>(
    () =>
      (item?.lojas ?? []).map((l) => ({
        chave: l.loja,
        rotulo: l.loja,
        valor: l.medio,
        valorFormatado: formatMoeda(l.medio),
        detalhe: `mín. ${formatMoeda(l.minimo)} · máx. ${formatMoeda(l.maximo)} · ${l.meses} ${l.meses === 1 ? 'mês' : 'meses'}`,
      })),
    [item]
  )

  const colunas = useMemo<ColumnDef<PrecoNaLoja, unknown>[]>(
    () => [
      {
        id: 'loja',
        header: 'Loja',
        accessorKey: 'loja',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => {
          const f = foraDaFaixa(row.original, media)
          return (
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate">{row.original.loja}</span>
              {f && (
                <Badge variant="warning" className="shrink-0 whitespace-nowrap">
                  {f === 'acima' ? 'acima da faixa' : 'abaixo da faixa'}
                </Badge>
              )}
            </span>
          )
        },
      },
      {
        id: 'medio',
        header: 'Preço médio',
        accessorKey: 'medio',
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ getValue }) => (
          <span className="block whitespace-nowrap text-right font-semibold tabular-nums">
            {formatMoeda(getValue() as number)}
          </span>
        ),
      },
      {
        id: 'minimo',
        header: 'Mínimo',
        accessorKey: 'minimo',
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ getValue }) => (
          <span className="block whitespace-nowrap text-right tabular-nums">
            {formatMoeda(getValue() as number)}
          </span>
        ),
      },
      {
        id: 'maximo',
        header: 'Máximo',
        accessorKey: 'maximo',
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ getValue }) => (
          <span className="block whitespace-nowrap text-right tabular-nums">
            {formatMoeda(getValue() as number)}
          </span>
        ),
      },
      {
        id: 'meses',
        header: 'Meses',
        accessorKey: 'meses',
        meta: { mobile: 'detail', calculadora: 'numero' },
        cell: ({ getValue }) => (
          <span className="block text-right tabular-nums">{getValue() as number}</span>
        ),
      },
    ],
    [media]
  )

  const exportar = async (visiveis: PrecoNaLoja[]) => {
    if (!item || visiveis.length === 0) {
      toast.error('Nada para exportar.')
      return
    }
    try {
      await exportarGraficoLojas(item, visiveis, consulta)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel do comparativo entre lojas:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  // Barra de indicadores: em monitor grande, abre e fecha sozinha pela regra das 5 linhas da
  // tabela (padrão 10); no notebook, no tablet e no celular começa fechada e o usuário abre
  // pelo botão Totais (pedido do usuário, 01/12/2026). Depois do botão, vale a escolha.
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

  const lado = !compacto && !estreito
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
        {/* Só o ícone com mouse (a barra cabe numa linha); o rótulo no toque. */}
        <span className="hidden [@media(hover:none)]:inline">Totais</span>
      </Button>
    </Dica>
  )
  const seletor = (
    <div
      className={cn(compacto ? 'w-full' : 'w-56')}
      data-tour={comTour ? 'plano-preco-grafico-item' : undefined}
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
  const ranking = (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3',
        lado && 'min-h-0 overflow-y-auto'
      )}
      aria-label="Preço médio por loja"
      data-tour={comTour ? 'plano-preco-grafico-lojas' : undefined}
    >
      <div>
        <h2 className="text-sm font-semibold text-foreground">Preço médio por loja</h2>
        <p className="text-xs text-muted-foreground">
          {item
            ? `${item.descricao} · ${item.categoriaNome} · ${item.lojas.length.toLocaleString('pt-BR')} ${item.lojas.length === 1 ? 'loja comprou' : 'lojas compraram'}. `
            : ''}
          Da loja que pagou mais caro para a mais barata{un ? `, em R$ por ${un}` : ''}. A linha
          tracejada é a média das lojas.
        </p>
      </div>
      {carregando && !item ? (
        <div className="h-40 animate-pulse rounded-md bg-muted" />
      ) : (
        <BarrasRanking
          itens={barras}
          referencia={media}
          referenciaFormatada={formatMoeda(media)}
          rotuloReferencia="média das lojas"
          substantivoPlural="lojas"
          porPagina={lado ? 15 : 8}
        />
      )}
    </section>
  )

  const tabela = (
    <div className={cn('min-w-0', EXPORTAR_SO_ICONE, lado ? 'min-h-0 flex-1' : 'shrink-0')}>
      <DataReport<PrecoNaLoja>
        key={item ? chaveDoItem(item) : 'sem-item'}
        fillHeight={lado}
        title="Lojas"
        loading={carregando}
        data={linhas}
        columns={colunas}
        getRowId={(l) => l.loja}
        countNoun="lojas"
        globalSearch={compacto}
        searchPlaceholder="Buscar loja…"
        // Sem os botões de colunas e de tela cheia: a tabela tem 5 colunas e, com o gráfico
        // ao lado, a barra (com o item) não cabia numa linha.
        fullscreenToggle={false}
        pageSize={200}
        actions={acoes}
        onRefresh={onAtualizar}
        refreshing={carregando}
        onExport={exportar}
        // O item escolhido fica na barra da tabela (pedido do usuário, 01/12/2026).
        filters={seletor}
        calculadora={{
          rotulo: item ? `Lojas · ${item.descricao}` : 'Lojas',
          contexto: `${consulta.de}|${consulta.ate}|${item ? chaveDoItem(item) : ''}`,
        }}
        emptyState={
          <EmptyState
            icon={Store}
            title="Nenhuma loja"
            description="Nenhuma loja comprou este item no período."
          />
        }
      />
    </div>
  )

  // Com a área estreita, o ranking e a tabela ficam um embaixo do outro e a aba rola
  // inteira (dividir a altura deixava a tabela sem linha nenhuma a 1024 px).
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
        {/* Medido pelo useCabemTotais: a altura natural da seção, mesmo fechada. */}
        <div ref={setPainel} data-tour={comTour ? 'plano-preco-grafico-totais' : undefined}>
          <BarraIndicadores
            itens={indicadores}
            rotulo="Preço do item nas lojas"
            filtro={filtro}
            onFiltroChange={setFiltro}
            carregando={carregando || itens.length === 0}
            // Melhor e pior trazem loja e mês no rótulo: mais largura para eles.
            className={
              geral
                ? '[&_[role=group]]:@5xl:grid-cols-[1.7fr_1.7fr_0.75fr_0.75fr_0.9fr]'
                : '[&_[role=group]]:@5xl:grid-cols-[1.35fr_1.35fr_1fr_1.15fr_0.8fr]'
            }
          />
        </div>
      </Recolhivel>
      {geral ? (
        <TabelaGeralLojas
          consulta={consulta}
          linhas={linhasGerais}
          total={todasAsLinhas.length}
          carregando={carregando}
          onAtualizar={onAtualizar}
          compacto={compacto}
          preencher={lado}
          seletor={seletor}
          acoes={acoes}
          comTour={comTour}
        />
      ) : lado ? (
        // A tabela com pelo menos 50rem: abaixo de 48rem o DataReport vira cartões. Abaixo de
        // 58rem o Exportar fica só com o ícone (EXPORTAR_SO_ICONE), e a barra cabe numa linha.
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(50rem,1.3fr)] gap-3">
          {ranking}
          {tabela}
        </div>
      ) : (
        <>
          {ranking}
          {tabela}
        </>
      )}
    </div>
  )
}
