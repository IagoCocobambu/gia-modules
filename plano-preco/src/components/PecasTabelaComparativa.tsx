import { cn } from '@gia-cb/ui/cn'
import { formatMes, formatMoeda, formatUnidade } from '../helpers'
import { serieComCompra } from '../tabela-comparativa'
import type { LinhaComparativa } from '../types'
import { Sparkline } from './graficos/Sparkline'

// As células da Tabela Comparativa (docs/conceito.md §19), usadas nos dois modos (Geral e por
// item) e nos cartões do celular.

const vazio = <span className="text-muted-foreground">—</span>

/** O preço do último mês com compra e, embaixo, o mês (TC2). */
export function PrecoAtual({ l }: { l: LinhaComparativa }) {
  const un = formatUnidade(l.medida)
  return (
    <span className="flex flex-col items-end leading-tight">
      <span className="whitespace-nowrap font-semibold tabular-nums">
        {formatMoeda(l.atual)}
        {un && <span className="ml-1 text-xs font-normal text-muted-foreground">/ {un}</span>}
      </span>
      <span className="text-[11px] text-muted-foreground tabular-nums">
        {formatMes(l.mesAtual)}
      </span>
    </span>
  )
}

/**
 * O minigráfico do preço nos meses com compra (cópia do Sparkline do dashboard-contas), com o
 * maior e o menor preço ao lado. Com uma compra só, o mês dela.
 */
export function MesAMes({ l }: { l: LinhaComparativa }) {
  if (l.meses < 2)
    return <span className="text-xs text-muted-foreground">só em {formatMes(l.mesAtual)}</span>
  return (
    <span
      className="flex items-center gap-2"
      aria-label={`De ${formatMoeda(l.minimo)} a ${formatMoeda(l.maximo)} em ${l.meses} meses`}
    >
      <span className="block h-7 w-28 shrink-0">
        <Sparkline valores={serieComCompra(l.precos)} />
      </span>
      <span className="grid whitespace-nowrap text-[10px] leading-tight text-muted-foreground tabular-nums">
        <span>{formatMoeda(l.maximo)}</span>
        <span>{formatMoeda(l.minimo)}</span>
      </span>
    </span>
  )
}

/** Percentual com sinal; subir é ruim (preço maior), cair é bom. */
export function Percentual({ v, forte }: { v: number | null; forte?: boolean }) {
  if (v === null) return vazio
  const texto = `${v > 0 ? '+' : ''}${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        v > 0.0005 ? 'text-warning' : v < -0.0005 ? 'text-success' : 'text-muted-foreground',
        forte && 'font-semibold'
      )}
    >
      {texto}
    </span>
  )
}

/** Preço com a unidade em cinza. */
export function Preco({ v, medida }: { v: number; medida: string }) {
  const un = formatUnidade(medida)
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatMoeda(v)}
      {un && <span className="ml-1 text-xs text-muted-foreground">/ {un}</span>}
    </span>
  )
}
