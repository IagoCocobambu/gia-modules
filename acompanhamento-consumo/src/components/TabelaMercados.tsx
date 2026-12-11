import { useMemo } from 'react'
import { Gauge, Receipt, Zap } from 'lucide-react'
import { DataReport, type ColumnDef } from '@gia-cb/ui'
import { fmtMes, fmtMoeda, fmtNum } from '../helpers'
import { baixarPlanilha } from '../planilha-tabela'
import { contaTemEnergia, tarifa } from '../regras'
import type { Consulta, ContaMes } from '../types'
import { useTamanho } from '../hooks/use-tamanho'
import { Indicador } from './Indicador'

// Visão Mercados da aba Valores de conta (proposta A com a visão Mercados no desenho da D —
// docs/artefatos/detalhamentos-propostas.html, escolha de 11/12/2026): a energia da
// concessionária e a do mercado livre em duas tabelas lado a lado, uma linha por conta, como o
// "Detalhamento de Consumo – Mercado Livre vs concessionária" do GIA antigo.
//
// Diferenças combinadas com o legado (CHANGELOG 0.1.0):
// - o legado mostra nas duas tabelas o consumo TOTAL da fatura (conc. + ML) e divide o valor de
//   cada mercado por ele; aqui cada mercado tem o próprio consumo, e a tarifa é o valor dele ÷ o
//   consumo dele (R19, a mesma conta da visão Contas);
// - a tarifa média é valor total ÷ consumo total (D14), não a média das tarifas de cada mês;
// - o total sai da tabela e vai para os cards (padrão 3).
// Como no legado, as linhas são as contas pagas no período, identificadas pelo mês de
// referência da fatura de energia.

type Lado = 'conc' | 'ml'

interface LinhaMercado {
  id: string
  /** Mês de referência da fatura de energia (sem fatura: o mês de pagamento). */
  mesRef: string
  mesPagamento: string
  consumo: number | null
  valor: number | null
  tarifa: number | null
}

interface Props {
  consulta: Consulta
  contas: ContaMes[]
  loading: boolean
}

const ROTULO: Record<Lado, string> = { conc: 'Energia concessionária', ml: 'Energia mercado livre' }
/** Título curto da tabela: com o nome inteiro, a barra da tabela quebra em duas linhas. */
const TITULO: Record<Lado, string> = { conc: 'Concessionária', ml: 'Mercado livre' }
const CURTO: Record<Lado, string> = { conc: 'concessionária', ml: 'mercado livre' }

/** As contas com energia, uma linha por conta, na ordem do mês de referência. */
function montarLinhas(contas: ContaMes[], lado: Lado): LinhaMercado[] {
  return contas
    .filter(contaTemEnergia)
    .map((c) => {
      const consumo = lado === 'conc' ? c.consumos.energia : c.consumoEnergiaML
      const valor = lado === 'conc' ? c.valores.energia : c.valorEnergiaML
      return {
        id: String(c.id),
        mesRef: c.faturas.find((f) => f.utilidade === 'energia')?.mesReferencia ?? c.mes,
        mesPagamento: c.mes,
        consumo,
        valor,
        tarifa: tarifa(valor, consumo),
      }
    })
    .sort(
      (a, b) => a.mesRef.localeCompare(b.mesRef) || a.mesPagamento.localeCompare(b.mesPagamento)
    )
}

function somaDe(linhas: LinhaMercado[], campo: 'consumo' | 'valor'): number | null {
  const v = linhas.map((l) => l[campo]).filter((x): x is number => x !== null)
  return v.length === 0 ? null : v.reduce((a, b) => a + b, 0)
}

/** Valor total ÷ consumo total, só das contas com os dois (D14). */
function tarifaMedia(linhas: LinhaMercado[]): number | null {
  const pares = linhas.filter((l) => l.consumo !== null && l.valor !== null)
  if (pares.length === 0) return null
  return tarifa(somaDe(pares, 'valor'), somaDe(pares, 'consumo'))
}

const COLUNAS: ColumnDef<LinhaMercado, unknown>[] = [
  {
    id: 'mesRef',
    accessorKey: 'mesRef',
    // Só o mês de referência, como no legado (o de pagamento vai no Excel): com "pago em" ao
    // lado, a tabela não cabia na metade da tela.
    header: 'Referência',
    meta: { mobile: 'primary', calculadora: false, label: 'Mês de referência' },
    cell: ({ row }) => (
      <span className="whitespace-nowrap font-medium text-foreground">
        {fmtMes(row.original.mesRef)}
      </span>
    ),
  },
  {
    id: 'consumo',
    accessorFn: (l) => l.consumo,
    header: 'Consumo (kWh)',
    meta: { mobile: 'primary', calculadora: 'numero' },
    cell: ({ row }) => <span className="tabular-nums">{fmtNum(row.original.consumo)}</span>,
  },
  {
    id: 'tarifa',
    accessorFn: (l) => l.tarifa,
    header: 'Tarifa (R$/kWh)',
    meta: { calculadora: 'numero' },
    cell: ({ row }) => <span className="tabular-nums">{fmtNum(row.original.tarifa, 4)}</span>,
  },
  {
    id: 'valor',
    accessorFn: (l) => l.valor,
    header: 'Valor (R$)',
    meta: { mobile: 'primary', calculadora: 'moeda' },
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">{fmtMoeda(row.original.valor)}</span>
    ),
  },
]

export function TabelaMercados({ consulta, contas, loading }: Props) {
  // Lado a lado quando a área cabe as duas tabelas (decide pela área do módulo, não pela janela
  // — padrão 19). Cada tabela tem 4 colunas e cabe em ~320 px, mas o DataReport vira cartões
  // abaixo de ~768 px de largura própria: fora do celular, fica tabela (`mobileLayout`,
  // justificado no PRD §8); no celular, cartões, uma tabela embaixo da outra.
  const { ref: area, largura } = useTamanho<HTMLDivElement>()
  const medida = largura || (typeof window !== 'undefined' ? window.innerWidth : 1024)
  const ladoALado = medida >= 900
  const comoTabela = medida >= 640
  const conc = useMemo(() => montarLinhas(contas, 'conc'), [contas])
  const ml = useMemo(() => montarLinhas(contas, 'ml'), [contas])
  const tarConc = tarifaMedia(conc)
  const tarMl = tarifaMedia(ml)

  const exportar = (lado: Lado) => (visiveis: LinhaMercado[]) =>
    baixarPlanilha({
      aba: lado === 'conc' ? 'Concessionária' : 'Mercado livre',
      detalhe: `${ROTULO[lado]} - ${consulta.nomeLoja}`,
      periodo: `${consulta.de} a ${consulta.ate}`,
      titulo: `${ROTULO[lado]} · ${consulta.nomeLoja} · ${fmtMes(consulta.de)} a ${fmtMes(consulta.ate)}`,
      contexto: [
        'uma linha por conta paga no período, pelo mês de referência da fatura de energia',
        'tarifa = valor ÷ consumo do próprio mercado',
        `total ${fmtNum(somaDe(visiveis, 'consumo'))} kWh · ${fmtMoeda(somaDe(visiveis, 'valor'))} · tarifa média ${fmtNum(tarifaMedia(visiveis), 4)} R$/kWh`,
      ],
      colunas: [
        { titulo: 'Mês de referência', largura: 14, valor: (l) => fmtMes(l.mesRef) },
        { titulo: 'Mês de pagamento', largura: 14, valor: (l) => fmtMes(l.mesPagamento) },
        { titulo: 'Consumo (kWh)', tipo: 'numero', valor: (l) => l.consumo },
        { titulo: 'Tarifa (R$/kWh)', tipo: 'numero4', valor: (l) => l.tarifa },
        { titulo: 'Valor (R$)', tipo: 'moeda', valor: (l) => l.valor },
      ],
      linhas: visiveis,
    })

  const tabela = (lado: Lado, linhas: LinhaMercado[]) => (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <DataReport
        fillHeight
        title={TITULO[lado]}
        loading={loading}
        columns={COLUNAS}
        data={linhas}
        getRowId={(l) => l.id}
        mobileLayout={comoTabela ? 'table' : 'cards'}
        countNoun="contas"
        pageSize={50}
        onExport={exportar(lado)}
        calculadora={{
          contexto: `${consulta.empresaId}|${consulta.de}|${consulta.ate}|mercados-${lado}`,
        }}
        emptyState={
          <div className="px-4 py-12 text-center text-sm text-muted-foreground">
            Nenhuma conta de energia paga no período.
          </div>
        }
      />
    </div>
  )

  const indicador = (lado: Lado, linhas: LinhaMercado[], tar: number | null) => (
    <>
      <Indicador
        icone={Zap}
        tom={lado === 'conc' ? 'neutro' : 'info'}
        valor={fmtMoeda(somaDe(linhas, 'valor'))}
        rotulo={`valor ${CURTO[lado]}`}
        dica={`Soma do valor da energia ${lado === 'conc' ? 'da concessionária' : 'do mercado livre'} das contas pagas no período (${fmtNum(somaDe(linhas, 'consumo'))} kWh).`}
        carregando={loading}
      />
      <Indicador
        icone={lado === 'conc' ? Receipt : Gauge}
        tom={lado === 'conc' ? 'neutro' : 'info'}
        valor={tar === null ? '—' : `R$ ${fmtNum(tar, 4)}`}
        rotulo={`tarifa média ${lado === 'conc' ? 'conc.' : 'ML'} (R$/kWh)`}
        dica="Valor total ÷ consumo total do mercado, só das contas com os dois preenchidos."
        carregando={loading}
      />
    </>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="@container shrink-0 rounded-xl border border-border bg-surface p-1.5 shadow-sm">
        <div className="grid grid-cols-1 gap-1 @sm:grid-cols-2 @2xl:grid-cols-4">
          {indicador('conc', conc, tarConc)}
          {indicador('ml', ml, tarMl)}
        </div>
      </div>
      <div
        ref={area}
        className={`flex min-h-0 flex-1 gap-2 ${ladoALado ? 'flex-row' : 'flex-col'}`}
        data-tour="acompanhamento-consumo-valores-tabela"
      >
        {tabela('conc', conc)}
        {tabela('ml', ml)}
      </div>
    </div>
  )
}
