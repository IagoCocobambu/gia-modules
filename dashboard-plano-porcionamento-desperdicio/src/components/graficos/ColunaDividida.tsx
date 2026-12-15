import { useMemo, useState } from 'react'
import { barraArredondada, COR, larguraDoTexto, mesesRotulados } from '../../graficos'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { DicaGrafico, LinhaDica } from './DicaGrafico'

// O Kg liberado de cada mês numa coluna só, dividida em duas partes (proposta B de
// docs/artefatos/kg-liberado-mes-a-mes-propostas.html, escolha do usuário em 15/12/2026; o SDK não
// tem gráfico: plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md):
//   - embaixo, as lojas com plano também no mês da comparação; em cima, as que não tinham;
//   - o risco é quanto as MESMAS lojas liberaram no mês da comparação, e a variação escrita é a
//     delas — loja nova aumenta a coluna, mas não conta como aumento.
//
// O total e a variação ficam escritos em cada mês, então não há eixo de valores e nada depende da
// dica (que só existe com mouse, padrão 2). O mês em andamento sai apagado, sem risco e sem
// variação: compará-lo com um mês inteiro mostraria uma queda que não existe.
//
// Cartão largo: uma coluna por mês. Cartão estreito (celular): uma barra deitada por mês, porque
// doze colunas com dois números cada não cabem. Com muitos meses, só parte deles leva os números
// (de N em N a partir do último); os outros ficam na dica e na tabela da tela cheia.

export interface MesDividido {
  rotulo: string
  /** Kg de todas as lojas no mês. */
  total: number
  /** Kg das lojas com plano também no mês da comparação. */
  mesmas: number
  /** Kg dessas mesmas lojas no mês da comparação. */
  mesmasAnterior: number
  /** O mês ainda não terminou. */
  parcial: boolean
  lojas: number
  lojasMesmas: number
  /** O mês da comparação, por extenso (`jan/25`). */
  rotuloComparacao: string
}

interface Props {
  /** Estável entre renders (`useMemo`): a entrada das colunas roda quando a lista muda. */
  meses: MesDividido[]
  nomes: { mesmas: string; novas: string; risco: string }
  /** Valor por extenso da dica. */
  formatarValor: (v: number) => string
  altura?: number
}

/** Abaixo desta largura, uma barra deitada por mês. */
const LARGURA_EM_COLUNAS = 380
const COR_NOVAS = `color-mix(in oklab, ${COR.serie} 38%, ${COR.superficie})`
const COR_RISCO = 'var(--color-foreground)'
const OPACIDADE_PARCIAL = 0.5
const LINHA = 26

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** `+11%`, `−1%`; sem mês da comparação, `—`; mês em andamento, `parcial`. */
function textoDaVariacao(m: MesDividido): string {
  if (m.total === 0) return '—'
  if (m.parcial) return 'parcial'
  if (m.mesmasAnterior <= 0) return '—'
  const v = Math.round((m.mesmas / m.mesmasAnterior - 1) * 100)
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${inteiro.format(Math.abs(v))}%`
}

/** A unidade dos números escritos: toneladas, ou Kg quando o maior mês não chega a uma. */
function unidade(maior: number) {
  if (maior < 1000) return { nome: 'Kg', formatar: (v: number) => inteiro.format(v) }
  const casas = maior < 10_000 ? 2 : 1
  const f = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })
  return { nome: 'toneladas', formatar: (v: number) => f.format(v / 1000) }
}

export function ColunaDividida({ meses, nomes, formatarValor, altura = 240 }: Props) {
  const { ref, largura } = useTamanho<HTMLDivElement>()
  const [indice, setIndice] = useState<number | null>(null)
  useAnimarMarcas(ref, largura > 0, meses)

  const emColunas = largura >= LARGURA_EM_COLUNAS
  const maior = useMemo(
    () => Math.max(1, ...meses.flatMap((m) => [m.total, m.parcial ? 0 : m.mesmasAnterior])),
    [meses]
  )
  const un = useMemo(() => unidade(maior), [maior])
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
            aria-label={`Total de cada mês, em ${un.nome}, e a variação das mesmas lojas: ${meses
              .map((x, i) => `${x.rotulo} ${textos[i].total} (${textos[i].variacao})`)
              .join(', ')}`}
            onPointerMove={mirar}
            onPointerLeave={() => setIndice(null)}
          >
            {emColunas ? (
              <Colunas {...{ meses, textos, largura, altura, maior, indice }} />
            ) : (
              <Deitadas {...{ meses, textos, largura, maior }} />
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
            <LinhaDica rotulo="Total" valor={formatarValor(m.total)} />
            <LinhaDica cor={COR.serie} rotulo="Mesmas lojas" valor={formatarValor(m.mesmas)} />
            <LinhaDica
              cor={COR_NOVAS}
              rotulo="Outras lojas"
              valor={formatarValor(m.total - m.mesmas)}
            />
            <LinhaDica
              cor={COR_RISCO}
              rotulo={`Mesmas em ${m.rotuloComparacao}`}
              valor={m.lojasMesmas > 0 ? formatarValor(m.mesmasAnterior) : '—'}
            />
            {!m.parcial && (
              <LinhaDica rotulo="Variação das mesmas" valor={textos[indice].variacao} />
            )}
            <p className="mt-1 text-muted-foreground">
              {m.lojas === 0
                ? 'Nenhuma loja com plano no mês.'
                : `${m.lojas} ${m.lojas === 1 ? 'loja' : 'lojas'} com plano no mês, ${m.lojasMesmas} também em ${m.rotuloComparacao}.`}
            </p>
          </DicaGrafico>
        )}
      </div>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <Chave cor={COR.serie} nome={nomes.mesmas} />
        <Chave cor={COR_NOVAS} nome={nomes.novas} />
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={emColunas ? 'h-[2.5px] w-4 shrink-0' : 'h-3.5 w-[2.5px] shrink-0'}
            style={{ background: COR_RISCO }}
          />
          {nomes.risco}
        </li>
        <li>Total em {un.nome}; % só nas mesmas lojas</li>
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
        const novas = m.total - m.mesmas
        const temRisco = !m.parcial && m.mesmasAnterior > 0
        // Com a coluna estreita, o texto do primeiro e do último mês passaria da borda.
        const metade =
          (Math.max(...[m.rotulo, textos[i].total, textos[i].variacao].map(larguraDoTexto)) / 2) *
          1.08
        const xTexto = Math.max(metade, Math.min(meio, largura - metade))
        // Uma folga de 1 px separa as duas partes; a ponta arredondada é só a de cima.
        const base = m.mesmas > 0 && novas > 0 ? 1 : 0
        return (
          <g key={`${m.rotulo}-${i}`}>
            <g opacity={m.parcial ? OPACIDADE_PARCIAL : 1}>
              {m.mesmas > 0 && (
                <path
                  d={barraArredondada(
                    x,
                    y(m.mesmas),
                    coluna,
                    zero - y(m.mesmas),
                    novas > 0 ? 0 : 3,
                    false
                  )}
                  fill={COR.serie}
                  data-marca="coluna"
                  data-ordem={i}
                />
              )}
              {novas > 0 && (
                <path
                  d={barraArredondada(
                    x,
                    y(m.total),
                    coluna,
                    Math.max(0, y(m.mesmas) - y(m.total) - base),
                    3,
                    false
                  )}
                  style={{ fill: COR_NOVAS }}
                  data-marca="coluna"
                  data-ordem={i}
                />
              )}
            </g>
            {temRisco && (
              <line
                x1={meio - coluna / 2 - Math.min(5, (faixa - coluna) / 2)}
                x2={meio + coluna / 2 + Math.min(5, (faixa - coluna) / 2)}
                y1={y(m.mesmasAnterior)}
                y2={y(m.mesmasAnterior)}
                stroke={COR_RISCO}
                strokeWidth={2.5}
                data-marca="aparecer"
              />
            )}
            {comTexto.has(i) && (
              <>
                <text
                  x={xTexto}
                  y={Math.min(y(m.total), temRisco ? y(m.mesmasAnterior) : zero) - 6}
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

function Deitadas({ meses, textos, largura, maior }: Desenho) {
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
        const novas = m.total - m.mesmas
        const folga = m.mesmas > 0 && novas > 0 ? 1 : 0
        return (
          <g key={`${m.rotulo}-${i}`}>
            <text x={0} y={topo + 17} className={CLASSE_APOIO}>
              {m.rotulo}
            </text>
            <g opacity={m.parcial ? OPACIDADE_PARCIAL : 1}>
              {m.mesmas > 0 && (
                <path
                  d={barraArredondada(inicio, topo + 6, x(m.mesmas), 14, novas > 0 ? 0 : 3)}
                  fill={COR.serie}
                  data-marca="barra"
                  data-ordem={i}
                />
              )}
              {novas > 0 && (
                <path
                  d={barraArredondada(
                    inicio + x(m.mesmas) + folga,
                    topo + 6,
                    Math.max(0, x(novas) - folga),
                    14,
                    3
                  )}
                  style={{ fill: COR_NOVAS }}
                  data-marca="barra"
                  data-ordem={i}
                />
              )}
            </g>
            {!m.parcial && m.mesmasAnterior > 0 && (
              <line
                x1={inicio + x(m.mesmasAnterior)}
                x2={inicio + x(m.mesmasAnterior)}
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
