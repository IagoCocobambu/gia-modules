import type { ModeloDeFatura } from '../modelo'
import { acharLinha, colunas, dataBR, grupo, mesBR, mesmaLeitura, numeroBR, quase } from '../texto'

// Ultragaz (GLP a granel com medidor): "Demonstrativo de Despesas". O cabeçalho traz
// "Demonstrativo Nro. | Dt. de Emissão | Mês de Referência | Vencimento | Valor Total a Pagar"
// e, na linha de baixo, os valores (o valor com ponto decimal: 27748.32). O histórico das
// leituras vem da mais nova para a mais antiga: a 1ª linha é a leitura atual (data, leitura
// inicial, final, m³, kg) e a data da 2ª é a leitura anterior. O consumo vai em m³.

/** data | leitura inicial | final | m³ | kg */
const RE_LEITURA = /^(\d{2}\/\d{2}\/\d{4}) \| ([\d.,]+) \| ([\d.,]+) \| ([\d.,]+) \| ([\d.,]+)/

function leituras(t: Parameters<ModeloDeFatura['ler']>[0]) {
  const i = acharLinha(t, /^Data \| Inicial \| Final \| Vol\. \(m3\)/i)
  if (i < 0) return []
  const r: RegExpExecArray[] = []
  for (let k = i + 1; k < t.linhas.length && r.length < 2; k++) {
    const m = RE_LEITURA.exec(t.linhas[k])
    if (m) r.push(m)
  }
  return r
}

function cabecalho(t: Parameters<ModeloDeFatura['ler']>[0]) {
  const i = acharLinha(t, /^Demonstrativo Nro\. \| Dt\. de Emiss/i)
  const c = i >= 0 ? colunas(t.linhas[i + 1] ?? '') : []
  return c.length >= 5 ? { mesRef: c[2], venc: c[3], valor: c[4] } : null
}

export const ultragaz: ModeloDeFatura = {
  id: 'ultragaz',
  nome: 'Ultragaz',
  reconhece: (t) => /ultragaz/i.test(t.texto) && /Demonstrativo Nro\./i.test(t.texto),
  ler: (t) => {
    const c = cabecalho(t)
    const [atual, anterior] = leituras(t)
    return {
      utilidade: 'gasCozinha',
      mesPagamento: dataBR(c?.venc)?.slice(0, 7) ?? null,
      mesReferencia: mesBR(c?.mesRef),
      inicio: dataBR(anterior?.[1]),
      fim: dataBR(atual?.[1]),
      consumo: numeroBR(atual?.[4]),
      valor: numeroBR(c?.valor),
    }
  },
  conferir: (t, lido) => {
    const [atual] = leituras(t)
    if (!atual) return 'não achei as leituras'
    const [inicial, final] = [atual[2], atual[3]].map((v) => numeroBR(v) ?? NaN)
    if (lido.consumo == null || !mesmaLeitura(final - inicial, lido.consumo))
      return 'leitura final − inicial não dá o consumo'
    const total = numeroBR(grupo(t, /Total do Faturamento \| ([\d.,]+)/i))
    if (total === null || lido.valor == null || !quase(total, lido.valor, 0))
      return 'o total do faturamento não é o valor a pagar'
    return null
  },
}
