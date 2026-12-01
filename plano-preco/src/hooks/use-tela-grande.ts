import { useSyncExternalStore } from 'react'

// “Tela grande” = monitor de 1600 px ou mais de LARGURA de janela. Decide se a barra de
// totais do Gráfico Comparativo (Lojas) abre sozinha: no notebook (1366, 1440, 1536 px)
// começa fechada e o usuário abre pelo botão Totais (pedido do usuário, 01/12/2026).
//
// É a JANELA, e não a área do módulo: a moldura do portal (WidthFrame) limita a área a
// ~1280 px até em monitor de 1920 px, então a área não diz o tamanho do monitor. Só a
// largura — a altura continua medida na tela, pela regra das 5 linhas (padrão 10).

const CONSULTA = '(min-width: 1600px)'

function assinar(avisar: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia(CONSULTA)
  mq.addEventListener('change', avisar)
  return () => mq.removeEventListener('change', avisar)
}

const agora = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(CONSULTA).matches

export function useTelaGrande(): boolean {
  return useSyncExternalStore(assinar, agora, () => false)
}
