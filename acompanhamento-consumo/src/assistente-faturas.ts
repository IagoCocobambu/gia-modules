// Assistente de faturas (aba Valores de conta, R20): cada fatura é lida pelo modelo da
// concessionária (PDF com texto, `src/leitura-pdf/`) ou, se nenhum servir, pela IA, e preenche os campos;
// a pessoa confere uma fatura por passo e, no último, grava tudo de uma vez
// (handler `gravar-faturas`). Funções puras: estado de cada passo, validação, grupos por mês
// de pagamento e o corpo do envio.

import { fmtData, fmtMes, fmtMoeda, ROTULO_UTILIDADE, type Utilidade } from './helpers'
import { lerNumero, numeroParaTexto } from './numero-digitado'
import type { CorpoGravarFaturas, LeituraFatura } from './types'

/** Os campos de uma fatura no assistente (texto, como digitado). */
export interface CamposFatura {
  utilidade: Utilidade | ''
  /** Energia do mercado livre (fatura da comercializadora). */
  mercadoLivre: boolean
  /** `AAAA-MM`. */
  mesPagamento: string
  /** `AAAA-MM`. */
  mesReferencia: string
  /** `AAAA-MM-DD`. */
  inicio: string
  fim: string
  consumo: string
  valor: string
}

export type CampoFatura = Exclude<keyof CamposFatura, 'mercadoLivre'>

export const CAMPOS_OBRIGATORIOS: CampoFatura[] = [
  'utilidade',
  'mesPagamento',
  'mesReferencia',
  'inicio',
  'fim',
  'consumo',
  'valor',
]

export const ROTULO_CAMPO: Record<CampoFatura, string> = {
  utilidade: 'Utilidade',
  mesPagamento: 'Mês de pagamento',
  mesReferencia: 'Mês de referência',
  inicio: 'Início da leitura',
  fim: 'Fim da leitura',
  consumo: 'Consumo',
  valor: 'Valor',
}

/** Situação da leitura por IA de um arquivo. */
export type SituacaoLeitura = 'aguardando' | 'lendo' | 'lida' | 'erro'

export interface FaturaNoAssistente {
  id: number
  arquivo: File
  /** Tipo aceito (`application/pdf`, `image/jpeg`…). */
  tipo: string
  /** Endereço local do arquivo para a prévia (`URL.createObjectURL`). */
  url: string
  leitura: SituacaoLeitura
  /** Erro da leitura (inteiro, para a `MensagemErro`). */
  erro?: unknown
  /** Nova tentativa automática em curso (a IA estava sobrecarregada): 1, 2, 3. */
  tentativa?: number
  /** A leitura em curso está na IA (o modelo não serviu). */
  naIa?: boolean
  /** Quem leu: o nome do modelo (ex.: "Comgás") ou `'ia'`. */
  lidaPor?: string
  /** Ler de novo: vai direto à IA (o modelo leria igual). */
  lerComIa?: boolean
  /**
   * Lida pela IA: a pessoa marcou que conferiu os campos com a fatura. Sem isso a fatura não é
   * confirmada — a IA pode errar e o valor gravado entra nos indicadores da loja.
   */
  conferiuIa?: boolean
  campos: CamposFatura
  /** Campos que a leitura preencheu (marcados na tela até a pessoa mudar). */
  lidos: CampoFatura[]
  /** O que a IA anotou (ex.: nota de GLP sem período). */
  observacao: string | null
  conferida: boolean
}

/** Estado de um passo (os selos do rodapé). */
export type EstadoPasso = 'lendo' | 'pronta' | 'atencao' | 'falhou' | 'conferida'

export const ROTULO_ESTADO: Record<EstadoPasso, string> = {
  lendo: 'lendo a fatura',
  pronta: 'pronta para conferir',
  atencao: 'falta campo',
  falhou: 'a IA não leu: preencha à mão',
  conferida: 'conferida',
}

export const CAMPOS_VAZIOS: CamposFatura = {
  utilidade: '',
  mercadoLivre: false,
  mesPagamento: '',
  mesReferencia: '',
  inicio: '',
  fim: '',
  consumo: '',
  valor: '',
}

const RE_MES = /^\d{4}-(0[1-9]|1[0-2])$/
const RE_DATA = /^\d{4}-\d{2}-\d{2}$/

/** O que a IA leu → campos do assistente (e quais ela preencheu). */
export function camposDaLeitura(l: LeituraFatura): { campos: CamposFatura; lidos: CampoFatura[] } {
  const campos: CamposFatura = {
    utilidade: l.utilidade ?? '',
    mercadoLivre: l.utilidade === 'energia' && l.mercadoLivre,
    mesPagamento: l.mesPagamento && RE_MES.test(l.mesPagamento) ? l.mesPagamento : '',
    mesReferencia: l.mesReferencia && RE_MES.test(l.mesReferencia) ? l.mesReferencia : '',
    inicio: l.inicio && RE_DATA.test(l.inicio) ? l.inicio : '',
    fim: l.fim && RE_DATA.test(l.fim) ? l.fim : '',
    consumo: l.consumo !== null && Number.isFinite(l.consumo) ? numeroParaTexto(l.consumo) : '',
    valor: l.valor !== null && Number.isFinite(l.valor) ? numeroParaTexto(l.valor) : '',
  }
  const lidos = CAMPOS_OBRIGATORIOS.filter((k) => campos[k] !== '')
  return { campos, lidos }
}

/**
 * A pessoa mexeu nos campos depois da leitura: preencheu à mão ou trocou o que a IA leu
 * (`lidos` perde o campo quando ele muda). Campo lido e apagado não conta — ler de novo o
 * devolve.
 */
export function mexeuNosCampos(f: Pick<FaturaNoAssistente, 'campos' | 'lidos'>): boolean {
  return CAMPOS_OBRIGATORIOS.some((k) => !f.lidos.includes(k) && String(f.campos[k]).trim() !== '')
}

/**
 * Erros de uma fatura (vazio = pode confirmar). Campo obrigatório vazio entra como
 * `'falta'`; os outros, com a frase do problema.
 */
export function errosDaFatura(
  c: CamposFatura,
  mesAtual: string
): Partial<Record<CampoFatura, string>> {
  const e: Partial<Record<CampoFatura, string>> = {}
  for (const k of CAMPOS_OBRIGATORIOS) if (String(c[k]).trim() === '') e[k] = 'falta'
  if (c.mesPagamento && !RE_MES.test(c.mesPagamento)) e.mesPagamento = 'Mês inválido.'
  else if (c.mesPagamento && c.mesPagamento > mesAtual)
    e.mesPagamento = 'O mês de pagamento não pode ser futuro.'
  if (c.mesReferencia && !RE_MES.test(c.mesReferencia)) e.mesReferencia = 'Mês inválido.'
  if (c.inicio && !RE_DATA.test(c.inicio)) e.inicio = 'Data inválida.'
  if (c.fim && !RE_DATA.test(c.fim)) e.fim = 'Data inválida.'
  else if (c.inicio && c.fim && RE_DATA.test(c.inicio) && c.fim < c.inicio)
    e.fim = 'O fim da leitura não pode ser antes do início.'
  for (const k of ['consumo', 'valor'] as const) {
    if (!c[k].trim()) continue
    const n = lerNumero(c[k])
    if (n === undefined) e[k] = 'Número inválido.'
    else if (n !== null && n < 0) e[k] = 'Não pode ser negativo.'
  }
  return e
}

export function estadoDoPasso(f: FaturaNoAssistente, mesAtual: string): EstadoPasso {
  if (f.leitura === 'aguardando' || f.leitura === 'lendo') return 'lendo'
  const temErro = Object.keys(errosDaFatura(f.campos, mesAtual)).length > 0
  if (f.conferida && !temErro) return 'conferida'
  if (f.leitura === 'erro') return temErro ? 'falhou' : 'pronta'
  return temErro ? 'atencao' : 'pronta'
}

/** Nome curto da fatura: a utilidade (energia livre à parte) ou o arquivo. */
export function nomeDaFatura(c: CamposFatura): string {
  if (!c.utilidade) return 'Fatura sem utilidade'
  if (c.utilidade === 'energia') return c.mercadoLivre ? 'Energia (mercado livre)' : 'Energia'
  return ROTULO_UTILIDADE[c.utilidade]
}

/**
 * Utilidades em que as notas do mês **somam** (pedido do usuário, 10/12/2026): o gás é
 * comprado mais de uma vez no mês. Energia e água: a segunda fatura do mês troca a primeira.
 */
export const somaNoMes = (u: CamposFatura['utilidade']) => u === 'gasCozinha' || u === 'gasAr'

/** Chave que não pode repetir no mesmo mês de pagamento (o gás pode: as notas somam). */
const chaveUtilidade = (c: CamposFatura) =>
  c.utilidade === 'energia' && c.mercadoLivre ? 'energia:ml' : c.utilidade

export interface GrupoDoMes {
  /** `AAAA-MM` ou `''` (sem mês de pagamento). */
  mes: string
  itens: { f: FaturaNoAssistente; indice: number }[]
  total: number
}

/** As faturas por mês de pagamento (cada mês é uma conta), do mais novo ao mais antigo. */
export function gruposPorMes(faturas: FaturaNoAssistente[]): GrupoDoMes[] {
  const mapa = new Map<string, GrupoDoMes>()
  faturas.forEach((f, indice) => {
    const mes = RE_MES.test(f.campos.mesPagamento) ? f.campos.mesPagamento : ''
    const g = mapa.get(mes) ?? { mes, itens: [], total: 0 }
    g.itens.push({ f, indice })
    const v = lerNumero(f.campos.valor)
    if (typeof v === 'number') g.total += v
    mapa.set(mes, g)
  })
  return [...mapa.values()].sort((a, b) => (b.mes || '0').localeCompare(a.mes || '0'))
}

/**
 * Faturas repetidas que travam o envio:
 * - energia e água: mesma utilidade (e parcela da energia) no mesmo mês de pagamento;
 * - gás: a MESMA nota duas vezes (mesma utilidade, início, fim, consumo e valor), em qualquer
 *   mês do envio — as notas de gás somam, e a repetida contaria em dobro. É a mesma regra que
 *   o servidor aplica a uma nota já gravada (gravar-faturas).
 */
export function repetidas(faturas: FaturaNoAssistente[]): string[] {
  const avisos: string[] = []
  for (const g of gruposPorMes(faturas)) {
    if (!g.mes) continue
    const vistas = new Map<string, number>()
    for (const { f, indice } of g.itens) {
      if (!f.campos.utilidade || somaNoMes(f.campos.utilidade)) continue
      const k = chaveUtilidade(f.campos)
      const antes = vistas.get(k)
      if (antes !== undefined)
        avisos.push(
          `Faturas ${antes + 1} e ${indice + 1}: duas de ${nomeDaFatura(f.campos).toLowerCase()} em ${fmtMes(g.mes)}. Fica uma por mês — corrija o mês de pagamento de uma delas ou tire uma do envio.`
        )
      else vistas.set(k, indice)
    }
  }
  const notasDeGas = new Map<string, number>()
  faturas.forEach((f, indice) => {
    const c = f.campos
    if (!somaNoMes(c.utilidade)) return
    const consumo = lerNumero(c.consumo)
    const valor = lerNumero(c.valor)
    if (!c.inicio || !c.fim || typeof consumo !== 'number' || typeof valor !== 'number') return
    const k = [c.utilidade, c.inicio, c.fim, consumo, valor].join('|')
    const antes = notasDeGas.get(k)
    if (antes === undefined) {
      notasDeGas.set(k, indice)
      return
    }
    avisos.push(
      `Faturas ${antes + 1} e ${indice + 1}: a mesma nota de ${nomeDaFatura(c).toLowerCase()} (${fmtData(c.inicio)} a ${fmtData(c.fim)}, ${fmtMoeda(valor)}) está duas vezes no envio. As notas de gás são somadas — tire uma delas para não contar em dobro.`
    )
  })
  return avisos
}

/** O corpo do `gravar-faturas` (só com todas conferidas e sem erro — quem chama garante). */
export function corpoDoEnvio(empresaId: number, faturas: FaturaNoAssistente[]): CorpoGravarFaturas {
  return {
    empresaId,
    meses: gruposPorMes(faturas)
      .filter((g) => g.mes)
      .map((g) => ({
        mes: g.mes,
        faturas: g.itens.map(({ f }) => ({
          utilidade: f.campos.utilidade as Utilidade,
          mercadoLivre: f.campos.utilidade === 'energia' && f.campos.mercadoLivre,
          mesReferencia: f.campos.mesReferencia,
          inicio: f.campos.inicio,
          fim: f.campos.fim,
          consumo: lerNumero(f.campos.consumo) as number,
          valor: lerNumero(f.campos.valor) as number,
        })),
      })),
  }
}
