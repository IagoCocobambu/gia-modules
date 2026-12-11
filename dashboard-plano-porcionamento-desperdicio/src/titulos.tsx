import { formatKg, formatMoeda, formatPct, formatQtd } from './helpers'
import { Dica } from './components/Dica'
import type { Formato } from './components/TabelaPorConta'

// O título de coluna com a dica (padrão 25) e o valor de célula formatado. Fora do arquivo da
// tabela: o ESLint do host (`react-refresh/only-export-components`) reprova arquivo que exporta
// componente e função juntos.

export function formatar(formato: Formato, v: number | string | null): string {
  if (v === null || v === '') return '—'
  if (typeof v === 'string') return v
  switch (formato) {
    case 'kg':
      return formatKg(v)
    case 'pct':
      return formatPct(v)
    case 'moeda':
      return formatMoeda(v)
    case 'qtd':
      return formatQtd(v)
    default:
      return String(v)
  }
}

/** Título com a dica (padrão 25); a dica só aparece com mouse (padrão 2). */
export function comDica(titulo: string, dica: string) {
  return function Titulo() {
    return (
      <Dica content={dica}>
        <span className="[@media(hover:hover)]:cursor-help">{titulo}</span>
      </Dica>
    )
  }
}
