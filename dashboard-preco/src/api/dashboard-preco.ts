import { useQuery } from '@tanstack/react-query'
import { createServerClient } from '@gia-cb/sdk/server-client'
import type {
  ConsumoResposta,
  Consulta,
  GraficoLojasResposta,
  ItemMesesResposta,
  OperacaoDoEscopo,
  PorIndiceResposta,
  VisaoGeralResposta,
} from '../types'

// `call(...)` chaveia o transporte sozinho: em dev bate no runner do `gia dev`
// (src/server/*.ts no Node); em prod, na Edge Function gerada pelo `gia pack`.
const server = createServerClient('dashboard-preco')

/** As operações do escopo do usuário, para a escolha de operações da barra de filtros. */
export function useOperacoes() {
  return useQuery({
    queryKey: ['dashboard-preco', 'operacoes'],
    queryFn: () => server.call<OperacaoDoEscopo[]>('operacoes', {}),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
  })
}

/**
 * Cada consulta do painel é uma FOTO do clique em Pesquisar (período + operações): não rebusca
 * sozinha ao voltar o foco nem ao reconectar. O painel busca a `visao-geral`; os cartões Preço do
 * item nas lojas e Consumo buscam o `grafico-lojas` e o `consumo` quando aparecem.
 */
function useAba<T>(handler: string, consulta: Consulta | null) {
  return useQuery({
    queryKey: [
      'dashboard-preco',
      handler,
      consulta?.de,
      consulta?.ate,
      consulta?.operacoes.join(','),
    ],
    queryFn: () =>
      server.call<T>(handler, {
        de: consulta!.de,
        ate: consulta!.ate,
        operacoes: consulta!.operacoes,
      }),
    enabled: consulta !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** O cartão Consumo: por loja, os itens consumidos e o faturamento. */
export const useConsumo = (consulta: Consulta | null) =>
  useAba<ConsumoResposta>('consumo', consulta)

/** O cartão Preço do item nas lojas: por item, o preço de cada loja (todos os itens). */
export const useGraficoLojas = (consulta: Consulta | null) =>
  useAba<GraficoLojasResposta>('grafico-lojas', consulta)

/** A aba Por índice: por loja, o faturamento e o pago de cada item (só busca com a aba aberta). */
export const usePorIndice = (consulta: Consulta | null) =>
  useAba<PorIndiceResposta>('por-indice', consulta)

/** O painel: por loja e mês (o período e a comparação), categorias, itens e preços fora do padrão. */
export const useVisaoGeral = (consulta: Consulta | null) =>
  useAba<VisaoGeralResposta>('visao-geral', consulta)

/**
 * O cartão Preço do item mês a mês expandido: cada loja escolhida em cada mês, para UM item. Só
 * busca com o item escolhido (`item` = `null` desliga).
 */
export function useItemMeses(consulta: Consulta | null, item: string | null) {
  return useQuery({
    queryKey: [
      'dashboard-preco',
      'item-meses',
      consulta?.de,
      consulta?.ate,
      consulta?.operacoes.join(','),
      item,
    ],
    queryFn: () =>
      server.call<ItemMesesResposta>('item-meses', {
        de: consulta!.de,
        ate: consulta!.ate,
        operacoes: consulta!.operacoes,
        item: item!,
      }),
    enabled: consulta !== null && item !== null,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}
