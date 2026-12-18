import { useQuery } from '@tanstack/react-query'
import { createServerClient } from '@gia-cb/sdk/server-client'
import type {
  ComparativosResposta,
  Consulta,
  DesperdicioResposta,
  LojasResposta,
  ModoDeComparacao,
  PorcionamentoResposta,
  VisaoDesperdicio,
  VisaoGeralResposta,
  VisaoPorcionamento,
  Plano,
  ValidacoesResposta,
} from '../types'
import { janelaDeComparacao } from '../visao-geral'

// `call(...)` chaveia o transporte sozinho: em dev bate no runner do `gia dev`
// (src/server/*.ts no Node); em prod, na Edge Function gerada pelo `gia pack`.
const server = createServerClient('dashboard-plano-porcionamento-desperdicio')
const CHAVE = 'dashboard-plano-porcionamento-desperdicio'

/** Lojas do acesso e meses da barra de filtros (handler `lojas`). */
export function useLojas() {
  return useQuery({
    queryKey: [CHAVE, 'lojas'],
    queryFn: () => server.call<LojasResposta>('lojas'),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
}

/**
 * Uma visão do porcionamento para a consulta. É uma FOTO do clique em Consultar: só busca a
 * aba aberta, e não rebusca sozinha ao voltar o foco nem ao reconectar.
 */
export function usePorcionamento(
  consulta: Consulta | null,
  visao: VisaoPorcionamento,
  ativa: boolean
) {
  return useQuery({
    queryKey: [
      CHAVE,
      'porcionamento',
      visao,
      consulta?.periodo.de,
      consulta?.periodo.ate,
      consulta?.lojas.join(','),
    ],
    queryFn: () =>
      server.call<PorcionamentoResposta>('porcionamento', {
        periodo: consulta!.periodo,
        lojas: consulta!.lojas,
        visao,
      }),
    enabled: ativa && consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** Uma visão do desperdício (a de `anos` traz todos os anos, nos mesmos meses do período). */
export function useDesperdicio(consulta: Consulta | null, visao: VisaoDesperdicio, ativa: boolean) {
  return useQuery({
    queryKey: [
      CHAVE,
      'desperdicio',
      visao,
      consulta?.periodo.de,
      consulta?.periodo.ate,
      consulta?.lojas.join(','),
    ],
    queryFn: () =>
      server.call<DesperdicioResposta>('desperdicio', {
        periodo: consulta!.periodo,
        lojas: consulta!.lojas,
        visao,
      }),
    enabled: ativa && consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/**
 * A Visão geral de um plano (handler `visao-geral`): o período e a janela da comparação numa
 * chamada só. Como as visões, é uma FOTO do clique em Consultar; trocar o "Comparar com" busca
 * de novo (a outra janela).
 */
export function useVisaoGeral(consulta: Consulta | null, plano: Plano, modo: ModoDeComparacao) {
  const comparacao = consulta ? janelaDeComparacao(consulta.periodo, modo) : null
  return useQuery({
    queryKey: [
      CHAVE,
      'visao-geral',
      plano,
      consulta?.periodo.de,
      consulta?.periodo.ate,
      comparacao?.de,
      comparacao?.ate,
      consulta?.lojas.join(','),
    ],
    queryFn: () =>
      server.call<VisaoGeralResposta>('visao-geral', {
        plano,
        periodo: consulta!.periodo,
        comparacao,
        lojas: consulta!.lojas,
      }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** A aba Comparativos de um plano (handler `comparativos`): lojas × itens no período. */
export function useComparativos(consulta: Consulta | null, plano: Plano) {
  return useQuery({
    queryKey: [
      CHAVE,
      'comparativos',
      plano,
      consulta?.periodo.de,
      consulta?.periodo.ate,
      consulta?.lojas.join(','),
    ],
    queryFn: () =>
      server.call<ComparativosResposta>('comparativos', {
        plano,
        periodo: consulta!.periodo,
        lojas: consulta!.lojas,
      }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** A aba Validações de um plano (handler `validacoes`): o que não fecha nos planos do período. */
export function useValidacoes(consulta: Consulta | null, plano: Plano) {
  return useQuery({
    queryKey: [
      CHAVE,
      'validacoes',
      plano,
      consulta?.periodo.de,
      consulta?.periodo.ate,
      consulta?.lojas.join(','),
    ],
    queryFn: () =>
      server.call<ValidacoesResposta>('validacoes', {
        plano,
        periodo: consulta!.periodo,
        lojas: consulta!.lojas,
      }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}
