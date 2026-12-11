import type { Utilidade } from './helpers'

// Cores dos gráficos das visões Mercados e Detalhamento (aba Valores de conta — proposta C de
// docs/artefatos/graficos-valores-propostas.html, escolha de 11/12/2026).
//
// Passaram no validador de paleta da skill de visualização em 11/12/2026, nos DOIS temas
// (superfície clara #ffffff e escura #1c222b): faixa de luminosidade, croma, separação para
// daltonismo, visão normal e contraste ≥ 3:1. Por isso são as mesmas no claro e no escuro, em
// hexadecimal: os tons do Tailwind 4 (`--color-amber-600`…) não são os que passaram.
//
// Utilidades: os tons dos cartões do Painel (âmbar, azul, rosa, violeta — `COR_UTILIDADE`).
// Mercados: concessionária no âmbar da energia e mercado livre em verde-azulado.

export const COR_MERCADO = {
  conc: '#d97706',
  ml: '#0d9488',
} as const

export const COR_UTILIDADE_GRAFICO: Record<Utilidade, string> = {
  energia: '#d97706',
  agua: '#3b82f6',
  gasCozinha: '#f43f5e',
  gasAr: '#8b5cf6',
}
