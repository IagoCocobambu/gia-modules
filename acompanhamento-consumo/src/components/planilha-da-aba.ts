// Planilha (.xlsx) do Exportar das abas Painel e Análise de Água.
//
// O CSV do `DataReport` sai sem tipo: num Excel pt-BR o ponto vira separador de milhar e o
// número fica errado com cara de certo. Aqui o valor vai como número, com o formato da
// coluna. O `exceljs` entra por `import()` dinâmico, fora do bundle inicial.

import { nomeArquivoExport } from '@gia-cb/ui'
import { NOME_MODULO } from '../helpers'

export type FormatoPlanilha = 'numero' | 'numero4' | 'moeda' | 'pct'

/** Uma coluna da planilha: o título e como ler o valor da linha (`null` = célula vazia). */
export interface ColunaPlanilha<T> {
  titulo: string
  valor: (linha: T) => string | number | null
  formato?: FormatoPlanilha
  largura?: number
}

const FORMATO: Record<FormatoPlanilha, string> = {
  numero: '#,##0.00',
  numero4: '#,##0.0000',
  moeda: '"R$" #,##0.00;[Red]-"R$" #,##0.00',
  pct: '0.00%',
}

const AZUL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3783FF' } } as const

interface Opcoes<T> {
  /** O "sobre o quê" do arquivo (ex.: "Painel - 01.CB GOIANIA"). */
  detalhe: string
  /** Período no nome do arquivo (`2026-01 a 2026-11`). */
  periodo: string
  /** Linhas de contexto acima da tabela (loja, período, modo, filtro…). */
  contexto: string[]
  colunas: ColunaPlanilha<T>[]
  linhas: T[]
}

/** Baixa a planilha com as linhas que a tabela mostra (as filtradas, na ordem da tela). */
export async function baixarPlanilha<T>({
  detalhe,
  periodo,
  contexto,
  colunas,
  linhas,
}: Opcoes<T>): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet(detalhe.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '))

  const titulo = ws.getCell(1, 1)
  titulo.value = `${NOME_MODULO} · ${detalhe}`
  titulo.font = { bold: true, size: 14 }
  const linhasContexto = [
    ...contexto,
    `Gerado em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
  ]
  linhasContexto.forEach((texto, i) => {
    const cel = ws.getCell(2 + i, 1)
    cel.value = texto
    cel.font = { color: { argb: 'FF6B7280' } }
  })

  const linhaCabecalho = 3 + linhasContexto.length
  colunas.forEach((c, i) => {
    const col = i + 1
    ws.getColumn(col).width = c.largura ?? (c.formato ? 16 : 28)
    const cel = ws.getCell(linhaCabecalho, col)
    cel.value = c.titulo
    cel.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cel.fill = AZUL
    cel.alignment = { vertical: 'middle', wrapText: true }
    linhas.forEach((linha, l) => {
      const valor = ws.getCell(linhaCabecalho + 1 + l, col)
      valor.value = c.valor(linha)
      if (c.formato) valor.numFmt = FORMATO[c.formato]
    })
  })
  ws.getRow(linhaCabecalho).height = 30
  ws.views = [{ state: 'frozen', ySplit: linhaCabecalho, xSplit: 1 }]
  ws.pageSetup = {
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `${linhaCabecalho}:${linhaCabecalho}`,
  }

  const buffer = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoExport({ modulo: NOME_MODULO, detalhe, periodo, extensao: 'xlsx' })
  a.click()
  URL.revokeObjectURL(url)
}

/** `2026-01` a `2026-11` → "2026-01 a 2026-11" (um mês só: "2026-11"). */
export function periodoDoArquivo(de: string, ate: string): string {
  return de === ate ? de : `${de} a ${ate}`
}
