import { defineHandler, HttpError, type ServerContext } from '@gia-cb/sdk/server'

// Leitura de UMA fatura paga (PDF ou foto) por IA, para pré-preencher o formulário da conta
// — o caminho de reserva: o PDF com texto é lido antes, no navegador, pelo modelo da
// concessionária (`src/leitura-pdf/`); só chega aqui o que nenhum modelo leu (o `motivo` do
// corpo diz por quê e vai só para o log, para saber qual modelo falta)
// (R20). A pessoa revisa, corrige e aprova na tela; só a aprovação grava (gravar-conta, com
// `origem: 'ia'`). Este handler NÃO grava nada e não guarda o arquivo.
//
// Decisão do usuário (08/12/2026): usar um modelo Gemini da API do Google AI Studio pelo
// handler, com a chave no hub de Credenciais do portal (integração `gemini`, chave de API:
// `token` = a chave; `parametros.modelo` opcional; `baseUrl` opcional). É a solução
// provisória do questionamento `docs/questionamentos-sdk/Q-02-leitura-de-fatura-por-ia.md`
// — se o SDK passar a oferecer extração por IA, muda só este handler.
//
// Padrão 14: uma fatura por chamada, tempo limite de 30 s, detalhe técnico só no log (com o
// prefixo do módulo; nunca a chave nem o arquivo), status com sentido para a MensagemErro:
// 413 arquivo grande, 422 arquivo inválido ou recusado pela IA, 424 chave/configuração da
// IA recusada, 502 a IA falhou ou não leu, 503 limite de uso ou IA sobrecarregada (a tela tenta de novo), 504 tempo esgotado.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'

interface ArquivoFatura {
  nome: string
  tipo: string
  base64: string
}

interface Body {
  empresaId: number
  arquivo: ArquivoFatura
  /** Por que a fatura veio para a IA (só para o log). */
  motivo?: string
}

interface LeituraFatura {
  arquivo: string
  utilidade: Utilidade | null
  mesPagamento: string | null
  mesReferencia: string | null
  inicio: string | null
  fim: string | null
  consumo: number | null
  valor: number | null
  mercadoLivre: boolean
  observacao: string | null
}

const MODULO = '[acompanhamento-consumo/ler-fatura]'
const TIMEOUT_MS = 30_000
/** Tempo do 1º modelo quando há reserva: o que sobra dos 45 s vai para o modelo reserva. */
const TIMEOUT_PRINCIPAL_MS = 20_000
const TIMEOUT_RESERVA_MS = 25_000
const TIPOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 7 * 1024 * 1024
// gemini-2.5-flash e 2.5-flash-lite não atendem chave nova (404); os flash 3.x levaram 110–120 s
// numa fatura (08/12/2026). Em 09/12/2026 o 3.1-flash-lite passou a responder 503 ("high
// demand") ou nem responder em 40 s; o 3.5-flash-lite respondeu em ~2 s, com o valor certo.
// Modelo reserva: tentado uma vez quando o principal está sobrecarregado (500/503) ou passa de
// 20 s — outra família, para não cair no mesmo pico.
const MODELO_PADRAO = 'gemini-3.5-flash-lite'
const MODELO_RESERVA = 'gemini-3.1-flash-lite'
const BASE_PADRAO = 'https://generativelanguage.googleapis.com'
const DO_MODELO: Record<string, Utilidade> = {
  energia: 'energia',
  agua: 'agua',
  gas_cozinha: 'gasCozinha',
  gas_ar: 'gasAr',
}
const NAO_LEU = 'A IA não conseguiu ler esta fatura; preencha à mão.'
/** Motivos que a tela manda (`MotivoParaIa` em src/leitura-pdf/index.ts). */
const MOTIVOS = [
  'imagem',
  'sem-texto',
  'digitalizado',
  'sem-modelo',
  'modelo-incompleto',
  'modelo-nao-confere',
  'erro-no-pdf',
  'ler-de-novo',
  'teste-ia',
]

// ── Pedido ao Gemini ───────────────────────────────────────────────────────

const INSTRUCAO = `Você lê faturas brasileiras de concessionárias (energia elétrica, água e gás) pagas por um restaurante e devolve os campos pedidos em JSON.

Regras:
- utilidade: "energia" (conta de luz, kWh), "agua" (água/esgoto, m³), "gas_cozinha" (gás encanado ou GLP) ou "gas_ar" (só quando a fatura diz claramente que o gás é da climatização/ar-condicionado). Na dúvida entre os gases, use "gas_cozinha".
- mes_pagamento: mês em que a conta foi paga (AAAA-MM). Use a data do comprovante ou da autenticação do pagamento; sem ela, o mês do vencimento.
- mes_referencia: o mês de referência impresso na fatura (AAAA-MM), por exemplo "Referência: 10/2026" vira "2026-10".
- inicio e fim: o período de leitura (data da leitura anterior e da leitura atual), em AAAA-MM-DD.
- consumo: o consumo faturado total no período, na unidade da fatura (kWh para energia, m³ para água e gás), como número com ponto decimal.
- valor: o valor total da fatura em reais, como número com ponto decimal (ex.: 1234.56).
- mercado_livre: true só se for energia comprada no mercado livre (fatura de comercializadora, não da distribuidora); senão false.
- observacao: uma frase curta sobre algo incerto (ex.: "duas leituras no mesmo período"), ou null. Não escreva nome, CPF, CNPJ, endereço nem número de cliente.
- Campo que não aparece ou não dá para ler com certeza: null. Não invente nem estime.`

const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    utilidade: {
      type: 'STRING',
      enum: ['energia', 'agua', 'gas_cozinha', 'gas_ar'],
      nullable: true,
    },
    mes_pagamento: { type: 'STRING', nullable: true, description: 'AAAA-MM' },
    mes_referencia: { type: 'STRING', nullable: true, description: 'AAAA-MM' },
    inicio: { type: 'STRING', nullable: true, description: 'AAAA-MM-DD' },
    fim: { type: 'STRING', nullable: true, description: 'AAAA-MM-DD' },
    consumo: { type: 'NUMBER', nullable: true },
    valor: { type: 'NUMBER', nullable: true },
    mercado_livre: { type: 'BOOLEAN' },
    observacao: { type: 'STRING', nullable: true },
  },
  required: [
    'utilidade',
    'mes_pagamento',
    'mes_referencia',
    'inicio',
    'fim',
    'consumo',
    'valor',
    'mercado_livre',
  ],
}

// ── Normalização do que a IA devolveu ──────────────────────────────────────

function dataValida(v: unknown): v is string {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return (
    +m[1] >= 2000 &&
    +m[1] <= 2100 &&
    d.getUTCFullYear() === +m[1] &&
    d.getUTCMonth() === +m[2] - 1 &&
    d.getUTCDate() === +m[3]
  )
}

function data(v: unknown): string | null {
  const t = typeof v === 'string' ? v.trim().slice(0, 10) : ''
  return dataValida(t) ? t : null
}

function mes(v: unknown): string | null {
  const t = typeof v === 'string' ? v.trim() : ''
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(t)
  if (!m || +m[1] < 2000 || +m[1] > 2100 || +m[2] < 1 || +m[2] > 12) return null
  return `${m[1]}-${m[2]}`
}

/** Número finito e ≥ 0; aceita texto no formato brasileiro (`1.234,56`). */
function numero(v: unknown, casas: number): number | null {
  let n: number
  if (typeof v === 'number') n = v
  else if (typeof v === 'string') {
    const t = v.replace(/[^\d,.-]/g, '')
    n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  } else return null
  if (!Number.isFinite(n) || n < 0 || n >= 1e11) return null
  const f = 10 ** casas
  return Math.round(n * f) / f
}

function normalizar(bruto: Record<string, unknown>, nomeArquivo: string): LeituraFatura {
  const u = typeof bruto.utilidade === 'string' ? bruto.utilidade.trim().toLowerCase() : ''
  const obs = typeof bruto.observacao === 'string' ? bruto.observacao.trim().slice(0, 500) : ''
  return {
    arquivo: nomeArquivo,
    utilidade: DO_MODELO[u] ?? null,
    mesPagamento: mes(bruto.mes_pagamento),
    mesReferencia: mes(bruto.mes_referencia),
    inicio: data(bruto.inicio),
    fim: data(bruto.fim),
    consumo: numero(bruto.consumo, 4),
    valor: numero(bruto.valor, 2),
    mercadoLivre: bruto.mercado_livre === true,
    observacao: obs || null,
  }
}

// ── Validação do arquivo ───────────────────────────────────────────────────

function validarArquivo(v: unknown): { nome: string; tipo: string; base64: string } {
  if (!v || typeof v !== 'object') throw new HttpError(422, 'Envie o arquivo da fatura.')
  const o = v as Record<string, unknown>
  const nome = (typeof o.nome === 'string' ? o.nome.trim() : '').slice(0, 255) || 'fatura'
  const tipo = typeof o.tipo === 'string' ? o.tipo.trim().toLowerCase() : ''
  if (!TIPOS.includes(tipo))
    throw new HttpError(422, `${nome}: envie a fatura em PDF ou em foto (JPG, PNG ou WebP).`)
  const base64 = typeof o.base64 === 'string' ? o.base64.replace(/\s/g, '') : ''
  if (!base64) throw new HttpError(422, `${nome}: o arquivo está vazio.`)
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))
    throw new HttpError(422, `${nome}: o arquivo chegou corrompido. Tente enviar de novo.`)
  const bytes = Math.floor((base64.length * 3) / 4) - (base64.match(/=+$/)?.[0].length ?? 0)
  if (bytes > MAX_BYTES)
    throw new HttpError(
      413,
      `${nome}: o arquivo tem ${(Math.ceil((bytes / 1024 / 1024) * 10) / 10).toFixed(1).replace('.', ',')} MB; envie até 7 MB (uma foto menor ou o PDF só da fatura).`
    )
  return { nome, tipo, base64 }
}

// ── Loja ───────────────────────────────────────────────────────────────────

/**
 * A loja do pedido: confere o acesso à Empresa (`requireEmpresa`) e devolve o código dela
 * no DW — o vínculo **TS2** do cadastro de Empresas (`locRefs.TS2`), a mesma chave que a
 * tela antiga grava em `loc_ref`. O código sai do cadastro, nunca do corpo.
 */
async function lojaDaEmpresa(
  ctx: ServerContext<unknown>,
  valor: unknown
): Promise<{ empresaId: number; loc: string }> {
  const empresaId = typeof valor === 'number' ? valor : NaN
  if (!Number.isInteger(empresaId) || empresaId <= 0) throw new HttpError(422, 'Escolha a loja.')
  await ctx.requireEmpresa(empresaId)
  const empresa = (await ctx.empresas()).find((e) => e.id === empresaId)
  const loc = empresa?.locRefs?.TS2
  if (!loc)
    throw new HttpError(
      422,
      `A loja ${empresa?.nome ?? empresaId} não tem o código TS2 no cadastro de Empresas. Peça ao administrador do portal para cadastrar.`
    )
  return { empresaId, loc }
}

// ── Handler ────────────────────────────────────────────────────────────────

export default defineHandler<Body, LeituraFatura>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.aprovar')
  const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
  await lojaDaEmpresa(ctx, body.empresaId)
  const arquivo = validarArquivo(body.arquivo)
  // Sem o nome do arquivo (pode ter o nome da loja): só o motivo e o tipo.
  const motivo =
    typeof body.motivo === 'string' && MOTIVOS.includes(body.motivo) ? body.motivo : '—'
  console.info(`${MODULO} leitura por IA: motivo ${motivo}, ${arquivo.tipo}.`)

  // Erros do hub (403 módulo não autorizado, 503 integração não cadastrada, 502) passam
  // como vêm: a mensagem do portal diz o que o administrador tem de fazer.
  const cred = await ctx.credencial('gemini')
  const chave = cred.token?.trim()
  if (!chave) {
    console.error(`${MODULO} integração "gemini" sem chave no hub de Credenciais.`)
    throw new HttpError(
      424,
      'A leitura por IA não está configurada (falta a chave). Avise o time do Portal GIA.'
    )
  }
  const modelo = (cred.parametros?.modelo ?? '').trim() || MODELO_PADRAO
  if (!/^[A-Za-z0-9._-]+$/.test(modelo)) {
    console.error(`${MODULO} parâmetro "modelo" inválido na integração "gemini".`)
    throw new HttpError(
      424,
      'A leitura por IA está mal configurada (modelo). Avise o time do Portal GIA.'
    )
  }
  const base = (cred.baseUrl?.trim() || BASE_PADRAO).replace(/\/+$/, '')

  const chamar = (m: string, tempo: number) =>
    fetch(`${base}/v1beta/models/${m}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { inline_data: { mime_type: arquivo.tipo, data: arquivo.base64 } },
              { text: INSTRUCAO },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: ESQUEMA,
        },
      }),
      signal: AbortSignal.timeout(tempo),
    })
  const tempoEsgotado = (e: unknown) => {
    const n = (e as { name?: string })?.name
    return n === 'TimeoutError' || n === 'AbortError'
  }

  // Uma chamada; com o principal sobrecarregado (500/503) ou lento, uma ao modelo reserva.
  const reserva = modelo !== MODELO_RESERVA ? MODELO_RESERVA : null
  let usado = modelo
  let resposta: Response
  try {
    try {
      resposta = await chamar(modelo, reserva ? TIMEOUT_PRINCIPAL_MS : TIMEOUT_MS)
      if (reserva && (resposta.status === 500 || resposta.status === 503)) {
        console.error(`${MODULO} ${modelo} respondeu ${resposta.status}; tentando ${reserva}.`)
        await resposta.body?.cancel().catch(() => {})
        usado = reserva
        resposta = await chamar(reserva, TIMEOUT_RESERVA_MS)
      }
    } catch (e) {
      if (!reserva || usado === reserva || !tempoEsgotado(e)) throw e
      console.error(
        `${MODULO} ${modelo} passou de ${TIMEOUT_PRINCIPAL_MS / 1000} s; tentando ${reserva}.`
      )
      usado = reserva
      resposta = await chamar(reserva, TIMEOUT_RESERVA_MS)
    }
  } catch (e) {
    if (tempoEsgotado(e)) {
      console.error(`${MODULO} a IA passou do tempo limite (${usado}).`)
      throw new HttpError(
        504,
        'A IA demorou demais para ler a fatura. Tente de novo ou preencha à mão.'
      )
    }
    console.error(`${MODULO} falha de rede ao chamar a IA (${usado}):`, e)
    throw new HttpError(
      502,
      'Não foi possível falar com o serviço de IA agora. Tente de novo ou preencha à mão.'
    )
  }

  if (!resposta.ok) {
    const corpo = await resposta.text().catch(() => '')
    console.error(`${MODULO} a IA respondeu ${resposta.status} (${usado}):`, corpo.slice(0, 2000))
    const s = resposta.status
    if (s === 401 || s === 403 || (s === 400 && /API_KEY_INVALID|API key not valid/i.test(corpo)))
      throw new HttpError(
        424,
        'A chave da IA foi recusada pelo Google. Avise o time do Portal GIA; enquanto isso, preencha à mão.'
      )
    if (s === 404)
      throw new HttpError(
        424,
        'O modelo de IA configurado não existe mais. Avise o time do Portal GIA; enquanto isso, preencha à mão.'
      )
    if (s === 429)
      throw new HttpError(
        503,
        'O limite de uso da IA foi atingido. Tente de novo mais tarde ou preencha à mão.'
      )
    // 503 UNAVAILABLE ("high demand") e 500 INTERNAL: pico de uso no Google, passa em segundos.
    // 503 para a tela tentar de novo sozinha (o assistente repete com espera crescente).
    if (s === 500 || s === 503)
      throw new HttpError(
        503,
        'A IA do Google está sobrecarregada agora (pico de uso). Tente de novo em instantes ou preencha à mão.'
      )
    if (s === 400 || s === 413)
      throw new HttpError(
        422,
        `${arquivo.nome}: a IA não conseguiu abrir este arquivo. Confira se é um PDF ou foto legível, ou preencha à mão.`
      )
    throw new HttpError(
      502,
      `O serviço de IA falhou (código ${s}). Tente de novo ou preencha à mão.`
    )
  }

  let texto: string
  try {
    const json = (await resposta.json()) as {
      promptFeedback?: { blockReason?: string }
      candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[]
    }
    if (json.promptFeedback?.blockReason) {
      console.error(`${MODULO} a IA recusou o arquivo: ${json.promptFeedback.blockReason}.`)
      throw new HttpError(422, `${arquivo.nome}: a IA recusou ler este arquivo. Preencha à mão.`)
    }
    const candidato = json.candidates?.[0]
    texto = (candidato?.content?.parts ?? [])
      .map((p) => p.text ?? '')
      .join('')
      .trim()
    if (!texto) {
      console.error(
        `${MODULO} resposta da IA sem texto (finishReason ${candidato?.finishReason ?? '—'}).`
      )
      throw new HttpError(502, NAO_LEU)
    }
  } catch (e) {
    if (e instanceof HttpError) throw e
    console.error(`${MODULO} resposta da IA não é JSON:`, e)
    throw new HttpError(502, NAO_LEU)
  }

  let bruto: unknown
  try {
    bruto = JSON.parse(texto.replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch (e) {
    // O texto (e a mensagem do JSON.parse, que cita um trecho dele) pode trazer dado da
    // fatura: só o tipo do erro e o tamanho vão para o log.
    console.error(
      `${MODULO} a IA devolveu um JSON inválido (${(e as Error)?.name ?? 'erro'}, ${texto.length} caracteres).`
    )
    throw new HttpError(502, NAO_LEU)
  }
  if (Array.isArray(bruto)) bruto = bruto[0]
  if (!bruto || typeof bruto !== 'object') {
    console.error(`${MODULO} a IA devolveu algo que não é objeto (${typeof bruto}).`)
    throw new HttpError(502, NAO_LEU)
  }
  return normalizar(bruto as Record<string, unknown>, arquivo.nome)
})

// A integração do hub que este handler usa (o `gia install` mostra; quem administra libera).
export const config = { integracoes: ['gemini'], secrets: [] }
