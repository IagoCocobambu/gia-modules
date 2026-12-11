import { useLayoutEffect, useState } from 'react'

/**
 * A largura (px) do elemento, e não da janela: o menu do portal ocupa parte dela (padrão 19).
 * Antes da primeira medida, `Infinity` (vale o layout largo).
 */
export function useLargura(el: HTMLElement | null): number {
  const [largura, setLargura] = useState(0)
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    // O ResizeObserver chama o callback logo ao observar: é a 1ª medida.
    const ro = new ResizeObserver((entries) => setLargura(entries[0]?.contentRect.width ?? 0))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return largura || Infinity
}
