// Componente deste módulo: o SDK não tem gráfico
// (plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md). Deriva da
// `ListaComTendencia` do dashboard-plano-manutencao (modelo 1A do dicionário de gráficos, em
// docs/dicionario-de-graficos da raiz) e não é cópia dela: lá as linhas são itens preventivos, com
// os campos e os textos do módulo. Aqui a linha é genérica, com título nas colunas.
import { useState } from 'react'
import { cn } from '@gia-cb/ui/cn'
import { fmtVariacao } from '../../formato'
import { COR, caminhoDeLinha, escala } from '../../graficos'
import { useTamanho } from '../../hooks/use-tamanho'
import { Dica } from '../Dica'
import { DicaGrafico, LinhaDica } from './DicaGrafico'

// Uma linha por conta: o nome, a linha dos meses, o valor, a parte do total e a variação. É a
// proposta A de docs/artefatos/desperdicio-por-conta-propostas.html (usuário, 15/12/2026;
// docs/conceito.md §21).
//
// A linha dos meses começa no ZERO e tem escala própria em cada linha: mostra o andamento, e não
// compara uma conta com a outra (para isso, o valor está escrito ao lado).
//
// No celular não é tabela (conceito §28, pedido do usuário em 16/12/2026): cada conta é um bloco,
// com o nome e a linha dos meses em cima e os valores, com o nome de cada um, embaixo.

export interface LinhaDaLista {
  chave: string
  rotulo: string
  valor: string
  /** A parte do total (fração). */
  parte: number
  /** Um por mês de `meses`. */
  porMes: number[]
  /** Fração; `null` = sem base na comparação. */
  variacao: number | null
  /** As linhas da dica do mouse, depois do nome. */
  detalhes: Array<{ rotulo: string; valor: string }>
  nota?: string
}

interface Coluna {
  titulo: string
  dica: string
}

interface Props {
  linhas: LinhaDaLista[]
  /** Com menos de dois meses não há linha, e a coluna sai. */
  temMeses: boolean
  /** Sem mês terminado não há variação, e a coluna sai. */
  temVariacao: boolean
  colunas: Record<'rotulo' | 'meses' | 'valor' | 'parte' | 'variacao', Coluna>
  /**
   * Na tela cheia do computador: em monitor baixo a lista rola por dentro, com o título parado,
   * para a tabela completa de baixo continuar à vista.
   */
  rolar?: boolean
}

/** Abaixo disto (celular), um bloco por linha no lugar da tabela. */
const LARGURA_DA_TABELA = 440
const LARGURA = 120
const ALTURA = 22

const f0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const f1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** `61%`; abaixo de 1%, com uma casa: `0,1%`. */
function parteCurta(v: number): string {
  return `${v < 0.01 ? f1.format(v * 100) : f0.format(v * 100)}%`
}

function caminho(valores: number[]): string {
  const px = escala(0, Math.max(valores.length - 1, 1), 2, LARGURA - 2)
  const py = escala(0, Math.max(...valores, Number.EPSILON), ALTURA - 3, 3)
  return caminhoDeLinha(valores.map((v, i) => ({ x: px(i), y: py(v) })))
}

/** Decorativa: o valor está ao lado. */
function LinhaDosMeses({ valores }: { valores: number[] }) {
  return (
    <svg
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      preserveAspectRatio="none"
      aria-hidden
      className="block h-[1.375rem] w-full"
    >
      <path
        d={caminho(valores)}
        fill="none"
        stroke={COR.serie}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

function Titulo({ titulo, dica }: Coluna) {
  return (
    <Dica content={dica}>
      <span className="[@media(hover:hover)]:cursor-help">{titulo}</span>
    </Dica>
  )
}

/** Subir é ruim: `▲ +13%` em vermelho, `▼ −24%` em verde; a seta e o sinal valem sem a cor. */
function Variacao({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="text-muted-foreground">sem base</span>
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

export function ListaComTendencia({
  linhas,
  temMeses,
  temVariacao,
  colunas,
  rolar = false,
}: Props) {
  const { ref, largura } = useTamanho<HTMLDivElement>()
  const [dica, setDica] = useState<{ x: number; y: number; linha: LinhaDaLista } | null>(null)
  const emTabela = largura >= LARGURA_DA_TABELA

  return (
    <div ref={ref} className="relative min-w-0" onPointerLeave={() => setDica(null)}>
      <div className={cn(rolar && 'custom-scrollbar max-h-[max(35dvh,12rem)] overflow-y-auto')}>
        {largura > 0 && !emTabela && (
          <ul className="flex flex-col">
            {linhas.map((l) => (
              <li key={l.chave} className="border-t border-border py-2 first:border-t-0">
                <div className="flex min-w-0 items-center gap-3">
                  <p className="min-w-0 flex-1 text-[13px] font-semibold text-foreground">
                    {l.rotulo}
                  </p>
                  {temMeses && (
                    <div className="w-24 shrink-0">
                      <LinhaDosMeses valores={l.porMes} />
                    </div>
                  )}
                </div>
                <dl className="grid grid-cols-3 gap-x-2 pt-1 text-xs tabular-nums [&_dt]:text-[11px] [&_dt]:text-muted-foreground">
                  <div>
                    <dt>{colunas.valor.titulo}</dt>
                    <dd className="font-semibold text-foreground">{l.valor}</dd>
                  </div>
                  <div>
                    <dt>% do total</dt>
                    <dd className="text-foreground">{parteCurta(l.parte)}</dd>
                  </div>
                  {temVariacao && (
                    <div>
                      <dt>{colunas.variacao.titulo}</dt>
                      <dd>
                        <Variacao valor={l.variacao} />
                      </dd>
                    </div>
                  )}
                </dl>
              </li>
            ))}
          </ul>
        )}
        {emTabela && (
          <table className="w-full table-fixed border-collapse text-left text-xs tabular-nums">
            <colgroup>
              <col />
              {temMeses && <col className={largura > 900 ? 'w-[45%]' : 'w-[24%]'} />}
              <col className="w-[5.75rem]" />
              <col className="w-14" />
              {temVariacao && <col className="w-[4.25rem]" />}
            </colgroup>
            <thead className="sticky top-0 z-[1] bg-surface" onPointerEnter={() => setDica(null)}>
              <tr className="align-bottom text-muted-foreground [&>th]:pb-1 [&>th]:pr-2 [&>th]:font-medium">
                <th scope="col">
                  <Titulo {...colunas.rotulo} />
                </th>
                {temMeses && (
                  <th scope="col">
                    <Titulo {...colunas.meses} />
                  </th>
                )}
                <th scope="col">
                  <Titulo {...colunas.valor} />
                </th>
                <th scope="col">
                  <Titulo {...colunas.parte} />
                </th>
                {temVariacao && (
                  <th scope="col">
                    <Titulo {...colunas.variacao} />
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr
                  key={l.chave}
                  onPointerMove={(e) => {
                    // No toque não há dica (padrão 2): o "mouse" emulado a deixaria aberta.
                    if (e.pointerType !== 'mouse' || !ref.current) return
                    const caixa = ref.current.getBoundingClientRect()
                    setDica({ x: e.clientX - caixa.left, y: e.clientY - caixa.top, linha: l })
                  }}
                  className={cn(
                    'h-[1.875rem] border-t border-border [&>td]:whitespace-nowrap [&>td]:pr-2',
                    dica?.linha.chave === l.chave && 'bg-muted/60'
                  )}
                >
                  <th scope="row" className="truncate pr-3 font-medium text-foreground">
                    {l.rotulo}
                  </th>
                  {temMeses && (
                    <td>
                      <LinhaDosMeses valores={l.porMes} />
                    </td>
                  )}
                  <td className="font-semibold text-foreground">{l.valor}</td>
                  <td className="text-muted-foreground">{parteCurta(l.parte)}</td>
                  {temVariacao && (
                    <td>
                      <Variacao valor={l.variacao} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {dica && (
        <DicaGrafico x={dica.x} y={dica.y}>
          <p className="mb-1 font-medium text-foreground">{dica.linha.rotulo}</p>
          {dica.linha.detalhes.map((d) => (
            <LinhaDica key={d.rotulo} rotulo={d.rotulo} valor={d.valor} />
          ))}
          {dica.linha.nota && <p className="mt-1 text-muted-foreground">{dica.linha.nota}</p>}
        </DicaGrafico>
      )}
    </div>
  )
}
