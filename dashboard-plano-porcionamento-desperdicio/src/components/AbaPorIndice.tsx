import { useCallback, useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Info,
  ListOrdered,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
} from 'lucide-react'
import {
  Button,
  DataReport,
  EmptyState,
  Modal,
  MultiSelect,
  TelaCheia,
  toast,
  type ColumnDef,
  type MultiSelectOption,
  type SegmentedControlOption,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useComparativos } from '../api/dashboard-plano-porcionamento-desperdicio'
import {
  baseDaComparacao,
  colunasDaComparacao,
  MINIMO_DO_VOLUME,
  moedaCompacta,
  type ColunasPor,
} from '../comparativos'
import { exportarAba } from '../exportar'
import { fmtPontos, TRACO } from '../formato'
import { formatMoeda, formatPct, kgCurto, NOME_PLANO, nomeDaLoja, textoDoPeriodo } from '../helpers'
import { ALTURA_NO_CELULAR, PREENCHE } from '../hooks/use-altura-minima'
import { useComHover } from '../hooks/use-com-hover'
import { useJanelaDeColunas } from '../hooks/use-janela-de-colunas'
import { useTamanho } from '../hooks/use-tamanho'
import { recortar, somaDeLarguras } from '../janela-de-colunas'
import {
  extremosDaColuna,
  foraDaFaixa,
  indicesDoPlano,
  linhasPorIndice,
  mediasDasLinhas,
  ordenarPorValor,
  reguaDaColuna,
  sentidoDosPiores,
  tomDoDelta,
  valorDaCelula,
  type IndiceDaAba,
  type LinhaPorIndice,
  type MostrarPI,
  type SentidoDaOrdem,
  type Unidade,
} from '../por-indice'
import type { Consulta, LojaDoPlano, Plano } from '../types'
import { AlturaDoCorpoDoGrafico } from './graficos/contexto-grafico'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { BotaoDoExcel, type ExcelDoCartao } from './CartaoComExcel'
import { Dica } from './Dica'
import { DicaDaGrade } from './DicaDaGrade'
import { Escolha } from './Escolha'
import { MensagemErro } from './MensagemErro'
import { MolduraDaTabela } from './MolduraDaTabela'
import type { Coluna } from './TabelaPorConta'

// A aba Por índice (docs/conceito.md §13; proposta A de docs/artefatos/por-indice-propostas.html,
// escolha do usuário em 14/12/2026): o ranking das lojas escolhidas em cada índice, no modelo da
// aba Por índice do Dashboard de Manutenção (`dashboard-plano-manutencao/src/components/
// AbaPorIndice.tsx`, de onde veio o desenho). As contas estão em `src/por-indice.ts`; os dados
// são os da consulta dos Comparativos (o mesmo cache).
//
// ── DO MODELO, O QUE MUDA AQUI ──────────────────────────────────────────────
//
// • Os índices dependem do plano: sete no Porcionamento (aproveitamentos, rendimentos, preço
//   real e Kg liberado); no Desperdício, o R$ por mês no Total e em cada conta do plano.
// • Mostrar: o valor ou o Δ média. Verde o melhor e vermelho o pior de cada coluna; os índices
//   neutros (Secundário, Subproduto, Kg liberado) ficam sem cor.
// • A aba abre com os PIORES primeiro, e o primeiro clique num título também ordena pelos
//   piores daquele índice (decisão de 14/12/2026).
// • Pouco volume (PI5): no fim da ordem, sem cor, com a marca "pouco volume" no nome.
// • Cabeçalhos e valores à esquerda (padrão 21); dicas só com mouse (padrão 2), pela
//   `DicaDaGrade` nas células e pela `Dica` nos controles.

const LARGURA_DA_POSICAO = 44
const LARGURA_DA_UNIDADE = 220
const FIXAS = { left: ['posicao', 'unidade'] }
const LARGURA_DO_GRAFICO = 360
/** A partir desta largura da aba (px), tabela e gráfico lado a lado (como no modelo). */
const LARGURA_LADO_A_LADO = 768 + LARGURA_DO_GRAFICO + 8

const LARGURA: Record<Unidade, number> = { pct: 104, precoKg: 112, kg: 104, moedaMes: 112 }
const larguraDoIndice = (e: IndiceDaAba, mostrar: MostrarPI) =>
  LARGURA[e.unidade] + (mostrar === 'delta' ? 8 : 0)

function espacador(qual: 'antes' | 'depois', largura: number): ColumnDef<LinhaPorIndice, unknown> {
  return {
    id: `espaco-${qual}`,
    header: '',
    meta: { width: largura, calculadora: false },
    cell: () => null,
  }
}

/** O valor do "Ordenar por" do celular para a ordem da lista (nenhum índice). */
const ORDEM_DA_LISTA = '__lista'

/** A ordem da tabela: guarda o ID do índice, e não a posição da coluna (como no modelo). */
type Ordem = { chave: string; sentido: SentidoDaOrdem } | 'alfabetica'

interface OpcaoComDica<T> {
  value: T
  label: string
  dica?: string
}

const MOSTRAR: Record<Plano, OpcaoComDica<MostrarPI>[]> = {
  porcionamento: [
    { value: 'valor', label: 'Valor', dica: 'O % de cada índice, o preço real e o Kg liberado' },
    {
      value: 'delta',
      label: 'Δ média',
      dica: 'A distância até a média das linhas: em pontos percentuais nos %, em R$ no preço',
    },
  ],
  desperdicio: [
    { value: 'valor', label: 'R$/mês', dica: 'Quanto a linha jogou fora por mês' },
    {
      value: 'delta',
      label: 'Δ média',
      dica: 'A distância até a média das linhas, em R$ por mês',
    },
  ],
}

const NOME_DO_MOSTRAR: Record<MostrarPI, string> = {
  valor: 'o valor',
  delta: 'o Δ média',
}

const CONTA_DO_DELTA =
  'Δ média = valor da linha − média das linhas (nos %, em pontos percentuais). Cor pela distância.'

const LINHAS: OpcaoComDica<ColunasPor>[] = [
  { value: 'loja', label: 'Loja' },
  { value: 'regiao', label: 'Região', dica: 'As lojas somadas por região, pelo cadastro' },
  { value: 'estado', label: 'Estado', dica: 'As lojas somadas por estado, pelo cadastro' },
]

const ROTULO_DAS_LINHAS: Record<ColunasPor, [string, string]> = {
  loja: ['Loja', 'lojas'],
  regiao: ['Região', 'regiões'],
  estado: ['Estado', 'estados'],
}

const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`

const sinal = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '')

/** O texto do número na medida mostrada. */
function textoDoValor(v: number, e: IndiceDaAba, mostrar: MostrarPI): string {
  if (mostrar === 'delta') {
    if (e.unidade === 'pct') return fmtPontos(Math.abs(v) < 5e-7 ? 0 : v)
    const a = Math.abs(v)
    if (e.unidade === 'kg') return `${sinal(v)}${kgCurto(a)}`
    if (e.unidade === 'precoKg') return `${sinal(v)}${formatMoeda(a)}`
    return `${sinal(v)}${moedaCompacta(a)}`
  }
  if (e.unidade === 'pct') return formatPct(v)
  if (e.unidade === 'kg') return kgCurto(v)
  if (e.unidade === 'precoKg') return formatMoeda(v)
  return moedaCompacta(v)
}

/** A dica de uma célula: os números da linha naquele índice. */
function dicaDaCelula(
  l: LinhaPorIndice,
  j: number,
  e: IndiceDaAba,
  media: number | null,
  minimoKg: number
): string {
  const partes = [`${l.nome} · ${e.rotulo}`]
  const v = l.valores[j] ?? null
  if (v === null) return [...partes, 'Sem valor no período.'].join('\n')
  partes.push(
    `${e.unidade === 'moedaMes' ? 'Por mês' : 'Valor'}: ${textoDoValor(v, e, 'valor')}${media !== null ? ` (média das linhas ${textoDoValor(media, e, 'valor')})` : ''}`
  )
  if (media !== null) partes.push(`Δ média: ${textoDoValor(v - media, e, 'delta')}`)
  const p = l.perdas[j]
  if (p)
    partes.push(
      `No período: ${formatMoeda(p.valor)} em ${plural(p.meses, 'mês', 'meses')} com perda`
    )
  if (l.somas && e.unidade !== 'kg') partes.push(`Kg liberado: ${kgCurto(l.somas.liberado)}`)
  if (foraDaFaixa(e, v)) partes.push('⚠ Fora de 0–100%: sem cor e fora do melhor e do pior.')
  if (l.pouco)
    partes.push(
      `Pouco volume: liberou menos de ${kgCurto(minimoKg)} (10% do Kg liberado médio por linha). Fica no fim da ordem e sem cor.`
    )
  if (l.lojas.length > 1) partes.push(`${l.lojas.length} lojas somadas`)
  return partes.join('\n')
}

function Celula({
  linha,
  coluna,
  indice,
  mostrar,
  media,
  extremos,
  minimoKg,
}: {
  linha: LinhaPorIndice
  coluna: number
  indice: IndiceDaAba
  mostrar: MostrarPI
  media: number | null
  extremos: { melhor: number; pior: number } | null
  minimoKg: number
}) {
  const v = valorDaCelula(linha, coluna, mostrar, media)
  const dica = dicaDaCelula(linha, coluna, indice, media, minimoKg)
  if (v === null) {
    return (
      <span className="text-muted-foreground" data-dica={dica}>
        {TRACO}
      </span>
    )
  }
  const fora = foraDaFaixa(indice, linha.valores[coluna] ?? null)
  if (mostrar === 'delta') {
    return (
      <span
        className={cn(
          'inline-block whitespace-nowrap rounded px-1.5 py-0.5 tabular-nums',
          tomDoDelta(linha, coluna, indice, media) || 'text-muted-foreground'
        )}
        data-dica={dica}
      >
        {fora && '⚠ '}
        {textoDoValor(v, indice, mostrar)}
      </span>
    )
  }
  const ehMelhor = !linha.pouco && extremos !== null && Math.abs(v - extremos.melhor) < 1e-9
  const ehPior = !linha.pouco && extremos !== null && Math.abs(v - extremos.pior) < 1e-9
  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        ehMelhor && 'font-semibold text-success',
        ehPior && 'font-semibold text-destructive',
        linha.pouco && 'text-muted-foreground'
      )}
      data-dica={
        dica + (ehMelhor ? '\nO melhor deste índice.' : ehPior ? '\nO pior deste índice.' : '')
      }
    >
      {fora && '⚠ '}
      {textoDoValor(v, indice, mostrar)}
    </span>
  )
}

/** A marca "pouco volume" ao lado do nome (PI5). */
function MarcaPoucoVolume({ minimoKg }: { minimoKg: number }) {
  return (
    <span
      className="shrink-0 rounded-full bg-muted px-1.5 text-[11px] font-normal text-muted-foreground"
      data-dica={`Liberou menos de ${kgCurto(minimoKg)} no período (10% do Kg liberado médio por linha): fica no fim da ordem e sem cor.`}
    >
      pouco volume
    </span>
  )
}

/** O cartão do celular: identidade em cima, um índice por linha. */
function CartaoDaLinha({
  linha,
  indices,
  mostrar,
  medias,
  extremos,
  minimoKg,
}: {
  linha: LinhaPorIndice
  indices: readonly IndiceDaAba[]
  mostrar: MostrarPI
  medias: readonly (number | null)[]
  extremos: readonly ({ melhor: number; pior: number } | null)[]
  minimoKg: number
}) {
  return (
    <div className="flex flex-col gap-2 p-3">
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="shrink-0 tabular-nums text-xs text-muted-foreground">{linha.posicao}</span>
        <span className="min-w-0 truncate text-sm font-semibold">{linha.nome}</span>
        {linha.lojas.length > 1 && (
          <span className="shrink-0 text-xs text-muted-foreground">· {linha.lojas.length}</span>
        )}
        {linha.pouco && <MarcaPoucoVolume minimoKg={minimoKg} />}
      </div>
      <dl className="flex flex-col gap-1 text-sm">
        {indices.map((e, j) => (
          <div key={e.id} className="flex min-w-0 items-center gap-3">
            <dt className="w-36 min-w-0 shrink-0 truncate text-xs text-muted-foreground">
              {e.curto}
            </dt>
            <dd className="min-w-0">
              <Celula
                linha={linha}
                coluna={j}
                indice={e}
                mostrar={mostrar}
                media={medias[j] ?? null}
                extremos={extremos[j] ?? null}
                minimoKg={minimoKg}
              />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** O quadro do gráfico: título, a régua explicada e o ranking. */
function QuadroDoGrafico({
  titulo,
  subtitulo,
  excel,
  preencher,
  compacto,
  children,
}: {
  titulo: string
  subtitulo: string
  excel: ExcelDoCartao
  preencher: boolean
  compacto: boolean
  children: ReactNode
}) {
  const { ref: refDoCorpo, altura } = useTamanho<HTMLDivElement>()
  return (
    <section
      className={cn(
        'group/cartao flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3 sm:p-4',
        preencher && 'h-full min-h-0'
      )}
      data-tour="dashboard-plano-porcionamento-desperdicio-por-indice-grafico"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-foreground">{titulo}</h3>
          <p className="text-xs text-muted-foreground">{subtitulo}</p>
        </div>
        <BotaoDoExcel excel={excel} compacto={compacto} />
      </div>
      <div ref={refDoCorpo} className={cn('min-w-0', preencher && 'min-h-0 flex-1')}>
        <AlturaDoCorpoDoGrafico.Provider value={preencher ? altura : 0}>
          {children}
        </AlturaDoCorpoDoGrafico.Provider>
      </div>
    </section>
  )
}

interface Props {
  consulta: Consulta
  plano: Plano
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>
  compacto: boolean
  comTour: boolean
}

export function AbaPorIndice({ consulta, plano, mapaDeLojas, compacto, comTour }: Props) {
  const q = useComparativos(consulta, plano)
  const comHover = useComHover()
  const [cheia, setCheia] = useState(false)
  const [mostrar, setMostrar] = useState<MostrarPI>('valor')
  const [linhasPor, setLinhasPor] = useState<ColunasPor>('loja')
  const [comGrafico, setComGrafico] = useState(true)
  // Quando tabela e gráfico não cabem lado a lado, um de cada vez (como no modelo).
  const [vistaEstreita, setVistaEstreita] = useState<'tabela' | 'grafico'>('tabela')
  const [ajustesAbertos, setAjustesAbertos] = useState(false)
  // `null` = todos os índices; senão, os ids marcados.
  const [marcados, setMarcados] = useState<string[] | null>(null)
  // `null` = ninguém clicou ainda: o primeiro índice, os piores primeiro (PI6).
  const [ordemEscolhida, setOrdemEscolhida] = useState<Ordem | null>(null)
  const { ref: refDaRaiz, largura } = useTamanho<HTMLDivElement>()
  const larga = !compacto && (largura === 0 || largura >= LARGURA_LADO_A_LADO)

  const base = useMemo(() => (q.data ? baseDaComparacao(q.data) : null), [q.data])
  const todos = useMemo(() => indicesDoPlano(plano, base), [plano, base])
  // Sempre na ordem da lista: coluna que muda de lugar conforme os cliques não se acha.
  const escolhidos = useMemo(() => {
    if (marcados === null) return todos
    const m = new Set(marcados)
    return todos.filter((e) => m.has(e.id))
  }, [todos, marcados])
  const idsEscolhidos = useMemo(() => escolhidos.map((e) => e.id), [escolhidos])

  const opcoes = useMemo<MultiSelectOption[]>(
    () => todos.map((e) => ({ value: e.id, label: e.rotulo })),
    [todos]
  )

  const grupos = useMemo(
    () => colunasDaComparacao(base?.lojas ?? [], mapaDeLojas, linhasPor),
    [base, mapaDeLojas, linhasPor]
  )
  const semOrdem = useMemo(
    () => (base ? linhasPorIndice(base, grupos, escolhidos) : []),
    [base, grupos, escolhidos]
  )
  const mostrarExibido = useDeferredValue(mostrar)
  const medias = useMemo(
    () => mediasDasLinhas(semOrdem, escolhidos, plano),
    [semOrdem, escolhidos, plano]
  )
  const extremos = useMemo(
    () => escolhidos.map((e, j) => extremosDaColuna(semOrdem, j, e, mostrarExibido)),
    [escolhidos, semOrdem, mostrarExibido]
  )
  // PI5: o Kg liberado mínimo, para a dica (10% do liberado médio por linha).
  const minimoKg = useMemo(() => {
    const comVolume = semOrdem.flatMap((l) => (l.somas ? [l.somas.liberado] : []))
    const medio = comVolume.reduce((a, v) => a + v, 0) / (comVolume.length || 1)
    return MINIMO_DO_VOLUME * medio
  }, [semOrdem])
  const quantosPoucos = useMemo(() => semOrdem.filter((l) => l.pouco).length, [semOrdem])

  const ordemInicial = useCallback(
    (): Ordem =>
      escolhidos[0]
        ? { chave: escolhidos[0].id, sentido: sentidoDosPiores(escolhidos[0]) }
        : 'alfabetica',
    [escolhidos]
  )
  const ordem = useMemo<Ordem>(
    () => ordemEscolhida ?? ordemInicial(),
    [ordemEscolhida, ordemInicial]
  )
  // −1 na ordem alfabética, ou quando o índice que ordenava saiu da escolha.
  const colunaOrdenada = ordem === 'alfabetica' ? -1 : idsEscolhidos.indexOf(ordem.chave)
  const linhas = useMemo(() => {
    const ordenadas =
      colunaOrdenada < 0 || ordem === 'alfabetica'
        ? semOrdem
        : ordenarPorValor(
            semOrdem,
            (l) => valorDaCelula(l, colunaOrdenada, mostrarExibido, medias[colunaOrdenada] ?? null),
            ordem.sentido
          )
    return ordenadas.map((l, i) => ({ ...l, posicao: i + 1 }))
  }, [semOrdem, ordem, colunaOrdenada, mostrarExibido, medias])

  // 1º clique: os piores daquele índice; 2º: o outro sentido; 3º: a ordem da lista.
  const alternarOrdem = useCallback(
    (e: IndiceDaAba) =>
      setOrdemEscolhida((atual) => {
        const vigente = atual ?? ordemInicial()
        const piores = sentidoDosPiores(e)
        if (vigente === 'alfabetica' || vigente.chave !== e.id)
          return { chave: e.id, sentido: piores }
        if (vigente.sentido === piores)
          return { chave: e.id, sentido: piores === 'asc' ? 'desc' : 'asc' }
        return 'alfabetica'
      }),
    [ordemInicial]
  )

  const larguras = useMemo(
    () => escolhidos.map((e) => larguraDoIndice(e, mostrarExibido)),
    [escolhidos, mostrarExibido]
  )
  const { alvo, janela } = useJanelaDeColunas(larguras, LARGURA_DA_POSICAO + LARGURA_DA_UNIDADE)
  const janelaExibida = useDeferredValue(janela)

  const [singular, pluralDasLinhas] = ROTULO_DAS_LINHAS[linhasPor]

  const colunas = useMemo<ColumnDef<LinhaPorIndice, unknown>[]>(() => {
    const posicao: ColumnDef<LinhaPorIndice, unknown> = {
      id: 'posicao',
      header: () => (
        <span
          className="[@media(hover:hover)]:cursor-help"
          data-dica="A posição da linha na ordem da tabela (a coluna ordenada)."
        >
          #
        </span>
      ),
      accessorFn: (l) => l.posicao,
      size: LARGURA_DA_POSICAO,
      meta: { width: LARGURA_DA_POSICAO, mobile: 'hidden', calculadora: false, label: '#' },
      cell: ({ row }) => (
        <span className="tabular-nums text-xs text-muted-foreground">{row.original.posicao}</span>
      ),
    }
    const unidade: ColumnDef<LinhaPorIndice, unknown> = {
      id: 'unidade',
      header: () => (
        <span
          className="[@media(hover:hover)]:cursor-help"
          data-dica={
            linhasPor === 'loja'
              ? 'A loja, pelo nome do cadastro do portal.'
              : `As lojas escolhidas somadas por ${singular.toLowerCase()}, pelo cadastro de Empresas.`
          }
        >
          {singular}
        </span>
      ),
      accessorFn: (l) => l.nome,
      size: LARGURA_DA_UNIDADE,
      meta: { width: LARGURA_DA_UNIDADE, mobile: 'primary', calculadora: false, label: singular },
      cell: ({ row }) => {
        const l = row.original
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className={cn('min-w-0 truncate font-medium', l.pouco && 'text-muted-foreground')}
              data-dica={
                l.lojas.length > 1
                  ? `${l.nome}: ${l.lojas.map((n) => nomeDaLoja(mapaDeLojas, n)).join(', ')}`
                  : l.nome
              }
            >
              {l.nome}
            </span>
            {l.lojas.length > 1 && (
              <span className="shrink-0 text-xs font-normal text-muted-foreground">
                · {l.lojas.length}
              </span>
            )}
            {l.pouco && <MarcaPoucoVolume minimoKg={minimoKg} />}
          </span>
        )
      },
    }
    const dosIndices = escolhidos.map<ColumnDef<LinhaPorIndice, unknown>>((e, j) => {
      const ativa = colunaOrdenada === j
      return {
        id: `indice-${e.id}`,
        meta: {
          width: larguraDoIndice(e, mostrarExibido),
          // A calculadora lê o valor do accessor: % e Δ p.p. em fração; R$ em reais; Kg em Kg.
          calculadora: e.unidade === 'pct' ? 'percentual' : e.unidade === 'kg' ? 'numero' : 'moeda',
          label: e.rotulo,
        },
        accessorFn: (l) => valorDaCelula(l, j, mostrarExibido, medias[j] ?? null),
        header: () => (
          // `max-w` no rótulo: `meta.width` é piso, e a coluna cresceria até caber o nome
          // inteiro (a lição do modelo). O nome inteiro fica na dica.
          <button
            type="button"
            onClick={() => alternarOrdem(e)}
            aria-label={`Ordenar por ${e.rotulo}`}
            data-dica={`${e.rotulo}: ${e.dica}${mostrarExibido === 'delta' ? `\n${CONTA_DO_DELTA}` : ''}${e.bom === 0 ? '\nSem cor: nem maior nem menor é melhor.' : `\nVerde o melhor e vermelho o pior (${e.bom === 1 ? 'maior é melhor' : 'menor é melhor'}).`}\nClique para ordenar: primeiro os piores.`}
            className={cn(
              'group/ordem flex w-full items-center gap-1 text-left transition-colors duration-fast ease-default hover:text-foreground',
              ativa && 'text-foreground'
            )}
          >
            <span className="min-w-0 max-w-[6.5rem] truncate">{e.curto}</span>
            {ativa ? (
              ordem !== 'alfabetica' && ordem.sentido === 'desc' ? (
                <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : (
                <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden />
              )
            ) : (
              <ArrowUpDown
                className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity duration-fast ease-default group-hover/ordem:opacity-60 [@media(hover:none)]:opacity-40"
                aria-hidden
              />
            )}
          </button>
        ),
        cell: ({ row }) => (
          <Celula
            linha={row.original}
            coluna={j}
            indice={e}
            mostrar={mostrarExibido}
            media={medias[j] ?? null}
            extremos={extremos[j] ?? null}
            minimoKg={minimoKg}
          />
        ),
      }
    })
    const { de, ate } = recortar(janelaExibida, dosIndices.length)
    const antes = somaDeLarguras(larguras, 0, de)
    const depois = somaDeLarguras(larguras, ate, dosIndices.length)
    return [
      posicao,
      unidade,
      ...(antes > 0 ? [espacador('antes', antes)] : []),
      ...dosIndices.slice(de, ate),
      ...(depois > 0 ? [espacador('depois', depois)] : []),
    ]
  }, [
    escolhidos,
    colunaOrdenada,
    ordem,
    alternarOrdem,
    mostrarExibido,
    medias,
    extremos,
    singular,
    linhasPor,
    larguras,
    janelaExibida,
    mapaDeLojas,
    minimoKg,
  ])

  // O gráfico segue a coluna que ordena; sem ordenação, o primeiro índice.
  const foco = colunaOrdenada < 0 ? 0 : colunaOrdenada
  const indiceDoFoco = escolhidos[foco]
  const reguaDoGrafico = reguaDaColuna(medias[foco] ?? null, mostrarExibido)
  const itensDoGrafico = useMemo<ItemRanking[]>(() => {
    if (!indiceDoFoco) return []
    return linhas.flatMap((l) => {
      const v = valorDaCelula(l, foco, mostrarExibido, medias[foco] ?? null)
      if (v === null) return []
      return [
        {
          chave: l.chave,
          rotulo: l.nome,
          valor: v,
          valorFormatado: textoDoValor(v, indiceDoFoco, mostrarExibido),
          detalhe: l.pouco ? 'pouco volume' : undefined,
        },
      ]
    })
  }, [linhas, foco, mostrarExibido, medias, indiceDoFoco])

  // O Excel do gráfico (conceito §25): as barras, na ordem delas, e a medida escolhida no Mostrar.
  const excelDoGrafico = (e: IndiceDaAba): ExcelDoCartao => {
    const delta = mostrarExibido === 'delta'
    const unidade = e.unidade === 'moedaMes' ? ' · R$ por mês' : ''
    return {
      titulo: `${NOME_PLANO[plano]} - Por índice - ${e.rotulo}`,
      contexto: `${NOME_PLANO[plano]} · ${textoDoPeriodo(consulta.periodo)} · linhas por ${singular.toLowerCase()}`,
      periodo:
        consulta.periodo.de === consulta.periodo.ate
          ? consulta.periodo.de
          : `${consulta.periodo.de} a ${consulta.periodo.ate}`,
      folhas: () => [
        {
          nome: 'Dados',
          fixas: 1,
          colunas: [
            { titulo: singular, formato: 'texto', largura: 30 },
            {
              titulo: `${e.rotulo}${unidade}${delta ? ' · Δ média' : ''}`,
              formato:
                e.unidade === 'pct' ? (delta ? 'pp' : 'pct') : e.unidade === 'kg' ? 'kg' : 'moeda',
            },
            { titulo: 'Situação', formato: 'texto', largura: 16 },
          ],
          linhas: itensDoGrafico.map((i) => [i.rotulo, i.valor, i.detalhe ? 'Pouco volume' : null]),
          notas:
            !delta && reguaDoGrafico !== null
              ? [`Média das linhas: ${textoDoValor(reguaDoGrafico, e, 'valor')}.`]
              : undefined,
        },
      ],
    }
  }

  const exportar = async () => {
    type L = LinhaPorIndice | 'media'
    const formatoDe = (e: IndiceDaAba): Coluna<L>['formato'] =>
      e.unidade === 'pct' ? 'pct' : e.unidade === 'kg' ? 'kg' : 'moeda'
    const colunasExcel: Coluna<L>[] = [
      ...(plano === 'desperdicio'
        ? [
            {
              id: 'periodo',
              titulo: '',
              nome: 'Desperdício total no período (R$)',
              dica: '',
              formato: 'moeda' as const,
              item: (l: L) => (l === 'media' ? null : (l.perdas[0]?.valor ?? null)),
            },
            {
              id: 'meses',
              titulo: '',
              nome: 'Meses com perda',
              dica: '',
              formato: 'qtd' as const,
              item: (l: L) => (l === 'media' ? null : (l.perdas[0]?.meses ?? null)),
            },
          ]
        : []),
      ...escolhidos.flatMap((e, j): Coluna<L>[] => [
        {
          id: `${e.id}:valor`,
          titulo: '',
          nome: `${e.rotulo}${e.unidade === 'moedaMes' ? ' · R$ por mês' : ''}`,
          dica: '',
          formato: formatoDe(e),
          item: (l) => (l === 'media' ? (medias[j] ?? null) : (l.valores[j] ?? null)),
        },
        {
          id: `${e.id}:delta`,
          titulo: '',
          nome: `${e.rotulo} · Δ média${e.unidade === 'pct' ? ' (p.p.)' : ''}`,
          dica: '',
          formato: e.unidade === 'pct' ? 'qtd' : formatoDe(e),
          item: (l) => {
            if (l === 'media') return null
            const d = valorDaCelula(l, j, 'delta', medias[j] ?? null)
            return d === null ? null : e.unidade === 'pct' ? d * 100 : d
          },
        },
      ]),
    ]
    const ordenado =
      colunaOrdenada >= 0 && indiceDoFoco && ordem !== 'alfabetica'
        ? ` · ordenado por ${indiceDoFoco.rotulo} (${ordem.sentido === sentidoDosPiores(indiceDoFoco) ? 'piores primeiro' : 'melhores primeiro'})`
        : ''
    try {
      await exportarAba<L>({
        aba: `Por índice ${NOME_PLANO[plano]}`,
        contexto: `${textoDoPeriodo(consulta.periodo)} · linhas por ${singular.toLowerCase()}${ordenado} · média das linhas: a mesma conta com as linhas somadas`,
        fixas: [
          {
            titulo: 'Posição',
            largura: 9,
            valor: (l) => (l === 'media' ? null : l.posicao),
          },
          {
            titulo: singular,
            largura: 30,
            valor: (l) => (l === 'media' ? 'Média das linhas' : l.nome),
          },
          ...(linhasPor === 'loja'
            ? []
            : [
                {
                  titulo: 'Lojas',
                  largura: 8,
                  valor: (l: L) => (l === 'media' ? null : l.lojas.length),
                },
              ]),
          ...(plano === 'porcionamento'
            ? [
                {
                  titulo: 'Pouco volume',
                  largura: 12,
                  valor: (l: L) => (l === 'media' ? null : l.pouco ? 'Sim' : ''),
                },
              ]
            : []),
        ],
        colunas: colunasExcel,
        linhas: ['media', ...linhas],
      })
    } catch (e) {
      console.error('[dashboard-plano-porcionamento-desperdicio] exportar por índice:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  if (q.error && !q.isFetching)
    return (
      <div className="flex shrink-0 grow justify-center px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem={`Por índice do ${NOME_PLANO[plano].toLowerCase()}`}
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )

  const carregando = q.isFetching && !q.data
  const comDica = <T extends string>(ops: OpcaoComDica<T>[]): SegmentedControlOption<T>[] =>
    ops.map(({ value, label, dica }) =>
      comHover && dica ? { value, label, tooltip: dica } : { value, label }
    )

  const seletorDeIndices = (
    <MultiSelect
      options={opcoes}
      value={idsEscolhidos}
      // A ordem das colunas é a da lista, e não a dos cliques.
      onChange={(v) => {
        const m = new Set(v)
        setMarcados(todos.filter((e) => m.has(e.id)).map((e) => e.id))
      }}
      label="Índices"
      placeholder="Escolher índices"
      searchable={false}
      selectAll
      aria-label="Índices comparados"
      className="h-8 w-full text-xs"
      contentClassName="w-80"
      withinModal={!larga}
      disabled={carregando}
      icon={<ListOrdered className="h-4 w-4" aria-hidden />}
    />
  )

  const controles = (
    <div
      className="grid w-full grid-cols-2 gap-2 @3xl:ml-auto @3xl:flex @3xl:w-auto @3xl:flex-wrap @3xl:items-center"
      data-tour="dashboard-plano-porcionamento-desperdicio-por-indice-controles"
    >
      <div className="col-span-2 @3xl:w-[15rem]">{seletorDeIndices}</div>
      <Escolha<MostrarPI>
        value={mostrar}
        onChange={setMostrar}
        ariaLabel="O que cada coluna mostra"
        rotulo="Mostrar"
        options={comDica(MOSTRAR[plano])}
      />
      <Escolha<ColunasPor>
        value={linhasPor}
        onChange={setLinhasPor}
        ariaLabel="Linhas por"
        rotulo="Linhas"
        forma="select"
        options={comDica(LINHAS)}
      />
      {/* No celular a tabela vira cartões, sem cabeçalho para clicar: a ordem vem daqui. */}
      {compacto && (
        <>
          <Escolha<string>
            value={ordem === 'alfabetica' || colunaOrdenada < 0 ? ORDEM_DA_LISTA : ordem.chave}
            onChange={(v) => {
              const e = escolhidos.find((x) => x.id === v)
              setOrdemEscolhida(e ? { chave: e.id, sentido: sentidoDosPiores(e) } : 'alfabetica')
            }}
            ariaLabel="Ordenar por"
            rotulo="Ordenar por"
            forma="select"
            options={[
              { value: ORDEM_DA_LISTA, label: 'ordem da lista' },
              ...escolhidos.map((e) => ({ value: e.id, label: e.curto })),
            ]}
          />
          {ordem !== 'alfabetica' && colunaOrdenada >= 0 && (
            <Escolha<SentidoDaOrdem>
              value={ordem.sentido}
              onChange={(sentido) => setOrdemEscolhida({ chave: ordem.chave, sentido })}
              ariaLabel="Sentido da ordem"
              rotulo="Primeiro"
              forma="select"
              options={[
                { value: 'desc', label: 'o maior' },
                { value: 'asc', label: 'o menor' },
              ]}
            />
          )}
        </>
      )}
    </div>
  )

  // Na tela larga o controle liga e desliga o gráfico AO LADO da tabela; na estreita ele troca
  // qual dos dois está à vista (como no modelo).
  const escolhaDaVista = (
    <div className="flex flex-wrap items-center gap-2">
      {!larga && (
        <Button
          variant="secondary"
          size="sm"
          // No celular, só o ícone (padrão 27), da altura do seletor ao lado: a quantidade de índices vai no
          // nome do botão.
          className={compacto ? 'h-11 w-11 px-0' : '[@media(hover:none)]:h-11'}
          onClick={() => setAjustesAbertos(true)}
          aria-label={`Abrir os ajustes da tabela (${plural(escolhidos.length, 'índice escolhido', 'índices escolhidos')})`}
        >
          <SlidersHorizontal className={cn('h-4 w-4', !compacto && 'mr-1.5')} aria-hidden />
          {!compacto && (
            <>
              Ajustes
              <span className="ml-1.5 text-xs text-muted-foreground">
                {plural(escolhidos.length, 'índice', 'índices')}
              </span>
            </>
          )}
        </Button>
      )}
      {larga ? (
        <Escolha<'sim' | 'nao'>
          value={comGrafico ? 'sim' : 'nao'}
          onChange={(v) => setComGrafico(v === 'sim')}
          ariaLabel="Mostrar o gráfico do índice"
          rotulo="Gráfico"
          options={comDica<'sim' | 'nao'>([
            { value: 'sim', label: 'Com gráfico' },
            { value: 'nao', label: 'Só a tabela', dica: 'Dá toda a largura para a tabela' },
          ])}
        />
      ) : (
        <Escolha<'tabela' | 'grafico'>
          value={vistaEstreita}
          onChange={setVistaEstreita}
          ariaLabel="Ver a tabela ou o gráfico"
          rotulo="Ver"
          rotuloVisivel
          options={comDica<'tabela' | 'grafico'>([
            { value: 'tabela', label: 'Tabela' },
            { value: 'grafico', label: 'Gráfico', dica: 'O ranking do índice que ordena' },
          ])}
        />
      )}
    </div>
  )

  const ajustes = (
    <Modal open={ajustesAbertos} onOpenChange={setAjustesAbertos}>
      <Modal.Content size="sm">
        <Modal.Header>
          <Modal.Title>Ajustes da tabela</Modal.Title>
          <Modal.Description>
            Quais índices entram nas colunas, o que cada célula mostra e o que cada linha é.
          </Modal.Description>
        </Modal.Header>
        <Modal.Body className="@container flex flex-col gap-3">{controles}</Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setAjustesAbertos(false)}>
            Fechar
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  )

  const legenda = (
    <Dica
      content={
        <span className="flex max-w-[21rem] flex-col gap-1 text-left text-xs">
          <span>
            Uma linha por {singular.toLowerCase()} e uma coluna por índice. Clique no nome de um
            índice para ordenar pelos piores; de novo, pelos melhores; e uma terceira vez para
            voltar à ordem da lista.
          </span>
          <span>
            <b>Verde</b> marca o melhor e <b>vermelho</b> o pior da coluna.{' '}
            {plano === 'porcionamento'
              ? 'Secundário, Subproduto e Kg liberado ficam sem cor. As lojas com pouco volume vão para o fim e ficam sem cor.'
              : 'No desperdício, menor é melhor.'}
          </span>
          <span>
            A linha do topo é a <b>média das linhas</b>: a mesma conta com as linhas somadas. É ela
            a régua tracejada do gráfico.
          </span>
        </span>
      }
    >
      <button
        type="button"
        aria-label="Como ler o ranking"
        className="rounded-full text-muted-foreground transition-colors duration-fast ease-default hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Info className="h-4 w-4" aria-hidden />
      </button>
    </Dica>
  )

  const acaoTelaCheia = !compacto && (
    <Dica content={cheia ? 'Sair da tela cheia (Esc)' : 'Ver a aba em tela cheia'}>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setCheia(!cheia)}
        aria-label={cheia ? 'Sair da tela cheia' : 'Ver a aba em tela cheia'}
      >
        {cheia ? (
          <Minimize2 className="h-4 w-4" aria-hidden />
        ) : (
          <Maximize2 className="h-4 w-4" aria-hidden />
        )}
      </Button>
    </Dica>
  )

  const temGrafico = !!indiceDoFoco && !carregando
  const mostrarTabela = larga || !temGrafico || vistaEstreita === 'tabela'
  const mostrarGrafico = temGrafico && (larga ? comGrafico : vistaEstreita === 'grafico')
  const preencher = !compacto || cheia

  // O período, as lojas e a ordem já aparecem na barra de filtros e na seta da coluna.
  const poucos =
    quantosPoucos > 0
      ? `${quantosPoucos.toLocaleString('pt-BR')} com pouco volume, no fim da lista`
      : undefined
  const vazio =
    escolhidos.length === 0 && !carregando ? (
      <EmptyState
        icon={ListOrdered}
        title="Nenhum índice escolhido"
        description="Escolha ao menos um índice no seletor Índices, acima da tabela."
      />
    ) : (
      <EmptyState
        icon={ListOrdered}
        title="Nada para ordenar neste período"
        description={`As lojas escolhidas não lançaram o plano de ${NOME_PLANO[plano].toLowerCase()} nos meses escolhidos.`}
      />
    )

  const grade = (
    <DataReport<LinhaPorIndice>
      title={`${pluralDasLinhas[0].toUpperCase()}${pluralDasLinhas.slice(1)} por índice`}
      titleExtra={comHover ? legenda : undefined}
      subtitle={poucos}
      data={carregando ? [] : linhas}
      columns={colunas}
      loading={carregando}
      getRowId={(l) => l.chave}
      fillHeight={preencher}
      maxBodyHeight={ALTURA_NO_CELULAR}
      enableSorting={false}
      pageSize={500}
      countNoun={pluralDasLinhas}
      fullscreenToggle={false}
      columnPinning={FIXAS}
      calculadora={{
        rotulo: 'Por índice',
        // Outra medida no Mostrar: a conta recomeça.
        contexto: `pi|${plano}|${consulta.periodo.de}|${consulta.periodo.ate}|${consulta.lojas.join(',')}|${linhasPor}|${mostrarExibido}`,
      }}
      // A régua de cada coluna no alto (proposta A, como no modelo): é uma MÉDIA, não um total —
      // nenhum número da aba se soma (padrão 3). Como no Dashboard de Manutenção.
      summaryRow={() => {
        const saida: Partial<Record<string, ReactNode>> = {
          unidade: <span className="text-xs font-semibold">Média das linhas</span>,
        }
        escolhidos.forEach((e, j) => {
          const v = reguaDaColuna(medias[j] ?? null, mostrarExibido)
          saida[`indice-${e.id}`] =
            v === null ? (
              <span className="text-muted-foreground">{TRACO}</span>
            ) : (
              <span className="tabular-nums">{textoDoValor(v, e, mostrarExibido)}</span>
            )
        })
        return saida
      }}
      // Os cartões só no celular: o `DataReport` monta os cartões escondidos também na tabela.
      renderCard={
        compacto
          ? (l) => (
              <CartaoDaLinha
                linha={l}
                indices={escolhidos}
                mostrar={mostrarExibido}
                medias={medias}
                extremos={extremos}
                minimoKg={minimoKg}
              />
            )
          : undefined
      }
      emptyState={vazio}
      actions={acaoTelaCheia || undefined}
      onExport={() => exportar()}
    />
  )

  return (
    <TelaCheia
      ativa={cheia}
      onSair={() => setCheia(false)}
      className="custom-scrollbar gap-2 overflow-y-auto p-2 md:p-4"
    >
      <div
        ref={refDaRaiz}
        className={cn('flex flex-col gap-2', preencher ? PREENCHE : 'shrink-0')}
        data-tour={comTour ? 'dashboard-plano-porcionamento-desperdicio-por-indice' : undefined}
      >
        {/* O `@container` fica NESTA linha, e não na raiz da aba: ele prenderia o
            `position: fixed` da tela cheia (a nota do modelo). */}
        <div className="@container flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
          {larga && controles}
          {escolhaDaVista}
        </div>
        {!larga && ajustes}

        {/* A moldura leva a tabela e o gráfico ao lado: os dois param na mesma altura. */}
        <MolduraDaTabela preencher={preencher}>
          <div
            className={cn(
              'flex gap-2',
              preencher && 'min-h-0 flex-1',
              larga ? 'flex-row' : 'flex-col'
            )}
          >
            {comHover ? (
              <DicaDaGrade
                alvo={alvo}
                className={cn(
                  'flex min-w-0 flex-col',
                  preencher && 'min-h-0 flex-1',
                  !mostrarTabela && 'hidden'
                )}
              >
                {grade}
              </DicaDaGrade>
            ) : (
              <div
                ref={alvo}
                className={cn(
                  'flex min-w-0 flex-col',
                  preencher && 'min-h-0 flex-1',
                  !mostrarTabela && 'hidden'
                )}
              >
                {grade}
              </div>
            )}
            {temGrafico && (
              <div
                className={cn(
                  'min-w-0',
                  larga ? 'shrink-0' : preencher && 'min-h-0 flex-1',
                  !mostrarGrafico && 'hidden'
                )}
                style={larga ? { width: LARGURA_DO_GRAFICO } : undefined}
              >
                <QuadroDoGrafico
                  titulo={`${indiceDoFoco.rotulo}${indiceDoFoco.unidade === 'moedaMes' ? ' · R$ por mês' : ''}`}
                  subtitulo={`${plural(itensDoGrafico.length, singular.toLowerCase(), pluralDasLinhas)} na ordem da tabela, em ${NOME_DO_MOSTRAR[mostrarExibido]}. A régua tracejada é ${mostrarExibido === 'delta' ? 'a média, no zero' : 'a média das linhas'}.`}
                  excel={excelDoGrafico(indiceDoFoco)}
                  preencher={preencher}
                  compacto={compacto}
                >
                  <BarrasRanking
                    itens={itensDoGrafico}
                    preencherAltura={preencher}
                    referencia={reguaDoGrafico}
                    referenciaFormatada={
                      reguaDoGrafico === null
                        ? undefined
                        : textoDoValor(reguaDoGrafico, indiceDoFoco, mostrarExibido)
                    }
                    rotuloReferencia="Média"
                    substantivoPlural={pluralDasLinhas}
                  />
                </QuadroDoGrafico>
              </div>
            )}
          </div>
        </MolduraDaTabela>
      </div>
    </TelaCheia>
  )
}
