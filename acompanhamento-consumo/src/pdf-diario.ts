// PDF do diário do mês (padrão 17 do ../AGENTS.md): A4 paisagem, margem 12,7 mm, cabeçalho
// com título no acento e linha de acento, faixas de seção, tabelas desenhadas à mão (o
// jspdf-autotable não está no módulo) com cabeçalho repetido em toda página, linha de
// continuação nas páginas seguintes e rodapé "GIA · Acompanhamento de Consumo · <Loja> ·
// <mês>" com "Página X de Y". jsPDF por `import()` dinâmico; baixa direto, com o nome do
// `nomeArquivoExport`. O PDF é sempre claro (vai para impressão).
//
// As colunas são as da tabela da tela, em até três seções para caberem na largura: o dia
// (utilidades), os relógios de água e gás e os medidores internos de energia. Coluna sem
// nenhum dado no mês sai. Leva as linhas que a tabela mostra (com os filtros de coluna).

import { nomeArquivoExport } from '@gia-cb/ui'
import type { jsPDF } from 'jspdf'
import {
  fmtData,
  fmtMes,
  fmtNum,
  NOME_MODULO,
  ROTULO_UTILIDADE,
  UNIDADE,
  UTILIDADES,
} from './helpers'
import {
  diaDaSemana,
  textoDaCelula,
  totaisDoMes,
  type ColunaDiario,
  type LinhaDiario,
} from './colunas-diario'

type Rgb = [number, number, number]
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb

const COR = {
  acento: hex('#3783ff'),
  faixa: hex('#dbe8ff'),
  texto: hex('#1f2937'),
  rotulo: hex('#374151'),
  secundario: hex('#6b7280'),
  linha: hex('#d1d6db'),
  zebra: hex('#f5f7fa'),
  branco: hex('#ffffff'),
  destrutivo: hex('#e62b34'),
}

/** pt → mm. */
const PT = 25.4 / 72
const MARGEM = 12.7
const RODAPE = 6
const RESPIRO_SECAO = 5
const FAIXA_ALTURA = 7
const ALTURA_GRUPO = 5.5
const ALTURA_SUB = 8
const ALTURA_LINHA = 5.5
const PADDING = 1.5
/** Colunas de valor por tabela (mais que isso não cabe legível em paisagem). */
const MAX_VALORES = 14

function limpo(t: string): string {
  return t.replace(/[\u00a0\u202f]/g, ' ').replace(/−/g, '-')
}

function caber(doc: jsPDF, texto: string, largura: number): string {
  let t = limpo(texto)
  if (doc.getTextWidth(t) <= largura) return t
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > largura) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

interface Contexto {
  nomeLoja: string
  mes: string
}

function agoraSP(): string {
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

function largura(doc: jsPDF) {
  return doc.internal.pageSize.getWidth() - 2 * MARGEM
}

function fimUtil(doc: jsPDF) {
  return doc.internal.pageSize.getHeight() - MARGEM - 2
}

function cabecalho(doc: jsPDF, ctx: Contexto, dias: number): number {
  const w = largura(doc)
  let y = MARGEM + 5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(...COR.acento)
  doc.text(NOME_MODULO, MARGEM, y)
  doc.setFontSize(12)
  doc.setTextColor(...COR.texto)
  doc.text(fmtMes(ctx.mes), MARGEM + w, y, { align: 'right' })

  y += 5.5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...COR.secundario)
  doc.text('Diário do mês · leituras, consumo em 24 h e evolução', MARGEM, y)

  y += 5.5
  doc.setFontSize(9)
  const contexto = [
    ctx.nomeLoja,
    fmtMes(ctx.mes),
    `${dias} ${dias === 1 ? 'dia lançado' : 'dias lançados'}`,
    `Gerado em ${agoraSP()}`,
  ].join(' · ')
  const linhas = doc.splitTextToSize(limpo(contexto), w) as string[]
  doc.text(linhas, MARGEM, y, { lineHeightFactor: 1.3 })
  y += (linhas.length - 1) * 9 * 1.3 * PT + 3
  doc.setDrawColor(...COR.acento)
  doc.setLineWidth(1.2 * PT)
  doc.line(MARGEM, y, MARGEM + w, y)
  return y
}

function continuacao(doc: jsPDF, ctx: Contexto): number {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...COR.secundario)
  doc.text(
    caber(doc, `Diário de ${fmtMes(ctx.mes)} - ${ctx.nomeLoja} (continuação)`, largura(doc)),
    MARGEM,
    MARGEM + 2
  )
  return MARGEM + 4
}

function faixa(doc: jsPDF, y: number, titulo: string): number {
  const yF = y + RESPIRO_SECAO
  doc.setFillColor(...COR.faixa)
  doc.rect(MARGEM, yF, largura(doc), FAIXA_ALTURA, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...COR.acento)
  doc.text(
    caber(doc, titulo.toLocaleUpperCase('pt-BR'), largura(doc) - 4),
    MARGEM + 2,
    yF + FAIXA_ALTURA / 2,
    { baseline: 'middle' }
  )
  return yF + FAIXA_ALTURA + 2
}

/** Resumo do mês: o total de cada utilidade (soma dos consumos — R5), em duas colunas. */
function resumo(doc: jsPDF, y: number, linhas: LinhaDiario[]): number {
  const totais = totaisDoMes(linhas)
  const w = largura(doc) / 2
  let yy = y + 4
  UTILIDADES.forEach((u, i) => {
    const x = MARGEM + (i % 2) * w
    if (i % 2 === 0 && i > 0) yy += 5.5
    const rotulo = `${ROTULO_UTILIDADE[u]} no mês:`
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...COR.rotulo)
    doc.text(rotulo, x, yy)
    const xv = x + doc.getTextWidth(rotulo) + 1.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...COR.texto)
    const v = totais[u]
    doc.text(limpo(v === null ? '—' : `${fmtNum(v)} ${UNIDADE[u]}`), xv, yy)
  })
  yy += 4
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...COR.secundario)
  doc.text(
    'Soma dos consumos em 24 h dos dias abaixo. Dia sem leitura do dia anterior fica sem consumo (—), e não zero.',
    MARGEM,
    yy
  )
  return yy + 1
}

interface Tabela {
  titulo: string
  colunas: ColunaDiario[]
}

/** Largura de cada coluna: identificação fixa, os valores dividem o resto por igual. */
function larguras(doc: jsPDF, cols: ColunaDiario[]): number[] {
  const fixa: Record<string, number> = { data: 19, hora: 11, responsavel: 28 }
  const usada = cols.reduce((s, c) => s + (fixa[c.id] ?? 0), 0)
  const resto = cols.filter((c) => fixa[c.id] === undefined).length
  const cada = resto > 0 ? (largura(doc) - usada) / resto : 0
  return cols.map((c) => fixa[c.id] ?? cada)
}

function cabecalhoDaTabela(doc: jsPDF, y: number, cols: ColunaDiario[], ws: number[]): number {
  // Linha dos grupos (utilidade, relógio, medidor) e a das colunas: acento, texto branco.
  doc.setFillColor(...COR.acento)
  doc.rect(MARGEM, y, largura(doc), ALTURA_GRUPO + ALTURA_SUB, 'F')
  doc.setDrawColor(...COR.branco)
  doc.setLineWidth(0.3 * PT)
  doc.setTextColor(...COR.branco)
  doc.setFont('helvetica', 'bold')
  let x = MARGEM
  let k = 0
  while (k < cols.length) {
    let fim = k
    while (fim + 1 < cols.length && cols[fim + 1].grupo === cols[k].grupo) fim++
    const wg = ws.slice(k, fim + 1).reduce((s, v) => s + v, 0)
    if (cols[k].grupo) {
      doc.setFontSize(7.5)
      doc.text(caber(doc, cols[k].grupo, wg - 2 * PADDING), x + PADDING, y + ALTURA_GRUPO / 2, {
        baseline: 'middle',
      })
      doc.line(x, y + ALTURA_GRUPO, x + wg, y + ALTURA_GRUPO)
    }
    if (k > 0) doc.line(x, y, x, y + ALTURA_GRUPO + ALTURA_SUB)
    x += wg
    k = fim + 1
  }
  x = MARGEM
  doc.setFontSize(6.5)
  cols.forEach((c, i) => {
    const partes = (doc.splitTextToSize(limpo(c.rotulo), ws[i] - 2 * PADDING) as string[]).slice(
      0,
      2
    )
    doc.text(partes, x + PADDING, y + ALTURA_GRUPO + 3, { lineHeightFactor: 1.15 })
    if (i > 0 && cols[i - 1].grupo === c.grupo && c.grupo)
      doc.line(x, y + ALTURA_GRUPO, x, y + ALTURA_GRUPO + ALTURA_SUB)
    x += ws[i]
  })
  return y + ALTURA_GRUPO + ALTURA_SUB
}

function textoDoPdf(c: ColunaDiario, l: LinhaDiario): string {
  if (c.id === 'data') return `${fmtData(l.data).slice(0, 5)} ${diaDaSemana(l.data)}`
  return textoDaCelula(c, l)
}

/** Uma tabela inteira, com quebra de página e cabeçalho repetido. Devolve o y final. */
function tabela(doc: jsPDF, y: number, t: Tabela, linhas: LinhaDiario[], ctx: Contexto): number {
  const ws = larguras(doc, t.colunas)
  // A faixa, o cabeçalho e a 1ª linha andam juntos (título nunca sozinho no pé da página).
  if (
    y + RESPIRO_SECAO + FAIXA_ALTURA + 2 + ALTURA_GRUPO + ALTURA_SUB + ALTURA_LINHA >
    fimUtil(doc)
  ) {
    doc.addPage()
    y = continuacao(doc, ctx)
  }
  y = faixa(doc, y, t.titulo)
  y = cabecalhoDaTabela(doc, y, t.colunas, ws)
  linhas.forEach((l, i) => {
    if (y + ALTURA_LINHA > fimUtil(doc)) {
      doc.addPage()
      y = continuacao(doc, ctx) + 1
      y = cabecalhoDaTabela(doc, y, t.colunas, ws)
    }
    if (i % 2 === 1) {
      doc.setFillColor(...COR.zebra)
      doc.rect(MARGEM, y, largura(doc), ALTURA_LINHA, 'F')
    }
    doc.setDrawColor(...COR.linha)
    doc.setLineWidth(0.2 * PT)
    doc.line(MARGEM, y + ALTURA_LINHA, MARGEM + largura(doc), y + ALTURA_LINHA)
    let x = MARGEM
    t.colunas.forEach((c, j) => {
      const v = c.valor(l)
      const negativo = c.parte === 'consumo' && typeof v === 'number' && v < 0
      doc.setFont('helvetica', c.id === 'data' ? 'bold' : 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...(negativo ? COR.destrutivo : c.id === 'data' ? COR.rotulo : COR.texto))
      doc.text(caber(doc, textoDoPdf(c, l), ws[j] - 2 * PADDING), x + PADDING, y + 3.7)
      if (j > 0) doc.line(x, y, x, y + ALTURA_LINHA)
      x += ws[j]
    })
    y += ALTURA_LINHA
  })
  return y
}

function rodapes(doc: jsPDF, ctx: Contexto) {
  const paginas = doc.getNumberOfPages()
  const w = doc.internal.pageSize.getWidth()
  const y = doc.internal.pageSize.getHeight() - RODAPE
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...COR.secundario)
    const pagina = `Página ${p} de ${paginas}`
    doc.text(pagina, w - MARGEM, y, { align: 'right' })
    doc.text(
      caber(
        doc,
        `GIA · ${NOME_MODULO} · ${ctx.nomeLoja} · ${fmtMes(ctx.mes)}`,
        w - 2 * MARGEM - doc.getTextWidth(pagina) - 5
      ),
      MARGEM,
      y
    )
  }
}

/** As tabelas do PDF: o dia (utilidades), os relógios e os medidores, em pedaços que cabem. */
function tabelasDoPdf(colunas: ColunaDiario[], linhas: LinhaDiario[]): Tabela[] {
  const comDado = (c: ColunaDiario) => linhas.some((l) => c.valor(l) !== null)
  const ident = colunas.filter((c) => ['data', 'hora', 'responsavel'].includes(c.id))
  const data = colunas.filter((c) => c.id === 'data')
  const dia = colunas.filter((c) => c.utilidade && !c.extra && comDado(c))
  // Relógios e medidores: leitura e consumo (a evolução do relógio fica na tela e no Excel).
  const relogios = colunas.filter(
    (c) =>
      (c.extra === 'relogio-agua' || c.extra === 'relogio-gas') &&
      c.parte !== 'evolucao' &&
      comDado(c)
  )
  const medidores = colunas.filter((c) => c.extra === 'medidor' && comDado(c))
  const out: Tabela[] = [{ titulo: '1 — Leituras e consumo do dia', colunas: [...ident, ...dia] }]
  const pedacos = (cols: ColunaDiario[], titulo: string) => {
    for (let i = 0; i < cols.length; i += MAX_VALORES) {
      const parte = cols.slice(i, i + MAX_VALORES)
      const n = Math.ceil(cols.length / MAX_VALORES)
      out.push({
        titulo: n > 1 ? `${titulo} (${i / MAX_VALORES + 1} de ${n})` : titulo,
        colunas: [...data, ...parte],
      })
    }
  }
  let secao = 2
  if (relogios.length > 0) pedacos(relogios, `${secao++} — Relógios de água e gás de cozinha`)
  if (medidores.length > 0)
    pedacos(medidores, `${secao} — Medidores internos de energia (fora do total)`)
  return out
}

/** Gera e baixa o PDF do diário do mês. */
export async function exportarPdfDiario(
  linhas: LinhaDiario[],
  colunas: ColunaDiario[],
  nomeLoja: string,
  mes: string
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const ctx: Contexto = { nomeLoja, mes }
  doc.setProperties({
    title: `${NOME_MODULO} · Diário · ${nomeLoja} · ${fmtMes(mes)}`,
    creator: NOME_MODULO,
  })

  let y = cabecalho(doc, ctx, linhas.length)
  y = faixa(doc, y, 'Resumo do mês')
  y = resumo(doc, y, linhas)
  for (const t of tabelasDoPdf(colunas, linhas)) y = tabela(doc, y, t, linhas, ctx)
  rodapes(doc, ctx)

  doc.save(
    nomeArquivoExport({
      modulo: NOME_MODULO,
      detalhe: `${nomeLoja} - Diário`,
      periodo: mes,
      extensao: 'pdf',
    })
  )
}
