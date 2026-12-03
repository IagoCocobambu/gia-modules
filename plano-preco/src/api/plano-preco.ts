import { useQuery } from '@tanstack/react-query'
import { createServerClient } from '@gia-cb/sdk/server-client'
import type {
  ComparativoLojasResposta,
  ComparativoResposta,
  ConsumoResposta,
  Consulta,
  ConsolidadoResposta,
  GastoFaturamentoResposta,
  GraficoLojasResposta,
  GraficoMesesResposta,
  TabelaComparativaResposta,
  IndividualResposta,
  MarcasResposta,
  OperacaoDoEscopo,
  VisaoGeralResposta,
} from '../types'

// `call(...)` chaveia o transporte sozinho: em dev bate no runner do `gia dev`
// (src/server/*.ts no Node); em prod, na Edge Function gerada pelo `gia pack`.
const server = createServerClient('plano-preco')

/** As operações do escopo do usuário, para a escolha de operações da barra de filtros. */
export function useOperacoes() {
  return useQuery({
    queryKey: ['plano-preco', 'operacoes'],
    queryFn: () => server.call<OperacaoDoEscopo[]>('operacoes', {}),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
  })
}

/**
 * Uma aba é uma FOTO do clique em Pesquisar (período + operações): não rebusca sozinha ao
 * voltar o foco nem ao reconectar, e cada aba só busca quando está aberta — a foto fica em
 * cache ao trocar de aba.
 */
function useAba<T>(handler: string, consulta: Consulta | null) {
  return useQuery({
    queryKey: ['plano-preco', handler, consulta?.de, consulta?.ate, consulta?.operacoes.join(',')],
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

/** O Plano Consolidado das operações escolhidas no período. */
export const useConsolidado = (consulta: Consulta | null) =>
  useAba<ConsolidadoResposta>('consolidado', consulta)

/** A aba Plano Individual: mês a mês e o gasto a mais sobre faturamento. */
export const useIndividual = (consulta: Consulta | null) =>
  useAba<IndividualResposta>('individual', consulta)

/** A aba Gasto vs. Faturamento: por loja e mês. */
export const useGastoFaturamento = (consulta: Consulta | null) =>
  useAba<GastoFaturamentoResposta>('gasto-faturamento', consulta)

/** A sub-aba Ano do Plano Comparativo. */
export const useComparativo = (consulta: Consulta | null) =>
  useAba<ComparativoResposta>('comparativo', consulta)

/** A sub-aba Loja do Plano Comparativo: uma coluna por operação escolhida. */
export const useComparativoLojas = (consulta: Consulta | null) =>
  useAba<ComparativoLojasResposta>('comparativo-lojas', consulta)

/** A aba Análise de Consumo: por loja, os itens consumidos e o faturamento. */
export const useConsumo = (consulta: Consulta | null) =>
  useAba<ConsumoResposta>('consumo', consulta)

/** A aba Análise Marcas: por loja, o melhor preço de cada item e a marca dele. */
export const useMarcas = (consulta: Consulta | null) => useAba<MarcasResposta>('marcas', consulta)

/** A aba Gráfico Comparativo (Lojas): por item, o preço de cada loja (todos os itens). */
export const useGraficoLojas = (consulta: Consulta | null) =>
  useAba<GraficoLojasResposta>('grafico-lojas', consulta)

/** A aba Gráfico Comparativo (Meses): Geral (pago × melhor preço) e por item, mês a mês. */
export const useGraficoMeses = (consulta: Consulta | null) =>
  useAba<GraficoMesesResposta>('grafico-meses', consulta)

/** A aba Tabela Comparativa: por item e loja, o preço de cada mês e a média da rede. */
export const useTabelaComparativa = (consulta: Consulta | null) =>
  useAba<TabelaComparativaResposta>('tabela-comparativa', consulta)

/** A aba Visão geral: por loja e mês (o período e a comparação), categorias, itens e preços fora do padrão. */
export const useVisaoGeral = (consulta: Consulta | null) =>
  useAba<VisaoGeralResposta>('visao-geral', consulta)
