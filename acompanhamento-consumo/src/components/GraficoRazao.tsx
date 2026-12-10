import { useMemo, useState } from 'react'
import { SegmentedControl } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { COR } from '../graficos'
import {
  anoAnterior,
  fmtMes,
  fmtMoeda,
  fmtPct,
  fmtQtd,
  ROTULO_UTILIDADE,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { porDiaLancado, razao } from '../regras'
import type { DiaConsumo, PorUtilidade, ResumoMes } from '../types'
import { LinhasNoTempo, type MesDaLinha, type SerieDeLinha } from './graficos/LinhasNoTempo'
import { Dica } from './Dica'
import {
  DICA_PAINEL,
  fmtDiaMes,
  type Escala,
  type Medida,
  fmtRazao,
  ROTULO_CURTO,
  rotuloDoPeriodo,
  unidadeDaRazao,
} from './painel-comum'

// Gráfico do Painel — proposta C (docs/artefatos/grafico-painel-propostas.html): só a razão
// (consumo ÷ faturamento × 1.000), o período contra o mesmo período do ano anterior, um eixo.
// O desenho é a cópia idêntica da `LinhasNoTempo` do `dashboard-contas` (padrão 16); o cartão,
// o seletor, a legenda e a linha de leitura são do módulo. Mês sem dado fica sem ponto.
// A chave "Por R$ 1.000 | Consumo" (pedido da diretoria, 10/12/2026) troca a linha pela soma
// do consumo do mês, na unidade da utilidade; a linha de leitura mostra o consumo do mês e o
// do último dia lançado nos dois modos. A chave "Mensal | Diário" troca o consumo pelo
// consumo por dia (total ÷ dias lançados); a razão por dia é a do mês e não muda.

function valorDoMes(
  m: ResumoMes | undefined,
  u: Utilidade,
  medida: Medida,
  escala: Escala
): number | null {
  if (!m) return null
  if (medida === 'razao') return razao(m.consumo[u], m.faturamento)
  return escala === 'diario' ? porDiaLancado(m.consumo[u], m.dias[u]) : m.consumo[u]
}

const RAZAO_FMT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 })

// Consumo no eixo e no ponto: o eixo da `LinhasNoTempo` (cópia, padrão 16) tem largura fixa,
// e "200.000,00" não cabe. De 10 mil para cima, abreviado ("12,3 mil"); os números exatos
// ficam na linha de leitura e na grade.
const CONSUMO_CURTO = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const CONSUMO_FMT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
function formatarConsumo(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—'
  return Math.abs(v) >= 10_000 ? CONSUMO_CURTO.format(v) : CONSUMO_FMT.format(v)
}

function formatar(v: number | null): string {
  return v === null || !Number.isFinite(v) ? '—' : RAZAO_FMT.format(v)
}

interface Props {
  meses: ResumoMes[]
  /** O mesmo mês, um ano antes (pela chave `AAAA-MM`). */
  anteriores: Map<string, ResumoMes>
  /** Último dia lançado de cada utilidade no último mês do período. */
  ultimoDia: PorUtilidade<DiaConsumo | null>
  /** A chave do cabeçalho do módulo: Por R$ 1.000 ou Consumo. */
  medida: Medida
  /** A segunda chave do cabeçalho: Mensal ou Diário. */
  escala: Escala
  de: string
  ate: string
  compacto: boolean
}

export function GraficoRazao({
  meses,
  anteriores,
  ultimoDia,
  medida,
  escala,
  de,
  ate,
  compacto,
}: Props) {
  const porDia = escala === 'diario'
  const [u, setU] = useState<Utilidade>('energia')

  const eixoMeses = useMemo<MesDaLinha[]>(
    () => meses.map((m) => ({ rotulo: fmtMes(m.mes), noPeriodo: false })),
    [meses]
  )
  const series = useMemo<SerieDeLinha[]>(
    () => [
      {
        id: 'atual',
        nome: 'Período atual',
        valores: meses.map((m) => valorDoMes(m, u, medida, escala)),
      },
      {
        id: 'anterior',
        nome: 'Ano anterior',
        valores: meses.map((m) =>
          valorDoMes(anteriores.get(anoAnterior(m.mes)), u, medida, escala)
        ),
      },
    ],
    [meses, anteriores, u, medida, escala]
  )

  const temDado = series.some((s) => s.valores.some((v) => v !== null))

  // Linha de leitura: o último mês do período, com o consumo e o faturamento escritos.
  const ultimo = meses[meses.length - 1]
  const antUltimo = ultimo ? anteriores.get(anoAnterior(ultimo.mes)) : undefined
  const rAtual = valorDoMes(ultimo, u, medida, escala)
  const rAnterior = valorDoMes(antUltimo, u, medida, escala)
  const fmtValor = (v: number | null) =>
    medida === 'razao'
      ? `${fmtRazao(v)} ${unidadeDaRazao(u)}`
      : `${fmtQtd(v, u)}${porDia ? ' por dia' : ''}`
  const dia = ultimoDia[u]
  const variacao =
    rAtual !== null && rAnterior !== null && rAnterior > 0 ? (rAtual - rAnterior) / rAnterior : null

  const periodoAtual = rotuloDoPeriodo(de, ate)
  const periodoAnterior = rotuloDoPeriodo(anoAnterior(de), anoAnterior(ate))

  return (
    <section
      aria-label="Gráfico da razão"
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-surface p-3 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <Dica content={medida === 'razao' ? DICA_PAINEL.grafico : DICA_PAINEL.graficoConsumo}>
            <h2
              tabIndex={0}
              className="w-fit rounded-sm text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {medida === 'razao'
                ? `${ROTULO_UTILIDADE[u]} por R$ 1.000 vendidos`
                : porDia
                  ? `Consumo de ${ROTULO_UTILIDADE[u].toLowerCase()} por dia (média de cada mês)`
                  : `Consumo de ${ROTULO_UTILIDADE[u].toLowerCase()} por mês`}
            </h2>
          </Dica>
          <p className="text-xs text-muted-foreground">
            {medida === 'razao' ? unidadeDaRazao(u) : `${UNIDADE[u]}${porDia ? ' por dia' : ''}`} ·{' '}
            {periodoAtual} × {periodoAnterior}
          </p>
        </div>
        <SegmentedControl
          value={u}
          onChange={setU}
          ariaLabel="Utilidade do gráfico"
          className={cn(compacto && 'w-full')}
          options={UTILIDADES.map((x) => ({ value: x, label: ROTULO_CURTO[x] }))}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="4" aria-hidden>
            <line x1="1" x2="17" y1="2" y2="2" stroke={COR.serie} strokeWidth={2} />
          </svg>
          Período atual ({periodoAtual})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="4" aria-hidden>
            <line
              x1="1"
              x2="17"
              y1="2"
              y2="2"
              stroke={COR.apagada}
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          </svg>
          Mesmo período do ano anterior ({periodoAnterior})
        </span>
      </div>

      {temDado ? (
        <LinhasNoTempo
          meses={eixoMeses}
          series={series}
          formatar={medida === 'razao' ? formatar : formatarConsumo}
          altura={compacto ? 210 : 230}
        />
      ) : (
        <div
          className="flex items-center justify-center rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground"
          style={{ height: compacto ? 210 : 230 }}
        >
          {medida === 'razao'
            ? `Sem razão para desenhar: falta o consumo de ${ROTULO_UTILIDADE[u].toLowerCase()} ou o faturamento em todos os meses dos dois períodos.`
            : `Sem consumo para desenhar: nenhum mês dos dois períodos tem lançamento de ${ROTULO_UTILIDADE[u].toLowerCase()}.`}
        </div>
      )}

      {ultimo && (
        <p className="text-xs tabular-nums text-muted-foreground">
          <span className="font-medium text-foreground">{fmtMes(ultimo.mes)}</span>:{' '}
          {fmtValor(rAtual)}
          {' · '}
          {fmtMes(anoAnterior(ultimo.mes))}: {fmtValor(rAnterior)}
          {variacao !== null && (
            <>
              {' '}
              (
              <span
                className={cn(variacao < 0 && 'text-success', variacao > 0 && 'text-destructive')}
              >
                {fmtPct(variacao)}
              </span>
              )
            </>
          )}
          {' · consumo do mês '}
          <span className="font-medium text-foreground">{fmtQtd(ultimo.consumo[u], u)}</span>
          {' · média por dia '}
          <span className="font-medium text-foreground">
            {fmtQtd(porDiaLancado(ultimo.consumo[u], ultimo.dias[u]), u)}
          </span>
          {dia ? ` · consumo em ${fmtDiaMes(dia.data)} ` : ' · consumo do dia '}
          <span className="font-medium text-foreground">{fmtQtd(dia?.consumo, u)}</span>
          {' · faturamento '}
          {ultimo.faturamento === null ? 'não veio' : fmtMoeda(ultimo.faturamento)}
        </p>
      )}
    </section>
  )
}
