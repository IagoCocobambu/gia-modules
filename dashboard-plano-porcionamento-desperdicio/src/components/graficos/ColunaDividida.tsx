import { useId, useMemo, useState } from 'react'
import { barraArredondada, COR, larguraDoTexto, mesesRotulados } from '../../graficos'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { DicaGrafico, LinhaDica } from './DicaGrafico'

// O total de cada mês numa coluna só, dividida em duas partes, com a variação escrita embaixo (o SDK
// não tem gráfico: plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md). Dois usos,
// os dois escolhidos pelo usuário em 15/12/2026:
//   - Kg liberado (proposta B de docs/artefatos/kg-liberado-mes-a-mes-propostas.html): embaixo, as
//     lojas com plano também no mês da comparação; em cima, as que não tinham; o risco é quanto as
//     MESMAS lojas liberaram na comparação;
//   - Desperdício (proposta B de docs/artefatos/desperdicio-mes-a-mes-propostas.html): embaixo, as
//     lojas em mês normal; em cima, listradas, as com o mês fora da curva. Sem risco.
//
// O total e a variação ficam escritos em cada mês, então não há eixo de valores e nada depende da
// dica (que só existe com mouse, padrão 2). O mês em andamento sai apagado, sem risco e sem
// variação: compará-lo com um mês inteiro mostraria uma queda que não existe.
//
// Cartão largo: uma coluna por mês. Cartão estreito (celular): uma barra deitada por mês, porque
// doze colunas com dois números cada não cabem. Com muitos meses, só parte deles leva os números
// (de N em N a partir do último); os outros ficam na dica e na tabela da tela cheia.

/** Uma linha da dica; `marca` põe ao lado a cor da parte. */
export interface LinhaDoMes {
  marca?: 'base' | 'topo' | 'risco'
  rotulo: string
  valor: string
}

export interface MesDividido {
  rotulo: string
  total: number
  /** A parte de baixo; a de cima é o resto do total. */
  base: number
  /** Onde fica o risco; `null` = sem risco. */
  risco: number | null
  /** A variação escrita (fração); `null` = sem comparação. */
  variacao: number | null
  /** O mês ainda não terminou. */
  parcial: boolean
  /** A dica do mês: as linhas e a frase do fim. */
  linhas: LinhaDoMes[]
  nota: string
}

interface Props {
  /** Estável entre renders (`useMemo`): a entrada das colunas roda quando a lista muda. */
  meses: MesDividido[]
  nomes: { base: string; topo: string; risco?: string }
  /** A parte de cima listrada (pede conferência) em vez de apagada. */
  listrada?: boolean
  medida: 'kg' | 'reais'
  /** De quem é a variação, para o rodapé: "só nas mesmas lojas". */
  notaDaVariacao: string
  altura?: number
}

/** Abaixo desta largura, uma barra deitada por mês. */
const LARGURA_EM_COLUNAS = 380
const COR_APAGADA = `color-mix(in oklab, ${COR.serie} 38%, ${COR.superficie})`
const COR_ENTRE_LISTRAS = `color-mix(in oklab, ${COR.serie} 14%, ${COR.superficie})`
/** As listras no HTML (legenda e dica); no SVG é um `<pattern>`. */
const LISTRAS = `repeating-linear-gradient(135deg, ${COR.serie} 0 1.5px, ${COR_ENTRE_LISTRAS} 1.5px 4px)`
const COR_RISCO = 'var(--color-foreground)'
const OPACIDADE_PARCIAL = 0.5
const LINHA = 26

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** `+11%`, `−1%`; sem mês da comparação, `—`; mês em andamento, `parcial`. */
function textoDaVariacao(m: MesDividido): string {
  if (m.total === 0) return '—'
  if (m.parcial) return 'parcial'
  if (m.variacao === null) return '—'
  const v = Math.round(m.variacao * 100)
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${inteiro.format(Math.abs(v))}%`
}

/**
 * A unidade dos números escritos, dita uma vez na legenda: toneladas (ou Kg, quando o maior mês não
 * chega a uma) e R$ mil (ou R$, abaixo de dez mil).
 */
function unidade(maior: number, medida: Props['medida']) {
  if (medida === 'reais')
    return maior < 10_000
      ? { nome: 'R$', formatar: (v: number) => inteiro.format(v) }
      : { nome: 'R$ mil', formatar: (v: number) => inteiro.format(v / 1000) }
  if (maior < 1000) return { nome: 'Kg', formatar: (v: number) => inteiro.format(v) }
  const casas = maior < 10_000 ? 2 : 1
  const f = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })
  return { nome: 'toneladas', formatar: (v: number) => f.format(v / 1000) }
}

export function ColunaDividida({
  meses,
  nomes,
  listrada = false,
  medida,
  notaDaVariacao,
  altura = 240,
}: Props) {
  // O id do React tem caracteres que o `url(#…)` não aceita.
  const idListras = `listras-${useId().replace(/\W/g, '')}`
  const corTopo = listrada ? `url(#${idListras})` : COR_APAGADA
  const corDaMarca = { base: COR.serie, topo: listrada ? LISTRAS : COR_APAGADA, risco: COR_RISCO }
  const { ref, largura } = useTamanho<HTMLDivElement>()
  const [indice, setIndice] = useState<number | null>(null)
  useAnimarMarcas(ref, largura > 0, meses)

  const emColunas = largura >= LARGURA_EM_COLUNAS
  const maior = useMemo(
    () => Math.max(1, ...meses.flatMap((m) => [m.total, m.parcial ? 0 : (m.risco ?? 0)])),
    [meses]
  )
  const un = useMemo(() => unidade(maior, medida), [maior, medida])
  const textos = useMemo(
    () =>
      meses.map((m) => ({
        total: m.total > 0 ? un.formatar(m.total) : '—',
        variacao: textoDaVariacao(m),
      })),
    [meses, un]
  )
  const alturaTotal = emColunas ? altura : meses.length * LINHA

  const mirar = (e: React.PointerEvent) => {
    // No toque, o navegador emula um mouse: a dica abriria sozinha (padrão 2).
    if (e.pointerType !== 'mouse') return
    const caixa = ref.current?.getBoundingClientRect()
    if (!caixa) return
    const i = emColunas
      ? Math.floor((e.clientX - caixa.left) / (largura / meses.length))
      : Math.floor((e.clientY - caixa.top) / LINHA)
    setIndice(i >= 0 && i < meses.length ? i : null)
  }

  const m = indice != null ? meses[indice] : undefined
  return (
    <div className="flex flex-col gap-2">
      <div ref={ref} className="relative w-full" style={{ height: alturaTotal }}>
        {largura > 0 && (
          <svg
            width={largura}
            height={alturaTotal}
            role="img"
            aria-label={`Total de cada mês, em ${un.nome}, e a variação (${notaDaVariacao}): ${meses
              .map((x, i) => `${x.rotulo} ${textos[i].total} (${textos[i].variacao})`)
              .join(', ')}`}
            onPointerMove={mirar}
            onPointerLeave={() => setIndice(null)}
          >
            {listrada && (
              <defs>
                <pattern
                  id={idListras}
                  width={5}
                  height={5}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width={5} height={5} style={{ fill: COR_ENTRE_LISTRAS }} />
                  <rect width={2} height={5} style={{ fill: COR.serie }} />
                </pattern>
              </defs>
            )}
            {emColunas ? (
              <Colunas {...{ meses, textos, largura, altura, maior, indice, corTopo }} />
            ) : (
              <Deitadas {...{ meses, textos, largura, maior, corTopo }} />
            )}
          </svg>
        )}
        {m && indice != null && (
          <DicaGrafico
            x={emColunas ? (indice + 0.5) * (largura / meses.length) : largura / 2}
            y={emColunas ? 8 : indice * LINHA}
            larguraContainer={largura}
          >
            <p className="mb-1 font-medium text-foreground">
              {m.rotulo}
              {m.parcial && (
                <span className="font-normal text-muted-foreground"> · em andamento</span>
              )}
            </p>
            {m.linhas.map((l) => (
              <LinhaDica
                key={l.rotulo}
                cor={l.marca && corDaMarca[l.marca]}
                rotulo={l.rotulo}
                valor={l.valor}
              />
            ))}
            {!m.parcial && <LinhaDica rotulo="Variação" valor={textos[indice].variacao} />}
            <p className="mt-1 text-muted-foreground">{m.nota}</p>
          </DicaGrafico>
        )}
      </div>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <Chave cor={corDaMarca.base} nome={nomes.base} />
        <Chave cor={corDaMarca.topo} nome={nomes.topo} />
        {nomes.risco && (
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={emColunas ? 'h-[2.5px] w-4 shrink-0' : 'h-3.5 w-[2.5px] shrink-0'}
              style={{ background: COR_RISCO }}
            />
            {nomes.risco}
          </li>
        )}
        <li>
          Total em {un.nome}; % {notaDaVariacao}
        </li>
      </ul>
    </div>
  )
}

function Chave({ cor, nome }: { cor: string; nome: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span
        aria-hidden
        className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
        style={{ background: cor }}
      />
      {nome}
    </li>
  )
}

interface Desenho {
  meses: MesDividido[]
  textos: Array<{ total: string; variacao: string }>
  largura: number
  maior: number
  corTopo: string
}

const CLASSE_TOTAL = 'fill-foreground text-[11px] font-semibold tabular-nums'
const CLASSE_VARIACAO = 'fill-foreground text-[11px] tabular-nums'
const CLASSE_APOIO = 'fill-muted-foreground text-[11px]'

function Colunas({
  meses,
  textos,
  largura,
  altura,
  maior,
  indice,
  corTopo,
}: Desenho & { altura: number; indice: number | null }) {
  const faixa = largura / Math.max(meses.length, 1)
  const coluna = Math.max(3, Math.min(30, faixa * 0.6))
  const zero = altura - 38
  const y = (v: number) => zero - (v / maior) * (zero - 18)
  // "parcial" fica fora da medida: é o texto mais largo, só aparece no fim do período e faria os
  // números dos outros meses sumirem no cartão médio.
  const maisLargo = Math.max(
    ...meses.flatMap((m, i) =>
      [m.rotulo, textos[i].total, m.parcial ? '' : textos[i].variacao].map(larguraDoTexto)
    )
  )
  // Espaço apertado (doze meses no cartão médio): um ponto a menos na letra, e todos cabem.
  const apertado = faixa < maisLargo * 1.08 + 6
  const letra = apertado ? { fontSize: 10 } : undefined
  const comTexto = mesesRotulados(meses.length, largura, maisLargo * (apertado ? 0.98 : 1.08) + 3)
  return (
    <>
      {indice != null && (
        <rect x={indice * faixa} y={0} width={faixa} height={altura} className="fill-muted" />
      )}
      <line x1={0} x2={largura} y1={zero} y2={zero} stroke={COR.recessiva} />
      {meses.map((m, i) => {
        const meio = (i + 0.5) * faixa
        const x = meio - coluna / 2
        const topo = m.total - m.base
        const risco = m.parcial ? null : m.risco
        // Com a coluna estreita, o texto do primeiro e do último mês passaria da borda.
        const metade =
          (Math.max(...[m.rotulo, textos[i].total, textos[i].variacao].map(larguraDoTexto)) / 2) *
          1.08
        const xTexto = Math.max(metade, Math.min(meio, largura - metade))
        // Uma folga de 1 px separa as duas partes; a ponta arredondada é só a de cima.
        const folga = m.base > 0 && topo > 0 ? 1 : 0
        return (
          <g key={`${m.rotulo}-${i}`}>
            <g opacity={m.parcial ? OPACIDADE_PARCIAL : 1}>
              {m.base > 0 && (
                <path
                  d={barraArredondada(
                    x,
                    y(m.base),
                    coluna,
                    zero - y(m.base),
                    topo > 0 ? 0 : 3,
                    false
                  )}
                  fill={COR.serie}
                  data-marca="coluna"
                  data-ordem={i}
                />
              )}
              {topo > 0 && (
                <path
                  d={barraArredondada(
                    x,
                    y(m.total),
                    coluna,
                    Math.max(0, y(m.base) - y(m.total) - folga),
                    3,
                    false
                  )}
                  style={{ fill: corTopo }}
                  data-marca="coluna"
                  data-ordem={i}
                />
              )}
            </g>
            {risco !== null && (
              <line
                x1={meio - coluna / 2 - Math.min(5, (faixa - coluna) / 2)}
                x2={meio + coluna / 2 + Math.min(5, (faixa - coluna) / 2)}
                y1={y(risco)}
                y2={y(risco)}
                stroke={COR_RISCO}
                strokeWidth={2.5}
                data-marca="aparecer"
              />
            )}
            {comTexto.has(i) && (
              <>
                <text
                  x={xTexto}
                  y={Math.min(y(m.total), risco !== null ? y(risco) : zero) - 6}
                  textAnchor="middle"
                  className={CLASSE_TOTAL}
                  style={letra}
                  data-marca="aparecer"
                >
                  {textos[i].total}
                </text>
                <text
                  x={xTexto}
                  y={zero + 15}
                  textAnchor="middle"
                  className={CLASSE_APOIO}
                  style={letra}
                >
                  {m.rotulo}
                </text>
                <text
                  x={xTexto}
                  y={zero + 31}
                  textAnchor="middle"
                  className={m.parcial ? CLASSE_APOIO : CLASSE_VARIACAO}
                  style={letra}
                >
                  {textos[i].variacao}
                </text>
              </>
            )}
          </g>
        )
      })}
    </>
  )
}

function Deitadas({ meses, textos, largura, maior, corTopo }: Desenho) {
  const colunaDe = (nomes: string[]) => Math.max(0, ...nomes.map(larguraDoTexto))
  const inicio = colunaDe(meses.map((m) => m.rotulo)) + 8
  const fimTotal = largura - colunaDe(textos.map((t) => t.variacao)) - 12
  // O total é negrito: um pouco mais largo que o medido.
  const util = Math.max(20, fimTotal - colunaDe(textos.map((t) => t.total)) * 1.08 - 8 - inicio)
  const x = (v: number) => (v / maior) * util
  return (
    <>
      {meses.map((m, i) => {
        const topo = i * LINHA
        const doTopo = m.total - m.base
        const folga = m.base > 0 && doTopo > 0 ? 1 : 0
        return (
          <g key={`${m.rotulo}-${i}`}>
            <text x={0} y={topo + 17} className={CLASSE_APOIO}>
              {m.rotulo}
            </text>
            <g opacity={m.parcial ? OPACIDADE_PARCIAL : 1}>
              {m.base > 0 && (
                <path
                  d={barraArredondada(inicio, topo + 6, x(m.base), 14, doTopo > 0 ? 0 : 3)}
                  fill={COR.serie}
                  data-marca="barra"
                  data-ordem={i}
                />
              )}
              {doTopo > 0 && (
                <path
                  d={barraArredondada(
                    inicio + x(m.base) + folga,
                    topo + 6,
                    Math.max(0, x(doTopo) - folga),
                    14,
                    3
                  )}
                  style={{ fill: corTopo }}
                  data-marca="barra"
                  data-ordem={i}
                />
              )}
            </g>
            {!m.parcial && m.risco !== null && (
              <line
                x1={inicio + x(m.risco)}
                x2={inicio + x(m.risco)}
                y1={topo + 3}
                y2={topo + 23}
                stroke={COR_RISCO}
                strokeWidth={2.5}
                data-marca="aparecer"
              />
            )}
            <text x={fimTotal} y={topo + 17} textAnchor="end" className={CLASSE_TOTAL}>
              {textos[i].total}
            </text>
            <text
              x={largura}
              y={topo + 17}
              textAnchor="end"
              className={m.parcial ? CLASSE_APOIO : CLASSE_VARIACAO}
            >
              {textos[i].variacao}
            </text>
          </g>
        )
      })}
    </>
  )
}
