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

/**
 * Barras de rolagem finas e sempre visíveis para tudo que rola dentro da tela (as tabelas, a
 * trilha das abas, os gráficos): ~4 px de barra, sem as setas de cima/baixo e sem sumir
 * sozinhas. Cópia da `ROLAGEM_FINA` do Plano de Adega
 * (`dashboard-plano-adega/src/colunas-do-plano.tsx`, a mesma do Dashboard de Preço) — cópia,
 * não altere. O `DataReport` do SDK não aplica a `custom-scrollbar` do próprio SDK no corpo da
 * tabela nem deixa pôr classe nele (`dashboard-preco/docs/questionamentos-sdk/Q-02`). No
 * Firefox, que não tem `::-webkit-scrollbar`, vale o `scrollbar-width: thin`.
 */
export const ROLAGEM_FINA = [
  '[&_*::-webkit-scrollbar]:size-2',
  '[&_*::-webkit-scrollbar-button]:hidden',
  '[&_*::-webkit-scrollbar-track]:rounded-full',
  '[&_*::-webkit-scrollbar-track]:bg-border/40',
  '[&_*::-webkit-scrollbar-corner]:bg-transparent',
  '[&_*::-webkit-scrollbar-thumb]:rounded-full',
  '[&_*::-webkit-scrollbar-thumb]:border-2',
  '[&_*::-webkit-scrollbar-thumb]:border-solid',
  '[&_*::-webkit-scrollbar-thumb]:border-transparent',
  '[&_*::-webkit-scrollbar-thumb]:bg-clip-padding',
  '[&_*::-webkit-scrollbar-thumb]:bg-muted-foreground/45',
  '[&_*::-webkit-scrollbar-thumb:hover]:bg-muted-foreground/70',
  '[@supports_not_selector(::-webkit-scrollbar)]:[&_*]:[scrollbar-width:thin]',
  '[@supports_not_selector(::-webkit-scrollbar)]:[&_*]:[scrollbar-color:color-mix(in_oklab,var(--color-muted-foreground)_45%,transparent)_transparent]',
].join(' ')

// As janelas (Modal, FormModal, ConfirmDialog) e as listas suspensas abrem num portal, fora do
// contêiner da tela: a `ROLAGEM_FINA` não chega nelas, e o `FormModal` e o `ConfirmDialog` não
// aceitam `className`. Este CSS, posto na tela enquanto ela está aberta, dá a elas o mesmo
// desenho (8 px com 2 px de borda transparente = ~4 px de barra).
const NO_PORTAL =
  ':is([role="dialog"],[role="alertdialog"],[role="listbox"],[role="menu"],[data-radix-popper-content-wrapper])'
const ALVO = `:is(${NO_PORTAL},${NO_PORTAL} *)`
const COR_BARRA = 'var(--color-muted-foreground)'
export const CSS_ROLAGEM_FINA_JANELAS = [
  `${ALVO}::-webkit-scrollbar{width:8px;height:8px}`,
  `${ALVO}::-webkit-scrollbar-button{display:none}`,
  `${ALVO}::-webkit-scrollbar-track{border-radius:999px;background:color-mix(in oklab,var(--color-border) 40%,transparent)}`,
  `${ALVO}::-webkit-scrollbar-corner{background:transparent}`,
  `${ALVO}::-webkit-scrollbar-thumb{border-radius:999px;border:2px solid transparent;background-clip:padding-box;background-color:color-mix(in oklab,${COR_BARRA} 45%,transparent)}`,
  `${ALVO}::-webkit-scrollbar-thumb:hover{background-color:color-mix(in oklab,${COR_BARRA} 70%,transparent)}`,
  `@supports not selector(::-webkit-scrollbar){${ALVO}{scrollbar-width:thin;scrollbar-color:color-mix(in oklab,${COR_BARRA} 45%,transparent) transparent}}`,
].join('\n')
