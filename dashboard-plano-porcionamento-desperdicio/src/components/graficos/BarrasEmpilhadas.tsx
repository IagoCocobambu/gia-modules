// Cópia de dashboard-preco/src/components/graficos/BarrasEmpilhadas.tsx (0.1.1; padrão 16 do AGENTS.md da raiz) — cópia, não altere; ajuste por props.
// Componente deste módulo (não é cópia): o SDK não tem gráfico
// (plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md) e as cópias da pasta
// (`BarrasRanking`…) não dividem a barra. Usa as mesmas peças delas: escala e rótulos de
// `../../graficos`, a dica (`DicaGrafico`), a medida (`useTamanho`) e a entrada (`useAnimarMarcas`).
import { useMemo, useState, type ReactNode } from 'react'
import {
  barraArredondada,
  encurtarRotulo,
  escala,
  faixasDaBarra,
  larguraDoTexto,
} from '../../graficos'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { DicaGrafico, LinhaDica } from './DicaGrafico'

// Barras deitadas divididas em partes que se somam — no cartão Gasto por categoria (proposta B
// de docs/artefatos/gasto-categoria-propostas.html, escolha do usuário em 03/12/2026): o
// comprimento da barra é o pago; a 1ª parte é o que custaria pelo melhor preço da rede e a 2ª,
// o gasto a mais. À direita, o total e um destaque embaixo (o % acima).
//
// - A escala vale para a lista inteira: a barra mais longa é o maior total.
// - O nome fica numa coluna com a largura do maior nome (piso 132, teto 240 px, no máximo um
//   terço do cartão — `faixasDaBarra`), como no `BarrasRanking`. No cartão estreito, quando o
//   nome não cabe ao lado, ele sobe para cima da barra, com o total e o destaque na mesma linha.
// - A dica abre só com mouse (padrão 2 do workspace): no toque o "mouse" emulado a abriria
//   sozinho. Tudo o que ela mostra também está na tabela do cartão expandido e na FAQ.

export interface ParteDaBarra {
  rotulo: string
  valor: number
  cor: string
  /** O valor pronto para a dica (ex.: "R$ 19,1 mi"). */
  formatado: string
}

export interface ItemEmpilhado {
  chave: string
  rotulo: string
  partes: ParteDaBarra[]
  /** O total pronto, à direita da barra (ex.: "R$ 47,2 mi"). */
  total: string
  /** O rótulo do total na dica (ex.: "Pago"). */
  rotuloTotal: string
  /** Embaixo do total, em destaque (ex.: "146,8% acima"). */
  destaque?: string
  /** Linhas a mais no fim da dica. */
  detalhe?: ReactNode
}

interface Props {
  itens: ItemEmpilhado[]
  /** O que cada barra é — vai para o leitor de tela. */
  substantivoPlural: string
  /** A classe da cor do destaque (padrão: o tom de alerta). */
  classeDestaque?: string
}

const ALTURA_LINHA = 32
const ALTURA_LINHA_EMPILHADA = 38
const ALTURA_BARRA = 14
const TOPO_DA_BARRA_EMPILHADA = 19
const LARGURA_ROTULO = 132
const TETO_ROTULO = 240
const LARGURA_EMPILHAR = 440

export function BarrasEmpilhadas({
  itens,
  substantivoPlural,
  classeDestaque = 'fill-warning',
}: Props) {
  const { ref, largura } = useTamanho<HTMLDivElement>()
  useAnimarMarcas(ref, largura > 0, itens)
  const [dica, setDica] = useState<{ x: number; y: number; item: ItemEmpilhado } | null>(null)
  const [destaque, setDestaque] = useState<string | null>(null)

  const maiorNome = useMemo(
    () => Math.max(0, ...itens.map((i) => larguraDoTexto(i.rotulo))),
    [itens]
  )
  // A coluna da direita: o maior total ou destaque, com folga.
  const maiorValor = useMemo(
    () =>
      Math.max(
        40,
        ...itens.map((i) =>
          Math.max(larguraDoTexto(i.total) * 1.1, larguraDoTexto(i.destaque ?? ''))
        )
      ),
    [itens]
  )
  const rotuloCheio = Math.min(TETO_ROTULO, Math.max(LARGURA_ROTULO, Math.ceil(maiorNome) + 16))
  const { rotulo: rotuloAoLado } = faixasDaBarra(largura, rotuloCheio)
  const empilhado = largura > 0 && largura < LARGURA_EMPILHAR && maiorNome > rotuloAoLado - 6
  const alturaLinha = empilhado ? ALTURA_LINHA_EMPILHADA : ALTURA_LINHA
  const altura = Math.max(itens.length, 1) * alturaLinha

  const x0 = empilhado ? 0 : rotuloAoLado
  const direita = empilhado ? 0 : Math.ceil(maiorValor) + 10
  const x1 = Math.max(largura - direita, x0 + 40)
  const maximo = Math.max(
    Number.EPSILON,
    ...itens.map((i) => i.partes.reduce((s, p) => s + Math.max(p.valor, 0), 0))
  )
  const px = escala(0, maximo, x0, x1)

  return (
    <div ref={ref} className="relative">
      {largura > 0 && (
        <svg
          width={largura}
          height={altura}
          role="img"
          aria-label={`${itens.length} ${substantivoPlural}`}
          className="block"
        >
          {itens.map((item, i) => {
            const y = i * alturaLinha
            const yBarra = empilhado
              ? y + TOPO_DA_BARRA_EMPILHADA
              : y + (ALTURA_LINHA - ALTURA_BARRA) / 2
            const emFoco = destaque === item.chave
            // Onde cada parte começa e quanto mede: uma depois da outra, a partir do zero.
            const larguras = item.partes.map((p) => Math.max(px(Math.max(p.valor, 0)) - x0, 0))
            const inicios = larguras.map(
              (_, k) => x0 + larguras.slice(0, k).reduce((s, w) => s + w, 0)
            )
            const ultima = item.partes.length - 1
            const yTexto = empilhado ? y + 8 : y + ALTURA_LINHA / 2
            return (
              <g
                key={item.chave}
                tabIndex={0}
                role="listitem"
                aria-label={`${item.rotulo}: ${item.rotuloTotal} ${item.total}${item.partes.map((p) => `, ${p.rotulo} ${p.formatado}`).join('')}${item.destaque ? `, ${item.destaque}` : ''}`}
                className="cursor-default outline-none"
                onPointerMove={(e) => {
                  // Só com mouse (padrão 2): no toque, a dica abriria sozinha.
                  if (e.pointerType !== 'mouse') return
                  const caixa = ref.current?.getBoundingClientRect()
                  if (!caixa) return
                  setDica({ x: e.clientX - caixa.left, y: e.clientY - caixa.top, item })
                  setDestaque(item.chave)
                }}
                onPointerLeave={() => {
                  setDica(null)
                  setDestaque(null)
                }}
                onFocus={() => setDestaque(item.chave)}
                onBlur={() => setDestaque(null)}
              >
                <rect
                  x={0}
                  y={y + 1}
                  width={largura}
                  height={alturaLinha - 2}
                  className={emFoco ? 'fill-muted' : 'fill-transparent'}
                  rx={4}
                />
                <text
                  x={empilhado ? 0 : 2}
                  y={yTexto}
                  dominantBaseline="middle"
                  className="fill-foreground text-[11px]"
                >
                  {encurtarRotulo(item.rotulo, empilhado ? largura - maiorValor * 2 - 16 : x0 - 8)}
                </text>
                {item.partes.map((p, k) => {
                  const w = larguras[k]
                  const x = inicios[k]
                  return (
                    <path
                      key={p.rotulo}
                      d={
                        k === ultima
                          ? barraArredondada(x, yBarra, w, ALTURA_BARRA, 3, true)
                          : `M${x} ${yBarra}h${w}v${ALTURA_BARRA}h${-w}Z`
                      }
                      data-marca="barra"
                      data-origem="left"
                      fill={p.cor}
                      opacity={destaque && !emFoco ? 0.45 : 1}
                    />
                  )
                })}
                {empilhado ? (
                  <text
                    x={largura}
                    y={yTexto}
                    textAnchor="end"
                    dominantBaseline="middle"
                    data-marca="aparecer"
                    className="text-[11px] tabular-nums"
                  >
                    <tspan className="fill-foreground font-semibold">{item.total}</tspan>
                    {item.destaque && (
                      <tspan dx={6} className={`${classeDestaque} text-[10.5px] font-semibold`}>
                        {item.destaque}
                      </tspan>
                    )}
                  </text>
                ) : (
                  <g data-marca="aparecer">
                    <text
                      x={largura}
                      y={item.destaque ? y + 10 : y + ALTURA_LINHA / 2}
                      textAnchor="end"
                      dominantBaseline="middle"
                      className="fill-foreground text-[11px] font-semibold tabular-nums"
                    >
                      {item.total}
                    </text>
                    {item.destaque && (
                      <text
                        x={largura}
                        y={y + 23}
                        textAnchor="end"
                        dominantBaseline="middle"
                        className={`${classeDestaque} text-[10.5px] font-semibold tabular-nums`}
                      >
                        {item.destaque}
                      </text>
                    )}
                  </g>
                )}
              </g>
            )
          })}
        </svg>
      )}

      {dica && (
        <DicaGrafico x={dica.x} y={dica.y} larguraContainer={largura}>
          <p className="mb-1 font-medium text-foreground">{dica.item.rotulo}</p>
          {dica.item.partes.map((p) => (
            <LinhaDica key={p.rotulo} cor={p.cor} rotulo={p.rotulo} valor={p.formatado} />
          ))}
          <LinhaDica rotulo={dica.item.rotuloTotal} valor={dica.item.total} />
          {dica.item.detalhe && (
            <div className="mt-1 text-muted-foreground">{dica.item.detalhe}</div>
          )}
        </DicaGrafico>
      )}
    </div>
  )
}
