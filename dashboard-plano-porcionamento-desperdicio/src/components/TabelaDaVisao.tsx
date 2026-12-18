import { useMemo, type ReactNode } from 'react'
import { ChefHat } from 'lucide-react'
import { DataReport, EmptyState, type ColumnDef } from '@gia-cb/ui'
import { useDesperdicio, usePorcionamento } from '../api/dashboard-plano-porcionamento-desperdicio'
import {
  colunasDesperdicioAnos,
  colunasDesperdicioConsolidado,
  colunasDesperdicioIndividual,
  colunasDesperdicioLojas,
  colunasPorcionamentoComparativo,
  colunasPorcionamentoConsolidado,
  colunasPorcionamentoIndividual,
  contaDoDesperdicio,
  contaDoPorcionamento,
  itensDoDesperdicio,
  itensDoPorcionamento,
  ordemDoPlano,
  valorDa,
  type ItemDesperdicio,
  type ItemPorcionamento,
} from '../colunas'
import { exportarAba, type ColunaFixa } from '../exportar'
import {
  ABAS,
  formatPct,
  MESES_CURTOS,
  mesCurto,
  mesesDoPeriodo,
  moedaCurta,
  naOrdemDasLojas,
  NOME_PLANO,
  nomeDaLoja,
  percentual,
  precoCompra,
  precoReal,
  quantasLojas,
  somar,
  TEXTO_PORCIONAMENTO,
  textoDoPeriodo,
} from '../helpers'
import { ALTURA_NO_CELULAR } from '../hooks/use-altura-minima'
import { comDica, formatar } from '../titulos'
import type {
  Consulta,
  LinhaPorcionamento,
  LojaDoPlano,
  VisaoDesperdicio,
  VisaoPorcionamento,
} from '../types'
import { CartaoDaTabela } from './CartaoDaTabela'
import { MensagemErro } from './MensagemErro'
import { MolduraDaTabela } from './MolduraDaTabela'
import { TabelaPorConta, type Coluna } from './TabelaPorConta'

// A tabela completa de uma visão do plano — as tabelas que eram as abas da tela até a 0.1.0
// de 14/12/2026 (Plano Consolidado, Individual, Comparativo, BD; Comparativo Anos e Lojas).
// Agora cada uma abre em TELA CHEIA a partir de um cartão da Visão geral (conceito §11,
// proposta A): o componente só é montado na tela cheia, e só então a visão é buscada.

type Props = {
  consulta: Consulta
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>
  /** Altura cheia (computador); no celular a tabela cresce com a tela cheia. */
  preencher: boolean
} & (
  | { plano: 'porcionamento'; visao: VisaoPorcionamento }
  | { plano: 'desperdicio'; visao: VisaoDesperdicio }
)

// Fora do componente, para a tabela não refazer as linhas a cada desenho.
const contaDe = (i: { conta: string }) => i.conta
const nomeDe = (i: { item: string }) => i.item

/** O que cada grupo de colunas é, para o seletor do celular (o Consolidado não tem seletor). */
const NOME_DO_GRUPO: Partial<Record<VisaoPorcionamento | VisaoDesperdicio, string>> = {
  individual: 'Mês',
  comparativo: 'Loja',
  anos: 'Ano',
  lojas: 'Loja',
}

/** Uma linha do BD Porcionamento (lista plana, sem árvore). */
interface LinhaBase extends LinhaPorcionamento {
  id: string
  nomeLoja: string
}

export function TabelaDaVisao(props: Props) {
  const { consulta, mapaDeLojas, preencher, plano } = props
  const porc = usePorcionamento(
    consulta,
    plano === 'porcionamento' ? props.visao : 'consolidado',
    plano === 'porcionamento'
  )
  const desp = useDesperdicio(
    consulta,
    plano === 'desperdicio' ? props.visao : 'consolidado',
    plano === 'desperdicio'
  )
  const query = plano === 'porcionamento' ? porc : desp
  const carregando = query.isFetching
  const visao = props.visao
  const nomeLoja = (n: number) => nomeDaLoja(mapaDeLojas, n)
  const rotuloLojas =
    consulta.lojas.length === 1 ? nomeLoja(consulta.lojas[0]) : quantasLojas(consulta.lojas.length)

  const linhasPorc = porc.data?.linhas
  const linhasDesp = desp.data?.linhas

  /** Os meses, anos ou lojas que têm dado (as colunas das visões por grupo). */
  const chaves = (
    linhas: { mes?: number; ano?: number; loja?: number }[] | undefined,
    c: 'mes' | 'ano' | 'loja'
  ) => [...new Set((linhas ?? []).map((l) => l[c] ?? 0))].sort((a, b) => a - b)
  const lojasComDado = (c: number[]) =>
    naOrdemDasLojas(c, mapaDeLojas, (n) => n).map((n) => ({ id: n, nome: nomeLoja(n) }))

  const porcItens = useMemo<ItemPorcionamento[]>(() => {
    if (plano !== 'porcionamento' || !linhasPorc || visao === 'base') return []
    if (visao === 'individual') return itensDoPorcionamento(linhasPorc, (l) => l.mes ?? 0)
    if (visao === 'comparativo') return itensDoPorcionamento(linhasPorc, (l) => l.loja ?? 0)
    return itensDoPorcionamento(linhasPorc)
  }, [linhasPorc, visao, plano])

  const despItens = useMemo<ItemDesperdicio[]>(() => {
    if (plano !== 'desperdicio' || !linhasDesp) return []
    if (visao === 'individual') return itensDoDesperdicio(linhasDesp, (l) => l.mes ?? 0)
    if (visao === 'anos') return itensDoDesperdicio(linhasDesp, (l) => l.ano ?? 0)
    if (visao === 'lojas') return itensDoDesperdicio(linhasDesp, (l) => l.loja ?? 0)
    return itensDoDesperdicio(linhasDesp)
  }, [linhasDesp, visao, plano])

  const colunasPorc = useMemo<Coluna<ItemPorcionamento>[]>(() => {
    if (visao === 'individual') return colunasPorcionamentoIndividual(chaves(linhasPorc, 'mes'))
    if (visao === 'comparativo')
      return colunasPorcionamentoComparativo(lojasComDado(chaves(linhasPorc, 'loja')))
    return colunasPorcionamentoConsolidado()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visao, linhasPorc, mapaDeLojas])

  const colunasDesp = useMemo<Coluna<ItemDesperdicio>[]>(() => {
    if (visao === 'individual') return colunasDesperdicioIndividual(chaves(linhasDesp, 'mes'))
    if (visao === 'anos') return colunasDesperdicioAnos(chaves(linhasDesp, 'ano'))
    if (visao === 'lojas') return colunasDesperdicioLojas(lojasComDado(chaves(linhasDesp, 'loja')))
    return colunasDesperdicioConsolidado(nomeLoja)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visao, linhasDesp, mapaDeLojas])

  const linhasBase = useMemo<LinhaBase[]>(() => {
    if (plano !== 'porcionamento' || !linhasPorc || visao !== 'base') return []
    const linhas = linhasPorc
      .map((l) => ({
        ...l,
        id: `${l.loja}|${l.mes}|${l.conta}|${l.item}`,
        nomeLoja: nomeDaLoja(mapaDeLojas, l.loja ?? 0),
      }))
      .sort((a, b) => (a.mes ?? 0) - (b.mes ?? 0) || ordemDoPlano(a, b))
    return naOrdemDasLojas(linhas, mapaDeLojas, (l) => l.loja ?? 0)
  }, [linhasPorc, visao, plano, mapaDeLojas])

  // O período no subtítulo, no Excel e no estado vazio. No Comparativo Anos valem os mesmos
  // meses do período em todos os anos (pedido do usuário em 11/12/2026).
  const mesesDoAno = [...new Set(mesesDoPeriodo(consulta.periodo).map((k) => k % 100))]
  const textoDosMesesDoAno =
    mesesDoAno.length >= 12
      ? 'o ano inteiro'
      : mesesDoAno.length === 1
        ? `só ${MESES_CURTOS[mesesDoAno[0] - 1]}`
        : `${MESES_CURTOS[mesesDoAno[0] - 1]} a ${MESES_CURTOS[mesesDoAno[mesesDoAno.length - 1] - 1]}`
  const ehAnos = plano === 'desperdicio' && visao === 'anos'
  const textoDaConsulta = ehAnos
    ? `Todos os anos, ${textoDosMesesDoAno}`
    : textoDoPeriodo(consulta.periodo)
  const periodoDoArquivo = ehAnos
    ? undefined
    : consulta.periodo.de === consulta.periodo.ate
      ? consulta.periodo.de
      : `${consulta.periodo.de} a ${consulta.periodo.ate}`
  const nomeAba = ABAS[plano].find((a) => a.id === visao)?.nome ?? ''
  const contexto = `${NOME_PLANO[plano]} · ${textoDaConsulta} · ${rotuloLojas}`

  const fixasDoItem = <T extends { conta: string; item: string }>(): ColunaFixa<T>[] => [
    { titulo: 'Conta', largura: 22, valor: (i) => i.conta },
    { titulo: 'Item', largura: 40, valor: (i) => i.item },
  ]
  async function exportar<T extends { conta: string; item: string }>(
    itens: T[],
    colunas: Coluna<T>[]
  ) {
    await exportarAba({
      aba: `${NOME_PLANO[plano]} - ${nomeAba}`,
      contexto,
      periodo: periodoDoArquivo,
      fixas: fixasDoItem<T>(),
      colunas,
      linhas: itens,
    })
  }

  // Erro da consulta: a mensagem padrão (padrão 11), no alto e centrada.
  if (query.error && !carregando) {
    const handler = (query.error as { requisicao?: { handler?: string } }).requisicao?.handler
    return (
      <div className="flex shrink-0 grow justify-center px-4 py-12">
        <MensagemErro
          erro={query.error}
          origem={handler === 'desperdicio' ? 'Plano de desperdícios' : 'Plano de porcionamento'}
          onTentarDeNovo={() => void query.refetch()}
        />
      </div>
    )
  }

  const semDado: ReactNode = (
    <div className="flex justify-center px-4 py-12">
      <EmptyState
        icon={ChefHat}
        title="Nada para mostrar"
        description={`${consulta.lojas.length === 1 ? `A loja ${rotuloLojas} não tem` : `As ${rotuloLojas} escolhidas não têm`} plano de ${NOME_PLANO[plano].toLowerCase()} ${ehAnos ? `em nenhum ano (${textoDosMesesDoAno})` : `em ${textoDoPeriodo(consulta.periodo)}`}. Troque o período ou as lojas e consulte de novo.`}
      />
    </div>
  )

  // O período e as lojas já estão na barra de filtros (padrão 26): aqui, só o que ela não diz.
  const subtitulo = [
    ehAnos && mesesDoAno.length < 12 && `Em cada ano, ${textoDosMesesDoAno}`,
    plano === 'desperdicio' &&
      despItens.length > 0 &&
      `${moedaCurta(valorDa(despItens))} jogados fora`,
    plano === 'porcionamento' &&
      visao === 'consolidado' &&
      porcItens.length > 0 &&
      `Aproveitamento Real ${formatPct(percentual(somar(porcItens.map((i) => i.somas)), 'real'))}`,
  ]
    .filter(Boolean)
    .join(' · ')

  if (plano === 'porcionamento' && visao === 'base') {
    return (
      <MolduraDaTabela preencher={preencher}>
        <DataReport<LinhaBase>
          columns={COLUNAS_BASE}
          data={linhasBase}
          loading={carregando}
          title="BD Porcionamento"
          subtitle={subtitulo || undefined}
          getRowId={(l) => l.id}
          globalSearch
          searchPlaceholder="Buscar loja, conta ou item…"
          countNoun="linhas"
          pageSize={100}
          mobileLayout={preencher ? 'table' : 'cards'}
          renderCard={preencher ? undefined : cartaoDaBase}
          calculadora
          fillHeight={preencher}
          maxBodyHeight={ALTURA_NO_CELULAR}
          fullscreenToggle={false}
          columnVisibilityToggle
          conditionalFilters
          emptyState={semDado}
          onExport={(visiveis) =>
            exportarAba<LinhaBase>({
              aba: `${NOME_PLANO.porcionamento} - BD Porcionamento`,
              contexto,
              periodo: periodoDoArquivo,
              fixas: [
                { titulo: 'Loja', largura: 30, valor: (l) => l.nomeLoja },
                { titulo: 'Mês', largura: 10, valor: (l) => mesCurto(l.mes ?? 0) },
                { titulo: 'Conta', largura: 22, valor: (l) => l.conta },
                { titulo: 'Item', largura: 40, valor: (l) => l.item },
              ],
              colunas: COLUNAS_BASE_EXCEL,
              linhas: visiveis,
            })
          }
        />
      </MolduraDaTabela>
    )
  }
  if (plano === 'porcionamento') {
    return (
      <TabelaPorConta<ItemPorcionamento>
        itens={porcItens}
        contaDe={contaDe}
        nomeDe={nomeDe}
        idDe={nomeDe}
        somarConta={contaDoPorcionamento}
        colunas={colunasPorc}
        titulo={nomeAba}
        subtitulo={subtitulo || undefined}
        carregando={carregando}
        vazio={semDado}
        onExportar={(itens) => exportar(itens, colunasPorc)}
        preencher={preencher}
        nomeDoGrupo={NOME_DO_GRUPO[visao]}
      />
    )
  }
  return (
    <TabelaPorConta<ItemDesperdicio>
      itens={despItens}
      contaDe={contaDe}
      nomeDe={nomeDe}
      idDe={nomeDe}
      somarConta={contaDoDesperdicio}
      colunas={colunasDesp}
      titulo={nomeAba}
      subtitulo={subtitulo || undefined}
      carregando={carregando}
      vazio={semDado}
      onExportar={(itens) => exportar(itens, colunasDesp)}
      preencher={preencher}
      nomeDoGrupo={NOME_DO_GRUPO[visao]}
      largura={320}
    />
  )
}

// ── BD Porcionamento: a lista plana ───────────────────────────────────────

// As colunas do Superset (Loja, Mês, Conta, Item, Atributo, %, Kg, R$), com os números de R1 e
// R2: o % é o Kg ÷ liberado, o Liberado entra para conferir a conta e o R$ traz o Preço de
// Compra e o Preço Real do Kg (pedido do usuário em 14/12/2026).

const tp = TEXTO_PORCIONAMENTO

const COLUNAS_BASE_EXCEL: Coluna<LinhaBase>[] = [
  {
    id: 'atributo',
    titulo: 'Atributo',
    nome: 'Atributo',
    dica: 'O atributo da linha: o Aproveitamento Real, como no Comparativo.',
    formato: 'texto',
    item: () => tp.real.nome,
  },
  {
    id: 'pct',
    titulo: '%',
    nome: `${tp.real.nome} (%)`,
    dica: `${tp.real.nome} em %. Conta: Kg ÷ Liberado (Kg).`,
    formato: 'pct',
    item: (l) => percentual(l, 'real'),
  },
  {
    id: 'kg',
    titulo: 'Kg',
    nome: `${tp.real.nome} (Kg)`,
    dica: tp.real.dica,
    formato: 'kg',
    item: (l) => l.real,
  },
  {
    id: 'liberado',
    titulo: 'Liberado (Kg)',
    nome: `${tp.liberado.nome} (Kg)`,
    dica: tp.liberado.dica,
    formato: 'kg',
    item: (l) => l.liberado,
  },
  {
    id: 'compra',
    titulo: 'Preço de Compra (R$/Kg)',
    nome: `${tp.compra.nome} (R$)`,
    dica: tp.compra.dica,
    formato: 'moeda',
    item: (l) => precoCompra(l),
  },
  {
    id: 'precoReal',
    titulo: 'Preço Real (R$/Kg)',
    nome: `${tp.precoReal.nome} (R$)`,
    dica: tp.precoReal.dica,
    formato: 'moeda',
    item: (l) => precoReal(l),
  },
]

/** No celular, um cartão por lançamento. O Atributo é o mesmo em todas as linhas: sai. */
const cartaoDaBase = (l: LinhaBase) => (
  <CartaoDaTabela
    cabecalho={
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{l.item}</p>
        <p className="text-xs text-muted-foreground">
          {l.nomeLoja} · {mesCurto(l.mes ?? 0)} · {l.conta}
        </p>
      </div>
    }
    blocos={[
      {
        id: 'valores',
        campos: COLUNAS_BASE_EXCEL.filter((c) => c.id !== 'atributo').map((c) => ({
          id: c.id,
          rotulo: c.nome,
          valor: formatar(c.formato, c.item(l)),
        })),
      },
    ]}
  />
)

const CALCULADORA_BASE = {
  pct: 'percentual',
  kg: 'numero',
  moeda: 'moeda',
  qtd: 'numero',
  texto: false,
} as const

const texto = (
  id: 'nomeLoja' | 'conta' | 'item',
  titulo: string,
  dica: string
): ColumnDef<LinhaBase, unknown> => ({
  id,
  accessorKey: id,
  header: comDica(titulo, dica),
  meta: { label: titulo, calculadora: false, ...(id === 'nomeLoja' ? { mobile: 'primary' } : {}) },
  cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() as string}</span>,
})

const COLUNAS_BASE: ColumnDef<LinhaBase, unknown>[] = [
  texto('nomeLoja', 'Loja', 'A loja do lançamento.'),
  {
    id: 'mes',
    accessorKey: 'mes',
    header: comDica('Mês', 'O mês do lançamento.'),
    meta: { label: 'Mês', calculadora: false },
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">{mesCurto(row.original.mes ?? 0)}</span>
    ),
  },
  texto('conta', 'Conta', 'O grupo do item no plano (1 CARNES, 2 PEIXES…).'),
  texto('item', 'Item', 'O item porcionado, com o número do plano.'),
  ...COLUNAS_BASE_EXCEL.map<ColumnDef<LinhaBase, unknown>>((c) => ({
    id: c.id,
    accessorFn: (l) => c.item(l),
    header: comDica(c.titulo, c.dica),
    meta: { label: c.nome, calculadora: CALCULADORA_BASE[c.formato] },
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatar(c.formato, c.item(row.original))}
      </span>
    ),
  })),
]
