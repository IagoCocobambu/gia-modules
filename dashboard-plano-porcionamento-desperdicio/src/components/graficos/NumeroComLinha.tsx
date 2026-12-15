import { useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@gia-cb/ui/cn'
import { fmtPontos } from '../../formato'
import { caminhoDeLinha, COR, escala, larguraDoTexto, mesesRotulados } from '../../graficos'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { LegendaDeSeries } from './ColunasAgrupadas'
import { DicaGrafico, LinhaDica } from './DicaGrafico'

// O percentual do período em destaque e, ao lado, a linha dos meses (modelo 5A do dicionário de
// gráficos; proposta B de docs/artefatos/aproveitamento-mes-a-mes-propostas.html, escolha do
// usuário em 15/12/2026; o SDK não tem gráfico:
// plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md).
//
// A escala fica perto dos valores, e não no zero: o aproveitamento muda poucos pontos, e do zero
// as duas linhas viravam dois riscos colados. A legenda sempre diz de quanto a quanto ela vai.
//
// O mês em andamento sai com o ponto vazado e não concorre a melhor nem a pior mês.

export interface MesDoPercentual {
  rotulo: string
  /** Frações (0,62 = 62%). */
  valor: number | null
  comparacao: number | null
  emAndamento: boolean
}

interface Props {
  /** O percentual do período inteiro. */
  total: number | null
  /** A diferença em pontos (fração) contra a comparação, nas mesmas lojas. */
  diferenca: number | null
  /** "vs. 2025". */
  rotuloDiferenca: string
  meses: MesDoPercentual[]
  /** "Mês do ano anterior". */
  nomeComparacao: string
  formatar: (v: number | null) => string
  /** Tela cheia: mais alto, com as linhas da escala e o valor em cada mês que couber. */
  cheia: boolean
}

const MARGEM = { topo: 18, base: 22 }
/** Largura mínima (px) de cada mês para o valor escrito não encostar no vizinho. */
const LARGURA_DO_VALOR = 46
/** Abaixo disto a diferença aparece como 0,00. */
const PARADO = 0.00005

/** A escala em pontos inteiros (56 a 66), com folga dos dois lados. */
function escalaDosValores(valores: number[]): { de: number; ate: number; passo: number } {
  const min = Math.min(...valores) * 100
  const max = Math.max(...valores) * 100
  const amplitude = max - min
  const passo = amplitude > 40 ? 20 : amplitude > 20 ? 10 : amplitude > 10 ? 5 : 2
  return {
    de: Math.max(0, Math.floor((min - passo / 4) / passo) * passo),
    ate: Math.ceil((max + passo / 4) / passo) * passo,
    passo,
  }
}

export function NumeroComLinha(props: Props) {
  const { total, diferenca, rotuloDiferenca, meses, nomeComparacao, formatar } = props
  const comValor = meses.filter((m) => m.valor !== null)
  const fechados = comValor.filter((m) => !m.emAndamento)
  const extremo = (melhor: boolean) =>
    fechados.reduce((a, b) =>
      (melhor ? (b.valor ?? 0) > (a.valor ?? 0) : (b.valor ?? 0) < (a.valor ?? 0)) ? b : a
    )
  const valores = meses
    .flatMap((m) => [m.valor, m.comparacao])
    .filter((v): v is number => v !== null)
  const regua = valores.length > 0 ? escalaDosValores(valores) : null
  const temComparacao = meses.some((m) => m.comparacao !== null)
  const temLinha = comValor.length > 1

  const subiu = diferenca !== null && diferenca > PARADO
  const desceu = diferenca !== null && diferenca < -PARADO
  const Seta = subiu ? ArrowUpRight : desceu ? ArrowDownRight : ArrowRight

  return (
    <div className="@container">
      <div
        className={cn(
          'grid grid-cols-1 items-center gap-3',
          temLinha && '@md:grid-cols-[11rem_minmax(0,1fr)]'
        )}
      >
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-semibold leading-tight text-foreground">{formatar(total)}</p>
          <p className="text-xs text-muted-foreground">no período</p>
          {diferenca === null ? (
            <p className="text-xs text-muted-foreground">
              — {fechados.length > 0 ? 'sem plano na comparação' : 'mês em andamento, sem variação'}
            </p>
          ) : (
            <p
              className={cn(
                'flex flex-wrap items-center gap-x-1 text-xs font-medium text-muted-foreground',
                subiu && 'text-success',
                desceu && 'text-destructive'
              )}
            >
              <Seta className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="whitespace-nowrap">{fmtPontos(diferenca)}</span>
              <span className="font-normal text-muted-foreground">
                {rotuloDiferenca}, nas mesmas lojas
              </span>
            </p>
          )}
          {fechados.length > 1 && (
            <dl className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground @md:flex-col">
              <Extremo nome="Melhor mês" mes={extremo(true)} formatar={formatar} />
              <Extremo nome="Pior mês" mes={extremo(false)} formatar={formatar} />
            </dl>
          )}
        </div>
        {temLinha && regua && <Linha {...props} regua={regua} />}
        {meses.length === 1 && (
          <p className="text-xs text-muted-foreground">
            Com um mês só não há linha. Para ver a evolução, escolha de um mês até outro no período.
          </p>
        )}
      </div>
      {temLinha && regua && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <LegendaDeSeries
            series={[
              { id: 'atual', nome: 'Período', cor: COR.serie },
              ...(temComparacao
                ? [{ id: 'comp', nome: nomeComparacao, cor: COR.apagada, tracejada: true }]
                : []),
            ]}
          />
          <span>
            Escala de {regua.de}% a {regua.ate}%
          </span>
          {comValor.some((m) => m.emAndamento) && <span>Ponto vazado: mês em andamento</span>}
        </div>
      )}
    </div>
  )
}

function Extremo({
  nome,
  mes,
  formatar,
}: {
  nome: string
  mes: MesDoPercentual
  formatar: Props['formatar']
}): ReactNode {
  return (
    <div className="flex gap-1">
      <dt>{nome}:</dt>
      <dd className="tabular-nums">
        {mes.rotulo}, {formatar(mes.valor)}
      </dd>
    </div>
  )
}

function Linha({
  meses,
  nomeComparacao,
  formatar,
  cheia,
  regua,
}: Props & { regua: { de: number; ate: number; passo: number } }) {
  const { ref, largura } = useTamanho<HTMLDivElement>()
  const [indice, setIndice] = useState<number | null>(null)
  // Texto, e não o array: a lista chega recriada a cada render, e o gráfico reanimaria.
  useAnimarMarcas(ref, largura > 0, meses.map((m) => `${m.valor}|${m.comparacao}`).join(';'))

  const altura = cheia ? 200 : 210
  // Na tela cheia, as linhas da escala com o valor à esquerda.
  const esquerda = cheia ? 40 : 0
  // O nome do primeiro e o do último mês ficam centrados no ponto, sem sair do desenho.
  const maiorRotulo = Math.max(...meses.map((m) => larguraDoTexto(m.rotulo)))
  const direita = Math.max(10, maiorRotulo / 2 + 1)
  const inicio = esquerda + (cheia ? 24 : direita)
  const px = escala(0, meses.length - 1, inicio, Math.max(largura - direita, inicio + 40))
  const py = escala(regua.de / 100, regua.ate / 100, altura - MARGEM.base - 4, MARGEM.topo)
  const passoX = (px(meses.length - 1) - px(0)) / (meses.length - 1)
  const escreve = cheia && passoX >= LARGURA_DO_VALOR
  const rotulados = mesesRotulados(meses.length, passoX * meses.length, maiorRotulo + 6)
  const pontos = (f: (m: MesDoPercentual) => number | null) =>
    meses.map((m, i) => {
      const v = f(m)
      return { x: px(i), y: v === null ? null : py(v) }
    })
  const marcas: number[] = []
  for (let v = regua.de; v <= regua.ate; v += regua.passo) marcas.push(v)
  const noPonteiro = indice === null ? null : meses[indice]

  return (
    <div ref={ref} className="relative w-full min-w-0" style={{ height: altura }}>
      {largura > 0 && (
        <svg
          width={largura}
          height={altura}
          role="img"
          aria-label={`Mês a mês: ${meses.map((m) => `${m.rotulo} ${formatar(m.valor)}`).join(', ')}`}
          onPointerMove={(e) => {
            const caixa = ref.current?.getBoundingClientRect()
            if (!caixa) return
            const i = Math.round((e.clientX - caixa.left - px(0)) / passoX)
            setIndice(Math.max(0, Math.min(meses.length - 1, i)))
          }}
          onPointerLeave={() => setIndice(null)}
        >
          {cheia &&
            marcas.map((v) => (
              <g key={v}>
                <line
                  x1={esquerda}
                  x2={largura - direita}
                  y1={py(v / 100)}
                  y2={py(v / 100)}
                  stroke={COR.recessiva}
                />
                <text
                  x={esquerda - 6}
                  y={py(v / 100)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-muted-foreground text-[10px] tabular-nums"
                >
                  {v}%
                </text>
              </g>
            ))}
          {indice !== null && (
            <line
              x1={px(indice)}
              x2={px(indice)}
              y1={MARGEM.topo - 8}
              y2={altura - MARGEM.base}
              stroke={COR.apagada}
            />
          )}
          <path
            data-marca="linha"
            d={caminhoDeLinha(pontos((m) => m.comparacao))}
            fill="none"
            stroke={COR.apagada}
            strokeWidth={1.5}
            strokeDasharray="5 4"
            strokeLinejoin="round"
          />
          <path
            data-marca="linha"
            d={caminhoDeLinha(pontos((m) => m.valor))}
            fill="none"
            stroke={COR.serie}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {meses.map((m, i) =>
            m.valor === null ? null : (
              <g key={m.rotulo}>
                <circle
                  data-marca="ponto"
                  cx={px(i)}
                  cy={py(m.valor)}
                  r={indice === i ? 5 : 3.5}
                  fill={m.emAndamento ? COR.superficie : COR.serie}
                  stroke={m.emAndamento ? COR.serie : COR.superficie}
                  strokeWidth={1.5}
                />
                {escreve && (
                  <text
                    x={px(i)}
                    // Abaixo do ponto quando a tracejada passa por cima dele.
                    y={
                      m.comparacao !== null && m.comparacao > m.valor
                        ? Math.min(py(m.valor) + 15, altura - MARGEM.base - 2)
                        : py(m.valor) - 8
                    }
                    textAnchor={i === meses.length - 1 ? 'end' : 'middle'}
                    stroke={COR.superficie}
                    strokeWidth={3}
                    paintOrder="stroke"
                    className="fill-foreground text-[10px] font-medium tabular-nums"
                  >
                    {formatar(m.valor)}
                  </text>
                )}
              </g>
            )
          )}
          {meses.map((m, i) =>
            rotulados.has(i) ? (
              <text
                key={m.rotulo}
                x={px(i)}
                y={altura - 6}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {m.rotulo}
              </text>
            ) : null
          )}
        </svg>
      )}
      {indice !== null && noPonteiro && (
        <DicaGrafico x={px(indice)} y={MARGEM.topo} larguraContainer={largura}>
          <p className="mb-1 font-medium text-foreground">
            {noPonteiro.rotulo}
            {noPonteiro.emAndamento && (
              <span className="font-normal text-muted-foreground"> · em andamento</span>
            )}
          </p>
          <LinhaDica cor={COR.serie} rotulo="Período" valor={formatar(noPonteiro.valor)} />
          <LinhaDica
            cor={COR.apagada}
            rotulo={nomeComparacao}
            valor={formatar(noPonteiro.comparacao)}
          />
        </DicaGrafico>
      )}
    </div>
  )
}
