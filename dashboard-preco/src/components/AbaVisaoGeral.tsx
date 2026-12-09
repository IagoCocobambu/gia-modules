import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Download, Loader2, RefreshCw, TriangleAlert } from 'lucide-react'
import { Button, EmptyState, SearchableSelect, SegmentedControl, Skeleton, toast } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useGraficoLojas } from '../api/dashboard-preco'
import {
  camposItens,
  camposLojas,
  camposMeses,
  CAMPOS_FORA,
  DICA,
  type ItemDoPainel,
  type MesDoPainel,
} from '../colunas-do-painel'
import { porCategoria } from '../arvore'
import { exportarVisaoGeral } from '../exportar'
import { COR } from '../graficos'
import { formatMoeda, formatMoedaCurta, formatPeriodo, formatPercentual } from '../helpers'
import { useEntradaEmCascata } from '../hooks/use-entrada'
import type { Consulta, ModoDeComparacao, ParteDoGasto, VisaoGeralResposta } from '../types'
import {
  acimaDoMelhor,
  aMaisSobreFaturamento,
  desempenho,
  desempenhoPorMes,
  diferenca,
  resumir,
  variacao,
  type DesempenhoDaUnidade,
} from '../visao-geral'
import { CartaoConsumo } from './CartaoConsumo'
import { Dica } from './Dica'
import { CartaoItemMesAMes } from './CartaoItemMesAMes'
import { CartaoPainel } from './CartaoPainel'
import { CartaoPrecoNasLojas } from './CartaoPrecoNasLojas'
import { TabelaDoCartao } from './TabelaDoCartao'
import { TabelaEmArvore } from './TabelaEmArvore'
import { TabelaMesAMes } from './TabelaMesAMes'
import { BarrasEmpilhadas, type ItemEmpilhado } from './graficos/BarrasEmpilhadas'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { CartaoKpi } from './graficos/CartaoKpi'
import { ColunasAgrupadas, LegendaDeSeries } from './graficos/ColunasAgrupadas'
import { LinhasNoTempo } from './graficos/LinhasNoTempo'

// A aba Visão geral (docs/conceito.md §21): a Visão geral do Dashboard de Contas para o plano
// de preço — proposta B de docs/artefatos/visao-geral-propostas.html (usuário, 03/12/2026).
// Quatro blocos que se leem de cima para baixo, como no modelo:
// - Desempenho geral: 4 cartões (`CartaoKpi`) com a variação contra o "Comparar com" (VG4,
//   nas mesmas lojas — VG5) e o minigráfico do mês a mês; o aviso dos preços fora do padrão
//   (VG3) abre a lista;
// - Evolução: pago × pelo melhor preço da rede (`ColunasAgrupadas`) e o % acima do melhor
//   preço com a comparação tracejada (`LinhasNoTempo`);
// - Composição: o gasto por categoria (`BarrasEmpilhadas`: o pago dividido em pelo melhor preço
//   + gasto a mais — proposta B de docs/artefatos/gasto-categoria-propostas.html, usuário,
//   03/12/2026) e os itens com mais gasto a mais (`BarrasRanking`);
// - Desempenho das lojas: gasto a mais ÷ faturamento por loja ou região (`BarrasRanking`) e
//   a tabela das lojas (`DataReport`).
//
// Cada cartão é um `CartaoPainel` (§22.1, proposta B de docs/artefatos/painel-cartoes-propostas.html):
// o botão do canto abre o cartão em tela cheia, com o gráfico no alto e a tabela completa
// (`DataReport`) embaixo — mês a mês, itens por categoria, itens, lojas ou regiões.
//
// A página rola; os gráficos não (decisão do modelo). No celular, quem rola é a tela.
// Os cartões não levam a dica do `CartaoKpi` (`ajuda`, uma `Tooltip` que abriria no toque): a dica
// vai por fora, pelo `Dica`, só com mouse (padrão 2). No celular, a conta de cada número está na
// FAQ.

const TODAS = '__todas'

// As cores do Gasto por categoria (escolha do usuário em 07/12/2026, depois das propostas de
// docs/artefatos/gasto-categoria-cores-propostas.html): o pelo melhor preço no AZUL do tema,
// chapado (o mesmo do ranking de itens ao lado), e o gasto a mais no AMARELO de alerta do tema
// (`--color-warning`, o mesmo tom do aviso "operações sem plano" da aba Comparativos — o tom que o
// usuário apontou). Pelo token, claro e escuro trocam sozinhos. Contraste entre as partes 1,83
// (claro) e 1,74 (escuro): o que as separa é o matiz — azul × amarelo são opostos e se distinguem
// em todo tipo de daltonismo (diferença 33 a 44). Antes: laranja (saturado), verde-azulado × azul
// (1,03 : 1, mesmo brilho e matizes vizinhos), azul suave × vermelho, amarelo-claro e cobre.
const COR_PELO_MELHOR = COR.serie
const COR_GASTO_A_MAIS = 'var(--color-warning)'
// O "% acima" à direita no mesmo amarelo, como o texto do aviso.
const CLASSE_DO_ACIMA = 'fill-warning'

const COMPARACOES: { value: ModoDeComparacao; label: string }[] = [
  { value: 'ano', label: 'Ano anterior' },
  { value: 'anterior', label: 'Período anterior' },
]

/** `2026-01` → `jan/26`. */
function mesCurto(m: string): string {
  const [ano, mes] = m.split('-')
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return `${nomes[Number(mes) - 1] ?? mes}/${(ano ?? '').slice(2)}`
}

/** Fração → `54,2%`. */
function pct1(v: number | null): string {
  return v === null
    ? '—'
    : `${(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
}

function Secao({
  titulo,
  extra,
  acoes,
  children,
  tourId,
}: {
  titulo: string
  extra?: ReactNode
  acoes?: ReactNode
  children: ReactNode
  tourId?: string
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
  dados: VisaoGeralResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  comTour: boolean
}

export function AbaVisaoGeral({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  comTour,
}: Props) {
  const raiz = useRef<HTMLDivElement>(null)
  useEntradaEmCascata(raiz, !carregando && dados !== undefined)
  const [modo, setModo] = useState<ModoDeComparacao>('ano')
  const [por, setPor] = useState<'loja' | 'regiao'>('loja')
  const [lojasPorMes, setLojasPorMes] = useState(false)
  const graficoLojas = useGraficoLojas(consulta)
  const [foraAberto, setForaAberto] = useState(false)
  const [exportando, setExportando] = useState(false)

  const resumo = useMemo(
    () => (dados ? resumir(dados.lojas, consulta.de, consulta.ate, modo) : null),
    [dados, consulta.de, consulta.ate, modo]
  )
  const mesesDoPeriodo = useMemo(() => new Set(resumo?.meses ?? []), [resumo])
  const unidades = useMemo<DesempenhoDaUnidade[]>(
    () =>
      dados
        ? desempenho(dados.lojas, mesesDoPeriodo, por).sort(
            (a, b) =>
              (aMaisSobreFaturamento(b.totais) ?? -1) - (aMaisSobreFaturamento(a.totais) ?? -1)
          )
        : [],
    [dados, mesesDoPeriodo, por]
  )
  const lojasParaExportar = useMemo(
    () =>
      dados
        ? desempenho(dados.lojas, mesesDoPeriodo, 'loja').sort((a, b) =>
            a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })
          )
        : [],
    [dados, mesesDoPeriodo]
  )

  // "vs. 2025" quando a comparação cabe num ano; senão, o modo por extenso.
  const rotuloVariacao = useMemo(() => {
    const anos = new Set((resumo?.mesesComparacao ?? []).map((m) => m.slice(0, 4)))
    if (modo === 'anterior') return 'vs. período anterior'
    return anos.size === 1 ? `vs. ${[...anos][0]}` : 'vs. ano anterior'
  }, [resumo, modo])
  const periodoComparacao =
    resumo && resumo.mesesComparacao.length > 0
      ? formatPeriodo(resumo.mesesComparacao[0], resumo.mesesComparacao.at(-1)!)
      : ''

  // A dica de cada cartão do alto (pedido do usuário, 07/12/2026): o que o número é, a conta
  // (`DICA`, a mesma dos cabeçalhos das tabelas) e o que a seta compara. Só com mouse (padrão 2):
  // no celular, a FAQ explica os quatro números.
  const comDica = (texto: string, pontos: boolean, cartao: ReactNode) => (
    <Dica
      content={
        <span className="block max-w-[20rem] whitespace-pre-line text-left">
          {`${texto}\nSeta: a variação ${rotuloVariacao}${periodoComparacao ? ` (${periodoComparacao})` : ''}${pontos ? ', em pontos percentuais' : ''}, só com as lojas que têm plano nos dois períodos. Vermelho = piorou; verde = melhorou.`}
        </span>
      }
    >
      <div className="h-full min-w-0 [@media(hover:hover)]:cursor-help">{cartao}</div>
    </Dica>
  )

  // Categoria do cartão "Itens com mais gasto a mais": recorta o ranking e a tabela. Categoria
  // que não existe na pesquisa nova volta para todas.
  const [categoriaEscolhida, setCategoriaEscolhida] = useState(TODAS)
  const categoriaItens =
    categoriaEscolhida !== TODAS && dados?.categorias.some((c) => c.nome === categoriaEscolhida)
      ? categoriaEscolhida
      : TODAS
  const itensRanking = useMemo<ItemRanking[]>(
    () =>
      (dados?.itens ?? [])
        .filter(
          (i) => i.pago - i.pelo > 0 && (categoriaItens === TODAS || i.categoria === categoriaItens)
        )
        .map((i) => ({
          chave: `${i.categoria}|${i.nome}`,
          rotulo: `${i.foraDoPadrao > 0 ? '⚠ ' : ''}${i.nome}`,
          valor: i.pago - i.pelo,
          valorFormatado: formatMoedaCurta(i.pago - i.pelo),
          detalhe: [
            categoriaItens === TODAS ? i.categoria : '',
            `pago ${formatMoedaCurta(i.pago)}`,
            `${pct1(i.pelo > 0 ? i.pago / i.pelo - 1 : null)} acima do melhor preço`,
            i.foraDoPadrao > 0
              ? `${i.foraDoPadrao} ${i.foraDoPadrao === 1 ? 'preço' : 'preços'} fora do padrão`
              : '',
          ]
            .filter(Boolean)
            .join(' · '),
        })),
    [dados, categoriaItens]
  )
  const unidadesRanking = useMemo<ItemRanking[]>(
    () =>
      unidades
        .filter((u) => aMaisSobreFaturamento(u.totais) !== null)
        .map((u) => ({
          chave: u.nome,
          rotulo: u.nome,
          valor: (aMaisSobreFaturamento(u.totais) ?? 0) * 100,
          valorFormatado: formatPercentual(aMaisSobreFaturamento(u.totais)),
          detalhe: `${formatMoedaCurta(u.totais.aMais)} a mais · faturamento ${formatMoedaCurta(u.totais.faturamento)}${por === 'regiao' ? ` · ${u.lojas} ${u.lojas === 1 ? 'loja' : 'lojas'}` : ''}`,
        })),
    [unidades, por]
  )

  const camposDasLojas = useMemo(() => camposLojas(por, lojasPorMes), [por, lojasPorMes])
  const unidadesPorMes = useMemo(
    () =>
      dados && lojasPorMes
        ? desempenhoPorMes(dados.lojas, resumo?.meses ?? [], por).sort(
            (a, b) =>
              a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }) || a.mes.localeCompare(b.mes)
          )
        : [],
    [dados, resumo, por, lojasPorMes]
  )
  const nomeComparacao = modo === 'ano' ? 'do ano anterior' : 'do período anterior'
  const camposDosItens = useMemo(() => camposItens(nomeComparacao), [nomeComparacao])
  // Os itens com o "Comparar com" (todas as operações escolhidas, nos meses da comparação) e,
  // do `grafico-lojas`, a marca e a loja e os meses do menor e do maior preço.
  const itensDoPainel = useMemo<ItemDoPainel[]>(() => {
    if (!dados || !resumo) return []
    const mesesComp = new Set(resumo.mesesComparacao)
    const comp = new Map<string, { pago: number; quantidade: number }>()
    for (const l of dados.itensNoMes) {
      if (!mesesComp.has(l.mes)) continue
      const t = comp.get(l.item) ?? { pago: 0, quantidade: 0 }
      t.pago += l.pago
      t.quantidade += l.quantidade
      comp.set(l.item, t)
    }
    const normal = (t: string) => t.replace(/\s+/g, ' ').trim()
    const doGrafico = new Map((graficoLojas.data?.itens ?? []).map((i) => [normal(i.descricao), i]))
    return dados.itens.map((i) => {
      const g = doGrafico.get(normal(i.nome))
      return {
        ...i,
        marca: g?.marca ?? null,
        menorEm: g?.melhor ? { loja: g.melhor.loja, meses: g.melhor.meses } : null,
        maiorEm: g?.pior ? { loja: g.pior.loja, meses: g.pior.meses } : null,
        comp: comp.get(i.nome) ?? null,
      }
    })
  }, [dados, resumo, graficoLojas.data])
  const camposDosMeses = useMemo(() => camposMeses(nomeComparacao), [nomeComparacao])
  const mesesDoPainel = useMemo<MesDoPainel[]>(
    () =>
      resumo
        ? resumo.meses.map((m, k) => ({
            mes: m,
            totais: resumo.porMes[k],
            mesComparacao: resumo.mesesComparacao[k] ?? null,
            comparacao: resumo.porMesComparacao[k] ?? null,
          }))
        : [],
    [resumo]
  )
  const itensDaCategoria = useMemo(
    () =>
      categoriaItens === TODAS
        ? itensDoPainel
        : itensDoPainel.filter((i) => i.categoria === categoriaItens),
    [itensDoPainel, categoriaItens]
  )
  // A tabela do Gasto por categoria: a árvore categoria → item, na ordem do plano, como o
  // Plano Consolidado (pedido do usuário, 04/12/2026). A categoria vira o grupo, então a coluna
  // Categoria sai; o nome do item é a 1ª coluna da árvore (com o ⚠ antes).
  const arvoreDasCategorias = useMemo(
    () =>
      porCategoria(
        itensDoPainel,
        (i) => i.categoria,
        (i) => i.indice
      ),
    [itensDoPainel]
  )
  const camposDaArvoreDeItens = useMemo(
    () => camposDosItens.filter((c) => c.id !== 'nome' && c.id !== 'categoria'),
    [camposDosItens]
  )
  const totalPagoCategorias = useMemo(
    () => (dados?.categorias ?? []).reduce((s, c) => s + c.pago, 0),
    [dados]
  )
  // O gráfico do cartão Gasto por categoria: uma barra por categoria (na ordem do pago), o
  // pago dividido em pelo melhor preço + gasto a mais; a dica traz o item com mais gasto a mais.
  const barrasDasCategorias = useMemo<ItemEmpilhado[]>(() => {
    if (!dados) return []
    const maior = new Map<string, ParteDoGasto>()
    const quantos = new Map<string, number>()
    for (const i of dados.itens) {
      quantos.set(i.categoria, (quantos.get(i.categoria) ?? 0) + 1)
      const m = maior.get(i.categoria)
      if (!m || i.pago - i.pelo > m.pago - m.pelo) maior.set(i.categoria, i)
    }
    return dados.categorias.map((c) => {
      const aMais = c.pago - c.pelo
      const top = maior.get(c.nome)
      const n = quantos.get(c.nome) ?? 0
      return {
        chave: c.nome,
        rotulo: c.nome,
        rotuloTotal: 'Pago',
        total: formatMoedaCurta(c.pago),
        destaque: `${pct1(c.pelo > 0 ? aMais / c.pelo : null)} acima`,
        partes: [
          {
            rotulo: 'Pelo melhor preço',
            valor: c.pelo,
            cor: COR_PELO_MELHOR,
            formatado: formatMoedaCurta(c.pelo),
          },
          {
            rotulo: 'Gasto a mais',
            valor: aMais,
            cor: COR_GASTO_A_MAIS,
            formatado: formatMoedaCurta(aMais),
          },
        ],
        detalhe: (
          <>
            <p>
              {pct1(totalPagoCategorias > 0 ? c.pago / totalPagoCategorias : null)} do pago ·{' '}
              {pct1(c.pelo > 0 ? aMais / c.pelo : null)} acima do melhor preço
            </p>
            <p>
              {n} {n === 1 ? 'item' : 'itens'}
              {c.foraDoPadrao > 0
                ? ` · ${c.foraDoPadrao.toLocaleString('pt-BR')} ${c.foraDoPadrao === 1 ? 'preço fora' : 'preços fora'} do padrão`
                : ''}
            </p>
            {top && top.pago - top.pelo > 0 && (
              <p>
                Maior gasto a mais: {top.nome} ({formatMoedaCurta(top.pago - top.pelo)})
              </p>
            )}
          </>
        ),
      }
    })
  }, [dados, totalPagoCategorias])
  // Os preços fora do padrão por loja (o gráfico do cartão): quantos e em quantos itens.
  const foraPorLoja = useMemo<ItemRanking[]>(() => {
    const porLoja = new Map<string, { n: number; itens: Set<string> }>()
    for (const f of dados?.foraDoPadrao ?? []) {
      const t = porLoja.get(f.loja) ?? { n: 0, itens: new Set<string>() }
      t.n += 1
      t.itens.add(f.item)
      porLoja.set(f.loja, t)
    }
    return [...porLoja]
      .sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0], 'pt-BR'))
      .map(([loja, t]) => ({
        chave: loja,
        rotulo: loja,
        valor: t.n,
        valorFormatado: t.n.toLocaleString('pt-BR'),
        detalhe: `${t.itens.size} ${t.itens.size === 1 ? 'item' : 'itens'}: ${[...t.itens].slice(0, 3).join(', ')}${t.itens.size > 3 ? '…' : ''}`,
      }))
  }, [dados])

  const exportar = async () => {
    if (!dados || !resumo) return
    setExportando(true)
    try {
      await exportarVisaoGeral(
        dados,
        resumo,
        lojasParaExportar,
        modo === 'ano' ? 'do ano anterior' : 'do período anterior',
        consulta
      )
    } catch (e) {
      console.error('[dashboard-preco] exportar visão geral:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    } finally {
      setExportando(false)
    }
  }

  if (carregando && !dados) {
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
  if (!dados || !resumo || resumo.meses.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
        <EmptyState
          title="Nenhum plano no período"
          description="As operações escolhidas não têm plano de preço nos meses escolhidos. Troque o período ou as operações e pesquise de novo."
        />
      </div>
    )
  }

  const { periodo, mesmasAtual, mesmasAnterior, porMes, porMesComparacao } = resumo
  const qtdFora = dados.foraDoPadrao.length
  const rede = aMaisSobreFaturamento(periodo)

  return (
    <div
      ref={raiz}
      className={cn(
        // `relative`: os elementos `absolute` das tabelas ficam presos aqui dentro (ver o
        // comentário da AbaVisaoGeral do Dashboard de Contas).
        '@container relative',
        compacto ? 'shrink-0' : 'custom-scrollbar min-h-0 flex-1 overflow-y-auto pr-1'
      )}
      data-tour={comTour ? 'dashboard-preco-visao' : undefined}
    >
      <div className="flex flex-col gap-5 pb-4">
        <Secao
          titulo="Desempenho geral"
          tourId={comTour ? 'dashboard-preco-visao-cartoes' : undefined}
          extra={
            <>
              <span className="text-xs text-muted-foreground">
                {periodo.lojas} {periodo.lojas === 1 ? 'loja com plano' : 'lojas com plano'} em{' '}
                {formatPeriodo(resumo.meses[0], resumo.meses.at(-1)!)} · variação {rotuloVariacao}
                {periodoComparacao && ` (${periodoComparacao})`}, nas mesmas lojas
                {resumo.foraDaVariacao.length > 0 &&
                  ` · ${resumo.foraDaVariacao.length} sem plano na comparação ${resumo.foraDaVariacao.length === 1 ? 'fica' : 'ficam'} fora da variação`}
              </span>
              {qtdFora > 0 && (
                <button
                  type="button"
                  onClick={() => setForaAberto(true)}
                  className="inline-flex min-h-7 items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2.5 text-xs font-semibold text-warning transition-colors duration-fast hover:bg-warning/20 [@media(hover:none)]:min-h-9"
                  data-tour={comTour ? 'dashboard-preco-fora-do-padrao' : undefined}
                >
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                  {qtdFora.toLocaleString('pt-BR')}{' '}
                  {qtdFora === 1 ? 'preço fora do padrão' : 'preços fora do padrão'}
                </button>
              )}
            </>
          }
          acoes={
            <>
              <span className="hidden text-xs text-muted-foreground sm:inline">Comparar com</span>
              <SegmentedControl<ModoDeComparacao>
                value={modo}
                onChange={setModo}
                ariaLabel="Comparar com"
                options={COMPARACOES}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={onAtualizar}
                disabled={carregando}
                aria-label="Atualizar"
                className="h-9 px-2.5 [@media(hover:none)]:h-11"
              >
                <RefreshCw className={cn('h-4 w-4', carregando && 'animate-spin')} aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void exportar()}
                disabled={exportando || carregando}
                className="h-9 gap-1.5 [@media(hover:none)]:h-11"
              >
                {exportando ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Download className="h-4 w-4" aria-hidden />
                )}
                Exportar
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-2 @sm:grid-cols-2 @4xl:grid-cols-4">
            {comDica(
              DICA.pago,
              false,
              <CartaoKpi
                rotulo="Pago no período"
                valor={formatMoedaCurta(periodo.pago)}
                variacao={variacao(mesmasAtual.pago, mesmasAnterior.pago)}
                melhorQuando="menor"
                rotuloVariacao={rotuloVariacao}
                semVariacao="sem plano na comparação"
                serie={compacto ? undefined : porMes.map((t) => t.pago)}
                atraso={0}
              />
            )}
            {comDica(
              DICA.aMais,
              false,
              <CartaoKpi
                rotulo="Gasto a mais"
                valor={formatMoedaCurta(periodo.aMais)}
                variacao={variacao(mesmasAtual.aMais, mesmasAnterior.aMais)}
                melhorQuando="menor"
                rotuloVariacao={rotuloVariacao}
                semVariacao="sem plano na comparação"
                serie={compacto ? undefined : porMes.map((t) => t.aMais)}
                atraso={40}
              />
            )}
            {comDica(
              DICA.acima,
              true,
              <CartaoKpi
                rotulo="Acima do melhor preço"
                valor={pct1(acimaDoMelhor(periodo))}
                variacao={diferenca(acimaDoMelhor(mesmasAtual), acimaDoMelhor(mesmasAnterior))}
                tipoVariacao="pontos"
                melhorQuando="menor"
                rotuloVariacao={rotuloVariacao}
                semVariacao="sem plano na comparação"
                serie={compacto ? undefined : porMes.map((t) => acimaDoMelhor(t))}
                atraso={80}
              />
            )}
            {comDica(
              DICA.sobreFat,
              true,
              <CartaoKpi
                rotulo="Gasto a mais ÷ faturamento"
                valor={formatPercentual(rede)}
                variacao={diferenca(
                  aMaisSobreFaturamento(mesmasAtual),
                  aMaisSobreFaturamento(mesmasAnterior)
                )}
                tipoVariacao="pontos"
                melhorQuando="menor"
                rotuloVariacao={rotuloVariacao}
                semVariacao="sem faturamento na comparação"
                serie={compacto ? undefined : porMes.map((t) => aMaisSobreFaturamento(t))}
                atraso={120}
              />
            )}
          </div>
        </Secao>

        <Secao titulo="Evolução" tourId={comTour ? 'dashboard-preco-visao-evolucao' : undefined}>
          <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
            <CartaoPainel
              titulo="Pago × melhor preço da rede"
              descricao="O que as lojas pagaram em cada mês e quanto as mesmas compras custariam pelo menor preço pago na rede por produto, no mês."
              compacto={compacto}
              grafico={(cheia) => (
                <>
                  <LegendaDeSeries
                    series={[
                      { id: 'pago', nome: 'Pago', cor: COR.faturamento },
                      { id: 'pelo', nome: 'Pelo melhor preço', cor: COR.lucro },
                    ]}
                  />
                  <ColunasAgrupadas
                    meses={resumo.meses.map((m, k) => ({
                      rotulo: mesCurto(m),
                      noPeriodo: false,
                      lojas: porMes[k].lojas,
                    }))}
                    series={[
                      {
                        id: 'pago',
                        nome: 'Pago',
                        cor: COR.faturamento,
                        valores: porMes.map((t) => t.pago),
                      },
                      {
                        id: 'pelo',
                        nome: 'Pelo melhor preço',
                        cor: COR.lucro,
                        valores: porMes.map((t) => t.pelo),
                      },
                    ]}
                    formatarEixo={formatMoedaCurta}
                    formatarValor={(v) => (v === null ? '—' : formatMoeda(v))}
                    altura={cheia ? 180 : 240}
                  />
                </>
              )}
              tabela={({ preencher }) => (
                <TabelaMesAMes
                  campos={camposDosMeses}
                  geral={mesesDoPainel}
                  lojas={dados.lojas}
                  mesesDoPeriodo={resumo.meses}
                  mesesDaComparacao={resumo.mesesComparacao}
                  consulta={consulta}
                  preencher={preencher}
                />
              )}
            />
            <CartaoPainel
              titulo="Acima do melhor preço, mês a mês"
              descricao={`Pago ÷ pelo melhor preço − 1. A tracejada é o mesmo mês da comparação (${modo === 'ano' ? 'ano anterior' : 'período anterior'}).`}
              compacto={compacto}
              grafico={(cheia) => (
                <>
                  <LegendaDeSeries
                    series={[
                      { id: 'atual', nome: 'Período', cor: COR.serie },
                      {
                        id: 'comp',
                        nome: modo === 'ano' ? 'Ano anterior' : 'Período anterior',
                        cor: COR.apagada,
                        tracejada: true,
                      },
                    ]}
                  />
                  <LinhasNoTempo
                    meses={resumo.meses.map((m) => ({ rotulo: mesCurto(m), noPeriodo: false }))}
                    series={[
                      {
                        id: 'atual',
                        nome: 'Período',
                        valores: porMes.map((t) => {
                          const a = acimaDoMelhor(t)
                          return a === null ? null : a * 100
                        }),
                      },
                      {
                        id: 'comp',
                        nome: modo === 'ano' ? 'Ano anterior' : 'Período anterior',
                        valores: porMesComparacao.map((t) => {
                          const a = acimaDoMelhor(t)
                          return a === null ? null : a * 100
                        }),
                      },
                    ]}
                    formatar={(v) =>
                      v === null
                        ? '—'
                        : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
                    }
                    altura={cheia ? 180 : 240}
                  />
                </>
              )}
              tabela={({ preencher }) => (
                <TabelaMesAMes
                  campos={camposDosMeses}
                  geral={mesesDoPainel}
                  lojas={dados.lojas}
                  mesesDoPeriodo={resumo.meses}
                  mesesDaComparacao={resumo.mesesComparacao}
                  consulta={consulta}
                  preencher={preencher}
                />
              )}
            />
          </div>
        </Secao>

        <Secao
          titulo="Composição"
          tourId={comTour ? 'dashboard-preco-visao-composicao' : undefined}
        >
          <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
            <CartaoPainel
              titulo="Gasto por categoria"
              descricao="O que cada categoria custou no período: a barra inteira é o pago, a parte azul é o que custaria pelo melhor preço da rede e a amarela é o que se pagou a mais. À direita, o pago e o % acima do melhor preço. Expandido: a árvore categoria → item, na ordem do plano."
              compacto={compacto}
              grafico={() => (
                <div className="flex flex-col gap-2">
                  <LegendaDeSeries
                    series={[
                      { id: 'pelo', nome: 'Pelo melhor preço', cor: COR_PELO_MELHOR },
                      { id: 'aMais', nome: 'Gasto a mais', cor: COR_GASTO_A_MAIS },
                    ]}
                  />
                  <BarrasEmpilhadas
                    itens={barrasDasCategorias}
                    substantivoPlural="categorias"
                    classeDestaque={CLASSE_DO_ACIMA}
                  />
                </div>
              )}
              tabela={({ preencher }) => (
                <TabelaEmArvore<ItemDoPainel>
                  grupos={arvoreDasCategorias}
                  campos={camposDaArvoreDeItens}
                  tituloNome="Categoria / item"
                  nomeDoItem={(i) => i.nome}
                  antesDoNome={(i) =>
                    i.foraDoPadrao > 0 ? (
                      <TriangleAlert
                        className="h-3.5 w-3.5 shrink-0 text-warning"
                        aria-label="Tem preço fora do padrão"
                      />
                    ) : null
                  }
                  niveis={['Categoria']}
                  nome="Itens por categoria"
                  contexto={`menor e maior preço = lançados nas lojas escolhidas no período · comparação ${nomeComparacao} = todas as operações escolhidas`}
                  busca="Buscar categoria ou item…"
                  preencher={preencher}
                  consulta={consulta}
                />
              )}
            />
            <CartaoPainel
              titulo="Itens com mais gasto a mais"
              descricao={`Onde negociar primeiro: o que se pagou acima do melhor preço da rede em cada item${categoriaItens === TODAS ? '' : ` de ${categoriaItens}`}. ⚠ = o item tem preço fora do padrão no período (ex.: o preço do kg num item comprado por balde).`}
              acao={
                <div className="w-full min-w-0 sm:w-56">
                  <SearchableSelect<string>
                    options={[
                      { value: TODAS, label: 'Todas as categorias' },
                      ...dados.categorias.map((c) => ({ value: c.nome, label: c.nome })),
                    ]}
                    value={categoriaItens}
                    onChange={(v) => setCategoriaEscolhida(v)}
                    placeholder="Escolha a categoria"
                    searchPlaceholder="Buscar categoria…"
                    triggerProps={{ 'aria-label': 'Categoria dos itens' }}
                  />
                </div>
              }
              compacto={compacto}
              grafico={(cheia) => (
                <BarrasRanking
                  key={categoriaItens}
                  itens={itensRanking}
                  substantivoPlural="itens"
                  porPagina={cheia && !compacto ? 5 : 8}
                />
              )}
              tabela={({ preencher }) => (
                <TabelaDoCartao
                  campos={camposDosItens}
                  dados={itensDaCategoria}
                  nome={categoriaItens === TODAS ? 'Itens' : `Itens · ${categoriaItens}`}
                  contexto={`menor e maior preço = lançados nas lojas escolhidas no período · comparação ${nomeComparacao} = todas as operações escolhidas`}
                  countNoun="itens"
                  busca="Buscar item…"
                  preencher={preencher}
                  consulta={consulta}
                />
              )}
            />
          </div>
        </Secao>

        <Secao titulo="Lojas" tourId={comTour ? 'dashboard-preco-visao-precos' : undefined}>
          <CartaoPrecoNasLojas consulta={consulta} compacto={compacto} />
        </Secao>

        <Secao
          titulo="Mês a mês do item"
          tourId={comTour ? 'dashboard-preco-visao-mes-item' : undefined}
        >
          <CartaoItemMesAMes
            consulta={consulta}
            dados={dados}
            meses={resumo.meses}
            compacto={compacto}
          />
        </Secao>

        <Secao titulo="Consumo" tourId={comTour ? 'dashboard-preco-visao-consumo' : undefined}>
          <CartaoConsumo consulta={consulta} compacto={compacto} />
        </Secao>

        <Secao
          titulo="Desempenho das lojas"
          tourId={comTour ? 'dashboard-preco-visao-lojas' : undefined}
          acoes={
            <SegmentedControl<'loja' | 'regiao'>
              value={por}
              onChange={setPor}
              ariaLabel="Ver por"
              options={[
                { value: 'loja', label: 'Lojas' },
                { value: 'regiao', label: 'Regiões' },
              ]}
            />
          }
        >
          <CartaoPainel
            titulo={
              por === 'loja'
                ? 'Gasto a mais ÷ faturamento, por loja'
                : 'Gasto a mais ÷ faturamento, por região'
            }
            descricao="O que a loja pagou acima do melhor preço da rede, dividido pelo faturamento dela no período (só os meses com faturamento). A régua é o das operações escolhidas juntas. Expandido: a tabela com todas."
            compacto={compacto}
            grafico={(cheia) => (
              <BarrasRanking
                itens={unidadesRanking}
                referencia={rede === null ? null : rede * 100}
                referenciaFormatada={formatPercentual(rede)}
                rotuloReferencia="operações escolhidas"
                substantivoPlural={por === 'loja' ? 'lojas' : 'regiões'}
                porPagina={cheia && !compacto ? 5 : 10}
              />
            )}
            tabela={({ preencher }) => (
              <TabelaDoCartao
                key={`${por}|${lojasPorMes}`}
                campos={camposDasLojas}
                dados={lojasPorMes ? unidadesPorMes : unidades}
                nome={`${por === 'loja' ? 'Lojas' : 'Regiões'}${lojasPorMes ? ' mês a mês' : ''}`}
                contexto="gasto a mais ÷ faturamento e gasto total ÷ faturamento = só os meses com faturamento"
                countNoun={lojasPorMes ? 'linhas' : por === 'loja' ? 'lojas' : 'regiões'}
                acoes={
                  <SegmentedControl<'periodo' | 'mes'>
                    value={lojasPorMes ? 'mes' : 'periodo'}
                    onChange={(v) => setLojasPorMes(v === 'mes')}
                    ariaLabel="Período ou mês a mês"
                    options={[
                      { value: 'periodo', label: 'Período' },
                      { value: 'mes', label: 'Mês a mês' },
                    ]}
                  />
                }
                busca={por === 'loja' ? 'Buscar loja…' : 'Buscar região…'}
                preencher={preencher}
                consulta={consulta}
              />
            )}
          />
        </Secao>

        {qtdFora > 0 && (
          <Secao
            titulo="Preços fora do padrão"
            tourId={comTour ? 'dashboard-preco-visao-fora' : undefined}
          >
            <CartaoPainel
              titulo="Preços fora do padrão, por loja"
              descricao="Preços lançados abaixo de 40% da mediana do item no mês, na rede — em geral o preço de outra unidade (ex.: o do kg num item comprado por balde). Eles entram nas contas como foram lançados; corrija no plano da loja. Expandido: a lista com item, loja, mês, o preço lançado e a mediana."
              compacto={compacto}
              cheia={foraAberto}
              onCheiaChange={setForaAberto}
              grafico={(cheia) => (
                <BarrasRanking
                  itens={foraPorLoja}
                  substantivoPlural="lojas"
                  porPagina={cheia && !compacto ? 5 : 10}
                />
              )}
              tabela={({ preencher }) => (
                <TabelaDoCartao
                  campos={CAMPOS_FORA}
                  dados={dados.foraDoPadrao}
                  nome="Preços fora do padrão"
                  contexto="preço abaixo de 40% da mediana do item no mês, na rede · entram na conta como foram lançados"
                  countNoun="preços"
                  busca="Buscar item ou loja…"
                  preencher={preencher}
                  consulta={consulta}
                />
              )}
            />
          </Secao>
        )}
      </div>
    </div>
  )
}
