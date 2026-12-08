// Excel (.xlsx) de uma tabela da tela — usado pelo Exportar da aba Valores de conta (Contas e
// Desvios) e da Auditoria. O `exceljs` entra por `import()` dinâmico, fora do bundle inicial.
// Número vai como número de verdade (com formato), vazio fica vazio (sem dado não é zero).

import { nomeArquivoExport } from '@gia-cb/ui'
import { NOME_MODULO } from './helpers'

export type TipoColunaPlanilha = 'texto' | 'numero' | 'numero4' | 'moeda' | 'pct'

export interface ColunaPlanilha<T> {
  titulo: string
  /** Largura em caracteres. */
  largura?: number
  tipo?: TipoColunaPlanilha
  valor: (linha: T) => string | number | null
}

export interface OpcoesPlanilha<T> {
  /** Nome da aba da planilha (até 31 caracteres). */
  aba: string
  /** O "sobre o quê" do nome do arquivo (ex.: `Contas - 01.CB GOIANIA`). */
  detalhe: string
  /** Período no nome do arquivo e no título (ex.: `2026-01 a 2026-12`). */
  periodo: string
  /** Título da 1ª linha. */
  titulo: string
  /** Linha de contexto (filtros, quantidade). "Gerado em" entra sozinho. */
  contexto?: string[]
  colunas: ColunaPlanilha<T>[]
  linhas: T[]
}

const BRANCO = { argb: 'FFFFFFFF' }
const AZUL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3783FF' } } as const
const CINZA = { argb: 'FF6B7280' }
const LINHA_CABECALHO = 4

const FORMATO: Record<TipoColunaPlanilha, string | undefined> = {
  texto: undefined,
  numero: '#,##0.00',
  numero4: '#,##0.0000',
  moeda: '"R$" #,##0.00;-"R$" #,##0.00',
  pct: '0.0%',
}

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

export async function baixarPlanilha<T>(op: OpcoesPlanilha<T>): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet(op.aba.slice(0, 31))

  const titulo = ws.getCell(1, 1)
  titulo.value = op.titulo
  titulo.font = { bold: true, size: 14 }
  const contexto = ws.getCell(2, 1)
  contexto.value = [...(op.contexto ?? []), `gerado em ${agoraSp()}`].join(' · ')
  contexto.font = { color: CINZA }

  op.colunas.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.largura ?? 16
    const cel = ws.getCell(LINHA_CABECALHO, i + 1)
    cel.value = c.titulo
    cel.font = { bold: true, color: BRANCO }
    cel.fill = AZUL
    cel.alignment = { wrapText: true, vertical: 'middle', horizontal: 'left' }
  })
  ws.getRow(LINHA_CABECALHO).height = 32

  op.linhas.forEach((l, n) => {
    op.colunas.forEach((c, i) => {
      const cel = ws.getCell(LINHA_CABECALHO + 1 + n, i + 1)
      const v = c.valor(l)
      cel.value = v === null || (typeof v === 'number' && !Number.isFinite(v)) ? null : v
      const fmt = FORMATO[c.tipo ?? 'texto']
      if (fmt && typeof v === 'number') cel.numFmt = fmt
      cel.alignment = { vertical: 'top', horizontal: 'left', wrapText: c.tipo === 'texto' }
    })
  })

  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO }]
  if (op.linhas.length > 0)
    ws.autoFilter = {
      from: { row: LINHA_CABECALHO, column: 1 },
      to: { row: LINHA_CABECALHO + op.linhas.length, column: op.colunas.length },
    }
  ws.pageSetup = {
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `${LINHA_CABECALHO}:${LINHA_CABECALHO}`,
  }

  const buffer = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoExport({
    modulo: NOME_MODULO,
    detalhe: op.detalhe,
    periodo: op.periodo,
    extensao: 'xlsx',
  })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
