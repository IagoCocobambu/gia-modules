import type { ModeloDeFatura } from '../modelo'
import { acharLinha, colunas, dataBR, grupo, mesDaData, numeroBR, quase } from '../texto'

// NF-e de GLP (DANFE de distribuidora de gás em botijão ou granel sem fatura própria, como
// Nacional Gás e Supergasbras). O layout do DANFE é o mesmo em todo o país; mudam só os
// textos livres. O consumo é a quantidade da nota, em kg. O vencimento (quando há duplicata)
// e o período de leitura (quando a distribuidora escreve nas informações complementares)
// podem faltar: a pessoa preenche.

/** Linha do produto: `| kg | quantidade | unitário | total` */
const RE_PRODUTO = /\|\s*kg\s*\|\s*([\d.]+,\d+)\s*\|\s*([\d.]+,\d+)\s*\|\s*([\d.]+,\d{2})\b/i
const RE_PERIODO =
  /Per[ií]odo de leitura:?\s*(\d{2}[-/.]\d{2}[-/.]\d{4})\s*a\s*(\d{2}[-/.]\d{2}[-/.]\d{4})/i

/** O valor da linha de baixo do cabeçalho que termina em "VALOR TOTAL DA NOTA". */
function totalDaNota(t: Parameters<ModeloDeFatura['ler']>[0]): number | null {
  const i = acharLinha(t, /VALOR TOTAL DA NOTA\s*$/i)
  return i >= 0 ? numeroBR(colunas(t.linhas[i + 1] ?? '').at(-1)) : null
}

export const nfeGlp: ModeloDeFatura = {
  id: 'nfe-glp',
  nome: 'NF-e de GLP',
  reconhece: (t) =>
    /\bDANFE\b/.test(t.texto) && /\bGLP\b/.test(t.texto) && RE_PRODUTO.test(t.texto),
  ler: (t) => {
    const p = RE_PRODUTO.exec(t.texto)
    const periodo = RE_PERIODO.exec(t.texto)
    const fim = dataBR(periodo?.[2])
    return {
      utilidade: 'gasCozinha',
      mesPagamento:
        dataBR(grupo(t, /\bVenc\.?\s*\|\s*(\d{2}\/\d{2}\/\d{4})/i))?.slice(0, 7) ?? null,
      // A nota não imprime mês de referência: vale o mês do fim da leitura, como nas faturas.
      mesReferencia: mesDaData(fim),
      inicio: dataBR(periodo?.[1]),
      fim,
      consumo: numeroBR(p?.[1]),
      valor: totalDaNota(t),
      observacao: `Nota fiscal de GLP: o consumo está em kg, como na nota.${periodo ? '' : ' A nota não traz o período de leitura.'}`,
    }
  },
  conferir: (t, lido) => {
    const p = RE_PRODUTO.exec(t.texto)
    if (!p) return 'não achei a linha do produto'
    const total = numeroBR(p[3]) ?? NaN
    if (!quase((lido.consumo ?? NaN) * (numeroBR(p[2]) ?? NaN), total))
      return 'quantidade × preço não dá o total do produto'
    // Mais de um produto na nota: o total da nota não é o do GLP — melhor a IA olhar.
    if (lido.valor == null || !quase(total, lido.valor, 0))
      return 'o total da nota não é o do produto'
    return null
  },
  podeFaltar: ['mesPagamento', 'mesReferencia', 'inicio', 'fim'],
}
