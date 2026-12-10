import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { Button, DataReport, Spinner, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import {
  fmtData,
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
import type { Configuracoes, DiaDoPainel, Escala, Medida, PorUtilidade, ResumoMes } from '../types'
import { Dica } from './Dica'
import { DICA_PAINEL, fmtRazao, ROTULO_CURTO, unidadeDaRazao } from './painel-comum'
import { baixarPlanilha, periodoDoArquivo, type ColunaPlanilha } from './planilha-da-aba'

// Grade de resumo do Painel — proposta A (docs/artefatos/grade-resumo-propostas.html): o
// `DataReport` do SDK, um mês por linha. Desde 10/12/2026 (proposta B de
// docs/artefatos/grade-calculadora-propostas.html, escolha do usuário), o consumo e a
// diferença contra a meta por dia ficam em colunas separadas, dentro do grupo da utilidade
// (dois níveis de cabeçalho): a calculadora lê os dois. A cor do mapa de calor (R10) fica no
// selo do % (o SDK não tem cor por célula), com a seta e o % em texto — a cor nunca vai sozinha.
//
// Com a chave **Diário** do cabeçalho (pedido do usuário, 10/12/2026), a grade vira um
// ACORDEÃO: cada mês do período é uma linha (média por dia) que abre os dias lançados dele
// (consumo do dia, e a diferença do dia contra a mesma meta por dia). É a árvore como o
// SDK documenta para o `DataReport` (linhas de mês e de dia na mesma lista, sem ordenação,
// `getRowId` + `animateRows`, `linhaNoIntervalo` na calculadora) — o mesmo jeito da
// `TabelaEmArvore` do dashboard-preco. Desempenho: os dias vêm de uma consulta só para o
// período (`painel-dias`, buscada só em Diário), e a grade só monta as linhas dos meses
// ABERTOS. Em **Mensal**, nada muda: um mês por linha.

interface Props {
  meses: ResumoMes[]
  /** A chave do cabeçalho do módulo: em Consumo, sem as colunas de razão. */
  medida: Medida
  /** Em Diário, a coluna do consumo mostra a média por dia, e cada mês abre os dias. */
  escala: Escala
  config: Configuracoes
  empresaId: number
  nomeLoja: string
  de: string
  ate: string
  /** Os dias do período (só em Diário); `undefined` enquanto carrega ou se falhou. */
  dias: DiaDoPainel[] | undefined
  carregandoDias: boolean
  erroDias: boolean
  onTentarDiasDeNovo: () => void
}

type LinhaGrade =
  | { tipo: 'mes'; id: string; m: ResumoMes; aberto: boolean; nDias: number }
  | { tipo: 'dia'; id: string; data: string; consumo: PorUtilidade }

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** `2026-03-04` → `qua, 04/03`. */
function fmtDiaDaSemana(data: string): string {
  const d = new Date(`${data}T12:00:00`)
  return `${SEMANA[d.getDay()]}, ${data.slice(8, 10)}/${data.slice(5, 7)}`
}

/** Média por dia (÷ dias lançados) contra a meta por dia (R10); `null` sem dado. */
function diferencaDoMes(m: ResumoMes, u: Utilidade, config: Configuracoes) {
  return corDoCalor(
    porDiaLancadoDe(m.consumo[u], m.dias[u]),
    config.referencias[u],
    config.limites[u]
  )
}

/** O consumo de um dia contra a mesma meta por dia (R10). */
function diferencaDoDia(v: number | null, u: Utilidade, config: Configuracoes) {
  return corDoCalor(v, config.referencias[u], config.limites[u])
}

const diferencaDaLinha = (l: LinhaGrade, u: Utilidade, config: Configuracoes) =>
  l.tipo === 'mes' ? diferencaDoMes(l.m, u, config) : diferencaDoDia(l.consumo[u], u, config)

/** O consumo da célula: o total do mês, ou a média por dia na chave **Diário**. */
function consumoDaCelula(m: ResumoMes, u: Utilidade, porDia: boolean): number | null {
  return porDia ? porDiaLancadoDe(m.consumo[u], m.dias[u]) : m.consumo[u]
}

const consumoDaLinha = (l: LinhaGrade, u: Utilidade, porDia: boolean) =>
  l.tipo === 'mes' ? consumoDaCelula(l.m, u, porDia) : l.consumo[u]

function Consumo({ v }: { v: number | null }) {
  return v === null ? (
    <span className="text-muted-foreground">{TRACO}</span>
  ) : (
    <span className="tabular-nums">{fmtNum(v)}</span>
  )
}

/**
 * A diferença contra a meta por dia (R10), numa coluna própria — proposta B
 * (docs/artefatos/grade-calculadora-propostas.html): a cor fica no selo do %, e o % é o
 * texto da célula, que a calculadora lê (`meta.calculadora: 'percentual'`, valor em fração).
 */
function SeloDiferenca({
  cor,
  dica,
}: {
  cor: NonNullable<ReturnType<typeof corDoCalor>>
  dica: ReactNode
}) {
  return (
    <Dica content={dica}>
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
    </Dica>
  )
}

function situacao(cor: NonNullable<ReturnType<typeof corDoCalor>>, limite: number) {
  return cor.sentido === 'neutro'
    ? `dentro da tolerância de ${limite}%`
    : cor.sentido === 'acima'
      ? 'acima da meta'
      : 'abaixo da meta'
}

function CelulaDiferenca({ l, u, config }: { l: LinhaGrade; u: Utilidade; config: Configuracoes }) {
  const cor = diferencaDaLinha(l, u, config)
  if (!cor) return <span className="text-muted-foreground">{TRACO}</span>
  const un = UNIDADE[u]
  const meta = config.referencias[u]
  if (l.tipo === 'dia')
    return (
      <SeloDiferenca
        cor={cor}
        dica={
          <span className="flex flex-col gap-0.5 tabular-nums">
            <span className="font-medium">
              {ROTULO_UTILIDADE[u]} · {fmtDiaDaSemana(l.data)}/{l.data.slice(0, 4)}
            </span>
            <span>
              Consumo do dia: {fmtNum(l.consumo[u])} {un}
            </span>
            <span>
              Meta por dia: {fmtNum(meta)} {un}/dia
            </span>
            <span>
              Diferença: {fmtPct(cor.diferenca)} ({situacao(cor, config.limites[u])})
            </span>
          </span>
        }
      />
    )
  const { m } = l
  const total = m.consumo[u]
  const dias = m.dias[u]
  return (
    <SeloDiferenca
      cor={cor}
      dica={
        <span className="flex flex-col gap-0.5 tabular-nums">
          <span className="font-medium">
            {ROTULO_UTILIDADE[u]} · {fmtMes(m.mes)}
          </span>
          <span>
            Total do mês: {fmtNum(total)} {un}
          </span>
          <span>
            Média por dia: {fmtNum(porDiaLancadoDe(total, dias))} {un} ({dias}{' '}
            {dias === 1 ? 'dia lançado' : 'dias lançados'})
          </span>
          <span>
            Meta por dia: {fmtNum(meta)} {un}/dia
          </span>
          <span>
            Diferença: {fmtPct(cor.diferenca)} ({situacao(cor, config.limites[u])})
          </span>
        </span>
      }
    />
  )
}

function Faturamento({ v }: { v: number | null }) {
  if (v !== null) return <span className="tabular-nums">{fmtMoeda(v)}</span>
  return (
    <Dica content={DICA_PAINEL.faturamentoAusente}>
      <span
        tabIndex={0}
        className="rounded-sm text-sm text-warning-soft-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        não veio
      </span>
    </Dica>
  )
}

const maiorDias = (m: ResumoMes) => Math.max(...UTILIDADES.map((u) => m.dias[u]))

export function GradeResumo({
  meses,
  medida,
  escala,
  config,
  empresaId,
  nomeLoja,
  de,
  ate,
  dias,
  carregandoDias,
  erroDias,
  onTentarDiasDeNovo,
}: Props) {
  const porDia = escala === 'diario'
  // Em Diário, os meses viram um acordeão (abrem os dias); em Mensal, um mês por linha.
  const arvore = porDia
  // Chave do cabeçalho em Consumo: a grade fica só com o consumo (a coluna Razão e a razão
  // nos cartões do celular saem). Em Faturamento, as duas: o mapa de calor é do consumo.
  const comRazao = medida === 'razao'
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(() => new Set())

  // Os dias de cada mês (`AAAA-MM` → dias), uma vez por resposta.
  const diasPorMes = useMemo(() => {
    const mapa = new Map<string, DiaDoPainel[]>()
    for (const d of dias ?? []) {
      const mes = d.data.slice(0, 7)
      const lista = mapa.get(mes)
      if (lista) lista.push(d)
      else mapa.set(mes, [d])
    }
    return mapa
  }, [dias])

  const alternar = useCallback(
    (mes: string) =>
      setAbertos((a) => {
        const n = new Set(a)
        if (n.has(mes)) n.delete(mes)
        else n.add(mes)
        return n
      }),
    []
  )
  const mesesComDias = useMemo(() => meses.filter((m) => maiorDias(m) > 0), [meses])
  const tudoAberto = mesesComDias.length > 0 && mesesComDias.every((m) => abertos.has(m.mes))

  // Só as linhas dos meses ABERTOS entram na grade (desempenho: 12 linhas fechadas).
  const linhas = useMemo<LinhaGrade[]>(() => {
    const out: LinhaGrade[] = []
    for (const m of meses) {
      const aberto = arvore && abertos.has(m.mes) && dias !== undefined
      out.push({ tipo: 'mes', id: m.mes, m, aberto, nDias: maiorDias(m) })
      if (aberto)
        for (const d of diasPorMes.get(m.mes) ?? [])
          out.push({ tipo: 'dia', id: d.data, data: d.data, consumo: d.consumo })
    }
    return out
  }, [meses, arvore, abertos, dias, diasPorMes])

  const columns = useMemo<ColumnDef<LinhaGrade, unknown>[]>(() => {
    const cols: ColumnDef<LinhaGrade, unknown>[] = [
      {
        id: 'mes',
        accessorFn: (l) => (l.tipo === 'mes' ? fmtMes(l.m.mes) : fmtData(l.data)),
        header: arvore ? 'Mês / dia' : 'Mês',
        size: arvore ? 190 : 96,
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'dia')
            return (
              <span className="whitespace-nowrap pl-7 text-sm text-muted-foreground">
                {fmtDiaDaSemana(l.data)}
              </span>
            )
          if (!arvore) return <span className="font-medium">{fmtMes(l.m.mes)}</span>
          const podeAbrir = l.nDias > 0 && !erroDias
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              {podeAbrir ? (
                <button
                  type="button"
                  // No toque, 36 px de botão e 44 px de área de toque (delivery-checklists §H).
                  className="relative -my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:h-9 [@media(hover:none)]:w-9 [@media(hover:none)]:before:absolute [@media(hover:none)]:before:-inset-1 [@media(hover:none)]:before:content-['']"
                  aria-expanded={l.aberto}
                  aria-label={`${l.aberto ? 'Fechar' : 'Abrir'} os dias de ${fmtMes(l.m.mes)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    alternar(l.m.mes)
                  }}
                >
                  {carregandoDias && abertos.has(l.m.mes) ? (
                    <Spinner className="h-4 w-4" />
                  ) : (
                    <ChevronRight
                      className={cn(
                        'h-4 w-4 transition-transform duration-fast ease-default',
                        l.aberto && 'rotate-90'
                      )}
                    />
                  )}
                </button>
              ) : (
                <span className="w-6 shrink-0" aria-hidden />
              )}
              <span className="whitespace-nowrap font-semibold text-foreground">
                {fmtMes(l.m.mes)}
              </span>
              <span className="shrink-0 whitespace-nowrap text-xs font-normal text-muted-foreground">
                {l.nDias === 1 ? '1 dia' : `${l.nDias} dias`}
              </span>
            </span>
          )
        },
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
            accessorFn: (l) => consumoDaLinha(l, u, porDia),
            header: porDia ? `${UNIDADE[u]}/dia` : UNIDADE[u],
            cell: ({ row }) => <Consumo v={consumoDaLinha(row.original, u, porDia)} />,
            meta: {
              calculadora: 'numero',
              label: porDia
                ? `${ROTULO_UTILIDADE[u]} — por dia (${UNIDADE[u]}/dia)`
                : `${ROTULO_UTILIDADE[u]} — total (${UNIDADE[u]})`,
            },
          },
          {
            id: `${u}-ref`,
            accessorFn: (l) => diferencaDaLinha(l, u, config)?.diferenca ?? null,
            header: 'vs meta',
            cell: ({ row }) => <CelulaDiferenca l={row.original} u={u} config={config} />,
            meta: {
              calculadora: 'percentual',
              label: `${ROTULO_UTILIDADE[u]} — diferença contra a meta por dia`,
            },
          },
          ...(comRazao
            ? [
                {
                  id: `${u}-razao`,
                  accessorFn: (l) =>
                    l.tipo === 'mes' ? razao(l.m.consumo[u], l.m.faturamento) : null,
                  header: 'Razão',
                  // O faturamento é do mês: o dia não tem razão própria.
                  cell: ({ row }) =>
                    row.original.tipo === 'mes' ? (
                      <span className="tabular-nums">
                        {fmtRazao(razao(row.original.m.consumo[u], row.original.m.faturamento))}
                      </span>
                    ) : null,
                  meta: {
                    calculadora: 'numero',
                    label: `${ROTULO_UTILIDADE[u]} — ${unidadeDaRazao(u)}`,
                  },
                } satisfies ColumnDef<LinhaGrade, unknown>,
              ]
            : []),
        ],
      })
    }
    cols.push({
      id: 'faturamento',
      accessorFn: (l) => (l.tipo === 'mes' ? l.m.faturamento : null),
      header: 'Faturamento (R$)',
      cell: ({ row }) =>
        row.original.tipo === 'mes' ? <Faturamento v={row.original.m.faturamento} /> : null,
      meta: { calculadora: 'moeda', label: 'Faturamento (R$)' },
    })
    return cols
  }, [config, comRazao, porDia, arvore, erroDias, carregandoDias, abertos, alternar])

  const exportar = () => {
    // Em Diário, o Excel leva todos os meses com TODOS os dias deles (abertos ou não).
    type LinhaExcel = { mes: ResumoMes | null; dia: DiaDoPainel | null }
    const linhasExcel: LinhaExcel[] = []
    for (const m of meses) {
      linhasExcel.push({ mes: m, dia: null })
      if (arvore)
        for (const d of diasPorMes.get(m.mes) ?? []) linhasExcel.push({ mes: null, dia: d })
    }
    const colunas: ColunaPlanilha<LinhaExcel>[] = [
      {
        titulo: arvore ? 'Mês / dia' : 'Mês',
        valor: (l) => (l.mes ? fmtMes(l.mes.mes) : fmtData(l.dia?.data)),
        largura: 12,
      },
    ]
    for (const u of UTILIDADES) {
      colunas.push(
        {
          titulo: arvore
            ? `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]}; no dia, o consumo do dia)`
            : `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]})`,
          valor: (l) => (l.mes ? l.mes.consumo[u] : (l.dia?.consumo[u] ?? null)),
          formato: 'numero',
          largura: arvore ? 22 : undefined,
        },
        {
          titulo: `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]}/dia)`,
          valor: (l) => (l.mes ? porDiaLancadoDe(l.mes.consumo[u], l.mes.dias[u]) : null),
          formato: 'numero',
        },
        {
          titulo: `${ROTULO_UTILIDADE[u]} (vs meta)`,
          valor: (l) =>
            (l.mes
              ? diferencaDoMes(l.mes, u, config)
              : diferencaDoDia(l.dia?.consumo[u] ?? null, u, config)
            )?.diferenca ?? null,
          formato: 'pct',
          largura: 18,
        }
      )
      if (comRazao)
        colunas.push({
          titulo: `${ROTULO_UTILIDADE[u]} (${unidadeDaRazao(u)})`,
          valor: (l) => (l.mes ? razao(l.mes.consumo[u], l.mes.faturamento) : null),
          formato: 'numero4',
          largura: 20,
        })
    }
    colunas.push({
      titulo: 'Faturamento (R$)',
      valor: (l) => l.mes?.faturamento ?? null,
      formato: 'moeda',
      largura: 18,
    })
    return baixarPlanilha({
      detalhe: `Painel - ${nomeLoja}`,
      periodo: periodoDoArquivo(de, ate),
      contexto: [
        `Loja: ${nomeLoja}`,
        `Período: ${fmtMes(de)} a ${fmtMes(ate)}`,
        'Razão = consumo ÷ faturamento × 1.000. vs meta = (média por dia − meta por dia) ÷ meta; média por dia = consumo ÷ dias lançados. Célula vazia = sem dado (não é zero).',
        ...(arvore
          ? [
              'Diário: cada mês vem seguido dos dias lançados; no dia, o consumo é o do dia e o vs meta compara o consumo do dia com a meta por dia.',
            ]
          : []),
      ],
      colunas,
      linhas: linhasExcel,
    })
  }

  return (
    <DataReport<LinhaGrade>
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
              vs meta: média por dia × meta por dia (verde abaixo, vermelho acima; dentro da
              tolerância, sem cor)
              {arvore && ' · abra o mês para ver os dias'}
            </span>
          </span>
        </Dica>
      }
      columns={columns}
      data={linhas}
      getRowId={(l) => l.id}
      countNoun={arvore ? 'linhas' : 'meses'}
      pageSize={arvore ? 500 : 12}
      enableSorting={!arvore}
      animateRows={arvore}
      zebra={!arvore}
      rowClassName={(l) =>
        arvore && l.tipo === 'mes'
          ? cn('[&>td]:!bg-muted', l.nDias > 0 && !erroDias && 'cursor-pointer')
          : undefined
      }
      onRowClick={
        arvore
          ? (l) => {
              if (l.tipo === 'mes' && l.nDias > 0 && !erroDias) alternar(l.m.mes)
            }
          : undefined
      }
      columnPinning={{ left: ['mes'] }}
      conditionalFilters={false}
      calculadora={{
        contexto: `${empresaId}|${de}|${ate}|${escala}`,
        // Mês aberto: os dias estão na tela e entram por si (senão a média sairia junto).
        linhaNoIntervalo: (l) => l.tipo === 'dia' || !l.aberto,
      }}
      actions={
        arvore ? (
          erroDias ? (
            <Button
              variant="ghost"
              className="h-9 shrink-0 gap-1.5 px-3 text-warning-soft-foreground [@media(hover:none)]:h-11"
              onClick={onTentarDiasDeNovo}
            >
              Os dias não carregaram · Tentar de novo
            </Button>
          ) : (
            <Button
              variant="ghost"
              className="h-9 shrink-0 gap-1.5 px-3 [@media(hover:none)]:h-11"
              disabled={mesesComDias.length === 0}
              onClick={() =>
                setAbertos(tudoAberto ? new Set() : new Set(mesesComDias.map((m) => m.mes)))
              }
            >
              {tudoAberto ? (
                <ChevronsDownUp className="h-4 w-4" aria-hidden />
              ) : (
                <ChevronsUpDown className="h-4 w-4" aria-hidden />
              )}
              {tudoAberto ? 'Fechar todos' : 'Abrir todos'}
            </Button>
          )
        ) : undefined
      }
      onExport={exportar}
      renderCard={(l) => {
        if (l.tipo === 'dia')
          return (
            <div className="flex min-w-0 flex-col gap-1 pl-3">
              <span className="text-sm text-muted-foreground">{fmtDiaDaSemana(l.data)}</span>
              {UTILIDADES.map((u) => (
                <div
                  key={u}
                  className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-x-2"
                >
                  <span className="truncate text-xs text-muted-foreground">
                    {ROTULO_CURTO[u]} ({UNIDADE[u]})
                  </span>
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                    <span className="px-2">
                      <Consumo v={l.consumo[u]} />
                    </span>
                    <CelulaDiferenca l={l} u={u} config={config} />
                  </span>
                </div>
              ))}
            </div>
          )
        const { m } = l
        return (
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              {arvore && l.nDias > 0 && !erroDias && (
                <ChevronRight
                  aria-hidden
                  className={cn(
                    'h-4 w-4 text-muted-foreground transition-transform duration-fast ease-default',
                    l.aberto && 'rotate-90'
                  )}
                />
              )}
              {fmtMes(m.mes)}
              {arvore && (
                <span className="text-xs font-normal text-muted-foreground">
                  {l.nDias === 1 ? '1 dia' : `${l.nDias} dias`}
                </span>
              )}
            </span>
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
                  <CelulaDiferenca l={l} u={u} config={config} />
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
        )
      }}
    />
  )
}
