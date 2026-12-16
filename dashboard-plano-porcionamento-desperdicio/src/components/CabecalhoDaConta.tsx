import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@gia-cb/ui/cn'

// O alto do cartão de uma CONTA do plano, no celular (conceito §28): a área toda abre e fecha os
// itens dela, que aparecem nos cartões de baixo.

export function CabecalhoDaConta({
  nome,
  itens,
  aberta,
  travada = false,
  onAlternar,
}: {
  nome: ReactNode
  itens: number
  aberta: boolean
  /** Na busca, as contas ficam abertas. */
  travada?: boolean
  onAlternar: () => void
}) {
  return (
    <button
      type="button"
      className="-mx-1 flex min-h-11 min-w-0 items-center gap-2 rounded-md px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-expanded={aberta}
      disabled={travada}
      onClick={(e) => {
        e.stopPropagation()
        onAlternar()
      }}
    >
      <ChevronRight
        className={cn(
          'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-fast ease-default',
          aberta && 'rotate-90'
        )}
        aria-hidden
      />
      <span className="min-w-0 text-sm font-semibold text-foreground">{nome}</span>
      <span className="shrink-0 text-xs text-muted-foreground">
        {itens} {itens === 1 ? 'item' : 'itens'}
      </span>
    </button>
  )
}
