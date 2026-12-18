import { formatKg, formatMoeda, mesesDoPeriodo, moedaCurta } from './helpers'
import type {
  Consulta,
  ItemDoCadastro,
  LinhaValidacaoPorcionamento,
  Plano,
  ValidacoesResposta,
} from './types'

// A aba Validações (conceito §14, proposta E de 14/12/2026): o que não fecha nos próprios planos.
// O handler `validacoes` devolve os casos do DW; aqui eles viram o MAPA (uma linha por mês e loja,
// uma coluna por regra, os casos ao abrir) e a vista CADASTRO (uma linha por item). As regras e
// as tolerâncias são as combinadas com o usuário em 14/12/2026 — mudar uma é decisão dele.

/** Tolerância das somas de Kg (arredondamento do lançamento). */
export const TOLERANCIA_KG = 0.01
/** Preço de compra fora da curva: abaixo de 1/FATOR ou acima de FATOR × a mediana do item. */
export const FATOR_DO_PRECO = 3
/** Mês de perda fora da curva: acima de FATOR × a mediana dos meses da loja… */
export const FATOR_DO_MES = 3
/** …com pelo menos este número de meses com plano no período. */
export const MESES_PARA_A_MEDIANA = 4

export interface Regra {
  id: string
  /** O nome por extenso (menu, Excel, celular). */
  rotulo: string
  /** O título curto da coluna. */
  curto: string
  /** A dica do título (padrão 25) e o texto da FAQ. */
  dica: string
}

/** As regras do mapa (Lançamentos), por plano. */
export const REGRAS: Record<Plano, Regra[]> = {
  porcionamento: [
    {
      id: 'soma',
      rotulo: 'Rendimentos ≠ aproveitamento',
      curto: 'Somas',
      dica: 'Itens em que Nobre + Secundário não dá o Aproveitamento real, ou Real + Subproduto não dá o Global (diferença acima de 0,01 kg).',
    },
    {
      id: 'maiorQueLiberado',
      rotulo: 'Aproveitado maior que o liberado',
      curto: '> liberado',
      dica: 'Itens com o Aproveitamento real ou o Global maior que o Kg liberado.',
    },
    {
      id: 'semAproveitado',
      rotulo: 'Liberado sem aproveitamento',
      curto: 'Sem aprov.',
      dica: 'Itens com Kg liberado e o Aproveitamento real zerado.',
    },
    {
      id: 'semPreco',
      rotulo: 'Sem preço de compra',
      curto: 'Sem preço',
      dica: 'Itens com Kg liberado e sem preço de compra: o preço real do Kg não sai.',
    },
    {
      id: 'precoForaDaCurva',
      rotulo: 'Preço fora da curva',
      curto: 'Preço',
      dica: 'Itens com o preço de compra abaixo de ⅓ ou acima de 3× a mediana do item nas lojas e meses da consulta.',
    },
    {
      id: 'semPlano',
      rotulo: 'Mês sem plano',
      curto: 'Sem plano',
      dica: 'A loja entregou o plano em outro mês do período, mas não neste (conta do primeiro mês da loja até o mês corrente).',
    },
  ],
  desperdicio: [
    {
      id: 'mesForaDaCurva',
      rotulo: 'Mês fora da curva',
      curto: 'Mês alto',
      dica: 'Perda do mês acima de 3× a mediana dos meses da loja no período (só com 4 meses ou mais).',
    },
    {
      id: 'semPlano',
      rotulo: 'Mês sem plano',
      curto: 'Sem plano',
      dica: 'A loja entregou o plano em outro mês do período, mas não neste (conta do primeiro mês da loja até o mês corrente).',
    },
  ],
}

/** As regras da vista Cadastro (uma linha por item). */
export const REGRAS_DO_CADASTRO: Record<Plano, Regra[]> = {
  porcionamento: [
    {
      id: 'semPreco',
      rotulo: 'Sem preço de compra',
      curto: 'Sem preço',
      dica: 'O item foi liberado sem preço de compra nestes lançamentos.',
    },
    {
      id: 'precoForaDaCurva',
      rotulo: 'Preço fora da curva',
      curto: 'Preço',
      dica: 'O preço de compra lançado ficou abaixo de ⅓ ou acima de 3× a mediana do item.',
    },
  ],
  desperdicio: [
    {
      id: 'semCusto',
      rotulo: 'Sem custo no cadastro',
      curto: 'Sem custo',
      dica: 'O item tem custo zerado no cadastro do plano: a perda dele entra com R$ 0 em toda a tela.',
    },
    {
      id: 'custoDiverge',
      rotulo: 'Custo do plano ≠ cadastro',
      curto: 'Custo ≠',
      dica: 'O custo lançado no plano ficou abaixo da metade ou acima do dobro do custo do cadastro.',
    },
  ],
}

export interface Caso {
  regra: string
  /** O item (vazio no "Mês sem plano" e no "Mês fora da curva"). */
  item: string
  /** O que conferir, numa frase. */
  texto: string
  /** O valor lançado e a referência (Excel). */
  lancado: number | null
  referencia: number | null
}

export interface LinhaDoMapa {
  id: string
  /** AAAAMM. */
  mes: number
  loja: number
  casos: Caso[]
  /** Casos por regra. */
  porRegra: Record<string, number>
  /** Quantas regras têm caso (entre as marcadas). */
  conferir: number
}

const kg = (v: number) => `${formatKg(v)} kg`
const vezes = (a: number, b: number) =>
  `${(a / b).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`

/** Os casos de uma loja × mês × item do porcionamento (as mesmas regras do handler). */
function casosDoPorcionamento(l: LinhaValidacaoPorcionamento): Caso[] {
  const casos: Caso[] = []
  const somaRend = l.nobre + l.secundario
  if (Math.abs(somaRend - l.real) > TOLERANCIA_KG)
    casos.push({
      regra: 'soma',
      item: l.item,
      texto: `Aproveitamento real ${kg(l.real)}, Nobre + Secundário ${kg(somaRend)} (diferença ${kg(l.real - somaRend)})`,
      lancado: l.real,
      referencia: somaRend,
    })
  else if (Math.abs(l.real + l.subproduto - l.global) > TOLERANCIA_KG)
    casos.push({
      regra: 'soma',
      item: l.item,
      texto: `Aproveitamento global ${kg(l.global)}, Real + Subproduto ${kg(l.real + l.subproduto)}`,
      lancado: l.global,
      referencia: l.real + l.subproduto,
    })
  const maior = Math.max(l.real, l.global)
  if (maior > l.liberado + TOLERANCIA_KG)
    casos.push({
      regra: 'maiorQueLiberado',
      item: l.item,
      texto: `Aproveitamento ${l.real >= l.global ? 'real' : 'global'} ${kg(maior)}, maior que o liberado ${kg(l.liberado)}`,
      lancado: maior,
      referencia: l.liberado,
    })
  if (l.real <= 0)
    casos.push({
      regra: 'semAproveitado',
      item: l.item,
      texto: `${kg(l.liberado)} liberados, sem aproveitamento real`,
      lancado: l.real,
      referencia: l.liberado,
    })
  if (l.liberadoSemPreco > 0)
    casos.push({
      regra: 'semPreco',
      item: l.item,
      texto: `${kg(l.liberadoSemPreco)} liberados sem preço de compra${l.mediana ? ` (mediana do item ${formatMoeda(l.mediana)}/kg)` : ''}`,
      lancado: null,
      referencia: l.mediana,
    })
  if (
    l.preco !== null &&
    l.mediana !== null &&
    l.mediana > 0 &&
    (l.preco > FATOR_DO_PRECO * l.mediana || l.preco < l.mediana / FATOR_DO_PRECO)
  )
    casos.push({
      regra: 'precoForaDaCurva',
      item: l.item,
      texto: `Preço de compra ${formatMoeda(l.preco)}/kg, mediana do item ${formatMoeda(l.mediana)}/kg (${vezes(l.preco, l.mediana)})`,
      lancado: l.preco,
      referencia: l.mediana,
    })
  return casos
}

/** A mediana (lista não vazia). */
function mediana(v: number[]): number {
  const s = [...v].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/**
 * A mediana dos meses de uma loja e o limite do "Mês fora da curva" (`FATOR_DO_MES` × a mediana);
 * `null` com menos de `MESES_PARA_A_MEDIANA` meses ou mediana zerada. A mesma conta vale no mapa e
 * no Desperdício mês a mês da Visão geral.
 */
export function curvaDaLoja(valores: number[]): { mediana: number; limite: number } | null {
  if (valores.length < MESES_PARA_A_MEDIANA) return null
  const med = mediana(valores)
  return med > 0 ? { mediana: med, limite: FATOR_DO_MES * med } : null
}

/**
 * O limite do "Mês fora da curva" de cada loja em duas janelas que se comparam (os cartões de
 * Desperdícios da Visão geral): a mediana é a da própria janela. Em PERÍODO CURTO — janela com menos
 * de `MESES_PARA_A_MEDIANA` meses com dado —, ela não existe, e o lançamento errado entrava na conta;
 * aí valem os meses das duas janelas juntos (escolha do usuário em 16/12/2026, conceito §20).
 * `Infinity` = nem assim há meses bastantes.
 */
export function limitesDasJanelas<M extends ReadonlyMap<number, number>>(
  janela: ReadonlyMap<number, M>,
  outra: ReadonlyMap<number, M>
): Map<number, number> {
  const comDado = new Set([...janela.values()].flatMap((meses) => [...meses.keys()]))
  const curta = comDado.size < MESES_PARA_A_MEDIANA
  return new Map(
    [...janela].map(([loja, meses]) => {
      const valores = [...meses.values()]
      if (curta) valores.push(...(outra.get(loja)?.values() ?? []))
      return [loja, curvaDaLoja(valores)?.limite ?? Infinity]
    })
  )
}

/**
 * O mapa: uma linha por mês e loja com plano no período (ou que devia ter), do mês mais recente
 * para o mais antigo e, no mês, quem tem mais a conferir primeiro. `mesAtual` (AAAAMM) corta o
 * "Mês sem plano": mês que ainda não chegou não conta. No empate, fica a ordem em que as linhas
 * chegam (a tela as passa na ordem das lojas).
 */
export function linhasDoMapa(
  resp: ValidacoesResposta,
  consulta: Consulta,
  mesAtual: number
): LinhaDoMapa[] {
  const linhas = new Map<string, LinhaDoMapa>()
  const linha = (mes: number, loja: number) => {
    const id = `${mes}|${loja}`
    let l = linhas.get(id)
    if (!l) {
      l = { id, mes, loja, casos: [], porRegra: {}, conferir: 0 }
      linhas.set(id, l)
    }
    return l
  }
  const porLoja = new Map<number, Array<{ mes: number; valor: number }>>()
  for (const m of resp.meses) {
    linha(m.mes, m.loja)
    porLoja.set(m.loja, [...(porLoja.get(m.loja) ?? []), m])
  }
  for (const l of resp.porcionamento ?? [])
    linha(l.mes, l.loja).casos.push(...casosDoPorcionamento(l))

  if (resp.plano === 'desperdicio')
    for (const [loja, meses] of porLoja) {
      const curva = curvaDaLoja(meses.map((m) => m.valor))
      if (!curva) continue
      const med = curva.mediana
      for (const m of meses)
        if (m.valor > curva.limite)
          linha(m.mes, loja).casos.push({
            regra: 'mesForaDaCurva',
            item: '',
            texto: `Perda do mês ${moedaCurta(m.valor)}, mediana da loja ${moedaCurta(med)} (${vezes(m.valor, med)})`,
            lancado: m.valor,
            referencia: med,
          })
    }

  // Mês sem plano: do primeiro mês da loja no período até o fim dele (ou até o mês corrente).
  const meses = mesesDoPeriodo(consulta.periodo).filter((m) => m <= mesAtual)
  for (const [loja, comPlano] of porLoja) {
    const tem = new Set(comPlano.map((m) => m.mes))
    const primeiro = Math.min(...tem)
    for (const m of meses)
      if (m > primeiro && !tem.has(m))
        linha(m, loja).casos.push({
          regra: 'semPlano',
          item: '',
          texto: 'Nenhum plano entregue no mês',
          lancado: null,
          referencia: null,
        })
  }

  for (const l of linhas.values())
    for (const c of l.casos) l.porRegra[c.regra] = (l.porRegra[c.regra] ?? 0) + 1
  return [...linhas.values()]
}

/** As linhas com as regras marcadas: o Conferir conta só elas; `todas` mantém as que batem. */
export function recortarMapa(
  linhas: LinhaDoMapa[],
  regras: ReadonlySet<string>,
  todas: boolean
): LinhaDoMapa[] {
  return linhas
    .map((l) => ({
      ...l,
      casos: l.casos.filter((c) => regras.has(c.regra)),
      conferir: Object.keys(l.porRegra).filter((r) => regras.has(r)).length,
    }))
    .filter((l) => todas || l.conferir > 0)
    .sort((a, b) => b.mes - a.mes || b.conferir - a.conferir)
}

export interface LinhaDoCadastro {
  id: string
  regra: string
  item: string
  conta: string
  medida: string
  /** Lançamentos (loja × mês) e lojas com o caso. */
  lancamentos: number
  lojas: number
  /** Desperdício: custo do cadastro; porcionamento: mediana do preço do item. */
  referencia: number | null
  /** Desperdício: mediana do custo do plano nos divergentes; porcionamento: menor e maior preço lançado. */
  lancado: number | null
  lancadoAte: number | null
  /** Desperdício sem custo: a perda pelo custo lançado no plano. */
  valorPeloPlano: number | null
}

/** A vista Cadastro: uma linha por item e regra; as que pesam mais no alto. */
export function linhasDoCadastro(resp: ValidacoesResposta): LinhaDoCadastro[] {
  if (resp.plano === 'desperdicio') {
    const saida: LinhaDoCadastro[] = []
    const base = (i: ItemDoCadastro) => ({ item: i.item, conta: i.conta, medida: i.medida })
    for (const i of resp.cadastro ?? []) {
      if (i.custoCadastro <= 0)
        saida.push({
          id: `semCusto|${i.item}`,
          regra: 'semCusto',
          ...base(i),
          lancamentos: i.linhas,
          lojas: i.lojas,
          referencia: 0,
          lancado: null,
          lancadoAte: null,
          valorPeloPlano: i.valorPeloPlano,
        })
      else if (i.divergentes > 0)
        saida.push({
          id: `custoDiverge|${i.item}`,
          regra: 'custoDiverge',
          ...base(i),
          lancamentos: i.divergentes,
          lojas: i.lojasDivergentes,
          referencia: i.custoCadastro,
          lancado: i.medianaDoPlano,
          lancadoAte: null,
          valorPeloPlano: null,
        })
    }
    return saida.sort(
      (a, b) =>
        (a.regra === b.regra ? 0 : a.regra === 'semCusto' ? -1 : 1) ||
        (b.valorPeloPlano ?? 0) - (a.valorPeloPlano ?? 0) ||
        b.lancamentos - a.lancamentos
    )
  }
  // Porcionamento: os casos de preço, juntos por item.
  const porItem = new Map<string, LinhaDoCadastro & { lojasVistas: Set<number> }>()
  for (const l of resp.porcionamento ?? [])
    for (const c of casosDoPorcionamento(l)) {
      if (c.regra !== 'semPreco' && c.regra !== 'precoForaDaCurva') continue
      const id = `${c.regra}|${l.item}`
      const x = porItem.get(id) ?? {
        id,
        regra: c.regra,
        item: l.item,
        conta: '',
        medida: 'kg',
        lancamentos: 0,
        lojas: 0,
        referencia: l.mediana,
        lancado: null,
        lancadoAte: null,
        valorPeloPlano: null,
        lojasVistas: new Set<number>(),
      }
      x.lancamentos++
      x.lojasVistas.add(l.loja)
      x.lojas = x.lojasVistas.size
      if (c.regra === 'precoForaDaCurva' && l.preco !== null) {
        x.lancado = x.lancado === null ? l.preco : Math.min(x.lancado, l.preco)
        x.lancadoAte = x.lancadoAte === null ? l.preco : Math.max(x.lancadoAte, l.preco)
      }
      porItem.set(id, x)
    }
  return [...porItem.values()]
    .map(({ lojasVistas: _, ...x }) => x)
    .sort((a, b) => b.lojas - a.lojas || b.lancamentos - a.lancamentos)
}
