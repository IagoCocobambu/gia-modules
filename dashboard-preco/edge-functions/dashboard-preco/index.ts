// AUTO-GERADO por `gia pack` — NÃO edite este arquivo.
// Edite os handlers em src/server/<nome>.ts e rode `gia pack` de novo.
// UMA Edge Function por módulo: cada handler é despachado pela rota
//   POST /functions/v1/<moduleId>/<nome>
// (ou pelo campo `__handler` no body, como fallback).
// deno-lint-ignore-file

type GiaUser = { id: string; email?: string }
type EmpresaScope = { all: boolean; empresaIds: number[] }
type GiaOperacao = {
  id: number
  ref: string
  nome: string
  empresaId: number
  tipo?: string
  ativo: boolean
  rankings: Record<string, string | null>
  sigla: string | null
  dataAbertura: string | null
  dataFechamento: string | null
  integracoes: GiaIntegracaoOperacao[]
  locRefs: Record<string, string>
  planos: string[]
}
type GiaIntegracaoOperacao = { tipo: string; locRef: string; descricao: string | null }
type GiaEndereco = {
  logradouro: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  cep: string | null
  cidade: string | null
  uf: string | null
  tipoLocalizacao: string | null
}
type GiaEc = { ec: string; tipo: 'maquineta' | 'link' | 'ecommerce' | null; ativo: boolean }
type GiaEcAlterado = GiaEc & { empresaId: number; alterado: boolean }
type GiaPerfilUsuario = {
  id: string
  email?: string
  nome: string | null
  legacyUserId: string | null
}
type GiaEmpresa = {
  id: number
  nome: string
  razaoSocial: string
  cnpj: string
  tipoRegistro: 'empresa' | 'propriedade'
  icmsVinho: number
  ativo: boolean
  locRefs: Record<string, string>
  ecs: GiaEc[]
  endereco: GiaEndereco
  coordenadas: { latitude: number; longitude: number } | null
  regiao: string | null
  regiaoCb: string | null
  ehMatriz: boolean
  empresaMatrizId: number | null
  tabelasPreco: { cb: string | null; vasto: string | null; pizza: string | null }
  couvert: GiaCouvert
}
type GiaCouvert = {
  programacao: number[]
  buffet: number[]
  rvcs: { nome: string; numero: number }[]
}
type GiaArmazem = {
  id: number
  nome: string
  codigo: string
  localEstoque: { id: number; nome: string }
  empresaOdoo: { id: number; nome: string }
  empresaId: number
}
type GiaTextoInput = {
  prompt: string
  instrucoes?: string
  moduleId?: string
}
type GiaTextoSaida = {
  texto: string
  modelo: string
  tokens: { entrada: number; saida: number }
}
type GiaEmailInput = {
  assunto: string
  titulo: string
  subtitulo?: string
  intro?: string
  meta?: { label: string; value: string }[]
  corpoHtml?: string
  nota?: string
}
type PublicServerContext = {
  params: Record<string, string>
  method: string
  url: URL
  ip: string | null
  userAgent: string | null
  body: <B = unknown>() => Promise<B | null>
  html: (corpo: string, init?: { status?: number; headers?: Record<string, string> }) => Response
  json: (dados: unknown, init?: { status?: number }) => Response
  noContent: () => Response
  redirect: (destino: string, status?: 302 | 307 | 308) => Response
}
type PublicServerHandler = (ctx: PublicServerContext) => Response | Promise<Response>
type GiaCredencial = {
  baseUrl: string
  token: string
  expiresAt: string | null
  escopo: string
  parametros: Record<string, string>
}
type ServerContext<B = unknown> = {
  body: B
  headers: Headers
  enviarEmail: (input: GiaEmailInput) => Promise<{ enviadoPara: string }>
  credencial: (integracao: string, opts?: { escopo?: string }) => Promise<GiaCredencial>
  gerarTexto: (input: GiaTextoInput) => Promise<GiaTextoSaida>
  user: () => Promise<GiaUser>
  hasPermission: (permission: string) => Promise<boolean>
  requirePermission: (permission: string) => Promise<GiaUser>
  empresaScope: () => Promise<EmpresaScope>
  requireEmpresa: (empresaId: number) => Promise<void>
  empresas: () => Promise<GiaEmpresa[]>
  callModule: <R = unknown>(moduleId: string, handler: string, body?: unknown) => Promise<R>
  perfilUsuario: () => Promise<GiaPerfilUsuario>
  legacyUserId: () => Promise<string | null>
  operacoes: () => Promise<GiaOperacao[]>
  requireOperacao: (ref: string, opcoes?: OpcoesDeOperacao) => Promise<GiaOperacao>
  definirTipoEc: (ec: string, tipo: GiaEc['tipo']) => Promise<GiaEcAlterado>
  armazens: () => Promise<GiaArmazem[]>
  requireArmazem: (armazemId: number) => Promise<GiaArmazem>
  requireDestino: (localEstoqueId: number) => Promise<GiaArmazem>
}
/**
 * Modo da checagem de loja.
 *
 * `'escrita'` (o padrão, e o que todo código existente já faz) exige que a loja
 * esteja no escopo do usuário. `'leitura'` aceita qualquer loja ATIVA do portal —
 * mas só para quem tem a permissão `<moduleId>.ler-rede`; sem ela, cai no
 * comportamento estrito, sem erro diferente.
 */
type OpcoesDeOperacao = { modo?: 'leitura' | 'escrita' }
type ServerHandler<B, R> = (ctx: ServerContext<B>) => R | Promise<R>
function defineHandler<B = unknown, R = unknown>(fn: ServerHandler<B, R>): ServerHandler<B, R> {
  return fn
}
// Par público do `defineHandler`. Precisa existir aqui porque o import do SDK é
// removido na consolidação: sem esta linha, um handler público vira
// `ReferenceError: definePublicHandler is not defined` no boot do worker — e nem
// esbuild nem tsc pegam, porque o erro é de runtime em código gerado.
function definePublicHandler(fn: PublicServerHandler): PublicServerHandler {
  return fn
}
class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}
function env(key: string): string {
  const v = Deno.env.get(key)
  if (v === undefined || v === '') {
    throw new Error(`[gia/server] env "${key}" não definida (secret da Edge Function).`)
  }
  return v
}
function envOptional(key: string): string | undefined {
  const v = Deno.env.get(key)
  return v === undefined || v === '' ? undefined : v
}
// ── Auth: verificação REAL do JWT no GoTrue (mesmo padrão das funções do
// portal). O wrapper rejeita request sem JWT válido ANTES do handler rodar —
// nunca decode manual de token.
async function __giaVerifyUser(req: Request): Promise<GiaUser> {
  const auth = req.headers.get('Authorization') ?? ''
  if (!/^Bearer\s+\S+/i.test(auth)) throw new HttpError(401, 'JWT ausente')
  const res = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: env('SUPABASE_ANON_KEY') },
  })
  if (!res.ok) throw new HttpError(401, 'JWT inválido ou expirado')
  const u = (await res.json()) as { id?: string; email?: string }
  if (!u.id) throw new HttpError(401, 'JWT inválido')
  return { id: u.id, email: u.email }
}
// ── Permissões + escopo: cache materializado do portal (user_permissions_cache),
// lido com service role — o mesmo dado que alimenta a UI, agora imposto no
// server. Uma leitura só serve permissão E escopo de Empresa.
type __GiaCacheRow = {
  effective_permissions?: string[]
  empresa_ids?: number[]
  escopo_todas?: boolean
}
async function __giaCacheRow(userId: string): Promise<__GiaCacheRow> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const res = await fetch(
    `${env('SUPABASE_URL')}/rest/v1/user_permissions_cache?usuario_id=eq.${userId}` +
      `&select=effective_permissions,empresa_ids,escopo_todas`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } }
  )
  if (!res.ok) throw new HttpError(500, 'falha ao consultar permissões do usuário')
  const rows = (await res.json()) as __GiaCacheRow[]
  return rows[0] ?? {}
}
// ── Operações no escopo (gia.operacoes). `Accept-Profile` seleciona o schema
// no PostgREST — sem ele a busca cai em `public` e devolve 404.
// O ranking por área (gia.operacoes_rankings) vem no MESMO embed: sem linha =
// não classificada (a chave fica de fora), `opcao_id` nulo = não se aplica.
async function __giaOperacoes(scope: EmpresaScope): Promise<GiaOperacao[]> {
  if (!scope.all && scope.empresaIds.length === 0) return []
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const filtro = scope.all ? '' : `&empresa_id=in.(${scope.empresaIds.join(',')})`
  const res = await fetch(
    `${env('SUPABASE_URL')}/rest/v1/operacoes?deleted_at=is.null` +
      `&select=operacao_id,operacao_ref,nome_operacao,tipo_operacao,empresa_id,ativo,` +
      `sigla_operacao,data_abertura,data_fechamento,` +
      `operacoes_rankings(rankings_areas(chave,ativo),rankings_opcoes(nome)),` +
      // Vínculos e planos no MESMO embed (alpha.71). Ordenados por `id` pelo
      // mesmo motivo das integrações da Empresa: o primeiro de cada tipo é o
      // `locRefs`, e a escolha não pode depender da ordem do PostgREST.
      `operacoes_integracoes(id,tipo,p_loc_ref,p_descricao,ativo,deleted_at),` +
      `operacoes_planos(tipo,ativo,deleted_at)` +
      `&operacoes_integracoes.order=id&operacoes_planos.order=tipo${filtro}`,
    { headers: { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'gia' } }
  )
  if (!res.ok) throw new HttpError(500, 'falha ao consultar as operações do usuário')
  const rows = (await res.json()) as Array<{
    operacao_id: number
    operacao_ref: string
    nome_operacao: string | null
    tipo_operacao: string | null
    empresa_id: number
    ativo: boolean
    sigla_operacao: string | null
    data_abertura: string | null
    data_fechamento: string | null
    operacoes_rankings?: Array<{
      rankings_areas: { chave: string; ativo: boolean } | null
      rankings_opcoes: { nome: string } | null
    }> | null
    operacoes_integracoes?: Array<{
      id: number
      tipo: string
      p_loc_ref: string | null
      p_descricao: string | null
      ativo: boolean
      deleted_at: string | null
    }> | null
    operacoes_planos?: Array<{ tipo: string; ativo: boolean; deleted_at: string | null }> | null
  }>
  return rows.map((o) => {
    const rankings: Record<string, string | null> = {}
    for (const r of o.operacoes_rankings ?? []) {
      // Área desativada sai do cadastro — não deixar o valor antigo vazar.
      if (!r.rankings_areas?.ativo) continue
      rankings[r.rankings_areas.chave] = r.rankings_opcoes?.nome ?? null
    }
    // Vínculo desativado, excluído ou sem identificador não é identidade válida
    // (mesma regra do `locRefs` da Empresa).
    const integracoes: GiaIntegracaoOperacao[] = []
    const locRefs: Record<string, string> = {}
    for (const i of o.operacoes_integracoes ?? []) {
      const locRef = (i.p_loc_ref ?? '').trim()
      if (!i.ativo || i.deleted_at || !locRef) continue
      integracoes.push({ tipo: i.tipo, locRef, descricao: __giaTexto(i.p_descricao) })
      if (locRefs[i.tipo] === undefined) locRefs[i.tipo] = locRef
    }
    const planos = [
      ...new Set(
        (o.operacoes_planos ?? []).filter((x) => x.ativo && !x.deleted_at).map((x) => x.tipo)
      ),
    ]
    return {
      id: o.operacao_id,
      ref: o.operacao_ref,
      nome: o.nome_operacao ?? o.operacao_ref,
      tipo: o.tipo_operacao ?? undefined,
      empresaId: o.empresa_id,
      ativo: o.ativo,
      rankings,
      sigla: __giaTexto(o.sigla_operacao),
      dataAbertura: o.data_abertura ? o.data_abertura.slice(0, 10) : null,
      dataFechamento: o.data_fechamento ? o.data_fechamento.slice(0, 10) : null,
      integracoes,
      locRefs,
      planos,
    }
  })
}
/** Texto do cadastro: vazio ou só espaços vira `null`. */
function __giaTexto(v: string | null | undefined): string | null {
  const t = (v ?? '').trim()
  return t ? t : null
}
/** Inteiro não negativo escrito só com dígitos (o `miNum` e o número do RVC), ou `null`. */
function __giaInteiro(v: string): number | null {
  const t = v.trim()
  if (!t) return null
  for (const c of t) if (c < '0' || c > '9') return null
  const n = Number(t)
  return Number.isSafeInteger(n) ? n : null
}
/**
 * Configuração de couvert (alpha.72): as colunas do legado, interpretadas como o
 * `FillCdsRvcFromString` do legado — trim em cada parte, item vazio ou não
 * numérico descartado. RVC é `Nome=número`, às vezes com espaço depois da vírgula.
 */
function __giaCouvert(
  progr: string | null | undefined,
  buffet: string | null | undefined,
  rvc: string | null | undefined
): GiaCouvert {
  const numeros = (v: string | null | undefined): number[] => {
    const saida: number[] = []
    for (const parte of (v ?? '').split(',')) {
      const n = __giaInteiro(parte)
      if (n !== null) saida.push(n)
    }
    return saida
  }
  const rvcs: { nome: string; numero: number }[] = []
  for (const parte of (rvc ?? '').split(',')) {
    const i = parte.indexOf('=')
    if (i < 0) continue
    const nome = parte.slice(0, i).trim()
    const numero = __giaInteiro(parte.slice(i + 1))
    if (nome && numero !== null) rvcs.push({ nome, numero })
  }
  return { programacao: numeros(progr), buffet: numeros(buffet), rvcs }
}
/** `numeric` chega como texto pelo PostgREST; só vale com as duas, finitas e fora de 0,0. */
function __giaCoordenadas(
  lat: number | string | null,
  lng: number | string | null
): { latitude: number; longitude: number } | null {
  if (lat === null || lng === null || lat === '' || lng === '') return null
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (latitude === 0 && longitude === 0) return null
  return { latitude, longitude }
}
// ── Empresas no escopo (gia.empresas + gia.empresas_integracoes + gia.empresas_ecs)
// O embed `empresas_integracoes(...)` resolve o de-para de plataforma na MESMA
// ida ao PostgREST — o FK empresa_id já existe, então não é join manual.
async function __giaEmpresas(scope: EmpresaScope): Promise<GiaEmpresa[]> {
  if (!scope.all && scope.empresaIds.length === 0) return []
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const filtro = scope.all ? '' : `&empresa_id=in.(${scope.empresaIds.join(',')})`
  const res = await fetch(
    `${env('SUPABASE_URL')}/rest/v1/empresas?deleted_at=is.null` +
      `&select=empresa_id,cnpj,tipo_registro,razao_social,nome_fantasia,icms_vinho,ativo,` +
      // alpha.71: endereço, coordenadas, regiões, matriz e Tabela Oficial.
      `logradouro,numero,complemento,bairro,cep,cidade,estado,tipo_localizacao,` +
      `latitude,longitude,regiao,regiao_cb,is_matriz,empresa_matriz_id,tabela,tab_vasto,tab_pizza,` +
      // alpha.72: configuração de couvert (códigos PDV e RVCs).
      `couv_progr,couv_buffet,couv_rvc,` +
      `empresas_integracoes(id,tipo,locref,ativo,deleted_at),` +
      // `dados_cielo` fica de fora de propósito: é o cadastro da adquirente, não
      // a identidade do EC.
      `empresas_ecs(ec,tipo,ativo,deleted_at)` +
      // Empresa com DUAS integrações do MESMO tipo existe (a 93, de laboratório,
      // tem dois TS2). Sem ordenar, qual delas sobrava no `locRefs` dependia da
      // ordem que o PostgREST devolvesse — e o BFF podia escolher a outra pra
      // mesma empresa. Ordenado por `id`, as duas pontas concordam. Quem precisa
      // da outra passa `locRef` explícito no handler.
      `&empresas_integracoes.order=id&empresas_ecs.order=id${filtro}`,
    { headers: { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'gia' } }
  )
  if (!res.ok) throw new HttpError(500, 'falha ao consultar as empresas do usuário')
  const rows = (await res.json()) as Array<{
    empresa_id: number
    cnpj: string
    tipo_registro: string | null
    razao_social: string
    nome_fantasia: string | null
    icms_vinho: number | null
    ativo: boolean
    logradouro: string | null
    numero: string | null
    complemento: string | null
    bairro: string | null
    cep: string | null
    cidade: string | null
    estado: string | null
    tipo_localizacao: string | null
    latitude: number | string | null
    longitude: number | string | null
    regiao: string | null
    regiao_cb: string | null
    is_matriz: boolean | null
    empresa_matriz_id: number | null
    tabela: string | null
    tab_vasto: string | null
    tab_pizza: string | null
    couv_progr?: string | null
    couv_buffet?: string | null
    couv_rvc?: string | null
    empresas_integracoes?: Array<{
      id: number
      tipo: string
      locref: string
      ativo: boolean
      deleted_at: string | null
    }> | null
    empresas_ecs?: Array<{
      ec: string
      tipo: GiaEc['tipo']
      ativo: boolean
      deleted_at: string | null
    }> | null
  }>
  return rows.map((e) => {
    const locRefs: Record<string, string> = {}
    for (const i of e.empresas_integracoes ?? []) {
      // Integração desativada ou excluída não é identidade válida — deixar
      // vazar aqui faria o módulo escrever numa loja que saiu da plataforma.
      if (!i.ativo || i.deleted_at) continue
      // PRIMEIRO vence (a lista vem ordenada por id). Tem que ser o primeiro, e
      // não o último, pra bater com o `order by i.id limit 1` do BFF — se as
      // duas pontas escolhessem lados opostos, a mesma empresa responderia
      // lojas diferentes conforme quem perguntasse.
      if (locRefs[i.tipo] === undefined) locRefs[i.tipo] = i.locref
    }
    return {
      id: e.empresa_id,
      nome: e.nome_fantasia || e.razao_social,
      razaoSocial: e.razao_social,
      cnpj: e.cnpj,
      // A coluna é NOT NULL com padrão 'empresa' (0334); o padrão aqui só
      // cobre banco anterior a ela, onde tudo era empresa.
      tipoRegistro: e.tipo_registro === 'propriedade' ? 'propriedade' : 'empresa',
      icmsVinho: e.icms_vinho ?? 0,
      ativo: e.ativo,
      locRefs,
      ecs: (e.empresas_ecs ?? [])
        .filter((x) => !x.deleted_at)
        .map((x) => ({ ec: x.ec, tipo: x.tipo, ativo: x.ativo })),
      endereco: {
        logradouro: __giaTexto(e.logradouro),
        numero: __giaTexto(e.numero),
        complemento: __giaTexto(e.complemento),
        bairro: __giaTexto(e.bairro),
        cep: __giaTexto(e.cep),
        cidade: __giaTexto(e.cidade),
        uf: __giaTexto(e.estado),
        tipoLocalizacao: __giaTexto(e.tipo_localizacao),
      },
      coordenadas: __giaCoordenadas(e.latitude, e.longitude),
      regiao: __giaTexto(e.regiao),
      regiaoCb: __giaTexto(e.regiao_cb),
      ehMatriz: e.is_matriz === true,
      empresaMatrizId: e.empresa_matriz_id ?? null,
      tabelasPreco: {
        cb: __giaTexto(e.tabela),
        vasto: __giaTexto(e.tab_vasto),
        pizza: __giaTexto(e.tab_pizza),
      },
      couvert: __giaCouvert(e.couv_progr, e.couv_buffet, e.couv_rvc),
    }
  })
}
// ── Chamada a handler de OUTRO módulo ───────────────────────────────────────
// Existe porque o `createServerClient` NÃO roda aqui: ele é browser-safe e
// importa o singleton do Supabase, que lê `import.meta.env.VITE_*` na avaliação
// do módulo — o import estoura antes da primeira linha do handler, e nem
// try/catch em volta da chamada pega. Daqui o caminho é este.
//
// Leva o JWT do USUÁRIO: quem o outro módulo autoriza é ele, não este módulo.
async function __giaCallModule(
  moduleId: string,
  handler: string,
  body: unknown,
  req: Request
): Promise<unknown> {
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization')
  if (!auth) throw new HttpError(401, 'requisição sem Authorization')

  let res: Response
  try {
    res = await fetch(`${env('SUPABASE_URL')}/functions/v1/${moduleId}/${handler}`, {
      method: 'POST',
      headers: {
        Authorization: auth,
        apikey: env('SUPABASE_ANON_KEY'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body ?? {}),
    })
  } catch (e) {
    // Outro módulo fora do ar não é erro DESTE handler — 502, não 500.
    throw new HttpError(502, `módulo "${moduleId}" indisponível (${String(e)})`)
  }

  const texto = await res.text()
  let payload: unknown = null
  try {
    payload = texto ? JSON.parse(texto) : null
  } catch {
    payload = null
  }

  if (!res.ok) {
    const msg = (payload as { error?: string } | null)?.error
    // Preserva o status do outro módulo: 403 de escopo tem que continuar 403
    // pro chamador, senão vira 500 e some a causa.
    throw new HttpError(res.status, msg ?? `${moduleId}/${handler}: HTTP ${res.status}`)
  }
  return payload
}
// ── Email (BFF) ─────────────────────────────────────────────────────────────
// Quem fala SMTP é o BFF, não esta função — de propósito. A credencial de SMTP
// fica de um lado só, e o template do portal (moldura, logo, rodapé) mora junto
// com o dos relatórios, então o email de um módulo não diverge do dos outros.
//
// O JWT do usuário vai junto porque É ele que define o destinatário: o BFF lê o
// claim `email` do token e entrega ali. Não há campo de destinatário na chamada.
//
// `BFF_URL` é lido AQUI, não no topo: um módulo que nunca manda email não pode
// quebrar por causa de uma env que não usa.
// ── IA (manage-ai) ──────────────────────────────────────────────────────────
// Quem fala com o provedor é o PORTAL, não esta função — de propósito. A chave
// fica no vault de um lado só, e o gasto entra na mesma medição e nos mesmos
// tetos do resto do portal. Trocar Gemini por Anthropic lá não muda uma linha
// do módulo: a `manage-ai` normaliza os quatro providers no mesmo formato.
//
// Leva o JWT do usuário porque é dele o teto diário que se aplica.
async function __giaGerarTexto(input: GiaTextoInput, req: Request): Promise<GiaTextoSaida> {
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization')
  if (!auth) throw new HttpError(401, 'requisição sem Authorization')

  let res: Response
  try {
    res = await fetch(`${env('SUPABASE_URL')}/functions/v1/manage-ai`, {
      method: 'POST',
      headers: {
        Authorization: auth,
        apikey: env('SUPABASE_ANON_KEY'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'gerar-texto',
        prompt: input?.prompt ?? '',
        instrucoes: input?.instrucoes ?? '',
        module_id: input?.moduleId ?? null,
      }),
    })
  } catch (e) {
    throw new HttpError(502, `serviço de IA indisponível (${String(e)})`)
  }

  const texto = await res.text()
  let payload: unknown = null
  try {
    payload = texto ? JSON.parse(texto) : null
  } catch {
    payload = null
  }
  if (!res.ok) {
    const msg = (payload as { error?: string } | null)?.error
    // Preserva o status: 429 (teto), 503 (sem provider) e 400 (prompt grande
    // demais) são acionáveis pelo módulo, e viram ruído se colapsarem em 500.
    throw new HttpError(res.status, msg ?? `falha ao gerar texto: HTTP ${res.status}`)
  }
  return (payload ?? {}) as GiaTextoSaida
}
// Credencial de integração, vinda do hub de Credenciais do portal.
//
// O módulo NÃO decifra segredo nem guarda env: pede o token e recebe um válido.
// Quem renova é o BFF, que é onde a CREDENTIALS_KEY vive — por isso "token
// vencido" não chega até aqui.
//
// O `modulo` mandado ao BFF é o `__MODULE_ID` deste arquivo, e não algo que o
// handler escolha: é o que impede um módulo de pedir a credencial de outro. O
// BFF ainda checa se a integração autoriza esse módulo.
const __giaCredCache = new Map<string, { valor: GiaCredencial; expiraEm: number }>()
async function __giaCredencial(
  integracao: string,
  opts: { escopo?: string } | undefined,
  req: Request
): Promise<GiaCredencial> {
  const escopo = (opts?.escopo ?? '').trim()
  const chave = `${integracao}|${escopo}`
  // Margem de 60s: o token não pode vencer no meio da chamada que ele autoriza.
  const cacheado = __giaCredCache.get(chave)
  if (cacheado && cacheado.expiraEm > Date.now() + 60_000) return cacheado.valor

  const base = envOptional('BFF_URL')
  if (!base) {
    throw new HttpError(503, 'credencial de integração indisponível (BFF_URL não configurada)')
  }
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization')
  if (!auth) throw new HttpError(401, 'requisição sem Authorization')

  let res: Response
  try {
    res = await fetch(
      `${base.replace(/\/+$/, '')}/integrations/${encodeURIComponent(integracao)}/token`,
      {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ modulo: __MODULE_ID, escopo }),
      }
    )
  } catch (e) {
    throw new HttpError(502, `hub de credenciais indisponível (${String(e)})`)
  }

  const texto = await res.text()
  let payload: unknown = null
  try {
    payload = texto ? JSON.parse(texto) : null
  } catch {
    payload = null
  }
  if (!res.ok) {
    const msg = (payload as { error?: string } | null)?.error
    // Preserva o status: 403 (módulo não autorizado), 503 (integração ausente ou
    // inativa) e 502 (provedor fora) levam a ações diferentes de quem
    // administra, e viram ruído se colapsarem em 500.
    throw new HttpError(res.status, msg ?? `falha ao obter credencial: HTTP ${res.status}`)
  }

  const d = (payload ?? {}) as {
    base_url?: string
    token?: string
    expires_at?: string | null
    escopo?: string
    parametros?: Record<string, unknown> | null
  }
  if (!d.base_url || !d.token) {
    throw new HttpError(502, 'hub de credenciais devolveu resposta incompleta')
  }
  // `parametros`: o que a chamada precisa além do token, nas credenciais de chave
  // de API (no Odoo, `db` e `usuario` = uid do usuário de serviço). Tudo vira texto.
  const parametros: Record<string, string> = {}
  for (const [k, v] of Object.entries(d.parametros ?? {})) {
    if (v !== null && v !== undefined) parametros[k] = String(v)
  }
  const valor: GiaCredencial = {
    baseUrl: d.base_url.replace(/\/+$/, ''),
    token: d.token,
    expiresAt: d.expires_at ?? null,
    escopo: d.escopo ?? escopo,
    parametros,
  }
  // Chave de API não vence (`expires_at` nulo): guarda por 5 minutos, para que
  // uma chave trocada no hub chegue aos módulos sem reiniciar a função.
  const expiraEm = d.expires_at ? Date.parse(d.expires_at) : Date.now() + 5 * 60_000
  __giaCredCache.set(chave, { valor, expiraEm })
  return valor
}
async function __giaEnviarEmail(
  input: GiaEmailInput,
  req: Request
): Promise<{ enviadoPara: string }> {
  const base = envOptional('BFF_URL')
  if (!base) {
    throw new HttpError(503, 'envio de email indisponível (BFF_URL não configurada)')
  }
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization')
  if (!auth) throw new HttpError(401, 'requisição sem Authorization')

  let res: Response
  try {
    res = await fetch(`${base.replace(/\/+$/, '')}/email/enviar`, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(input ?? {}),
    })
  } catch (e) {
    throw new HttpError(502, `serviço de email indisponível (${String(e)})`)
  }

  const texto = await res.text()
  let payload: unknown = null
  try {
    payload = texto ? JSON.parse(texto) : null
  } catch {
    payload = null
  }
  if (!res.ok) {
    const msg = (payload as { error?: string } | null)?.error
    // Preserva o status: 429 (teto) e 400 (corpo grande demais) são acionáveis
    // pelo módulo, e viram ruído se colapsarem em 500.
    throw new HttpError(res.status, msg ?? `falha ao enviar email: HTTP ${res.status}`)
  }
  return (payload ?? {}) as { enviadoPara: string }
}
// ── Tipo do EC (gia.ec_definir_tipo) ───────────────────────────────────────
// Escrita no cadastro de ECs SEM `empresas.editar`. Quem decide é o banco: a
// função exige que ESTE módulo esteja na lista do portal
// (gia.empresas_ecs_modulos_autorizados), que o usuário tenha
// `<moduleId>.ecs-tipo` e que o EC seja de uma loja do escopo dele.
//
// Vai com o JWT do usuário, e não com a service role, por dois motivos: a
// permissão e o escopo conferidos são os dele, e a auditoria registra quem
// alterou. O `p_modulo` é o `__MODULE_ID` deste arquivo — o handler não escolhe.
async function __giaDefinirTipoEc(
  ec: string,
  tipo: GiaEc['tipo'],
  req: Request
): Promise<GiaEcAlterado> {
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization')
  if (!auth) throw new HttpError(401, 'requisição sem Authorization')

  let res: Response
  try {
    res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/ec_definir_tipo`, {
      method: 'POST',
      headers: {
        Authorization: auth,
        apikey: env('SUPABASE_ANON_KEY'),
        'Content-Type': 'application/json',
        'Content-Profile': 'gia',
      },
      body: JSON.stringify({ p_modulo: __MODULE_ID, p_ec: String(ec ?? ''), p_tipo: tipo ?? null }),
    })
  } catch (e) {
    throw new HttpError(502, `cadastro de ECs indisponível (${String(e)})`)
  }

  const texto = await res.text()
  let payload: unknown = null
  try {
    payload = texto ? JSON.parse(texto) : null
  } catch {
    payload = null
  }
  if (!res.ok) {
    const p = (payload ?? {}) as { code?: string; message?: string }
    // O código do Postgres diz o que houve; o status HTTP do PostgREST não
    // distingue "sem permissão" de "EC inexistente" com a precisão necessária.
    const status =
      p.code === '42501' ? 403 : p.code === 'P0002' ? 404 : p.code === '22023' ? 400 : res.status
    throw new HttpError(status, p.message ?? `falha ao alterar o tipo do EC: HTTP ${res.status}`)
  }
  const d = (payload ?? {}) as {
    ec?: string
    tipo?: GiaEc['tipo']
    ativo?: boolean
    empresaId?: number
    alterado?: boolean
  }
  return {
    ec: d.ec ?? String(ec),
    tipo: d.tipo ?? null,
    ativo: d.ativo ?? true,
    empresaId: Number(d.empresaId ?? 0),
    alterado: !!d.alterado,
  }
}
// ── Armazéns do Odoo (odoo.armazens_do_usuario) ────────────────────────────
// O escopo EFETIVO: concedido ao usuário ∩ permitido pelo escopo de lojas atual
// ∩ ativo no Odoo. Quem calcula é o banco; aqui só se lê. Service role com o id
// verificado do usuário — o mesmo caminho do cache de permissões. `Content-Profile`
// seleciona o schema no POST de RPC do PostgREST.
async function __giaArmazens(userId: string): Promise<GiaArmazem[]> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  let res: Response
  try {
    res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/armazens_do_usuario`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Content-Profile': 'odoo',
      },
      body: JSON.stringify({ p_usuario: userId }),
    })
  } catch (e) {
    throw new HttpError(502, `escopo de armazéns indisponível (${String(e)})`)
  }
  if (!res.ok) throw new HttpError(500, 'falha ao consultar os armazéns do usuário')
  const rows = (await res.json()) as Array<{
    armazem_id: number
    nome: string | null
    codigo: string | null
    local_estoque_id: number | null
    local_estoque_nome: string | null
    empresa_odoo_id: number | null
    empresa_odoo_nome: string | null
    empresa_id: number
  }>
  return rows.map((r) => ({
    id: Number(r.armazem_id),
    nome: r.nome ?? '',
    codigo: r.codigo ?? '',
    localEstoque: { id: Number(r.local_estoque_id ?? 0), nome: r.local_estoque_nome ?? '' },
    empresaOdoo: { id: Number(r.empresa_odoo_id ?? 0), nome: r.empresa_odoo_nome ?? '' },
    empresaId: Number(r.empresa_id),
  }))
}
// ── Cadastro do usuário (public.usuarios) ───────────────────────────────────
// O `user()` sai do JWT e não tem nome nem o id legado. Uma ida ao PostgREST,
// memoizada por request pelo __giaBuildContext.
async function __giaPerfilUsuario(user: GiaUser): Promise<GiaPerfilUsuario> {
  const vazio = { id: user.id, email: user.email, nome: null, legacyUserId: null }
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  let res: Response
  try {
    res = await fetch(
      `${env('SUPABASE_URL')}/rest/v1/usuarios?id=eq.${user.id}&select=nome,sobrenome,atributos`,
      { headers: { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'public' } }
    )
  } catch {
    // Cadastro é COMPLEMENTO — o usuário já está autenticado. Falha de rede aqui
    // não pode derrubar o handler; devolve o que o JWT garante.
    return vazio
  }
  if (!res.ok) return vazio
  const rows = (await res.json().catch(() => [])) as Array<{
    nome: string | null
    sobrenome: string | null
    atributos: Record<string, unknown> | null
  }>
  const r = rows[0]
  if (!r) return vazio
  const legado = r.atributos?.['legacy_user_id']
  return {
    id: user.id,
    email: user.email,
    nome: r.nome ? [r.nome, r.sobrenome].filter(Boolean).join(' ') : null,
    legacyUserId: typeof legado === 'string' && legado ? legado : null,
  }
}
function __giaNormRef(ref: unknown): string {
  return String(ref ?? '')
    .trim()
    .toLowerCase()
}
function __giaBuildContext(body: unknown, req: Request, user: GiaUser): ServerContext<unknown> {
  let row: Promise<__GiaCacheRow> | null = null
  const cache = () => (row ??= __giaCacheRow(user.id))
  const hasPermission = (permission: string) =>
    cache().then((r) => (r.effective_permissions ?? []).includes(permission))
  const empresaScope = () =>
    cache().then((r) => ({ all: !!r.escopo_todas, empresaIds: r.empresa_ids ?? [] }))
  let ops: Promise<GiaOperacao[]> | null = null
  const operacoes = () => (ops ??= empresaScope().then(__giaOperacoes))
  let emps: Promise<GiaEmpresa[]> | null = null
  const empresas = () => (emps ??= empresaScope().then(__giaEmpresas))
  const definirTipoEc = async (ec: string, tipo: GiaEc['tipo']) => {
    const r = await __giaDefinirTipoEc(ec, tipo, req)
    // A lista memoizada ficou velha: a próxima leitura busca de novo.
    emps = null
    return r
  }
  let arms: Promise<GiaArmazem[]> | null = null
  const armazens = () => (arms ??= __giaArmazens(user.id))
  // 403 nos dois casos, com a mesma mensagem para inexistente e fora do escopo:
  // quem sonda não descobre quais ids existem no Odoo.
  const requireArmazem = async (armazemId: number) => {
    const id = Number(armazemId)
    const achado = Number.isFinite(id) ? (await armazens()).find((a) => a.id === id) : undefined
    if (!achado) throw new HttpError(403, `armazém "${armazemId}" fora do seu escopo de acesso`)
    return achado
  }
  const requireDestino = async (localEstoqueId: number) => {
    const id = Number(localEstoqueId)
    const achado = Number.isFinite(id)
      ? (await armazens()).find((a) => a.localEstoque.id === id)
      : undefined
    if (!achado)
      throw new HttpError(403, `destino "${localEstoqueId}" fora do seu escopo de acesso`)
    return achado
  }
  let perfil: Promise<GiaPerfilUsuario> | null = null
  const perfilUsuario = () => (perfil ??= __giaPerfilUsuario(user))
  const legacyUserId = () => perfilUsuario().then((p) => p.legacyUserId)
  return {
    body,
    headers: req.headers,
    enviarEmail: (input: GiaEmailInput) => __giaEnviarEmail(input, req),
    credencial: (integracao: string, opts?: { escopo?: string }) =>
      __giaCredencial(integracao, opts, req),
    gerarTexto: (input: GiaTextoInput) => __giaGerarTexto(input, req),
    empresas,
    definirTipoEc,
    armazens,
    requireArmazem,
    requireDestino,
    callModule: <R>(moduleId: string, handler: string, b?: unknown) =>
      __giaCallModule(moduleId, handler, b, req) as Promise<R>,
    perfilUsuario,
    legacyUserId,
    user: () => Promise.resolve(user),
    hasPermission,
    requirePermission: async (permission: string) => {
      if (!(await hasPermission(permission))) {
        throw new HttpError(403, `permissão "${permission}" necessária`)
      }
      return user
    },
    empresaScope,
    requireEmpresa: async (empresaId: number) => {
      const s = await empresaScope()
      if (!s.all && !s.empresaIds.includes(empresaId)) {
        throw new HttpError(403, 'empresa fora do seu escopo de acesso')
      }
    },
    operacoes,
    requireOperacao: async (ref: string, opcoes?: OpcoesDeOperacao) => {
      const alvo = __giaNormRef(ref)
      if (!alvo) throw new HttpError(400, 'loja não informada')

      // Modo de LEITURA: alcança qualquer loja ativa do portal, e não só o
      // escopo do usuário. Não é o módulo que decide — é a permissão
      // `<moduleId>.ler-rede`, concedida por administrador do portal a quem
      // deve enxergar a rede inteira.
      //
      // Sem a permissão, cai no caminho estrito de propósito: quem não a tem
      // recebe exatamente o que receberia se o modo não existisse, com a mesma
      // mensagem. Um erro próprio ("você não tem ler-rede") contaria a quem
      // sonda que existe um modo mais amplo e quem o tem.
      if (opcoes?.modo === 'leitura' && (await hasPermission(`${__MODULE_ID}.ler-rede`))) {
        const todas = await __giaOperacoes({ all: true, empresaIds: [] })
        const achada = todas.find((o) => __giaNormRef(o.ref) === alvo)
        if (achada) return achada
        // Loja inexistente no portal responde igual a loja fora do escopo: quem
        // pode ler a rede não precisa saber quais refs existem e quais não.
        throw new HttpError(403, `loja "${ref}" fora do seu escopo de acesso`)
      }

      const found = (await operacoes()).find((o) => __giaNormRef(o.ref) === alvo)
      if (!found) throw new HttpError(403, `loja "${ref}" fora do seu escopo de acesso`)
      return found
    },
  }
}

import postgres from 'https://esm.sh/postgres@3.4.5'
let __sqlClient: ReturnType<typeof postgres> | null = null
function __getClient() {
  if (!__sqlClient) __sqlClient = postgres(env('GIA_SERVER_DATABASE_URL'))
  return __sqlClient
}
function sql<T = unknown[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T> {
  return Promise.resolve(__getClient()(strings, ...params) as unknown as Promise<T>)
}
function getDbClient() {
  return Promise.resolve(__getClient())
}

const __giaHandlers: Record<string, ServerHandler<unknown, unknown>> = {}
const __giaPublicHandlers: Record<string, PublicServerHandler> = {}
const __giaPublicRotas: { handler: string; segmentos: string[]; methods: string[] }[] = []

// ─── src/server/consumo.ts ──────────────────────────────────────────────
__giaHandlers['consumo'] = (() => {
  // Análise de Consumo (docs/conceito.md §15): por LOJA (operação escolhida) e item, no período
  // da barra, a quantidade consumida e o faturamento da loja; a tela divide um pelo outro
  // (consumo por R$ 1 mi faturado, A2).
  // - A1: o item é o produto de verdade (`indice_formatado` + `descricao_indice`, R1) — a
  //   consulta do painel usava o `nivel_2`, que nas lojas Vasto traz o nome do catálogo CB
  //   (“2.3 FILÉ DE DOURADO” era SALMÃO INTEIRO em 17.VST RECIFE);
  // - A3: só os itens que a loja consumiu (quantidade > 0);
  // - A4: faturamento da loja = soma, nos meses do período, do faturamento do mês (o do Plano de
  //   Contas, §20, repetido em toda linha de item: conta-se uma vez por loja e mês);
  // - marca do item como nas outras abas (R12): CB, Vasto ou as duas, pelas lojas escolhidas.
  // Ficam fora a loja de teste, as linhas de total e as de categoria.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  /** Uma operação escolhida, como a tela a manda em `lojas` (nome e região para as de fora do escopo). */
  interface LojaDoPedido {
    ref: string
    nome: string
    regiao: string
  }

  interface Body {
    de: string
    ate: string
    /** As refs das operações escolhidas (`ctx.operacoes()`). */
    operacoes: string[]
    /** As escolhidas com nome e região (só valem fora do escopo, com `.ler-rede`). */
    lojas?: LojaDoPedido[]
  }

  type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

  interface ItemConsumido {
    categoria: string
    categoriaNome: string
    indice: string
    descricao: string
    marca: Marca
    medida: string
    quantidade: number
  }

  interface LojaConsumo {
    loja: string
    /** Faturamento da loja no período (`null` = o DW não tem). */
    faturamento: number | null
    itens: ItemConsumido[]
  }

  interface Resposta {
    de: string
    ate: string
    /** Pela ordem do número da loja. */
    lojas: LojaConsumo[]
  }

  const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
  const LOJA_VASTO = '(VST|VASTO)'
  const TIMEOUT_MS = 30_000

  /**
   * As operações pedidas: as refs (a `loc_ref` dos planos — docs/conceito.md §20) e o nome de cada
   * uma. Valem as do escopo do usuário (`ctx.operacoes()`, com o nome do cadastro) e, só para quem
   * tem `dashboard-preco.ler-rede` (`rede` não nulo), as de fora dele, com o nome que a tela mandou
   * em `lojas` — a lista da rede vem das RPCs do portal, porque a SDK não tem modo amplo para
   * LISTAR (o mesmo caminho do Dashboard de Contas). Ref inventada não abre nada: é só chave de
   * busca no DW, que não acha plano. Nenhuma → 422; alguma fora do alcance → 403.
   *
   * ⚠️ DUPLICADA nos cinco handlers de propósito (cada um é empacotado sozinho): mudou aqui, muda
   * nos cinco.
   */
  function operacoesEscolhidas(
    pedidas: unknown,
    escopo: Array<{ ref: string; nome: string }>,
    rede: Map<string, LojaDoPedido> | null
  ): { refs: string[]; nomes: string[] } {
    if (!Array.isArray(pedidas) || pedidas.length === 0)
      throw new HttpError(422, 'Escolha ao menos uma operação.')
    const porRef = new Map(escopo.map((o) => [o.ref.trim().toLowerCase(), o.nome.trim()]))
    const refs: string[] = []
    const nomes: string[] = []
    for (const ref of new Set(pedidas.map((p) => String(p).trim().toLowerCase()))) {
      const nome = porRef.get(ref) ?? rede?.get(ref)?.nome
      if (nome === undefined || !ref)
        throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
      refs.push(ref)
      nomes.push(nome || ref)
    }
    return { refs, nomes }
  }

  /**
   * As lojas que a tela mandou (`lojas`), pela ref normalizada — só para quem tem
   * `dashboard-preco.ler-rede`; sem a chave, `null`, e a consulta fica no escopo.
   */
  async function lojasDaRede(ctx: {
    body: { lojas?: unknown } | undefined
    hasPermission: (permission: string) => Promise<boolean>
  }): Promise<Map<string, LojaDoPedido> | null> {
    if (!(await ctx.hasPermission('dashboard-preco.ler-rede'))) return null
    const out = new Map<string, LojaDoPedido>()
    for (const l of Array.isArray(ctx.body?.lojas) ? ctx.body.lojas : []) {
      const ref = String((l as { ref?: unknown })?.ref ?? '')
        .trim()
        .toLowerCase()
      if (!ref || ref.length > 40) continue
      out.set(ref, {
        ref,
        nome:
          String((l as { nome?: unknown }).nome ?? '')
            .trim()
            .slice(0, 120) || ref,
        regiao: String((l as { regiao?: unknown }).regiao ?? '')
          .trim()
          .slice(0, 20),
      })
    }
    return out
  }

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(
            new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')
          ),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[dashboard-preco] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  function numero(v: number | string | null): number | null {
    if (v === null) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  function partesDaCategoria(nivel1: string): [string, string] {
    const m = /^\s*(\d+)\s+(.*)$/.exec(nivel1)
    return m ? [m[1], m[2].trim()] : ['', nivel1.trim()]
  }

  const numeroDaLoja = (loja: string) =>
    Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

  function compararItens(a: ItemConsumido, b: ItemConsumido): number {
    const ca = Number(a.categoria) || Number.POSITIVE_INFINITY
    const cb = Number(b.categoria) || Number.POSITIVE_INFINITY
    if (ca !== cb) return ca - cb
    const pa = a.indice.split('.').map(Number)
    const pb = b.indice.split('.').map(Number)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] ?? -1) - (pb[i] ?? -1)
      if (Number.isFinite(d) && d !== 0) return d
    }
    return (
      a.indice.localeCompare(b.indice, 'pt-BR', { numeric: true }) ||
      a.descricao.localeCompare(b.descricao, 'pt-BR')
    )
  }

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('dashboard-preco.ler')
    const de = String(ctx.body?.de ?? '')
    const ate = String(ctx.body?.ate ?? '')
    const mDe = MES.exec(de)
    const mAte = MES.exec(ate)
    if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
    const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
    const fim = Number(mAte[1]) * 100 + Number(mAte[2])
    const escolha = operacoesEscolhidas(
      ctx.body?.operacoes,
      await ctx.operacoes(),
      await lojasDaRede(ctx)
    )

    const linhas = await consultar(
      'análise de consumo',
      () => sql<
        Array<{
          loja: string
          nivel_1: string
          indice: string
          descricao: string
          medida: string | null
          quantidade: string | null
          em_cb: boolean
          em_vasto: boolean
          faturamento: string | null
        }>
      >`
        with base as (
          select loja, mes, ano, nivel_1, indice_formatado as idx, descricao_indice as d, medida,
                 quantidade, faturamento
          from (
            -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
            -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
            -- quantidade vazios contam como zero.
            select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                   coalesce(o.nome, p.loc_ref) as loja,
                   g.indice_formatado || ' ' || g.descricao as nivel_1,
                   i.indice_formatado, i.descricao as descricao_indice, i.medida,
                   coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                   r.marca,
                   f.faturamento
            from plano_preco.planos p
            join plano_preco.resumo r on r.plano_id = p.plano_id
            join plano_preco.indices i on i.indice = r.indice and not i.is_group
            left join plano_preco.indices g
              on g.is_group and g.tipo_operacao = i.tipo_operacao
             and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
            left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
              on o.ref = lower(trim(p.loc_ref))
            left join (
              select cp.loc_ref, cp.ano, cp.mes, max(cr.valor) as faturamento
              from plano_conta.planos cp
              join plano_conta.resumo cr on cr.plano_id = cp.id and cr.indice = 1000
              where cp.is_last and cp.deletado_em is null
              group by cp.loc_ref, cp.ano, cp.mes
            ) f on f.loc_ref = p.loc_ref and f.ano = p.ano and f.mes = p.mes
            where p.is_last and p.deletado_em is null
              and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
              -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
              and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
          ) as fato
          where ano * 100 + mes between ${inicio} and ${fim}
            and loc_ref = any(${escolha.refs})
        ),
        fat as (
          select loja, sum(f) as faturamento
          from (select loja, ano, mes, max(faturamento) as f from base group by loja, ano, mes) m
          group by loja
        ),
        marca as (
          select idx, d, bool_or(loja !~* ${LOJA_VASTO}) as em_cb, bool_or(loja ~* ${LOJA_VASTO}) as em_vasto
          from base group by idx, d
        )
        select b.loja, b.nivel_1, b.idx as indice, b.d as descricao,
               max(nullif(b.medida, '')) as medida, sum(b.quantidade) as quantidade,
               bool_or(m.em_cb) as em_cb, bool_or(m.em_vasto) as em_vasto,
               max(f.faturamento) as faturamento
        from base b
        join marca m using (idx, d)
        join fat f using (loja)
        group by b.loja, b.nivel_1, b.idx, b.d
        having sum(b.quantidade) > 0
      `
    )

    const porLoja = new Map<string, LojaConsumo>()
    for (const l of linhas) {
      const nome = (l.loja ?? '').trim()
      let loja = porLoja.get(nome)
      if (!loja) {
        const f = numero(l.faturamento)
        loja = { loja: nome, faturamento: f !== null && f > 0 ? f : null, itens: [] }
        porLoja.set(nome, loja)
      }
      const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
      loja.itens.push({
        categoria,
        categoriaNome,
        indice: (l.indice ?? '').trim(),
        descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
        marca: l.em_cb && l.em_vasto ? 'CB e Vasto' : l.em_vasto ? 'Vasto' : 'CB',
        medida: (l.medida ?? '').trim(),
        quantidade: numero(l.quantidade) ?? 0,
      })
    }
    const lojas = [...porLoja.values()].sort(
      (a, b) => numeroDaLoja(a.loja) - numeroDaLoja(b.loja) || a.loja.localeCompare(b.loja, 'pt-BR')
    )
    for (const l of lojas) l.itens.sort(compararItens)
    return { de, ate, lojas }
  })

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/grafico-lojas.ts ────────────────────────────────────────
__giaHandlers['grafico-lojas'] = (() => {
  // Gráfico Comparativo (Lojas) (docs/conceito.md §17): POR ITEM (GL1 — o painel tirava uma
  // média só de todos os itens e unidades), para cada loja escolhida: o preço médio pago (média
  // dos preços > 0, só os meses com compra), o mínimo, o máximo e os meses com compra; a média
  // das lojas (todos os preços > 0 do item — como o preço médio pago do Comparativo, C2) e o
  // melhor e o pior preço com a loja, os meses e as marcas (regras M1/M2 da Análise Marcas).
  // Devolve TODOS os itens de uma vez (~120 × ~94 lojas): trocar o item na tela é imediato.
  // Desde 03/12/2026 cada loja traz também a quantidade, o pago e o "pelo melhor preço da rede"
  // (o cartão Preço do item nas lojas da Visão geral — conceito §22.1) e o preço do primeiro e do
  // último mês com compra (a variação no período); cada item traz o preço médio da REDE inteira
  // (03/12/2026).
  // Ficam fora a loja de teste, as linhas de total e as de categoria.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  /** Uma operação escolhida, como a tela a manda em `lojas` (nome e região para as de fora do escopo). */
  interface LojaDoPedido {
    ref: string
    nome: string
    regiao: string
  }

  interface Body {
    de: string
    ate: string
    /** As refs das operações escolhidas (`ctx.operacoes()`). */
    operacoes: string[]
    /** As escolhidas com nome e região (só valem fora do escopo, com `.ler-rede`). */
    lojas?: LojaDoPedido[]
  }

  type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

  interface PrecoNaLoja {
    loja: string
    medio: number
    minimo: number
    maximo: number
    /** Meses com compra no período. */
    meses: number
    /** Quantidade comprada e o pago (preço × quantidade) no período. */
    quantidade: number
    pago: number
    /**
     * O que as mesmas compras custariam pelo MENOR preço da rede no mês (todas as lojas, não só
     * as escolhidas), × quantidade — a mesma conta do gasto a mais da Visão geral (VG2).
     */
    pelo: number
    /**
     * O preço do primeiro e do último mês com compra no período: Σ preço × quantidade ÷ Σ
     * quantidade do mês (sem quantidade, a média dos preços); `mes` = `AAAA-MM`.
     */
    primeiro: { preco: number; mes: string }
    ultimo: { preco: number; mes: string }
  }

  interface Extremo {
    preco: number
    loja: string
    /** `AAAA-MM`, em ordem. */
    meses: string[]
    /** Vazio = não informada. */
    marcas: string[]
  }

  interface ItemDoGrafico {
    categoria: string
    categoriaNome: string
    indice: string
    descricao: string
    marca: Marca
    medida: string
    /** Média de todos os preços > 0 do item nas lojas escolhidas. */
    media: number
    /**
     * Preço médio do item na REDE inteira no período (todas as lojas, não só as escolhidas): Σ
     * preço × quantidade ÷ Σ quantidade; sem quantidade, a média dos preços > 0.
     */
    mediaRede: number
    /** Da loja de maior preço médio para a de menor. */
    lojas: PrecoNaLoja[]
    melhor: Extremo | null
    pior: Extremo | null
  }

  interface Resposta {
    de: string
    ate: string
    itens: ItemDoGrafico[]
  }

  const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
  const TIMEOUT_MS = 30_000

  /**
   * As operações pedidas: as refs (a `loc_ref` dos planos — docs/conceito.md §20) e o nome de cada
   * uma. Valem as do escopo do usuário (`ctx.operacoes()`, com o nome do cadastro) e, só para quem
   * tem `dashboard-preco.ler-rede` (`rede` não nulo), as de fora dele, com o nome que a tela mandou
   * em `lojas` — a lista da rede vem das RPCs do portal, porque a SDK não tem modo amplo para
   * LISTAR (o mesmo caminho do Dashboard de Contas). Ref inventada não abre nada: é só chave de
   * busca no DW, que não acha plano. Nenhuma → 422; alguma fora do alcance → 403.
   *
   * ⚠️ DUPLICADA nos cinco handlers de propósito (cada um é empacotado sozinho): mudou aqui, muda
   * nos cinco.
   */
  function operacoesEscolhidas(
    pedidas: unknown,
    escopo: Array<{ ref: string; nome: string }>,
    rede: Map<string, LojaDoPedido> | null
  ): { refs: string[]; nomes: string[] } {
    if (!Array.isArray(pedidas) || pedidas.length === 0)
      throw new HttpError(422, 'Escolha ao menos uma operação.')
    const porRef = new Map(escopo.map((o) => [o.ref.trim().toLowerCase(), o.nome.trim()]))
    const refs: string[] = []
    const nomes: string[] = []
    for (const ref of new Set(pedidas.map((p) => String(p).trim().toLowerCase()))) {
      const nome = porRef.get(ref) ?? rede?.get(ref)?.nome
      if (nome === undefined || !ref)
        throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
      refs.push(ref)
      nomes.push(nome || ref)
    }
    return { refs, nomes }
  }

  /**
   * As lojas que a tela mandou (`lojas`), pela ref normalizada — só para quem tem
   * `dashboard-preco.ler-rede`; sem a chave, `null`, e a consulta fica no escopo.
   */
  async function lojasDaRede(ctx: {
    body: { lojas?: unknown } | undefined
    hasPermission: (permission: string) => Promise<boolean>
  }): Promise<Map<string, LojaDoPedido> | null> {
    if (!(await ctx.hasPermission('dashboard-preco.ler-rede'))) return null
    const out = new Map<string, LojaDoPedido>()
    for (const l of Array.isArray(ctx.body?.lojas) ? ctx.body.lojas : []) {
      const ref = String((l as { ref?: unknown })?.ref ?? '')
        .trim()
        .toLowerCase()
      if (!ref || ref.length > 40) continue
      out.set(ref, {
        ref,
        nome:
          String((l as { nome?: unknown }).nome ?? '')
            .trim()
            .slice(0, 120) || ref,
        regiao: String((l as { regiao?: unknown }).regiao ?? '')
          .trim()
          .slice(0, 20),
      })
    }
    return out
  }

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(
            new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')
          ),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[dashboard-preco] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  function numero(v: number | string | null): number | null {
    if (v === null) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  /** `202601` → `2026-01`. */
  function mesDe(am: number | string): string {
    const n = Number(am) || 0
    return `${Math.floor(n / 100)}-${String(n % 100).padStart(2, '0')}`
  }

  function partesDaCategoria(nivel1: string): [string, string] {
    const m = /^\s*(\d+)\s+(.*)$/.exec(nivel1)
    return m ? [m[1], m[2].trim()] : ['', nivel1.trim()]
  }

  function compararItens(a: ItemDoGrafico, b: ItemDoGrafico): number {
    const ca = Number(a.categoria) || Number.POSITIVE_INFINITY
    const cb = Number(b.categoria) || Number.POSITIVE_INFINITY
    if (ca !== cb) return ca - cb
    const pa = a.indice.split('.').map(Number)
    const pb = b.indice.split('.').map(Number)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] ?? -1) - (pb[i] ?? -1)
      if (Number.isFinite(d) && d !== 0) return d
    }
    return (
      a.indice.localeCompare(b.indice, 'pt-BR', { numeric: true }) ||
      a.descricao.localeCompare(b.descricao, 'pt-BR')
    )
  }

  /** Marca que não diz nada (M1): “#N/D”, “0”, “-”, “N/D”, vazia ou só número/R$. */
  const MARCA_VAZIA = /^(#?N\/?D|[0-9.,R$ -]*)$/i
  const VASTO = /(VST|VASTO)/i

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('dashboard-preco.ler')
    const de = String(ctx.body?.de ?? '')
    const ate = String(ctx.body?.ate ?? '')
    const mDe = MES.exec(de)
    const mAte = MES.exec(ate)
    if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
    const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
    const fim = Number(mAte[1]) * 100 + Number(mAte[2])
    const escolha = operacoesEscolhidas(
      ctx.body?.operacoes,
      await ctx.operacoes(),
      await lojasDaRede(ctx)
    )

    const [porLojaEMes, extremos, redeInteira] = await Promise.all([
      consultar(
        'gráfico por lojas',
        () => sql<
          Array<{
            nivel_1: string
            indice: string
            descricao: string
            medida: string | null
            loja: string
            soma: string
            n: number | string
            minimo: string
            maximo: string
            am: number | string
            quantidade: string
            pago: string
            pelo: string
          }>
        >`
          with base as (
          select * from (
            -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
            -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
            -- quantidade vazios contam como zero.
            select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                   coalesce(o.nome, p.loc_ref) as loja,
                   g.indice_formatado || ' ' || g.descricao as nivel_1,
                   i.indice_formatado, i.descricao as descricao_indice, i.medida,
                   coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                   r.marca
            from plano_preco.planos p
            join plano_preco.resumo r on r.plano_id = p.plano_id
            join plano_preco.indices i on i.indice = r.indice and not i.is_group
            left join plano_preco.indices g
              on g.is_group and g.tipo_operacao = i.tipo_operacao
             and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
            left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
              on o.ref = lower(trim(p.loc_ref))
            where p.is_last and p.deletado_em is null
              and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
              -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
              and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
          ) as fato
          where ano * 100 + mes between ${inicio} and ${fim}
            and preco > 0
          ),
          -- O menor preço de cada produto no mês, na rede inteira (como o est da Visão geral).
          est as (
            select ano, mes, indice_formatado, descricao_indice, min(preco) as menor
            from base group by ano, mes, indice_formatado, descricao_indice
          )
          -- Cada loja escolhida em cada mês: o handler junta o período e tira o 1º e o último mês.
          select max(nivel_1) as nivel_1, indice_formatado as indice, descricao_indice as descricao,
                 max(nullif(medida, '')) as medida, loja, ano * 100 + mes as am,
                 sum(preco) as soma, count(*) as n, min(preco) as minimo, max(preco) as maximo,
                 sum(quantidade) as quantidade, sum(preco * quantidade) as pago,
                 sum(menor * quantidade) as pelo
          from base join est using (ano, mes, indice_formatado, descricao_indice)
          where loc_ref = any(${escolha.refs})
          group by indice_formatado, descricao_indice, loja, ano * 100 + mes
        `
      ),
      consultar(
        'melhor e pior preço por item',
        () => sql<
          Array<{
            indice: string
            descricao: string
            loja: string
            ano: number
            mes: number
            preco: string
            marca: string | null
            tipo: 'melhor' | 'pior'
          }>
        >`
          with b as (
            select indice_formatado as idx, descricao_indice as d, loja, ano, mes, preco, marca,
                   min(preco) over (partition by indice_formatado, descricao_indice) as mn,
                   max(preco) over (partition by indice_formatado, descricao_indice) as mx
            from (
              -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
              -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
              -- quantidade vazios contam como zero.
              select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                     coalesce(o.nome, p.loc_ref) as loja,
                     g.indice_formatado || ' ' || g.descricao as nivel_1,
                     i.indice_formatado, i.descricao as descricao_indice, i.medida,
                     coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                     r.marca
              from plano_preco.planos p
              join plano_preco.resumo r on r.plano_id = p.plano_id
              join plano_preco.indices i on i.indice = r.indice and not i.is_group
              left join plano_preco.indices g
                on g.is_group and g.tipo_operacao = i.tipo_operacao
               and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
              left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
                on o.ref = lower(trim(p.loc_ref))
              where p.is_last and p.deletado_em is null
                and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
                -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
                and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
            ) as fato
            where ano * 100 + mes between ${inicio} and ${fim}
              and preco > 0
              and loc_ref = any(${escolha.refs})
          )
          select idx as indice, d as descricao, loja, ano, mes, preco, marca,
                 case when preco = mn then 'melhor' else 'pior' end as tipo
          from b where preco = mn
          union all
          select idx, d, loja, ano, mes, preco, marca, 'pior'
          from b where preco = mx
        `
      ),
      consultar(
        'preço médio da rede por item',
        () => sql<Array<{ indice: string; descricao: string; media: string }>>`
          select i.indice_formatado as indice, i.descricao as descricao,
                 case when sum(coalesce(r.quantidade, 0)) > 0
                      then sum(r.preco * coalesce(r.quantidade, 0)) / sum(coalesce(r.quantidade, 0))
                      else avg(r.preco) end as media
          from plano_preco.planos p
          join plano_preco.resumo r on r.plano_id = p.plano_id
          join plano_preco.indices i on i.indice = r.indice and not i.is_group
          where p.is_last and p.deletado_em is null
            and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
            and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
            and p.ano * 100 + p.mes between ${inicio} and ${fim}
            and r.preco > 0
          group by i.indice_formatado, i.descricao
        `
      ),
    ])

    const chave = (indice: string, descricao: string) => `${indice.trim()}|${descricao.trim()}`
    const mediaDaRede = new Map(
      redeInteira.map((r) => [chave(r.indice ?? '', r.descricao ?? ''), numero(r.media) ?? 0])
    )

    // Cada loja em cada item: a soma dos meses e o preço do primeiro e do último mês com compra.
    interface Acumulado {
      nivel1: string
      indice: string
      descricao: string
      medida: string
      loja: string
      soma: number
      n: number
      minimo: number
      maximo: number
      meses: number
      quantidade: number
      pago: number
      pelo: number
      primeiro: { preco: number; mes: string }
      ultimo: { preco: number; mes: string }
    }
    const porLoja = new Map<string, Acumulado>()
    for (const l of porLojaEMes) {
      const loja = (l.loja ?? '').trim()
      const kl = `${chave(l.indice ?? '', l.descricao ?? '')}|${loja}`
      const soma = numero(l.soma) ?? 0
      const n = Number(l.n) || 0
      const quantidade = numero(l.quantidade) ?? 0
      const pago = numero(l.pago) ?? 0
      const mes = mesDe(l.am)
      const precoDoMes = { preco: quantidade > 0 ? pago / quantidade : n > 0 ? soma / n : 0, mes }
      let a = porLoja.get(kl)
      if (!a) {
        a = {
          nivel1: l.nivel_1 ?? '',
          indice: l.indice ?? '',
          descricao: l.descricao ?? '',
          medida: (l.medida ?? '').trim(),
          loja,
          soma: 0,
          n: 0,
          minimo: Number.POSITIVE_INFINITY,
          maximo: 0,
          meses: 0,
          quantidade: 0,
          pago: 0,
          pelo: 0,
          primeiro: precoDoMes,
          ultimo: precoDoMes,
        }
        porLoja.set(kl, a)
      }
      a.soma += soma
      a.n += n
      a.minimo = Math.min(a.minimo, numero(l.minimo) ?? Number.POSITIVE_INFINITY)
      a.maximo = Math.max(a.maximo, numero(l.maximo) ?? 0)
      a.meses += 1
      a.quantidade += quantidade
      a.pago += pago
      a.pelo += numero(l.pelo) ?? 0
      if (!a.medida && l.medida) a.medida = l.medida.trim()
      if (mes < a.primeiro.mes) a.primeiro = precoDoMes
      if (mes > a.ultimo.mes) a.ultimo = precoDoMes
    }

    const itens = new Map<
      string,
      ItemDoGrafico & { soma: number; n: number; cb: boolean; vst: boolean }
    >()
    for (const l of porLoja.values()) {
      const k = chave(l.indice, l.descricao)
      let it = itens.get(k)
      if (!it) {
        const [categoria, categoriaNome] = partesDaCategoria(l.nivel1)
        it = {
          categoria,
          categoriaNome,
          indice: l.indice.trim(),
          descricao: l.descricao.replace(/\s+/g, ' ').trim(),
          marca: 'CB',
          medida: l.medida,
          media: 0,
          mediaRede: mediaDaRede.get(k) ?? 0,
          lojas: [],
          melhor: null,
          pior: null,
          soma: 0,
          n: 0,
          cb: false,
          vst: false,
        }
        itens.set(k, it)
      }
      it.soma += l.soma
      it.n += l.n
      if (VASTO.test(l.loja)) it.vst = true
      else it.cb = true
      if (!it.medida && l.medida) it.medida = l.medida
      it.lojas.push({
        loja: l.loja,
        medio: l.n > 0 ? l.soma / l.n : 0,
        minimo: Number.isFinite(l.minimo) ? l.minimo : 0,
        maximo: l.maximo,
        meses: l.meses,
        quantidade: l.quantidade,
        pago: l.pago,
        pelo: l.pelo,
        primeiro: l.primeiro,
        ultimo: l.ultimo,
      })
    }

    // Melhor e pior: a primeira loja em ordem alfabética com o preço; os meses e as marcas
    // DESSA loja nesse preço (M1: marca vazia não conta; M2: todas, sem repetir).
    const linhasDe = new Map<string, typeof extremos>()
    for (const e of extremos) {
      const k = `${chave(e.indice ?? '', e.descricao ?? '')}|${e.tipo}`
      linhasDe.set(k, [...(linhasDe.get(k) ?? []), e])
    }
    const extremo = (k: string, tipo: 'melhor' | 'pior'): Extremo | null => {
      const linhas = linhasDe.get(`${k}|${tipo}`)
      if (!linhas || linhas.length === 0) return null
      const loja = linhas.map((l) => l.loja.trim()).sort((a, b) => a.localeCompare(b, 'pt-BR'))[0]
      const daLoja = linhas.filter((l) => l.loja.trim() === loja)
      const meses = [
        ...new Set(daLoja.map((l) => `${l.ano}-${String(l.mes).padStart(2, '0')}`)),
      ].sort()
      const marcas = [
        ...new Set(
          daLoja
            .map((l) => (l.marca ?? '').replace(/\s+/g, ' ').trim())
            .filter((m) => !MARCA_VAZIA.test(m))
        ),
      ].sort((a, b) => a.localeCompare(b, 'pt-BR'))
      return { preco: numero(daLoja[0].preco) ?? 0, loja, meses, marcas }
    }

    const lista: ItemDoGrafico[] = []
    for (const [k, it] of itens) {
      const { soma, n, cb, vst, ...item } = it
      item.media = n > 0 ? soma / n : 0
      item.marca = cb && vst ? 'CB e Vasto' : vst ? 'Vasto' : 'CB'
      item.lojas.sort((a, b) => b.medio - a.medio || a.loja.localeCompare(b.loja, 'pt-BR'))
      item.melhor = extremo(k, 'melhor')
      item.pior = extremo(k, 'pior')
      lista.push(item)
    }
    lista.sort(compararItens)
    return { de, ate, itens: lista }
  })

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/item-meses.ts ───────────────────────────────────────────
__giaHandlers['item-meses'] = (() => {
  // Preço do item mês a mês (docs/conceito.md §22.1, 03/12/2026): UM item, cada loja escolhida em
  // cada mês do período — o preço médio pago (Σ preço × quantidade ÷ Σ quantidade; sem
  // quantidade, a média dos preços), a quantidade, o pago e o "pelo melhor preço da rede" (menor
  // preço > 0 da rede inteira no mês × quantidade, a conta do gasto a mais — VG2) —, com o menor e
  // o preço médio da REDE no mês. É a tabela do cartão expandido; só é pedido com o cartão em tela
  // cheia e um item escolhido.
  // Ficam fora a loja de teste, as linhas de total e as de categoria.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  /** Uma operação escolhida, como a tela a manda em `lojas` (nome e região para as de fora do escopo). */
  interface LojaDoPedido {
    ref: string
    nome: string
    regiao: string
  }

  interface Body {
    de: string
    ate: string
    /** As refs das operações escolhidas (`ctx.operacoes()`). */
    operacoes: string[]
    /** As escolhidas com nome e região (só valem fora do escopo, com `.ler-rede`). */
    lojas?: LojaDoPedido[]
    /** A descrição do item (única no plano). */
    item: string
  }

  interface LojaNoMesDoItem {
    loja: string
    /** `AAAA-MM`. */
    mes: string
    medio: number
    quantidade: number
    pago: number
    pelo: number
    /** Menor preço > 0 da rede no mês. */
    menorRede: number
    /** Preço médio da rede no mês. */
    medioRede: number
  }

  interface Resposta {
    de: string
    ate: string
    item: string
    lojas: LojaNoMesDoItem[]
  }

  const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
  const TIMEOUT_MS = 30_000

  /**
   * As operações pedidas: as refs (a `loc_ref` dos planos — docs/conceito.md §20) e o nome de cada
   * uma. Valem as do escopo do usuário (`ctx.operacoes()`, com o nome do cadastro) e, só para quem
   * tem `dashboard-preco.ler-rede` (`rede` não nulo), as de fora dele, com o nome que a tela mandou
   * em `lojas` — a lista da rede vem das RPCs do portal, porque a SDK não tem modo amplo para
   * LISTAR (o mesmo caminho do Dashboard de Contas). Ref inventada não abre nada: é só chave de
   * busca no DW, que não acha plano. Nenhuma → 422; alguma fora do alcance → 403.
   *
   * ⚠️ DUPLICADA nos cinco handlers de propósito (cada um é empacotado sozinho): mudou aqui, muda
   * nos cinco.
   */
  function operacoesEscolhidas(
    pedidas: unknown,
    escopo: Array<{ ref: string; nome: string }>,
    rede: Map<string, LojaDoPedido> | null
  ): { refs: string[]; nomes: string[] } {
    if (!Array.isArray(pedidas) || pedidas.length === 0)
      throw new HttpError(422, 'Escolha ao menos uma operação.')
    const porRef = new Map(escopo.map((o) => [o.ref.trim().toLowerCase(), o.nome.trim()]))
    const refs: string[] = []
    const nomes: string[] = []
    for (const ref of new Set(pedidas.map((p) => String(p).trim().toLowerCase()))) {
      const nome = porRef.get(ref) ?? rede?.get(ref)?.nome
      if (nome === undefined || !ref)
        throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
      refs.push(ref)
      nomes.push(nome || ref)
    }
    return { refs, nomes }
  }

  /**
   * As lojas que a tela mandou (`lojas`), pela ref normalizada — só para quem tem
   * `dashboard-preco.ler-rede`; sem a chave, `null`, e a consulta fica no escopo.
   */
  async function lojasDaRede(ctx: {
    body: { lojas?: unknown } | undefined
    hasPermission: (permission: string) => Promise<boolean>
  }): Promise<Map<string, LojaDoPedido> | null> {
    if (!(await ctx.hasPermission('dashboard-preco.ler-rede'))) return null
    const out = new Map<string, LojaDoPedido>()
    for (const l of Array.isArray(ctx.body?.lojas) ? ctx.body.lojas : []) {
      const ref = String((l as { ref?: unknown })?.ref ?? '')
        .trim()
        .toLowerCase()
      if (!ref || ref.length > 40) continue
      out.set(ref, {
        ref,
        nome:
          String((l as { nome?: unknown }).nome ?? '')
            .trim()
            .slice(0, 120) || ref,
        regiao: String((l as { regiao?: unknown }).regiao ?? '')
          .trim()
          .slice(0, 20),
      })
    }
    return out
  }

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(
            new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')
          ),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[dashboard-preco] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  function numero(v: number | string | null): number | null {
    if (v === null) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('dashboard-preco.ler')
    const de = String(ctx.body?.de ?? '')
    const ate = String(ctx.body?.ate ?? '')
    const mDe = MES.exec(de)
    const mAte = MES.exec(ate)
    if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
    const item = String(ctx.body?.item ?? '').trim()
    if (!item || item.length > 200) throw new HttpError(422, 'Escolha um item.')
    const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
    const fim = Number(mAte[1]) * 100 + Number(mAte[2])
    const escolha = operacoesEscolhidas(
      ctx.body?.operacoes,
      await ctx.operacoes(),
      await lojasDaRede(ctx)
    )

    const linhas = await consultar(
      'item mês a mês',
      () => sql<
        Array<{
          loja: string
          am: number | string
          medio: string
          quantidade: string
          pago: string
          pelo: string
          menor: string
          medio_rede: string
        }>
      >`
        with base as (
          select * from (
            -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
            -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
            -- quantidade vazios contam como zero.
            select p.ano * 100 + p.mes as am, lower(trim(p.loc_ref)) as loc_ref,
                   coalesce(o.nome, p.loc_ref) as loja,
                   coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade
            from plano_preco.planos p
            join plano_preco.resumo r on r.plano_id = p.plano_id
            join plano_preco.indices i on i.indice = r.indice and not i.is_group
            left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
              on o.ref = lower(trim(p.loc_ref))
            where p.is_last and p.deletado_em is null
              and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
              -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
              and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
              and trim(i.descricao) = ${item}
          ) as fato
          where am between ${inicio} and ${fim} and preco > 0
        ),
        -- O menor e o preço médio do item no mês, na rede inteira.
        est as (
          select am, min(preco) as menor,
                 case when sum(quantidade) > 0 then sum(preco * quantidade) / sum(quantidade)
                      else avg(preco) end as medio_rede
          from base group by am
        )
        select loja, am,
               case when sum(quantidade) > 0 then sum(preco * quantidade) / sum(quantidade)
                    else avg(preco) end as medio,
               sum(quantidade) as quantidade, sum(preco * quantidade) as pago,
               sum(menor * quantidade) as pelo, max(menor) as menor, max(medio_rede) as medio_rede
        from base join est using (am)
        where loc_ref = any(${escolha.refs})
        group by loja, am
      `
    )

    const lojas = linhas.map((l) => {
      const n = Number(l.am) || 0
      return {
        loja: (l.loja ?? '').trim(),
        mes: `${Math.floor(n / 100)}-${String(n % 100).padStart(2, '0')}`,
        medio: numero(l.medio) ?? 0,
        quantidade: numero(l.quantidade) ?? 0,
        pago: numero(l.pago) ?? 0,
        pelo: numero(l.pelo) ?? 0,
        menorRede: numero(l.menor) ?? 0,
        medioRede: numero(l.medio_rede) ?? 0,
      }
    })
    lojas.sort(
      (a, b) =>
        a.loja.localeCompare(b.loja, 'pt-BR', { numeric: true }) || a.mes.localeCompare(b.mes)
    )
    return { de, ate, item, lojas }
  })

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/operacoes.ts ────────────────────────────────────────────
__giaHandlers['operacoes'] = (() => {
  // As operações do escopo do usuário, para a escolha de operações da barra de filtros
  // (docs/conceito.md §14). Sem consulta ao DW: a lista é o `ctx.operacoes()` — o mesmo
  // escopo que os outros handlers conferem —, com o estado e a região da rede da Empresa de
  // cada uma (o seletor agrupa por eles). A loja inativa fica: o plano tem meses antigos.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  interface OperacaoOut {
    ref: string
    nome: string
    estado: string
    regiao: string
  }

  const __giaHandler = defineHandler<Record<string, never>, OperacaoOut[]>(async (ctx) => {
    await ctx.requirePermission('dashboard-preco.ler')
    const [operacoes, empresas] = await Promise.all([ctx.operacoes(), ctx.empresas()])
    const porId = new Map(empresas.map((e) => [e.id, e]))
    return operacoes.map((o) => {
      const e = porId.get(o.empresaId)
      return {
        ref: o.ref,
        nome: o.nome,
        estado: e?.endereco?.uf ?? '',
        regiao: e?.regiaoCb ?? '',
      }
    })
  })

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/por-indice.ts ───────────────────────────────────────────
__giaHandlers['por-indice'] = (() => {
  // Aba Por índice (docs/conceito.md §24): o ranking das lojas escolhidas em cada índice do plano
  // (categoria, item ou o total). Devolve, para cada loja escolhida e cada item que ela comprou no
  // período:
  // - o pago (Σ preço × quantidade — VG1);
  // - o "pelo melhor preço" (Σ menor preço da rede no mês × quantidade — VG2; A mais = pago − pelo);
  // - o pago SÓ DOS MESES COM FATURAMENTO (VG6/PI2): a conta "% do faturamento" divide este pago
  //   pelo faturamento da loja, e um mês sem faturamento entraria no numerador sem entrar no
  //   denominador;
  // e, de cada loja, o faturamento dos meses que têm faturamento (Plano de Contas, índice 1000, uma
  // vez por mês — o mesmo da Visão geral e do Consumo).
  // Os itens vão numa lista à parte, e cada loja aponta para eles pela posição: são ~94 lojas ×
  // ~150 itens, e repetir nome e categoria em cada par triplicaria a resposta.
  // Ficam fora a loja de teste, as linhas de total e as de categoria.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. `consultar`,
  // `operacoesEscolhidas` e `compararItens` são os mesmos do grafico-lojas.ts.

  /** Uma operação escolhida, como a tela a manda em `lojas` (nome e região para as de fora do escopo). */
  interface LojaDoPedido {
    ref: string
    nome: string
    regiao: string
  }

  interface Body {
    de: string
    ate: string
    /** As refs das operações escolhidas (`ctx.operacoes()`). */
    operacoes: string[]
    /** As escolhidas com nome e região (só valem fora do escopo, com `.ler-rede`). */
    lojas?: LojaDoPedido[]
  }

  interface ItemDoPlano {
    categoria: string
    categoriaNome: string
    indice: string
    descricao: string
    medida: string
  }

  interface LojaPorIndice {
    loja: string
    /** Soma do faturamento dos meses do período que têm faturamento; `null` = nenhum. */
    faturamento: number | null
    /** `[posição em itens, pago, pelo melhor preço, pago só nos meses com faturamento]`. */
    valores: Array<[number, number, number, number]>
  }

  interface Resposta {
    de: string
    ate: string
    itens: ItemDoPlano[]
    lojas: LojaPorIndice[]
  }

  const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
  const TIMEOUT_MS = 30_000

  /**
   * As operações pedidas: as refs (a `loc_ref` dos planos — docs/conceito.md §20) e o nome de cada
   * uma. Valem as do escopo do usuário (`ctx.operacoes()`, com o nome do cadastro) e, só para quem
   * tem `dashboard-preco.ler-rede` (`rede` não nulo), as de fora dele, com o nome que a tela mandou
   * em `lojas` — a lista da rede vem das RPCs do portal, porque a SDK não tem modo amplo para
   * LISTAR (o mesmo caminho do Dashboard de Contas). Ref inventada não abre nada: é só chave de
   * busca no DW, que não acha plano. Nenhuma → 422; alguma fora do alcance → 403.
   *
   * ⚠️ DUPLICADA nos cinco handlers de propósito (cada um é empacotado sozinho): mudou aqui, muda
   * nos cinco.
   */
  function operacoesEscolhidas(
    pedidas: unknown,
    escopo: Array<{ ref: string; nome: string }>,
    rede: Map<string, LojaDoPedido> | null
  ): { refs: string[]; nomes: string[] } {
    if (!Array.isArray(pedidas) || pedidas.length === 0)
      throw new HttpError(422, 'Escolha ao menos uma operação.')
    const porRef = new Map(escopo.map((o) => [o.ref.trim().toLowerCase(), o.nome.trim()]))
    const refs: string[] = []
    const nomes: string[] = []
    for (const ref of new Set(pedidas.map((p) => String(p).trim().toLowerCase()))) {
      const nome = porRef.get(ref) ?? rede?.get(ref)?.nome
      if (nome === undefined || !ref)
        throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
      refs.push(ref)
      nomes.push(nome || ref)
    }
    return { refs, nomes }
  }

  /**
   * As lojas que a tela mandou (`lojas`), pela ref normalizada — só para quem tem
   * `dashboard-preco.ler-rede`; sem a chave, `null`, e a consulta fica no escopo.
   */
  async function lojasDaRede(ctx: {
    body: { lojas?: unknown } | undefined
    hasPermission: (permission: string) => Promise<boolean>
  }): Promise<Map<string, LojaDoPedido> | null> {
    if (!(await ctx.hasPermission('dashboard-preco.ler-rede'))) return null
    const out = new Map<string, LojaDoPedido>()
    for (const l of Array.isArray(ctx.body?.lojas) ? ctx.body.lojas : []) {
      const ref = String((l as { ref?: unknown })?.ref ?? '')
        .trim()
        .toLowerCase()
      if (!ref || ref.length > 40) continue
      out.set(ref, {
        ref,
        nome:
          String((l as { nome?: unknown }).nome ?? '')
            .trim()
            .slice(0, 120) || ref,
        regiao: String((l as { regiao?: unknown }).regiao ?? '')
          .trim()
          .slice(0, 20),
      })
    }
    return out
  }

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(
            new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')
          ),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[dashboard-preco] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  function numero(v: number | string | null): number | null {
    if (v === null) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  function partesDaCategoria(nivel1: string): [string, string] {
    const m = /^\s*(\d+)\s+(.*)$/.exec(nivel1)
    return m ? [m[1], m[2].trim()] : ['', nivel1.trim()]
  }

  function compararItens(a: ItemDoPlano, b: ItemDoPlano): number {
    const ca = Number(a.categoria) || Number.POSITIVE_INFINITY
    const cb = Number(b.categoria) || Number.POSITIVE_INFINITY
    if (ca !== cb) return ca - cb
    const pa = a.indice.split('.').map(Number)
    const pb = b.indice.split('.').map(Number)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] ?? -1) - (pb[i] ?? -1)
      if (Number.isFinite(d) && d !== 0) return d
    }
    return (
      a.indice.localeCompare(b.indice, 'pt-BR', { numeric: true }) ||
      a.descricao.localeCompare(b.descricao, 'pt-BR')
    )
  }

  const numeroDaLoja = (nome: string) =>
    Number(/^\s*(\d+)/.exec(nome)?.[1] ?? Number.POSITIVE_INFINITY)

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('dashboard-preco.ler')
    const de = String(ctx.body?.de ?? '')
    const ate = String(ctx.body?.ate ?? '')
    const mDe = MES.exec(de)
    const mAte = MES.exec(ate)
    if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
    const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
    const fim = Number(mAte[1]) * 100 + Number(mAte[2])
    const escolha = operacoesEscolhidas(
      ctx.body?.operacoes,
      await ctx.operacoes(),
      await lojasDaRede(ctx)
    )

    const linhas = await consultar(
      'por índice',
      () => sql<
        Array<{
          tipo: 'item' | 'fat'
          loja: string
          nivel_1: string | null
          indice: string | null
          descricao: string | null
          medida: string | null
          v1: string | null
          v2: string | null
          v3: string | null
        }>
      >`
        with base as (
          select * from (
            -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
            -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
            -- quantidade vazios contam como zero.
            select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                   coalesce(o.nome, p.loc_ref) as loja,
                   g.indice_formatado || ' ' || g.descricao as nivel_1,
                   i.indice_formatado, i.descricao as descricao_indice, i.medida,
                   coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                   f.faturamento
            from plano_preco.planos p
            join plano_preco.resumo r on r.plano_id = p.plano_id
            join plano_preco.indices i on i.indice = r.indice and not i.is_group
            left join plano_preco.indices g
              on g.is_group and g.tipo_operacao = i.tipo_operacao
             and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
            left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
              on o.ref = lower(trim(p.loc_ref))
            left join (
              select cp.loc_ref, cp.ano, cp.mes, max(cr.valor) as faturamento
              from plano_conta.planos cp
              join plano_conta.resumo cr on cr.plano_id = cp.id and cr.indice = 1000
              where cp.is_last and cp.deletado_em is null
              group by cp.loc_ref, cp.ano, cp.mes
            ) f on f.loc_ref = p.loc_ref and f.ano = p.ano and f.mes = p.mes
            where p.is_last and p.deletado_em is null
              and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
              -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
              and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
          ) as fato
          where ano * 100 + mes between ${inicio} and ${fim}
        ),
        -- O menor preço de cada produto no mês, na rede inteira (como o est da Visão geral).
        est as (
          select ano, mes, indice_formatado, descricao_indice, min(preco) as menor
          from base where preco > 0
          group by ano, mes, indice_formatado, descricao_indice
        ),
        compras as (
          select b.loja, b.nivel_1, b.indice_formatado, b.descricao_indice, b.medida, b.preco,
                 b.quantidade, b.faturamento, e.menor
          from base b join est e using (ano, mes, indice_formatado, descricao_indice)
          where b.preco > 0 and b.loc_ref = any(${escolha.refs})
        ),
        -- O faturamento de cada loja escolhida: uma vez por mês, só os meses que têm.
        fat as (
          select loja, sum(f) as faturamento
          from (
            select loja, ano, mes, max(faturamento) as f
            from base where loc_ref = any(${escolha.refs})
            group by loja, ano, mes
          ) m
          where f > 0
          group by loja
        )
        select 'item' as tipo, loja, max(nivel_1) as nivel_1, indice_formatado as indice,
               descricao_indice as descricao, max(nullif(medida, '')) as medida,
               sum(preco * quantidade)::text as v1, sum(menor * quantidade)::text as v2,
               coalesce(sum(preco * quantidade) filter (where faturamento > 0), 0)::text as v3
        from compras
        group by loja, indice_formatado, descricao_indice
        having sum(preco * quantidade) > 0 or sum(menor * quantidade) > 0
        union all
        select 'fat', loja, null, null, null, null, faturamento::text, null, null
        from fat
      `
    )

    const chaveDoItem = (indice: string, descricao: string) =>
      `${indice.trim()}|${descricao.replace(/\s+/g, ' ').trim()}`
    const itensPorChave = new Map<string, ItemDoPlano>()
    for (const l of linhas) {
      if (l.tipo !== 'item') continue
      const k = chaveDoItem(l.indice ?? '', l.descricao ?? '')
      const atual = itensPorChave.get(k)
      if (atual) {
        if (!atual.medida && l.medida) atual.medida = l.medida.trim()
        continue
      }
      const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
      itensPorChave.set(k, {
        categoria,
        categoriaNome,
        indice: (l.indice ?? '').trim(),
        descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
        medida: (l.medida ?? '').trim(),
      })
    }
    const itens = [...itensPorChave.values()].sort(compararItens)
    const posicao = new Map(itens.map((it, i) => [`${it.indice}|${it.descricao}`, i]))

    const porLoja = new Map<string, LojaPorIndice>()
    const daLoja = (nome: string) => {
      let l = porLoja.get(nome)
      if (!l) {
        l = { loja: nome, faturamento: null, valores: [] }
        porLoja.set(nome, l)
      }
      return l
    }
    for (const l of linhas) {
      const loja = daLoja((l.loja ?? '').trim())
      if (l.tipo === 'fat') {
        const f = numero(l.v1)
        loja.faturamento = f !== null && f > 0 ? f : null
        continue
      }
      const i = posicao.get(chaveDoItem(l.indice ?? '', l.descricao ?? ''))
      if (i === undefined) continue
      loja.valores.push([i, numero(l.v1) ?? 0, numero(l.v2) ?? 0, numero(l.v3) ?? 0])
    }
    // Só as lojas que compraram algo no período (as que viram linha).
    const lojas = [...porLoja.values()]
      .filter((l) => l.valores.length > 0)
      .sort(
        (a, b) =>
          numeroDaLoja(a.loja) - numeroDaLoja(b.loja) || a.loja.localeCompare(b.loja, 'pt-BR')
      )
    for (const l of lojas) l.valores.sort((a, b) => a[0] - b[0])
    return { de, ate, itens, lojas }
  })

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/visao-geral.ts ──────────────────────────────────────────
__giaHandlers['visao-geral'] = (() => {
  // Visão geral (docs/conceito.md §21): o desempenho das operações escolhidas no período, no
  // desenho da Visão geral do Dashboard de Contas (proposta B de
  // docs/artefatos/visao-geral-propostas.html, 03/12/2026).
  //
  // Devolve os números por LOJA e MÊS (o período e os meses antes dele, para o "Comparar com"
  // trocar na tela sem nova consulta), o gasto por categoria e por item no período e os preços
  // fora do padrão:
  // - VG1: pago = Σ preço × quantidade (o que as lojas pagaram de fato);
  // - VG2: pelo melhor preço = Σ menor preço PAGO na rede pelo mesmo produto no mês × quantidade
  //   (a rede inteira, como no gasto a mais — docs/gasto-a-mais-correcao.md); gasto a mais =
  //   pago − pelo melhor preço;
  // - VG3: preço fora do padrão = preço > 0 abaixo de 40% da mediana dos preços do item no mês na
  //   rede (ex.: o preço do kg num item comprado por balde). Entra na conta COMO VEM — só é
  //   sinalizado (decisão do usuário, 03/12/2026);
  // - faturamento da loja, UMA vez por mês (Plano de Contas, índice 1000);
  // - cada item em cada mês (o período e os meses antes dele): pago, pelo melhor preço e
  //   quantidade nas operações escolhidas — o cartão Preço do item mês a mês e a comparação de
  //   cada item (03/12/2026); e, nos meses do período, o menor preço e o preço médio do item na
  //   REDE inteira (Σ preço × quantidade ÷ Σ quantidade; sem quantidade, a média dos preços).
  // Ficam fora a loja de teste, as linhas de total e as de categoria.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. `consultar` é o mesmo do
  // grafico-lojas.ts e do consumo.ts.

  /** Uma operação escolhida, como a tela a manda em `lojas` (nome e região para as de fora do escopo). */
  interface LojaDoPedido {
    ref: string
    nome: string
    regiao: string
  }

  interface Body {
    /** `AAAA-MM`, o primeiro mês do período. */
    de: string
    /** `AAAA-MM`, o último mês do período (incluído). */
    ate: string
    /** As refs das operações escolhidas (`ctx.operacoes()`). */
    operacoes: string[]
    /** As escolhidas com nome e região (só valem fora do escopo, com `.ler-rede`). */
    lojas?: LojaDoPedido[]
  }

  interface LojaNoMes {
    /** `AAAA-MM`. */
    mes: string
    loja: string
    /** Região da rede (NCO, NE, SPC, SPISE, SUL), da Empresa no portal; vazia quando não há. */
    regiao: string
    pago: number
    /** O que as mesmas compras custariam pelo menor preço da rede. */
    pelo: number
    /** `null` = sem faturamento no DW. */
    faturamento: number | null
  }

  interface Parte {
    nome: string
    /** Número do item no plano (`1.1`); vazio na categoria. */
    indice: string
    /** Categoria do item (vazia na linha de categoria). */
    categoria: string
    medida: string
    pago: number
    pelo: number
    /** Quantos lançamentos fora do padrão (VG3) entraram. */
    foraDoPadrao: number
    /** Quantidade comprada (só faz sentido no item: a categoria mistura unidades). */
    quantidade: number
    /** Menor e maior preço lançado no período (preço > 0), nas lojas escolhidas. */
    menor: number | null
    maior: number | null
    /** Lojas que compraram. */
    lojas: number
  }

  interface PrecoForaDoPadrao {
    mes: string
    loja: string
    item: string
    medida: string
    preco: number
    /** A mediana dos preços do item no mês, na rede. */
    mediana: number
    quantidade: number
  }

  /** Um item num mês, nas operações escolhidas. */
  interface ItemNoMes {
    mes: string
    item: string
    pago: number
    pelo: number
    quantidade: number
  }

  /** Um item num mês do período, na rede inteira. */
  interface ItemNaRede {
    mes: string
    item: string
    /** Menor preço > 0 lançado na rede. */
    menor: number
    /** Σ preço × quantidade ÷ Σ quantidade; sem quantidade, a média dos preços > 0. */
    medio: number
  }

  interface Resposta {
    de: string
    ate: string
    /** Do 1º mês da comparação (até 12 meses antes) ao último do período. */
    lojas: LojaNoMes[]
    categorias: Parte[]
    itens: Parte[]
    foraDoPadrao: PrecoForaDoPadrao[]
    /** Do 1º mês da comparação ao último do período. */
    itensNoMes: ItemNoMes[]
    /** Só os meses do período. */
    itensNaRede: ItemNaRede[]
  }

  const MES = /^(\d{4})-(0[1-9]|1[0-2])$/

  /** Tempo limite da consulta ao DW (abaixo do tempo da Edge Function). */
  const TIMEOUT_MS = 30_000

  /** Abaixo desta fração da mediana do item no mês, o preço é sinalizado (VG3). */
  const FORA_DO_PADRAO = 0.4

  /**
   * As operações pedidas: as refs (a `loc_ref` dos planos — docs/conceito.md §20) e o nome de cada
   * uma. Valem as do escopo do usuário (`ctx.operacoes()`, com o nome do cadastro) e, só para quem
   * tem `dashboard-preco.ler-rede` (`rede` não nulo), as de fora dele, com o nome que a tela mandou
   * em `lojas` — a lista da rede vem das RPCs do portal, porque a SDK não tem modo amplo para
   * LISTAR (o mesmo caminho do Dashboard de Contas). Ref inventada não abre nada: é só chave de
   * busca no DW, que não acha plano. Nenhuma → 422; alguma fora do alcance → 403.
   *
   * ⚠️ DUPLICADA nos cinco handlers de propósito (cada um é empacotado sozinho): mudou aqui, muda
   * nos cinco.
   */
  function operacoesEscolhidas(
    pedidas: unknown,
    escopo: Array<{ ref: string; nome: string }>,
    rede: Map<string, LojaDoPedido> | null
  ): { refs: string[]; nomes: string[] } {
    if (!Array.isArray(pedidas) || pedidas.length === 0)
      throw new HttpError(422, 'Escolha ao menos uma operação.')
    const porRef = new Map(escopo.map((o) => [o.ref.trim().toLowerCase(), o.nome.trim()]))
    const refs: string[] = []
    const nomes: string[] = []
    for (const ref of new Set(pedidas.map((p) => String(p).trim().toLowerCase()))) {
      const nome = porRef.get(ref) ?? rede?.get(ref)?.nome
      if (nome === undefined || !ref)
        throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
      refs.push(ref)
      nomes.push(nome || ref)
    }
    return { refs, nomes }
  }

  /**
   * As lojas que a tela mandou (`lojas`), pela ref normalizada — só para quem tem
   * `dashboard-preco.ler-rede`; sem a chave, `null`, e a consulta fica no escopo.
   */
  async function lojasDaRede(ctx: {
    body: { lojas?: unknown } | undefined
    hasPermission: (permission: string) => Promise<boolean>
  }): Promise<Map<string, LojaDoPedido> | null> {
    if (!(await ctx.hasPermission('dashboard-preco.ler-rede'))) return null
    const out = new Map<string, LojaDoPedido>()
    for (const l of Array.isArray(ctx.body?.lojas) ? ctx.body.lojas : []) {
      const ref = String((l as { ref?: unknown })?.ref ?? '')
        .trim()
        .toLowerCase()
      if (!ref || ref.length > 40) continue
      out.set(ref, {
        ref,
        nome:
          String((l as { nome?: unknown }).nome ?? '')
            .trim()
            .slice(0, 120) || ref,
        regiao: String((l as { regiao?: unknown }).regiao ?? '')
          .trim()
          .slice(0, 20),
      })
    }
    return out
  }

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(
            new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')
          ),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[dashboard-preco] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  function numero(v: number | string | null): number {
    const n = Number(v ?? 0)
    return Number.isFinite(n) ? n : 0
  }

  const textoDoMes = (am: number) => `${Math.floor(am / 100)}-${String(am % 100).padStart(2, '0')}`

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('dashboard-preco.ler')
    const de = String(ctx.body?.de ?? '')
    const ate = String(ctx.body?.ate ?? '')
    const mDe = MES.exec(de)
    const mAte = MES.exec(ate)
    if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
    const anoDe = Number(mDe[1])
    const mesDe = Number(mDe[2])
    const inicio = anoDe * 100 + mesDe
    const fim = Number(mAte[1]) * 100 + Number(mAte[2])
    // A comparação (mesmo período do ano anterior ou o período anterior, do mesmo tamanho) fica
    // nos meses antes do período: busca tantos meses antes quantos o período tem, no mínimo 12.
    const tamanho = (Number(mAte[1]) - anoDe) * 12 + Number(mAte[2]) - mesDe + 1
    const indiceDesde = anoDe * 12 + (mesDe - 1) - Math.max(12, tamanho)
    const desde = Math.floor(indiceDesde / 12) * 100 + (indiceDesde % 12) + 1

    const [escopo, empresas, rede] = await Promise.all([
      ctx.operacoes(),
      ctx.empresas(),
      lojasDaRede(ctx),
    ])
    const escolha = operacoesEscolhidas(ctx.body?.operacoes, escopo, rede)
    // A região da rede de cada operação escolhida: a da Empresa dela no cadastro do portal.
    const regiaoDaEmpresa = new Map(empresas.map((e) => [e.id, e.regiaoCb ?? '']))
    const regiaoDaRef = new Map(
      escopo.map((o) => [o.ref.trim().toLowerCase(), regiaoDaEmpresa.get(o.empresaId) ?? ''])
    )
    // Loja de fora do escopo (só com `.ler-rede`): a região que a tela mandou — é só o rótulo do
    // agrupamento por região, não entra em nenhuma conta nem em nenhum acesso.
    const regioes = escolha.refs.map((r) => regiaoDaRef.get(r) ?? rede?.get(r)?.regiao ?? '')

    const linhas = await consultar(
      'visão geral',
      () => sql<
        Array<{
          tipo: 'loja' | 'categoria' | 'item' | 'fora' | 'imes' | 'rede'
          am: number | null
          nome: string | null
          extra: string | null
          medida: string | null
          v1: string | null
          v2: string | null
          v3: string | null
          n: string | null
          v4: string | null
          v5: string | null
          v6: string | null
          idx: string | null
        }>
      >`
        with base as (
          select ano * 100 + mes as am, loja, regiao_cb, nivel_1 as categoria,
                 indice_formatado as idx, descricao_indice as d, medida, preco, quantidade,
                 faturamento, loc_ref = any(${escolha.refs}) as escolhida
          from (
            -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
            -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
            -- quantidade vazios contam como zero.
            select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                   coalesce(o.nome, p.loc_ref) as loja,
                   g.descricao as nivel_1,
                   i.indice_formatado, i.descricao as descricao_indice, i.medida,
                   nullif(o.regiao, '') as regiao_cb,
                   coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                   f.faturamento
            from plano_preco.planos p
            join plano_preco.resumo r on r.plano_id = p.plano_id
            join plano_preco.indices i on i.indice = r.indice and not i.is_group
            left join plano_preco.indices g
              on g.is_group and g.tipo_operacao = i.tipo_operacao
             and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
            left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[], ${regioes}::text[])
              as o(ref, nome, regiao)
              on o.ref = lower(trim(p.loc_ref))
            left join (
              select cp.loc_ref, cp.ano, cp.mes, max(cr.valor) as faturamento
              from plano_conta.planos cp
              join plano_conta.resumo cr on cr.plano_id = cp.id and cr.indice = 1000
              where cp.is_last and cp.deletado_em is null
              group by cp.loc_ref, cp.ano, cp.mes
            ) f on f.loc_ref = p.loc_ref and f.ano = p.ano and f.mes = p.mes
            where p.is_last and p.deletado_em is null
              and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
              -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
              and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
          ) as fato
          where ano * 100 + mes between ${desde} and ${fim}
        ),
        -- O menor preço e a mediana de cada produto no mês, na rede inteira (preço > 0).
        est as (
          select am, idx, d, min(preco) as menor,
                 percentile_cont(0.5) within group (order by preco) as mediana,
                 case when sum(quantidade) > 0 then sum(preco * quantidade) / sum(quantidade)
                      else avg(preco) end as medio
          from base where preco > 0 group by am, idx, d
        ),
        compras as (
          select b.am, b.loja, b.categoria, b.idx, b.d, b.medida, b.preco, b.quantidade,
                 e.menor, e.mediana, b.preco < ${FORA_DO_PADRAO} * e.mediana as fora
          from base b join est e using (am, idx, d)
          where b.preco > 0 and b.escolhida
        ),
        lojas as (
          select am, loja, max(regiao_cb) as regiao, max(faturamento) as faturamento
          from base where escolhida group by am, loja
        )
        select 'loja' as tipo, l.am, l.loja as nome, l.regiao as extra, null as medida,
               coalesce(c.pago, 0)::text as v1, coalesce(c.pelo, 0)::text as v2,
               l.faturamento::text as v3, null as n,
               null as v4, null as v5, null as v6, null as idx
        from lojas l
        left join (
          select am, loja, sum(preco * quantidade) as pago, sum(menor * quantidade) as pelo
          from compras group by am, loja
        ) c using (am, loja)
        union all
        select 'categoria', null, categoria, null, null,
               sum(preco * quantidade)::text, sum(menor * quantidade)::text,
               sum(quantidade)::text, count(*) filter (where fora)::text,
               min(preco)::text, max(preco)::text, count(distinct loja)::text, null
        from compras where am between ${inicio} and ${fim}
        group by categoria
        union all
        select 'item', null, d, max(categoria), max(medida),
               sum(preco * quantidade)::text, sum(menor * quantidade)::text,
               sum(quantidade)::text, count(*) filter (where fora)::text,
               min(preco)::text, max(preco)::text, count(distinct loja)::text, idx
        from compras where am between ${inicio} and ${fim}
        group by idx, d
        union all
        select 'fora', am, loja, d, medida, preco::text, mediana::text, quantidade::text, null,
               null, null, null, null
        from compras where am between ${inicio} and ${fim} and fora
        union all
        select 'imes', am, d, null, null,
               sum(preco * quantidade)::text, sum(menor * quantidade)::text,
               sum(quantidade)::text, null, null, null, null, idx
        from compras group by am, idx, d
        union all
        select 'rede', am, d, null, null, menor::text, medio::text, null, null,
               null, null, null, idx
        from est where am between ${inicio} and ${fim}
      `
    )

    const lojas: LojaNoMes[] = []
    const categorias: Parte[] = []
    const itens: Parte[] = []
    const foraDoPadrao: PrecoForaDoPadrao[] = []
    const itensNoMes: ItemNoMes[] = []
    const itensNaRede: ItemNaRede[] = []
    for (const l of linhas) {
      if (l.tipo === 'imes') {
        itensNoMes.push({
          mes: textoDoMes(Number(l.am)),
          item: (l.nome ?? '').trim(),
          pago: numero(l.v1),
          pelo: numero(l.v2),
          quantidade: numero(l.v3),
        })
      } else if (l.tipo === 'rede') {
        itensNaRede.push({
          mes: textoDoMes(Number(l.am)),
          item: (l.nome ?? '').trim(),
          menor: numero(l.v1),
          medio: numero(l.v2),
        })
      } else if (l.tipo === 'loja') {
        const fat = l.v3 === null ? null : numero(l.v3)
        lojas.push({
          mes: textoDoMes(Number(l.am)),
          loja: (l.nome ?? '').trim(),
          regiao: (l.extra ?? '').trim(),
          pago: numero(l.v1),
          pelo: numero(l.v2),
          faturamento: fat !== null && fat > 0 ? fat : null,
        })
      } else if (l.tipo === 'fora') {
        foraDoPadrao.push({
          mes: textoDoMes(Number(l.am)),
          loja: (l.nome ?? '').trim(),
          item: (l.extra ?? '').trim(),
          medida: (l.medida ?? '').trim(),
          preco: numero(l.v1),
          mediana: numero(l.v2),
          quantidade: numero(l.v3),
        })
      } else {
        const parte: Parte = {
          nome: (l.nome ?? '').trim() || 'Sem categoria',
          indice: (l.idx ?? '').trim(),
          categoria: l.tipo === 'item' ? (l.extra ?? '').trim() : '',
          medida: (l.medida ?? '').trim(),
          pago: numero(l.v1),
          pelo: numero(l.v2),
          foraDoPadrao: numero(l.n),
          quantidade: numero(l.v3),
          menor: l.v4 === null ? null : numero(l.v4),
          maior: l.v5 === null ? null : numero(l.v5),
          lojas: numero(l.v6),
        }
        ;(l.tipo === 'item' ? itens : categorias).push(parte)
      }
    }
    const porGastoAMais = (a: Parte, b: Parte) => b.pago - b.pelo - (a.pago - a.pelo)
    categorias.sort((a, b) => b.pago - a.pago)
    itens.sort(porGastoAMais)
    foraDoPadrao.sort(
      (a, b) =>
        b.mes.localeCompare(a.mes) ||
        a.loja.localeCompare(b.loja, 'pt-BR') ||
        a.item.localeCompare(b.item, 'pt-BR')
    )

    return { de, ate, lojas, categorias, itens, foraDoPadrao, itensNoMes, itensNaRede }
  })

  return __giaHandler
})() as ServerHandler<unknown, unknown>

const __MODULE_ID = 'dashboard-preco'
const __CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

// ─── Rota pública ─────────────────────────────────────────────────────────
//
// Chega por `/p/<moduleId>/<resto...>`, que o proxy do portal reescreve para
// `/<moduleId>/__public/<resto...>` antes de bater aqui. O segmento reservado é
// o que separa os dois mundos: sem ele, nada nesta seção é alcançável, e o
// dispatcher autenticado segue sendo o único caminho.
const __PUBLIC_PREFIX = '__public'

/** Casa `:nome` do path declarado contra os segmentos da URL. */
function __giaCasaRota(segmentos: string[], alvo: string[]): Record<string, string> | null {
  if (segmentos.length !== alvo.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < segmentos.length; i++) {
    const s = segmentos[i]!
    if (s.startsWith(':')) {
      if (!alvo[i]) return null
      params[s.slice(1)] = decodeURIComponent(alvo[i]!)
    } else if (s !== alvo[i]) {
      return null
    }
  }
  return params
}

// IP do visitante, para limitar abuso. Atrás da Cloudflare, o 1º do `x-forwarded-for` que chega
// aqui é o da BORDA dela (o Traefik não confia nos IPs da Cloudflare e refaz o cabeçalho): em
// 27/10/2026, as 2.000 últimas batidas do ponto em prod tinham 71 IPs, todos da Cloudflare. Ela
// manda o do visitante em `cf-connecting-ip`. Fora da Cloudflare (direto na origem) os dois são
// forjáveis — por isso o IP NÃO é identidade, só contagem.
function __giaIpDoVisitante(h: Headers): string | null {
  return (
    h.get('cf-connecting-ip')?.trim() ||
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip')?.trim() ||
    null
  )
}

function __giaPublicCtx(req: Request, params: Record<string, string>): PublicServerContext {
  const url = new URL(req.url)
  const resposta = (corpo: BodyInit | null, status: number, headers: Record<string, string>) =>
    new Response(corpo, { status, headers })
  return {
    params,
    method: req.method,
    url,
    // Cabeçalhos postos pelo proxy. NÃO são identidade: dá para forjar. Servem
    // para limitar abuso, e é só isso que se deve pendurar neles.
    ip: __giaIpDoVisitante(req.headers),
    userAgent: req.headers.get('user-agent'),
    body: async <B = unknown>() => {
      try {
        return (await req.json()) as B
      } catch {
        return null
      }
    },
    html: (corpo, init) =>
      resposta(corpo, init?.status ?? 200, {
        'Content-Type': 'text/html; charset=utf-8',
        // Página pública de passagem não deve ser cacheada por proxy: o destino
        // muda quando o cadastro muda, e cache velho manda o cliente ao lugar errado.
        'Cache-Control': 'no-store',
        ...(init?.headers ?? {}),
      }),
    json: (dados, init) =>
      resposta(JSON.stringify(dados ?? null), init?.status ?? 200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      }),
    noContent: () => new Response(null, { status: 204 }),
    redirect: (destino, status) =>
      new Response(null, { status: status ?? 302, headers: { Location: destino } }),
  }
}

/** Despacha a requisição pública, ou devolve null se não for uma. */
async function __giaDespachaPublico(req: Request): Promise<Response | null> {
  const segs = new URL(req.url).pathname.split('/').filter(Boolean)
  const i = segs.indexOf(__PUBLIC_PREFIX)
  if (i < 0) return null
  const resto = segs.slice(i + 1)

  for (const rota of __giaPublicRotas) {
    const params = __giaCasaRota(rota.segmentos, resto)
    if (!params) continue
    if (!rota.methods.includes(req.method)) {
      return new Response(null, { status: 405, headers: { Allow: rota.methods.join(', ') } })
    }
    try {
      return await __giaPublicHandlers[rota.handler]!(__giaPublicCtx(req, params))
    } catch (err) {
      // Rota pública não conta o que deu errado: a mensagem iria para um
      // desconhecido, e detalhe de erro é o que a varredura procura. O motivo
      // fica no log.
      console.error(
        `[${__MODULE_ID}] rota pública ${rota.handler}: ${err instanceof Error ? err.message : String(err)}`
      )
      return new Response(null, { status: 500 })
    }
  }
  // Caminho público que não casa com rota nenhuma: 404 seco, sem dizer quais
  // existem.
  return new Response(null, { status: 404 })
}

/** Resolve o handler pela rota (/functions/v1/<moduleId>/<nome>) ou pelo body. */
function __giaResolveName(req: Request, body: unknown): string | null {
  const segs = new URL(req.url).pathname.split('/').filter(Boolean)
  const last = segs[segs.length - 1]
  if (last && last !== __MODULE_ID && last in __giaHandlers) return last
  const fromBody = (body as { __handler?: unknown } | null)?.__handler
  return typeof fromBody === 'string' && fromBody in __giaHandlers ? fromBody : null
}

Deno.serve(async (req: Request) => {
  // Público ANTES do OPTIONS e do JWT: quem chega aqui não tem sessão, e a
  // resposta não leva CORS aberto porque a página é servida do mesmo host.
  const publico = await __giaDespachaPublico(req)
  if (publico) return publico

  if (req.method === 'OPTIONS') return new Response('ok', { headers: __CORS })
  /**
   * O id que o CLIENTE gerou para esta chamada ("x-gia-call-id").
   *
   * Vai para o log de toda falha e volta no header da resposta. É por ele que se acha a
   * chamada no log sem depender de casar horário com o relato — inclusive quando a
   * resposta não chega ao navegador, que é quando a "ref" do handler não existe.
   */
  const callId = req.headers.get('x-gia-call-id') ?? 'sem-id'
  const comId = { ...__CORS, 'Content-Type': 'application/json', 'x-gia-call-id': callId }
  try {
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {}
    const name = __giaResolveName(req, body)
    if (!name) {
      throw new HttpError(
        404,
        `handler não encontrado nesta função. Disponíveis: ${Object.keys(__giaHandlers).join(', ')}`
      )
    }
    // JWT verificado SEMPRE, antes do handler — este endpoint só atende
    // usuário autenticado do portal (princípio nº 1 do CLAUDE.md).
    const user = await __giaVerifyUser(req)
    const result = await __giaHandlers[name]!(__giaBuildContext(body, req, user))
    return new Response(JSON.stringify(result ?? null), { headers: comId })
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500
    const message = err instanceof Error ? err.message : String(err)
    // Uma linha por falha, com o id do cliente na frente — é o que torna o log
    // pesquisável por quem recebeu o erro na tela.
    console.error(`[${__MODULE_ID}] call=${callId} status=${status} — ${message}`)
    // ⚠️ 502 e 504 NÃO chegam ao navegador: a Cloudflare na frente do portal troca o corpo
    // da origem por "error code: 502" SEM os headers de CORS, e o navegador bloqueia a
    // resposta — a tela via "Failed to send a request to the Edge Function" no lugar da
    // mensagem do handler (ADM APP, 19/10/2026; 500, 503 e 424 passam intactos, medido).
    // Sai 503, que é o mesmo "dependência fora", e o status original vai no header e no corpo.
    const naBorda = status === 502 || status === 504 ? 503 : status
    return new Response(
      JSON.stringify(
        naBorda === status ? { error: message, callId } : { error: message, callId, status }
      ),
      {
        status: naBorda,
        headers: naBorda === status ? comId : { ...comId, 'x-gia-status-original': String(status) },
      }
    )
  }
})
