import { nomeArquivoExport } from '@gia-cb/ui'
import {
  FORMATO_MOEDA_EXCEL,
  formatMes,
  formatPeriodo,
  formatUnidade,
  NOME_MODULO,
  quantosItens,
} from './helpers'
import type {
  Consulta,
  GastoFaturamentoResposta,
  IndividualResposta,
  ItemConsolidado,
  ItemMensal,
  LojaGasto,
} from './types'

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

/** Cabeçalho azul com texto branco, na linha `linha`, e as larguras das colunas. */
function cabecalho(
  ws: import('exceljs').Worksheet,
  linha: number,
  colunas: { titulo: string; largura: number; direita?: boolean }[]
) {
  colunas.forEach((c, k) => {
    const cel = ws.getCell(linha, k + 1)
    cel.value = c.titulo
    cel.font = { bold: true, color: BRANCO }
    cel.fill = AZUL
    cel.alignment = { vertical: 'middle', horizontal: c.direita ? 'right' : 'left' }
    ws.getColumn(k + 1).width = c.largura
  })
}

/**
 * Excel da aba Plano Individual, com duas planilhas:
 * - “Mês a mês”: uma linha por item e mês, com as TRÊS medidas (preço, quantidade e total
 *   gasto), para filtrar e montar tabela dinâmica no Excel. Vão os itens à vista na tabela
 *   (a categoria fechada vai inteira);
 * - “Gasto a mais”: o gasto a mais sobre faturamento de cada mês e do período.
 */
export async function exportarIndividual(
  itens: ItemMensal[],
  dados: IndividualResposta,
  consulta: Consulta,
  totalPesquisa: number
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const periodo = formatPeriodo(consulta.de, consulta.ate)
  const gerado = `gerado em ${agoraSp()}`

  const ws = wb.addWorksheet('Mês a mês')
  ws.getCell(1, 1).value = `${NOME_MODULO} · Plano Individual · ${periodo}`
  ws.getCell(1, 1).font = { bold: true, size: 14 }
  ws.getCell(2, 1).value = [
    'toda a rede',
    itens.length < totalPesquisa
      ? `${itens.length.toLocaleString('pt-BR')} de ${quantosItens(totalPesquisa)} (busca ou filtro da tabela)`
      : quantosItens(itens.length),
    gerado,
  ].join(' · ')
  ws.getCell(2, 1).font = { color: { argb: 'FF6B7280' } }
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Categoria', largura: 26 },
    { titulo: 'Nº no plano', largura: 11 },
    { titulo: 'Item', largura: 44 },
    { titulo: 'Marca', largura: 12 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: 'Mês', largura: 10 },
    { titulo: 'Preço', largura: 14, direita: true },
    { titulo: 'Quantidade', largura: 13, direita: true },
    { titulo: 'Total gasto', largura: 18, direita: true },
  ])
  let n = LINHA_CABECALHO + 1
  for (const item of itens)
    for (const mes of dados.meses) {
      const v = item.meses[mes]
      if (!v) continue
      const linha = ws.getRow(n++)
      linha.values = [
        item.categoriaNome,
        item.indice || null,
        item.descricao,
        item.marca,
        formatUnidade(item.medida) || null,
        formatMes(mes),
        v.preco,
        v.quantidade,
        v.preco === null ? null : v.total,
      ]
      linha.getCell(7).numFmt = FORMATO_MOEDA_EXCEL
      linha.getCell(8).numFmt = '#,##0.####'
      linha.getCell(9).numFmt = FORMATO_MOEDA_EXCEL
    }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 3 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 9 },
  }

  const wg = wb.addWorksheet('Gasto a mais')
  wg.getCell(1, 1).value = `${NOME_MODULO} · Gasto a mais sobre faturamento · ${periodo}`
  wg.getCell(1, 1).font = { bold: true, size: 14 }
  wg.getCell(2, 1).value =
    `toda a rede · pago acima do menor preço da rede ÷ faturamento das lojas · ${gerado}`
  wg.getCell(2, 1).font = { color: { argb: 'FF6B7280' } }
  cabecalho(wg, LINHA_CABECALHO, [
    { titulo: 'Mês', largura: 12 },
    { titulo: 'Pago acima do menor preço', largura: 26, direita: true },
    { titulo: 'Faturamento das lojas', largura: 24, direita: true },
    { titulo: 'Gasto a mais sobre faturamento', largura: 30, direita: true },
  ])
  const linhas = [
    ...dados.gasto.meses.map((g) => [formatMes(g.mes), g.aMais, g.faturamento, g.percentual]),
    [
      'Período',
      dados.gasto.periodo.aMais,
      dados.gasto.periodo.faturamento,
      dados.gasto.periodo.percentual,
    ],
  ]
  linhas.forEach((valores, k) => {
    const linha = wg.getRow(LINHA_CABECALHO + 1 + k)
    linha.values = valores
    linha.getCell(2).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(3).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(4).numFmt = '0.00%'
    if (k === linhas.length - 1) linha.font = { bold: true }
  })

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoExport({
    modulo: NOME_MODULO,
    detalhe: 'Plano Individual',
    periodo: consulta.de === consulta.ate ? consulta.de : `${consulta.de} a ${consulta.ate}`,
    extensao: 'xlsx',
  })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Excel da aba Gasto vs. Faturamento: uma linha por loja e mês (e uma linha “Período” por
 * loja), com o pago a mais, o gasto total, o faturamento e as duas porcentagens — as duas
 * medidas da tela de uma vez. Vão as lojas à vista na tabela.
 */
export async function exportarGastoFaturamento(
  lojas: LojaGasto[],
  dados: GastoFaturamentoResposta,
  consulta: Consulta,
  totalPesquisa: number
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const periodo = formatPeriodo(consulta.de, consulta.ate)
  const ws = wb.addWorksheet('Gasto vs. Faturamento')
  ws.getCell(1, 1).value = `${NOME_MODULO} · Gasto vs. Faturamento · ${periodo}`
  ws.getCell(1, 1).font = { bold: true, size: 14 }
  ws.getCell(2, 1).value = [
    lojas.length < totalPesquisa
      ? `${lojas.length.toLocaleString('pt-BR')} de ${totalPesquisa.toLocaleString('pt-BR')} lojas (filtro da tabela)`
      : `${lojas.length.toLocaleString('pt-BR')} lojas`,
    'pago a mais = acima do menor preço da rede no mês',
    `gerado em ${agoraSp()}`,
  ].join(' · ')
  ws.getCell(2, 1).font = { color: { argb: 'FF6B7280' } }
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Loja', largura: 32 },
    { titulo: 'Região', largura: 9 },
    { titulo: 'Mês', largura: 10 },
    { titulo: 'Pago a mais', largura: 16, direita: true },
    { titulo: 'Gasto total', largura: 16, direita: true },
    { titulo: 'Faturamento', largura: 18, direita: true },
    { titulo: 'Gasto a mais sobre faturamento', largura: 16, direita: true },
    { titulo: 'Gasto total sobre faturamento', largura: 16, direita: true },
  ])
  let n = LINHA_CABECALHO + 1
  const escrever = (loja: LojaGasto, mes: string, v: LojaGasto['periodo'], negrito: boolean) => {
    const linha = ws.getRow(n++)
    linha.values = [
      loja.loja,
      loja.regiao || null,
      mes,
      v.aMais,
      v.gasto,
      v.faturamento,
      v.faturamento ? v.aMais / v.faturamento : null,
      v.faturamento ? v.gasto / v.faturamento : null,
    ]
    for (const c of [4, 5, 6]) linha.getCell(c).numFmt = FORMATO_MOEDA_EXCEL
    for (const c of [7, 8]) linha.getCell(c).numFmt = '0.00%'
    if (negrito) linha.font = { bold: true }
  }
  for (const loja of lojas) {
    for (const mes of dados.meses) {
      const v = loja.meses[mes]
      if (v) escrever(loja, formatMes(mes), v, false)
    }
    escrever(loja, 'Período', loja.periodo, true)
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 8 },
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
    detalhe: 'Gasto vs Faturamento',
    periodo: consulta.de === consulta.ate ? consulta.de : `${consulta.de} a ${consulta.ate}`,
    extensao: 'xlsx',
  })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
