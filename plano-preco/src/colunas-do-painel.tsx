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
import type { ParteDoGasto, PrecoForaDoPadrao } from './types'
import {
  acimaDoMelhor,
  aMaisSobreFaturamento,
  diferenca,
  type DesempenhoDaUnidade,
  type Totais,
} from './visao-geral'

// As tabelas dos cartões do painel em tela cheia (docs/conceito.md §22.1). Cada campo é
// declarado UMA vez e vira as duas coisas: a coluna do `DataReport` e a coluna do Excel do
// Exportar dele — o arquivo sai com as mesmas colunas, na mesma ordem, que a tela.

type Tipo = 'texto' | 'moeda' | 'pct' | 'numero'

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
}

const CALCULADORA = { texto: false, moeda: 'moeda', pct: 'percentual', numero: 'numero' } as const

function formatar(tipo: Tipo, v: string | number | null): string {
  if (v === null || v === '') return '—'
  if (tipo === 'texto') return String(v)
  const n = Number(v)
  if (tipo === 'moeda') return formatMoeda(n)
  if (tipo === 'pct') return formatPercentual(n)
  return formatQuantidade(n)
}

export function colunasDosCampos<T>(campos: Campo<T>[]): ColumnDef<T, unknown>[] {
  return campos.map((c) => ({
    id: c.id,
    header: c.titulo,
    accessorFn: c.valor,
    meta: { mobile: c.mobile, calculadora: CALCULADORA[c.tipo] },
    cell: ({ row }) =>
      c.celula ? (
        c.celula(row.original)
      ) : (
        <span
          className={cn(
            'whitespace-nowrap',
            c.tipo !== 'texto' && 'block text-right tabular-nums',
            c.destaque && 'font-medium text-warning',
            c.valor(row.original) === null && 'text-muted-foreground'
          )}
        >
          {formatar(c.tipo, c.valor(row.original))}
        </span>
      ),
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

/** Os itens (cartões Gasto por categoria e Itens com mais gasto a mais). */
export const CAMPOS_ITENS: Campo<ParteDoGasto>[] = [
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
    mobile: 'primary',
    largura: 18,
    destaque: true,
  },
  {
    id: 'acima',
    titulo: 'Acima do melhor preço',
    tipo: 'pct',
    valor: acima,
    mobile: 'detail',
    largura: 14,
  },
  {
    id: 'pago',
    titulo: 'Pago',
    tipo: 'moeda',
    valor: (i) => i.pago,
    mobile: 'detail',
    largura: 18,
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
    valor: (i) => (i.quantidade > 0 ? i.pago / i.quantidade : null),
    mobile: 'detail',
    largura: 14,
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
    id: 'maior',
    titulo: 'Maior preço',
    tipo: 'moeda',
    valor: (i) => i.maior,
    mobile: 'detail',
    largura: 14,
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
    mobile: 'detail',
    largura: 14,
  },
]

/** Um mês do período, com o mês da comparação ao lado (cartões da Evolução). */
export interface MesDoPainel {
  mes: string
  totais: Totais
  mesComparacao: string | null
  comparacao: Totais | null
}

export function camposMeses(nomeComparacao: string): Campo<MesDoPainel>[] {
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
      mobile: 'primary',
      largura: 18,
    },
    {
      id: 'pelo',
      titulo: 'Pelo melhor preço',
      tipo: 'moeda',
      valor: (m) => m.totais.pelo,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'aMais',
      titulo: 'Gasto a mais',
      tipo: 'moeda',
      valor: (m) => m.totais.aMais,
      mobile: 'primary',
      largura: 18,
      destaque: true,
    },
    {
      id: 'acima',
      titulo: 'Acima do melhor preço',
      tipo: 'pct',
      valor: (m) => acimaDoMelhor(m.totais),
      mobile: 'detail',
      largura: 14,
    },
    {
      id: 'faturamento',
      titulo: 'Faturamento',
      tipo: 'moeda',
      valor: (m) => m.totais.faturamento || null,
      mobile: 'detail',
      largura: 18,
    },
    {
      id: 'sobreFat',
      titulo: 'Gasto a mais ÷ faturamento',
      tipo: 'pct',
      valor: (m) => aMaisSobreFaturamento(m.totais),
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
      mobile: 'detail',
      largura: 16,
    },
    {
      id: 'difAcima',
      titulo: 'Diferença do acima',
      tipo: 'pct',
      valor: (m) =>
        m.comparacao ? diferenca(acimaDoMelhor(m.totais), acimaDoMelhor(m.comparacao)) : null,
      mobile: 'detail',
      largura: 12,
    },
  ]
}

/** As lojas (ou regiões) no período (cartão Desempenho das lojas). */
export function camposLojas(por: 'loja' | 'regiao'): Campo<DesempenhoDaUnidade>[] {
  return [
    {
      id: 'nome',
      titulo: por === 'loja' ? 'Loja' : 'Região',
      tipo: 'texto',
      valor: (u) => u.nome,
      mobile: 'primary',
      largura: 30,
      celula: (u) => <span className="font-medium">{u.nome}</span>,
    },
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
}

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
      id: 'pago',
      titulo: 'Pago',
      tipo: 'moeda',
      valor: (l) => l.pago,
      mobile: 'detail',
      largura: 18,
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
    ...(comItem
      ? [
          {
            id: 'categoria',
            titulo: 'Categoria',
            tipo: 'texto',
            valor: (l) => l.categoria || null,
            mobile: 'detail',
            largura: 24,
          } as Campo<LinhaLojaItem>,
        ]
      : []),
  ]
}

/** Uma loja num item consumido (cartão Consumo). */
export interface LinhaConsumo {
  loja: string
  item: string
  categoria: string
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
        <span className="block whitespace-nowrap text-right font-medium tabular-nums">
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
      <span className="block whitespace-nowrap text-right font-semibold tabular-nums text-warning">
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
