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
  TriangleAlert,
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
import { usePorIndice } from '../api/dashboard-preco'
import { colunasDaComparacao, tomDaDistancia, type ColunasPor } from '../comparativos'
import { exportarTabelaDoCartao, type ColunaDoExcel } from '../exportar'
import { fmtPontos, TRACO } from '../formato'
import { formatMoeda, formatMoedaCurta, formatPercentual, formatPeriodo } from '../helpers'
import { useComHover } from '../hooks/use-com-hover'
import { useJanelaDeColunas } from '../hooks/use-janela-de-colunas'
import { useTamanho } from '../hooks/use-tamanho'
import { recortar, somaDeLarguras } from '../janela-de-colunas'
import {
  extremosDaColuna,
  indicesEscolhiveis,
  indicesPadrao,
  linhasPorIndice,
  mediasDasLinhas,
  ordenarPorValor,
  PCT_DUVIDOSO,
  pctDaLinha,
  reguaDaColuna,
  valorDaCelula,
  type IndiceEscolhivel,
  type LinhaPorIndice,
  type MediaDoIndice,
  type Mostrar,
  type SentidoDaOrdem,
} from '../por-indice'
import type { Consulta, OperacaoDoEscopo } from '../types'
import { AlturaDoCorpoDoGrafico } from './graficos/contexto-grafico'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { Dica } from './Dica'
import { DicaDaGrade } from './DicaDaGrade'
import { Escolha } from './Escolha'
import { MensagemErro } from './MensagemErro'

// A aba Por índice (docs/conceito.md §24; proposta A de docs/artefatos/por-indice-propostas.html,
// escolha do usuário em 04/12/2026): o ranking das lojas escolhidas em cada índice do plano, no
// modelo da aba Por índice do Dashboard de Contas. As contas estão em `src/por-indice.ts`.
//
// ── DO MODELO, O QUE MUDA AQUI ──────────────────────────────────────────────
//
// • O índice é o total, uma categoria ou um item do plano de preço; a aba abre com as 7
//   categorias e o total.
// • O número abre em % do faturamento (o "%" do modelo); o Mostrar troca por R$, Δ média e
//   A mais (o gasto a mais da Visão geral). O "Δ anterior" do modelo ficou de fora (proposta C).
// • Cabeçalhos e valores alinhados à esquerda (padrão 21); dicas só com mouse (padrão 2), pela
//   `DicaDaGrade` nas células e pela `Dica` nos controles.
// • A tabela e o gráfico ficam lado a lado pela LARGURA DA ABA (padrão 19), e não da janela:
//   o menu do portal ocupa parte dela. Abaixo disso, um dos dois por vez, como no modelo.
// • O gráfico não usa a `MolduraGrafico` do modelo (que traz a planilha de lá): é um quadro
//   simples com título, a régua explicada e o `BarrasRanking`, que conta quantas barras cabem
//   pela altura do quadro (`AlturaDoCorpoDoGrafico`).

/** A posição e o nome, fixados à esquerda. */
const LARGURA_DA_POSICAO = 44
const LARGURA_DA_UNIDADE = 204
const FIXAS = { left: ['posicao', 'unidade'] }
/** A largura do gráfico ao lado da tabela. */
const LARGURA_DO_GRAFICO = 360
/**
 * A partir desta largura da aba (px), tabela e gráfico lado a lado: a tabela precisa de 768 px
 * próprios (abaixo disso o `DataReport` vira cartões) mais o gráfico e o espaço entre os dois.
 */
const LARGURA_LADO_A_LADO = 768 + LARGURA_DO_GRAFICO + 8

const larguraDoIndice = (mostrar: Mostrar) =>
  mostrar === 'reais' || mostrar === 'amais' ? 128 : 116

/** A coluna vazia que guarda o lugar das colunas fora da janela (como no modelo). */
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

/** A ordem da tabela: guarda a CHAVE do índice, e não a posição da coluna (como no modelo). */
type Ordem = { chave: string; sentido: SentidoDaOrdem } | 'alfabetica'

interface OpcaoComDica<T> {
  value: T
  label: string
  dica?: string
}

const MOSTRAR: OpcaoComDica<Mostrar>[] = [
  {
    value: 'pct',
    label: '% fat.',
    dica: 'O pago no índice dividido pelo faturamento da linha, só nos meses com faturamento',
  },
  { value: 'reais', label: 'R$', dica: 'O pago no índice, no período' },
  {
    value: 'delta',
    label: 'Δ média',
    dica: 'A distância do % do faturamento até a média das linhas, em pontos percentuais',
  },
  {
    value: 'amais',
    label: 'A mais',
    dica: 'O que se pagou acima do menor preço da rede no mês, nas mesmas compras',
  },
]

const NOME_DO_MOSTRAR: Record<Mostrar, string> = {
  pct: '% do faturamento',
  reais: 'R$ pago',
  delta: 'Δ média (p.p.)',
  amais: 'A mais (acima do melhor preço)',
}

// A conta da coluna de cada índice, para a dica do cabeçalho (pedido do usuário, 07/12/2026).
const CONTA_DO_MOSTRAR: Record<Mostrar, string> = {
  pct: 'Conta: pago no índice nos meses com faturamento ÷ faturamento desses meses.',
  reais: 'Conta: Σ preço × quantidade dos itens do índice.',
  delta: 'Conta: % do faturamento da linha − média das linhas (pago somado ÷ faturamento somado).',
  amais: 'Conta: pago − o que as mesmas compras custariam pelo menor preço da rede no mês.',
}

const LINHAS: OpcaoComDica<ColunasPor>[] = [
  { value: 'operacao', label: 'Operação' },
  { value: 'regiao', label: 'Região' },
  { value: 'estado', label: 'Estado' },
]

const ROTULO_DAS_LINHAS: Record<ColunasPor, [string, string]> = {
  operacao: ['Operação', 'operações'],
  regiao: ['Região', 'regiões'],
  estado: ['Estado', 'estados'],
}

const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`

/** O texto do número na medida mostrada. */
function textoDoValor(v: number, mostrar: Mostrar): string {
  if (mostrar === 'pct') return formatPercentual(v)
  if (mostrar === 'delta') return fmtPontos(Math.abs(v) < 5e-7 ? 0 : v)
  return formatMoedaCurta(v)
}

/** A dica de uma célula: todos os números da linha naquele índice. */
function dicaDaCelula(
  l: LinhaPorIndice,
  j: number,
  indice: IndiceEscolhivel,
  media: MediaDoIndice | undefined
): string {
  const m = l.medidas[j]
  const partes = [`${l.nome} · ${indice.rotulo}`]
  if (!m) {
    partes.push('Não comprou no período.')
    return partes.join('\n')
  }
  partes.push(`Pago: ${formatMoeda(m.pago)}`)
  const pct = pctDaLinha(l, j)
  if (pct === null) partes.push('% do faturamento: sem faturamento no DW')
  else
    partes.push(
      `% do faturamento: ${formatPercentual(pct)}${media?.pct != null ? ` (média das linhas ${formatPercentual(media.pct)})` : ''}`
    )
  if (m.pagoComFat < m.pago - 0.005)
    partes.push(`Meses sem faturamento: ${formatMoeda(m.pago - m.pagoComFat)} fora do %`)
  partes.push(`A mais: ${formatMoeda(m.pago - m.pelo)} acima do menor preço da rede`)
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
}: {
  linha: LinhaPorIndice
  coluna: number
  indice: IndiceEscolhivel
  mostrar: Mostrar
  media: MediaDoIndice | undefined
  extremos: { menor: number; maior: number } | null
}) {
  const v = valorDaCelula(linha, coluna, mostrar, media)
  const dica = dicaDaCelula(linha, coluna, indice, media)
  if (v === null) {
    return (
      <span className="text-muted-foreground" data-dica={dica}>
        {TRACO}
      </span>
    )
  }
  if (mostrar === 'delta') {
    // O tom pela distância RELATIVA à média (os degraus 2%, 5%, 10% e 20% da Comparativos):
    // 1 p.p. é muito no Camarão (média ~4%) e pouco no total (~18%).
    const pct = pctDaLinha(linha, coluna)
    const rel = pct !== null && media?.pct ? pct / media.pct - 1 : null
    return (
      <span
        className={cn(
          'inline-block whitespace-nowrap rounded px-1.5 py-0.5 tabular-nums',
          tomDaDistancia(rel)
        )}
        data-dica={dica}
      >
        {textoDoValor(v, mostrar)}
      </span>
    )
  }
  // O menor em verde e o maior em vermelho (custo: menor é melhor), no % e no A mais. No R$ não:
  // a loja maior paga mais, e o vermelho diria outra coisa.
  const menor = extremos !== null && Math.abs(v - extremos.menor) < 1e-9
  const maior = extremos !== null && Math.abs(v - extremos.maior) < 1e-9
  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        menor && 'font-semibold text-success',
        maior && 'font-semibold text-destructive'
      )}
      data-dica={
        dica + (menor ? '\nO menor deste índice.' : maior ? '\nO maior deste índice.' : '')
      }
    >
      {textoDoValor(v, mostrar)}
    </span>
  )
}

/** O ⚠ ao lado do nome: o pago do plano passa de metade do faturamento do DW. */
function AlertaDeFaturamento({ linha }: { linha: LinhaPorIndice }) {
  if (linha.pctDoPlano === null || linha.pctDoPlano <= PCT_DUVIDOSO) return null
  return (
    <span
      role="img"
      aria-label="Faturamento a conferir"
      className="inline-flex shrink-0 text-warning"
      data-dica={`O pago no plano é ${formatPercentual(linha.pctDoPlano)} do faturamento no DW — mais da metade. Confira o faturamento e os preços lançados${linha.lojas.length > 1 ? ' das lojas' : ' da loja'}.`}
    >
      <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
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
}: {
  linha: LinhaPorIndice
  indices: readonly IndiceEscolhivel[]
  mostrar: Mostrar
  medias: readonly MediaDoIndice[]
  extremos: readonly ({ menor: number; maior: number } | null)[]
}) {
  const alerta = linha.pctDoPlano !== null && linha.pctDoPlano > PCT_DUVIDOSO
  return (
    <div className="flex flex-col gap-2 p-3">
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="shrink-0 tabular-nums text-xs text-muted-foreground">{linha.posicao}</span>
        <span className="min-w-0 truncate text-sm font-semibold">{linha.nome}</span>
        {linha.lojas.length > 1 && (
          <span className="shrink-0 text-xs text-muted-foreground">· {linha.lojas.length}</span>
        )}
      </div>
      {alerta && (
        <p className="flex items-start gap-1.5 text-xs text-warning">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />O pago no plano é{' '}
          {formatPercentual(linha.pctDoPlano)} do faturamento no DW: confira o faturamento.
        </p>
      )}
      <dl className="flex flex-col gap-1 text-sm">
        {indices.map((e, j) => (
          <div key={e.chave} className="flex min-w-0 items-center gap-3">
            <dt className="w-32 min-w-0 shrink-0 truncate text-xs text-muted-foreground">
              {e.rotulo}
            </dt>
            <dd className="min-w-0">
              <Celula
                linha={linha}
                coluna={j}
                indice={e}
                mostrar={mostrar}
                media={medias[j]}
                extremos={extremos[j] ?? null}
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
  preencher,
  children,
}: {
  titulo: string
  subtitulo: string
  preencher: boolean
  children: ReactNode
}) {
  const { ref: refDoCorpo, altura } = useTamanho<HTMLDivElement>()
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3 sm:p-4',
        preencher && 'h-full min-h-0'
      )}
      data-tour="dashboard-preco-por-indice-grafico"
    >
      <div className="min-w-0">
        <h3 className="truncate text-sm font-semibold text-foreground">{titulo}</h3>
        <p className="text-xs text-muted-foreground">{subtitulo}</p>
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
  operacoes: OperacaoDoEscopo[]
  /** A escolha vive na tela, e não aqui: trocar de aba não pode perdê-la (como no modelo). */
  indices: string[] | null
  onIndicesChange: (chaves: string[]) => void
  compacto: boolean
  comTour: boolean
}

export function AbaPorIndice({
  consulta,
  operacoes,
  indices,
  onIndicesChange,
  compacto,
  comTour,
}: Props) {
  const q = usePorIndice(consulta)
  const comHover = useComHover()
  const [cheia, setCheia] = useState(false)
  const [mostrar, setMostrar] = useState<Mostrar>('pct')
  const [linhasPor, setLinhasPor] = useState<ColunasPor>('operacao')
  const [comGrafico, setComGrafico] = useState(true)
  // Quando tabela e gráfico não cabem lado a lado, um de cada vez com a altura inteira (como no
  // modelo). Estado separado do `comGrafico`: quem escolheu "Só a tabela" na tela larga não
  // reabre no gráfico ao estreitar, e vice-versa.
  const [vistaEstreita, setVistaEstreita] = useState<'tabela' | 'grafico'>('tabela')
  const [ajustesAbertos, setAjustesAbertos] = useState(false)
  // `null` = ninguém clicou ainda; a aba abre ordenada pelo primeiro índice, do maior.
  const [ordemEscolhida, setOrdemEscolhida] = useState<Ordem | null>(null)
  const { ref: refDaRaiz, largura } = useTamanho<HTMLDivElement>()
  const larga = !compacto && (largura === 0 || largura >= LARGURA_LADO_A_LADO)

  const itensDoPlano = useMemo(() => q.data?.itens ?? [], [q.data])
  const lojas = useMemo(() => q.data?.lojas ?? [], [q.data])
  const escolhiveis = useMemo(() => indicesEscolhiveis(itensDoPlano), [itensDoPlano])
  // Sempre na ordem do PLANO: coluna que muda de lugar conforme a ordem dos cliques não se acha.
  const escolhidos = useMemo(() => {
    const pedidas = new Set(indices ?? indicesPadrao(escolhiveis))
    return escolhiveis.filter((e) => pedidas.has(e.chave))
  }, [indices, escolhiveis])
  const chavesEscolhidas = useMemo(() => escolhidos.map((e) => e.chave), [escolhidos])

  const opcoes = useMemo<MultiSelectOption[]>(
    () =>
      escolhiveis.map((e) => ({
        value: e.chave,
        label: e.rotulo,
        description:
          e.grupo === 'Plano'
            ? e.codigo === 'todas'
              ? 'todas as categorias'
              : `categoria ${e.codigo}`
            : e.codigo,
        group: e.grupo,
      })),
    [escolhiveis]
  )

  const grupos = useMemo(
    () =>
      colunasDaComparacao(
        lojas.map((l) => l.loja),
        operacoes,
        linhasPor
      ),
    [lojas, operacoes, linhasPor]
  )
  const semOrdem = useMemo(
    () => linhasPorIndice(lojas, grupos, escolhidos, itensDoPlano.length),
    [lojas, grupos, escolhidos, itensDoPlano.length]
  )
  const mostrarExibido = useDeferredValue(mostrar)
  const medias = useMemo(
    () => mediasDasLinhas(semOrdem, escolhidos.length),
    [semOrdem, escolhidos.length]
  )
  const extremos = useMemo(
    () => escolhidos.map((_, j) => extremosDaColuna(semOrdem, j, mostrarExibido, medias[j])),
    [escolhidos, semOrdem, mostrarExibido, medias]
  )

  const ordem = useMemo<Ordem>(
    () =>
      ordemEscolhida ??
      (chavesEscolhidas[0] ? { chave: chavesEscolhidas[0], sentido: 'desc' } : 'alfabetica'),
    [ordemEscolhida, chavesEscolhidas]
  )
  // −1 na ordem alfabética, ou quando o índice que ordenava saiu da escolha.
  const colunaOrdenada = ordem === 'alfabetica' ? -1 : chavesEscolhidas.indexOf(ordem.chave)
  const linhas = useMemo(() => {
    const base =
      colunaOrdenada < 0 || ordem === 'alfabetica'
        ? semOrdem
        : ordenarPorValor(
            semOrdem,
            (l) => valorDaCelula(l, colunaOrdenada, mostrarExibido, medias[colunaOrdenada]),
            ordem.sentido
          )
    return base.map((l, i) => ({ ...l, posicao: i + 1 }))
  }, [semOrdem, ordem, colunaOrdenada, mostrarExibido, medias])

  const alternarOrdem = useCallback(
    (chave: string) =>
      setOrdemEscolhida((atual) => {
        const vigente =
          atual ??
          (chavesEscolhidas[0]
            ? { chave: chavesEscolhidas[0], sentido: 'desc' as const }
            : 'alfabetica')
        if (vigente === 'alfabetica' || vigente.chave !== chave) return { chave, sentido: 'desc' }
        return vigente.sentido === 'desc' ? { chave, sentido: 'asc' } : 'alfabetica'
      }),
    [chavesEscolhidas]
  )

  // A janela de colunas (a mesma da Comparativos): com muitos itens marcados, só as colunas à
  // vista são desenhadas.
  const larguras = useMemo(
    () => escolhidos.map(() => larguraDoIndice(mostrarExibido)),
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
      // A posição no ranking não é valor: sem calculadora.
      meta: { width: LARGURA_DA_POSICAO, mobile: 'hidden', calculadora: false, label: '#' },
      cell: ({ row }) => (
        <span className="tabular-nums text-xs text-muted-foreground">{row.original.posicao}</span>
      ),
    }
    const unidade: ColumnDef<LinhaPorIndice, unknown> = {
      id: 'unidade',
      header: singular,
      accessorFn: (l) => l.nome,
      size: LARGURA_DA_UNIDADE,
      meta: { width: LARGURA_DA_UNIDADE, mobile: 'primary', calculadora: false },
      cell: ({ row }) => {
        const l = row.original
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="min-w-0 truncate font-medium"
              data-dica={l.lojas.length > 1 ? `${l.nome}: ${l.lojas.join(', ')}` : l.nome}
            >
              {l.nome}
            </span>
            {l.lojas.length > 1 && (
              <span className="shrink-0 text-xs font-normal text-muted-foreground">
                · {l.lojas.length}
              </span>
            )}
            <AlertaDeFaturamento linha={l} />
          </span>
        )
      },
    }
    const dosIndices = escolhidos.map<ColumnDef<LinhaPorIndice, unknown>>((e, j) => {
      const ativa = colunaOrdenada === j
      return {
        id: `indice-${e.chave}`,
        meta: { width: larguraDoIndice(mostrarExibido), calculadora: false },
        accessorFn: (l) => valorDaCelula(l, j, mostrarExibido, medias[j]),
        header: () => (
          // `max-w` no rótulo: `meta.width` é piso, e a coluna cresceria até caber o nome
          // inteiro (a lição do modelo). O nome inteiro fica na dica.
          <button
            type="button"
            onClick={() => alternarOrdem(e.chave)}
            aria-label={`Ordenar por ${e.rotulo}`}
            data-dica={`${e.grupo === 'Plano' ? '' : `${e.codigo} `}${e.rotulo}: ${NOME_DO_MOSTRAR[mostrarExibido]}.\n${CONTA_DO_MOSTRAR[mostrarExibido]}\nClique para ordenar.`}
            className={cn(
              'group/ordem flex w-full items-center gap-1 text-left transition-colors duration-fast ease-default hover:text-foreground',
              ativa && 'text-foreground'
            )}
          >
            <span className="min-w-0 max-w-[6.5rem] truncate">{e.rotulo}</span>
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
            media={medias[j]}
            extremos={extremos[j] ?? null}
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
    larguras,
    janelaExibida,
  ])

  // O gráfico segue a coluna que ordena; sem ordenação, o primeiro índice.
  const foco = colunaOrdenada < 0 ? 0 : colunaOrdenada
  const indiceDoFoco = escolhidos[foco]
  const reguaDoGrafico = reguaDaColuna(medias[foco], mostrarExibido)
  const itensDoGrafico = useMemo<ItemRanking[]>(() => {
    if (!indiceDoFoco) return []
    return linhas.flatMap((l) => {
      const v = valorDaCelula(l, foco, mostrarExibido, medias[foco])
      if (v === null) return []
      return [
        {
          chave: l.chave,
          rotulo: l.nome,
          valor: v,
          valorFormatado: textoDoValor(v, mostrarExibido),
        },
      ]
    })
  }, [linhas, foco, mostrarExibido, medias, indiceDoFoco])

  const exportar = async () => {
    type L = LinhaPorIndice | 'media'
    const colunasExcel: ColunaDoExcel<L>[] = [
      {
        titulo: 'Posição',
        largura: 8,
        formato: 'numero',
        valor: (l) => (l === 'media' ? null : l.posicao),
      },
      {
        titulo: singular,
        largura: 30,
        valor: (l) => (l === 'media' ? 'Média das linhas' : l.nome),
      },
      ...(linhasPor === 'operacao'
        ? []
        : [
            {
              titulo: 'Lojas',
              largura: 8,
              formato: 'numero' as const,
              valor: (l: L) => (l === 'media' ? null : l.lojas.length),
            },
          ]),
      {
        titulo: 'Faturamento (meses com faturamento)',
        largura: 20,
        formato: 'moeda',
        valor: (l) => (l === 'media' ? null : l.faturamento),
      },
      ...escolhidos.flatMap((e, j): ColunaDoExcel<L>[] => {
        const nome = e.grupo === 'Plano' ? e.rotulo : `${e.codigo} ${e.rotulo}`
        return [
          {
            titulo: `${nome} · Pago`,
            largura: 16,
            formato: 'moeda',
            valor: (l) =>
              l === 'media' ? (medias[j]?.reais ?? null) : (l.medidas[j]?.pago ?? null),
          },
          {
            titulo: `${nome} · % do faturamento`,
            largura: 14,
            formato: 'pct',
            valor: (l) => (l === 'media' ? (medias[j]?.pct ?? null) : pctDaLinha(l, j)),
          },
          {
            titulo: `${nome} · A mais`,
            largura: 16,
            formato: 'moeda',
            valor: (l) => {
              if (l === 'media') return medias[j]?.amais ?? null
              const m = l.medidas[j]
              return m ? m.pago - m.pelo : null
            },
          },
        ]
      }),
    ]
    const ordenado =
      colunaOrdenada >= 0 && indiceDoFoco ? ` · ordenado por ${indiceDoFoco.rotulo}` : ''
    try {
      await exportarTabelaDoCartao<L>(
        'Por índice',
        `Linhas por ${singular.toLowerCase()} · ${NOME_DO_MOSTRAR[mostrar]}${ordenado} · média das linhas: no %, pago somado ÷ faturamento somado; em R$ e A mais, a média simples`,
        colunasExcel,
        ['media', ...linhas],
        consulta
      )
    } catch (e) {
      console.error('[dashboard-preco] exportar por índice:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  if (q.error && !q.isFetching)
    return (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem="Pago por loja e índice (DW)"
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )

  const carregando = q.isFetching && !q.data
  const comDica = <T extends string>(opcoes: OpcaoComDica<T>[]): SegmentedControlOption<T>[] =>
    opcoes.map(({ value, label, dica }) =>
      comHover && dica ? { value, label, tooltip: dica } : { value, label }
    )

  const seletorDeIndices = (
    <MultiSelect
      options={opcoes}
      value={chavesEscolhidas}
      // A ordem das colunas é a do PLANO, e não a dos cliques.
      onChange={(v) => {
        const marcadas = new Set(v)
        onIndicesChange(escolhiveis.filter((e) => marcadas.has(e.chave)).map((e) => e.chave))
      }}
      label="Índices"
      placeholder="Escolher índices"
      searchable
      // "Selecionar todas" do SDK (pedido do usuário, 04/12/2026): segue a busca — com o campo
      // preenchido, marca só o que está à vista. A janela de colunas segura as ~130 colunas.
      selectAll
      searchPlaceholder="Buscar categoria ou item…"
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
      data-tour="dashboard-preco-por-indice-controles"
    >
      <div className="col-span-2 @3xl:w-[15rem]">{seletorDeIndices}</div>
      <Escolha<Mostrar>
        value={mostrar}
        onChange={setMostrar}
        ariaLabel="O que cada coluna mostra"
        rotulo="Mostrar"
        options={comDica(MOSTRAR)}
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
            onChange={(v) =>
              setOrdemEscolhida(
                v === ORDEM_DA_LISTA
                  ? 'alfabetica'
                  : { chave: v, sentido: ordem === 'alfabetica' ? 'desc' : ordem.sentido }
              )
            }
            ariaLabel="Ordenar por"
            rotulo="Ordenar por"
            forma="select"
            options={[
              { value: ORDEM_DA_LISTA, label: 'ordem da lista' },
              ...escolhidos.map((e) => ({ value: e.chave, label: e.rotulo })),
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
          className="[@media(hover:none)]:h-11"
          onClick={() => setAjustesAbertos(true)}
          aria-label="Abrir os ajustes da tabela"
        >
          <SlidersHorizontal className="mr-1.5 h-4 w-4" aria-hidden />
          Ajustes
          <span className="ml-1.5 text-xs text-muted-foreground">
            {plural(escolhidos.length, 'índice', 'índices')}
          </span>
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
            Uma linha por {singular.toLowerCase()} e uma coluna por índice escolhido. Clique no nome
            de um índice para ordenar do maior para o menor; de novo, do menor para o maior; e uma
            terceira vez para voltar à ordem da lista.
          </span>
          <span>
            <b>% fat.</b> = o pago no índice ÷ o faturamento, só nos meses com faturamento.{' '}
            <b>Verde</b> marca o menor e <b>vermelho</b> o maior da coluna (no % e no A mais).
          </span>
          <span>
            A linha do topo é a <b>média das linhas</b>: no %, o pago somado ÷ o faturamento somado;
            em R$ e A mais, a média simples. É ela a régua tracejada do gráfico.
          </span>
          <span>
            <b>⚠</b> ao lado do nome: o pago no plano passa de metade do faturamento no DW — confira
            o faturamento da loja.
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

  const ordenadoPor =
    colunaOrdenada >= 0 && indiceDoFoco ? ` · ordenado por ${indiceDoFoco.rotulo}` : ''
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
        description="As operações escolhidas não compraram itens do plano nos meses escolhidos."
      />
    )

  const grade = (
    <DataReport<LinhaPorIndice>
      title="Lojas por índice"
      titleExtra={comHover ? legenda : undefined}
      subtitle={`${plural(linhas.length, singular.toLowerCase(), pluralDasLinhas)} · ${plural(escolhidos.length, 'índice', 'índices')} · ${formatPeriodo(consulta.de, consulta.ate)}${ordenadoPor}`}
      data={carregando ? [] : linhas}
      columns={colunas}
      loading={carregando}
      getRowId={(l) => l.chave}
      fillHeight={preencher}
      enableSorting={false}
      pageSize={500}
      countNoun={pluralDasLinhas}
      fullscreenToggle={false}
      columnPinning={FIXAS}
      // A régua de cada coluna no alto (proposta A, como no modelo): é uma MÉDIA, não um total —
      // nenhum número da aba se soma (padrão 3). Mantida aqui por decisão do usuário (04/12/2026).
      summaryRow={() => {
        const saida: Partial<Record<string, ReactNode>> = {
          unidade: <span className="text-xs font-semibold">Média das linhas</span>,
        }
        escolhidos.forEach((e, j) => {
          const v = reguaDaColuna(medias[j], mostrarExibido)
          saida[`indice-${e.chave}`] =
            v === null ? (
              <span className="text-muted-foreground">{TRACO}</span>
            ) : (
              <span className="tabular-nums">{textoDoValor(v, mostrarExibido)}</span>
            )
        })
        return saida
      }}
      // Os cartões só no celular: o `DataReport` monta os cartões escondidos também na tabela, e
      // com todos os índices marcados eram 94 × 127 linhas a mais (50 mil elementos, ~2 s).
      renderCard={
        compacto
          ? (l) => (
              <CartaoDaLinha
                linha={l}
                indices={escolhidos}
                mostrar={mostrarExibido}
                medias={medias}
                extremos={extremos}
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
    <TelaCheia ativa={cheia} onSair={() => setCheia(false)} className="gap-2 p-2 md:p-4">
      <div
        ref={refDaRaiz}
        className={cn('flex flex-col gap-2', preencher ? 'min-h-0 flex-1' : 'shrink-0')}
        data-tour={comTour ? 'dashboard-preco-por-indice' : undefined}
      >
        {/* O `@container` fica NESTA linha, e não na raiz da aba: ele prenderia o
            `position: fixed` da tela cheia (a nota do modelo). */}
        <div className="@container flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
          {larga && controles}
          {escolhaDaVista}
        </div>
        {!larga && ajustes}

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
                titulo={
                  indiceDoFoco.grupo === 'Plano'
                    ? indiceDoFoco.rotulo
                    : `${indiceDoFoco.codigo} ${indiceDoFoco.rotulo}`
                }
                subtitulo={`${plural(itensDoGrafico.length, singular.toLowerCase(), pluralDasLinhas)} na ordem da tabela, em ${NOME_DO_MOSTRAR[mostrarExibido]}. A régua tracejada é ${mostrarExibido === 'delta' ? 'a média, no zero' : 'a média das linhas'}.`}
                preencher={preencher}
              >
                <BarrasRanking
                  itens={itensDoGrafico}
                  preencherAltura={preencher}
                  referencia={reguaDoGrafico}
                  referenciaFormatada={
                    reguaDoGrafico === null
                      ? undefined
                      : textoDoValor(reguaDoGrafico, mostrarExibido)
                  }
                  rotuloReferencia="Média"
                  substantivoPlural={pluralDasLinhas}
                />
              </QuadroDoGrafico>
            </div>
          )}
        </div>
      </div>
    </TelaCheia>
  )
}
