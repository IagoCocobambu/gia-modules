import { createContext, useContext, useEffect, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'

// O gráfico do cartão só é montado quando a rolagem chega perto dele (pedido do usuário em
// 16/12/2026; conceito §27). O `use-entrada` (cópia do Dashboard de Contas) cuida do efeito de
// aparecer, com o gráfico já montado; aqui é a montagem, para a Visão geral não desenhar tudo de
// uma vez.

/** O elemento que rola a Visão geral: ela mesma no computador, o corpo do módulo no celular. */
export const RolagemDaVisao = createContext<RefObject<HTMLElement | null> | null>(null)

/**
 * Quanto antes de entrar na tela o gráfico é montado: ele tem de estar pronto quando o cartão surge.
 * Para cima não há limite: quem pula para o fim da página encontra montado o que passou.
 */
const MARGEM = '100000px 0px 200px 0px'

/** `true` a partir do momento em que `alvo` chega perto da área visível; não volta atrás. */
export function useMontarAoRolar(alvo: RefObject<HTMLElement | null>): boolean {
  const rolagem = useContext(RolagemDaVisao)
  const [montado, setMontado] = useState(false)

  useEffect(() => {
    const el = alvo.current
    if (montado || !el) return
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) setMontado(true)
      },
      { root: rolagem?.current ?? null, rootMargin: MARGEM }
    )
    observador.observe(el)
    // Na impressão não há rolagem: o que falta é montado na hora.
    const aoImprimir = () => flushSync(() => setMontado(true))
    window.addEventListener('beforeprint', aoImprimir)
    return () => {
      observador.disconnect()
      window.removeEventListener('beforeprint', aoImprimir)
    }
  }, [alvo, rolagem, montado])

  return montado
}
