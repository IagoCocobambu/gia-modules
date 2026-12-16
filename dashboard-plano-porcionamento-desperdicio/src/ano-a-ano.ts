// O cartão Ano a ano de Desperdícios (conceito §23; variante D+E de
// docs/artefatos/desperdicio-ano-a-ano-variantes.html, escolha do usuário em 15/12/2026): o que
// mudou contra o ano anterior, por conta e por loja.
//
// Só entra na comparação o loja-mês que existe nos DOIS anos e está dentro da curva nos dois (a
// regra da aba Validações). O total lançado mistura ano com mês a menos, loja que entrou no plano e
// lançamento errado: de 2025 para 2026 ele caía 26%, e nas mesmas lojas, 7,3%.
import { somarMeses } from './visao-geral'
import { limitesDasJanelas } from './validacoes'
import type { VisaoGeralDesperdicio } from './types'

export interface Mudanca {
  chave: string
  anterior: number
  atual: number
  /** Nas lojas: quantos meses se comparam. */
  meses: number
}

export interface AnoAAno {
  /** Os meses já terminados que se comparam (AAAAMM), e os mesmos do ano anterior. */
  meses: number[]
  mesesAnterior: number[]
  /** Meses do período ainda em andamento: ficam fora. */
  emAndamento: number[]
  /** O que se compara: as mesmas lojas nos mesmos meses, sem os meses fora da curva. */
  comparado: { anterior: number; atual: number; lojaMes: number }
  /** Tudo o que foi lançado nos mesmos meses, com o que ficou fora da comparação. */
  lancado: { anterior: number; atual: number }
  /** Loja-mês fora da comparação: com um dos dois meses fora da curva, ou sem o mês num dos anos. */
  foraDaCurva: number
  semPar: number
  /**
   * Loja-mês comparado em que a loja não tem meses bastantes para a regra da curva, nem com os dois
   * anos juntos (`limitesDasJanelas`): um lançamento errado entra na conta.
   */
  semCurva: number
  /** As contas, da que mais subiu para a que mais caiu. */
  contas: Mudanca[]
  /** As lojas com meses bastantes para comparar, da que mais subiu para a que mais caiu. */
  lojas: Mudanca[]
  /** Quantos meses a loja precisa ter (metade dos comparados), e quantas não têm. */
  minimoDeMeses: number
  lojasComPoucosMeses: number
}

const maisSubiuPrimeiro = (a: Mudanca, b: Mudanca) =>
  b.atual - b.anterior - (a.atual - a.anterior) || a.chave.localeCompare(b.chave)

/**
 * `mesAtual` (AAAAMM): dele em diante, o mês está em andamento e não se compara. Período maior que
 * 12 meses: os 12 últimos terminados (com mais, os dois anos dividiriam meses).
 */
export function compararAnos(d: VisaoGeralDesperdicio, mesAtual: number): AnoAAno {
  const janela: number[] = []
  for (let k = d.periodo.de; k <= d.periodo.ate; k = somarMeses(k, 1)) janela.push(k)
  const meses = janela.filter((m) => m < mesAtual).slice(-12)
  const doPeriodo = new Set(meses)

  // Cada loja: o valor de cada conta em cada mês. O mês do ano anterior vai na chave do mês
  // correspondente do período.
  const nomes = [...new Set(d.contaLoja.map((l) => l.conta))]
  type PorMes = Map<number, number[]>
  const porLoja = new Map<number, { atual: PorMes; anterior: PorMes }>()
  for (const { conta, loja, meses: valores } of d.contaLoja) {
    const k = nomes.indexOf(conta)
    const l = porLoja.get(loja) ?? { atual: new Map(), anterior: new Map() }
    porLoja.set(loja, l)
    const guardar = (onde: PorMes, mes: number, valor: number) => {
      if (!doPeriodo.has(mes)) return
      const v = onde.get(mes) ?? nomes.map(() => 0)
      v[k] += valor
      onde.set(mes, v)
    }
    for (const [mes, valor] of valores) {
      guardar(l.atual, mes, valor)
      guardar(l.anterior, mes + 100, valor)
    }
  }

  const somar = (v: number[] | undefined) => (v ?? []).reduce((t, x) => t + x, 0)
  const totais = (ano: 'atual' | 'anterior') =>
    new Map(
      [...porLoja].map(([loja, l]) => [
        loja,
        new Map([...l[ano]].map(([mes, v]) => [mes, somar(v)])),
      ])
    )
  const limitesAtual = limitesDasJanelas(totais('atual'), totais('anterior'))
  const limitesAnterior = limitesDasJanelas(totais('anterior'), totais('atual'))
  const contas: Mudanca[] = nomes.map((c) => ({ chave: c, anterior: 0, atual: 0, meses: 0 }))
  const lojas: Mudanca[] = []
  const comparado = { anterior: 0, atual: 0, lojaMes: 0 }
  const lancado = { anterior: 0, atual: 0 }
  let foraDaCurva = 0
  let semPar = 0
  let semCurva = 0
  for (const [loja, l] of porLoja) {
    const limiteAtual = limitesAtual.get(loja) ?? Infinity
    const limiteAnterior = limitesAnterior.get(loja) ?? Infinity
    const linha: Mudanca = { chave: String(loja), anterior: 0, atual: 0, meses: 0 }
    for (const mes of meses) {
      const a = l.atual.get(mes)
      const b = l.anterior.get(mes)
      if (!a && !b) continue
      const atual = somar(a)
      const anterior = somar(b)
      lancado.atual += atual
      lancado.anterior += anterior
      if (atual > limiteAtual || anterior > limiteAnterior) {
        foraDaCurva += 1
        continue
      }
      if (!a || !b) {
        semPar += 1
        continue
      }
      comparado.atual += atual
      comparado.anterior += anterior
      comparado.lojaMes += 1
      if (limiteAtual === Infinity || limiteAnterior === Infinity) semCurva += 1
      linha.atual += atual
      linha.anterior += anterior
      linha.meses += 1
      contas.forEach((c, k) => {
        c.atual += a[k] ?? 0
        c.anterior += b[k] ?? 0
      })
    }
    if (linha.meses > 0) lojas.push(linha)
  }

  const minimoDeMeses = Math.ceil(meses.length / 2)
  const comparaveis = lojas.filter((l) => l.meses >= minimoDeMeses)
  return {
    meses,
    mesesAnterior: meses.map((m) => m - 100),
    emAndamento: janela.filter((m) => m >= mesAtual),
    comparado,
    lancado,
    foraDaCurva,
    semPar,
    semCurva,
    contas: contas.filter((c) => c.atual > 0 || c.anterior > 0).sort(maisSubiuPrimeiro),
    lojas: comparaveis.sort(maisSubiuPrimeiro),
    minimoDeMeses,
    lojasComPoucosMeses: lojas.length - comparaveis.length,
  }
}

/** `1 PROTEÍNAS` → `Proteínas`: o plano traz a conta com o número e em maiúsculas. */
export function nomeDaConta(conta: string): string {
  const nome = conta.replace(/^[\d.]+\s+/, '').toLocaleLowerCase('pt-BR')
  return nome.charAt(0).toLocaleUpperCase('pt-BR') + nome.slice(1)
}
