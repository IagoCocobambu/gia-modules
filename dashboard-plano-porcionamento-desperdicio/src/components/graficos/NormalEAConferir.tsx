// Componente deste módulo: o SDK não tem gráfico
// (plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md).
import { useState, type ReactNode } from 'react'
import { cn } from '@gia-cb/ui/cn'
import { fmtVariacao } from '../../formato'
import { COR, caminhoDeLinha, escala } from '../../graficos'
import { Dica } from '../Dica'
import { DicaGrafico, LinhaDica } from './DicaGrafico'
import { PaginacaoGrafico } from './PaginacaoGrafico'
import { paginar } from './paginar'

// Duas listas lado a lado: quem mais desperdiça num mês normal e os meses que fugiram do normal da
// loja. É a proposta A de docs/artefatos/desperdicio-por-loja-propostas.html (usuário, 15/12/2026;
// docs/conceito.md §22).
//
// A linha dos meses começa no ZERO, tem escala própria em cada loja e PARA no mês fora da curva e no
// mês sem plano: mostra o andamento da loja, e não compara uma loja com a outra (para isso, o valor
// está escrito ao lado).
//
// No celular não são tabelas (conceito §28, pedido do usuário em 16/12/2026): cada loja e cada mês
// é um bloco, com o nome em cima e os valores, com o nome de cada um, embaixo.

interface Detalhe {
  rotulo: string
  valor: string
}

export interface LojaNormal {
  chave: string
  rotulo: string
  valor: string
  /** Quantas vezes a média (`7,3×`); ausente com uma loja só. */
  vezes?: string
  /** Um por mês; `null` interrompe a linha. */
  porMes: Array<number | null>
  /** Fração; `null` = sem meses para comparar. */
  variacao: number | null
  detalhes: Detalhe[]
  nota?: string
}

export interface MesAConferir {
  chave: string
  rotulo: string
  mes: string
  valor: string
  /** Quantas vezes o normal da loja (`59×`). */
  vezes: string
  detalhes: Detalhe[]
}

interface Coluna {
  titulo: string
  dica: string
}

interface Props {
  lojas: LojaNormal[]
  conferir: MesAConferir[]
  /** Linhas por página em cada lista. */
  porPagina: number
  temMeses: boolean
  temVariacao: boolean
  colunas: Record<
    'loja' | 'meses' | 'valor' | 'vezes' | 'variacao' | 'mes' | 'valorDoMes' | 'passou',
    Coluna
  >
  /** No lugar da lista de meses, quando ela está vazia. */
  semConferir: string
}

const LARGURA = 120
const ALTURA = 22
const ALTURA_DA_LINHA = 'h-9'
const ALTURA_DO_BLOCO = 'h-[4.25rem]'

export function NormalEAConferir({
  lojas,
  conferir,
  porPagina,
  temMeses,
  temVariacao,
  colunas,
  semConferir,
}: Props) {
  const temVezes = lojas.some((l) => l.vezes !== undefined)
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 @3xl:grid-cols-2">
        <Lista
          titulo={
            lojas.length === 1 ? 'A loja num mês normal' : 'Quem mais desperdiça num mês normal'
          }
          itens={lojas}
          porPagina={porPagina}
          substantivo="lojas"
          larguras={
            <>
              <col />
              {temMeses && <col className="hidden w-[26%] @md:table-column" />}
              <col className="w-[4.75rem]" />
              {temVezes && <col className="w-16" />}
              {temVariacao && <col className="w-[4.25rem]" />}
            </>
          }
          cabecalho={
            <>
              <Titulo {...colunas.loja} />
              {temMeses && <Titulo {...colunas.meses} className="hidden @md:table-cell" />}
              <Titulo {...colunas.valor} />
              {temVezes && <Titulo {...colunas.vezes} />}
              {temVariacao && <Titulo {...colunas.variacao} />}
            </>
          }
          bloco={(l) => (
            <Bloco
              rotulo={l.rotulo}
              aoLado={
                temMeses && (
                  <div className="w-24 shrink-0">
                    <LinhaDosMeses valores={l.porMes} />
                  </div>
                )
              }
              valores={[
                { titulo: colunas.valor.titulo, valor: l.valor, classe: 'font-semibold' },
                ...(temVezes ? [{ titulo: colunas.vezes.titulo, valor: l.vezes ?? '—' }] : []),
                ...(temVariacao
                  ? [{ titulo: colunas.variacao.titulo, valor: <Variacao valor={l.variacao} /> }]
                  : []),
              ]}
            />
          )}
          celulas={(l) => (
            <>
              {temMeses && (
                <td className="hidden @md:table-cell">
                  <LinhaDosMeses valores={l.porMes} />
                </td>
              )}
              <td className="font-semibold text-foreground">{l.valor}</td>
              {temVezes && <td className="text-muted-foreground">{l.vezes}</td>}
              {temVariacao && (
                <td>
                  <Variacao valor={l.variacao} />
                </td>
              )}
            </>
          )}
        />
        <Lista
          titulo="Meses a conferir"
          itens={conferir}
          porPagina={porPagina}
          substantivo="meses"
          vazio={semConferir}
          larguras={
            <>
              <col />
              <col className="w-11" />
              <col className="w-20" />
              <col className="w-14 @md:w-36" />
            </>
          }
          cabecalho={
            <>
              <Titulo {...colunas.loja} />
              <Titulo {...colunas.mes} />
              <Titulo {...colunas.valorDoMes} />
              <Titulo {...colunas.passou} />
            </>
          }
          bloco={(m) => (
            <Bloco
              rotulo={m.rotulo}
              valores={[
                { titulo: colunas.mes.titulo, valor: m.mes },
                {
                  titulo: colunas.valorDoMes.titulo,
                  valor: m.valor,
                  classe: 'font-semibold text-warning',
                },
                { titulo: colunas.passou.titulo, valor: m.vezes },
              ]}
            />
          )}
          celulas={(m) => (
            <>
              <td className="text-muted-foreground">{m.mes}</td>
              <td className="font-semibold text-warning">{m.valor}</td>
              <td className="text-muted-foreground">
                {m.vezes}
                <span className="hidden @md:inline"> o normal da loja</span>
              </td>
            </>
          )}
        />
      </div>
    </div>
  )
}

function Titulo({ titulo, dica, className }: Coluna & { className?: string }) {
  return (
    <th scope="col" className={className}>
      <Dica content={dica}>
        <span className="[@media(hover:hover)]:cursor-help">{titulo}</span>
      </Dica>
    </th>
  )
}

/** Uma linha da lista, no celular. */
function Bloco({
  rotulo,
  aoLado,
  valores,
}: {
  rotulo: string
  aoLado?: ReactNode
  valores: Array<{ titulo: string; valor: ReactNode; classe?: string }>
}) {
  return (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">
          {rotulo}
        </p>
        {aoLado}
      </div>
      <dl className="grid grid-cols-3 gap-x-2 pt-0.5 text-xs tabular-nums">
        {valores.map((v) => (
          <div key={v.titulo} className="min-w-0">
            <dt className="truncate text-[11px] text-muted-foreground">{v.titulo}</dt>
            <dd className={cn('text-foreground', v.classe)}>{v.valor}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function Lista<T extends { chave: string; rotulo: string; detalhes: Detalhe[]; nota?: string }>({
  titulo,
  itens,
  porPagina,
  substantivo,
  vazio,
  larguras,
  cabecalho,
  bloco,
  celulas,
}: {
  titulo: string
  itens: T[]
  porPagina: number
  substantivo: string
  vazio?: string
  larguras: ReactNode
  cabecalho: ReactNode
  /** O conteúdo do bloco, no celular. */
  bloco: (item: T) => ReactNode
  celulas: (item: T) => ReactNode
}) {
  const [estado, setEstado] = useState({ lista: itens, pagina: 0 })
  const [dica, setDica] = useState<{ x: number; y: number; item: T } | null>(null)
  const { pagina, totalDePaginas, visiveis, de, ate } = paginar(itens, estado, porPagina)
  return (
    <section aria-label={titulo} className="@container flex min-w-0 flex-col gap-1">
      <h4 className="text-xs font-semibold text-foreground">{titulo}</h4>
      {itens.length === 0 ? (
        <p className="py-2 text-xs text-muted-foreground">{vazio}</p>
      ) : (
        <div className="relative" onPointerLeave={() => setDica(null)}>
          <ul className="flex flex-col @md:hidden">
            {visiveis.map((i) => (
              <li
                key={i.chave}
                className={cn(ALTURA_DO_BLOCO, 'border-t border-border py-1.5 first:border-t-0')}
              >
                {bloco(i)}
              </li>
            ))}
            {/* Blocos vazios na última página: os botões não pulam de lugar ao paginar. */}
            {totalDePaginas > 1 &&
              Array.from({ length: porPagina - visiveis.length }, (_, k) => (
                <li key={`vazio-${k}`} aria-hidden className={ALTURA_DO_BLOCO} />
              ))}
          </ul>
          <table className="hidden w-full table-fixed @md:table border-collapse text-left text-xs tabular-nums">
            <colgroup>{larguras}</colgroup>
            <thead onPointerEnter={() => setDica(null)}>
              <tr className="align-bottom text-muted-foreground [&>th]:whitespace-nowrap [&>th]:pb-1 [&>th]:pr-2 [&>th]:font-medium">
                {cabecalho}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((i) => (
                <tr
                  key={i.chave}
                  onPointerMove={(e) => {
                    // No toque não há dica (padrão 2): o "mouse" emulado a deixaria aberta.
                    if (e.pointerType !== 'mouse') return
                    const caixa = e.currentTarget.closest('div')!.getBoundingClientRect()
                    setDica({ x: e.clientX - caixa.left, y: e.clientY - caixa.top, item: i })
                  }}
                  className={cn(
                    ALTURA_DA_LINHA,
                    'border-t border-border [&>td]:whitespace-nowrap [&>td]:pr-2',
                    dica?.item.chave === i.chave && 'bg-muted/60'
                  )}
                >
                  <th
                    scope="row"
                    className="py-1 pr-3 font-medium leading-tight text-foreground @md:truncate"
                  >
                    {i.rotulo}
                  </th>
                  {celulas(i)}
                </tr>
              ))}
              {/* Linhas vazias na última página: os botões não pulam de lugar ao paginar. */}
              {totalDePaginas > 1 &&
                Array.from({ length: porPagina - visiveis.length }, (_, k) => (
                  <tr key={`vazia-${k}`} aria-hidden className={ALTURA_DA_LINHA} />
                ))}
            </tbody>
          </table>
          {dica && (
            <DicaGrafico x={dica.x} y={dica.y}>
              <p className="mb-1 font-medium text-foreground">{dica.item.rotulo}</p>
              {dica.item.detalhes.map((d) => (
                <LinhaDica key={d.rotulo} rotulo={d.rotulo} valor={d.valor} />
              ))}
              {dica.item.nota && <p className="mt-1 text-muted-foreground">{dica.item.nota}</p>}
            </DicaGrafico>
          )}
        </div>
      )}
      <PaginacaoGrafico
        pagina={pagina}
        totalDePaginas={totalDePaginas}
        de={de}
        ate={ate}
        total={itens.length}
        substantivoPlural={substantivo}
        onPagina={(p) => {
          setDica(null)
          setEstado({ lista: itens, pagina: p })
        }}
      />
    </section>
  )
}

/** Subir é ruim: `▲ +55%` em vermelho, `▼ −12%` em verde; a seta e o sinal valem sem a cor. */
function Variacao({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="text-muted-foreground">—</span>
  // Sem casa decimal, menos de 0,5% é "igual": a seta apontaria para um "+0%".
  const inteiro = Math.round(valor * 100) / 100
  if (inteiro === 0) return <span className="text-muted-foreground">igual</span>
  return (
    <span className={cn('font-medium', inteiro > 0 ? 'text-destructive' : 'text-success')}>
      <span aria-hidden>{inteiro > 0 ? '▲' : '▼'} </span>
      {inteiro > 9.99 ? '+999%' : fmtVariacao(inteiro)}
    </span>
  )
}

/** Decorativa: o valor está ao lado. */
function LinhaDosMeses({ valores }: { valores: Array<number | null> }) {
  const px = escala(0, Math.max(valores.length - 1, 1), 3, LARGURA - 3)
  const maior = Math.max(...valores.map((v) => v ?? 0), Number.EPSILON)
  const py = escala(0, maior, ALTURA - 3, 3)
  const traco = {
    fill: 'none',
    stroke: COR.serie,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  } as const
  return (
    <svg
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      preserveAspectRatio="none"
      aria-hidden
      className="block h-[1.375rem] w-full"
    >
      <path
        d={caminhoDeLinha(valores.map((v, i) => ({ x: px(i), y: v === null ? null : py(v) })))}
        {...traco}
        strokeWidth={2}
      />
      {/* Mês isolado entre dois vãos: um ponto, que a linha sozinha não desenharia. */}
      {valores.map((v, i) =>
        v !== null && (valores[i - 1] ?? null) === null && (valores[i + 1] ?? null) === null ? (
          <path key={i} d={`M${px(i)},${py(v)}h0.01`} {...traco} strokeWidth={4} />
        ) : null
      )}
    </svg>
  )
}
