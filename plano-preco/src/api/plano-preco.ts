import { useQuery } from '@tanstack/react-query'
import { createServerClient } from '@gia-cb/sdk/server-client'
import type {
  ComparativoLojasResposta,
  ComparativoResposta,
  Consulta,
  ConsolidadoResposta,
  GastoFaturamentoResposta,
  IndividualResposta,
} from '../types'

// `call(...)` chaveia o transporte sozinho: em dev bate no runner do `gia dev`
// (src/server/*.ts no Node); em prod, na Edge Function gerada pelo `gia pack`.
const server = createServerClient('plano-preco')

/**
 * O Plano Consolidado da rede no período. É uma FOTO do clique em Pesquisar: não rebusca
 * sozinha ao voltar o foco nem ao reconectar.
 */
export function useConsolidado(consulta: Consulta | null) {
  return useQuery({
    queryKey: ['plano-preco', 'consolidado', consulta?.de, consulta?.ate],
    queryFn: () =>
      server.call<ConsolidadoResposta>('consolidado', { de: consulta!.de, ate: consulta!.ate }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/**
 * A aba Plano Individual: a rede mês a mês e o gasto a mais sobre faturamento. Só busca com
 * a aba aberta; a foto do Pesquisar fica em cache ao trocar de aba.
 */
export function useIndividual(consulta: Consulta | null) {
  return useQuery({
    queryKey: ['plano-preco', 'individual', consulta?.de, consulta?.ate],
    queryFn: () =>
      server.call<IndividualResposta>('individual', { de: consulta!.de, ate: consulta!.ate }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** A aba Gasto vs. Faturamento: por loja e mês. Só busca com a aba aberta. */
export function useGastoFaturamento(consulta: Consulta | null) {
  return useQuery({
    queryKey: ['plano-preco', 'gasto-faturamento', consulta?.de, consulta?.ate],
    queryFn: () =>
      server.call<GastoFaturamentoResposta>('gasto-faturamento', {
        de: consulta!.de,
        ate: consulta!.ate,
      }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** A sub-aba Ano do Plano Comparativo. Só busca com a sub-aba aberta. */
export function useComparativo(consulta: Consulta | null) {
  return useQuery({
    queryKey: ['plano-preco', 'comparativo', consulta?.de, consulta?.ate],
    queryFn: () =>
      server.call<ComparativoResposta>('comparativo', { de: consulta!.de, ate: consulta!.ate }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** A sub-aba Loja do Plano Comparativo (todas as lojas do período). Só busca com a sub-aba aberta. */
export function useComparativoLojas(consulta: Consulta | null) {
  return useQuery({
    queryKey: ['plano-preco', 'comparativo-lojas', consulta?.de, consulta?.ate],
    queryFn: () =>
      server.call<ComparativoLojasResposta>('comparativo-lojas', {
        de: consulta!.de,
        ate: consulta!.ate,
      }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}
