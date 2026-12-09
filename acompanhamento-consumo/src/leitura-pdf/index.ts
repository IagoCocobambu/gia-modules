// Leitura de fatura em PDF pelos modelos (R20), antes da IA: o texto do PDF é extraído no
// navegador e cada modelo (layout de uma concessionária) tenta achar os campos. Só quando
// nenhum modelo serve — PDF sem texto ou digitalizado, concessionária sem modelo, campo que
// faltou, conta da fatura que não bateu — a fatura vai para a IA (handler `ler-fatura`).
//
// Roda no navegador porque o handler não importa pacotes npm (dados-externos.md, "Regras").
// O `unpdf` (pdf.js sem worker) entra por `import()` dinâmico, fora do bundle inicial, como o
// exceljs. Nada é gravado: o resultado só pré-preenche o assistente, e a pessoa confere.

import type { LeituraFatura } from '../types'
import type { CampoDoModelo, LidoPeloModelo, ModeloDeFatura } from './modelo'
import { MODELOS } from './modelos'
import { diasEntre, linhasDaPagina, type TextoDaFatura } from './texto'

/** Por que a fatura foi para a IA (vai no log do servidor). */
export type MotivoParaIa =
  | 'imagem'
  | 'sem-texto'
  | 'digitalizado'
  | 'sem-modelo'
  | 'modelo-incompleto'
  | 'modelo-nao-confere'
  | 'erro-no-pdf'
  | 'ler-de-novo'
  /** `ACOMPANHAMENTO_CONSUMO_TESTE_IA` ligada: toda fatura vai à IA (handler `modo-leitura`). */
  | 'teste-ia'

export type ResultadoDoModelo =
  | { ok: true; modelo: { id: string; nome: string }; leitura: Omit<LeituraFatura, 'arquivo'> }
  | { ok: false; motivo: MotivoParaIa; modelo?: { id: string; nome: string }; detalhe?: string }

/** Menos que isto de texto (sem espaços) = PDF que é só imagem. */
const MINIMO_DE_TEXTO = 200
/**
 * Programas de digitalização: o texto vem de um OCR, com letras e números trocados
 * ("202I", "0712026"). Um número errado pode passar nas conferências — vai para a IA.
 */
const DIGITALIZADO =
  /adobe scan|camscanner|microsoft lens|office lens|genius scan|scanner|scanbot|vflat|tiny ?scan/i

/** Extrai o texto do PDF em linhas (ver `TextoDaFatura`). */
export async function textoDoPdf(dados: ArrayBuffer | Uint8Array): Promise<TextoDaFatura> {
  const { getDocumentProxy, extractTextItems, getMeta } = await import('unpdf')
  const pdf = await getDocumentProxy(new Uint8Array(dados.slice(0)))
  const { totalPages, items } = await extractTextItems(pdf)
  const linhas = items.flatMap((pagina) =>
    linhasDaPagina(pagina.map((i) => ({ str: i.str, x: i.x, y: i.y, width: i.width })))
  )
  const meta = await getMeta(pdf).catch(() => null)
  return {
    linhas,
    texto: linhas.join('\n'),
    produtor: [meta?.info?.Producer, meta?.info?.Creator].filter(Boolean).join(' · '),
    paginas: totalPages,
  }
}

const RE_MES = /^\d{4}-(0[1-9]|1[0-2])$/
const RE_DATA = /^\d{4}-\d{2}-\d{2}$/
const CAMPOS: CampoDoModelo[] = [
  'utilidade',
  'mesPagamento',
  'mesReferencia',
  'inicio',
  'fim',
  'consumo',
  'valor',
]

/** Formato e coerência do que o modelo leu: o motivo do problema, ou `null`. */
function problema(l: LidoPeloModelo): string | null {
  for (const k of ['mesPagamento', 'mesReferencia'] as const)
    if (l[k] != null && !RE_MES.test(l[k])) return `${k} fora do formato`
  for (const k of ['inicio', 'fim'] as const)
    if (l[k] != null && !RE_DATA.test(l[k])) return `${k} fora do formato`
  if (l.inicio && l.fim) {
    const dias = diasEntre(l.inicio, l.fim)
    if (dias < 7 || dias > 70) return `período de leitura de ${dias} dias`
  }
  if (l.consumo != null && !(l.consumo > 0 && Number.isFinite(l.consumo)))
    return 'consumo não é positivo'
  if (l.valor != null && !(l.valor > 0 && Number.isFinite(l.valor))) return 'valor não é positivo'
  return null
}

/** Aplica os modelos ao texto já extraído (o teste dos modelos usa direto). */
export function lerComOsModelos(t: TextoDaFatura, modelos = MODELOS): ResultadoDoModelo {
  if (t.texto.replace(/\s/g, '').length < MINIMO_DE_TEXTO) return { ok: false, motivo: 'sem-texto' }
  if (DIGITALIZADO.test(t.produtor)) return { ok: false, motivo: 'digitalizado' }
  const m: ModeloDeFatura | undefined = modelos.find((x) => x.reconhece(t))
  if (!m) return { ok: false, motivo: 'sem-modelo' }
  const modelo = { id: m.id, nome: m.nome }
  let lido: LidoPeloModelo
  try {
    lido = m.ler(t)
  } catch (e) {
    return { ok: false, motivo: 'modelo-incompleto', modelo, detalhe: String(e) }
  }
  const podeFaltar = new Set(m.podeFaltar ?? [])
  const faltou = CAMPOS.filter((k) => lido[k] == null && !podeFaltar.has(k))
  if (faltou.length > 0)
    return {
      ok: false,
      motivo: 'modelo-incompleto',
      modelo,
      detalhe: `faltou ${faltou.join(', ')}`,
    }
  const p = problema(lido) ?? m.conferir?.(t, lido) ?? null
  if (p) return { ok: false, motivo: 'modelo-nao-confere', modelo, detalhe: p }
  return {
    ok: true,
    modelo,
    leitura: {
      utilidade: lido.utilidade ?? null,
      mesPagamento: lido.mesPagamento ?? null,
      mesReferencia: lido.mesReferencia ?? null,
      inicio: lido.inicio ?? null,
      fim: lido.fim ?? null,
      consumo: lido.consumo ?? null,
      valor: lido.valor ?? null,
      mercadoLivre: lido.utilidade === 'energia' && lido.mercadoLivre === true,
      observacao: lido.observacao ?? null,
    },
  }
}

/** Lê um PDF pelos modelos. Nunca lança: erro no PDF vira `motivo: 'erro-no-pdf'`. */
export async function lerPdfPeloModelo(
  dados: ArrayBuffer | Uint8Array
): Promise<ResultadoDoModelo> {
  let t: TextoDaFatura
  try {
    t = await textoDoPdf(dados)
  } catch (e) {
    return { ok: false, motivo: 'erro-no-pdf', detalhe: (e as Error)?.name ?? 'erro' }
  }
  return lerComOsModelos(t)
}
