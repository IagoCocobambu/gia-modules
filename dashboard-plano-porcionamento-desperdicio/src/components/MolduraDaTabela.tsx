import { useRef, type ReactNode } from 'react'
import { cn } from '@gia-cb/ui/cn'
import { PREENCHE, useAlturaMinima } from '../hooks/use-altura-minima'

// A moldura de cada `DataReport` (padrão 26 do AGENTS.md da raiz; conceito §26): em tela baixa a
// tabela para em 4 linhas à vista, e o que passar rola no corpo do módulo.

export function MolduraDaTabela({
  preencher,
  fixas = 0,
  children,
}: {
  preencher: boolean
  /** Linhas presas no alto do corpo (ex.: o Total do plano): somam às 4. */
  fixas?: number
  children: ReactNode
}) {
  const moldura = useRef<HTMLDivElement>(null)
  useAlturaMinima(moldura, preencher, fixas)
  return (
    <div ref={moldura} className={cn('flex min-w-0 flex-col', preencher && PREENCHE)}>
      {children}
    </div>
  )
}
