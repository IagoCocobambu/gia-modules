import { useMemo, useState } from 'react'
import { Tags } from 'lucide-react'
import { EmptyState, toast, TourReplayButton, WidthFrame, type PeriodoDeMeses } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useTourReplayTrigger } from '@gia-cb/sdk/modules'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import {
  useComparativo,
  useComparativoLojas,
  useConsolidado,
  useConsumo,
  useGastoFaturamento,
  useGraficoLojas,
  useGraficoMeses,
  useTabelaComparativa,
  useIndividual,
  useMarcas,
  useOperacoes,
  useVisaoGeral,
} from '../api/plano-preco'
import { AbaComparativo } from '../components/AbaComparativo'
import { AbaConsumo } from '../components/AbaConsumo'
import { AbaGastoFaturamento } from '../components/AbaGastoFaturamento'
import { AbaGraficoLojas } from '../components/AbaGraficoLojas'
import { AbaGraficoMeses } from '../components/AbaGraficoMeses'
import { AbaTabelaComparativa } from '../components/AbaTabelaComparativa'
import { AbaIndividual } from '../components/AbaIndividual'
import { AbaMarcas } from '../components/AbaMarcas'
import { AbaVisaoGeral } from '../components/AbaVisaoGeral'
import { AbasDoPlano } from '../components/AbasDoPlano'
import { FiltrosBar } from '../components/FiltrosBar'
import { MensagemErro } from '../components/MensagemErro'
import { TabelaConsolidado } from '../components/TabelaConsolidado'
import {
  descreverOperacoes,
  ehDeTeste,
  EXPORTAR_SO_ICONE,
  NOME_MODULO,
  periodoInicial,
  ROLAGEM_FINA,
} from '../helpers'
import { useLarguraArea } from '../hooks/use-largura-area'
import type { Aba, Consulta, SubAbaComparativo } from '../types'

// Plano de Preço — o painel do Superset no portal (docs/conceito.md). Na 0.1.0, as abas
// Plano Consolidado, Plano Individual, Gasto vs. Faturamento, Plano Comparativo, Análise de
// Consumo, Análise Marcas e os Gráficos Comparativos (Lojas e Meses); a outra
// aparecem no trilho e entram uma a uma.
// Cada aba busca os seus dados só quando está aberta (o resultado fica em cache ao trocar).
//
// Todas as abas valem para as operações escolhidas na barra (o escopo do usuário; abrem
// todas marcadas, menos a de teste).
//
// Tela: barra de filtros (período e operações) → abas → tabela (`flex-1 min-h-0`). Nada é consultado
// antes do Pesquisar.

export function PlanoPrecoView() {
  // O Exportar usa a mesma permissão da leitura (padrão 20).
  const canView = useCanAccess('plano-preco.ler')
  const replayTour = useTourReplayTrigger('plano-preco')

  // Abre de janeiro do ano corrente até o mês corrente; o DW pode ter dado só até um mês
  // antes (o subtítulo da tabela diz até quando).
  const [periodo, setPeriodo] = useState<PeriodoDeMeses>(periodoInicial)
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const operacoesQuery = useOperacoes()
  const operacoes = useMemo(() => operacoesQuery.data ?? [], [operacoesQuery.data])
  // O rascunho das operações; `null` = ainda não mexeu: todas as de verdade marcadas.
  const [escolhidas, setEscolhidas] = useState<ReadonlySet<string> | null>(null)
  const marcadas = useMemo(
    () => escolhidas ?? new Set(operacoes.filter((o) => !ehDeTeste(o)).map((o) => o.ref)),
    [escolhidas, operacoes]
  )
  const refsMarcadas = useMemo(
    () =>
      operacoes
        .filter((o) => marcadas.has(o.ref))
        .map((o) => o.ref)
        .sort(),
    [operacoes, marcadas]
  )
  const [aba, setAba] = useState<Aba>('visao-geral')
  const [subComparativo, setSubComparativo] = useState<SubAbaComparativo>('ano')
  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const { compacto, semSubtitulo, empilhar, cabeEnxuta } = useLarguraArea(area)

  const visaoQuery = useVisaoGeral(canView && aba === 'visao-geral' ? consulta : null)
  const consolidadoQuery = useConsolidado(canView && aba === 'consolidado' ? consulta : null)
  const individualQuery = useIndividual(canView && aba === 'individual' ? consulta : null)
  const comparativoQuery = useComparativo(
    canView && aba === 'comparativo' && subComparativo === 'ano' ? consulta : null
  )
  const comparativoLojasQuery = useComparativoLojas(
    canView && aba === 'comparativo' && subComparativo === 'loja' ? consulta : null
  )
  const gastoQuery = useGastoFaturamento(canView && aba === 'gasto-faturamento' ? consulta : null)
  const consumoQuery = useConsumo(canView && aba === 'consumo' ? consulta : null)
  const marcasQuery = useMarcas(canView && aba === 'marcas' ? consulta : null)
  const graficoLojasQuery = useGraficoLojas(canView && aba === 'grafico-lojas' ? consulta : null)
  const graficoMesesQuery = useGraficoMeses(canView && aba === 'grafico-meses' ? consulta : null)
  const tabelaQuery = useTabelaComparativa(
    canView && aba === 'tabela-comparativa' ? consulta : null
  )
  // A consulta da aba aberta.
  const ativa =
    aba === 'visao-geral'
      ? visaoQuery
      : aba === 'consolidado'
        ? consolidadoQuery
        : aba === 'individual'
          ? individualQuery
          : aba === 'gasto-faturamento'
            ? gastoQuery
            : aba === 'consumo'
              ? consumoQuery
              : aba === 'marcas'
                ? marcasQuery
                : aba === 'grafico-lojas'
                  ? graficoLojasQuery
                  : aba === 'grafico-meses'
                    ? graficoMesesQuery
                    : aba === 'tabela-comparativa'
                      ? tabelaQuery
                      : aba === 'comparativo'
                        ? subComparativo === 'ano'
                          ? comparativoQuery
                          : comparativoLojasQuery
                        : null
  const carregando = ativa?.isFetching ?? false
  const erro = ativa?.error ?? null
  const temResultado = ativa !== null && ativa.data !== undefined && !erro

  const semAlteracao =
    consulta !== null &&
    consulta.de === periodo.de &&
    consulta.ate === periodo.ate &&
    consulta.operacoes.join(',') === refsMarcadas.join(',')

  /** Dispara a pesquisa. Devolve `false` quando ela foi recusada. */
  const pesquisar = (): boolean => {
    if (semAlteracao) {
      if (!ativa?.isError) return false
      void ativa.refetch()
      return true
    }
    if (refsMarcadas.length === 0) {
      toast.error(
        operacoes.length === 0
          ? 'As operações ainda não carregaram. Aguarde um instante e pesquise de novo.'
          : 'Escolha ao menos uma operação.'
      )
      return false
    }
    const escolhidasAgora = operacoes.filter((o) => marcadas.has(o.ref))
    const todasDeVerdade = operacoes.every((o) => ehDeTeste(o) || marcadas.has(o.ref))
    setConsulta({
      de: periodo.de,
      ate: periodo.ate,
      operacoes: refsMarcadas,
      rotuloOperacoes: descreverOperacoes(escolhidasAgora, todasDeVerdade),
    })
    return true
  }

  if (!canView) {
    return (
      <div className="m-6 rounded-lg border border-warning/30 bg-warning/10 p-6 text-sm text-foreground">
        Você não tem permissão para acessar o {NOME_MODULO} (<code>plano-preco.ler</code>).
      </div>
    )
  }

  // Antes da 1ª pesquisa e no erro, um aviso no lugar da tabela — no alto da área,
  // centrado, com o mesmo py-12 do EmptyState (padrão 11).
  let conteudo
  if (erro && !carregando) {
    conteudo = (
      <div className="flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={erro}
          origem="Plano de preço (DW)"
          onTentarDeNovo={() => void ativa?.refetch()}
        />
      </div>
    )
  } else if (!consulta && operacoesQuery.error) {
    conteudo = (
      <div className="flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={operacoesQuery.error}
          origem="Operações do seu acesso"
          onTentarDeNovo={() => void operacoesQuery.refetch()}
        />
      </div>
    )
  } else if (!consulta) {
    conteudo = (
      <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
        <EmptyState
          icon={Tags}
          title="Escolha o período e as operações"
          description="Escolha o mês inicial e o mês final, confira as operações e clique em Pesquisar. Os planos juntam as operações escolhidas."
        />
      </div>
    )
  } else if (aba === 'visao-geral') {
    conteudo = (
      <AbaVisaoGeral
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={visaoQuery.data}
        carregando={carregando}
        onAtualizar={() => void visaoQuery.refetch()}
        compacto={compacto}
        comTour={temResultado}
      />
    )
  } else if (aba === 'comparativo') {
    conteudo = (
      <AbaComparativo
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        subAba={subComparativo}
        onSubAba={setSubComparativo}
        ano={{
          dados: comparativoQuery.data,
          onAtualizar: () => void comparativoQuery.refetch(),
        }}
        lojas={{
          dados: comparativoLojasQuery.data,
          onAtualizar: () => void comparativoLojasQuery.refetch(),
        }}
        carregando={carregando}
        compacto={compacto}
        estreito={empilhar}
        comTour={temResultado}
      />
    )
  } else if (aba === 'tabela-comparativa') {
    conteudo = (
      <AbaTabelaComparativa
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={tabelaQuery.data}
        carregando={carregando}
        onAtualizar={() => void tabelaQuery.refetch()}
        compacto={compacto}
        estreito={empilhar}
        comTour={temResultado}
      />
    )
  } else if (aba === 'grafico-meses') {
    conteudo = (
      <AbaGraficoMeses
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={graficoMesesQuery.data}
        carregando={carregando}
        onAtualizar={() => void graficoMesesQuery.refetch()}
        compacto={compacto}
        estreito={empilhar}
        comTour={temResultado}
      />
    )
  } else if (aba === 'grafico-lojas') {
    conteudo = (
      <AbaGraficoLojas
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={graficoLojasQuery.data}
        carregando={carregando}
        onAtualizar={() => void graficoLojasQuery.refetch()}
        compacto={compacto}
        estreito={empilhar}
        comTour={temResultado}
      />
    )
  } else if (aba === 'marcas') {
    conteudo = (
      <AbaMarcas
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={marcasQuery.data}
        carregando={carregando}
        onAtualizar={() => void marcasQuery.refetch()}
        compacto={compacto}
        comTour={temResultado}
      />
    )
  } else if (aba === 'consumo') {
    conteudo = (
      <AbaConsumo
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={consumoQuery.data}
        carregando={carregando}
        onAtualizar={() => void consumoQuery.refetch()}
        compacto={compacto}
        comTour={temResultado}
      />
    )
  } else if (aba === 'gasto-faturamento') {
    conteudo = (
      <AbaGastoFaturamento
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={gastoQuery.data}
        carregando={carregando}
        onAtualizar={() => void gastoQuery.refetch()}
        compacto={compacto}
        comTour={temResultado}
      />
    )
  } else if (aba === 'individual') {
    conteudo = (
      <AbaIndividual
        // Outro período: a aba recomeça (categorias abertas, sem ordenação).
        key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
        consulta={consulta}
        dados={individualQuery.data}
        carregando={carregando}
        onAtualizar={() => void individualQuery.refetch()}
        compacto={compacto}
        estreito={empilhar}
        comTour={temResultado}
      />
    )
  } else {
    conteudo = (
      <div
        className={cn(EXPORTAR_SO_ICONE, compacto ? 'shrink-0' : 'min-h-0 flex-1')}
        data-tour={temResultado ? 'plano-preco-tabela' : undefined}
      >
        <TabelaConsolidado
          // Outro período: a tabela recomeça (categorias abertas, sem ordenação).
          key={`${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`}
          consulta={consulta}
          itens={consolidadoQuery.data?.itens ?? []}
          carregando={carregando}
          onAtualizar={() => void consolidadoQuery.refetch()}
          compacto={compacto}
          comTour={temResultado}
        />
      </div>
    )
  }

  return (
    <WidthFrame
      className={cn('h-[calc(100vh-6.5rem)] md:h-[calc(100vh-7.5rem)]', ROLAGEM_FINA)}
      data-tour="plano-preco-frame"
    >
      {/* No celular a página tem UMA rolagem só (esta div) e a lista cresce com o
          conteúdo. No computador só o corpo da tabela rola por dentro (fillHeight). */}
      <div
        ref={setArea}
        className={cn(
          'flex h-full flex-col gap-3',
          compacto ? 'overflow-y-auto' : 'overflow-hidden'
        )}
      >
        <FiltrosBar
          periodo={periodo}
          onPeriodoChange={setPeriodo}
          operacoes={operacoes}
          carregandoOperacoes={operacoesQuery.isLoading}
          marcadas={marcadas}
          onMarcadasChange={setEscolhidas}
          pesquisando={carregando}
          onPesquisar={pesquisar}
          semAlteracao={semAlteracao && !ativa?.isError}
          // Com resultado na tela, a barra enxuta (padrão 8).
          enxuto={(temResultado || (ativa === null && consulta !== null)) && cabeEnxuta}
          compacto={compacto}
          semSubtitulo={semSubtitulo}
          empilhar={empilhar}
          tituloExtra={<TourReplayButton onClick={replayTour} />}
        />
        {/* Abas logo abaixo dos filtros (decisão do usuário, 30/11/2026). */}
        <AbasDoPlano ativa={aba} onChange={setAba} />
        {conteudo}
      </div>
    </WidthFrame>
  )
}
