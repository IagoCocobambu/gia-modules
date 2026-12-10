// Peças comuns das abas Painel e Análise de Água: ícone e cor de cada utilidade, formatos e
// os textos das dicas (o mesmo texto vai para a FAQ — no toque não há dica, padrão 2).

import { Droplet, Flame, Wind, Zap, type LucideIcon } from 'lucide-react'
import type { StatCardProps } from '@gia-cb/ui'
import { fmtMes, fmtNum, TRACO, UNIDADE, type Utilidade } from '../helpers'

export const ICONE_UTILIDADE: Record<Utilidade, LucideIcon> = {
  energia: Zap,
  agua: Droplet,
  gasCozinha: Flame,
  gasAr: Wind,
}

/** Cor do ícone do `StatCard` (as cores que o SDK oferece). */
export const COR_UTILIDADE: Record<Utilidade, NonNullable<StatCardProps['iconColor']>> = {
  energia: 'amber',
  agua: 'blue',
  gasCozinha: 'rose',
  gasAr: 'indigo',
}

/** Rótulo curto da utilidade (seletor do gráfico, que tem pouco espaço). */
export const ROTULO_CURTO: Record<Utilidade, string> = {
  energia: 'Energia',
  agua: 'Água',
  gasCozinha: 'Gás cozinha',
  gasAr: 'Gás ar',
}

import type { Escala, Medida } from '../types'
export type { Escala, Medida }
/** [rótulo, rótulo curto da linha enxuta]. */
export const ROTULO_ESCALA: Record<Escala, [string, string]> = {
  mensal: ['Mensal', 'Mês'],
  diario: ['Diário', 'Dia'],
}
/** "Faturamento" = consumo por R$ 1.000 de faturamento (a razão); o nome técnico fica na dica. */
export const ROTULO_MEDIDA: Record<Medida, string> = { consumo: 'Consumo', razao: 'Faturamento' }

/** Unidade da razão: "m³ por R$ 1.000". */
export function unidadeDaRazao(u: Utilidade): string {
  return `${UNIDADE[u]} por R$ 1.000`
}

/** A razão sempre com 4 casas (como os cartões e a meta). */
export function fmtRazao(v: number | null | undefined): string {
  return fmtNum(v, 4)
}

/** "jan–nov/2026" (no mesmo ano) ou "dez/2025–nov/2026". */
export function rotuloDoPeriodo(de: string, ate: string): string {
  if (de === ate) return fmtMes(de)
  if (de.slice(0, 4) === ate.slice(0, 4)) return `${fmtMes(de).slice(0, 3)}–${fmtMes(ate)}`
  return `${fmtMes(de)}–${fmtMes(ate)}`
}

/** `2026-12-09` → `09/12`. */
export function fmtDiaMes(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

/** Junta uma lista em português: "jan/2026, fev/2026 e mar/2026". */
export function listaEmPortugues(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? TRACO
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`
}

// ── Textos das dicas do Painel (vão também para a FAQ) ─────────────────────────

export const DICA_PAINEL = {
  razao:
    'Razão do mês = consumo do mês ÷ faturamento do mês × 1.000: quanto a loja consumiu para cada R$ 1.000 vendidos. Fica vazia quando o faturamento do mês não veio.',
  total: 'Consumo do mês = soma dos consumos lançados no Diário no último mês do período.',
  consumoMensal: {
    media:
      'Média = média simples do consumo de cada mês do período. Mês sem lançamento fica fora da conta. O mês em andamento entra com o que já foi lançado.',
    trimestre:
      'Último trimestre = média do consumo dos três últimos meses do período (o mês em andamento entra com o que já foi lançado).',
    evolucao:
      'Evolução = (último trimestre − média) ÷ média, sobre o consumo. Negativa (verde): a loja passou a consumir menos; positiva (vermelha): mais.',
  },
  consumoPorDia: {
    media:
      'Média = média simples do consumo por dia de cada mês do período (consumo do mês ÷ dias lançados). Mês sem lançamento fica fora da conta.',
    trimestre:
      'Último trimestre = média do consumo por dia dos três últimos meses do período (consumo do mês ÷ dias lançados).',
    evolucao:
      'Evolução = (último trimestre − média) ÷ média, sobre o consumo por dia. Negativa (verde): a loja passou a consumir menos por dia; positiva (vermelha): mais.',
  },
  porDia:
    'Média por dia = consumo do mês ÷ dias com consumo lançado no Diário. O mês em andamento vale pelos dias que já têm leitura.',
  dia: 'Consumo do último dia lançado no Diário, no último mês do período (o dia aparece no rótulo). Leitura sem a do dia anterior não tem consumo e não conta.',
  media:
    'Média = média simples das razões dos meses do período. Mês sem lançamento ou sem faturamento fica fora da conta (não conta como zero).',
  trimestre: 'Último trimestre = média das razões dos três últimos meses do período.',
  evolucao:
    'Evolução = (último trimestre − média) ÷ média. Negativa (verde): a loja passou a consumir menos por venda; positiva (vermelha): mais.',
  meta: 'Meta por dia = o consumo por dia que a loja quer não passar (Configurações, aba Metas). É um número fixo: não muda com o tempo.',
  selo: 'Meta batida quando a média por dia do último mês (consumo ÷ dias lançados) fica igual ou abaixo da meta por dia. Sem dado quando a loja não tem lançamento dessa utilidade no mês ou não tem meta configurada.',
  grafico:
    'Cada ponto é a razão do mês (consumo ÷ faturamento × 1.000). A linha cheia é o período pesquisado; a tracejada, o mesmo mês do ano anterior. Mês sem lançamento ou sem faturamento fica sem ponto (a linha é interrompida).',
  graficoConsumo:
    'Cada ponto é o consumo do mês (soma do Diário), na unidade da utilidade. A linha cheia é o período pesquisado; a tracejada, o mesmo mês do ano anterior. Mês sem lançamento fica sem ponto.',
  calor:
    'A cor compara a média por dia do mês (total ÷ dias com consumo lançado) — ou o consumo do dia, na linha do dia — com a meta por dia da loja. Dentro da tolerância (padrão 5%), sem cor; acima da meta, vermelho; abaixo, verde. A cor fica mais forte até 20 pontos além da tolerância. Sem meta, sem cor.',
  faturamentoAusente:
    'Quando o faturamento de um mês não veio, a razão desse mês fica vazia (nunca zero) e o mês fica fora da média, do trimestre e da meta.',
} as const
