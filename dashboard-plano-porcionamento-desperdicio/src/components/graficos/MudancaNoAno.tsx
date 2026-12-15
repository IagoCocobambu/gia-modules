// Componente deste módulo: o SDK não tem gráfico
// (plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md). Escolha do usuário em
// 15/12/2026: a variante D+E de docs/artefatos/desperdicio-ano-a-ano-variantes.html
// (docs/conceito.md §23).
import { useState, type ReactNode } from 'react'
import { SegmentedControl } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { COR } from '../../graficos'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { DicaGrafico, LinhaDica } from './DicaGrafico'

// O que mudou de um ano para o outro: os dois totais em cima e, embaixo, quanto cada conta (ou
// cada loja) subiu ou caiu.
//
// O eixo é o meio: barra para a DIREITA e vermelha = desperdiçou mais; para a ESQUERDA e verde =
// desperdiçou menos. O lado, a cor e o sinal escrito dizem o mesmo: sem o lado, uma barra de
// "R$ 49 mil" não dizia se era queda ou aumento (observação do usuário na proposta B).
//
// As linhas de Contas somam exatamente a diferença dos totais de cima. Em Lojas, o placar conta
// todas as comparáveis, e as linhas mostram só as pontas.

export interface LinhaDaMudanca {
  chave: string
  rotulo: string
  anterior: number
  atual: number
  detalhe?: string
}

export type VisaoDaMudanca = 'contas' | 'lojas'

interface Props {
  /** `2025` e `2026`, ou as faixas de meses quando o período cruza o ano. */
  rotuloAnterior: string
  rotuloAtual: string
  anterior: number
  atual: number
  /** Da que mais subiu para a que mais caiu. */
  contas: LinhaDaMudanca[]
  lojas: LinhaDaMudanca[]
  /** Quantas lojas de cada ponta aparecem; `Infinity` = todas. */
  lojasPorPonta: number
  /** As duas pontas lado a lado, quando cabem (tela cheia: sobra altura para a tabela). */
  ladoALado?: boolean
  /** A lista rola por dentro (tela cheia do computador). */
  rolar?: boolean
  /** Embaixo das lojas: quais entram. */
  notaDasLojas: string
  /** Embaixo das duas visões: o que ficou fora da comparação. */
  rodape: ReactNode
  formatar: (v: number) => string
  formatarCurto: (v: number) => string
  /** Com os centavos, na dica do mouse. */
  formatarInteiro: (v: number) => string
  /** Classe do seletor (no celular, largura toda). */
  classeDoSeletor?: string
}

/** Abaixo desta largura, o nome e os números vão para cima da barra. */
const LARGURA_EM_COLUNAS = 480
/** Daqui para cima, as duas pontas das lojas cabem lado a lado. */
const LARGURA_LADO_A_LADO = 1000
/** Quanto de cada metade a maior mudança ocupa. */
const ALCANCE = 49
/** Daqui para cima, "quantas vezes" diz mais que o percentual (+858% = 9,6×). */
const EM_VEZES = 3

const umaCasa = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const sinal = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '')

/** `+12,7%`, `−7,3%`, `9,6×`; sem base no ano anterior, `nova`. */
function variacaoEscrita(anterior: number, atual: number): string {
  if (anterior <= 0) return atual > 0 ? 'nova' : '—'
  const razao = atual / anterior
  if (razao >= EM_VEZES) return `${umaCasa.format(razao)}×`
  const pct = Math.round((razao - 1) * 1000) / 10
  return `${sinal(pct)}${umaCasa.format(Math.abs(pct))}%`
}

const corDoSentido = (dif: number) =>
  dif > 0 ? COR.negativa : dif < 0 ? 'var(--color-success)' : COR.apagada
const classeDoSentido = (dif: number) =>
  dif > 0 ? 'text-destructive' : dif < 0 ? 'text-success' : 'text-muted-foreground'

export function MudancaNoAno(p: Props) {
  const [visao, setVisao] = useState<VisaoDaMudanca>('contas')
  const { ref, largura } = useTamanho<HTMLDivElement>()
  const [dica, setDica] = useState<{ x: number; y: number; linha: LinhaDaMudanca } | null>(null)
  const linhas = visao === 'contas' ? p.contas : p.lojas
  useAnimarMarcas(ref, largura > 0, linhas)

  const dif = (l: { anterior: number; atual: number }) => l.atual - l.anterior
  const comSinal = (v: number) => `${sinal(v)}${p.formatarCurto(Math.abs(v))}`
  const maior = Math.max(1, ...linhas.map((l) => Math.abs(dif(l))))
  const emColunas = largura >= LARGURA_EM_COLUNAS
  const grade =
    'grid grid-cols-[minmax(0,min(11rem,28%))_minmax(0,1fr)_7.75rem_4.25rem_3.25rem] items-center gap-x-2.5'

  const subiram = p.lojas.filter((l) => dif(l) > 0)
  const cairam = p.lojas.filter((l) => dif(l) < 0)
  // As pontas: as que mais subiram, e as que mais caíram (a maior queda primeiro).
  const pontas =
    visao === 'contas'
      ? [{ titulo: null, linhas: p.contas }]
      : [
          { titulo: 'As que mais subiram', linhas: subiram.slice(0, p.lojasPorPonta) },
          { titulo: 'As que mais caíram', linhas: [...cairam].reverse().slice(0, p.lojasPorPonta) },
        ].filter((g) => g.linhas.length > 0)

  const barra = (l: LinhaDaMudanca) => {
    const d = dif(l)
    const tamanho = (Math.abs(d) / maior) * ALCANCE
    return (
      <div className={cn('relative', emColunas ? 'h-full' : 'h-4')} aria-hidden>
        <span
          data-marca="barra"
          data-origem={d < 0 ? 'right' : 'left'}
          className={cn(
            'absolute top-1/2 -mt-1.5 h-3',
            d < 0 ? 'rounded-l-[4px]' : 'rounded-r-[4px]'
          )}
          style={{
            left: `${d < 0 ? 50 - tamanho : 50}%`,
            width: `${tamanho}%`,
            background: corDoSentido(d),
          }}
        />
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-muted-foreground" />
      </div>
    )
  }

  const linha = (l: LinhaDaMudanca) => {
    const d = dif(l)
    const deAte = `${p.formatarCurto(l.anterior)} → ${p.formatarCurto(l.atual)}`
    const escrita = variacaoEscrita(l.anterior, l.atual)
    return (
      <li
        key={l.chave}
        className={cn(
          'border-t border-border [@media(hover:hover)]:hover:bg-muted',
          emColunas ? cn(grade, 'h-7') : 'flex flex-col gap-0.5 py-1.5'
        )}
        onPointerMove={(e) => {
          // No toque, o navegador emula um mouse: a dica abriria sozinha (padrão 2).
          if (e.pointerType !== 'mouse') return
          const caixa = ref.current?.getBoundingClientRect()
          if (caixa) setDica({ x: e.clientX - caixa.left, y: e.clientY - caixa.top, linha: l })
        }}
        onPointerLeave={() => setDica(null)}
      >
        {emColunas ? (
          <>
            <span className="truncate text-foreground">{l.rotulo}</span>
            {barra(l)}
            <span className="whitespace-nowrap tabular-nums text-muted-foreground">{deAte}</span>
            <span
              className={cn('whitespace-nowrap font-semibold tabular-nums', classeDoSentido(d))}
            >
              {comSinal(d)}
            </span>
            <span className="whitespace-nowrap tabular-nums text-muted-foreground">{escrita}</span>
          </>
        ) : (
          <>
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                {l.rotulo}
              </span>
              <span
                className={cn('whitespace-nowrap font-semibold tabular-nums', classeDoSentido(d))}
              >
                {comSinal(d)}
              </span>
              <span className="w-14 whitespace-nowrap tabular-nums text-muted-foreground">
                {escrita}
              </span>
            </span>
            {barra(l)}
          </>
        )}
      </li>
    )
  }

  const duasColunas = !!p.ladoALado && pontas.length === 2 && largura >= LARGURA_LADO_A_LADO
  const titulos = (
    <div className={cn('pb-1 text-[11px] text-muted-foreground', emColunas && grade)} aria-hidden>
      {emColunas && <span>{visao === 'contas' ? 'Conta' : 'Loja'}</span>}
      <div className="flex justify-between gap-1 whitespace-nowrap">
        <span>← menos</span>
        <span>mais →</span>
      </div>
      {emColunas && (
        <>
          <span className="truncate">
            {/* A faixa de meses não cabe na coluna; ela está escrita em cima. */}
            {p.rotuloAtual.length > 4 ? 'Antes → agora' : `${p.rotuloAnterior} → ${p.rotuloAtual}`}
          </span>
          <span>Diferença</span>
          <span>%</span>
        </>
      )}
    </div>
  )
  const total = p.atual - p.anterior
  const comparaveis = subiram.length + cairam.length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
          <span className="text-xs text-muted-foreground">{p.rotuloAnterior}</span>
          <span className="text-base font-semibold text-muted-foreground">
            {p.formatar(p.anterior)}
          </span>
          <span className="text-muted-foreground" aria-hidden>
            →
          </span>
          <span className="text-xs text-muted-foreground">{p.rotuloAtual}</span>
          <span className="text-xl font-semibold text-foreground">{p.formatar(p.atual)}</span>
          <span className={cn('text-sm font-semibold', classeDoSentido(total))}>
            {total > 0 ? '▲ ' : total < 0 ? '▼ ' : ''}
            {variacaoEscrita(p.anterior, p.atual).replace(/^[+−]/, '')}
          </span>
        </p>
        <SegmentedControl<VisaoDaMudanca>
          ariaLabel="Ver a mudança por"
          className={p.classeDoSeletor}
          value={visao}
          onChange={(v) => {
            setDica(null)
            setVisao(v)
          }}
          options={[
            { value: 'contas', label: 'Contas' },
            { value: 'lojas', label: 'Lojas' },
          ]}
        />
      </div>

      {visao === 'lojas' && comparaveis > 0 && (
        <div className="flex flex-col gap-1 text-xs">
          <div className="flex h-2 gap-0.5" aria-hidden>
            {cairam.length > 0 && (
              <span className="rounded-full bg-success" style={{ flexGrow: cairam.length }} />
            )}
            {subiram.length > 0 && (
              <span className="rounded-full bg-destructive" style={{ flexGrow: subiram.length }} />
            )}
          </div>
          <p className="flex flex-wrap justify-between gap-x-3 text-muted-foreground">
            <span>
              <b className="font-semibold tabular-nums text-success">{cairam.length}</b>{' '}
              {cairam.length === 1 ? 'loja desperdiçou' : 'lojas desperdiçaram'} menos
            </span>
            <span>
              <b className="font-semibold tabular-nums text-destructive">{subiram.length}</b>{' '}
              {subiram.length === 1 ? 'loja desperdiçou' : 'lojas desperdiçaram'} mais
            </span>
          </p>
        </div>
      )}

      <div
        className={cn(
          p.rolar && 'custom-scrollbar max-h-[max(9rem,calc(100dvh-38rem))] overflow-y-auto pr-2'
        )}
      >
        <div ref={ref} className="relative text-xs">
          {largura > 0 && linhas.length > 0 && (
            <>
              {!duasColunas && titulos}
              <div className={cn('flex flex-col gap-2', duasColunas && 'grid grid-cols-2 gap-x-8')}>
                {pontas.map((g) => (
                  <div key={g.titulo ?? 'todas'} className="min-w-0">
                    {duasColunas && titulos}
                    {g.titulo && <p className="pb-0.5 font-medium text-foreground">{g.titulo}</p>}
                    <ul aria-label={g.titulo ?? 'Mudança de cada conta'}>{g.linhas.map(linha)}</ul>
                  </div>
                ))}
              </div>
            </>
          )}
          {linhas.length === 0 && (
            <p className="py-4 text-left text-sm text-muted-foreground">
              Nenhuma loja com meses bastantes nos dois anos para comparar.
            </p>
          )}
          {dica && (
            <DicaGrafico x={dica.x} y={dica.y} larguraContainer={largura}>
              <p className="mb-1 font-medium text-foreground">{dica.linha.rotulo}</p>
              <LinhaDica rotulo={p.rotuloAnterior} valor={p.formatarInteiro(dica.linha.anterior)} />
              <LinhaDica rotulo={p.rotuloAtual} valor={p.formatarInteiro(dica.linha.atual)} />
              <LinhaDica
                cor={corDoSentido(dif(dica.linha))}
                rotulo={dif(dica.linha) > 0 ? 'A mais' : 'A menos'}
                valor={`${sinal(dif(dica.linha))}${p.formatarInteiro(Math.abs(dif(dica.linha)))}`}
              />
              {dica.linha.detalhe && (
                <p className="mt-1 text-muted-foreground">{dica.linha.detalhe}</p>
              )}
            </DicaGrafico>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
        {visao === 'lojas' && p.notaDasLojas && <p>{p.notaDasLojas}</p>}
        <p>{p.rodape}</p>
      </div>
    </div>
  )
}
