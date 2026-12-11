import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChartColumn, Eye, Pencil, Plus, Upload } from 'lucide-react'
import { Badge, Button, DataReport, EmptyState, SegmentedControl, type ColumnDef } from '@gia-cb/ui'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import { useContas, usePainel } from '../api/acompanhamento-consumo'
import { TIPOS_FATURA } from '../form-conta'
import {
  fmtData,
  fmtDataHora,
  fmtMes,
  fmtMoeda,
  fmtNum,
  mesAtualSP,
  mesesDoPeriodo,
  ROTULO_UTILIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { baixarPlanilha, type ColunaPlanilha } from '../planilha-tabela'
import { contaTemEnergia, tarifa } from '../regras'
import type { ContaMes, PropsAba } from '../types'
import { AssistenteFaturas } from './AssistenteFaturas'
import { ContaDialog } from './ContaDialog'
import { Dica } from './Dica'
import { MensagemErro } from './MensagemErro'
import { TabelaDesvios } from './TabelaDesvios'
import { TabelaDetalhamento } from './TabelaDetalhamento'
import { TabelaMercados } from './TabelaMercados'

type Visao = 'contas' | 'desvios' | 'mercados' | 'detalhamento'

/** Uma linha da visão Contas: um mês de pagamento do período, com ou sem conta. */
interface LinhaConta {
  mes: string
  conta: ContaMes | null
}

interface Dialogo {
  conta: ContaMes | null
  mes: string | null
  somenteLeitura: boolean
}

const ACCEPT = [...new Set(Object.values(TIPOS_FATURA))].join(',')

/** Valor de um campo numérico da conta (energia = concessionária; ML à parte). */
type Campo =
  | { tipo: 'consumo' | 'valor' | 'tarifa'; u: Utilidade }
  | { tipo: 'consumoML' | 'valorML' | 'tarifaML' }

function numero(c: ContaMes | null, campo: Campo): number | null {
  if (!c) return null
  switch (campo.tipo) {
    case 'consumo':
      return c.consumos[campo.u]
    case 'valor':
      return c.valores[campo.u]
    case 'tarifa':
      // R19: cada parcela de energia pelo próprio consumo (a energia aqui é a concessionária).
      return tarifa(c.valores[campo.u], c.consumos[campo.u])
    case 'consumoML':
      return c.consumoEnergiaML
    case 'valorML':
      return c.valorEnergiaML
    case 'tarifaML':
      return tarifa(c.valorEnergiaML, c.consumoEnergiaML)
  }
}

function totalDaConta(c: ContaMes | null): number | null {
  if (!c) return null
  const v = [...UTILIDADES.map((u) => c.valores[u]), c.valorEnergiaML].filter(
    (x): x is number => x !== null
  )
  return v.length === 0 ? null : v.reduce((a, b) => a + b, 0)
}

/** `Energia: ref. set/2026, 15/08/2026 a 14/09/2026 · Água: …` */
function periodos(c: ContaMes | null): string {
  if (!c || c.faturas.length === 0) return ''
  return UTILIDADES.flatMap((u) => {
    const f = c.faturas.find((x) => x.utilidade === u)
    return f
      ? [
          `${ROTULO_UTILIDADE[u]}: ref. ${fmtMes(f.mesReferencia)}, ${fmtData(f.inicio)} a ${fmtData(f.fim)}`,
        ]
      : []
  }).join(' · ')
}

/** As colunas numéricas, na ordem da tela e do Excel. */
const NUMERICAS: {
  id: string
  titulo: string
  campo: Campo
  tipo: 'numero' | 'moeda' | 'tarifa'
}[] = [
  {
    id: 'energiaConsumo',
    titulo: 'Energia conc. (kWh)',
    campo: { tipo: 'consumo', u: 'energia' },
    tipo: 'numero',
  },
  {
    id: 'energiaValor',
    titulo: 'Energia conc. (R$)',
    campo: { tipo: 'valor', u: 'energia' },
    tipo: 'moeda',
  },
  {
    id: 'energiaTarifa',
    titulo: 'Tarifa conc. (R$/kWh)',
    campo: { tipo: 'tarifa', u: 'energia' },
    tipo: 'tarifa',
  },
  { id: 'mlConsumo', titulo: 'Mercado livre (kWh)', campo: { tipo: 'consumoML' }, tipo: 'numero' },
  { id: 'mlValor', titulo: 'Mercado livre (R$)', campo: { tipo: 'valorML' }, tipo: 'moeda' },
  { id: 'mlTarifa', titulo: 'Tarifa ML (R$/kWh)', campo: { tipo: 'tarifaML' }, tipo: 'tarifa' },
  { id: 'aguaConsumo', titulo: 'Água (m³)', campo: { tipo: 'consumo', u: 'agua' }, tipo: 'numero' },
  { id: 'aguaValor', titulo: 'Água (R$)', campo: { tipo: 'valor', u: 'agua' }, tipo: 'moeda' },
  {
    id: 'aguaTarifa',
    titulo: 'Tarifa água (R$/m³)',
    campo: { tipo: 'tarifa', u: 'agua' },
    tipo: 'tarifa',
  },
  {
    id: 'gasCozinhaConsumo',
    titulo: 'Gás de cozinha (m³)',
    campo: { tipo: 'consumo', u: 'gasCozinha' },
    tipo: 'numero',
  },
  {
    id: 'gasCozinhaValor',
    titulo: 'Gás de cozinha (R$)',
    campo: { tipo: 'valor', u: 'gasCozinha' },
    tipo: 'moeda',
  },
  {
    id: 'gasCozinhaTarifa',
    titulo: 'Tarifa gás de cozinha (R$/m³)',
    campo: { tipo: 'tarifa', u: 'gasCozinha' },
    tipo: 'tarifa',
  },
  {
    id: 'gasArConsumo',
    titulo: 'Gás do ar (m³)',
    campo: { tipo: 'consumo', u: 'gasAr' },
    tipo: 'numero',
  },
  {
    id: 'gasArValor',
    titulo: 'Gás do ar (R$)',
    campo: { tipo: 'valor', u: 'gasAr' },
    tipo: 'moeda',
  },
  {
    id: 'gasArTarifa',
    titulo: 'Tarifa gás do ar (R$/m³)',
    campo: { tipo: 'tarifa', u: 'gasAr' },
    tipo: 'tarifa',
  },
]

const INICIAIS_OCULTAS = { usuario: false, alteradoEm: false }

/**
 * Aba Valores de conta: as contas pagas por mês de pagamento (Contas), a comparação de cada
 * mês de referência com o mesmo mês do ano anterior (Desvios — R21), a energia da
 * concessionária ao lado da do mercado livre (Mercados) e o faturamento ao lado do consumo e do
 * valor de cada utilidade (Detalhamento). Cadastro e edição com
 * `.aprovar`: à mão (Nova conta, Editar) ou pelo assistente de faturas com leitura por IA
 * (Enviar faturas — R19, R20).
 */
export function AbaValores({ consulta, compacto, onTotalRegistros }: PropsAba) {
  const podeEditar = useCanAccess('acompanhamento-consumo.aprovar')
  const q = useContas(consulta.empresaId, consulta.de, consulta.ate)
  const [visao, setVisao] = useState<Visao>('contas')
  // Faturamento por mês (o mesmo do Painel, mesma chave de cache): só na visão Detalhamento.
  const painel = usePainel(consulta.empresaId, consulta.de, consulta.ate, visao === 'detalhamento')
  const [utilidade, setUtilidade] = useState<Utilidade>('energia')
  // Gráficos de Mercados e Detalhamento (padrão 10): abertos enquanto a tabela ainda mostra 5
  // linhas; no celular, fechados. Depois do botão Gráfico, vale a escolha do usuário (nas duas
  // visões) até recarregar a página.
  const [escolhaGrafico, setEscolhaGrafico] = useState<boolean | null>(null)
  const [cabeGrafico, setCabeGrafico] = useState(true)
  const graficoAberto = escolhaGrafico ?? (cabeGrafico && !compacto)
  const [dialogo, setDialogo] = useState<Dialogo | null>(null)
  const [chaveDialogo, setChaveDialogo] = useState(0)
  /** Faturas escolhidas em "Enviar faturas": abre o assistente. */
  const [assistente, setAssistente] = useState<File[] | null>(null)
  const inputFaturas = useRef<HTMLInputElement>(null)

  const linhas = useMemo<LinhaConta[]>(() => {
    const contas = q.data?.contas ?? []
    return mesesDoPeriodo(consulta.de, consulta.ate).map((mes) => ({
      mes,
      conta: contas.find((c) => c.mes === mes) ?? null,
    }))
  }, [q.data, consulta.de, consulta.ate])
  const mesesComConta = useMemo(() => (q.data?.contas ?? []).map((c) => c.mes), [q.data])
  // O aviso conta só os meses já fechados: a conta do mês atual (e de qualquer mês seguinte)
  // ainda não chegou, então ela fica Pendente na tabela mas não é atraso. O período não passa
  // do mês atual, mas o filtro por `< mesAtual` também cobre os seguintes.
  const mesCorrente = mesAtualSP()
  const pendentes = linhas.filter((l) => !l.conta && l.mes < mesCorrente).length

  // Mercados: as contas com energia (o mesmo número nas duas tabelas); as outras visões, um mês
  // por linha.
  const contasComEnergia = (q.data?.contas ?? []).filter(contaTemEnergia).length
  const totalVisao =
    visao === 'contas'
      ? linhas.length
      : visao === 'mercados'
        ? contasComEnergia
        : mesesDoPeriodo(consulta.de, consulta.ate).length
  useEffect(() => {
    onTotalRegistros(q.data ? totalVisao : 0)
  }, [onTotalRegistros, q.data, totalVisao])

  const abrir = useCallback((d: Dialogo) => {
    setChaveDialogo((k) => k + 1)
    setDialogo(d)
  }, [])
  const abrirLinha = useCallback(
    (l: LinhaConta) => {
      if (l.conta) abrir({ conta: l.conta, mes: l.mes, somenteLeitura: !podeEditar })
      else if (podeEditar) abrir({ conta: null, mes: l.mes, somenteLeitura: false })
    },
    [abrir, podeEditar]
  )

  const colunas = useMemo<ColumnDef<LinhaConta, unknown>[]>(
    () => [
      {
        id: 'mes',
        accessorKey: 'mes',
        header: 'Mês de pagamento',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-medium text-foreground">
            {fmtMes(row.original.mes)}
          </span>
        ),
      },
      {
        id: 'situacao',
        accessorFn: (l) => (l.conta ? 'Cadastrada' : 'Pendente'),
        header: 'Situação',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) =>
          row.original.conta ? (
            <Badge variant="success">Cadastrada</Badge>
          ) : (
            <Badge variant="warning">Pendente</Badge>
          ),
      },
      {
        id: 'total',
        accessorFn: (l) => totalDaConta(l.conta),
        header: 'Total (R$)',
        meta: { mobile: 'primary', calculadora: 'moeda' },
        cell: ({ row }) => (
          <span className="tabular-nums font-medium">
            {fmtMoeda(totalDaConta(row.original.conta))}
          </span>
        ),
      },
      ...NUMERICAS.map<ColumnDef<LinhaConta, unknown>>((c) => ({
        id: c.id,
        accessorFn: (l) => numero(l.conta, c.campo),
        header: c.titulo,
        meta: { calculadora: c.tipo === 'moeda' ? 'moeda' : 'numero' },
        cell: ({ row }) => {
          const v = numero(row.original.conta, c.campo)
          return (
            <span className="whitespace-nowrap tabular-nums">
              {c.tipo === 'moeda' ? fmtMoeda(v) : fmtNum(v, c.tipo === 'tarifa' ? 4 : 2)}
            </span>
          )
        },
      })),
      {
        id: 'periodos',
        accessorFn: (l) => periodos(l.conta),
        header: 'Períodos de leitura',
        meta: { calculadora: false, width: 320 },
        cell: ({ row }) => (
          <span className="block min-w-72 whitespace-normal text-xs text-muted-foreground">
            {periodos(row.original.conta) || '—'}
          </span>
        ),
      },
      {
        id: 'usuario',
        accessorFn: (l) => l.conta?.usuario ?? '',
        header: 'Gravado por',
        meta: { calculadora: false, label: 'Gravado por' },
        cell: ({ row }) => row.original.conta?.usuario || '—',
      },
      {
        id: 'alteradoEm',
        accessorFn: (l) => l.conta?.alteradoEm ?? '',
        header: 'Alterado em',
        meta: { calculadora: false },
        cell: ({ row }) => (
          <span className="whitespace-nowrap">{fmtDataHora(row.original.conta?.alteradoEm)}</span>
        ),
      },
      {
        id: 'acoes',
        header: 'Ações',
        enableSorting: false,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => {
          const l = row.original
          if (!l.conta && !podeEditar) return null
          const Icone = !l.conta ? Plus : podeEditar ? Pencil : Eye
          const rotulo = !l.conta ? 'Cadastrar' : podeEditar ? 'Editar' : 'Ver'
          return (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-11 sm:h-8"
              onClick={(e) => {
                e.stopPropagation()
                abrirLinha(l)
              }}
            >
              <Icone className="h-4 w-4" aria-hidden />
              {rotulo}
            </Button>
          )
        },
      },
    ],
    [abrirLinha, podeEditar]
  )

  const exportarContas = (visiveis: LinhaConta[]) => {
    const colunasPlanilha: ColunaPlanilha<LinhaConta>[] = [
      { titulo: 'Mês de pagamento', largura: 14, valor: (l) => fmtMes(l.mes) },
      { titulo: 'Situação', largura: 12, valor: (l) => (l.conta ? 'Cadastrada' : 'Pendente') },
      { titulo: 'Total (R$)', tipo: 'moeda', valor: (l) => totalDaConta(l.conta) },
      ...NUMERICAS.map<ColunaPlanilha<LinhaConta>>((c) => ({
        titulo: c.titulo,
        tipo: c.tipo === 'moeda' ? 'moeda' : c.tipo === 'tarifa' ? 'numero4' : 'numero',
        valor: (l) => numero(l.conta, c.campo),
      })),
      { titulo: 'Períodos de leitura', largura: 60, valor: (l) => periodos(l.conta) || null },
      { titulo: 'Gravado por', largura: 20, valor: (l) => l.conta?.usuario || null },
      {
        titulo: 'Alterado em',
        largura: 20,
        valor: (l) => (l.conta?.alteradoEm ? fmtDataHora(l.conta.alteradoEm) : null),
      },
    ]
    return baixarPlanilha({
      aba: 'Contas',
      detalhe: `Contas - ${consulta.nomeLoja}`,
      periodo: `${consulta.de} a ${consulta.ate}`,
      titulo: `Contas pagas · ${consulta.nomeLoja} · ${fmtMes(consulta.de)} a ${fmtMes(consulta.ate)}`,
      contexto: [
        'uma linha por mês de pagamento',
        `${visiveis.filter((l) => l.conta).length} com conta, ${visiveis.filter((l) => !l.conta).length} pendente(s)`,
        'tarifa = valor ÷ consumo de cada fatura (energia: concessionária e mercado livre em separado)',
      ],
      colunas: colunasPlanilha,
      linhas: visiveis,
    })
  }

  // ── Botões e seletores ────────────────────────────────────────────────────
  const seletorVisao = (
    <div data-tour="acompanhamento-consumo-valores-visao">
      <SegmentedControl
        value={visao}
        onChange={setVisao}
        ariaLabel="Visão"
        options={[
          { value: 'contas', label: 'Contas' },
          { value: 'desvios', label: 'Desvios' },
          { value: 'mercados', label: 'Mercados' },
          { value: 'detalhamento', label: 'Detalhamento' },
        ]}
      />
    </div>
  )

  const botaoGrafico =
    visao === 'mercados' || visao === 'detalhamento' ? (
      <Dica content={graficoAberto ? 'Ocultar os gráficos' : 'Mostrar os gráficos'}>
        <Button
          type="button"
          variant={graficoAberto ? 'default' : 'outline'}
          size="sm"
          className="h-9 gap-1.5 [@media(hover:none)]:h-11"
          aria-expanded={graficoAberto}
          data-tour="acompanhamento-consumo-valores-botao-grafico"
          onClick={() => setEscolhaGrafico(!graficoAberto)}
        >
          <ChartColumn aria-hidden className="h-4 w-4" />
          Gráfico
        </Button>
      </Dica>
    ) : null

  const acoes = podeEditar ? (
    <>
      <Button
        type="button"
        className="h-11 sm:h-9"
        data-tour="acompanhamento-consumo-enviar-faturas"
        onClick={() => inputFaturas.current?.click()}
      >
        <Upload className="h-4 w-4" aria-hidden />
        Enviar faturas
      </Button>
      <Button
        type="button"
        variant="secondary"
        className="h-11 sm:h-9"
        data-tour="acompanhamento-consumo-nova-conta"
        onClick={() => abrir({ conta: null, mes: null, somenteLeitura: false })}
      >
        <Plus className="h-4 w-4" aria-hidden />
        Nova conta
      </Button>
      <input
        ref={inputFaturas}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        aria-label="Faturas para a leitura por IA"
        onChange={(e) => {
          const arquivos = e.target.files ? Array.from(e.target.files) : []
          e.target.value = ''
          if (arquivos.length > 0) setAssistente(arquivos)
        }}
      />
    </>
  ) : null

  const vazio = (
    <EmptyState
      // Sem ícone e sem o respiro próprio (a célula vazia do DataReport já tem `py-12`): cabe na
      // tabela sem barra de rolagem mesmo com pouca altura. O padrão do SDK também é só texto.
      className="py-0"
      title="Nenhum mês no período"
      description="Escolha outro período na barra de filtros."
    />
  )

  let conteudo
  if (q.error) {
    conteudo = (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem="Contas da loja"
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )
  } else if (visao === 'desvios') {
    conteudo = (
      <TabelaDesvios
        consulta={consulta}
        faturas={q.data?.faturas ?? []}
        loading={q.isLoading}
        utilidade={utilidade}
        onUtilidadeChange={setUtilidade}
        emptyState={vazio}
      />
    )
  } else if (visao === 'mercados') {
    conteudo = (
      <TabelaMercados
        consulta={consulta}
        contas={q.data?.contas ?? []}
        loading={q.isLoading}
        graficoAberto={graficoAberto}
        onCabeGrafico={setCabeGrafico}
      />
    )
  } else if (visao === 'detalhamento') {
    conteudo = (
      <TabelaDetalhamento
        consulta={consulta}
        contas={q.data?.contas ?? []}
        meses={painel.data?.meses ?? []}
        loading={q.isLoading}
        carregandoFaturamento={painel.isLoading}
        emptyState={vazio}
        graficoAberto={graficoAberto}
        onCabeGrafico={setCabeGrafico}
      />
    )
  } else {
    conteudo = (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {q.data && pendentes > 0 && (
          <p className="shrink-0 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-foreground">
            {pendentes === 1
              ? '1 mês fechado do período ainda não tem conta cadastrada (marcado como Pendente).'
              : `${pendentes} meses fechados do período ainda não têm conta cadastrada (marcados como Pendente).`}
            {podeEditar && ' Use Enviar faturas ou Cadastrar na linha do mês.'}
          </p>
        )}
        <div
          className="flex min-h-0 flex-1 flex-col"
          data-tour="acompanhamento-consumo-valores-tabela"
        >
          <DataReport
            fillHeight
            loading={q.isLoading}
            columns={colunas}
            data={linhas}
            getRowId={(l) => l.mes}
            onRowClick={abrirLinha}
            rowClassName={(l) => (l.conta ? undefined : 'bg-warning/5')}
            columnVisibilityToggle
            initialColumnVisibility={INICIAIS_OCULTAS}
            countNoun="meses"
            pageSize={50}
            onExport={exportarContas}
            calculadora={{ contexto: `${consulta.empresaId}|${consulta.de}|${consulta.ate}` }}
            emptyState={vazio}
          />
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {/*
          Seletor da visão e botões numa linha fixa, no alto da aba: o mesmo lugar nas quatro
          visões (pedido do usuário, 11/12/2026). Dentro da barra de cada tabela ele pulava de
          altura com o aviso de pendentes e com os totais, que mudam de uma visão para outra.
          No toque a linha já tem a altura do botão Gráfico (h-11, só em Mercados e
          Detalhamento): sem isso ela crescia nessas visões e o seletor descia 4 px.
        */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 [@media(hover:none)]:min-h-11">
          {seletorVisao}
          {botaoGrafico}
          {acoes && <div className="ml-auto flex flex-wrap items-center gap-2">{acoes}</div>}
        </div>
        {conteudo}
      </div>
      {dialogo && (
        <ContaDialog
          key={chaveDialogo}
          empresaId={consulta.empresaId}
          nomeLoja={consulta.nomeLoja}
          conta={dialogo.conta}
          mesSugerido={dialogo.mes}
          somenteLeitura={dialogo.somenteLeitura}
          mesesComConta={mesesComConta}
          onClose={() => setDialogo(null)}
        />
      )}
      {assistente && (
        <AssistenteFaturas
          empresaId={consulta.empresaId}
          nomeLoja={consulta.nomeLoja}
          arquivos={assistente}
          onClose={() => setAssistente(null)}
        />
      )}
    </>
  )
}
