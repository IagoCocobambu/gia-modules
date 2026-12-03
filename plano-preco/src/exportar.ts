import { nomeArquivoExport } from '@gia-cb/ui'
import {
  FORMATO_MOEDA_EXCEL,
  formatMes,
  formatPeriodo,
  formatUnidade,
  NOME_MODULO,
} from './helpers'
import type { Consulta, VisaoGeralResposta } from './types'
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
  formato?: 'moeda' | 'pct' | 'variacao' | 'numero'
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
  const formato = {
    moeda: FORMATO_MOEDA_EXCEL,
    pct: '0.00%',
    variacao: '+0.00%;-0.00%;0.00%',
    numero: '#,##0.####',
  }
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
