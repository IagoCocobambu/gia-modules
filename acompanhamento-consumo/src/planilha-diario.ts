// Planilhas da aba Diário:
// - LEITURA da planilha de importação (R23), no formato do sistema anterior: 1ª aba; ano na
//   célula A3 (usado nas datas `dd/mmm` sem ano); cabeçalhos nas linhas 5 a 7 (a linha com
//   "DATA" na coluna A); lançamentos a partir da linha 8; três colunas por utilidade
//   (leitura, consumo em 24 h, evolução — a loja preenche a leitura, ou o consumo quando a
//   utilidade está no modo consumo); "n/a" e vazio = sem dado; hora padrão 09:00; data
//   repetida: vale a última linha. A ordem dos grupos segue o modelo: energia, gás de
//   cozinha (e os 2 relógios, se ligados), gás do ar, água (ou os 5 relógios), hora,
//   responsável e uma coluna por medidor interno ativo. Planilhas antigas, sem a coluna
//   "ÚLT. DIA / MÊS", também são aceitas (App.tsx do sistema anterior, 2071–2332 e 6199–6480).
// - MODELO para preencher, no mesmo formato, com os dias do mês.
// - EXPORTAR o diário do mês (Excel tipado, padrão 20).
//
// O .xlsx é lido no navegador pelo exceljs (import dinâmico). O exceljs não lê o .xls
// (Excel 97–2003): a tela pede para salvar como .xlsx ou .csv.

import { nomeArquivoExport } from '@gia-cb/ui'
import type { ColunaParaImport } from '@gia-cb/ui'
import type { Workbook, Worksheet } from 'exceljs'
import { diasNoMes, fmtData, fmtMes, hojeSP, NOME_MODULO, UNIDADE, type Utilidade } from './helpers'
import { diaDaSemana, textoDaCelula, type ColunaDiario, type LinhaDiario } from './colunas-diario'
import { lerNumero } from './lancamento-diario'
import type { Configuracoes, EntradaDia, MedidorEnergia, PorUtilidade } from './types'

/** Erro de leitura com mensagem para a pessoa (vai num toast/aviso, não na MensagemErro). */
export class ErroDePlanilha extends Error {}

const MESES_ABREV = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]
const MES_POR_ABREV: Record<string, number> = Object.fromEntries(
  MESES_ABREV.map((m, i) => [m, i + 1])
)
const pad = (n: number) => String(n).padStart(2, '0')

/** Hora padrão quando a planilha não traz (como no sistema anterior). */
export const HORA_PADRAO = '09:00'

// ── Leitura do arquivo ─────────────────────────────────────────────────────

type Celula = string | number | boolean | Date | null

function valorDaCelula(v: unknown): Celula {
  if (v === null || v === undefined) return null
  if (v instanceof Date || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean')
    return v
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    if ('result' in o) return valorDaCelula(o.result)
    if (Array.isArray(o.richText))
      return (o.richText as { text?: string }[]).map((t) => t.text ?? '').join('')
    if (typeof o.text === 'string') return o.text
  }
  return null
}

/** Separador do CSV: o mais frequente nas primeiras linhas (fora de aspas). */
function separadorDoCsv(texto: string): string {
  const amostra = texto
    .split(/\r?\n/)
    .slice(0, 10)
    .join('\n')
    .replace(/"[^"]*"/g, '')
  const conta = (c: string) => amostra.split(c).length - 1
  return [';', '\t', ','].sort((a, b) => conta(b) - conta(a))[0]
}

function lerCsv(texto: string): Celula[][] {
  const sep = separadorDoCsv(texto)
  const linhas: Celula[][] = []
  let linha: Celula[] = []
  let campo = ''
  let aspas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"'
        i++
      } else if (c === '"') aspas = false
      else campo += c
    } else if (c === '"') aspas = true
    else if (c === sep) {
      linha.push(campo)
      campo = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      linha.push(campo)
      linhas.push(linha)
      linha = []
      campo = ''
    } else campo += c
  }
  if (campo !== '' || linha.length > 0) {
    linha.push(campo)
    linhas.push(linha)
  }
  return linhas
}

/** As células da 1ª aba do arquivo (.xlsx ou .csv). */
export async function lerArquivo(arquivo: File): Promise<Celula[][]> {
  const nome = arquivo.name.toLowerCase()
  if (nome.endsWith('.csv')) {
    const texto = (await arquivo.text()).replace(/^\uFEFF/, '')
    return lerCsv(texto)
  }
  if (nome.endsWith('.xls'))
    throw new ErroDePlanilha(
      'Arquivos .xls (Excel 97–2003) não são lidos aqui. Abra a planilha no Excel e salve como .xlsx (Pasta de Trabalho do Excel) ou como .csv, e importe de novo.'
    )
  if (!nome.endsWith('.xlsx')) throw new ErroDePlanilha('Escolha uma planilha .xlsx, .xls ou .csv.')
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  try {
    await wb.xlsx.load(
      (await arquivo.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]
    )
  } catch {
    throw new ErroDePlanilha(
      'Não foi possível abrir a planilha. Confira se o arquivo é um .xlsx válido (não protegido por senha) e tente de novo.'
    )
  }
  const ws = wb.worksheets[0]
  if (!ws) throw new ErroDePlanilha('A planilha não tem nenhuma aba.')
  const out: Celula[][] = []
  ws.eachRow({ includeEmpty: true }, (row, n) => {
    const valores = (row.values as unknown[]).slice(1)
    out[n - 1] = Array.from(valores, valorDaCelula)
  })
  for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = []
  return out
}

// ── Interpretação no formato do modelo ─────────────────────────────────────

const textoDe = (v: Celula) =>
  v === null
    ? ''
    : String(v instanceof Date ? '' : v)
        .replace(/\u00a0/g, ' ')
        .trim()

function dataReal(a: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(a, m - 1, d))
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

interface PartesDaData {
  a: number
  m: number
  d: number
  /** O ano veio na própria célula (senão, foi o da planilha — A3). */
  anoNaCelula: boolean
}

function partesDaData(v: Celula, ano: number): PartesDaData | null {
  if (v instanceof Date) {
    const a = v.getUTCFullYear()
    if (a < 2000 || a > 2100) return null
    return { a, m: v.getUTCMonth() + 1, d: v.getUTCDate(), anoNaCelula: true }
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    // Serial do Excel (base 1899-12-30).
    const dt = new Date(Math.round((Math.floor(v) - 25569) * 86400000))
    const a = dt.getUTCFullYear()
    if (Number.isNaN(dt.getTime()) || a < 2000 || a > 2100) return null
    return { a, m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), anoNaCelula: true }
  }
  const s = textoDe(v)
    .replace(/\s*\/\s*/g, '/')
    .toLowerCase()
  if (!s) return null
  let r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
  if (r) return { a: +r[3], m: +r[2], d: +r[1], anoNaCelula: true }
  r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (r) return { a: +r[1], m: +r[2], d: +r[3], anoNaCelula: true }
  r = /^(\d{1,2})[/-]([a-zç]{3})\.?(?:[/-](\d{2,4}))?$/.exec(s)
  if (r && MES_POR_ABREV[r[2]]) {
    const a = r[3] ? (r[3].length === 2 ? 2000 + Number(r[3]) : Number(r[3])) : ano
    return { a, m: MES_POR_ABREV[r[2]], d: +r[1], anoNaCelula: !!r[3] }
  }
  return null
}

function horaDe(v: Celula): string {
  if (v instanceof Date) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const s = Math.round(v * 86400)
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}`
  }
  const m = /^(\d{1,2}):(\d{2})/.exec(textoDe(v))
  return m ? `${pad(Number(m[1]))}:${m[2]}` : HORA_PADRAO
}

/** Número da célula para a matriz da prévia: `''` vazio; texto que não é número vai como veio. */
function numeroDe(v: Celula): string {
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : ''
  if (v === null || v instanceof Date || typeof v === 'boolean') return ''
  const n = lerNumero(v)
  if (n === null) return ''
  return n === undefined ? v.trim() : String(n)
}

interface Layout {
  ultDia: boolean
}

function linhaDoCabecalho(celulas: Celula[][]): number {
  for (let i = 0; i < Math.min(celulas.length, 40); i++)
    if (textoDe(celulas[i]?.[0] ?? null).toUpperCase() === 'DATA') return i
  return -1
}

function layoutDe(celulas: Celula[][], cab: number): Layout {
  const c1 = cab >= 0 ? textoDe(celulas[cab]?.[1] ?? null) : ''
  if (/ULT|ÚLT/i.test(c1)) return { ultDia: true }
  if (/DIA\s*SEM/i.test(c1)) return { ultDia: false }
  const linha = celulas.find((l, i) => i > cab && textoDe(l?.[0] ?? null) !== '')
  const r1 = textoDe(linha?.[1] ?? null).replace(/\./g, '')
  if (/^(SEG|TER|QUA|QUI|SEX|SÁB|SAB|DOM)$/i.test(r1)) return { ultDia: false }
  return { ultDia: true }
}

/** Uma coluna da prévia de importação. */
interface ColunaDaPlanilha {
  key: string
  label: string
  /** Posição na planilha. */
  pos: number
}

/** As colunas de valor do modelo, na ordem da planilha, conforme a configuração da loja. */
function colunasDeValor(
  config: Configuracoes,
  medidores: MedidorEnergia[],
  inicio: number
): { valores: ColunaDaPlanilha[]; hora: number; responsavel: number } {
  const off = (u: Utilidade) => (config.lancarConsumo[u] ? 1 : 0)
  const modo = (u: Utilidade) =>
    config.lancarConsumo[u] ? `consumo (${UNIDADE[u]})` : `leitura (${UNIDADE[u]})`
  const out: ColunaDaPlanilha[] = []
  let p = inicio
  // Com medidores internos (só chegam aqui com a configuração ligada), o total de energia é a
  // soma deles: o grupo do total fica na planilha, mas não é lido.
  if (medidores.length === 0)
    out.push({ key: 'energia', label: `Energia — ${modo('energia')}`, pos: p + off('energia') })
  p += 3
  if (config.multiGasCozinha) {
    p += 3 // o grupo do total de gás de cozinha: com relógios, o total é a soma deles
    for (let i = 0; i < 2; i++) {
      const nome = config.nomesGasCozinha[i]?.trim() || `Gás de cozinha ${i + 1}`
      out.push({
        key: `gasCozinha${i + 1}`,
        label: `${nome} — ${modo('gasCozinha')}`,
        pos: p + off('gasCozinha'),
      })
      p += 3
    }
  } else {
    out.push({
      key: 'gasCozinha',
      label: `Gás de cozinha — ${modo('gasCozinha')}`,
      pos: p + off('gasCozinha'),
    })
    p += 3
  }
  out.push({ key: 'gasAr', label: `Gás do ar — ${modo('gasAr')}`, pos: p + off('gasAr') })
  p += 3
  if (config.multiAgua) {
    for (let i = 0; i < 5; i++) {
      const nome = config.nomesAgua[i]?.trim() || `Água ${i + 1}`
      out.push({ key: `agua${i + 1}`, label: `${nome} — ${modo('agua')}`, pos: p + off('agua') })
      p += 3
    }
  } else {
    out.push({ key: 'agua', label: `Água — ${modo('agua')}`, pos: p + off('agua') })
    p += 3
  }
  const hora = p
  const responsavel = p + 1
  medidores.forEach((m, i) =>
    out.push({
      key: `medidor${m.id}`,
      label: `Medidor ${m.nome} — ${m.lancarConsumo ? 'consumo' : 'leitura'} (kWh)`,
      pos: responsavel + 1 + i,
    })
  )
  return { valores: out, hora, responsavel }
}

/** Medidores internos que entram na planilha: os ativos, com a configuração ligada. */
export function medidoresDaPlanilha(config: Configuracoes, medidores: MedidorEnergia[]) {
  return config.multiEnergia
    ? medidores.filter((m) => m.ativo).sort((a, b) => a.ordem - b.ordem || a.id - b.id)
    : []
}

export interface LeituraDaPlanilha {
  /** Cabeçalho + linhas, para o `planejarImportacao`. */
  matriz: string[][]
  colunas: ColunaParaImport[]
  /** Ano da célula A3 (`null` se a célula não tem um ano). */
  anoA3: number | null
  /** Ano usado nas datas sem ano. */
  ano: number
  /** Linhas cuja data não trazia o ano (o ano veio da A3 ou do escolhido). */
  linhasSemAno: number
  /** Anos das datas lidas. */
  anos: number[]
  primeira: string | null
  ultima: string | null
  /** Datas que aparecem mais de uma vez (vale a última linha). */
  repetidas: { data: string; vezes: number }[]
  /** Linhas de lançamento lidas (depois de juntar as repetidas). */
  total: number
}

/**
 * Lê as células no formato do modelo. `ano` = o ano confirmado pela pessoa para as datas
 * `dd/mmm` sem ano (S24); `null` = o da célula A3 (ou o ano atual, sem ela).
 */
export function interpretarPlanilha(
  celulas: Celula[][],
  config: Configuracoes,
  medidores: MedidorEnergia[],
  ano: number | null
): LeituraDaPlanilha {
  const a3 = celulas[2]?.[0] ?? null
  const a3n = typeof a3 === 'number' ? Math.floor(a3) : parseInt(textoDe(a3), 10)
  const anoA3 = Number.isFinite(a3n) && a3n >= 2000 && a3n <= 2100 ? a3n : null
  const anoUsado = ano ?? anoA3 ?? Number(hojeSP().slice(0, 4))

  const cab = linhaDoCabecalho(celulas)
  const { ultDia } = layoutDe(celulas, cab)
  const { valores, hora, responsavel } = colunasDeValor(config, medidores, ultDia ? 3 : 2)

  const porData = new Map<string, string[]>()
  const vezes = new Map<string, number>()
  const comErro: string[][] = []
  const anos = new Set<number>()
  let semAno = 0

  for (let i = Math.max(cab + 1, 0); i < celulas.length; i++) {
    const linha = celulas[i] ?? []
    const bruto = linha[0] ?? null
    if (textoDe(bruto) === '' && !(bruto instanceof Date) && typeof bruto !== 'number') continue
    const nums = valores.map((c) => numeroDe(linha[c.pos] ?? null))
    const temValor = nums.some((n) => n !== '')
    const partes = partesDaData(bruto, anoUsado)
    const resto = [horaDe(linha[hora] ?? null), textoDe(linha[responsavel] ?? null), ...nums]
    if (!partes) {
      // Linha que não é de lançamento (título, total): só entra, como erro, se tem número.
      if (temValor && textoDe(bruto).toUpperCase() !== 'DATA')
        comErro.push([textoDe(bruto) || '(sem data)', ...resto, String(i + 1)])
      continue
    }
    // Dia do modelo sem nenhum valor preenchido: não é lançamento.
    if (!temValor) continue
    if (!partes.anoNaCelula) semAno++
    const iso = `${partes.a}-${pad(partes.m)}-${pad(partes.d)}`
    if (!dataReal(partes.a, partes.m, partes.d)) {
      comErro.push([`${pad(partes.d)}/${pad(partes.m)}/${partes.a}`, ...resto, String(i + 1)])
      continue
    }
    anos.add(partes.a)
    vezes.set(iso, (vezes.get(iso) ?? 0) + 1)
    porData.set(iso, [iso, ...resto, String(i + 1)])
  }

  const datas = [...porData.keys()].sort()
  const colunas = colunasDeImportacao(valores)
  return {
    matriz: [
      colunas.map((c) => c.label),
      ...datas.map((d) => porData.get(d) as string[]),
      ...comErro,
    ],
    colunas,
    anoA3,
    ano: anoUsado,
    linhasSemAno: semAno,
    anos: [...anos].sort(),
    primeira: datas[0] ?? null,
    ultima: datas[datas.length - 1] ?? null,
    repetidas: [...vezes.entries()]
      .filter(([, n]) => n > 1)
      .map(([data, n]) => ({ data, vezes: n })),
    total: datas.length + comErro.length,
  }
}

function colunasDeImportacao(valores: ColunaDaPlanilha[]): ColunaParaImport[] {
  const hoje = hojeSP()
  return [
    {
      key: 'data',
      label: 'Data',
      tipo: 'date',
      required: true,
      validate: (l) => {
        const d = typeof l.data === 'string' ? l.data : ''
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
        if (!m || !dataReal(+m[1], +m[2], +m[3]))
          return { valid: false, message: 'Data inválida: o dia não existe no calendário.' }
        if (d > hoje)
          return { valid: false, message: 'Data futura: lance só dias que já passaram.' }
        if (d < '2000-01-01') return { valid: false, message: 'Data fora do intervalo.' }
        return { valid: true }
      },
    },
    {
      key: 'hora',
      label: 'Hora',
      tipo: 'text',
      validate: (l) =>
        typeof l.hora !== 'string' || /^([01]\d|2[0-3]):[0-5]\d$/.test(l.hora)
          ? { valid: true }
          : { valid: false, message: 'Hora inválida (HH:MM).' },
    },
    {
      key: 'responsavel',
      label: 'Responsável',
      tipo: 'text',
      validate: (l) =>
        typeof l.responsavel === 'string' && l.responsavel.length > 120
          ? { valid: false, message: 'Responsável: no máximo 120 caracteres.' }
          : { valid: true },
    },
    ...valores.map<ColunaParaImport>((c) => ({ key: c.key, label: c.label, tipo: 'number' })),
    {
      key: 'linhaPlanilha',
      label: 'Linha na planilha',
      tipo: 'number',
      semSeparador: true,
      calculated: true,
    },
  ]
}

const numOuNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

function soma(v: (number | null)[]): number | null {
  return v.every((x) => x === null)
    ? null
    : Math.round(v.reduce<number>((s, x) => s + (x ?? 0), 0) * 100) / 100
}

/** Uma linha aprovada na prévia → o dia que vai ao servidor (`acao: 'importar'`). */
export function entradaDaLinha(
  v: Record<string, unknown>,
  config: Configuracoes,
  medidores: MedidorEnergia[]
): EntradaDia {
  const relAgua = [1, 2, 3, 4, 5].map((i) => numOuNull(v[`agua${i}`]))
  const relGas = [1, 2].map((i) => numOuNull(v[`gasCozinha${i}`]))
  const valores: PorUtilidade = {
    // Com medidores, o total de energia é a soma deles (o servidor refaz a conta).
    energia:
      medidores.length > 0
        ? soma(medidores.map((m) => numOuNull(v[`medidor${m.id}`])))
        : numOuNull(v.energia),
    agua: config.multiAgua ? soma(relAgua) : numOuNull(v.agua),
    gasCozinha: config.multiGasCozinha ? soma(relGas) : numOuNull(v.gasCozinha),
    gasAr: numOuNull(v.gasAr),
  }
  const dia: EntradaDia = {
    data: String(v.data),
    hora: typeof v.hora === 'string' && v.hora ? v.hora : HORA_PADRAO,
    responsavel: typeof v.responsavel === 'string' ? v.responsavel.trim() : '',
    valores,
  }
  if (config.multiAgua) dia.relogiosAgua = relAgua
  if (config.multiGasCozinha) dia.relogiosGasCozinha = relGas
  if (medidores.length > 0)
    dia.medidores = medidores.map((m) => ({
      medidorId: m.id,
      valor: numOuNull(v[`medidor${m.id}`]),
    }))
  return dia
}

// ── Escrita (modelo e exportação) ──────────────────────────────────────────

const AZUL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3783FF' } } as const
const FAIXA = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBE8FF' } } as const
const CINZA = { argb: 'FF6B7280' }
const BRANCO = { argb: 'FFFFFFFF' }

async function baixar(wb: Workbook, nome: string) {
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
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

function cabecalhoAzul(ws: Worksheet, linha: number, textos: string[]) {
  textos.forEach((t, k) => {
    const c = ws.getCell(linha, k + 1)
    c.value = t
    c.font = { bold: true, color: BRANCO }
    c.fill = AZUL
    c.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
  })
}

/**
 * O modelo para preencher, com os dias do mês na coluna DATA (com o ano dentro da célula) e as
 * colunas da configuração da loja. As colunas de consumo/leitura calculadas e a evolução ficam
 * em cinza: a loja preenche só a coluna de entrada de cada grupo.
 */
export async function baixarModelo(
  config: Configuracoes,
  medidores: MedidorEnergia[],
  nomeLoja: string,
  mes: string
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Diário')
  const [ano, m] = mes.split('-').map(Number)
  const ativos = medidoresDaPlanilha(config, medidores)

  type Grupo = { titulo: string; u: Utilidade }
  const grupos: Grupo[] = [{ titulo: 'ENERGIA', u: 'energia' }]
  grupos.push({ titulo: 'GÁS (COZINHA)', u: 'gasCozinha' })
  if (config.multiGasCozinha)
    for (let i = 0; i < 2; i++)
      grupos.push({
        titulo: (config.nomesGasCozinha[i]?.trim() || `Gás Cozinha ${i + 1}`).toUpperCase(),
        u: 'gasCozinha',
      })
  grupos.push({ titulo: 'GÁS (AR COND)', u: 'gasAr' })
  if (config.multiAgua)
    for (let i = 0; i < 5; i++)
      grupos.push({
        titulo: (config.nomesAgua[i]?.trim() || `Água ${i + 1}`).toUpperCase(),
        u: 'agua',
      })
  else grupos.push({ titulo: 'ÁGUA', u: 'agua' })

  ws.getCell('A1').value = nomeLoja.toUpperCase()
  ws.getCell('A1').font = { bold: true, size: 14 }
  ws.getCell('A2').value = 'ACOMPANHAMENTO DIÁRIO DE CONSUMO DE ENERGIA, ÁGUA E GÁS'
  ws.getCell('A2').font = { color: CINZA }
  ws.getCell('A3').value = ano
  ws.getCell('A3').font = { bold: true }
  ws.getCell('A5').value = 'CONSUMOS'
  ws.getCell('A5').font = { bold: true }

  const sub: string[] = ['DATA', 'ÚLT. DIA / MÊS', 'DIA SEM.']
  const calculadas: number[] = []
  grupos.forEach((g, k) => {
    const col = 4 + k * 3
    const titulo = ws.getCell(6, col)
    titulo.value = g.titulo
    titulo.font = { bold: true }
    titulo.fill = FAIXA
    ws.mergeCells(6, col, 6, col + 2)
    const un = UNIDADE[g.u] === 'kWh' ? 'kWh' : 'm3'
    const porConsumo = config.lancarConsumo[g.u]
    sub.push(
      porConsumo ? `LEITURA (${un}) - CALCULADA` : `POR DIA (${un})`,
      porConsumo ? 'CONS. EM 24h - PREENCHER' : 'CONS. EM 24h',
      'EVOLUÇÃO'
    )
    calculadas.push(porConsumo ? col : col + 1, col + 2)
  })
  sub.push('HORA DA MEDIÇÃO', 'RESPONSÁVEL PELO REGISTRO')
  for (const md of ativos) {
    const c = ws.getCell(6, sub.length + 1)
    c.value = md.nome.toUpperCase()
    c.font = { bold: true }
    c.fill = FAIXA
    sub.push(md.lancarConsumo ? 'CONSUMO INTERNO (kWh)' : 'LEITURA INTERNA (kWh)')
  }
  cabecalhoAzul(ws, 7, sub)
  ws.getRow(7).height = 32
  for (const c of calculadas) ws.getCell(7, c).fill = { ...AZUL, fgColor: { argb: 'FF9CA3AF' } }

  const ultimo = diasNoMes(mes)
  for (let d = 1; d <= ultimo; d++) {
    const linha = 7 + d
    const iso = `${mes}-${pad(d)}`
    const data = ws.getCell(linha, 1)
    data.value = new Date(Date.UTC(ano, m - 1, d))
    data.numFmt = 'dd/mmm/yyyy'
    ws.getCell(linha, 2).value = `${ultimo}/${MESES_ABREV[m - 1]}`
    ws.getCell(linha, 3).value = diaDaSemana(iso).toUpperCase()
    ws.getCell(linha, 4 + grupos.length * 3).value = HORA_PADRAO
    for (const c of calculadas) ws.getCell(linha, c).font = { color: CINZA, italic: true }
  }
  ws.columns.forEach((c, k) => (c.width = k < 3 ? 14 : 16))
  ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 7 }]

  await baixar(
    wb,
    nomeArquivoExport({
      modulo: NOME_MODULO,
      detalhe: `${nomeLoja} - Modelo de importação do diário`,
      periodo: mes,
      extensao: 'xlsx',
    })
  )
}

/**
 * Excel do diário do mês (padrão 20): as mesmas colunas da tabela, com número tipado (o CSV
 * embutido viraria texto) e o vazio em branco. `linhas` = as que a tabela mostra (com os
 * filtros de coluna); `total` = as do mês.
 */
export async function exportarDiarioXlsx(
  linhas: LinhaDiario[],
  total: number,
  colunas: ColunaDiario[],
  nomeLoja: string,
  mes: string
): Promise<void> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = NOME_MODULO
  const ws = wb.addWorksheet('Diário')

  ws.getCell(1, 1).value = `${NOME_MODULO} · Diário · ${nomeLoja}`
  ws.getCell(1, 1).font = { bold: true, size: 14 }
  const filtro =
    linhas.length === total
      ? `${total} ${total === 1 ? 'dia lançado' : 'dias lançados'}`
      : `${linhas.length} de ${total} dias (com o filtro da tabela)`
  ws.getCell(2, 1).value = `${fmtMes(mes)} · ${filtro} · gerado em ${agoraSP()}`
  ws.getCell(2, 1).font = { color: CINZA }

  // Linha 4: grupos (utilidade, relógio, medidor), mesclados; linha 5: as colunas.
  let k = 0
  while (k < colunas.length) {
    const g = colunas[k].grupo
    let fim = k
    while (fim + 1 < colunas.length && colunas[fim + 1].grupo === g) fim++
    if (g) {
      const c = ws.getCell(4, k + 1)
      c.value = g
      c.font = { bold: true }
      c.fill = FAIXA
      if (fim > k) ws.mergeCells(4, k + 1, 4, fim + 1)
    }
    k = fim + 1
  }
  cabecalhoAzul(
    ws,
    5,
    colunas.map((c) => c.rotulo)
  )
  ws.getRow(5).height = 30

  linhas.forEach((l, i) => {
    colunas.forEach((col, j) => {
      const cel = ws.getCell(6 + i, j + 1)
      const v = col.valor(l)
      if (v === null || v === undefined || v === '') return
      if (col.formato === 'data' && typeof v === 'string') {
        const [a, m, d] = v.split('-').map(Number)
        cel.value = new Date(Date.UTC(a, m - 1, d))
        cel.numFmt = 'dd/mm/yyyy'
      } else if (col.formato === 'numero' && typeof v === 'number') {
        cel.value = v
        cel.numFmt = '#,##0.00'
      } else if (col.formato === 'pct' && typeof v === 'number') {
        cel.value = v
        cel.numFmt = '0.0%'
      } else {
        cel.value = textoDaCelula(col, l)
      }
      cel.alignment = { horizontal: 'left' }
    })
  })
  colunas.forEach((c, j) => {
    ws.getColumn(j + 1).width = c.formato === 'texto' || c.formato === 'datahora' ? 20 : 15
  })
  ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 5 }]

  await baixar(
    wb,
    nomeArquivoExport({
      modulo: NOME_MODULO,
      detalhe: `${nomeLoja} - Diário`,
      periodo: mes,
      extensao: 'xlsx',
    })
  )
}

/** "02/11/2026 a 30/11/2026". */
export function periodoDaLeitura(l: LeituraDaPlanilha): string {
  if (!l.primeira) return ''
  return l.primeira === l.ultima
    ? fmtData(l.primeira)
    : `${fmtData(l.primeira)} a ${fmtData(l.ultima)}`
}
