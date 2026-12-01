import { ChevronRight, ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { Button } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { quantosItens } from '../helpers'
import type { CategoriaDe, LinhaDe } from '../hooks/use-arvore'
import { Dica } from './Dica'

// As peças da árvore por categoria das tabelas do Plano Comparativo — o mesmo desenho da
// árvore do Plano Consolidado e do Plano Individual (R11): a célula do Item (categoria com o
// chevron, item recuado), o cabeçalho da categoria no cartão do celular e o botão que abre
// ou fecha todas as categorias.

const BOTAO_TOOLBAR = 'px-2.5 @max-lg:px-4 @5xl:px-4 [@media(hover:none)]:px-4'
const ROTULO_TOOLBAR = '@lg:hidden @5xl:inline [@media(hover:none)]:inline'

/** A célula da coluna Item: a categoria (com o chevron) ou o item (recuado). */
export function CelulaItem<T extends { descricao: string }>({
  linha,
  onAlternar,
  detalhe,
}: {
  linha: LinhaDe<T>
  onAlternar: (num: string) => void
  /** Texto depois do número de itens, na linha do grupo (ex.: o faturamento da loja). */
  detalhe?: (grupo: CategoriaDe<T>) => string
}) {
  if (linha.tipo === 'item')
    return <span className="block truncate pl-7">{linha.item.descricao}</span>
  const c = linha.categoria
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <button
        type="button"
        className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={linha.aberta}
        aria-label={`${linha.aberta ? 'Fechar' : 'Abrir'} ${c.nome}`}
        onClick={(e) => {
          e.stopPropagation()
          onAlternar(c.num)
        }}
      >
        <ChevronRight
          className={cn(
            'h-4 w-4 transition-transform duration-fast ease-default',
            linha.aberta && 'rotate-90'
          )}
        />
      </button>
      <span className="truncate font-semibold text-foreground">{c.nome}</span>
      <span className="shrink-0 text-xs font-normal text-muted-foreground">
        {quantosItens(c.itens.length)}
        {detalhe && ` · ${detalhe(c)}`}
      </span>
    </span>
  )
}

/** O cabeçalho da categoria no cartão do celular, com Abrir/Fechar (44 px). */
export function CartaoCategoria<T>({
  categoria,
  aberta,
  onAlternar,
  detalhe,
}: {
  categoria: CategoriaDe<T>
  aberta: boolean
  onAlternar: (num: string) => void
  detalhe?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="truncate font-semibold text-foreground">{categoria.nome}</div>
        <div className="text-xs text-muted-foreground">
          {quantosItens(categoria.itens.length)}
          {detalhe && ` · ${detalhe}`}
        </div>
      </div>
      <Button
        variant="ghost"
        className="h-11 shrink-0 px-3"
        aria-expanded={aberta}
        onClick={(e) => {
          e.stopPropagation()
          onAlternar(categoria.num)
        }}
      >
        {aberta ? 'Fechar' : 'Abrir'}
      </Button>
    </div>
  )
}

/** Um botão só: fecha todas as categorias ou, com todas fechadas, abre. */
export function BotaoCategorias({
  todasFechadas,
  onAlternar,
  desligado,
  compacto,
  soIcone = false,
  grupos = 'categorias',
}: {
  todasFechadas: boolean
  onAlternar: () => void
  desligado: boolean
  compacto: boolean
  /** Só o ícone com mouse (o rótulo fica no toque), para a barra caber numa linha. */
  soIcone?: boolean
  /** O que são os grupos, na dica (“categorias”, “lojas”). */
  grupos?: string
}) {
  return (
    <Dica
      content={
        todasFechadas
          ? `Abrir todas as ${grupos}`
          : grupos === 'categorias'
            ? 'Fechar todas as categorias: só as categorias e o total de cada uma'
            : `Fechar todas as ${grupos}`
      }
    >
      <Button
        variant={todasFechadas ? 'default' : 'outline'}
        className={cn(BOTAO_TOOLBAR, compacto && 'h-11')}
        aria-label={todasFechadas ? 'Abrir todas' : 'Fechar todas'}
        aria-pressed={todasFechadas}
        disabled={desligado}
        onClick={onAlternar}
      >
        {todasFechadas ? (
          <ChevronsUpDown className="h-4 w-4" />
        ) : (
          <ChevronsDownUp className="h-4 w-4" />
        )}
        <span className={soIcone ? 'hidden [@media(hover:none)]:inline' : ROTULO_TOOLBAR}>
          {todasFechadas ? 'Abrir todas' : 'Fechar todas'}
        </span>
      </Button>
    </Dica>
  )
}
