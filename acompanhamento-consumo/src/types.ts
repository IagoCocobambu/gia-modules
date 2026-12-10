// Tipos da tela. O formato é o que os handlers de `src/server/` devolvem (cada handler
// repete as interfaces dele, porque só pode importar de `@gia-cb/sdk/server`): mudou aqui,
// muda no handler.
//
// Convenções:
// - mês `AAAA-MM`, data `AAAA-MM-DD`, hora `HH:MM`;
// - `null` = sem dado (nunca zero no lugar de vazio);
// - evolução e porcentagens em FRAÇÃO (0,122 = 12,2%), menos metas e limites de cor, que
//   são guardados em pontos percentuais (95 = 95%), como no DW.

import type { Utilidade } from './helpers'

export type { Utilidade } from './helpers'

/** Um número por utilidade. */
export type PorUtilidade<T = number | null> = Record<Utilidade, T>

// ── Configurações da loja ────────────────────────────────────────────────────

export interface Configuracoes {
  /** A loja já tem configuração gravada (sem ela, valem os padrões). */
  existe: boolean
  /** % da meta sobre o último trimestre (antiga R9). Fora da tela desde 10/12/2026; regravado como está. */
  metas: PorUtilidade<number>
  /** Meta por dia (R9/R10), na unidade da utilidade — a coluna da antiga referência diária. 0 = sem meta. */
  referencias: PorUtilidade<number>
  /** Tolerância de cor do mapa de calor, em % (R10). Padrão 5. */
  limites: PorUtilidade<number>
  /** `true` = a loja digita o consumo; `false` = digita a leitura (R1/R2). */
  lancarConsumo: PorUtilidade<boolean>
  /** Relógios de água (até 5) somados no total (R4). */
  multiAgua: boolean
  nomesAgua: string[]
  /** Relógios de gás de cozinha (até 2) somados no total (R4). */
  multiGasCozinha: boolean
  nomesGasCozinha: string[]
  /** Medidores internos de energia: ligados (com ao menos um ativo), o total de energia é a soma deles (R4). */
  multiEnergia: boolean
  /** Metas diárias de referência da loja (guardadas como no DW). */
  aguaMensal: number
  aguaDiario: number
  gasCozinhaDiario: number
  atualizadoPor: string | null
  atualizadoEm: string | null
}

export interface MedidorEnergia {
  id: number
  nome: string
  ordem: number
  ativo: boolean
  lancarConsumo: boolean
  desativadoEm: string | null
  desativadoPor: string | null
}

export interface RespostaConfiguracoes {
  config: Configuracoes
  medidores: MedidorEnergia[]
}

export interface EntradaMedidor {
  id?: number
  nome: string
  ordem: number
  ativo: boolean
  lancarConsumo: boolean
}

export type EntradaConfiguracoes = Omit<Configuracoes, 'existe' | 'atualizadoPor' | 'atualizadoEm'>

// ── Painel ─────────────────────────────────────────────────────────────────

export interface ResumoMes {
  mes: string
  /** Total do mês por utilidade; `null` = mês sem lançamento. */
  consumo: PorUtilidade
  /** Dias com consumo lançado no Diário, por utilidade (a média por dia da chave Diário). */
  dias: PorUtilidade<number>
  /** Faturamento do mês (R$); `null` = não veio (R24). */
  faturamento: number | null
}

/** Consumo do último dia lançado de uma utilidade (no último mês do período). */
export interface DiaConsumo {
  /** `AAAA-MM-DD` */
  data: string
  consumo: number
}

/** Um dia lançado no período (grade do Painel em Diário, acordeão de meses e dias). */
export interface DiaDoPainel {
  /** `AAAA-MM-DD` */
  data: string
  consumo: PorUtilidade
}

export interface RespostaPainelDias {
  dias: DiaDoPainel[]
}

export interface RespostaPainel {
  meses: ResumoMes[]
  /** Os mesmos meses, um ano antes. */
  anteriores: ResumoMes[]
  config: Configuracoes
  /** Último dia com consumo de cada utilidade no último mês do período (`null` = nenhum). */
  ultimoDia: PorUtilidade<DiaConsumo | null>
}

// ── Diário ─────────────────────────────────────────────────────────────────

export interface Relogios {
  leitura: (number | null)[]
  consumo: (number | null)[]
  evolucao: (number | null)[]
}

export interface LeituraMedidor {
  medidorId: number
  leitura: number | null
  /** Só no modo consumo (no modo leitura a tela calcula). */
  consumo: number | null
}

export interface LancamentoDia {
  id: number
  data: string
  hora: string | null
  /** Quem leu o relógio (texto livre — R25). */
  responsavel: string
  /** Login de quem gravou. */
  usuario: string
  alteradoEm: string | null
  leitura: PorUtilidade
  consumo: PorUtilidade
  /** Fração. */
  evolucao: PorUtilidade
  relogiosAgua: Relogios
  relogiosGasCozinha: Relogios
  medidores: LeituraMedidor[]
}

export interface RespostaDiario {
  mes: string
  dias: LancamentoDia[]
  /** O último lançamento antes do mês (para o consumo do dia 1 e o aviso da R14). */
  anterior: LancamentoDia | null
  /** Os últimos 15 consumos positivos de cada utilidade até o fim do mês (aviso da R11). */
  recentes: PorUtilidade<number[]>
  config: Configuracoes
  medidores: MedidorEnergia[]
  trocas: TrocaMedidor[]
}

/** O que a tela manda ao salvar um dia. `valores` é leitura ou consumo, conforme o modo. */
export interface EntradaDia {
  id?: number
  data: string
  hora: string
  responsavel: string
  valores: PorUtilidade
  /** Com relógios de água ligados (5 posições). */
  relogiosAgua?: (number | null)[]
  /** Com relógios de gás de cozinha ligados (2 posições). */
  relogiosGasCozinha?: (number | null)[]
  /** Com medidores internos de energia ligados. */
  medidores?: { medidorId: number; valor: number | null }[]
}

export type CorpoGravarDiario =
  | { empresaId: number; acao: 'salvar'; dia: EntradaDia; substituir?: boolean }
  | { empresaId: number; acao: 'importar'; dias: EntradaDia[] }
  | { empresaId: number; acao: 'excluir'; id: number }

export interface RespostaGravarDiario {
  gravados: number
  /** Meses recalculados (`AAAA-MM`). */
  meses: string[]
}

// ── Trocas de medidor ───────────────────────────────────────────────────────

export interface TrocaMedidor {
  id: number
  utilidade: Utilidade
  data: string
  leituraAntiga: number | null
  leituraNova: number | null
  /** antiga − nova (só registro — R15). */
  diferenca: number | null
  observacao: string
  usuario: string
  ativo: boolean
  alteradoEm: string | null
}

export interface EntradaTroca {
  id?: number
  utilidade: Utilidade
  data: string
  leituraAntiga: number
  leituraNova: number
  observacao: string
}

export type CorpoGravarTroca =
  | { empresaId: number; acao: 'salvar'; troca: EntradaTroca }
  | { empresaId: number; acao: 'excluir'; id: number }

// ── Valores de conta ────────────────────────────────────────────────────────

export interface Fatura {
  utilidade: Utilidade
  /** Mês de referência da conta. */
  mesReferencia: string
  inicio: string
  fim: string
  /** Energia: concessionária + mercado livre. */
  consumo: number | null
  valor: number | null
}

export interface ContaMes {
  id: number
  /** Mês de pagamento. */
  mes: string
  /** Energia = concessionária (o mercado livre vem à parte). */
  valores: PorUtilidade
  consumos: PorUtilidade
  valorEnergiaML: number | null
  consumoEnergiaML: number | null
  /** Tarifa = valor ÷ consumo; energia = (conc. + ML) ÷ (conc. + ML), como gravada no DW. */
  tarifas: PorUtilidade
  faturas: Fatura[]
  usuario: string
  alteradoEm: string | null
}

export interface FaturaComPagamento extends Fatura {
  /** Mês de pagamento da conta-mãe. */
  mesPagamento: string
}

export interface RespostaContas {
  /** Contas com pagamento no período. */
  contas: ContaMes[]
  /** Faturas com referência no período e no mesmo período do ano anterior (Desvios). */
  faturas: FaturaComPagamento[]
}

export interface EntradaConta {
  /** Mês de pagamento. */
  mes: string
  /** `true` no cadastro novo: recusa se o mês já tem conta. */
  novo: boolean
  valores: PorUtilidade
  consumos: PorUtilidade
  valorEnergiaML: number | null
  consumoEnergiaML: number | null
  faturas: { utilidade: Utilidade; mesReferencia: string; inicio: string; fim: string }[]
  /** `ia` quando o formulário veio da leitura por IA e a pessoa aprovou (R20). */
  origem: 'manual' | 'ia'
}

export interface RespostaGravarConta {
  id: number
  mes: string
}

/** O que a IA leu de uma fatura. Campo que ela não leu vem `null` (a tela destaca). */
/** Corpo do `gravar-faturas` (assistente de faturas): as faturas conferidas, por mês de pagamento. */
export interface CorpoGravarFaturas {
  empresaId: number
  meses: {
    mes: string
    faturas: {
      utilidade: Utilidade
      mercadoLivre: boolean
      mesReferencia: string
      inicio: string
      fim: string
      consumo: number
      valor: number
    }[]
  }[]
}

export interface RespostaGravarFaturas {
  meses: { mes: string; id: number; novo: boolean }[]
}

export interface LeituraFatura {
  arquivo: string
  utilidade: Utilidade | null
  mesPagamento: string | null
  mesReferencia: string | null
  inicio: string | null
  fim: string | null
  consumo: number | null
  valor: number | null
  /** Energia do mercado livre (vai no par ML da conta). */
  mercadoLivre: boolean
  observacao: string | null
}

export interface ArquivoFatura {
  nome: string
  tipo: string
  /** Conteúdo em base64 (sem o prefixo `data:`). */
  base64: string
}

// ── Análise de Água ─────────────────────────────────────────────────────────

export interface SeriesAgua {
  consumoDiario: number | null
  consumoConta: number | null
  valorConta: number | null
  faturamento: number | null
}

export interface AnaliseAguaLoja {
  ref: string
  atual: SeriesAgua
  anterior: SeriesAgua
}

export interface RespostaAnaliseAgua {
  lojas: AnaliseAguaLoja[]
}

// ── Auditoria ──────────────────────────────────────────────────────────────

export type TelaAuditoria = 'diario' | 'faturas' | 'configuracoes' | 'trocas'

export interface MudancaAuditoria {
  campo: string
  rotulo: string
  antes: string
  depois: string
}

export interface EventoAuditoria {
  id: number
  usuario: string
  tela: TelaAuditoria | string
  acao: string
  resumo: string
  mudancas: MudancaAuditoria[]
  /** Leitura por IA aprovada (R20). */
  origemIa: boolean
  criadoEm: string
}

export interface RespostaAuditoria {
  eventos: EventoAuditoria[]
  /** Passou de 1.000 eventos: a lista mostra os mais novos. */
  limitado: boolean
}

// ── Lojas ──────────────────────────────────────────────────────────────────

export interface LojaOpcao {
  /** Empresa do cadastro; `null` = loja da rede fora do escopo (só o código). */
  empresaId: number | null
  /** Código da loja no DW (`loc_ref` = vínculo TS2 da Empresa). */
  ref: string
  nome: string
  /** Fora do escopo (só com `.ler-rede`, na Análise de Água). */
  daRede: boolean
}

// ── Tela ───────────────────────────────────────────────────────────────────

/** A pesquisa na tela: loja e período valem para todas as abas (D30). */
export interface Consulta {
  /** A Empresa pesquisada (o servidor busca o código TS2 dela no cadastro). */
  empresaId: number
  /** Código da loja no DW (TS2) — a Análise de Água compara lojas por ele. */
  ref: string
  nomeLoja: string
  /** Mês inicial e final, `AAAA-MM` (até 12 meses, sem passar do mês atual). */
  de: string
  ate: string
}

export type AbaId = 'painel' | 'diario' | 'valores' | 'agua' | 'auditoria'

/** O que toda aba recebe da tela. */
/**
 * O que o módulo mostra: a razão por R$ 1.000 vendidos ou o consumo. Uma chave só, no
 * cabeçalho do módulo (pedido da diretoria, 10/12/2026).
 */
export type Medida = 'razao' | 'consumo'

/**
 * Mensal (o mês inteiro) ou Diário (média por dia: consumo do mês ÷ dias lançados). Segunda
 * chave do cabeçalho (pedido da diretoria, 10/12/2026).
 */
export type Escala = 'mensal' | 'diario'

export interface PropsAba {
  consulta: Consulta
  /** A chave do cabeçalho: Por R$ 1.000 ou Consumo. */
  medida: Medida
  /** A segunda chave do cabeçalho: Mensal ou Diário. */
  escala: Escala
  /** Layout de celular (área do módulo < 768 px). */
  compacto: boolean
  /** Quantas linhas a aba mostra agora (contador da barra de abas — padrão 7). */
  onTotalRegistros: (n: number) => void
}
