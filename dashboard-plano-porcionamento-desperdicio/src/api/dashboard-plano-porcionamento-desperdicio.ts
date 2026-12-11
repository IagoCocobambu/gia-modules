import { useQuery } from '@tanstack/react-query'
import { createServerClient } from '@gia-cb/sdk/server-client'
import type {
  Consulta,
  DesperdicioResposta,
  LojasResposta,
  PorcionamentoResposta,
  VisaoDesperdicio,
  VisaoPorcionamento,
} from '../types'

// `call(...)` chaveia o transporte sozinho: em dev bate no runner do `gia dev`
// (src/server/*.ts no Node); em prod, na Edge Function gerada pelo `gia pack`.
const server = createServerClient('dashboard-plano-porcionamento-desperdicio')
const CHAVE = 'dashboard-plano-porcionamento-desperdicio'

/** Lojas e anos da barra de filtros (handler `lojas`). */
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
