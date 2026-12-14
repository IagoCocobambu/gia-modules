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
  tipo: GiaTipoUsuario
}
type GiaTipoUsuario = 'tecnico' | 'cliente'
type GiaUsuarioComPermissao = {
  id: string
  nome: string | null
  email: string | null
  tipo: GiaTipoUsuario
}
type GiaFiltroUsuarios = { tipo?: GiaTipoUsuario; empresaId?: number; operacaoRef?: string }
type GiaEmpresa = {
  id: number
  nome: string
  razaoSocial: string
  cnpj: string
  tipoRegistro: 'empresa' | 'propriedade'
  organizacao: string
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
  captcha: GiaCaptchaPublico
  formulario: () => Promise<GiaFormularioRecebido>
  anexos: GiaAnexosPublicos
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
  credencial: (
    integracao: string,
    opts?: { escopo?: string; empresaId?: number }
  ) => Promise<GiaCredencial>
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
  usuariosComPermissao: (
    chave: string,
    filtro?: GiaFiltroUsuarios
  ) => Promise<GiaUsuarioComPermissao[]>
  requireUsuarioElegivel: (
    usuarioId: string,
    criterio: GiaFiltroUsuarios & { permissao: string }
  ) => Promise<GiaUsuarioComPermissao>
  operacoes: () => Promise<GiaOperacao[]>
  requireOperacao: (ref: string, opcoes?: OpcoesDeOperacao) => Promise<GiaOperacao>
  definirTipoEc: (ec: string, tipo: GiaEc['tipo']) => Promise<GiaEcAlterado>
  armazens: () => Promise<GiaArmazem[]>
  requireArmazem: (armazemId: number) => Promise<GiaArmazem>
  requireDestino: (localEstoqueId: number) => Promise<GiaArmazem>
  anexos: GiaAnexos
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
async function __giaOperacoes(scope: EmpresaScope, orgs?: string[]): Promise<GiaOperacao[]> {
  if (!scope.all && scope.empresaIds.length === 0) return []
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const filtro = scope.all ? '' : `&empresa_id=in.(${scope.empresaIds.join(',')})`
  // Multi-organização (E7d): só as operações de empresas das organizações liberadas para o módulo.
  // `!inner` faz o embed filtrar a linha-mãe; há uma FK só de operacoes para empresas.
  const porOrg = orgs
    ? `&empresas.organizacao_id=in.(${orgs.map((o) => encodeURIComponent(o)).join(',')})`
    : ''
  const res = await fetch(
    `${env('SUPABASE_URL')}/rest/v1/operacoes?deleted_at=is.null` +
      `&select=operacao_id,operacao_ref,nome_operacao,tipo_operacao,empresa_id,ativo,` +
      `sigla_operacao,data_abertura,data_fechamento,` +
      `operacoes_rankings(rankings_areas(chave,ativo),rankings_opcoes(nome)),` +
      // Vínculos e planos no MESMO embed (alpha.71). Ordenados por `id` pelo
      // mesmo motivo das integrações da Empresa: o primeiro de cada tipo é o
      // `locRefs`, e a escolha não pode depender da ordem do PostgREST.
      `operacoes_integracoes(id,tipo,p_loc_ref,p_descricao,ativo,deleted_at),` +
      `operacoes_planos(tipo,ativo,deleted_at)${orgs ? ',empresas!inner(organizacao_id)' : ''}` +
      `&operacoes_integracoes.order=id&operacoes_planos.order=tipo${filtro}${porOrg}`,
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
async function __giaEmpresas(scope: EmpresaScope, orgs?: string[]): Promise<GiaEmpresa[]> {
  if (!scope.all && scope.empresaIds.length === 0) return []
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const filtro =
    (scope.all ? '' : `&empresa_id=in.(${scope.empresaIds.join(',')})`) +
    // Multi-organização (E7d): só as empresas das organizações liberadas para o módulo.
    (orgs ? `&organizacao_id=in.(${orgs.map((o) => encodeURIComponent(o)).join(',')})` : '')
  const res = await fetch(
    `${env('SUPABASE_URL')}/rest/v1/empresas?deleted_at=is.null` +
      `&select=empresa_id,cnpj,tipo_registro,organizacao_id,razao_social,nome_fantasia,icms_vinho,ativo,` +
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
    organizacao_id?: string | null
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
      // Multi-organização (0780): GCB, CJL… O padrão cobre banco anterior à coluna.
      organizacao: e.organizacao_id || 'GCB',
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
  opts: { escopo?: string; empresaId?: number } | undefined,
  req: Request
): Promise<GiaCredencial> {
  const escopo = (opts?.escopo ?? '').trim()
  // Multi-organização (E2f): com `empresaId`, o BFF entrega a credencial da ORGANIZAÇÃO da empresa
  // (depois de conferir que ela está no escopo de quem pede e liberada para o módulo). Sem ela, a da
  // GCB — o comportamento de sempre.
  const empresaId =
    opts?.empresaId != null && Number.isInteger(Number(opts.empresaId)) ? Number(opts.empresaId) : null
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization')
  // O cache vale para a instância inteira, ou seja, para outros usuários. Por empresa, a conferência
  // de escopo é do BFF e é por usuário: a chave leva quem pediu, senão o próximo usuário levaria o
  // token sem passar pela conferência.
  const chave =
    empresaId == null
      ? `${integracao}|${escopo}`
      : `${integracao}|${escopo}|${empresaId}|${auth ?? ''}`
  // Margem de 60s: o token não pode vencer no meio da chamada que ele autoriza.
  const cacheado = __giaCredCache.get(chave)
  if (cacheado && cacheado.expiraEm > Date.now() + 60_000) return cacheado.valor

  const base = envOptional('BFF_URL')
  if (!base) {
    throw new HttpError(503, 'credencial de integração indisponível (BFF_URL não configurada)')
  }
  if (!auth) throw new HttpError(401, 'requisição sem Authorization')

  let res: Response
  try {
    res = await fetch(
      `${base.replace(/\/+$/, '')}/integrations/${encodeURIComponent(integracao)}/token`,
      {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modulo: __MODULE_ID,
          escopo,
          ...(empresaId != null ? { empresa_id: empresaId } : {}),
        }),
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
  const vazio: GiaPerfilUsuario = {
    id: user.id,
    email: user.email,
    nome: null,
    legacyUserId: null,
    tipo: 'cliente',
  }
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
    // Mesma leitura da tela de Usuários: só `tecnico` é técnico; ausente = cliente.
    tipo: r.atributos?.['tipo'] === 'tecnico' ? 'tecnico' : 'cliente',
  }
}
// ── Quem tem uma permissão (alpha.73) ───────────────────────────────────────
// RPC `usuarios_elegiveis` (migration 0733), só para o service_role: o
// solicitante é o usuário já verificado no JWT, e o banco aplica as mesmas
// guardas da tela (chave consultável, quem pergunta participa do módulo, a
// empresa/loja está no escopo dele). Recusa do banco vira 403/400 com a
// mensagem dele; nunca lista vazia silenciosa.
async function __giaUsuariosElegiveis(
  solicitante: string,
  chave: string,
  filtro: GiaFiltroUsuarios | undefined,
  usuarioId: string | null
): Promise<GiaUsuarioComPermissao[]> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  let res: Response
  try {
    res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/usuarios_elegiveis`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Content-Profile': 'public',
      },
      body: JSON.stringify({
        p_solicitante: solicitante,
        p_chave: chave,
        p_tipo: filtro?.tipo ?? null,
        p_empresa_id: filtro?.empresaId ?? null,
        p_operacao_ref: filtro?.operacaoRef?.trim() || null,
        p_usuario_id: usuarioId,
      }),
    })
  } catch (e) {
    throw new HttpError(502, `cadastro de usuários indisponível (${String(e)})`)
  }
  if (!res.ok) {
    const erro = (await res.json().catch(() => ({}))) as { code?: string; message?: string }
    const msg = String(erro.message ?? '').replace(/^usuarios_elegiveis: /, '')
    if (erro.code === '42501') throw new HttpError(403, msg || 'consulta não autorizada')
    if (erro.code === '22023') throw new HttpError(400, msg || 'parâmetro inválido')
    throw new HttpError(500, 'falha ao consultar quem tem a permissão')
  }
  const rows = (await res.json()) as Array<{
    id: string
    nome: string | null
    email: string | null
    tipo: string | null
  }>
  return rows.map((r) => ({
    id: r.id,
    nome: r.nome ?? null,
    email: r.email ?? null,
    tipo: r.tipo === 'tecnico' ? 'tecnico' : 'cliente',
  }))
}
// Multi-organização (E5): chave de rede por organização. A MESMA regra de `@gia-cb/sdk/permissions`
// (`rede.ts`), repetida aqui porque o runtime é gerado auto-contido. `<modulo>.ler-rede` é a rede
// geral (todas as organizações); `<modulo>.ler-rede-gcb`, só o Coco Bambu; `-cjl`, só a Cajú Limão.
function __giaEhChaveDeRede(chave: string): boolean {
  return chave.includes('.') && chave.endsWith('-rede')
}
function __giaEhCodigoDeOrganizacao(sufixo: string): boolean {
  return (
    sufixo.length >= 2 &&
    sufixo.length <= 10 &&
    [...sufixo].every((c) => (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9'))
  )
}
/** Tem a permissão? Para chave de rede, vale a geral ou qualquer variante `<chave>-<org>`. */
function __giaTemPermissao(perms: string[], chave: string): boolean {
  if (perms.includes(chave)) return true
  if (!__giaEhChaveDeRede(chave)) return false
  const prefixo = chave + '-'
  return perms.some((p) => p.startsWith(prefixo) && __giaEhCodigoDeOrganizacao(p.slice(prefixo.length)))
}
/**
 * Organizações que a pessoa alcança SÓ por variantes da chave de rede. `null` = tem a chave geral
 * (todas as organizações, sem filtro — o comportamento de antes da multi-organização).
 */
function __giaOrganizacoesDasVariantes(perms: string[], chave: string): string[] | null {
  if (perms.includes(chave)) return null
  const prefixo = chave + '-'
  return perms
    .filter((p) => p.startsWith(prefixo) && __giaEhCodigoDeOrganizacao(p.slice(prefixo.length)))
    .map((p) => p.slice(prefixo.length).toUpperCase())
}
// ── Organizações liberadas para ESTE módulo (multi-organização, E7d; gia.modulo_organizacoes, 0792).
// A GCB vale sempre; cada linha libera outra organização para o módulo. Enquanto o módulo não for
// liberado para o CJL, ctx.empresas()/operacoes() e requireEmpresa/requireOperacao não entregam
// nada do CJL — nem a quem tem as duas organizações no escopo. Sem a tabela (migration ainda não
// aplicada) ou com erro, só a GCB: é o que todo mundo enxerga hoje.
async function __giaOrganizacoesDoModulo(): Promise<string[]> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  try {
    const res = await fetch(
      `${env('SUPABASE_URL')}/rest/v1/modulo_organizacoes?select=organizacao_id` +
        `&module_id=eq.${encodeURIComponent(__MODULE_ID)}`,
      { headers: { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'gia' } }
    )
    if (!res.ok) return ['GCB']
    const rows = (await res.json()) as Array<{ organizacao_id: string }>
    const outras = rows
      .map((r) => String(r.organizacao_id ?? '').trim().toLowerCase())
      .filter(__giaEhCodigoDeOrganizacao)
      .map((o) => o.toUpperCase())
    return [...new Set(['GCB', ...outras])]
  } catch {
    return ['GCB']
  }
}
/** Empresas das organizações informadas (gia.empresas.organizacao_id, 0780). */
async function __giaEmpresasDasOrganizacoes(orgs: string[]): Promise<Set<number>> {
  if (orgs.length === 0) return new Set()
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const res = await fetch(
    env('SUPABASE_URL') +
      '/rest/v1/empresas?select=empresa_id&organizacao_id=in.(' +
      orgs.map((o) => encodeURIComponent(o)).join(',') +
      ')',
    { headers: { apikey: key, Authorization: 'Bearer ' + key, 'Accept-Profile': 'gia' } }
  )
  if (!res.ok) throw new HttpError(500, 'falha ao consultar as empresas da rede')
  return new Set(((await res.json()) as Array<{ empresa_id: number }>).map((e) => e.empresa_id))
}
function __giaNormRef(ref: unknown): string {
  return String(ref ?? '').trim().toLowerCase()
}
function __giaBuildContext(body: unknown, req: Request, user: GiaUser): ServerContext<unknown> {
  let row: Promise<__GiaCacheRow> | null = null
  const cache = () => (row ??= __giaCacheRow(user.id))
  // Chave de rede responde pela família (geral ou por organização) — ver __giaTemPermissao.
  const hasPermission = (permission: string) =>
    cache().then((r) => __giaTemPermissao(r.effective_permissions ?? [], permission))
  const empresaScope = () =>
    cache().then((r) => ({ all: !!r.escopo_todas, empresaIds: r.empresa_ids ?? [] }))
  // Multi-organização (E7d): uma consulta por requisição, só quando alguém pede empresa ou loja.
  let orgsDoModulo: Promise<string[]> | null = null
  const organizacoesDoModulo = () => (orgsDoModulo ??= __giaOrganizacoesDoModulo())
  let ops: Promise<GiaOperacao[]> | null = null
  const operacoes = () =>
    (ops ??= Promise.all([empresaScope(), organizacoesDoModulo()]).then(([s, o]) =>
      __giaOperacoes(s, o)
    ))
  let emps: Promise<GiaEmpresa[]> | null = null
  const empresas = () =>
    (emps ??= Promise.all([empresaScope(), organizacoesDoModulo()]).then(([s, o]) =>
      __giaEmpresas(s, o)
    ))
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
    if (!achado) throw new HttpError(403, `destino "${localEstoqueId}" fora do seu escopo de acesso`)
    return achado
  }
  let perfil: Promise<GiaPerfilUsuario> | null = null
  const perfilUsuario = () => (perfil ??= __giaPerfilUsuario(user))
  const legacyUserId = () => perfilUsuario().then((p) => p.legacyUserId)
  const usuariosComPermissao = (chave: string, filtro?: GiaFiltroUsuarios) =>
    __giaUsuariosElegiveis(user.id, chave, filtro, null)
  const requireUsuarioElegivel = async (
    usuarioId: string,
    criterio: GiaFiltroUsuarios & { permissao: string }
  ) => {
    const id = String(usuarioId ?? '').trim()
    // Id que não é UUID nem chega ao banco (o cast falharia com 500).
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new HttpError(422, `usuário "${usuarioId}" não é elegível para ${criterio.permissao}`)
    }
    const { permissao, ...filtro } = criterio
    const [achado] = await __giaUsuariosElegiveis(user.id, permissao, filtro, id)
    // Uma mensagem só para inativo, sem a chave, de outro tipo e fora da loja:
    // a tela já mostrou quem é elegível; o servidor só confirma.
    if (!achado) throw new HttpError(422, `usuário "${usuarioId}" não é elegível para ${permissao}`)
    return achado
  }
  return {
    body,
    headers: req.headers,
    enviarEmail: (input: GiaEmailInput) => __giaEnviarEmail(input, req),
    credencial: (integracao: string, opts?: { escopo?: string; empresaId?: number }) =>
      __giaCredencial(integracao, opts, req),
    gerarTexto: (input: GiaTextoInput) => __giaGerarTexto(input, req),
    empresas,
    definirTipoEc,
    armazens,
    requireArmazem,
    requireDestino,
    anexos: __giaAnexosDoUsuario(user),
    callModule: <R>(moduleId: string, handler: string, b?: unknown) =>
      __giaCallModule(moduleId, handler, b, req) as Promise<R>,
    perfilUsuario,
    legacyUserId,
    usuariosComPermissao,
    requireUsuarioElegivel,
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
      // Multi-organização (E7d): empresa de organização não liberada para este módulo responde igual
      // a empresa fora do escopo — quem sonda não descobre que ela existe.
      const liberadas = await __giaEmpresasDasOrganizacoes(await organizacoesDoModulo())
      if (!liberadas.has(Number(empresaId))) {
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
        let todas = await __giaOperacoes({ all: true, empresaIds: [] }, await organizacoesDoModulo())
        // Multi-organização (E5): quem só tem a rede de UMA organização (`.ler-rede-gcb`) alcança só
        // as lojas dela. Com a chave geral, nenhuma consulta a mais: a lista é a de sempre.
        const orgs = __giaOrganizacoesDasVariantes(
          (await cache()).effective_permissions ?? [],
          `${__MODULE_ID}.ler-rede`
        )
        if (orgs) {
          const daRede = await __giaEmpresasDasOrganizacoes(orgs)
          todas = todas.filter((o) => daRede.has(o.empresaId))
        }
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

// ─── Anexos: funções puras (detecção de tipo, PDF ativo, nome) ────────────
type __GiaTipoAnexo = 'application/pdf' | 'image/jpeg' | 'image/png'

/** Tipo REAL pelos primeiros bytes. Extensão e Content-Type do navegador não contam. */
function __giaDetectarTipo(b: Uint8Array): __GiaTipoAnexo | null {
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) {
    return 'application/pdf'
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return 'image/png'
  }
  return null
}

function __giaExtensaoDoTipo(t: __GiaTipoAnexo): string {
  return t === 'application/pdf' ? 'pdf' : t === 'image/png' ? 'png' : 'jpg'
}

/** Bytes como texto latin1 (1 byte = 1 caractere), em blocos para não estourar a pilha. */
function __giaLatin1(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, Array.from(b.subarray(i, i + 0x8000)))
  }
  return s
}

// Nomes de PDF que executam algo, carregam arquivo dentro ou mandam dados para fora.
// Links (/URI) e formulário simples (/AcroForm) passam.
const __GIA_PDF_ATIVO =
  /\/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|XFA|GoToE|SubmitForm|ImportData)(?![A-Za-z0-9])/

/** O nome de PDF pode vir com escapes (#4A = J): normaliza antes de procurar. */
function __giaPdfAtivoNoTexto(texto: string): boolean {
  const normal = texto.replace(/#([0-9A-Fa-f]{2})/g, (_m: string, h: string) =>
    String.fromCharCode(parseInt(h, 16))
  )
  return __GIA_PDF_ATIVO.test(normal)
}

async function __giaInflar(dados: Uint8Array, max: number): Promise<Uint8Array> {
  const leitor = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  const partes: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    total += value.length
    if (total > max) {
      await leitor.cancel()
      throw new Error('conteúdo grande demais')
    }
    partes.push(value)
  }
  const saida = new Uint8Array(total)
  let pos = 0
  for (const p of partes) {
    saida.set(p, pos)
    pos += p.length
  }
  return saida
}

/**
 * true quando o PDF tem conteúdo ativo OU quando não dá para conferir (cifrado,
 * filtro desconhecido, estrutura quebrada). Na dúvida, recusa: o candidato
 * consegue gerar o PDF de novo; o portal não consegue desfazer um arquivo ruim
 * aberto na loja.
 *
 * Procura no texto cru e dentro dos "object streams" comprimidos (/ObjStm), que
 * é onde um dicionário com /JS se esconde da busca simples.
 */
async function __giaPdfTemConteudoAtivo(b: Uint8Array): Promise<boolean> {
  const texto = __giaLatin1(b)
  if (__giaPdfAtivoNoTexto(texto)) return true
  if (/\/Encrypt(?![A-Za-z0-9])/.test(texto)) return true
  const re = /stream(\r\n|\n|\r)/g
  let m: RegExpExecArray | null
  let vistos = 0
  let inflados = 0
  while ((m = re.exec(texto))) {
    if (++vistos > 5000) return true
    // "endstream" também casa com "stream": não é início de dados.
    if (m.index >= 3 && texto.slice(m.index - 3, m.index) === 'end') continue
    const inicioObj = texto.lastIndexOf(' obj', m.index)
    if (inicioObj < 0 || m.index - inicioObj > 8192) continue
    const dict = texto.slice(inicioObj, m.index)
    if (!/\/ObjStm(?![A-Za-z0-9])/.test(dict)) continue
    const inicio = m.index + m[0].length
    const fim = texto.indexOf('endstream', inicio)
    if (fim < 0) return true
    const filtros = dict.match(/\/(FlateDecode|Fl|ASCIIHexDecode|AHx|ASCII85Decode|A85|LZWDecode|LZW|RunLengthDecode|RL|CCITTFaxDecode|JBIG2Decode|DCTDecode|JPXDecode|Crypt)(?![A-Za-z0-9])/g) ?? []
    if (filtros.length !== 1 || !/^\/(FlateDecode|Fl)$/.test(filtros[0]!)) return true
    if (/\/DecodeParms(?![A-Za-z0-9])/.test(dict)) return true
    // O fim dos dados: pelo /Length direto, ou tirando UM fim de linha antes do endstream.
    const tam = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict)
    let dados: Uint8Array
    if (tam && inicio + Number(tam[1]) <= fim) {
      dados = b.subarray(inicio, inicio + Number(tam[1]))
    } else {
      let corte = fim
      if (texto[corte - 1] === '\n') corte--
      if (texto[corte - 1] === '\r') corte--
      dados = b.subarray(inicio, corte)
    }
    let aberto: Uint8Array
    try {
      aberto = await __giaInflar(dados, 20000000 - inflados)
    } catch {
      return true
    }
    inflados += aberto.length
    if (__giaPdfAtivoNoTexto(__giaLatin1(aberto))) return true
  }
  return false
}

/** Nome do arquivo para MOSTRAR. Nunca vira caminho: o caminho é sorteado pelo banco. */
function __giaLimparNomeDeArquivo(nome: unknown): string {
  let s = typeof nome === 'string' ? nome : ''
  s = s
    .normalize('NFC')
    // controle, e os de direção de texto que disfarçam extensão ("cv" + U+202E + "fdp.exe")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/[\/\\:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
  if (s.length > 120) {
    const ext = /\.[A-Za-z0-9]{1,5}$/.exec(s)?.[0] ?? ''
    s = s.slice(0, 120 - ext.length) + ext
  }
  return s || 'arquivo'
}

/** Nome do download: o nome limpo, com a extensão do tipo REAL. */
function __giaNomeParaBaixar(nome: unknown, tipo: __GiaTipoAnexo): string {
  const base = __giaLimparNomeDeArquivo(nome).replace(/\.[A-Za-z0-9]{1,5}$/, '').slice(0, 110)
  return (base || 'arquivo') + '.' + __giaExtensaoDoTipo(tipo)
}


// ─── Rota pública: captcha, formulário com arquivo e anexos (alpha.74) ─────
type GiaTipoDeAnexo = __GiaTipoAnexo
type GiaArquivoRecebido = { campo: string; nome: string; tipo: GiaTipoDeAnexo; tamanho: number }
type GiaFormularioRecebido = { campos: Record<string, string>; arquivos: GiaArquivoRecebido[] }
type GiaCaptchaPublico = {
  chavePublica: string | null
  acao: string
  exigir: (token?: unknown) => Promise<void>
}
type GiaAnexosPublicos = {
  guardar: (arquivo: GiaArquivoRecebido) => Promise<string>
  confirmar: (ids: string[]) => Promise<void>
}
type GiaAnexoInfo = { id: string; tipo: GiaTipoDeAnexo; tamanho: number; nome: string; criadoEm: string }
type GiaAnexos = {
  info: (ids: string[]) => Promise<GiaAnexoInfo[]>
  urlDeLeitura: (
    id: string,
    opcoes?: { validadeSeg?: number; nome?: string }
  ) => Promise<{ url: string; expiraEm: string }>
  apagar: (id: string) => Promise<void>
}

class RecusaPublica extends Error {
  readonly status: number
  readonly motivo: string
  constructor(status: number, motivo: string, mensagem: string) {
    super(mensagem)
    this.name = 'RecusaPublica'
    this.status = status
    this.motivo = motivo
  }
}

// Mensagens que vão para um DESCONHECIDO: dizem o que fazer, nunca o porquê interno.
const __GIA_RECUSAS: Record<string, [number, string]> = {
  captcha: [403, 'Não conseguimos confirmar que o envio é de uma pessoa. Recarregue a página e tente de novo.'],
  captcha_indisponivel: [503, 'A verificação de segurança está fora do ar agora. Tente de novo em alguns minutos.'],
  anexos_nao_liberados: [403, 'O envio de arquivos não está disponível nesta página.'],
  grande_demais: [413, 'O envio passou do tamanho permitido.'],
  muitos_arquivos: [413, 'Arquivos demais neste envio.'],
  tipo_nao_aceito: [415, 'Tipo de arquivo não aceito. Envie PDF, JPG ou PNG.'],
  conteudo_ativo: [415, 'Este PDF tem script, arquivo embutido ou senha e não pode ser aceito. Salve de novo pela opção "Imprimir como PDF" e envie.'],
  limite: [429, 'Muitos envios agora. Tente de novo mais tarde.'],
  formato: [400, 'O envio chegou num formato inválido. Recarregue a página e tente de novo.'],
}

function __giaRecusa(motivo: string, detalhe?: string): RecusaPublica {
  const [status, mensagem] = __GIA_RECUSAS[motivo] ?? [400, 'Envio recusado.']
  return new RecusaPublica(status, motivo, detalhe ? mensagem + ' ' + detalhe : mensagem)
}

function __giaServico(): Record<string, string> {
  const k = env('SUPABASE_SERVICE_ROLE_KEY')
  return { apikey: k, Authorization: 'Bearer ' + k }
}

const __GIA_BUCKET_ANEXOS = 'anexos-publicos'
const __GIA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ── Captcha ────────────────────────────────────────────────────────────────

/** A "ação" do widget: o id do módulo no formato que o Turnstile aceita (até 32). */
function __giaCaptchaAcao(): string {
  return __MODULE_ID.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32)
}

/**
 * Confere o token com a Cloudflare. Recusa (nunca deixa passar) quando: não há
 * segredo no ambiente, a Cloudflare não responde, o token é inválido, vencido ou
 * repetido, foi emitido para OUTRA ação (outro módulo) ou para um host fora de
 * TURNSTILE_HOSTNAMES (quando a lista existe).
 */
async function __giaCaptchaVerificar(token: unknown): Promise<void> {
  const segredo = envOptional('TURNSTILE_SECRET_KEY')
  if (!segredo) throw __giaRecusa('captcha_indisponivel')
  if (typeof token !== 'string' || token.length < 10 || token.length > 2048) {
    throw __giaRecusa('captcha')
  }
  const corpo = new URLSearchParams({ secret: segredo, response: token })
  corpo.set('idempotency_key', crypto.randomUUID())
  let r: Response
  try {
    r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: corpo,
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw __giaRecusa('captcha_indisponivel')
  }
  if (!r.ok) throw __giaRecusa('captcha_indisponivel')
  const d = (await r.json().catch(() => null)) as {
    success?: boolean
    action?: string
    hostname?: string
    'error-codes'?: string[]
  } | null
  if (!d) throw __giaRecusa('captcha_indisponivel')
  if (d.success !== true) {
    const codigos = d['error-codes'] ?? []
    if (codigos.includes('internal-error')) throw __giaRecusa('captcha_indisponivel')
    // Segredo errado no ambiente é problema NOSSO, não do visitante: fica no log.
    if (codigos.some((c) => c.includes('secret'))) {
      console.error('[' + __MODULE_ID + '] captcha: segredo recusado pela Cloudflare (' + codigos.join(',') + ')')
      throw __giaRecusa('captcha_indisponivel')
    }
    throw __giaRecusa('captcha')
  }
  if (d.action !== __giaCaptchaAcao()) throw __giaRecusa('captcha')
  const hosts = (envOptional('TURNSTILE_HOSTNAMES') ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
  if (hosts.length > 0 && !hosts.includes(String(d.hostname ?? '').toLowerCase())) {
    throw __giaRecusa('captcha')
  }
}

// ── Configuração do módulo (decidida pelo PORTAL) ──────────────────────────

type __GiaAnexosConfig = { max_bytes: number; max_arquivos: number; tipos: string[] }
let __giaAnexosCfg: { valor: __GiaAnexosConfig | null; ate: number } | null = null

/** A liberação do módulo, ou null se o portal não liberou. Guarda por 60 s. */
async function __giaAnexosConfig(): Promise<__GiaAnexosConfig | null> {
  if (__giaAnexosCfg && __giaAnexosCfg.ate > Date.now()) return __giaAnexosCfg.valor
  const r = await fetch(
    env('SUPABASE_URL') +
      '/rest/v1/anexos_publicos_modulos?select=max_bytes,max_arquivos,tipos&ativo=is.true&modulo_id=eq.' +
      encodeURIComponent(__MODULE_ID),
    { headers: __giaServico(), signal: AbortSignal.timeout(10000) }
  )
  if (!r.ok) throw new Error('anexos: falha ao ler a liberação do módulo (HTTP ' + r.status + ')')
  const linhas = (await r.json()) as __GiaAnexosConfig[]
  const valor = linhas[0] ?? null
  __giaAnexosCfg = { valor, ate: Date.now() + 60000 }
  return valor
}

// ── Formulário com arquivo ─────────────────────────────────────────────────

/** Estado de UMA requisição pública: captcha, bytes recebidos e ids guardados. */
type __GiaEstadoPublico = {
  rotaComAnexos: boolean
  captchaOk: boolean
  bytes: WeakMap<object, Uint8Array>
  guardados: Set<string>
}

/** Lê o corpo com teto: recusa ANTES de ler tudo quando o tamanho já passa. */
async function __giaLerCorpoComTeto(req: Request, max: number): Promise<Uint8Array> {
  const declarado = Number(req.headers.get('content-length') ?? NaN)
  if (Number.isFinite(declarado) && declarado > max) throw __giaRecusa('grande_demais')
  if (!req.body) return new Uint8Array(0)
  const leitor = req.body.getReader()
  const partes: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    total += value.length
    if (total > max) {
      await leitor.cancel().catch(() => {})
      throw __giaRecusa('grande_demais')
    }
    partes.push(value)
  }
  const saida = new Uint8Array(total)
  let pos = 0
  for (const p of partes) {
    saida.set(p, pos)
    pos += p.length
  }
  return saida
}

async function __giaFormulario(req: Request, estado: __GiaEstadoPublico): Promise<GiaFormularioRecebido> {
  const cfg = await __giaAnexosConfig()
  if (!cfg) throw __giaRecusa('anexos_nao_liberados')
  const ct = req.headers.get('content-type') ?? ''
  if (!/^multipart\/form-data;\s*boundary=/i.test(ct)) throw __giaRecusa('formato')
  const bruto = await __giaLerCorpoComTeto(req, cfg.max_arquivos * cfg.max_bytes + 1048576)
  let fd: FormData
  try {
    fd = await new Response(bruto, { headers: { 'content-type': ct } }).formData()
  } catch {
    throw __giaRecusa('formato')
  }
  const mb = (cfg.max_bytes / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  const campos: Record<string, string> = {}
  const arquivos: GiaArquivoRecebido[] = []
  let nCampos = 0
  let tamCampos = 0
  for (const [campo, valor] of fd.entries()) {
    if (campo.length > 100) throw __giaRecusa('formato')
    if (typeof valor === 'string') {
      if (++nCampos > 200) throw __giaRecusa('formato')
      tamCampos += valor.length
      if (tamCampos > 1048576) throw __giaRecusa('grande_demais')
      campos[campo] = valor
      continue
    }
    // <input type="file"> vazio chega como arquivo sem nome e sem conteúdo.
    if (valor.size === 0 && !valor.name) continue
    if (arquivos.length >= cfg.max_arquivos) {
      throw __giaRecusa('muitos_arquivos', 'Envie no máximo ' + cfg.max_arquivos + '.')
    }
    if (valor.size === 0) throw __giaRecusa('tipo_nao_aceito')
    if (valor.size > cfg.max_bytes) {
      throw __giaRecusa('grande_demais', 'Cada arquivo pode ter até ' + mb + ' MB.')
    }
    const bytes = new Uint8Array(await valor.arrayBuffer())
    const tipo = __giaDetectarTipo(bytes)
    if (!tipo || !cfg.tipos.includes(tipo)) throw __giaRecusa('tipo_nao_aceito')
    if (tipo === 'application/pdf' && (await __giaPdfTemConteudoAtivo(bytes))) {
      throw __giaRecusa('conteudo_ativo')
    }
    // Congelado: o handler não troca o tipo nem o nome do que foi conferido.
    // O nome já sai com a extensão do tipo REAL ("cv.pdf.hta" com bytes de JPEG
    // vira "cv.pdf.jpg"): o módulo grava e mostra esse nome, e um download feito
    // por ele — fora do link do portal — não pode levar uma extensão executável.
    const arquivo: GiaArquivoRecebido = Object.freeze({
      campo,
      nome: __giaNomeParaBaixar(valor.name, tipo),
      tipo,
      tamanho: bytes.length,
    })
    estado.bytes.set(arquivo, bytes)
    arquivos.push(arquivo)
  }
  return { campos, arquivos }
}

// ── Guardar e confirmar (rota pública) ─────────────────────────────────────

async function __giaHex(buf: ArrayBuffer): Promise<string> {
  return Array.from(new Uint8Array(buf))
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')
}

async function __giaAnexoGuardar(
  arquivo: GiaArquivoRecebido,
  estado: __GiaEstadoPublico,
  ip: string | null
): Promise<string> {
  if (!estado.rotaComAnexos) {
    throw new Error('ctx.anexos.guardar: a rota não declara "anexos: true" no config.public')
  }
  if (!estado.captchaOk) {
    throw new Error('ctx.anexos.guardar: chame ctx.captcha.exigir(token) antes, nesta mesma requisição')
  }
  const bytes = arquivo && typeof arquivo === 'object' ? estado.bytes.get(arquivo) : undefined
  if (!bytes) {
    throw new Error('ctx.anexos.guardar: só aceita um arquivo devolvido por ctx.formulario() nesta requisição')
  }
  if (estado.guardados.size >= 20) throw __giaRecusa('muitos_arquivos')
  const sha = await __giaHex(await crypto.subtle.digest('SHA-256', bytes))
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/anexos_publicos_reservar', {
    method: 'POST',
    headers: { ...__giaServico(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_modulo: __MODULE_ID,
      p_tipo: arquivo.tipo,
      p_bytes: bytes.length,
      p_sha256: sha,
      p_nome: arquivo.nome,
      p_ip: ip ? ip.slice(0, 64) : null,
      p_extensao: __giaExtensaoDoTipo(arquivo.tipo),
    }),
    signal: AbortSignal.timeout(15000),
  })
  const texto = await r.text()
  if (!r.ok) {
    const m = texto.slice(0, 300)
    if (/limite_(modulo|ip)/.test(m)) throw __giaRecusa('limite')
    if (/anexos_nao_liberados/.test(m)) throw __giaRecusa('anexos_nao_liberados')
    if (/tipo_nao_aceito/.test(m)) throw __giaRecusa('tipo_nao_aceito')
    if (/grande_demais/.test(m)) throw __giaRecusa('grande_demais')
    throw new Error('anexos: reserva recusada (HTTP ' + r.status + '): ' + m)
  }
  const linhas = JSON.parse(texto) as { id: string; caminho: string }[]
  const linha = Array.isArray(linhas) ? linhas[0] : undefined
  if (!linha || !__GIA_UUID.test(linha.id)) throw new Error('anexos: reserva sem retorno')

  let falha: string | null = null
  try {
    const up = await fetch(
      env('SUPABASE_URL') + '/storage/v1/object/' + __GIA_BUCKET_ANEXOS + '/' + linha.caminho,
      {
        method: 'POST',
        headers: { ...__giaServico(), 'Content-Type': arquivo.tipo, 'x-upsert': 'false' },
        body: bytes,
        signal: AbortSignal.timeout(60000),
      }
    )
    if (!up.ok) falha = 'HTTP ' + up.status + ' ' + (await up.text()).slice(0, 200)
  } catch (e) {
    falha = e instanceof Error ? e.message : String(e)
  }
  if (falha) {
    // A reserva sem arquivo some; o arquivo, se chegou a gravar, a limpeza recolhe.
    await fetch(
      env('SUPABASE_URL') +
        '/rest/v1/anexos_publicos?id=eq.' + linha.id + '&modulo_id=eq.' + encodeURIComponent(__MODULE_ID),
      { method: 'DELETE', headers: __giaServico() }
    ).catch(() => {})
    throw new Error('anexos: falha ao gravar o arquivo (' + falha + ')')
  }
  estado.guardados.add(linha.id)
  __giaAnexosLimpezaOportunista()
  return linha.id
}

async function __giaAnexosConfirmar(ids: string[], estado: __GiaEstadoPublico): Promise<void> {
  if (!Array.isArray(ids)) throw new Error('ctx.anexos.confirmar: passe a lista de ids')
  const lista = [...new Set(ids)]
  for (const id of lista) {
    if (!estado.guardados.has(id)) {
      throw new Error('ctx.anexos.confirmar: o id ' + String(id) + ' não foi guardado nesta requisição')
    }
  }
  if (lista.length === 0) return
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/anexos_publicos_confirmar', {
    method: 'POST',
    headers: { ...__giaServico(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_modulo: __MODULE_ID, p_ids: lista }),
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw new Error('anexos: falha ao confirmar (HTTP ' + r.status + ')')
  const n = (await r.json()) as number
  if (n !== lista.length) throw new Error('anexos: confirmação parcial (' + n + ' de ' + lista.length + ')')
}

// ── Limpeza do que não foi confirmado ──────────────────────────────────────

async function __giaStorageApagar(caminhos: string[]): Promise<void> {
  if (caminhos.length === 0) return
  const r = await fetch(env('SUPABASE_URL') + '/storage/v1/object/' + __GIA_BUCKET_ANEXOS, {
    method: 'DELETE',
    headers: { ...__giaServico(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: caminhos }),
    signal: AbortSignal.timeout(30000),
  })
  if (!r.ok) throw new Error('anexos: falha ao apagar do armazenamento (HTTP ' + r.status + ')')
}

/** Apaga os pendentes há mais de 1 hora (no máximo 50 por vez). */
async function __giaAnexosLimparPendentes(): Promise<void> {
  const antes = new Date(Date.now() - 3600000).toISOString()
  const mod = encodeURIComponent(__MODULE_ID)
  const r = await fetch(
    env('SUPABASE_URL') +
      '/rest/v1/anexos_publicos?select=id,caminho&confirmado_em=is.null&modulo_id=eq.' + mod +
      '&criado_em=lt.' + encodeURIComponent(antes) + '&order=criado_em&limit=50',
    { headers: __giaServico(), signal: AbortSignal.timeout(15000) }
  )
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const linhas = (await r.json()) as { id: string; caminho: string }[]
  if (linhas.length === 0) return
  await __giaStorageApagar(linhas.map((l) => l.caminho))
  await fetch(
    env('SUPABASE_URL') +
      '/rest/v1/anexos_publicos?confirmado_em=is.null&modulo_id=eq.' + mod +
      '&id=in.(' + linhas.map((l) => l.id).join(',') + ')',
    { method: 'DELETE', headers: __giaServico(), signal: AbortSignal.timeout(15000) }
  )
}

let __giaAnexosUltimaLimpeza = 0

/** No máximo a cada 10 min por worker, sem atrasar a resposta. */
function __giaAnexosLimpezaOportunista(): void {
  if (Date.now() - __giaAnexosUltimaLimpeza < 600000) return
  __giaAnexosUltimaLimpeza = Date.now()
  const p = __giaAnexosLimparPendentes().catch((e) =>
    console.warn('[' + __MODULE_ID + '] limpeza de anexos: ' + (e instanceof Error ? e.message : String(e)))
  )
  const er = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime
  er?.waitUntil?.(p)
}

// ── Leitura com login ──────────────────────────────────────────────────────

type __GiaAnexoLinha = {
  id: string
  caminho: string
  tipo: GiaTipoDeAnexo
  bytes: number
  nome: string
  criado_em: string
}

/** Só anexos DESTE módulo e já confirmados. Ids inválidos ficam de fora. */
async function __giaAnexosLinhas(ids: unknown): Promise<__GiaAnexoLinha[]> {
  if (!Array.isArray(ids)) throw new HttpError(400, 'anexos: passe a lista de ids')
  const validos = [
    ...new Set(
      ids.filter((i): i is string => typeof i === 'string' && __GIA_UUID.test(i)).map((i) => i.toLowerCase())
    ),
  ]
  if (validos.length === 0) return []
  if (validos.length > 100) throw new HttpError(400, 'anexos: no máximo 100 ids por consulta')
  const r = await fetch(
    env('SUPABASE_URL') +
      '/rest/v1/anexos_publicos?select=id,caminho,tipo,bytes,nome,criado_em&confirmado_em=not.is.null' +
      '&modulo_id=eq.' + encodeURIComponent(__MODULE_ID) + '&id=in.(' + validos.join(',') + ')',
    { headers: __giaServico(), signal: AbortSignal.timeout(15000) }
  )
  if (!r.ok) throw new HttpError(500, 'falha ao consultar os anexos')
  return (await r.json()) as __GiaAnexoLinha[]
}

/** Auditoria ANTES da entrega: se não gravar, a operação não acontece. */
async function __giaAuditarAnexo(evento: string, user: GiaUser, l: __GiaAnexoLinha): Promise<void> {
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/audit_log_app', {
    method: 'POST',
    headers: { ...__giaServico(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({
      evento,
      categoria: 'operacional',
      actor_id: user.id,
      target_type: 'anexo_publico',
      target_id: l.id,
      metadata: { modulo: __MODULE_ID, tipo: l.tipo, bytes: l.bytes },
    }),
    signal: AbortSignal.timeout(10000),
  })
  if (!r.ok) throw new HttpError(500, 'falha ao registrar o acesso ao anexo')
}

function __giaAnexosDoUsuario(user: GiaUser): GiaAnexos {
  return {
    info: async (ids) =>
      (await __giaAnexosLinhas(ids)).map((l) => ({
        id: l.id,
        tipo: l.tipo,
        tamanho: l.bytes,
        // Mesma regra para o que já estava gravado: o nome devolvido termina no tipo real.
        nome: __giaNomeParaBaixar(l.nome, l.tipo),
        criadoEm: l.criado_em,
      })),
    urlDeLeitura: async (id, opcoes) => {
      const [l] = await __giaAnexosLinhas([id])
      if (!l) throw new HttpError(404, 'anexo não encontrado')
      const validade = Math.min(600, Math.max(30, Math.floor(Number(opcoes?.validadeSeg) || 300)))
      const r = await fetch(
        env('SUPABASE_URL') + '/storage/v1/object/sign/' + __GIA_BUCKET_ANEXOS + '/' + l.caminho,
        {
          method: 'POST',
          headers: { ...__giaServico(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ expiresIn: validade }),
          signal: AbortSignal.timeout(15000),
        }
      )
      if (!r.ok) throw new HttpError(500, 'falha ao gerar o link do anexo')
      const j = (await r.json()) as { signedURL?: string }
      if (!j.signedURL) throw new HttpError(500, 'falha ao gerar o link do anexo')
      await __giaAuditarAnexo('anexo_publico.link', user, l)
      const nome = __giaNomeParaBaixar(
        typeof opcoes?.nome === 'string' && opcoes.nome.trim() ? opcoes.nome : l.nome,
        l.tipo
      )
      const base = env('SUPABASE_PUBLIC_URL').replace(/\/+$/, '')
      const url =
        base + '/storage/v1' + j.signedURL + (j.signedURL.includes('?') ? '&' : '?') +
        'download=' + encodeURIComponent(nome)
      return { url, expiraEm: new Date(Date.now() + validade * 1000).toISOString() }
    },
    apagar: async (id) => {
      const [l] = await __giaAnexosLinhas([id])
      if (!l) throw new HttpError(404, 'anexo não encontrado')
      await __giaAuditarAnexo('anexo_publico.apagado', user, l)
      await __giaStorageApagar([l.caminho])
      const r = await fetch(
        env('SUPABASE_URL') +
          '/rest/v1/anexos_publicos?id=eq.' + l.id + '&modulo_id=eq.' + encodeURIComponent(__MODULE_ID),
        { method: 'DELETE', headers: __giaServico(), signal: AbortSignal.timeout(15000) }
      )
      if (!r.ok) throw new HttpError(500, 'falha ao apagar o registro do anexo')
    },
  }
}

// ── Contexto público: as três peças ────────────────────────────────────────

function __giaPublicoExtras(
  req: Request,
  ip: string | null,
  rotaComAnexos: boolean
): Pick<PublicServerContext, 'captcha' | 'formulario' | 'anexos'> {
  const estado: __GiaEstadoPublico = {
    rotaComAnexos,
    captchaOk: false,
    bytes: new WeakMap(),
    guardados: new Set(),
  }
  let form: Promise<GiaFormularioRecebido> | null = null
  return {
    captcha: {
      chavePublica: envOptional('TURNSTILE_SITE_KEY') ?? null,
      acao: __giaCaptchaAcao(),
      // Sem argumento, o token vem do cabeçalho "cf-turnstile-response". É o caminho da
      // rota com arquivo: o captcha é conferido ANTES de ler o corpo (ver formulario).
      exigir: async (token) => {
        await __giaCaptchaVerificar(token ?? req.headers.get('cf-turnstile-response'))
        estado.captchaOk = true
      },
    },
    // O corpo com arquivo (até dezenas de MB) só é lido DEPOIS do captcha. Ao contrário, um
    // robô sem token faria cada worker ler e guardar o corpo inteiro na memória — e a origem
    // responde também fora da Cloudflare, sem o teto da borda.
    formulario: () => {
      if (!rotaComAnexos) {
        return Promise.reject(new Error('ctx.formulario(): a rota não declara "anexos: true" no config.public'))
      }
      if (!estado.captchaOk) {
        return Promise.reject(
          new Error('ctx.formulario(): chame ctx.captcha.exigir() antes — o corpo só é lido depois do captcha')
        )
      }
      return (form ??= __giaFormulario(req, estado))
    },
    anexos: {
      guardar: (arquivo) => __giaAnexoGuardar(arquivo, estado, ip),
      confirmar: (ids) => __giaAnexosConfirmar(ids, estado),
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
function getDbClient() { return Promise.resolve(__getClient()) }

const __giaHandlers: Record<string, ServerHandler<unknown, unknown>> = {}
const __giaPublicHandlers: Record<string, PublicServerHandler> = {}
const __giaPublicRotas: { handler: string; segmentos: string[]; methods: string[]; anexos?: boolean }[] = []

// ─── src/server/analise-agua.ts ─────────────────────────────────────────
__giaHandlers["analise-agua"] = (() => {

  // Análise de Água (R22): por loja, o período contra os mesmos meses um ano antes.
  //
  // Por loja e período:
  // - `consumoDiario`: soma de `consumo_resumo_mensal.agua` dos meses (o total do diário,
  //   recalculado a cada gravação — R5);
  // - `consumoConta` / `valorConta`: soma do consumo e do valor das faturas de água
  //   (`consumo_valores_conta_fatura`, `utilidade = 'agua'`) com mês de REFERÊNCIA no período
  //   (referência vazia = mês do pagamento);
  // - `faturamento`: soma de `consumo_resumo_mensal.faturamento` dos meses com valor > 0.
  // Do resumo só entram os meses com algum dia lançado no diário: o GIA antigo grava o resumo
  // do mês só para guardar o faturamento, com o consumo zerado, e isso viraria consumo zero com
  // faturamento cheio. Sem nenhuma linha → `null` (sem dado, nunca zero). As contas (variação, redução) são da tela.
  //
  // Lojas: pelo código no DW (`loc_ref` = vínculo TS2 da Empresa). As do escopo são os TS2 das
  // Empresas do usuário (`ctx.empresas()`); com `.ler-rede`, qualquer código do DW (a lista vem
  // do handler `lojas-rede`) — o SDK não dá o TS2 das Empresas fora do escopo (Q-03), então a
  // permissão é conferida aqui com `hasPermission`. Só leitura. Uma consulta por tabela para
  // todas as lojas (`loc_ref = ANY(...)`).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  interface Body {
    lojas: string[]
    de: string
    ate: string
  }

  interface SeriesAgua {
    consumoDiario: number | null
    consumoConta: number | null
    valorConta: number | null
    faturamento: number | null
  }

  interface AnaliseAguaLoja {
    ref: string
    atual: SeriesAgua
    anterior: SeriesAgua
  }

  interface Resposta {
    lojas: AnaliseAguaLoja[]
  }

  type Linha = Record<string, unknown>
  interface Sql {
    <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
    unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
  }

  const MODULO = '[acompanhamento-consumo/analise-agua]'
  const TIMEOUT_MS = 25_000
  const MAX_LOJAS = 200

  function mesAtualSP(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
      .format(new Date())
      .slice(0, 7)
  }

  function mesValido(v: unknown): v is string {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
    return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
  }

  /** `AAAA-MM` → `AAAA * 100 + MM`. */
  const chaveMes = (mes: string) => Number(mes.slice(0, 4)) * 100 + Number(mes.slice(5, 7))

  function quantosMeses(de: string, ate: string): number {
    const [a1, m1] = de.split('-').map(Number)
    const [a2, m2] = ate.split('-').map(Number)
    return (a2 - a1) * 12 + (m2 - m1) + 1
  }

  const umAnoAntes = (mes: string) => `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  const chaveLoja = (ref: string) => ref.trim().toLowerCase()

  /** As refs do corpo, sem repetição; 422 quando faltam ou passam do limite. */
  function lojasDoPedido(v: unknown): string[] {
    if (!Array.isArray(v) || v.length === 0) throw new HttpError(422, 'Escolha ao menos uma loja.')
    const vistas = new Map<string, string>()
    for (const r of v) {
      if (typeof r !== 'string' || !r.trim()) throw new HttpError(422, 'Loja inválida.')
      if (!vistas.has(chaveLoja(r))) vistas.set(chaveLoja(r), r.trim())
    }
    if (vistas.size > MAX_LOJAS)
      throw new HttpError(422, `Escolha no máximo ${MAX_LOJAS} lojas de uma vez.`)
    return [...vistas.values()]
  }

  // ── Erros ──────────────────────────────────────────────────────────────────

  async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([consulta(), limite])
    } finally {
      clearTimeout(timer)
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
    )
  }

  // ── Handler ────────────────────────────────────────────────────────────────

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    const { de, ate } = ctx.body ?? ({} as Body)
    const pedidas = lojasDoPedido(ctx.body?.lojas)
    if (!mesValido(de) || !mesValido(ate) || de > ate)
      throw new HttpError(422, 'Período inválido: escolha o mês inicial e o final.')
    if (ate > mesAtualSP()) throw new HttpError(422, 'O período não pode passar do mês atual.')
    if (quantosMeses(de, ate) > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')
    // O ONDE: loja do escopo (TS2 das Empresas do usuário) ou, com `.ler-rede`, qualquer loja
    // do DW — 403 fora.
    const doEscopo = new Set(
      (await ctx.empresas())
        .map((e) => e.locRefs?.TS2)
        .filter((r): r is string => !!r)
        .map(chaveLoja)
    )
    const foraDoEscopo = pedidas.some((r) => !doEscopo.has(chaveLoja(r)))
    const escopoTotal = (await ctx.empresaScope()).all
    if (foraDoEscopo && !escopoTotal && !(await ctx.hasPermission('acompanhamento-consumo.ler-rede')))
      throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
    const refs = pedidas
    const arrayRefs = `{${refs.map((r) => `"${r.replace(/["\\]/g, '\\$&')}"`).join(',')}}`
    const faixas = [chaveMes(de), chaveMes(ate), chaveMes(umAnoAntes(de)), chaveMes(umAnoAntes(ate))]

    try {
      return await comTempoLimite(async () => {
        const db = (await getDbClient()) as unknown as Sql
        const periodo = (expr: string) =>
          `CASE WHEN ${expr} BETWEEN $2::int AND $3::int THEN 'atual' ELSE 'anterior' END`
        const filtro = (expr: string) =>
          `(${expr} BETWEEN $2::int AND $3::int OR ${expr} BETWEEN $4::int AND $5::int)`
        const mesResumo = 'ano * 100 + mes'
        const mesFatura = 'COALESCE(ano_referencia, ano) * 100 + COALESCE(mes_referencia, mes)'
        const [resumos, faturas] = await Promise.all([
          db.unsafe<Linha[]>(
            `SELECT loc_ref, ${periodo(mesResumo)} AS periodo, SUM(agua) AS agua,
                    SUM(faturamento) FILTER (WHERE faturamento > 0) AS faturamento
               FROM acompanhamento_consumos.consumo_resumo_mensal r
              WHERE loc_ref = ANY($1::text[]) AND ${filtro(mesResumo)}
                -- só mês com consumo de água no diário: o resumo guarda 0 na água do mês em
                -- que a loja não lançou água (ou só leituras sem a da véspera), e o zero não é
                -- consumo
                AND EXISTS (SELECT 1 FROM acompanhamento_consumos.consumo_diario d
                             WHERE d.loc_ref = r.loc_ref AND d.ano = r.ano AND d.mes = r.mes
                               AND d.agua_consumo IS NOT NULL)
              GROUP BY 1, 2`,
            [arrayRefs, ...faixas]
          ),
          db.unsafe<Linha[]>(
            `SELECT loc_ref, ${periodo(mesFatura)} AS periodo, SUM(consumo) AS consumo,
                    SUM(valor) AS valor
               FROM acompanhamento_consumos.consumo_valores_conta_fatura
              WHERE loc_ref = ANY($1::text[]) AND utilidade = 'agua' AND ${filtro(mesFatura)}
              GROUP BY 1, 2`,
            [arrayRefs, ...faixas]
          ),
        ])

        const vazio = (): SeriesAgua => ({
          consumoDiario: null,
          consumoConta: null,
          valorConta: null,
          faturamento: null,
        })
        const porLoja = new Map<string, AnaliseAguaLoja>(
          refs.map((ref) => [chaveLoja(ref), { ref, atual: vazio(), anterior: vazio() }])
        )
        const serie = (l: Linha) => {
          const loja = porLoja.get(chaveLoja(String(l.loc_ref)))
          if (!loja) return null
          return l.periodo === 'atual' ? loja.atual : loja.anterior
        }
        for (const l of resumos) {
          const s = serie(l)
          if (!s) continue
          s.consumoDiario = num(l.agua)
          s.faturamento = num(l.faturamento)
        }
        for (const l of faturas) {
          const s = serie(l)
          if (!s) continue
          s.consumoConta = num(l.consumo)
          s.valorConta = num(l.valor)
        }
        return { lojas: [...porLoja.values()] }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/auditoria.ts ────────────────────────────────────────────
__giaHandlers["auditoria"] = (() => {

  // Auditoria da loja: os eventos de `consumo_auditoria_eventos` (contrato-dw §9) entre `de`
  // 00:00 e `ate` 23:59:59, os mais novos primeiro, no máximo 1.000 (`limitado` avisa quando
  // passou). Lê também os eventos que o GIA antigo grava na mesma tabela.
  //
  // `mudancas` vem de `detalhes.changes` (`{field, label, before, after}`); outros formatos de
  // `detalhes` (importação `{quantidade, meses}`, exclusão antiga `{id, mes, ano}`) ficam sem
  // mudanças — o resumo do evento já diz o que houve. `origemIa` = leitura por IA aprovada
  // (R20, `detalhes.origem = 'ia'`).
  //
  // `criadoEm`: a data e hora como gravadas (`TIMESTAMP` sem fuso, no relógio do banco), em
  // `AAAA-MM-DDTHH:MM:SS` — o mesmo formato dos outros "alterado em" do módulo.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  interface Body {
    empresaId: number
    de: string
    ate: string
  }

  interface MudancaAuditoria {
    campo: string
    rotulo: string
    antes: string
    depois: string
  }

  interface EventoAuditoria {
    id: number
    usuario: string
    tela: string
    acao: string
    resumo: string
    mudancas: MudancaAuditoria[]
    origemIa: boolean
    criadoEm: string
  }

  interface Resposta {
    eventos: EventoAuditoria[]
    limitado: boolean
  }

  type Linha = Record<string, unknown>
  type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

  const MODULO = '[acompanhamento-consumo/auditoria]'
  const TIMEOUT_MS = 25_000
  const LIMITE = 1000

  const pad = (n: number) => String(n).padStart(2, '0')

  function dataValida(v: string): boolean {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
    if (!m || +m[1] < 2000 || +m[1] > 2100) return false
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
  }

  /** `AAAA-MM-DD`, ou `AAAA-MM` (1º dia em `de`, último em `ate`); `null` se inválida. */
  function dataDoPeriodo(v: unknown, ponta: 'inicio' | 'fim'): string | null {
    if (typeof v !== 'string') return null
    const t = v.trim()
    const m = /^(\d{4})-(\d{2})$/.exec(t)
    if (m) {
      if (+m[2] < 1 || +m[2] > 12) return null
      const ultimo = new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate()
      const d = `${m[1]}-${m[2]}-${ponta === 'inicio' ? '01' : pad(ultimo)}`
      return dataValida(d) ? d : null
    }
    return dataValida(t) ? t : null
  }

  function texto(v: unknown): string {
    if (v === null || v === undefined) return ''
    return typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v)
  }

  function lerDetalhes(v: unknown): Record<string, unknown> | null {
    let d = v
    // jsonb vem como objeto; texto (ou o "JSON duplo" de gravações antigas) é aberto aqui.
    for (let i = 0; i < 2 && typeof d === 'string'; i++) {
      try {
        d = JSON.parse(d)
      } catch {
        return null
      }
    }
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : null
  }

  function mudancasDe(detalhes: Record<string, unknown> | null): MudancaAuditoria[] {
    const lista = detalhes?.changes
    if (!Array.isArray(lista)) return []
    const out: MudancaAuditoria[] = []
    for (const c of lista) {
      if (!c || typeof c !== 'object') continue
      const r = c as Record<string, unknown>
      const campo = texto(r.field)
      out.push({
        campo,
        rotulo: texto(r.label) || campo,
        antes: texto(r.before),
        depois: texto(r.after),
      })
    }
    return out
  }

  // ── Erros ──────────────────────────────────────────────────────────────────

  async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([consulta(), limite])
    } finally {
      clearTimeout(timer)
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    const { loc } = await lojaDaEmpresa(ctx, ctx.body?.empresaId)
    const de = dataDoPeriodo(ctx.body?.de, 'inicio')
    const ate = dataDoPeriodo(ctx.body?.ate, 'fim')
    if (!de || !ate || de > ate)
      throw new HttpError(422, 'Período inválido: escolha a data inicial e a final.')

    try {
      return await comTempoLimite(async () => {
        const db = (await getDbClient()) as unknown as Sql
        const linhas = await db<Linha[]>`
          SELECT id, COALESCE(usuario, '') AS usuario, COALESCE(tela, '') AS tela,
                 COALESCE(acao, '') AS acao, COALESCE(resumo, '') AS resumo, detalhes,
                 to_char(criado_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS criado_em
            FROM acompanhamento_consumos.consumo_auditoria_eventos
           WHERE loc_ref = ${loc}
             AND criado_em >= ${de}::date
             AND criado_em < ${ate}::date + 1
           ORDER BY criado_em DESC, id DESC
           LIMIT ${LIMITE + 1}::int`
        const eventos = linhas.slice(0, LIMITE).map((l): EventoAuditoria => {
          const detalhes = lerDetalhes(l.detalhes)
          return {
            id: Number(l.id),
            usuario: String(l.usuario),
            tela: String(l.tela),
            acao: String(l.acao),
            resumo: String(l.resumo),
            mudancas: mudancasDe(detalhes),
            origemIa: detalhes?.origem === 'ia',
            criadoEm: String(l.criado_em ?? ''),
          }
        })
        return { eventos, limitado: linhas.length > LIMITE }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/configuracoes.ts ────────────────────────────────────────
__giaHandlers["configuracoes"] = (() => {

  // Configurações da loja (aba Configurações e o que as outras abas precisam saber do modo de
  // lançamento e dos relógios): a linha de `consumo_configuracoes` e os medidores internos de
  // energia (`consumo_energia_medidores`), inclusive os desativados (o histórico deles
  // continua no diário), em `ordem, id` — contrato-dw §3 e §4.
  //
  // Loja sem linha: `existe: false` e os padrões do contrato §14. Linha com coluna vazia: o
  // padrão daquela coluna (nunca 0 no lugar de vazio).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface Body {
    empresaId: number
  }

  interface Configuracoes {
    existe: boolean
    metas: PorUtilidade<number>
    referencias: PorUtilidade<number>
    limites: PorUtilidade<number>
    lancarConsumo: PorUtilidade<boolean>
    multiAgua: boolean
    nomesAgua: string[]
    multiGasCozinha: boolean
    nomesGasCozinha: string[]
    multiEnergia: boolean
    aguaMensal: number
    aguaDiario: number
    gasCozinhaDiario: number
    atualizadoPor: string | null
    atualizadoEm: string | null
  }

  interface MedidorEnergia {
    id: number
    nome: string
    ordem: number
    ativo: boolean
    lancarConsumo: boolean
    desativadoEm: string | null
    desativadoPor: string | null
  }

  interface Resposta {
    config: Configuracoes
    medidores: MedidorEnergia[]
  }

  type Linha = Record<string, unknown>
  type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

  const MODULO = '[acompanhamento-consumo/configuracoes]'
  const TIMEOUT_MS = 25_000

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  // ── Configuração (cópia em painel.ts e diario.ts) ───────────────────────────

  const PADRAO_REFERENCIA: PorUtilidade<number> = {
    energia: 1500,
    agua: 25,
    gasCozinha: 115,
    gasAr: 50,
  }
  const NOMES_AGUA = ['Água Bar', 'Água Cozinha', 'Água Banheiros', 'Água Salão', 'Água Externa']
  const NOMES_GAS = ['Gás Cozinha 1', 'Gás Cozinha 2']

  /** Configuração da loja; coluna vazia (ou loja sem linha) fica com o padrão (contrato §14). */
  async function lerConfig(db: Sql, loc: string): Promise<Configuracoes> {
    const [c] = await db<Linha[]>`
      SELECT *, to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
        FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
    const n = (k: string, padrao: number) => num(c?.[k]) ?? padrao
    const b = (k: string) => c?.[k] === true
    const t = (k: string, padrao: string) => String(c?.[k] ?? '').trim() || padrao
    return {
      existe: c !== undefined,
      metas: {
        energia: n('meta_energia', 95),
        agua: n('meta_agua', 95),
        gasCozinha: n('meta_gas_cozinha', 95),
        gasAr: n('meta_gas_ar', 95),
      },
      referencias: {
        energia: n('ref_energia', PADRAO_REFERENCIA.energia),
        agua: n('ref_agua', PADRAO_REFERENCIA.agua),
        gasCozinha: n('ref_gas_cozinha', PADRAO_REFERENCIA.gasCozinha),
        gasAr: n('ref_gas_ar_cond', PADRAO_REFERENCIA.gasAr),
      },
      limites: {
        energia: n('heatmap_energia', 5),
        agua: n('heatmap_agua', 5),
        gasCozinha: n('heatmap_gas_cozinha', 5),
        gasAr: n('heatmap_gas_ar_cond', 5),
      },
      lancarConsumo: {
        energia: b('lancar_consumo_energia'),
        agua: b('lancar_consumo_agua'),
        gasCozinha: b('lancar_consumo_gas_cozinha'),
        gasAr: b('lancar_consumo_gas_ar'),
      },
      multiAgua: b('multi_agua_ativo'),
      nomesAgua: NOMES_AGUA.map((p, i) => t(`agua${i + 1}_nome`, p)),
      multiGasCozinha: b('multi_gas_cozinha_ativo'),
      nomesGasCozinha: NOMES_GAS.map((p, i) => t(`gas_cozinha${i + 1}_nome`, p)),
      multiEnergia: b('multi_energia_ativo'),
      aguaMensal: n('agua_mensal', 25),
      aguaDiario: n('agua_diario', 25),
      gasCozinhaDiario: n('gas_cozinha_diario', 115),
      atualizadoPor: c?.usuario ? String(c.usuario) : null,
      atualizadoEm: c?.alterado_em ? String(c.alterado_em) : null,
    }
  }

  /** Medidores internos de energia da loja, ativos e inativos (cópia em gravar-configuracoes.ts). */
  async function lerMedidores(db: Sql, loc: string): Promise<MedidorEnergia[]> {
    const linhas = await db<Linha[]>`
      SELECT id, nome, ordem, COALESCE(ativo, TRUE) AS ativo,
             COALESCE(lancar_consumo, FALSE) AS lancar_consumo,
             to_char(desativado_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS desativado_em, desativado_por
        FROM acompanhamento_consumos.consumo_energia_medidores
       WHERE loc_ref = ${loc}
       ORDER BY ordem, id`
    return linhas.map((m) => ({
      id: Number(m.id),
      nome: String(m.nome ?? '').trim() || `Energia ${Number(m.ordem) || ''}`.trim(),
      ordem: Number(m.ordem) || 0,
      ativo: m.ativo === true,
      lancarConsumo: m.lancar_consumo === true,
      desativadoEm: m.desativado_em ? String(m.desativado_em) : null,
      desativadoPor: m.desativado_por ? String(m.desativado_por) : null,
    }))
  }

  // ── Erros ──────────────────────────────────────────────────────────────────

  async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([consulta(), limite])
    } finally {
      clearTimeout(timer)
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    const { loc } = await lojaDaEmpresa(ctx, ctx.body?.empresaId)

    try {
      return await comTempoLimite(async () => {
        const db = (await getDbClient()) as unknown as Sql
        const [config, medidores] = await Promise.all([lerConfig(db, loc), lerMedidores(db, loc)])
        return { config, medidores }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/contas.ts ───────────────────────────────────────────────
__giaHandlers["contas"] = (() => {

  // Valores de conta da loja (aba Valores de conta e os Desvios), das mesmas tabelas do GIA
  // antigo (contrato-dw §6 e §7):
  //
  // - `contas`: os cadastros (`consumo_valores_conta`) com mês de PAGAMENTO no período, cada
  //   um com as faturas dele (`consumo_valores_conta_fatura`, uma por utilidade);
  // - `faturas`: todas as faturas da loja cujo mês de REFERÊNCIA está no período ou no mesmo
  //   período um ano antes (os Desvios comparam pelo mês de referência — R21), com o mês de
  //   pagamento da conta-mãe. Referência vazia (linha antiga) vale o mês do pagamento.
  //
  // Tarifa: a gravada no DW (energia = concessionária + mercado livre juntos, como o legado
  // grava); gravada vazia ou ≤ 0 é refeita com valor ÷ consumo, como o legado faz ao ler
  // (contrato §6.2, `M:4816-4831`). A tarifa de cada parcela de energia (R19) é conta da tela.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface Body {
    empresaId: number
    de: string
    ate: string
  }

  interface Fatura {
    utilidade: Utilidade
    mesReferencia: string
    inicio: string
    fim: string
    consumo: number | null
    valor: number | null
  }

  interface ContaMes {
    id: number
    mes: string
    valores: PorUtilidade
    consumos: PorUtilidade
    valorEnergiaML: number | null
    consumoEnergiaML: number | null
    tarifas: PorUtilidade
    faturas: Fatura[]
    usuario: string
    alteradoEm: string | null
  }

  interface FaturaComPagamento extends Fatura {
    mesPagamento: string
  }

  interface Resposta {
    contas: ContaMes[]
    faturas: FaturaComPagamento[]
  }

  type Linha = Record<string, unknown>
  type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

  const MODULO = '[acompanhamento-consumo/contas]'
  const TIMEOUT_MS = 25_000
  /** Valor do banco → utilidade da tela. */
  const DO_BANCO: Record<string, Utilidade> = {
    energia: 'energia',
    agua: 'agua',
    gas_cozinha: 'gasCozinha',
    gas_ar: 'gasAr',
  }
  const ORDEM: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']

  const pad = (n: number) => String(n).padStart(2, '0')

  function mesAtualSP(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
      .format(new Date())
      .slice(0, 7)
  }

  function mesValido(v: unknown): v is string {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
    return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
  }

  /** `AAAA-MM` → `AAAA * 100 + MM`. */
  const chaveMes = (mes: string) => Number(mes.slice(0, 4)) * 100 + Number(mes.slice(5, 7))

  function quantosMeses(de: string, ate: string): number {
    const [a1, m1] = de.split('-').map(Number)
    const [a2, m2] = ate.split('-').map(Number)
    return (a2 - a1) * 12 + (m2 - m1) + 1
  }

  const umAnoAntes = (mes: string) => `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  /** Tarifa gravada; vazia ou ≤ 0 → valor ÷ consumo (consumo ≤ 1e-9 → sem tarifa). */
  function tarifa(gravada: unknown, valor: number | null, consumo: number | null): number | null {
    const t = num(gravada)
    if (t !== null && t > 0) return t
    if (valor === null || consumo === null || consumo <= 1e-9) return t
    return Math.round((valor / consumo) * 10000) / 10000
  }

  function montarFatura(l: Linha): Fatura | null {
    const utilidade =
      DO_BANCO[
        String(l.utilidade ?? '')
          .trim()
          .toLowerCase()
      ]
    if (!utilidade) return null
    return {
      utilidade,
      mesReferencia: `${Number(l.ano_ref)}-${pad(Number(l.mes_ref))}`,
      inicio: String(l.inicio ?? ''),
      fim: String(l.fim ?? ''),
      consumo: num(l.consumo),
      valor: num(l.valor),
    }
  }

  // ── Erros ──────────────────────────────────────────────────────────────────

  async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([consulta(), limite])
    } finally {
      clearTimeout(timer)
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    const { empresaId, de, ate } = ctx.body ?? ({} as Body)
    const { loc } = await lojaDaEmpresa(ctx, empresaId)
    if (!mesValido(de) || !mesValido(ate) || de > ate)
      throw new HttpError(422, 'Período inválido: escolha o mês inicial e o final.')
    if (ate > mesAtualSP()) throw new HttpError(422, 'O período não pode passar do mês atual.')
    if (quantosMeses(de, ate) > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')
    const inicio = chaveMes(de)
    const fim = chaveMes(ate)
    const inicioAnt = chaveMes(umAnoAntes(de))
    const fimAnt = chaveMes(umAnoAntes(ate))

    try {
      return await comTempoLimite(async () => {
        const db = (await getDbClient()) as unknown as Sql
        const [contas, faturasDasContas, faturasReferencia] = await Promise.all([
          db<Linha[]>`
            SELECT id, ano, mes, valor_energia, valor_agua, valor_gas_cozinha, valor_gas_ar,
                   "valor_energia_ML" AS valor_energia_ml, consumo_energia, consumo_agua,
                   consumo_gas_cozinha, consumo_gas_ar_cond, consuo_energia_ml,
                   valor_tarifa_energia, valor_tarifa_agua, valor_tarifa_gas_cozinha,
                   valor_tarifa_gas_ar, COALESCE(usuario, '') AS usuario,
                   to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
              FROM acompanhamento_consumos.consumo_valores_conta
             WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio}::int AND ${fim}::int
             ORDER BY ano, mes`,
          db<Linha[]>`
            SELECT ano, mes, utilidade,
                   COALESCE(ano_referencia, ano) AS ano_ref, COALESCE(mes_referencia, mes) AS mes_ref,
                   to_char(data_inicio, 'YYYY-MM-DD') AS inicio,
                   to_char(data_fim, 'YYYY-MM-DD') AS fim, consumo, valor
              FROM acompanhamento_consumos.consumo_valores_conta_fatura
             WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio}::int AND ${fim}::int`,
          db<Linha[]>`
            SELECT ano, mes, utilidade,
                   COALESCE(ano_referencia, ano) AS ano_ref, COALESCE(mes_referencia, mes) AS mes_ref,
                   to_char(data_inicio, 'YYYY-MM-DD') AS inicio,
                   to_char(data_fim, 'YYYY-MM-DD') AS fim, consumo, valor
              FROM acompanhamento_consumos.consumo_valores_conta_fatura
             WHERE loc_ref = ${loc}
               AND (COALESCE(ano_referencia, ano) * 100 + COALESCE(mes_referencia, mes)
                      BETWEEN ${inicio}::int AND ${fim}::int
                    OR COALESCE(ano_referencia, ano) * 100 + COALESCE(mes_referencia, mes)
                      BETWEEN ${inicioAnt}::int AND ${fimAnt}::int)
             ORDER BY ano_ref, mes_ref, utilidade, ano, mes`,
        ])

        const mesDe = (l: Linha) => `${Number(l.ano)}-${pad(Number(l.mes))}`
        const faturasPorMes = new Map<string, Fatura[]>()
        for (const l of faturasDasContas) {
          const f = montarFatura(l)
          if (!f) continue
          const lista = faturasPorMes.get(mesDe(l)) ?? []
          lista.push(f)
          faturasPorMes.set(mesDe(l), lista)
        }

        const listaContas: ContaMes[] = contas.map((c) => {
          const valores: PorUtilidade = {
            energia: num(c.valor_energia),
            agua: num(c.valor_agua),
            gasCozinha: num(c.valor_gas_cozinha),
            gasAr: num(c.valor_gas_ar),
          }
          const consumos: PorUtilidade = {
            energia: num(c.consumo_energia),
            agua: num(c.consumo_agua),
            gasCozinha: num(c.consumo_gas_cozinha),
            gasAr: num(c.consumo_gas_ar_cond),
          }
          const valorEnergiaML = num(c.valor_energia_ml)
          const consumoEnergiaML = num(c.consuo_energia_ml)
          const soma = (a: number | null, b: number | null) =>
            a === null && b === null ? null : (a ?? 0) + (b ?? 0)
          return {
            id: Number(c.id),
            mes: mesDe(c),
            valores,
            consumos,
            valorEnergiaML,
            consumoEnergiaML,
            tarifas: {
              energia: tarifa(
                c.valor_tarifa_energia,
                soma(valores.energia, valorEnergiaML),
                soma(consumos.energia, consumoEnergiaML)
              ),
              agua: tarifa(c.valor_tarifa_agua, valores.agua, consumos.agua),
              gasCozinha: tarifa(c.valor_tarifa_gas_cozinha, valores.gasCozinha, consumos.gasCozinha),
              gasAr: tarifa(c.valor_tarifa_gas_ar, valores.gasAr, consumos.gasAr),
            },
            faturas: (faturasPorMes.get(mesDe(c)) ?? []).sort(
              (a, b) => ORDEM.indexOf(a.utilidade) - ORDEM.indexOf(b.utilidade)
            ),
            usuario: String(c.usuario),
            alteradoEm: c.alterado_em ? String(c.alterado_em) : null,
          }
        })

        const faturas: FaturaComPagamento[] = []
        for (const l of faturasReferencia) {
          const f = montarFatura(l)
          if (f) faturas.push({ ...f, mesPagamento: mesDe(l) })
        }
        return { contas: listaContas, faturas }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/diario.ts ───────────────────────────────────────────────
__giaHandlers["diario"] = (() => {

  // Diário de um mês: um lançamento por dia, com leitura, consumo em 24 h e evolução de cada
  // utilidade (e dos relógios e medidores internos), o último lançamento antes do mês (consumo
  // do dia 1 e aviso de dia anterior faltando — R14), os últimos consumos positivos de cada
  // utilidade (aviso de leitura atípica — R11, só na tela), a configuração, os medidores
  // internos e as trocas de medidor da loja.
  //
  // Consumo e evolução são os gravados pelo recálculo (`gravar-diario`); evolução volta em
  // FRAÇÃO (o DW guarda em pontos percentuais).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface Body {
    empresaId: number
    mes: string
  }

  interface Configuracoes {
    existe: boolean
    metas: PorUtilidade<number>
    referencias: PorUtilidade<number>
    limites: PorUtilidade<number>
    lancarConsumo: PorUtilidade<boolean>
    multiAgua: boolean
    nomesAgua: string[]
    multiGasCozinha: boolean
    nomesGasCozinha: string[]
    multiEnergia: boolean
    aguaMensal: number
    aguaDiario: number
    gasCozinhaDiario: number
    atualizadoPor: string | null
    atualizadoEm: string | null
  }

  interface Relogios {
    leitura: (number | null)[]
    consumo: (number | null)[]
    evolucao: (number | null)[]
  }

  interface LancamentoDia {
    id: number
    data: string
    hora: string | null
    responsavel: string
    usuario: string
    alteradoEm: string | null
    leitura: PorUtilidade
    consumo: PorUtilidade
    evolucao: PorUtilidade
    relogiosAgua: Relogios
    relogiosGasCozinha: Relogios
    medidores: { medidorId: number; leitura: number | null; consumo: number | null }[]
  }

  interface MedidorEnergia {
    id: number
    nome: string
    ordem: number
    ativo: boolean
    lancarConsumo: boolean
    desativadoEm: string | null
    desativadoPor: string | null
  }

  interface TrocaMedidor {
    id: number
    utilidade: Utilidade
    data: string
    leituraAntiga: number | null
    leituraNova: number | null
    diferenca: number | null
    observacao: string
    usuario: string
    ativo: boolean
    alteradoEm: string | null
  }

  interface Resposta {
    mes: string
    dias: LancamentoDia[]
    anterior: LancamentoDia | null
    recentes: PorUtilidade<number[]>
    config: Configuracoes
    medidores: MedidorEnergia[]
    trocas: TrocaMedidor[]
  }

  type Linha = Record<string, unknown>
  type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

  const MODULO = '[acompanhamento-consumo/diario]'
  const TIMEOUT_MS = 25_000

  function mesValido(v: unknown): v is string {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
    return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
  }

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  // ── Configuração (cópia em configuracoes.ts e diario.ts) ────────────────────

  const PADRAO_REFERENCIA: PorUtilidade<number> = {
    energia: 1500,
    agua: 25,
    gasCozinha: 115,
    gasAr: 50,
  }
  const NOMES_AGUA = ['Água Bar', 'Água Cozinha', 'Água Banheiros', 'Água Salão', 'Água Externa']
  const NOMES_GAS = ['Gás Cozinha 1', 'Gás Cozinha 2']

  /** Configuração da loja; coluna vazia (ou loja sem linha) fica com o padrão (contrato §14). */
  async function lerConfig(db: Sql, loc: string): Promise<Configuracoes> {
    const [c] = await db<Linha[]>`
      SELECT *, to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
        FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
    const n = (k: string, padrao: number) => num(c?.[k]) ?? padrao
    const b = (k: string) => c?.[k] === true
    const t = (k: string, padrao: string) => String(c?.[k] ?? '').trim() || padrao
    return {
      existe: c !== undefined,
      metas: {
        energia: n('meta_energia', 95),
        agua: n('meta_agua', 95),
        gasCozinha: n('meta_gas_cozinha', 95),
        gasAr: n('meta_gas_ar', 95),
      },
      referencias: {
        energia: n('ref_energia', PADRAO_REFERENCIA.energia),
        agua: n('ref_agua', PADRAO_REFERENCIA.agua),
        gasCozinha: n('ref_gas_cozinha', PADRAO_REFERENCIA.gasCozinha),
        gasAr: n('ref_gas_ar_cond', PADRAO_REFERENCIA.gasAr),
      },
      limites: {
        energia: n('heatmap_energia', 5),
        agua: n('heatmap_agua', 5),
        gasCozinha: n('heatmap_gas_cozinha', 5),
        gasAr: n('heatmap_gas_ar_cond', 5),
      },
      lancarConsumo: {
        energia: b('lancar_consumo_energia'),
        agua: b('lancar_consumo_agua'),
        gasCozinha: b('lancar_consumo_gas_cozinha'),
        gasAr: b('lancar_consumo_gas_ar'),
      },
      multiAgua: b('multi_agua_ativo'),
      nomesAgua: NOMES_AGUA.map((p, i) => t(`agua${i + 1}_nome`, p)),
      multiGasCozinha: b('multi_gas_cozinha_ativo'),
      nomesGasCozinha: NOMES_GAS.map((p, i) => t(`gas_cozinha${i + 1}_nome`, p)),
      multiEnergia: b('multi_energia_ativo'),
      aguaMensal: n('agua_mensal', 25),
      aguaDiario: n('agua_diario', 25),
      gasCozinhaDiario: n('gas_cozinha_diario', 115),
      atualizadoPor: c?.usuario ? String(c.usuario) : null,
      atualizadoEm: c?.alterado_em ? String(c.alterado_em) : null,
    }
  }

  // ── Erros ──────────────────────────────────────────────────────────────────

  async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([consulta(), limite])
    } finally {
      clearTimeout(timer)
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
    )
  }

  const UTILIDADES: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']
  const PREFIXO: Record<Utilidade, string> = {
    energia: 'energia',
    agua: 'agua',
    gasCozinha: 'gas_cozinha',
    gasAr: 'gas_ar',
  }
  const DO_BANCO: Record<string, Utilidade> = {
    energia: 'energia',
    agua: 'agua',
    gas_cozinha: 'gasCozinha',
    gas_ar: 'gasAr',
  }

  const fracao = (v: unknown) => {
    const n = num(v)
    return n === null ? null : n / 100
  }

  function relogios(l: Linha, prefixo: string, n: number): Relogios {
    const idx = Array.from({ length: n }, (_, i) => `${prefixo}${i + 1}`)
    return {
      leitura: idx.map((c) => num(l[`${c}_leitura`])),
      consumo: idx.map((c) => num(l[`${c}_consumo`])),
      evolucao: idx.map((c) => fracao(l[`${c}_evolucao`])),
    }
  }

  function lancamento(l: Linha, medidores: LancamentoDia['medidores']): LancamentoDia {
    const por = (sufixo: string, f: (v: unknown) => number | null) =>
      Object.fromEntries(UTILIDADES.map((u) => [u, f(l[`${PREFIXO[u]}_${sufixo}`])])) as PorUtilidade
    return {
      id: Number(l.id),
      data: String(l.data),
      hora: l.hora ? String(l.hora) : null,
      responsavel: String(l.responsavel ?? ''),
      usuario: String(l.usuario ?? ''),
      alteradoEm: l.alterado_em ? String(l.alterado_em) : null,
      leitura: por('leitura', num),
      consumo: por('consumo', num),
      evolucao: por('evolucao', fracao),
      relogiosAgua: relogios(l, 'agua', 5),
      relogiosGasCozinha: relogios(l, 'gas_cozinha', 2),
      medidores,
    }
  }

  const COLUNAS = `*, to_char(data_registro, 'YYYY-MM-DD') AS data, to_char(hora_registro, 'HH24:MI') AS hora,
    to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em`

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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    const { empresaId, mes } = ctx.body ?? ({} as Body)
    const { loc } = await lojaDaEmpresa(ctx, empresaId)
    if (!mesValido(mes)) throw new HttpError(422, 'Mês inválido (AAAA-MM).')
    const [ano, m] = mes.split('-').map(Number)
    const inicio = `${mes}-01`
    const fim = new Date(Date.UTC(ano, m, 0)).toISOString().slice(0, 10)

    try {
      return await comTempoLimite(async () => {
        const db = (await getDbClient()) as unknown as Sql & {
          unsafe: <T = Linha[]>(q: string, p?: unknown[]) => Promise<T>
        }
        const [config, linhas, antes, medidoresCad, trocas, recentesLinhas] = await Promise.all([
          lerConfig(db, loc),
          db.unsafe<Linha[]>(
            `SELECT ${COLUNAS} FROM acompanhamento_consumos.consumo_diario
              WHERE loc_ref = $1 AND data_registro BETWEEN $2::date AND $3::date
              ORDER BY data_registro`,
            [loc, inicio, fim]
          ),
          db.unsafe<Linha[]>(
            `SELECT ${COLUNAS} FROM acompanhamento_consumos.consumo_diario
              WHERE loc_ref = $1 AND data_registro < $2::date
              ORDER BY data_registro DESC LIMIT 1`,
            [loc, inicio]
          ),
          db<Linha[]>`
            SELECT id, nome, ordem, ativo, lancar_consumo, usuario,
                   to_char(desativado_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS desativado_em, desativado_por
              FROM acompanhamento_consumos.consumo_energia_medidores
             WHERE loc_ref = ${loc} ORDER BY ordem, id`,
          db<Linha[]>`
            SELECT id, utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, leitura_antiga_final,
                   leitura_nova_inicial, valor_offset, observacao, usuario, ativo,
                   to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
              FROM acompanhamento_consumos.consumo_trocas_medidor
             WHERE loc_ref = ${loc} ORDER BY data_troca DESC, id DESC`,
          // Últimos 15 consumos positivos de cada utilidade até o fim do mês (R11).
          db<Linha[]>`
            SELECT u, v FROM (
              SELECT u, v, ROW_NUMBER() OVER (PARTITION BY u ORDER BY data_registro DESC) AS n
                FROM acompanhamento_consumos.consumo_diario d
                CROSS JOIN LATERAL (VALUES ('energia', d.energia_consumo), ('agua', d.agua_consumo),
                                           ('gas_cozinha', d.gas_cozinha_consumo),
                                           ('gas_ar', d.gas_ar_consumo)) AS x(u, v)
               WHERE d.loc_ref = ${loc} AND d.data_registro <= ${fim}::date AND x.v > 0
            ) t WHERE n <= 15`,
        ])
        const ids = [...linhas, ...antes].map((l) => Number(l.id))
        const leiturasMed =
          ids.length === 0
            ? []
            : await db<Linha[]>`
                SELECT consumo_diario_id, medidor_id, leitura, consumo
                  FROM acompanhamento_consumos.consumo_diario_energia_medidores
                 WHERE consumo_diario_id = ANY(${ids}::bigint[])`
        const medPorDia = new Map<number, LancamentoDia['medidores']>()
        for (const x of leiturasMed) {
          const lista = medPorDia.get(Number(x.consumo_diario_id)) ?? []
          lista.push({
            medidorId: Number(x.medidor_id),
            leitura: num(x.leitura),
            consumo: num(x.consumo),
          })
          medPorDia.set(Number(x.consumo_diario_id), lista)
        }
        const recentes: PorUtilidade<number[]> = { energia: [], agua: [], gasCozinha: [], gasAr: [] }
        for (const r of recentesLinhas) {
          const u = DO_BANCO[String(r.u)]
          const v = num(r.v)
          if (u && v !== null) recentes[u].push(v)
        }
        return {
          mes,
          dias: linhas.map((l) => lancamento(l, medPorDia.get(Number(l.id)) ?? [])),
          anterior: antes[0] ? lancamento(antes[0], medPorDia.get(Number(antes[0].id)) ?? []) : null,
          recentes,
          config,
          medidores: medidoresCad.map((x) => ({
            id: Number(x.id),
            nome: String(x.nome ?? ''),
            ordem: Number(x.ordem ?? 0),
            ativo: x.ativo !== false,
            lancarConsumo: x.lancar_consumo === true,
            desativadoEm: x.desativado_em ? String(x.desativado_em) : null,
            desativadoPor: x.desativado_por ? String(x.desativado_por) : null,
          })),
          trocas: trocas.map((t) => ({
            id: Number(t.id),
            utilidade: DO_BANCO[String(t.utilidade)] ?? 'energia',
            data: String(t.data),
            leituraAntiga: num(t.leitura_antiga_final),
            leituraNova: num(t.leitura_nova_inicial),
            diferenca: num(t.valor_offset),
            observacao: String(t.observacao ?? ''),
            usuario: String(t.usuario ?? ''),
            ativo: t.ativo !== false,
            alteradoEm: t.alterado_em ? String(t.alterado_em) : null,
          })),
        }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/gravar-configuracoes.ts ─────────────────────────────────
__giaHandlers["gravar-configuracoes"] = (() => {
  // Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
  // linha só (com tudo numa linha, o Prettier a quebraria em várias).

  // Grava as configurações da loja no DW (`consumo_configuracoes`) e os medidores internos de
  // energia (`consumo_energia_medidores`), nas mesmas tabelas do GIA antigo (contrato-dw §11.5).
  //
  // Tudo numa transação só (padrão 13), em fila com as outras gravações da loja pelo
  // `pg_advisory_xact_lock` da loja (o mesmo do gravar-diario: não há registro-pai para o
  // `FOR UPDATE`):
  // - upsert de TODAS as colunas da configuração (como o legado);
  // - medidores: com `id` → UPDATE (desativar grava `desativado_em/por`, reativar limpa os
  //   dois); sem `id` → INSERT; medidor da loja que não veio na lista → desativado.
  // - evento na auditoria (`tela = 'configuracoes'`), com o antes → depois de cada campo.
  //
  // Diferenças combinadas em relação ao legado (docs/conceito.md §5):
  // - faixas conferidas no servidor (R17): metas e limites de cor de 0 a 100%, referências e
  //   metas diárias ≥ 0, nomes até 60 caracteres, até 30 medidores;
  // - campo ausente no corpo é recusado (o legado gravava 0);
  // - medidor novo é sempre um medidor novo: o legado "reaproveitava" um inativo da mesma
  //   `ordem` e o novo herdava o histórico dele (contrato §15.10);
  // - medidor com `id` de outra loja é recusado (422);
  // - configurações passam a ir para a auditoria (o legado não registrava);
  // - com os medidores internos ligados, o total de energia é a soma deles (R4): os medidores
  //   ativos passam a seguir o modo da energia (somar leitura com consumo não faz sentido).
  // Mudar o modo de lançamento não reescreve o histórico (R2), como no legado.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface Configuracoes {
    existe: boolean
    metas: PorUtilidade<number>
    referencias: PorUtilidade<number>
    limites: PorUtilidade<number>
    lancarConsumo: PorUtilidade<boolean>
    multiAgua: boolean
    nomesAgua: string[]
    multiGasCozinha: boolean
    nomesGasCozinha: string[]
    multiEnergia: boolean
    aguaMensal: number
    aguaDiario: number
    gasCozinhaDiario: number
    atualizadoPor: string | null
    atualizadoEm: string | null
  }

  type EntradaConfiguracoes = Omit<Configuracoes, 'existe' | 'atualizadoPor' | 'atualizadoEm'>

  interface MedidorEnergia {
    id: number
    nome: string
    ordem: number
    ativo: boolean
    lancarConsumo: boolean
    desativadoEm: string | null
    desativadoPor: string | null
  }

  interface EntradaMedidor {
    id?: number
    nome: string
    ordem: number
    ativo: boolean
    lancarConsumo: boolean
  }

  interface Body {
    empresaId: number
    config: EntradaConfiguracoes
    medidores: EntradaMedidor[]
  }

  interface Resposta {
    config: Configuracoes
    medidores: MedidorEnergia[]
  }

  type Linha = Record<string, unknown>
  interface Sql {
    <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
    unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
  }
  type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

  const MODULO = '[acompanhamento-consumo/gravar-configuracoes]'
  /** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
  const LOJA_DE_TESTE = 'lab cb'
  const UTILIDADES: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']
  const ROTULO: Record<Utilidade, string> = {
    energia: 'Energia',
    agua: 'Água',
    gasCozinha: 'Gás de cozinha',
    gasAr: 'Gás do ar',
  }
  /** Colunas por utilidade (atenção às grafias: `gas_ar_cond` × `gas_ar` — contrato §15.2). */
  const COL_META: Record<Utilidade, string> = {
    energia: 'meta_energia',
    agua: 'meta_agua',
    gasCozinha: 'meta_gas_cozinha',
    gasAr: 'meta_gas_ar',
  }
  const COL_REF: Record<Utilidade, string> = {
    energia: 'ref_energia',
    agua: 'ref_agua',
    gasCozinha: 'ref_gas_cozinha',
    gasAr: 'ref_gas_ar_cond',
  }
  const COL_LIMITE: Record<Utilidade, string> = {
    energia: 'heatmap_energia',
    agua: 'heatmap_agua',
    gasCozinha: 'heatmap_gas_cozinha',
    gasAr: 'heatmap_gas_ar_cond',
  }
  const COL_MODO: Record<Utilidade, string> = {
    energia: 'lancar_consumo_energia',
    agua: 'lancar_consumo_agua',
    gasCozinha: 'lancar_consumo_gas_cozinha',
    gasAr: 'lancar_consumo_gas_ar',
  }
  const NOMES_AGUA = ['Água Bar', 'Água Cozinha', 'Água Banheiros', 'Água Salão', 'Água Externa']
  const NOMES_GAS = ['Gás Cozinha 1', 'Gás Cozinha 2']
  const PADRAO_REFERENCIA: PorUtilidade<number> = {
    energia: 1500,
    agua: 25,
    gasCozinha: 115,
    gasAr: 50,
  }
  const MAX_MEDIDORES = 30
  /** `NUMERIC(10,2)` no DW (referências e metas diárias). */
  const MAX_VALOR = 1e8

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  // ── Validação ──────────────────────────────────────────────────────────────

  function numeroFaixa(v: unknown, campo: string, min: number, max: number): number {
    if (v === null || v === undefined || v === '')
      throw new HttpError(422, `${campo}: informe um valor.`)
    const n = Number(v)
    if (!Number.isFinite(n)) throw new HttpError(422, `${campo}: valor inválido.`)
    if (n < min || n > max)
      throw new HttpError(
        422,
        max >= MAX_VALOR
          ? `${campo}: não pode ser negativo.`
          : `${campo}: use um valor de ${min} a ${max}.`
      )
    return Math.round(n * 100) / 100
  }

  function nomes(v: unknown, padroes: string[], campo: string): string[] {
    if (v !== undefined && v !== null && !Array.isArray(v))
      throw new HttpError(422, `${campo}: lista inválida.`)
    const lista = Array.isArray(v) ? v : []
    if (lista.length > padroes.length)
      throw new HttpError(422, `${campo}: no máximo ${padroes.length} nomes.`)
    return padroes.map((p, i) => {
      const t = typeof lista[i] === 'string' ? (lista[i] as string).trim() : ''
      if (t.length > 60) throw new HttpError(422, `${campo} ${i + 1}: no máximo 60 caracteres.`)
      return t || p
    })
  }

  interface ConfigValidada {
    metas: PorUtilidade<number>
    referencias: PorUtilidade<number>
    limites: PorUtilidade<number>
    lancarConsumo: PorUtilidade<boolean>
    multiAgua: boolean
    nomesAgua: string[]
    multiGasCozinha: boolean
    nomesGasCozinha: string[]
    multiEnergia: boolean
    aguaMensal: number
    aguaDiario: number
    gasCozinhaDiario: number
  }

  function validarConfig(v: unknown): ConfigValidada {
    if (!v || typeof v !== 'object') throw new HttpError(422, 'Configurações ausentes.')
    const o = v as Record<string, unknown>
    const grupo = (k: string) =>
      (o[k] && typeof o[k] === 'object' ? o[k] : {}) as Record<string, unknown>
    const metas = grupo('metas')
    const refs = grupo('referencias')
    const limites = grupo('limites')
    const modos = grupo('lancarConsumo')
    const porU = <T>(f: (u: Utilidade) => T) =>
      Object.fromEntries(UTILIDADES.map((u) => [u, f(u)])) as PorUtilidade<T>
    return {
      metas: porU((u) => numeroFaixa(metas[u], `Meta de ${ROTULO[u].toLowerCase()} (%)`, 0, 100)),
      referencias: porU((u) =>
        numeroFaixa(refs[u], `Referência de ${ROTULO[u].toLowerCase()}`, 0, MAX_VALOR - 0.01)
      ),
      limites: porU((u) =>
        numeroFaixa(limites[u], `Limite de cor de ${ROTULO[u].toLowerCase()} (%)`, 0, 100)
      ),
      lancarConsumo: porU((u) => modos[u] === true),
      multiAgua: o.multiAgua === true,
      nomesAgua: nomes(o.nomesAgua, NOMES_AGUA, 'Relógio de água'),
      multiGasCozinha: o.multiGasCozinha === true,
      nomesGasCozinha: nomes(o.nomesGasCozinha, NOMES_GAS, 'Relógio de gás de cozinha'),
      multiEnergia: o.multiEnergia === true,
      aguaMensal: numeroFaixa(o.aguaMensal, 'Meta mensal de água', 0, MAX_VALOR - 0.01),
      aguaDiario: numeroFaixa(o.aguaDiario, 'Meta diária de água', 0, MAX_VALOR - 0.01),
      gasCozinhaDiario: numeroFaixa(
        o.gasCozinhaDiario,
        'Meta diária de gás de cozinha',
        0,
        MAX_VALOR - 0.01
      ),
    }
  }

  interface MedidorValidado {
    id: number | null
    nome: string
    ordem: number
    ativo: boolean
    lancarConsumo: boolean
  }

  function validarMedidores(v: unknown): MedidorValidado[] {
    if (!Array.isArray(v)) throw new HttpError(422, 'Lista de medidores internos inválida.')
    if (v.length > MAX_MEDIDORES)
      throw new HttpError(422, `No máximo ${MAX_MEDIDORES} medidores internos de energia.`)
    const ids = new Set<number>()
    return v.map((m, i) => {
      const r = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>
      const onde = `Medidor interno ${i + 1}`
      const id = r.id === undefined || r.id === null ? null : Number(r.id)
      if (id !== null) {
        if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(422, `${onde}: inválido.`)
        if (ids.has(id)) throw new HttpError(422, `${onde}: repetido na lista.`)
        ids.add(id)
      }
      const nome = typeof r.nome === 'string' ? r.nome.trim() : ''
      if (!nome) throw new HttpError(422, `${onde}: informe o nome.`)
      if (nome.length > 80) throw new HttpError(422, `${onde}: nome com no máximo 80 caracteres.`)
      const ordem = r.ordem === undefined || r.ordem === null ? i + 1 : Number(r.ordem)
      if (!Number.isSafeInteger(ordem) || ordem < 0 || ordem > 9999)
        throw new HttpError(422, `${onde}: ordem inválida.`)
      return { id, nome, ordem, ativo: r.ativo !== false, lancarConsumo: r.lancarConsumo === true }
    })
  }

  // ── Leitura (cópia de configuracoes.ts) ─────────────────────────────────────

  async function lerConfig(db: Sql, loc: string): Promise<Configuracoes> {
    const [c] = await db<Linha[]>`
      SELECT *, to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
        FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
    const n = (k: string, padrao: number) => num(c?.[k]) ?? padrao
    const b = (k: string) => c?.[k] === true
    const t = (k: string, padrao: string) => String(c?.[k] ?? '').trim() || padrao
    return {
      existe: c !== undefined,
      metas: {
        energia: n('meta_energia', 95),
        agua: n('meta_agua', 95),
        gasCozinha: n('meta_gas_cozinha', 95),
        gasAr: n('meta_gas_ar', 95),
      },
      referencias: {
        energia: n('ref_energia', PADRAO_REFERENCIA.energia),
        agua: n('ref_agua', PADRAO_REFERENCIA.agua),
        gasCozinha: n('ref_gas_cozinha', PADRAO_REFERENCIA.gasCozinha),
        gasAr: n('ref_gas_ar_cond', PADRAO_REFERENCIA.gasAr),
      },
      limites: {
        energia: n('heatmap_energia', 5),
        agua: n('heatmap_agua', 5),
        gasCozinha: n('heatmap_gas_cozinha', 5),
        gasAr: n('heatmap_gas_ar_cond', 5),
      },
      lancarConsumo: {
        energia: b('lancar_consumo_energia'),
        agua: b('lancar_consumo_agua'),
        gasCozinha: b('lancar_consumo_gas_cozinha'),
        gasAr: b('lancar_consumo_gas_ar'),
      },
      multiAgua: b('multi_agua_ativo'),
      nomesAgua: NOMES_AGUA.map((p, i) => t(`agua${i + 1}_nome`, p)),
      multiGasCozinha: b('multi_gas_cozinha_ativo'),
      nomesGasCozinha: NOMES_GAS.map((p, i) => t(`gas_cozinha${i + 1}_nome`, p)),
      multiEnergia: b('multi_energia_ativo'),
      aguaMensal: n('agua_mensal', 25),
      aguaDiario: n('agua_diario', 25),
      gasCozinhaDiario: n('gas_cozinha_diario', 115),
      atualizadoPor: c?.usuario ? String(c.usuario) : null,
      atualizadoEm: c?.alterado_em ? String(c.alterado_em) : null,
    }
  }

  async function lerMedidores(db: Sql, loc: string): Promise<MedidorEnergia[]> {
    const linhas = await db<Linha[]>`
      SELECT id, nome, ordem, COALESCE(ativo, TRUE) AS ativo,
             COALESCE(lancar_consumo, FALSE) AS lancar_consumo,
             to_char(desativado_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS desativado_em, desativado_por
        FROM acompanhamento_consumos.consumo_energia_medidores
       WHERE loc_ref = ${loc}
       ORDER BY ordem, id`
    return linhas.map((m) => ({
      id: Number(m.id),
      nome: String(m.nome ?? '').trim() || `Energia ${Number(m.ordem) || ''}`.trim(),
      ordem: Number(m.ordem) || 0,
      ativo: m.ativo === true,
      lancarConsumo: m.lancar_consumo === true,
      desativadoEm: m.desativado_em ? String(m.desativado_em) : null,
      desativadoPor: m.desativado_por ? String(m.desativado_por) : null,
    }))
  }

  // ── Auditoria ──────────────────────────────────────────────────────────────

  type Retrato = Record<string, { rotulo: string; valor: string }>

  const NAO_INFORMADO = 'Não informado'
  const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))
  const simNao = (v: unknown) =>
    v === null || v === undefined ? NAO_INFORMADO : v === true ? 'Sim' : 'Não'

  /** O que está gravado (cru: coluna vazia aparece como "Não informado"), para o antes → depois. */
  async function retrato(tx: Sql, loc: string): Promise<{ existe: boolean; r: Retrato }> {
    const r: Retrato = {}
    const [c] = await tx<Linha[]>`
      SELECT * FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
    if (c) {
      for (const u of UTILIDADES) {
        const nome = ROTULO[u]
        r[COL_MODO[u]] = {
          rotulo: `${nome} - modo de lançamento`,
          valor:
            c[COL_MODO[u]] === null || c[COL_MODO[u]] === undefined
              ? NAO_INFORMADO
              : c[COL_MODO[u]] === true
                ? 'Consumo do dia'
                : 'Leitura do relógio',
        }
        r[COL_META[u]] = { rotulo: `${nome} - meta (%)`, valor: txt(num(c[COL_META[u]])) }
        r[COL_REF[u]] = { rotulo: `${nome} - referência diária`, valor: txt(num(c[COL_REF[u]])) }
        r[COL_LIMITE[u]] = {
          rotulo: `${nome} - limite de cor (%)`,
          valor: txt(num(c[COL_LIMITE[u]])),
        }
      }
      r.agua_mensal = { rotulo: 'Meta mensal de água', valor: txt(num(c.agua_mensal)) }
      r.agua_diario = { rotulo: 'Meta diária de água', valor: txt(num(c.agua_diario)) }
      r.gas_cozinha_diario = {
        rotulo: 'Meta diária de gás de cozinha',
        valor: txt(num(c.gas_cozinha_diario)),
      }
      r.multi_agua_ativo = { rotulo: 'Relógios de água', valor: simNao(c.multi_agua_ativo) }
      NOMES_AGUA.forEach((_, i) => {
        r[`agua${i + 1}_nome`] = {
          rotulo: `Nome do relógio de água ${i + 1}`,
          valor: txt(c[`agua${i + 1}_nome`]),
        }
      })
      r.multi_gas_cozinha_ativo = {
        rotulo: 'Relógios de gás de cozinha',
        valor: simNao(c.multi_gas_cozinha_ativo),
      }
      NOMES_GAS.forEach((_, i) => {
        r[`gas_cozinha${i + 1}_nome`] = {
          rotulo: `Nome do relógio de gás de cozinha ${i + 1}`,
          valor: txt(c[`gas_cozinha${i + 1}_nome`]),
        }
      })
      r.multi_energia_ativo = {
        rotulo: 'Medidores internos de energia',
        valor: simNao(c.multi_energia_ativo),
      }
    }
    for (const m of await lerMedidores(tx, loc)) {
      r[`medidor_${m.id}`] = {
        rotulo: `Medidor interno ${m.nome}`,
        valor: `${m.nome} (ordem ${m.ordem}, ${m.lancarConsumo ? 'consumo do dia' : 'leitura do relógio'}, ${m.ativo ? 'ativo' : 'desativado'})`,
      }
    }
    return { existe: c !== undefined, r }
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
      VALUES (${loc}, ${usuario}, 'configuracoes', ${acao}, 'sucesso', ${resumo},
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
        'Este ambiente é de teste: as configurações só são gravadas na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
      )
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao gravar as configurações no DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    if (err.code === '23505')
      throw new HttpError(
        409,
        'Outra pessoa gravou as configurações ao mesmo tempo. Atualize a tela e tente de novo.'
      )
    if (err.code === '22003')
      throw new HttpError(422, 'Um dos números é grande demais para ser gravado. Confira os valores.')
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.configurar')
    const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
    const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
    // Antes de qualquer acesso ao banco.
    travaDeTeste(empresaId, loc)
    const user = await ctx.user()
    const usuario = (user.email || user.id).slice(0, 60)

    // Validação do corpo inteiro antes da transação.
    const cfg = validarConfig(body.config)
    const medidores = validarMedidores(body.medidores).map((m) =>
      cfg.multiEnergia && m.ativo ? { ...m, lancarConsumo: cfg.lancarConsumo.energia } : m
    )

    try {
      const db = (await getDbClient()) as unknown as Db
      return await db.begin(async (tx) => {
        await tx`SET LOCAL statement_timeout = '25s'`
        await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`
        const antes = await retrato(tx, loc)

        // 1. Configuração: todas as colunas, sempre (como o legado).
        const colunas: [string, unknown, string][] = [
          ...UTILIDADES.flatMap((u): [string, unknown, string][] => [
            [COL_META[u], cfg.metas[u], 'numeric'],
            [COL_REF[u], cfg.referencias[u], 'numeric'],
            [COL_LIMITE[u], cfg.limites[u], 'numeric'],
            [COL_MODO[u], cfg.lancarConsumo[u], 'boolean'],
          ]),
          ['agua_mensal', cfg.aguaMensal, 'numeric'],
          ['agua_diario', cfg.aguaDiario, 'numeric'],
          ['gas_cozinha_diario', cfg.gasCozinhaDiario, 'numeric'],
          ['multi_agua_ativo', cfg.multiAgua, 'boolean'],
          ...cfg.nomesAgua.map((n, i): [string, unknown, string] => [`agua${i + 1}_nome`, n, 'text']),
          ['multi_gas_cozinha_ativo', cfg.multiGasCozinha, 'boolean'],
          ...cfg.nomesGasCozinha.map((n, i): [string, unknown, string] => [
            `gas_cozinha${i + 1}_nome`,
            n,
            'text',
          ]),
          ['multi_energia_ativo', cfg.multiEnergia, 'boolean'],
        ]
        const nomesCol = colunas.map((c) => c[0])
        const ph = colunas.map((c, i) => `$${i + 3}::${c[2]}`).join(', ')
        await tx.unsafe(
          `INSERT INTO acompanhamento_consumos.consumo_configuracoes
                  (loc_ref, usuario, ${nomesCol.join(', ')})
           VALUES ($1, $2, ${ph})
           ON CONFLICT (loc_ref) DO UPDATE
              SET ${nomesCol.map((n) => `${n} = EXCLUDED.${n}`).join(', ')},
                  usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP`,
          [loc, usuario, ...colunas.map((c) => c[1])]
        )

        // 2. Medidores internos.
        const daLoja = await tx<Linha[]>`
          SELECT id FROM acompanhamento_consumos.consumo_energia_medidores WHERE loc_ref = ${loc}`
        const idsDaLoja = new Set(daLoja.map((m) => Number(m.id)))
        const mantidos: number[] = []
        for (const m of medidores) {
          if (m.id !== null) {
            if (!idsDaLoja.has(m.id))
              throw new HttpError(
                422,
                `O medidor interno "${m.nome}" não é desta loja. Atualize a tela.`
              )
            // Desativar grava quando e quem (só na hora em que desativa); reativar limpa os dois.
            await tx.unsafe(
              `UPDATE acompanhamento_consumos.consumo_energia_medidores
                  SET nome = $3, ordem = $4::int, lancar_consumo = $6::boolean,
                      desativado_em = CASE WHEN $5::boolean THEN NULL
                                           WHEN COALESCE(ativo, TRUE) THEN CURRENT_TIMESTAMP
                                           ELSE COALESCE(desativado_em, CURRENT_TIMESTAMP) END,
                      desativado_por = CASE WHEN $5::boolean THEN NULL
                                            WHEN COALESCE(ativo, TRUE) THEN $7
                                            ELSE COALESCE(desativado_por, $7) END,
                      ativo = $5::boolean, usuario = $7, hora_alteracao = CURRENT_TIMESTAMP
                WHERE id = $1::bigint AND loc_ref = $2`,
              [m.id, loc, m.nome, m.ordem, m.ativo, m.lancarConsumo, usuario]
            )
            mantidos.push(m.id)
          } else {
            const [novo] = await tx.unsafe<{ id: number }[]>(
              `INSERT INTO acompanhamento_consumos.consumo_energia_medidores
                      (loc_ref, nome, ordem, ativo, lancar_consumo, desativado_em, desativado_por, usuario)
               VALUES ($1, $2, $3::int, $4::boolean, $5::boolean,
                       CASE WHEN $4::boolean THEN NULL ELSE CURRENT_TIMESTAMP END,
                       CASE WHEN $4::boolean THEN NULL ELSE $6 END, $6)
               RETURNING id`,
              [loc, m.nome, m.ordem, m.ativo, m.lancarConsumo, usuario]
            )
            mantidos.push(Number(novo.id))
          }
        }
        // Medidor da loja que não veio na lista: desativado (lista vazia desativa todos).
        await tx.unsafe(
          `UPDATE acompanhamento_consumos.consumo_energia_medidores
              SET ativo = FALSE, desativado_em = COALESCE(desativado_em, CURRENT_TIMESTAMP),
                  desativado_por = COALESCE(desativado_por, $2), usuario = $2,
                  hora_alteracao = CURRENT_TIMESTAMP
            WHERE loc_ref = $1 AND COALESCE(ativo, TRUE) AND NOT (id = ANY($3::text::bigint[]))`,
          [loc, usuario, `{${mantidos.join(',')}}`]
        )

        // 3. Auditoria.
        const depois = await retrato(tx, loc)
        const changes = mudancas(antes.r, depois.r)
        await registrarEvento(
          tx,
          loc,
          usuario,
          antes.existe ? 'alteracao' : 'criacao',
          antes.existe
            ? `Configurações da loja alteradas (${changes.length} campo(s)).`
            : 'Configurações da loja gravadas pela primeira vez.',
          { changes }
        )

        const config = await lerConfig(tx, loc)
        return { config, medidores: await lerMedidores(tx, loc) }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })

  // Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
  // prettier-ignore

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/gravar-conta.ts ─────────────────────────────────────────
__giaHandlers["gravar-conta"] = (() => {
  // Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
  // linha só (com tudo numa linha, o Prettier a quebraria em várias).

  // Grava a conta de um mês de pagamento no DW (`consumo_valores_conta`) e as faturas dela
  // (`consumo_valores_conta_fatura`, uma por utilidade), nas mesmas tabelas do GIA antigo
  // (contrato-dw §6, §7 e §11.4).
  //
  // Tudo numa transação só (padrão 13), em fila com as outras gravações da loja pelo
  // `pg_advisory_xact_lock` da loja (o mesmo do gravar-diario):
  // - `novo: true` e o mês já tem conta → 409 (a checagem fica DENTRO da transação, depois da
  //   fila; o legado checava fora);
  // - upsert do pai, com as tarifas calculadas aqui (conventions §17);
  // - upsert de cada fatura que a tela mandou, com consumo e valor tirados do PAI (os da tela
  //   nunca entram — contrato §11.4); fatura de utilidade que a tela não mandou fica como está
  //   (como no legado: não há exclusão de fatura);
  // - evento na auditoria (`tela = 'faturas'`), com o antes → depois e, quando a pessoa aprovou
  //   uma leitura por IA (R20), `origem: 'ia'` nos detalhes e no resumo.
  //
  // Tarifa de energia: grava-se `(valor_energia + valor_energia_ML) ÷ (consumo_energia +
  // consuo_energia_ml)` em `valor_tarifa_energia`, exatamente como o legado, para o GIA antigo
  // (que lê a mesma coluna até a virada) continuar vendo o mesmo número. A tarifa de cada
  // parcela pelo próprio consumo (R19, corrige S12) é calculada na tela a partir dos valores
  // e consumos gravados — não há coluna para ela no DW. Consumo ≤ 1e-9 → tarifa 0 (legado).
  //
  // Diferenças combinadas em relação ao legado (docs/conceito.md §5): faixas conferidas no
  // servidor (R17: mês 1–12, números ≥ 0, fatura com início ≤ fim e no máximo uma por
  // utilidade); utilidade sem nenhum valor nem consumo grava tarifa vazia (o legado gravava
  // 0 — sem dado não é zero).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface EntradaConta {
    mes: string
    novo: boolean
    valores: PorUtilidade
    consumos: PorUtilidade
    valorEnergiaML: number | null
    consumoEnergiaML: number | null
    faturas: { utilidade: Utilidade; mesReferencia: string; inicio: string; fim: string }[]
    origem: 'manual' | 'ia'
  }

  interface Body {
    empresaId: number
    conta: EntradaConta
  }

  interface Resposta {
    id: number
    mes: string
  }

  type Linha = Record<string, unknown>
  interface Sql {
    <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
    unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
  }
  type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

  const MODULO = '[acompanhamento-consumo/gravar-conta]'
  /** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
  const LOJA_DE_TESTE = 'lab cb'
  const UTILIDADES: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']
  const NO_BANCO: Record<Utilidade, string> = {
    energia: 'energia',
    agua: 'agua',
    gasCozinha: 'gas_cozinha',
    gasAr: 'gas_ar',
  }
  const ROTULO: Record<Utilidade, string> = {
    energia: 'Energia',
    agua: 'Água',
    gasCozinha: 'Gás de cozinha',
    gasAr: 'Gás do ar',
  }
  /** Valores em `NUMERIC(14,2)`: cada parcela abaixo de 1e11 para a soma da energia caber. */
  const MAX_VALOR = 1e11
  /** A fatura guarda o consumo em `NUMERIC(14,4)` (abaixo de 1e10, somando as duas parcelas). */
  const MAX_CONSUMO = 1e9

  const pad = (n: number) => String(n).padStart(2, '0')
  const fmtMes = (ano: number, mes: number) => `${pad(mes)}/${ano}`

  // ── Validação ──────────────────────────────────────────────────────────────

  function dataValida(v: unknown): v is string {
    if (typeof v !== 'string') return false
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
    if (!m) return false
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
  }

  function mesValido(v: unknown): v is string {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
    return m !== null && +m[1] >= 2000 && +m[1] <= 2100 && +m[2] >= 1 && +m[2] <= 12
  }

  function numero(v: unknown, campo: string, max: number): number | null {
    if (v === undefined || v === null || v === '') return null
    const n = Number(v)
    if (!Number.isFinite(n)) throw new HttpError(422, `${campo}: valor inválido.`)
    if (n < 0) throw new HttpError(422, `${campo}: não pode ser negativo.`)
    if (n >= max) throw new HttpError(422, `${campo}: valor grande demais.`)
    return Math.round(n * 100) / 100
  }

  interface FaturaValidada {
    utilidade: Utilidade
    anoRef: number
    mesRef: number
    inicio: string
    fim: string
  }

  interface ContaValidada {
    ano: number
    mes: number
    novo: boolean
    valores: PorUtilidade
    consumos: PorUtilidade
    valorML: number | null
    consumoML: number | null
    faturas: FaturaValidada[]
    ia: boolean
  }

  function validarConta(v: unknown): ContaValidada {
    if (!v || typeof v !== 'object') throw new HttpError(422, 'Conta ausente.')
    const o = v as Record<string, unknown>
    if (!mesValido(o.mes))
      throw new HttpError(422, 'Mês de pagamento inválido (AAAA-MM, mês de 1 a 12).')
    const [ano, mes] = o.mes.split('-').map(Number)
    const grupo = (k: string) =>
      (o[k] && typeof o[k] === 'object' ? o[k] : {}) as Record<string, unknown>
    const vIn = grupo('valores')
    const cIn = grupo('consumos')
    const valores = Object.fromEntries(
      UTILIDADES.map((u) => [u, numero(vIn[u], `${ROTULO[u]} - valor`, MAX_VALOR)])
    ) as PorUtilidade
    const consumos = Object.fromEntries(
      UTILIDADES.map((u) => [u, numero(cIn[u], `${ROTULO[u]} - consumo`, MAX_CONSUMO)])
    ) as PorUtilidade
    if (o.faturas !== undefined && o.faturas !== null && !Array.isArray(o.faturas))
      throw new HttpError(422, 'Lista de faturas inválida.')
    const lista = Array.isArray(o.faturas) ? o.faturas : []
    if (lista.length > UTILIDADES.length)
      throw new HttpError(422, 'No máximo uma fatura por utilidade.')
    const vistas = new Set<Utilidade>()
    const faturas = lista.map((f): FaturaValidada => {
      const r = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>
      const u = r.utilidade
      if (u !== 'energia' && u !== 'agua' && u !== 'gasCozinha' && u !== 'gasAr')
        throw new HttpError(422, 'Fatura com utilidade inválida.')
      if (vistas.has(u)) throw new HttpError(422, `${ROTULO[u]}: no máximo uma fatura por utilidade.`)
      vistas.add(u)
      if (!mesValido(r.mesReferencia))
        throw new HttpError(422, `${ROTULO[u]}: mês de referência inválido (AAAA-MM, mês de 1 a 12).`)
      if (!dataValida(r.inicio) || r.inicio < '2000-01-01')
        throw new HttpError(422, `${ROTULO[u]}: início da leitura inválido (AAAA-MM-DD).`)
      if (!dataValida(r.fim) || r.fim > '2100-12-31')
        throw new HttpError(422, `${ROTULO[u]}: fim da leitura inválido (AAAA-MM-DD).`)
      if (r.inicio > r.fim)
        throw new HttpError(422, `${ROTULO[u]}: o início da leitura não pode ser depois do fim.`)
      const [anoRef, mesRef] = r.mesReferencia.split('-').map(Number)
      return { utilidade: u, anoRef, mesRef, inicio: r.inicio, fim: r.fim }
    })
    return {
      ano,
      mes,
      novo: o.novo === true,
      valores,
      consumos,
      valorML: numero(o.valorEnergiaML, 'Energia (mercado livre) - valor', MAX_VALOR),
      consumoML: numero(o.consumoEnergiaML, 'Energia (mercado livre) - consumo', MAX_CONSUMO),
      faturas,
      ia: o.origem === 'ia',
    }
  }

  // ── Contas ─────────────────────────────────────────────────────────────────

  const soma = (a: number | null, b: number | null) =>
    a === null && b === null ? null : Math.round(((a ?? 0) + (b ?? 0)) * 100) / 100

  /** Valor ÷ consumo (legado: consumo ≤ 1e-9 → 0); utilidade sem nenhum dos dois → vazio. */
  function tarifa(valor: number | null, consumo: number | null): number | null {
    if (valor === null && consumo === null) return null
    const c = consumo ?? 0
    if (c <= 1e-9) return 0
    return Math.round(((valor ?? 0) / c) * 100) / 100
  }

  /** Consumo e valor de cada fatura, a partir do pai (contrato §11.4). */
  function daFatura(
    c: ContaValidada,
    u: Utilidade
  ): { consumo: number | null; valor: number | null } {
    if (u === 'energia')
      return {
        consumo: soma(c.consumos.energia, c.consumoML),
        valor: soma(c.valores.energia, c.valorML),
      }
    return { consumo: c.consumos[u], valor: c.valores[u] }
  }

  // ── Auditoria ──────────────────────────────────────────────────────────────

  type Retrato = Record<string, { rotulo: string; valor: string }>

  const NAO_INFORMADO = 'Não informado'
  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))

  /** As chaves do legado (contrato §9.4), lidas do banco antes e depois. */
  const CAMPOS_CONTA: [string, string, string][] = [
    ['valor_energia', 'valor_energia', 'Valor energia (concessionária)'],
    ['valor_energia_ML', '"valor_energia_ML"', 'Valor energia mercado livre'],
    ['valor_agua', 'valor_agua', 'Valor água'],
    ['valor_gas_cozinha', 'valor_gas_cozinha', 'Valor gás de cozinha'],
    ['valor_gas_ar', 'valor_gas_ar', 'Valor gás do ar'],
    ['consumo_energia', 'consumo_energia', 'Consumo energia (concessionária)'],
    ['consuo_energia_ml', 'consuo_energia_ml', 'Consumo energia mercado livre'],
    ['consumo_agua', 'consumo_agua', 'Consumo água'],
    ['consumo_gas_cozinha', 'consumo_gas_cozinha', 'Consumo gás de cozinha'],
    ['consumo_gas_ar_cond', 'consumo_gas_ar_cond', 'Consumo gás do ar'],
  ]

  async function retrato(
    tx: Sql,
    loc: string,
    ano: number,
    mes: number
  ): Promise<{ id: number; r: Retrato } | null> {
    const [c] = await tx.unsafe<Linha[]>(
      `SELECT id, ${CAMPOS_CONTA.map(([k, col]) => `${col} AS "${k}"`).join(', ')}
         FROM acompanhamento_consumos.consumo_valores_conta
        WHERE loc_ref = $1 AND ano = $2::int AND mes = $3::int`,
      [loc, ano, mes]
    )
    if (!c) return null
    const r: Retrato = {}
    for (const [k, , rotulo] of CAMPOS_CONTA) r[k] = { rotulo, valor: txt(num(c[k])) }
    const faturas = await tx.unsafe<Linha[]>(
      `SELECT utilidade, mes_referencia, ano_referencia,
              to_char(data_inicio, 'YYYY-MM-DD') AS inicio, to_char(data_fim, 'YYYY-MM-DD') AS fim
         FROM acompanhamento_consumos.consumo_valores_conta_fatura
        WHERE loc_ref = $1 AND ano = $2::int AND mes = $3::int`,
      [loc, ano, mes]
    )
    // Ordem fixa (o legado comparava a ordem alfabética do banco com a do corpo).
    const ordem = Object.values(NO_BANCO)
    const texto = faturas
      .sort((a, b) => ordem.indexOf(String(a.utilidade)) - ordem.indexOf(String(b.utilidade)))
      .map(
        (f) =>
          `${String(f.utilidade)}: ${Number(f.mes_referencia ?? mes)}/${Number(f.ano_referencia ?? ano)} (${String(f.inicio)} a ${String(f.fim)})`
      )
      .join(' | ')
    r.faturas_periodo = { rotulo: 'Períodos das faturas', valor: txt(texto) }
    return { id: Number(c.id), r }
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
      VALUES (${loc}, ${usuario}, 'faturas', ${acao}, 'sucesso', ${resumo},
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
        'Este ambiente é de teste: a conta só é gravada na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
      )
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao gravar a conta no DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    if (err.code === '23505')
      throw new HttpError(
        409,
        'Esta conta acabou de ser gravada por outra pessoa. Atualize a tela e confira.'
      )
    if (err.code === '23514')
      throw new HttpError(
        422,
        'Algum campo da conta está fora do permitido. Confira os meses e as datas das faturas.'
      )
    if (err.code === '22003')
      throw new HttpError(
        422,
        'Um dos números é grande demais para ser gravado (confira valores e consumos; uma tarifa enorme vem de consumo quase zero).'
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.aprovar')
    const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
    const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
    // Antes de qualquer acesso ao banco.
    travaDeTeste(empresaId, loc)
    const user = await ctx.user()
    const login = user.email || user.id
    // `usuario` tem 128 caracteres no pai, 60 na fatura e na auditoria (contrato §6, §7, §9).
    const usuario128 = login.slice(0, 128)
    const usuario = login.slice(0, 60)

    // Validação do corpo inteiro antes da transação.
    const c = validarConta(body.conta)

    try {
      const db = (await getDbClient()) as unknown as Db
      return await db.begin(async (tx) => {
        await tx`SET LOCAL statement_timeout = '25s'`
        await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`
        const antes = await retrato(tx, loc, c.ano, c.mes)
        if (c.novo && antes)
          throw new HttpError(
            409,
            `Já existe conta cadastrada para ${fmtMes(c.ano, c.mes)}. Abra a conta desse mês na lista para editar.`
          )

        // 1. O pai, com as tarifas calculadas aqui.
        const tarifas: PorUtilidade = {
          energia: tarifa(soma(c.valores.energia, c.valorML), soma(c.consumos.energia, c.consumoML)),
          agua: tarifa(c.valores.agua, c.consumos.agua),
          gasCozinha: tarifa(c.valores.gasCozinha, c.consumos.gasCozinha),
          gasAr: tarifa(c.valores.gasAr, c.consumos.gasAr),
        }
        const colunas: [string, number | null][] = [
          ['valor_energia', c.valores.energia],
          ['valor_agua', c.valores.agua],
          ['valor_gas_cozinha', c.valores.gasCozinha],
          ['valor_gas_ar', c.valores.gasAr],
          ['"valor_energia_ML"', c.valorML],
          ['consumo_energia', c.consumos.energia],
          ['consumo_agua', c.consumos.agua],
          ['consumo_gas_cozinha', c.consumos.gasCozinha],
          ['consumo_gas_ar_cond', c.consumos.gasAr],
          ['consuo_energia_ml', c.consumoML],
          ['valor_tarifa_energia', tarifas.energia],
          ['valor_tarifa_agua', tarifas.agua],
          ['valor_tarifa_gas_cozinha', tarifas.gasCozinha],
          ['valor_tarifa_gas_ar', tarifas.gasAr],
        ]
        const nomes = colunas.map((x) => x[0])
        const [pai] = await tx.unsafe<{ id: number }[]>(
          `INSERT INTO acompanhamento_consumos.consumo_valores_conta
                  (loc_ref, ano, mes, usuario, ${nomes.join(', ')})
           VALUES ($1, $2::int, $3::int, $4, ${colunas.map((_, i) => `$${i + 5}::numeric`).join(', ')})
           ON CONFLICT (loc_ref, ano, mes) DO UPDATE
              SET ${nomes.map((n) => `${n} = EXCLUDED.${n}`).join(', ')},
                  usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP
           RETURNING id`,
          [loc, c.ano, c.mes, usuario128, ...colunas.map((x) => x[1])]
        )
        const id = Number(pai.id)

        // 2. As faturas que a tela mandou (consumo e valor vêm do pai).
        for (const f of c.faturas) {
          const { consumo, valor } = daFatura(c, f.utilidade)
          await tx.unsafe(
            `INSERT INTO acompanhamento_consumos.consumo_valores_conta_fatura
                    (valores_conta_id, loc_ref, ano, mes, utilidade, mes_referencia, ano_referencia,
                     data_inicio, data_fim, consumo, valor, usuario)
             VALUES ($1::bigint, $2, $3::int, $4::int, $5, $6::int, $7::int, $8::date, $9::date,
                     $10::numeric, $11::numeric, $12)
             ON CONFLICT (loc_ref, ano, mes, utilidade) DO UPDATE
                SET valores_conta_id = EXCLUDED.valores_conta_id,
                    mes_referencia = EXCLUDED.mes_referencia,
                    ano_referencia = EXCLUDED.ano_referencia,
                    data_inicio = EXCLUDED.data_inicio, data_fim = EXCLUDED.data_fim,
                    consumo = EXCLUDED.consumo, valor = EXCLUDED.valor,
                    usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP`,
            [
              id,
              loc,
              c.ano,
              c.mes,
              NO_BANCO[f.utilidade],
              f.mesRef,
              f.anoRef,
              f.inicio,
              f.fim,
              consumo,
              valor,
              usuario,
            ]
          )
        }

        // 3. Auditoria.
        const depois = await retrato(tx, loc, c.ano, c.mes)
        const changes = mudancas(antes?.r ?? null, depois?.r ?? null)
        await registrarEvento(
          tx,
          loc,
          usuario,
          antes ? 'alteracao' : 'criacao',
          `Valores de conta de ${fmtMes(c.ano, c.mes)} salvos${c.ia ? ` (leitura por IA aprovada por ${usuario})` : ''}.`,
          c.ia ? { id, changes, origem: 'ia' } : { id, changes }
        )
        return { id, mes: `${c.ano}-${pad(c.mes)}` }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })

  // Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
  // prettier-ignore

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/gravar-diario.ts ────────────────────────────────────────
__giaHandlers["gravar-diario"] = (() => {
  // Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
  // linha só (com tudo numa linha, o Prettier a quebraria em várias).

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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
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

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/gravar-faturas.ts ───────────────────────────────────────
__giaHandlers["gravar-faturas"] = (() => {
  // Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
  // linha só (com tudo numa linha, o Prettier a quebraria em várias).

  // Grava as faturas conferidas no assistente de faturas (aba Valores de conta, R20): várias
  // faturas, de um ou mais meses de pagamento, numa transação só (padrão 13) — ou grava tudo, ou
  // nada. Mesmas tabelas do `gravar-conta` (contrato-dw §6, §7 e §11.4).
  //
  // Diferente do `gravar-conta` (que recebe a conta inteira do mês), aqui cada fatura só mexe na
  // SUA utilidade: o resto da conta do mês fica como está no banco. Por mês de pagamento:
  // - lê a conta gravada (se houver) DENTRO da transação, depois da fila da loja
  //   (`pg_advisory_xact_lock`, o mesmo do gravar-conta e do gravar-diario);
  // - troca consumo e valor das utilidades enviadas (energia da concessionária e do mercado
  //   livre em separado), recalcula as tarifas aqui (conventions §17) e grava o pai (upsert);
  // - grava a fatura de cada utilidade enviada, com consumo e valor tirados do PAI (os da tela
  //   nunca entram — contrato §11.4). Na energia, o período é o da fatura da concessionária; só
  //   com a do mercado livre, vale o período dela, a não ser que o mês já tenha a fatura de
  //   energia (aí o período gravado fica e só consumo e valor mudam);
  // - evento na auditoria (`tela = 'faturas'`, `origem: 'ia'`), com o antes → depois.
  //
  // Gás (de cozinha e do ar) SOMA (pedido do usuário, 10/12/2026): a loja compra gás mais de uma
  // vez no mês (no início, na metade, por semana). Cada nota de gás do envio é somada ao que o
  // mês já tem (consumo e valor), e várias notas de gás no mesmo envio também somam. A fatura do
  // mês continua uma só por utilidade (o DW não guarda mais de uma): o período vai do início
  // mais cedo ao fim mais tarde, e a referência é a da nota mais recente. Energia e água
  // continuam trocando (a segunda fatura do mês corrige a primeira). Reenviar a única nota já
  // gravada (mesmo período, consumo e valor) é recusado, para não somar em dobro — e a mesma
  // nota duas vezes no mesmo envio também (pedido do usuário, 10/12/2026).
  //
  // Tarifas: as mesmas contas do gravar-conta (energia = (conc. + ML) ÷ (conc. + ML), como o
  // legado; consumo ≤ 1e-9 → 0; utilidade sem valor nem consumo → vazio).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface FaturaEntrada {
    utilidade: Utilidade
    mercadoLivre: boolean
    mesReferencia: string
    inicio: string
    fim: string
    consumo: number
    valor: number
  }

  interface Body {
    empresaId: number
    meses: { mes: string; faturas: FaturaEntrada[] }[]
  }

  interface Resposta {
    meses: { mes: string; id: number; novo: boolean }[]
  }

  type Linha = Record<string, unknown>
  interface Sql {
    <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
    unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
  }
  type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

  const MODULO = '[acompanhamento-consumo/gravar-faturas]'
  /** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
  const LOJA_DE_TESTE = 'lab cb'
  const NO_BANCO: Record<Utilidade, string> = {
    energia: 'energia',
    agua: 'agua',
    gasCozinha: 'gas_cozinha',
    gasAr: 'gas_ar',
  }
  const ROTULO: Record<Utilidade, string> = {
    energia: 'Energia',
    agua: 'Água',
    gasCozinha: 'Gás de cozinha',
    gasAr: 'Gás do ar',
  }
  /** Valores em `NUMERIC(14,2)`: cada parcela abaixo de 1e11 para a soma da energia caber. */
  const MAX_VALOR = 1e11
  /** A fatura guarda o consumo em `NUMERIC(14,4)` (abaixo de 1e10, somando as duas parcelas). */
  const MAX_CONSUMO = 1e9
  /** Um envio: até 3 anos de contas e 5 faturas por mês (4 utilidades + o mercado livre). */
  const MAX_MESES = 36
  const MAX_FATURAS = 120

  /** Utilidades em que as notas do mês somam (o gás é comprado mais de uma vez no mês). */
  const SOMA_NO_MES = (u: Utilidade) => u === 'gasCozinha' || u === 'gasAr'

  const pad = (n: number) => String(n).padStart(2, '0')
  const fmtMes = (ano: number, mes: number) => `${pad(mes)}/${ano}`

  // ── Validação ──────────────────────────────────────────────────────────────

  function dataValida(v: unknown): v is string {
    if (typeof v !== 'string') return false
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
    if (!m) return false
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
  }

  function mesValido(v: unknown): v is string {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
    return m !== null && +m[1] >= 2000 && +m[1] <= 2100 && +m[2] >= 1 && +m[2] <= 12
  }

  function numero(v: unknown, campo: string, max: number): number {
    if (v === undefined || v === null || v === '') throw new HttpError(422, `${campo}: informe.`)
    const n = Number(v)
    if (!Number.isFinite(n)) throw new HttpError(422, `${campo}: valor inválido.`)
    if (n < 0) throw new HttpError(422, `${campo}: não pode ser negativo.`)
    if (n >= max) throw new HttpError(422, `${campo}: valor grande demais.`)
    return Math.round(n * 100) / 100
  }

  interface FaturaValidada {
    utilidade: Utilidade
    ml: boolean
    anoRef: number
    mesRef: number
    inicio: string
    fim: string
    consumo: number
    valor: number
  }

  interface MesValidado {
    ano: number
    mes: number
    faturas: FaturaValidada[]
  }

  function validar(v: unknown): MesValidado[] {
    if (!Array.isArray(v) || v.length === 0) throw new HttpError(422, 'Nenhuma fatura para gravar.')
    if (v.length > MAX_MESES)
      throw new HttpError(422, `Envie no máximo ${MAX_MESES} meses de pagamento de cada vez.`)
    let total = 0
    const vistosMes = new Set<string>()
    // A mesma nota de gás duas vezes no envio (mesma utilidade, período, consumo e valor), em
    // qualquer mês: somaria em dobro. A tela já trava; aqui é a garantia (o navegador não é
    // confiável). Mesma regra da nota já gravada, mais abaixo.
    const notasDeGas = new Set<string>()
    const meses = v.map((m): MesValidado => {
      const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>
      if (!mesValido(o.mes))
        throw new HttpError(422, 'Mês de pagamento inválido (AAAA-MM, mês de 1 a 12).')
      if (vistosMes.has(o.mes)) throw new HttpError(422, 'Mês de pagamento repetido no envio.')
      vistosMes.add(o.mes)
      const [ano, mes] = o.mes.split('-').map(Number)
      const lista = Array.isArray(o.faturas) ? o.faturas : []
      if (lista.length === 0) throw new HttpError(422, `${fmtMes(ano, mes)}: sem faturas.`)
      total += lista.length
      if (total > MAX_FATURAS)
        throw new HttpError(422, `Envie no máximo ${MAX_FATURAS} faturas de cada vez.`)
      const vistas = new Set<string>()
      const faturas = lista.map((f): FaturaValidada => {
        const r = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>
        const u = r.utilidade
        if (u !== 'energia' && u !== 'agua' && u !== 'gasCozinha' && u !== 'gasAr')
          throw new HttpError(422, `${fmtMes(ano, mes)}: fatura com utilidade inválida.`)
        const ml = u === 'energia' && r.mercadoLivre === true
        const rotulo = `${fmtMes(ano, mes)} · ${ROTULO[u]}${ml ? ' (mercado livre)' : ''}`
        const chave = u + (ml ? ':ml' : '')
        if (vistas.has(chave) && !SOMA_NO_MES(u))
          throw new HttpError(422, `${rotulo}: duas faturas no mesmo mês de pagamento.`)
        vistas.add(chave)
        if (!mesValido(r.mesReferencia))
          throw new HttpError(422, `${rotulo}: mês de referência inválido (AAAA-MM, mês de 1 a 12).`)
        if (!dataValida(r.inicio) || r.inicio < '2000-01-01')
          throw new HttpError(422, `${rotulo}: início da leitura inválido (AAAA-MM-DD).`)
        if (!dataValida(r.fim) || r.fim > '2100-12-31')
          throw new HttpError(422, `${rotulo}: fim da leitura inválido (AAAA-MM-DD).`)
        if (r.inicio > r.fim)
          throw new HttpError(422, `${rotulo}: o início da leitura não pode ser depois do fim.`)
        const [anoRef, mesRef] = r.mesReferencia.split('-').map(Number)
        return {
          utilidade: u,
          ml,
          anoRef,
          mesRef,
          inicio: r.inicio,
          fim: r.fim,
          consumo: numero(r.consumo, `${rotulo} - consumo`, MAX_CONSUMO),
          valor: numero(r.valor, `${rotulo} - valor`, MAX_VALOR),
        }
      })
      for (const f of faturas) {
        if (!SOMA_NO_MES(f.utilidade)) continue
        const k = [f.utilidade, f.inicio, f.fim, f.consumo, f.valor].join('|')
        if (notasDeGas.has(k))
          throw new HttpError(
            422,
            `${fmtMes(ano, mes)} · ${ROTULO[f.utilidade]}: a mesma nota (mesmo período, consumo e valor) está duas vezes no envio. As notas de gás são somadas; tire uma delas para não contar em dobro.`
          )
        notasDeGas.add(k)
      }
      return { ano, mes, faturas }
    })
    return meses
  }

  // ── Contas ─────────────────────────────────────────────────────────────────

  const soma = (a: number | null, b: number | null) =>
    a === null && b === null ? null : Math.round(((a ?? 0) + (b ?? 0)) * 100) / 100

  /** Valor ÷ consumo (legado: consumo ≤ 1e-9 → 0); utilidade sem nenhum dos dois → vazio. */
  function tarifa(valor: number | null, consumo: number | null): number | null {
    if (valor === null && consumo === null) return null
    const c = consumo ?? 0
    if (c <= 1e-9) return 0
    return Math.round(((valor ?? 0) / c) * 100) / 100
  }

  interface ValoresConta {
    valores: PorUtilidade
    consumos: PorUtilidade
    valorML: number | null
    consumoML: number | null
  }

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  // ── Auditoria ──────────────────────────────────────────────────────────────

  type Retrato = Record<string, { rotulo: string; valor: string }>

  const NAO_INFORMADO = 'Não informado'
  const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))

  /** As chaves do legado (contrato §9.4), lidas do banco antes e depois. */
  const CAMPOS_CONTA: [string, string, string][] = [
    ['valor_energia', 'valor_energia', 'Valor energia (concessionária)'],
    ['valor_energia_ML', '"valor_energia_ML"', 'Valor energia mercado livre'],
    ['valor_agua', 'valor_agua', 'Valor água'],
    ['valor_gas_cozinha', 'valor_gas_cozinha', 'Valor gás de cozinha'],
    ['valor_gas_ar', 'valor_gas_ar', 'Valor gás do ar'],
    ['consumo_energia', 'consumo_energia', 'Consumo energia (concessionária)'],
    ['consuo_energia_ml', 'consuo_energia_ml', 'Consumo energia mercado livre'],
    ['consumo_agua', 'consumo_agua', 'Consumo água'],
    ['consumo_gas_cozinha', 'consumo_gas_cozinha', 'Consumo gás de cozinha'],
    ['consumo_gas_ar_cond', 'consumo_gas_ar_cond', 'Consumo gás do ar'],
  ]

  interface ContaGravada {
    id: number
    r: Retrato
    v: ValoresConta
    /** Utilidades (nome no banco) que já têm fatura no mês. */
    comFatura: Set<string>
    /** Período gravado de cada fatura do mês (nome no banco). */
    periodos: Map<string, { inicio: string; fim: string; mesRef: number; anoRef: number }>
  }

  async function contaGravada(
    tx: Sql,
    loc: string,
    ano: number,
    mes: number
  ): Promise<ContaGravada | null> {
    const [c] = await tx.unsafe<Linha[]>(
      `SELECT id, ${CAMPOS_CONTA.map(([k, col]) => `${col} AS "${k}"`).join(', ')}
         FROM acompanhamento_consumos.consumo_valores_conta
        WHERE loc_ref = $1 AND ano = $2::int AND mes = $3::int`,
      [loc, ano, mes]
    )
    if (!c) return null
    const r: Retrato = {}
    for (const [k, , rotulo] of CAMPOS_CONTA) r[k] = { rotulo, valor: txt(num(c[k])) }
    const faturas = await tx.unsafe<Linha[]>(
      `SELECT utilidade, mes_referencia, ano_referencia,
              to_char(data_inicio, 'YYYY-MM-DD') AS inicio, to_char(data_fim, 'YYYY-MM-DD') AS fim
         FROM acompanhamento_consumos.consumo_valores_conta_fatura
        WHERE loc_ref = $1 AND ano = $2::int AND mes = $3::int`,
      [loc, ano, mes]
    )
    // Ordem fixa (a mesma do gravar-conta, para o antes → depois comparar igual).
    const ordem = Object.values(NO_BANCO)
    const texto = faturas
      .sort((a, b) => ordem.indexOf(String(a.utilidade)) - ordem.indexOf(String(b.utilidade)))
      .map(
        (f) =>
          `${String(f.utilidade)}: ${Number(f.mes_referencia ?? mes)}/${Number(f.ano_referencia ?? ano)} (${String(f.inicio)} a ${String(f.fim)})`
      )
      .join(' | ')
    r.faturas_periodo = { rotulo: 'Períodos das faturas', valor: txt(texto) }
    return {
      id: Number(c.id),
      r,
      v: {
        valores: {
          energia: num(c.valor_energia),
          agua: num(c.valor_agua),
          gasCozinha: num(c.valor_gas_cozinha),
          gasAr: num(c.valor_gas_ar),
        },
        consumos: {
          energia: num(c.consumo_energia),
          agua: num(c.consumo_agua),
          gasCozinha: num(c.consumo_gas_cozinha),
          gasAr: num(c.consumo_gas_ar_cond),
        },
        valorML: num(c.valor_energia_ML),
        consumoML: num(c.consuo_energia_ml),
      },
      comFatura: new Set(faturas.map((f) => String(f.utilidade))),
      periodos: new Map(
        faturas.map((f) => [
          String(f.utilidade),
          {
            inicio: String(f.inicio),
            fim: String(f.fim),
            mesRef: Number(f.mes_referencia ?? mes),
            anoRef: Number(f.ano_referencia ?? ano),
          },
        ])
      ),
    }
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
        'Este ambiente é de teste: as faturas só são gravadas na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
      )
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao gravar as faturas no DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    if (err.code === '23505')
      throw new HttpError(
        409,
        'Uma destas contas acabou de ser gravada por outra pessoa. Atualize a tela e confira.'
      )
    if (err.code === '23514')
      throw new HttpError(
        422,
        'Algum campo das faturas está fora do permitido. Confira os meses e as datas.'
      )
    if (err.code === '22003')
      throw new HttpError(
        422,
        'Um dos números é grande demais para ser gravado (confira valores e consumos; uma tarifa enorme vem de consumo quase zero).'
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.aprovar')
    const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
    const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
    // Antes de qualquer acesso ao banco.
    travaDeTeste(empresaId, loc)
    const user = await ctx.user()
    const login = user.email || user.id
    // `usuario` tem 128 caracteres no pai, 60 na fatura e na auditoria (contrato §6, §7, §9).
    const usuario128 = login.slice(0, 128)
    const usuario = login.slice(0, 60)

    // Validação do corpo inteiro antes da transação.
    const meses = validar(body.meses).sort((a, b) => a.ano - b.ano || a.mes - b.mes)

    try {
      const db = (await getDbClient()) as unknown as Db
      return await db.begin(async (tx) => {
        await tx`SET LOCAL statement_timeout = '25s'`
        await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`
        const gravados: Resposta['meses'] = []

        for (const m of meses) {
          const antes = await contaGravada(tx, loc, m.ano, m.mes)
          // 1. Os valores do mês: o que está gravado, com as utilidades das faturas trocadas.
          const v: ValoresConta = antes
            ? {
                valores: { ...antes.v.valores },
                consumos: { ...antes.v.consumos },
                valorML: antes.v.valorML,
                consumoML: antes.v.consumoML,
              }
            : {
                valores: { energia: null, agua: null, gasCozinha: null, gasAr: null },
                consumos: { energia: null, agua: null, gasCozinha: null, gasAr: null },
                valorML: null,
                consumoML: null,
              }
          for (const f of m.faturas) {
            if (f.ml) {
              v.valorML = f.valor
              v.consumoML = f.consumo
            } else if (SOMA_NO_MES(f.utilidade)) {
              // Reenvio da única nota já gravada: mesmo período, consumo e valor → recusa.
              const per = antes?.periodos.get(NO_BANCO[f.utilidade])
              if (
                per &&
                per.inicio === f.inicio &&
                per.fim === f.fim &&
                antes?.v.valores[f.utilidade] === f.valor &&
                antes?.v.consumos[f.utilidade] === f.consumo
              )
                throw new HttpError(
                  422,
                  `${fmtMes(m.ano, m.mes)} · ${ROTULO[f.utilidade]}: esta nota já está lançada (mesmo período, consumo e valor). As notas de gás do mês são somadas; tire-a do envio para não contar duas vezes.`
                )
              v.valores[f.utilidade] = soma(v.valores[f.utilidade], f.valor)
              v.consumos[f.utilidade] = soma(v.consumos[f.utilidade], f.consumo)
            } else {
              v.valores[f.utilidade] = f.valor
              v.consumos[f.utilidade] = f.consumo
            }
          }
          const tarifas: PorUtilidade = {
            energia: tarifa(
              soma(v.valores.energia, v.valorML),
              soma(v.consumos.energia, v.consumoML)
            ),
            agua: tarifa(v.valores.agua, v.consumos.agua),
            gasCozinha: tarifa(v.valores.gasCozinha, v.consumos.gasCozinha),
            gasAr: tarifa(v.valores.gasAr, v.consumos.gasAr),
          }
          const colunas: [string, number | null][] = [
            ['valor_energia', v.valores.energia],
            ['valor_agua', v.valores.agua],
            ['valor_gas_cozinha', v.valores.gasCozinha],
            ['valor_gas_ar', v.valores.gasAr],
            ['"valor_energia_ML"', v.valorML],
            ['consumo_energia', v.consumos.energia],
            ['consumo_agua', v.consumos.agua],
            ['consumo_gas_cozinha', v.consumos.gasCozinha],
            ['consumo_gas_ar_cond', v.consumos.gasAr],
            ['consuo_energia_ml', v.consumoML],
            ['valor_tarifa_energia', tarifas.energia],
            ['valor_tarifa_agua', tarifas.agua],
            ['valor_tarifa_gas_cozinha', tarifas.gasCozinha],
            ['valor_tarifa_gas_ar', tarifas.gasAr],
          ]
          const nomes = colunas.map((x) => x[0])
          const [pai] = await tx.unsafe<{ id: number }[]>(
            `INSERT INTO acompanhamento_consumos.consumo_valores_conta
                    (loc_ref, ano, mes, usuario, ${nomes.join(', ')})
             VALUES ($1, $2::int, $3::int, $4, ${colunas.map((_, i) => `$${i + 5}::numeric`).join(', ')})
             ON CONFLICT (loc_ref, ano, mes) DO UPDATE
                SET ${nomes.map((n) => `${n} = EXCLUDED.${n}`).join(', ')},
                    usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP
             RETURNING id`,
            [loc, m.ano, m.mes, usuario128, ...colunas.map((x) => x[1])]
          )
          const id = Number(pai.id)

          // 2. Uma fatura por utilidade enviada (consumo e valor vêm do pai).
          const porUtilidade = new Map<Utilidade, FaturaValidada[]>()
          for (const f of m.faturas)
            porUtilidade.set(f.utilidade, [...(porUtilidade.get(f.utilidade) ?? []), f])
          for (const [u, fs] of porUtilidade) {
            const consumo = u === 'energia' ? soma(v.consumos.energia, v.consumoML) : v.consumos[u]
            const valor = u === 'energia' ? soma(v.valores.energia, v.valorML) : v.valores[u]
            const conc = fs.find((f) => !f.ml)
            if (!conc && antes?.comFatura.has(NO_BANCO[u])) {
              // Só o mercado livre num mês que já tem a fatura de energia: o período fica.
              await tx.unsafe(
                `UPDATE acompanhamento_consumos.consumo_valores_conta_fatura
                    SET valores_conta_id = $1::bigint, consumo = $2::numeric, valor = $3::numeric,
                        usuario = $4, hora_alteracao = CURRENT_TIMESTAMP
                  WHERE loc_ref = $5 AND ano = $6::int AND mes = $7::int AND utilidade = $8`,
                [id, consumo, valor, usuario, loc, m.ano, m.mes, NO_BANCO[u]]
              )
              continue
            }
            const p = conc ?? fs[0]
            let { inicio, fim, mesRef, anoRef } = p
            if (SOMA_NO_MES(u)) {
              // Notas de gás somadas: o período cobre todas (as gravadas e as do envio), e a
              // referência é a da nota que termina por último.
              const per = antes?.periodos.get(NO_BANCO[u])
              const todas = [...fs, ...(per ? [per] : [])]
              inicio = todas.map((x) => x.inicio).sort()[0]
              const ultima = [...todas].sort((a, b) => a.fim.localeCompare(b.fim))[todas.length - 1]
              fim = ultima.fim
              mesRef = ultima.mesRef
              anoRef = ultima.anoRef
            }
            await tx.unsafe(
              `INSERT INTO acompanhamento_consumos.consumo_valores_conta_fatura
                      (valores_conta_id, loc_ref, ano, mes, utilidade, mes_referencia, ano_referencia,
                       data_inicio, data_fim, consumo, valor, usuario)
               VALUES ($1::bigint, $2, $3::int, $4::int, $5, $6::int, $7::int, $8::date, $9::date,
                       $10::numeric, $11::numeric, $12)
               ON CONFLICT (loc_ref, ano, mes, utilidade) DO UPDATE
                  SET valores_conta_id = EXCLUDED.valores_conta_id,
                      mes_referencia = EXCLUDED.mes_referencia,
                      ano_referencia = EXCLUDED.ano_referencia,
                      data_inicio = EXCLUDED.data_inicio, data_fim = EXCLUDED.data_fim,
                      consumo = EXCLUDED.consumo, valor = EXCLUDED.valor,
                      usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP`,
              [
                id,
                loc,
                m.ano,
                m.mes,
                NO_BANCO[u],
                mesRef,
                anoRef,
                inicio,
                fim,
                consumo,
                valor,
                usuario,
              ]
            )
          }

          // 3. Auditoria, um evento por mês.
          const depois = await contaGravada(tx, loc, m.ano, m.mes)
          const changes = mudancas(antes?.r ?? null, depois?.r ?? null)
          const qtd = m.faturas.length
          await tx`
            INSERT INTO acompanhamento_consumos.consumo_auditoria_eventos
                   (loc_ref, usuario, tela, acao, status, resumo, detalhes)
            VALUES (${loc}, ${usuario}, 'faturas', ${antes ? 'alteracao' : 'criacao'}, 'sucesso',
                    ${`Valores de conta de ${fmtMes(m.ano, m.mes)} salvos pelo envio de faturas (${qtd} ${qtd === 1 ? 'fatura' : 'faturas'}, leitura por IA conferida por ${usuario}).`},
                    ${JSON.stringify({ id, changes, origem: 'ia', faturas: qtd })}::text::jsonb)`
          gravados.push({ mes: `${m.ano}-${pad(m.mes)}`, id, novo: !antes })
        }
        return { meses: gravados }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })

  // Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
  // prettier-ignore

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/gravar-troca.ts ─────────────────────────────────────────
__giaHandlers["gravar-troca"] = (() => {
  // Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
  // linha só (com tudo numa linha, o Prettier a quebraria em várias).

  // Troca de medidor (relógio) da loja no DW (`consumo_trocas_medidor`), na mesma tabela do GIA
  // antigo (contrato-dw §8 e §11.6):
  //
  // - `salvar`: nova troca ou edição (editar uma troca excluída a reativa, como no legado);
  // - `excluir`: exclusão lógica (`ativo = FALSE`).
  //
  // A troca só REGISTRA (R15): leitura final do relógio antigo, inicial do novo e a diferença
  // (`valor_offset = antiga − nova`, calculada aqui). Nenhuma conta do diário usa esses valores.
  //
  // Diferenças combinadas em relação ao legado (docs/conceito.md §5, D15/T6): a gravação
  // passa a ter transação, a fila da loja (`pg_advisory_xact_lock`, o mesmo do gravar-diario)
  // e evento na auditoria (`tela = 'trocas'`); a data não pode ser futura (fuso de Brasília);
  // a utilidade vem no formato da tela e é traduzida para o do banco.
  //
  // Resposta: todas as trocas da loja (ativas e inativas), as mais novas primeiro.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'

  interface TrocaMedidor {
    id: number
    utilidade: Utilidade
    data: string
    leituraAntiga: number | null
    leituraNova: number | null
    diferenca: number | null
    observacao: string
    usuario: string
    ativo: boolean
    alteradoEm: string | null
  }

  interface EntradaTroca {
    id?: number
    utilidade: Utilidade
    data: string
    leituraAntiga: number
    leituraNova: number
    observacao: string
  }

  type Body =
    | { empresaId: number; acao: 'salvar'; troca: EntradaTroca }
    | { empresaId: number; acao: 'excluir'; id: number }

  interface Resposta {
    trocas: TrocaMedidor[]
  }

  type Linha = Record<string, unknown>
  interface Sql {
    <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
    unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
  }
  type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

  const MODULO = '[acompanhamento-consumo/gravar-troca]'
  /** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
  const LOJA_DE_TESTE = 'lab cb'
  const T = 'acompanhamento_consumos.consumo_trocas_medidor'
  /** Utilidade da tela → valor gravado no banco. */
  const NO_BANCO: Record<Utilidade, string> = {
    energia: 'energia',
    agua: 'agua',
    gasCozinha: 'gas_cozinha',
    gasAr: 'gas_ar',
  }
  /** Valor do banco → utilidade da tela (aceita também `gas_ar_cond`). */
  const DO_BANCO: Record<string, Utilidade> = {
    energia: 'energia',
    agua: 'agua',
    gas_cozinha: 'gasCozinha',
    gas_ar: 'gasAr',
    gas_ar_cond: 'gasAr',
  }
  const ROTULO: Record<Utilidade, string> = {
    energia: 'energia',
    agua: 'água',
    gasCozinha: 'gás de cozinha',
    gasAr: 'gás do ar',
  }
  /** `NUMERIC(14,2)`. */
  const MAX_LEITURA = 1e11

  // ── Validação ──────────────────────────────────────────────────────────────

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

  const fmtBR = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`

  function leitura(v: unknown, campo: string): number {
    if (v === undefined || v === null || v === '')
      throw new HttpError(422, `${campo}: informe a leitura.`)
    const n = Number(v)
    if (!Number.isFinite(n) || Math.abs(n) >= MAX_LEITURA)
      throw new HttpError(422, `${campo}: valor inválido.`)
    return Math.round(n * 100) / 100
  }

  interface TrocaValidada {
    id: number | null
    utilidade: Utilidade
    data: string
    antiga: number
    nova: number
    observacao: string
  }

  function validarTroca(v: unknown): TrocaValidada {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
    const u = o.utilidade
    if (u !== 'energia' && u !== 'agua' && u !== 'gasCozinha' && u !== 'gasAr')
      throw new HttpError(422, 'Escolha a utilidade do medidor trocado.')
    if (!dataValida(o.data)) throw new HttpError(422, 'Data da troca inválida (AAAA-MM-DD).')
    if (o.data > hojeSP())
      throw new HttpError(
        422,
        `${fmtBR(o.data)} é uma data futura. Registre só trocas que já aconteceram.`
      )
    if (o.data < '2000-01-01') throw new HttpError(422, 'Data da troca fora do intervalo.')
    const observacao = typeof o.observacao === 'string' ? o.observacao.trim() : ''
    if (observacao.length > 500) throw new HttpError(422, 'Observação: no máximo 500 caracteres.')
    const id = o.id === undefined || o.id === null ? null : Number(o.id)
    if (id !== null && (!Number.isSafeInteger(id) || id <= 0))
      throw new HttpError(422, 'Troca inválida.')
    return {
      id,
      utilidade: u,
      data: o.data,
      antiga: leitura(o.leituraAntiga, 'Leitura final do medidor antigo'),
      nova: leitura(o.leituraNova, 'Leitura inicial do medidor novo'),
      observacao,
    }
  }

  // ── Leitura ────────────────────────────────────────────────────────────────

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  async function listarTrocas(db: Sql, loc: string): Promise<TrocaMedidor[]> {
    const linhas = await db.unsafe<Linha[]>(
      `SELECT id, utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, leitura_antiga_final,
              leitura_nova_inicial, valor_offset, COALESCE(observacao, '') AS observacao,
              COALESCE(usuario, '') AS usuario, COALESCE(ativo, TRUE) AS ativo,
              to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
         FROM ${T} WHERE loc_ref = $1
        ORDER BY data_troca DESC, id DESC`,
      [loc]
    )
    const out: TrocaMedidor[] = []
    for (const l of linhas) {
      const utilidade =
        DO_BANCO[
          String(l.utilidade ?? '')
            .trim()
            .toLowerCase()
        ]
      if (!utilidade) continue // valor fora das quatro utilidades: não há como mostrar
      out.push({
        id: Number(l.id),
        utilidade,
        data: String(l.data),
        leituraAntiga: num(l.leitura_antiga_final),
        leituraNova: num(l.leitura_nova_inicial),
        diferenca: num(l.valor_offset),
        observacao: String(l.observacao),
        usuario: String(l.usuario),
        ativo: l.ativo === true,
        alteradoEm: l.alterado_em ? String(l.alterado_em) : null,
      })
    }
    return out
  }

  // ── Auditoria ──────────────────────────────────────────────────────────────

  type Retrato = Record<string, { rotulo: string; valor: string }>

  const NAO_INFORMADO = 'Não informado'
  const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))

  async function retratoDaTroca(tx: Sql, id: number): Promise<Retrato | null> {
    const [l] = await tx.unsafe<Linha[]>(
      `SELECT utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, leitura_antiga_final,
              leitura_nova_inicial, valor_offset, observacao, COALESCE(ativo, TRUE) AS ativo
         FROM ${T} WHERE id = $1::bigint`,
      [id]
    )
    if (!l) return null
    const u =
      DO_BANCO[
        String(l.utilidade ?? '')
          .trim()
          .toLowerCase()
      ]
    return {
      utilidade: { rotulo: 'Utilidade', valor: u ? ROTULO[u] : txt(l.utilidade) },
      data_troca: { rotulo: 'Data da troca', valor: txt(l.data) },
      leitura_antiga_final: {
        rotulo: 'Leitura final do medidor antigo',
        valor: txt(num(l.leitura_antiga_final)),
      },
      leitura_nova_inicial: {
        rotulo: 'Leitura inicial do medidor novo',
        valor: txt(num(l.leitura_nova_inicial)),
      },
      valor_offset: { rotulo: 'Diferença (antiga − nova)', valor: txt(num(l.valor_offset)) },
      observacao: { rotulo: 'Observação', valor: txt(l.observacao) },
      ativo: { rotulo: 'Ativa', valor: l.ativo === true ? 'Sim' : 'Não' },
    }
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
      VALUES (${loc}, ${usuario}, 'trocas', ${acao}, 'sucesso', ${resumo},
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
        'Este ambiente é de teste: a troca de medidor só é gravada na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
      )
    }
  }

  function erroDeBanco(e: unknown, colisao: string): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao gravar a troca de medidor no DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    if (err.code === '23505') throw new HttpError(409, colisao)
    if (err.code === '22003')
      throw new HttpError(
        422,
        'Uma das leituras é grande demais para ser gravada. Confira os números.'
      )
    if (err.code === '57014')
      throw new HttpError(504, 'O banco demorou demais para gravar. Tente de novo em alguns minutos.')
    throw new HttpError(
      503,
      'Não foi possível gravar agora (falha no banco de dados). Tente de novo em alguns minutos; se continuar, avise o suporte.'
    )
  }

  const mensagemColisao = (u: Utilidade, data: string) =>
    `Já existe uma troca de medidor de ${ROTULO[u]} em ${fmtBR(data)}. Edite a troca que já está na lista.`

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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.lancar')
    const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
    const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
    // Antes de qualquer acesso ao banco.
    travaDeTeste(empresaId, loc)
    const user = await ctx.user()
    const usuario = (user.email || user.id).slice(0, 60)

    // Validação do corpo inteiro antes da transação.
    let troca: TrocaValidada | null = null
    let idExcluir = 0
    if (body.acao === 'salvar') {
      troca = validarTroca(body.troca)
    } else if (body.acao === 'excluir') {
      idExcluir = Number(body.id)
      if (!Number.isSafeInteger(idExcluir) || idExcluir <= 0)
        throw new HttpError(422, 'Troca inválida.')
    } else {
      throw new HttpError(422, 'Ação inválida.')
    }

    const colisao = troca
      ? mensagemColisao(troca.utilidade, troca.data)
      : 'Já existe outra troca ativa nessa data. Atualize a tela.'
    try {
      const db = (await getDbClient()) as unknown as Db
      return await db.begin(async (tx) => {
        await tx`SET LOCAL statement_timeout = '25s'`
        await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`

        if (troca === null) {
          const [l] = await tx.unsafe<Linha[]>(
            `SELECT id, utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, COALESCE(ativo, TRUE) AS ativo
               FROM ${T} WHERE id = $1::bigint AND loc_ref = $2`,
            [idExcluir, loc]
          )
          if (!l) throw new HttpError(404, 'Esta troca de medidor não existe mais. Atualize a tela.')
          // Já excluída (clique duplo, outra aba): nada a fazer.
          if (l.ativo !== true) return { trocas: await listarTrocas(tx, loc) }
          const antes = await retratoDaTroca(tx, idExcluir)
          await tx.unsafe(
            `UPDATE ${T} SET ativo = FALSE, usuario = $3, hora_alteracao = CURRENT_TIMESTAMP
              WHERE id = $1::bigint AND loc_ref = $2`,
            [idExcluir, loc, usuario]
          )
          const depois = await retratoDaTroca(tx, idExcluir)
          const u =
            DO_BANCO[
              String(l.utilidade ?? '')
                .trim()
                .toLowerCase()
            ]
          await registrarEvento(
            tx,
            loc,
            usuario,
            'exclusao',
            `Troca de medidor de ${u ? ROTULO[u] : String(l.utilidade)} em ${fmtBR(String(l.data))} excluída.`,
            { id: idExcluir, changes: mudancas(antes, depois) }
          )
          return { trocas: await listarTrocas(tx, loc) }
        }

        const t = troca
        if (t.id !== null) {
          const [existe] = await tx.unsafe<Linha[]>(
            `SELECT id FROM ${T} WHERE id = $1::bigint AND loc_ref = $2`,
            [t.id, loc]
          )
          if (!existe)
            throw new HttpError(404, 'Esta troca de medidor não existe mais. Atualize a tela.')
        }
        // Mesma utilidade e data já ativa em outra troca (o índice parcial também barra).
        const [outra] = await tx.unsafe<Linha[]>(
          `SELECT id FROM ${T}
            WHERE loc_ref = $1 AND utilidade = $2 AND data_troca = $3::date
              AND COALESCE(ativo, TRUE) AND id <> $4::bigint
            LIMIT 1`,
          [loc, NO_BANCO[t.utilidade], t.data, t.id ?? 0]
        )
        if (outra) throw new HttpError(409, mensagemColisao(t.utilidade, t.data))

        const antes = t.id !== null ? await retratoDaTroca(tx, t.id) : null
        const offset = Math.round((t.antiga - t.nova) * 100) / 100
        const params = [
          loc,
          NO_BANCO[t.utilidade],
          t.data,
          t.antiga,
          t.nova,
          offset,
          t.observacao,
          usuario,
        ]
        let id: number
        if (t.id !== null) {
          // Editar reativa uma troca excluída (como no legado).
          await tx.unsafe(
            `UPDATE ${T}
                SET utilidade = $2, data_troca = $3::date, leitura_antiga_final = $4::numeric,
                    leitura_nova_inicial = $5::numeric, valor_offset = $6::numeric, observacao = $7,
                    usuario = $8, ativo = TRUE, hora_alteracao = CURRENT_TIMESTAMP
              WHERE id = $9::bigint AND loc_ref = $1`,
            [...params, t.id]
          )
          id = t.id
        } else {
          const [novo] = await tx.unsafe<{ id: number }[]>(
            `INSERT INTO ${T}
                    (loc_ref, utilidade, data_troca, leitura_antiga_final, leitura_nova_inicial,
                     valor_offset, observacao, usuario, ativo)
             VALUES ($1, $2, $3::date, $4::numeric, $5::numeric, $6::numeric, $7, $8, TRUE)
             RETURNING id`,
            params
          )
          id = Number(novo.id)
        }
        const depois = await retratoDaTroca(tx, id)
        await registrarEvento(
          tx,
          loc,
          usuario,
          antes ? 'alteracao' : 'criacao',
          `Troca de medidor de ${ROTULO[t.utilidade]} em ${fmtBR(t.data)} ${antes ? 'alterada' : 'registrada'}.`,
          { id, changes: mudancas(antes, depois) }
        )
        return { trocas: await listarTrocas(tx, loc) }
      })
    } catch (e) {
      erroDeBanco(e, colisao)
    }
  })

  // Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
  // prettier-ignore

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/ler-fatura.ts ───────────────────────────────────────────
__giaHandlers["ler-fatura"] = (() => {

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

  const __giaHandler = defineHandler<Body, LeituraFatura>(async (ctx) => {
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

  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/lojas-rede.ts ───────────────────────────────────────────
__giaHandlers["lojas-rede"] = (() => {

  // As lojas da rede para a Análise de Água, para quem tem `acompanhamento-consumo.ler-rede`
  // (só leitura): os códigos de loja (`loc_ref`, o vínculo TS2 da Empresa) que têm resumo do
  // mês ou fatura de água no DW. O SDK só dá o TS2 das Empresas do escopo (Q-03), então a lista
  // sai do próprio DW e a tela mostra o nome do cadastro para as lojas do escopo e o código
  // para as demais. Sem a permissão, ou com escopo total (o escopo já é a rede): lista vazia.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  const MODULO = '[acompanhamento-consumo/lojas-rede]'
  const TIMEOUT_MS = 25_000

  interface Sql {
    unsafe: <T>(query: string, params?: unknown[]) => Promise<T>
  }

  const __giaHandler = defineHandler<Record<string, never>, string[]>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    // Escopo total: as lojas do escopo (handler `lojas`) já são a rede inteira, com o nome.
    if ((await ctx.empresaScope()).all) return []
    if (!(await ctx.hasPermission('acompanhamento-consumo.ler-rede'))) return []

    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      const db = (await getDbClient()) as unknown as Sql
      const linhas = await Promise.race([
        db.unsafe<{ loc_ref: string }[]>(
          `SELECT loc_ref FROM acompanhamento_consumos.consumo_resumo_mensal
            UNION
           SELECT loc_ref FROM acompanhamento_consumos.consumo_valores_conta_fatura
            WHERE utilidade = 'agua'`
        ),
        limite,
      ])
      return linhas
        .map((l) => String(l.loc_ref))
        .filter((r) => r.trim() !== '')
        .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`${MODULO} erro ao consultar o DW:`, e)
      const code = (e as { code?: string })?.code
      if (code === '42P01' || code === '42703')
        throw new HttpError(
          503,
          'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
        )
      throw new HttpError(
        503,
        'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
      )
    } finally {
      clearTimeout(timer)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/lojas.ts ────────────────────────────────────────────────
__giaHandlers["lojas"] = (() => {

  // As lojas do escopo do usuário, para o seletor da barra de filtros: as Empresas do
  // `ctx.empresas()` (já recortado pelo escopo) que têm o vínculo **TS2** no cadastro — o
  // código com que o DW guarda cada loja (`loc_ref`), o mesmo que a tela antiga grava.
  // Empresa sem TS2 fica fora: não teria o que consultar. Sem consulta ao DW. Empresa
  // inativa fica: o histórico dela continua consultável.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  interface Loja {
    empresaId: number
    /** Código da loja no DW (TS2). */
    ref: string
    nome: string
  }

  const __giaHandler = defineHandler<Record<string, never>, Loja[]>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    // ctx.empresas() já vem recortado pelo escopo; a checagem explícita deixa o ONDE visível.
    const escopo = await ctx.empresaScope()
    const lojas: Loja[] = []
    for (const e of await ctx.empresas()) {
      if (!escopo.all && !escopo.empresaIds.includes(e.id)) continue
      const ref = e.locRefs?.TS2
      if (!ref) continue
      lojas.push({ empresaId: e.id, ref, nome: e.nome || ref })
    }
    return lojas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/modo-leitura.ts ─────────────────────────────────────────
__giaHandlers["modo-leitura"] = (() => {

  // Modo de leitura das faturas no assistente. Com `ACOMPANHAMENTO_CONSUMO_TESTE_IA` ligada
  // (1, true, sim, verdadeiro…), a tela pula os modelos de concessionária e manda TODA fatura
  // para a IA (`ler-fatura`, motivo `teste-ia` no log) — para apresentar ou testar o
  // comportamento da IA com PDFs que um modelo leria. Ausente, vazia ou 0/false: normal.
  // Lida com `envOptional`, fora do `config.secrets`: a instalação não passa a exigi-la.
  // Em produção, não defina (cada fatura iria à IA, mais lenta e com custo).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  interface Resposta {
    testeIa: boolean
  }

  const LIGADO = ['1', 'true', 'sim', 'verdadeiro', 's', 'yes', 'on']

  const __giaHandler = defineHandler<Record<string, never>, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.aprovar')
    const valor = envOptional('ACOMPANHAMENTO_CONSUMO_TESTE_IA')?.trim().toLowerCase() ?? ''
    return { testeIa: LIGADO.includes(valor) }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/painel-dias.ts ──────────────────────────────────────────
__giaHandlers["painel-dias"] = (() => {

  // Dias do Painel: o consumo de cada dia lançado no período, por utilidade — as linhas de dia
  // da grade "Resumo mês a mês" quando a chave do cabeçalho está em **Diário** (acordeão: o
  // mês abre os dias; pedido do usuário, 10/12/2026). Fica fora do `painel` para não pesar a
  // consulta de quem não usa o Diário: a tela só chama este handler com a chave em Diário.
  // Uma consulta só para o período (até 12 meses ≈ 372 linhas de 4 números).
  //
  // Fonte: `consumo_diario` (o mesmo de onde o `painel` tira a soma do mês). Consumo vazio
  // (leitura sem a da véspera) fica `null` — sem dado, nunca zero.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface Body {
    empresaId: number
    de: string
    ate: string
  }

  interface DiaDoPainel {
    /** `AAAA-MM-DD` */
    data: string
    consumo: PorUtilidade
  }

  interface Resposta {
    dias: DiaDoPainel[]
  }

  type Linha = Record<string, unknown>
  type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

  const MODULO = '[acompanhamento-consumo/painel-dias]'
  const TIMEOUT_MS = 25_000

  const pad = (n: number) => String(n).padStart(2, '0')

  function mesAtualSP(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
      .format(new Date())
      .slice(0, 7)
  }

  function mesValido(v: unknown): v is string {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
    return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
  }

  function mesesDoPeriodo(de: string, ate: string): string[] {
    const out: string[] = []
    let [a, m] = de.split('-').map(Number)
    const [a2, m2] = ate.split('-').map(Number)
    while (a < a2 || (a === a2 && m <= m2)) {
      out.push(`${a}-${pad(m)}`)
      m += 1
      if (m > 12) {
        m = 1
        a += 1
      }
    }
    return out
  }

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  // ── Erros (cópia do painel.ts) ─────────────────────────────────────────────

  async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([consulta(), limite])
    } finally {
      clearTimeout(timer)
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    const { empresaId, de, ate } = ctx.body ?? ({} as Body)
    const { loc } = await lojaDaEmpresa(ctx, empresaId)
    if (!mesValido(de) || !mesValido(ate) || de > ate)
      throw new HttpError(422, 'Período inválido: escolha o mês inicial e o final.')
    if (ate > mesAtualSP()) throw new HttpError(422, 'O período não pode passar do mês atual.')
    if (mesesDoPeriodo(de, ate).length > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')

    try {
      return await comTempoLimite(async () => {
        const db = (await getDbClient()) as unknown as Sql
        const inicio = Number(de.slice(0, 4)) * 100 + Number(de.slice(5))
        const fim = Number(ate.slice(0, 4)) * 100 + Number(ate.slice(5))
        const linhas = await db<Linha[]>`
          SELECT ano, mes, dia, energia_consumo, agua_consumo, gas_cozinha_consumo, gas_ar_consumo
            FROM acompanhamento_consumos.consumo_diario
           WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio} AND ${fim}
           ORDER BY ano, mes, dia`
        return {
          dias: linhas.map((l) => ({
            data: `${Number(l.ano)}-${pad(Number(l.mes))}-${pad(Number(l.dia))}`,
            consumo: {
              energia: num(l.energia_consumo),
              agua: num(l.agua_consumo),
              gasCozinha: num(l.gas_cozinha_consumo),
              gasAr: num(l.gas_ar_consumo),
            },
          })),
        }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/painel.ts ───────────────────────────────────────────────
__giaHandlers["painel"] = (() => {

  // Painel: o total de cada utilidade e o faturamento de cada mês do período e dos mesmos
  // meses um ano antes, mais a configuração da loja (metas, referências e limites de cor).
  // As contas (razão, média, trimestre, meta, mapa de calor) são da tela (`src/regras.ts`).
  //
  // Fonte: `consumo_resumo_mensal`, recalculado a cada gravação (R5). Mês sem resumo e com
  // lançamentos no diário: soma dos consumos do diário (contrato-dw §10.4). Mês sem nenhum dos
  // dois: consumo `null` (sem dado, não zero — S8). Mês com resumo mas sem nenhum dia no
  // diário também é `null`: o GIA antigo grava o resumo do mês só para guardar o faturamento,
  // com o consumo zerado, e isso viraria um "consumo zero" que a loja não teve. Pelo mesmo
  // motivo, cada utilidade é `null` no mês em que nenhum dia tem consumo dela (a loja só lançou
  // o gás, ou lançou leituras sem a da véspera, que não dão consumo): o resumo guarda 0, e o
  // zero bateria qualquer meta.
  //
  // Faturamento (provisório, até a P5): o guardado em `consumo_resumo_mensal.faturamento`, que
  // o GIA antigo grava a cada lançamento a partir da API do DW. Zero ou vazio → `null`, e a
  // tela avisa que faltou (R24) — nunca mostra zero como se a loja não tivesse vendido.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

  type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
  type PorUtilidade<T = number | null> = Record<Utilidade, T>

  interface Body {
    empresaId: number
    de: string
    ate: string
  }

  interface ResumoMes {
    mes: string
    consumo: PorUtilidade
    /** Dias com consumo lançado no Diário, por utilidade (a média por dia da chave Diário). */
    dias: PorUtilidade<number>
    faturamento: number | null
  }

  interface Configuracoes {
    existe: boolean
    metas: PorUtilidade<number>
    referencias: PorUtilidade<number>
    limites: PorUtilidade<number>
    lancarConsumo: PorUtilidade<boolean>
    multiAgua: boolean
    nomesAgua: string[]
    multiGasCozinha: boolean
    nomesGasCozinha: string[]
    multiEnergia: boolean
    aguaMensal: number
    aguaDiario: number
    gasCozinhaDiario: number
    atualizadoPor: string | null
    atualizadoEm: string | null
  }

  /** Consumo do último dia lançado de uma utilidade no último mês do período. */
  interface DiaConsumo {
    /** `AAAA-MM-DD` */
    data: string
    consumo: number
  }

  interface Resposta {
    meses: ResumoMes[]
    anteriores: ResumoMes[]
    config: Configuracoes
    ultimoDia: PorUtilidade<DiaConsumo | null>
  }

  type Linha = Record<string, unknown>
  type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

  const MODULO = '[acompanhamento-consumo/painel]'
  const TIMEOUT_MS = 25_000

  const pad = (n: number) => String(n).padStart(2, '0')

  function mesAtualSP(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
      .format(new Date())
      .slice(0, 7)
  }

  function mesValido(v: unknown): v is string {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
    return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
  }

  function mesesDoPeriodo(de: string, ate: string): string[] {
    const out: string[] = []
    let [a, m] = de.split('-').map(Number)
    const [a2, m2] = ate.split('-').map(Number)
    while (a < a2 || (a === a2 && m <= m2)) {
      out.push(`${a}-${pad(m)}`)
      m += 1
      if (m > 12) {
        m = 1
        a += 1
      }
    }
    return out
  }

  const umAnoAntes = (mes: string) => `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`

  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  // ── Configuração (cópia em configuracoes.ts e diario.ts) ────────────────────

  const PADRAO_REFERENCIA: PorUtilidade<number> = {
    energia: 1500,
    agua: 25,
    gasCozinha: 115,
    gasAr: 50,
  }
  const NOMES_AGUA = ['Água Bar', 'Água Cozinha', 'Água Banheiros', 'Água Salão', 'Água Externa']
  const NOMES_GAS = ['Gás Cozinha 1', 'Gás Cozinha 2']

  /** Configuração da loja; coluna vazia (ou loja sem linha) fica com o padrão (contrato §14). */
  async function lerConfig(db: Sql, loc: string): Promise<Configuracoes> {
    const [c] = await db<Linha[]>`
      SELECT *, to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
        FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
    const n = (k: string, padrao: number) => num(c?.[k]) ?? padrao
    const b = (k: string) => c?.[k] === true
    const t = (k: string, padrao: string) => String(c?.[k] ?? '').trim() || padrao
    return {
      existe: c !== undefined,
      metas: {
        energia: n('meta_energia', 95),
        agua: n('meta_agua', 95),
        gasCozinha: n('meta_gas_cozinha', 95),
        gasAr: n('meta_gas_ar', 95),
      },
      referencias: {
        energia: n('ref_energia', PADRAO_REFERENCIA.energia),
        agua: n('ref_agua', PADRAO_REFERENCIA.agua),
        gasCozinha: n('ref_gas_cozinha', PADRAO_REFERENCIA.gasCozinha),
        gasAr: n('ref_gas_ar_cond', PADRAO_REFERENCIA.gasAr),
      },
      limites: {
        energia: n('heatmap_energia', 5),
        agua: n('heatmap_agua', 5),
        gasCozinha: n('heatmap_gas_cozinha', 5),
        gasAr: n('heatmap_gas_ar_cond', 5),
      },
      lancarConsumo: {
        energia: b('lancar_consumo_energia'),
        agua: b('lancar_consumo_agua'),
        gasCozinha: b('lancar_consumo_gas_cozinha'),
        gasAr: b('lancar_consumo_gas_ar'),
      },
      multiAgua: b('multi_agua_ativo'),
      nomesAgua: NOMES_AGUA.map((p, i) => t(`agua${i + 1}_nome`, p)),
      multiGasCozinha: b('multi_gas_cozinha_ativo'),
      nomesGasCozinha: NOMES_GAS.map((p, i) => t(`gas_cozinha${i + 1}_nome`, p)),
      multiEnergia: b('multi_energia_ativo'),
      aguaMensal: n('agua_mensal', 25),
      aguaDiario: n('agua_diario', 25),
      gasCozinhaDiario: n('gas_cozinha_diario', 115),
      atualizadoPor: c?.usuario ? String(c.usuario) : null,
      atualizadoEm: c?.alterado_em ? String(c.alterado_em) : null,
    }
  }

  // ── Erros ──────────────────────────────────────────────────────────────────

  async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([consulta(), limite])
    } finally {
      clearTimeout(timer)
    }
  }

  function erroDeBanco(e: unknown): never {
    if (e instanceof HttpError) throw e
    const err = e as { code?: string }
    if (typeof err?.code !== 'string') {
      // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
      // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
      console.error(`${MODULO} falha antes de chegar ao banco:`, e)
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
      )
    }
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    if (err.code === '42P01' || err.code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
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

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('acompanhamento-consumo.ler')
    const { empresaId, de, ate } = ctx.body ?? ({} as Body)
    const { loc } = await lojaDaEmpresa(ctx, empresaId)
    if (!mesValido(de) || !mesValido(ate) || de > ate)
      throw new HttpError(422, 'Período inválido: escolha o mês inicial e o final.')
    if (ate > mesAtualSP()) throw new HttpError(422, 'O período não pode passar do mês atual.')
    const meses = mesesDoPeriodo(de, ate)
    if (meses.length > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')
    const anteriores = meses.map(umAnoAntes)

    try {
      return await comTempoLimite(async () => {
        const db = (await getDbClient()) as unknown as Sql
        const inicio = Number(anteriores[0].slice(0, 4)) * 100 + Number(anteriores[0].slice(5))
        const fim = Number(ate.slice(0, 4)) * 100 + Number(ate.slice(5))
        const anoFim = Number(ate.slice(0, 4))
        const mesFim = Number(ate.slice(5))
        const [config, resumos, doDiario, dias] = await Promise.all([
          lerConfig(db, loc),
          db<Linha[]>`
            SELECT ano, mes, energia, agua, gas_cozinha, gas_ar_cond, faturamento
              FROM acompanhamento_consumos.consumo_resumo_mensal
             WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio} AND ${fim}`,
          db<Linha[]>`
            SELECT ano, mes, SUM(energia_consumo) AS energia, SUM(agua_consumo) AS agua,
                   SUM(gas_cozinha_consumo) AS gas_cozinha, SUM(gas_ar_consumo) AS gas_ar_cond,
                   -- dias com consumo de cada utilidade: leitura sem a da véspera não tem consumo
                   COUNT(energia_consumo) AS dias_energia,
                   COUNT(agua_consumo) AS dias_agua,
                   COUNT(gas_cozinha_consumo) AS dias_gas_cozinha,
                   COUNT(gas_ar_consumo) AS dias_gas_ar_cond
              FROM acompanhamento_consumos.consumo_diario
             WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio} AND ${fim}
             GROUP BY ano, mes`,
          // Último dia com consumo de cada utilidade no último mês do período (o "consumo do
          // dia" dos cartões e do gráfico). Um SELECT por coluna: cada utilidade tem o seu dia.
          db<Linha[]>`
            (SELECT 'energia' AS u, data_registro::text AS data, energia_consumo AS consumo
               FROM acompanhamento_consumos.consumo_diario
              WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
                AND energia_consumo IS NOT NULL
              ORDER BY dia DESC LIMIT 1)
            UNION ALL
            (SELECT 'agua', data_registro::text, agua_consumo
               FROM acompanhamento_consumos.consumo_diario
              WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
                AND agua_consumo IS NOT NULL
              ORDER BY dia DESC LIMIT 1)
            UNION ALL
            (SELECT 'gasCozinha', data_registro::text, gas_cozinha_consumo
               FROM acompanhamento_consumos.consumo_diario
              WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
                AND gas_cozinha_consumo IS NOT NULL
              ORDER BY dia DESC LIMIT 1)
            UNION ALL
            (SELECT 'gasAr', data_registro::text, gas_ar_consumo
               FROM acompanhamento_consumos.consumo_diario
              WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
                AND gas_ar_consumo IS NOT NULL
              ORDER BY dia DESC LIMIT 1)`,
        ])
        const chave = (l: Linha) => `${Number(l.ano)}-${pad(Number(l.mes))}`
        const porMes = new Map(resumos.map((l) => [chave(l), l]))
        const porMesDiario = new Map(doDiario.map((l) => [chave(l), l]))
        const montar = (mes: string): ResumoMes => {
          // Sem nenhum dia lançado no mês, o resumo só guarda o faturamento (consumo zerado).
          const dias = porMesDiario.get(mes)
          const r = dias ? (porMes.get(mes) ?? dias) : undefined
          const fat = num(porMes.get(mes)?.faturamento)
          // Utilidade sem nenhuma leitura no mês: sem dado (`null`), nunca o 0 do resumo.
          const valor = (coluna: string) =>
            r && Number(dias?.[`dias_${coluna}`]) > 0 ? (num(r[coluna]) ?? 0) : null
          const nDias = (coluna: string) => Number(dias?.[`dias_${coluna}`] ?? 0) || 0
          return {
            mes,
            consumo: {
              energia: valor('energia'),
              agua: valor('agua'),
              gasCozinha: valor('gas_cozinha'),
              gasAr: valor('gas_ar_cond'),
            },
            dias: {
              energia: nDias('energia'),
              agua: nDias('agua'),
              gasCozinha: nDias('gas_cozinha'),
              gasAr: nDias('gas_ar_cond'),
            },
            faturamento: fat !== null && fat > 0 ? fat : null,
          }
        }
        const ultimoDia: PorUtilidade<DiaConsumo | null> = {
          energia: null,
          agua: null,
          gasCozinha: null,
          gasAr: null,
        }
        for (const d of dias) {
          const consumo = num(d.consumo)
          if (consumo !== null)
            ultimoDia[d.u as Utilidade] = { data: String(d.data).slice(0, 10), consumo }
        }
        return {
          meses: meses.map(montar),
          anteriores: anteriores.map(montar),
          config,
          ultimoDia,
        }
      })
    } catch (e) {
      erroDeBanco(e)
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

const __MODULE_ID = "acompanhamento-consumo"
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
function __giaCasaRota(
  segmentos: string[],
  alvo: string[]
): Record<string, string> | null {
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

function __giaPublicCtx(
  req: Request,
  params: Record<string, string>,
  rotaComAnexos = false
): PublicServerContext {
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
    redirect: (destino, status) => new Response(null, { status: status ?? 302, headers: { Location: destino } }),
    // Captcha, formulário com arquivo e anexos (alpha.74). Os anexos só existem na
    // rota que declara `anexos: true` — e o portal ainda precisa liberar o módulo.
    ...__giaPublicoExtras(req, __giaIpDoVisitante(req.headers), rotaComAnexos),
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
      return await __giaPublicHandlers[rota.handler]!(__giaPublicCtx(req, params, rota.anexos === true))
    } catch (err) {
      // Recusa do próprio SDK (captcha, arquivo, limite): status e mensagem feitos
      // para um desconhecido ler. É a única coisa que sai da rota com texto.
      if (err instanceof RecusaPublica) {
        return new Response(JSON.stringify({ error: err.message, motivo: err.motivo }), {
          status: err.status,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        })
      }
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
      JSON.stringify(naBorda === status ? { error: message, callId } : { error: message, callId, status }),
      {
        status: naBorda,
        headers: naBorda === status ? comId : { ...comId, 'x-gia-status-original': String(status) },
      }
    )
  }
})
