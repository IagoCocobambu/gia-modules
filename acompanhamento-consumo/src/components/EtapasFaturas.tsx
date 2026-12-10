import { Check, ListChecks, Loader2 } from 'lucide-react'
import { cn } from '@gia-cb/ui/cn'
import { ROTULO_ESTADO, type EstadoPasso } from '../assistente-faturas'
import { Dica } from './Dica'

interface Passo {
  estado: EstadoPasso
  /** Nome da fatura (vai no rótulo acessível e na dica). */
  nome: string
}

interface Props {
  passos: Passo[]
  /** Passo aberto; `passos.length` = o último ("Revisar e enviar"). */
  atual: number
  onIr: (indice: number) => void
  className?: string
}

const COR: Record<EstadoPasso, string> = {
  conferida: 'border-success bg-success text-success-foreground',
  pronta: 'border-primary/45 bg-surface text-primary',
  atencao: 'border-warning bg-warning-soft text-warning-soft-foreground',
  falhou: 'border-destructive bg-destructive-soft text-destructive-soft-foreground',
  lendo: 'border-border bg-surface text-muted-foreground',
}

/**
 * As etapas do assistente de faturas (proposta B, `docs/artefatos/assistente-faturas-propostas.html`):
 * uma bolinha numerada por fatura, na cor do estado, e a última para "Revisar e enviar".
 * Clique leva ao passo. No toque não há dica (padrão 2): o nome da fatura aberta está no
 * cabeçalho do assistente e o estado de cada uma, no último passo.
 */
export function EtapasFaturas({ passos, atual, onIr, className }: Props) {
  const fim = passos.length
  return (
    <nav
      aria-label="Passos do envio"
      // No celular, 12 px entre as bolinhas: a área de toque de cada uma (44 px, abaixo) não
      // invade a da vizinha.
      className={cn('flex flex-wrap justify-center gap-3 md:gap-1.5', className)}
    >
      {passos.map((p, i) => {
        const rotulo = `${i + 1}. ${p.nome}: ${ROTULO_ESTADO[p.estado]}`
        return (
          <Dica key={i} content={rotulo}>
            <button
              type="button"
              aria-label={rotulo}
              aria-current={atual === i ? 'step' : undefined}
              onClick={() => onIr(i)}
              className={cn(
                // 32 px de bolinha e 44 px de área de toque no celular (delivery-checklists §H).
                'relative grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums transition-colors duration-fast md:h-7 md:w-7 before:absolute before:-inset-2 md:before:hidden',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                COR[p.estado],
                atual === i && 'ring-2 ring-primary ring-offset-2 ring-offset-surface'
              )}
            >
              {p.estado === 'conferida' ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
              {p.estado === 'lendo' && (
                <Loader2
                  className="absolute -inset-px h-[calc(100%+2px)] w-[calc(100%+2px)] animate-spin text-muted-foreground/60 motion-reduce:animate-none"
                  strokeWidth={1}
                  aria-hidden
                />
              )}
            </button>
          </Dica>
        )
      })}
      <Dica content="Revisar e enviar">
        <button
          type="button"
          aria-label="Revisar e enviar"
          aria-current={atual === fim ? 'step' : undefined}
          onClick={() => onIr(fim)}
          className={cn(
            'relative grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-muted text-muted-foreground transition-colors duration-fast md:h-7 md:w-7 before:absolute before:-inset-2 md:before:hidden',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
            atual === fim && 'ring-2 ring-primary ring-offset-2 ring-offset-surface'
          )}
        >
          <ListChecks className="h-3.5 w-3.5" aria-hidden />
        </button>
      </Dica>
    </nav>
  )
}
