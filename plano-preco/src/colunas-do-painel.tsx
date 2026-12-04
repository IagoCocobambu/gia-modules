import type { ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import type { ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import type { ColunaDoExcel } from './exportar'
import {
  formatConsumo,
  formatMes,
  formatMoeda,
  formatPercentual,
  formatQuantidade,
  formatUnidade,
} from './helpers'
import type { LojaNoMesDoItem, ParteDoGasto, PrecoForaDoPadrao } from './types'
import {
  acimaDoMelhor,
  aMaisSobreFaturamento,
  diferenca,
  pagoSobreFaturamento,
  somarTotais,
  type DesempenhoDaUnidade,
  type Totais,
} from './visao-geral'

// As tabelas dos cartões do painel em tela cheia (docs/conceito.md §22.1). Cada campo é
// declarado UMA vez e vira as duas coisas: a coluna do `DataReport` e a coluna do Excel do
// Exportar dele — o arquivo sai com as mesmas colunas, na mesma ordem, que a tela.

/** `variacao` = fração com sinal (+12,34%). */
export type Tipo = 'texto' | 'moeda' | 'pct' | 'variacao' | 'numero'

export interface Campo<T> {
  id: string
  titulo: string
  tipo: Tipo
  valor: (linha: T) => string | number | null
  /** No celular: à vista no cartão (`primary`) ou em "Ver mais" (`detail`). */
  mobile: 'primary' | 'detail'
  /** Largura da coluna no Excel. */
  largura: number
  /** Valor em destaque (o gasto a mais). */
  destaque?: boolean
  /** Célula própria (o ⚠ do item); sem ela, o valor formatado pelo tipo. */
  celula?: (linha: T) => ReactNode
  /** Começa escondida na tela (o botão de colunas a mostra); vai sempre no Excel. */
  oculta?: boolean
  /**
   * O valor na linha de um GRUPO da árvore (`TabelaEmArvore`), a partir dos itens dele (ex.: a
   * soma do pago). Sem ele, a linha do grupo fica vazia na coluna — preço e quantidade não se
   * somam entre itens de unidades diferentes.
   */
  noGrupo?: (itens: T[]) => string | number | null
}

const CALCULADORA = {
  texto: false,
  moeda: 'moeda',
  pct: 'percentual',
  variacao: 'percentual',
  numero: 'numero',
} as const

export function formatar(tipo: Tipo, v: string | number | null): string {
  if (v === null || v === '') return '—'
  if (tipo === 'texto') return String(v)
  const n = Number(v)
  if (tipo === 'moeda') return formatMoeda(n)
  if (tipo === 'pct') return formatPercentual(n)
  if (tipo === 'variacao') return `${n > 0 ? '+' : ''}${formatPercentual(n)}`
  return formatQuantidade(n)
}

/**
 * O valor do campo formatado pelo tipo, à esquerda como todo valor de tabela (padrão 21 do
 * workspace; número com `tabular-nums`). Função, não componente: este arquivo não exporta
 * componentes (react-refresh do host).
 */
export function valorDoCampo<T>(campo: Campo<T>, v: string | number | null, grupo = false) {
  return (
    <span
      className={cn(
        'whitespace-nowrap',
        campo.tipo !== 'texto' && 'tabular-nums',
        campo.destaque && 'font-medium text-warning',
        grupo && 'font-semibold',
        v === null && 'text-muted-foreground'
      )}
    >
      {formatar(campo.tipo, v)}
    </span>
  )
}

export const calculadoraDoTipo = (tipo: Tipo) => CALCULADORA[tipo]

export function colunasDosCampos<T>(campos: Campo<T>[]): ColumnDef<T, unknown>[] {
  return campos.map((c) => ({
    id: c.id,
    header: c.titulo,
    accessorFn: c.valor,
    meta: { mobile: c.mobile, calculadora: CALCULADORA[c.tipo] },
    cell: ({ row }) => (c.celula ? c.celula(row.original) : valorDoCampo(c, c.valor(row.original))),
  }))
}

export function excelDosCampos<T>(campos: Campo<T>[]): ColunaDoExcel<T>[] {
  return campos.map((c) => ({
    titulo: c.titulo,
    largura: c.largura,
    formato: c.tipo === 'texto' ? undefined : c.tipo,
    valor: c.valor,
  }))
}

const aMais = (p: { pago: number; pelo: number }) => p.pago - p.pelo
const acima = (p: { pago: number; pelo: number }) => (p.pelo > 0 ? p.pago / p.pelo - 1 : null)

/** A loja e os meses do menor ou do maior preço de um item (`grafico-lojas`). */
export interface OndeFoi {
  loja: string
  meses: string[]
}

/** Um item no painel: o período, o "Comparar com" e o que vem do `grafico-lojas`. */
export interface ItemDoPainel extends ParteDoGasto {
  /** CB, Vasto ou CB e Vasto; `null` enquanto o `grafico-lojas` não chega. */
  marca: string | null
  menorEm: OndeFoi | null
  maiorEm: OndeFoi | null
  /** O mesmo item nos meses da comparação (todas as operações escolhidas); `null` sem compra. */
  comp: { pago: number; quantidade: number } | null
}

const variacaoDe = (atual: number | null, anterior: number | null): number | null =>
  atual === null || anterior === null || anterior <= 0 ? null : atual / anterior - 1
const precoMedio = (pago: number, quantidade: number) => (quantidade > 0 ? pago / quantidade : null)
const mesesPorExtenso = (meses: string[]) => meses.map(formatMes).join(', ') || null
// A linha da categoria na árvore do Gasto por categoria: só o que se soma entre itens (a
// quantidade e os preços não — a categoria mistura unidades).
const somaDosItens = (itens: ItemDoPainel[]) => ({
  pago: itens.reduce((s, i) => s + i.pago, 0),
  pelo: itens.reduce((s, i) => s + i.pelo, 0),
})
const pagoComparado = (itens: ItemDoPainel[]) =>
  itens.some((i) => i.comp) ? itens.reduce((s, i) => s + (i.comp?.pago ?? 0), 0) : null

/** Os itens (cartões Gasto por categoria e Itens com mais gasto a mais). */
export function camposItens(nomeComparacao: string): Campo<ItemDoPainel>[] {
  return [
    {
      id: 'nome',
      titulo: 'Item',
      tipo: 'texto',
      valor: (i) => i.nome,
      mobile: 'primary',
      largura: 44,
      celula: (i) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium">
          {i.foraDoPadrao > 0 && (
            <TriangleAlert
              className="h-3.5 w-3.5 shrink-0 text-warning"
              aria-label="Tem preço fora do padrão"
            />
          )}
          {i.nome}
        </span>
      ),
    },
    {
      id: 'aMais',
      titulo: 'Gasto a mais',
      tipo: 'moeda',
      valor: aMais,
      noGrupo: (is) => aMais(somaDosItens(is)),
      mobile: 'primary',
      largura: 18,
      destaque: true,
    },
    {
      id: 'acima',
      titulo: 'Acima do melhor preço',
      tipo: 'pct',
      valor: acima,
      noGrupo: (is) => acima(somaDosItens(is)),
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'pago',
      titulo: 'Pago',
      tipo: 'moeda',
      valor: (i) => i.pago,
      noGrupo: (is) => somaDosItens(is).pago,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'pagoComp',
      titulo: `Pago ${nomeComparacao}`,
      tipo: 'moeda',
      valor: (i) => i.comp?.pago ?? null,
      noGrupo: pagoComparado,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'varPago',
      titulo: 'Variação do pago',
      tipo: 'variacao',
      valor: (i) => variacaoDe(i.pago, i.comp?.pago ?? null),
      noGrupo: (is) => variacaoDe(somaDosItens(is).pago, pagoComparado(is)),
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'quantidade',
      titulo: 'Quantidade',
      tipo: 'numero',
      valor: (i) => i.quantidade,
      mobile: 'detail',
      largura: 13,
    },
    {
      id: 'quantidadeComp',
      titulo: `Quantidade ${nomeComparacao}`,
      tipo: 'numero',
      valor: (i) => i.comp?.quantidade ?? null,
      mobile: 'detail',
      largura: 15,
    },
    {
      id: 'unidade',
      titulo: 'Unidade',
      tipo: 'texto',
      valor: (i) => formatUnidade(i.medida) || null,
      mobile: 'detail',
      largura: 9,
    },
    {
      id: 'medio',
      titulo: 'Preço médio',
      tipo: 'moeda',
      valor: (i) => precoMedio(i.pago, i.quantidade),
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'medioComp',
      titulo: `Preço médio ${nomeComparacao}`,
      tipo: 'moeda',
      valor: (i) => (i.comp ? precoMedio(i.comp.pago, i.comp.quantidade) : null),
      mobile: 'detail',
      largura: 16,
    },
    {
      id: 'varMedio',
      titulo: 'Variação do preço',
      tipo: 'variacao',
      valor: (i) =>
        variacaoDe(
          precoMedio(i.pago, i.quantidade),
          i.comp ? precoMedio(i.comp.pago, i.comp.quantidade) : null
        ),
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'menor',
      titulo: 'Menor preço',
      tipo: 'moeda',
      valor: (i) => i.menor,
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'lojaMenor',
      titulo: 'Loja do menor preço',
      tipo: 'texto',
      valor: (i) => i.menorEm?.loja ?? null,
      mobile: 'detail',
      largura: 28,
    },
    {
      id: 'mesMenor',
      titulo: 'Mês do menor preço',
      tipo: 'texto',
      valor: (i) => (i.menorEm ? mesesPorExtenso(i.menorEm.meses) : null),
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'maior',
      titulo: 'Maior preço',
      tipo: 'moeda',
      valor: (i) => i.maior,
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'lojaMaior',
      titulo: 'Loja do maior preço',
      tipo: 'texto',
      valor: (i) => i.maiorEm?.loja ?? null,
      mobile: 'detail',
      largura: 28,
    },
    {
      id: 'mesMaior',
      titulo: 'Mês do maior preço',
      tipo: 'texto',
      valor: (i) => (i.maiorEm ? mesesPorExtenso(i.maiorEm.meses) : null),
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'categoria',
      titulo: 'Categoria',
      tipo: 'texto',
      valor: (i) => i.categoria || null,
      mobile: 'detail',
      largura: 24,
    },
    {
      id: 'marca',
      titulo: 'Marca',
      tipo: 'texto',
      valor: (i) => i.marca,
      mobile: 'detail',
      largura: 11,
    },
    {
      id: 'lojas',
      titulo: 'Lojas',
      tipo: 'numero',
      valor: (i) => i.lojas,
      mobile: 'detail',
      largura: 8,
    },
    {
      id: 'fora',
      titulo: 'Preços fora do padrão',
      tipo: 'numero',
      valor: (i) => i.foraDoPadrao || null,
      noGrupo: (is) => is.reduce((s, i) => s + i.foraDoPadrao, 0) || null,
      mobile: 'detail',
      largura: 14,
    },
    {
      // O número no plano só no Excel por padrão (R13: na tela, o item sem o número).
      id: 'indice',
      titulo: 'Nº no plano',
      tipo: 'texto',
      valor: (i) => i.indice || null,
      mobile: 'detail',
      largura: 11,
      oculta: true,
    },
  ]
}

/** Um mês do período, com o mês da comparação ao lado (cartões da Evolução). */
export interface MesDoPainel {
  mes: string
  totais: Totais
  mesComparacao: string | null
  comparacao: Totais | null
}

export function camposMeses(nomeComparacao: string): Campo<MesDoPainel>[] {
  // Na árvore loja → mês (Por loja), a linha da loja soma os meses dela.
  const soma = (ms: MesDoPainel[]) => somarTotais(ms.map((m) => m.totais))
  const somaComp = (ms: MesDoPainel[]) => {
    const c = ms.flatMap((m) => (m.comparacao ? [m.comparacao] : []))
    return c.length ? somarTotais(c) : null
  }
  return [
    {
      id: 'mes',
      titulo: 'Mês',
      tipo: 'texto',
      valor: (m) => formatMes(m.mes),
      mobile: 'primary',
      largura: 10,
    },
    {
      id: 'lojas',
      titulo: 'Lojas',
      tipo: 'numero',
      valor: (m) => m.totais.lojas,
      mobile: 'detail',
      largura: 8,
    },
    {
      id: 'pago',
      titulo: 'Pago',
      tipo: 'moeda',
      valor: (m) => m.totais.pago,
      noGrupo: (ms) => soma(ms).pago,
      mobile: 'primary',
      largura: 18,
    },
    {
      id: 'pelo',
      titulo: 'Pelo melhor preço',
      tipo: 'moeda',
      valor: (m) => m.totais.pelo,
      noGrupo: (ms) => soma(ms).pelo,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'aMais',
      titulo: 'Gasto a mais',
      tipo: 'moeda',
      valor: (m) => m.totais.aMais,
      noGrupo: (ms) => soma(ms).aMais,
      mobile: 'primary',
      largura: 18,
      destaque: true,
    },
    {
      id: 'acima',
      titulo: 'Acima do melhor preço',
      tipo: 'pct',
      valor: (m) => acimaDoMelhor(m.totais),
      noGrupo: (ms) => acimaDoMelhor(soma(ms)),
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'faturamento',
      titulo: 'Faturamento',
      tipo: 'moeda',
      valor: (m) => m.totais.faturamento || null,
      noGrupo: (ms) => soma(ms).faturamento || null,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'sobreFat',
      titulo: 'Gasto a mais ÷ faturamento',
      tipo: 'pct',
      valor: (m) => aMaisSobreFaturamento(m.totais),
      noGrupo: (ms) => aMaisSobreFaturamento(soma(ms)),
      mobile: 'detail',
      largura: 16,
    },
    {
      id: 'pagoSobreFat',
      titulo: 'Gasto total ÷ faturamento',
      tipo: 'pct',
      valor: (m) => pagoSobreFaturamento(m.totais),
      noGrupo: (ms) => pagoSobreFaturamento(soma(ms)),
      mobile: 'detail',
      largura: 16,
    },
    {
      id: 'mesComp',
      titulo: `Mês ${nomeComparacao}`,
      tipo: 'texto',
      valor: (m) => (m.mesComparacao ? formatMes(m.mesComparacao) : null),
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'acimaComp',
      titulo: `Acima do melhor preço ${nomeComparacao}`,
      tipo: 'pct',
      valor: (m) => (m.comparacao ? acimaDoMelhor(m.comparacao) : null),
      noGrupo: (ms) => {
        const c = somaComp(ms)
        return c ? acimaDoMelhor(c) : null
      },
      mobile: 'detail',
      largura: 16,
    },
    {
      id: 'difAcima',
      titulo: 'Diferença do acima',
      tipo: 'pct',
      valor: (m) =>
        m.comparacao ? diferenca(acimaDoMelhor(m.totais), acimaDoMelhor(m.comparacao)) : null,
      noGrupo: (ms) => {
        const c = somaComp(ms)
        return c ? diferenca(acimaDoMelhor(soma(ms)), acimaDoMelhor(c)) : null
      },
      mobile: 'detail',
      largura: 12,
    },
  ]
}

/** Uma loja (ou região) no período ou num mês (`mes`). */
type UnidadeDoPainel = DesempenhoDaUnidade & { mes?: string }

/**
 * As lojas (ou regiões) no período ou, com `comMes`, em cada mês (cartão Desempenho das
 * lojas).
 */
export function camposLojas(por: 'loja' | 'regiao', comMes = false): Campo<UnidadeDoPainel>[] {
  const mes: Campo<UnidadeDoPainel>[] = comMes
    ? [
        {
          id: 'mes',
          titulo: 'Mês',
          tipo: 'texto',
          valor: (u) => (u.mes ? formatMes(u.mes) : null),
          mobile: 'primary',
          largura: 10,
        },
      ]
    : []
  return [
    {
      id: 'nome',
      titulo: por === 'loja' ? 'Loja' : 'Região',
      tipo: 'texto',
      valor: (u) => u.nome,
      mobile: 'primary',
      largura: 30,
      celula: (u) => <span className="whitespace-nowrap font-medium">{u.nome}</span>,
    },
    ...mes,
    por === 'loja'
      ? {
          id: 'regiao',
          titulo: 'Região',
          tipo: 'texto',
          valor: (u) => u.regiao || null,
          mobile: 'detail',
          largura: 10,
        }
      : {
          id: 'lojas',
          titulo: 'Lojas',
          tipo: 'numero',
          valor: (u) => u.lojas,
          mobile: 'detail',
          largura: 8,
        },
    {
      id: 'pago',
      titulo: 'Pago',
      tipo: 'moeda',
      valor: (u) => u.totais.pago,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'aMais',
      titulo: 'Gasto a mais',
      tipo: 'moeda',
      valor: (u) => u.totais.aMais,
      mobile: 'primary',
      largura: 18,
      destaque: true,
    },
    {
      id: 'acima',
      titulo: 'Acima do melhor preço',
      tipo: 'pct',
      valor: (u) => acimaDoMelhor(u.totais),
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'faturamento',
      titulo: 'Faturamento',
      tipo: 'moeda',
      valor: (u) => u.totais.faturamento || null,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'sobreFat',
      titulo: 'Gasto a mais ÷ faturamento',
      tipo: 'pct',
      valor: (u) => aMaisSobreFaturamento(u.totais),
      mobile: 'primary',
      largura: 16,
    },
    {
      id: 'pagoSobreFat',
      titulo: 'Gasto total ÷ faturamento',
      tipo: 'pct',
      valor: (u) => pagoSobreFaturamento(u.totais),
      mobile: 'detail',
      largura: 16,
    },
  ]
}

/** Uma loja num item (cartão Preço do item nas lojas). */
export interface LinhaLojaItem {
  loja: string
  item: string
  categoria: string
  medida: string
  quantidade: number
  pago: number
  pelo: number
  minimo: number
  maximo: number
  meses: number
  /** Pago ÷ quantidade; sem quantidade, a média dos preços lançados. */
  medio: number
  indice: string
  marca: string
  /** Preço médio do item na rede inteira no período. */
  mediaRede: number
  /** O preço do primeiro e do último mês com compra (`mes` = `AAAA-MM`). */
  primeiro: { preco: number; mes: string }
  ultimo: { preco: number; mes: string }
}

/** A loja acima de 140% ou abaixo de 60% do preço médio da rede no item. */
export const FAIXA = 0.4

const vsRede = (l: LinhaLojaItem) => (l.mediaRede > 0 ? l.medio / l.mediaRede - 1 : null)

/** As lojas de um item (`comItem` = falso) ou cada loja em cada item (`comItem` = verdadeiro). */
export function camposLojaItem(comItem: boolean): Campo<LinhaLojaItem>[] {
  const item: Campo<LinhaLojaItem>[] = comItem
    ? [
        {
          id: 'item',
          titulo: 'Item',
          tipo: 'texto',
          valor: (l) => l.item,
          mobile: 'primary',
          largura: 44,
          celula: (l) => <span className="whitespace-nowrap">{l.item}</span>,
        },
      ]
    : []
  return [
    {
      id: 'loja',
      titulo: 'Loja',
      tipo: 'texto',
      valor: (l) => l.loja,
      mobile: 'primary',
      largura: 30,
      celula: (l) => <span className="whitespace-nowrap font-medium">{l.loja}</span>,
    },
    ...item,
    {
      id: 'medio',
      titulo: 'Preço médio',
      tipo: 'moeda',
      valor: (l) => l.medio,
      mobile: 'primary',
      largura: 14,
    },
    {
      id: 'aMais',
      titulo: 'Gasto a mais',
      tipo: 'moeda',
      valor: (l) => l.pago - l.pelo,
      mobile: comItem ? 'detail' : 'primary',
      largura: 18,
      destaque: true,
      noGrupo: (itens) => itens.reduce((s, l) => s + l.pago - l.pelo, 0),
    },
    {
      id: 'acima',
      titulo: 'Acima do melhor preço',
      tipo: 'pct',
      valor: (l) => (l.pelo > 0 ? l.pago / l.pelo - 1 : null),
      mobile: 'detail',
      largura: 14,
      noGrupo: (itens) => {
        const pelo = itens.reduce((s, l) => s + l.pelo, 0)
        return pelo > 0 ? itens.reduce((s, l) => s + l.pago, 0) / pelo - 1 : null
      },
    },
    {
      id: 'pago',
      titulo: 'Pago',
      tipo: 'moeda',
      valor: (l) => l.pago,
      mobile: 'detail',
      largura: 18,
      noGrupo: (itens) => itens.reduce((s, l) => s + l.pago, 0),
    },
    {
      id: 'quantidade',
      titulo: 'Quantidade',
      tipo: 'numero',
      valor: (l) => l.quantidade,
      mobile: 'detail',
      largura: 13,
    },
    {
      id: 'unidade',
      titulo: 'Unidade',
      tipo: 'texto',
      valor: (l) => formatUnidade(l.medida) || null,
      mobile: 'detail',
      largura: 9,
    },
    {
      id: 'minimo',
      titulo: 'Menor preço',
      tipo: 'moeda',
      valor: (l) => l.minimo,
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'maximo',
      titulo: 'Maior preço',
      tipo: 'moeda',
      valor: (l) => l.maximo,
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'meses',
      titulo: 'Meses com compra',
      tipo: 'numero',
      valor: (l) => l.meses,
      mobile: 'detail',
      largura: 10,
    },
    {
      id: 'mediaRede',
      titulo: 'Preço médio da rede',
      tipo: 'moeda',
      valor: (l) => l.mediaRede || null,
      mobile: 'detail',
      largura: 16,
    },
    {
      id: 'vsRede',
      titulo: 'Vs. média da rede',
      tipo: 'variacao',
      valor: vsRede,
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'faixa',
      titulo: 'Faixa ±40%',
      tipo: 'texto',
      valor: (l) => {
        const v = vsRede(l)
        return v === null ? null : v > FAIXA ? 'Acima' : v < -FAIXA ? 'Abaixo' : 'Dentro'
      },
      mobile: 'detail',
      largura: 10,
      celula: (l) => {
        const v = vsRede(l)
        if (v === null) return <span className="text-muted-foreground">—</span>
        const fora = v > FAIXA ? 'Acima' : v < -FAIXA ? 'Abaixo' : null
        return fora ? (
          <span
            className={cn(
              'inline-flex whitespace-nowrap rounded-full px-2 text-xs font-medium',
              fora === 'Acima' ? 'bg-warning/15 text-warning' : 'bg-primary/10 text-primary'
            )}
          >
            {fora} da faixa
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Dentro</span>
        )
      },
    },
    {
      id: 'atual',
      titulo: 'Preço atual',
      tipo: 'moeda',
      valor: (l) => l.ultimo.preco || null,
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'mesAtual',
      titulo: 'Mês do preço atual',
      tipo: 'texto',
      valor: (l) => (l.ultimo.mes ? formatMes(l.ultimo.mes) : null),
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'varPeriodo',
      titulo: 'Variação no período',
      tipo: 'variacao',
      valor: (l) =>
        l.ultimo.mes > l.primeiro.mes && l.primeiro.preco > 0
          ? l.ultimo.preco / l.primeiro.preco - 1
          : null,
      mobile: 'detail',
      largura: 12,
    },
    ...(comItem
      ? ([
          {
            id: 'categoria',
            titulo: 'Categoria',
            tipo: 'texto',
            valor: (l) => l.categoria || null,
            mobile: 'detail',
            largura: 24,
          },
          {
            id: 'marca',
            titulo: 'Marca',
            tipo: 'texto',
            valor: (l) => l.marca || null,
            mobile: 'detail',
            largura: 11,
          },
          {
            id: 'indice',
            titulo: 'Nº no plano',
            tipo: 'texto',
            valor: (l) => l.indice || null,
            mobile: 'detail',
            largura: 11,
            oculta: true,
          },
        ] satisfies Campo<LinhaLojaItem>[])
      : []),
  ]
}

/** Uma loja escolhida num mês, num item (cartão Preço do item mês a mês, com o item). */
export type LinhaLojaMes = LojaNoMesDoItem

/** O mês a mês de um item: cada loja escolhida em cada mês. */
export function camposMesAMes(): Campo<LinhaLojaMes>[] {
  const medio = (l: LinhaLojaMes) => l.medio
  const medioRede = (l: LinhaLojaMes) => l.medioRede || null
  const primeiro: Campo<LinhaLojaMes> = {
    id: 'loja',
    titulo: 'Loja',
    tipo: 'texto',
    valor: (l) => l.loja,
    mobile: 'primary',
    largura: 30,
    celula: (l) => <span className="whitespace-nowrap font-medium">{l.loja}</span>,
  }
  return [
    primeiro,
    {
      id: 'mes',
      titulo: 'Mês',
      tipo: 'texto',
      valor: (l) => formatMes(l.mes),
      mobile: 'primary',
      largura: 10,
    },
    {
      id: 'medio',
      titulo: 'Preço médio',
      tipo: 'moeda',
      valor: medio,
      mobile: 'primary',
      largura: 14,
    },
    {
      id: 'menorRede',
      titulo: 'Menor preço da rede',
      tipo: 'moeda',
      valor: (l) => l.menorRede || null,
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'acima',
      titulo: 'Acima do melhor preço',
      tipo: 'pct',
      valor: (l) => (l.pelo > 0 ? l.pago / l.pelo - 1 : null),
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'medioRede',
      titulo: 'Preço médio da rede',
      tipo: 'moeda',
      valor: medioRede,
      mobile: 'detail',
      largura: 16,
    },
    {
      id: 'vsRede',
      titulo: 'Vs. média da rede',
      tipo: 'variacao',
      valor: (l) => {
        const m = medio(l)
        const r = medioRede(l)
        return m === null || r === null ? null : m / r - 1
      },
      mobile: 'detail',
      largura: 12,
    },
    {
      id: 'quantidade',
      titulo: 'Quantidade',
      tipo: 'numero',
      valor: (l) => l.quantidade,
      mobile: 'detail',
      largura: 13,
    },
    {
      id: 'pago',
      titulo: 'Pago',
      tipo: 'moeda',
      valor: (l) => l.pago,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'aMais',
      titulo: 'Gasto a mais',
      tipo: 'moeda',
      valor: (l) => l.pago - l.pelo,
      mobile: 'detail',
      largura: 18,
      destaque: true,
    },
  ]
}

/** Uma loja num item consumido (cartão Consumo). */
export interface LinhaConsumo {
  loja: string
  item: string
  categoria: string
  /** Nº do item no plano (ordem da árvore). */
  indice: string
  medida: string
  quantidade: number
  /** Faturamento da loja no período (`null` = o DW não tem). */
  faturamento: number | null
  /** Quantidade ÷ faturamento × 1.000.000 (A2); `null` sem faturamento. */
  porMilhao: number | null
}

/** As lojas de um item (`comItem` = falso) ou cada loja em cada item (`comItem` = verdadeiro). */
export function camposConsumo(comItem: boolean): Campo<LinhaConsumo>[] {
  return [
    {
      id: 'loja',
      titulo: 'Loja',
      tipo: 'texto',
      valor: (l) => l.loja,
      mobile: 'primary',
      largura: 30,
      celula: (l) => <span className="whitespace-nowrap font-medium">{l.loja}</span>,
    },
    ...(comItem
      ? [
          {
            id: 'item',
            titulo: 'Item',
            tipo: 'texto',
            valor: (l) => l.item,
            mobile: 'primary',
            largura: 44,
            celula: (l) => <span className="whitespace-nowrap">{l.item}</span>,
          } as Campo<LinhaConsumo>,
        ]
      : []),
    {
      id: 'porMilhao',
      titulo: 'Consumo por R$ 1 mi faturado',
      tipo: 'numero',
      valor: (l) => l.porMilhao,
      mobile: 'primary',
      largura: 16,
      celula: (l) => (
        <span className="whitespace-nowrap font-medium tabular-nums">
          {l.porMilhao === null
            ? '—'
            : `${formatConsumo(l.porMilhao)}${formatUnidade(l.medida) ? ` ${formatUnidade(l.medida)}` : ''}`}
        </span>
      ),
    },
    {
      id: 'quantidade',
      titulo: 'Quantidade',
      tipo: 'numero',
      valor: (l) => l.quantidade,
      mobile: 'detail',
      largura: 13,
    },
    {
      id: 'unidade',
      titulo: 'Unidade',
      tipo: 'texto',
      valor: (l) => formatUnidade(l.medida) || null,
      mobile: 'detail',
      largura: 9,
    },
    {
      id: 'faturamento',
      titulo: 'Faturamento da loja',
      tipo: 'moeda',
      valor: (l) => l.faturamento,
      mobile: 'detail',
      largura: 18,
      // O mesmo em todos os itens da loja: na linha da loja (e da categoria), o dela.
      noGrupo: (itens) => itens[0]?.faturamento ?? null,
    },
    ...(comItem
      ? [
          {
            id: 'categoria',
            titulo: 'Categoria',
            tipo: 'texto',
            valor: (l) => l.categoria || null,
            mobile: 'detail',
            largura: 24,
          } as Campo<LinhaConsumo>,
        ]
      : []),
  ]
}

/** Os preços fora do padrão (cartão Preços fora do padrão — VG3). */
export const CAMPOS_FORA: Campo<PrecoForaDoPadrao>[] = [
  {
    id: 'item',
    titulo: 'Item',
    tipo: 'texto',
    valor: (f) => f.item,
    mobile: 'primary',
    largura: 44,
    celula: (f) => <span className="whitespace-nowrap font-medium">{f.item}</span>,
  },
  {
    id: 'loja',
    titulo: 'Loja',
    tipo: 'texto',
    valor: (f) => f.loja,
    mobile: 'detail',
    largura: 30,
    celula: (f) => <span className="whitespace-nowrap">{f.loja}</span>,
  },
  {
    id: 'mes',
    titulo: 'Mês',
    tipo: 'texto',
    valor: (f) => formatMes(f.mes),
    mobile: 'detail',
    largura: 10,
  },
  {
    id: 'preco',
    titulo: 'Preço lançado',
    tipo: 'moeda',
    valor: (f) => f.preco,
    mobile: 'primary',
    largura: 15,
    celula: (f) => (
      <span className="whitespace-nowrap font-semibold tabular-nums text-warning">
        {formatMoeda(f.preco)}
        {formatUnidade(f.medida) && (
          <span className="font-normal text-muted-foreground">/{formatUnidade(f.medida)}</span>
        )}
      </span>
    ),
  },
  {
    id: 'mediana',
    titulo: 'Mediana da rede',
    tipo: 'moeda',
    valor: (f) => f.mediana,
    mobile: 'primary',
    largura: 15,
  },
  {
    id: 'proporcao',
    titulo: 'Preço ÷ mediana',
    tipo: 'pct',
    valor: (f) => (f.mediana > 0 ? f.preco / f.mediana : null),
    mobile: 'detail',
    largura: 12,
  },
  {
    id: 'quantidade',
    titulo: 'Quantidade',
    tipo: 'numero',
    valor: (f) => f.quantidade,
    mobile: 'detail',
    largura: 12,
  },
  {
    id: 'unidade',
    titulo: 'Unidade',
    tipo: 'texto',
    valor: (f) => formatUnidade(f.medida) || null,
    mobile: 'detail',
    largura: 9,
  },
]

/** Um item com os meses do período (árvore do cartão Preço do item mês a mês). */
export interface ItemMesAMes {
  nome: string
  categoria: string
  medida: string
  indice: string
  meses: Record<string, { pago: number; pelo: number; quantidade: number }>
  periodo: { pago: number; pelo: number; quantidade: number }
}

/** O que cada coluna de mês mostra na árvore do mês a mês. */
export type MedidaDoMes = 'preco' | 'acima' | 'pago' | 'quantidade'

type Soma = { pago: number; pelo: number; quantidade: number }

const somar = (lista: (Soma | undefined)[]): Soma =>
  lista.reduce<Soma>(
    (s, v) =>
      v
        ? { pago: s.pago + v.pago, pelo: s.pelo + v.pelo, quantidade: s.quantidade + v.quantidade }
        : s,
    { pago: 0, pelo: 0, quantidade: 0 }
  )

/**
 * As colunas da árvore categoria → item do mês a mês: a unidade, um mês por coluna e o período.
 * Na linha da categoria, só o que se soma entre itens: o pago e o % acima do melhor preço
 * (Σ pago ÷ Σ pelo melhor preço − 1); preço e quantidade misturariam unidades.
 */
export function camposMesesDoItem(meses: string[], medida: MedidaDoMes): Campo<ItemMesAMes>[] {
  const tipo: Tipo = medida === 'acima' ? 'pct' : medida === 'quantidade' ? 'numero' : 'moeda'
  const valorDe = (v: Soma | undefined): number | null => {
    if (!v) return null
    if (medida === 'pago') return v.pago || null
    if (medida === 'quantidade') return v.quantidade || null
    if (medida === 'acima') return v.pelo > 0 ? v.pago / v.pelo - 1 : null
    return precoMedio(v.pago, v.quantidade)
  }
  const noGrupo =
    medida === 'pago' || medida === 'acima'
      ? (soma: (i: ItemMesAMes) => Soma | undefined) => (itens: ItemMesAMes[]) =>
          valorDe(somar(itens.map(soma)))
      : undefined
  const coluna = (
    id: string,
    titulo: string,
    soma: (i: ItemMesAMes) => Soma | undefined,
    mobile: 'primary' | 'detail'
  ): Campo<ItemMesAMes> => ({
    id,
    titulo,
    tipo,
    valor: (i) => valorDe(soma(i)),
    mobile,
    largura: 14,
    noGrupo: noGrupo?.(soma),
  })
  return [
    {
      id: 'unidade',
      titulo: 'Unidade',
      tipo: 'texto',
      valor: (i) => formatUnidade(i.medida) || null,
      mobile: 'detail',
      largura: 9,
    },
    ...meses.map((m) => coluna(`m${m}`, formatMes(m), (i) => i.meses[m], 'detail')),
    coluna('periodo', 'Período', (i) => i.periodo, 'primary'),
    {
      id: 'indice',
      titulo: 'Nº no plano',
      tipo: 'texto',
      valor: (i) => i.indice || null,
      mobile: 'detail',
      largura: 11,
      oculta: true,
    },
  ]
}
