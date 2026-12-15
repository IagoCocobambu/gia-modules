import { nomeArquivoExport } from '@gia-cb/ui'
import type { Workbook } from 'exceljs'
import type { Coluna, Formato } from './components/TabelaPorConta'
import { NOME_MODULO } from './helpers'
import { svgParaPng } from './imagem-do-grafico'

// O Excel de cada aba (padrão 20: a `.ler` libera). Uma linha por item (ou por linha do BD),
// com a conta em coluna — para filtrar e somar no Excel —, e as colunas da tela com o nome por
// extenso (com o mês ou a loja do grupo). Número de verdade em cada célula: o % em fração com o
// formato de %, o R$ com o de moeda. O `exceljs` entra por `import()` dinâmico, fora do bundle
// inicial. Cabeçalho no azul de acento do padrão 17.

const BRANCO = { argb: 'FFFFFFFF' }
const AZUL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3783FF' } } as const
/** Linhas fixas no alto: 1 título, 2 contexto, 3 vazia, 4 cabeçalho. */
const LINHA_CABECALHO = 4

/** Os formatos da tela e os que só o Excel dos cartões usa; `pp` recebe a diferença em fração. */
export type FormatoExcel = Formato | 'inteiro' | 'pp' | 'vezes'

const FORMATO_EXCEL: Record<FormatoExcel, string | undefined> = {
  kg: '#,##0.00',
  qtd: '#,##0.00',
  pct: '0.00%',
  moeda: '"R$" #,##0.00',
  texto: undefined,
  inteiro: '#,##0',
  pp: '0.00" p.p."',
  vezes: '0.0"×"',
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

type Celula = string | number | null

/** Uma planilha pronta: as colunas e as linhas na mesma ordem. */
export interface Folha {
  /** O nome da planilha dentro do arquivo. */
  nome: string
  colunas: { titulo: string; formato: FormatoExcel; largura?: number }[]
  linhas: Celula[][]
  /** Colunas presas à esquerda. */
  fixas?: number
  /** Frases embaixo da tabela: a régua, o que ficou de fora. */
  notas?: string[]
}

// O nome da planilha tem limite de 31 caracteres e não aceita alguns símbolos.
const nomeDaFolha = (nome: string) => nome.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)
const CINZA = { argb: 'FF6B7280' }

function escreverFolha(wb: Workbook, titulo: string, contexto: string, f: Folha) {
  const ws = wb.addWorksheet(nomeDaFolha(f.nome))
  ws.getCell(1, 1).value = `${NOME_MODULO} · ${titulo}`
  ws.getCell(1, 1).font = { bold: true, size: 14 }
  ws.getCell(2, 1).value =
    `${contexto} · ${f.linhas.length.toLocaleString('pt-BR')} ${f.linhas.length === 1 ? 'linha' : 'linhas'} · gerado em ${agoraSp()}`
  ws.getCell(2, 1).font = { color: CINZA }

  f.colunas.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.largura ?? (c.formato === 'texto' ? 24 : 16)
    const cel = ws.getCell(LINHA_CABECALHO, i + 1)
    cel.value = c.titulo
    cel.font = { bold: true, color: BRANCO }
    cel.fill = AZUL
    cel.alignment = { wrapText: true, vertical: 'middle', horizontal: 'left' }
  })
  ws.getRow(LINHA_CABECALHO).height = 32

  f.linhas.forEach((l, k) => {
    f.colunas.forEach((c, i) => {
      const cel = ws.getCell(LINHA_CABECALHO + 1 + k, i + 1)
      const v = l[i] ?? null
      // 0,031 de diferença são 3,10 p.p.: o formato do Excel não multiplica.
      cel.value = c.formato === 'pp' && typeof v === 'number' ? v * 100 : v
      const fmt = FORMATO_EXCEL[c.formato]
      if (fmt) cel.numFmt = fmt
    })
  })
  ws.views = [{ state: 'frozen', ySplit: LINHA_CABECALHO, xSplit: f.fixas ?? 0 }]
  ws.autoFilter = {
    from: { row: LINHA_CABECALHO, column: 1 },
    to: { row: LINHA_CABECALHO + f.linhas.length, column: f.colunas.length },
  }
  ;(f.notas ?? []).forEach((nota, k) => {
    const cel = ws.getCell(LINHA_CABECALHO + f.linhas.length + 2 + k, 1)
    cel.value = nota
    cel.font = { color: CINZA, italic: true }
  })
}

/** Baixa as planilhas num .xlsx; com `grafico`, a imagem do desenho vai na última, Gráfico. */
export async function exportarFolhas(opcoes: {
  /** O nome no arquivo e no título de cada planilha. */
  titulo: string
  /** A 2ª linha (plano, período, lojas). */
  contexto: string
  /** O período no nome do arquivo (`2026`); sem ele, todos os anos. */
  periodo?: string
  folhas: Folha[]
  grafico?: SVGSVGElement | null
}): Promise<void> {
  const { titulo, contexto, periodo, folhas, grafico } = opcoes
  const [{ Workbook }, imagem] = await Promise.all([
    import('exceljs'),
    // Imagem que falha não derruba o Excel: os números continuam valendo.
    grafico ? svgParaPng(grafico).catch(() => null) : null,
  ])
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  for (const f of folhas) escreverFolha(wb, titulo, contexto, f)

  if (imagem) {
    const ws = wb.addWorksheet('Gráfico')
    ws.getCell(1, 1).value = `${NOME_MODULO} · ${titulo}`
    ws.getCell(1, 1).font = { bold: true, size: 14 }
    ws.getCell(2, 1).value = `${contexto} · imagem do gráfico como estava na tela`
    ws.getCell(2, 1).font = { color: CINZA }
    const escala = Math.min(1, 960 / imagem.largura)
    ws.addImage(wb.addImage({ base64: imagem.base64, extension: 'png' }), {
      tl: { col: 0, row: 3 },
      ext: { width: imagem.largura * escala, height: imagem.altura * escala },
    })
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
    detalhe: titulo,
    periodo,
    extensao: 'xlsx',
  })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** As colunas da tela como planilha: `fixas` (ex.: Conta, Item) e depois as `colunas`. */
export function folhaDe<T>(
  nome: string,
  fixas: ColunaFixa<T>[],
  colunas: Coluna<T>[],
  linhas: readonly T[]
): Folha {
  return {
    nome,
    fixas: fixas.length,
    colunas: [
      ...fixas.map((f) => ({ titulo: f.titulo, formato: 'texto' as const, largura: f.largura })),
      ...colunas.map((c) => ({
        titulo:
          c.grupo && !c.nome.startsWith(c.grupo.titulo) ? `${c.grupo.titulo} · ${c.nome}` : c.nome,
        formato: c.formato,
      })),
    ],
    linhas: linhas.map((l) => [...fixas.map((f) => f.valor(l)), ...colunas.map((c) => c.item(l))]),
  }
}

/** Baixa a tabela de uma aba em .xlsx, numa planilha só. */
export async function exportarAba<T>(opcoes: {
  aba: string
  contexto: string
  periodo?: string
  fixas: ColunaFixa<T>[]
  colunas: Coluna<T>[]
  linhas: T[]
}): Promise<void> {
  const { aba, contexto, periodo, fixas, colunas, linhas } = opcoes
  await exportarFolhas({
    titulo: aba,
    contexto,
    periodo,
    folhas: [folhaDe(aba, fixas, colunas, linhas)],
  })
}
