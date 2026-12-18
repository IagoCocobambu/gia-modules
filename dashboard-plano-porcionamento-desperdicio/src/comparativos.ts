import { naOrdemDasLojas, nomeDaLoja, precoCompra, SOMAS_ZERO, somar } from './helpers'
import type { ComparativosResposta, LojaDoPlano, Plano, SomasPorcionamento } from './types'

// A aba Comparativos (docs/conceito.md §12; proposta A de
// docs/artefatos/comparativos-propostas.html, escolha do usuário em 14/12/2026): a comparação
// ENTRE AS LOJAS ESCOLHIDAS, no modelo da Comparativos dos Dashboards de Contas, Preço e
// Manutenção — o plano em árvore nas linhas (total → conta → item) e uma COLUNA por loja, região
// ou estado, cada uma medida contra a REFERÊNCIA: a média, a melhor ou a pior loja da seleção.
// Puro, sem React.
//
// ── AS CONTAS (conceito §12) ───────────────────────────────────────────────
//
// Porcionamento
// • CP1 — Aproveitamento real da coluna = Σ Kg aproveitado ÷ Σ Kg liberado (R1). Média = a
//   mesma conta somando as lojas escolhidas que liberaram o item; Melhor e Pior = o maior e o
//   menor % entre elas, só das lojas que liberaram ao menos 10% do Kg liberado médio por loja na
//   linha (decisão de 14/12/2026: a loja de volume mínimo não vira a régua). A loja com o % FORA DE 0–100% (≤ 0% ou acima de 100%: lançamento
//   incompleto ou errado) continua na grade e na Média, mas não entra no Melhor nem no Pior, e
//   fica sem Δ, sem cor e sem Ganho (decisão de 14/12/2026).
// • CP2 — Δ = % da coluna − referência, em pontos percentuais; verde = aproveita mais. Degraus
//   da cor: 0,5, 2, 5 e 10 p.p.
// • CP3 — Ganho R$ = (Kg liberado − Kg aproveitado ÷ % da referência) × Preço de Compra (R2):
//   quanto a coluna deixaria de comprar se aproveitasse como a referência (+), ou quanto já
//   economiza (−). Abaixo de R$ 500 (para mais ou para menos) fica em branco.
//
// Desperdícios
// • CD1 — R$ por mês da coluna = valor ÷ meses com perda lançada nas lojas da coluna (qualquer
//   item). Média = Σ valor ÷ Σ meses das lojas escolhidas com perda na linha; Pior = o maior R$
//   por mês entre elas; Melhor = o menor, só entre as lojas que lançaram perda na linha em ao
//   menos METADE dos meses delas (decisão de 14/12/2026: a loja que lança quase nada não vira a
//   régua).
// • CD2 — Δ = R$ por mês − referência; verde = desperdiça menos. A cor segue a distância
//   RELATIVA (Δ ÷ referência), em degraus de 5, 10, 25 e 50%. Ganho R$ = Δ × meses da coluna:
//   quanto ela desperdiçaria a menos no R$ por mês da referência.
//
// • CR1 — Coluna de região ou estado = as lojas somadas, pelo cadastro de Empresas. A referência
//   é SEMPRE de lojas, mesmo com as colunas por região. Linha com menos de duas lojas não tem
//   referência ("—").

export type Referencia = 'media' | 'melhor' | 'pior'
export type Mostrar = 'tudo' | 'valor' | 'delta' | 'ganho'
export type ColunasPor = 'loja' | 'regiao' | 'estado'

/**
 * Porcionamento: a loja só entra no Melhor e no Pior de uma linha se liberou ao menos esta fração
 * do Kg liberado médio por loja na linha (decisão de 14/12/2026). Sem ele, uma loja que liberou
 * 15 kg no ano, com o aproveitado igual ao liberado, virava o Melhor (100%).
 */
export const MINIMO_DO_VOLUME = 0.1

/** Abaixo disto (em R$, para mais ou para menos) o Ganho fica em branco: é ruído. */
export const GANHO_MINIMO = 500

export const NOME_DA_REFERENCIA: Record<Referencia, string> = {
  media: 'a média das lojas',
  melhor: 'a melhor loja',
  pior: 'a pior loja',
}

export const ID_DO_TOTAL = 'total'

/** Uma linha da grade: o total, uma conta ou um item. */
export interface LinhaDoPlano {
  id: string
  tipo: 'total' | 'conta' | 'item'
  nome: string
  /** A conta da linha (`''` no total); é a seção da linha fixa ao abrir a conta. */
  conta: string
  /** Conta aberta (só em `conta`). */
  aberto: boolean
  /** Quantos itens a conta tem (só em `conta`). */
  itens: number
  /** Unidade do item no desperdício (KG, UN…). */
  medida: string
}

/** A árvore inteira: o total e cada conta com os itens, na ordem do plano. */
export interface Arvore {
  total: LinhaDoPlano
  contas: { linha: LinhaDoPlano; itens: LinhaDoPlano[] }[]
}

export interface PerdaDaLoja {
  valor: number
  quantidade: number
  /** Meses com perda lançada na linha (no item, na conta ou em qualquer item, no total). */
  meses: number
}

/** O que a consulta trouxe, somado por linha (total, conta, item) e loja. */
export interface Base {
  plano: Plano
  arvore: Arvore
  /** As lojas com dado no período (id da Empresa). A ordem é a de `colunasDaComparacao`. */
  lojas: number[]
  porcionamento: Map<string, Map<number, SomasPorcionamento>>
  desperdicio: Map<string, Map<number, PerdaDaLoja>>
  /** Desperdícios: meses com perda lançada em qualquer item, por loja. */
  mesesDaLoja: Map<number, number>
  /** Porcionamento: quantos loja × item têm o % fora de 0–100%. */
  foraDaFaixa: number
}

/** Uma coluna da grade (ou um cartão do resumo): uma loja, ou as lojas de uma região ou estado. */
export interface ColunaDaComparacao {
  id: string
  nome: string
  lojas: number[]
}

export interface Referencias {
  media: number | null
  melhor: number | null
  pior: number | null
  /** Quantas lojas têm valor na linha. */
  lojas: number
  /** Porcionamento: quantas delas têm o % fora de 0–100% (fora do Melhor e do Pior). */
  fora: number
  /** Porcionamento: quantas liberaram menos que o mínimo (fora do Melhor e do Pior). */
  pequenas: number
  /** Porcionamento: o Kg liberado mínimo para entrar no Melhor e no Pior. */
  minimoKg: number
}

export interface Celula {
  /** Porcionamento: o Kg liberado; desperdícios: o R$ no período. */
  base: number
  /** Porcionamento: o aproveitamento real (fração); desperdícios: o R$ por mês. */
  valor: number
  /** Porcionamento: Kg aproveitado; desperdícios: meses somados das lojas da coluna. */
  extra: number
  /** Δ — p.p. em fração no porcionamento (0,0052 = +0,52 p.p.); R$ por mês no desperdício. */
  d: number | null
  ganho: number | null
  /** Porcionamento: o % fora de 0–100%. */
  fora: boolean
  /** Degrau da cor (0 = perto da referência; 1 a 4 = cada vez mais longe). */
  nivel: 0 | 1 | 2 | 3 | 4
  /** A coluna está melhor que a referência. */
  aFavor: boolean
}

const SEM = 'Sem cadastro'

/**
 * R$ curto para a grade: `R$ 1,3 mi`, `R$ 652 mil`, `R$ 6,4 mil`, `R$ 631`, `R$ 5,29`. Uma casa
 * abaixo de R$ 100 mil e centavos só abaixo de R$ 100 — o R$ por mês de um item vai de centavos
 * a milhares.
 */
export function moedaCompacta(v: number): string {
  const a = Math.abs(v)
  const fmt = (x: number, casas: number) =>
    x.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
  if (a >= 1e6) return `R$ ${fmt(v / 1e6, 1)} mi`
  if (a >= 1e5) return `R$ ${fmt(v / 1e3, 0)} mil`
  if (a >= 1e3) return `R$ ${fmt(v / 1e3, 1)} mil`
  if (a >= 100) return `R$ ${fmt(v, 0)}`
  return `R$ ${fmt(v, 2)}`
}

/** O código no começo do nome (`1.24 FILE` → [1, 24]), para a ordem do plano. */
function codigo(nome: string): number[] {
  const m = /^\s*([\d.]+)/.exec(nome)
  return m ? m[1].split('.').filter(Boolean).map(Number) : [Number.POSITIVE_INFINITY]
}

function porCodigo(a: string, b: string): number {
  const x = codigo(a)
  const y = codigo(b)
  for (let k = 0; k < Math.max(x.length, y.length); k++)
    if ((x[k] ?? 0) !== (y[k] ?? 0)) return (x[k] ?? 0) - (y[k] ?? 0)
  return a.localeCompare(b, 'pt-BR')
}

/** Texto para comparar na busca: minúsculo e sem acento. */
export function paraBusca(t: string): string {
  return t.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

const idDaConta = (conta: string) => `conta:${conta}`
const idDoItem = (item: string) => `item:${item}`

function linha(
  tipo: LinhaDoPlano['tipo'],
  id: string,
  nome: string,
  conta: string,
  medida = ''
): LinhaDoPlano {
  return { id, tipo, nome, conta, aberto: false, itens: 0, medida }
}

/** A árvore e as somas por linha e loja, do que o handler devolve. */
export function baseDaComparacao(dados: ComparativosResposta): Base {
  const itensDaConta = new Map<string, Map<string, string>>()
  const lojas = new Set<number>()
  const porcionamento = new Map<string, Map<number, SomasPorcionamento>>()
  const desperdicio = new Map<string, Map<number, PerdaDaLoja>>()
  const mesesDaLoja = new Map<number, number>()
  let foraDaFaixa = 0

  const registrarItem = (conta: string, item: string, medida: string) => {
    const m = itensDaConta.get(conta) ?? new Map<string, string>()
    if (!m.has(item)) m.set(item, medida)
    itensDaConta.set(conta, m)
  }

  for (const r of dados.porcionamento ?? []) {
    lojas.add(r.loja)
    registrarItem(r.conta, r.item, '')
    if (r.liberado > 0 && (r.real <= 0 || r.real > r.liberado)) foraDaFaixa++
    for (const id of [ID_DO_TOTAL, idDaConta(r.conta), idDoItem(r.item)]) {
      const m = porcionamento.get(id) ?? new Map<number, SomasPorcionamento>()
      m.set(r.loja, somar([m.get(r.loja) ?? SOMAS_ZERO, r]))
      porcionamento.set(id, m)
    }
  }

  const d = dados.desperdicio
  if (d) {
    for (const l of d.lojas) mesesDaLoja.set(l.loja, l.meses)
    const mesesDaConta = new Map(d.contas.map((c) => [`${c.loja}|${c.conta}`, c.meses]))
    for (const r of d.itens) {
      lojas.add(r.loja)
      registrarItem(r.conta, r.item, r.medida)
      const niveis: Array<[string, number]> = [
        [ID_DO_TOTAL, mesesDaLoja.get(r.loja) ?? 0],
        [idDaConta(r.conta), mesesDaConta.get(`${r.loja}|${r.conta}`) ?? 0],
        [idDoItem(r.item), r.meses],
      ]
      for (const [id, meses] of niveis) {
        const m = desperdicio.get(id) ?? new Map<number, PerdaDaLoja>()
        const atual = m.get(r.loja)
        m.set(r.loja, {
          valor: (atual?.valor ?? 0) + r.valor,
          quantidade: (atual?.quantidade ?? 0) + r.quantidade,
          meses,
        })
        desperdicio.set(id, m)
      }
    }
  }

  const contas = [...itensDaConta.keys()].sort(porCodigo).map((conta) => {
    const itens = [...itensDaConta.get(conta)!]
      .sort((a, b) => porCodigo(a[0], b[0]))
      .map(([item, medida]) => linha('item', idDoItem(item), item, conta, medida))
    return {
      linha: { ...linha('conta', idDaConta(conta), conta, conta), itens: itens.length },
      itens,
    }
  })
  return {
    plano: dados.plano,
    arvore: { total: linha('total', ID_DO_TOTAL, 'Total do plano', ''), contas },
    lojas: [...lojas],
    porcionamento,
    desperdicio,
    mesesDaLoja,
    foraDaFaixa,
  }
}

/** As linhas à vista: o total, as contas e os itens das contas abertas (ou que casam a busca). */
export function linhasDaGrade(
  arvore: Arvore,
  abertas: ReadonlySet<string>,
  busca: string
): LinhaDoPlano[] {
  const termo = paraBusca(busca)
  const out: LinhaDoPlano[] = []
  if (!termo) out.push(arvore.total)
  for (const { linha: conta, itens } of arvore.contas) {
    const achados = termo ? itens.filter((i) => paraBusca(i.nome).includes(termo)) : itens
    const contaCasa = termo !== '' && paraBusca(conta.nome).includes(termo)
    if (termo && achados.length === 0 && !contaCasa) continue
    const aberta = termo ? true : abertas.has(conta.id)
    out.push({ ...conta, aberto: aberta })
    if (aberta) out.push(...(termo && !contaCasa ? achados : itens))
  }
  return out
}

/** As colunas da grade, na ordem: lojas pela ordem da tela; regiões e estados pelo nome. */
export function colunasDaComparacao(
  lojasComDado: number[],
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>,
  por: ColunasPor
): ColunaDaComparacao[] {
  const lojas = naOrdemDasLojas(lojasComDado, mapaDeLojas, (id) => id)
  if (por === 'loja')
    return lojas.map((n) => ({ id: `loja:${n}`, nome: nomeDaLoja(mapaDeLojas, n), lojas: [n] }))
  const grupos = new Map<string, number[]>()
  for (const n of lojas) {
    const l = mapaDeLojas.get(n)
    const chave = (por === 'regiao' ? l?.regiao : l?.uf) || SEM
    grupos.set(chave, [...(grupos.get(chave) ?? []), n])
  }
  return [...grupos]
    .sort((a, b) => (a[0] === SEM ? 1 : b[0] === SEM ? -1 : a[0].localeCompare(b[0], 'pt-BR')))
    .map(([nome, ls]) => ({ id: `${por}:${nome}`, nome, lojas: ls }))
}

/** O % fora de 0–100% (CP1). */
const foraDaFaixaDe = (pct: number) => pct <= 0 || pct > 1

/** A referência da linha, das lojas escolhidas com valor nela (CP1, CD1). */
export function referenciasDaLinha(base: Base, linhaId: string): Referencias {
  if (base.plano === 'porcionamento') {
    const m = base.porcionamento.get(linhaId)
    let lib = 0
    let real = 0
    let n = 0
    let fora = 0
    const lojas: SomasPorcionamento[] = []
    for (const s of m?.values() ?? []) {
      if (s.liberado <= 0) continue
      n++
      lib += s.liberado
      real += s.real
      lojas.push(s)
    }
    // CP1: o mínimo de volume para a régua — 10% do Kg liberado médio por loja na linha.
    const minimoKg = n > 0 ? (MINIMO_DO_VOLUME * lib) / n : 0
    const validos: number[] = []
    let pequenas = 0
    for (const s of lojas) {
      const pct = s.real / s.liberado
      if (foraDaFaixaDe(pct)) fora++
      else if (s.liberado < minimoKg) pequenas++
      else validos.push(pct)
    }
    if (n < 2) return { media: null, melhor: null, pior: null, lojas: n, fora, pequenas, minimoKg }
    return {
      media: real / lib,
      melhor: validos.length ? Math.max(...validos) : null,
      pior: validos.length ? Math.min(...validos) : null,
      lojas: n,
      fora,
      pequenas,
      minimoKg,
    }
  }
  const m = base.desperdicio.get(linhaId)
  let valor = 0
  let meses = 0
  const porMes: number[] = []
  const candidatos: number[] = []
  for (const [loja, p] of m ?? []) {
    const mesesDaLoja = base.mesesDaLoja.get(loja) ?? 0
    if (p.valor <= 0 || mesesDaLoja <= 0) continue
    valor += p.valor
    meses += mesesDaLoja
    const v = p.valor / mesesDaLoja
    porMes.push(v)
    if (p.meses * 2 >= mesesDaLoja) candidatos.push(v)
  }
  if (porMes.length < 2)
    return {
      media: null,
      melhor: null,
      pior: null,
      lojas: porMes.length,
      fora: 0,
      pequenas: 0,
      minimoKg: 0,
    }
  return {
    media: valor / meses,
    melhor: candidatos.length ? Math.min(...candidatos) : null,
    pior: Math.max(...porMes),
    lojas: porMes.length,
    fora: 0,
    pequenas: 0,
    minimoKg: 0,
  }
}

/** Degrau da cor: p.p. no porcionamento (CP2), distância relativa no desperdício (CD2). */
export function degrau(
  a: number,
  limites: readonly [number, number, number, number]
): Celula['nivel'] {
  if (a < limites[0]) return 0
  if (a < limites[1]) return 1
  if (a < limites[2]) return 2
  if (a < limites[3]) return 3
  return 4
}
export const DEGRAUS_PP = [0.5, 2, 5, 10] as const
export const DEGRAUS_RELATIVOS = [5, 10, 25, 50] as const

/** A célula de uma linha numa coluna (`null` = a coluna não tem valor na linha). */
export function celulaDaLinha(
  base: Base,
  linhaId: string,
  coluna: ColunaDaComparacao,
  ref: number | null
): Celula | null {
  if (base.plano === 'porcionamento') {
    const m = base.porcionamento.get(linhaId)
    const somas = coluna.lojas.map((l) => m?.get(l)).filter((s): s is SomasPorcionamento => !!s)
    const s = somar(somas)
    if (s.liberado <= 0) return null
    const valor = s.real / s.liberado
    const fora = foraDaFaixaDe(valor)
    const d = fora || ref === null ? null : valor - ref
    const compra = precoCompra(s)
    const ganho =
      d !== null && ref !== null && ref > 0 && compra !== null
        ? (s.liberado - s.real / ref) * compra
        : null
    return {
      base: s.liberado,
      valor,
      extra: s.real,
      d,
      ganho,
      fora,
      nivel: d === null ? 0 : degrau(Math.abs(d) * 100, DEGRAUS_PP),
      aFavor: d !== null && d > 0,
    }
  }
  const m = base.desperdicio.get(linhaId)
  let valorTotal = 0
  let meses = 0
  for (const l of coluna.lojas) {
    const p = m?.get(l)
    const mesesDaLoja = base.mesesDaLoja.get(l) ?? 0
    if (!p || p.valor <= 0 || mesesDaLoja <= 0) continue
    valorTotal += p.valor
    meses += mesesDaLoja
  }
  if (valorTotal <= 0 || meses <= 0) return null
  const valor = valorTotal / meses
  const d = ref === null ? null : valor - ref
  return {
    base: valorTotal,
    valor,
    extra: meses,
    d,
    ganho: d === null ? null : d * meses,
    fora: false,
    nivel: d === null || !ref ? 0 : degrau(Math.abs(d / ref) * 100, DEGRAUS_RELATIVOS),
    aFavor: d !== null && d < 0,
  }
}

// Os tons do modelo (`comparacao.ts` do dashboard-contas): verde a favor, vermelho contra, mais
// forte quanto mais longe; cinza perto da referência.
const TONS_A_FAVOR = [
  '',
  'bg-success/10 text-success',
  'bg-success/20 text-success',
  'bg-success/30 text-success',
  'bg-success text-success-foreground font-semibold',
]
const TONS_CONTRA = [
  '',
  'bg-destructive/10 text-destructive',
  'bg-destructive/20 text-destructive',
  'bg-destructive/30 text-destructive',
  'bg-destructive text-destructive-foreground font-semibold',
]

/** A classe da célula pela distância à referência. */
export function tomDaCelula(c: Celula | null): string {
  if (!c || c.d === null || c.nivel === 0) return 'text-muted-foreground'
  return tomDoNivel(c.nivel, c.aFavor)
}

/** A classe de um degrau (1–4), a favor ou contra; 0 = sem cor. Também a da aba Por índice. */
export function tomDoNivel(nivel: Celula['nivel'], aFavor: boolean): string {
  return aFavor ? TONS_A_FAVOR[nivel] : TONS_CONTRA[nivel]
}

/** O cartão de uma coluna no “Resumo das N colunas”, pelo Total do plano. */
export interface ResumoDaColuna {
  coluna: ColunaDaComparacao
  total: Celula | null
  /** Posição pelo Ganho R$ (1 = o maior); `null` sem Ganho. */
  posicao: number | null
  /** O item que mais pesa no Ganho (o maior; com Ganho ≤ 0, o menor: onde mais economiza). */
  destaque: { nome: string; ganho: number } | null
}

/** O resumo de cada coluna, do maior Ganho R$ para o menor (sem Ganho, no fim). */
export function resumosDasColunas(
  base: Base,
  colunas: ColunaDaComparacao[],
  referencia: Referencia
): ResumoDaColuna[] {
  const refTotal = referenciasDaLinha(base, ID_DO_TOTAL)[referencia]
  const itens = base.arvore.contas
    .flatMap((c) => c.itens)
    .map((i) => ({ linha: i, ref: referenciasDaLinha(base, i.id)[referencia] }))
  const resumos = colunas.map<ResumoDaColuna>((coluna) => {
    const total = celulaDaLinha(base, ID_DO_TOTAL, coluna, refTotal)
    let maior: { nome: string; ganho: number } | null = null
    let menor: { nome: string; ganho: number } | null = null
    for (const { linha, ref } of itens) {
      const c = celulaDaLinha(base, linha.id, coluna, ref)
      if (!c || c.ganho === null) continue
      if (!maior || c.ganho > maior.ganho) maior = { nome: linha.nome, ganho: c.ganho }
      if (!menor || c.ganho < menor.ganho) menor = { nome: linha.nome, ganho: c.ganho }
    }
    const ganho = total?.ganho ?? null
    return {
      coluna,
      total,
      posicao: null,
      destaque: ganho === null ? null : ganho > 0 ? maior : menor && menor.ganho < 0 ? menor : null,
    }
  })
  const comGanho = resumos
    .filter((r) => r.total?.ganho != null)
    .sort((a, b) => b.total!.ganho! - a.total!.ganho!)
  comGanho.forEach((r, k) => (r.posicao = k + 1))
  return [...comGanho, ...resumos.filter((r) => r.total?.ganho == null)]
}

/** O resumo da grade: o Ganho somado das colunas do lado ruim, e quantas são. */
export function resumoDaGrade(
  base: Base,
  colunas: ColunaDaComparacao[],
  referencia: Referencia
): { ganho: number; colunas: number } {
  const ref = referenciasDaLinha(base, ID_DO_TOTAL)[referencia]
  let ganho = 0
  let n = 0
  for (const c of colunas) {
    const t = celulaDaLinha(base, ID_DO_TOTAL, c, ref)
    if (!t || t.ganho === null || t.ganho <= 0) continue
    ganho += t.ganho
    n++
  }
  return { ganho, colunas: n }
}

// ── Textos das colunas e das referências (padrão 25): os mesmos na dica e na FAQ ──

export type Sub = 'base' | 'valor' | 'delta' | 'ganho'

export const TITULO_SUB: Record<Plano, Record<Sub, string>> = {
  porcionamento: { base: 'Kg lib.', valor: '% real', delta: 'Δ', ganho: 'Ganho R$' },
  desperdicio: { base: 'R$', valor: 'R$/mês', delta: 'Δ', ganho: 'Ganho R$' },
}

/** A dica de cada coluna de uma loja; `ref` é a referência por extenso ("a média das lojas"). */
export function dicaDoSub(plano: Plano, sub: Sub, ref: string): string {
  if (plano === 'porcionamento') {
    if (sub === 'base') return 'Kg liberado no período, nas lojas da coluna.'
    if (sub === 'valor')
      return 'Aproveitamento real: quanto do Kg liberado virou porção.\nConta: Kg aproveitado ÷ Kg liberado.'
    if (sub === 'delta')
      return `Quantos pontos o aproveitamento real está acima (+) ou abaixo (−) de ${ref}. Verde = aproveita mais.\nConta: % real − referência. Cor em degraus de 0,5, 2, 5 e 10 p.p.`
    return `Quanto a coluna deixaria de comprar se aproveitasse como ${ref} (+), ou quanto já economiza (−). Abaixo de R$ 500, em branco.\nConta: (Kg liberado − Kg aproveitado ÷ % da referência) × preço de compra.`
  }
  if (sub === 'base')
    return 'Valor desperdiçado no período: quantidade × custo do cadastro do item.'
  if (sub === 'valor')
    return 'O desperdício por mês.\nConta: R$ ÷ meses com perda lançada na loja (em qualquer item).'
  if (sub === 'delta')
    return `Quanto o R$ por mês está acima (+) ou abaixo (−) de ${ref}. Verde = desperdiça menos.\nConta: R$/mês − referência. A cor segue a distância relativa: 5, 10, 25 e 50%.`
  return `Quanto a coluna desperdiçaria a menos no R$ por mês de ${ref} (+), ou quanto já desperdiça a menos (−). Abaixo de R$ 500, em branco.\nConta: Δ × meses com perda.`
}

export const DICA_DA_REF: Record<Plano, Record<Referencia, string>> = {
  porcionamento: {
    media:
      'O aproveitamento real das lojas escolhidas que liberaram o item; quem libera mais pesa mais.\nConta: Kg aproveitado somado ÷ Kg liberado somado.',
    melhor:
      'O maior aproveitamento real entre as lojas escolhidas que liberaram o item. Não entram a loja com o % fora de 0–100% nem a que liberou menos de 10% do Kg médio por loja na linha.',
    pior: 'O menor aproveitamento real entre as lojas escolhidas que liberaram o item. Não entram a loja com o % fora de 0–100% nem a que liberou menos de 10% do Kg médio por loja na linha.',
  },
  desperdicio: {
    media:
      'O R$ por mês das lojas escolhidas com perda na linha.\nConta: R$ somado ÷ meses com perda somados.',
    melhor:
      'O menor R$ por mês, entre as lojas que lançaram perda na linha em ao menos metade dos meses delas.',
    pior: 'O maior R$ por mês entre as lojas escolhidas com perda na linha.',
  },
}
