import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createServerClient } from '@gia-cb/sdk/server-client'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import type {
  ArquivoFatura,
  CorpoGravarDiario,
  CorpoGravarFaturas,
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
  RespostaGravarFaturas,
  RespostaPainel,
  RespostaPainelDias,
  TrocaMedidor,
} from '../types'

// `call(...)` chaveia o transporte sozinho: em dev bate no runner do `gia dev`
// (src/server/*.ts no Node); em prod, na Edge Function gerada pelo `gia pack`.
// Todo erro é guardado INTEIRO (com a `requisicao`) para a `MensagemErro` (padrão 11).
const server = createServerClient('acompanhamento-consumo')

const CHAVE = 'acompanhamento-consumo'
const LEITURA = { refetchOnWindowFocus: false, retry: false, staleTime: 60_000 } as const

// ── Consultas ──────────────────────────────────────────────────────────────

/** `ativo = false` não busca (a visão Detalhamento da aba Valores usa o faturamento daqui). */
export function usePainel(empresaId: number | null, de: string, ate: string, ativo = true) {
  return useQuery({
    queryKey: [CHAVE, 'painel', empresaId, de, ate],
    queryFn: () => server.call<RespostaPainel>('painel', { empresaId, de, ate }),
    enabled: empresaId !== null && ativo,
    ...LEITURA,
  })
}

/**
 * Os dias do período (a grade do Painel em **Diário**). Só busca com `ativo` (a chave do
 * cabeçalho em Diário); a chave começa com a do `painel`, então o que invalida o Painel
 * (gravar um dia, trocar de loja) invalida os dias junto.
 */
export function usePainelDias(empresaId: number | null, de: string, ate: string, ativo: boolean) {
  return useQuery({
    queryKey: [CHAVE, 'painel', empresaId, de, ate, 'dias'],
    queryFn: () => server.call<RespostaPainelDias>('painel-dias', { empresaId, de, ate }),
    enabled: empresaId !== null && ativo,
    ...LEITURA,
  })
}

export function useDiario(empresaId: number | null, mes: string | null) {
  return useQuery({
    queryKey: [CHAVE, 'diario', empresaId, mes],
    queryFn: () => server.call<RespostaDiario>('diario', { empresaId, mes }),
    enabled: empresaId !== null && mes !== null,
    ...LEITURA,
  })
}

export function useContas(empresaId: number | null, de: string, ate: string) {
  return useQuery({
    queryKey: [CHAVE, 'contas', empresaId, de, ate],
    queryFn: () => server.call<RespostaContas>('contas', { empresaId, de, ate }),
    enabled: empresaId !== null,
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

export function useAuditoria(empresaId: number | null, de: string, ate: string) {
  return useQuery({
    queryKey: [CHAVE, 'auditoria', empresaId, de, ate],
    queryFn: () => server.call<RespostaAuditoria>('auditoria', { empresaId, de, ate }),
    enabled: empresaId !== null,
    ...LEITURA,
  })
}

export function useConfiguracoes(empresaId: number | null, enabled = true) {
  return useQuery({
    queryKey: [CHAVE, 'configuracoes', empresaId],
    queryFn: () => server.call<RespostaConfiguracoes>('configuracoes', { empresaId }),
    enabled: enabled && empresaId !== null,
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
      empresaId: number
      config: EntradaConfiguracoes
      medidores: EntradaMedidor[]
    }) => server.call<RespostaConfiguracoes>('gravar-configuracoes', corpo),
    onSuccess: invalidar,
  })
}

export function useGravarConta() {
  const invalidar = useInvalidarLoja()
  return useMutation({
    mutationFn: (corpo: { empresaId: number; conta: EntradaConta }) =>
      server.call<RespostaGravarConta>('gravar-conta', corpo),
    onSuccess: invalidar,
  })
}

/** As faturas conferidas no assistente, de um ou mais meses, numa transação só. */
export function useGravarFaturas() {
  const invalidar = useInvalidarLoja()
  return useMutation({
    mutationFn: (corpo: CorpoGravarFaturas) =>
      server.call<RespostaGravarFaturas>('gravar-faturas', corpo),
    onSuccess: invalidar,
  })
}

/**
 * Tira o conteúdo da fatura do registro da chamada que falhou.
 *
 * O server-client guarda o corpo enviado (até 512 KB) no diário de falhas da aba, e o mesmo
 * objeto vai no `.requisicao` do erro — é o que a `MensagemErro` mostra em "Detalhes técnicos",
 * copia e baixa no diagnóstico. Com a fatura, isso levaria o arquivo inteiro em base64 (dados
 * do cliente e do fornecedor). Troca o conteúdo por um aviso com o tamanho; nome e tipo ficam
 * (ajudam o suporte). O console do navegador ainda mostra o corpo na hora da falha (o SDK
 * escreve antes de devolver o erro). Provisório até o SDK responder
 * `docs/questionamentos-sdk/Q-02-leitura-de-fatura-por-ia.md` (pergunta 7): apagar quando o SDK
 * deixar de escrever o corpo do pedido no console.
 */
function semConteudoDaFatura(erro: unknown): unknown {
  const req = (erro as { requisicao?: { corpoEnviado: string | null } } | null)?.requisicao
  if (!req || typeof req.corpoEnviado !== 'string') return erro
  try {
    const corpo = JSON.parse(req.corpoEnviado) as { arquivo?: Partial<ArquivoFatura> }
    const b64 = corpo.arquivo?.base64
    if (typeof b64 === 'string') {
      const bytes = Math.round((b64.length * 3) / 4)
      const tamanho = bytes < 1024 ? `${bytes} bytes` : `${Math.round(bytes / 1024)} KB`
      corpo.arquivo = { ...corpo.arquivo, base64: `[conteúdo da fatura omitido · ${tamanho}]` }
      req.corpoEnviado = JSON.stringify(corpo)
    }
  } catch {
    req.corpoEnviado = null
  }
  return erro
}

/** Uma fatura por chamada (padrão 14): a tela manda os arquivos um a um. */
/**
 * Modo de leitura (handler `modo-leitura`): `testeIa` = a variável
 * `ACOMPANHAMENTO_CONSUMO_TESTE_IA` está ligada e toda fatura vai à IA. Lido uma vez por
 * sessão; se falhar, segue o normal (modelos primeiro).
 */
const MODO_LEITURA = {
  queryKey: ['acompanhamento-consumo', 'modo-leitura'],
  queryFn: () => server.call<{ testeIa: boolean }>('modo-leitura', {}),
  staleTime: Infinity,
  retry: false,
} as const

export function useModoLeitura() {
  const qc = useQueryClient()
  const consulta = useQuery(MODO_LEITURA)
  return {
    testeIa: consulta.data?.testeIa === true,
    /** Para a leitura esperar a resposta antes de escolher o caminho. */
    obter: () =>
      qc
        .fetchQuery(MODO_LEITURA)
        .then((r) => r.testeIa === true)
        .catch(() => false),
  }
}

export function useLerFatura() {
  return useMutation({
    /** `motivo`: por que a fatura foi para a IA (só vai para o log do servidor). */
    mutationFn: (corpo: { empresaId: number; arquivo: ArquivoFatura; motivo?: string }) =>
      server.call<LeituraFatura>('ler-fatura', corpo).catch((e: unknown) => {
        throw semConteudoDaFatura(e)
      }),
  })
}

// ── Lojas ──────────────────────────────────────────────────────────────────

const LER_REDE = 'acompanhamento-consumo.ler-rede'

/**
 * As lojas do escopo (handler `lojas`: as Empresas com o código TS2 no cadastro) e, para
 * quem tem `.ler-rede`, os códigos de loja do DW (handler `lojas-rede`) — a rede só serve à
 * Análise de Água. Loja da rede fora do escopo aparece pelo código (o SDK não dá o nome
 * dela — Q-03). Se a lista da rede falhar, sobra o escopo.
 */
export function useLojas() {
  const escopo = useQuery({
    queryKey: [CHAVE, 'lojas', 'escopo'],
    queryFn: () => server.call<{ empresaId: number; ref: string; nome: string }[]>('lojas'),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  })
  const lerRede = useCanAccess(LER_REDE)
  const rede = useQuery({
    queryKey: [CHAVE, 'lojas', 'rede', lerRede],
    enabled: lerRede,
    staleTime: 30 * 60_000,
    retry: 1,
    queryFn: () => server.call<string[]>('lojas-rede'),
  })
  const doEscopo = useMemo<LojaOpcao[]>(
    () =>
      (escopo.data ?? []).map((o) => ({
        empresaId: o.empresaId,
        ref: o.ref,
        nome: o.nome || o.ref,
        daRede: false,
      })),
    [escopo.data]
  )
  const todas = useMemo<LojaOpcao[]>(() => {
    const porRef = new Map<string, LojaOpcao>()
    for (const ref of rede.data ?? [])
      porRef.set(ref.trim().toLowerCase(), { empresaId: null, ref, nome: ref, daRede: true })
    for (const o of doEscopo) porRef.set(o.ref.trim().toLowerCase(), o)
    return [...porRef.values()].sort((a, b) =>
      a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })
    )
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
