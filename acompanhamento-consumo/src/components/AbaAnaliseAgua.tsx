import { useEffect, useMemo, useState } from 'react'
import { Banknote, Droplet, FileText, Store, TrendingUp, type LucideIcon } from 'lucide-react'
import {
  Badge,
  DataReport,
  EmptyState,
  MultiSelect,
  SegmentedControl,
  StatCard,
  useDebouncedValue,
  type ColumnDef,
  type StatCardProps,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useAnaliseAgua, useLojas } from '../api/acompanhamento-consumo'
import { anoAnterior, fmtMes, fmtMoeda, fmtNum, fmtPct, TRACO } from '../helpers'
import { comparar, ehBom, type ModoAnalise, type SerieAgua } from '../regras'
import type { AnaliseAguaLoja, PropsAba } from '../types'
import { Dica } from './Dica'
import { MensagemErro } from './MensagemErro'
import { rotuloDoPeriodo } from './painel-comum'
import { baixarPlanilha, periodoDoArquivo, type ColunaPlanilha } from './planilha-da-aba'

// Aba Análise de Água (R22) — proposta A (docs/artefatos/analise-agua-propostas.html): o
// `DataReport` do SDK com uma linha por loja e uma coluna por série (selo com seta e % em
// cima, "anterior → atual" embaixo), os totais das lojas escolhidas em `StatCard`s e o
// `SegmentedControl` Variação × Redução. A cor diz se foi BOM (no faturamento, subir é bom
// — o legado pintava ao contrário, S15); a seta diz para onde o número foi.

interface Serie {
  id: SerieAgua
  nome: string
  unidade: 'm³' | 'R$'
  icone: LucideIcon
  cor: NonNullable<StatCardProps['iconColor']>
}

const SERIES: Serie[] = [
  { id: 'consumoDiario', nome: 'Consumo do diário', unidade: 'm³', icone: Droplet, cor: 'blue' },
  { id: 'consumoConta', nome: 'Consumo da conta', unidade: 'm³', icone: FileText, cor: 'indigo' },
  { id: 'valorConta', nome: 'Valor da conta', unidade: 'R$', icone: Banknote, cor: 'amber' },
  { id: 'faturamento', nome: 'Faturamento', unidade: 'R$', icone: TrendingUp, cor: 'green' },
]

const NOME_MODO: Record<ModoAnalise, string> = { variacao: 'Variação', reducao: 'Redução' }

/** A regra que a dica e o cabeçalho mostram. */
function formula(modo: ModoAnalise, s: SerieAgua): string {
  if (modo === 'variacao') return '(atual − anterior) ÷ anterior'
  return s === 'faturamento' ? '(atual − anterior) ÷ atual' : '(anterior − atual) ÷ atual'
}

const regra = (s: SerieAgua) => (s === 'faturamento' ? 'subir é bom' : 'cair é bom')

function fmtValor(s: Serie, v: number | null): string {
  if (v === null) return TRACO
  return s.unidade === 'R$' ? fmtMoeda(v) : `${fmtNum(v)} m³`
}

/** Textos das dicas da aba (vão também para a FAQ). */
const DICA_AGUA = {
  lojas:
    'Escolha as lojas que entram na comparação. Começa com a loja pesquisada; com a permissão de ver a rede, aparecem também as lojas fora do seu escopo (marcadas como “rede”).',
  modo: 'Variação = (atual − anterior) ÷ anterior. Redução = (anterior − atual) ÷ atual; no faturamento, (atual − anterior) ÷ atual. A cor diz se foi bom: no consumo e no valor da conta, cair é bom (verde); no faturamento, subir é bom.',
  total:
    'Soma das lojas escolhidas que têm o número nos dois períodos; loja sem o número em um deles fica fora do total dessa série.',
  semBase:
    'Sem base: falta o número de um dos períodos (ex.: conta não cadastrada no ano anterior) ou o divisor da conta é zero.',
  rede: 'Loja fora do seu escopo: aparece porque você tem a permissão de ver a rede inteira (só leitura).',
}

interface Comparacao {
  atual: number | null
  anterior: number | null
  pct: number | null
  /** `true` bom, `false` ruim, `null` igual ou sem base. */
  bom: boolean | null
  /** Para onde o número foi: 1 subiu, −1 caiu, 0 igual. */
  dir: number
}

function comparacao(
  modo: ModoAnalise,
  s: SerieAgua,
  atual: number | null,
  anterior: number | null
): Comparacao {
  const pct = comparar(modo, s, atual, anterior)
  const dir = atual === null || anterior === null ? 0 : Math.sign(atual - anterior)
  const bom = pct === null || pct === 0 ? null : ehBom(modo, s, pct)
  return { atual, anterior, pct, bom, dir }
}

function Selo({ c, grande = false }: { c: Comparacao; grande?: boolean }) {
  if (c.pct === null) {
    return (
      <span
        className={cn(
          'inline-flex w-fit items-center rounded-full border border-border bg-muted px-2 text-xs font-medium text-muted-foreground',
          grande && 'text-sm'
        )}
      >
        Sem base
      </span>
    )
  }
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1 rounded-full border px-2 text-xs font-semibold tabular-nums',
        c.bom === true && 'border-success-soft-border bg-success-soft text-success-soft-foreground',
        c.bom === false &&
          'border-destructive-soft-border bg-destructive-soft text-destructive-soft-foreground',
        c.bom === null && 'border-border bg-muted text-muted-foreground',
        // No cartão de total: o número grande, sem a pílula (a cor do texto diz se foi bom).
        grande && 'border-transparent bg-transparent px-0 text-base'
      )}
    >
      <span aria-hidden>{c.dir > 0 ? '▲' : c.dir < 0 ? '▼' : '='}</span>
      {fmtPct(c.pct)}
    </span>
  )
}

function DicaComparacao({
  titulo,
  s,
  modo,
  c,
  periodoAtual,
  periodoAnterior,
}: {
  titulo: string
  s: Serie
  modo: ModoAnalise
  c: Comparacao
  periodoAtual: string
  periodoAnterior: string
}) {
  return (
    <span className="flex flex-col gap-0.5 tabular-nums">
      <span className="font-medium">{titulo}</span>
      <span>
        {s.nome} · {regra(s.id)}
      </span>
      <span>
        {periodoAnterior}: {fmtValor(s, c.anterior)}
      </span>
      <span>
        {periodoAtual}: {fmtValor(s, c.atual)}
      </span>
      <span>
        {NOME_MODO[modo]} = {formula(modo, s.id)}
        {c.pct === null ? ' · sem base' : ''}
      </span>
    </span>
  )
}

interface Linha extends AnaliseAguaLoja {
  nome: string
  daRede: boolean
}

export function AbaAnaliseAgua({ consulta, compacto, onTotalRegistros }: PropsAba) {
  const { de, ate } = consulta
  const lojas = useLojas()
  const [escolhidas, setEscolhidas] = useState<string[]>(() => [consulta.ref])
  const [modo, setModo] = useState<ModoAnalise>('variacao')
  // Cada clique na lista não dispara uma consulta: espera a pessoa parar de marcar.
  const aplicadas = useDebouncedValue(escolhidas, 600)
  const q = useAnaliseAgua(aplicadas, de, ate, true)

  const porRef = useMemo(
    () => new Map(lojas.todas.map((l) => [l.ref.trim().toLowerCase(), l])),
    [lojas.todas]
  )
  const opcoes = useMemo(() => {
    const lista = lojas.todas.map((l) => ({
      value: l.ref,
      label: l.nome,
      group: l.daRede ? 'Outras lojas da rede' : 'Suas lojas',
    }))
    // A loja da pesquisa aparece mesmo antes da lista chegar.
    if (!lista.some((o) => o.value === consulta.ref))
      lista.unshift({ value: consulta.ref, label: consulta.nomeLoja, group: 'Suas lojas' })
    // Suas lojas primeiro (a ordem dos grupos segue a das opções).
    return [...lista].sort(
      (a, b) => Number(a.group !== 'Suas lojas') - Number(b.group !== 'Suas lojas')
    )
  }, [lojas.todas, consulta.ref, consulta.nomeLoja])

  const linhas = useMemo<Linha[]>(
    () =>
      (q.data?.lojas ?? []).map((l) => {
        const op = porRef.get(l.ref.trim().toLowerCase())
        return {
          ...l,
          nome: op?.nome ?? (l.ref === consulta.ref ? consulta.nomeLoja : l.ref),
          daRede: op?.daRede ?? false,
        }
      }),
    [q.data, porRef, consulta.ref, consulta.nomeLoja]
  )

  useEffect(() => {
    onTotalRegistros(linhas.length)
  }, [linhas.length, onTotalRegistros])

  const periodoAtual = rotuloDoPeriodo(de, ate)
  const periodoAnterior = rotuloDoPeriodo(anoAnterior(de), anoAnterior(ate))

  // Totais das lojas escolhidas: só as que têm o número nos dois períodos.
  const totais = useMemo(
    () =>
      SERIES.map((s) => {
        let atual = 0
        let anterior = 0
        let n = 0
        for (const l of linhas) {
          const a = l.atual[s.id]
          const b = l.anterior[s.id]
          if (a !== null && b !== null) {
            atual += a
            anterior += b
            n += 1
          }
        }
        return {
          s,
          n,
          c: comparacao(modo, s.id, n > 0 ? atual : null, n > 0 ? anterior : null),
        }
      }),
    [linhas, modo]
  )

  const columns = useMemo<ColumnDef<Linha, unknown>[]>(
    () => [
      {
        id: 'loja',
        accessorKey: 'nome',
        header: 'Loja',
        size: 200,
        cell: ({ row }) => (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium">{row.original.nome}</span>
            {row.original.daRede && (
              <Dica content={DICA_AGUA.rede}>
                <span tabIndex={0} className="rounded-full">
                  <Badge variant="outline" className="px-1.5 text-[10px] text-muted-foreground">
                    rede
                  </Badge>
                </span>
              </Dica>
            )}
          </span>
        ),
        meta: { calculadora: false, mobile: 'primary' },
      },
      ...SERIES.map<ColumnDef<Linha, unknown>>((s) => ({
        id: s.id,
        accessorFn: (l) => comparar(modo, s.id, l.atual[s.id], l.anterior[s.id]),
        sortUndefined: 'last',
        header: () => (
          <span className="flex flex-col leading-tight">
            <span>{s.nome}</span>
            <span className="text-[11px] font-normal text-muted-foreground">
              {s.unidade} · {regra(s.id)}
            </span>
          </span>
        ),
        cell: ({ row }) => {
          const l = row.original
          const c = comparacao(modo, s.id, l.atual[s.id], l.anterior[s.id])
          return (
            <Dica
              content={
                <DicaComparacao
                  titulo={l.nome}
                  s={s}
                  modo={modo}
                  c={c}
                  periodoAtual={periodoAtual}
                  periodoAnterior={periodoAnterior}
                />
              }
            >
              <span className="flex flex-col items-start gap-0.5">
                <Selo c={c} />
                <span className="text-xs tabular-nums text-muted-foreground">
                  {fmtValor(s, c.anterior)} → {fmtValor(s, c.atual)}
                </span>
              </span>
            </Dica>
          )
        },
        meta: { calculadora: false, label: s.nome },
      })),
    ],
    [modo, periodoAtual, periodoAnterior]
  )

  const exportar = (visiveis: Linha[]) => {
    const colunas: ColunaPlanilha<Linha>[] = [
      { titulo: 'Loja', valor: (l) => l.nome, largura: 30 },
      { titulo: 'Escopo', valor: (l) => (l.daRede ? 'Rede' : 'Suas lojas'), largura: 12 },
    ]
    for (const s of SERIES) {
      const formato = s.unidade === 'R$' ? 'moeda' : 'numero'
      colunas.push(
        {
          titulo: `${s.nome} ${periodoAnterior} (${s.unidade})`,
          valor: (l) => l.anterior[s.id],
          formato,
          largura: 20,
        },
        {
          titulo: `${s.nome} ${periodoAtual} (${s.unidade})`,
          valor: (l) => l.atual[s.id],
          formato,
          largura: 20,
        },
        {
          titulo: `${s.nome} — ${NOME_MODO[modo]}`,
          valor: (l) => comparar(modo, s.id, l.atual[s.id], l.anterior[s.id]),
          formato: 'pct',
          largura: 18,
        }
      )
    }
    return baixarPlanilha({
      detalhe: 'Análise de Água',
      periodo: periodoDoArquivo(de, ate),
      contexto: [
        `Período: ${fmtMes(de)} a ${fmtMes(ate)} contra ${fmtMes(anoAnterior(de))} a ${fmtMes(anoAnterior(ate))}`,
        `Modo: ${NOME_MODO[modo]} — ${SERIES.map((s) => `${s.nome}: ${formula(modo, s.id)}`).join('; ')}`,
        'Célula vazia = sem base (falta o número de um dos períodos ou o divisor é zero).',
      ],
      colunas,
      linhas: visiveis,
    })
  }

  const conteudo =
    escolhidas.length === 0 ? (
      <EmptyState
        icon={Store}
        title="Escolha ao menos uma loja"
        description="Use o filtro de lojas acima para escolher quais lojas entram na comparação."
      />
    ) : q.error ? (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem="Análise de Água"
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    ) : (
      <>
        <div className="@container shrink-0">
          <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
            {totais.map(({ s, n, c }) => (
              <Dica
                key={s.id}
                content={
                  <span className="flex flex-col gap-0.5">
                    <DicaComparacao
                      titulo={`Total de ${n} ${n === 1 ? 'loja' : 'lojas'}`}
                      s={s}
                      modo={modo}
                      c={c}
                      periodoAtual={periodoAtual}
                      periodoAnterior={periodoAnterior}
                    />
                    <span>{DICA_AGUA.total}</span>
                  </span>
                }
              >
                <StatCard
                  tabIndex={0}
                  aria-label={`${s.nome}: ${c.pct === null ? 'sem base' : fmtPct(c.pct)}`}
                  icon={s.icone}
                  iconColor={s.cor}
                  value={
                    q.isLoading ? (
                      <span className="text-muted-foreground">…</span>
                    ) : (
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <Selo c={c} grande />
                        <span className="text-xs font-normal tabular-nums text-muted-foreground">
                          {fmtValor(s, c.atual)}
                        </span>
                      </span>
                    )
                  }
                  label={s.nome}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </Dica>
            ))}
          </div>
        </div>
        <div
          className={cn('flex flex-col', compacto ? 'shrink-0' : 'min-h-0 flex-1')}
          data-tour="acompanhamento-consumo-agua-tabela"
        >
          <DataReport
            fillHeight={!compacto}
            title="Lojas"
            subtitle={`${periodoAtual} contra ${periodoAnterior} · ${NOME_MODO[modo]}`}
            columns={columns}
            data={linhas}
            loading={q.isLoading || (q.isFetching && linhas.length === 0)}
            getRowId={(l) => l.ref}
            countNoun="lojas"
            pageSize={50}
            globalSearch
            searchPlaceholder="Buscar loja…"
            conditionalFilters={false}
            columnPinning={{ left: ['loja'] }}
            calculadora={false}
            onExport={exportar}
            emptyState={
              <EmptyState
                // Sem ícone e sem o respiro próprio (a célula vazia do DataReport já tem `py-12`): cabe na
                // tabela sem barra de rolagem mesmo com pouca altura. O padrão do SDK também é só texto.
                className="py-0"
                title="Nenhum dado para as lojas escolhidas"
                description="As lojas escolhidas não têm consumo, conta nem faturamento no período."
              />
            }
            renderCard={(l) => (
              <div className="flex min-w-0 flex-col gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium text-foreground">{l.nome}</span>
                  {l.daRede && (
                    <Badge variant="outline" className="px-1.5 text-[10px] text-muted-foreground">
                      rede
                    </Badge>
                  )}
                </span>
                <dl className="flex flex-col gap-1.5">
                  {SERIES.map((s) => {
                    const c = comparacao(modo, s.id, l.atual[s.id], l.anterior[s.id])
                    return (
                      <div
                        key={s.id}
                        className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] items-start gap-x-2"
                      >
                        <dt className="flex flex-col text-xs text-muted-foreground">
                          <span>{s.nome}</span>
                          <span className="text-[11px]">{regra(s.id)}</span>
                        </dt>
                        <dd className="flex min-w-0 flex-col gap-0.5">
                          <Selo c={c} />
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {fmtValor(s, c.anterior)} → {fmtValor(s, c.atual)}
                          </span>
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            )}
          />
        </div>
      </>
    )

  // No celular a aba rola inteira (os cartões de total e a lista de lojas); no monitor, a
  // tabela ocupa a altura que sobra e rola por dentro.
  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3',
        compacto && 'custom-scrollbar overflow-y-auto'
      )}
    >
      <div
        className={cn(
          'flex shrink-0 gap-2',
          compacto ? 'flex-col' : 'flex-row flex-wrap items-center'
        )}
      >
        <div className={compacto ? 'w-full' : 'w-72'} data-tour="acompanhamento-consumo-agua-lojas">
          <MultiSelect
            aria-label="Lojas da análise"
            label="Lojas"
            options={opcoes}
            value={escolhidas}
            onChange={setEscolhidas}
            placeholder="Escolha as lojas"
            searchable
            searchPlaceholder="Buscar loja…"
            selectAll
            emptyLabel="Nenhuma loja encontrada"
            disabled={lojas.isLoading && opcoes.length <= 1}
            className="w-full"
            contentClassName="w-80"
          />
        </div>
        <div data-tour="acompanhamento-consumo-agua-modo">
          <Dica content={DICA_AGUA.modo}>
            <span className={cn('inline-flex', compacto && 'w-full')}>
              <SegmentedControl
                value={modo}
                onChange={setModo}
                ariaLabel="Modo da comparação"
                className={cn(compacto && 'w-full')}
                options={[
                  { value: 'variacao', label: 'Variação' },
                  { value: 'reducao', label: 'Redução' },
                ]}
              />
            </span>
          </Dica>
        </div>
        <p className={cn('text-xs text-muted-foreground', !compacto && 'ml-auto')}>
          {periodoAtual} contra {periodoAnterior}
          {q.isFetching && linhas.length > 0 ? ' · atualizando…' : ''}
        </p>
      </div>
      {conteudo}
    </div>
  )
}
