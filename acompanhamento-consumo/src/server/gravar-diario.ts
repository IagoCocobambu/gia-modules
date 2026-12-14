// Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
// linha só (com tudo numa linha, o Prettier a quebraria em várias).
import { defineHandler, envOptional, getDbClient, HttpError } from '@gia-cb/sdk/server'
import type { ServerContext } from '@gia-cb/sdk/server'

// Grava o diário da loja no DW (`acompanhamento_consumos.consumo_diario`), nas mesmas
// tabelas do GIA antigo (docs/contrato-dw.md §11):
//
// - `salvar`: um dia (novo ou edição; `substituir` confirma a troca de um dia já lançado —
//   R12/R13);
// - `importar`: vários dias da planilha, tudo ou nada (R23);
// - `excluir`: um dia (R18).
//
// Tudo numa transação só (padrão 13): grava o dia (e as leituras dos medidores internos),
// refaz as leituras derivadas do modo consumo, recalcula consumo e evolução dos meses
// tocados E DO MÊS SEGUINTE (R5 — o legado deixava o dia 1 do mês seguinte errado), regrava
// o resumo desses meses e o evento da auditoria. Escritas da mesma loja ficam em fila pelo
// `pg_advisory_xact_lock` da loja (não há registro-pai para o `FOR UPDATE`).
//
// Diferenças combinadas em relação ao legado (docs/conceito.md §5):
// - a data vem só de `data` (AAAA-MM-DD) e o servidor deriva dia/mês/ano, recusa data
//   futura no fuso de Brasília e não deixa um dia novo apagar outro sem `substituir` (R13);
// - os relógios e o modo de cada utilidade vêm da configuração gravada, não do corpo
//   (conventions §17);
// - com os medidores internos de energia ligados (e ao menos um ativo), o total de energia é a
//   soma deles, calculada aqui (R4) — o `valores.energia` do corpo é ignorado;
// - "dia seguido" é pela `data_registro` (dia anterior = data − 1), nas duas pontas do mês;
// - a exclusão confere a loja (o legado apagava pelo id sozinho) e apaga as leituras dos
//   medidores internos do dia.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface EntradaDia {
  id?: number
  data: string
  hora: string
  responsavel: string
  valores: PorUtilidade
  relogiosAgua?: (number | null)[]
  relogiosGasCozinha?: (number | null)[]
  medidores?: { medidorId: number; valor: number | null }[]
}

type Body =
  | { empresaId: number; acao: 'salvar'; dia: EntradaDia; substituir?: boolean }
  | { empresaId: number; acao: 'importar'; dias: EntradaDia[] }
  | { empresaId: number; acao: 'excluir'; id: number }

interface Resposta {
  gravados: number
  meses: string[]
}

type Linha = Record<string, unknown>
interface Sql {
  <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
  unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
}
type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

const MODULO = '[acompanhamento-consumo/gravar-diario]'
/** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
const LOJA_DE_TESTE = 'lab cb'
const T = 'acompanhamento_consumos.'
const UTILIDADES: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']
const PREFIXO: Record<Utilidade, string> = {
  energia: 'energia',
  agua: 'agua',
  gasCozinha: 'gas_cozinha',
  gasAr: 'gas_ar',
}
const RELOGIOS_AGUA = ['agua1', 'agua2', 'agua3', 'agua4', 'agua5']
const RELOGIOS_GAS = ['gas_cozinha1', 'gas_cozinha2']
/** Todas as séries do dia, com a utilidade de cada uma. */
const CAMPOS: { campo: string; u: Utilidade }[] = [
  { campo: 'energia', u: 'energia' },
  { campo: 'agua', u: 'agua' },
  ...RELOGIOS_AGUA.map((campo) => ({ campo, u: 'agua' as const })),
  { campo: 'gas_cozinha', u: 'gasCozinha' },
  ...RELOGIOS_GAS.map((campo) => ({ campo, u: 'gasCozinha' as const })),
  { campo: 'gas_ar', u: 'gasAr' },
]
const ROTULO: Record<string, string> = {
  energia: 'Energia',
  agua: 'Água',
  gas_cozinha: 'Gás de cozinha',
  gas_ar: 'Gás do ar',
}
const LIMITE_EVOLUCAO = 999999.99
const MAX_DIAS_IMPORTACAO = 1000

// ── Validação ──────────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0')

function dataValida(v: unknown): v is string {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
}

function hojeSP(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

function somaDias(data: string, n: number): string {
  const [a, m, d] = data.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10)
}

const mesDe = (data: string) => data.slice(0, 7)

function mesSeguinte(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  return m === 12 ? `${a + 1}-01` : `${a}-${pad(m + 1)}`
}

const fmtBR = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`

function numero(v: unknown, campo: string): number | null {
  if (v === undefined || v === null || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || Math.abs(n) >= 1e11)
    throw new HttpError(422, `${campo}: valor inválido.`)
  return Math.round(n * 100) / 100
}

function texto(v: unknown, max: number, campo: string): string {
  const t = typeof v === 'string' ? v.trim() : ''
  if (t.length > max) throw new HttpError(422, `${campo}: no máximo ${max} caracteres.`)
  return t
}

interface DiaValidado {
  id: number | null
  data: string
  hora: string | null
  responsavel: string
  valores: PorUtilidade
  relogiosAgua: (number | null)[]
  relogiosGas: (number | null)[]
  medidores: { medidorId: number; valor: number | null }[] | null
}

function validarDia(v: unknown, onde: string): DiaValidado {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const data = o.data
  if (!dataValida(data)) throw new HttpError(422, `${onde}: data inválida (AAAA-MM-DD).`)
  if (data > hojeSP())
    throw new HttpError(
      422,
      `${onde}: ${fmtBR(data)} é uma data futura. Lance só dias que já passaram.`
    )
  if (data < '2000-01-01') throw new HttpError(422, `${onde}: data fora do intervalo.`)
  const hora = typeof o.hora === 'string' && o.hora.trim() ? o.hora.trim() : null
  if (hora !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora))
    throw new HttpError(422, `${onde}: hora inválida (HH:MM).`)
  const valoresIn = (o.valores && typeof o.valores === 'object' ? o.valores : {}) as Record<
    string,
    unknown
  >
  const valores = Object.fromEntries(
    UTILIDADES.map((u) => [u, numero(valoresIn[u], `${onde}, ${ROTULO[PREFIXO[u]]}`)])
  ) as PorUtilidade
  const lista = (x: unknown, n: number, nome: string) =>
    Array.from({ length: n }, (_, i) =>
      numero(Array.isArray(x) ? x[i] : null, `${onde}, ${nome} ${i + 1}`)
    )
  let medidores: DiaValidado['medidores'] = null
  if (Array.isArray(o.medidores)) {
    if (o.medidores.length > 50) throw new HttpError(422, `${onde}: medidores demais.`)
    medidores = o.medidores.map((m, i) => {
      const r = (m ?? {}) as Record<string, unknown>
      const medidorId = Number(r.medidorId)
      if (!Number.isSafeInteger(medidorId) || medidorId <= 0)
        throw new HttpError(422, `${onde}: medidor interno ${i + 1} inválido.`)
      return { medidorId, valor: numero(r.valor, `${onde}, medidor interno ${i + 1}`) }
    })
  }
  const id = o.id === undefined || o.id === null ? null : Number(o.id)
  if (id !== null && (!Number.isSafeInteger(id) || id <= 0))
    throw new HttpError(422, `${onde}: lançamento inválido.`)
  return {
    id,
    data,
    hora,
    responsavel: texto(o.responsavel, 120, `${onde}, responsável`),
    valores,
    relogiosAgua: lista(o.relogiosAgua, 5, 'relógio de água'),
    relogiosGas: lista(o.relogiosGasCozinha, 2, 'relógio de gás'),
    medidores,
  }
}

// ── Configuração da loja (modo e relógios) ──────────────────────────────────

interface Config {
  lancarConsumo: PorUtilidade<boolean>
  multiAgua: boolean
  multiGasCozinha: boolean
  multiEnergia: boolean
  /** Medidores internos ativos da loja (com o modo de cada um). */
  medidoresAtivos: { id: number; lancarConsumo: boolean }[]
  nomesAgua: string[]
  nomesGas: string[]
}

/** Com os medidores ligados e ao menos um ativo, o total de energia é a soma deles (R4). */
const somaMedidores = (cfg: Config) => cfg.multiEnergia && cfg.medidoresAtivos.length > 0

async function lerConfig(tx: Sql, loc: string): Promise<Config> {
  const [c] = await tx`
    SELECT lancar_consumo_energia, lancar_consumo_agua, lancar_consumo_gas_cozinha,
           lancar_consumo_gas_ar, multi_agua_ativo, multi_gas_cozinha_ativo, multi_energia_ativo,
           agua1_nome, agua2_nome, agua3_nome, agua4_nome, agua5_nome,
           gas_cozinha1_nome, gas_cozinha2_nome
      FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
  const b = (k: string) => c?.[k] === true
  const nome = (k: string, padrao: string) => String(c?.[k] ?? '').trim() || padrao
  const ativos = await tx<{ id: number; lancar_consumo: boolean }[]>`
    SELECT id, lancar_consumo FROM acompanhamento_consumos.consumo_energia_medidores
     WHERE loc_ref = ${loc} AND COALESCE(ativo, TRUE)`
  return {
    lancarConsumo: {
      energia: b('lancar_consumo_energia'),
      agua: b('lancar_consumo_agua'),
      gasCozinha: b('lancar_consumo_gas_cozinha'),
      gasAr: b('lancar_consumo_gas_ar'),
    },
    multiAgua: b('multi_agua_ativo'),
    multiGasCozinha: b('multi_gas_cozinha_ativo'),
    multiEnergia: b('multi_energia_ativo'),
    medidoresAtivos: ativos.map((m) => ({
      id: Number(m.id),
      lancarConsumo: m.lancar_consumo === true,
    })),
    nomesAgua: ['Água Bar', 'Água Cozinha', 'Água Banheiros', 'Água Salão', 'Água Externa'].map(
      (p, i) => nome(`agua${i + 1}_nome`, p)
    ),
    nomesGas: ['Gás Cozinha 1', 'Gás Cozinha 2'].map((p, i) => nome(`gas_cozinha${i + 1}_nome`, p)),
  }
}

// ── Gravação de um dia ──────────────────────────────────────────────────────

/** Valor de cada coluna de leitura/consumo do dia, conforme o modo e os relógios. */
function colunasDoDia(d: DiaValidado, cfg: Config): Record<string, number | null> {
  const col: Record<string, number | null> = {}
  const soma = (v: (number | null)[]) =>
    v.every((x) => x === null)
      ? null
      : Math.round(v.reduce<number>((s, x) => s + (x ?? 0), 0) * 100) / 100
  for (const u of UTILIDADES) {
    const p = PREFIXO[u]
    const tipo = cfg.lancarConsumo[u] ? 'consumo' : 'leitura'
    let total = d.valores[u]
    if (u === 'agua' && cfg.multiAgua) {
      RELOGIOS_AGUA.forEach((r, i) => (col[`${r}_${tipo}`] = d.relogiosAgua[i]))
      total = soma(d.relogiosAgua)
    }
    if (u === 'gasCozinha' && cfg.multiGasCozinha) {
      RELOGIOS_GAS.forEach((r, i) => (col[`${r}_${tipo}`] = d.relogiosGas[i]))
      total = soma(d.relogiosGas)
    }
    if (u === 'energia' && somaMedidores(cfg)) total = soma((d.medidores ?? []).map((m) => m.valor))
    col[`${p}_${tipo}`] = total
  }
  return col
}

const COLUNAS_LEITURA = CAMPOS.map((c) => `${c.campo}_leitura`)
const COLUNAS_CONSUMO = CAMPOS.map((c) => `${c.campo}_consumo`)

async function gravarDia(
  tx: Sql,
  loc: string,
  d: DiaValidado,
  cfg: Config,
  usuario: string,
  idAlvo: number | null
): Promise<number> {
  const [ano, mes, dia] = d.data.split('-').map(Number)
  // Somar leitura com consumo não faz sentido: os medidores seguem o modo da energia
  // (as configurações gravam assim; configuração antiga pode estar diferente).
  if (
    somaMedidores(cfg) &&
    cfg.medidoresAtivos.some((m) => m.lancarConsumo !== cfg.lancarConsumo.energia)
  )
    throw new HttpError(
      422,
      `Os medidores internos estão num modo de lançamento diferente do da energia (${cfg.lancarConsumo.energia ? 'consumo do dia' : 'leitura do relógio'}), e o total de energia é a soma deles. Abra as Configurações, confira e salve de novo.`
    )
  const col = colunasDoDia(d, cfg)
  // Coluna do modo consumo começa a leitura em 0: a leitura derivada é refeita logo depois.
  const leituras = COLUNAS_LEITURA.map((c) => (c in col ? col[c] : null))
  const consumos = COLUNAS_CONSUMO.map((c) => (c in col ? col[c] : null))
  const nomes = [...COLUNAS_LEITURA, ...COLUNAS_CONSUMO]
  const valores = [...leituras, ...consumos]
  const base = 9 // $1..$8 abaixo
  const sets = nomes.map((n, i) => `${n} = $${base + i}::numeric`).join(', ')
  const params: unknown[] = [loc, ano, mes, dia, d.data, d.hora, d.responsavel, usuario, ...valores]
  let id: number
  if (idAlvo !== null) {
    const r = await tx.unsafe<{ id: number }[]>(
      `UPDATE ${T}consumo_diario
          SET loc_ref = $1, ano = $2, mes = $3, dia = $4, data_registro = $5::date,
              hora_registro = $6::time, responsavel = $7, usuario = $8, ${sets},
              hora_alteracao = CURRENT_TIMESTAMP
        WHERE id = ${Number(idAlvo)} AND loc_ref = $1
        RETURNING id`,
      params
    )
    id = Number(r[0]?.id)
  } else {
    const ph = nomes.map((_, i) => `$${base + i}::numeric`).join(', ')
    const r = await tx.unsafe<{ id: number }[]>(
      `INSERT INTO ${T}consumo_diario
              (loc_ref, ano, mes, dia, data_registro, hora_registro, responsavel, usuario, ${nomes.join(', ')})
       VALUES ($1, $2, $3, $4, $5::date, $6::time, $7, $8, ${ph})
       ON CONFLICT (loc_ref, ano, mes, dia) DO UPDATE
          SET data_registro = EXCLUDED.data_registro, hora_registro = EXCLUDED.hora_registro,
              responsavel = EXCLUDED.responsavel, usuario = EXCLUDED.usuario,
              ${nomes.map((n) => `${n} = EXCLUDED.${n}`).join(', ')},
              hora_alteracao = CURRENT_TIMESTAMP
       RETURNING id`,
      params
    )
    id = Number(r[0]?.id)
  }
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(404, 'Lançamento não encontrado.')

  // Medidores internos de energia (o total é a soma deles — R4): apaga e regrava os do dia.
  if (cfg.multiEnergia && d.medidores) {
    const medidores = await tx<{ id: number; lancar_consumo: boolean }[]>`
      SELECT id, lancar_consumo FROM acompanhamento_consumos.consumo_energia_medidores
       WHERE loc_ref = ${loc}`
    const porId = new Map(medidores.map((m) => [Number(m.id), m.lancar_consumo === true]))
    await tx`DELETE FROM acompanhamento_consumos.consumo_diario_energia_medidores
              WHERE consumo_diario_id = ${id}`
    for (const m of d.medidores) {
      if (!porId.has(m.medidorId))
        throw new HttpError(422, 'Um dos medidores internos não é desta loja.')
      if (m.valor === null) continue
      const porConsumo = porId.get(m.medidorId) === true
      await tx`
        INSERT INTO acompanhamento_consumos.consumo_diario_energia_medidores
               (loc_ref, consumo_diario_id, medidor_id, data_registro, ano, mes, dia, leitura,
                consumo, usuario)
        VALUES (${loc}, ${id}, ${m.medidorId}, ${d.data}::date, ${ano}, ${mes}, ${dia},
                ${porConsumo ? 0 : m.valor}, ${porConsumo ? m.valor : null}, ${usuario})`
    }
  }
  return id
}

// ── Recálculo ──────────────────────────────────────────────────────────────

/** Modo consumo: leitura = última leitura antes de `desde` + soma corrente dos consumos (R2). */
async function refazerLeiturasDerivadas(tx: Sql, loc: string, desde: string, cfg: Config) {
  // Relógio só conta com os relógios da utilidade ligados.
  const campos = CAMPOS.filter(
    (c) =>
      cfg.lancarConsumo[c.u] &&
      (c.campo === PREFIXO[c.u] || (c.u === 'agua' ? cfg.multiAgua : cfg.multiGasCozinha))
  ).map((c) => c.campo)
  for (const f of campos) {
    // Relógio sem consumo no dia fica sem leitura (vazio, não zero); o total da utilidade
    // segue a soma corrente, como sempre foi.
    const relogio = !CAMPOS.some((c) => PREFIXO[c.u] === f)
    const valor = relogio
      ? `CASE WHEN d.${f}_consumo IS NULL THEN NULL ELSE semente.v + s.acum END`
      : 'semente.v + s.acum'
    await tx.unsafe(
      `WITH semente AS (
         SELECT COALESCE((SELECT ${f}_leitura FROM ${T}consumo_diario
                           WHERE loc_ref = $1 AND data_registro < $2::date
                           ORDER BY data_registro DESC LIMIT 1), 0) AS v
       ), s AS (
         SELECT id, SUM(COALESCE(${f}_consumo, 0)) OVER (ORDER BY data_registro, id) AS acum
           FROM ${T}consumo_diario WHERE loc_ref = $1 AND data_registro >= $2::date
       )
       UPDATE ${T}consumo_diario d SET ${f}_leitura = ${valor}
         FROM s, semente WHERE d.id = s.id`,
      [loc, desde]
    )
  }
  // Medidores internos em modo consumo: a mesma conta, medidor a medidor.
  await tx.unsafe(
    `WITH s AS (
       SELECT x.id,
              COALESCE((SELECT y.leitura FROM ${T}consumo_diario_energia_medidores y
                         WHERE y.loc_ref = $1 AND y.medidor_id = x.medidor_id
                           AND y.data_registro < $2::date
                         ORDER BY y.data_registro DESC LIMIT 1), 0)
              + SUM(COALESCE(x.consumo, 0)) OVER (PARTITION BY x.medidor_id
                                                  ORDER BY x.data_registro, x.id) AS leitura
         FROM ${T}consumo_diario_energia_medidores x
         JOIN ${T}consumo_energia_medidores m ON m.id = x.medidor_id AND m.lancar_consumo
        WHERE x.loc_ref = $1 AND x.data_registro >= $2::date
     )
     UPDATE ${T}consumo_diario_energia_medidores d SET leitura = s.leitura FROM s WHERE d.id = s.id`,
    [loc, desde]
  )
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))

function evolucao(atual: number | null, anterior: number | null): number | null {
  if (atual === null || anterior === null) return null
  if (anterior === 0) return 0
  const e = ((atual - anterior) / Math.abs(anterior)) * 100
  return Math.round(Math.max(-LIMITE_EVOLUCAO, Math.min(LIMITE_EVOLUCAO, e)) * 100) / 100
}

/**
 * Consumo em 24 h e evolução de cada dia dos `meses`, e o resumo de cada um (R1–R5).
 * Modo leitura: consumo = leitura − leitura do dia anterior (data − 1); sem ele, vazio.
 * Modo consumo: o consumo é o digitado; a evolução compara com o lançamento anterior.
 */
async function recalcularMeses(
  tx: Sql,
  loc: string,
  meses: string[],
  cfg: Config,
  usuario: string
) {
  const ordenados = [...new Set(meses)].sort()
  if (ordenados.length === 0) return
  const inicio = `${ordenados[0]}-01`
  const fim = somaDias(`${mesSeguinte(ordenados[ordenados.length - 1])}-01`, -1)
  const colunas = CAMPOS.flatMap((c) => [`${c.campo}_leitura`, `${c.campo}_consumo`]).join(', ')
  const linhas = await tx.unsafe<Linha[]>(
    `(SELECT id, to_char(data_registro, 'YYYY-MM-DD') AS data, ${colunas}
        FROM ${T}consumo_diario WHERE loc_ref = $1 AND data_registro < $2::date
       ORDER BY data_registro DESC LIMIT 1)
     UNION ALL
     (SELECT id, to_char(data_registro, 'YYYY-MM-DD') AS data, ${colunas}
        FROM ${T}consumo_diario
       WHERE loc_ref = $1 AND data_registro >= $2::date AND data_registro <= $3::date)
     ORDER BY data`,
    [loc, inicio, fim]
  )
  const alvo = new Set(ordenados)
  const consumoAnterior: Record<string, number | null> = {}
  let anterior: Linha | null = null
  for (const l of linhas) {
    const data = String(l.data)
    if (!alvo.has(mesDe(data))) {
      // Linha de antes do período: só serve de "dia anterior".
      for (const { campo } of CAMPOS) consumoAnterior[campo] = num(l[`${campo}_consumo`])
      anterior = l
      continue
    }
    const seguido = anterior !== null && String(anterior.data) === somaDias(data, -1)
    const sets: string[] = []
    const params: unknown[] = []
    for (const { campo, u } of CAMPOS) {
      let consumo: number | null
      let evo: number | null
      if (cfg.lancarConsumo[u]) {
        consumo = num(l[`${campo}_consumo`])
        evo = anterior === null ? null : evolucao(consumo, consumoAnterior[campo] ?? null)
      } else {
        const atual = num(l[`${campo}_leitura`])
        const ant = seguido && anterior ? num(anterior[`${campo}_leitura`]) : null
        consumo = atual !== null && ant !== null ? Math.round((atual - ant) * 100) / 100 : null
        evo = seguido ? evolucao(consumo, consumoAnterior[campo] ?? null) : null
        params.push(consumo)
        sets.push(`${campo}_consumo = $${params.length}::numeric`)
      }
      params.push(evo)
      sets.push(`${campo}_evolucao = $${params.length}::numeric`)
      consumoAnterior[campo] = consumo
    }
    params.push(Number(l.id))
    await tx.unsafe(
      `UPDATE ${T}consumo_diario SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params
    )
    anterior = l
  }

  // Resumo do mês (R5): soma dos consumos; o faturamento guardado não é tocado.
  for (const mes of ordenados) {
    const [a, m] = mes.split('-').map(Number)
    const [s] = await tx<Linha[]>`
      SELECT COUNT(*)::int AS dias,
             COALESCE(SUM(energia_consumo), 0) AS energia, COALESCE(SUM(agua_consumo), 0) AS agua,
             COALESCE(SUM(gas_cozinha_consumo), 0) AS gas_cozinha,
             COALESCE(SUM(gas_ar_consumo), 0) AS gas_ar
        FROM acompanhamento_consumos.consumo_diario
       WHERE loc_ref = ${loc} AND ano = ${a} AND mes = ${m}`
    const [existe] = await tx`
      SELECT id FROM acompanhamento_consumos.consumo_resumo_mensal
       WHERE loc_ref = ${loc} AND ano = ${a} AND mes = ${m}`
    if (Number(s.dias) === 0 && !existe) continue
    await tx`
      INSERT INTO acompanhamento_consumos.consumo_resumo_mensal
             (loc_ref, ano, mes, energia, agua, gas_cozinha, gas_ar_cond, usuario)
      VALUES (${loc}, ${a}, ${m}, ${s.energia}, ${s.agua}, ${s.gas_cozinha}, ${s.gas_ar}, ${usuario})
      ON CONFLICT (loc_ref, ano, mes) DO UPDATE
         SET energia = EXCLUDED.energia, agua = EXCLUDED.agua,
             gas_cozinha = EXCLUDED.gas_cozinha, gas_ar_cond = EXCLUDED.gas_ar_cond,
             usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP`
  }
}

/** Meses a recalcular: os tocados e o seguinte de cada um, até o mês atual. */
function mesesParaRecalcular(datas: string[]): string[] {
  const atual = mesDe(hojeSP())
  const out = new Set<string>()
  for (const d of datas) {
    out.add(mesDe(d))
    const seg = mesSeguinte(mesDe(d))
    if (seg <= atual) out.add(seg)
  }
  return [...out].sort()
}

// ── Auditoria ──────────────────────────────────────────────────────────────

type Retrato = Record<string, { rotulo: string; valor: string }>

const NAO_INFORMADO = 'Não informado'
const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))

/** O que a pessoa lançou no dia, para o antes → depois da auditoria. */
async function retratoDoDia(tx: Sql, id: number, cfg: Config): Promise<Retrato | null> {
  const colunas = CAMPOS.flatMap((c) => [`${c.campo}_leitura`, `${c.campo}_consumo`]).join(', ')
  const [l] = await tx.unsafe<Linha[]>(
    `SELECT to_char(data_registro, 'YYYY-MM-DD') AS data, to_char(hora_registro, 'HH24:MI') AS hora,
            responsavel, ${colunas}
       FROM ${T}consumo_diario WHERE id = $1`,
    [id]
  )
  if (!l) return null
  const r: Retrato = {
    data_registro: { rotulo: 'Data', valor: txt(l.data) },
    hora_registro: { rotulo: 'Hora do registro', valor: txt(l.hora) },
    responsavel: { rotulo: 'Responsável', valor: txt(l.responsavel) },
  }
  for (const { campo, u } of CAMPOS) {
    const relogio = campo !== PREFIXO[u]
    if (relogio && !(u === 'agua' ? cfg.multiAgua : cfg.multiGasCozinha)) continue
    const tipo = cfg.lancarConsumo[u] ? 'consumo' : 'leitura'
    const nome = relogio
      ? u === 'agua'
        ? cfg.nomesAgua[Number(campo.slice(-1)) - 1]
        : cfg.nomesGas[Number(campo.slice(-1)) - 1]
      : ROTULO[campo]
    r[`${campo}_${tipo}`] = { rotulo: `${nome} - ${tipo}`, valor: txt(num(l[`${campo}_${tipo}`])) }
  }
  if (cfg.multiEnergia) {
    const med = await tx<Linha[]>`
      SELECT m.nome, x.leitura, x.consumo, m.lancar_consumo
        FROM acompanhamento_consumos.consumo_diario_energia_medidores x
        JOIN acompanhamento_consumos.consumo_energia_medidores m ON m.id = x.medidor_id
       WHERE x.consumo_diario_id = ${id} ORDER BY m.ordem, m.id`
    r.energia_medidores = {
      rotulo: 'Medidores internos de energia',
      valor:
        med.length === 0
          ? NAO_INFORMADO
          : med
              .map((m) => `${m.nome}: ${num(m.lancar_consumo ? m.consumo : m.leitura) ?? '—'}`)
              .join(' | '),
    }
  }
  return r
}

function mudancas(antes: Retrato | null, depois: Retrato | null) {
  const chaves = new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})])
  const out: { field: string; label: string; before: string; after: string }[] = []
  for (const k of chaves) {
    const a = antes?.[k]?.valor ?? NAO_INFORMADO
    const d = depois?.[k]?.valor ?? NAO_INFORMADO
    if (a !== d)
      out.push({ field: k, label: (depois?.[k] ?? antes?.[k])?.rotulo ?? k, before: a, after: d })
  }
  return out
}

async function registrarEvento(
  tx: Sql,
  loc: string,
  usuario: string,
  acao: string,
  resumo: string,
  detalhes: unknown
) {
  await tx`
    INSERT INTO acompanhamento_consumos.consumo_auditoria_eventos
           (loc_ref, usuario, tela, acao, status, resumo, detalhes)
    VALUES (${loc}, ${usuario}, 'diario', ${acao}, 'sucesso', ${resumo},
            ${JSON.stringify(detalhes)}::text::jsonb)`
}

// ── Trava de teste e erros ─────────────────────────────────────────────────

/**
 * Trava de teste (padrão 12, FECHADA POR PADRÃO desde a 0.2.1 — devolutiva do time do Portal GIA,
 * rodada 2). Homologação e produção usam o MESMO DW, então esquecer a configuração nunca pode
 * abrir a gravação. `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE`:
 * - ausente ou vazia: só a loja de teste grava, a do código `lab cb` no DW (TS2 da
 *   `999.CB TECH HOMOLOG`, o mesmo em todo ambiente); as outras recebem 403;
 * - id numérico da Empresa (homologação): só essa Empresa grava;
 * - `producao`: todas as lojas gravam (produção);
 * - outro valor: recusa toda gravação (503, motivo no log).
 * Declarada no `config.secrets` (fim do arquivo): é o `secrets_required` que o `gia install`
 * mostra ao time GIA para cadastrar em cada ambiente.
 */
function travaDeTeste(empresaId: number, loc: string): void {
  const valor = envOptional('ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE')?.trim().toLowerCase() ?? ''
  if (valor === 'producao') return
  let liberada: boolean
  if (valor === '') {
    liberada = loc.trim().toLowerCase() === LOJA_DE_TESTE
    if (!liberada)
      console.error(
        `${MODULO} ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE não definida: só a loja de teste (${LOJA_DE_TESTE}) grava. Em produção, defina "producao".`
      )
  } else {
    const permitida = /^\d+$/.test(valor) ? Number(valor) : NaN
    if (!Number.isSafeInteger(permitida) || permitida <= 0) {
      console.error(
        `${MODULO} ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE inválida (esperado o id numérico da Empresa ou "producao"); gravação recusada.`
      )
      throw new HttpError(
        503,
        'Gravação desativada neste ambiente: a loja de teste está mal configurada. Avise o time do Portal GIA.'
      )
    }
    liberada = empresaId === permitida
  }
  if (!liberada) {
    throw new HttpError(
      403,
      'Este ambiente é de teste: o lançamento só é gravado na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
    )
  }
}

function erroDeBanco(e: unknown): never {
  if (e instanceof HttpError) throw e
  const err = e as { code?: string; constraint_name?: string; message?: string }
  if (typeof err?.code !== 'string') {
    // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
    // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
    console.error(`${MODULO} falha antes de chegar ao banco:`, e)
    throw new HttpError(
      503,
      'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
    )
  }
  console.error(`${MODULO} erro ao gravar o diário no DW:`, e)
  if (err.code === '42P01' || err.code === '42703')
    throw new HttpError(
      503,
      'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
    )
  if (err.code === '23505')
    throw new HttpError(
      409,
      'Já existe um lançamento nesse dia. Atualize a tela e edite o dia na tabela.'
    )
  if (err.code === '22003')
    throw new HttpError(
      422,
      'Um dos números é grande demais para ser gravado. Confira as leituras.'
    )
  if (err.code === '57014')
    throw new HttpError(504, 'O banco demorou demais para gravar. Tente de novo em alguns minutos.')
  throw new HttpError(
    503,
    'Não foi possível gravar agora (falha no banco de dados). Tente de novo em alguns minutos; se continuar, avise o suporte.'
  )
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

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.lancar')
  const body = (ctx.body ?? {}) as Partial<Record<string, unknown>>
  const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
  // Antes de qualquer acesso ao banco.
  travaDeTeste(empresaId, loc)
  const user = await ctx.user()
  const usuario = (user.email || user.id).slice(0, 60)
  const acao = body.acao

  // Validação do corpo inteiro antes da transação.
  let dias: DiaValidado[] = []
  let idExcluir = 0
  if (acao === 'salvar') {
    dias = [validarDia(body.dia, 'Lançamento')]
  } else if (acao === 'importar') {
    if (!Array.isArray(body.dias) || body.dias.length === 0)
      throw new HttpError(422, 'A planilha não tem dias para importar.')
    if (body.dias.length > MAX_DIAS_IMPORTACAO)
      throw new HttpError(422, `Importe no máximo ${MAX_DIAS_IMPORTACAO} dias de uma vez.`)
    // Data repetida: vale a última (R23).
    const porData = new Map<string, DiaValidado>()
    body.dias.forEach((d, i) => {
      const v = validarDia(d, `Linha ${i + 1}`)
      porData.set(v.data, { ...v, id: null })
    })
    dias = [...porData.values()].sort((a, b) => a.data.localeCompare(b.data))
  } else if (acao === 'excluir') {
    idExcluir = Number(body.id)
    if (!Number.isSafeInteger(idExcluir) || idExcluir <= 0)
      throw new HttpError(422, 'Lançamento inválido.')
  } else {
    throw new HttpError(422, 'Ação inválida.')
  }

  try {
    const db = (await getDbClient()) as unknown as Db
    return await db.begin(async (tx) => {
      await tx`SET LOCAL statement_timeout = '25s'`
      await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`
      const cfg = await lerConfig(tx, loc)

      if (acao === 'excluir') {
        const [l] = await tx<Linha[]>`
          SELECT id, to_char(data_registro, 'YYYY-MM-DD') AS data
            FROM acompanhamento_consumos.consumo_diario WHERE id = ${idExcluir} AND loc_ref = ${loc}`
        if (!l) throw new HttpError(404, 'Este lançamento não existe mais. Atualize a tela.')
        const data = String(l.data)
        const antes = await retratoDoDia(tx, idExcluir, cfg)
        await tx`DELETE FROM acompanhamento_consumos.consumo_diario_energia_medidores
                  WHERE consumo_diario_id = ${idExcluir}`
        await tx`DELETE FROM acompanhamento_consumos.consumo_diario WHERE id = ${idExcluir}`
        await refazerLeiturasDerivadas(tx, loc, data, cfg)
        const meses = mesesParaRecalcular([data])
        await recalcularMeses(tx, loc, meses, cfg, usuario)
        await registrarEvento(
          tx,
          loc,
          usuario,
          'exclusao',
          `Lançamento de ${fmtBR(data)} excluído.`,
          {
            id: idExcluir,
            data,
            changes: mudancas(antes, null),
          }
        )
        return { gravados: 1, meses }
      }

      if (acao === 'importar') {
        for (const d of dias) await gravarDia(tx, loc, d, cfg, usuario, null)
        await refazerLeiturasDerivadas(tx, loc, dias[0].data, cfg)
        const meses = mesesParaRecalcular(dias.map((d) => d.data))
        await recalcularMeses(tx, loc, meses, cfg, usuario)
        await registrarEvento(
          tx,
          loc,
          usuario,
          'importacao_lote',
          `Importação da planilha com ${dias.length} lançamento(s), de ${fmtBR(dias[0].data)} a ${fmtBR(dias[dias.length - 1].data)}.`,
          { quantidade: dias.length, meses: [...new Set(dias.map((d) => mesDe(d.data)))] }
        )
        return { gravados: dias.length, meses }
      }

      // salvar
      const d = dias[0]
      const [a, m, di] = d.data.split('-').map(Number)
      const [noDia] = await tx<Linha[]>`
        SELECT id FROM acompanhamento_consumos.consumo_diario
         WHERE loc_ref = ${loc} AND ano = ${a} AND mes = ${m} AND dia = ${di}`
      const idNoDia = noDia ? Number(noDia.id) : null
      let dataAntiga: string | null = null
      if (d.id !== null) {
        const [atual] = await tx<Linha[]>`
          SELECT to_char(data_registro, 'YYYY-MM-DD') AS data
            FROM acompanhamento_consumos.consumo_diario WHERE id = ${d.id} AND loc_ref = ${loc}`
        if (!atual) throw new HttpError(404, 'Este lançamento não existe mais. Atualize a tela.')
        dataAntiga = String(atual.data)
        if (idNoDia !== null && idNoDia !== d.id)
          throw new HttpError(
            409,
            `Já existe outro lançamento em ${fmtBR(d.data)}. Edite aquele dia ou escolha outra data.`
          )
      } else if (idNoDia !== null && body.substituir !== true) {
        throw new HttpError(
          409,
          `Já existe um lançamento em ${fmtBR(d.data)}. Confirme para substituir ou edite o dia na tabela.`
        )
      }
      const idAntes = d.id ?? idNoDia
      const antes = idAntes !== null ? await retratoDoDia(tx, idAntes, cfg) : null
      const id = await gravarDia(tx, loc, d, cfg, usuario, d.id)
      const desde = dataAntiga !== null && dataAntiga < d.data ? dataAntiga : d.data
      await refazerLeiturasDerivadas(tx, loc, desde, cfg)
      const meses = mesesParaRecalcular(dataAntiga ? [dataAntiga, d.data] : [d.data])
      await recalcularMeses(tx, loc, meses, cfg, usuario)
      const depois = await retratoDoDia(tx, id, cfg)
      await registrarEvento(
        tx,
        loc,
        usuario,
        antes ? 'alteracao' : 'criacao',
        `Lançamento de ${fmtBR(d.data)}${d.responsavel ? ` (${d.responsavel})` : ''} salvo.`,
        { id, changes: mudancas(antes, depois) }
      )
      return { gravados: 1, meses }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

// Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
// prettier-ignore
export const config = { secrets: ['GIA_SERVER_DATABASE_URL', 'ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE'] }
