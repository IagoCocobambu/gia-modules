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
import { useComparativos } from '../api/dashboard-plano-porcionamento-desperdicio'
import {
  baseDaComparacao,
  celulaDaLinha,
  colunasDaComparacao,
  DICA_DA_REF,
  dicaDoSub,
  GANHO_MINIMO,
  linhasDaGrade,
  moedaCompacta,
  NOME_DA_REFERENCIA,
  referenciasDaLinha,
  resumoDaGrade,
  resumosDasColunas,
  TITULO_SUB,
  tomDaCelula,
  type Base,
  type Celula,
  type ColunaDaComparacao,
  type ColunasPor,
  type LinhaDoPlano,
  type Mostrar,
  type Referencia,
  type Referencias,
  type Sub,
} from '../comparativos'
import { exportarAba } from '../exportar'
import { fmtPontos, TRACO } from '../formato'
import {
  formatMoeda,
  formatPct,
  kgCurto,
  NOME_PLANO,
  naOrdemDasLojas,
  nomeDaLoja,
  textoDoPeriodo,
} from '../helpers'
import { ALTURA_NO_CELULAR, PREENCHE } from '../hooks/use-altura-minima'
import { useCabeOResumo } from '../hooks/use-cabe-o-resumo'
import { useComHover } from '../hooks/use-com-hover'
import { useJanelaDeColunas } from '../hooks/use-janela-de-colunas'
import { recortar, somaDeLarguras } from '../janela-de-colunas'
import type { Consulta, LojaDoPlano, Plano } from '../types'
import { CabecalhoDaConta } from './CabecalhoDaConta'
import { CartoesDoComparativo } from './CartoesDoComparativo'
import { Dica } from './Dica'
import { DicaDaGrade } from './DicaDaGrade'
import { Escolha } from './Escolha'
import { MensagemErro } from './MensagemErro'
import { MolduraDaTabela } from './MolduraDaTabela'
import type { Coluna } from './TabelaPorConta'

// A aba Comparativos (docs/conceito.md §12; proposta A de
// docs/artefatos/comparativos-propostas.html, escolha do usuário em 14/12/2026): as lojas
// escolhidas lado a lado, no modelo da Comparativos do Dashboard de Manutenção (e do Contas e
// do Preço) — o plano (conta → item) nas linhas, uma coluna por loja, região ou estado, cada
// uma contra a média, a melhor ou a pior loja da seleção. As contas estão em
// `src/comparativos.ts`.
//
// ── A DICA É UMA SÓ PARA A GRADE ────────────────────────────────────────────
//
// Com 90 lojas em “Tudo” e as contas abertas são milhares de células: uma `Tooltip` por célula
// pesaria. Cada célula leva o texto em `data-dica`, e a `DicaDaGrade` (cópia do modelo) mostra
// uma dica só. Em tela de toque ela não é montada (padrão 2): os títulos e a FAQ explicam os
// números.
//
// ── NO CELULAR, CARTÕES (conceito §28, pedido do usuário em 16/12/2026) ─────
//
// Um cartão por linha do plano (o total, cada conta e, ao abrir a conta, os itens): as três
// referências e as colunas com o maior Ganho R$ primeiro. O dado é uma matriz (itens × lojas) e
// todas as lojas em todo cartão dariam centenas de campos: ficam 3 à vista e o resto no botão.

interface OpcaoComDica<T> {
  value: T
  label: string
  dica: string
}

const REFERENCIAS: Record<Plano, OpcaoComDica<Referencia>[]> = {
  porcionamento: [
    { value: 'media', label: 'Média', dica: DICA_DA_REF.porcionamento.media },
    { value: 'melhor', label: 'Melhor', dica: DICA_DA_REF.porcionamento.melhor },
    { value: 'pior', label: 'Pior', dica: DICA_DA_REF.porcionamento.pior },
  ],
  desperdicio: [
    { value: 'media', label: 'Média', dica: DICA_DA_REF.desperdicio.media },
    { value: 'melhor', label: 'Melhor', dica: DICA_DA_REF.desperdicio.melhor },
    { value: 'pior', label: 'Pior', dica: DICA_DA_REF.desperdicio.pior },
  ],
}

const MOSTRAR: Record<Plano, OpcaoComDica<Mostrar>[]> = {
  porcionamento: [
    { value: 'tudo', label: 'Tudo', dica: 'Kg liberado, aproveitamento real e Δ, em três colunas' },
    { value: 'valor', label: '% real', dica: 'Kg aproveitado ÷ Kg liberado' },
    {
      value: 'delta',
      label: 'Δ',
      dica: 'Quantos pontos o % está acima (+) ou abaixo (−) da referência',
    },
    {
      value: 'ganho',
      label: 'Ganho R$',
      dica: 'Quanto a coluna deixaria de comprar no % da referência',
    },
  ],
  desperdicio: [
    { value: 'tudo', label: 'Tudo', dica: 'R$, R$ por mês e Δ, em três colunas' },
    { value: 'valor', label: 'R$/mês', dica: 'R$ ÷ meses com perda lançada' },
    {
      value: 'delta',
      label: 'Δ',
      dica: 'Quanto o R$ por mês está acima (+) ou abaixo (−) da referência',
    },
    {
      value: 'ganho',
      label: 'Ganho R$',
      dica: 'Quanto a coluna desperdiçaria a menos no R$ por mês da referência',
    },
  ],
}

const COLUNAS: SegmentedControlOption<ColunasPor>[] = [
  { value: 'loja', label: 'Loja' },
  { value: 'regiao', label: 'Região' },
  { value: 'estado', label: 'Estado' },
]
const NOME_COLUNAS: Record<ColunasPor, string> = {
  loja: 'loja',
  regiao: 'região',
  estado: 'estado',
}
const PLURAL_COLUNAS: Record<ColunasPor, string> = {
  loja: 'lojas',
  regiao: 'regiões',
  estado: 'estados',
}
/** No cartão do celular: até 5 colunas, todas à vista; acima, as 3 de maior Ganho R$. */
const COLUNAS_SEM_DOBRAR = 5
const COLUNAS_NO_CARTAO = 3

const SUBS: Record<Mostrar, Sub[]> = {
  tudo: ['base', 'valor', 'delta'],
  valor: ['valor'],
  delta: ['delta'],
  ganho: ['ganho'],
}
const LARGURA_SUB: Record<Plano, Record<Sub, number>> = {
  porcionamento: { base: 84, valor: 84, delta: 104, ganho: 112 },
  desperdicio: { base: 96, valor: 96, delta: 104, ganho: 112 },
}
/** Coluna de região ou estado com um número só: largura para o nome e a contagem. */
const LARGURA_MIN_GRUPO = 112
const LARGURA_REF = 92
const LARGURA_NOME = 300
const LARGURA_NOME_COMPACTO = 180

/** O título com a dica, para a `DicaDaGrade`. */
const tituloComDica = (titulo: string, dica: string) => () => (
  <span className="[@media(hover:hover)]:cursor-help" data-dica={dica}>
    {titulo}
  </span>
)

/** A coluna vazia que guarda o lugar das colunas fora da janela (como no modelo). */
const espacador = (
  qual: 'antes' | 'depois',
  largura: number
): ColumnDef<LinhaDoPlano, unknown> => ({
  id: `espaco-${qual}`,
  header: '',
  meta: { width: largura, calculadora: false },
  cell: () => null,
})

/** `+R$ 1,4 mil` / `−R$ 820`. */
function comSinal(v: number): string {
  const t = moedaCompacta(Math.abs(v))
  return v > 0 ? `+${t}` : v < 0 ? `−${t}` : t
}

/** O valor da referência (ou da coluna) no formato do plano. */
const fmtValor = (plano: Plano, v: number | null) =>
  v === null ? TRACO : plano === 'porcionamento' ? formatPct(v) : moedaCompacta(v)

/** O Δ no formato do plano. */
const fmtDelta = (plano: Plano, d: number) =>
  plano === 'porcionamento' ? fmtPontos(Math.abs(d) < 0.000005 ? 0 : d) : comSinal(d)

/** O texto da dica de uma célula: todos os números da coluna na linha. */
function dicaDaCelula(
  plano: Plano,
  coluna: ColunaDaComparacao,
  linha: LinhaDoPlano,
  c: Celula,
  ref: number | null,
  referencia: Referencia,
  minimoKg: number
): string {
  const partes = [`${coluna.nome} · ${linha.nome}`]
  if (plano === 'porcionamento') {
    partes.push(`Kg liberado: ${kgCurto(c.base)} · aproveitado: ${kgCurto(c.extra)}`)
    partes.push(`Aproveitamento real: ${formatPct(c.valor)}`)
    if (!c.fora && coluna.lojas.length === 1 && c.base < minimoKg)
      partes.push(
        `Liberou menos que o mínimo da régua (${kgCurto(minimoKg)}, 10% do Kg médio por loja): fica fora do Melhor e do Pior.`
      )
    if (c.fora)
      partes.push(
        'Fora de 0–100%: lançamento a conferir. Fica fora do Melhor e do Pior, sem Δ e sem Ganho.'
      )
  } else {
    partes.push(`Desperdício: ${formatMoeda(c.base)}`)
    partes.push(
      `Por mês: ${formatMoeda(c.valor)} (${c.extra} ${c.extra === 1 ? 'mês' : 'meses'} com perda)`
    )
  }
  if (ref !== null)
    partes.push(`Referência (${NOME_DA_REFERENCIA[referencia]}): ${fmtValor(plano, ref)}`)
  else partes.push('Sem referência: menos de duas lojas com valor na linha.')
  if (c.d !== null) partes.push(`Δ: ${fmtDelta(plano, c.d)}`)
  if (c.ganho !== null && Math.abs(c.ganho) >= GANHO_MINIMO)
    partes.push(
      c.ganho > 0
        ? `Ganho: ${formatMoeda(c.ganho)} ${plano === 'porcionamento' ? 'a menos em compra' : 'a menos de desperdício'} no valor da referência`
        : `Já ${plano === 'porcionamento' ? 'economiza' : 'desperdiça'} ${formatMoeda(-c.ganho)} ${plano === 'porcionamento' ? '' : 'a menos '}contra a referência`
    )
  if (coluna.lojas.length > 1) partes.push(`${coluna.lojas.length} lojas somadas`)
  return partes.join('\n')
}

function CelulaDaColuna({
  plano,
  c,
  sub,
  dica,
}: {
  plano: Plano
  c: Celula | null
  sub: Sub
  dica: string
}) {
  if (!c)
    return (
      <span className="text-muted-foreground" data-dica="Sem valor no período.">
        {TRACO}
      </span>
    )
  if (sub === 'base')
    return (
      <span className="whitespace-nowrap tabular-nums" data-dica={dica}>
        {plano === 'porcionamento' ? kgCurto(c.base) : moedaCompacta(c.base)}
      </span>
    )
  if (sub === 'valor')
    return (
      <span
        className={cn('whitespace-nowrap tabular-nums', c.fora && 'text-warning')}
        data-dica={dica}
      >
        {c.fora && '⚠ '}
        {fmtValor(plano, c.valor)}
      </span>
    )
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
          tomDaCelula(c)
        )}
        data-dica={dica}
      >
        {fmtDelta(plano, c.d)}
      </span>
    )
  const pequeno = c.ganho === null || Math.abs(c.ganho) < GANHO_MINIMO
  return (
    <span
      className={cn(
        'inline-block whitespace-nowrap rounded px-1.5 py-0.5 tabular-nums',
        !pequeno && tomDaCelula(c)
      )}
      data-dica={dica}
    >
      {pequeno ? '' : comSinal(c.ganho!)}
    </span>
  )
}

/** O cartão do celular: uma linha do plano, com as referências e as colunas da comparação. */
function CartaoDaLinha({
  base,
  plano,
  linha,
  colunas,
  por,
  refs,
  referencia,
  subs,
  travada,
  onAlternar,
}: {
  base: Base
  plano: Plano
  linha: LinhaDoPlano
  colunas: ColunaDaComparacao[]
  por: ColunasPor
  refs: Referencias | undefined
  referencia: Referencia
  subs: Sub[]
  travada: boolean
  onAlternar: () => void
}) {
  const [todas, setTodas] = useState(false)
  const ref = refs?.[referencia] ?? null
  // O maior Ganho R$ primeiro, como no resumo das colunas; sem Ganho (⚠ ou sem referência), no fim.
  const celulas = useMemo(
    () =>
      colunas
        .flatMap((coluna) => {
          const c = celulaDaLinha(base, linha.id, coluna, ref)
          return c ? [{ coluna, c }] : []
        })
        .sort(
          (a, b) => (b.c.ganho ?? -Infinity) - (a.c.ganho ?? -Infinity) || b.c.base - a.c.base || 0
        ),
    [base, linha.id, colunas, ref]
  )
  const dobrar = celulas.length > COLUNAS_SEM_DOBRAR
  const visiveis = dobrar && !todas ? celulas.slice(0, COLUNAS_NO_CARTAO) : celulas
  const umValor = subs.length === 1
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-2',
        linha.tipo === 'total' && '-m-3 bg-primary/10 p-3',
        linha.tipo === 'conta' && '-m-3 p-3',
        linha.tipo === 'conta' && linha.aberto && 'bg-muted',
        linha.tipo === 'item' && 'border-l-2 border-primary/40 pl-3'
      )}
    >
      {linha.tipo === 'conta' ? (
        <CabecalhoDaConta
          nome={linha.nome}
          itens={linha.itens}
          aberta={linha.aberto}
          travada={travada}
          onAlternar={onAlternar}
        />
      ) : (
        <p className="text-sm font-semibold text-foreground">{linha.nome}</p>
      )}
      <dl className="grid grid-cols-3 gap-2">
        {(['media', 'melhor', 'pior'] as const).map((k) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] leading-tight text-muted-foreground">
              {k === 'media' ? 'Média' : k === 'melhor' ? 'Melhor' : 'Pior'}
            </dt>
            <dd
              className={cn(
                'whitespace-nowrap text-sm font-medium tabular-nums',
                k === referencia ? 'text-primary' : 'text-foreground'
              )}
            >
              {fmtValor(plano, refs?.[k] ?? null)}
            </dd>
          </div>
        ))}
      </dl>
      <ul className="flex flex-col">
        {visiveis.map(({ coluna, c }) => (
          <li
            key={coluna.id}
            className={cn(
              'min-w-0 border-t border-border py-1.5 text-sm',
              umValor && 'grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-2'
            )}
          >
            <p className="min-w-0 truncate text-foreground">
              {coluna.nome}
              {coluna.lojas.length > 1 && (
                <span className="text-xs text-muted-foreground">
                  {' '}
                  · {coluna.lojas.length} lojas
                </span>
              )}
            </p>
            <div className={cn(!umValor && 'grid grid-cols-[1fr_1fr_1.35fr] gap-2 pt-0.5')}>
              {subs.map((sub) => (
                <div key={sub} className="min-w-0">
                  {!umValor && (
                    <p className="text-[11px] leading-tight text-muted-foreground">
                      {TITULO_SUB[plano][sub]}
                    </p>
                  )}
                  {sub === 'ganho' && c.ganho !== null && Math.abs(c.ganho) < GANHO_MINIMO ? (
                    <span className="text-xs text-muted-foreground">menos de R$ 500</span>
                  ) : (
                    <CelulaDaColuna plano={plano} c={c} sub={sub} dica="" />
                  )}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {dobrar && (
        <Button
          variant="ghost"
          // Com todas abertas, o botão fica preso embaixo: são até 90 lojas para rolar.
          className={cn(
            'h-11 gap-1.5 px-2 text-xs',
            todas
              ? 'sticky bottom-0 w-full justify-start rounded-none border-t border-border bg-surface'
              : '-mx-2 w-fit'
          )}
          aria-expanded={todas}
          onClick={(e) => {
            e.stopPropagation()
            setTodas(!todas)
          }}
        >
          <ChevronDown
            className={cn(
              'h-4 w-4 transition-transform duration-fast ease-default',
              todas && 'rotate-180'
            )}
            aria-hidden
          />
          {todas
            ? `Ver só ${por === 'estado' ? 'os' : 'as'} ${COLUNAS_NO_CARTAO} de maior Ganho R$`
            : `Ver ${por === 'estado' ? 'os' : 'as'} ${celulas.length} ${PLURAL_COLUNAS[por]}`}
        </Button>
      )}
    </div>
  )
}

interface Props {
  consulta: Consulta
  plano: Plano
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>
  compacto: boolean
  comTour: boolean
}

export function AbaComparativos({ consulta, plano, mapaDeLojas, compacto, comTour }: Props) {
  const q = useComparativos(consulta, plano)
  const [referencia, setReferencia] = useState<Referencia>('media')
  const [mostrar, setMostrar] = useState<Mostrar>('tudo')
  const [por, setPor] = useState<ColunasPor>('loja')
  // As contas abrem fechadas: o total e as contas cabem numa tela.
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(() => new Set())
  const [termo, setTermo] = useState('')
  // O resumo abre sozinho com até 8 colunas (como no modelo) e enquanto a grade, com ele aberto,
  // ainda mostra 5 linhas (padrão 10); depois do botão, vale a escolha do usuário.
  const [resumoEscolhido, setResumoEscolhido] = useState<boolean | null>(null)
  const [areaDaAba, setAreaDaAba] = useState<HTMLDivElement | null>(null)
  const [topoDaAba, setTopoDaAba] = useState<HTMLDivElement | null>(null)
  const [faixa, setFaixa] = useState<HTMLDivElement | null>(null)
  const cabeOResumo = useCabeOResumo(areaDaAba, topoDaAba, faixa, !compacto)
  const comHover = useComHover()

  const base = useMemo(() => (q.data ? baseDaComparacao(q.data) : null), [q.data])
  const lojas = useMemo(() => base?.lojas ?? [], [base])
  const colunas = useMemo(
    () => colunasDaComparacao(lojas, mapaDeLojas, por),
    [lojas, mapaDeLojas, por]
  )
  const linhas = useMemo(
    () => (base ? linhasDaGrade(base.arvore, abertas, termo) : []),
    [base, abertas, termo]
  )
  // A referência de cada linha (média, melhor e pior das lojas), uma vez por consulta.
  const refs = useMemo(() => {
    const m = new Map<string, Referencias>()
    if (!base) return m
    m.set(base.arvore.total.id, referenciasDaLinha(base, base.arvore.total.id))
    for (const { linha, itens } of base.arvore.contas) {
      m.set(linha.id, referenciasDaLinha(base, linha.id))
      for (const i of itens) m.set(i.id, referenciasDaLinha(base, i.id))
    }
    return m
  }, [base])
  const idsDasContas = useMemo(() => base?.arvore.contas.map((c) => c.linha.id) ?? [], [base])
  const tudoAberto = idsDasContas.length > 0 && idsDasContas.every((id) => abertas.has(id))
  const buscando = termo.trim() !== ''

  // As lojas escolhidas sem plano no período (não viram coluna).
  const semPlano = useMemo(() => {
    const com = new Set(lojas)
    return naOrdemDasLojas(
      consulta.lojas.filter((n) => !com.has(n)),
      mapaDeLojas,
      (n) => n
    ).map((n) => nomeDaLoja(mapaDeLojas, n))
  }, [consulta.lojas, lojas, mapaDeLojas])

  const alternar = useCallback(
    (id: string) =>
      setAbertas((a) => {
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
  const resumo = useMemo(
    () => (base ? resumoDaGrade(base, colunas, referenciaExibida) : { ganho: 0, colunas: 0 }),
    [base, colunas, referenciaExibida]
  )
  const resumos = useMemo(
    () => (base ? resumosDasColunas(base, colunas, referenciaExibida) : []),
    [base, colunas, referenciaExibida]
  )
  const resumoAberto = resumoEscolhido ?? (colunas.length <= 8 && cabeOResumo)
  const subs = SUBS[mostrarExibido]
  const larguraNome = compacto ? LARGURA_NOME_COMPACTO : LARGURA_NOME
  const larguraBloco = Math.max(
    subs.reduce((soma, sub) => soma + LARGURA_SUB[plano][sub], 0),
    por !== 'loja' && subs.length === 1 ? LARGURA_MIN_GRUPO : 0
  )
  // A janela de colunas (cópia do modelo): só as colunas à vista são desenhadas. O bloco 0 são
  // as referências; os demais, uma coluna (loja, região, estado) cada.
  const larguras = useMemo(
    () => [3 * LARGURA_REF, ...colunas.map(() => larguraBloco)],
    [colunas, larguraBloco]
  )
  const { alvo, janela } = useJanelaDeColunas(larguras, larguraNome)
  const janelaExibida = useDeferredValue(janela)

  const columns = useMemo<ColumnDef<LinhaDoPlano, unknown>[]>(() => {
    if (!base) return []
    const colunaNome: ColumnDef<LinhaDoPlano, unknown> = {
      id: 'nome',
      header: tituloComDica(
        'Conta / item',
        `O plano de ${NOME_PLANO[plano].toLowerCase()}: o total, cada conta e, ao abrir a conta, os itens dela.`
      ),
      accessorFn: (l) => l.nome,
      size: larguraNome,
      meta: { width: larguraNome, mobile: 'primary', calculadora: false, label: 'Conta / item' },
      cell: ({ row }) => {
        const l = row.original
        const r = refs.get(l.id)
        if (l.tipo === 'item')
          return (
            <span
              className={cn('block min-w-0 pl-8', compacto ? 'truncate' : 'whitespace-nowrap')}
              data-dica={`${l.nome}${l.medida ? ` (${l.medida})` : ''}\n${r?.lojas ?? 0} ${r?.lojas === 1 ? 'loja tem' : 'lojas têm'} valor no período${r?.fora ? `\n${r.fora} com o % fora de 0–100% (fora do Melhor e do Pior)` : ''}${r?.pequenas ? `\n${r.pequenas} com menos de ${kgCurto(r.minimoKg)} liberados (fora do Melhor e do Pior)` : ''}`}
            >
              {l.nome}
            </span>
          )
        if (l.tipo === 'total')
          return (
            <span
              className="block truncate font-semibold text-foreground"
              data-dica="Todos os itens do plano somados."
            >
              {l.nome}
            </span>
          )
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:h-9 [@media(hover:none)]:w-9"
              aria-expanded={l.aberto}
              aria-label={`${l.aberto ? 'Fechar' : 'Abrir'} ${l.nome}`}
              onClick={(e) => {
                e.stopPropagation()
                alternar(l.id)
              }}
            >
              <ChevronRight
                className={cn(
                  'h-4 w-4 transition-transform duration-fast ease-default',
                  l.aberto && 'rotate-90'
                )}
              />
            </button>
            <span className="truncate font-semibold text-foreground">{l.nome}</span>
            {!compacto && (
              <span className="shrink-0 text-xs font-normal text-muted-foreground">
                {l.itens} {l.itens === 1 ? 'item' : 'itens'}
              </span>
            )}
          </span>
        )
      },
    }

    const refDe = (k: Referencia, titulo: string): ColumnDef<LinhaDoPlano, unknown> => ({
      id: `ref:${k}`,
      header: tituloComDica(titulo, DICA_DA_REF[plano][k]),
      meta: {
        width: LARGURA_REF,
        calculadora: plano === 'porcionamento' ? 'percentual' : 'moeda',
        label: titulo,
      },
      accessorFn: (l) => refs.get(l.id)?.[k] ?? null,
      cell: ({ row }) => {
        const v = refs.get(row.original.id)?.[k] ?? null
        if (v === null)
          return (
            <span
              className="text-muted-foreground"
              data-dica="Menos de duas lojas com valor na linha (ou nenhuma que entre nesta régua): não há com quem comparar."
            >
              {TRACO}
            </span>
          )
        return (
          <span
            className={cn(
              'whitespace-nowrap tabular-nums',
              k === referenciaExibida && 'font-semibold text-primary'
            )}
          >
            {fmtValor(plano, v)}
          </span>
        )
      },
    })

    const blocoRef: ColumnDef<LinhaDoPlano, unknown> = {
      id: 'referencias',
      header: () => (
        <span
          className="truncate text-primary"
          data-dica={`As ${lojas.length} lojas escolhidas com plano no período. Média, Melhor e Pior são sempre de lojas, mesmo com as colunas por região ou estado.`}
        >
          Lojas selecionadas · {lojas.length}
        </span>
      ),
      columns: [refDe('media', 'Média'), refDe('melhor', 'Melhor'), refDe('pior', 'Pior')],
    }

    const blocos = colunas.map<ColumnDef<LinhaDoPlano, unknown>>((col) => ({
      id: `c:${col.id}`,
      header: () => (
        <span
          className="block truncate"
          style={{ maxWidth: larguraBloco - 24 }}
          data-dica={
            col.lojas.length > 1
              ? `${col.nome} · ${col.lojas.length} lojas: ${col.lojas.map((n) => nomeDaLoja(mapaDeLojas, n)).join(', ')}`
              : col.nome
          }
        >
          {col.lojas.length > 1 ? `${col.nome} · ${col.lojas.length}` : col.nome}
        </span>
      ),
      columns: subs.map<ColumnDef<LinhaDoPlano, unknown>>((sub) => ({
        id: `${col.id}:${sub}`,
        header: tituloComDica(
          TITULO_SUB[plano][sub],
          dicaDoSub(plano, sub, NOME_DA_REFERENCIA[referenciaExibida])
        ),
        meta: {
          width: subs.length === 1 ? larguraBloco : LARGURA_SUB[plano][sub],
          // A calculadora lê o valor do accessor.
          calculadora:
            plano === 'porcionamento'
              ? sub === 'base'
                ? 'numero'
                : sub === 'ganho'
                  ? 'moeda'
                  : 'percentual'
              : 'moeda',
          label: TITULO_SUB[plano][sub],
        },
        accessorFn: (l) => {
          const c = celulaDaLinha(base, l.id, col, refs.get(l.id)?.[referenciaExibida] ?? null)
          if (!c) return null
          if (sub === 'ganho')
            // Abaixo de R$ 500 a célula fica em branco: a calculadora também não lê.
            return c.ganho === null || Math.abs(c.ganho) < GANHO_MINIMO ? null : c.ganho
          return sub === 'base' ? c.base : sub === 'valor' ? c.valor : c.d
        },
        cell: ({ row }) => {
          const l = row.original
          const ref = refs.get(l.id)?.[referenciaExibida] ?? null
          const c = celulaDaLinha(base, l.id, col, ref)
          const dica = c
            ? dicaDaCelula(plano, col, l, c, ref, referenciaExibida, refs.get(l.id)?.minimoKg ?? 0)
            : ''
          return <CelulaDaColuna plano={plano} c={c} sub={sub} dica={dica} />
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
    base,
    plano,
    colunas,
    subs,
    referenciaExibida,
    lojas.length,
    refs,
    compacto,
    alternar,
    larguraNome,
    larguraBloco,
    larguras,
    janelaExibida,
    mapaDeLojas,
  ])

  const exportar = async () => {
    if (!base) return
    // Todas as linhas do plano (abertas ou não), ou só as da busca.
    const todas = linhasDaGrade(base.arvore, new Set(idsDasContas), termo)
    const nomeDaConta = new Map(base.arvore.contas.map((c) => [c.linha.conta, c.linha.nome]))
    const formatoValor = plano === 'porcionamento' ? 'pct' : 'moeda'
    const colunasExcel: Coluna<LinhaDoPlano>[] = [
      {
        id: 'lojas',
        titulo: 'Lojas com valor',
        nome: 'Lojas com valor',
        dica: '',
        formato: 'qtd',
        item: (l) => refs.get(l.id)?.lojas ?? null,
      },
      ...(['media', 'melhor', 'pior'] as const).map<Coluna<LinhaDoPlano>>((k) => ({
        id: `ref:${k}`,
        titulo: '',
        nome: `${k === 'media' ? 'Média' : k === 'melhor' ? 'Melhor' : 'Pior'} das lojas (${TITULO_SUB[plano].valor})`,
        dica: '',
        formato: formatoValor,
        item: (l) => refs.get(l.id)?.[k] ?? null,
      })),
      ...colunas.flatMap((col) =>
        subs.map<Coluna<LinhaDoPlano>>((sub) => ({
          id: `${col.id}:${sub}`,
          titulo: '',
          nome: `${col.nome} · ${TITULO_SUB[plano][sub]}${sub === 'delta' && plano === 'porcionamento' ? ' (p.p.)' : ''}`,
          dica: '',
          formato:
            sub === 'base'
              ? plano === 'porcionamento'
                ? 'kg'
                : 'moeda'
              : sub === 'valor'
                ? formatoValor
                : sub === 'delta'
                  ? plano === 'porcionamento'
                    ? 'qtd'
                    : 'moeda'
                  : 'moeda',
          item: (l) => {
            const c = celulaDaLinha(base, l.id, col, refs.get(l.id)?.[referencia] ?? null)
            if (!c) return null
            if (sub === 'base') return c.base
            if (sub === 'valor') return c.valor
            if (sub === 'delta')
              return c.d === null ? null : plano === 'porcionamento' ? c.d * 100 : c.d
            return c.ganho
          },
        }))
      ),
    ]
    try {
      await exportarAba({
        aba: `Comparativo ${NOME_PLANO[plano]}`,
        contexto: `${textoDoPeriodo(consulta.periodo)} · comparar com ${NOME_DA_REFERENCIA[referencia]} · colunas por ${NOME_COLUNAS[por]}${buscando ? ` · busca "${termo.trim()}"` : ''}`,
        fixas: [
          {
            titulo: 'Conta',
            largura: 28,
            valor: (l) => (l.tipo === 'total' ? l.nome : (nomeDaConta.get(l.conta) ?? '')),
          },
          {
            titulo: 'Item',
            largura: 44,
            valor: (l) => (l.tipo === 'item' ? l.nome : l.tipo === 'conta' ? 'Total da conta' : ''),
          },
        ],
        colunas: colunasExcel,
        linhas: todas,
      })
    } catch (e) {
      console.error('[dashboard-plano-porcionamento-desperdicio] exportar comparativo:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  if (q.error && !q.isFetching)
    return (
      <div className="flex shrink-0 grow justify-center px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem={`Comparativos do ${NOME_PLANO[plano].toLowerCase()}`}
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )

  const carregando = q.isFetching && !q.data
  const umaLoja = !carregando && lojas.length < 2

  // O botão do resumo e os controles na mesma fileira, como no modelo: o botão à esquerda, os
  // controles à direita; em área estreita (`@3xl` do contêiner), dois a dois em seletores.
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
        data-tour="dashboard-plano-porcionamento-desperdicio-comparativos-controles"
      >
        {botaoDoResumo}
        <Escolha<Referencia>
          value={referencia}
          onChange={setReferencia}
          ariaLabel="Comparar com"
          rotulo="Comparar com"
          rotuloVisivel
          options={comDica(REFERENCIAS[plano])}
        />
        <Escolha<Mostrar>
          value={mostrar}
          onChange={setMostrar}
          ariaLabel="O que cada coluna mostra"
          rotulo="Mostrar"
          forma="select"
          options={comDica(MOSTRAR[plano])}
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

  // A explicação da grade, ao lado do título.
  const legenda = (
    <Dica
      content={
        <span className="block max-w-xs text-left">
          {plano === 'porcionamento' ? (
            <>
              Cada coluna é uma loja (ou região, estado), medida contra{' '}
              {NOME_DA_REFERENCIA[referencia]} das escolhidas, no aproveitamento real. <b>Verde</b>{' '}
              = aproveita mais que a referência, <b>vermelho</b> = menos; mais forte quanto mais
              longe (0,5, 2, 5 e 10 p.p.). <b>Ganho R$</b> = quanto a coluna deixaria de comprar no
              % da referência. <b>⚠</b> = % fora de 0–100%, a conferir.
            </>
          ) : (
            <>
              Cada coluna é uma loja (ou região, estado), medida contra{' '}
              {NOME_DA_REFERENCIA[referencia]} das escolhidas, no R$ desperdiçado por mês.{' '}
              <b>Verde</b> = desperdiça menos que a referência, <b>vermelho</b> = mais; mais forte
              quanto mais longe (5%, 10%, 25%, 50%). <b>Ganho R$</b> = quanto a coluna desperdiçaria
              a menos no R$ por mês da referência.
            </>
          )}{' '}
          Passe o mouse numa célula para ver todos os números.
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

  const ladoRuim =
    plano === 'porcionamento'
      ? `aproveitamento abaixo de ${NOME_DA_REFERENCIA[referencia]}`
      : `desperdício acima de ${NOME_DA_REFERENCIA[referencia]}`
  // Só o que a tela não diz em outro lugar: o período e as lojas estão na barra de filtros.
  const avisosDoResumo = base
    ? [
        resumo.colunas > 0 && (
          <span key="ganho">
            {ladoRuim[0].toUpperCase() + ladoRuim.slice(1)} em {resumo.colunas}{' '}
            {resumo.colunas === 1 ? 'coluna' : 'colunas'}:{' '}
            <b className="font-semibold text-foreground">{moedaCompacta(resumo.ganho)}</b>
            {plano === 'porcionamento' ? ' em compra' : ' de desperdício'}
          </span>
        ),
        base.foraDaFaixa > 0 && (
          <span key="faixa" className="text-warning">
            {base.foraDaFaixa} {base.foraDaFaixa === 1 ? 'loja-item' : 'lojas-itens'} com o % fora
            de 0–100% (⚠) {base.foraDaFaixa === 1 ? 'fica' : 'ficam'} fora do Melhor e do Pior
          </span>
        ),
        semPlano.length > 0 && (
          <span key="semPlano" className="text-warning">
            {semPlano.length} {semPlano.length === 1 ? 'loja' : 'lojas'} sem plano no período{' '}
            {semPlano.length === 1 ? 'fica' : 'ficam'} de fora
            {semPlano.length <= 3 && ` (${semPlano.join(', ')})`}
          </span>
        ),
      ].filter((a) => a !== false)
    : []
  const linhaDoResumo = !carregando && !umaLoja && avisosDoResumo.length > 0 && (
    <p className="shrink-0 text-xs text-muted-foreground">
      {avisosDoResumo.flatMap((a, k) => (k === 0 ? [a] : [' · ', a]))}
    </p>
  )

  const grade = (
    <DataReport<LinhaDoPlano>
      title="Comparativo do plano"
      titleExtra={comHover ? legenda : undefined}
      subtitle={
        compacto && colunas.length > 1
          ? `Em cada cartão, ${por === 'estado' ? 'os' : 'as'} ${PLURAL_COLUNAS[por]} de maior Ganho R$ primeiro`
          : undefined
      }
      // No celular só o nome: a tabela fica escondida e os valores estão nos cartões.
      columns={compacto ? columns.slice(0, 1) : columns}
      data={linhas}
      loading={carregando}
      getRowId={(l) => l.id}
      enableSorting={false}
      columnPinning={{ left: ['nome'] }}
      linhaFixa={(l) => l.tipo === 'total' || (l.tipo === 'conta' && l.aberto)}
      secaoDaLinha={(l) => l.conta}
      zebra={false}
      rowClassName={(l) =>
        l.tipo === 'total'
          ? '[&>td]:!bg-primary/10 font-semibold'
          : l.tipo === 'conta'
            ? '[&>td]:!bg-muted cursor-pointer font-medium'
            : undefined
      }
      // No celular, o alto do cartão da conta é o botão; o resto do cartão não abre nada.
      onRowClick={
        compacto
          ? undefined
          : (l) => {
              if (l.tipo === 'conta') alternar(l.id)
            }
      }
      mobileLayout={compacto ? 'cards' : 'table'}
      renderCard={
        compacto && base
          ? (l) => (
              <CartaoDaLinha
                base={base}
                plano={plano}
                linha={l}
                colunas={colunas}
                por={por}
                refs={refs.get(l.id)}
                referencia={referenciaExibida}
                subs={subs}
                travada={buscando}
                onAlternar={() => alternar(l.id)}
              />
            )
          : undefined
      }
      dadosAoVivo
      calculadora={{
        rotulo: 'Comparativo do plano',
        contexto: `co|${plano}|${consulta.periodo.de}|${consulta.periodo.ate}|${consulta.lojas.join(',')}`,
        // Shift + clique: o total e a conta aberta não entram junto com as partes deles (senão
        // o valor sairia em dobro); a conta fechada entra pelos itens dela.
        linhaNoIntervalo: (l) => l.tipo === 'item' || (l.tipo === 'conta' && !l.aberto),
      }}
      countNoun="linhas"
      pageSize={1000}
      fillHeight={!compacto}
      maxBodyHeight={ALTURA_NO_CELULAR}
      fullscreenToggle
      emptyState={
        <EmptyState
          title={buscando ? 'Nada encontrado' : 'Nenhum valor no período'}
          description={
            buscando
              ? 'Nenhuma conta ou item com esse nome.'
              : `As lojas escolhidas não lançaram o plano de ${NOME_PLANO[plano].toLowerCase()} nos meses escolhidos.`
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
            placeholder="Buscar conta ou item…"
            aria-label="Buscar conta ou item"
            className="pl-9"
          />
        </div>
      }
      actions={
        <Button
          variant="ghost"
          // No celular, só o ícone (padrão 27), do tamanho dos ícones do SDK; o `after` aumenta a área de toque.
          className={cn(
            'shrink-0',
            compacto
              ? "relative h-9 w-9 px-0 after:absolute after:-inset-1 after:content-['']"
              : 'h-9 gap-1.5 px-3 [@media(hover:none)]:h-11'
          )}
          aria-label={tudoAberto ? 'Fechar todas as contas' : 'Abrir todas as contas'}
          onClick={() => setAbertas(tudoAberto ? new Set() : new Set(idsDasContas))}
          disabled={buscando}
        >
          {tudoAberto ? (
            <ChevronsDownUp className="h-4 w-4" aria-hidden />
          ) : (
            <ChevronsUpDown className="h-4 w-4" aria-hidden />
          )}
          {!compacto && (tudoAberto ? 'Fechar todas' : 'Abrir todas')}
        </Button>
      }
      onExport={() => exportar()}
    />
  )

  return (
    <div
      ref={setAreaDaAba}
      className={cn('flex flex-col gap-2', compacto ? 'shrink-0' : PREENCHE)}
      data-tour={comTour ? 'dashboard-plano-porcionamento-desperdicio-comparativos' : undefined}
    >
      {controles}
      {botaoDoResumo && resumoAberto && (
        <div ref={setFaixa} className="shrink-0">
          <CartoesDoComparativo
            plano={plano}
            resumos={resumos}
            referencia={referenciaExibida}
            femininas={por !== 'estado'}
          />
        </div>
      )}
      {linhaDoResumo}
      {umaLoja ? (
        <div className="flex shrink-0 grow items-start justify-center rounded-lg border border-border bg-surface">
          <EmptyState
            title="Escolha duas ou mais lojas"
            description="A aba compara as lojas escolhidas entre si. Com uma loja só (ou só uma com plano no período), não há média, melhor nem pior. Marque mais lojas na barra e clique em Consultar."
          />
        </div>
      ) : (
        // O Total do plano fica preso no alto: soma às 4 linhas.
        <MolduraDaTabela preencher={!compacto} fixas={1}>
          {comHover ? (
            <DicaDaGrade alvo={alvo} className={cn('flex flex-col', !compacto && 'min-h-0 flex-1')}>
              {grade}
            </DicaDaGrade>
          ) : (
            <div ref={alvo} className={cn('flex flex-col', !compacto && 'min-h-0 flex-1')}>
              {grade}
            </div>
          )}
        </MolduraDaTabela>
      )}
    </div>
  )
}
