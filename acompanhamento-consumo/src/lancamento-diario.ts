// Regras do formulário de lançamento do dia (docs/conceito.md §5), sem React:
// - leitura dos números digitados (vírgula ou ponto, vazio = sem dado);
// - aviso de dia anterior faltando (R14) e de leitura atípica (R11), só na tela — o servidor
//   aceita negativos e leituras menores (R16).

import { fmtData, fmtNum, UTILIDADES, type Utilidade } from './helpers'
import { somarDias } from './colunas-diario'
import type { Configuracoes, LancamentoDia, RespostaDiario } from './types'

/** Maior número que o servidor aceita (o mesmo limite do handler). */
const LIMITE = 1e11

/**
 * Número digitado → número. `null` = vazio; `undefined` = não é número.
 *
 * Com vírgula, ela é o decimal e os pontos são milhar (`7.844,90`). Só com ponto: grupos de
 * três depois de cada ponto são milhar (`1.234.567`); senão o ponto é o decimal (`7844.9`).
 */
export function lerNumero(texto: string): number | null | undefined {
  const t = texto.trim().replace(/\s/g, '').replace(/−/g, '-')
  if (t === '' || /^(n\/a|n\/d|-|—)$/i.test(t)) return null
  let normal: string
  if (t.includes(',')) normal = t.replace(/\./g, '').replace(',', '.')
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) normal = t.replace(/\./g, '')
  else normal = t
  if (!/^-?\d+(\.\d+)?$/.test(normal)) return undefined
  const n = Number(normal)
  if (!Number.isFinite(n) || Math.abs(n) >= LIMITE) return undefined
  return Math.round(n * 100) / 100
}

const ENTRADA = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2, useGrouping: false })

/** Número → texto do campo (`7844,9`); `''` no vazio. */
export function paraCampo(v: number | null | undefined): string {
  return v === null || v === undefined || !Number.isFinite(v) ? '' : ENTRADA.format(v)
}

export function mediana(v: number[]): number | null {
  if (v.length === 0) return null
  const o = [...v].sort((a, b) => a - b)
  const m = Math.floor(o.length / 2)
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2
}

/** O lançamento do dia anterior a `data` (só o dia seguido conta — R1). */
export function diaAnterior(dados: RespostaDiario | undefined, data: string): LancamentoDia | null {
  if (!dados || !data) return null
  const alvo = somarDias(data, -1)
  if (dados.anterior?.data === alvo) return dados.anterior
  return dados.dias.find((d) => d.data === alvo) ?? null
}

export interface ValoresDoDia {
  /** Total de cada utilidade (com relógios ou medidores, a soma deles). */
  totais: Record<Utilidade, number | null>
  /** Algum medidor interno em modo leitura foi preenchido. */
  medidorPorLeitura: boolean
}

/** O consumo que vai sair da conta, para o aviso (modo leitura: leitura − anterior). */
export function consumoPrevisto(
  u: Utilidade,
  valor: number | null,
  config: Configuracoes,
  anterior: LancamentoDia | null
): number | null {
  if (valor === null) return null
  if (config.lancarConsumo[u]) return valor
  const ant = anterior?.leitura[u] ?? null
  return ant === null ? null : Math.round((valor - ant) * 100) / 100
}

export interface Atipico {
  utilidade: Utilidade
  consumo: number
  motivo: 'negativo' | 'alto'
  /** Acima disto é atípico (5 × a mediana). */
  limite: number | null
}

/** Mínimo de consumos recentes para comparar com a mediana (R11). */
const MINIMO_RECENTES = 3
const VEZES_MEDIANA = 5

export interface AvisosDoDia {
  /** Falta o dia anterior e alguma leitura (modo leitura) foi preenchida — R14. */
  faltaDiaAnterior: boolean
  atipicos: Atipico[]
}

/**
 * Os avisos antes de salvar. `dados` é o diário do MÊS DA DATA lançada (com o último
 * lançamento antes dele e os consumos recentes); sem ele (a consulta falhou), não há aviso —
 * quem confere a data é o servidor.
 */
export function avisosDoDia(
  data: string,
  valores: ValoresDoDia,
  config: Configuracoes,
  dados: RespostaDiario | undefined
): AvisosDoDia {
  if (!dados) return { faltaDiaAnterior: false, atipicos: [] }
  const anterior = diaAnterior(dados, data)
  const algumaLeitura =
    UTILIDADES.some((u) => !config.lancarConsumo[u] && valores.totais[u] !== null) ||
    valores.medidorPorLeitura
  const atipicos: Atipico[] = []
  for (const u of UTILIDADES) {
    const c = consumoPrevisto(u, valores.totais[u], config, anterior)
    if (c === null) continue
    if (c < 0) {
      atipicos.push({ utilidade: u, consumo: c, motivo: 'negativo', limite: null })
      continue
    }
    const recentes = dados.recentes[u] ?? []
    const med = recentes.length >= MINIMO_RECENTES ? mediana(recentes) : null
    if (med !== null && med > 0 && c > VEZES_MEDIANA * med)
      atipicos.push({ utilidade: u, consumo: c, motivo: 'alto', limite: VEZES_MEDIANA * med })
  }
  return { faltaDiaAnterior: algumaLeitura && anterior === null, atipicos }
}

/** Ajuda do campo: a leitura anterior e o consumo que vai sair, ou o aviso de vazio. */
export function ajudaDoCampo(
  u: Utilidade,
  valor: number | null | undefined,
  config: Configuracoes,
  data: string,
  dados: RespostaDiario | undefined,
  unidade: string,
  /** Total somado de relógios/medidores: sem o "Digite…" (o campo não aceita digitação). */
  somado = false
): string {
  if (config.lancarConsumo[u]) return somado ? '' : `Digite o consumo do dia, em ${unidade}.`
  if (!data || !dados) return somado ? '' : `Digite a leitura do relógio, em ${unidade}.`
  const anterior = diaAnterior(dados, data)
  const ant = anterior?.leitura[u] ?? null
  if (ant === null)
    return `Sem leitura em ${fmtData(somarDias(data, -1))}: o consumo deste dia ficará vazio.`
  const base = `Leitura de ${fmtData(anterior?.data)}: ${fmtNum(ant)} ${unidade}.`
  if (valor === null || valor === undefined) return base
  return `${base} Consumo do dia: ${fmtNum(Math.round((valor - ant) * 100) / 100)} ${unidade}.`
}

/** Status HTTP do erro do server-client (o `.requisicao` que ele anexa ao erro). */
export function statusDoErro(e: unknown): number | undefined {
  const r = (e as { requisicao?: { status?: number } } | null)?.requisicao
  return r?.status ?? (e as { status?: number } | null)?.status
}

export function mensagemDoErro(e: unknown): string {
  if (e instanceof Error) return e.message
  const m = (e as { message?: unknown } | null)?.message
  return typeof m === 'string' ? m : ''
}
