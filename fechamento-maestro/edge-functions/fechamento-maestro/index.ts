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

// ─── src/server/fechamento.ts ───────────────────────────────────────────
__giaHandlers["fechamento"] = (() => {

  // Fechamento dos pedidos de delivery do Maestro de UMA loja num período: lê os
  // pedidos da API do DW (`/Delivery/`) e concilia os pagamentos de cada um.
  // O tipo de cada forma de pagamento segue a regra do legado (`classificar`
  // abaixo), com a lista de formas "ONLINE VR" lida do cadastro
  // `gia_relatorios.formas_pagamento` do banco do Maestro — só leitura.
  //
  // A loja chega como `empresaId` (validado contra o escopo); o `loc_ref` da API é o
  // número da loja tirado do cadastro da Empresa no servidor — o body não escolhe loja.
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. As funções de
  // data e `numeroDaLoja` se repetem em outros arquivos de propósito.

  interface Body {
    empresaId: number
    de: string
    ate: string
  }

  type TipoPagamento = 'online' | 'adquirente' | 'offline' | 'nao_classificado'

  interface Pagamento {
    descricao: string
    /** `null` quando o texto da API não traz o valor entre parênteses. */
    valor: number | null
    tipo: TipoPagamento
  }

  interface Desconto {
    descricao: string
    valor: number | null
  }

  interface PedidoFechamento {
    id: string
    n_pedido: string
    /** Dia do fechamento (`YYYY-MM-DD`): data de criação do pedido, hora de São Paulo. */
    data: string
    data_de_criacao: string | null
    data_de_acao: string | null
    n_parceiro: string | null
    n_conta: string | null
    /** CPF, e-mail, telefone, número e referência: mascarados sem `ver-dados-cliente`. */
    cpf_cliente: string | null
    nome_cliente: string | null
    quantidade_pedidos: number | null
    email_cliente: string | null
    telefone_cliente: string | null
    street_name: string | null
    street_number: string | null
    reference: string | null
    retirada: string | null
    confirmado_por: string | null
    cancelado_por: string | null
    origem: string | null
    status_do_pedido: string | null
    tipo_entrega: string | null
    entregue_por: string | null
    nome_loja: string | null
    valor_do_pedido: number
    valor_da_entrega: number
    total_pago: number
    desconto_total: number
    incentivo_parceiro: number
    forma_de_pagamentos: string | null
    descontos: string | null
    pagamentos: Pagamento[]
    lista_descontos: Desconto[]
    total_pago_online: number
    /** ONLINE VR pago antes (" - PRE PAGO"): vale no app ou no parceiro, sem o `abatimento_adquirentes`. */
    total_pago_adquirentes_online: number
    /** ONLINE VR sem " - PRE PAGO": vale passado na entrega (ex.: VR Refeição). */
    total_pago_adquirentes_offline: number
    total_pago_offline: number
    /** Parte do offline recebida pelo entregador do parceiro (iFood ou 99); 0 na entrega própria. */
    total_pago_offline_parceiro: number
    total_nao_classificado: number
    total_de_descontos: number
    /** Incentivo que vai para Descontos parceiro (regra do legado); 0 se não se aplica. */
    desconto_parceiro: number
    /** Quanto do `desconto_parceiro` sai do Online (só se o pedido tem parte ONLINE). */
    abatimento_online: number
    /** Incentivo da 99 que veio com o nome do vale; já fora de `total_pago_adquirentes_online`. */
    abatimento_adquirentes: number
    cancelado: boolean
    venda_concluida: boolean
    check_pagamentos: boolean
    check_descontos: boolean
    divergencias: string[]
  }

  /** Id da integração da api-dw.cocobambu.com no hub de Credenciais. */
  const INTEGRACAO = 'apidw'
  /** A API aceita até 6 meses, mas 31 dias de uma loja já levam ~25 s para responder. */
  const MAX_DIAS_PERIODO = 31
  /** Mesmo teto do Reports Maestro (90 s); acima disso a borda da API devolve 524. */
  const TIMEOUT_MS = 90_000
  const DATA_RE = /^\d{4}-\d{2}-\d{2}$/

  /** Forma do cadastro do legado com tipo "ONLINE VR" (o grupo Adquirentes). */
  interface FormaOnlineVr {
    /** Trecho em maiúsculas procurado dentro da forma de pagamento. */
    descricao: string
    /** Chave da origem (`normalizarOrigem`); vazia = vale para todas. */
    origem: string
  }

  /** Sufixo que a API põe nas formas pagas antes, no app ou no parceiro. */
  const PRE_PAGO = /\s*-\s*PRE\s+PAGO\s*$/i
  /** Cartão mascarado no começo da forma (`**** 1234 - Amex` → `Amex`). */
  const CARTAO_MASCARADO = /\*\*\*\*\s\d{4}\s-\s/

  /**
   * Status que contam como venda concluída: despachado ou entregue. COMPLETED é o
   * prato pronto na cozinha, ainda não saiu. Só esses pedidos entram em Descontos loja.
   */
  const STATUS_CONCLUIDOS = new Set(['DISPATCHED', 'DELIVERED'])
  /** No 99Food só o incentivo que vem dentro do vale vira Descontos parceiro (RN-10). */
  const ORIGEM_99FOOD = '99food'
  /** Taxa que a 99 cobra do cliente; vem na lista de descontos e entra no valor do vale. */
  const TAXA_SERVICO_99 = /^DESCONTO TAXA SERVICO 99FOOD\b/i
  /** `entregue_por` da API quando o entregador é do parceiro (iFood Full, 99 Full). */
  const ENTREGADOR_PARCEIRO = new Set(['IFOOD', '99FOOD'])
  /** O que o iFood paga da conta do cliente ("BENEFICIO IFOOD", "... ITEM", "... ENTREGA"). */
  const BENEFICIO_IFOOD = /^BENEFICIO IFOOD\b/i
  const STATUS_CANCELADO = 'CANCELLED'

  function diasEntre(de: string, ate: string): number {
    return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000)
  }

  function validarPeriodo(de: unknown, ate: unknown): { de: string; ate: string } {
    if (
      typeof de !== 'string' ||
      typeof ate !== 'string' ||
      !DATA_RE.test(de) ||
      !DATA_RE.test(ate)
    ) {
      throw new HttpError(422, 'Informe o período no formato AAAA-MM-DD.')
    }
    // Date.parse aceita "2026-02-30" (vira 02/03); a volta para texto tem que bater.
    const existe = (d: string) => {
      const t = Date.parse(`${d}T00:00:00Z`)
      return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d
    }
    if (!existe(de) || !existe(ate)) {
      throw new HttpError(422, 'Data inválida.')
    }
    if (de > ate) throw new HttpError(422, 'A data final não pode ser menor que a data inicial.')
    if (diasEntre(de, ate) + 1 > MAX_DIAS_PERIODO) {
      throw new HttpError(
        422,
        `O intervalo de datas não pode ser maior que ${MAX_DIAS_PERIODO} dias.`
      )
    }
    return { de, ate }
  }

  /**
   * Número da loja com 2 dígitos — o `loc_ref` da API. Sai primeiro do vínculo com a
   * BI do Simphony (`locRefs.BIAPI` começa sempre pelo número: "01 CB Go", "17. CB R",
   * "13CBMa", "65"); o nome da Empresa ("01.CB GOIANIA") fica de reserva.
   */
  function numeroDaLoja(e: { nome: string; locRefs: Record<string, string> }): string | null {
    const m = /^\s*(\d{1,4})/.exec(e.locRefs?.BIAPI ?? '') ?? /^\s*(\d{1,4})\s*\./.exec(e.nome)
    return m ? String(Number(m[1])).padStart(2, '0') : null
  }

  function texto(v: unknown): string | null {
    if (v === null || v === undefined) return null
    const s = String(v).trim()
    return s === '' ? null : s
  }

  function numero(v: unknown): number {
    const n = typeof v === 'number' ? v : Number(v)
    return Number.isFinite(n) ? n : 0
  }

  /** Valor em centavos inteiros — toda soma e comparação do fechamento é em centavos. */
  function centavos(v: number): number {
    return Math.round(v * 100)
  }

  function reais(c: number): number {
    return c / 100
  }

  function brl(c: number): string {
    const s = (Math.abs(c) / 100).toFixed(2).replace('.', ',')
    return `${c < 0 ? '-' : ''}R$ ${s.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`
  }

  /**
   * `"PIX ONLINE PIX - PRE PAGO (144.9), BENEFICIO IFOOD ENTREGA - PRE PAGO (4.31)"`
   * → `[{ descricao, valor }]`. A vírgula só separa itens logo depois do parêntese do
   * valor — descrição com vírgula ("VALE, REFEICAO (10)") não quebra.
   */
  function separarItens(bruto: string | null): { descricao: string; valor: number | null }[] {
    if (!bruto) return []
    return bruto
      .split(/(?<=\))\s*,\s*/)
      .map((parte) => parte.trim())
      .filter(Boolean)
      .map((parte) => {
        const m = /^(.*?)\s*\(\s*(-?\d+(?:\.\d+)?)\s*\)\s*$/.exec(parte)
        return m ? { descricao: m[1].trim(), valor: Number(m[2]) } : { descricao: parte, valor: null }
      })
  }

  /**
   * Chave da origem para casar o pedido com o cadastro — a `normalizeOrigemKey` do
   * legado: minúsculas, espaços viram `_`, `APP CB` = `App Coco Bambu`, `99 Food` = `99Food`.
   */
  function normalizarOrigem(origem: string | null | undefined): string {
    if (!origem) return ''
    const s = origem.trim().toLowerCase().replace(/\s+/g, ' ')
    const apelidos: Record<string, string> = { 'app cb': 'app coco bambu', '99 food': '99food' }
    return (apelidos[s] ?? s).replace(/\s+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
  }

  /**
   * Tipo de uma forma de pagamento — a `classifyPaymentSegment` do legado, nesta ordem:
   * 1. vazia ou `DESCONHECIDO` → não classificado;
   * 2. contém (sem o " - PRE PAGO") uma forma "ONLINE VR" do cadastro, da mesma origem
   *    do pedido ou sem origem → adquirente (ONLINE VR);
   * 3. termina em " - PRE PAGO" → online;
   * 4. qualquer outra → offline.
   * `formasVr` vem ordenada da descrição mais longa para a mais curta.
   */
  function classificar(
    descricao: string,
    origemPedido: string,
    formasVr: FormaOnlineVr[]
  ): TipoPagamento {
    const semCartao = descricao.trim().replace(CARTAO_MASCARADO, '').trim().toUpperCase()
    if (semCartao === '' || semCartao === 'DESCONHECIDO') return 'nao_classificado'

    const semPrePago = semCartao.replace(PRE_PAGO, '').trim()
    const vr = formasVr.some(
      (f) => (f.origem === '' || f.origem === origemPedido) && semPrePago.includes(f.descricao)
    )
    if (vr) return 'adquirente'
    return PRE_PAGO.test(descricao.trim()) ? 'online' : 'offline'
  }

  /** Formas "ONLINE VR" do cadastro do legado (só as ativas), da mais longa para a mais curta. */
  async function carregarFormasOnlineVr(): Promise<FormaOnlineVr[]> {
    let linhas: { descricao: string | null; origem: string | null }[]
    try {
      linhas = await sql<{ descricao: string | null; origem: string | null }[]>`
        select descricao, origem
        from gia_relatorios.formas_pagamento
        where coalesce(is_deleted, false) = false and tipo = 'ONLINE VR'
      `
    } catch (e) {
      console.error('[fechamento] cadastro de formas de pagamento:', e)
      throw new HttpError(
        502,
        'Não foi possível ler o cadastro de formas de pagamento do Maestro. Tente de novo.'
      )
    }
    return (
      linhas
        .map((l) => ({
          descricao: (l.descricao ?? '').trim().toUpperCase(),
          origem: normalizarOrigem(l.origem),
        }))
        // Descrição vazia casaria com qualquer forma de pagamento.
        .filter((f) => f.descricao !== '')
        .sort((a, b) => b.descricao.length - a.descricao.length)
    )
  }

  function conciliar(
    raw: Record<string, unknown>,
    formasVr: FormaOnlineVr[]
  ): PedidoFechamento | null {
    const id = texto(raw.id)
    if (!id) return null

    const formaPgto = texto(raw.forma_de_pagamentos)
    const descontosTxt = texto(raw.descontos)
    const totalPago = numero(raw.total_pago)
    const descontoTotal = numero(raw.desconto_total)
    const status = texto(raw.status_do_pedido)
    const criacao = texto(raw.data_de_criacao_horario_sp)
    const acao = texto(raw.data_de_acao_horario_sp)
    const origem = texto(raw.origem)
    const origemChave = normalizarOrigem(origem)

    const pagamentos: Pagamento[] = separarItens(formaPgto).map((i) => ({
      ...i,
      tipo: classificar(i.descricao, origemChave, formasVr),
    }))
    const listaDescontos: Desconto[] = separarItens(descontosTxt)

    const porTipo: Record<TipoPagamento, number> = {
      online: 0,
      adquirente: 0,
      offline: 0,
      nao_classificado: 0,
    }
    let adquirentesOnline = 0
    const divergencias: string[] = []
    for (const p of pagamentos) {
      if (p.valor === null) {
        divergencias.push(`Forma de pagamento sem valor: "${p.descricao}".`)
        continue
      }
      porTipo[p.tipo] += centavos(p.valor)
      if (p.tipo === 'adquirente' && PRE_PAGO.test(p.descricao))
        adquirentesOnline += centavos(p.valor)
      if (p.tipo === 'nao_classificado') {
        divergencias.push(`Forma de pagamento sem classificação: "${p.descricao}".`)
      }
    }
    const somaPagamentos =
      porTipo.online + porTipo.adquirente + porTipo.offline + porTipo.nao_classificado
    if (somaPagamentos !== centavos(totalPago)) {
      divergencias.push(
        `Soma das formas de pagamento (${brl(somaPagamentos)}) diferente do total pago (${brl(centavos(totalPago))}).`
      )
    }
    const checkPagamentos = divergencias.length === 0

    let somaDescontos = 0
    for (const d of listaDescontos) {
      if (d.valor === null) divergencias.push(`Desconto sem valor: "${d.descricao}".`)
      else somaDescontos += centavos(d.valor)
    }
    const descontosSemValor = listaDescontos.some((d) => d.valor === null)
    if (somaDescontos !== centavos(descontoTotal)) {
      divergencias.push(
        `Soma dos descontos (${brl(somaDescontos)}) diferente do desconto total (${brl(centavos(descontoTotal))}).`
      )
    }
    const checkDescontos = !descontosSemValor && somaDescontos === centavos(descontoTotal)

    // Descontos parceiro: só conta em pedido com forma ONLINE VR ou OFFLINE; nesse caso
    // sai do Online do pedido, se houver parte ONLINE. O 99Food tem regra própria, abaixo.
    // No iFood vale só o benefício ao cliente, que vem nas formas de pagamento. O
    // `incentivo_parceiro` (usado pelo legado) soma também o frete da loja que o iFood
    // banca, e esse não está na conta do cliente (devolutiva de 22/12/2026, RN-10).
    const incentivo = numero(raw.incentivo_parceiro)
    const beneficio = origemChave.startsWith('ifood')
      ? reais(
          pagamentos
            .filter((p) => BENEFICIO_IFOOD.test(p.descricao))
            .reduce((soma, p) => soma + centavos(p.valor ?? 0), 0)
        )
      : incentivo
    const tipos = new Set(pagamentos.map((p) => p.tipo))
    const e99Food = origemChave === ORIGEM_99FOOD
    // 99Food pago com vale: o incentivo da 99 vem em parcelas com o MESMO nome do vale. O
    // que a operadora do vale registra é o total das parcelas − incentivo + taxa de serviço
    // (devolutiva de 22/12/2026, RN-10). Com parte ONLINE junto não dá para saber em qual
    // forma o incentivo veio: não abate (nenhum caso visto).
    const taxaServico99 = listaDescontos
      .filter((d) => TAXA_SERVICO_99.test(d.descricao))
      .reduce((soma, d) => soma + centavos(d.valor ?? 0), 0)
    const abatimentoAdquirentes =
      e99Food && adquirentesOnline > 0 && !tipos.has('online')
        ? Math.min(adquirentesOnline, Math.max(0, centavos(incentivo) - taxaServico99))
        : 0
    const descontoDoBeneficio =
      !e99Food && beneficio > 0 && (tipos.has('adquirente') || tipos.has('offline')) ? beneficio : 0
    const descontoParceiro = e99Food ? reais(abatimentoAdquirentes) : descontoDoBeneficio
    // Offline com entregador do parceiro: o dinheiro vem no repasse, não fica na loja
    // (RN-13). Sem entregador informado (ex.: pedido manual) conta como entrega própria.
    const entreguePor = texto(raw.entregue_por)
    const entregaParceiro = ENTREGADOR_PARCEIRO.has((entreguePor ?? '').trim().toUpperCase())
    const abatimentoOnline = tipos.has('online') ? descontoDoBeneficio : 0

    return {
      id,
      // n_pedido às vezes vem como número — o legado já tratava (GetJsonStr).
      n_pedido: texto(raw.n_pedido) ?? '',
      data: (criacao ?? acao ?? '').slice(0, 10),
      data_de_criacao: criacao,
      data_de_acao: acao,
      n_parceiro: texto(raw.n_parceiro),
      n_conta: texto(raw.n_conta),
      cpf_cliente: texto(raw.cpf_cliente),
      nome_cliente: texto(raw.nome_cliente),
      quantidade_pedidos:
        texto(raw.quantidade_pedidos) === null ? null : numero(raw.quantidade_pedidos),
      email_cliente: texto(raw.email_cliente),
      telefone_cliente: texto(raw.telefone_cliente),
      street_name: texto(raw.street_name),
      street_number: texto(raw.street_number),
      reference: texto(raw.reference),
      retirada: texto(raw.retirada),
      confirmado_por: texto(raw.confirmado_por),
      cancelado_por: texto(raw.cancelado_por),
      origem,
      status_do_pedido: status,
      tipo_entrega: texto(raw.tipo_entrega),
      entregue_por: entreguePor,
      nome_loja: texto(raw.nome_loja),
      valor_do_pedido: numero(raw.valor_do_pedido),
      valor_da_entrega: numero(raw.valor_da_entrega),
      total_pago: totalPago,
      desconto_total: descontoTotal,
      incentivo_parceiro: incentivo,
      forma_de_pagamentos: formaPgto,
      descontos: descontosTxt,
      pagamentos,
      lista_descontos: listaDescontos,
      total_pago_online: reais(porTipo.online),
      total_pago_adquirentes_online: reais(adquirentesOnline - abatimentoAdquirentes),
      total_pago_adquirentes_offline: reais(porTipo.adquirente - adquirentesOnline),
      total_pago_offline: reais(porTipo.offline),
      total_pago_offline_parceiro: entregaParceiro ? reais(porTipo.offline) : 0,
      total_nao_classificado: reais(porTipo.nao_classificado),
      total_de_descontos: reais(somaDescontos),
      desconto_parceiro: descontoParceiro,
      abatimento_online: abatimentoOnline,
      abatimento_adquirentes: reais(abatimentoAdquirentes),
      cancelado: status === STATUS_CANCELADO,
      venda_concluida: status !== null && STATUS_CONCLUIDOS.has(status),
      check_pagamentos: checkPagamentos,
      check_descontos: checkDescontos,
      divergencias,
    }
  }

  // ─── Mascaramento (sem `fechamento-maestro.ver-dados-cliente`) ───────────────
  // Mesma regra do Reports Maestro.

  const OCULTO = '***'

  /** "12345678901" → "***.456.789-**". Fora do formato de CPF, oculta tudo. */
  function mascararCpf(v: string): string {
    const d = v.replace(/\D/g, '')
    return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : OCULTO
  }

  /** "joao.silva@gmail.com" → "jo***@gmail.com" (usuário curto: só a 1ª letra). */
  function mascararEmail(v: string): string {
    const arroba = v.lastIndexOf('@')
    if (arroba < 1) return OCULTO
    return `${v.slice(0, arroba > 2 ? 2 : 1)}***${v.slice(arroba)}`
  }

  /** "11987654321" → "(11) *****-4321"; sem DDD reconhecível, só os 4 últimos dígitos. */
  function mascararTelefone(v: string): string {
    let d = v.replace(/\D/g, '')
    if (d.length < 8) return OCULTO
    if (d.startsWith('55') && d.length >= 12) d = d.slice(2)
    const fim = d.slice(-4)
    return (d.length === 10 || d.length === 11) && !d.startsWith('0')
      ? `(${d.slice(0, 2)}) *****-${fim}`
      : `*****-${fim}`
  }

  /** Nome do cliente e nome da rua ficam: é por eles que se acha o pedido de uma reclamação. */
  function mascarar(p: PedidoFechamento): PedidoFechamento {
    return {
      ...p,
      cpf_cliente: p.cpf_cliente && mascararCpf(p.cpf_cliente),
      email_cliente: p.email_cliente && mascararEmail(p.email_cliente),
      telefone_cliente: p.telefone_cliente && mascararTelefone(p.telefone_cliente),
      street_number: p.street_number && OCULTO,
      reference: p.reference && OCULTO,
    }
  }

  /** Mensagem que a API devolve no corpo de um erro (`{ "detail": "..." }`), se houver. */
  async function detalheDoErro(r: Response): Promise<string> {
    try {
      const corpo = (await r.json()) as { detail?: unknown }
      return typeof corpo.detail === 'string' ? ` ${corpo.detail}` : ''
    } catch {
      return ''
    }
  }

  interface Resposta {
    pedidos: PedidoFechamento[]
    /** `true` quando CPF, e-mail, telefone e endereço vieram mascarados. */
    dadosClienteMascarados: boolean
  }

  const __giaHandler = defineHandler<Body, Resposta>(async (ctx) => {
    await ctx.requirePermission('fechamento-maestro.ler')
    const empresaId = Number(ctx.body.empresaId)
    if (!Number.isInteger(empresaId)) throw new HttpError(422, 'Informe a loja.')
    await ctx.requireEmpresa(empresaId)
    const { de, ate } = validarPeriodo(ctx.body.de, ctx.body.ate)
    const verDados = await ctx.hasPermission('fechamento-maestro.ver-dados-cliente')

    const empresa = (await ctx.empresas()).find((e) => e.id === empresaId)
    // Só a loja com CNPJ (`tipoRegistro === 'empresa'`) — mesma regra de lojas.ts.
    if (!empresa || empresa.tipoRegistro !== 'empresa')
      throw new HttpError(404, 'Loja não encontrada.')
    const locRef = numeroDaLoja(empresa)
    if (!locRef) {
      throw new HttpError(
        422,
        `A loja "${empresa.nome}" não tem número de loja no cadastro (vínculo com a BI do Simphony).`
      )
    }

    // O cadastro carrega enquanto a API (bem mais lenta) responde.
    const formasVrPromise = carregarFormasOnlineVr()
    // Sem isto, um erro do banco antes da API terminar viraria "unhandled rejection".
    formasVrPromise.catch(() => {})

    // A credencial é a da rede da loja: a API só conhece o NÚMERO dela, e ele se repete
    // entre as redes do portal. Sem `empresaId`, uma loja 01 de outra rede receberia os
    // pedidos da 01 do grupo; com ele, rede sem credencial própria dá 503.
    const { baseUrl, token } = await ctx.credencial(INTEGRACAO, { empresaId })
    const base = baseUrl.replace(/\/+$/, '')
    const qs = new URLSearchParams({ loc_ref: locRef, start_date: de, end_date: ate })

    let r: Response
    try {
      r = await fetch(`${base}/Delivery/?${qs}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (e) {
      if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
        throw new HttpError(
          504,
          'A API de delivery demorou demais para responder. Tente um período menor.'
        )
      }
      throw e
    }
    if (!r.ok) {
      throw new HttpError(502, `A API de delivery respondeu ${r.status}.${await detalheDoErro(r)}`)
    }

    const json = (await r.json()) as { data?: unknown }
    // 200 sem a lista `data` é falha, não "zero pedidos".
    if (!json || !Array.isArray(json.data)) {
      throw new HttpError(502, 'A API de delivery devolveu um formato inesperado.')
    }

    const formasVr = await formasVrPromise
    const pedidos: PedidoFechamento[] = []
    for (const raw of json.data as Record<string, unknown>[]) {
      const p = raw && typeof raw === 'object' ? conciliar(raw, formasVr) : null
      if (p) pedidos.push(verDados ? p : mascarar(p))
    }
    pedidos.sort((a, b) => (a.data_de_criacao ?? '').localeCompare(b.data_de_criacao ?? ''))
    return { pedidos, dadosClienteMascarados: !verDados }
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

// ─── src/server/lojas.ts ────────────────────────────────────────────────
__giaHandlers["lojas"] = (() => {

  // Lojas que o usuário pode consultar: todas as Empresas do escopo dele com
  // `tipoRegistro === 'empresa'` (a loja, com CNPJ). Propriedades (escritório,
  // centro de distribuição — sem CNPJ próprio) ficam de fora.
  //
  // O número da loja (`loc_ref` da API de delivery) vem primeiro do vínculo com a
  // BI do Simphony (`locRefs.BIAPI`) e, na falta, do nome da Empresa
  // ("01.CB GOIANIA"). Loja sem número aparece mesmo assim, com `locRef: null` —
  // a pesquisa dela devolve um aviso claro (ver fechamento.ts).
  //
  // REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. `numeroDaLoja`
  // se repete em fechamento.ts de propósito.

  interface Loja {
    empresaId: number
    nome: string
    locRef: string | null
    ativo: boolean
  }

  /**
   * Número da loja com 2 dígitos — o `loc_ref` da API. Sai primeiro do vínculo com a
   * BI do Simphony (`locRefs.BIAPI` começa sempre pelo número: "01 CB Go", "17. CB R",
   * "13CBMa", "65"); o nome da Empresa ("01.CB GOIANIA") fica de reserva.
   */
  function numeroDaLoja(e: { nome: string; locRefs: Record<string, string> }): string | null {
    const m = /^\s*(\d{1,4})/.exec(e.locRefs?.BIAPI ?? '') ?? /^\s*(\d{1,4})\s*\./.exec(e.nome)
    return m ? String(Number(m[1])).padStart(2, '0') : null
  }

  const __giaHandler = defineHandler<Record<string, never>, Loja[]>(async (ctx) => {
    await ctx.requirePermission('fechamento-maestro.ler')
    // ctx.empresas() já vem recortado pelo escopo; a checagem explícita deixa o
    // "ONDE" visível aqui e no gia validate.
    const escopo = await ctx.empresaScope()
    const lojas: Loja[] = []
    for (const e of await ctx.empresas()) {
      if (!escopo.all && !escopo.empresaIds.includes(e.id)) continue
      if (e.tipoRegistro !== 'empresa') continue
      lojas.push({ empresaId: e.id, nome: e.nome, locRef: numeroDaLoja(e), ativo: e.ativo })
    }
    return lojas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
  })


  return __giaHandler
})() as ServerHandler<unknown, unknown>

const __MODULE_ID = "fechamento-maestro"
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
