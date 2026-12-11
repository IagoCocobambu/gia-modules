import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronRight, Store } from 'lucide-react'
import { Badge, Button, Checkbox, Input, SegmentedControl } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { ehDeTeste } from '../helpers'
import type { LojaDoPlano } from '../types'
import { Dica } from './Dica'

// Escolha das LOJAS da barra de filtros — quais lojas entram na consulta.
//
// DERIVADO (não é cópia — padrão 16) de dashboard-plano-adega/src/components/EscolhaDeLojas.tsx:
// o mesmo painel (busca, Por loja / Por região, Selecionar todas, caixas de marcar, painel por
// portal com a altura pela sobra da tela). Muda a chave da loja: aqui é o NÚMERO (o DW não tem o
// id da Empresa, e a `.ler-rede` traz lojas fora do cadastro do usuário), e sai o "Por estado"
// (o DW não tem o estado; a região é a `regiao_cb` dele). Por ser outro componente, leva outro
// nome. Tooltip pelo `Dica` (padrão 2). Contorno do Checkbox do SDK copiado junto (Q-05 do
// dashboard-plano-adega).
//
// Cada clique escreve no RASCUNHO; quem busca é o botão Consultar.

interface Props {
  lojas: LojaDoPlano[]
  marcadas: ReadonlySet<number>
  onChange: (marcadas: Set<number>) => void
  /** Botão com 44 px de altura (celular). */
  compacto?: boolean
  carregando?: boolean
  /** A última consulta foi recusada por falta de loja: borda vermelha. */
  invalid?: boolean
}

type Modo = 'LOJA' | 'REGIAO'

const LARGURA = 340
const SEM_REGIAO = 'Sem região'
const ORDEM = new Intl.Collator('pt-BR', { numeric: true })
const INTEIRO = new Intl.NumberFormat('pt-BR')

function plural(n: number, singular: string, plurais: string): string {
  return `${INTEIRO.format(n)} ${n === 1 ? singular : plurais}`
}

function chaveDoGrupo(l: LojaDoPlano): string {
  return l.regiao || SEM_REGIAO
}

/** Agrupa mantendo "Sem região" por último. */
function agrupar(lojas: LojaDoPlano[]) {
  const mapa = new Map<string, LojaDoPlano[]>()
  for (const l of lojas) {
    const chave = chaveDoGrupo(l)
    const lista = mapa.get(chave)
    if (lista) lista.push(l)
    else mapa.set(chave, [l])
  }
  return [...mapa.entries()]
    .map(([nome, membros]) => ({ nome, membros }))
    .sort((a, b) => {
      const semA = a.nome === SEM_REGIAO
      const semB = b.nome === SEM_REGIAO
      if (semA !== semB) return semA ? 1 : -1
      return ORDEM.compare(a.nome, b.nome)
    })
}

export function EscolhaDeLojasDoPlano({
  lojas,
  marcadas,
  onChange,
  compacto = false,
  carregando = false,
  invalid = false,
}: Props) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [modo, setModo] = useState<Modo>('LOJA')
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set())
  const gatilho = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)
  const [caixa, setCaixa] = useState<{ top: number; left: number; altura: number } | null>(null)

  const marcadasAgora = lojas.filter((l) => marcadas.has(l.numero))
  const rascunho = new Set(marcadasAgora.map((l) => l.numero))
  // O "todas" é o das lojas de verdade: a de teste (999) não entra no lote, como no Plano de
  // Preço (pedido do usuário em 02/12/2026: "ainda está marcando" a 999).
  const deVerdade = lojas.filter((l) => !ehDeTeste(l))
  const todas = deVerdade.length > 0 && deVerdade.every((l) => rascunho.has(l.numero))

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

  const ordenadas = [...lojas].sort((a, b) => ORDEM.compare(a.nome, b.nome))
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const visiveis = termo
    ? ordenadas.filter((l) =>
        `${l.nome} ${l.numero} ${l.regiao}`.toLocaleLowerCase('pt-BR').includes(termo)
      )
    : ordenadas
  const grupos = modo === 'LOJA' ? [] : agrupar(visiveis)

  function alternar(id: number) {
    const proximo = new Set(rascunho)
    if (proximo.has(id)) proximo.delete(id)
    else proximo.add(id)
    onChange(proximo)
  }

  /** Marca o grupo inteiro (só as de verdade) ou, já cheio, desmarca todas dele. */
  function alternarGrupo(membros: LojaDoPlano[]) {
    const proximo = new Set(rascunho)
    const deVerdadeNoGrupo = membros.filter((m) => !ehDeTeste(m))
    const alvos = deVerdadeNoGrupo.length > 0 ? deVerdadeNoGrupo : membros
    const cheio = alvos.every((m) => proximo.has(m.numero))
    if (cheio) for (const m of membros) proximo.delete(m.numero)
    else for (const m of alvos) proximo.add(m.numero)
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

  // Seleção que é exatamente uma região inteira: o botão diz qual.
  const grupoInteiro = (campo: 'regiao') => {
    const valores = new Set(marcadasAgora.map((l) => l[campo]))
    if (valores.size !== 1) return null
    const [valor] = valores
    if (!valor) return null
    const doGrupo = lojas.filter((l) => l[campo] === valor)
    return doGrupo.length === rascunho.size && doGrupo.every((l) => rascunho.has(l.numero))
      ? valor
      : null
  }
  const grupo = marcadasAgora.length > 1 ? grupoInteiro('regiao') : null
  const quantas = plural(marcadasAgora.length, 'loja', 'lojas')
  const rotulo =
    lojas.length === 0
      ? carregando
        ? 'Carregando lojas…'
        : 'Sem lojas com plano'
      : marcadasAgora.length === 0
        ? 'Selecionar lojas'
        : todas
          ? 'Todas as lojas'
          : marcadasAgora.length === 1
            ? marcadasAgora[0]!.nome
            : grupo
              ? `${grupo} · ${quantas}`
              : quantas
  // O rótulo curto entra quando o botão fica estreito (barra em área apertada); a dica traz
  // sempre a frase inteira.
  const rotuloCurto =
    lojas.length === 0 || marcadasAgora.length === 0
      ? 'Lojas'
      : todas
        ? 'Todas'
        : marcadasAgora.length === 1
          ? marcadasAgora[0]!.nome
          : grupo
            ? `${grupo} · ${INTEIRO.format(marcadasAgora.length)}`
            : quantas

  function linhaLoja(l: LojaDoPlano, recuo = false) {
    return (
      // A linha é o `<label>` do próprio Checkbox (que já é um `<button>`).
      <div
        key={l.numero}
        className={cn(
          'flex items-center rounded-md px-2 transition-colors duration-fast ease-default hover:bg-muted',
          recuo && 'ml-[3.375rem]'
        )}
      >
        <Checkbox
          checked={rascunho.has(l.numero)}
          onCheckedChange={() => alternar(l.numero)}
          className="min-w-0 flex-1 py-2"
          label={<span className="min-w-0 truncate">{l.nome}</span>}
        />
        {!recuo && l.regiao && (
          <Badge variant="secondary" className="ml-2 shrink-0 px-1.5 py-0 text-[10px]">
            {l.regiao}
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
          // Azul (`default`), como a escolha das operações do Plano de Preço.
          variant="default"
          // O `Button` embrulha os filhos num `<span>` com `min-width: auto`: o
          // `[&>span]:min-w-0` é o que deixa o `truncate` do rótulo agir.
          // `@container`: o rótulo troca pela largura do próprio botão.
          className={cn(
            '@container w-full justify-between gap-2 overflow-hidden [&>span]:w-full [&>span]:min-w-0',
            compacto ? 'h-11' : 'h-9 [@media(hover:none)]:h-11',
            invalid && 'ring-2 ring-destructive ring-offset-1 ring-offset-surface'
          )}
          onClick={() => (aberto ? setAberto(false) : abrir())}
          disabled={lojas.length === 0}
          aria-expanded={aberto}
          aria-invalid={invalid || undefined}
          aria-label={`Lojas: ${rotulo}`}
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
            className="fixed z-[70] flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-lg animate-in fade-in-0 duration-fast motion-safe:zoom-in-95"
            role="dialog"
            aria-label="Escolher as lojas"
            // Contorno do `Checkbox` do SDK (Q-05): na caixa com "−" (Selecionar todas, estado,
            // região), o clique troca o "−" pelo "✓"; o elemento clicado sai da página e o
            // `<label>` em volta repete o clique na caixa — marcava tudo e desmarcava em
            // seguida. Clique DENTRO da caixa já foi tratado pelo onClick dela: sem o
            // `preventDefault`, o label não o repete. Clique no texto continua passando pelo
            // label (não entra aqui) e marca uma vez.
            onClickCapture={(e) => {
              if ((e.target as Element).closest('button[role="checkbox"]')) e.preventDefault()
            }}
          >
            <div className="flex shrink-0 flex-col gap-2 border-b border-border p-2">
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome, número ou região…"
                aria-label="Buscar loja"
              />
              <SegmentedControl<Modo>
                value={modo}
                onChange={setModo}
                ariaLabel="Agrupar lojas"
                className="grid w-full grid-cols-2 *:justify-center"
                options={[
                  { value: 'LOJA', label: 'Por loja' },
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
                        new Set([...deVerdade.map((l) => l.numero), ...rascunho])
                  )
                }
                className="w-full py-2.5"
                label={<span className="font-medium">Selecionar todas</span>}
              />
            </div>

            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
              {visiveis.length === 0 && (
                <p className="px-2 py-3 text-sm text-muted-foreground">Nenhuma loja encontrada.</p>
              )}

              {modo === 'LOJA' && visiveis.map((l) => linhaLoja(l))}

              {modo !== 'LOJA' &&
                grupos.map((g) => {
                  const marcadosNoGrupo = g.membros.filter((m) => rascunho.has(m.numero)).length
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
                          aria-label={`${expandido ? 'Recolher' : 'Ver'} as lojas de ${g.nome}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground [@media(hover:none)]:h-11 [@media(hover:none)]:w-11"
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
                      {expandido && g.membros.map((l) => linhaLoja(l, true))}
                    </div>
                  )
                })}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted p-2">
              <span className="text-xs text-muted-foreground">
                {rascunho.size === 0
                  ? 'Marque ao menos uma loja'
                  : todas
                    ? 'Todas marcadas'
                    : `${rascunho.size} de ${lojas.length}`}
              </span>
              <span className="text-xs text-muted-foreground">Use Consultar para buscar.</span>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
