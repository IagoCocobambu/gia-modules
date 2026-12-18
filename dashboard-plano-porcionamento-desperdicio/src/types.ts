// Tipos do domínio. O que os handlers de `src/server/` devolvem (cada handler declara os seus,
// porque é auto-contido; estes são os mesmos, do lado da tela).

/** Os dois planos do painel (o seletor da barra de filtros). */
export type Plano = 'porcionamento' | 'desperdicio'

/** As visões (abas) de cada plano — as do Superset (conceito §3). */
export type VisaoPorcionamento = 'consolidado' | 'individual' | 'comparativo' | 'base'
export type VisaoDesperdicio = 'consolidado' | 'individual' | 'anos' | 'lojas'
export type Visao = VisaoPorcionamento | VisaoDesperdicio

/** Uma loja da barra de filtros. A chave é o NÚMERO (o prefixo do nome: `01.CB GOIANIA` → 1). */
export interface LojaDoPlano {
  numero: number
  /** A Empresa da loja no portal. */
  empresaId: number
  nome: string
  /** Regional da rede (NCO, NE, SPC, SPISE, SUL); vazio = não informada. */
  regiao: string
  /** Sigla do estado; vazio = não informado. */
  uf: string
  porcionamento: boolean
  desperdicio: boolean
  /** Do acesso do usuário (e não só da rede, pela `.ler-rede`). */
  doAcesso: boolean
}

/** Meses `AAAA-MM`, as duas pontas incluídas (o `PeriodoDeMeses` do SDK). */
export interface Meses {
  de: string
  ate: string
}

export interface LojasResposta {
  lojas: LojaDoPlano[]
  /** O primeiro e o último mês com dado em cada plano; `null` sem dado. */
  meses: { porcionamento: Meses | null; desperdicio: Meses | null }
  rede: boolean
}

/** Somas do porcionamento (Kg) e o numerador do preço médio do Kg. */
export interface SomasPorcionamento {
  liberado: number
  global: number
  real: number
  nobre: number
  secundario: number
  subproduto: number
  compraVezesLiberado: number
  liberadoComPreco: number
}

export interface LinhaPorcionamento extends SomasPorcionamento {
  conta: string
  item: string
  loja?: number
  /** AAAAMM (202603): o período pode cruzar o ano. */
  mes?: number
}

export interface PorcionamentoResposta {
  periodo: Meses
  visao: VisaoPorcionamento
  linhas: LinhaPorcionamento[]
}

export interface PerdasDoItem {
  menor: number
  lojaMenor: number
  media: number
  maior: number
  lojaMaior: number
  lojas: number
}

export interface LinhaDesperdicio {
  conta: string
  item: string
  categoria: string
  medida: string
  quantidade: number
  valor: number
  loja?: number
  mes?: number
  ano?: number
  perdas?: PerdasDoItem
}

export interface DesperdicioResposta {
  periodo: Meses
  visao: VisaoDesperdicio
  linhas: LinhaDesperdicio[]
}

/** A foto do clique em Consultar: o que a tela mostra. */
export interface Consulta {
  /** Um mês (`de` = `ate`) ou de um mês até outro. */
  periodo: Meses
  /** Números das lojas, em ordem. */
  lojas: number[]
}

// ── Visão geral (handler `visao-geral`, conceito §11) ───────────────────────

/** Contra o que a variação compara: o ano anterior ou o período anterior, do mesmo tamanho. */
export type ModoDeComparacao = 'ano' | 'anterior'

export interface LojaMesPorcionamento extends SomasPorcionamento {
  loja: number
  /** AAAAMM. */
  mes: number
}

/** As somas do preço, sem os meses com o preço de compra fora da curva (a regra da Validações). */
export interface SomasDoPreco {
  liberado: number
  real: number
  compraVezesLiberado: number
  liberadoComPreco: number
  /** Quantos meses saíram por estarem fora da curva. */
  mesesFora: number
}

export interface LojaItemPorcionamento extends SomasPorcionamento {
  loja: number
  conta: string
  item: string
  semForaDaCurva: SomasDoPreco
  /** Cada mês do período com plano, em ordem: [AAAAMM, Kg liberado, Kg aproveitado (real)]. */
  meses: Array<[number, number, number]>
}

export interface LojaMesDesperdicio {
  loja: number
  /** AAAAMM. */
  mes: number
  valor: number
}

export interface ItemDoDesperdicio {
  conta: string
  item: string
  categoria: string
  medida: string
  quantidade: number
  valor: number
}

interface VisaoGeralBase {
  /** As duas janelas, em AAAAMM. */
  periodo: { de: number; ate: number }
  comparacao: { de: number; ate: number }
}

export interface VisaoGeralPorcionamento extends VisaoGeralBase {
  plano: 'porcionamento'
  lojaMes: LojaMesPorcionamento[]
  lojaItem: LojaItemPorcionamento[]
}

export interface VisaoGeralDesperdicio extends VisaoGeralBase {
  plano: 'desperdicio'
  lojaMes: LojaMesDesperdicio[]
  itens: ItemDoDesperdicio[]
  /**
   * Cada conta em cada loja, nas duas janelas e nos mesmos meses do ano anterior (o cartão Ano a
   * ano não muda com o "Comparar com"); `meses` = [AAAAMM, valor], em ordem.
   */
  contaLoja: Array<{ conta: string; loja: number; meses: Array<[number, number]> }>
  /** `terminados`: a mesma contagem sem o mês em andamento (e o par dele), para a variação. */
  itensComPerda: {
    periodo: number
    comparacao: number
    terminados: { periodo: number; comparacao: number }
  }
}

export type VisaoGeralResposta = VisaoGeralPorcionamento | VisaoGeralDesperdicio

// ── Comparativos (handler `comparativos`, conceito §12) ─────────────────────

export interface ItemComparadoDesperdicio {
  loja: number
  conta: string
  item: string
  medida: string
  quantidade: number
  valor: number
  /** Meses com perda lançada no item. */
  meses: number
}

export interface ComparativosResposta {
  plano: Plano
  /** AAAAMM. */
  periodo: { de: number; ate: number }
  porcionamento?: LojaItemPorcionamento[]
  desperdicio?: {
    itens: ItemComparadoDesperdicio[]
    /** Meses com perda em algum item da conta. */
    contas: Array<{ loja: number; conta: string; meses: number }>
    /** Meses com perda em algum item. */
    lojas: Array<{ loja: number; meses: number }>
  }
}

// ── Validações (handler `validacoes`, conceito §14) ─────────────────────────

/** Uma loja × mês × item do porcionamento com algo a conferir (as somas já com CB e VST). */
export interface LinhaValidacaoPorcionamento {
  loja: number
  /** AAAAMM. */
  mes: number
  item: string
  liberado: number
  real: number
  global: number
  nobre: number
  secundario: number
  subproduto: number
  /** Preço de compra (média ponderada pelo liberado); `null` sem preço. */
  preco: number | null
  /** Kg liberado sem preço de compra. */
  liberadoSemPreco: number
  /** Mediana do preço do item nas lojas e meses da consulta. */
  mediana: number | null
}

/** Um item de desperdício com algo a conferir no cadastro. */
export interface ItemDoCadastro {
  conta: string
  item: string
  medida: string
  custoCadastro: number
  /** Lançamentos (loja × mês) com perda no item. */
  linhas: number
  lojas: number
  quantidade: number
  /** Quantidade × custo lançado no plano. */
  valorPeloPlano: number
  /** Lançamentos com o custo do plano abaixo da metade ou acima do dobro do cadastro. */
  divergentes: number
  lojasDivergentes: number
  medianaDoPlano: number | null
}

export interface ValidacoesResposta {
  plano: Plano
  /** AAAAMM. */
  periodo: { de: number; ate: number }
  /** Os meses com plano de cada loja; no desperdício, com a perda do mês. */
  meses: Array<{ loja: number; mes: number; valor: number }>
  porcionamento?: LinhaValidacaoPorcionamento[]
  cadastro?: ItemDoCadastro[]
}
