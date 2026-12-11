import { nomeArquivoExport } from '@gia-cb/ui'
import type { Coluna, Formato } from './components/TabelaPorConta'
import { NOME_MODULO } from './helpers'

// O Excel de cada aba (padrão 20: a `.ler` libera). Uma linha por item (ou por linha do BD),
// com a conta em coluna — para filtrar e somar no Excel —, e as colunas da tela com o nome por
// extenso (com o mês ou a loja do grupo). Número de verdade em cada célula: o % em fração com o
// formato de %, o R$ com o de moeda. O `exceljs` entra por `import()` dinâmico, fora do bundle
// inicial. Cabeçalho no azul de acento do padrão 17.

const BRANCO = { argb: 'FFFFFFFF' }
const AZUL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3783FF' } } as const
/** Linhas fixas no alto: 1 título, 2 contexto, 3 vazia, 4 cabeçalho. */
const LINHA_CABECALHO = 4

const FORMATO_EXCEL: Record<Formato, string | undefined> = {
  kg: '#,##0.00',
  qtd: '#,##0.00',
  pct: '0.00%',
  moeda: '"R$" #,##0.00',
  texto: undefined,
}

/** Data e hora de São Paulo, `DD/MM/AAAA, HH:MM`. */
function agoraSp(): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date())
}

export interface ColunaFixa<T> {
  titulo: string
  largura: number
  valor: (l: T) => string | number | null
}

/**
 * Baixa a aba em .xlsx: `fixas` (ex.: Conta, Item) e depois as `colunas` da tela.
 * `contexto` é a 2ª linha (plano, ano, lojas, busca).
 */
export async function exportarAba<T>(opcoes: {
  aba: string
  contexto: string
  /** O período no nome do arquivo (`2026`); sem ele, todos os anos. */
  periodo?: string
  fixas: ColunaFixa<T>[]
  colunas: Coluna<T>[]
  linhas: T[]
}): Promise<void> {
  const { aba, contexto, periodo, fixas, colunas, linhas } = opcoes
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  // O nome da planilha tem limite de 31 caracteres e não aceita alguns símbolos.
  const ws = wb.addWorksheet(aba.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))

  ws.getCell(1, 1).value = `${NOME_MODULO} · ${aba}`
  ws.getCell(1, 1).font = { bold: true, size: 14 }
  ws.getCell(2, 1).value =
    `${contexto} · ${linhas.length.toLocaleString('pt-BR')} linhas · gerado em ${agoraSp()}`
  ws.getCell(2, 1).font = { color: { argb: 'FF6B7280' } }

  const cabecalhos = [
    ...fixas.map((f) => ({ titulo: f.titulo, largura: f.largura })),
    ...colunas.map((c) => ({
      titulo:
        c.grupo && !c.nome.startsWith(c.grupo.titulo) ? `${c.grupo.titulo} · ${c.nome}` : c.nome,
      largura: c.formato === 'texto' ? 24 : 16,
    })),
  ]
  cabecalhos.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.largura
    const cel = ws.getCell(LINHA_CABECALHO, i + 1)
    cel.value = c.titulo
    cel.font = { bold: true, color: BRANCO }
    cel.fill = AZUL
    cel.alignment = { wrapText: true, vertical: 'middle', horizontal: 'left' }
  })
  ws.getRow(LINHA_CABECALHO).height = 32

  linhas.forEach((l, k) => {
    const linha = LINHA_CABECALHO + 1 + k
    fixas.forEach((f, i) => {
      ws.getCell(linha, i + 1).value = f.valor(l)
    })
    colunas.forEach((c, i) => {
      const cel = ws.getCell(linha, fixas.length + i + 1)
      cel.value = c.item(l)
      const fmt = FORMATO_EXCEL[c.formato]
      if (fmt) cel.numFmt = fmt
    })
  })
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: fixas.length }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: LINHA_CABECALHO + linhas.length, column: cabecalhos.length },
  }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoExport({ modulo: NOME_MODULO, detalhe: aba, periodo, extensao: 'xlsx' })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
