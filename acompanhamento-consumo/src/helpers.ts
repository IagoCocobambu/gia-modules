// Constantes e formatação da tela. Nada de regra de negócio aqui (ver `regras.ts`).

import type { AbaId } from './types'

export const MODULE_ID = 'acompanhamento-consumo'
export const NOME_MODULO = 'Acompanhamento de Consumo'

/** As quatro utilidades, na ordem da tela. */
export const UTILIDADES = ['energia', 'agua', 'gasCozinha', 'gasAr'] as const
export type Utilidade = (typeof UTILIDADES)[number]

export const ROTULO_UTILIDADE: Record<Utilidade, string> = {
  energia: 'Energia',
  agua: 'Água',
  gasCozinha: 'Gás de cozinha',
  gasAr: 'Gás do ar',
}

export const UNIDADE: Record<Utilidade, string> = {
  energia: 'kWh',
  agua: 'm³',
  gasCozinha: 'm³',
  gasAr: 'm³',
}

const nf = (min: number, max: number) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max })
const NUM2 = nf(2, 2)
const NUM4 = nf(4, 4)
const PCT1 = nf(1, 1)
const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** `—` para vazio (sem dado não é zero). */
export const TRACO = '—'

export function fmtNum(v: number | null | undefined, casas: 2 | 4 = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return TRACO
  return (casas === 4 ? NUM4 : NUM2).format(v)
}

export function fmtQtd(v: number | null | undefined, u: Utilidade): string {
  const n = fmtNum(v)
  return n === TRACO ? n : `${n} ${UNIDADE[u]}`
}

/** Fração (0,122) em porcentagem com sinal: `+12,2%`. */
export function fmtPct(v: number | null | undefined, comSinal = true): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return TRACO
  const s = `${PCT1.format(v * 100)}%`
  return comSinal && v > 0 ? `+${s}` : s.replace('-', '−')
}

export function fmtMoeda(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return TRACO
  return MOEDA.format(v).replace(/\u00a0|\u202f/g, ' ')
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** `2026-11` → `nov/2026`. */
export function fmtMes(mes: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(mes)
  return m ? `${MESES[Number(m[2]) - 1]}/${m[1]}` : mes
}

/** `2026-11` → `nov/26` (eixo dos gráficos). */
export function fmtMesCurto(mes: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(mes)
  return m ? `${MESES[Number(m[2]) - 1]}/${m[1].slice(2)}` : mes
}

const EIXO = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/** Marca do eixo de um gráfico, curta: `40 mil`, `1,2 mi`, `250`. */
export function fmtEixo(v: number): string {
  return EIXO.format(v).replace(/\u00a0|\u202f/g, ' ')
}

/** `2026-11-02` → `02/11/2026`. */
export function fmtData(iso: string | null | undefined): string {
  if (!iso) return TRACO
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

export function fmtDataHora(iso: string | null | undefined): string {
  if (!iso) return TRACO
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

/** Hoje no fuso de Brasília, `AAAA-MM-DD`. */
export function hojeSP(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

/** Meses `AAAA-MM` de `de` a `ate`, inclusive. */
export function mesesDoPeriodo(de: string, ate: string): string[] {
  const out: string[] = []
  let [a, m] = de.split('-').map(Number)
  const [a2, m2] = ate.split('-').map(Number)
  while (a < a2 || (a === a2 && m <= m2)) {
    out.push(`${a}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      m = 1
      a += 1
    }
    if (out.length > 24) break
  }
  return out
}

/** O mesmo mês um ano antes. */
export function anoAnterior(mes: string): string {
  const [a, m] = mes.split('-')
  return `${Number(a) - 1}-${m}`
}

export function diasNoMes(mes: string): number {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

/** Mês atual no fuso de Brasília, `AAAA-MM`. */
export function mesAtualSP(): string {
  return hojeSP().slice(0, 7)
}

/** Soma `n` meses (negativo volta). */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

/** Máximo de meses de uma pesquisa. */
export const MAX_MESES = 12

/**
 * `emBreve`: aba à vista, mas desativada. A Análise de Água fica desligada por enquanto:
 * o módulo começa pelas contas de gás (pedido da diretoria, 10/12/2026). Para ligar, tire o
 * `emBreve` (o componente e a permissão `.ler-rede` continuam prontos).
 */
export const ABAS: { id: AbaId; label: string; emBreve?: boolean }[] = [
  { id: 'painel', label: 'Painel' },
  { id: 'diario', label: 'Diário' },
  { id: 'valores', label: 'Valores de conta' },
  { id: 'agua', label: 'Análise de Água', emBreve: true },
  { id: 'auditoria', label: 'Auditoria' },
]

/**
 * Recusa da trava de teste (padrão 12): o servidor responde 403 com "Este ambiente é de
 * teste…". A `MensagemErro` mostraria como falta de acesso ("peça ao seu gestor"); com esta
 * mensagem, a tela troca título e texto pelas props `titulo` ("Ambiente de teste") e
 * `descricao` (a mensagem do servidor).
 */
export function ehRecusaDeAmbienteDeTeste(erro: unknown): string | null {
  const m = erro instanceof Error ? erro.message : (erro as { message?: unknown } | null)?.message
  return typeof m === 'string' && m.includes('Este ambiente é de teste') ? m : null
}
