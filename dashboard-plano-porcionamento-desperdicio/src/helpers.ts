import type { LojaDoPlano, Meses, Plano, SomasPorcionamento, Visao } from './types'

export const NOME_MODULO = 'Dashboards de Porcionamento e Desperdícios'
export const MODULO_ID = 'dashboard-plano-porcionamento-desperdicio'

export const NOME_PLANO: Record<Plano, string> = {
  porcionamento: 'Porcionamento',
  desperdicio: 'Desperdícios',
}

/** As abas de cada plano, com os nomes do Superset (estrutura A, conceito §8). */
export const ABAS: Record<Plano, { id: Visao; nome: string; dica: string }[]> = {
  porcionamento: [
    {
      id: 'consolidado',
      nome: 'Plano Consolidado',
      dica: 'Cada item no período inteiro, somando as lojas escolhidas.',
    },
    {
      id: 'individual',
      nome: 'Plano Individual',
      dica: 'Uma medida por vez, mês a mês.',
    },
    {
      id: 'comparativo',
      nome: 'Plano Comparativo',
      dica: 'Todos os atributos de cada item (%, Kg e preços), loja a loja.',
    },
    {
      id: 'base',
      nome: 'BD Porcionamento',
      dica: 'A lista por loja, mês e item, para buscar, filtrar e exportar.',
    },
  ],
  desperdicio: [
    {
      id: 'consolidado',
      nome: 'Plano Consolidado',
      dica: 'Cada item no período, com a menor, a média e a maior perda entre as lojas.',
    },
    { id: 'individual', nome: 'Plano Individual', dica: 'Cada item mês a mês.' },
    {
      id: 'anos',
      nome: 'Comparativo Anos',
      dica: 'Cada item em todos os anos com dado, nos mesmos meses do período, lado a lado.',
    },
    { id: 'lojas', nome: 'Comparativo Lojas', dica: 'Cada item loja a loja, no período.' },
  ],
}

export const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

/** O mês AAAAMM (202601) como `jan/26`. */
export function mesCurto(chave: number): string {
  const mes = chave % 100
  return `${MESES_CURTOS[mes - 1] ?? mes}/${String(Math.floor(chave / 100)).slice(-2)}`
}

/** `AAAA-MM` → `jan/2026`. */
export function mesPorExtenso(mes: string): string {
  const [a, m] = mes.split('-')
  return `${MESES_CURTOS[Number(m) - 1] ?? m}/${a}`
}

/** `mar/2026` (um mês) ou `jan/2026 a mar/2026`. */
export function textoDoPeriodo(p: Meses): string {
  return p.de === p.ate ? mesPorExtenso(p.de) : `${mesPorExtenso(p.de)} a ${mesPorExtenso(p.ate)}`
}

/** O mês corrente `AAAA-MM`, no horário de São Paulo. */
export function mesAtualSp(): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date())
  return partes.slice(0, 7)
}

/** O mês corrente como a chave dos dados (AAAAMM): dele em diante, o mês está em andamento. */
export const mesAtualChave = () => Number(mesAtualSp().replace('-', ''))

/** A tela abre de janeiro até o mês corrente, como os outros dashboards de plano; o usuário
 *  troca no seletor (pedido do usuário em 11/12/2026). */
export function periodoInicial(): Meses {
  const ate = mesAtualSp()
  return { de: `${ate.slice(0, 4)}-01`, ate }
}

/** Os meses do período, AAAAMM, em ordem. */
export function mesesDoPeriodo(p: Meses): number[] {
  const chave = (m: string) => Number(m.slice(0, 4)) * 100 + Number(m.slice(5, 7))
  const saida: number[] = []
  for (let k = chave(p.de); k <= chave(p.ate); k = k % 100 === 12 ? k + 89 : k + 1) saida.push(k)
  return saida
}

// ── Números (pt-BR) ───────────────────────────────────────────────────────

const f2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatKg = (v: number | null) => (v === null ? '—' : f2.format(v))
/** `v` em fração (0,8378 → 83,78%). */
export const formatPct = (v: number | null) => (v === null ? '—' : `${f2.format(v * 100)}%`)
export const formatMoeda = (v: number | null) =>
  v === null ? '—' : moeda.format(v).replace(/\u00a0/g, ' ')
export const formatQtd = (v: number | null) => (v === null ? '—' : f2.format(v))

/** `R$ 3,5 mi`, `R$ 681 mil` — o total curto ao lado do nome do grupo. */
export function moedaCurta(v: number): string {
  const a = Math.abs(v)
  if (a >= 1e6) return `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (a >= 1e3) return `R$ ${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
  return formatMoeda(v)
}

// ── Contas do porcionamento (conceito §5) ─────────────────────────────────

export const SOMAS_ZERO: SomasPorcionamento = {
  liberado: 0,
  global: 0,
  real: 0,
  nobre: 0,
  secundario: 0,
  subproduto: 0,
  compraVezesLiberado: 0,
  liberadoComPreco: 0,
}

export function somar(lista: readonly SomasPorcionamento[]): SomasPorcionamento {
  const s = { ...SOMAS_ZERO }
  for (const l of lista) {
    s.liberado += l.liberado
    s.global += l.global
    s.real += l.real
    s.nobre += l.nobre
    s.secundario += l.secundario
    s.subproduto += l.subproduto
    s.compraVezesLiberado += l.compraVezesLiberado
    s.liberadoComPreco += l.liberadoComPreco
  }
  return s
}

/** As medidas em Kg do porcionamento (as que têm % sobre o liberado). */
export type MedidaKg = 'global' | 'real' | 'nobre' | 'secundario' | 'subproduto'

/** R1: soma do Kg ÷ soma da Quantidade Liberada; `null` sem nada liberado. */
export function percentual(s: SomasPorcionamento, medida: MedidaKg): number | null {
  return s.liberado > 0 ? s[medida] / s.liberado : null
}

/** R2: Preço de Compra do Kg, ponderado pelo liberado; `null` sem preço. */
export function precoCompra(s: SomasPorcionamento): number | null {
  return s.liberadoComPreco > 0 ? s.compraVezesLiberado / s.liberadoComPreco : null
}

/** R2: Preço Real do Kg = Preço de Compra ÷ Aproveitamento Real. */
export function precoReal(s: SomasPorcionamento): number | null {
  const compra = precoCompra(s)
  const real = percentual(s, 'real')
  return compra !== null && real !== null && real > 0 ? compra / real : null
}

// ── Textos das colunas (padrão 25): os mesmos na dica do título e na FAQ ──

export const TEXTO_PORCIONAMENTO = {
  liberado: {
    titulo: 'Liberado',
    nome: 'Quantidade Liberada',
    dica: 'O que saiu para porcionar, em Kg (a matéria-prima que entrou na cozinha).',
  },
  global: {
    titulo: 'Aprov. Global',
    nome: 'Aproveitamento Global',
    dica: 'Tudo o que foi aproveitado: Aproveitamento Real + Subproduto. O %: Kg aproveitado ÷ Kg liberado.',
  },
  real: {
    titulo: 'Aprov. Real',
    nome: 'Aproveitamento Real',
    dica: 'O que virou porção: Rendimento Nobre + Secundário. O %: Kg aproveitado ÷ Kg liberado.',
  },
  nobre: {
    titulo: 'Rend. Nobre',
    nome: 'Rendimento Nobre',
    dica: 'O que virou a porção principal do item. O %: Kg ÷ Kg liberado.',
  },
  secundario: {
    titulo: 'Rend. Secundário',
    nome: 'Rendimento Secundário',
    dica: 'O que virou porção secundária (aparas aproveitadas em outros pratos). O %: Kg ÷ Kg liberado.',
  },
  subproduto: {
    titulo: 'Rend. Subproduto',
    nome: 'Rendimento Subproduto',
    dica: 'O que virou subproduto (caldo, base). O %: Kg ÷ Kg liberado.',
  },
  compra: {
    titulo: 'Compra',
    nome: 'Preço de Compra do Kg',
    dica: 'O preço do Kg comprado. Com mais de uma loja ou mês: média ponderada pelo Kg liberado.',
  },
  precoReal: {
    titulo: 'Real',
    nome: 'Preço Real do Kg',
    dica: 'Quanto custa o Kg que virou porção. Conta: Preço de Compra ÷ Aproveitamento Real (%).',
  },
} as const

export const TEXTO_PCT =
  'Conta: soma do Kg ÷ soma do Kg liberado, nas lojas e meses da linha (nunca a soma dos percentuais).'

export const TEXTO_DESPERDICIO = {
  categoria: {
    nome: 'Categoria',
    dica: 'O tipo do item no plano: DESPERDÍCIO, INSUMO, ITEM DE PRODUÇÃO ou SOBREMESA.',
  },
  medida: {
    nome: 'Medida',
    dica: 'A unidade da quantidade do item (KG, L, UNIDADE, FATIA…).',
  },
  quantidade: {
    nome: 'Quantidade',
    dica: 'Quanto foi jogado fora, na medida do item. Só se soma no item: a conta junta medidas diferentes.',
  },
  valor: {
    nome: 'Valor',
    dica: 'Quanto custou o que foi jogado fora. Conta: Quantidade × custo da unidade (o do cadastro do item), em todas as categorias.',
  },
  custo: {
    nome: 'Custo médio',
    dica: 'O custo médio de uma unidade da medida. Conta: Valor ÷ Quantidade.',
  },
  menor: {
    nome: 'Menor perda',
    dica: 'O menor valor jogado fora no item por uma loja, no período, entre as lojas que perderam algo.',
  },
  lojaMenor: { nome: 'Loja de menor perda', dica: 'A loja da Menor perda.' },
  media: {
    nome: 'Perda média',
    dica: 'Conta: soma do valor jogado fora no item ÷ lojas que perderam algo.',
  },
  maior: {
    nome: 'Maior perda',
    dica: 'O maior valor jogado fora no item por uma loja, no período.',
  },
  lojaMaior: { nome: 'Loja de maior perda', dica: 'A loja da Maior perda.' },
} as const

// ── Lojas ─────────────────────────────────────────────────────────────────

/** A loja de teste (999) fica fora do "Selecionar todas". */
export function ehDeTeste(l: { teste: boolean }): boolean {
  return l.teste
}

export function quantasLojas(n: number): string {
  return n === 1 ? '1 loja' : `${n.toLocaleString('pt-BR')} lojas`
}

export function quantosItens(n: number): string {
  return n === 1 ? '1 item' : `${n.toLocaleString('pt-BR')} itens`
}

/** O nome da loja pelo id (da lista do handler `lojas`). */
export function nomeDaLoja(lojas: ReadonlyMap<number, LojaDoPlano>, id: number): string {
  return lojas.get(id)?.nome ?? 'Loja sem nome'
}

/**
 * As linhas na ordem das lojas na tela (a da lista do handler `lojas`, pelo nome do cadastro). O id
 * da Empresa não serve de ordem. A ordenação é estável: os `sort` que vêm depois mantêm esta ordem
 * nos empates.
 */
export function naOrdemDasLojas<T>(
  linhas: readonly T[],
  lojas: ReadonlyMap<number, LojaDoPlano>,
  loja: (linha: T) => number
): T[] {
  const posicao = new Map([...lojas.keys()].map((id, i) => [id, i]))
  const de = (linha: T) => posicao.get(loja(linha)) ?? posicao.size
  return [...linhas].sort((a, b) => de(a) - de(b))
}

// ── Visão geral (conceito §11): a dica de cada número do topo, a mesma da FAQ ──

export const DICA_KPI = {
  real: 'O que virou porção, em % do que foi liberado. Conta: (Kg nobre + Kg secundário) ÷ Kg liberado, somando lojas, meses e itens.',
  global:
    'Tudo o que foi aproveitado, em % do liberado. Conta: (Kg aproveitado real + Kg subproduto) ÷ Kg liberado.',
  liberado:
    'O total de matéria-prima liberada para porcionar no período, em Kg (t = mil Kg). Mostra o volume, não é bom nem ruim.',
  precoReal:
    'Quanto custou, em média, o Kg que virou porção. Conta: Preço de Compra do Kg (média ponderada pelo liberado) ÷ Aproveitamento Real.',
  valor:
    'Quanto custou o que foi jogado fora no período. Conta: quantidade × custo da unidade do cadastro do item, somando lojas, meses e itens.',
  porLojaMes:
    'O desperdício médio de uma loja num mês. Conta: Valor desperdiçado ÷ meses com plano de cada loja (loja-mês).',
  itens: 'Quantos itens tiveram alguma perda lançada no período, nas lojas escolhidas.',
  lojas: 'Quantas das lojas escolhidas lançaram desperdício no período.',
} as const

// ── Rendimento por item (proposta A de docs/artefatos/rendimento-por-item-propostas.html): a dica
// de cada coluna do cartão, a mesma da FAQ ──

export const TEXTO_RENDIMENTO = {
  item: { titulo: 'Item', dica: 'O item do plano de porcionamento.' },
  liberado: {
    titulo: 'Liberado',
    dica: 'O que saiu para porcionar no período, nas lojas escolhidas (t = mil Kg).',
  },
  faixa: {
    titulo: 'Divisão do liberado',
    dica: 'A faixa inteira é tudo o que foi liberado do item. Cada cor é uma parte, e o cinza é a perda.',
  },
  nobre: {
    titulo: 'Nobre',
    dica: 'O peso que virou a porção principal.',
  },
  secundario: {
    titulo: 'Secundário',
    dica: 'O peso que virou porção secundária (aparas).',
  },
  subproduto: {
    titulo: 'Subproduto',
    dica: 'O peso que virou subproduto (caldo, base).',
  },
  perda: {
    titulo: 'Perda',
    dica: 'O peso que não virou nada. Conta: Liberado − Nobre − Secundário − Subproduto.',
  },
} as const

/** As colunas do cartão Desperdício por conta: as dicas e a FAQ usam os mesmos textos. */
export const TEXTO_CONTA = {
  conta: 'O grupo do item no plano de desperdícios (1 PROTEÍNAS, 7 HORTIFRUTI…).',
  meses:
    'O valor de cada mês já terminado, do primeiro ao último. Cada conta tem a sua escala: a linha mostra o andamento, e não compara uma conta com a outra.',
  valor:
    'O valor jogado fora no período, nas lojas escolhidas. Conta: quantidade × custo do cadastro do item.',
  parte: 'Quanto a conta pesa no total. Conta: Valor da conta ÷ valor de todas as contas × 100.',
  variacao:
    'Quanto mudou contra a comparação, nas mesmas lojas e meses, sem os meses fora da curva e o mês em andamento. Vermelho = subiu; verde = caiu.',
} as const

/** As colunas do cartão Desperdício por loja: as dicas e a FAQ usam os mesmos textos. */
export const TEXTO_LOJA = {
  loja: 'A loja do plano. Coco Bambu e Vasto do mesmo número aparecem juntos.',
  meses:
    'O valor de cada mês normal já terminado. A linha para no mês a conferir ou sem plano. Cada loja tem a sua escala.',
  valor:
    'Quanto a loja joga fora num mês normal. Conta: soma dos meses normais já terminados ÷ quantidade desses meses.',
  vezes:
    'Quantas vezes a média das lojas escolhidas. Conta: Por mês da loja ÷ média por loja num mês normal.',
  variacao:
    'Quanto o valor por mês mudou contra a comparação, só nos meses normais dos dois lados. Vermelho = subiu; verde = caiu.',
  mes: 'O mês que passou de 3 vezes a mediana dos meses da loja no período (com menos de 4 meses, período e comparação juntos).',
  valorDoMes: 'O valor lançado nesse mês. Confira o lançamento com a loja.',
  passou: 'Quantas vezes o normal da loja. Conta: Valor do mês ÷ Por mês da loja.',
} as const

const peso1 = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/**
 * O peso na unidade do tamanho dele: `199,6 t`, `850,5 kg` ou `320 g`; `—` quando não há nada. A
 * unidade sai do valor já arredondado: 999,96 kg é `1,0 t`, e não `1.000,0 kg`.
 */
export function pesoCurto(kg: number): string {
  const sinal = kg < 0 ? '−' : ''
  const a = Math.abs(kg)
  const gramas = Math.round(a * 1000)
  if (gramas === 0) return '—'
  if (gramas < 1000) return `${sinal}${gramas} g`
  if (Math.round(a * 10) < 10_000) return `${sinal}${peso1.format(a)} kg`
  return `${sinal}${peso1.format(a / 1000)} t`
}

/** `1.038,3 t` ou `850,5 kg`. */
export function kgCurto(v: number): string {
  return Math.abs(v) >= 1000
    ? `${(v / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} t`
    : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`
}
