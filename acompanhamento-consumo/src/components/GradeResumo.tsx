import { useMemo } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { DataReport, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import {
  diasNoMes,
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
import { corDoCalor, mediaPorDia, porDiaLancado as porDiaLancadoDe, razao } from '../regras'
import type { Configuracoes, Escala, Medida, ResumoMes } from '../types'
import { Dica } from './Dica'
import { DICA_PAINEL, fmtRazao, ROTULO_CURTO, unidadeDaRazao } from './painel-comum'
import { baixarPlanilha, periodoDoArquivo, type ColunaPlanilha } from './planilha-da-aba'

// Grade de resumo do Painel — proposta A (docs/artefatos/grade-resumo-propostas.html): o
// `DataReport` do SDK, um mês por linha. O mapa de calor (R10) é um bloco pintado dentro da
// célula (o SDK não tem cor por célula), com a seta e o % em texto — a cor nunca vai sozinha.
// O % entra por CSS (`data-dif`), fora do texto da célula: a calculadora lê só o total.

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

function CelulaCalor({
  mes,
  u,
  total,
  dias,
  porDiaLancado: diaria,
  config,
}: {
  mes: string
  u: Utilidade
  total: number | null
  /** Dias com consumo lançado no mês. */
  dias: number
  /**
   * Chave **Diário**: a célula mostra a média por dia (total ÷ dias lançados). A cor continua
   * a do mapa de calor (R10: total ÷ dias do mês contra a referência diária).
   */
  porDiaLancado: boolean
  config: Configuracoes
}) {
  if (total === null) return <span className="text-muted-foreground">{TRACO}</span>
  const mostrado = diaria ? porDiaLancadoDe(total, dias) : total
  const porDia = mediaPorDia(total, mes)
  const referencia = config.referencias[u]
  const cor = corDoCalor(porDia, referencia, config.limites[u])
  const bloco = (
    <span className="relative isolate inline-flex items-center gap-2 rounded-md px-2 py-0.5 tabular-nums text-foreground">
      {cor && cor.sentido !== 'neutro' && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-0 -z-10 rounded-md',
            cor.sentido === 'acima' ? 'bg-destructive' : 'bg-success'
          )}
          style={{ opacity: cor.forca }}
        />
      )}
      {fmtNum(mostrado)}
      {cor && (
        <span
          data-dif={fmtPct(cor.diferenca)}
          className={cn(
            'inline-flex items-center gap-0.5 text-xs font-semibold after:content-[attr(data-dif)]',
            cor.sentido === 'acima' && 'text-destructive-soft-foreground',
            cor.sentido === 'abaixo' && 'text-success-soft-foreground',
            cor.sentido === 'neutro' && 'font-medium text-muted-foreground'
          )}
        >
          {cor.sentido === 'acima' && <ArrowUp aria-hidden className="h-3 w-3" />}
          {cor.sentido === 'abaixo' && <ArrowDown aria-hidden className="h-3 w-3" />}
        </span>
      )}
    </span>
  )
  if (!cor) return bloco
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
            {ROTULO_UTILIDADE[u]} · {fmtMes(mes)}
          </span>
          <span>
            Total do mês: {fmtNum(total)} {un}
          </span>
          <span>
            Média por dia: {fmtNum(porDia)} {un} ({diasNoMes(mes)} dias)
          </span>
          <span>
            Por dia lançado: {fmtNum(porDiaLancadoDe(total, dias))} {un} ({dias}{' '}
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
            accessorFn: (m) => (porDia ? porDiaLancadoDe(m.consumo[u], m.dias[u]) : m.consumo[u]),
            header: porDia ? `${UNIDADE[u]}/dia` : UNIDADE[u],
            cell: ({ row }) => (
              <CelulaCalor
                mes={row.original.mes}
                u={u}
                total={row.original.consumo[u]}
                dias={row.original.dias[u]}
                porDiaLancado={porDia}
                config={config}
              />
            ),
            meta: {
              calculadora: 'numero',
              label: porDia
                ? `${ROTULO_UTILIDADE[u]} — por dia (${UNIDADE[u]}/dia)`
                : `${ROTULO_UTILIDADE[u]} — total (${UNIDADE[u]})`,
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
          valor: (m) => mediaPorDia(m.consumo[u], m.mes),
          formato: 'numero',
        },
        {
          titulo: `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]}/dia lançado)`,
          valor: (m) => porDiaLancadoDe(m.consumo[u], m.dias[u]),
          formato: 'numero',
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
        'Razão = consumo ÷ faturamento × 1.000. Célula vazia = sem dado (não é zero).',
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
              Cor: média por dia × referência diária (verde abaixo, vermelho acima; dentro do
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
                <CelulaCalor
                  mes={m.mes}
                  u={u}
                  total={m.consumo[u]}
                  dias={m.dias[u]}
                  porDiaLancado={porDia}
                  config={config}
                />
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
