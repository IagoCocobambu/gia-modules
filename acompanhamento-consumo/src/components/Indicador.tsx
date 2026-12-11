import type { ComponentType } from 'react'
import { cn } from '@gia-cb/ui/cn'
import { Dica } from './Dica'

// Um indicador da barra de totais da aba Valores de conta (Desvios, Mercados e Detalhamento —
// padrão 3 do workspace): quadradinho com o ícone no tom, valor em cima do rótulo e a conta
// numa dica (só com mouse; a FAQ explica cada um).

export type Tom = 'neutro' | 'success' | 'destructive' | 'info' | 'primary' | 'warning'

const COR: Record<Tom, { caixa: string; texto: string }> = {
  neutro: { caixa: 'bg-muted text-muted-foreground', texto: 'text-foreground' },
  success: { caixa: 'bg-success/10 text-success', texto: 'text-success' },
  destructive: { caixa: 'bg-destructive/10 text-destructive', texto: 'text-destructive' },
  info: { caixa: 'bg-info/10 text-info', texto: 'text-info' },
  primary: { caixa: 'bg-primary/10 text-primary', texto: 'text-primary' },
  warning: { caixa: 'bg-warning/10 text-warning', texto: 'text-warning' },
}

export function Indicador({
  icone: Icone,
  tom,
  valor,
  rotulo,
  dica,
  carregando,
}: {
  icone: ComponentType<{ className?: string }>
  tom: Tom
  valor: string
  rotulo: string
  dica: string
  carregando: boolean
}) {
  return (
    <Dica content={dica}>
      <div
        tabIndex={0}
        className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
            COR[tom].caixa
          )}
          aria-hidden
        >
          <Icone className="h-4 w-4" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              'text-base font-semibold tabular-nums transition-opacity duration-fast',
              COR[tom].texto,
              carregando && 'opacity-40'
            )}
          >
            {carregando ? '…' : valor}
          </span>
          <span className="truncate text-xs text-muted-foreground">{rotulo}</span>
        </span>
      </div>
    </Dica>
  )
}
