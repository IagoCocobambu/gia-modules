import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createServerClient } from '@gia-cb/sdk/server-client'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import { supabase } from '@gia-cb/sdk/supabase'
import type {
  ArquivoFatura,
  CorpoGravarDiario,
  CorpoGravarTroca,
  EntradaConfiguracoes,
  EntradaConta,
  EntradaMedidor,
  LeituraFatura,
  LojaOpcao,
  RespostaAnaliseAgua,
  RespostaAuditoria,
  RespostaConfiguracoes,
  RespostaContas,
  RespostaDiario,
  RespostaGravarConta,
  RespostaGravarDiario,
  RespostaPainel,
  TrocaMedidor,
} from '../types'

// `call(...)` chaveia o transporte sozinho: em dev bate no runner do `gia dev`
// (src/server/*.ts no Node); em prod, na Edge Function gerada pelo `gia pack`.
// Todo erro é guardado INTEIRO (com a `requisicao`) para a `MensagemErro` (padrão 11).
const server = createServerClient('acompanhamento-consumo')

const CHAVE = 'acompanhamento-consumo'
const LEITURA = { refetchOnWindowFocus: false, retry: false, staleTime: 60_000 } as const

// ── Consultas ──────────────────────────────────────────────────────────────

export function usePainel(locRef: string | null, de: string, ate: string) {
  return useQuery({
    queryKey: [CHAVE, 'painel', locRef, de, ate],
    queryFn: () => server.call<RespostaPainel>('painel', { locRef, de, ate }),
    enabled: locRef !== null,
    ...LEITURA,
  })
}

export function useDiario(locRef: string | null, mes: string | null) {
  return useQuery({
    queryKey: [CHAVE, 'diario', locRef, mes],
    queryFn: () => server.call<RespostaDiario>('diario', { locRef, mes }),
    enabled: locRef !== null && mes !== null,
    ...LEITURA,
  })
}

export function useContas(locRef: string | null, de: string, ate: string) {
  return useQuery({
    queryKey: [CHAVE, 'contas', locRef, de, ate],
    queryFn: () => server.call<RespostaContas>('contas', { locRef, de, ate }),
    enabled: locRef !== null,
    ...LEITURA,
  })
}

export function useAnaliseAgua(lojas: string[], de: string, ate: string, enabled: boolean) {
  return useQuery({
    queryKey: [CHAVE, 'analise-agua', [...lojas].sort().join(','), de, ate],
    queryFn: () => server.call<RespostaAnaliseAgua>('analise-agua', { lojas, de, ate }),
    enabled: enabled && lojas.length > 0,
    ...LEITURA,
  })
}

export function useAuditoria(locRef: string | null, de: string, ate: string) {
  return useQuery({
    queryKey: [CHAVE, 'auditoria', locRef, de, ate],
    queryFn: () => server.call<RespostaAuditoria>('auditoria', { locRef, de, ate }),
    enabled: locRef !== null,
    ...LEITURA,
  })
}

export function useConfiguracoes(locRef: string | null, enabled = true) {
  return useQuery({
    queryKey: [CHAVE, 'configuracoes', locRef],
    queryFn: () => server.call<RespostaConfiguracoes>('configuracoes', { locRef }),
    enabled: enabled && locRef !== null,
    ...LEITURA,
  })
}

// ── Gravações ──────────────────────────────────────────────────────────────
// Toda gravação invalida as consultas da loja: o recálculo mexe no diário, no resumo
// (Painel, Análise de Água) e na auditoria.

function useInvalidarLoja() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [CHAVE] })
}

export function useGravarDiario() {
  const invalidar = useInvalidarLoja()
  return useMutation({
    mutationFn: (corpo: CorpoGravarDiario) =>
      server.call<RespostaGravarDiario>('gravar-diario', corpo),
    onSuccess: invalidar,
  })
}

export function useGravarTroca() {
  const invalidar = useInvalidarLoja()
  return useMutation({
    mutationFn: (corpo: CorpoGravarTroca) =>
      server.call<{ trocas: TrocaMedidor[] }>('gravar-troca', corpo),
    onSuccess: invalidar,
  })
}

export function useGravarConfiguracoes() {
  const invalidar = useInvalidarLoja()
  return useMutation({
    mutationFn: (corpo: {
      locRef: string
      config: EntradaConfiguracoes
      medidores: EntradaMedidor[]
    }) => server.call<RespostaConfiguracoes>('gravar-configuracoes', corpo),
    onSuccess: invalidar,
  })
}

export function useGravarConta() {
  const invalidar = useInvalidarLoja()
  return useMutation({
    mutationFn: (corpo: { locRef: string; conta: EntradaConta }) =>
      server.call<RespostaGravarConta>('gravar-conta', corpo),
    onSuccess: invalidar,
  })
}

/** Uma fatura por chamada (padrão 14): a tela manda os arquivos um a um. */
export function useLerFatura() {
  return useMutation({
    mutationFn: (corpo: { locRef: string; arquivo: ArquivoFatura }) =>
      server.call<LeituraFatura>('ler-fatura', corpo),
  })
}

// ── Lojas ──────────────────────────────────────────────────────────────────

const LER_REDE = 'acompanhamento-consumo.ler-rede'

interface LinhaDeOperacao {
  operacao_ref: string
  nome_operacao: string | null
}

/**
 * As lojas do escopo (handler `lojas`, o `ctx.operacoes()`) e, para quem tem `.ler-rede`, as da rede
 * inteira (RPC `operacoes_da_rede` do portal — o mesmo caminho do `dashboard-preco`). A
 * rede só serve à Análise de Água; o servidor confere cada loja com
 * `requireOperacao(ref, { modo: 'leitura' })`. Se a RPC falhar, sobra o escopo.
 */
export function useLojas() {
  const escopo = useQuery({
    queryKey: [CHAVE, 'lojas', 'escopo'],
    queryFn: () => server.call<{ ref: string; nome: string }[]>('lojas'),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  })
  const lerRede = useCanAccess(LER_REDE)
  const rede = useQuery({
    queryKey: [CHAVE, 'lojas', 'rede', lerRede],
    enabled: lerRede,
    staleTime: 30 * 60_000,
    retry: 1,
    queryFn: async () => {
      const r = await supabase.rpc('operacoes_da_rede', { p_permissao: LER_REDE })
      if (r.error) throw r.error
      return (r.data as unknown as LinhaDeOperacao[] | null) ?? []
    },
  })
  const doEscopo = useMemo<LojaOpcao[]>(
    () => (escopo.data ?? []).map((o) => ({ ref: o.ref, nome: o.nome || o.ref, daRede: false })),
    [escopo.data]
  )
  const todas = useMemo<LojaOpcao[]>(() => {
    const porRef = new Map<string, LojaOpcao>()
    for (const o of rede.data ?? [])
      porRef.set(o.operacao_ref.trim().toLowerCase(), {
        ref: o.operacao_ref,
        nome: o.nome_operacao ?? o.operacao_ref,
        daRede: true,
      })
    for (const o of doEscopo) porRef.set(o.ref.trim().toLowerCase(), o)
    return [...porRef.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [doEscopo, rede.data])
  return {
    /** Lojas do escopo (todas as abas). */
    escopo: doEscopo,
    /** Escopo + rede (Análise de Água). */
    todas,
    isLoading: escopo.isLoading,
    error: escopo.error,
  }
}
