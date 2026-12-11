import type { Coluna } from './components/TabelaPorConta'
import {
  mesCurto,
  nomeCurtoDaLoja,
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

const MEDIDAS_KG: MedidaKg[] = ['global', 'real', 'nobre', 'secundario', 'subproduto']

const somasDe = (itens: ItemPorcionamento[]) => somar(itens.map((i) => i.somas))
const somasNo = (itens: ItemPorcionamento[], k: number) =>
  somar(itens.map((i) => i.por.get(k) ?? SOMAS_ZERO))

/** As colunas de uma medida sobre um conjunto de somas (do período, de um mês, de uma loja). */
function colunasDaMedida(
  medida: MedidaKg | 'liberado' | 'compra' | 'precoReal',
  prefixo: string,
  grupo: Coluna<ItemPorcionamento>['grupo'],
  somasDoItem: (i: ItemPorcionamento) => SomasPorcionamento | undefined,
  somasDaConta: (itens: ItemPorcionamento[]) => SomasPorcionamento,
  titulos: { kg: string; pct: string } = { kg: 'Kg', pct: '%' }
): Coluna<ItemPorcionamento>[] {
  const t = TEXTO_PORCIONAMENTO[medida]
  if (medida === 'liberado')
    return [
      {
        id: `${prefixo}liberado`,
        titulo: titulos.kg,
        nome: `${t.nome} (Kg)`,
        dica: t.dica,
        grupo,
        formato: 'kg',
        item: (i) => somasDoItem(i)?.liberado ?? null,
        conta: (itens) => somasDaConta(itens).liberado,
      },
    ]
  if (medida === 'compra' || medida === 'precoReal') {
    const f = medida === 'compra' ? precoCompra : precoReal
    return [
      {
        id: `${prefixo}${medida}`,
        titulo: grupo ? 'R$/Kg' : t.titulo,
        nome: `${t.nome} (R$)`,
        dica: t.dica,
        grupo,
        formato: 'moeda',
        item: (i) => {
          const s = somasDoItem(i)
          return s ? f(s) : null
        },
        conta: (itens) => f(somasDaConta(itens)),
      },
    ]
  }
  return [
    {
      id: `${prefixo}${medida}-kg`,
      titulo: titulos.kg,
      nome: `${t.nome} (Kg)`,
      dica: t.dica,
      grupo,
      formato: 'kg',
      item: (i) => somasDoItem(i)?.[medida] ?? null,
      conta: (itens) => somasDaConta(itens)[medida],
    },
    {
      id: `${prefixo}${medida}-pct`,
      titulo: titulos.pct,
      nome: `${t.nome} (%)`,
      dica: `${t.nome} em %. ${TEXTO_PCT}`,
      grupo,
      formato: 'pct',
      item: (i) => {
        const s = somasDoItem(i)
        return s ? percentual(s, medida) : null
      },
      conta: (itens) => percentual(somasDaConta(itens), medida),
    },
  ]
}

/** Plano Consolidado: o ano inteiro, somando as lojas. */
export function colunasPorcionamentoConsolidado(): Coluna<ItemPorcionamento>[] {
  const lib = TEXTO_PORCIONAMENTO.liberado
  return [
    ...colunasDaMedida(
      'liberado',
      '',
      { id: 'liberado', titulo: lib.titulo, dica: lib.dica },
      (i) => i.somas,
      somasDe
    ),
    ...MEDIDAS_KG.flatMap((m) =>
      colunasDaMedida(
        m,
        '',
        { id: m, titulo: TEXTO_PORCIONAMENTO[m].titulo, dica: TEXTO_PORCIONAMENTO[m].dica },
        (i) => i.somas,
        somasDe
      )
    ),
    ...(['compra', 'precoReal'] as const).map<Coluna<ItemPorcionamento>>((m) => ({
      ...colunasDaMedida(m, '', undefined, (i) => i.somas, somasDe)[0],
      titulo: TEXTO_PORCIONAMENTO[m].titulo,
      grupo: {
        id: 'preco',
        titulo: 'Preço do Kg',
        dica: 'Preço de Compra e Preço Real do Kg (R$). O Real é o Kg que virou porção: Compra ÷ Aproveitamento Real.',
      },
    })),
  ]
}

/** As medidas do seletor do Plano Individual. */
export const MEDIDAS_INDIVIDUAL = [
  { id: 'real', nome: 'Aproveitamento Real' },
  { id: 'global', nome: 'Aproveitamento Global' },
  { id: 'nobre', nome: 'Rendimento Nobre' },
  { id: 'secundario', nome: 'Rendimento Secundário' },
  { id: 'subproduto', nome: 'Rendimento Subproduto' },
  { id: 'liberado', nome: 'Quantidade Liberada' },
  { id: 'compra', nome: 'Preço de Compra do Kg' },
  { id: 'precoReal', nome: 'Preço Real do Kg' },
] as const
export type MedidaIndividual = (typeof MEDIDAS_INDIVIDUAL)[number]['id']

/** Plano Individual: uma medida, mês a mês. */
export function colunasPorcionamentoIndividual(
  medida: MedidaIndividual,
  meses: number[],
  ano: number
): Coluna<ItemPorcionamento>[] {
  return meses.flatMap((m) =>
    colunasDaMedida(
      medida,
      `m${m}-`,
      { id: `m${m}`, titulo: mesCurto(m, ano) },
      (i) => i.por.get(m),
      (itens) => somasNo(itens, m)
    )
  )
}

/** Plano Comparativo: o Aproveitamento Real (% e Kg) loja a loja. */
export function colunasPorcionamentoComparativo(
  lojas: { numero: number; nome: string }[]
): Coluna<ItemPorcionamento>[] {
  return lojas.flatMap(
    (l) =>
      [
        ...colunasDaMedida(
          'real',
          `l${l.numero}-`,
          { id: `l${l.numero}`, titulo: nomeCurtoDaLoja(l.nome), dica: l.nome },
          (i) => i.por.get(l.numero),
          (itens) => somasNo(itens, l.numero)
        ),
      ].reverse() // % antes do Kg, como no Superset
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

const td = TEXTO_DESPERDICIO
const valorDa = (itens: ItemDesperdicio[]) => itens.reduce((s, i) => s + i.valor, 0)
const valorNo = (itens: ItemDesperdicio[], k: number) =>
  itens.reduce((s, i) => s + (i.por.get(k)?.valor ?? 0), 0)

const colunaMedida: Coluna<ItemDesperdicio> = {
  id: 'medida',
  titulo: td.medida.nome,
  nome: td.medida.nome,
  dica: td.medida.dica,
  formato: 'texto',
  item: (i) => i.medida,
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
      conta: valorDa,
    },
    {
      id: 'quantidade',
      titulo: 'Total (Qtde)',
      nome: 'Total (Quantidade)',
      dica: td.quantidade.dica,
      formato: 'qtd',
      item: (i) => i.quantidade,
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
  }
  const valor: Coluna<ItemDesperdicio> = {
    id: `${grupo.id}-valor`,
    titulo: 'Valor',
    nome: `${grupo.titulo} · ${td.valor.nome} (R$)`,
    dica: td.valor.dica,
    grupo,
    formato: 'moeda',
    item: (i) => i.por.get(k)?.valor ?? null,
    conta: (itens) => valorNo(itens, k),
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
  }
  const base = valorPrimeiro ? [valor, qtd] : [qtd, valor]
  return comCusto ? [...base, custo] : base
}

/** Plano Individual do desperdício: quantidade, valor e custo médio mês a mês. */
export function colunasDesperdicioIndividual(
  meses: number[],
  ano: number
): Coluna<ItemDesperdicio>[] {
  return [
    colunaMedida,
    ...meses.flatMap((m) => colunasDoGrupo(m, { id: `m${m}`, titulo: mesCurto(m, ano) }, true)),
  ]
}

/** Comparativo Anos: quantidade e valor em cada ano. */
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
      colunasDoGrupo(
        l.numero,
        { id: `l${l.numero}`, titulo: nomeCurtoDaLoja(l.nome), dica: l.nome },
        false,
        true
      )
    ),
  ]
}

/** Total do valor de um conjunto de itens (o resumo ao lado do título da tabela). */
export { valorDa }
