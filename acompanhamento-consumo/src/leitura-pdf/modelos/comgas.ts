import type { ModeloDeFatura } from '../modelo'
import { acharLinha, colunas, dataBR, grupo, mesBR, numeroBR, quase } from '../texto'

// Comgás (gás natural, São Paulo): "NOTA FISCAL / CONTA DE GÁS", formulário SAP. Datas com
// ponto (22.07.2026), consumo em m³ com ponto decimal (4365.150) na linha da tarifa.

/** `consumo | R$tarifa | R$ fornecimento` na linha da tarifa (a devolução pode vir antes). */
const RE_TARIFA = /(\d+\.\d{3}) \| R\$\s*(\d+,\d{4,6}) \| R\$ ([\d.]+,\d{2})/

export const comgas: ModeloDeFatura = {
  id: 'comgas',
  nome: 'Comgás',
  reconhece: (t) => /COMG[AÁ]S/.test(t.texto) && /CONTA DE G[AÁ]S/i.test(t.texto),
  ler: (t) => {
    // "… | Vencimento | Valor a pagar (R$)" e, na linha de baixo, "Normal | 22.07.2026 | 24.820,56".
    const i = acharLinha(t, /Vencimento \| Valor a pagar/i)
    const abaixo = i >= 0 ? colunas(t.linhas[i + 1] ?? '') : []
    const m = RE_TARIFA.exec(t.texto)
    return {
      utilidade: 'gasCozinha',
      mesPagamento: dataBR(abaixo.find((c) => dataBR(c)))?.slice(0, 7) ?? null,
      mesReferencia: mesBR(grupo(t, /M[eê]s de refer[eê]ncia:\s*([a-z]{3}\/\d{4})/i)),
      inicio: dataBR(grupo(t, /Data da leitura anterior \| (\d{2}\.\d{2}\.\d{4})/i)),
      fim: dataBR(grupo(t, /Data da leitura atual \| (\d{2}\.\d{2}\.\d{4})/i)),
      consumo: m ? Number(m[1]) : null,
      valor: numeroBR(grupo(t, /^Total \| R\$ ([\d.]+,\d{2})$/m)),
    }
  },
  conferir: (t, lido) => {
    const m = RE_TARIFA.exec(t.texto)
    if (!m || lido.consumo == null) return 'não achei a linha da tarifa'
    const fornecimento = numeroBR(m[3]) ?? NaN
    if (!quase(lido.consumo * (numeroBR(m[2]) ?? NaN), fornecimento))
      return 'consumo × tarifa não dá o fornecimento'
    const i = acharLinha(t, /Vencimento \| Valor a pagar/i)
    const aPagar = numeroBR(colunas(t.linhas[i + 1] ?? '').at(-1))
    if (aPagar === null || lido.valor == null || !quase(aPagar, lido.valor, 0))
      return 'o total não é o valor a pagar'
    return null
  },
}
