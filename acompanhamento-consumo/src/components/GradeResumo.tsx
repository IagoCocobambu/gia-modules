import { useMemo } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { DataReport, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import {
  fmtMes,
  fmtMoeda,
  fmtNum,
  fmtPct,
  ROTULO_UTILIDADE,
  TRACO,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { corDoCalor, porDiaLancado as porDiaLancadoDe, razao } from '../regras'
import type { Configuracoes, Escala, Medida, ResumoMes } from '../types'
import { Dica } from './Dica'
import { DICA_PAINEL, fmtRazao, ROTULO_CURTO, unidadeDaRazao } from './painel-comum'
import { baixarPlanilha, periodoDoArquivo, type ColunaPlanilha } from './planilha-da-aba'

// Grade de resumo do Painel — proposta A (docs/artefatos/grade-resumo-propostas.html): o
// `DataReport` do SDK, um mês por linha. Desde 10/12/2026 (proposta B de
// docs/artefatos/grade-calculadora-propostas.html, escolha do usuário), o consumo e a
// diferença contra a referência ficam em colunas separadas, dentro do grupo da utilidade
// (dois níveis de cabeçalho): a calculadora lê os dois. A cor do mapa de calor (R10) fica no
// selo do % (o SDK não tem cor por célula), com a seta e o % em texto — a cor nunca vai sozinha.

interface Props {
  meses: ResumoMes[]
  /** A chave do cabeçalho do módulo: em Consumo, sem as colunas de razão. */
  medida: Medida
  /** Em Diário, a coluna do consumo mostra a média por dia (total ÷ dias lançados). */
  escala: Escala
  config: Configuracoes
  empresaId: number
  nomeLoja: string
  de: string
  ate: string
}

/** Média por dia (÷ dias lançados) contra a referência diária (R10); `null` sem dado. */
function diferencaDoMes(m: ResumoMes, u: Utilidade, config: Configuracoes) {
  return corDoCalor(
    porDiaLancadoDe(m.consumo[u], m.dias[u]),
    config.referencias[u],
    config.limites[u]
  )
}

/** O consumo da célula: o total do mês, ou a média por dia na chave **Diário**. */
function consumoDaCelula(m: ResumoMes, u: Utilidade, porDia: boolean): number | null {
  return porDia ? porDiaLancadoDe(m.consumo[u], m.dias[u]) : m.consumo[u]
}

function Consumo({ v }: { v: number | null }) {
  return v === null ? (
    <span className="text-muted-foreground">{TRACO}</span>
  ) : (
    <span className="tabular-nums">{fmtNum(v)}</span>
  )
}

/**
 * A diferença contra a referência (R10), numa coluna própria — proposta B
 * (docs/artefatos/grade-calculadora-propostas.html): a cor fica no selo do %, e o % é o
 * texto da célula, que a calculadora lê (`meta.calculadora: 'percentual'`, valor em fração).
 */
function CelulaDiferenca({ m, u, config }: { m: ResumoMes; u: Utilidade; config: Configuracoes }) {
  const total = m.consumo[u]
  const cor = diferencaDoMes(m, u, config)
  if (total === null || !cor) return <span className="text-muted-foreground">{TRACO}</span>
  const dias = m.dias[u]
  const porDia = porDiaLancadoDe(total, dias)
  const referencia = config.referencias[u]
  const bloco = (
    <span
      tabIndex={0}
      className={cn(
        'relative isolate inline-flex items-center gap-0.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        cor.sentido === 'acima' && 'text-destructive-soft-foreground',
        cor.sentido === 'abaixo' && 'text-success-soft-foreground',
        cor.sentido === 'neutro' && 'font-medium text-muted-foreground'
      )}
    >
      {cor.sentido !== 'neutro' && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-0 -z-10 rounded-md',
            cor.sentido === 'acima' ? 'bg-destructive' : 'bg-success'
          )}
          style={{ opacity: cor.forca }}
        />
      )}
      {cor.sentido === 'acima' && <ArrowUp aria-hidden className="h-3 w-3" />}
      {cor.sentido === 'abaixo' && <ArrowDown aria-hidden className="h-3 w-3" />}
      {fmtPct(cor.diferenca)}
    </span>
  )
  const un = UNIDADE[u]
  const situacao =
    cor.sentido === 'neutro'
      ? `dentro do limite de ${config.limites[u]}%`
      : cor.sentido === 'acima'
        ? 'acima da referência'
        : 'abaixo da referência'
  return (
    <Dica
      content={
        <span className="flex flex-col gap-0.5 tabular-nums">
          <span className="font-medium">
            {ROTULO_UTILIDADE[u]} · {fmtMes(m.mes)}
          </span>
          <span>
            Total do mês: {fmtNum(total)} {un}
          </span>
          <span>
            Média por dia: {fmtNum(porDia)} {un} ({dias}{' '}
            {dias === 1 ? 'dia lançado' : 'dias lançados'})
          </span>
          <span>
            Referência: {fmtNum(referencia)} {un}/dia
          </span>
          <span>
            Diferença: {fmtPct(cor.diferenca)} ({situacao})
          </span>
        </span>
      }
    >
      {bloco}
    </Dica>
  )
}

function Faturamento({ v }: { v: number | null }) {
  if (v !== null) return <span className="tabular-nums">{fmtMoeda(v)}</span>
  return (
    <Dica content={DICA_PAINEL.faturamentoAusente}>
      <span className="text-sm text-warning-soft-foreground">não veio</span>
    </Dica>
  )
}

export function GradeResumo({
  meses,
  medida,
  escala,
  config,
  empresaId,
  nomeLoja,
  de,
  ate,
}: Props) {
  const porDia = escala === 'diario'
  // Chave do cabeçalho em Consumo: a grade fica só com o consumo (a coluna Razão e a razão
  // nos cartões do celular saem). Em Por R$ 1.000, as duas: o mapa de calor é do consumo.
  const comRazao = medida === 'razao'
  const columns = useMemo<ColumnDef<ResumoMes, unknown>[]>(() => {
    const cols: ColumnDef<ResumoMes, unknown>[] = [
      {
        id: 'mes',
        accessorKey: 'mes',
        header: 'Mês',
        size: 96,
        cell: ({ row }) => <span className="font-medium">{fmtMes(row.original.mes)}</span>,
        meta: { calculadora: false, mobile: 'primary' },
      },
    ]
    // Um grupo por utilidade (o nome uma vez só, em cima): a grade fica estreita o bastante
    // para as quatro utilidades e o faturamento caberem sem rolar no monitor.
    for (const u of UTILIDADES) {
      cols.push({
        id: u,
        header: ROTULO_UTILIDADE[u],
        columns: [
          {
            id: `${u}-total`,
            accessorFn: (m) => consumoDaCelula(m, u, porDia),
            header: porDia ? `${UNIDADE[u]}/dia` : UNIDADE[u],
            cell: ({ row }) => <Consumo v={consumoDaCelula(row.original, u, porDia)} />,
            meta: {
              calculadora: 'numero',
              label: porDia
                ? `${ROTULO_UTILIDADE[u]} — por dia (${UNIDADE[u]}/dia)`
                : `${ROTULO_UTILIDADE[u]} — total (${UNIDADE[u]})`,
            },
          },
          {
            id: `${u}-ref`,
            accessorFn: (m) => diferencaDoMes(m, u, config)?.diferenca ?? null,
            header: 'vs ref.',
            cell: ({ row }) => <CelulaDiferenca m={row.original} u={u} config={config} />,
            meta: {
              calculadora: 'percentual',
              label: `${ROTULO_UTILIDADE[u]} — diferença contra a referência diária`,
            },
          },
          ...(comRazao
            ? [
                {
                  id: `${u}-razao`,
                  accessorFn: (m) => razao(m.consumo[u], m.faturamento),
                  header: 'Razão',
                  cell: ({ row }) => (
                    <span className="tabular-nums">
                      {fmtRazao(razao(row.original.consumo[u], row.original.faturamento))}
                    </span>
                  ),
                  meta: {
                    calculadora: 'numero',
                    label: `${ROTULO_UTILIDADE[u]} — ${unidadeDaRazao(u)}`,
                  },
                } satisfies ColumnDef<ResumoMes, unknown>,
              ]
            : []),
        ],
      })
    }
    cols.push({
      id: 'faturamento',
      accessorKey: 'faturamento',
      header: 'Faturamento (R$)',
      cell: ({ row }) => <Faturamento v={row.original.faturamento} />,
      meta: { calculadora: 'moeda', label: 'Faturamento (R$)' },
    })
    return cols
  }, [config, comRazao, porDia])

  const exportar = (linhas: ResumoMes[]) => {
    const colunas: ColunaPlanilha<ResumoMes>[] = [
      { titulo: 'Mês', valor: (m) => fmtMes(m.mes), largura: 12 },
    ]
    for (const u of UTILIDADES) {
      colunas.push(
        {
          titulo: `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]})`,
          valor: (m) => m.consumo[u],
          formato: 'numero',
        },
        {
          titulo: `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]}/dia)`,
          valor: (m) => porDiaLancadoDe(m.consumo[u], m.dias[u]),
          formato: 'numero',
        },
        {
          titulo: `${ROTULO_UTILIDADE[u]} (vs referência)`,
          valor: (m) => diferencaDoMes(m, u, config)?.diferenca ?? null,
          formato: 'pct',
          largura: 18,
        }
      )
      if (comRazao)
        colunas.push({
          titulo: `${ROTULO_UTILIDADE[u]} (${unidadeDaRazao(u)})`,
          valor: (m) => razao(m.consumo[u], m.faturamento),
          formato: 'numero4',
          largura: 20,
        })
    }
    colunas.push({
      titulo: 'Faturamento (R$)',
      valor: (m) => m.faturamento,
      formato: 'moeda',
      largura: 18,
    })
    return baixarPlanilha({
      detalhe: `Painel - ${nomeLoja}`,
      periodo: periodoDoArquivo(de, ate),
      contexto: [
        `Loja: ${nomeLoja}`,
        `Período: ${fmtMes(de)} a ${fmtMes(ate)}`,
        'Razão = consumo ÷ faturamento × 1.000. vs referência = (média por dia − referência diária) ÷ referência; média por dia = consumo ÷ dias lançados. Célula vazia = sem dado (não é zero).',
      ],
      colunas,
      linhas,
    })
  }

  return (
    <DataReport
      title="Resumo mês a mês"
      subtitle={
        <Dica content={DICA_PAINEL.calor}>
          <span
            tabIndex={0}
            className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="inline-flex items-center gap-0.5" aria-hidden>
              {[0.6, 0.4, 0.2].map((o) => (
                <span
                  key={`v${o}`}
                  className="h-3 w-3 rounded-sm bg-success"
                  style={{ opacity: o }}
                />
              ))}
              <span className="h-3 w-3 rounded-sm border border-border bg-surface" />
              {[0.2, 0.4, 0.6].map((o) => (
                <span
                  key={`r${o}`}
                  className="h-3 w-3 rounded-sm bg-destructive"
                  style={{ opacity: o }}
                />
              ))}
            </span>
            <span>
              vs ref.: média por dia × referência diária (verde abaixo, vermelho acima; dentro do
              limite, sem cor)
            </span>
          </span>
        </Dica>
      }
      columns={columns}
      data={meses}
      getRowId={(m) => m.mes}
      countNoun="meses"
      pageSize={12}
      columnPinning={{ left: ['mes'] }}
      conditionalFilters={false}
      calculadora={{ contexto: `${empresaId}|${de}|${ate}` }}
      onExport={exportar}
      renderCard={(m) => (
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="font-medium text-foreground">{fmtMes(m.mes)}</span>
          {UTILIDADES.map((u) => (
            <div
              key={u}
              className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-x-2"
            >
              <span className="truncate text-xs text-muted-foreground">
                {ROTULO_CURTO[u]} ({UNIDADE[u]}
                {porDia ? '/dia' : ''})
              </span>
              <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                <span className="px-2">
                  <Consumo v={consumoDaCelula(m, u, porDia)} />
                </span>
                <CelulaDiferenca m={m} u={u} config={config} />
                {comRazao && razao(m.consumo[u], m.faturamento) !== null && (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {fmtRazao(razao(m.consumo[u], m.faturamento))} por R$ 1.000
                  </span>
                )}
              </span>
            </div>
          ))}
          <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-x-2">
            <span className="text-xs text-muted-foreground">Faturamento</span>
            <span className="px-2">
              <Faturamento v={m.faturamento} />
            </span>
          </div>
        </div>
      )}
    />
  )
}
