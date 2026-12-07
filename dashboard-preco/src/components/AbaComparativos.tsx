import { useCallback, useDeferredValue, useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Info,
  Search,
} from 'lucide-react'
import {
  Button,
  DataReport,
  EmptyState,
  Input,
  toast,
  type ColumnDef,
  type SegmentedControlOption,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useGraficoLojas, useVisaoGeral } from '../api/dashboard-preco'
import {
  achatarArvore,
  filtrarArvore,
  idsDosGrupos,
  itensDe,
  paraBusca,
  quantosItens,
  type LinhaDaArvore,
} from '../arvore'
import {
  arvoreDaComparacao,
  celulaDoItem,
  celulaDosItens,
  colunasDaComparacao,
  GANHO_MINIMO,
  itensComparados,
  lojasComPlano,
  NOME_DA_REFERENCIA,
  resumoDasColunas,
  daLojaNoPeriodo,
  resumosDasColunas,
  tomDaDistancia,
  type Celula,
  type ColunaDaComparacao,
  type ColunasPor,
  type ItemComparado,
  type Mostrar,
  type Referencia,
} from '../comparativos'
import { exportarTabelaDoCartao, type ColunaDoExcel } from '../exportar'
import { fmtVariacao, TRACO } from '../formato'
import { formatMoeda, formatMoedaCurta, formatPeriodo, formatUnidade } from '../helpers'
import { useCabeOResumo } from '../hooks/use-cabe-o-resumo'
import { useComHover } from '../hooks/use-com-hover'
import { useJanelaDeColunas } from '../hooks/use-janela-de-colunas'
import { recortar, somaDeLarguras } from '../janela-de-colunas'
import type { Consulta, OperacaoDoEscopo } from '../types'
import { CartoesDoResumo } from './CartoesDoResumo'
import { Dica } from './Dica'
import { DicaDaGrade } from './DicaDaGrade'
import { Escolha } from './Escolha'
import { MensagemErro } from './MensagemErro'

// A aba Comparativos (docs/conceito.md §23; proposta A de
// docs/artefatos/comparativos-propostas.html, escolha do usuário em 04/12/2026): a comparação
// ENTRE AS LOJAS ESCOLHIDAS, no modelo da Comparativos do Dashboard de Contas — o plano
// (categoria → item) nas linhas, uma coluna por operação, região ou estado, cada uma contra a
// média, a melhor ou a pior loja da seleção. As contas estão em `src/comparativos.ts`.
//
// ── A DICA É UMA SÓ PARA A GRADE ────────────────────────────────────────────
//
// Com as 94 lojas e os itens abertos são dezenas de milhares de células: uma `Tooltip` por
// célula congelava a tela no modelo. Cada célula leva o texto em `data-dica`, e a `DicaDaGrade`
// (cópia do modelo) mostra uma dica só. Em tela de toque ela não é montada (padrão 2): o rótulo
// das colunas e a FAQ explicam os números.
//
// ── NO CELULAR, A TABELA ────────────────────────────────────────────────────
//
// O dado é uma matriz (itens × lojas): o cartão por linha do `DataReport` teria centenas de
// campos atrás do "ver mais". `mobileLayout="table"` mantém a grade com rolagem lateral e o nome
// fixo à esquerda (justificado no PRD, como a exceção que o SDK prevê).

interface OpcaoComDica<T> {
  value: T
  label: string
  dica: string
}
const REFERENCIAS: OpcaoComDica<Referencia>[] = [
  {
    value: 'media',
    label: 'Média',
    dica: 'O preço médio das lojas escolhidas: o pago somado dividido pela quantidade somada',
  },
  { value: 'melhor', label: 'Melhor', dica: 'O menor preço do item entre as lojas escolhidas' },
  { value: 'pior', label: 'Pior', dica: 'O maior preço do item entre as lojas escolhidas' },
]
const MOSTRAR: OpcaoComDica<Mostrar>[] = [
  { value: 'preco', label: 'Preço', dica: 'O preço médio da loja: pago ÷ quantidade' },
  { value: 'delta', label: 'Δ', dica: 'Quanto o preço está acima (+) ou abaixo (−) da referência' },
  {
    value: 'ganho',
    label: 'Ganho R$',
    dica: 'Quanto a loja economizaria pagando o preço da referência',
  },
  { value: 'tudo', label: 'Tudo', dica: 'Preço, Δ e Ganho R$, em três colunas' },
]
const COLUNAS: SegmentedControlOption<ColunasPor>[] = [
  { value: 'operacao', label: 'Operação' },
  { value: 'regiao', label: 'Região' },
  { value: 'estado', label: 'Estado' },
]
const ACIMA_DA: Record<Referencia, string> = {
  media: 'da média das lojas',
  melhor: 'da melhor loja',
  pior: 'da pior loja',
}
const NOME_COLUNAS: Record<ColunasPor, string> = {
  operacao: 'operação',
  regiao: 'região',
  estado: 'estado',
}
const NOME_MOSTRAR: Record<Mostrar, string> = {
  preco: 'Preço',
  delta: 'Δ',
  ganho: 'Ganho R$',
  tudo: 'Preço, Δ e Ganho R$',
}

type Sub = 'preco' | 'delta' | 'ganho'
const SUBS: Record<Mostrar, Sub[]> = {
  preco: ['preco'],
  delta: ['delta'],
  ganho: ['ganho'],
  tudo: ['preco', 'delta', 'ganho'],
}
const TITULO_SUB: Record<Sub, string> = { preco: 'Preço', delta: 'Δ', ganho: 'Ganho R$' }
const LARGURA_SUB: Record<Sub, number> = { preco: 104, delta: 88, ganho: 124 }

// As dicas dos cabeçalhos (pedido do usuário, 07/12/2026): o que a coluna é e a conta, pela
// `DicaDaGrade` (`data-dica`, só com mouse). No celular, a FAQ explica as mesmas contas.
function dicaDoSub(sub: Sub, referencia: Referencia): string {
  const ref = NOME_DA_REFERENCIA[referencia]
  if (sub === 'preco')
    return 'O preço médio que a coluna pagou no item, no período. Na linha da categoria, o pago.\nConta: pago ÷ quantidade (sem quantidade, a média dos preços lançados).'
  if (sub === 'delta')
    return `Quanto o preço está acima (+) ou abaixo (−) de ${ref}.\nConta: preço ÷ referência − 1. Na categoria: pago ÷ o que as mesmas quantidades custariam na referência − 1.`
  return `Quanto a coluna economizaria pagando o preço de referência (${ref}): + é economia possível; − é o que ela já economiza. Abaixo de R$ 100, fica em branco.\nConta: (preço − referência) × quantidade.`
}

const DICA_DA_REF: Record<Referencia, string> = {
  media:
    'O preço médio das lojas escolhidas que compraram o item; quem compra mais pesa mais.\nConta: pago somado ÷ quantidade somada.',
  melhor: 'O menor preço médio do item entre as lojas escolhidas.',
  pior: 'O maior preço médio do item entre as lojas escolhidas.',
}

/** O título com a dica, para a `DicaDaGrade`. */
const tituloComDica = (titulo: string, dica: string) => () => (
  <span className="[@media(hover:hover)]:cursor-help" data-dica={dica}>
    {titulo}
  </span>
)
/** Coluna de região ou estado com um número só: largura para o nome e a contagem. */
const LARGURA_MIN_GRUPO = 112

const RECUO_ITEM = 'pl-8'
const LARGURA_REF = 100
const LARGURA_NOME = 320
const LARGURA_NOME_COMPACTO = 180

/** A coluna vazia que guarda o lugar das colunas fora da janela (como no modelo). */
const espacador = (qual: 'antes' | 'depois', largura: number): ColumnDef<Linha, unknown> => ({
  id: `espaco-${qual}`,
  header: '',
  meta: { width: largura, calculadora: false },
  cell: () => null,
})

type Linha = LinhaDaArvore<ItemComparado>

/** `+R$ 1,4 mil` / `−R$ 820,00`. */
function fmtGanho(v: number): string {
  const t = formatMoedaCurta(Math.abs(v))
  return v > 0 ? `+${t}` : v < 0 ? `−${t}` : t
}

/** Δ sem o “−0%” do arredondamento. */
const fmtDelta = (d: number) => fmtVariacao(Math.abs(d) < 0.0005 ? 0 : d)

const precoTexto = (v: number) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** O texto da dica de uma célula: todos os números da coluna na linha. */
function dicaDaCelula(
  coluna: ColunaDaComparacao,
  linha: string,
  c: Celula,
  ref: number | null,
  referencia: Referencia,
  medida: string
): string {
  const u = formatUnidade(medida)
  const partes = [`${coluna.nome} · ${linha}`]
  if (c.preco !== null) partes.push(`Preço: ${formatMoeda(c.preco)}${u ? ` por ${u}` : ''}`)
  partes.push(`Pago: ${formatMoeda(c.pago)}`)
  if (ref !== null)
    partes.push(`Referência (${NOME_DA_REFERENCIA[referencia]}): ${formatMoeda(ref)}`)
  if (c.d !== null) partes.push(`Δ: ${fmtDelta(c.d)} contra ${NOME_DA_REFERENCIA[referencia]}`)
  else partes.push('Sem referência: o item foi comprado por uma loja só.')
  if (c.ganho !== null)
    partes.push(
      c.ganho >= 0
        ? `Ganho: ${formatMoeda(c.ganho)} se pagasse a referência`
        : `Já economiza ${formatMoeda(-c.ganho)} contra a referência`
    )
  if (coluna.lojas.length > 1) partes.push(`${coluna.lojas.length} lojas somadas`)
  return partes.join('\n')
}

function CelulaDaColuna({
  c,
  sub,
  ehGrupo,
  dica,
}: {
  c: Celula | null
  sub: Sub
  ehGrupo: boolean
  dica: string
}) {
  if (!c)
    return (
      <span className="text-muted-foreground" data-dica="Não comprou no período.">
        {TRACO}
      </span>
    )
  if (sub === 'preco') {
    if (ehGrupo || c.preco === null)
      return (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground" data-dica={dica}>
          {formatMoedaCurta(c.pago)}
        </span>
      )
    return (
      <span className="tabular-nums" data-dica={dica}>
        {precoTexto(c.preco)}
      </span>
    )
  }
  if (c.d === null)
    return (
      <span className="text-muted-foreground" data-dica={dica}>
        {TRACO}
      </span>
    )
  if (sub === 'delta')
    return (
      <span
        className={cn(
          'inline-block whitespace-nowrap rounded px-1.5 py-0.5 tabular-nums',
          tomDaDistancia(c.d)
        )}
        data-dica={dica}
      >
        {fmtDelta(c.d)}
      </span>
    )
  const pequeno = c.ganho === null || Math.abs(c.ganho) < GANHO_MINIMO
  return (
    <span
      className={cn(
        'inline-block whitespace-nowrap rounded px-1.5 py-0.5 tabular-nums',
        !pequeno && tomDaDistancia(c.d)
      )}
      data-dica={dica}
    >
      {pequeno ? '' : fmtGanho(c.ganho!)}
    </span>
  )
}

interface Props {
  consulta: Consulta
  operacoes: OperacaoDoEscopo[]
  compacto: boolean
  comTour: boolean
}

export function AbaComparativos({ consulta, operacoes, compacto, comTour }: Props) {
  const q = useGraficoLojas(consulta)
  // A mesma consulta da Visão geral (já em cache): o faturamento e os preços fora do padrão de
  // cada loja, para o resumo das colunas.
  const vg = useVisaoGeral(consulta)
  const porLoja = useMemo(() => (vg.data ? daLojaNoPeriodo(vg.data) : undefined), [vg.data])
  const [referencia, setReferencia] = useState<Referencia>('media')
  const [mostrar, setMostrar] = useState<Mostrar>('tudo')
  const [por, setPor] = useState<ColunasPor>('operacao')
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(() => new Set())
  const [termo, setTermo] = useState('')
  // O resumo abre sozinho com até 8 colunas (como no modelo) e enquanto a grade, com ele aberto,
  // ainda mostra 5 linhas (padrão 10); depois do botão, vale a escolha do usuário.
  const [resumoEscolhido, setResumoEscolhido] = useState<boolean | null>(null)
  const [areaDaAba, setAreaDaAba] = useState<HTMLDivElement | null>(null)
  const [topoDaAba, setTopoDaAba] = useState<HTMLDivElement | null>(null)
  const [faixa, setFaixa] = useState<HTMLDivElement | null>(null)
  const cabeOResumo = useCabeOResumo(areaDaAba, topoDaAba, faixa, !compacto)
  const comHover = useComHover()

  const itensDoGrafico = useMemo(() => q.data?.itens ?? [], [q.data])
  const lojas = useMemo(() => lojasComPlano(itensDoGrafico), [itensDoGrafico])
  const colunas = useMemo(() => colunasDaComparacao(lojas, operacoes, por), [lojas, operacoes, por])
  const itens = useMemo(() => itensComparados(itensDoGrafico, colunas), [itensDoGrafico, colunas])
  const arvore = useMemo(() => arvoreDaComparacao(itens), [itens])
  const t = paraBusca(termo.trim())
  const filtrada = useMemo(() => filtrarArvore(arvore, t, (i) => i.nome), [arvore, t])
  const todosOsIds = useMemo(() => idsDosGrupos(arvore), [arvore])
  const abertosAgora = useMemo(
    () => (t ? new Set(idsDosGrupos(filtrada)) : abertos),
    [t, filtrada, abertos]
  )
  const linhas = useMemo(
    () => achatarArvore(filtrada, abertosAgora, [], (i) => i.nome, []),
    [filtrada, abertosAgora]
  )
  const tudoAberto = todosOsIds.length > 0 && todosOsIds.every((id) => abertos.has(id))
  const resumo = useMemo(
    () => resumoDasColunas(itens, colunas, referencia),
    [itens, colunas, referencia]
  )

  // As operações escolhidas que não têm plano no período (não viram coluna).
  const semPlano = useMemo(() => {
    const com = new Set(lojas.map((l) => l.trim()))
    const porRef = new Map(operacoes.map((o) => [o.ref, o.nome.trim()]))
    return consulta.operacoes
      .map((r) => porRef.get(r) ?? r)
      .filter((nome) => !com.has(nome))
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [consulta.operacoes, operacoes, lojas])

  const alternar = useCallback(
    (id: string) =>
      setAbertos((a) => {
        const n = new Set(a)
        if (n.has(id)) n.delete(id)
        else n.add(id)
        return n
      }),
    []
  )

  // As trocas pesadas vão para a grade ADIADAS (como no modelo): o controle marca a escolha na
  // hora e a grade acompanha logo depois.
  const referenciaExibida = useDeferredValue(referencia)
  const mostrarExibido = useDeferredValue(mostrar)
  const resumos = useMemo(
    () => resumosDasColunas(itens, colunas, referenciaExibida, porLoja),
    [itens, colunas, referenciaExibida, porLoja]
  )
  const resumoAberto = resumoEscolhido ?? (colunas.length <= 8 && cabeOResumo)
  const subs = SUBS[mostrarExibido]
  const larguraNome = compacto ? LARGURA_NOME_COMPACTO : LARGURA_NOME
  const larguraBloco = Math.max(
    subs.reduce((soma, sub) => soma + LARGURA_SUB[sub], 0),
    por !== 'operacao' && subs.length === 1 ? LARGURA_MIN_GRUPO : 0
  )
  // A janela de colunas (cópia do modelo): só as colunas à vista são desenhadas. O bloco 0 são
  // as referências; os demais, uma coluna (loja, região, estado) cada.
  const larguras = useMemo(
    () => [3 * LARGURA_REF, ...colunas.map(() => larguraBloco)],
    [colunas, larguraBloco]
  )
  const { alvo, janela } = useJanelaDeColunas(larguras, larguraNome)
  const janelaExibida = useDeferredValue(janela)

  const columns = useMemo<ColumnDef<Linha, unknown>[]>(() => {
    const nomeDaLinha = (l: Linha) => (l.tipo === 'grupo' ? l.grupo.nome : l.item.nome)
    const colunaNome: ColumnDef<Linha, unknown> = {
      id: 'nome',
      header: 'Categoria / item',
      accessorFn: nomeDaLinha,
      size: larguraNome,
      meta: { width: larguraNome, mobile: 'primary', calculadora: false },
      cell: ({ row }) => {
        const l = row.original
        if (l.tipo === 'item') {
          const u = formatUnidade(l.item.medida)
          return (
            <span
              className={cn('flex min-w-0 items-center gap-1.5', RECUO_ITEM)}
              data-dica={`${l.item.nome}${u ? ` (${u})` : ''}\n${l.item.ref.lojas} ${l.item.ref.lojas === 1 ? 'loja comprou' : 'lojas compraram'} no período`}
            >
              <span className={cn(compacto ? 'truncate' : 'whitespace-nowrap')}>{l.item.nome}</span>
              {u && <span className="shrink-0 text-xs text-muted-foreground">{u}</span>}
            </span>
          )
        }
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:h-9 [@media(hover:none)]:w-9"
              aria-expanded={l.aberto}
              aria-label={`${l.aberto ? 'Fechar' : 'Abrir'} ${l.grupo.nome}`}
              onClick={(e) => {
                e.stopPropagation()
                alternar(l.grupo.id)
              }}
            >
              <ChevronRight
                className={cn(
                  'h-4 w-4 transition-transform duration-fast ease-default',
                  l.aberto && 'rotate-90'
                )}
              />
            </button>
            <span className="truncate font-semibold text-foreground">{l.grupo.nome}</span>
            {!compacto && (
              <span className="shrink-0 text-xs font-normal text-muted-foreground">
                {quantosItens(l.todos.length)}
              </span>
            )}
          </span>
        )
      },
    }

    const refDe = (k: Referencia, titulo: string): ColumnDef<Linha, unknown> => ({
      id: `ref:${k}`,
      header: tituloComDica(titulo, DICA_DA_REF[k]),
      meta: { width: LARGURA_REF, calculadora: false, label: titulo },
      accessorFn: (l) => (l.tipo === 'item' ? l.item.ref[k] : null),
      cell: ({ row }) => {
        const l = row.original
        if (l.tipo === 'grupo') {
          if (k !== 'media') return null
          const pago = l.todos.reduce((s, i) => s + i.pago, 0)
          return (
            <span
              className="whitespace-nowrap tabular-nums text-muted-foreground"
              data-dica={`${l.grupo.nome}: ${formatMoeda(pago)} pagos pelas lojas escolhidas`}
            >
              {formatMoedaCurta(pago)} pago
            </span>
          )
        }
        const v = l.item.ref[k]
        if (v === null)
          return (
            <span
              className="text-muted-foreground"
              data-dica="Só uma loja comprou o item: não há com quem comparar."
            >
              {TRACO}
            </span>
          )
        return (
          <span
            className={cn('tabular-nums', k === referenciaExibida && 'font-semibold text-primary')}
          >
            {precoTexto(v)}
          </span>
        )
      },
    })

    const blocoRef: ColumnDef<Linha, unknown> = {
      id: 'referenciaExibida',
      header: () => (
        <span
          className="truncate text-primary"
          data-dica={`As ${lojas.length} lojas escolhidas com plano no período. Média = pago somado ÷ quantidade somada; Melhor e Pior = o menor e o maior preço entre elas.`}
        >
          Lojas selecionadas · {lojas.length}
        </span>
      ),
      columns: [refDe('media', 'Média'), refDe('melhor', 'Melhor'), refDe('pior', 'Pior')],
    }

    const blocos = colunas.map<ColumnDef<Linha, unknown>>((col) => ({
      id: `c:${col.id}`,
      header: () => (
        <span
          className="block truncate"
          style={{ maxWidth: larguraBloco - 24 }}
          data-dica={
            col.lojas.length > 1
              ? `${col.nome} · ${col.lojas.length} lojas: ${col.lojas.join(', ')}`
              : col.nome
          }
        >
          {col.lojas.length > 1 ? `${col.nome} · ${col.lojas.length}` : col.nome}
        </span>
      ),
      columns: subs.map<ColumnDef<Linha, unknown>>((sub) => ({
        id: `${col.id}:${sub}`,
        header: tituloComDica(TITULO_SUB[sub], dicaDoSub(sub, referenciaExibida)),
        meta: {
          width: subs.length === 1 ? larguraBloco : LARGURA_SUB[sub],
          calculadora: false,
          label: TITULO_SUB[sub],
        },
        accessorFn: (l) => {
          const c =
            l.tipo === 'item'
              ? celulaDoItem(l.item, col.id, referenciaExibida)
              : celulaDosItens(l.todos, col.id, referenciaExibida)
          if (!c) return null
          return sub === 'preco' ? (c.preco ?? c.pago) : sub === 'delta' ? c.d : c.ganho
        },
        cell: ({ row }) => {
          const l = row.original
          const ehGrupo = l.tipo === 'grupo'
          const c = ehGrupo
            ? celulaDosItens(l.todos, col.id, referenciaExibida)
            : celulaDoItem(l.item, col.id, referenciaExibida)
          const dica = c
            ? dicaDaCelula(
                col,
                ehGrupo ? l.grupo.nome : l.item.nome,
                c,
                ehGrupo ? null : l.item.ref[referenciaExibida],
                referenciaExibida,
                ehGrupo ? '' : l.item.medida
              )
            : ''
          return <CelulaDaColuna c={c} sub={sub} ehGrupo={ehGrupo} dica={dica} />
        },
      })),
    }))

    const todos = [blocoRef, ...blocos]
    const { de, ate } = recortar(janelaExibida, todos.length)
    const antes = somaDeLarguras(larguras, 0, de)
    const depois = somaDeLarguras(larguras, ate, todos.length)
    return [
      colunaNome,
      ...(antes > 0 ? [espacador('antes', antes)] : []),
      ...todos.slice(de, ate),
      ...(depois > 0 ? [espacador('depois', depois)] : []),
    ]
  }, [
    colunas,
    subs,
    referenciaExibida,
    lojas.length,
    compacto,
    alternar,
    larguraNome,
    larguraBloco,
    larguras,
    janelaExibida,
  ])

  const exportar = async () => {
    const out: { categoria: string; item: ItemComparado | null; todos: ItemComparado[] }[] = []
    for (const g of filtrada) {
      const todos = itensDe(g)
      out.push({ categoria: g.nome, item: null, todos })
      for (const i of todos) out.push({ categoria: g.nome, item: i, todos: [i] })
    }
    const cel = (r: (typeof out)[number], col: string) =>
      r.item ? celulaDoItem(r.item, col, referencia) : celulaDosItens(r.todos, col, referencia)
    const colunasExcel: ColunaDoExcel<(typeof out)[number]>[] = [
      { titulo: 'Categoria', largura: 26, valor: (r) => r.categoria },
      {
        titulo: 'Item',
        largura: 40,
        valor: (r) => (r.item ? r.item.nome : 'Total da categoria'),
      },
      { titulo: 'Nº no plano', largura: 10, valor: (r) => r.item?.indice ?? null },
      { titulo: 'Medida', largura: 10, valor: (r) => r.item?.medida ?? null },
      {
        titulo: 'Lojas que compraram',
        largura: 12,
        formato: 'numero',
        valor: (r) => r.item?.ref.lojas ?? null,
      },
      {
        titulo: 'Pago (lojas selecionadas)',
        largura: 18,
        formato: 'moeda',
        valor: (r) => r.todos.reduce((s, i) => s + i.pago, 0),
      },
      ...(['media', 'melhor', 'pior'] as const).map<ColunaDoExcel<(typeof out)[number]>>((k) => ({
        titulo: `${k === 'media' ? 'Média' : k === 'melhor' ? 'Melhor' : 'Pior'} das lojas`,
        largura: 14,
        formato: 'moeda',
        valor: (r) => r.item?.ref[k] ?? null,
      })),
      ...colunas.flatMap((col) =>
        subs.map<ColunaDoExcel<(typeof out)[number]>>((sub) => ({
          titulo: `${col.nome} · ${sub === 'preco' ? 'Preço (total: pago)' : TITULO_SUB[sub]}`,
          largura: sub === 'preco' ? 16 : 14,
          formato: sub === 'delta' ? 'variacao' : 'moeda',
          valor: (r) => {
            const c = cel(r, col.id)
            if (!c) return null
            return sub === 'preco' ? (c.preco ?? c.pago) : sub === 'delta' ? c.d : c.ganho
          },
        }))
      ),
    ]
    try {
      await exportarTabelaDoCartao(
        'Comparativo',
        `Comparar com ${NOME_DA_REFERENCIA[referencia]} · colunas por ${NOME_COLUNAS[por]} · ${NOME_MOSTRAR[mostrar]}${t ? ` · busca "${termo.trim()}"` : ''}`,
        colunasExcel,
        out,
        consulta
      )
    } catch (e) {
      console.error('[dashboard-preco] exportar comparativo:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  if (q.error && !q.isFetching)
    return (
      <div className="flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem="Preços por loja (DW)"
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )

  const carregando = q.isFetching && !q.data
  const umaLoja = !carregando && lojas.length < 2

  // O botão do resumo e os controles na mesma fileira, como no modelo: o botão à esquerda
  // (`mr-auto`), os controles à direita; o que não couber desce sozinho. Em área estreita
  // (`@3xl` do contêiner), dois a dois em seletores.
  const botaoDoResumo = !carregando && !umaLoja && colunas.length > 0 && (
    <Button
      variant="ghost"
      size="sm"
      className="col-span-2 w-fit shrink-0 gap-1.5 px-2 text-xs @3xl:mr-auto"
      onClick={() => setResumoEscolhido(!resumoAberto)}
      aria-expanded={resumoAberto}
    >
      <ChevronDown
        className={cn(
          'h-3.5 w-3.5 transition-transform duration-fast ease-default',
          !resumoAberto && '-rotate-90'
        )}
        aria-hidden
      />
      {colunas.length === 1 ? 'Resumo da coluna' : `Resumo das ${colunas.length} colunas`}
    </Button>
  )

  // As explicações das opções aparecem como dica só com mouse (padrão 2).
  const comDica = <T extends string>(opcoes: OpcaoComDica<T>[]): SegmentedControlOption<T>[] =>
    opcoes.map(({ value, label, dica }) =>
      comHover ? { value, label, tooltip: dica } : { value, label }
    )

  const controles = (
    <div ref={setTopoDaAba} className="@container shrink-0">
      <div
        className="grid w-full grid-cols-2 gap-2 @3xl:flex @3xl:flex-wrap @3xl:items-center @3xl:justify-end"
        data-tour="dashboard-preco-comparativos-controles"
      >
        {botaoDoResumo}
        <Escolha<Referencia>
          value={referencia}
          onChange={setReferencia}
          ariaLabel="Comparar com"
          rotulo="Comparar com"
          rotuloVisivel
          options={comDica(REFERENCIAS)}
        />
        <Escolha<Mostrar>
          value={mostrar}
          onChange={setMostrar}
          ariaLabel="O que cada coluna de loja mostra"
          rotulo="Mostrar"
          forma="select"
          options={comDica(MOSTRAR)}
        />
        <Escolha<ColunasPor>
          value={por}
          onChange={setPor}
          ariaLabel="Colunas por"
          rotulo="Colunas"
          forma="select"
          options={COLUNAS}
        />
      </div>
    </div>
  )

  // A explicação da grade, ao lado do título (o lugar da legenda no modelo).
  const legenda = (
    <Dica
      content={
        <span className="block max-w-xs text-left">
          Cada coluna é uma loja (ou região, estado), medida contra {NOME_DA_REFERENCIA[referencia]}{' '}
          das escolhidas. <b>Verde</b> = mais barato que a referência, <b>vermelho</b> = mais caro;
          mais forte quanto mais longe (2%, 5%, 10%, 20%). <b>Ganho R$</b> = quanto a coluna
          economizaria pagando a referência. Passe o mouse numa célula para ver todos os números.
        </span>
      }
    >
      <button
        type="button"
        aria-label="Como ler a grade"
        className="rounded-full text-muted-foreground transition-colors duration-fast ease-default hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Info className="h-4 w-4" aria-hidden />
      </button>
    </Dica>
  )

  const linhaDoResumo = !carregando && !umaLoja && (
    <p className="shrink-0 text-xs text-muted-foreground">
      {colunas.length} {colunas.length === 1 ? 'coluna' : 'colunas'} · {lojas.length} lojas ·{' '}
      {formatPeriodo(consulta.de, consulta.ate)}
      {resumo.acima > 0 && (
        <>
          {' '}
          · <b className="font-semibold text-foreground">{formatMoedaCurta(resumo.acima)}</b> pagos
          acima {ACIMA_DA[referencia]}
        </>
      )}
      {resumo.maisCara && resumo.maisCara.d > 0 && (
        <>
          {' '}
          · mais cara: <b className="font-semibold text-foreground">{resumo.maisCara.nome}</b> (
          {fmtDelta(resumo.maisCara.d)})
        </>
      )}
      {semPlano.length > 0 && (
        <span className="text-warning">
          {' '}
          · {semPlano.length} {semPlano.length === 1 ? 'operação' : 'operações'} sem plano no
          período {semPlano.length === 1 ? 'fica' : 'ficam'} de fora
          {semPlano.length <= 3 && ` (${semPlano.join(', ')})`}
        </span>
      )}
    </p>
  )

  const grade = (
    <DataReport<Linha>
      title="Comparativo"
      titleExtra={comHover ? legenda : undefined}
      columns={columns}
      data={linhas}
      loading={carregando}
      getRowId={(l) => l.id}
      enableSorting={false}
      columnPinning={{ left: ['nome'] }}
      linhaFixa={(l) => l.tipo === 'grupo' && l.aberto}
      secaoDaLinha={(l) => l.secao}
      zebra={false}
      rowClassName={(l) =>
        l.tipo === 'grupo'
          ? '[&>td]:!bg-muted cursor-pointer font-medium [&>td:first-child]:!z-[16]'
          : undefined
      }
      onRowClick={(l) => {
        if (l.tipo === 'grupo') alternar(l.grupo.id)
      }}
      mobileLayout="table"
      dadosAoVivo
      countNoun="linhas"
      pageSize={500}
      fillHeight={!compacto}
      fullscreenToggle
      emptyState={
        <EmptyState
          title={t ? 'Nada encontrado' : 'Nenhum item no período'}
          description={
            t
              ? 'Nenhuma categoria ou item com esse nome.'
              : 'As operações escolhidas não compraram itens do plano nos meses escolhidos.'
          }
        />
      }
      filters={
        <div className="relative w-full min-w-0 sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder="Buscar categoria ou item…"
            aria-label="Buscar categoria ou item"
            className="pl-9"
          />
        </div>
      }
      actions={
        <Button
          variant="ghost"
          className="h-9 shrink-0 gap-1.5 px-3 [@media(hover:none)]:h-11"
          onClick={() => setAbertos(tudoAberto ? new Set() : new Set(todosOsIds))}
          disabled={t !== ''}
        >
          {tudoAberto ? (
            <ChevronsDownUp className="h-4 w-4" aria-hidden />
          ) : (
            <ChevronsUpDown className="h-4 w-4" aria-hidden />
          )}
          {tudoAberto ? 'Fechar todos' : 'Abrir todos'}
        </Button>
      }
      onExport={() => exportar()}
    />
  )

  return (
    <div
      ref={setAreaDaAba}
      className={cn('flex flex-col gap-2', compacto ? 'shrink-0' : 'min-h-0 flex-1')}
      data-tour={comTour ? 'dashboard-preco-comparativos' : undefined}
    >
      {controles}
      {botaoDoResumo && resumoAberto && (
        <div ref={setFaixa} className="shrink-0">
          <CartoesDoResumo resumos={resumos} referencia={referenciaExibida} colunasPor={por} />
        </div>
      )}
      {linhaDoResumo}
      {umaLoja ? (
        <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
          <EmptyState
            title="Escolha duas ou mais operações"
            description="A aba compara as lojas escolhidas entre si. Com uma loja só (ou só uma com plano no período), não há média, melhor nem pior para comparar. Escolha mais operações na barra e pesquise de novo."
          />
        </div>
      ) : comHover ? (
        <DicaDaGrade alvo={alvo} className={cn('flex flex-col', !compacto && 'min-h-0 flex-1')}>
          {grade}
        </DicaDaGrade>
      ) : (
        <div ref={alvo} className={cn('flex flex-col', !compacto && 'min-h-0 flex-1')}>
          {grade}
        </div>
      )}
    </div>
  )
}
