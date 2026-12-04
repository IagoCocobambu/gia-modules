import { useMemo, useState } from 'react'
import { Tags } from 'lucide-react'
import { EmptyState, toast, TourReplayButton, WidthFrame, type PeriodoDeMeses } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useTourReplayTrigger } from '@gia-cb/sdk/modules'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import { useOperacoes, useVisaoGeral } from '../api/plano-preco'
import { AbaVisaoGeral } from '../components/AbaVisaoGeral'
import { FiltrosBar } from '../components/FiltrosBar'
import { MensagemErro } from '../components/MensagemErro'
import {
  descreverOperacoes,
  ehDeTeste,
  NOME_MODULO,
  periodoInicial,
  ROLAGEM_FINA,
} from '../helpers'
import { useLarguraArea } from '../hooks/use-largura-area'
import type { Consulta } from '../types'

// Dashboard de Preços — o plano de preços da rede no portal (docs/conceito.md). Uma página só, o
// painel de cartões (§22.1): cada cartão mostra o resumo e expande em tela cheia com o gráfico no
// alto e a tabela completa (`DataReport`) embaixo. As 9 abas do painel de origem saíram em
// 03/12/2026 (decisão do usuário): o que elas mostravam está nos cartões.
//
// Tudo vale para as operações escolhidas na barra (o escopo do usuário; abrem todas marcadas,
// menos a de teste).
//
// Tela: barra de filtros (período e operações) → painel de cartões (rola). Nada é consultado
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
          onTentarDeNovo={() => void visaoQuery.refetch()}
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
  } else {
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
