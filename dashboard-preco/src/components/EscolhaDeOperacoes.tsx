import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronRight, Store } from 'lucide-react'
import { Badge, Button, Checkbox, Input, SegmentedControl } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { ehDeTeste } from '../helpers'
import { Dica } from './Dica'

// Escolha das operações da barra de filtros — quais operações entram no painel.
//
// DERIVADO (não é cópia — padrão 16) de dashboard-contas/src/components/SeletorDeOperacoes.tsx:
// o mesmo painel (busca, Por operação / Por estado / Por região, Selecionar todas, painel
// por portal com a altura pela sobra da tela), SEM o interruptor "Consolidar matriz e
// filiais" (decisão do usuário, 30/11/2026: o plano de preço é por operação). Por ser outro
// componente, leva outro nome. Tooltip pelo `Dica` (padrão 2).
//
// A lista é o escopo do usuário (`ctx.operacoes()`, handler `operacoes`). Cada clique escreve
// no RASCUNHO; quem busca é o botão Pesquisar.

export interface OperacaoDaEscolha {
  ref: string
  nome: string
  /** Sigla do estado; vazio quando o cadastro não informa. */
  estado?: string
  /** Região da rede (`regiaoCb`); vazio quando o cadastro não informa. */
  regiao?: string
}

interface Props {
  operacoes: OperacaoDaEscolha[]
  marcadas: ReadonlySet<string>
  onChange: (marcadas: Set<string>) => void
  /** Botão com 44 px de altura (celular). */
  compacto?: boolean
  carregando?: boolean
}

type Modo = 'OPERACAO' | 'ESTADO' | 'REGIAO'

const LARGURA = 340
const SEM_ESTADO = 'Sem estado'
const SEM_REGIAO = 'Sem região'
const ORDEM = new Intl.Collator('pt-BR', { numeric: true })
const INTEIRO = new Intl.NumberFormat('pt-BR')

function plural(n: number, singular: string, plurais: string): string {
  return `${INTEIRO.format(n)} ${n === 1 ? singular : plurais}`
}

function chaveDoGrupo(o: OperacaoDaEscolha, modo: Modo): string {
  if (modo === 'ESTADO') return o.estado || SEM_ESTADO
  return o.regiao || SEM_REGIAO
}

/** Agrupa mantendo "Sem estado"/"Sem região" por último. */
function agrupar(ops: OperacaoDaEscolha[], modo: Modo) {
  const mapa = new Map<string, OperacaoDaEscolha[]>()
  for (const o of ops) {
    const chave = chaveDoGrupo(o, modo)
    const lista = mapa.get(chave)
    if (lista) lista.push(o)
    else mapa.set(chave, [o])
  }
  return [...mapa.entries()]
    .map(([nome, membros]) => ({ nome, membros }))
    .sort((a, b) => {
      const semA = a.nome === SEM_ESTADO || a.nome === SEM_REGIAO
      const semB = b.nome === SEM_ESTADO || b.nome === SEM_REGIAO
      if (semA !== semB) return semA ? 1 : -1
      return ORDEM.compare(a.nome, b.nome)
    })
}

export function EscolhaDeOperacoes({
  operacoes,
  marcadas,
  onChange,
  compacto = false,
  carregando = false,
}: Props) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [modo, setModo] = useState<Modo>('OPERACAO')
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set())
  const gatilho = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)
  const [caixa, setCaixa] = useState<{ top: number; left: number; altura: number } | null>(null)

  const marcadasAgora = operacoes.filter((o) => marcadas.has(o.ref))
  const rascunho = new Set(marcadasAgora.map((o) => o.ref))
  // O "todas" é o das operações de verdade: a de teste não entra no lote.
  const deVerdade = operacoes.filter((o) => !ehDeTeste(o))
  const todas = deVerdade.length > 0 && deVerdade.every((o) => rascunho.has(o.ref))

  function abrir() {
    setBusca('')
    setExpandidos(new Set())
    setAberto(true)
  }

  useLayoutEffect(() => {
    if (!aberto) return
    const r = gatilho.current?.getBoundingClientRect()
    if (!r) return
    const top = r.bottom + 8
    setCaixa({
      top,
      left: Math.max(8, Math.min(r.left, window.innerWidth - LARGURA - 8)),
      // A altura é a que SOBRA abaixo do botão: no celular o rodapé caía para fora da tela.
      altura: Math.max(260, window.innerHeight - top - 8),
    })
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    function foraDaqui(e: MouseEvent) {
      const alvo = e.target as Node
      if (painel.current?.contains(alvo) || gatilho.current?.contains(alvo)) return
      setAberto(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    // A posição é medida ao abrir: girar o celular com ele aberto o deixaria cortado.
    function fechar() {
      setAberto(false)
    }
    document.addEventListener('mousedown', foraDaqui, true)
    document.addEventListener('keydown', escape, true)
    window.addEventListener('resize', fechar)
    return () => {
      document.removeEventListener('mousedown', foraDaqui, true)
      document.removeEventListener('keydown', escape, true)
      window.removeEventListener('resize', fechar)
    }
  }, [aberto])

  const ordenadas = [...operacoes].sort((a, b) => ORDEM.compare(a.nome, b.nome))
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const visiveis = termo
    ? ordenadas.filter((o) =>
        `${o.nome} ${o.ref} ${o.estado ?? ''} ${o.regiao ?? ''}`
          .toLocaleLowerCase('pt-BR')
          .includes(termo)
      )
    : ordenadas
  const grupos = modo === 'OPERACAO' ? [] : agrupar(visiveis, modo)

  function alternar(ref: string) {
    const proximo = new Set(rascunho)
    if (proximo.has(ref)) proximo.delete(ref)
    else proximo.add(ref)
    onChange(proximo)
  }

  /** Marca o grupo inteiro (só as de verdade) ou, já cheio, desmarca todas dele. */
  function alternarGrupo(membros: OperacaoDaEscolha[]) {
    const proximo = new Set(rascunho)
    const deVerdadeNoGrupo = membros.filter((m) => !ehDeTeste(m))
    const alvos = deVerdadeNoGrupo.length > 0 ? deVerdadeNoGrupo : membros
    const cheio = alvos.every((m) => proximo.has(m.ref))
    if (cheio) for (const m of membros) proximo.delete(m.ref)
    else for (const m of alvos) proximo.add(m.ref)
    onChange(proximo)
  }

  function alternarExpansao(nome: string) {
    setExpandidos((atual) => {
      const proximo = new Set(atual)
      if (proximo.has(nome)) proximo.delete(nome)
      else proximo.add(nome)
      return proximo
    })
  }

  // Seleção que é exatamente um estado (ou uma região) inteiro: o botão diz qual.
  const grupoInteiro = (campo: 'estado' | 'regiao') => {
    const valores = new Set(marcadasAgora.map((o) => o[campo] ?? ''))
    if (valores.size !== 1) return null
    const [valor] = valores
    if (!valor) return null
    const doGrupo = operacoes.filter((o) => (o[campo] ?? '') === valor)
    return doGrupo.length === rascunho.size && doGrupo.every((o) => rascunho.has(o.ref))
      ? valor
      : null
  }
  const regiaoInteira = marcadasAgora.length > 1 ? grupoInteiro('regiao') : null
  const estadoInteiro = marcadasAgora.length > 1 && !regiaoInteira ? grupoInteiro('estado') : null
  const grupo = regiaoInteira ?? estadoInteiro
  const quantas = plural(marcadasAgora.length, 'operação', 'operações')
  const rotulo =
    operacoes.length === 0
      ? carregando
        ? 'Carregando operações…'
        : 'Sem operações'
      : marcadasAgora.length === 0
        ? 'Selecionar operações'
        : todas && marcadasAgora.length === deVerdade.length
          ? 'Todas as operações'
          : marcadasAgora.length === 1
            ? marcadasAgora[0]!.nome
            : grupo
              ? `${grupo} · ${quantas}`
              : quantas
  // O rótulo curto entra quando o botão fica estreito (barra enxuta em área apertada);
  // a dica traz sempre a frase inteira.
  const rotuloCurto =
    operacoes.length === 0 || marcadasAgora.length === 0
      ? 'Operações'
      : todas && marcadasAgora.length === deVerdade.length
        ? 'Todas'
        : marcadasAgora.length === 1
          ? marcadasAgora[0]!.nome
          : grupo
            ? `${grupo} · ${INTEIRO.format(marcadasAgora.length)}`
            : quantas

  function linhaOperacao(o: OperacaoDaEscolha, recuo = false) {
    return (
      // A linha é o `<label>` do próprio Checkbox (que já é um `<button>`).
      <div
        key={o.ref}
        className={cn(
          'flex items-center rounded-md px-2 transition-colors duration-fast ease-default hover:bg-muted',
          recuo && 'ml-[3.375rem]'
        )}
      >
        <Checkbox
          checked={rascunho.has(o.ref)}
          onCheckedChange={() => alternar(o.ref)}
          className="min-w-0 flex-1 py-2"
          label={<span className="min-w-0 truncate">{o.nome}</span>}
        />
        {!recuo && (o.regiao || o.estado) && (
          <Badge variant="secondary" className="ml-2 shrink-0 px-1.5 py-0 text-[10px]">
            {modo === 'ESTADO' ? o.estado || o.regiao : o.regiao || o.estado}
          </Badge>
        )}
      </div>
    )
  }

  return (
    <>
      <Dica content={rotulo}>
        <Button
          ref={gatilho}
          // Azul (`default`), como o seletor de loja do Plano de Adega (usuário, 30/11/2026).
          variant="default"
          // O `Button` embrulha os filhos num `<span>` com `min-width: auto`: o
          // `[&>span]:min-w-0` é o que deixa o `truncate` do rótulo agir.
          // `@container`: o rótulo troca pela largura do próprio botão.
          className={cn(
            '@container w-full justify-between gap-2 overflow-hidden [&>span]:w-full [&>span]:min-w-0',
            compacto ? 'h-11' : 'h-10'
          )}
          onClick={() => (aberto ? setAberto(false) : abrir())}
          disabled={operacoes.length === 0}
          aria-expanded={aberto}
          aria-label={`Operações: ${rotulo}`}
        >
          <Store className="h-4 w-4 shrink-0" />
          <span className="hidden min-w-0 flex-1 truncate text-left @[12.5rem]:block">
            {rotulo}
          </span>
          <span className="block min-w-0 flex-1 truncate text-left @[12.5rem]:hidden">
            {rotuloCurto}
          </span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 transition-transform duration-fast ease-default',
              aberto && 'rotate-180'
            )}
          />
        </Button>
      </Dica>

      {aberto &&
        caixa &&
        createPortal(
          <div
            ref={painel}
            style={{
              top: caixa.top,
              left: caixa.left,
              width: Math.min(LARGURA, window.innerWidth - 16),
              maxHeight: caixa.altura,
            }}
            className="fixed z-[70] flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-lg"
            role="dialog"
            aria-label="Escolher as operações"
            // Contorno do `Checkbox` do SDK (Q-05 do dashboard-plano-adega): na caixa com "−"
            // (Selecionar todas, estado, região), o clique troca o "−" pelo "✓"; o elemento
            // clicado sai da página e o `<label>` em volta repete o clique na caixa — marcava
            // tudo e desmarcava em seguida. Clique DENTRO da caixa já foi tratado pelo onClick
            // dela: sem o `preventDefault`, o label não o repete. Clique no texto continua
            // passando pelo label (não entra aqui) e marca uma vez.
            onClickCapture={(e) => {
              if ((e.target as Element).closest('button[role="checkbox"]')) e.preventDefault()
            }}
          >
            <div className="flex shrink-0 flex-col gap-2 border-b border-border p-2">
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome, código, estado ou região…"
                aria-label="Buscar operação"
              />
              <SegmentedControl<Modo>
                value={modo}
                onChange={setModo}
                ariaLabel="Agrupar operações"
                className="grid w-full grid-cols-3 *:justify-center"
                options={[
                  { value: 'OPERACAO', label: 'Por operação' },
                  { value: 'ESTADO', label: 'Por estado' },
                  { value: 'REGIAO', label: 'Por região' },
                ]}
              />
            </div>

            <div className="shrink-0 border-b border-border px-4">
              <Checkbox
                checked={todas ? true : rascunho.size > 0 ? 'indeterminate' : false}
                onCheckedChange={() =>
                  onChange(
                    todas
                      ? new Set()
                      : // A de teste já marcada à mão continua marcada.
                        new Set([...deVerdade.map((o) => o.ref), ...rascunho])
                  )
                }
                className="w-full py-2.5"
                label={<span className="font-medium">Selecionar todas</span>}
              />
            </div>

            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
              {visiveis.length === 0 && (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  Nenhuma operação encontrada.
                </p>
              )}

              {modo === 'OPERACAO' && visiveis.map((o) => linhaOperacao(o))}

              {modo !== 'OPERACAO' &&
                grupos.map((g) => {
                  const marcadosNoGrupo = g.membros.filter((m) => rascunho.has(m.ref)).length
                  const estadoDoGrupo =
                    marcadosNoGrupo === 0
                      ? false
                      : marcadosNoGrupo === g.membros.length
                        ? true
                        : ('indeterminate' as const)
                  // Com busca, o grupo abre sozinho: quem procurou quer ver quem casou.
                  const expandido = termo !== '' || expandidos.has(g.nome)
                  return (
                    <div key={g.nome} className="flex flex-col">
                      <div className="flex items-center gap-1 rounded-md px-1 transition-colors duration-fast ease-default hover:bg-muted">
                        <button
                          type="button"
                          onClick={() => alternarExpansao(g.nome)}
                          aria-expanded={expandido}
                          aria-label={`${expandido ? 'Recolher' : 'Ver'} as operações de ${g.nome}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                        >
                          <ChevronRight
                            className={cn(
                              'h-4 w-4 transition-transform duration-fast ease-default',
                              expandido && 'rotate-90'
                            )}
                          />
                        </button>
                        <Checkbox
                          checked={estadoDoGrupo}
                          onCheckedChange={() => alternarGrupo(g.membros)}
                          className="min-w-0 flex-1 py-2"
                          label={<span className="min-w-0 truncate font-medium">{g.nome}</span>}
                        />
                        <span className="ml-auto shrink-0 pr-2 text-xs tabular-nums text-muted-foreground">
                          {marcadosNoGrupo} de {g.membros.length}
                        </span>
                      </div>
                      {expandido && g.membros.map((o) => linhaOperacao(o, true))}
                    </div>
                  )
                })}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/40 p-2">
              <span className="text-xs text-muted-foreground">
                {rascunho.size === 0
                  ? 'Marque ao menos uma operação'
                  : todas
                    ? 'Todas marcadas'
                    : `${rascunho.size} de ${operacoes.length}`}
              </span>
              <span className="text-xs text-muted-foreground">Use Pesquisar para buscar.</span>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
