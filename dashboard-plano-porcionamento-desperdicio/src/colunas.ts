import type { Coluna } from './components/TabelaPorConta'
import {
  mesCurto,
  percentual,
  precoCompra,
  precoReal,
  somar,
  SOMAS_ZERO,
  TEXTO_DESPERDICIO,
  TEXTO_PCT,
  TEXTO_PORCIONAMENTO,
  type MedidaKg,
} from './helpers'
import type {
  LinhaDesperdicio,
  LinhaPorcionamento,
  PerdasDoItem,
  SomasPorcionamento,
} from './types'

// As colunas de cada visão (conceito §3 e §5) e a montagem das linhas do handler em itens da
// árvore conta → item. Os textos das dicas são os de `helpers.ts`, os mesmos da FAQ (padrão 25).

// ── Porcionamento ─────────────────────────────────────────────────────────

/** Um item do porcionamento: as somas do período e, nas visões por mês ou loja, as de cada um. */
export interface ItemPorcionamento {
  conta: string
  item: string
  somas: SomasPorcionamento
  /** Por mês (`individual`) ou loja (`comparativo`). */
  por: Map<number, SomasPorcionamento>
}

/** As linhas do handler viram um item por conta/item; `chave` separa o mês ou a loja. */
export function itensDoPorcionamento(
  linhas: LinhaPorcionamento[],
  chave?: (l: LinhaPorcionamento) => number
): ItemPorcionamento[] {
  const mapa = new Map<string, ItemPorcionamento>()
  for (const l of linhas) {
    const id = `${l.conta}|${l.item}`
    let it = mapa.get(id)
    if (!it) {
      it = { conta: l.conta, item: l.item, somas: { ...SOMAS_ZERO }, por: new Map() }
      mapa.set(id, it)
    }
    it.somas = somar([it.somas, l])
    if (chave) {
      const k = chave(l)
      it.por.set(k, somar([it.por.get(k) ?? SOMAS_ZERO, l]))
    }
  }
  return [...mapa.values()].sort(ordemDoPlano)
}

/** Os itens de uma conta somados: os Kg se somam e os percentuais e preços saem das somas. */
export function contaDoPorcionamento(itens: ItemPorcionamento[]): ItemPorcionamento {
  const por = new Map<number, SomasPorcionamento>()
  for (const i of itens)
    for (const [k, s] of i.por) por.set(k, somar([por.get(k) ?? SOMAS_ZERO, s]))
  return {
    conta: itens[0].conta,
    item: itens[0].conta,
    somas: somar(itens.map((i) => i.somas)),
    por,
  }
}

/** Conta e item pela numeração do plano (`1.2` antes de `1.10`). */
export function ordemDoPlano(
  a: { conta: string; item: string },
  b: { conta: string; item: string }
): number {
  return (
    a.conta.localeCompare(b.conta, 'pt-BR', { numeric: true }) ||
    a.item.localeCompare(b.item, 'pt-BR', { numeric: true })
  )
}

// O formato do Superset (pedido do usuário em 14/12/2026, para comparar os dados): as colunas
// pelo nome do atributo com a unidade — “Aprov. Global (%)”, “Aprov. Global (Kg)” —, na ordem
// do Superset. Os números seguem R1 (% = Kg ÷ liberado) e R2 (o bloco R$ traz o Preço de Compra
// e o Preço Real do Kg, no lugar do % repetido com R$ na frente).

type Medida = MedidaKg | 'liberado' | 'compra' | 'precoReal'
type Unidade = 'pct' | 'kg' | 'moeda'

const SUFIXO: Record<Unidade, string> = { pct: '(%)', kg: '(Kg)', moeda: '(R$/Kg)' }

/** Uma coluna: um atributo numa unidade, sobre as somas do período, de um mês ou de uma loja. */
function colunaDe(
  medida: Medida,
  unidade: Unidade,
  prefixo: string,
  grupo: Coluna<ItemPorcionamento>['grupo'],
  somasDoItem: (i: ItemPorcionamento) => SomasPorcionamento | undefined
): Coluna<ItemPorcionamento> {
  const t = TEXTO_PORCIONAMENTO[medida]
  const titulo =
    medida === 'compra' || medida === 'precoReal'
      ? `${t.nome.replace(' do Kg', '')} ${SUFIXO.moeda}`
      : `${t.titulo} ${SUFIXO[unidade]}`
  const valor = (s: SomasPorcionamento): number | null => {
    if (medida === 'compra') return precoCompra(s)
    if (medida === 'precoReal') return precoReal(s)
    if (medida === 'liberado') return s.liberado
    return unidade === 'pct' ? percentual(s, medida) : s[medida]
  }
  return {
    id: `${prefixo}${medida}-${unidade}`,
    titulo,
    nome: `${t.nome} ${SUFIXO[unidade]}`,
    dica: unidade === 'pct' ? `${t.nome} em %. ${TEXTO_PCT}` : t.dica,
    grupo,
    formato: unidade,
    item: (i) => {
      const s = somasDoItem(i)
      return s ? valor(s) : null
    },
  }
}

/** Plano Consolidado: o período inteiro, somando as lojas, nos blocos % · Kg · R$ do Superset. */
export function colunasPorcionamentoConsolidado(): Coluna<ItemPorcionamento>[] {
  const somas = (i: ItemPorcionamento) => i.somas
  const pct = { id: 'pct', titulo: '%', dica: `Os percentuais sobre o Kg liberado. ${TEXTO_PCT}` }
  const kg = { id: 'kg', titulo: 'Kg', dica: 'As quantidades em Kg, somando as lojas e os meses.' }
  const rs = {
    id: 'rs',
    titulo: 'R$',
    dica: 'O preço do Kg: o de compra e o real (o Kg que virou porção). Conta do Real: Compra ÷ Aprov. Real (%).',
  }
  return [
    ...(['global', 'real', 'nobre', 'secundario', 'subproduto'] as const).map((m) =>
      colunaDe(m, 'pct', '', pct, somas)
    ),
    ...(['global', 'real', 'liberado', 'nobre', 'secundario', 'subproduto'] as const).map((m) =>
      colunaDe(m, 'kg', '', kg, somas)
    ),
    ...(['compra', 'precoReal'] as const).map((m) => colunaDe(m, 'moeda', '', rs, somas)),
  ]
}

/** As colunas de cada mês (Individual) e de cada loja (Comparativo), na ordem do Superset. */
const ATRIBUTOS_DO_MES: [Medida, Unidade][] = [
  ['global', 'pct'],
  ['global', 'kg'],
  ['real', 'pct'],
  ['real', 'kg'],
  ['liberado', 'kg'],
  ['nobre', 'pct'],
  ['nobre', 'kg'],
  ['secundario', 'pct'],
  ['secundario', 'kg'],
  ['subproduto', 'pct'],
  ['subproduto', 'kg'],
  ['compra', 'moeda'],
  ['precoReal', 'moeda'],
]

/** Plano Individual: todos os atributos, mês a mês (como o Superset). */
export function colunasPorcionamentoIndividual(meses: number[]): Coluna<ItemPorcionamento>[] {
  return meses.flatMap((m) =>
    ATRIBUTOS_DO_MES.map(([medida, unidade]) =>
      colunaDe(medida, unidade, `m${m}-`, { id: `m${m}`, titulo: mesCurto(m) }, (i) => i.por.get(m))
    )
  )
}

/** Plano Comparativo: todos os atributos, loja a loja (como o Superset; pedido em 14/12/2026). */
export function colunasPorcionamentoComparativo(
  lojas: { numero: number; nome: string }[]
): Coluna<ItemPorcionamento>[] {
  return lojas.flatMap((l) =>
    ATRIBUTOS_DO_MES.map(([medida, unidade]) =>
      colunaDe(
        medida,
        unidade,
        `l${l.numero}-`,
        { id: `l${l.numero}`, titulo: l.nome, dica: l.nome },
        (i) => i.por.get(l.numero)
      )
    )
  )
}

// ── Desperdícios ──────────────────────────────────────────────────────────

export interface Desperdicio {
  quantidade: number
  valor: number
}

export interface ItemDesperdicio extends Desperdicio {
  conta: string
  item: string
  categoria: string
  medida: string
  perdas: PerdasDoItem | null
  /** Por mês, ano ou loja. */
  por: Map<number, Desperdicio>
}

export function itensDoDesperdicio(
  linhas: LinhaDesperdicio[],
  chave?: (l: LinhaDesperdicio) => number
): ItemDesperdicio[] {
  const mapa = new Map<string, ItemDesperdicio>()
  for (const l of linhas) {
    const id = `${l.conta}|${l.item}`
    let it = mapa.get(id)
    if (!it) {
      it = {
        conta: l.conta,
        item: l.item,
        categoria: l.categoria,
        medida: l.medida,
        quantidade: 0,
        valor: 0,
        perdas: l.perdas ?? null,
        por: new Map(),
      }
      mapa.set(id, it)
    }
    it.quantidade += l.quantidade
    it.valor += l.valor
    if (chave) {
      const k = chave(l)
      const d = it.por.get(k) ?? { quantidade: 0, valor: 0 }
      it.por.set(k, { quantidade: d.quantidade + l.quantidade, valor: d.valor + l.valor })
    }
  }
  return [...mapa.values()].sort(ordemDoPlano)
}

/**
 * Os itens de uma conta somados. Só o valor (R$) se soma: a quantidade junta medidas diferentes
 * (as colunas dela são `soNoItem`) e a menor e a maior perda por loja são de cada item.
 */
export function contaDoDesperdicio(itens: ItemDesperdicio[]): ItemDesperdicio {
  const por = new Map<number, Desperdicio>()
  for (const i of itens)
    for (const [k, d] of i.por)
      por.set(k, { quantidade: 0, valor: (por.get(k)?.valor ?? 0) + d.valor })
  return {
    conta: itens[0].conta,
    item: itens[0].conta,
    categoria: '',
    medida: '',
    quantidade: 0,
    valor: valorDa(itens),
    perdas: null,
    por,
  }
}

const td = TEXTO_DESPERDICIO
const valorDa = (itens: ItemDesperdicio[]) => itens.reduce((s, i) => s + i.valor, 0)

const colunaMedida: Coluna<ItemDesperdicio> = {
  id: 'medida',
  titulo: td.medida.nome,
  nome: td.medida.nome,
  dica: td.medida.dica,
  formato: 'texto',
  item: (i) => i.medida,
  soNoItem: true,
}

/** Plano Consolidado do desperdício: a ordem do Superset, com a categoria depois da medida. */
export function colunasDesperdicioConsolidado(
  nomeDaLoja: (numero: number) => string
): Coluna<ItemDesperdicio>[] {
  const perda = (id: 'menor' | 'media' | 'maior'): Coluna<ItemDesperdicio> => ({
    id,
    titulo: td[id].nome,
    nome: `${td[id].nome} (R$)`,
    dica: td[id].dica,
    formato: 'moeda',
    item: (i) => i.perdas?.[id] ?? null,
  })
  const loja = (id: 'lojaMenor' | 'lojaMaior'): Coluna<ItemDesperdicio> => ({
    id,
    titulo: td[id].nome,
    nome: td[id].nome,
    dica: td[id].dica,
    formato: 'texto',
    item: (i) => (i.perdas ? nomeDaLoja(i.perdas[id]) : null),
  })
  return [
    colunaMedida,
    {
      id: 'categoria',
      titulo: td.categoria.nome,
      nome: td.categoria.nome,
      dica: td.categoria.dica,
      formato: 'texto',
      item: (i) => i.categoria,
      soNoItem: true,
    },
    perda('menor'),
    loja('lojaMenor'),
    perda('media'),
    perda('maior'),
    loja('lojaMaior'),
    {
      id: 'valor',
      titulo: 'Total (Valor)',
      nome: 'Total (Valor, R$)',
      dica: td.valor.dica,
      formato: 'moeda',
      item: (i) => i.valor,
    },
    {
      id: 'quantidade',
      titulo: 'Total (Qtde)',
      nome: 'Total (Quantidade)',
      dica: td.quantidade.dica,
      formato: 'qtd',
      item: (i) => i.quantidade,
      soNoItem: true,
    },
  ]
}

/** Colunas de quantidade e valor sob um grupo (mês, ano, loja). */
function colunasDoGrupo(
  k: number,
  grupo: NonNullable<Coluna<ItemDesperdicio>['grupo']>,
  comCusto: boolean,
  valorPrimeiro = false
): Coluna<ItemDesperdicio>[] {
  const qtd: Coluna<ItemDesperdicio> = {
    id: `${grupo.id}-qtd`,
    titulo: 'Qtde',
    nome: `${grupo.titulo} · ${td.quantidade.nome}`,
    dica: td.quantidade.dica,
    grupo,
    formato: 'qtd',
    item: (i) => i.por.get(k)?.quantidade ?? null,
    soNoItem: true,
  }
  const valor: Coluna<ItemDesperdicio> = {
    id: `${grupo.id}-valor`,
    titulo: 'Valor',
    nome: `${grupo.titulo} · ${td.valor.nome} (R$)`,
    dica: td.valor.dica,
    grupo,
    formato: 'moeda',
    item: (i) => i.por.get(k)?.valor ?? null,
  }
  const custo: Coluna<ItemDesperdicio> = {
    id: `${grupo.id}-custo`,
    titulo: 'Custo',
    nome: `${grupo.titulo} · ${td.custo.nome} (R$)`,
    dica: td.custo.dica,
    grupo,
    formato: 'moeda',
    item: (i) => {
      const d = i.por.get(k)
      return d && d.quantidade > 0 ? d.valor / d.quantidade : null
    },
    soNoItem: true,
  }
  const base = valorPrimeiro ? [valor, qtd] : [qtd, valor]
  return comCusto ? [...base, custo] : base
}

/** Plano Individual do desperdício: quantidade, valor e custo médio mês a mês. */
export function colunasDesperdicioIndividual(meses: number[]): Coluna<ItemDesperdicio>[] {
  return [
    colunaMedida,
    ...meses.flatMap((m) => colunasDoGrupo(m, { id: `m${m}`, titulo: mesCurto(m) }, true)),
  ]
}

/** Comparativo Anos: quantidade e valor em cada ano, nos mesmos meses do período. */
export function colunasDesperdicioAnos(anos: number[]): Coluna<ItemDesperdicio>[] {
  return [
    colunaMedida,
    ...anos.flatMap((a) => colunasDoGrupo(a, { id: `a${a}`, titulo: String(a) }, false)),
  ]
}

/** Comparativo Lojas: valor e quantidade em cada loja. */
export function colunasDesperdicioLojas(
  lojas: { numero: number; nome: string }[]
): Coluna<ItemDesperdicio>[] {
  return [
    colunaMedida,
    ...lojas.flatMap((l) =>
      colunasDoGrupo(l.numero, { id: `l${l.numero}`, titulo: l.nome, dica: l.nome }, false, true)
    ),
  ]
}

/** Total do valor de um conjunto de itens (o resumo ao lado do título da tabela). */
export { valorDa }
