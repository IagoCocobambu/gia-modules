import { useMemo, useState } from 'react'
import { cn } from '@gia-cb/ui/cn'
import { COR } from '../../graficos'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { DicaGrafico, LinhaDica } from './DicaGrafico'
import { PaginacaoGrafico } from './PaginacaoGrafico'
import { paginar } from './paginar'

// Cada loja contra o seu próprio ESPERADO (modelo 2A do dicionário de gráficos; proposta A de
// docs/artefatos/preco-real-por-loja-propostas.html, escolha do usuário em 15/12/2026; o SDK não
// tem gráfico: plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md).
//
// A linha do meio é o esperado, que muda de loja para loja; a barra mostra quanto a loja está
// acima (direita) ou abaixo (esquerda), em % (era um risco com uma bolinha na ponta; o usuário
// pediu para tirá-la em 15/12/2026). Vermelho = mais cara, verde = mais barata, sempre
// com o sinal no número: a cor nunca é a única pista. A escala é a da lista inteira, para a barra
// de uma página valer o mesmo que o de outra.
//
// Cartão largo: uma linha por loja, com o valor, o esperado e a diferença em colunas. Cartão
// estreito (celular): o nome e os valores em cima, a barra embaixo.

export interface ItemDesvio {
  chave: string
  rotulo: string
  /** Fração: 0,15 = 15% acima do esperado. */
  desvio: number
  valorFormatado: string
  esperadoFormatado: string
  /** Última linha da dica. */
  detalhe?: string
}

interface Props {
  itens: ItemDesvio[]
  tituloValor: string
  /** As pontas da régua: à esquerda e à direita do esperado. */
  rotuloAbaixo: string
  rotuloAcima: string
  substantivoPlural: string
  porPagina: number
}

/** Abaixo desta largura, o nome e os valores vão para cima da barra. */
const LARGURA_EM_COLUNAS = 550
/** Quanto de cada metade a maior diferença ocupa, com uma folga na borda. */
const ALCANCE = 49

const pct = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** `+15,2%`, `−7,5%`; perto de zero, `0,0%` sem sinal. */
function comSinal(v: number): string {
  const r = Math.round(v * 1000) / 10
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${pct.format(Math.abs(r))}%`
}
const sentido = (v: number) => Math.sign(Math.round(v * 1000))
const corDoSentido = (v: number) =>
  sentido(v) > 0 ? COR.negativa : sentido(v) < 0 ? 'var(--color-success)' : COR.apagada
const classeDoSentido = (v: number) =>
  sentido(v) > 0 ? 'text-destructive' : sentido(v) < 0 ? 'text-success' : 'text-muted-foreground'

export function DesvioDoEsperado({
  itens,
  tituloValor,
  rotuloAbaixo,
  rotuloAcima,
  substantivoPlural,
  porPagina,
}: Props) {
  const { ref, largura } = useTamanho<HTMLDivElement>()
  useAnimarMarcas(ref, largura > 0, itens)
  const [estadoPagina, setEstadoPagina] = useState({ lista: itens, pagina: 0 })
  const [dica, setDica] = useState<{ x: number; y: number; item: ItemDesvio } | null>(null)
  const maior = useMemo(() => Math.max(0.001, ...itens.map((i) => Math.abs(i.desvio))), [itens])
  const { pagina, totalDePaginas, visiveis, de, ate } = paginar(itens, estadoPagina, porPagina)
  const emColunas = largura >= LARGURA_EM_COLUNAS
  const grade =
    'grid grid-cols-[minmax(0,min(12rem,31%))_minmax(0,1fr)_4.75rem_4.75rem_3.75rem] items-center gap-x-3'
  // A última página mais curta não encolhe o cartão.
  const vazias = totalDePaginas > 1 ? porPagina - visiveis.length : 0

  const regua = (i: ItemDesvio) => {
    const tamanho = (Math.abs(i.desvio) / maior) * ALCANCE
    const abaixo = i.desvio < 0
    return (
      <div className={cn('relative', emColunas ? 'h-full' : 'h-4')} aria-hidden>
        <span
          data-marca="barra"
          data-origem={abaixo ? 'right' : 'left'}
          className={cn(
            'absolute top-1/2 -mt-1.5 h-3',
            abaixo ? 'rounded-l-[4px]' : 'rounded-r-[4px]'
          )}
          style={{
            left: `${abaixo ? 50 - tamanho : 50}%`,
            width: `${tamanho}%`,
            background: corDoSentido(i.desvio),
          }}
        />
        {/* O esperado: no computador, a linha atravessa as lojas como um eixo só. */}
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-muted-foreground" />
      </div>
    )
  }
  const pontas = (
    <div className="flex justify-between gap-1 whitespace-nowrap">
      <span>{rotuloAbaixo}</span>
      <span>{rotuloAcima}</span>
    </div>
  )

  return (
    <div className="flex flex-col gap-2">
      <div ref={ref} className="relative text-xs">
        {largura > 0 && (
          <>
            {emColunas ? (
              <div className={cn(grade, 'pb-1 text-[11px] text-muted-foreground')} aria-hidden>
                <span>Loja</span>
                {pontas}
                <span>{tituloValor}</span>
                <span>Esperado</span>
                <span>Diferença</span>
              </div>
            ) : (
              <div className="pb-1 text-[11px] text-muted-foreground" aria-hidden>
                {pontas}
              </div>
            )}
            <ul aria-label={`Diferença para o esperado, ${de} a ${ate} de ${itens.length}`}>
              {visiveis.map((i) => (
                <li
                  key={i.chave}
                  className={cn(
                    'border-t border-border [@media(hover:hover)]:hover:bg-muted',
                    emColunas ? cn(grade, 'h-7') : 'flex flex-col gap-0.5 py-1.5'
                  )}
                  onPointerMove={(e) => {
                    // No toque, o navegador emula um mouse: a dica abriria sozinha (padrão 2).
                    if (e.pointerType !== 'mouse') return
                    const caixa = ref.current?.getBoundingClientRect()
                    if (caixa)
                      setDica({ x: e.clientX - caixa.left, y: e.clientY - caixa.top, item: i })
                  }}
                  onPointerLeave={() => setDica(null)}
                >
                  {emColunas ? (
                    <>
                      <span className="truncate text-foreground">{i.rotulo}</span>
                      {regua(i)}
                      <span className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                        {i.valorFormatado}
                      </span>
                      <span className="whitespace-nowrap tabular-nums text-muted-foreground">
                        {i.esperadoFormatado}
                      </span>
                      <span
                        className={cn(
                          'whitespace-nowrap font-semibold tabular-nums',
                          classeDoSentido(i.desvio)
                        )}
                      >
                        {comSinal(i.desvio)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                          {i.rotulo}
                        </span>
                        <span
                          className={cn('font-semibold tabular-nums', classeDoSentido(i.desvio))}
                        >
                          {comSinal(i.desvio)}
                        </span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        <span className="font-semibold text-foreground">{i.valorFormatado}</span> ·
                        esperado {i.esperadoFormatado}
                      </span>
                      {regua(i)}
                    </>
                  )}
                </li>
              ))}
              {Array.from({ length: vazias }, (_, k) => (
                <li key={`vazia-${k}`} aria-hidden className={emColunas ? 'h-7' : 'h-[4.125rem]'} />
              ))}
            </ul>
          </>
        )}
        {dica && (
          <DicaGrafico x={dica.x} y={dica.y} larguraContainer={largura}>
            <p className="mb-1 font-medium text-foreground">{dica.item.rotulo}</p>
            <LinhaDica
              cor={corDoSentido(dica.item.desvio)}
              rotulo="Diferença"
              valor={comSinal(dica.item.desvio)}
            />
            <LinhaDica rotulo={tituloValor} valor={dica.item.valorFormatado} />
            <LinhaDica rotulo="Esperado" valor={dica.item.esperadoFormatado} />
            {dica.item.detalhe && <p className="mt-1 text-muted-foreground">{dica.item.detalhe}</p>}
          </DicaGrafico>
        )}
      </div>
      <PaginacaoGrafico
        pagina={pagina}
        totalDePaginas={totalDePaginas}
        de={de}
        ate={ate}
        total={itens.length}
        substantivoPlural={substantivoPlural}
        onPagina={(p) => {
          setDica(null)
          setEstadoPagina({ lista: itens, pagina: p })
        }}
      />
    </div>
  )
}
