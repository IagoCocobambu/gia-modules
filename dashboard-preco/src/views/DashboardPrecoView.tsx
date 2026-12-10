import { useMemo, useState } from 'react'
import { ArrowLeftRight, BarChart3, ListOrdered, Tags } from 'lucide-react'
import {
  EmptyState,
  Tabs,
  toast,
  TourReplayButton,
  WidthFrame,
  type PeriodoDeMeses,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useTourReplayTrigger } from '@gia-cb/sdk/modules'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import { useOperacoes, useVisaoGeral } from '../api/dashboard-preco'
import { AbaComparativos } from '../components/AbaComparativos'
import { AbaPorIndice } from '../components/AbaPorIndice'
import { AbaVisaoGeral } from '../components/AbaVisaoGeral'
import { FiltrosBar } from '../components/FiltrosBar'
import { MensagemErro } from '../components/MensagemErro'
import { descreverOperacoes, ehDeTeste, NOME_MODULO, periodoInicial } from '../helpers'
import { useLarguraArea } from '../hooks/use-largura-area'
import type { Consulta } from '../types'

// Dashboard de Preço — o plano de preços da rede no portal (docs/conceito.md). Três abas, no
// modelo do Dashboard de Contas: a **Visão geral**, o painel de cartões (§22.1: cada cartão
// mostra o resumo e expande em tela cheia com o gráfico no alto e a tabela completa embaixo), a
// **Comparativos** (§23, 04/12/2026), a comparação entre as lojas escolhidas, e a **Por índice**
// (§24, 04/12/2026), o ranking das lojas em cada categoria, item ou no total do plano. As 9 abas do painel
// de origem saíram em 03/12/2026 (decisão do usuário): o que elas mostravam está nos cartões.
//
// Tudo vale para as operações escolhidas na barra (o escopo do usuário; abrem todas marcadas,
// menos a de teste).
//
// Tela: barra de filtros (período e operações) → abas (`Tabs` do SDK, depois da pesquisa) →
// painel de cartões (rola) ou a grade da Comparativos. Nada é consultado
// antes do Pesquisar.

type Aba = 'visao' | 'comparativos' | 'porIndice'

export function DashboardPrecoView() {
  // O Exportar usa a mesma permissão da leitura (padrão 20).
  const canView = useCanAccess('dashboard-preco.ler')
  const replayTour = useTourReplayTrigger('dashboard-preco')

  // Abre de janeiro do ano corrente até o mês corrente; o DW pode ter dado só até um mês
  // antes (o subtítulo da tabela diz até quando).
  const [periodo, setPeriodo] = useState<PeriodoDeMeses>(periodoInicial)
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [aba, setAba] = useState<Aba>('visao')
  // Os índices escolhidos na aba Por índice ficam aqui: trocar de aba não pode perdê-los.
  const [indicesPorIndice, setIndicesPorIndice] = useState<string[] | null>(null)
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
  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const { compacto, semSubtitulo, empilhar, cabeEnxuta } = useLarguraArea(area)

  const visaoQuery = useVisaoGeral(canView ? consulta : null)
  const carregando = visaoQuery.isFetching
  const erro = visaoQuery.error ?? null
  const temResultado = visaoQuery.data !== undefined && !erro

  const semAlteracao =
    consulta !== null &&
    consulta.de === periodo.de &&
    consulta.ate === periodo.ate &&
    consulta.operacoes.join(',') === refsMarcadas.join(',')

  /** Dispara a pesquisa. Devolve `false` quando ela foi recusada. */
  const pesquisar = (): boolean => {
    if (semAlteracao) {
      if (!visaoQuery.isError) return false
      void visaoQuery.refetch()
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
      lojas: escolhidasAgora.map((o) => ({ ref: o.ref, nome: o.nome, regiao: o.regiao })),
    })
    return true
  }

  if (!canView) {
    return (
      <div className="m-6 rounded-lg border border-warning/30 bg-warning/10 p-6 text-sm text-foreground">
        Você não tem permissão para acessar o {NOME_MODULO} (<code>dashboard-preco.ler</code>).
      </div>
    )
  }

  // Antes da 1ª pesquisa e no erro, um aviso no lugar da tabela — no alto da área,
  // centrado, com o mesmo py-12 do EmptyState (padrão 11).
  let conteudo
  if (erro && !carregando) {
    conteudo = (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={erro}
          origem="Plano de preço (DW)"
          onTentarDeNovo={() => void visaoQuery.refetch()}
        />
      </div>
    )
  } else if (!consulta && operacoesQuery.error) {
    conteudo = (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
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
  } else {
    const chave = `${consulta.de}|${consulta.ate}|${consulta.operacoes.join(',')}`
    // A Visão geral fica montada ao trocar de aba (guarda a rolagem e o que o usuário abriu);
    // a Comparativos só é montada quando aberta (busca os preços por loja nessa hora).
    conteudo = (
      <>
        {temResultado && (
          // No celular as três abas só cabem sem os ícones (390 px: a lista passava da tela e a
          // área inteira rolava de lado).
          <div className="shrink-0" data-tour="dashboard-preco-abas">
            <Tabs value={aba} onValueChange={(v) => setAba(v as Aba)}>
              <Tabs.List>
                <Tabs.Trigger value="visao" className="px-2 sm:px-3">
                  <BarChart3 className="hidden h-4 w-4 sm:block" aria-hidden />
                  Visão geral
                </Tabs.Trigger>
                <Tabs.Trigger value="comparativos" className="px-2 sm:px-3">
                  <ArrowLeftRight className="hidden h-4 w-4 sm:block" aria-hidden />
                  Comparativos
                </Tabs.Trigger>
                <Tabs.Trigger value="porIndice" className="px-2 sm:px-3">
                  <ListOrdered className="hidden h-4 w-4 sm:block" aria-hidden />
                  Por índice
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs>
          </div>
        )}
        <div className={aba === 'visao' || !temResultado ? 'contents' : 'hidden'}>
          <AbaVisaoGeral
            key={chave}
            consulta={consulta}
            dados={visaoQuery.data}
            carregando={carregando}
            onAtualizar={() => void visaoQuery.refetch()}
            compacto={compacto}
            comTour={temResultado && aba === 'visao'}
          />
        </div>
        {temResultado && aba === 'comparativos' && (
          <AbaComparativos
            key={chave}
            consulta={consulta}
            operacoes={operacoes}
            compacto={compacto}
            comTour
          />
        )}
        {temResultado && aba === 'porIndice' && (
          <AbaPorIndice
            key={chave}
            consulta={consulta}
            operacoes={operacoes}
            indices={indicesPorIndice}
            onIndicesChange={setIndicesPorIndice}
            compacto={compacto}
            comTour
          />
        )}
      </>
    )
  }

  return (
    <WidthFrame
      // O canto entre as duas barras: a `custom-scrollbar` do SDK não o pinta e, no tema escuro,
      // ele fica um quadrado branco no canto do `DataReport` (docs/questionamentos-sdk/Q-03).
      // Apagar a classe quando o SDK pintar o canto.
      className="h-[calc(100vh-6.5rem)] md:h-[calc(100vh-7.5rem)] [&_*::-webkit-scrollbar-corner]:bg-transparent"
      data-tour="dashboard-preco-frame"
    >
      {/* No celular a página tem UMA rolagem só (esta div) e a lista cresce com o
          conteúdo. No computador só o corpo da tabela rola por dentro (fillHeight). */}
      <div
        ref={setArea}
        className={cn(
          'flex h-full flex-col gap-3',
          compacto ? 'custom-scrollbar overflow-y-auto' : 'overflow-hidden'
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
          semAlteracao={semAlteracao && !visaoQuery.isError}
          // Com resultado na tela, a barra enxuta (padrão 8).
          enxuto={temResultado && cabeEnxuta}
          compacto={compacto}
          semSubtitulo={semSubtitulo}
          empilhar={empilhar}
          tituloExtra={<TourReplayButton onClick={replayTour} />}
        />
        {conteudo}
      </div>
    </WidthFrame>
  )
}
