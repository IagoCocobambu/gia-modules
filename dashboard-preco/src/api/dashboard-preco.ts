import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useCanAccess, useUserEmpresaScope } from '@gia-cb/sdk/permissions'
import { createServerClient } from '@gia-cb/sdk/server-client'
import { supabase } from '@gia-cb/sdk/supabase'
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

/**
 * As operações do escopo do usuário, pelo handler — a base da lista e a resposta com autoridade.
 * O escopo vai na chave (como no Dashboard de Contas): mudou o acesso da pessoa, a lista é pedida
 * de novo, e não fica a do acesso anterior.
 */
function useOperacoesDoEscopo() {
  const { all, empresaIds } = useUserEmpresaScope()
  return useQuery({
    queryKey: ['dashboard-preco', 'operacoes', all, empresaIds],
    queryFn: () => server.call<OperacaoDoEscopo[]>('operacoes', {}),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
  })
}

// ── A REDE INTEIRA, PARA QUEM TEM `dashboard-preco.ler-rede` ─────────────────
//
// Pedido do usuário (07/12/2026): os Diretores comparam todas as lojas; a Auditoria fica nas do
// próprio acesso. `ctx.operacoes()` é sempre o escopo de Empresa e a SDK não tem modo amplo para
// LISTAR, então a rede vem das RPCs do portal `operacoes_da_rede` e `empresas_da_rede` — as
// mesmas do Dashboard de Contas, criadas pelo time da GIA. Elas são `security definer`, só
// aceitam chave terminada em `.ler-rede` e conferem que QUEM CHAMA a tem; sem ela, vazio.
// (Não a tabela `gia.operacoes`: ela tem RLS por escopo e devolveria só as lojas do acesso.)
//
// ⚠️ Isto não é o gate: quem decide o que se lê é o servidor, que só aceita loja de fora do
// escopo para quem tem a mesma chave. Se as RPCs falharem ou não existirem no ambiente, sobra o
// escopo — a tela se comporta como antes.

const LER_REDE = 'dashboard-preco.ler-rede'

interface LinhaDeOperacao {
  operacao_ref: string
  nome_operacao: string | null
  empresa_id: number
}

interface LinhaDeEmpresa {
  empresa_id: number
  estado: string | null
  regiao_cb: string | null
}

function useOperacoesDaRede() {
  const { all } = useUserEmpresaScope()
  const lerRede = useCanAccess(LER_REDE)
  return useQuery({
    queryKey: ['dashboard-preco', 'operacoes', 'rede', lerRede, all],
    // Escopo total já vem inteiro do handler; sem a chave não há o que acrescentar.
    enabled: lerRede && !all,
    staleTime: 30 * 60_000,
    retry: 1,
    queryFn: async (): Promise<OperacaoDoEscopo[]> => {
      const [ops, emps] = await Promise.all([
        supabase.rpc('operacoes_da_rede', { p_permissao: LER_REDE }),
        supabase.rpc('empresas_da_rede', { p_permissao: LER_REDE }),
      ])
      if (ops.error) throw ops.error
      // Sem o cadastro, a loja entra sem estado nem região (cai em "Sem estado"/"Sem região").
      const porEmpresa = new Map(
        (((emps.error ? [] : emps.data) as unknown as LinhaDeEmpresa[] | null) ?? []).map((e) => [
          e.empresa_id,
          e,
        ])
      )
      return ((ops.data as unknown as LinhaDeOperacao[] | null) ?? []).map((o) => ({
        ref: o.operacao_ref,
        nome: o.nome_operacao ?? o.operacao_ref,
        estado: (porEmpresa.get(o.empresa_id)?.estado ?? '').trim().toUpperCase(),
        regiao: (porEmpresa.get(o.empresa_id)?.regiao_cb ?? '').trim(),
      }))
    },
  })
}

/**
 * As operações da barra de filtros: o escopo do usuário, mais a rede inteira para quem tem
 * `dashboard-preco.ler-rede`. A soma é pela ref normalizada, e a versão do ESCOPO ganha (é a que
 * o servidor confirma).
 */
export function useOperacoes() {
  const escopo = useOperacoesDoEscopo()
  const rede = useOperacoesDaRede()
  const data = useMemo<OperacaoDoEscopo[] | undefined>(() => {
    if (!escopo.data) return undefined
    const porRef = new Map<string, OperacaoDoEscopo>()
    for (const o of rede.data ?? []) porRef.set(o.ref.trim().toLowerCase(), o)
    for (const o of escopo.data) porRef.set(o.ref.trim().toLowerCase(), o)
    return [...porRef.values()]
  }, [escopo.data, rede.data])
  return {
    data,
    isLoading: escopo.isLoading || rede.isLoading,
    error: escopo.error,
    refetch: escopo.refetch,
  }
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
        lojas: consulta!.lojas,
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
