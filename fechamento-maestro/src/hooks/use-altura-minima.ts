// Cópia de dashboard-plano-contas-planilha/src/hooks/use-altura-minima.ts (padrão 16 do AGENTS.md da raiz; o SDK não tem a altura mínima) — cópia, não altere; ajuste por props.
import { useLayoutEffect, useRef, type RefObject } from 'react'

// A altura mínima da tabela (padrão 26 do AGENTS.md da raiz): em tela baixa, a tabela que preenche a
// altura que sobra (`fillHeight` do `DataReport`) chegava a mostrar só o cabeçalho, sem como rolar.
// Aqui a moldura dela ganha um `min-height` que deixa 4 linhas à vista; o que passar da tela rola no
// corpo do módulo (a área da view, com `overflow-y-auto`).
//
// O `DataReport` não tem prop de altura mínima (docs/questionamentos-sdk/Q-01-altura-minima-do-datareport.md):
// apagar quando o SDK tiver.
//
// • Mede a TELA (ResizeObserver), nunca a janela.
// • A conta só soma partes que não dependem da altura da tabela (barra do alto, cabeçalho, linhas e
//   rodapé): o resultado é o mesmo com a tela alta ou baixa, e nada fica piscando.
// • Grava direto no estilo da moldura: não redesenha a tabela.

const LINHAS_MINIMAS = 4
/** Sem tabela à vista (cartões do `DataReport` ou o gráfico no lugar dela), em px. */
const SEM_TABELA = 320

/**
 * `maxBodyHeight` do `DataReport` no celular (sem `fillHeight`): o padrão dele, 60vh, mostra menos de
 * 4 linhas com o aparelho deitado.
 */
export const ALTURA_NO_CELULAR = 'max(60vh, 20rem)'

/** As classes da moldura e de cada `div` entre ela e a área que rola, quando a tabela preenche. */
export const PREENCHE = 'shrink-0 grow basis-0'

function alturaMinima(moldura: HTMLElement, fixas: number): number {
  const tabela = moldura.querySelector('table')
  const corpo = tabela?.parentElement
  const cartao = corpo?.parentElement
  if (!tabela || !corpo || !cartao || corpo.offsetParent === null) return SEM_TABELA
  // Tudo do cartão menos o corpo. Não é `cartão − corpo`: espremido, o cartão corta o que não cabe.
  let altura = cartao.offsetHeight - cartao.clientHeight
  for (const parte of cartao.children)
    if (parte !== corpo) altura += (parte as HTMLElement).offsetHeight
  altura += corpo.offsetHeight - corpo.clientHeight
  altura += tabela.tHead?.offsetHeight ?? 0
  // Com `secaoDaLinha` cada seção é um `tbody`: as linhas saem de todos eles.
  let faltam = LINHAS_MINIMAS + fixas
  for (const linha of tabela.rows) {
    if (faltam === 0) break
    if (linha.parentElement?.tagName !== 'TBODY') continue
    altura += linha.offsetHeight
    faltam--
  }
  return Math.ceil(altura)
}

/**
 * @param moldura o elemento que envolve o `DataReport` (e, se houver, o gráfico ao lado dele).
 * @param ativo `false` no celular: a lista cresce e a página já rola inteira.
 * @param fixas linhas presas no alto do corpo (`linhaFixa`): somam às 4, senão cobririam uma delas.
 */
export function useAlturaMinima(
  moldura: RefObject<HTMLElement | null>,
  ativo: boolean,
  fixas = 0
): void {
  const observado = useRef<{ tabela: Element | null; parar: () => void } | null>(null)

  // Sem lista de dependências: a tabela troca de elemento quando a consulta chega ou a opção muda.
  useLayoutEffect(() => {
    const el = moldura.current
    const tabela = el?.querySelector('table') ?? null
    if (observado.current && ativo && observado.current.tabela === tabela) return
    observado.current?.parar()
    observado.current = null
    if (!el) return
    if (!ativo || typeof ResizeObserver === 'undefined') {
      el.style.removeProperty('min-height')
      return
    }
    const medir = () => {
      el.style.setProperty('min-height', `${alturaMinima(el, fixas)}px`)
    }
    medir()
    const ro = new ResizeObserver(medir)
    const corpo = tabela?.parentElement
    for (const alvo of [el, tabela, tabela?.tHead, ...(corpo?.parentElement?.children ?? [])])
      if (alvo) ro.observe(alvo)
    observado.current = { tabela, parar: () => ro.disconnect() }
  })

  useLayoutEffect(
    () => () => {
      observado.current?.parar()
      observado.current = null
    },
    []
  )
}
