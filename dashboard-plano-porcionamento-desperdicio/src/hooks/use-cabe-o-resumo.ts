// Cópia de dashboard-preco/src/hooks/use-cabe-o-resumo.ts (padrão 16 do AGENTS.md da raiz; o SDK não tem a regra das 5 linhas) — cópia, não altere; ajuste por props.
import { useLayoutEffect, useRef, useState } from 'react'

// A regra das 5 linhas (padrão 10 do AGENTS.md da raiz) para o "Resumo das N colunas" da aba
// Comparativos: fora do celular, a faixa de cartões acima da grade só fica aberta sozinha se a
// grade, com ela aberta, ainda mostrar o cabeçalho e 5 linhas. Mesma ideia do `useCabemTotais`
// do fechamento-maestro (que não serve aqui: ele lê a estrutura do `Recolhivel` daquela tela).
//
// • Mede a TELA (ResizeObserver nos elementos), nunca a janela.
// • A conta não depende de a faixa estar aberta: parte do corpo da grade como está agora e
//   desconta a altura da faixa quando ela está fechada (a última altura medida aberta).
// • Trava contra o pisca-pisca: ao fechar sozinha, guarda o espaço ABAIXO dos controles da aba
//   (ele não muda quando a faixa abre ou fecha); só reabre sozinha com 24 px a mais que isso.

const LINHAS_MINIMAS = 5
/** `gap-2` da coluna da aba. */
const GAP = 8
/** Altura de uma linha enquanto não há linha de dado para medir (px). */
const ALTURA_LINHA_PADRAO = 41
/** Altura da faixa antes da primeira medida (px). */
const ALTURA_FAIXA_PADRAO = 116
const FOLGA_REABRIR = 24

/**
 * `true` quando a faixa de cartões cabe acima da grade deixando 5 linhas à vista.
 * @param area a coluna da aba (controles, faixa, resumo e grade).
 * @param topo os controles — o espaço abaixo deles não muda quando a faixa abre ou fecha.
 * @param faixa a faixa de cartões, quando aberta (`null` fechada).
 * @param ativo `false` no celular (a página rola inteira; vale só o botão).
 */
export function useCabeOResumo(
  area: HTMLElement | null,
  topo: HTMLElement | null,
  faixa: HTMLElement | null,
  ativo: boolean
): boolean {
  const [cabe, setCabe] = useState(true)
  const atual = useRef(true)
  const espacoAoFechar = useRef<number | null>(null)
  const alturaFaixa = useRef<number | null>(null)

  useLayoutEffect(() => {
    if (!ativo || !area || !topo || typeof ResizeObserver === 'undefined') return
    const medir = () => {
      const rolagem = area.querySelector('table')?.parentElement ?? null
      // Sem altura: a grade ainda não montou ou a tela está fora do ar.
      if (!rolagem || rolagem.offsetParent === null) return
      if (faixa && faixa.offsetHeight > 0) alturaFaixa.current = faixa.offsetHeight
      const h = alturaFaixa.current ?? ALTURA_FAIXA_PADRAO
      const corpoSeAberta = rolagem.clientHeight - (faixa ? 0 : h + GAP)
      const cabecalho = rolagem.querySelector('thead')?.offsetHeight ?? 0
      const linha = rolagem.querySelector<HTMLElement>('tbody tr')?.offsetHeight ?? 0
      const alturaLinha = linha > 0 && linha <= 80 ? linha : ALTURA_LINHA_PADRAO
      const ok = corpoSeAberta >= cabecalho + LINHAS_MINIMAS * alturaLinha
      const espaco = area.getBoundingClientRect().bottom - topo.getBoundingClientRect().bottom
      if (atual.current && !ok) {
        atual.current = false
        espacoAoFechar.current = espaco
        setCabe(false)
      } else if (
        !atual.current &&
        ok &&
        (espacoAoFechar.current === null || espaco >= espacoAoFechar.current + FOLGA_REABRIR)
      ) {
        atual.current = true
        espacoAoFechar.current = null
        setCabe(true)
      }
    }
    medir()
    const ro = new ResizeObserver(medir)
    const rolagem = area.querySelector('table')?.parentElement
    for (const el of [area, topo, faixa, rolagem]) if (el) ro.observe(el)
    // A grade monta depois (a consulta): observar a coluna inteira pega a chegada dela.
    const mo = new MutationObserver(() => {
      const r = area.querySelector('table')?.parentElement
      if (r) ro.observe(r)
      medir()
    })
    mo.observe(area, { childList: true, subtree: false })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [area, topo, faixa, ativo])

  return ativo ? cabe : true
}
