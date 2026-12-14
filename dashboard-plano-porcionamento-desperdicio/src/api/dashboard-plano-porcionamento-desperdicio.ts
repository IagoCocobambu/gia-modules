import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import { createServerClient } from '@gia-cb/sdk/server-client'
import { supabase } from '@gia-cb/sdk/supabase'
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

/** A linha da RPC `public.empresas_da_rede` do portal (só os campos usados). */
interface EmpresaDaRede {
  nome_fantasia: string | null
  estado: string | null
  regiao_cb: string | null
}

/**
 * Nome, região e estado das Empresas da rede inteira, por número de loja — só para quem tem a
 * `.ler-rede`. O DW guarda só o código da operação (`49 conc`), e o `ctx.empresas()` do handler
 * traz só o cadastro do acesso: a loja de fora chegaria sem nome e sem região (padrão 24, como no
 * dashboard-contas). Sem a RPC no ambiente, fica o que o handler mandou.
 */
function useCadastroDaRede() {
  const lerRede = useCanAccess(`${CHAVE}.ler-rede`)
  return useQuery({
    queryKey: [CHAVE, 'empresas-da-rede', lerRede],
    enabled: lerRede,
    staleTime: 30 * 60_000,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('empresas_da_rede', {
        p_permissao: `${CHAVE}.ler-rede`,
      })
      if (error) throw error
      const porNumero = new Map<number, { nome: string; regiao: string; uf: string }>()
      for (const e of (data as unknown as EmpresaDaRede[] | null) ?? []) {
        const nome = (e.nome_fantasia ?? '').trim()
        const m = /^\s*(\d+)\s*\./.exec(nome)
        if (!m || porNumero.has(Number(m[1]))) continue
        porNumero.set(Number(m[1]), {
          nome,
          regiao: (e.regiao_cb ?? '').trim().toUpperCase(),
          uf: (e.estado ?? '').trim().toUpperCase(),
        })
      }
      return porNumero
    },
  })
}

/** Lojas e meses da barra de filtros (handler `lojas`), com o nome da rede nas lojas de fora. */
export function useLojas() {
  const consulta = useQuery({
    queryKey: [CHAVE, 'lojas'],
    queryFn: () => server.call<LojasResposta>('lojas'),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const rede = useCadastroDaRede()
  const data = useMemo<LojasResposta | undefined>(() => {
    if (!consulta.data || !rede.data) return consulta.data
    return {
      ...consulta.data,
      lojas: consulta.data.lojas.map((l) => {
        // O cadastro do acesso (do handler) ganha; a rede só completa a loja de fora.
        if (l.doAcesso) return l
        const c = rede.data.get(l.numero)
        return c
          ? { ...l, nome: c.nome || l.nome, regiao: l.regiao || c.regiao, uf: l.uf || c.uf }
          : l
      }),
    }
  }, [consulta.data, rede.data])
  return { ...consulta, data }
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
