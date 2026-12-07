import { useLayoutEffect, useState } from 'react'

// Medida da área do módulo que decide o layout (padrão 19: pela área, não pela janela —
// o menu do portal ocupa parte dela). Mesma ideia do `useLarguraArea` do
// relatorio-fim-do-dia, com os cortes desta tela.

/** Abaixo desta largura (px), layout de celular — o corte em que o `DataReport` (`@3xl`)
 *  vira lista de cartões e os alvos de toque passam a 44 px. */
const LARGURA_COMPACTA = 768

/** Abaixo desta largura (px) a barra completa (antes da pesquisa) esconde o subtítulo. */
const LARGURA_SEM_SUBTITULO = 900

/** Abaixo desta largura (px) o título e os campos (período ~440 px, operações 240 px e
 *  Pesquisar, ~840 px) não cabem numa linha: os campos descem para baixo do título. */
const LARGURA_LADO_A_LADO = 1200

/** A partir desta largura (px) cabe a barra enxuta, numa linha só (padrão 8): título,
 *  período, operações (cedem até 8rem, com o rótulo curto) e Pesquisar. */
const LARGURA_ENXUTA = 900

export interface LayoutArea {
  compacto: boolean
  semSubtitulo: boolean
  /** Os campos ficam embaixo do título na barra completa. */
  empilhar: boolean
  cabeEnxuta: boolean
}

/** Mede o elemento, e não a janela. */
export function useLarguraArea(el: HTMLElement | null): LayoutArea {
  const [largura, setLargura] = useState(0)
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const medir = (w: number) => setLargura(w)
    medir(el.getBoundingClientRect().width)
    const ro = new ResizeObserver((entries) => medir(entries[0]?.contentRect.width ?? 0))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  // Antes da primeira medida (0), vale o layout largo.
  const w = largura || Infinity
  return {
    compacto: w < LARGURA_COMPACTA,
    semSubtitulo: w < LARGURA_SEM_SUBTITULO,
    empilhar: w < LARGURA_LADO_A_LADO,
    cabeEnxuta: w >= LARGURA_ENXUTA,
  }
}
