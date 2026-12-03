import { nomeArquivoExport } from '@gia-cb/ui'
import {
  FORMATO_MOEDA_EXCEL,
  formatMes,
  formatMeses,
  formatPeriodo,
  formatUnidade,
  NOME_MODULO,
  quantosItens,
} from './helpers'
import type {
  ComparativoLojasResposta,
  ComparativoResposta,
  Consulta,
  GastoFaturamentoResposta,
  ItemComparativo,
  ItemPorLoja,
  IndividualResposta,
  ItemConsolidado,
  ItemDaLoja,
  ItemDoGrafico,
  ItemNaLoja,
  LinhaComparativa,
  LinhaLojaMes,
  PrecoNaLoja,
  MarcaDaLoja,
  ItemMensal,
  LojaGasto,
  VisaoGeralResposta,
} from './types'
import {
  acimaDoMelhor,
  aMaisSobreFaturamento,
  type DesempenhoDaUnidade,
  type ResumoDaVisao,
} from './visao-geral'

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
    consulta.rotuloOperacoes,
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
    consulta.rotuloOperacoes,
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
    `${consulta.rotuloOperacoes} · pago acima do menor preço da rede ÷ faturamento das lojas · ${gerado}`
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
    consulta.rotuloOperacoes,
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

/** Baixa a planilha com o nome do portal (`nomeArquivoExport`). */
async function baixar(wb: import('exceljs').Workbook, detalhe: string, consulta: Consulta) {
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoExport({
    modulo: NOME_MODULO,
    detalhe,
    periodo: consulta.de === consulta.ate ? consulta.de : `${consulta.de} a ${consulta.ate}`,
    extensao: 'xlsx',
  })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Título e linha de contexto no alto da planilha. */
function topo(ws: import('exceljs').Worksheet, titulo: string, contexto: string) {
  ws.getCell(1, 1).value = titulo
  ws.getCell(1, 1).font = { bold: true, size: 14 }
  ws.getCell(2, 1).value = `${contexto} · gerado em ${agoraSp()}`
  ws.getCell(2, 1).font = { color: { argb: 'FF6B7280' } }
}

/**
 * Excel da sub-aba Ano do Plano Comparativo: uma linha por item, com as três medidas dos dois
 * períodos, as variações e o melhor e o pior preço do período atual (loja e mês).
 */
export async function exportarComparativoAno(
  itens: ItemComparativo[],
  dados: ComparativoResposta,
  consulta: Consulta,
  totalPesquisa: number
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Comparativo por ano')
  const atual = dados.atual ? formatPeriodo(dados.atual.de, dados.atual.ate) : 'período'
  const anterior = dados.anterior
    ? formatPeriodo(dados.anterior.de, dados.anterior.ate)
    : 'ano anterior'
  topo(
    ws,
    `${NOME_MODULO} · Comparativo por ano · ${atual} × ${anterior}`,
    [
      consulta.rotuloOperacoes,
      itens.length < totalPesquisa
        ? `${itens.length.toLocaleString('pt-BR')} de ${quantosItens(totalPesquisa)} (filtro da tabela)`
        : quantosItens(itens.length),
    ].join(' · ')
  )
  const colunas = [
    { titulo: 'Categoria', largura: 24 },
    { titulo: 'Nº no plano', largura: 11 },
    { titulo: 'Item', largura: 40 },
    { titulo: 'Marca', largura: 11 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: `Preço médio ${anterior}`, largura: 16, direita: true },
    { titulo: `Preço médio ${atual}`, largura: 16, direita: true },
    { titulo: 'Variação do preço', largura: 12, direita: true },
    { titulo: `Quantidade ${anterior}`, largura: 15, direita: true },
    { titulo: `Quantidade ${atual}`, largura: 15, direita: true },
    { titulo: `Total gasto ${anterior}`, largura: 18, direita: true },
    { titulo: `Total gasto ${atual}`, largura: 18, direita: true },
    { titulo: 'Variação do total', largura: 12, direita: true },
    { titulo: 'Melhor preço', largura: 14, direita: true },
    { titulo: 'Loja do melhor preço', largura: 28 },
    { titulo: 'Mês do melhor preço', largura: 11 },
    { titulo: 'Pior preço', largura: 14, direita: true },
    { titulo: 'Loja do pior preço', largura: 28 },
    { titulo: 'Mês do pior preço', largura: 11 },
  ]
  cabecalho(ws, LINHA_CABECALHO, colunas)
  const varia = (a: number | null, b: number | null) => (a && b !== null ? b / a - 1 : null)
  itens.forEach((i, k) => {
    const linha = ws.getRow(LINHA_CABECALHO + 1 + k)
    linha.values = [
      i.categoriaNome,
      i.indice || null,
      i.descricao,
      i.marca,
      formatUnidade(i.medida) || null,
      i.anterior.preco,
      i.atual.preco,
      varia(i.anterior.preco, i.atual.preco),
      i.anterior.quantidade,
      i.atual.quantidade,
      i.anterior.total,
      i.atual.total,
      varia(i.anterior.total, i.atual.total),
      i.melhor,
      i.lojaMelhor,
      i.mesMelhor ? formatMes(i.mesMelhor) : null,
      i.pior,
      i.lojaPior,
      i.mesPior ? formatMes(i.mesPior) : null,
    ]
    for (const c of [6, 7, 11, 12, 14, 17]) linha.getCell(c).numFmt = FORMATO_MOEDA_EXCEL
    for (const c of [9, 10]) linha.getCell(c).numFmt = '#,##0.####'
    for (const c of [8, 13]) linha.getCell(c).numFmt = '0.0%'
  })
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 3 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: LINHA_CABECALHO + Math.max(itens.length, 1), column: colunas.length },
  }
  await baixar(wb, 'Comparativo por ano', consulta)
}

/**
 * Excel da sub-aba Loja do Plano Comparativo: uma linha por item e loja escolhida, com o
 * preço médio pago, a quantidade e o total que a loja pagou.
 */
export async function exportarComparativoLojas(
  itens: ItemPorLoja[],
  lojas: string[],
  dados: ComparativoLojasResposta,
  consulta: Consulta
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Comparativo por loja')
  topo(
    ws,
    `${NOME_MODULO} · Comparativo por loja · ${formatPeriodo(consulta.de, consulta.ate)}`,
    `${lojas.length.toLocaleString('pt-BR')} ${lojas.length === 1 ? 'loja' : 'lojas'}: ${lojas.join(', ')}`
  )
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Categoria', largura: 24 },
    { titulo: 'Nº no plano', largura: 11 },
    { titulo: 'Item', largura: 40 },
    { titulo: 'Marca', largura: 11 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Preço médio pago', largura: 16, direita: true },
    { titulo: 'Quantidade', largura: 13, direita: true },
    { titulo: 'Total pago', largura: 18, direita: true },
  ])
  const posicao = new Map(dados.lojas.map((l, i) => [l, i]))
  let n = LINHA_CABECALHO + 1
  for (const i of itens)
    for (const loja of lojas) {
      const v = i.valores[posicao.get(loja) ?? -1]
      if (!v) continue
      const linha = ws.getRow(n++)
      linha.values = [
        i.categoriaNome,
        i.indice || null,
        i.descricao,
        i.marca,
        formatUnidade(i.medida) || null,
        loja,
        v[0],
        v[1],
        v[0] === null ? null : v[2],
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
  await baixar(wb, 'Comparativo por loja', consulta)
}

/**
 * Excel da Análise de Consumo: uma linha por loja e item à vista na tabela (a loja fechada
 * vai inteira), com o faturamento da loja e o consumo por R$ 1 mi faturado.
 */
export async function exportarConsumo(
  itens: ItemDaLoja[],
  consulta: Consulta,
  totalPesquisa: number
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Análise de consumo')
  topo(
    ws,
    `${NOME_MODULO} · Análise de consumo · ${formatPeriodo(consulta.de, consulta.ate)}`,
    [
      consulta.rotuloOperacoes,
      itens.length < totalPesquisa
        ? `${itens.length.toLocaleString('pt-BR')} de ${totalPesquisa.toLocaleString('pt-BR')} linhas (filtro da tabela)`
        : `${itens.length.toLocaleString('pt-BR')} linhas`,
      'consumo por R$ 1 mi = quantidade ÷ faturamento da loja × 1.000.000',
    ].join(' · ')
  )
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Faturamento da loja', largura: 19, direita: true },
    { titulo: 'Categoria', largura: 24 },
    { titulo: 'Nº no plano', largura: 11 },
    { titulo: 'Item', largura: 40 },
    { titulo: 'Marca', largura: 11 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: 'Quantidade', largura: 13, direita: true },
    { titulo: 'Consumo por R$ 1 mi', largura: 19, direita: true },
  ])
  let n = LINHA_CABECALHO + 1
  for (const i of itens) {
    const linha = ws.getRow(n++)
    linha.values = [
      i.categoriaNome,
      i.faturamento,
      i.conta,
      i.indice || null,
      i.descricao,
      i.marca,
      formatUnidade(i.medida) || null,
      i.quantidade,
      i.porMi,
    ]
    linha.getCell(2).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(8).numFmt = '#,##0.####'
    linha.getCell(9).numFmt = '#,##0.0'
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 9 },
  }
  await baixar(wb, 'Análise de consumo', consulta)
}

/** Excel da Análise Marcas: uma linha por loja e item à vista (a loja fechada vai inteira). */
export async function exportarMarcas(
  itens: MarcaDaLoja[],
  consulta: Consulta,
  totalPesquisa: number
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Análise marcas')
  topo(
    ws,
    `${NOME_MODULO} · Análise marcas · ${formatPeriodo(consulta.de, consulta.ate)}`,
    [
      consulta.rotuloOperacoes,
      itens.length < totalPesquisa
        ? `${itens.length.toLocaleString('pt-BR')} de ${totalPesquisa.toLocaleString('pt-BR')} linhas (filtro da tabela)`
        : `${itens.length.toLocaleString('pt-BR')} linhas`,
      'melhor preço = o menor preço pago pela loja no período',
    ].join(' · ')
  )
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Categoria', largura: 24 },
    { titulo: 'Nº no plano', largura: 11 },
    { titulo: 'Item', largura: 40 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: 'Melhor preço', largura: 14, direita: true },
    { titulo: 'Marca', largura: 50 },
    { titulo: 'Mês', largura: 22 },
  ])
  let n = LINHA_CABECALHO + 1
  for (const i of itens) {
    const linha = ws.getRow(n++)
    linha.values = [
      i.categoriaNome,
      i.conta,
      i.indice || null,
      i.descricao,
      formatUnidade(i.medida) || null,
      i.melhor,
      i.marcas.length > 0 ? i.marcas.join(', ') : 'não informada',
      formatMeses(i.meses),
    ]
    linha.getCell(6).numFmt = FORMATO_MOEDA_EXCEL
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 8 },
  }
  await baixar(wb, 'Análise marcas', consulta)
}

/** Excel do Gráfico Comparativo (Lojas): o item escolhido, uma linha por loja à vista. */
export async function exportarGraficoLojas(
  item: ItemDoGrafico,
  lojas: PrecoNaLoja[],
  consulta: Consulta
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Comparativo entre lojas')
  const un = formatUnidade(item.medida)
  const porUn = un ? ` por ${un}` : ''
  const moeda = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ')
  topo(
    ws,
    `${NOME_MODULO} · ${item.descricao} · ${formatPeriodo(consulta.de, consulta.ate)}`,
    [
      consulta.rotuloOperacoes,
      `${item.categoriaNome} · preço${porUn}`,
      `média das lojas ${moeda(item.media)}`,
      `faixa ±40%: ${moeda(item.media * 0.6)} a ${moeda(item.media * 1.4)}`,
    ].join(' · ')
  )
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Preço médio pago', largura: 17, direita: true },
    { titulo: 'Mínimo', largura: 14, direita: true },
    { titulo: 'Máximo', largura: 14, direita: true },
    { titulo: 'Meses com compra', largura: 17, direita: true },
    { titulo: 'Vs. média', largura: 11, direita: true },
    { titulo: 'Fora da faixa ±40%', largura: 19 },
  ])
  let n = LINHA_CABECALHO + 1
  for (const l of lojas) {
    const linha = ws.getRow(n++)
    const vs = item.media > 0 ? l.medio / item.media - 1 : null
    linha.values = [
      l.loja,
      l.medio,
      l.minimo,
      l.maximo,
      l.meses,
      vs,
      vs !== null && Math.abs(vs) > 0.4 ? (vs > 0 ? 'acima' : 'abaixo') : null,
    ]
    linha.getCell(2).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(3).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(4).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(6).numFmt = '+0.0%;-0.0%;0.0%'
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 7 },
  }
  // Sem / \ : * ? " < > | no nome do arquivo (ex.: o item “80/100”).
  await baixar(
    wb,
    `Comparativo entre lojas - ${item.descricao.replace(/[\\/:*?"<>|]/g, '-')}`,
    consulta
  )
}

/** Excel do Gráfico Comparativo (Lojas) no modo Geral: uma linha por loja e item à vista. */
export async function exportarGraficoLojasGeral(
  linhas: ItemNaLoja[],
  consulta: Consulta,
  totalPesquisa: number
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Comparativo entre lojas')
  topo(
    ws,
    `${NOME_MODULO} · Comparativo entre lojas · todos os itens · ${formatPeriodo(consulta.de, consulta.ate)}`,
    [
      consulta.rotuloOperacoes,
      linhas.length < totalPesquisa
        ? `${linhas.length.toLocaleString('pt-BR')} de ${totalPesquisa.toLocaleString('pt-BR')} linhas (filtro da tabela)`
        : `${linhas.length.toLocaleString('pt-BR')} linhas`,
      'vs. média = preço médio da loja ÷ média das lojas no item − 1; fora da faixa = mais de 40%',
    ].join(' · ')
  )
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Categoria', largura: 24 },
    { titulo: 'Nº no plano', largura: 11 },
    { titulo: 'Item', largura: 40 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: 'Preço médio pago', largura: 17, direita: true },
    { titulo: 'Mínimo', largura: 14, direita: true },
    { titulo: 'Máximo', largura: 14, direita: true },
    { titulo: 'Meses com compra', largura: 17, direita: true },
    { titulo: 'Média das lojas', largura: 16, direita: true },
    { titulo: 'Vs. média', largura: 11, direita: true },
    { titulo: 'Fora da faixa ±40%', largura: 19 },
  ])
  let n = LINHA_CABECALHO + 1
  for (const l of linhas) {
    const linha = ws.getRow(n++)
    linha.values = [
      l.categoriaNome,
      l.conta,
      l.indice || null,
      l.descricao,
      formatUnidade(l.medida) || null,
      l.medio,
      l.minimo,
      l.maximo,
      l.meses,
      l.media,
      l.vsMedia,
      l.fora,
    ]
    for (const c of [6, 7, 8, 10]) linha.getCell(c).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(11).numFmt = '+0.0%;-0.0%;0.0%'
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 12 },
  }
  await baixar(wb, 'Comparativo entre lojas - todos os itens', consulta)
}

/**
 * Excel do Gráfico Comparativo (Meses): uma linha por loja à vista, um mês por coluna e o
 * período. Geral = % pago acima do melhor preço da rede; item = preço médio pago.
 */
export async function exportarGraficoMeses(
  linhas: LinhaLojaMes[],
  meses: string[],
  oQue: { titulo: string; contexto: string; percentual: boolean; rede?: LinhaLojaMes[] },
  consulta: Consulta
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Comparativo entre meses')
  topo(
    ws,
    `${NOME_MODULO} · ${oQue.titulo} · ${formatPeriodo(consulta.de, consulta.ate)}`,
    [consulta.rotuloOperacoes, oQue.contexto].join(' · ')
  )
  cabecalho(ws, LINHA_CABECALHO, [
    { titulo: 'Loja', largura: 30 },
    ...meses.map((m) => ({ titulo: formatMes(m), largura: 12, direita: true })),
    { titulo: 'Período', largura: 12, direita: true },
  ])
  const fmt = oQue.percentual ? '+0.0%;-0.0%;0.0%' : FORMATO_MOEDA_EXCEL
  let n = LINHA_CABECALHO + 1
  for (const l of [...linhas, ...(oQue.rede ?? [])]) {
    const linha = ws.getRow(n++)
    linha.values = [l.loja, ...l.valores, l.periodo]
    for (let c = 2; c <= meses.length + 2; c++) linha.getCell(c).numFmt = fmt
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: meses.length + 2 },
  }
  await baixar(
    wb,
    `Comparativo entre meses - ${oQue.titulo.replace(/[\\/:*?"<>|]/g, '-')}`,
    consulta
  )
}

/**
 * Tabela Comparativa (§19): uma linha por loja e item (Geral) ou por loja (com um item), com o
 * preço de cada mês no lugar do minigráfico. Leva só as linhas da tabela (filtro do indicador e
 * busca) — o contexto diz quantas de quantas.
 */
export async function exportarTabelaComparativa(
  linhas: LinhaComparativa[],
  meses: string[],
  opcoes: { titulo: string; total: number; filtro?: string },
  consulta: Consulta
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Tabela comparativa')
  topo(
    ws,
    `${NOME_MODULO} · Tabela comparativa · ${opcoes.titulo} · ${formatPeriodo(consulta.de, consulta.ate)}`,
    [
      consulta.rotuloOperacoes,
      linhas.length < opcoes.total
        ? `${linhas.length.toLocaleString('pt-BR')} de ${opcoes.total.toLocaleString('pt-BR')} linhas${opcoes.filtro ? ` (filtro: ${opcoes.filtro})` : ' (filtro da tabela)'}`
        : `${linhas.length.toLocaleString('pt-BR')} linhas`,
      'preço do mês = menor preço pago no mês; var. = último ÷ primeiro mês com compra − 1; média da rede = todas as lojas',
    ].join(' · ')
  )
  const colunas = [
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Categoria', largura: 24 },
    { titulo: 'Nº no plano', largura: 11 },
    { titulo: 'Item', largura: 40 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: 'Preço atual', largura: 14, direita: true },
    { titulo: 'Mês do preço atual', largura: 18 },
    ...meses.map((m) => ({ titulo: formatMes(m), largura: 12, direita: true })),
    { titulo: 'Preço médio', largura: 14, direita: true },
    { titulo: 'Mínimo', largura: 14, direita: true },
    { titulo: 'Máximo', largura: 14, direita: true },
    { titulo: 'Var. no período', largura: 15, direita: true },
    { titulo: 'Média da rede', largura: 15, direita: true },
    { titulo: 'Vs. média da rede', largura: 17, direita: true },
  ]
  cabecalho(ws, LINHA_CABECALHO, colunas)
  const nm = meses.length
  let n = LINHA_CABECALHO + 1
  for (const l of linhas) {
    const linha = ws.getRow(n++)
    linha.values = [
      l.loja,
      l.conta,
      l.indice || null,
      l.descricao,
      formatUnidade(l.medida) || null,
      l.atual,
      formatMes(l.mesAtual),
      ...l.precos,
      l.medio,
      l.minimo,
      l.maximo,
      l.variacao,
      l.mediaRede,
      l.vsRede,
    ]
    for (const c of [6, ...meses.map((_, i) => 8 + i), 8 + nm, 9 + nm, 10 + nm, 12 + nm])
      linha.getCell(c).numFmt = FORMATO_MOEDA_EXCEL
    for (const c of [11 + nm, 13 + nm]) linha.getCell(c).numFmt = '+0.0%;-0.0%;0.0%'
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: colunas.length },
  }
  await baixar(wb, `Tabela comparativa - ${opcoes.titulo}`, consulta)
}

/**
 * Excel da Visão geral, com cinco planilhas: mês a mês (o período e a comparação), categorias,
 * itens, lojas e os preços fora do padrão do período.
 */
export async function exportarVisaoGeral(
  dados: VisaoGeralResposta,
  resumo: ResumoDaVisao,
  lojas: DesempenhoDaUnidade[],
  rotuloComparacao: string,
  consulta: Consulta
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const contexto = [
    consulta.rotuloOperacoes,
    'pelo melhor preço = menor preço pago na rede pelo mesmo produto no mês × quantidade',
  ].join(' · ')
  const pct = '0.00%'

  const meses = wb.addWorksheet('Mês a mês')
  topo(
    meses,
    `${NOME_MODULO} · Visão geral · ${formatPeriodo(consulta.de, consulta.ate)}`,
    contexto
  )
  cabecalho(meses, LINHA_CABECALHO, [
    { titulo: 'Mês', largura: 10 },
    { titulo: 'Pago', largura: 18, direita: true },
    { titulo: 'Pelo melhor preço', largura: 18, direita: true },
    { titulo: 'Gasto a mais', largura: 18, direita: true },
    { titulo: 'Acima do melhor preço', largura: 14, direita: true },
    { titulo: 'Faturamento', largura: 18, direita: true },
    { titulo: 'Gasto a mais ÷ faturamento', largura: 16, direita: true },
    { titulo: `Mês ${rotuloComparacao}`, largura: 12 },
    { titulo: `Acima do melhor preço ${rotuloComparacao}`, largura: 16, direita: true },
  ])
  let n = LINHA_CABECALHO + 1
  resumo.meses.forEach((m, k) => {
    const t = resumo.porMes[k]
    const c = resumo.porMesComparacao[k]
    const linha = meses.getRow(n++)
    linha.values = [
      formatMes(m),
      t.pago,
      t.pelo,
      t.aMais,
      acimaDoMelhor(t),
      t.faturamento || null,
      aMaisSobreFaturamento(t),
      resumo.mesesComparacao[k] ? formatMes(resumo.mesesComparacao[k]) : null,
      c ? acimaDoMelhor(c) : null,
    ]
    for (const col of [2, 3, 4, 6]) linha.getCell(col).numFmt = FORMATO_MOEDA_EXCEL
    for (const col of [5, 7, 9]) linha.getCell(col).numFmt = pct
  })
  meses.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]

  const partes = (nome: string, lista: VisaoGeralResposta['itens'], comItem: boolean) => {
    const ws = wb.addWorksheet(nome)
    topo(ws, `${NOME_MODULO} · ${nome} · ${formatPeriodo(consulta.de, consulta.ate)}`, contexto)
    const cols = [
      { titulo: comItem ? 'Item' : 'Categoria', largura: 42 },
      ...(comItem
        ? [
            { titulo: 'Categoria', largura: 24 },
            { titulo: 'Unidade', largura: 9 },
          ]
        : []),
      { titulo: 'Pago', largura: 18, direita: true },
      { titulo: 'Pelo melhor preço', largura: 18, direita: true },
      { titulo: 'Gasto a mais', largura: 18, direita: true },
      { titulo: 'Acima do melhor preço', largura: 14, direita: true },
      { titulo: 'Preços fora do padrão', largura: 14, direita: true },
    ]
    cabecalho(ws, LINHA_CABECALHO, cols)
    let k = LINHA_CABECALHO + 1
    for (const p of lista) {
      const linha = ws.getRow(k++)
      const base = comItem ? [p.nome, p.categoria, formatUnidade(p.medida) || null] : [p.nome]
      linha.values = [
        ...base,
        p.pago,
        p.pelo,
        p.pago - p.pelo,
        p.pelo > 0 ? p.pago / p.pelo - 1 : null,
        p.foraDoPadrao || null,
      ]
      const d = base.length
      for (const col of [d + 1, d + 2, d + 3]) linha.getCell(col).numFmt = FORMATO_MOEDA_EXCEL
      linha.getCell(d + 4).numFmt = pct
    }
    ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
    ws.autoFilter = {
      from: { row: LINHA_CABECALHO, column: 1 },
      to: { row: Math.max(k - 1, LINHA_CABECALHO + 1), column: cols.length },
    }
  }
  partes('Categorias', dados.categorias, false)
  partes('Itens', dados.itens, true)

  const wl = wb.addWorksheet('Lojas')
  topo(wl, `${NOME_MODULO} · Lojas · ${formatPeriodo(consulta.de, consulta.ate)}`, contexto)
  cabecalho(wl, LINHA_CABECALHO, [
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Região', largura: 10 },
    { titulo: 'Pago', largura: 18, direita: true },
    { titulo: 'Gasto a mais', largura: 18, direita: true },
    { titulo: 'Acima do melhor preço', largura: 14, direita: true },
    { titulo: 'Faturamento', largura: 18, direita: true },
    { titulo: 'Gasto a mais ÷ faturamento', largura: 16, direita: true },
  ])
  n = LINHA_CABECALHO + 1
  for (const l of lojas) {
    const linha = wl.getRow(n++)
    linha.values = [
      l.nome,
      l.regiao || null,
      l.totais.pago,
      l.totais.aMais,
      acimaDoMelhor(l.totais),
      l.totais.faturamento || null,
      aMaisSobreFaturamento(l.totais),
    ]
    for (const col of [3, 4, 6]) linha.getCell(col).numFmt = FORMATO_MOEDA_EXCEL
    for (const col of [5, 7]) linha.getCell(col).numFmt = pct
  }
  wl.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  wl.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 7 },
  }

  const wf = wb.addWorksheet('Preços fora do padrão')
  topo(
    wf,
    `${NOME_MODULO} · Preços fora do padrão · ${formatPeriodo(consulta.de, consulta.ate)}`,
    `${consulta.rotuloOperacoes} · preço abaixo de 40% da mediana do item no mês, na rede · entram na conta como foram lançados`
  )
  cabecalho(wf, LINHA_CABECALHO, [
    { titulo: 'Mês', largura: 10 },
    { titulo: 'Loja', largura: 30 },
    { titulo: 'Item', largura: 42 },
    { titulo: 'Unidade', largura: 9 },
    { titulo: 'Preço lançado', largura: 15, direita: true },
    { titulo: 'Mediana da rede', largura: 15, direita: true },
    { titulo: 'Quantidade', largura: 12, direita: true },
  ])
  n = LINHA_CABECALHO + 1
  for (const f of dados.foraDoPadrao) {
    const linha = wf.getRow(n++)
    linha.values = [
      formatMes(f.mes),
      f.loja,
      f.item,
      formatUnidade(f.medida) || null,
      f.preco,
      f.mediana,
      f.quantidade,
    ]
    linha.getCell(5).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(6).numFmt = FORMATO_MOEDA_EXCEL
    linha.getCell(7).numFmt = '#,##0.####'
  }
  wf.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO }]
  wf.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: 7 },
  }

  await baixar(wb, 'Visão geral', consulta)
}

/** Uma coluna da planilha de um cartão do painel. */
export interface ColunaDoExcel<T> {
  titulo: string
  largura: number
  formato?: 'moeda' | 'pct' | 'numero'
  valor: (linha: T) => string | number | null
}

/**
 * Excel da tabela de um cartão do painel em tela cheia (§22.1): uma planilha com as linhas que a
 * tabela mostra (com a busca e os filtros), nas colunas dadas.
 */
export async function exportarTabelaDoCartao<T>(
  nome: string,
  contexto: string,
  colunas: ColunaDoExcel<T>[],
  linhas: T[],
  consulta: Consulta
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet(nome.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))
  topo(
    ws,
    `${NOME_MODULO} · ${nome} · ${formatPeriodo(consulta.de, consulta.ate)}`,
    [consulta.rotuloOperacoes, contexto].filter(Boolean).join(' · ')
  )
  cabecalho(
    ws,
    LINHA_CABECALHO,
    colunas.map((c) => ({ titulo: c.titulo, largura: c.largura, direita: c.formato !== undefined }))
  )
  const formato = { moeda: FORMATO_MOEDA_EXCEL, pct: '0.00%', numero: '#,##0.####' }
  let n = LINHA_CABECALHO + 1
  for (const l of linhas) {
    const linha = ws.getRow(n++)
    linha.values = colunas.map((c) => c.valor(l))
    colunas.forEach((c, k) => {
      if (c.formato) linha.getCell(k + 1).numFmt = formato[c.formato]
    })
  }
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: 1 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: Math.max(n - 1, LINHA_CABECALHO + 1), column: colunas.length },
  }
  await baixar(wb, nome, consulta)
}
