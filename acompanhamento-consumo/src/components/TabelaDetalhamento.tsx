import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { DollarSign, Percent, Receipt, Zap } from 'lucide-react'
import { DataReport, type ColumnDef } from '@gia-cb/ui'
import { COR_UTILIDADE_GRAFICO } from '../cores-graficos'
import { COR } from '../graficos'
import {
  fmtEixo,
  fmtMes,
  fmtMesCurto,
  fmtMoeda,
  fmtNum,
  fmtPct,
  mesesDoPeriodo,
  ROTULO_UTILIDADE,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { baixarPlanilha, type ColunaPlanilha } from '../planilha-tabela'
import type { Consulta, ContaMes, ResumoMes } from '../types'
import { useCabeSecao } from '../hooks/use-cabe-secao'
import { CartaoGrafico, GraficoMensal } from './graficos/GraficoMensal'
import { Indicador } from './Indicador'
import { LinhaDica } from './graficos/DicaGrafico'
import { Recolhivel } from './Recolhivel'

// Visão Detalhamento da aba Valores de conta (proposta A — docs/artefatos/
// detalhamentos-propostas.html, escolha de 11/12/2026): por mês de pagamento, o faturamento
// do mês e, de cada utilidade, o consumo e o valor da conta — o "Detalhamento Consumos" do GIA
// antigo. Energia = concessionária + mercado livre. Como no legado, o mês é o da conta
// (pagamento) e o faturamento é o desse mês (o mesmo do Painel, R24). O total sai da tabela e
// vai para os cards (padrão 3).
//
// Acima da tabela, dois gráficos mês a mês (proposta C de
// docs/artefatos/graficos-valores-propostas.html, escolha de 11/12/2026): de que utilidade vem
// o valor das contas e quanto as contas pesam no faturamento. Ficam numa seção que recolhe
// sozinha quando a tabela mostraria menos de 5 linhas (padrão 10) e que o botão Gráfico abre e
// fecha.

interface LinhaDetalhe {
  mes: string
  faturamento: number | null
  consumo: Record<Utilidade, number | null>
  valor: Record<Utilidade, number | null>
  temConta: boolean
}

interface Props {
  consulta: Consulta
  contas: ContaMes[]
  /** Os meses do Painel (faturamento por mês). */
  meses: ResumoMes[]
  loading: boolean
  carregandoFaturamento: boolean
  emptyState?: ReactNode
  /** A seção dos gráficos está aberta (escolha do usuário ou regra das 5 linhas). */
  graficoAberto: boolean
  /** Avisa se a tabela ainda mostra 5 linhas com os gráficos abertos (padrão 10). */
  onCabeGrafico: (cabe: boolean) => void
}

const somaOuNull = (a: number | null, b: number | null) =>
  a === null && b === null ? null : (a ?? 0) + (b ?? 0)

function somaDe(v: (number | null)[]): number | null {
  const ok = v.filter((x): x is number => x !== null)
  return ok.length === 0 ? null : ok.reduce((a, b) => a + b, 0)
}

function totalContas(l: LinhaDetalhe): number | null {
  return somaDe(UTILIDADES.map((u) => l.valor[u]))
}

function montarLinhas(
  contas: ContaMes[],
  meses: ResumoMes[],
  de: string,
  ate: string
): LinhaDetalhe[] {
  const fat = new Map(meses.map((m) => [m.mes, m.faturamento]))
  return mesesDoPeriodo(de, ate).map((mes) => {
    const c = contas.find((x) => x.mes === mes)
    const consumo = Object.fromEntries(
      UTILIDADES.map((u) => [
        u,
        !c
          ? null
          : u === 'energia'
            ? somaOuNull(c.consumos.energia, c.consumoEnergiaML)
            : c.consumos[u],
      ])
    ) as Record<Utilidade, number | null>
    const valor = Object.fromEntries(
      UTILIDADES.map((u) => [
        u,
        !c
          ? null
          : u === 'energia'
            ? somaOuNull(c.valores.energia, c.valorEnergiaML)
            : c.valores[u],
      ])
    ) as Record<Utilidade, number | null>
    return { mes, faturamento: fat.get(mes) ?? null, consumo, valor, temConta: !!c }
  })
}

const CURTO: Record<Utilidade, string> = {
  energia: 'Energia',
  agua: 'Água',
  gasCozinha: 'Gás coz.',
  gasAr: 'Gás ar',
}

export function TabelaDetalhamento({
  consulta,
  contas,
  meses,
  loading,
  carregandoFaturamento,
  emptyState,
  graficoAberto,
  onCabeGrafico,
}: Props) {
  const linhas = useMemo(
    () => montarLinhas(contas, meses, consulta.de, consulta.ate),
    [contas, meses, consulta.de, consulta.ate]
  )
  const fatTotal = somaDe(linhas.map((l) => l.faturamento))
  const energiaTotal = somaDe(linhas.map((l) => l.consumo.energia))
  const contasTotal = somaDe(linhas.map(totalContas))
  // Peso das contas no faturamento: só os meses com conta E faturamento, para um mês sem conta
  // (ou sem faturamento) não puxar a porcentagem.
  const comAmbos = linhas.filter((l) => l.faturamento !== null && totalContas(l) !== null)
  const fatAmbos = somaDe(comAmbos.map((l) => l.faturamento))
  const pesoContas =
    fatAmbos && fatAmbos > 0 ? (somaDe(comAmbos.map(totalContas)) ?? 0) / fatAmbos : null

  // Regra das 5 linhas (padrão 10): a coluna da visão e o conteúdo da seção dos gráficos.
  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const [painel, setPainel] = useState<HTMLDivElement | null>(null)
  const cabe = useCabeSecao(area, painel, !loading)
  useEffect(() => onCabeGrafico(cabe), [cabe, onCabeGrafico])

  // A utilidade que mais pesa no valor das contas do período (o resumo do 1º gráfico).
  const porUtilidade = UTILIDADES.map((u) => ({
    u,
    total: somaDe(linhas.map((l) => l.valor[u])) ?? 0,
  }))
  const maior = porUtilidade.reduce((a, b) => (b.total > a.total ? b : a))
  const pesoMes = linhas.map((l) => {
    const t = totalContas(l)
    return t !== null && l.faturamento !== null && l.faturamento > 0 ? t / l.faturamento : null
  })

  const colunas = useMemo<ColumnDef<LinhaDetalhe, unknown>[]>(
    () => [
      {
        id: 'mes',
        accessorKey: 'mes',
        header: 'Mês de pagamento',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-medium text-foreground">
            {fmtMes(row.original.mes)}
          </span>
        ),
      },
      {
        id: 'faturamento',
        accessorFn: (l) => l.faturamento,
        header: 'Faturamento (R$)',
        meta: { mobile: 'primary', calculadora: 'moeda' },
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums">
            {carregandoFaturamento ? '…' : fmtMoeda(row.original.faturamento)}
          </span>
        ),
      },
      {
        id: 'consumo',
        header: 'Consumo',
        columns: UTILIDADES.map<ColumnDef<LinhaDetalhe, unknown>>((u) => ({
          id: `consumo-${u}`,
          accessorFn: (l) => l.consumo[u],
          header: `${CURTO[u]} (${UNIDADE[u]})`,
          meta: {
            mobile: u === 'energia' ? 'primary' : undefined,
            calculadora: 'numero',
            label: `${ROTULO_UTILIDADE[u]} — consumo (${UNIDADE[u]})`,
          },
          cell: ({ row }) => (
            <span className="whitespace-nowrap tabular-nums">
              {fmtNum(row.original.consumo[u])}
            </span>
          ),
        })),
      },
      {
        id: 'valor',
        header: 'Valor das contas (R$)',
        columns: UTILIDADES.map<ColumnDef<LinhaDetalhe, unknown>>((u) => ({
          id: `valor-${u}`,
          accessorFn: (l) => l.valor[u],
          header: CURTO[u],
          meta: { calculadora: 'moeda', label: `${ROTULO_UTILIDADE[u]} — valor (R$)` },
          cell: ({ row }) => (
            <span className="whitespace-nowrap tabular-nums">
              {fmtMoeda(row.original.valor[u])}
            </span>
          ),
        })),
      },
    ],
    [carregandoFaturamento]
  )

  const exportar = (visiveis: LinhaDetalhe[]) => {
    const colunasPlanilha: ColunaPlanilha<LinhaDetalhe>[] = [
      { titulo: 'Mês de pagamento', largura: 14, valor: (l) => fmtMes(l.mes) },
      { titulo: 'Faturamento (R$)', tipo: 'moeda', valor: (l) => l.faturamento },
      ...UTILIDADES.map<ColunaPlanilha<LinhaDetalhe>>((u) => ({
        titulo: `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]})`,
        tipo: 'numero',
        valor: (l) => l.consumo[u],
      })),
      ...UTILIDADES.map<ColunaPlanilha<LinhaDetalhe>>((u) => ({
        titulo: `${ROTULO_UTILIDADE[u]} (R$)`,
        tipo: 'moeda',
        valor: (l) => l.valor[u],
      })),
    ]
    return baixarPlanilha({
      aba: 'Detalhamento',
      detalhe: `Detalhamento - ${consulta.nomeLoja}`,
      periodo: `${consulta.de} a ${consulta.ate}`,
      titulo: `Detalhamento das contas · ${consulta.nomeLoja} · ${fmtMes(consulta.de)} a ${fmtMes(consulta.ate)}`,
      contexto: [
        'uma linha por mês de pagamento; energia = concessionária + mercado livre',
        `faturamento ${fmtMoeda(fatTotal)} · contas ${fmtMoeda(contasTotal)} · contas ÷ faturamento ${fmtPct(pesoContas, false)}`,
      ],
      colunas: colunasPlanilha,
      linhas: visiveis,
    })
  }

  const mesesEixo = linhas.map((l) => fmtMesCurto(l.mes))
  const mesesExtenso = linhas.map((l) => fmtMes(l.mes))
  const graficos = (
    <div className="grid grid-cols-1 gap-2 @2xl:grid-cols-2">
      <CartaoGrafico
        titulo="De onde vem o valor das contas"
        resumo={
          contasTotal
            ? `R$ por mês de pagamento · ${ROTULO_UTILIDADE[maior.u].toLowerCase()} = ${fmtPct(maior.total / contasTotal, false)} do total`
            : 'R$ por mês de pagamento'
        }
      >
        <GraficoMensal
          tipo="pilha"
          descricao="Valor das contas de cada mês, dividido por utilidade"
          meses={mesesEixo}
          mesesPorExtenso={mesesExtenso}
          series={UTILIDADES.map((u) => ({
            id: u,
            nome: ROTULO_UTILIDADE[u],
            cor: COR_UTILIDADE_GRAFICO[u],
            valores: linhas.map((l) => l.valor[u]),
          }))}
          formatarEixo={fmtEixo}
          formatarValor={fmtMoeda}
          rodapeDica={(i) => (
            <div className="mt-1 border-t border-border pt-1">
              <LinhaDica rotulo="Total do mês" valor={fmtMoeda(totalContas(linhas[i]))} />
            </div>
          )}
        />
      </CartaoGrafico>
      <CartaoGrafico
        titulo="Contas ÷ faturamento"
        resumo={
          carregandoFaturamento
            ? 'carregando o faturamento…'
            : `quanto do faturamento do mês foi para as contas · no período, ${fmtPct(pesoContas, false)}`
        }
      >
        <GraficoMensal
          tipo="linhas"
          descricao="Valor das contas dividido pelo faturamento, mês a mês"
          meses={mesesEixo}
          mesesPorExtenso={mesesExtenso}
          series={[{ id: 'peso', nome: 'Contas ÷ faturamento', cor: COR.serie, valores: pesoMes }]}
          formatarEixo={(v) => fmtPct(v, false)}
          formatarValor={(v) => fmtPct(v, false)}
          rodapeDica={(i) => (
            <>
              <LinhaDica rotulo="Contas" valor={fmtMoeda(totalContas(linhas[i]))} />
              <LinhaDica rotulo="Faturamento" valor={fmtMoeda(linhas[i].faturamento)} />
            </>
          )}
          // Sem a legenda (uma série só): a altura que ela ocupa no gráfico ao lado.
          altura={170}
        />
      </CartaoGrafico>
    </div>
  )

  return (
    <div
      ref={setArea}
      // Tela baixa: cada tabela guarda uma altura mínima e a visão rola, em vez de espremer a
      // tabela até sumir a última linha (visto em 1024 × 768). 22rem fica abaixo das 5 linhas
      // da regra do padrão 10: com os gráficos abertos sozinhos, a visão não chega a rolar.
      className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto"
    >
      <div className="@container shrink-0 rounded-xl border border-border bg-surface p-1.5 shadow-sm">
        <div className="grid grid-cols-1 gap-1 @sm:grid-cols-2 @2xl:grid-cols-4">
          <Indicador
            icone={DollarSign}
            tom="primary"
            valor={fmtMoeda(fatTotal)}
            rotulo="faturamento"
            dica="Soma do faturamento dos meses do período (o mesmo do Painel). Mês sem faturamento fica de fora."
            carregando={loading || carregandoFaturamento}
          />
          <Indicador
            icone={Zap}
            tom="neutro"
            valor={energiaTotal === null ? '—' : `${fmtNum(energiaTotal)} kWh`}
            rotulo="energia (conc. + ML)"
            dica="Soma do consumo de energia das contas pagas no período: concessionária + mercado livre."
            carregando={loading}
          />
          <Indicador
            icone={Receipt}
            tom="neutro"
            valor={fmtMoeda(contasTotal)}
            rotulo="valor das contas"
            dica="Soma do valor das contas pagas no período: energia (concessionária + mercado livre), água, gás de cozinha e gás do ar."
            carregando={loading}
          />
          <Indicador
            icone={Percent}
            tom="info"
            valor={fmtPct(pesoContas, false)}
            rotulo="contas ÷ faturamento"
            dica="Valor das contas ÷ faturamento, só dos meses que têm conta e faturamento."
            carregando={loading || carregandoFaturamento}
          />
        </div>
      </div>
      {/* Recolhida, a margem cancela o gap da coluna (o -mb-3 do Recolhivel é do gap-3). */}
      <Recolhivel visivel={graficoAberto} className={graficoAberto ? undefined : '-mb-2'}>
        {/* Medido pelo useCabeSecao: a altura natural da seção, mesmo fechada. */}
        <div
          ref={setPainel}
          className="@container"
          data-tour="acompanhamento-consumo-valores-grafico"
        >
          {graficos}
        </div>
      </Recolhivel>
      <div
        className="flex min-h-[22rem] flex-1 flex-col"
        data-tour="acompanhamento-consumo-valores-tabela"
      >
        <DataReport
          fillHeight
          loading={loading}
          columns={colunas}
          data={linhas}
          getRowId={(l) => l.mes}
          rowClassName={(l) => (l.temConta ? undefined : 'text-muted-foreground')}
          countNoun="meses"
          pageSize={50}
          onExport={exportar}
          calculadora={{
            contexto: `${consulta.empresaId}|${consulta.de}|${consulta.ate}|detalhamento`,
          }}
          emptyState={emptyState}
        />
      </div>
    </div>
  )
}
