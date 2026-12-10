import { useEffect, useMemo, useState } from 'react'
import { ChartPie, Gauge, TriangleAlert } from 'lucide-react'
import { Button, CardsSkeleton, EmptyState, Skeleton, TableSkeleton } from '@gia-cb/ui'
import { usePainel, usePainelDias } from '../api/acompanhamento-consumo'
import { fmtMes, mesesDoPeriodo, UTILIDADES } from '../helpers'
import { indicadores } from '../regras'
import type { PorUtilidade, PropsAba, ResumoMes } from '../types'
import { CartoesPainel } from './CartoesPainel'
import { Dica } from './Dica'
import { GradeResumo } from './GradeResumo'
import { GraficoRazao } from './GraficoRazao'
import { MensagemErro } from './MensagemErro'
import { listaEmPortugues } from './painel-comum'
import { Recolhivel } from './Recolhivel'

// Aba Painel (conceito §3): os quatro cartões (proposta B), o gráfico da razão contra o ano
// anterior (C) e a grade de resumo mês a mês com mapa de calor (A). As contas são as de
// `regras.ts` (R5–R10); aqui só se monta a tela. A aba rola inteira: é um painel, não uma
// lista — a grade tem no máximo 12 meses.

const VAZIO: PorUtilidade = Object.fromEntries(UTILIDADES.map((u) => [u, null])) as PorUtilidade
const SEM_DIAS = Object.fromEntries(UTILIDADES.map((u) => [u, 0])) as PorUtilidade<number>

/** Um resumo por mês do período, em ordem; mês que não veio fica sem dado (nunca zero). */
function completarMeses(de: string, ate: string, resumos: ResumoMes[]): ResumoMes[] {
  const porMes = new Map(resumos.map((m) => [m.mes, m]))
  return mesesDoPeriodo(de, ate).map(
    (mes) =>
      porMes.get(mes) ?? { mes, consumo: { ...VAZIO }, dias: { ...SEM_DIAS }, faturamento: null }
  )
}

function AvisoSemFaturamento({ meses, total }: { meses: string[]; total: number }) {
  const um = meses.length === 1
  const todos = meses.length === total
  return (
    <div
      role="status"
      className="flex shrink-0 items-start gap-2 rounded-lg border border-warning-soft-border bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground"
    >
      <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        <span className="font-medium">
          {todos
            ? 'O faturamento não veio para nenhum mês do período.'
            : `Faturamento não veio em ${listaEmPortugues(meses.map(fmtMes))}.`}
        </span>{' '}
        {todos
          ? 'As razões ficam vazias (não são zero) e os cartões ficam sem média, trimestre e meta.'
          : `A razão ${um ? 'desse mês fica vazia' : 'desses meses fica vazia'} (não é zero) e ${um ? 'ele fica' : 'eles ficam'} fora da média, do último trimestre e da meta.`}{' '}
        O consumo continua na grade.
      </p>
    </div>
  )
}

export function AbaPainel({ consulta, medida, escala, compacto, onTotalRegistros }: PropsAba) {
  const { empresaId, nomeLoja, de, ate } = consulta
  const q = usePainel(empresaId, de, ate)
  // Os dias do período só com a chave em Diário (o acordeão da grade); em Mensal, nada.
  const qDias = usePainelDias(empresaId, de, ate, escala === 'diario')
  // `null` = a pessoa ainda não mexeu: aberto fora do celular, fechado no celular (padrão 3).
  const [escolhaTotais, setEscolhaTotais] = useState<boolean | null>(null)
  const totaisAbertos = escolhaTotais ?? !compacto

  const dados = q.data
  const meses = useMemo(() => (dados ? completarMeses(de, ate, dados.meses) : []), [dados, de, ate])
  const anteriores = useMemo(
    () => new Map((dados?.anteriores ?? []).map((m) => [m.mes, m])),
    [dados]
  )
  const inds = useMemo(() => (dados ? indicadores(meses, dados.config) : []), [dados, meses])
  const semFaturamento = useMemo(
    () => meses.filter((m) => m.faturamento === null).map((m) => m.mes),
    [meses]
  )

  // Período sem nenhuma leitura nem faturamento: no lugar de cartões, gráfico e grade vazios
  // (que passavam da altura da tela e rolavam), só o aviso.
  const semDados = useMemo(
    () =>
      meses.every((m) => m.faturamento === null && UTILIDADES.every((u) => m.consumo[u] === null)),
    [meses]
  )

  useEffect(() => {
    onTotalRegistros(semDados ? 0 : meses.length)
  }, [semDados, meses.length, onTotalRegistros])

  if (q.error) {
    return (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem="Painel da loja"
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )
  }

  if (!dados) {
    return (
      <div
        className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
        aria-busy="true"
      >
        <CardsSkeleton count={4} />
        <Skeleton className="h-64 w-full shrink-0 rounded-xl" />
        <TableSkeleton rows={6} columns={6} />
      </div>
    )
  }

  if (semDados) {
    return (
      <EmptyState
        icon={Gauge}
        title={
          de === ate
            ? `Nenhuma leitura em ${fmtMes(de)}`
            : `Nenhuma leitura de ${fmtMes(de)} a ${fmtMes(ate)}`
        }
        description="A loja não tem leituras de consumo nem faturamento no período. As leituras do dia são lançadas na aba Diário."
      />
    )
  }

  return (
    <div className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-1">
      {semFaturamento.length > 0 && (
        <AvisoSemFaturamento meses={semFaturamento} total={meses.length} />
      )}

      <section
        aria-label="Indicadores"
        className="flex shrink-0 flex-col gap-3"
        data-tour="acompanhamento-consumo-cartoes"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="truncate text-sm font-semibold text-foreground">
            Indicadores de {fmtMes(ate)}
            {(medida === 'consumo' || escala === 'diario') && (
              <span className="font-normal text-muted-foreground">
                {' · '}
                {[medida === 'consumo' && 'por consumo', escala === 'diario' && 'média por dia']
                  .filter(Boolean)
                  .join(', ')}
              </span>
            )}
          </h2>
          <Dica content={totaisAbertos ? 'Ocultar os cartões' : 'Mostrar os cartões'}>
            <Button
              variant={totaisAbertos ? 'default' : 'outline'}
              size="sm"
              className="h-9 gap-1.5 [@media(hover:none)]:h-11"
              aria-expanded={totaisAbertos}
              onClick={() => setEscolhaTotais(!totaisAbertos)}
            >
              <ChartPie aria-hidden className="h-4 w-4" />
              Totais
            </Button>
          </Dica>
        </div>
        <Recolhivel visivel={totaisAbertos}>
          <CartoesPainel
            indicadores={inds}
            config={dados.config}
            ultimoDia={dados.ultimoDia}
            medida={medida}
            escala={escala}
          />
        </Recolhivel>
      </section>

      <div className="shrink-0" data-tour="acompanhamento-consumo-grafico">
        <GraficoRazao
          meses={meses}
          anteriores={anteriores}
          ultimoDia={dados.ultimoDia}
          medida={medida}
          escala={escala}
          de={de}
          ate={ate}
          compacto={compacto}
        />
      </div>

      <div className="shrink-0" data-tour="acompanhamento-consumo-grade">
        <GradeResumo
          meses={meses}
          medida={medida}
          escala={escala}
          config={dados.config}
          empresaId={empresaId}
          nomeLoja={nomeLoja}
          de={de}
          ate={ate}
          dias={qDias.data?.dias}
          carregandoDias={qDias.isFetching}
          erroDias={qDias.isError}
          onTentarDiasDeNovo={() => void qDias.refetch()}
        />
      </div>
    </div>
  )
}
