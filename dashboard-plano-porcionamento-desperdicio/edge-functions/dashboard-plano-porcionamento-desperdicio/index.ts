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
  empresasDoModulo: () => Promise<number[]>
  empresasDaRede: () => Promise<GiaEmpresa[]>
  organizacoesDaRede: () => Promise<string[]>
  requireEmpresas: (empresaIds: number[], opcoes?: OpcoesDeOperacao) => Promise<GiaEmpresa[]>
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
  requireOperacoes: (refs: string[], opcoes?: OpcoesDeOperacao) => Promise<GiaOperacao[]>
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
  // Organizações em que a pessoa tem escopo total DECLARADO (0802). `escopo_todas` é o materializado.
  escopo_total_organizacoes?: string[]
}
async function __giaCacheRow(userId: string): Promise<__GiaCacheRow> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const url =
    `${env('SUPABASE_URL')}/rest/v1/user_permissions_cache?usuario_id=eq.${userId}` +
    `&select=effective_permissions,empresa_ids,escopo_todas`
  const init = { headers: { apikey: key, Authorization: `Bearer ${key}` } }
  // Com a coluna da 0802. Banco anterior a ela responde 400 (coluna inexistente): pede de novo sem a
  // coluna, e o escopo fica como era antes (só `escopo_todas`). Assim uma função empacotada com este
  // runtime não quebra num ambiente que ainda não recebeu a migration.
  let res = await fetch(url + ',escopo_total_organizacoes', init)
  if (res.status === 400) res = await fetch(url, init)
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
// Pedidos em andamento, pela mesma chave do cache: chamadas paralelas da mesma credencial (o Dashboard
// Simphony pede de 5 a 6 por tela) viram um pedido só ao BFF.
const __giaCredEmAndamento = new Map<string, Promise<GiaCredencial>>()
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
  const emAndamento = __giaCredEmAndamento.get(chave)
  if (emAndamento) return emAndamento
  const pedido = __giaPedirCredencial()
  __giaCredEmAndamento.set(chave, pedido)
  try {
    return await pedido
  } finally {
    __giaCredEmAndamento.delete(chave)
  }

  async function __giaPedirCredencial(): Promise<GiaCredencial> {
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
  // Com empresa, a chave leva o JWT de quem pediu: o mapa cresce a cada sessão. Poda os vencidos.
  if (__giaCredCache.size > 500) {
    const agora = Date.now()
    for (const [k, v] of __giaCredCache) if (v.expiraEm <= agora) __giaCredCache.delete(k)
  }
  __giaCredCache.set(chave, { valor, expiraEm })
  return valor
  }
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
/** O escopo total declarado cobre todas as organizações do módulo? (mesma regra do SDK, F1.4) */
function __giaEscopoTotalCobre(totalOrgs: string[], orgsDoModulo: string[]): boolean {
  if (orgsDoModulo.length === 0) return false
  const total = new Set(totalOrgs.map((o) => String(o).toUpperCase()))
  return orgsDoModulo.every((o) => total.has(String(o).toUpperCase()))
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
  // Multi-organização (E7d): uma consulta por requisição, só quando alguém pede empresa ou loja.
  let orgsDoModulo: Promise<string[]> | null = null
  const organizacoesDoModulo = () => (orgsDoModulo ??= __giaOrganizacoesDoModulo())
  // `all` = escopo total em TODAS as organizações liberadas para o módulo (correções antes do cadastro
  // do Cajú, F1.5). O `escopo_todas` do cache é materializado (0790): quem tem escopo total só no Coco
  // Bambu, com empresa de outra organização cadastrada, recebe a lista das empresas do Coco Bambu. A
  // lista segue valendo; o `all` volta a ser o escopo total no Coco Bambu nos módulos só dele, que é o
  // que os handlers usam como porta ("todas as lojas"). Com escopo materializado, as organizações do
  // módulo já são lidas por requisição (a mesma consulta da trava).
  let escopoP: Promise<EmpresaScope> | null = null
  const empresaScope = () =>
    (escopoP ??= cache().then(async (r) => {
      const empresaIds = r.empresa_ids ?? []
      if (r.escopo_todas) return { all: true, empresaIds }
      const total = r.escopo_total_organizacoes ?? []
      if (total.length === 0) return { all: false, empresaIds }
      return { all: __giaEscopoTotalCobre(total, await organizacoesDoModulo()), empresaIds }
    }))
  // Empresas das organizações liberadas para o módulo: uma consulta por requisição. O requireEmpresa é
  // chamado por loja, às vezes em paralelo (o Dashboard do Plano de Adega confere ~100 de uma vez).
  let empresasLiberadasP: Promise<Set<number>> | null = null
  const empresasLiberadas = () =>
    (empresasLiberadasP ??= organizacoesDoModulo().then((o) => __giaEmpresasDasOrganizacoes(o)))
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
  // ── A REDE que a chave `<módulo>.ler-rede` da pessoa alcança (alpha.78) ─────────────────────
  // Organizações = as liberadas ao módulo ∩ as que a chave alcança: a geral, todas; `-gcb`/`-cjl`,
  // só a dela. Sem a chave, nenhuma. É o recorte certo para o caminho de leitura da rede — o
  // `empresasDoModulo()` ignora a chave, e quem tem só a rede do Coco Bambu veria o Cajú por ele.
  let orgsDaRedeP: Promise<string[]> | null = null
  const organizacoesDaRede = () =>
    (orgsDaRedeP ??= (async () => {
      const perms = (await cache()).effective_permissions ?? []
      const chave = `${__MODULE_ID}.ler-rede`
      if (!__giaTemPermissao(perms, chave)) return []
      const doModulo = await organizacoesDoModulo()
      const variantes = __giaOrganizacoesDasVariantes(perms, chave)
      return variantes === null ? doModulo : doModulo.filter((o) => variantes.includes(o))
    })())
  let empsDaRede: Promise<GiaEmpresa[]> | null = null
  const empresasDaRede = () =>
    (empsDaRede ??= organizacoesDaRede().then((o) =>
      o.length === 0 ? [] : __giaEmpresas({ all: true, empresaIds: [] }, o)
    ))
  let opsDaRede: Promise<GiaOperacao[]> | null = null
  const operacoesDaRede = () =>
    (opsDaRede ??= organizacoesDaRede().then((o) =>
      o.length === 0 ? [] : __giaOperacoes({ all: true, empresaIds: [] }, o)
    ))
  // Teto de uma conferência em lote: a rede inteira cabe com folga; mais que isso é pedido abusivo.
  const __GIA_LOTE_MAX = 2000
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
    // Ids das empresas (e propriedades) das organizações liberadas a este módulo, SEM olhar o escopo da
    // pessoa (multi-organização; correções antes do cadastro do Cajú, F2.4). Para recortar pela rede do
    // módulo o que vem de fora do escopo: a visão da rede (`ler-rede`) e cópias externas do cadastro.
    // Mesma consulta da trava do `requireEmpresa`, uma vez por requisição.
    empresasDoModulo: async () => [...(await empresasLiberadas())],
    empresasDaRede,
    organizacoesDaRede,
    // Confere uma LISTA de empresas numa ida só (alpha.78): 403 se alguma estiver fora. No modo de
    // leitura, vale o escopo da pessoa ou a rede que a chave `<módulo>.ler-rede` alcança.
    requireEmpresas: async (empresaIds: number[], opcoes?: OpcoesDeOperacao) => {
      const ids = [...new Set((Array.isArray(empresaIds) ? empresaIds : []).map(Number))]
      if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
        throw new HttpError(400, 'empresa inválida na lista')
      }
      if (ids.length > __GIA_LOTE_MAX) throw new HttpError(400, 'empresas demais na lista')
      const doEscopo = new Map((await empresas()).map((e) => [e.id, e]))
      const faltam = ids.filter((id) => !doEscopo.has(id))
      const daRede =
        faltam.length > 0 &&
        opcoes?.modo === 'leitura' &&
        (await hasPermission(`${__MODULE_ID}.ler-rede`))
          ? new Map((await empresasDaRede()).map((e) => [e.id, e]))
          : new Map<number, GiaEmpresa>()
      return ids.map((id) => {
        const e = doEscopo.get(id) ?? daRede.get(id)
        if (!e) throw new HttpError(403, 'empresa fora do seu escopo de acesso')
        return e
      })
    },
    requireEmpresa: async (empresaId: number) => {
      const s = await empresaScope()
      if (!s.all && !s.empresaIds.includes(empresaId)) {
        throw new HttpError(403, 'empresa fora do seu escopo de acesso')
      }
      // Multi-organização (E7d): empresa de organização não liberada para este módulo responde igual
      // a empresa fora do escopo — quem sonda não descobre que ela existe.
      const liberadas = await empresasLiberadas()
      if (!liberadas.has(Number(empresaId))) {
        throw new HttpError(403, 'empresa fora do seu escopo de acesso')
      }
    },
    operacoes,
    // Confere uma LISTA de lojas numa ida só (alpha.78): 403 se alguma estiver fora. Mesma regra do
    // requireOperacao, com uma consulta para a lista inteira em vez de uma por loja.
    requireOperacoes: async (refs: string[], opcoes?: OpcoesDeOperacao) => {
      const lista = [...new Set((Array.isArray(refs) ? refs : []).map(__giaNormRef))]
      if (lista.some((r) => !r)) throw new HttpError(400, 'loja não informada')
      if (lista.length > __GIA_LOTE_MAX) throw new HttpError(400, 'lojas demais na lista')
      const doEscopo = new Map((await operacoes()).map((o) => [__giaNormRef(o.ref), o]))
      const faltam = lista.filter((r) => !doEscopo.has(r))
      const daRede =
        faltam.length > 0 &&
        opcoes?.modo === 'leitura' &&
        (await hasPermission(`${__MODULE_ID}.ler-rede`))
          ? new Map((await operacoesDaRede()).map((o) => [__giaNormRef(o.ref), o]))
          : new Map<string, GiaOperacao>()
      return lista.map((r) => {
        const o = doEscopo.get(r) ?? daRede.get(r)
        if (!o) throw new HttpError(403, `loja "${r}" fora do seu escopo de acesso`)
        return o
      })
    },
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
        // Multi-organização (E5): a rede é a das organizações que a chave alcança (`.ler-rede-gcb`
        // = só o Coco Bambu), dentro das liberadas ao módulo. Loja do PRÓPRIO escopo continua
        // valendo mesmo fora dessa rede — o modo de leitura amplia, nunca restringe.
        const achada =
          (await operacoesDaRede()).find((o) => __giaNormRef(o.ref) === alvo) ??
          (await operacoes()).find((o) => __giaNormRef(o.ref) === alvo)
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

// ─── src/server/comparativos.ts ─────────────────────────────────────────
__giaHandlers["comparativos"] = (() => {

  // A aba COMPARATIVOS (conceito §12, proposta A escolhida pelo usuário em 14/12/2026): as lojas
  // escolhidas lado a lado, item a item. Devolve uma linha por LOJA e ITEM no período; a tela
  // monta a árvore (total → conta → item), as colunas (loja, região, estado), a referência
  // (média, melhor, pior) e o Δ (`src/comparativos.ts`).
  //
  //   - porcionamento: as somas de Kg e o preço de compra de cada loja × item (R1, R3);
  //   - desperdício: o valor (quantidade × custo do cadastro, R6) de cada loja × item e os MESES
  //     COM PERDA — da loja × item, da loja × conta e da loja. O R$ por mês divide pelos meses da
  //     loja, e o Melhor só aceita a loja que lançou perda no item (ou na conta) em ao menos metade
  //     dos meses dela (decisão de 14/12/2026). Os três níveis vêm de uma consulta só
  //     (`grouping sets`): `count(distinct mês)` não se soma de um nível para o outro.
  //
  // Mesma fonte e mesmas regras dos outros handlers (versão final de cada plano, loja pela
  // operação do `loc_ref`, CB e VST somados).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
  // `operacoesDasLojas`, `chaveDoMes` e `periodoDoCorpo` são os mesmos dos outros
  // handlers.

  type Plano = 'porcionamento' | 'desperdicio'

  interface Body {
    plano: Plano
    /** Meses `AAAA-MM`, as duas pontas incluídas. */
    periodo: { de: string; ate: string }
    /** As lojas, pelo id da Empresa no portal. */
    lojas: number[]
  }

  interface SomasP {
    liberado: number
    global: number
    real: number
    nobre: number
    secundario: number
    subproduto: number
    compraVezesLiberado: number
    liberadoComPreco: number
  }

  interface ItemDesperdicio {
    loja: number
    conta: string
    item: string
    medida: string
    quantidade: number
    valor: number
    /** Meses com perda lançada no item. */
    meses: number
  }

  interface Resposta {
    plano: Plano
    /** AAAAMM. */
    periodo: { de: number; ate: number }
    porcionamento?: Array<{ loja: number; conta: string; item: string } & SomasP>
    desperdicio?: {
      itens: ItemDesperdicio[]
      /** Meses com perda em algum item da conta. */
      contas: Array<{ loja: number; conta: string; meses: number }>
      /** Meses com perda em algum item. */
      lojas: Array<{ loja: number; meses: number }>
    }
  }

  const MODULO = 'dashboard-plano-porcionamento-desperdicio'
  /** Mais lojas que isso num pedido é erro de quem chamou (a rede tem ~90). */
  const MAX_LOJAS = 300

  /** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
  const TIMEOUT_MS = 30_000

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[${MODULO}] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  /** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
  const chaveDaRef = (ref: unknown): string =>
    String(ref ?? '')
      .trim()
      .toLowerCase()

  /**
   * As operações do acesso da pessoa nas lojas pedidas (`ctx.operacoes()`, também no escopo total:
   * conventions §16). A loja é a Empresa, e o plano do DW casa pela OPERAÇÃO: o `loc_ref` inteiro tem
   * de ser o `operacao_ref`, nunca só o número, que se repete entre as redes do portal (`01 cb` e
   * `01 cj loja`). As duas listas andam juntas: `refs[i]` é uma operação da loja `empresas[i]`, e as
   * consultas leem a loja por esse par. Loja sem operação no acesso: 403, a mesma resposta para a que
   * não existe.
   */
  async function operacoesDasLojas(
    ctx: {
      operacoes: () => Promise<Array<{ ref: string; empresaId: number }>>
      requireOperacoes: (refs: string[]) => Promise<Array<{ ref: string; empresaId: number }>>
    },
    lojas: number[]
  ): Promise<{ refs: string[]; empresas: number[] }> {
    const pedidas = new Set(lojas)
    const doAcesso = (await ctx.operacoes()).filter(
      (o) => pedidas.has(o.empresaId) && chaveDaRef(o.ref) !== ''
    )
    const comAcesso = new Set(doAcesso.map((o) => o.empresaId))
    if (lojas.some((id) => !comAcesso.has(id)))
      throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
    // Cada loja do pedido passa pela conferência do SDK (alpha.78), sem o modo de leitura da rede.
    const conferidas = await ctx.requireOperacoes(doAcesso.map((o) => o.ref))
    const empresaDaRef = new Map(conferidas.map((o) => [chaveDaRef(o.ref), o.empresaId]))
    return { refs: [...empresaDaRef.keys()], empresas: [...empresaDaRef.values()] }
  }

  /** `numeric` vem do driver como texto. */
  const num = (v: unknown): number => {
    const n = Number(v ?? 0)
    return Number.isFinite(n) ? n : 0
  }

  /** `AAAA-MM` → AAAAMM (`2026-03` → 202603), a chave do mês nas contas; `null` se inválido. */
  function chaveDoMes(v: unknown): number | null {
    const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? ''))
    if (!m) return null
    const ano = Number(m[1])
    const mes = Number(m[2])
    return ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12 ? ano * 100 + mes : null
  }

  /** O período do corpo (um mês, ou de um mês até outro), validado — 422 se vier errado. */
  function periodoDoCorpo(p: unknown): { de: number; ate: number } {
    const corpo = (p ?? {}) as { de?: unknown; ate?: unknown }
    const de = chaveDoMes(corpo.de)
    const ate = chaveDoMes(corpo.ate ?? corpo.de)
    if (de === null || ate === null)
      throw new HttpError(422, 'Escolha o período (mês inicial e final).')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do final.')
    return { de, ate }
  }

  const SOMAS_P = (l: Record<string, unknown>): SomasP => ({
    liberado: num(l.liberado),
    global: num(l.global),
    real: num(l.real),
    nobre: num(l.nobre),
    secundario: num(l.secundario),
    subproduto: num(l.subproduto),
    compraVezesLiberado: num(l.compra_vezes_liberado),
    liberadoComPreco: num(l.liberado_com_preco),
  })

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission(`${MODULO}.ler`)
    const body = ctx.body ?? ({} as Body)
    if (body.plano !== 'porcionamento' && body.plano !== 'desperdicio')
      throw new HttpError(422, 'Plano inválido.')
    const periodo = periodoDoCorpo(body.periodo)
    const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
    if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
      throw new HttpError(422, 'Escolha ao menos uma loja.')
    if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

    // O ONDE: só as lojas do acesso — 403.
    const { refs, empresas } = await operacoesDasLojas(ctx, lojas)

    // O `sql` do SDK executa cada template na hora: as consultas vão por extenso.
    if (body.plano === 'porcionamento') {
      const linhas = await consultar(
        'comparativos do porcionamento (loja × item)',
        () => sql<Array<Record<string, unknown>>>`
          select op.loja,
            coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
            r.indice_formatado || ' ' || trim(i.descricao) as item,
            sum(coalesce(r.qtd_liberada, 0)) as liberado,
            sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
            sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
            sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
            sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
            sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
            sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0) as compra_vezes_liberado,
            sum(r.qtd_liberada) filter (where r.preco_compra > 0) as liberado_com_preco
          from plano_porcionamento.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          join plano_porcionamento.resumo r on r.plano_id = p.plano_id
          join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
          left join plano_porcionamento.indices g
            on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
          where p.is_last and p.deletado_em is null
            and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          group by 1, 2, 3
          having sum(coalesce(r.qtd_liberada, 0)) > 0
        `
      )
      return {
        plano: body.plano,
        periodo,
        porcionamento: linhas.map((l) => ({
          loja: num(l.loja),
          conta: String(l.conta),
          item: String(l.item).trim(),
          ...SOMAS_P(l),
        })),
      }
    }

    // Desperdício: só as linhas com perda (quantidade > 0). `nivel` (o `grouping`): 0 = item, 3 = conta, 7 = loja.
    const linhas = await consultar(
      'comparativos do desperdício (loja × item)',
      () => sql<Array<Record<string, unknown>>>`
        select b.loja, b.conta, b.item, b.medida,
          grouping(b.conta, b.item, b.medida) as nivel,
          sum(b.quantidade) as quantidade, sum(b.valor) as valor, count(distinct b.mes) as meses
        from (
          select op.loja,
            coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
            r.indice_formatado || ' ' || trim(i.descricao) as item,
            coalesce(i.medida, '') as medida,
            p.ano * 100 + p.mes as mes,
            r.qtd_desperdicada as quantidade,
            r.qtd_desperdicada * coalesce(i.custo, 0) as valor
          from plano_desperdicio.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          join plano_desperdicio.resumo r on r.plano_id = p.plano_id
          join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
          left join plano_desperdicio.indices g
            on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
          where p.is_last and p.deletado_em is null
            and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
            and r.qtd_desperdicada > 0
        ) b
        group by grouping sets ((b.loja, b.conta, b.item, b.medida), (b.loja, b.conta), (b.loja))
      `
    )
    const itens: ItemDesperdicio[] = []
    const contas: Array<{ loja: number; conta: string; meses: number }> = []
    const porLoja: Array<{ loja: number; meses: number }> = []
    for (const l of linhas) {
      const nivel = num(l.nivel)
      if (nivel === 0)
        itens.push({
          loja: num(l.loja),
          conta: String(l.conta),
          item: String(l.item).trim(),
          medida: String(l.medida ?? ''),
          quantidade: num(l.quantidade),
          valor: num(l.valor),
          meses: num(l.meses),
        })
      else if (nivel === 3)
        contas.push({ loja: num(l.loja), conta: String(l.conta), meses: num(l.meses) })
      else porLoja.push({ loja: num(l.loja), meses: num(l.meses) })
    }
    return { plano: body.plano, periodo, desperdicio: { itens, contas, lojas: porLoja } }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/desperdicio.ts ──────────────────────────────────────────
__giaHandlers["desperdicio"] = (() => {

  // O plano de desperdícios das lojas escolhidas, na forma de uma das 4 visões do Superset
  // (conceito §3):
  //   - consolidado: uma linha por item no período, com a menor perda, a perda média e a maior perda
  //     entre as lojas, e a loja de cada uma (R8);
  //   - individual:  uma linha por item e mês do período (AAAAMM);
  //   - lojas:       uma linha por item e loja no período (Comparativo › Lojas);
  //   - anos:        uma linha por item e ano, em TODOS os anos, nos mesmos meses do período
  //                  (Comparativo › Anos, R10).
  //
  // Fonte: o schema `plano_desperdicio` do DW (pedido do usuário em 14/12/2026, no lugar do
  // `planos_superset.fato_desperdicio_mat`): `planos` (um plano por operação e mês; vale a versão
  // `is_last`, não excluída), `resumo` (`qtd_desperdicada` por plano e item) e `indices` (nome,
  // conta, MEDIDA — KG, L, UNIDADE, FATIA… —, CATEGORIA em `classificacao` — DESPERDÍCIO, INSUMO,
  // ITEM DE PRODUÇÃO, SOBREMESA — e o CUSTO de uma unidade). A loja é a EMPRESA da
  // operação cujo código é o `loc_ref` do plano: CB e Vasto da mesma loja somam juntas.
  //   - CUSTO do CADASTRO (`indices.custo`), decisão do usuário em 14/12/2026: o custo lançado
  //     em cada plano (`resumo.custo`) vem zerado em quase todo 2025 e, em 2026, tem valores fora
  //     da realidade (ex.: R$ 8.874,82 o Kg de pescada).
  //   - Valor desperdiçado = quantidade × custo, em TODAS as categorias (R6). O Superset só
  //     contava a categoria DESPERDÍCIO.
  //   - Quantidade só se soma no item (a medida é dele); a conta e o total levam só o valor (R7).
  //   - Menor, média e maior perda: o valor desperdiçado de cada loja no item, no período e nas
  //     lojas da consulta, só entre as lojas que perderam algo (como no Superset) — R8. O Superset
  //     calculava sobre a tabela inteira, de todos os anos.
  //   - Sem o filtro de atributo "Aproveitamento Real (%)" do painel do Superset, que esvaziava
  //     estas abas (R5).
  // Itens sem nada jogado fora no período ficam de fora.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
  // `operacoesDasLojas` é o mesmo dos outros handlers.

  type Visao = 'consolidado' | 'individual' | 'lojas' | 'anos'

  interface Body {
    /** Meses `AAAA-MM`, as duas pontas incluídas. Na visão `anos`, valem os MESMOS meses do ano
     *  em todos os anos (pedido do usuário em 11/12/2026). */
    periodo: { de: string; ate: string }
    /** As lojas, pelo id da Empresa no portal. */
    lojas: number[]
    visao: Visao
  }

  interface Perdas {
    /** Menor valor desperdiçado de uma loja no item (R$), só entre as que perderam. */
    menor: number
    lojaMenor: number
    /** Média entre as lojas que perderam. */
    media: number
    maior: number
    lojaMaior: number
    /** Quantas lojas perderam algo no item. */
    lojas: number
  }

  interface Linha {
    conta: string
    item: string
    categoria: string
    medida: string
    /** Quantidade desperdiçada, na medida do item. */
    quantidade: number
    /** Valor desperdiçado (R$) = quantidade × custo. */
    valor: number
    loja?: number
    mes?: number
    ano?: number
    perdas?: Perdas
  }

  interface Resposta {
    /** O período da consulta, `AAAA-MM`. */
    periodo: { de: string; ate: string }
    visao: Visao
    linhas: Linha[]
  }

  const MODULO = 'dashboard-plano-porcionamento-desperdicio'
  const VISOES: readonly Visao[] = ['consolidado', 'individual', 'lojas', 'anos']
  /** Mais lojas que isso num pedido é erro de quem chamou (a rede tem ~90). */
  const MAX_LOJAS = 300

  /** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
  const TIMEOUT_MS = 30_000

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[${MODULO}] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  /** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
  const chaveDaRef = (ref: unknown): string =>
    String(ref ?? '')
      .trim()
      .toLowerCase()

  /**
   * As operações do acesso da pessoa nas lojas pedidas (`ctx.operacoes()`, também no escopo total:
   * conventions §16). A loja é a Empresa, e o plano do DW casa pela OPERAÇÃO: o `loc_ref` inteiro tem
   * de ser o `operacao_ref`, nunca só o número, que se repete entre as redes do portal (`01 cb` e
   * `01 cj loja`). As duas listas andam juntas: `refs[i]` é uma operação da loja `empresas[i]`, e as
   * consultas leem a loja por esse par. Loja sem operação no acesso: 403, a mesma resposta para a que
   * não existe.
   */
  async function operacoesDasLojas(
    ctx: {
      operacoes: () => Promise<Array<{ ref: string; empresaId: number }>>
      requireOperacoes: (refs: string[]) => Promise<Array<{ ref: string; empresaId: number }>>
    },
    lojas: number[]
  ): Promise<{ refs: string[]; empresas: number[] }> {
    const pedidas = new Set(lojas)
    const doAcesso = (await ctx.operacoes()).filter(
      (o) => pedidas.has(o.empresaId) && chaveDaRef(o.ref) !== ''
    )
    const comAcesso = new Set(doAcesso.map((o) => o.empresaId))
    if (lojas.some((id) => !comAcesso.has(id)))
      throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
    // Cada loja do pedido passa pela conferência do SDK (alpha.78), sem o modo de leitura da rede.
    const conferidas = await ctx.requireOperacoes(doAcesso.map((o) => o.ref))
    const empresaDaRef = new Map(conferidas.map((o) => [chaveDaRef(o.ref), o.empresaId]))
    return { refs: [...empresaDaRef.keys()], empresas: [...empresaDaRef.values()] }
  }

  /** `numeric` vem do driver como texto. */
  const num = (v: unknown): number => {
    const n = Number(v ?? 0)
    return Number.isFinite(n) ? n : 0
  }

  /** `AAAA-MM` → AAAAMM (`2026-03` → 202603), a chave do mês nas contas; `null` se inválido. */
  function chaveDoMes(v: unknown): number | null {
    const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? ''))
    if (!m) return null
    const ano = Number(m[1])
    const mes = Number(m[2])
    return ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12 ? ano * 100 + mes : null
  }

  /** O período do corpo (um mês, ou de um mês até outro), validado — 422 se vier errado. */
  function periodoDoCorpo(p: unknown): { de: number; ate: number } {
    const corpo = (p ?? {}) as { de?: unknown; ate?: unknown }
    const de = chaveDoMes(corpo.de)
    const ate = chaveDoMes(corpo.ate ?? corpo.de)
    if (de === null || ate === null)
      throw new HttpError(422, 'Escolha o período (mês inicial e final).')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do final.')
    return { de, ate }
  }

  /** AAAAMM → `AAAA-MM`. */
  const textoDoMes = (chave: number) =>
    `${Math.floor(chave / 100)}-${String(chave % 100).padStart(2, '0')}`

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission(`${MODULO}.ler`)
    const body = ctx.body ?? ({} as Body)
    const periodo = periodoDoCorpo(body.periodo)
    if (!VISOES.includes(body.visao)) throw new HttpError(422, 'Visão inválida.')
    const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
    if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
      throw new HttpError(422, 'Escolha ao menos uma loja.')
    if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

    // O ONDE: só as lojas do acesso — 403.
    const { refs, empresas } = await operacoesDasLojas(ctx, lojas)

    const visao = body.visao
    const todosOsAnos = visao === 'anos'
    // Comparativo Anos: os meses do ano que o período cobre (jan–mar/2026 → jan, fev e mar de
    // cada ano). Período de 12 meses ou mais cobre o ano todo.
    const mesesDoAno: number[] = []
    for (let k = periodo.de; k <= periodo.ate && mesesDoAno.length < 12;) {
      if (!mesesDoAno.includes(k % 100)) mesesDoAno.push(k % 100)
      k = k % 100 === 12 ? k + 89 : k + 1
    }

    const linhas = await consultar(
      `desperdício (${visao})`,
      () => sql<Array<Record<string, unknown>>>`
        with base as (
          select
            op.loja, op.ref,
            p.ano, p.ano * 100 + p.mes as mes,
            coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
            r.indice_formatado || ' ' || trim(i.descricao) as item,
            i.classificacao as categoria, i.medida,
            coalesce(r.qtd_desperdicada, 0) as quantidade,
            coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0) as valor
          from plano_desperdicio.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          join plano_desperdicio.resumo r on r.plano_id = p.plano_id
          join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
          left join plano_desperdicio.indices g
            on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
          where p.is_last and p.deletado_em is null
            and (
              (${todosOsAnos} and p.mes = any(${mesesDoAno}))
              or (not ${todosOsAnos} and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate})
            )
        ),
        por_loja as (
          -- codigo: desempata a loja de menor e de maior perda (o id da Empresa não diz nada).
          select item, loja, min(ref) as codigo, sum(valor) as valor
          from base
          where ${visao === 'consolidado'}
          group by item, loja
          having sum(valor) > 0
        ),
        perdas as (
          select
            item,
            min(valor) as menor,
            (array_agg(loja order by valor asc, codigo))[1] as loja_menor,
            avg(valor) as media,
            max(valor) as maior,
            (array_agg(loja order by valor desc, codigo))[1] as loja_maior,
            count(*) as lojas
          from por_loja
          group by item
        )
        select
          case when ${visao === 'lojas'} then b.loja end as loja,
          case when ${visao === 'individual'} then b.mes end as mes,
          case when ${visao === 'anos'} then b.ano end as ano,
          b.conta, b.item, b.categoria, b.medida,
          sum(b.quantidade) as quantidade,
          sum(b.valor) as valor,
          max(p.menor) as menor, max(p.loja_menor) as loja_menor, max(p.media) as media,
          max(p.maior) as maior, max(p.loja_maior) as loja_maior, max(p.lojas) as n_lojas
        from base b
        left join perdas p on p.item = b.item
        group by 1, 2, 3, 4, 5, 6, 7
        having sum(b.quantidade) > 0 or sum(b.valor) > 0
        order by 4, 5, 1, 2, 3
      `
    )

    return {
      periodo: { de: textoDoMes(periodo.de), ate: textoDoMes(periodo.ate) },
      visao,
      linhas: linhas.map((l) => ({
        conta: String(l.conta),
        item: String(l.item),
        categoria: String(l.categoria ?? ''),
        medida: String(l.medida ?? ''),
        quantidade: num(l.quantidade),
        valor: num(l.valor),
        ...(visao === 'lojas' ? { loja: num(l.loja) } : {}),
        ...(visao === 'individual' ? { mes: num(l.mes) } : {}),
        ...(visao === 'anos' ? { ano: num(l.ano) } : {}),
        ...(visao === 'consolidado' && l.n_lojas != null
          ? {
              perdas: {
                menor: num(l.menor),
                lojaMenor: num(l.loja_menor),
                media: num(l.media),
                maior: num(l.maior),
                lojaMaior: num(l.loja_maior),
                lojas: num(l.n_lojas),
              },
            }
          : {}),
      })),
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/lojas.ts ────────────────────────────────────────────────
__giaHandlers["lojas"] = (() => {

  // As lojas da barra de filtros e os meses com dado de cada plano.
  //
  // Fonte: os schemas `plano_porcionamento` e `plano_desperdicio` do DW (pedido do usuário em
  // 14/12/2026, no lugar das tabelas do `planos_superset`). Os planos (`planos`, versão `is_last`
  // não excluída) trazem só o código da operação (`loc_ref`: `01 cb`, `17 vst`, `49 conc`).
  //
  // O plano casa com o portal pela OPERAÇÃO: o `loc_ref` inteiro tem de ser o `operacao_ref` de uma
  // operação do cadastro. Nunca só pelo número (devolutivas do time do Portal GIA, 18/12/2026): ele
  // se repete entre as redes, e a `01 cj loja` somaria na loja 01 do Coco Bambu. A LOJA DA TELA é a
  // EMPRESA dessa operação, e a chave dela em todo o módulo é o id da Empresa: é o que junta o CB e o
  // Vasto da mesma loja (`17 cb` e `17 vst`) sem juntar lojas de redes diferentes.
  //
  // Quem vê quais lojas: as operações do acesso da pessoa (`ctx.operacoes()`). Vale também no escopo
  // total, em que a lista já é a das lojas do módulo. Não há visão da rede para quem não tem o acesso:
  // saiu na 0.1.1, a pedido do time do Portal GIA, até o novo padrão das chaves de rede.
  //
  // Nome, região (`regiaoCb`: NCO, NE, SPC, SPISE, SUL) e estado (`endereco.uf`) vêm da Empresa da
  // operação (`ctx.empresas()`).
  //
  // Os meses com dado vão até o mês atual: há planos criados para meses futuros.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar` e
  // `chaveDaRef` são os mesmos dos outros handlers.

  interface Meses {
    de: string
    ate: string
  }

  interface LojaDoPlano {
    /** O id da Empresa no portal. É a chave da loja em todo o módulo. */
    id: number
    nome: string
    /** Regional da rede (`regiaoCb` do cadastro de Empresas); vazio = não informada. */
    regiao: string
    /** Sigla do estado (`endereco.uf` do cadastro); vazio = não informado. */
    uf: string
    /** Em quais planos a loja tem dado. */
    porcionamento: boolean
    desperdicio: boolean
    /** A loja de teste da tecnologia (operações `999 …`), fora do "Selecionar todas". */
    teste: boolean
  }

  interface Resposta {
    lojas: LojaDoPlano[]
    /** O primeiro e o último mês (`AAAA-MM`) com dado em cada plano; `null` sem dado. */
    meses: { porcionamento: Meses | null; desperdicio: Meses | null }
  }

  const MODULO = 'dashboard-plano-porcionamento-desperdicio'

  /** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
  const TIMEOUT_MS = 30_000

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[${MODULO}] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  /** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
  const chaveDaRef = (ref: unknown): string =>
    String(ref ?? '')
      .trim()
      .toLowerCase()

  const __giaHandler = defineHandler<Record<string, never>, Resposta>(async (ctx) => {
    await ctx.requirePermission(`${MODULO}.ler`)

    const lojasDw = await consultar(
      'lojas do DW',
      () => sql<Array<{ ref: string; plano: 'p' | 'd' }>>`
        select distinct lower(trim(loc_ref)) as ref, 'p' as plano
          from plano_porcionamento.planos where is_last and deletado_em is null
        union all
        select distinct lower(trim(loc_ref)), 'd'
          from plano_desperdicio.planos where is_last and deletado_em is null
      `
    )

    // Só as lojas do acesso, também no escopo total (conventions §16).
    const operacoes = new Map((await ctx.operacoes()).map((o) => [chaveDaRef(o.ref), o]))
    operacoes.delete('') // operação sem código não casa com plano sem loja
    const empresas = new Map((await ctx.empresas()).map((e) => [e.id, e]))
    const porEmpresa = new Map<number, LojaDoPlano>()
    for (const l of lojasDw) {
      const op = operacoes.get(l.ref)
      if (!op) continue
      const empresa = empresas.get(op.empresaId)
      const loja = porEmpresa.get(op.empresaId) ?? {
        id: op.empresaId,
        nome: (empresa?.nome ?? op.nome).trim(),
        regiao: (empresa?.regiaoCb ?? '').trim().toUpperCase(),
        uf: (empresa?.endereco?.uf ?? '').trim().toUpperCase(),
        porcionamento: false,
        desperdicio: false,
        teste: false,
      }
      if (l.plano === 'p') loja.porcionamento = true
      else loja.desperdicio = true
      if (/^999\b/.test(l.ref)) loja.teste = true
      porEmpresa.set(op.empresaId, loja)
    }
    // Pelo nome do cadastro (`01.CB …`, `02.CB …`): é a ordem das lojas em todas as telas.
    const lojas = [...porEmpresa.values()].sort((a, b) =>
      a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })
    )

    // Os meses com dado das lojas que a pessoa vê.
    const refs = [...new Set(lojasDw.map((l) => l.ref))].filter((ref) => operacoes.has(ref))
    const mesesDw = await consultar(
      'meses do DW',
      () => sql<Array<{ de: number; ate: number; plano: 'p' | 'd' }>>`
        with agora as (
          select to_char(now() at time zone 'America/Sao_Paulo', 'YYYYMM')::int as mes
        )
        select min(p.ano * 100 + p.mes) as de, max(p.ano * 100 + p.mes) as ate, 'p' as plano
          from plano_porcionamento.planos p, agora
          where p.is_last and p.deletado_em is null and p.ano * 100 + p.mes <= agora.mes
            and lower(trim(p.loc_ref)) = any(${refs})
            and exists (select 1 from plano_porcionamento.resumo r
                        where r.plano_id = p.plano_id and r.qtd_liberada > 0)
        union all
        select min(p.ano * 100 + p.mes), max(p.ano * 100 + p.mes), 'd'
          from plano_desperdicio.planos p, agora
          where p.is_last and p.deletado_em is null and p.ano * 100 + p.mes <= agora.mes
            and lower(trim(p.loc_ref)) = any(${refs})
            and exists (select 1 from plano_desperdicio.resumo r
                        where r.plano_id = p.plano_id and r.qtd_desperdicada > 0)
      `
    )

    const texto = (k: number) => `${Math.floor(k / 100)}-${String(k % 100).padStart(2, '0')}`
    const meses = (plano: 'p' | 'd'): Meses | null => {
      const m = mesesDw.find((x) => x.plano === plano)
      return m && m.de != null && m.ate != null
        ? { de: texto(Number(m.de)), ate: texto(Number(m.ate)) }
        : null
    }

    return {
      lojas,
      meses: { porcionamento: meses('p'), desperdicio: meses('d') },
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/porcionamento.ts ────────────────────────────────────────
__giaHandlers["porcionamento"] = (() => {

  // O plano de porcionamento das lojas escolhidas num PERÍODO (um mês, ou de um mês até outro —
  // pedido do usuário em 11/12/2026, no lugar do ano), na forma de uma das 4 visões do Superset
  // (conceito §3):
  //   - consolidado: uma linha por item, somando o período e as lojas;
  //   - individual:  uma linha por item e mês (o mês vem como AAAAMM: o período pode cruzar o ano);
  //   - comparativo: uma linha por item e loja;
  //   - base:        uma linha por loja, mês e item com liberado ou aproveitamento (o BD).
  //
  // Fonte: o schema `plano_porcionamento` do DW (pedido do usuário em 14/12/2026, no lugar do
  // `planos_superset.fato_porcionamento_mat`): `planos` (um plano por operação e mês; vale a
  // versão `is_last`, não excluída), `resumo` (uma linha por plano e item, com os Kg, os % e os
  // preços) e `indices` (o nome do item e da conta). A loja é a EMPRESA da operação cujo
  // código é o `loc_ref` do plano: CB e Vasto da mesma loja somam juntas. O handler
  // devolve SOMAS em Kg e o numerador do preço médio; os percentuais e
  // os preços são calculados na tela, do mesmo jeito para o item e para a conta (conceito §5):
  //   - % = soma do Kg ÷ soma da Quantidade Liberada (R1). O Superset somava os % das lojas e
  //     dos meses (o "636,33%");
  //   - Preço de Compra do Kg = média ponderada pelo liberado (Σ preço × liberado ÷ Σ liberado,
  //     só onde há preço); Preço Real = Preço de Compra ÷ Aproveitamento Real (R2), a mesma
  //     conta da linha de cada loja.
  // As linhas de grupo (a conta, ex.: `1 CARNES`, `is_group`) ficam de fora (R3).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
  // `operacoesDasLojas` é o mesmo dos outros handlers.

  type Visao = 'consolidado' | 'individual' | 'comparativo' | 'base'

  interface Body {
    /** Meses `AAAA-MM`, as duas pontas incluídas. */
    periodo: { de: string; ate: string }
    /** As lojas, pelo id da Empresa no portal. */
    lojas: number[]
    visao: Visao
  }

  interface Somas {
    /** Quantidade Liberada (Kg). */
    liberado: number
    global: number
    real: number
    nobre: number
    secundario: number
    subproduto: number
    /** Σ Preço de Compra × liberado, onde há preço. */
    compraVezesLiberado: number
    /** Σ liberado onde há Preço de Compra (o peso do preço médio). */
    liberadoComPreco: number
  }

  interface Linha extends Somas {
    conta: string
    item: string
    /** Número da loja (comparativo e base). */
    loja?: number
    /** Mês 1–12 (individual e base). */
    mes?: number
  }

  interface Resposta {
    /** O período da consulta, `AAAA-MM`. */
    periodo: { de: string; ate: string }
    visao: Visao
    linhas: Linha[]
  }

  const MODULO = 'dashboard-plano-porcionamento-desperdicio'
  const VISOES: readonly Visao[] = ['consolidado', 'individual', 'comparativo', 'base']
  /** Mais lojas que isso num pedido é erro de quem chamou (a rede tem ~90). */
  const MAX_LOJAS = 300

  /** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
  const TIMEOUT_MS = 30_000

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[${MODULO}] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  /** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
  const chaveDaRef = (ref: unknown): string =>
    String(ref ?? '')
      .trim()
      .toLowerCase()

  /**
   * As operações do acesso da pessoa nas lojas pedidas (`ctx.operacoes()`, também no escopo total:
   * conventions §16). A loja é a Empresa, e o plano do DW casa pela OPERAÇÃO: o `loc_ref` inteiro tem
   * de ser o `operacao_ref`, nunca só o número, que se repete entre as redes do portal (`01 cb` e
   * `01 cj loja`). As duas listas andam juntas: `refs[i]` é uma operação da loja `empresas[i]`, e as
   * consultas leem a loja por esse par. Loja sem operação no acesso: 403, a mesma resposta para a que
   * não existe.
   */
  async function operacoesDasLojas(
    ctx: {
      operacoes: () => Promise<Array<{ ref: string; empresaId: number }>>
      requireOperacoes: (refs: string[]) => Promise<Array<{ ref: string; empresaId: number }>>
    },
    lojas: number[]
  ): Promise<{ refs: string[]; empresas: number[] }> {
    const pedidas = new Set(lojas)
    const doAcesso = (await ctx.operacoes()).filter(
      (o) => pedidas.has(o.empresaId) && chaveDaRef(o.ref) !== ''
    )
    const comAcesso = new Set(doAcesso.map((o) => o.empresaId))
    if (lojas.some((id) => !comAcesso.has(id)))
      throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
    // Cada loja do pedido passa pela conferência do SDK (alpha.78), sem o modo de leitura da rede.
    const conferidas = await ctx.requireOperacoes(doAcesso.map((o) => o.ref))
    const empresaDaRef = new Map(conferidas.map((o) => [chaveDaRef(o.ref), o.empresaId]))
    return { refs: [...empresaDaRef.keys()], empresas: [...empresaDaRef.values()] }
  }

  /** `numeric` vem do driver como texto. */
  const num = (v: unknown): number => {
    const n = Number(v ?? 0)
    return Number.isFinite(n) ? n : 0
  }

  /** `AAAA-MM` → AAAAMM (`2026-03` → 202603), a chave do mês nas contas; `null` se inválido. */
  function chaveDoMes(v: unknown): number | null {
    const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? ''))
    if (!m) return null
    const ano = Number(m[1])
    const mes = Number(m[2])
    return ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12 ? ano * 100 + mes : null
  }

  /** O período do corpo (um mês, ou de um mês até outro), validado — 422 se vier errado. */
  function periodoDoCorpo(p: unknown): { de: number; ate: number } {
    const corpo = (p ?? {}) as { de?: unknown; ate?: unknown }
    const de = chaveDoMes(corpo.de)
    const ate = chaveDoMes(corpo.ate ?? corpo.de)
    if (de === null || ate === null)
      throw new HttpError(422, 'Escolha o período (mês inicial e final).')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do final.')
    return { de, ate }
  }

  /** AAAAMM → `AAAA-MM`. */
  const textoDoMes = (chave: number) =>
    `${Math.floor(chave / 100)}-${String(chave % 100).padStart(2, '0')}`

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission(`${MODULO}.ler`)
    const body = ctx.body ?? ({} as Body)
    const periodo = periodoDoCorpo(body.periodo)
    if (!VISOES.includes(body.visao)) throw new HttpError(422, 'Visão inválida.')
    const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
    if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
      throw new HttpError(422, 'Escolha ao menos uma loja.')
    if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

    // O ONDE: só as lojas do acesso — 403.
    const { refs, empresas } = await operacoesDasLojas(ctx, lojas)

    const porLoja = body.visao === 'comparativo' || body.visao === 'base'
    const porMes = body.visao === 'individual' || body.visao === 'base'

    const linhas = await consultar(
      `porcionamento (${body.visao})`,
      () => sql<Array<Record<string, unknown>>>`
        with base as (
          select
            op.loja,
            p.ano * 100 + p.mes as mes,
            coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
            r.indice_formatado || ' ' || trim(i.descricao) as item,
            r.qtd_liberada as liberado,
            r.aproveitamento_global_kg as global,
            r.aproveitamento_real_kg as real,
            r.rendimento_nobre_kg as nobre,
            r.rendimento_secundario_kg as secundario,
            r.rendimento_subproduto_kg as subproduto,
            r.preco_compra as compra
          from plano_porcionamento.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          join plano_porcionamento.resumo r on r.plano_id = p.plano_id
          join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
          left join plano_porcionamento.indices g
            on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
          where p.is_last and p.deletado_em is null
            and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
        )
        select
          case when ${porLoja} then loja end as loja,
          case when ${porMes} then mes end as mes,
          conta, item,
          sum(coalesce(liberado, 0)) as liberado,
          sum(coalesce(global, 0)) as global,
          sum(coalesce(real, 0)) as real,
          sum(coalesce(nobre, 0)) as nobre,
          sum(coalesce(secundario, 0)) as secundario,
          sum(coalesce(subproduto, 0)) as subproduto,
          sum(compra * liberado) filter (where compra > 0) as compra_vezes_liberado,
          sum(liberado) filter (where compra > 0) as liberado_com_preco
        from base
        group by 1, 2, 3, 4
        having ${body.visao !== 'base'} or sum(coalesce(liberado, 0)) > 0 or sum(coalesce(real, 0)) > 0
        order by 3, 4, 1, 2
      `
    )

    return {
      periodo: { de: textoDoMes(periodo.de), ate: textoDoMes(periodo.ate) },
      visao: body.visao,
      linhas: linhas.map((l) => ({
        conta: String(l.conta),
        item: String(l.item).trim(),
        ...(porLoja ? { loja: num(l.loja) } : {}),
        ...(porMes ? { mes: num(l.mes) } : {}),
        liberado: num(l.liberado),
        global: num(l.global),
        real: num(l.real),
        nobre: num(l.nobre),
        secundario: num(l.secundario),
        subproduto: num(l.subproduto),
        compraVezesLiberado: num(l.compra_vezes_liberado),
        liberadoComPreco: num(l.liberado_com_preco),
      })),
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/validacoes.ts ───────────────────────────────────────────
__giaHandlers["validacoes"] = (() => {

  // A aba VALIDAÇÕES (conceito §14, proposta E escolhida pelo usuário em 14/12/2026): o que não
  // fecha nos próprios planos. Este handler devolve os CASOS já filtrados no DW (a rede inteira
  // num ano tem ~90 mil linhas de desperdício; os casos são poucos) e os meses com plano de cada
  // loja. A tela monta o mapa por mês e loja, o "Mês sem plano", o "Mês fora da curva" e a vista
  // Cadastro (`src/validacoes.ts`). Tolerâncias combinadas em 14/12/2026:
  //
  //   - porcionamento, por loja × mês × item (CB e VST somados, como no resto do painel):
  //       · Nobre + Secundário ≠ Real, ou Real + Subproduto ≠ Global (0,01 kg);
  //       · Real ou Global maior que o liberado (0,01 kg);
  //       · liberado sem aproveitamento real;
  //       · liberado sem preço de compra;
  //       · preço de compra abaixo de ⅓ ou acima de 3× a MEDIANA do item nas lojas e meses da
  //         consulta (o preço da loja × mês × item é a média ponderada pelo liberado);
  //   - desperdício: a perda de cada loja × mês (para o "Mês fora da curva", na tela) e, por item,
  //     o que é do CADASTRO: item com custo zerado (a perda entra com R$ 0 em toda a tela) e custo
  //     lançado no plano abaixo da metade ou acima do dobro do custo do cadastro.
  //
  // Mesma fonte e mesmas regras dos outros handlers (versão final de cada plano, loja pela
  // operação do `loc_ref`).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
  // `operacoesDasLojas`, `chaveDoMes` e `periodoDoCorpo` são os mesmos dos outros
  // handlers.

  type Plano = 'porcionamento' | 'desperdicio'

  interface Body {
    plano: Plano
    /** Meses `AAAA-MM`, as duas pontas incluídas. */
    periodo: { de: string; ate: string }
    /** As lojas, pelo id da Empresa no portal. */
    lojas: number[]
  }

  interface LinhaPorcionamento {
    loja: number
    /** AAAAMM. */
    mes: number
    item: string
    liberado: number
    real: number
    global: number
    nobre: number
    secundario: number
    subproduto: number
    /** Preço de compra (média ponderada pelo liberado); `null` sem preço. */
    preco: number | null
    /** Kg liberado sem preço de compra. */
    liberadoSemPreco: number
    /** Mediana do preço do item nas lojas e meses da consulta; `null` sem preço em nenhuma. */
    mediana: number | null
  }

  interface ItemDoCadastro {
    conta: string
    item: string
    medida: string
    custoCadastro: number
    /** Linhas (loja × mês) com perda lançada. */
    linhas: number
    lojas: number
    quantidade: number
    /** Quantidade × custo lançado no plano. */
    valorPeloPlano: number
    /** Linhas com o custo do plano abaixo da metade ou acima do dobro do cadastro. */
    divergentes: number
    lojasDivergentes: number
    /** Mediana do custo do plano nessas linhas; `null` sem nenhuma. */
    medianaDoPlano: number | null
  }

  interface Resposta {
    plano: Plano
    /** AAAAMM. */
    periodo: { de: number; ate: number }
    /** Os meses com plano entregue de cada loja (a perda do mês, no desperdício). */
    meses: Array<{ loja: number; mes: number; valor: number }>
    porcionamento?: LinhaPorcionamento[]
    cadastro?: ItemDoCadastro[]
  }

  const MODULO = 'dashboard-plano-porcionamento-desperdicio'
  /** Mais lojas que isso num pedido é erro de quem chamou (a rede tem ~90). */
  const MAX_LOJAS = 300

  /** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
  const TIMEOUT_MS = 30_000

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[${MODULO}] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  /** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
  const chaveDaRef = (ref: unknown): string =>
    String(ref ?? '')
      .trim()
      .toLowerCase()

  /**
   * As operações do acesso da pessoa nas lojas pedidas (`ctx.operacoes()`, também no escopo total:
   * conventions §16). A loja é a Empresa, e o plano do DW casa pela OPERAÇÃO: o `loc_ref` inteiro tem
   * de ser o `operacao_ref`, nunca só o número, que se repete entre as redes do portal (`01 cb` e
   * `01 cj loja`). As duas listas andam juntas: `refs[i]` é uma operação da loja `empresas[i]`, e as
   * consultas leem a loja por esse par. Loja sem operação no acesso: 403, a mesma resposta para a que
   * não existe.
   */
  async function operacoesDasLojas(
    ctx: {
      operacoes: () => Promise<Array<{ ref: string; empresaId: number }>>
      requireOperacoes: (refs: string[]) => Promise<Array<{ ref: string; empresaId: number }>>
    },
    lojas: number[]
  ): Promise<{ refs: string[]; empresas: number[] }> {
    const pedidas = new Set(lojas)
    const doAcesso = (await ctx.operacoes()).filter(
      (o) => pedidas.has(o.empresaId) && chaveDaRef(o.ref) !== ''
    )
    const comAcesso = new Set(doAcesso.map((o) => o.empresaId))
    if (lojas.some((id) => !comAcesso.has(id)))
      throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
    // Cada loja do pedido passa pela conferência do SDK (alpha.78), sem o modo de leitura da rede.
    const conferidas = await ctx.requireOperacoes(doAcesso.map((o) => o.ref))
    const empresaDaRef = new Map(conferidas.map((o) => [chaveDaRef(o.ref), o.empresaId]))
    return { refs: [...empresaDaRef.keys()], empresas: [...empresaDaRef.values()] }
  }

  /** `numeric` vem do driver como texto. */
  const num = (v: unknown): number => {
    const n = Number(v ?? 0)
    return Number.isFinite(n) ? n : 0
  }

  /** `AAAA-MM` → AAAAMM (`2026-03` → 202603), a chave do mês nas contas; `null` se inválido. */
  function chaveDoMes(v: unknown): number | null {
    const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? ''))
    if (!m) return null
    const ano = Number(m[1])
    const mes = Number(m[2])
    return ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12 ? ano * 100 + mes : null
  }

  /** O período do corpo (um mês, ou de um mês até outro), validado — 422 se vier errado. */
  function periodoDoCorpo(p: unknown): { de: number; ate: number } {
    const corpo = (p ?? {}) as { de?: unknown; ate?: unknown }
    const de = chaveDoMes(corpo.de)
    const ate = chaveDoMes(corpo.ate ?? corpo.de)
    if (de === null || ate === null)
      throw new HttpError(422, 'Escolha o período (mês inicial e final).')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do final.')
    return { de, ate }
  }

  /** `numeric` que pode vir nulo (sem preço, sem mediana). */
  const numeroOuNulo = (v: unknown): number | null => (v === null || v === undefined ? null : num(v))

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission(`${MODULO}.ler`)
    const body = ctx.body ?? ({} as Body)
    if (body.plano !== 'porcionamento' && body.plano !== 'desperdicio')
      throw new HttpError(422, 'Plano inválido.')
    const periodo = periodoDoCorpo(body.periodo)
    const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
    if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
      throw new HttpError(422, 'Escolha ao menos uma loja.')
    if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

    // O ONDE: só as lojas do acesso — 403.
    const { refs, empresas } = await operacoesDasLojas(ctx, lojas)

    // O `sql` do SDK executa cada template na hora: as consultas vão por extenso.
    if (body.plano === 'porcionamento') {
      const [meses, linhas] = await Promise.all([
        consultar(
          'validações do porcionamento (meses com plano)',
          () => sql<Array<Record<string, unknown>>>`
            select distinct op.loja,
              p.ano * 100 + p.mes as mes
            from plano_porcionamento.planos p
            join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
              on op.ref = lower(trim(p.loc_ref))
            where p.is_last and p.deletado_em is null
              and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          `
        ),
        consultar(
          'validações do porcionamento (casos)',
          () => sql<Array<Record<string, unknown>>>`
            with base as (
              select op.loja,
                p.ano * 100 + p.mes as mes,
                r.indice_formatado || ' ' || trim(i.descricao) as item,
                sum(coalesce(r.qtd_liberada, 0)) as liberado,
                sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
                sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
                sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
                sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
                sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
                sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0)
                  / nullif(sum(r.qtd_liberada) filter (where r.preco_compra > 0), 0) as preco,
                coalesce(sum(r.qtd_liberada) filter (where coalesce(r.preco_compra, 0) <= 0), 0)
                  as liberado_sem_preco
              from plano_porcionamento.planos p
              join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
                on op.ref = lower(trim(p.loc_ref))
              join plano_porcionamento.resumo r on r.plano_id = p.plano_id
              join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
              where p.is_last and p.deletado_em is null
                and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
                and coalesce(r.qtd_liberada, 0) > 0
              group by 1, 2, 3
            ),
            medianas as (
              select item, percentile_cont(0.5) within group (order by preco) as mediana
              from base where preco > 0 group by item
            )
            select b.*, m.mediana
            from base b left join medianas m on m.item = b.item
            where abs(b.nobre + b.secundario - b.real) > 0.01
              or abs(b.real + b.subproduto - b.global) > 0.01
              or b.real > b.liberado + 0.01 or b.global > b.liberado + 0.01
              or b.real <= 0
              or b.liberado_sem_preco > 0
              or (m.mediana > 0 and (b.preco > 3 * m.mediana or b.preco < m.mediana / 3))
          `
        ),
      ])
      return {
        plano: body.plano,
        periodo,
        meses: meses.map((l) => ({ loja: num(l.loja), mes: num(l.mes), valor: 0 })),
        porcionamento: linhas.map((l) => ({
          loja: num(l.loja),
          mes: num(l.mes),
          item: String(l.item).trim(),
          liberado: num(l.liberado),
          real: num(l.real),
          global: num(l.global),
          nobre: num(l.nobre),
          secundario: num(l.secundario),
          subproduto: num(l.subproduto),
          preco: numeroOuNulo(l.preco),
          liberadoSemPreco: num(l.liberado_sem_preco),
          mediana: numeroOuNulo(l.mediana),
        })),
      }
    }

    // Desperdício: a perda de cada loja × mês com plano (o plano sem perda entra com 0) e os itens
    // com algo a conferir no cadastro.
    const [meses, itens] = await Promise.all([
      consultar(
        'validações do desperdício (perda por loja e mês)',
        () => sql<Array<Record<string, unknown>>>`
          select op.loja,
            p.ano * 100 + p.mes as mes,
            coalesce(sum(r.qtd_desperdicada * coalesce(i.custo, 0)) filter (where r.qtd_desperdicada > 0), 0) as valor
          from plano_desperdicio.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          left join plano_desperdicio.resumo r on r.plano_id = p.plano_id
          left join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
          where p.is_last and p.deletado_em is null
            and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          group by 1, 2
        `
      ),
      consultar(
        'validações do desperdício (cadastro dos itens)',
        () => sql<Array<Record<string, unknown>>>`
          select b.conta, b.item, b.medida, b.custo_cadastro,
            count(*) as linhas, count(distinct b.loja) as lojas,
            sum(b.quantidade) as quantidade,
            sum(b.quantidade * b.custo_plano) as valor_pelo_plano,
            count(*) filter (where b.diverge) as divergentes,
            count(distinct b.loja) filter (where b.diverge) as lojas_divergentes,
            percentile_cont(0.5) within group (order by b.custo_plano) filter (where b.diverge)
              as mediana_do_plano
          from (
            select op.loja,
              coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
              r.indice_formatado || ' ' || trim(i.descricao) as item,
              coalesce(i.medida, '') as medida,
              coalesce(i.custo, 0) as custo_cadastro,
              r.qtd_desperdicada as quantidade,
              coalesce(r.custo, 0) as custo_plano,
              coalesce(i.custo, 0) > 0 and coalesce(r.custo, 0) > 0
                and (r.custo > 2 * i.custo or r.custo < i.custo / 2) as diverge
            from plano_desperdicio.planos p
            join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
              on op.ref = lower(trim(p.loc_ref))
            join plano_desperdicio.resumo r on r.plano_id = p.plano_id
            join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
            left join plano_desperdicio.indices g
              on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
            where p.is_last and p.deletado_em is null
              and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
              and r.qtd_desperdicada > 0
          ) b
          group by 1, 2, 3, 4
          having b.custo_cadastro <= 0 or count(*) filter (where b.diverge) > 0
        `
      ),
    ])
    return {
      plano: body.plano,
      periodo,
      meses: meses.map((l) => ({ loja: num(l.loja), mes: num(l.mes), valor: num(l.valor) })),
      cadastro: itens.map((l) => ({
        conta: String(l.conta),
        item: String(l.item).trim(),
        medida: String(l.medida ?? ''),
        custoCadastro: num(l.custo_cadastro),
        linhas: num(l.linhas),
        lojas: num(l.lojas),
        quantidade: num(l.quantidade),
        valorPeloPlano: num(l.valor_pelo_plano),
        divergentes: num(l.divergentes),
        lojasDivergentes: num(l.lojas_divergentes),
        medianaDoPlano: numeroOuNulo(l.mediana_do_plano),
      })),
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/visao-geral.ts ──────────────────────────────────────────
__giaHandlers["visao-geral"] = (() => {

  // A VISÃO GERAL de um plano (conceito §11, proposta A escolhida pelo usuário em 14/12/2026):
  // os números do topo, os gráficos e a comparação, numa chamada só. As tabelas completas de
  // cada cartão (em tela cheia) vêm dos handlers `porcionamento` e `desperdicio`.
  //
  // Devolve, das lojas escolhidas:
  //   - `lojaMes`: uma linha por loja e mês, no PERÍODO e na COMPARAÇÃO (o ano anterior ou o
  //     período anterior, que a tela calcula). Na tela, a variação compara só a mesma loja no
  //     mesmo mês (como o Dashboard de Manutenção, VG2): o plano chega loja a loja, e lojas que
  //     abriram no meio do caminho inflariam a variação.
  //   - porcionamento: `lojaItem`, uma linha por loja e item no período (rendimento por item e
  //     aproveitamento por loja do item escolhido), com as somas `semForaDaCurva`: as mesmas, sem
  //     os meses com o preço de compra fora da curva (abaixo de ⅓ ou acima de 3× a mediana do item
  //     nas lojas e meses da consulta, a regra do `validacoes.ts`). É com elas que o cartão Preço
  //     real do Kg por loja compara as lojas: um preço digitado errado mudaria a loja e o esperado;
  //     e com os `meses` (liberado e real), a linha dos meses do cartão Aproveitamento real por loja;
  //   - desperdício: `itens` (conta, item, categoria e valor no período), `itensComPerda` no
  //     período e na comparação (e só nos meses já terminados, para a variação), `contaLoja` (o
  //     valor de cada conta por loja e mês nas duas janelas, para o cartão Desperdício por conta, e
  //     nos mesmos meses do ano anterior, para o cartão Ano a ano, que não muda com o "Comparar com").
  //
  // Mesma fonte e mesmas regras do `porcionamento.ts` e do `desperdicio.ts` (schemas
  // `plano_porcionamento` e `plano_desperdicio`, versão final de cada plano, loja pela
  // operação do `loc_ref`, R1, R2, R3, R6 e custo do cadastro do item).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
  // `operacoesDasLojas`, `chaveDoMes` e `periodoDoCorpo` são os mesmos dos outros
  // handlers.

  type Plano = 'porcionamento' | 'desperdicio'

  interface Body {
    plano: Plano
    /** Meses `AAAA-MM`, as duas pontas incluídas. */
    periodo: { de: string; ate: string }
    /** A janela da comparação, do mesmo tamanho do período. */
    comparacao: { de: string; ate: string }
    /** As lojas, pelo id da Empresa no portal. */
    lojas: number[]
  }

  interface SomasP {
    liberado: number
    global: number
    real: number
    nobre: number
    secundario: number
    subproduto: number
    compraVezesLiberado: number
    liberadoComPreco: number
  }

  /** As somas do preço, sem os meses com o preço de compra fora da curva. */
  interface SomasDoPreco {
    liberado: number
    real: number
    compraVezesLiberado: number
    liberadoComPreco: number
    /** Quantos meses saíram por estarem fora da curva. */
    mesesFora: number
  }

  interface Resposta {
    plano: Plano
    /** AAAAMM das duas janelas. */
    periodo: { de: number; ate: number }
    comparacao: { de: number; ate: number }
    /** Porcionamento: as somas; desperdício: `valor`. `mes` em AAAAMM. */
    lojaMes: Array<{ loja: number; mes: number } & Partial<SomasP> & { valor?: number }>
    lojaItem?: Array<
      {
        loja: number
        conta: string
        item: string
        semForaDaCurva: SomasDoPreco
        /** Cada mês com plano, em ordem: [AAAAMM, liberado, real] — são ~8 mil na rede toda. */
        meses: Array<[number, number, number]>
      } & SomasP
    >
    itens?: Array<{
      conta: string
      item: string
      categoria: string
      medida: string
      quantidade: number
      valor: number
    }>
    itensComPerda?: {
      periodo: number
      comparacao: number
      /** Só os meses já terminados e os correspondentes a eles: é o que a variação compara. */
      terminados: { periodo: number; comparacao: number }
    }
    /** Cada conta em cada loja, nas duas janelas e no ano anterior; `meses` = [AAAAMM, valor]. */
    contaLoja?: Array<{ conta: string; loja: number; meses: Array<[number, number]> }>
  }

  const MODULO = 'dashboard-plano-porcionamento-desperdicio'
  /** Mais lojas que isso num pedido é erro de quem chamou (a rede tem ~90). */
  const MAX_LOJAS = 300

  /** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
  const TIMEOUT_MS = 30_000

  /** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
  async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(
        () =>
          rejeitar(new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')),
        TIMEOUT_MS
      )
    })
    try {
      return await Promise.race([Promise.resolve(consulta()), limite])
    } catch (e) {
      if (e instanceof HttpError) throw e
      console.error(`[${MODULO}] ${oQue}:`, e)
      throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
    } finally {
      clearTimeout(timer)
    }
  }

  /** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
  const chaveDaRef = (ref: unknown): string =>
    String(ref ?? '')
      .trim()
      .toLowerCase()

  /**
   * As operações do acesso da pessoa nas lojas pedidas (`ctx.operacoes()`, também no escopo total:
   * conventions §16). A loja é a Empresa, e o plano do DW casa pela OPERAÇÃO: o `loc_ref` inteiro tem
   * de ser o `operacao_ref`, nunca só o número, que se repete entre as redes do portal (`01 cb` e
   * `01 cj loja`). As duas listas andam juntas: `refs[i]` é uma operação da loja `empresas[i]`, e as
   * consultas leem a loja por esse par. Loja sem operação no acesso: 403, a mesma resposta para a que
   * não existe.
   */
  async function operacoesDasLojas(
    ctx: {
      operacoes: () => Promise<Array<{ ref: string; empresaId: number }>>
      requireOperacoes: (refs: string[]) => Promise<Array<{ ref: string; empresaId: number }>>
    },
    lojas: number[]
  ): Promise<{ refs: string[]; empresas: number[] }> {
    const pedidas = new Set(lojas)
    const doAcesso = (await ctx.operacoes()).filter(
      (o) => pedidas.has(o.empresaId) && chaveDaRef(o.ref) !== ''
    )
    const comAcesso = new Set(doAcesso.map((o) => o.empresaId))
    if (lojas.some((id) => !comAcesso.has(id)))
      throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
    // Cada loja do pedido passa pela conferência do SDK (alpha.78), sem o modo de leitura da rede.
    const conferidas = await ctx.requireOperacoes(doAcesso.map((o) => o.ref))
    const empresaDaRef = new Map(conferidas.map((o) => [chaveDaRef(o.ref), o.empresaId]))
    return { refs: [...empresaDaRef.keys()], empresas: [...empresaDaRef.values()] }
  }

  /** `numeric` vem do driver como texto. */
  const num = (v: unknown): number => {
    const n = Number(v ?? 0)
    return Number.isFinite(n) ? n : 0
  }

  /** `AAAA-MM` → AAAAMM (`2026-03` → 202603), a chave do mês nas contas; `null` se inválido. */
  function chaveDoMes(v: unknown): number | null {
    const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? ''))
    if (!m) return null
    const ano = Number(m[1])
    const mes = Number(m[2])
    return ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12 ? ano * 100 + mes : null
  }

  /** O período do corpo (um mês, ou de um mês até outro), validado — 422 se vier errado. */
  function periodoDoCorpo(p: unknown): { de: number; ate: number } {
    const corpo = (p ?? {}) as { de?: unknown; ate?: unknown }
    const de = chaveDoMes(corpo.de)
    const ate = chaveDoMes(corpo.ate ?? corpo.de)
    if (de === null || ate === null)
      throw new HttpError(422, 'Escolha o período (mês inicial e final).')
    if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do final.')
    return { de, ate }
  }

  const SOMAS_P = (l: Record<string, unknown>): SomasP => ({
    liberado: num(l.liberado),
    global: num(l.global),
    real: num(l.real),
    nobre: num(l.nobre),
    secundario: num(l.secundario),
    subproduto: num(l.subproduto),
    compraVezesLiberado: num(l.compra_vezes_liberado),
    liberadoComPreco: num(l.liberado_com_preco),
  })

  /**
   * Até onde vão os meses já terminados do período e os correspondentes na comparação (AAAAMM). O mês
   * em andamento (horário de São Paulo) fica fora da variação: contra um mês inteiro, mostraria uma
   * queda que não existe. Sem nenhum mês terminado, a ponta fica antes do começo e nada entra.
   */
  function mesesTerminados(periodo: { de: number; ate: number }, comparacao: { de: number }) {
    const [ano, mes] = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
    })
      .format(new Date())
      .split('-')
      .map(Number)
    const ordem = (k: number) => Math.floor(k / 100) * 12 + (k % 100) - 1
    const chave = (n: number) => Math.floor(n / 12) * 100 + (n % 12) + 1
    const ultimo = Math.min(ordem(periodo.ate), ano * 12 + mes - 2)
    return {
      periodoAte: chave(ultimo),
      comparacaoAte: chave(ordem(comparacao.de) + ultimo - ordem(periodo.de)),
    }
  }

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission(`${MODULO}.ler`)
    const body = ctx.body ?? ({} as Body)
    if (body.plano !== 'porcionamento' && body.plano !== 'desperdicio')
      throw new HttpError(422, 'Plano inválido.')
    const periodo = periodoDoCorpo(body.periodo)
    const comparacao = periodoDoCorpo(body.comparacao)
    const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
    if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
      throw new HttpError(422, 'Escolha ao menos uma loja.')
    if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

    // O ONDE: só as lojas do acesso — 403.
    const { refs, empresas } = await operacoesDasLojas(ctx, lojas)

    // O `sql` do SDK executa cada template na hora: nada de pedaços de consulta aninhados (cada
    // um viraria uma consulta própria). Por isso as consultas vão por extenso.
    if (body.plano === 'porcionamento') {
      const [lojaMes, lojaItem] = await Promise.all([
        consultar(
          'visão geral do porcionamento (loja × mês)',
          () => sql<Array<Record<string, unknown>>>`
            select op.loja, p.ano * 100 + p.mes as mes,
              sum(coalesce(r.qtd_liberada, 0)) as liberado,
              sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
              sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
              sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
              sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
              sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
              sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0) as compra_vezes_liberado,
              sum(r.qtd_liberada) filter (where r.preco_compra > 0) as liberado_com_preco
            from plano_porcionamento.planos p
            join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
              on op.ref = lower(trim(p.loc_ref))
            join plano_porcionamento.resumo r on r.plano_id = p.plano_id
            join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
            where p.is_last and p.deletado_em is null
              and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate})
            group by 1, 2
            having sum(coalesce(r.qtd_liberada, 0)) > 0
          `
        ),
        consultar(
          'visão geral do porcionamento (loja × item)',
          () => sql<Array<Record<string, unknown>>>`
            with base as (
              select op.loja,
                p.ano * 100 + p.mes as mes,
                coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
                r.indice_formatado || ' ' || trim(i.descricao) as item,
                sum(coalesce(r.qtd_liberada, 0)) as liberado,
                sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
                sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
                sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
                sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
                sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
                sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0) as compra_vezes_liberado,
                sum(r.qtd_liberada) filter (where r.preco_compra > 0) as liberado_com_preco
              from plano_porcionamento.planos p
              join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
                on op.ref = lower(trim(p.loc_ref))
              join plano_porcionamento.resumo r on r.plano_id = p.plano_id
              join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
              left join plano_porcionamento.indices g
                on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
              where p.is_last and p.deletado_em is null
                and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
              group by 1, 2, 3, 4
              having sum(coalesce(r.qtd_liberada, 0)) > 0
            ),
            com_preco as (
              select b.*, b.compra_vezes_liberado / nullif(b.liberado_com_preco, 0) as preco from base b
            ),
            medianas as (
              select item, percentile_cont(0.5) within group (order by preco) as mediana
              from com_preco where preco > 0 group by item
            ),
            marcados as (
              select c.*,
                coalesce(m.mediana > 0 and (c.preco > 3 * m.mediana or c.preco < m.mediana / 3), false) as fora
              from com_preco c left join medianas m on m.item = c.item
            )
            select loja, conta, item,
              sum(liberado) as liberado, sum(global) as global, sum(real) as real,
              sum(nobre) as nobre, sum(secundario) as secundario, sum(subproduto) as subproduto,
              sum(compra_vezes_liberado) as compra_vezes_liberado,
              sum(liberado_com_preco) as liberado_com_preco,
              sum(liberado) filter (where not fora) as c_liberado,
              sum(real) filter (where not fora) as c_real,
              sum(compra_vezes_liberado) filter (where not fora) as c_compra_vezes_liberado,
              sum(liberado_com_preco) filter (where not fora) as c_liberado_com_preco,
              count(*) filter (where fora) as c_meses_fora,
              json_agg(json_build_array(mes, liberado, real) order by mes) as meses
            from marcados
            group by 1, 2, 3
          `
        ),
      ])
      return {
        plano: body.plano,
        periodo,
        comparacao,
        lojaMes: lojaMes.map((l) => ({ loja: num(l.loja), mes: num(l.mes), ...SOMAS_P(l) })),
        lojaItem: lojaItem.map((l) => ({
          loja: num(l.loja),
          conta: String(l.conta),
          item: String(l.item).trim(),
          ...SOMAS_P(l),
          semForaDaCurva: {
            liberado: num(l.c_liberado),
            real: num(l.c_real),
            compraVezesLiberado: num(l.c_compra_vezes_liberado),
            liberadoComPreco: num(l.c_liberado_com_preco),
            mesesFora: num(l.c_meses_fora),
          },
          meses: (l.meses as unknown[][]).map<[number, number, number]>(([mes, liberado, real]) => [
            num(mes),
            num(liberado),
            num(real),
          ]),
        })),
      }
    }

    // Desperdício: valor = quantidade × custo do CADASTRO do item (R6; decisão de 14/12/2026).
    const terminados = mesesTerminados(periodo, comparacao)
    const [lojaMes, itens, comPerda, contaLoja] = await Promise.all([
      consultar(
        'visão geral do desperdício (loja × mês)',
        () => sql<Array<Record<string, unknown>>>`
          select op.loja, p.ano * 100 + p.mes as mes, sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) as valor
          from plano_desperdicio.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          join plano_desperdicio.resumo r on r.plano_id = p.plano_id
          join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
          where p.is_last and p.deletado_em is null
            and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate})
          group by 1, 2
          having sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) > 0
        `
      ),
      consultar(
        'visão geral do desperdício (itens)',
        () => sql<Array<Record<string, unknown>>>`
          select
            coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
            r.indice_formatado || ' ' || trim(i.descricao) as item,
            i.classificacao as categoria, i.medida,
            sum(coalesce(r.qtd_desperdicada, 0)) as quantidade, sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) as valor
          from plano_desperdicio.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          join plano_desperdicio.resumo r on r.plano_id = p.plano_id
          join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
          left join plano_desperdicio.indices g
            on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
          where p.is_last and p.deletado_em is null
            and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          group by 1, 2, 3, 4
          having sum(coalesce(r.qtd_desperdicada, 0)) > 0
        `
      ),
      consultar(
        'visão geral do desperdício (itens com perda)',
        () => sql<Array<Record<string, unknown>>>`
          select
            count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}) as periodo,
            count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate}) as comparacao,
            count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${periodo.de} and ${terminados.periodoAte}) as periodo_terminado,
            count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${comparacao.de} and ${terminados.comparacaoAte}) as comparacao_terminada
          from plano_desperdicio.planos p
          join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
            on op.ref = lower(trim(p.loc_ref))
          join plano_desperdicio.resumo r on r.plano_id = p.plano_id
          join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
          where p.is_last and p.deletado_em is null
            and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate})
            and r.qtd_desperdicada > 0
        `
      ),
      consultar(
        'visão geral do desperdício (contas por loja e mês)',
        () => sql<Array<Record<string, unknown>>>`
          with base as (
            select
              coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
              op.loja, p.ano * 100 + p.mes as mes,
              sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) as valor
            from plano_desperdicio.planos p
            join unnest(${refs}::text[], ${empresas}::int[]) as op(ref, loja)
              on op.ref = lower(trim(p.loc_ref))
            join plano_desperdicio.resumo r on r.plano_id = p.plano_id
            join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
            left join plano_desperdicio.indices g
              on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
            where p.is_last and p.deletado_em is null
              and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate}
                or (p.ano * 100 + p.mes) between ${periodo.de - 100} and ${periodo.ate - 100})
            group by 1, 2, 3
            having sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) > 0
          )
          select conta, loja, json_agg(json_build_array(mes, round(valor::numeric, 2)) order by mes) as meses
          from base
          group by 1, 2
        `
      ),
    ])
    return {
      plano: body.plano,
      periodo,
      comparacao,
      lojaMes: lojaMes.map((l) => ({ loja: num(l.loja), mes: num(l.mes), valor: num(l.valor) })),
      itens: itens.map((l) => ({
        conta: String(l.conta),
        item: String(l.item).trim(),
        categoria: String(l.categoria ?? ''),
        medida: String(l.medida ?? ''),
        quantidade: num(l.quantidade),
        valor: num(l.valor),
      })),
      itensComPerda: {
        periodo: num(comPerda[0]?.periodo),
        comparacao: num(comPerda[0]?.comparacao),
        terminados: {
          periodo: num(comPerda[0]?.periodo_terminado),
          comparacao: num(comPerda[0]?.comparacao_terminada),
        },
      },
      contaLoja: contaLoja.map((l) => ({
        conta: String(l.conta),
        loja: num(l.loja),
        meses: (l.meses as unknown[][]).map<[number, number]>(([mes, valor]) => [
          num(mes),
          num(valor),
        ]),
      })),
    }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

const __MODULE_ID = "dashboard-plano-porcionamento-desperdicio"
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
