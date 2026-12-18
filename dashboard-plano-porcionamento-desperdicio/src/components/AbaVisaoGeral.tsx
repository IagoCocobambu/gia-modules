import { useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ChefHat, RefreshCw } from 'lucide-react'
import { Button, EmptyState, SearchableSelect, SegmentedControl, Skeleton } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { compararAnos, nomeDaConta, type AnoAAno } from '../ano-a-ano'
import type { useVisaoGeral } from '../api/dashboard-plano-porcionamento-desperdicio'
import { fmtPontos } from '../formato'
import {
  DICA_KPI,
  formatKg,
  formatMoeda,
  formatPct,
  formatQtd,
  kgCurto,
  pesoCurto,
  mesAtualChave,
  mesCurto,
  moedaCurta,
  naOrdemDasLojas,
  nomeDaLoja,
  percentual,
  precoCompra,
  precoReal,
  quantasLojas,
  quantosItens,
  TEXTO_DESPERDICIO,
  TEXTO_LOJA,
  TEXTO_PORCIONAMENTO,
  TEXTO_CONTA,
  TEXTO_RENDIMENTO,
  textoDoPeriodo,
  type MedidaKg,
} from '../helpers'
import { folhaDe } from '../exportar'
import { useEntradaEmCascata } from '../hooks/use-entrada'
import { RolagemDaVisao } from '../hooks/use-montar-ao-rolar'
import {
  folhaDasContas,
  folhaDoAproveitamento,
  folhaDoAproveitamentoPorLoja,
  folhaDoDesperdicioPorMes,
  folhaDoLiberado,
  folhaDoRendimento,
  folhasDoAnoAAno,
  folhasDoDesperdicioPorLoja,
} from '../planilhas-da-visao'
import {
  precoPorLoja,
  TEXTO_DIFERENCA,
  TEXTO_DO_MOTIVO,
  TEXTO_ESPERADO,
  type LojaNoPreco,
  type PrecoPorLoja,
} from '../preco-esperado'
import type {
  Consulta,
  ItemDoDesperdicio,
  LojaDoPlano,
  ModoDeComparacao,
  Plano,
  SomasPorcionamento,
  VisaoGeralDesperdicio,
  VisaoGeralPorcionamento,
  VisaoGeralResposta,
} from '../types'
import {
  aproveitamentoPorLoja,
  desperdicioPorLoja,
  diferenca,
  resumirDesperdicio,
  resumirPorcionamento,
  variacao,
  type AproveitamentoPorLoja,
  type ResumoDesperdicio,
  type ResumoPorcionamento,
} from '../visao-geral'
import { MESES_PARA_A_MEDIANA } from '../validacoes'
import { CartaoComExcel, type ExcelDoCartao } from './CartaoComExcel'
import { Dica } from './Dica'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { CartaoKpi } from './graficos/CartaoKpi'
import { ColunaDividida, type MesDividido } from './graficos/ColunaDividida'
import { LegendaDeSeries } from './graficos/ColunasAgrupadas'
import { DesvioDoEsperado, type ItemDesvio } from './graficos/DesvioDoEsperado'
import { FaixaDeCem, type ItemDaFaixa, type SerieDaFaixa } from './graficos/FaixaDeCem'
import { ListaComTendencia, type LinhaDaLista } from './graficos/ListaComTendencia'
import { MudancaNoAno } from './graficos/MudancaNoAno'
import { NormalEAConferir, type LojaNormal, type MesAConferir } from './graficos/NormalEAConferir'
import { NumeroComLinha } from './graficos/NumeroComLinha'
import { PioresEMelhores, type LojaComparada } from './graficos/PioresEMelhores'
import { MensagemErro } from './MensagemErro'
import { TabelaDaVisao } from './TabelaDaVisao'
import { TabelaPlana } from './TabelaPlana'
import type { Coluna } from './TabelaPorConta'

// A Visão geral do plano escolhido (conceito §11, proposta A, escolha do usuário em 14/12/2026),
// no modelo dos Dashboards de Contas, Preço e Manutenção:
//   Desempenho geral (4 números, com a variação contra o "Comparar com") → Evolução →
//   Composição → Desempenho das lojas.
// Cada cartão abre em TELA CHEIA com o gráfico no alto e, embaixo, a tabela completa — as
// tabelas que eram as abas da tela (Plano Consolidado, Individual, Comparativo, BD…). A tabela
// só é montada (e buscada) na tela cheia.
//
// A variação compara a mesma loja no mesmo mês (ver `src/visao-geral.ts`).

const COMPARACOES: { value: ModoDeComparacao; label: string }[] = [
  { value: 'ano', label: 'Ano anterior' },
  { value: 'anterior', label: 'Período anterior' },
]

/** As partes do rendimento, nas barras empilhadas. */
const COR_NOBRE = 'var(--color-blue-500, #2b7fff)'
const COR_SECUNDARIO = 'var(--color-teal-600, #009689)'
const COR_SUBPRODUTO = 'var(--color-amber-500, #f59e0b)'
/** A perda é o que sobrou, não uma parte aproveitada: cinza, como o fundo. */
const COR_PERDA = 'color-mix(in oklab, var(--color-muted-foreground) 30%, var(--color-surface))'
/** As colunas do Rendimento por item; a última é o que falta para o liberado. */
const PARTES_DO_RENDIMENTO: SerieDaFaixa[] = [
  { id: 'nobre', curto: 'Nobre', cor: COR_NOBRE, ...TEXTO_RENDIMENTO.nobre },
  { id: 'secundario', curto: 'Sec.', cor: COR_SECUNDARIO, ...TEXTO_RENDIMENTO.secundario },
  { id: 'subproduto', curto: 'Sub.', cor: COR_SUBPRODUTO, ...TEXTO_RENDIMENTO.subproduto },
  { id: 'perda', curto: 'Perda', cor: COR_PERDA, ...TEXTO_RENDIMENTO.perda },
]
/** Classe do seletor dentro do cartão no celular: largura toda, botões altos. */
const SEG_CELULAR =
  'w-full [&>button]:min-h-10 [&>button]:flex-1 [&>button]:justify-center [&>button]:px-1'

function Secao({
  titulo,
  extra,
  acoes,
  tourId,
  children,
}: {
  titulo: string
  extra?: ReactNode
  acoes?: ReactNode
  tourId?: string
  children: ReactNode
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2" data-tour={tourId}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="text-sm font-semibold text-foreground">{titulo}</h2>
        {extra}
        {acoes && <div className="ml-auto flex flex-wrap items-center gap-2">{acoes}</div>}
      </div>
      {children}
    </section>
  )
}

interface Props {
  consulta: Consulta
  plano: Plano
  /** A consulta da Visão geral — fica na view, que também precisa do estado dela (barra). */
  q: ReturnType<typeof useVisaoGeral>
  modo: ModoDeComparacao
  onModo: (m: ModoDeComparacao) => void
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>
  /** O corpo do módulo: é ele que rola no celular. */
  areaRef: RefObject<HTMLDivElement | null>
  compacto: boolean
  comTour: boolean
}

export function AbaVisaoGeral({
  consulta,
  plano,
  q,
  modo,
  onModo,
  mapaDeLojas,
  areaRef,
  compacto,
  comTour,
}: Props) {
  const raiz = useRef<HTMLDivElement>(null)
  // Os cartões surgem, e os gráficos são montados, conforme ESTE elemento rola (conceito §27).
  const rolagem = compacto ? areaRef : raiz
  // As linhas na ordem das lojas na tela: os cálculos da aba mantêm essa ordem nos empates.
  const dados = useMemo<VisaoGeralResposta | undefined>(() => {
    const d = q.data
    if (!d || d.plano !== plano) return undefined
    return d.plano === 'porcionamento'
      ? {
          ...d,
          lojaMes: naOrdemDasLojas(d.lojaMes, mapaDeLojas, (l) => l.loja),
          lojaItem: naOrdemDasLojas(d.lojaItem, mapaDeLojas, (l) => l.loja),
        }
      : {
          ...d,
          lojaMes: naOrdemDasLojas(d.lojaMes, mapaDeLojas, (l) => l.loja),
          contaLoja: naOrdemDasLojas(d.contaLoja, mapaDeLojas, (l) => l.loja),
        }
  }, [q.data, plano, mapaDeLojas])
  useEntradaEmCascata(rolagem, !q.isFetching && dados !== undefined)

  if (q.error && !q.isFetching) {
    return (
      <div className="flex shrink-0 grow justify-center px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem={plano === 'desperdicio' ? 'Plano de desperdícios' : 'Plano de porcionamento'}
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )
  }
  if (!dados) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3" aria-busy>
        <Skeleton className="h-5 w-64" />
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} className="h-20 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-lg" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
      </div>
    )
  }

  const base: Comum = {
    consulta,
    mapaDeLojas,
    compacto,
    comTour,
    modo,
    acoesDoTopo: (
      <>
        <span className="hidden text-xs text-muted-foreground sm:inline">Comparar com</span>
        <SegmentedControl<ModoDeComparacao>
          value={modo}
          onChange={onModo}
          ariaLabel="Comparar com"
          options={COMPARACOES}
        />
        <Dica content="Buscar os números de novo">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
            aria-label="Atualizar"
            className="h-9 px-2.5 [@media(hover:none)]:h-11"
          >
            <RefreshCw className={cn('h-4 w-4', q.isFetching && 'animate-spin')} aria-hidden />
          </Button>
        </Dica>
      </>
    ),
  }

  return (
    <div
      ref={raiz}
      className={cn(
        // `relative`: os elementos `absolute` das tabelas ficam presos aqui dentro.
        '@container relative',
        // Em tela baixa ela para em 20rem e o corpo do módulo rola (padrão 26).
        compacto ? 'shrink-0' : 'custom-scrollbar min-h-[20rem] flex-1 overflow-y-auto pr-1'
      )}
      data-tour={comTour ? 'dashboard-plano-porcionamento-desperdicio-visao' : undefined}
    >
      <RolagemDaVisao.Provider value={rolagem}>
        {dados.plano === 'porcionamento' ? (
          <VisaoPorcionamento d={dados} {...base} />
        ) : (
          <VisaoDesperdicio d={dados} {...base} />
        )}
      </RolagemDaVisao.Provider>
    </div>
  )
}

// ── O que as duas visões dividem ──────────────────────────────────────────

interface Comum {
  consulta: Consulta
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>
  compacto: boolean
  comTour: boolean
  modo: ModoDeComparacao
  /** "Comparar com" e Atualizar, à direita do Desempenho geral. */
  acoesDoTopo: ReactNode
}

const tour = (comTour: boolean, parte: string) =>
  comTour ? `dashboard-plano-porcionamento-desperdicio-visao-${parte}` : undefined

/** `jan/25 a nov/25`; um mês só, `jan/25`. */
const faixaDeMeses = (meses: number[]) =>
  meses.length > 1
    ? `${mesCurto(meses[0])} a ${mesCurto(meses[meses.length - 1])}`
    : meses.map(mesCurto).join('')

/**
 * "vs. 2025" quando a comparação cabe num ano; senão, o modo por extenso. `periodo` são os meses
 * que a variação compara: o mês em andamento fica fora, e `emAndamento` diz isso por escrito.
 */
function textosDaComparacao(modo: ModoDeComparacao, r: ResumoPorcionamento | ResumoDesperdicio) {
  const soEmAndamento = r.mesesDaVariacao.length === 0
  const meses = soEmAndamento ? r.mesesComparacao : r.mesesDaVariacao
  const fora = r.meses.filter((_, k) => !r.terminados[k])
  const anos = new Set(meses.map((m) => Math.floor(m / 100)))
  const rotuloVariacao =
    modo === 'anterior'
      ? 'vs. período anterior'
      : anos.size === 1
        ? `vs. ${[...anos][0]}`
        : 'vs. ano anterior'
  const nome = modo === 'ano' ? 'do ano anterior' : 'do período anterior'
  const emAndamento =
    fora.length === 0
      ? ''
      : `${faixaDeMeses(fora)}, em andamento, ${fora.length === 1 ? 'fica' : 'ficam'} fora da variação`
  const semVariacao = soEmAndamento ? 'mês em andamento, sem variação' : 'sem plano na comparação'
  return {
    rotuloVariacao,
    periodo: faixaDeMeses(meses),
    nome,
    emAndamento,
    semVariacao,
    temVariacao: !soEmAndamento,
  }
}

/** O rótulo do mês no eixo: só o nome com um ano só (com o ano, os rótulos se encostavam). */
function rotuladorDeMes(meses: number[]) {
  const umAno = Math.floor(meses[0] / 100) === Math.floor(meses[meses.length - 1] / 100)
  return (m: number) => (umAno ? mesCurto(m).slice(0, 3) : mesCurto(m))
}

/** A dica de um número do topo: a conta (a mesma da FAQ) e o que a seta compara. */
function comDicaKpi(texto: string, seta: string, cartao: ReactNode): ReactNode {
  return (
    <Dica
      content={
        <span className="block max-w-[20rem] whitespace-pre-line text-left">{`${texto}\n${seta}`}</span>
      }
    >
      <div className="h-full min-w-0 [@media(hover:hover)]:cursor-help">{cartao}</div>
    </Dica>
  )
}

function contextoDoArquivo(consulta: Consulta, plano: string, lojas: string) {
  return `${plano} · ${textoDoPeriodo(consulta.periodo)} · ${lojas}`
}

function periodoDoArquivo(consulta: Consulta) {
  const p = consulta.periodo
  return p.de === p.ate ? p.de : `${p.de} a ${p.ate}`
}

/** O "Baixar os dados em Excel" dos cartões de um plano; `recorte` = o item escolhido no cartão. */
const excelDosCartoes =
  (consulta: Consulta, plano: string, lojas: string) =>
  (titulo: string, folhas: ExcelDoCartao['folhas'], recorte?: string): ExcelDoCartao => ({
    titulo: `${plano} - ${titulo}`,
    contexto: [contextoDoArquivo(consulta, plano, lojas), recorte].filter(Boolean).join(' · '),
    periodo: periodoDoArquivo(consulta),
    folhas,
  })

function SemDado({ plano, consulta }: { plano: string; consulta: Consulta }) {
  return (
    <div className="flex min-h-[16rem] flex-1 items-start justify-center rounded-lg border border-border bg-surface">
      <EmptyState
        icon={ChefHat}
        title={`Sem plano de ${plano} no período`}
        description={`As lojas escolhidas não têm plano de ${plano} em ${textoDoPeriodo(consulta.periodo)}. Troque o período ou as lojas e consulte de novo.`}
      />
    </div>
  )
}

/** O seletor de item dos rankings de loja ("Todos os itens" = vazio). */
function SeletorDeItem({
  itens,
  valor,
  onValor,
  rotulo,
}: {
  itens: string[]
  valor: string
  onValor: (v: string) => void
  rotulo: string
}) {
  const opcoes = useMemo(
    () => [{ value: '', label: 'Todos os itens' }, ...itens.map((i) => ({ value: i, label: i }))],
    [itens]
  )
  return (
    <div className="w-full min-w-0 sm:w-52 md:w-64">
      <SearchableSelect<string>
        options={opcoes}
        value={valor}
        onChange={onValor}
        placeholder="Todos os itens"
        searchPlaceholder="Buscar item…"
        triggerProps={{ 'aria-label': rotulo }}
      />
    </div>
  )
}

// ── Porcionamento ─────────────────────────────────────────────────────────

const MEDIDAS: { value: Extract<MedidaKg, 'real' | 'global' | 'nobre'>; label: string }[] = [
  { value: 'real', label: 'Real' },
  { value: 'global', label: 'Global' },
  { value: 'nobre', label: 'Nobre' },
]

const tp = TEXTO_PORCIONAMENTO

// Sem a nota, quem soma a coluna no Excel acha menos Kg que nos outros cartões e não sabe por quê.
const NOTAS_DO_PRECO = [
  'O Kg e o aproveitamento daqui são só os que entram na conta do preço: ficam fora os itens sem preço na loja e os meses com o preço fora da curva. Por isso a soma do Kg pode ser menor que a dos outros cartões.',
]

const COLUNAS_LOJA_PRECO: Coluna<LojaNoPreco>[] = [
  {
    id: 'loja',
    titulo: 'Loja',
    nome: 'Loja',
    dica: 'A loja.',
    formato: 'texto',
    item: (l) => l.nome,
  },
  {
    id: 'liberado',
    titulo: 'Liberado (Kg)',
    nome: `${tp.liberado.nome} (Kg)`,
    dica: tp.liberado.dica,
    formato: 'kg',
    item: (l) => l.somas.liberado,
  },
  {
    id: 'real',
    titulo: 'Aprov. Real (%)',
    nome: `${tp.real.nome} (%)`,
    dica: `${tp.real.dica}`,
    formato: 'pct',
    item: (l) => percentual(l.somas, 'real'),
  },
  {
    id: 'compra',
    titulo: 'Compra (R$/Kg)',
    nome: tp.compra.nome,
    dica: tp.compra.dica,
    formato: 'moeda',
    item: (l) => precoCompra(l.somas),
  },
  {
    id: 'precoReal',
    titulo: 'Preço Real (R$/Kg)',
    nome: tp.precoReal.nome,
    dica: tp.precoReal.dica,
    formato: 'moeda',
    item: (l) => l.preco,
  },
  {
    id: 'esperado',
    titulo: 'Esperado (R$/Kg)',
    nome: 'Preço Real esperado do Kg',
    dica: TEXTO_ESPERADO,
    formato: 'moeda',
    item: (l) => l.esperado,
  },
  {
    id: 'diferenca',
    titulo: 'Diferença (%)',
    nome: 'Diferença para o esperado (%)',
    dica: TEXTO_DIFERENCA,
    formato: 'pct',
    item: (l) => l.diferenca,
  },
  {
    id: 'comparacao',
    titulo: 'No gráfico',
    nome: 'No gráfico',
    dica: 'Se a loja entra no gráfico. Não entra com menos de 10% do Kg liberado médio por loja, com aproveitamento fora de 0–100% ou sem preço válido.',
    formato: 'texto',
    item: (l) => (l.fora ? TEXTO_DO_MOTIVO[l.fora] : 'Sim'),
  },
]

/** Quantas lojas em cada lista do Aproveitamento real por loja. */
const LOJAS_POR_LISTA = 5

/** As lojas que o cartão do aproveitamento não compara, e por quê; por extenso na tela cheia. */
function ForaDoAproveitamento({
  a,
  nome,
  cheia,
}: {
  a: AproveitamentoPorLoja
  nome: (loja: number) => string
  cheia: boolean
}) {
  const poucas = a.poucoVolume.length
  if (poucas === 0 && a.aConferir.length === 0) return null
  return (
    <p>
      Fora da comparação:{' '}
      {a.aConferir.length > 0 && (
        <span className="font-medium text-destructive">
          ⚠{' '}
          {a.aConferir
            .slice(0, cheia ? undefined : 3)
            .map((l) => `${nome(l.loja)} (${formatPct(l.valor)})`)
            .join(', ')}
          {!cheia && a.aConferir.length > 3 && ` e mais ${a.aConferir.length - 3}`}
          <span className="font-normal text-muted-foreground">, lançamento a conferir</span>
        </span>
      )}
      {a.aConferir.length > 0 && poucas > 0 && '; '}
      {poucas > 0 &&
        `${quantasLojas(poucas)} com pouco volume, menos de ${kgCurto(a.minimoKg)} liberados`}
      {cheia &&
        poucas > 0 &&
        `: ${a.poucoVolume.map((l) => `${nome(l.loja)} (${formatPct(l.valor)} de ${kgCurto(l.somas.liberado)})`).join(', ')}`}
      .
    </p>
  )
}

/** O que ficou de fora do gráfico de preço, numa frase (vazio = nada ficou). */
function notaDoPreco(p: PrecoPorLoja): string {
  const frases: string[] = []
  const n = p.fora.length
  if (n > 0) {
    const motivos = [
      { m: 'pouco', texto: 'com pouco Kg liberado' },
      { m: 'aproveitamento', texto: 'com aproveitamento fora de 0–100%' },
      { m: 'semPreco', texto: 'sem preço válido' },
    ]
      .map(({ m, texto }) => ({ q: p.fora.filter((l) => l.fora === m).length, texto }))
      .filter((x) => x.q > 0)
    const detalhe =
      motivos.length === 1 ? motivos[0].texto : motivos.map((x) => `${x.q} ${x.texto}`).join(', ')
    frases.push(
      `${quantasLojas(n)} fora do gráfico (${detalhe}): ${n === 1 ? 'aparece' : 'aparecem'} na tabela do cartão expandido.`
    )
  }
  if (p.mesesFora > 0)
    frases.push(
      p.mesesFora === 1
        ? '1 preço de compra fora da curva não entrou na conta (veja em Validações).'
        : `${p.mesesFora} preços de compra fora da curva não entraram na conta (veja em Validações).`
    )
  return frases.join(' ')
}

function VisaoPorcionamento({
  d,
  consulta,
  mapaDeLojas,
  compacto,
  comTour,
  modo,
  acoesDoTopo,
}: Comum & { d: VisaoGeralPorcionamento }) {
  const r = useMemo(() => resumirPorcionamento(d, mesAtualChave()), [d])
  const [medida, setMedida] = useState<(typeof MEDIDAS)[number]['value']>('real')
  const [itemAprov, setItemAprov] = useState('')
  const [itemPreco, setItemPreco] = useState('')
  const nomesDosItens = useMemo(
    () =>
      [...r.itens]
        .map((i) => i.item)
        .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })),
    [r.itens]
  )

  // Kg liberado de cada mês, com as mesmas lojas da variação separadas das demais.
  const liberadoPorMes = useMemo<MesDividido[]>(() => {
    const rotulo = rotuladorDeMes(r.meses)
    const kg = (v: number) => `${Math.round(v).toLocaleString('pt-BR')} Kg`
    return r.meses.map((mes, k) => {
      const total = r.porMes[k].liberado
      const { atual, anterior, lojas: mesmas } = r.mesmasPorMes[k]
      const lojas = r.lojasPorMes[k]
      const comp = mesCurto(r.mesesComparacao[k])
      return {
        rotulo: rotulo(mes),
        total,
        base: atual,
        risco: anterior > 0 ? anterior : null,
        variacao: variacao(atual, anterior),
        parcial: !r.terminados[k],
        linhas: [
          { rotulo: 'Total', valor: kg(total) },
          { marca: 'base', rotulo: 'Mesmas lojas', valor: kg(atual) },
          { marca: 'topo', rotulo: 'Outras lojas', valor: kg(total - atual) },
          { marca: 'risco', rotulo: `Mesmas em ${comp}`, valor: mesmas > 0 ? kg(anterior) : '—' },
        ],
        nota:
          lojas === 0
            ? 'Nenhuma loja com plano no mês.'
            : `${lojas} ${lojas === 1 ? 'loja' : 'lojas'} com plano no mês, ${mesmas} também em ${comp}. A variação é só delas.`,
      }
    })
  }, [r])

  // Preço real do Kg de cada loja contra o esperado (`src/preco-esperado.ts`).
  const preco = useMemo(
    () => precoPorLoja(d.lojaItem, itemPreco, mapaDeLojas),
    [d.lojaItem, itemPreco, mapaDeLojas]
  )
  const desviosDoPreco = useMemo<ItemDesvio[]>(
    () =>
      preco.comparadas.map((l) => ({
        chave: String(l.loja),
        rotulo: l.nome,
        desvio: l.diferenca ?? 0,
        valorFormatado: formatMoeda(l.preco),
        esperadoFormatado: formatMoeda(l.esperado),
        detalhe: `Compra ${formatMoeda(precoCompra(l.somas))} · Aprov. Real ${formatPct(percentual(l.somas, 'real'))}`,
      })),
    [preco]
  )
  const aprov = useMemo(() => aproveitamentoPorLoja(r, itemAprov), [r, itemAprov])
  const tabelaDoPreco = useMemo(() => [...preco.comparadas, ...preco.fora], [preco])

  if (r.lojaMesNoPeriodo === 0) return <SemDado plano="porcionamento" consulta={consulta} />

  const {
    rotuloVariacao,
    periodo: periodoComp,
    nome: nomeComp,
    emAndamento,
    semVariacao,
    temVariacao,
  } = textosDaComparacao(modo, r)
  const rotulo = rotuladorDeMes(r.meses)
  const serie = (f: (s: SomasPorcionamento) => number | null) =>
    compacto ? undefined : r.porMes.map(f)
  const comp = { rotuloVariacao, semVariacao }
  const seta = (pontos: boolean, melhor: 'maior' | 'menor' | null) =>
    !temVariacao
      ? `${emAndamento}.`
      : `Seta: a variação ${rotuloVariacao}${periodoComp ? ` (${periodoComp})` : ''}${pontos ? ', em pontos percentuais' : ''}, comparando cada loja com ela mesma no mês correspondente (o loja-mês sem o mês da comparação fica fora).${emAndamento && ` ${emAndamento}.`}${melhor === 'maior' ? ' Verde = subiu; vermelho = caiu.' : melhor === 'menor' ? ' Verde = caiu; vermelho = subiu.' : ''}`
  const rotuloLojas = quantasLojas(consulta.lojas.length)
  const excel = excelDosCartoes(consulta, 'Porcionamento', rotuloLojas)
  const tabela =
    (visao: 'consolidado' | 'individual' | 'comparativo' | 'base') =>
    ({ preencher }: { preencher: boolean }) => (
      <TabelaDaVisao
        plano="porcionamento"
        visao={visao}
        consulta={consulta}
        mapaDeLojas={mapaDeLojas}
        preencher={preencher}
      />
    )
  const nomeMedida = MEDIDAS.find((m) => m.value === medida)!.label

  // Aproveitamento real por loja: as piores e as melhores (o item escolhido, ou todos).
  const redeAprov = (() => {
    const s = itemAprov ? r.itens.find((i) => i.item === itemAprov)?.somas : r.periodo
    return (s && percentual(s, 'real')) ?? 0
  })()
  const nomeNoAprov = (loja: number) => nomeDaLoja(mapaDeLojas, loja)
  const lojasAprov = aprov.lojas.map<LojaComparada>((l) => ({
    chave: String(l.loja),
    rotulo: nomeNoAprov(l.loja),
    valor: l.valor,
    porMes: l.porMes,
    detalhes: [
      `${formatKg(l.somas.liberado)} Kg liberados`,
      ...(l.mesesAConferir.length > 0
        ? [
            `Fora da linha, a conferir (0% ou acima de 100%): ${l.mesesAConferir.map(rotulo).join(', ')}`,
          ]
        : []),
    ],
  }))
  const restamNoAprov =
    lojasAprov.length > 1 &&
    [true, false].some(
      (pior) => lojasAprov.filter((l) => l.valor < redeAprov === pior).length > LOJAS_POR_LISTA
    )

  // Rendimento por item: em que virou o liberado (a perda é o resto).
  const rendimento = (cheia: boolean): ItemDaFaixa[] =>
    r.itens.slice(0, cheia ? undefined : compacto ? 6 : 8).map((i) => ({
      chave: i.item,
      rotulo: i.item,
      total: i.somas.liberado,
      partes:
        i.somas.liberado > 0
          ? (['nobre', 'secundario', 'subproduto'] as const).map((m) => percentual(i.somas, m) ?? 0)
          : null,
    }))

  return (
    <div className="flex flex-col gap-5 pb-4">
      <Secao
        titulo="Desempenho geral"
        tourId={tour(comTour, 'numeros')}
        extra={
          <span className="text-xs text-muted-foreground">
            {r.lojas} {r.lojas === 1 ? 'loja com plano' : 'lojas com plano'} em{' '}
            {textoDoPeriodo(consulta.periodo)}
            {temVariacao &&
              ` · variação ${rotuloVariacao} (${periodoComp}), na mesma loja e no mesmo mês`}
            {emAndamento && ` · ${emAndamento}`}
            {r.foraDaVariacao > 0 &&
              ` · ${r.foraDaVariacao} de ${r.lojaMesDaVariacao} loja-mês sem o mês da comparação ${r.foraDaVariacao === 1 ? 'fica' : 'ficam'} fora da variação`}
          </span>
        }
        acoes={acoesDoTopo}
      >
        <div className="grid grid-cols-1 gap-2 @sm:grid-cols-2 @4xl:grid-cols-4">
          {comDicaKpi(
            DICA_KPI.real,
            seta(true, 'maior'),
            <CartaoKpi
              rotulo="Aproveitamento real"
              valor={formatPct(percentual(r.periodo, 'real'))}
              variacao={diferenca(
                percentual(r.mesmasAtual, 'real'),
                percentual(r.mesmasAnterior, 'real')
              )}
              tipoVariacao="pontos"
              melhorQuando="maior"
              serie={serie((s) => percentual(s, 'real'))}
              atraso={0}
              {...comp}
            />
          )}
          {comDicaKpi(
            DICA_KPI.global,
            seta(true, 'maior'),
            <CartaoKpi
              rotulo="Aproveitamento global"
              valor={formatPct(percentual(r.periodo, 'global'))}
              variacao={diferenca(
                percentual(r.mesmasAtual, 'global'),
                percentual(r.mesmasAnterior, 'global')
              )}
              tipoVariacao="pontos"
              melhorQuando="maior"
              serie={serie((s) => percentual(s, 'global'))}
              atraso={40}
              {...comp}
            />
          )}
          {comDicaKpi(
            DICA_KPI.liberado,
            seta(false, null),
            <CartaoKpi
              rotulo="Kg liberado"
              valor={kgCurto(r.periodo.liberado)}
              variacao={variacao(r.mesmasAtual.liberado, r.mesmasAnterior.liberado)}
              melhorQuando="maior"
              serie={serie((s) => s.liberado)}
              atraso={80}
              {...comp}
            />
          )}
          {comDicaKpi(
            DICA_KPI.precoReal,
            seta(false, 'menor'),
            <CartaoKpi
              rotulo="Preço real do Kg"
              valor={formatMoeda(precoReal(r.periodo))}
              variacao={(() => {
                const a = precoReal(r.mesmasAtual)
                const b = precoReal(r.mesmasAnterior)
                return a !== null && b !== null ? variacao(a, b) : null
              })()}
              melhorQuando="menor"
              serie={serie(precoReal)}
              atraso={120}
              {...comp}
              semVariacao={temVariacao ? 'sem preço na comparação' : semVariacao}
            />
          )}
        </div>
      </Secao>

      <Secao titulo="Evolução" tourId={tour(comTour, 'evolucao')}>
        <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
          <CartaoComExcel
            titulo="Aproveitamento, mês a mês"
            atraso={160}
            reserva={[234, 388]}
            excel={excel(`Aproveitamento ${nomeMedida} por mês`, () =>
              folhaDoAproveitamento(r, medida, nomeMedida)
            )}
            descricao={`Aproveitamento ${nomeMedida.toLowerCase()} das lojas escolhidas em cada mês (Kg ÷ Kg liberado).${r.meses.length > 1 ? ` A tracejada é o mesmo mês ${nomeComp}.` : ''}`}
            acao={
              <SegmentedControl<(typeof MEDIDAS)[number]['value']>
                value={medida}
                onChange={setMedida}
                ariaLabel="Qual aproveitamento"
                className={compacto ? SEG_CELULAR : undefined}
                options={MEDIDAS}
              />
            }
            compacto={compacto}
            grafico={(cheia) => (
              <NumeroComLinha
                total={percentual(r.periodo, medida)}
                diferenca={diferenca(
                  percentual(r.mesmasAtual, medida),
                  percentual(r.mesmasAnterior, medida)
                )}
                rotuloDiferenca={rotuloVariacao}
                meses={r.meses.map((m, k) => ({
                  rotulo: rotulo(m),
                  valor: percentual(r.porMes[k], medida),
                  comparacao: percentual(r.porMesComparacao[k], medida),
                  emAndamento: !r.terminados[k],
                }))}
                nomeComparacao={nomeComp.replace(/^do /, 'Mês do ')}
                formatar={formatPct}
                cheia={cheia}
              />
            )}
            tabela={tabela('individual')}
          />
          <CartaoComExcel
            titulo="Kg liberado, mês a mês"
            atraso={220}
            reserva={[284, 396]}
            excel={excel('Kg liberado por mês', () => folhaDoLiberado(r))}
            descricao={`Quanto foi liberado para porcionar em cada mês. O risco é o que as mesmas lojas liberaram no mês correspondente ${nomeComp}, e o % é a variação delas.`}
            compacto={compacto}
            grafico={(cheia) => (
              <ColunaDividida
                meses={liberadoPorMes}
                nomes={
                  modo === 'ano'
                    ? {
                        base: 'Com plano nos dois anos',
                        topo: 'Sem plano no ano anterior',
                        risco: 'As mesmas lojas no ano anterior',
                      }
                    : {
                        base: 'Com plano nos dois períodos',
                        topo: 'Sem plano no período anterior',
                        risco: 'As mesmas lojas no período anterior',
                      }
                }
                medida="kg"
                notaDaVariacao="só nas mesmas lojas"
                altura={cheia ? 200 : 240}
              />
            )}
            tabela={tabela('base')}
          />
        </div>
      </Secao>

      <Secao titulo="Composição" tourId={tour(comTour, 'composicao')}>
        <CartaoComExcel
          titulo="Rendimento por item"
          atraso={280}
          reserva={[324, 614]}
          excel={excel('Rendimento por item', () => folhaDoRendimento(r))}
          descricao="Em que virou o que foi liberado de cada item: porção nobre, porção secundária, subproduto ou perda. Os itens com mais Kg liberado primeiro."
          compacto={compacto}
          grafico={(cheia) => (
            <div className="flex flex-col gap-1.5">
              <LegendaDeSeries
                series={PARTES_DO_RENDIMENTO.map((p) => ({ id: p.id, nome: p.titulo, cor: p.cor }))}
              />
              <FaixaDeCem
                itens={rendimento(cheia)}
                series={PARTES_DO_RENDIMENTO}
                formatar={pesoCurto}
                tituloItem={TEXTO_RENDIMENTO.item}
                tituloTotal={TEXTO_RENDIMENTO.liberado}
                tituloFaixa={TEXTO_RENDIMENTO.faixa}
                rolar={cheia && !compacto}
              />
              {rendimento(cheia).some(
                (i) => (i.partes ?? []).reduce((s, p) => s + p, 0) > 1.0005
              ) && (
                <p className="text-xs text-muted-foreground">
                  Perda negativa: o plano lançou mais Kg aproveitado do que liberado. Veja os casos
                  na aba Validações.
                </p>
              )}
              {!cheia && r.itens.length > (compacto ? 6 : 8) && (
                <p className="text-xs text-muted-foreground">
                  Os {compacto ? 6 : 8} itens com mais Kg liberado, de{' '}
                  {quantosItens(r.itens.length)}. Expanda o cartão para ver todos.
                </p>
              )}
            </div>
          )}
          tabela={tabela('consolidado')}
        />
      </Secao>

      <Secao titulo="Desempenho das lojas" tourId={tour(comTour, 'lojas')}>
        <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
          <CartaoComExcel
            titulo="Aproveitamento real por loja"
            atraso={340}
            reserva={[316, 588]}
            excel={excel(
              'Aproveitamento por loja',
              () => folhaDoAproveitamentoPorLoja(r, aprov, redeAprov, nomeNoAprov),
              itemAprov || 'Todos os itens'
            )}
            descricao="As lojas mais abaixo e mais acima das lojas escolhidas juntas no período, com o mês a mês de cada uma."
            acao={
              <SeletorDeItem
                itens={nomesDosItens}
                valor={itemAprov}
                onValor={setItemAprov}
                rotulo="Item do aproveitamento por loja"
              />
            }
            compacto={compacto}
            grafico={(cheia) => (
              <div className="flex flex-col gap-2">
                {lojasAprov.length === 0 ? (
                  <p className="py-6 text-left text-sm text-muted-foreground">
                    {aprov.poucoVolume.length + aprov.aConferir.length > 0
                      ? 'Nenhuma loja a comparar no período.'
                      : 'Nenhuma loja escolhida porcionou o item no período.'}
                  </p>
                ) : (
                  <PioresEMelhores
                    key={`${itemAprov}|${cheia}`}
                    itens={lojasAprov}
                    meses={r.meses.map(rotulo)}
                    referencia={redeAprov}
                    formatar={formatPct}
                    formatarDiferenca={fmtPontos}
                    porLista={LOJAS_POR_LISTA}
                    comPaginas={cheia}
                  />
                )}
                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  {lojasAprov.length > 0 && (
                    <p>
                      {r.meses.length > 1 &&
                        `Linha: ${rotulo(r.meses[0])} a ${rotulo(r.meses[r.meses.length - 1])}; tracejada: `}
                      {r.lojas === 1
                        ? r.meses.length > 1
                          ? 'a loja no período inteiro'
                          : 'A loja no período:'
                        : r.meses.length > 1
                          ? 'lojas escolhidas juntas'
                          : 'Lojas escolhidas juntas:'}{' '}
                      {r.meses.length > 1 ? `(${formatPct(redeAprov)})` : formatPct(redeAprov)}.
                      {!cheia &&
                        restamNoAprov &&
                        ` Expanda o cartão para ver as ${lojasAprov.length.toLocaleString('pt-BR')} lojas.`}
                    </p>
                  )}
                  <ForaDoAproveitamento a={aprov} nome={nomeNoAprov} cheia={cheia} />
                </div>
              </div>
            )}
            tabela={tabela('comparativo')}
          />
          <CartaoComExcel
            titulo="Preço real do Kg por loja"
            atraso={400}
            reserva={[344, 542]}
            excel={excel(
              'Preço real do Kg por loja',
              () => [
                {
                  ...folhaDe('Dados', [], COLUNAS_LOJA_PRECO, tabelaDoPreco),
                  fixas: 1,
                  notas: NOTAS_DO_PRECO,
                },
              ],
              itemPreco || 'Todos os itens'
            )}
            descricao={
              itemPreco
                ? 'Quanto custou o Kg do item que virou porção em cada loja, contra o esperado: o preço das lojas escolhidas juntas. As mais caras primeiro.'
                : 'Quanto custou o Kg que virou porção em cada loja, contra o esperado: o preço das lojas escolhidas juntas, nos mesmos itens. As mais caras primeiro.'
            }
            acao={
              <SeletorDeItem
                itens={nomesDosItens}
                valor={itemPreco}
                onValor={setItemPreco}
                rotulo="Item do preço por loja"
              />
            }
            compacto={compacto}
            grafico={(cheia) =>
              preco.comparadas.length < 2 ? (
                <p className="py-6 text-left text-sm text-muted-foreground">
                  {tabelaDoPreco.every((l) => l.preco === null)
                    ? 'Nenhuma loja escolhida tem preço para o item no período.'
                    : 'A comparação precisa de ao menos duas lojas com preço e volume no período. Expanda o cartão para ver o preço de cada loja.'}
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  <DesvioDoEsperado
                    key={itemPreco}
                    itens={desviosDoPreco}
                    tituloValor="Preço real"
                    rotuloAbaixo="Mais barata"
                    rotuloAcima="Mais cara"
                    substantivoPlural="lojas"
                    porPagina={cheia || compacto ? 6 : 8}
                  />
                  {notaDoPreco(preco) && (
                    <p className="text-xs text-muted-foreground">{notaDoPreco(preco)}</p>
                  )}
                </div>
              )
            }
            tabela={({ preencher }) => (
              <TabelaPlana<LojaNoPreco>
                linhas={tabelaDoPreco}
                idDe={(l) => String(l.loja)}
                colunas={COLUNAS_LOJA_PRECO}
                titulo="Preço real do Kg por loja"
                subtitulo={itemPreco || undefined}
                aba="Porcionamento - Preço por loja"
                contexto={`${contextoDoArquivo(consulta, 'Porcionamento', rotuloLojas)} · ${itemPreco || 'Todos os itens'}`}
                periodo={periodoDoArquivo(consulta)}
                countNoun="lojas"
                busca="Buscar loja…"
                preencher={preencher}
              />
            )}
          />
        </div>
      </Secao>
    </div>
  )
}

// ── Desperdícios ──────────────────────────────────────────────────────────

const td = TEXTO_DESPERDICIO

const COLUNAS_ITENS: Coluna<ItemDoDesperdicio>[] = [
  {
    id: 'item',
    titulo: 'Item',
    nome: 'Item',
    dica: 'O item do plano, com o número.',
    formato: 'texto',
    item: (i) => i.item,
  },
  {
    id: 'conta',
    titulo: 'Conta',
    nome: 'Conta',
    dica: 'O grupo do item no plano (1 PROTEÍNAS, 7 HORTIFRUTI…).',
    formato: 'texto',
    item: (i) => i.conta,
  },
  {
    id: 'categoria',
    titulo: 'Categoria',
    nome: td.categoria.nome,
    dica: td.categoria.dica,
    formato: 'texto',
    item: (i) => i.categoria,
  },
  {
    id: 'medida',
    titulo: 'Medida',
    nome: td.medida.nome,
    dica: td.medida.dica,
    formato: 'texto',
    item: (i) => i.medida,
  },
  {
    id: 'quantidade',
    titulo: 'Quantidade',
    nome: td.quantidade.nome,
    dica: td.quantidade.dica,
    formato: 'qtd',
    item: (i) => i.quantidade,
  },
  {
    id: 'valor',
    titulo: 'Valor (R$)',
    nome: td.valor.nome,
    dica: td.valor.dica,
    formato: 'moeda',
    item: (i) => i.valor,
  },
]

/** Os rótulos dos dois lados: o ano, ou a faixa de meses quando o período cruza o ano. */
function rotulosDosAnos(a: AnoAAno) {
  const rotulo = (meses: number[]) => {
    const anos = new Set(meses.map((m) => Math.floor(m / 100)))
    return anos.size === 1 ? String([...anos][0]) : faixaDeMeses(meses)
  }
  return { anterior: rotulo(a.mesesAnterior), atual: rotulo(a.meses) }
}

function descricaoDoAnoAAno(a: AnoAAno): string {
  if (a.meses.length === 0) return 'O que mudou no valor jogado fora contra o ano anterior.'
  const { anterior } = rotulosDosAnos(a)
  const umAno = /^\d{4}$/.test(anterior)
  const nome = (m: number) => mesCurto(m).slice(0, 3)
  const faixa =
    a.meses.length === 1
      ? `, em ${nome(a.meses[0])}`
      : `, de ${nome(a.meses[0])} a ${nome(a.meses[a.meses.length - 1])}`
  return `O que mudou no valor jogado fora contra ${anterior}${umAno ? faixa : ''}, nas mesmas lojas.`
}

/**
 * O valor sem o `R$`, para as linhas do cartão: `1,97 mi`, `72 mil`, `957`. Com uma casa só no
 * milhão, as Proteínas iam de "2 mi" a "1,9 mi" com uma diferença de 72 mil.
 */
function reaisCurtos(v: number): string {
  const f = (n: number, casas: number) =>
    n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
  if (v >= 1e6) return `${f(v / 1e6, 2)} mi`
  return v >= 1e3 ? `${f(v / 1e3, 0)} mil` : f(v, 0)
}

/** O cartão Ano a ano (conceito §23): o que mudou, por conta ou por loja. */
function CartaoAnoAAno({
  a,
  mapaDeLojas,
  compacto,
  cheia,
}: {
  a: AnoAAno
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>
  compacto: boolean
  cheia: boolean
}) {
  if (a.comparado.lojaMes === 0)
    return (
      <p className="py-6 text-left text-sm text-muted-foreground">
        {a.meses.length === 0
          ? 'O período só tem o mês em andamento: ele entra na comparação quando terminar.'
          : 'Nenhuma loja tem desperdício normal no mesmo mês dos dois anos para comparar. A tela cheia mostra cada ano como foi lançado.'}
      </p>
    )
  const { anterior, atual } = rotulosDosAnos(a)
  const todas = a.lojas.length + a.lojasComPoucosMeses
  const fora = [
    a.foraDaCurva > 0 ? 'os meses fora da curva' : '',
    a.semPar > 0 ? 'as lojas sem o mês nos dois anos' : '',
  ].filter(Boolean)
  // Período de um mês: nem os dois anos juntos dão os 4 meses da regra da curva.
  const semCurva = a.semCurva > a.comparado.lojaMes / 2
  return (
    <MudancaNoAno
      rotuloAnterior={anterior}
      rotuloAtual={atual}
      anterior={a.comparado.anterior}
      atual={a.comparado.atual}
      contas={a.contas.map((c) => ({ ...c, rotulo: nomeDaConta(c.chave) }))}
      lojas={a.lojas.map((l) => ({
        ...l,
        rotulo: nomeDaLoja(mapaDeLojas, Number(l.chave)),
        detalhe: `${l.meses} ${l.meses === 1 ? 'mês comparado' : 'meses comparados'}`,
      }))}
      lojasPorPonta={cheia ? 8 : compacto ? 3 : 4}
      ladoALado={cheia}
      rolar={cheia && !compacto}
      notaDasLojas={
        a.lojasComPoucosMeses > 0
          ? `Só as ${a.lojas.length} de ${todas} lojas com ${a.minimoDeMeses} meses ou mais para comparar.`
          : ''
      }
      rodape={`Total lançado: ${moedaCurta(a.lancado.anterior)} em ${anterior} e ${moedaCurta(a.lancado.atual)} em ${atual}.${fora.length > 0 ? ` Ficam fora da comparação ${fora.join(' e ')}.` : ''}${semCurva ? ' Com tão poucos meses, o cartão não separa os meses fora da curva: um lançamento errado entra na conta.' : ''}`}
      formatar={moedaCurta}
      formatarCurto={reaisCurtos}
      formatarInteiro={formatMoeda}
      classeDoSeletor={compacto ? SEG_CELULAR : undefined}
    />
  )
}

/** `7,3×`; de 10 para cima, sem casa: `59×`; quase nada: `<0,1×`. */
const vezes = (v: number) =>
  v < 0.05 ? '<0,1×' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 })}×`

function VisaoDesperdicio({
  d,
  consulta,
  mapaDeLojas,
  compacto,
  comTour,
  modo,
  acoesDoTopo,
}: Comum & { d: VisaoGeralDesperdicio }) {
  const r = useMemo(() => resumirDesperdicio(d, mesAtualChave()), [d])
  const anoAAno = useMemo(() => compararAnos(d, mesAtualChave()), [d])
  const porLoja = useMemo(() => desperdicioPorLoja(d.lojaMes, r), [d, r])

  // Desperdício de cada mês, com as lojas com o mês fora da curva separadas (conceito §20).
  const perdaPorMes = useMemo<MesDividido[]>(() => {
    const rotulo = rotuladorDeMes(r.meses)
    return r.meses.map((mes, k) => {
      const c = r.curvaPorMes[k]
      const total = r.porMes[k]
      const maiores = c.fora.slice(0, 3)
      return {
        rotulo: rotulo(mes),
        total,
        base: c.normal,
        risco: null,
        variacao: variacao(c.mesmasAtual, c.mesmasAnterior),
        parcial: !r.terminados[k],
        linhas: [
          { rotulo: 'Total', valor: moedaCurta(total) },
          { marca: 'base', rotulo: 'Mês normal', valor: moedaCurta(c.normal) },
          {
            marca: 'topo',
            rotulo: `Fora da curva (${c.fora.length})`,
            valor: moedaCurta(total - c.normal),
          },
          ...maiores.map((l) => ({
            rotulo: nomeDaLoja(mapaDeLojas, l.loja),
            valor: moedaCurta(l.valor),
          })),
        ],
        nota:
          r.lojasPorMes[k] === 0
            ? 'Nenhuma loja com desperdício no mês.'
            : `Variação contra ${mesCurto(r.mesesComparacao[k])}: ${c.mesmas} ${c.mesmas === 1 ? 'loja' : 'lojas'} com os dois meses normais.`,
      }
    })
  }, [r, mapaDeLojas])

  if (r.lojaMesNoPeriodo === 0) return <SemDado plano="desperdícios" consulta={consulta} />

  const {
    rotuloVariacao,
    periodo: periodoComp,
    nome: nomeComp,
    emAndamento,
    semVariacao,
    temVariacao,
  } = textosDaComparacao(modo, r)
  const comp = { rotuloVariacao, semVariacao }
  const textoComp = `${rotuloVariacao}${periodoComp ? ` (${periodoComp})` : ''}`
  const seta = (texto: string) => (temVariacao ? texto : `${emAndamento}.`)
  const rotuloLojas = quantasLojas(consulta.lojas.length)
  const excel = excelDosCartoes(consulta, 'Desperdícios', rotuloLojas)
  const nomeNaLista = (loja: number) => nomeDaLoja(mapaDeLojas, loja)
  const tabela =
    (visao: 'consolidado' | 'individual' | 'anos' | 'lojas') =>
    ({ preencher }: { preencher: boolean }) => (
      <TabelaDaVisao
        plano="desperdicio"
        visao={visao}
        consulta={consulta}
        mapaDeLojas={mapaDeLojas}
        preencher={preencher}
      />
    )

  // Por loja por mês: todos os loja-mês do período (a média não precisa do par).
  const porLojaMes = r.valor / r.lojaMesNoPeriodo
  const lojaMesComp = d.lojaMes.filter((l) => l.mes >= d.comparacao.de && l.mes <= d.comparacao.ate)
  const lojasComp = new Set(lojaMesComp.map((l) => l.loja)).size

  // As contas, com a linha dos meses já terminados: o mês em andamento faria todas "caírem".
  const mesesDaLinha = r.meses.filter((_, k) => r.terminados[k])
  const listaDeContas: LinhaDaLista[] = r.contas.map((c) => {
    const porMes = c.porMes.filter((_, k) => r.terminados[k])
    const pico = porMes.indexOf(Math.max(...porMes))
    return {
      chave: c.conta,
      rotulo: c.conta,
      valor: moedaCurta(c.valor),
      parte: c.valor / r.valor,
      porMes,
      variacao: variacao(c.mesmasAtual, c.mesmasAnterior),
      detalhes: [
        { rotulo: 'Valor', valor: formatMoeda(c.valor) },
        { rotulo: 'Do total', valor: formatPct(c.valor / r.valor) },
        ...(porMes.length > 1
          ? [{ rotulo: `Pico, ${mesCurto(mesesDaLinha[pico])}`, valor: formatMoeda(porMes[pico]) }]
          : []),
        ...(c.foraDaCurva > 0
          ? [{ rotulo: 'Fora da curva', valor: formatMoeda(c.foraDaCurva) }]
          : []),
      ],
      nota: temVariacao
        ? `Na variação: ${formatMoeda(c.mesmasAtual)} agora e ${formatMoeda(c.mesmasAnterior)} antes.`
        : undefined,
    }
  })
  const rankingItens: ItemRanking[] = r.itens
    .filter((i) => i.valor > 0)
    .map((i) => ({
      chave: i.item,
      rotulo: i.item,
      valor: i.valor,
      valorFormatado: moedaCurta(i.valor),
      detalhe: `${formatQtd(i.quantidade)} ${i.medida} · ${i.conta}`,
    }))
  const rotuloDoMes = rotuladorDeMes(r.meses)
  const umaLoja = porLoja.lojas.length === 1
  const lojasNormais: LojaNormal[] = porLoja.lojas.map((l) => ({
    chave: String(l.loja),
    rotulo: nomeDaLoja(mapaDeLojas, l.loja),
    valor: moedaCurta(l.normal),
    vezes: umaLoja || porLoja.media <= 0 ? undefined : vezes(l.normal / porLoja.media),
    porMes: l.porMes,
    variacao: l.atual !== null && l.anterior !== null ? variacao(l.atual, l.anterior) : null,
    detalhes: [
      { rotulo: 'Por mês normal', valor: formatMoeda(l.normal) },
      { rotulo: 'Meses na conta', valor: String(l.meses) },
      { rotulo: 'Total lançado', valor: formatMoeda(l.total) },
    ],
    nota:
      l.atual !== null && l.anterior !== null
        ? `Na variação, ${l.mesesComparados} ${l.mesesComparados === 1 ? 'mês' : 'meses'} em comum: ${formatMoeda(l.atual)} por mês agora e ${formatMoeda(l.anterior)} antes.`
        : undefined,
  }))
  const mesesAConferir: MesAConferir[] = porLoja.aConferir.map((m) => ({
    chave: `${m.loja}|${m.mes}`,
    rotulo: nomeDaLoja(mapaDeLojas, m.loja),
    mes: rotuloDoMes(m.mes),
    valor: moedaCurta(m.valor),
    vezes: vezes(m.valor / m.normal),
    detalhes: [
      { rotulo: `Lançado em ${mesCurto(m.mes)}`, valor: formatMoeda(m.valor) },
      { rotulo: 'Mês normal da loja', valor: formatMoeda(m.normal) },
    ],
  }))
  const linhaDeMeses = porLoja.mesesDaLinha

  return (
    <div className="flex flex-col gap-5 pb-4">
      <Secao
        titulo="Desempenho geral"
        tourId={tour(comTour, 'numeros')}
        extra={
          <span className="text-xs text-muted-foreground">
            {r.lojas} {r.lojas === 1 ? 'loja com desperdício' : 'lojas com desperdício'} em{' '}
            {textoDoPeriodo(consulta.periodo)}
            {temVariacao && ` · variação ${textoComp}`}
            {emAndamento && ` · ${emAndamento}`}
            {r.foraDaVariacao > 0 &&
              ` · ${r.foraDaVariacao} de ${r.lojaMesDaVariacao} loja-mês sem o mês da comparação ${r.foraDaVariacao === 1 ? 'fica' : 'ficam'} fora da variação do valor`}
          </span>
        }
        acoes={acoesDoTopo}
      >
        <div className="grid grid-cols-1 gap-2 @sm:grid-cols-2 @4xl:grid-cols-4">
          {comDicaKpi(
            DICA_KPI.valor,
            seta(
              `Seta: a variação ${textoComp}, comparando cada loja com ela mesma no mês correspondente (o loja-mês sem o mês da comparação fica fora).${emAndamento && ` ${emAndamento}.`} Verde = caiu; vermelho = subiu.`
            ),
            <CartaoKpi
              rotulo="Valor desperdiçado"
              valor={moedaCurta(r.valor)}
              variacao={variacao(r.mesmasAtual, r.mesmasAnterior)}
              melhorQuando="menor"
              serie={compacto ? undefined : r.porMes}
              atraso={0}
              {...comp}
            />
          )}
          {comDicaKpi(
            DICA_KPI.porLojaMes,
            seta(
              `Seta: a variação ${textoComp}, contra a média de todos os loja-mês da comparação.${emAndamento && ` ${emAndamento}.`} Verde = caiu; vermelho = subiu.`
            ),
            <CartaoKpi
              rotulo="Por loja, por mês"
              valor={moedaCurta(porLojaMes)}
              variacao={
                r.porLojaMesAtual !== null && r.porLojaMesAnterior !== null
                  ? variacao(r.porLojaMesAtual, r.porLojaMesAnterior)
                  : null
              }
              melhorQuando="menor"
              serie={
                compacto
                  ? undefined
                  : r.porMes.map((v, k) => (r.lojasPorMes[k] ? v / r.lojasPorMes[k] : null))
              }
              atraso={40}
              {...comp}
            />
          )}
          {comDicaKpi(
            DICA_KPI.itens,
            seta(
              `Seta: a variação ${textoComp}, nas mesmas lojas escolhidas.${emAndamento && ` ${emAndamento}.`} Verde = caiu; vermelho = subiu.`
            ),
            <CartaoKpi
              rotulo="Itens com perda"
              valor={d.itensComPerda.periodo.toLocaleString('pt-BR')}
              variacao={
                temVariacao
                  ? variacao(
                      d.itensComPerda.terminados.periodo,
                      d.itensComPerda.terminados.comparacao
                    )
                  : null
              }
              melhorQuando="menor"
              atraso={80}
              {...comp}
            />
          )}
          {comDicaKpi(
            DICA_KPI.lojas,
            `Sem seta: mais lojas lançando não é melhor nem pior. Ao lado, quantas lançaram na comparação (${faixaDeMeses(r.mesesComparacao)}).`,
            <CartaoKpi
              rotulo="Lojas com perda"
              valor={r.lojas.toLocaleString('pt-BR')}
              variacao={null}
              rotuloVariacao={rotuloVariacao}
              semVariacao={`${lojasComp} na comparação`}
              atraso={120}
            />
          )}
        </div>
      </Secao>

      <Secao titulo="Evolução" tourId={tour(comTour, 'evolucao')}>
        <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
          <CartaoComExcel
            titulo="Desperdício mês a mês"
            atraso={160}
            reserva={[284, 392]}
            excel={excel('Desperdício por mês', () => folhaDoDesperdicioPorMes(r, nomeNaLista))}
            descricao={`O valor jogado fora em cada mês. O listrado são as lojas com o mês fora da curva, a conferir; o % compara com o mês correspondente ${nomeComp}, sem elas.`}
            compacto={compacto}
            grafico={(cheia) => (
              <ColunaDividida
                meses={perdaPorMes}
                nomes={{ base: 'Lojas em mês normal', topo: 'Lojas com o mês fora da curva' }}
                listrada
                medida="reais"
                notaDaVariacao="nas mesmas lojas, sem os meses fora da curva"
                altura={cheia ? 200 : 240}
              />
            )}
            tabela={tabela('individual')}
          />
          <CartaoComExcel
            titulo="Ano a ano"
            atraso={220}
            reserva={[361, 620]}
            excel={excel('Ano a ano', () =>
              folhasDoAnoAAno(anoAAno, rotulosDosAnos(anoAAno), nomeDaConta, nomeNaLista)
            )}
            descricao={descricaoDoAnoAAno(anoAAno)}
            compacto={compacto}
            grafico={(cheia) => (
              <CartaoAnoAAno
                a={anoAAno}
                mapaDeLojas={mapaDeLojas}
                compacto={compacto}
                cheia={cheia}
              />
            )}
            tabela={tabela('anos')}
          />
        </div>
      </Secao>

      <Secao titulo="Composição" tourId={tour(comTour, 'composicao')}>
        <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
          <CartaoComExcel
            titulo="Desperdício por conta"
            atraso={280}
            reserva={[291, 696]}
            excel={excel('Desperdício por conta', () => folhaDasContas(r))}
            descricao={`O valor jogado fora em cada conta do plano.${temVariacao ? ` A variação compara com ${nomeComp === 'do ano anterior' ? 'o ano anterior, nas mesmas lojas e meses' : 'o período anterior, nas mesmas lojas'}, sem os meses fora da curva.` : ''}`}
            compacto={compacto}
            grafico={(cheia) => (
              <ListaComTendencia
                rolar={cheia && !compacto}
                linhas={listaDeContas}
                temMeses={mesesDaLinha.length > 1}
                temVariacao={temVariacao}
                colunas={{
                  rotulo: { titulo: 'Conta', dica: TEXTO_CONTA.conta },
                  meses: {
                    titulo:
                      mesesDaLinha.length > 1
                        ? `${rotuladorDeMes(r.meses)(mesesDaLinha[0])} a ${rotuladorDeMes(r.meses)(mesesDaLinha[mesesDaLinha.length - 1])}`
                        : 'Meses',
                    dica: TEXTO_CONTA.meses,
                  },
                  valor: { titulo: 'Valor', dica: TEXTO_CONTA.valor },
                  parte: { titulo: '%', dica: TEXTO_CONTA.parte },
                  variacao: {
                    // “vs. período anterior” quebraria em três linhas na coluna.
                    titulo: modo === 'anterior' ? 'vs. anterior' : rotuloVariacao,
                    dica: TEXTO_CONTA.variacao,
                  },
                }}
              />
            )}
            tabela={tabela('consolidado')}
          />
          <CartaoComExcel
            titulo="Itens que mais pesam"
            atraso={340}
            reserva={[221, 249]}
            excel={excel('Itens que mais pesam', () => [
              folhaDe('Dados', [], COLUNAS_ITENS, r.itens),
            ])}
            descricao="Os itens com mais valor jogado fora nas lojas escolhidas, no período."
            compacto={compacto}
            grafico={(cheia) => (
              <BarrasRanking
                itens={rankingItens}
                substantivoPlural="itens"
                porPagina={cheia || compacto ? 6 : 8}
              />
            )}
            tabela={({ preencher }) => (
              <TabelaPlana<ItemDoDesperdicio>
                linhas={r.itens}
                idDe={(i) => `${i.conta}|${i.item}`}
                colunas={COLUNAS_ITENS}
                titulo="Itens que mais pesam"
                subtitulo={`${moedaCurta(r.valor)} jogados fora`}
                aba="Desperdícios - Itens"
                contexto={contextoDoArquivo(consulta, 'Desperdícios', rotuloLojas)}
                periodo={periodoDoArquivo(consulta)}
                countNoun="itens"
                busca="Buscar item, conta ou categoria…"
                preencher={preencher}
              />
            )}
          />
        </div>
      </Secao>

      <Secao titulo="Desempenho das lojas" tourId={tour(comTour, 'lojas')}>
        <CartaoComExcel
          titulo="Desperdício por loja"
          atraso={400}
          reserva={[370, 822]}
          excel={excel('Desperdício por loja', () =>
            folhasDoDesperdicioPorLoja(porLoja, nomeNaLista)
          )}
          descricao={`Quanto cada loja joga fora num mês normal${umaLoja ? '' : ` (média ${formatMoeda(porLoja.media)})`} e, à parte, os meses muito acima do normal dela, a conferir.${temVariacao ? ' “—” = poucos meses para comparar.' : ''}`}
          compacto={compacto}
          grafico={(cheia) => (
            <NormalEAConferir
              lojas={lojasNormais}
              conferir={mesesAConferir}
              porPagina={compacto || cheia ? 5 : 8}
              temMeses={linhaDeMeses.length > 1}
              temVariacao={temVariacao}
              colunas={{
                loja: { titulo: 'Loja', dica: TEXTO_LOJA.loja },
                meses: {
                  titulo:
                    linhaDeMeses.length > 1
                      ? `${rotuloDoMes(linhaDeMeses[0])} a ${rotuloDoMes(linhaDeMeses[linhaDeMeses.length - 1])}`
                      : 'Meses',
                  dica: TEXTO_LOJA.meses,
                },
                valor: { titulo: 'Por mês', dica: TEXTO_LOJA.valor },
                vezes: { titulo: '× média', dica: TEXTO_LOJA.vezes },
                variacao: {
                  titulo: rotuloVariacao,
                  dica: `${TEXTO_LOJA.variacao} Precisa de ${porLoja.minimoDeMeses} ${porLoja.minimoDeMeses === 1 ? 'mês' : 'meses'} em comum.`,
                },
                mes: { titulo: 'Mês', dica: TEXTO_LOJA.mes },
                valorDoMes: { titulo: 'Valor', dica: TEXTO_LOJA.valorDoMes },
                passou: { titulo: 'Passou', dica: TEXTO_LOJA.passou },
              }}
              semConferir={
                2 * r.meses.length < MESES_PARA_A_MEDIANA
                  ? 'Só dá para saber com 2 meses ou mais no período.'
                  : 'Nenhum mês fora da curva no período.'
              }
            />
          )}
          tabela={tabela('lojas')}
        />
      </Secao>
    </div>
  )
}
