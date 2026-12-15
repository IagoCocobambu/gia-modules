import { MINIMO_DO_VOLUME } from './comparativos'
import { nomeDaLoja, percentual, precoReal, SOMAS_ZERO } from './helpers'
import type { LojaDoPlano, LojaItemPorcionamento, SomasPorcionamento } from './types'

// O cartão "Preço real do Kg por loja" da Visão geral (conceito §15; proposta A de
// docs/artefatos/preco-real-por-loja-propostas.html, escolha do usuário em 15/12/2026): cada loja
// contra o ESPERADO, e não contra o preço das lojas juntas. Com "Todos os itens", o preço de uma
// loja depende do que ela porciona: a que só trabalha itens baratos parecia barata sem ser.
// Puro, sem React.
//
// • PE1 — Esperado da loja = Σ (preço real do item nas lojas escolhidas juntas × Kg aproveitado do
//   item na loja) ÷ Σ Kg aproveitado. É o preço que ela teria comprando e aproveitando como as
//   lojas escolhidas, nos mesmos itens. Com um item só, é o preço das lojas juntas no item.
// • PE2 — Preço real da loja = R2 (Compra ÷ Aproveitamento Real), só nos itens que entram na
//   comparação (com preço e com Kg aproveitado): as duas contas usam os mesmos Kg.
// • PE3 — Diferença = Preço real ÷ Esperado − 1.
// • PE4 — Os meses com o preço de compra fora da curva não entram (a regra da aba Validações;
//   vêm tirados do handler, `semForaDaCurva`).
// • PE5 — Ficam fora do gráfico, e no fim da tabela com o motivo, as lojas com menos de 10% do Kg
//   liberado médio por loja, com o aproveitamento fora de 0–100% (as regras da Por índice e dos
//   Comparativos) e sem preço. Elas continuam no preço das lojas juntas, como na Média de lá.

export type MotivoFora = 'pouco' | 'aproveitamento' | 'semPreco'

export const TEXTO_DO_MOTIVO: Record<MotivoFora, string> = {
  pouco: 'Não: pouco Kg',
  aproveitamento: 'Não: aproveitamento',
  semPreco: 'Não: sem preço',
}

export const TEXTO_ESPERADO =
  'O preço que a loja teria se comprasse e aproveitasse como as lojas escolhidas juntas, nos mesmos itens. Conta: preço real de cada item × Kg aproveitado dele na loja ÷ Kg aproveitado da loja.'
export const TEXTO_DIFERENCA =
  'Quanto a loja está acima (+) ou abaixo (−) do esperado. Conta: Preço Real ÷ Esperado − 1.'

/** Uma loja contra o esperado. */
export interface LojaNoPreco {
  numero: number
  nome: string
  /** Só o que entra na comparação: liberado, aproveitado e compra dos itens com preço. */
  somas: SomasPorcionamento
  preco: number | null
  esperado: number | null
  /** Fração: 0,15 = 15% mais cara que o esperado. */
  diferenca: number | null
  fora: MotivoFora | null
  /** Meses de item tirados por preço fora da curva. */
  mesesFora: number
}

export interface PrecoPorLoja {
  /** As lojas comparadas, da mais cara para a mais barata contra o esperado. */
  comparadas: LojaNoPreco[]
  /** As que ficam fora do gráfico, pelo nome. */
  fora: LojaNoPreco[]
  /** Preços (loja × item × mês) tirados por estarem fora da curva. */
  mesesFora: number
}

const comoSomas = (l: LojaItemPorcionamento): SomasPorcionamento => ({
  ...SOMAS_ZERO,
  liberado: l.semForaDaCurva.liberado,
  real: l.semForaDaCurva.real,
  compraVezesLiberado: l.semForaDaCurva.compraVezesLiberado,
  liberadoComPreco: l.semForaDaCurva.liberadoComPreco,
})

/** Cada loja contra o esperado, em todos os itens (`item` vazio) ou só no escolhido. */
export function precoPorLoja(
  linhas: readonly LojaItemPorcionamento[],
  item: string,
  mapa: ReadonlyMap<number, LojaDoPlano>
): PrecoPorLoja {
  const doRecorte = item ? linhas.filter((l) => l.item === item) : linhas
  const juntas = new Map<string, SomasPorcionamento>()
  const porLoja = new Map<number, LojaItemPorcionamento[]>()
  for (const l of doRecorte) {
    const s = juntas.get(l.item) ?? { ...SOMAS_ZERO }
    const n = comoSomas(l)
    s.liberado += n.liberado
    s.real += n.real
    s.compraVezesLiberado += n.compraVezesLiberado
    s.liberadoComPreco += n.liberadoComPreco
    juntas.set(l.item, s)
    const lista = porLoja.get(l.loja) ?? []
    lista.push(l)
    porLoja.set(l.loja, lista)
  }
  const precoDoItem = new Map([...juntas].map(([nome, s]) => [nome, precoReal(s)]))
  const liberadoTotal = doRecorte.reduce((s, l) => s + l.liberado, 0)
  const minimo = porLoja.size > 0 ? (MINIMO_DO_VOLUME * liberadoTotal) / porLoja.size : 0

  const lojas = [...porLoja].map(([numero, itens]): LojaNoPreco => {
    const somas = { ...SOMAS_ZERO }
    let esperadoVezesKg = 0
    let mesesFora = 0
    // O volume e o aproveitamento são os da loja inteira, como na aba Por índice.
    const inteira = { ...SOMAS_ZERO }
    for (const l of itens) {
      inteira.liberado += l.liberado
      inteira.real += l.real
      mesesFora += l.semForaDaCurva.mesesFora
      const s = comoSomas(l)
      const daLoja = precoReal(s)
      const dasJuntas = precoDoItem.get(l.item) ?? null
      if (daLoja === null || dasJuntas === null) continue
      somas.liberado += s.liberado
      somas.real += s.real
      // Item com parte do Kg sem preço: o preço médio vale para o Kg todo (R2).
      somas.compraVezesLiberado += (s.compraVezesLiberado / s.liberadoComPreco) * s.liberado
      somas.liberadoComPreco += s.liberado
      esperadoVezesKg += dasJuntas * s.real
    }
    const preco = precoReal(somas)
    const aproveitamento = percentual(inteira, 'real') ?? 0
    const fora: MotivoFora | null =
      inteira.liberado < minimo
        ? 'pouco'
        : aproveitamento <= 0 || aproveitamento > 1
          ? 'aproveitamento'
          : preco === null
            ? 'semPreco'
            : null
    const esperado = preco !== null ? esperadoVezesKg / somas.real : null
    return {
      numero,
      nome: nomeDaLoja(mapa, numero),
      somas: preco !== null ? somas : { ...SOMAS_ZERO, ...inteira },
      preco,
      esperado,
      diferenca: preco !== null && esperado ? preco / esperado - 1 : null,
      fora,
      mesesFora,
    }
  })
  return {
    comparadas: lojas
      .filter((l) => l.fora === null)
      .sort((a, b) => (b.diferenca ?? 0) - (a.diferenca ?? 0)),
    fora: lojas
      .filter((l) => l.fora !== null)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })),
    mesesFora: lojas.reduce((s, l) => s + l.mesesFora, 0),
  }
}
