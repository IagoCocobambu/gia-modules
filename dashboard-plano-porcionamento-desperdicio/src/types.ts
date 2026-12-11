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
  nome: string
  /** Regional da rede (NCO, NE, SPC, SPISE, SUL); vazio = não informada. */
  regiao: string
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
