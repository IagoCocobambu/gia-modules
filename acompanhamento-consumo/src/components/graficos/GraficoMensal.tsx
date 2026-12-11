// Componente deste módulo (não é cópia): o SDK não tem gráfico
// (plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md), e as cópias da pasta
// não servem aqui — a `LinhasNoTempo` pinta a 1ª série na cor do tema e as outras em cinza (não
// recebe cor), e não há coluna empilhada. Usa as mesmas peças delas: escala e eixo de
// `../../graficos`, a dica (`DicaGrafico`), a medida (`useTamanho`) e a entrada
// (`useAnimarMarcas`).
import { useMemo, useState, type ReactNode } from 'react'
import {
  COR,
  barraArredondada,
  caminhoDeLinha,
  eixoComZero,
  escala,
  larguraDoTexto,
  mesesRotulados,
} from '../../graficos'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { DicaGrafico, LinhaDica } from './DicaGrafico'

// Gráfico mês a mês das visões Mercados e Detalhamento (proposta C de
// docs/artefatos/graficos-valores-propostas.html, escolha do usuário em 11/12/2026):
//
// - `pilha`: colunas empilhadas — o tamanho do mês e de que partes ele é feito (consumo por
//   mercado; valor das contas por utilidade). Vão de 2 px entre as partes, ponta de cima
//   arredondada e base reta no zero.
// - `linhas`: uma linha por série, cada uma com a sua cor (a tarifa de cada mercado).
//
// Um eixo só, que começa no zero. Legenda sempre que há 2 séries ou mais, para a cor nunca ir
// sozinha. O ponteiro mira o MÊS em qualquer altura da área.
//
// `fundo` (só na seção Dados do Diário, que repete o gráfico do sistema anterior a pedido do
// usuário em 11/12/2026): colunas claras ao fundo com eixo próprio à direita (o faturamento do
// mês atrás da linha de m³/dia). Os dois eixos levam a unidade nos rótulos. A dica abre só com mouse (padrão
// 2 do workspace): no toque, o "mouse" emulado a abriria sozinho. Todo número dela também está
// na tabela logo abaixo.

/** Colunas claras ao fundo, com eixo próprio à direita (ex.: o faturamento do mês). */
export interface FundoMensal {
  nome: string
  cor: string
  valores: Array<number | null>
  formatarEixo: (v: number) => string
  formatarValor: (v: number | null) => string
}

export interface SerieMensal {
  id: string
  nome: string
  cor: string
  valores: Array<number | null>
}

interface Props {
  /** Rótulo de cada mês do eixo (ex.: `nov/26`). */
  meses: string[]
  /** Rótulo do mês na dica (ex.: `nov/2026`); sem ele, o do eixo. */
  mesesPorExtenso?: string[]
  series: SerieMensal[]
  tipo: 'pilha' | 'linhas'
  /** Rótulo curto do eixo (`40 mil`). */
  formatarEixo: (v: number) => string
  /** Valor por extenso da dica. */
  formatarValor: (v: number | null) => string
  /** Linhas a mais no fim da dica (ex.: o total do mês). */
  rodapeDica?: (indice: number) => ReactNode
  /** O que o gráfico mostra, para o leitor de tela. */
  descricao: string
  altura?: number
  fundo?: FundoMensal
}

const MARGEM = { topo: 8, direita: 8, base: 22 }

export function GraficoMensal({
  meses,
  mesesPorExtenso,
  series,
  tipo,
  formatarEixo,
  formatarValor,
  rodapeDica,
  descricao,
  altura = 150,
  fundo,
}: Props) {
  const { ref, largura } = useTamanho<HTMLDivElement>()
  const [indice, setIndice] = useState<number | null>(null)
  useAnimarMarcas(ref, largura > 0, series)

  const eixo = useMemo(() => {
    const valores =
      tipo === 'pilha'
        ? meses.map((_, i) => series.reduce((s, se) => s + Math.max(se.valores[i] ?? 0, 0), 0))
        : series.flatMap((s) => s.valores.filter((v): v is number => v != null))
    return eixoComZero(valores, 4)
  }, [meses, series, tipo])

  const eixoFundo = useMemo(
    () =>
      fundo
        ? eixoComZero(
            fundo.valores.filter((v): v is number => v != null),
            4
          )
        : null,
    [fundo]
  )

  const esquerda =
    Math.ceil(Math.max(...eixo.marcas.map((m) => larguraDoTexto(formatarEixo(m))))) + 10
  const direita =
    fundo && eixoFundo
      ? Math.ceil(Math.max(...eixoFundo.marcas.map((m) => larguraDoTexto(fundo.formatarEixo(m))))) +
        10
      : MARGEM.direita
  const util = Math.max(largura - esquerda - direita, 1)
  const faixa = util / Math.max(meses.length, 1)
  const cx = (i: number) => esquerda + faixa * (i + 0.5)
  const py = escala(eixo.inicio, eixo.fim, altura - MARGEM.base, MARGEM.topo)
  const pyFundo = eixoFundo
    ? escala(eixoFundo.inicio, eixoFundo.fim, altura - MARGEM.base, MARGEM.topo)
    : null
  const rotulados = useMemo(() => mesesRotulados(meses.length, util), [meses.length, util])
  const coluna = Math.max(Math.min(faixa * 0.6, 28), 3)

  return (
    <div className="flex flex-col gap-1">
      {series.length + (fundo ? 1 : 0) > 1 && (
        <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
          {fundo && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-sm border"
                style={{ borderColor: fundo.cor, background: fundo.cor, opacity: 0.45 }}
              />
              {fundo.nome}
            </span>
          )}
          {series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={tipo === 'pilha' ? 'h-2.5 w-2.5 rounded-sm' : 'h-0.5 w-3.5 rounded-full'}
                style={{ background: s.cor }}
              />
              {s.nome}
            </span>
          ))}
        </div>
      )}
      <div ref={ref} className="relative w-full" style={{ height: altura }}>
        {largura > 0 && (
          <svg
            width={largura}
            height={altura}
            role="img"
            aria-label={descricao}
            onPointerMove={(e) => {
              // Só mouse: no toque a dica abriria sozinha e taparia a tabela (padrão 2).
              if (e.pointerType !== 'mouse') return
              const caixa = ref.current?.getBoundingClientRect()
              if (!caixa) return
              const i = Math.floor((e.clientX - caixa.left - esquerda) / faixa)
              setIndice(i >= 0 && i < meses.length ? i : null)
            }}
            onPointerLeave={() => setIndice(null)}
          >
            {indice != null && (
              <rect
                x={esquerda + faixa * indice}
                y={MARGEM.topo}
                width={faixa}
                height={altura - MARGEM.base - MARGEM.topo}
                className="fill-muted"
                opacity={0.6}
              />
            )}

            {eixo.marcas.map((t) => (
              <g key={t}>
                <line
                  x1={esquerda}
                  x2={largura - direita}
                  y1={py(t)}
                  y2={py(t)}
                  stroke={COR.recessiva}
                  strokeWidth={t === 0 ? 1.5 : 1}
                />
                <text
                  x={esquerda - 6}
                  y={py(t)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-muted-foreground text-[10px] tabular-nums"
                >
                  {formatarEixo(t)}
                </text>
              </g>
            ))}

            {fundo &&
              eixoFundo &&
              pyFundo &&
              eixoFundo.marcas.map((t) => (
                <text
                  key={`f${t}`}
                  x={largura - direita + 6}
                  y={pyFundo(t)}
                  textAnchor="start"
                  dominantBaseline="middle"
                  className="fill-muted-foreground text-[10px] tabular-nums"
                >
                  {fundo.formatarEixo(t)}
                </text>
              ))}

            {fundo &&
              pyFundo &&
              fundo.valores.map((v, i) => {
                if (v == null || v <= 0) return null
                const larg = Math.max(Math.min(faixa * 0.7, 40), 3)
                const topo = pyFundo(v)
                return (
                  <path
                    key={`fundo${meses[i]}`}
                    data-marca="coluna"
                    d={barraArredondada(cx(i) - larg / 2, topo, larg, pyFundo(0) - topo, 4, false)}
                    fill={fundo.cor}
                    fillOpacity={0.22}
                    stroke={fundo.cor}
                    strokeOpacity={0.7}
                    strokeWidth={1}
                  />
                )
              })}

            {tipo === 'pilha'
              ? meses.map((m, i) => {
                  const partes = series
                    .map((s) => ({ id: s.id, cor: s.cor, v: Math.max(s.valores[i] ?? 0, 0) }))
                    .filter((p) => p.v > 0)
                  let acumulado = 0
                  const x = cx(i) - coluna / 2
                  return (
                    <g key={m} data-marca="coluna">
                      {partes.map((p, k) => {
                        const base = py(acumulado)
                        acumulado += p.v
                        const topo = py(acumulado)
                        // O vão de 2 px entre as partes sai da parte de cima.
                        const h = Math.max(base - topo - (k > 0 ? 2 : 0), 0)
                        const ultima = k === partes.length - 1
                        return ultima ? (
                          <path
                            key={p.id}
                            d={barraArredondada(x, topo, coluna, h, 4, false)}
                            fill={p.cor}
                          />
                        ) : (
                          <rect key={p.id} x={x} y={topo} width={coluna} height={h} fill={p.cor} />
                        )
                      })}
                    </g>
                  )
                })
              : series.map((s) => {
                  const pontos = s.valores.map((v, k) => ({
                    x: cx(k),
                    y: v == null ? null : py(v),
                  }))
                  // Ponto marcado: o último de cada série e o mês solto (sem vizinho para a linha).
                  const marcados = pontos.filter(
                    (p, k) =>
                      p.y !== null &&
                      (k === pontos.length - 1 ||
                        pontos.slice(k + 1).every((q) => q.y === null) ||
                        ((k === 0 || pontos[k - 1].y === null) &&
                          (k === pontos.length - 1 || pontos[k + 1].y === null)))
                  )
                  return (
                    <g key={s.id}>
                      <path
                        data-marca="linha"
                        d={caminhoDeLinha(pontos)}
                        fill="none"
                        stroke={s.cor}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {marcados.map((p) => (
                        <circle
                          key={p.x}
                          data-marca="ponto"
                          cx={p.x}
                          cy={p.y as number}
                          r={4}
                          fill={s.cor}
                          stroke={COR.superficie}
                          strokeWidth={2}
                        />
                      ))}
                    </g>
                  )
                })}

            {tipo === 'linhas' && indice != null && (
              <g>
                <line
                  x1={cx(indice)}
                  x2={cx(indice)}
                  y1={MARGEM.topo}
                  y2={altura - MARGEM.base}
                  stroke={COR.apagada}
                  strokeWidth={1}
                />
                {series.map((s) => {
                  const v = s.valores[indice]
                  return v == null ? null : (
                    <circle
                      key={s.id}
                      cx={cx(indice)}
                      cy={py(v)}
                      r={5}
                      fill={s.cor}
                      stroke={COR.superficie}
                      strokeWidth={2}
                    />
                  )
                })}
              </g>
            )}

            {meses.map((m, i) =>
              rotulados.has(i) ? (
                <text
                  key={m}
                  x={cx(i)}
                  y={altura - 6}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[10px]"
                >
                  {m}
                </text>
              ) : null
            )}
          </svg>
        )}
        {indice != null && (
          <DicaGrafico x={cx(indice)} y={MARGEM.topo} larguraContainer={largura}>
            <p className="mb-1 font-medium text-foreground">{(mesesPorExtenso ?? meses)[indice]}</p>
            {fundo && (
              <LinhaDica
                cor={fundo.cor}
                rotulo={fundo.nome}
                valor={fundo.formatarValor(fundo.valores[indice])}
              />
            )}
            {series.map((s) => (
              <LinhaDica
                key={s.id}
                cor={s.cor}
                rotulo={s.nome}
                valor={formatarValor(s.valores[indice])}
              />
            ))}
            {rodapeDica?.(indice)}
          </DicaGrafico>
        )}
      </div>
    </div>
  )
}

/** O cartão de um gráfico: título, uma linha que diz o que ler e o gráfico. */
export function CartaoGrafico({
  titulo,
  resumo,
  children,
}: {
  titulo: string
  resumo: ReactNode
  children: ReactNode
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-surface px-3 pb-2 pt-2.5 shadow-sm">
      <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
      <p className="mb-1 truncate text-xs text-muted-foreground">{resumo}</p>
      {children}
    </section>
  )
}
