import { useLayoutEffect, useState } from 'react'

// A tabela mostra pelo menos 5 linhas; senão, a seção recolhível acima dela recolhe sozinha
// (padrão 10 do AGENTS.md da raiz). Mesma conta do `useCabemTotais` do fechamento-maestro
// (src/hooks/use-medidas-tela.ts, 0.4.2), para a seção dos gráficos das visões Mercados e
// Detalhamento da aba Valores de conta. Diferença: a coluna da visão rola em tela baixa (a
// tabela tem altura mínima), e o que passa do fim dela sai da conta.

/** O `gap-2` da coluna da visão (indicadores → gráficos → tabela). */
const GAP_AREA = 8
const LINHAS_MINIMAS = 5
/** Linha do `DataReport` quando ainda não há linha de dado para medir. */
const ALTURA_LINHA_PADRAO = 44
/** Reabrir sozinha só com este espaço a mais do que havia ao recolher (trava do pisca-pisca). */
const FOLGA_REABRIR = 24

/**
 * `area`: a coluna da visão (a tabela fica no ÚLTIMO filho dela); `painel`: o conteúdo do
 * `Recolhivel`, medido mesmo fechado; `pronto`: a tabela já está na tela (no carregamento o
 * `DataReport` ainda não tem a `<table>` para medir).
 *
 * A conta não depende de a seção estar aberta: parte do corpo da tabela como está e troca o
 * espaço que a seção ocupa agora pelo que ela ocuparia aberta. Ao recolher, guarda o espaço
 * abaixo da barra de filtros; só reabre quando ele cresce `FOLGA_REABRIR` px além disso, e esse
 * espaço só muda com a janela ou a barra de filtros — nunca porque a seção abriu ou fechou.
 */
export function useCabeSecao(
  area: HTMLElement | null,
  painel: HTMLElement | null,
  pronto: boolean
): boolean {
  const [cabe, setCabe] = useState(true)
  useLayoutEffect(() => {
    if (!pronto || !area || !painel || typeof ResizeObserver === 'undefined') return
    // painel → div de overflow do Recolhivel → Recolhivel (o item da coluna).
    const secao = painel.parentElement?.parentElement ?? null
    // A (primeira) tabela do DataReport no último item da coluna; o pai dela é o corpo que rola.
    const rolagem = area.lastElementChild?.querySelector('table')?.parentElement ?? null
    if (!secao || !rolagem) return
    let atual = true
    let espacoAoFechar: number | null = null
    const medir = () => {
      // Sem altura: corpo escondido (cards do celular) ou tela fora do ar.
      if (rolagem.offsetParent === null) return
      const margem = parseFloat(getComputedStyle(secao).marginBottom) || 0
      // A tabela tem altura mínima e a coluna rola em tela baixa: o que passa do fim da coluna
      // não está à vista, e sai da conta (senão a tabela "caberia" fora da tela).
      const excesso = Math.max(area.scrollHeight - area.clientHeight, 0)
      const corpoSeAberta =
        rolagem.clientHeight -
        excesso +
        (secao.offsetHeight + GAP_AREA + margem) -
        (painel.offsetHeight + GAP_AREA)
      const cabecalho = rolagem.querySelector('thead')?.offsetHeight ?? 0
      const linha = rolagem.querySelector<HTMLElement>('tbody tr')?.offsetHeight ?? 0
      // A linha do estado vazio é alta: só vale a medida de uma linha de dado.
      const alturaLinha = linha > 0 && linha <= 80 ? linha : ALTURA_LINHA_PADRAO
      const ok = corpoSeAberta >= cabecalho + LINHAS_MINIMAS * alturaLinha
      const espaco = area.getBoundingClientRect().bottom - secao.getBoundingClientRect().top
      if (atual && !ok) {
        atual = false
        espacoAoFechar = espaco
        setCabe(false)
      } else if (
        !atual &&
        ok &&
        (espacoAoFechar === null || espaco >= espacoAoFechar + FOLGA_REABRIR)
      ) {
        atual = true
        espacoAoFechar = null
        setCabe(true)
      }
    }
    medir()
    const ro = new ResizeObserver(medir)
    for (const el of [area, rolagem, secao, painel]) ro.observe(el)
    return () => ro.disconnect()
  }, [area, painel, pronto])
  return cabe
}
