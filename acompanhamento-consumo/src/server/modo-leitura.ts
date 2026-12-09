import { defineHandler, envOptional } from '@gia-cb/sdk/server'

// Modo de leitura das faturas no assistente. Com `ACOMPANHAMENTO_CONSUMO_TESTE_IA` ligada
// (1, true, sim, verdadeiro…), a tela pula os modelos de concessionária e manda TODA fatura
// para a IA (`ler-fatura`, motivo `teste-ia` no log) — para apresentar ou testar o
// comportamento da IA com PDFs que um modelo leria. Ausente, vazia ou 0/false: normal.
// Lida com `envOptional`, fora do `config.secrets`: a instalação não passa a exigi-la.
// Em produção, não defina (cada fatura iria à IA, mais lenta e com custo).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Resposta {
  testeIa: boolean
}

const LIGADO = ['1', 'true', 'sim', 'verdadeiro', 's', 'yes', 'on']

export default defineHandler<Record<string, never>, Resposta>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.aprovar')
  const valor = envOptional('ACOMPANHAMENTO_CONSUMO_TESTE_IA')?.trim().toLowerCase() ?? ''
  return { testeIa: LIGADO.includes(valor) }
})

export const config = { secrets: [] }
