import { useState } from 'react'
import { Construction, Tags } from 'lucide-react'
import { EmptyState, TourReplayButton, WidthFrame, type PeriodoDeMeses } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useTourReplayTrigger } from '@gia-cb/sdk/modules'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import {
  useComparativo,
  useComparativoLojas,
  useConsolidado,
  useGastoFaturamento,
  useIndividual,
} from '../api/plano-preco'
import { AbaComparativo } from '../components/AbaComparativo'
import { AbaGastoFaturamento } from '../components/AbaGastoFaturamento'
import { AbaIndividual } from '../components/AbaIndividual'
import { AbasDoPlano } from '../components/AbasDoPlano'
import { FiltrosBar } from '../components/FiltrosBar'
import { MensagemErro } from '../components/MensagemErro'
import { TabelaConsolidado } from '../components/TabelaConsolidado'
import { ABAS, NOME_MODULO, periodoInicial, ROLAGEM_FINA } from '../helpers'
import { useLarguraArea } from '../hooks/use-largura-area'
import type { Aba, Consulta, SubAbaComparativo } from '../types'

// Plano de Preço — o painel do Superset no portal (docs/conceito.md). Na 0.1.0, as abas
// Plano Consolidado, Plano Individual, Gasto vs. Faturamento e Plano Comparativo; as outras
// aparecem no trilho e entram uma a uma.
// Cada aba busca os seus dados só quando está aberta (o resultado fica em cache ao trocar).
//
// Tela: barra de filtros (período) → abas → tabela (`flex-1 min-h-0`). Nada é consultado
// antes do Pesquisar.

export function PlanoPrecoView() {
  // O Exportar usa a mesma permissão da leitura (padrão 20).
  const canView = useCanAccess('plano-preco.ler')
  const replayTour = useTourReplayTrigger('plano-preco')

  // Abre de janeiro do ano corrente até o mês corrente; o DW pode ter dado só até um mês
  // antes (o subtítulo da tabela diz até quando).
  const [periodo, setPeriodo] = useState<PeriodoDeMeses>(periodoInicial)
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [aba, setAba] = useState<Aba>('consolidado')
  const [subComparativo, setSubComparativo] = useState<SubAbaComparativo>('ano')
  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const { compacto, semSubtitulo, empilhar, cabeEnxuta } = useLarguraArea(area)

  const consolidadoQuery = useConsolidado(canView && aba === 'consolidado' ? consulta : null)
  const individualQuery = useIndividual(canView && aba === 'individual' ? consulta : null)
  const comparativoQuery = useComparativo(
    canView && aba === 'comparativo' && subComparativo === 'ano' ? consulta : null
  )
  const comparativoLojasQuery = useComparativoLojas(
    canView && aba === 'comparativo' && subComparativo === 'loja' ? consulta : null
  )
  const gastoQuery = useGastoFaturamento(canView && aba === 'gasto-faturamento' ? consulta : null)
  // A consulta da aba aberta (as abas “em breve” não têm).
  const ativa =
    aba === 'consolidado'
      ? consolidadoQuery
      : aba === 'individual'
        ? individualQuery
        : aba === 'gasto-faturamento'
          ? gastoQuery
          : aba === 'comparativo'
            ? subComparativo === 'ano'
              ? comparativoQuery
              : comparativoLojasQuery
            : null
  const carregando = ativa?.isFetching ?? false
  const erro = ativa?.error ?? null
  const temResultado = ativa !== null && ativa.data !== undefined && !erro

  const semAlteracao =
    consulta !== null && consulta.de === periodo.de && consulta.ate === periodo.ate

  /** Dispara a pesquisa. Devolve `false` quando ela foi recusada. */
  const pesquisar = (): boolean => {
    if (semAlteracao) {
      if (!ativa?.isError) return false
      void ativa.refetch()
      return true
    }
    setConsulta({ de: periodo.de, ate: periodo.ate })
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
  if (
    aba !== 'consolidado' &&
    aba !== 'individual' &&
    aba !== 'gasto-faturamento' &&
    aba !== 'comparativo'
  ) {
    const nome = ABAS.find((a) => a.id === aba)?.label ?? ''
    conteudo = (
      <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
        <EmptyState
          icon={Construction}
          title={`${nome}: em breve`}
          description="Esta aba ainda está sendo trazida para o portal. Por enquanto, use o Plano Consolidado, o Plano Individual, o Gasto vs. Faturamento e o Plano Comparativo."
        />
      </div>
    )
  } else if (erro && !carregando) {
    conteudo = (
      <div className="flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={erro}
          origem="Plano de preço (DW)"
          onTentarDeNovo={() => void ativa?.refetch()}
        />
      </div>
    )
  } else if (!consulta) {
    conteudo = (
      <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
        <EmptyState
          icon={Tags}
          title="Escolha o período"
          description="Escolha o mês inicial e o mês final e clique em Pesquisar. Os planos juntam todas as lojas da rede."
        />
      </div>
    )
  } else if (aba === 'comparativo') {
    conteudo = (
      <AbaComparativo
        key={`${consulta.de}|${consulta.ate}`}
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
  } else if (aba === 'gasto-faturamento') {
    conteudo = (
      <AbaGastoFaturamento
        key={`${consulta.de}|${consulta.ate}`}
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
        key={`${consulta.de}|${consulta.ate}`}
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
        className={cn(compacto ? 'shrink-0' : 'min-h-0 flex-1')}
        data-tour={temResultado ? 'plano-preco-tabela' : undefined}
      >
        <TabelaConsolidado
          // Outro período: a tabela recomeça (categorias abertas, sem ordenação).
          key={`${consulta.de}|${consulta.ate}`}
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
          pesquisando={carregando}
          onPesquisar={pesquisar}
          semAlteracao={semAlteracao && !ativa?.isError}
          // Com resultado na tela (ou numa aba “em breve”, depois de pesquisar), a barra
          // enxuta (padrão 8).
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
