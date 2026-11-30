import { nomeArquivoExport } from '@gia-cb/ui'
import {
  FORMATO_MOEDA_EXCEL,
  formatMes,
  formatPeriodo,
  formatUnidade,
  NOME_MODULO,
  quantosItens,
} from './helpers'
import type { Consulta, ItemConsolidado } from './types'

const BRANCO = { argb: 'FFFFFFFF' }
const AZUL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3783FF' } } as const

/** Linhas fixas no alto: 1 título, 2 contexto, 3 vazia, 4 cabeçalho. */
const LINHA_CABECALHO = 4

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

interface Coluna {
  titulo: string
  largura: number
  moeda?: boolean
  numero?: boolean
  valor: (i: ItemConsolidado) => string | number | null
}

const COLUNAS: Coluna[] = [
  { titulo: 'Categoria', largura: 26, valor: (i) => i.categoriaNome },
  // O número do plano só no Excel, para cruzar com o plano de cada marca (na tela, sem ele).
  { titulo: 'Nº no plano', largura: 11, valor: (i) => i.indice || null },
  { titulo: 'Item', largura: 44, valor: (i) => i.descricao },
  { titulo: 'Marca', largura: 12, valor: (i) => i.marca },
  { titulo: 'Unidade', largura: 9, valor: (i) => formatUnidade(i.medida) || null },
  { titulo: 'Melhor preço', largura: 14, moeda: true, valor: (i) => i.melhor },
  { titulo: 'Loja do melhor preço', largura: 30, valor: (i) => i.lojaMelhor },
  {
    titulo: 'Mês do melhor preço',
    largura: 11,
    valor: (i) => (i.mesMelhor ? formatMes(i.mesMelhor) : null),
  },
  { titulo: 'Pior preço', largura: 14, moeda: true, valor: (i) => i.pior },
  { titulo: 'Loja do pior preço', largura: 30, valor: (i) => i.lojaPior },
  {
    titulo: 'Mês do pior preço',
    largura: 11,
    valor: (i) => (i.mesPior ? formatMes(i.mesPior) : null),
  },
  { titulo: 'Preço médio', largura: 14, moeda: true, valor: (i) => i.medio },
  { titulo: 'Quantidade', largura: 13, numero: true, valor: (i) => i.quantidade },
  { titulo: 'Total gasto', largura: 18, moeda: true, valor: (i) => i.gasto },
]

/**
 * Baixa um Excel (.xlsx) com os itens que a tabela mostra (com a busca e os filtros; a
 * categoria fechada vai inteira). Uma linha por item, com a categoria numa coluna, para
 * filtrar e somar no Excel. O `exceljs` entra por `import()` dinâmico, fora do bundle
 * inicial.
 */
export async function exportarConsolidado(
  itens: ItemConsolidado[],
  consulta: Consulta,
  totalPesquisa: number
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Plano Consolidado')

  const titulo = ws.getCell(1, 1)
  titulo.value = `${NOME_MODULO} · Plano Consolidado · ${formatPeriodo(consulta.de, consulta.ate)}`
  titulo.font = { bold: true, size: 14 }
  const contexto = ws.getCell(2, 1)
  contexto.value = [
    'toda a rede',
    itens.length < totalPesquisa
      ? `${itens.length.toLocaleString('pt-BR')} de ${quantosItens(totalPesquisa)} (busca ou filtro da tabela)`
      : quantosItens(itens.length),
    `gerado em ${agoraSp()}`,
  ].join(' · ')
  contexto.font = { color: { argb: 'FF6B7280' } }

  COLUNAS.forEach((c, k) => {
    const cel = ws.getCell(LINHA_CABECALHO, k + 1)
    cel.value = c.titulo
    cel.font = { bold: true, color: BRANCO }
    cel.fill = AZUL
    cel.alignment = { vertical: 'middle', horizontal: c.moeda || c.numero ? 'right' : 'left' }
    ws.getColumn(k + 1).width = c.largura
  })

  itens.forEach((item, n) => {
    const linha = ws.getRow(LINHA_CABECALHO + 1 + n)
    COLUNAS.forEach((c, k) => {
      const cel = linha.getCell(k + 1)
      cel.value = c.valor(item)
      if (c.moeda) cel.numFmt = FORMATO_MOEDA_EXCEL
      if (c.numero) cel.numFmt = '#,##0.####'
    })
  })

  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 3 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: LINHA_CABECALHO + Math.max(itens.length, 1), column: COLUNAS.length },
  }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoExport({
    modulo: NOME_MODULO,
    detalhe: 'Plano Consolidado',
    periodo: consulta.de === consulta.ate ? consulta.de : `${consulta.de} a ${consulta.ate}`,
    extensao: 'xlsx',
  })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
