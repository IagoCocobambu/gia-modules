import type { ModeloDeFatura } from '../modelo'
import { dataBR, grupo, mesBR, mesmaLeitura, numeroBR, quase } from '../texto'

// Bahiagás (gás natural, Bahia): "NOTA FISCAL FATURA". Datas com hífen (15-07-2026); a linha
// "DADOS DO CONSUMO" traz medidor, leitura anterior e atual (datas e leituras), consumo
// medido, fatores e o consumo faturado (o último número).

/** medidor | data anterior | data atual | próxima | leitura atual | anterior | medido … | faturado */
const RE_CONSUMO =
  /^\S+ \| (\d{2}-\d{2}-\d{4}) \| (\d{2}-\d{2}-\d{4}) \| \d{2}-\d{2}-\d{4} \| ([\d.,]+) \| ([\d.,]+) \| ([\d.,]+) \|.*\| ([\d.,]+)$/m
/** Linha do produto: `| M3 | quantidade | R$ unitário | R$ total` */
const RE_PRODUTO = /\| M3 \| ([\d.,]+) \| R\$ ([\d.,]+) \| R\$ ([\d.]+,\d{2})/

export const bahiagas: ModeloDeFatura = {
  id: 'bahiagas',
  nome: 'Bahiagás',
  reconhece: (t) => /BAHIAG[AÁ]S/i.test(t.texto) && /NOTA FISCAL FATURA/i.test(t.texto),
  ler: (t) => {
    const c = RE_CONSUMO.exec(t.texto)
    return {
      utilidade: 'gasCozinha',
      mesPagamento: dataBR(grupo(t, /^Vencimento \| (\d{2}-\d{2}-\d{4})/m))?.slice(0, 7) ?? null,
      mesReferencia: mesBR(grupo(t, /^Refer[eê]ncia \| (\d{2}-\d{4})/m)),
      inicio: dataBR(c?.[1]),
      fim: dataBR(c?.[2]),
      consumo: numeroBR(c?.[6]),
      valor: numeroBR(grupo(t, /Valor a Pagar \| R\$ ([\d.]+,\d{2})/i)),
    }
  },
  conferir: (t, lido) => {
    const c = RE_CONSUMO.exec(t.texto)
    const p = RE_PRODUTO.exec(t.texto)
    if (!c || !p) return 'não achei os dados do consumo ou do produto'
    const [atual, anterior, medido] = [c[3], c[4], c[5]].map((v) => numeroBR(v) ?? NaN)
    if (!mesmaLeitura(atual - anterior, medido))
      return 'leitura atual − anterior não dá o consumo medido'
    if (numeroBR(p[1]) !== lido.consumo) return 'o consumo faturado não é a quantidade da nota'
    const total = numeroBR(p[3]) ?? NaN
    if (!quase((lido.consumo ?? NaN) * (numeroBR(p[2]) ?? NaN), total))
      return 'consumo × tarifa não dá o total'
    if (lido.valor == null || !quase(total, lido.valor, 0)) return 'o total não é o valor a pagar'
    return null
  },
}
