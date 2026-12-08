import { useMemo, type ComponentType, type ReactNode } from 'react'
import { ArrowDownRight, Gauge, Receipt, TrendingDown } from 'lucide-react'
import { Badge, DataReport, SegmentedControl, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import {
  anoAnterior,
  fmtMes,
  fmtMoeda,
  fmtNum,
  fmtPct,
  mesesDoPeriodo,
  ROTULO_UTILIDADE,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { baixarPlanilha } from '../planilha-tabela'
import { tarifa, variacaoDosDesvios, type LinhaDesvio } from '../regras'
import type { Consulta, FaturaComPagamento } from '../types'
import { Dica } from './Dica'

/** Uma linha dos Desvios: um mês de referência contra o mesmo mês do ano anterior (R21). */
interface LinhaDesvioTela {
  mes: string
  mesAnterior: string
  consumoAnterior: number | null
  consumoAtual: number | null
  /** anterior − atual (positiva = redução). */
  difConsumo: number | null
  valorAnterior: number | null
  valorAtual: number | null
  difValor: number | null
  tarifaAnterior: number | null
  tarifaAtual: number | null
}

interface Props {
  consulta: Consulta
  faturas: FaturaComPagamento[]
  loading: boolean
  utilidade: Utilidade
  onUtilidadeChange: (u: Utilidade) => void
  /** O seletor Contas × Desvios (vai na barra da tabela). */
  seletorVisao: ReactNode
  /** Botões da aba (Enviar faturas, Nova conta). */
  acoes?: ReactNode
  emptyState?: ReactNode
}

const soma = (v: (number | null)[]): number | null => {
  const ok = v.filter((x): x is number => x !== null)
  return ok.length === 0 ? null : ok.reduce((a, b) => a + b, 0)
}

/** Soma das faturas da utilidade com aquele mês de referência (`null` = nenhuma fatura). */
function somaDoMes(
  faturas: FaturaComPagamento[],
  u: Utilidade,
  mes: string
): { consumo: number | null; valor: number | null } {
  const doMes = faturas.filter((f) => f.utilidade === u && f.mesReferencia === mes)
  if (doMes.length === 0) return { consumo: null, valor: null }
  return { consumo: soma(doMes.map((f) => f.consumo)), valor: soma(doMes.map((f) => f.valor)) }
}

function montarDesvios(
  faturas: FaturaComPagamento[],
  u: Utilidade,
  de: string,
  ate: string
): LinhaDesvioTela[] {
  return mesesDoPeriodo(de, ate).map((mes) => {
    const mesAnterior = anoAnterior(mes)
    const atual = somaDoMes(faturas, u, mes)
    const ant = somaDoMes(faturas, u, mesAnterior)
    const dif = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b)
    return {
      mes,
      mesAnterior,
      consumoAnterior: ant.consumo,
      consumoAtual: atual.consumo,
      difConsumo: dif(ant.consumo, atual.consumo),
      valorAnterior: ant.valor,
      valorAtual: atual.valor,
      difValor: dif(ant.valor, atual.valor),
      tarifaAnterior: tarifa(ant.valor, ant.consumo),
      tarifaAtual: tarifa(atual.valor, atual.consumo),
    }
  })
}

/** Tarifa média = valor total ÷ consumo total, só dos meses com os dois (D14). */
function tarifaMedia(linhas: LinhaDesvioTela[], lado: 'anterior' | 'atual'): number | null {
  const pares = linhas
    .map((l) =>
      lado === 'anterior'
        ? { c: l.consumoAnterior, v: l.valorAnterior }
        : { c: l.consumoAtual, v: l.valorAtual }
    )
    .filter((p) => p.c !== null && p.v !== null)
  if (pares.length === 0) return null
  return tarifa(
    pares.reduce((s, p) => s + (p.v ?? 0), 0),
    pares.reduce((s, p) => s + (p.c ?? 0), 0)
  )
}

function paraRegra(linhas: LinhaDesvioTela[], campo: 'consumo' | 'valor'): LinhaDesvio[] {
  return linhas.map((l) => ({
    mes: l.mes,
    anterior: campo === 'consumo' ? l.consumoAnterior : l.valorAnterior,
    atual: campo === 'consumo' ? l.consumoAtual : l.valorAtual,
    diferenca: campo === 'consumo' ? l.difConsumo : l.difValor,
  }))
}

/** Diferença com cor: positiva (redução) em verde, negativa (aumento) em vermelho. */
function Diferenca({ v, children }: { v: number | null; children: ReactNode }) {
  return (
    <span
      className={cn(
        'tabular-nums',
        v !== null && v > 0 && 'font-medium text-success',
        v !== null && v < 0 && 'font-medium text-destructive'
      )}
    >
      {children}
    </span>
  )
}

const semConta = (
  <Badge variant="warning" className="whitespace-nowrap">
    Sem conta
  </Badge>
)

/**
 * Visão Desvios da aba Valores de conta (R21): para a utilidade escolhida, cada mês de
 * referência do período contra o mesmo mês do ano anterior, em consumo e em valor. Variação =
 * soma das diferenças ÷ soma do ano anterior (D13); tarifa média = valor total ÷ consumo total
 * (D14).
 */
export function TabelaDesvios({
  consulta,
  faturas,
  loading,
  utilidade,
  onUtilidadeChange,
  seletorVisao,
  acoes,
  emptyState,
}: Props) {
  const u = utilidade
  const un = UNIDADE[u]
  const linhas = useMemo(
    () => montarDesvios(faturas, u, consulta.de, consulta.ate),
    [faturas, u, consulta.de, consulta.ate]
  )
  const varConsumo = variacaoDosDesvios(paraRegra(linhas, 'consumo'))
  const varValor = variacaoDosDesvios(paraRegra(linhas, 'valor'))
  const tarAnt = tarifaMedia(linhas, 'anterior')
  const tarAtual = tarifaMedia(linhas, 'atual')

  const colunas = useMemo<ColumnDef<LinhaDesvioTela, unknown>[]>(
    () => [
      {
        id: 'mes',
        accessorKey: 'mes',
        header: 'Mês de referência',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <span className="whitespace-nowrap">
            <span className="font-medium text-foreground">{fmtMes(row.original.mes)}</span>
            <span className="text-muted-foreground"> × {fmtMes(row.original.mesAnterior)}</span>
          </span>
        ),
      },
      {
        id: 'consumoAnterior',
        accessorFn: (l) => l.consumoAnterior,
        header: `Consumo ano anterior (${un})`,
        meta: { calculadora: 'numero' },
        cell: ({ row }) => (
          <span className="tabular-nums">{fmtNum(row.original.consumoAnterior)}</span>
        ),
      },
      {
        id: 'consumoAtual',
        accessorFn: (l) => l.consumoAtual,
        header: `Consumo atual (${un})`,
        meta: { mobile: 'primary', calculadora: 'numero' },
        cell: ({ row }) =>
          row.original.consumoAtual === null ? (
            semConta
          ) : (
            <span className="tabular-nums">{fmtNum(row.original.consumoAtual)}</span>
          ),
      },
      {
        id: 'difConsumo',
        accessorFn: (l) => l.difConsumo,
        header: `Diferença (${un})`,
        meta: { mobile: 'primary', calculadora: 'numero' },
        cell: ({ row }) => (
          <Diferenca v={row.original.difConsumo}>{fmtNum(row.original.difConsumo)}</Diferenca>
        ),
      },
      {
        id: 'valorAnterior',
        accessorFn: (l) => l.valorAnterior,
        header: 'Valor ano anterior',
        meta: { calculadora: 'moeda' },
        cell: ({ row }) => (
          <span className="tabular-nums">{fmtMoeda(row.original.valorAnterior)}</span>
        ),
      },
      {
        id: 'tarifaAnterior',
        accessorFn: (l) => l.tarifaAnterior,
        header: `Tarifa ano anterior (R$/${un})`,
        meta: { calculadora: 'numero' },
        cell: ({ row }) => (
          <span className="tabular-nums">{fmtNum(row.original.tarifaAnterior, 4)}</span>
        ),
      },
      {
        id: 'valorAtual',
        accessorFn: (l) => l.valorAtual,
        header: 'Valor atual',
        meta: { calculadora: 'moeda' },
        cell: ({ row }) =>
          row.original.valorAtual === null ? (
            semConta
          ) : (
            <span className="tabular-nums">{fmtMoeda(row.original.valorAtual)}</span>
          ),
      },
      {
        id: 'tarifaAtual',
        accessorFn: (l) => l.tarifaAtual,
        header: `Tarifa atual (R$/${un})`,
        meta: { calculadora: 'numero' },
        cell: ({ row }) => (
          <span className="tabular-nums">{fmtNum(row.original.tarifaAtual, 4)}</span>
        ),
      },
      {
        id: 'difValor',
        accessorFn: (l) => l.difValor,
        header: 'Diferença (R$)',
        meta: { calculadora: 'moeda' },
        cell: ({ row }) => (
          <Diferenca v={row.original.difValor}>{fmtMoeda(row.original.difValor)}</Diferenca>
        ),
      },
    ],
    [un]
  )

  const exportar = (visiveis: LinhaDesvioTela[]) =>
    baixarPlanilha({
      aba: `Desvios ${ROTULO_UTILIDADE[u]}`,
      detalhe: `Desvios de ${ROTULO_UTILIDADE[u].toLowerCase()} - ${consulta.nomeLoja}`,
      periodo: `${consulta.de} a ${consulta.ate}`,
      titulo: `Desvios de ${ROTULO_UTILIDADE[u].toLowerCase()} · ${consulta.nomeLoja} · ${fmtMes(consulta.de)} a ${fmtMes(consulta.ate)}`,
      contexto: [
        'cada mês de referência contra o mesmo mês do ano anterior; diferença = anterior − atual (positiva = redução)',
        `variação do consumo ${fmtPct(varConsumo)}`,
        `variação do valor ${fmtPct(varValor)}`,
        `tarifa média ${fmtNum(tarAnt, 4)} → ${fmtNum(tarAtual, 4)} R$/${un}`,
      ],
      colunas: [
        { titulo: 'Mês de referência', largura: 14, valor: (l) => fmtMes(l.mes) },
        { titulo: 'Mês do ano anterior', largura: 14, valor: (l) => fmtMes(l.mesAnterior) },
        { titulo: `Consumo ano anterior (${un})`, tipo: 'numero', valor: (l) => l.consumoAnterior },
        { titulo: `Consumo atual (${un})`, tipo: 'numero', valor: (l) => l.consumoAtual },
        { titulo: `Diferença (${un})`, tipo: 'numero', valor: (l) => l.difConsumo },
        { titulo: 'Valor ano anterior', tipo: 'moeda', valor: (l) => l.valorAnterior },
        {
          titulo: `Tarifa ano anterior (R$/${un})`,
          tipo: 'numero4',
          valor: (l) => l.tarifaAnterior,
        },
        { titulo: 'Valor atual', tipo: 'moeda', valor: (l) => l.valorAtual },
        { titulo: `Tarifa atual (R$/${un})`, tipo: 'numero4', valor: (l) => l.tarifaAtual },
        { titulo: 'Diferença (R$)', tipo: 'moeda', valor: (l) => l.difValor },
      ],
      linhas: visiveis,
    })

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="@container shrink-0 rounded-xl border border-border bg-surface p-1.5 shadow-sm">
        <div className="grid grid-cols-2 gap-1 @2xl:grid-cols-4">
          <Indicador
            icone={TrendingDown}
            tom={tomVariacao(varConsumo)}
            valor={fmtPct(varConsumo)}
            rotulo="variação do consumo"
            dica="Soma das diferenças (ano anterior − atual) ÷ soma do consumo do ano anterior, só nos meses que têm conta nos dois anos. Positiva = a loja consumiu menos."
            carregando={loading}
          />
          <Indicador
            icone={ArrowDownRight}
            tom={tomVariacao(varValor)}
            valor={fmtPct(varValor)}
            rotulo="variação do valor"
            dica="Soma das diferenças de valor (ano anterior − atual) ÷ soma do valor do ano anterior, nos meses com conta nos dois anos. Positiva = a loja pagou menos."
            carregando={loading}
          />
          <Indicador
            icone={Receipt}
            tom="neutro"
            valor={tarAnt === null ? '—' : `R$ ${fmtNum(tarAnt, 4)}`}
            rotulo={`tarifa média ano anterior (R$/${un})`}
            dica="Valor total ÷ consumo total do ano anterior, nos meses com conta."
            carregando={loading}
          />
          <Indicador
            icone={Gauge}
            tom="info"
            valor={tarAtual === null ? '—' : `R$ ${fmtNum(tarAtual, 4)}`}
            rotulo={`tarifa média atual (R$/${un})`}
            dica="Valor total ÷ consumo total do período, nos meses com conta."
            carregando={loading}
          />
        </div>
      </div>
      <div
        className="flex min-h-0 flex-1 flex-col"
        data-tour="acompanhamento-consumo-valores-tabela"
      >
        <DataReport
          fillHeight
          loading={loading}
          columns={colunas}
          data={linhas}
          getRowId={(l) => l.mes}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              {seletorVisao}
              <SegmentedControl
                value={u}
                onChange={onUtilidadeChange}
                ariaLabel="Utilidade"
                options={UTILIDADES.map((x) => ({ value: x, label: ROTULO_UTILIDADE[x] }))}
              />
            </div>
          }
          actions={acoes}
          countNoun="meses"
          pageSize={50}
          onExport={exportar}
          calculadora={{ contexto: `${consulta.empresaId}|${consulta.de}|${consulta.ate}|${u}` }}
          emptyState={emptyState}
        />
      </div>
    </div>
  )
}

type Tom = 'neutro' | 'success' | 'destructive' | 'info'

function tomVariacao(v: number | null): Tom {
  if (v === null || v === 0) return 'neutro'
  return v > 0 ? 'success' : 'destructive'
}

const COR: Record<Tom, { caixa: string; texto: string }> = {
  neutro: { caixa: 'bg-muted text-muted-foreground', texto: 'text-foreground' },
  success: { caixa: 'bg-success/10 text-success', texto: 'text-success' },
  destructive: { caixa: 'bg-destructive/10 text-destructive', texto: 'text-destructive' },
  info: { caixa: 'bg-info/10 text-info', texto: 'text-info' },
}

function Indicador({
  icone: Icone,
  tom,
  valor,
  rotulo,
  dica,
  carregando,
}: {
  icone: ComponentType<{ className?: string }>
  tom: Tom
  valor: string
  rotulo: string
  dica: string
  carregando: boolean
}) {
  return (
    <Dica content={dica}>
      <div
        tabIndex={0}
        className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
            COR[tom].caixa
          )}
          aria-hidden
        >
          <Icone className="h-4 w-4" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              'text-base font-semibold tabular-nums transition-opacity duration-fast',
              COR[tom].texto,
              carregando && 'opacity-40'
            )}
          >
            {carregando ? '…' : valor}
          </span>
          <span className="truncate text-xs text-muted-foreground">{rotulo}</span>
        </span>
      </div>
    </Dica>
  )
}
