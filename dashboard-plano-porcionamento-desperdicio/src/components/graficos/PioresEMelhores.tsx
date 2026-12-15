import { useState } from 'react'
import { cn } from '@gia-cb/ui/cn'
import { COR, caminhoDeLinha, escala } from '../../graficos'
import { quantasLojas } from '../../helpers'
import { DicaGrafico, LinhaDica } from './DicaGrafico'
import { PaginacaoGrafico } from './PaginacaoGrafico'
import { paginar } from './paginar'

// As lojas mais abaixo e mais acima das lojas escolhidas juntas, cada uma com a linha dos meses:
// modelo 2B do dicionário de gráficos (docs/dicionario-de-graficos da raiz), proposta B de
// docs/artefatos/aproveitamento-por-loja-propostas.html (usuário, 15/12/2026; docs/conceito.md §18).
//
// Deriva do `AcimaEAbaixo` do dashboard-plano-manutencao e não é cópia dele (por isso o outro
// nome): lá o valor é custo (acima é ruim) e a linha dos meses começa no zero. Aqui acima é bom, as
// piores vêm primeiro e a escala vai do menor ao maior mês da loja, com a tracejada dentro: o
// aproveitamento fica entre 60% e 95%, e uma linha desde o zero sairia reta. Cada loja tem a sua
// escala; para comparar lojas, o valor está escrito ao lado.

export interface LojaComparada {
  chave: string
  rotulo: string
  /** Fração. */
  valor: number
  /** Um por mês do período; `null` interrompe a linha. */
  porMes: Array<number | null>
  detalhes: string[]
}

interface Props {
  /** Da pior para a melhor. */
  itens: LojaComparada[]
  /** O rótulo de cada mês do período. */
  meses: string[]
  /** As lojas escolhidas juntas. */
  referencia: number
  formatar: (v: number) => string
  formatarDiferenca: (v: number) => string
  /** Lojas por lista. */
  porLista: number
  /** Com páginas, para chegar a todas (tela cheia); sem, só as primeiras de cada lista. */
  comPaginas: boolean
}

const LARGURA = 100
const ALTURA = 26
/** Folga da escala, em fração: diferença de décimos não vira uma subida de ponta a ponta. */
const FOLGA = 0.01

const LINHA =
  'grid h-11 grid-cols-[minmax(0,1fr)_3rem_4.25rem] items-center gap-x-2 text-xs tabular-nums @md:grid-cols-[minmax(0,1.2fr)_minmax(3.5rem,1fr)_4.25rem] @md:gap-x-4'

export function PioresEMelhores({ itens, ...resto }: Props) {
  const { referencia } = resto
  // Uma loja só não tem com quem se comparar: mostra a loja, sem a diferença.
  if (itens.length === 1)
    return <Lista titulo="A loja escolhida" itens={itens} {...resto} sozinha />
  const abaixo = itens.filter((i) => i.valor < referencia)
  const acima = itens.filter((i) => i.valor >= referencia).reverse()
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-x-4 gap-y-4 @lg:grid-cols-2">
        <Lista titulo="Mais abaixo" tom="abaixo" itens={abaixo} {...resto} />
        <Lista titulo="Mais acima" tom="acima" itens={acima} {...resto} />
      </div>
    </div>
  )
}

function Lista({
  titulo,
  tom,
  itens,
  meses,
  referencia,
  formatar,
  formatarDiferenca,
  porLista,
  comPaginas,
  sozinha = false,
}: Props & { titulo: string; tom?: 'abaixo' | 'acima'; sozinha?: boolean }) {
  const [paginaPedida, setPaginaPedida] = useState(0)
  const [dica, setDica] = useState<{ x: number; y: number; item: LojaComparada } | null>(null)
  const lista = comPaginas ? itens : itens.slice(0, porLista)
  const { pagina, totalDePaginas, visiveis, de, ate } = paginar(
    lista,
    { lista, pagina: paginaPedida },
    porLista
  )
  return (
    <section aria-label={titulo} className="@container flex min-w-0 flex-col gap-1">
      <h4 className="text-xs font-semibold text-foreground">
        {tom && (
          <span aria-hidden className={tom === 'abaixo' ? 'text-destructive' : 'text-success'}>
            {tom === 'abaixo' ? '▼ ' : '▲ '}
          </span>
        )}
        {titulo}
        {!sozinha && (
          <span className="font-normal text-muted-foreground"> · {quantasLojas(itens.length)}</span>
        )}
      </h4>
      {itens.length === 0 ? (
        <p className="py-2 text-xs text-muted-foreground">Nenhuma das lojas comparadas.</p>
      ) : (
        <ul className="relative" onPointerLeave={() => setDica(null)}>
          {visiveis.map((i) => {
            const diferenca = i.valor - referencia
            return (
              <li
                key={i.chave}
                onPointerMove={(e) => {
                  // No toque não há dica (padrão 2): o "mouse" emulado a deixaria aberta.
                  if (e.pointerType !== 'mouse') return
                  const caixa = e.currentTarget.parentElement!.getBoundingClientRect()
                  setDica({ x: e.clientX - caixa.left, y: e.clientY - caixa.top, item: i })
                }}
                className={cn(
                  LINHA,
                  'border-t border-border',
                  dica?.item.chave === i.chave && 'bg-muted/60'
                )}
              >
                <span className="truncate font-medium text-foreground">{i.rotulo}</span>
                <LinhaDosMeses valores={i.porMes} referencia={referencia} />
                <span className="whitespace-nowrap leading-tight">
                  <span className="block font-semibold text-foreground">{formatar(i.valor)}</span>
                  {!sozinha && (
                    <span
                      className={cn(
                        'block text-[11px]',
                        tom === 'abaixo' ? 'text-destructive' : 'text-success'
                      )}
                    >
                      {formatarDiferenca(diferenca)}
                    </span>
                  )}
                </span>
              </li>
            )
          })}
          {/* Linhas vazias na última página: os botões não pulam de lugar ao paginar. */}
          {totalDePaginas > 1 &&
            Array.from({ length: porLista - visiveis.length }, (_, k) => (
              <li key={`vazia-${k}`} aria-hidden className={LINHA} />
            ))}
          {dica && (
            <DicaGrafico x={dica.x} y={dica.y}>
              <DicaDaLoja
                item={dica.item}
                meses={meses}
                referencia={referencia}
                formatar={formatar}
              />
            </DicaGrafico>
          )}
        </ul>
      )}
      {comPaginas && (
        <PaginacaoGrafico
          pagina={pagina}
          totalDePaginas={totalDePaginas}
          de={de}
          ate={ate}
          total={itens.length}
          substantivoPlural="lojas"
          onPagina={(p) => {
            setDica(null)
            setPaginaPedida(p)
          }}
        />
      )}
    </section>
  )
}

function DicaDaLoja({
  item,
  meses,
  referencia,
  formatar,
}: Pick<Props, 'meses' | 'referencia' | 'formatar'> & { item: LojaComparada }) {
  const comDado = item.porMes.flatMap((v, k) => (v === null ? [] : [{ v, mes: meses[k] }]))
  return (
    <>
      <p className="mb-1 font-medium text-foreground">{item.rotulo}</p>
      <LinhaDica cor={COR.serie} rotulo="No período" valor={formatar(item.valor)} />
      <LinhaDica rotulo="Lojas escolhidas" valor={formatar(referencia)} />
      {comDado.length > 1 &&
        (
          [
            ['Maior mês', comDado.reduce((a, b) => (b.v > a.v ? b : a))],
            ['Menor mês', comDado.reduce((a, b) => (b.v < a.v ? b : a))],
          ] as const
        ).map(([rotulo, m]) => (
          <LinhaDica key={rotulo} rotulo={`${rotulo}, ${m.mes}`} valor={formatar(m.v)} />
        ))}
      {item.detalhes.map((t) => (
        <p key={t} className="mt-1 text-muted-foreground">
          {t}
        </p>
      ))}
    </>
  )
}

/** Os meses da loja, com as lojas escolhidas tracejadas. Decorativa: o valor está ao lado. */
function LinhaDosMeses({
  valores,
  referencia,
}: {
  valores: Array<number | null>
  referencia: number
}) {
  // Um mês só no período não tem andamento para mostrar.
  if (valores.length < 2) return <span />
  const comDado = valores.filter((v): v is number => v !== null)
  const px = escala(0, valores.length - 1, 3, LARGURA - 3)
  const py = escala(
    Math.min(referencia, ...comDado) - FOLGA,
    Math.max(referencia, ...comDado) + FOLGA,
    ALTURA - 2,
    2
  )
  const traco = {
    fill: 'none',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  } as const
  return (
    <svg
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      preserveAspectRatio="none"
      aria-hidden
      className="block h-6 w-full"
    >
      <path
        d={`M0,${py(referencia)}H${LARGURA}`}
        {...traco}
        stroke={COR.apagada}
        strokeDasharray="2 3"
      />
      <path
        d={caminhoDeLinha(valores.map((v, i) => ({ x: px(i), y: v === null ? null : py(v) })))}
        {...traco}
        stroke={COR.serie}
        strokeWidth={2}
      />
      {/* Mês isolado entre meses sem plano: um ponto, que a linha sozinha não desenharia. */}
      {valores.map((v, i) =>
        v !== null && (valores[i - 1] ?? null) === null && (valores[i + 1] ?? null) === null ? (
          <path
            key={i}
            d={`M${px(i)},${py(v)}h0.01`}
            {...traco}
            stroke={COR.serie}
            strokeWidth={4}
          />
        ) : null
      )}
    </svg>
  )
}
