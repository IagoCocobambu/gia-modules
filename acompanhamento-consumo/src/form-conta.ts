// Formulário da conta do mês (aba Valores de conta): estado, validação na tela (espelha o
// servidor — R17, R19) e o preenchimento pela leitura por IA (R20). Funções puras.

import { fmtMes, ROTULO_UTILIDADE, UTILIDADES, type Utilidade } from './helpers'
import { lerNumero, numeroParaTexto } from './numero-digitado'
import type { ContaMes, EntradaConta, LeituraFatura, PorUtilidade } from './types'

export interface CamposFatura {
  /** `AAAA-MM`. */
  mesReferencia: string
  /** `AAAA-MM-DD`. */
  inicio: string
  fim: string
  /** Na energia, o par da concessionária. */
  consumo: string
  valor: string
}

export interface FormConta {
  /** Mês de pagamento, `AAAA-MM`. */
  mes: string
  faturas: Record<Utilidade, CamposFatura>
  /** Energia do mercado livre. */
  consumoML: string
  valorML: string
}

export type CampoFatura = keyof CamposFatura
export type ChaveCampo =
  'mes' | `${Utilidade}.${CampoFatura}` | 'energiaML.consumo' | 'energiaML.valor'

export type ErrosConta = Partial<Record<ChaveCampo | 'geral', string>>

const VAZIA: CamposFatura = { mesReferencia: '', inicio: '', fim: '', consumo: '', valor: '' }

export function formVazio(mes: string): FormConta {
  return {
    mes,
    faturas: {
      energia: { ...VAZIA },
      agua: { ...VAZIA },
      gasCozinha: { ...VAZIA },
      gasAr: { ...VAZIA },
    },
    consumoML: '',
    valorML: '',
  }
}

export function formDaConta(c: ContaMes): FormConta {
  const f = formVazio(c.mes)
  for (const u of UTILIDADES) {
    const fat = c.faturas.find((x) => x.utilidade === u)
    f.faturas[u] = {
      mesReferencia: fat?.mesReferencia ?? '',
      inicio: fat?.inicio ?? '',
      fim: fat?.fim ?? '',
      consumo: numeroParaTexto(c.consumos[u]),
      valor: numeroParaTexto(c.valores[u]),
    }
  }
  f.consumoML = numeroParaTexto(c.consumoEnergiaML)
  f.valorML = numeroParaTexto(c.valorEnergiaML)
  return f
}

/** O texto de um campo do formulário pela chave. */
export function valorDoCampo(f: FormConta, k: ChaveCampo): string {
  if (k === 'mes') return f.mes
  if (k === 'energiaML.consumo') return f.consumoML
  if (k === 'energiaML.valor') return f.valorML
  const [u, campo] = k.split('.') as [Utilidade, CampoFatura]
  return f.faturas[u][campo]
}

export function comCampo(f: FormConta, k: ChaveCampo, v: string): FormConta {
  if (k === 'mes') return { ...f, mes: v }
  if (k === 'energiaML.consumo') return { ...f, consumoML: v }
  if (k === 'energiaML.valor') return { ...f, valorML: v }
  const [u, campo] = k.split('.') as [Utilidade, CampoFatura]
  return { ...f, faturas: { ...f.faturas, [u]: { ...f.faturas[u], [campo]: v } } }
}

/** Os pares consumo/valor de cada utilidade (a energia tem dois: concessionária e ML). */
export function paresDe(u: Utilidade): { consumo: ChaveCampo; valor: ChaveCampo }[] {
  return u === 'energia'
    ? [
        { consumo: 'energia.consumo', valor: 'energia.valor' },
        { consumo: 'energiaML.consumo', valor: 'energiaML.valor' },
      ]
    : [{ consumo: `${u}.consumo`, valor: `${u}.valor` }]
}

const RE_MES = /^\d{4}-(0[1-9]|1[0-2])$/
const RE_DATA = /^\d{4}-\d{2}-\d{2}$/

/**
 * Confere o formulário como o servidor confere (R17, R19) e monta a entrada do `gravar-conta`.
 *
 * - Uma utilidade entra quando tem algum campo preenchido; aí precisa do mês de referência, do
 *   início e do fim da leitura (início ≤ fim) e de consumo **e** valor (na energia, de ao menos
 *   um dos pares — concessionária ou mercado livre —, cada par completo).
 * - Utilidade em branco não entra (a loja pode não ter gás do ar, por exemplo).
 * - Pelo menos uma fatura.
 */
export function validarConta(
  f: FormConta,
  opcoes: { novo: boolean; origem: 'manual' | 'ia'; mesesComConta: string[] }
): { erros: ErrosConta; entrada: EntradaConta | null } {
  const erros: ErrosConta = {}
  if (!f.mes) erros.mes = 'Informe o mês de pagamento.'
  else if (!RE_MES.test(f.mes)) erros.mes = 'Mês inválido.'
  else if (opcoes.novo && opcoes.mesesComConta.includes(f.mes))
    erros.mes = `${fmtMes(f.mes)} já tem conta. Feche e use Editar na linha desse mês.`

  const valores = { energia: null, agua: null, gasCozinha: null, gasAr: null } as PorUtilidade
  const consumos = { ...valores } as PorUtilidade
  let consumoML: number | null = null
  let valorML: number | null = null
  const faturas: EntradaConta['faturas'] = []

  for (const u of UTILIDADES) {
    const fat = f.faturas[u]
    const pares = paresDe(u)
    let algumPar = false
    for (const p of pares) {
      const c = lerNumero(valorDoCampo(f, p.consumo))
      const v = lerNumero(valorDoCampo(f, p.valor))
      if (c === undefined) erros[p.consumo] = 'Número inválido.'
      else if (c !== null && c < 0) erros[p.consumo] = 'Não pode ser negativo.'
      if (v === undefined) erros[p.valor] = 'Número inválido.'
      else if (v !== null && v < 0) erros[p.valor] = 'Não pode ser negativo.'
      if (c !== null && c !== undefined && v === null) erros[p.valor] = 'Informe também o valor.'
      if (v !== null && v !== undefined && c === null)
        erros[p.consumo] = 'Informe também o consumo.'
      if (typeof c === 'number' && typeof v === 'number') {
        algumPar = true
        if (p.consumo === 'energiaML.consumo') {
          consumoML = c
          valorML = v
        } else {
          consumos[u] = c
          valores[u] = v
        }
      }
    }
    const temAlgo =
      algumPar ||
      fat.mesReferencia !== '' ||
      fat.inicio !== '' ||
      fat.fim !== '' ||
      pares.some((p) => valorDoCampo(f, p.consumo).trim() || valorDoCampo(f, p.valor).trim())
    if (!temAlgo) continue

    if (!fat.mesReferencia) erros[`${u}.mesReferencia`] = 'Informe o mês de referência.'
    else if (!RE_MES.test(fat.mesReferencia)) erros[`${u}.mesReferencia`] = 'Mês inválido.'
    if (!fat.inicio) erros[`${u}.inicio`] = 'Informe o início da leitura.'
    else if (!RE_DATA.test(fat.inicio)) erros[`${u}.inicio`] = 'Data inválida.'
    if (!fat.fim) erros[`${u}.fim`] = 'Informe o fim da leitura.'
    else if (!RE_DATA.test(fat.fim)) erros[`${u}.fim`] = 'Data inválida.'
    else if (fat.inicio && fat.fim < fat.inicio)
      erros[`${u}.fim`] = 'O fim da leitura não pode ser antes do início.'
    if (!algumPar && !pares.some((p) => erros[p.consumo] || erros[p.valor]))
      erros[pares[0].consumo] = 'Informe o consumo e o valor.'
    faturas.push({
      utilidade: u,
      mesReferencia: fat.mesReferencia,
      inicio: fat.inicio,
      fim: fat.fim,
    })
  }
  if (faturas.length === 0 && Object.keys(erros).length === 0)
    erros.geral = 'Preencha ao menos uma fatura (energia, água ou gás).'

  if (Object.keys(erros).length > 0) return { erros, entrada: null }
  return {
    erros,
    entrada: {
      mes: f.mes,
      novo: opcoes.novo,
      valores,
      consumos,
      valorEnergiaML: valorML,
      consumoEnergiaML: consumoML,
      faturas,
      origem: opcoes.origem,
    },
  }
}

// ── Leitura por IA (R20) ─────────────────────────────────────────────────────

export interface ResultadoLeitura {
  form: FormConta
  /** Campos que a IA preencheu nesta leitura. */
  preenchidos: ChaveCampo[]
  /** Campos que ela deveria ter lido e não leu (a tela destaca enquanto vazios). */
  faltando: ChaveCampo[]
  /** O que a pessoa precisa saber (utilidade não identificada, mês diferente…). */
  avisos: string[]
  /** Resumo curto do que foi lido, para a lista de arquivos. */
  resumo: string
}

/**
 * Põe o que a IA leu de uma fatura no formulário. A energia do mercado livre vai no par ML.
 * Datas e mês de referência só entram onde o campo está vazio (a 1ª fatura da utilidade manda;
 * se a 2ª diz outra coisa, avisa). Consumo e valor: a fatura mais nova substitui, com aviso.
 */
export function aplicarLeitura(
  f: FormConta,
  l: LeituraFatura,
  jaLidos: ReadonlySet<ChaveCampo>
): ResultadoLeitura {
  const avisos: string[] = []
  const preenchidos: ChaveCampo[] = []
  const faltando: ChaveCampo[] = []
  let form = f

  if (l.mesPagamento && RE_MES.test(l.mesPagamento)) {
    if (!form.mes) {
      form = comCampo(form, 'mes', l.mesPagamento)
      preenchidos.push('mes')
    } else if (form.mes !== l.mesPagamento)
      avisos.push(
        `${l.arquivo}: a fatura diz pagamento em ${fmtMes(l.mesPagamento)}, e a conta é de ${fmtMes(form.mes)}. Confira o mês de pagamento.`
      )
  } else if (!form.mes) faltando.push('mes')

  if (!l.utilidade) {
    avisos.push(
      `${l.arquivo}: a IA não identificou se a fatura é de energia, água ou gás. Preencha essa fatura à mão.`
    )
    if (l.observacao) avisos.push(`${l.arquivo}: ${l.observacao}`)
    return { form, preenchidos, faltando, avisos, resumo: 'utilidade não identificada' }
  }
  const u = l.utilidade
  const ml = u === 'energia' && l.mercadoLivre
  const rotulo = `${ROTULO_UTILIDADE[u]}${u === 'energia' ? (ml ? ' (mercado livre)' : ' (concessionária)') : ''}`

  const datas: [CampoFatura, string | null][] = [
    ['mesReferencia', l.mesReferencia && RE_MES.test(l.mesReferencia) ? l.mesReferencia : null],
    ['inicio', l.inicio && RE_DATA.test(l.inicio) ? l.inicio : null],
    ['fim', l.fim && RE_DATA.test(l.fim) ? l.fim : null],
  ]
  for (const [campo, v] of datas) {
    const k = `${u}.${campo}` as ChaveCampo
    const atual = valorDoCampo(form, k)
    if (v === null) {
      if (!atual) faltando.push(k)
    } else if (!atual) {
      form = comCampo(form, k, v)
      preenchidos.push(k)
    } else if (atual !== v)
      avisos.push(
        `${l.arquivo}: o ${campo === 'mesReferencia' ? 'mês de referência' : campo === 'inicio' ? 'início da leitura' : 'fim da leitura'} de ${ROTULO_UTILIDADE[u]} é diferente do já preenchido; ficou o que estava.`
      )
  }

  const par = ml
    ? ({ consumo: 'energiaML.consumo', valor: 'energiaML.valor' } as const)
    : ({ consumo: `${u}.consumo`, valor: `${u}.valor` } as const)
  if (jaLidos.has(par.consumo) || jaLidos.has(par.valor))
    avisos.push(
      `${l.arquivo}: já havia uma fatura de ${rotulo}. O consumo e o valor agora são os desta fatura — confira.`
    )
  for (const [k, v] of [
    [par.consumo, l.consumo],
    [par.valor, l.valor],
  ] as const) {
    if (v === null || !Number.isFinite(v)) {
      form = comCampo(form, k, '')
      faltando.push(k)
    } else {
      form = comCampo(form, k, numeroParaTexto(v))
      preenchidos.push(k)
    }
  }
  if (l.observacao) avisos.push(`${l.arquivo}: ${l.observacao}`)

  const partes = [
    rotulo,
    l.mesReferencia ? `ref. ${fmtMes(l.mesReferencia)}` : null,
    l.consumo !== null ? `consumo ${numeroParaTexto(l.consumo)}` : null,
    l.valor !== null ? `R$ ${numeroParaTexto(l.valor)}` : null,
  ].filter(Boolean)
  return { form, preenchidos, faltando, avisos, resumo: partes.join(' · ') }
}

/** Tipos aceitos no envio de faturas. */
export const TIPOS_FATURA: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}
/** Tamanho máximo de cada fatura (o arquivo vai em base64 no corpo do handler — Q-02). */
export const MAX_MB_FATURA = 7

/** O tipo do arquivo (pelo navegador ou pela extensão); `null` = não aceito. */
export function tipoDaFatura(arquivo: File): string | null {
  const aceitos = Object.values(TIPOS_FATURA)
  if (aceitos.includes(arquivo.type)) return arquivo.type
  const ext = arquivo.name.split('.').pop()?.toLowerCase() ?? ''
  return TIPOS_FATURA[ext] ?? null
}

/** Conteúdo do arquivo em base64, sem o prefixo `data:`. */
export function arquivoEmBase64(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => {
      const s = typeof r.result === 'string' ? r.result : ''
      resolve(s.slice(s.indexOf(',') + 1))
    }
    r.onerror = () => reject(r.error ?? new Error('Não foi possível ler o arquivo.'))
    r.readAsDataURL(arquivo)
  })
}
