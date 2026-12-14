// Cópia de dashboard-preco/src/hooks/use-com-hover.ts (padrão 16 do AGENTS.md da raiz) — cópia, não altere.
import { useState } from 'react'

/**
 * `true` quando o aparelho tem hover de verdade (mouse/trackpad). Em tela de toque o módulo não
 * mostra dica (padrão 2 do AGENTS.md da raiz): a explicação fica no rótulo visível e na FAQ.
 */
export function useComHover(): boolean {
  const [comHover] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches
  )
  return comHover
}
