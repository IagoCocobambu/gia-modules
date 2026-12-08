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
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { razao } from '../regras'
import type { ResumoMes } from '../types'
import { LinhasNoTempo, type MesDaLinha, type SerieDeLinha } from './graficos/LinhasNoTempo'
import { Dica } from './Dica'
import {
  DICA_PAINEL,
  fmtRazao,
  ROTULO_CURTO,
  rotuloDoPeriodo,
  unidadeDaRazao,
} from './painel-comum'

// Gráfico do Painel — proposta C (docs/artefatos/grafico-painel-propostas.html): só a razão
// (consumo ÷ faturamento × 1.000), o período contra o mesmo período do ano anterior, um eixo.
// O desenho é a cópia idêntica da `LinhasNoTempo` do `dashboard-contas` (padrão 16); o cartão,
// o seletor, a legenda e a linha de leitura são do módulo. Mês sem dado fica sem ponto.

const RAZAO_FMT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 })

function formatar(v: number | null): string {
  return v === null || !Number.isFinite(v) ? '—' : RAZAO_FMT.format(v)
}

interface Props {
  meses: ResumoMes[]
  /** O mesmo mês, um ano antes (pela chave `AAAA-MM`). */
  anteriores: Map<string, ResumoMes>
  de: string
  ate: string
  compacto: boolean
}

export function GraficoRazao({ meses, anteriores, de, ate, compacto }: Props) {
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
        valores: meses.map((m) => razao(m.consumo[u], m.faturamento)),
      },
      {
        id: 'anterior',
        nome: 'Ano anterior',
        valores: meses.map((m) => {
          const a = anteriores.get(anoAnterior(m.mes))
          return a ? razao(a.consumo[u], a.faturamento) : null
        }),
      },
    ],
    [meses, anteriores, u]
  )

  const temDado = series.some((s) => s.valores.some((v) => v !== null))

  // Linha de leitura: o último mês do período, com o consumo e o faturamento escritos.
  const ultimo = meses[meses.length - 1]
  const antUltimo = ultimo ? anteriores.get(anoAnterior(ultimo.mes)) : undefined
  const rAtual = ultimo ? razao(ultimo.consumo[u], ultimo.faturamento) : null
  const rAnterior = antUltimo ? razao(antUltimo.consumo[u], antUltimo.faturamento) : null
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
          <Dica content={DICA_PAINEL.grafico}>
            <h2
              tabIndex={0}
              className="w-fit rounded-sm text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {ROTULO_UTILIDADE[u]} por R$ 1.000 vendidos
            </h2>
          </Dica>
          <p className="text-xs text-muted-foreground">
            {unidadeDaRazao(u)} · {periodoAtual} × {periodoAnterior}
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
          formatar={formatar}
          altura={compacto ? 210 : 230}
        />
      ) : (
        <div
          className="flex items-center justify-center rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground"
          style={{ height: compacto ? 210 : 230 }}
        >
          Sem razão para desenhar: falta o consumo de {ROTULO_UTILIDADE[u].toLowerCase()} ou o
          faturamento em todos os meses dos dois períodos.
        </div>
      )}

      {ultimo && (
        <p className="text-xs tabular-nums text-muted-foreground">
          <span className="font-medium text-foreground">{fmtMes(ultimo.mes)}</span>:{' '}
          {fmtRazao(rAtual)} {unidadeDaRazao(u)}
          {' · '}
          {fmtMes(anoAnterior(ultimo.mes))}: {fmtRazao(rAnterior)}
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
          {' · consumo '}
          {fmtQtd(ultimo.consumo[u], u)}
          {' · faturamento '}
          {ultimo.faturamento === null ? 'não veio' : fmtMoeda(ultimo.faturamento)}
        </p>
      )}
    </section>
  )
}
