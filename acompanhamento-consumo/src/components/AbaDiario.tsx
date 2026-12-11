import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowLeftRight, ChartColumn, FileText, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import {
  Button,
  ConfirmDialog,
  DataReport,
  DatePicker,
  EmptyState,
  toast,
  type DataReportCardContext,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useCanAccess } from '@gia-cb/sdk/permissions'
import { logAudit } from '@gia-cb/sdk/audit'
import { useDiario, useGravarDiario } from '../api/acompanhamento-consumo'
import {
  fmtData,
  fmtMes,
  hojeSP,
  mesesDoPeriodo,
  MODULE_ID,
  ROTULO_UTILIDADE,
  UTILIDADES,
} from '../helpers'
import {
  colunasDoDiario,
  diaDaSemana,
  montarLinhas,
  textoDaCelula,
  type ColunaDiario,
  type LinhaDiario,
} from '../colunas-diario'
import { exportarDiarioXlsx } from '../planilha-diario'
import { exportarPdfDiario } from '../pdf-diario'
import type { PropsAba } from '../types'
import { DadosDiario } from './DadosDiario'
import { Dica } from './Dica'
import { ErroAoGravar } from './ErroAoGravar'
import { ImportarPlanilha } from './ImportarPlanilha'
import { LancamentoDialog } from './LancamentoDialog'
import { MensagemErro } from './MensagemErro'
import { Recolhivel } from './Recolhivel'
import { TrocasDialog } from './TrocasDialog'

const LANCAR = 'acompanhamento-consumo.lancar'

/** Botão da barra da tabela: no celular (ou no toque), o rótulo fica visível e a altura é 44 px. */
function BotaoBarra({
  icone,
  rotulo,
  dica,
  compacto,
  tour,
  variante = 'ghost',
  sempreRotulo,
  disabled,
  expandido,
  onClick,
}: {
  icone: ReactNode
  rotulo: string
  dica: string
  compacto: boolean
  tour: string
  variante?: 'ghost' | 'default' | 'secondary'
  /** Mostra o rótulo em qualquer largura (a ação principal); as outras, só em área larga ou no toque. */
  sempreRotulo?: boolean
  disabled?: boolean
  /** Botão que abre e fecha uma seção: `aria-expanded` e destaque quando aberta. */
  expandido?: boolean
  onClick: () => void
}) {
  return (
    <Dica content={dica}>
      <Button
        variant={expandido ? 'secondary' : variante}
        data-tour={tour}
        aria-label={rotulo}
        aria-expanded={expandido}
        disabled={disabled}
        onClick={onClick}
        className={cn('px-2.5 @2xl:px-3', compacto && 'h-11 px-3')}
      >
        {icone}
        <span
          className={cn(
            compacto || sempreRotulo
              ? 'inline'
              : 'hidden @[96rem]:inline [@media(hover:none)]:inline'
          )}
        >
          {rotulo}
        </span>
      </Button>
    </Dica>
  )
}

/** Valor de uma coluna para o card do celular. */
function valorNoCard(cols: ColunaDiario[], id: string, l: LinhaDiario): string | null {
  const c = cols.find((x) => x.id === id)
  return c ? textoDaCelula(c, l) : null
}

/**
 * Aba Diário: um lançamento por dia do mês escolhido (os meses da pesquisa), com leitura,
 * consumo em 24 h e evolução de cada utilidade, relógios e medidores internos. Com
 * `.lancar`: novo lançamento, editar, excluir, importar planilha e trocas de medidor. Com
 * `.ler`: trocas (só a lista), Exportar e PDF.
 */
export function AbaDiario({ consulta, compacto, onTotalRegistros }: PropsAba) {
  const podeLancar = useCanAccess(LANCAR)
  const meses = useMemo(
    () => mesesDoPeriodo(consulta.de, consulta.ate),
    [consulta.de, consulta.ate]
  )
  // O mês vale para a pesquisa em que foi escolhido; pesquisa nova abre no último mês.
  const chaveConsulta = `${consulta.empresaId}|${consulta.de}|${consulta.ate}`
  const [escolha, setEscolha] = useState<{ chave: string; mes: string } | null>(null)
  const ultimo = meses[meses.length - 1] ?? consulta.ate
  const mes =
    escolha && escolha.chave === chaveConsulta && meses.includes(escolha.mes) ? escolha.mes : ultimo

  const q = useDiario(consulta.empresaId, mes)
  const dados = q.data
  const linhas = useMemo(() => (dados ? montarLinhas(dados) : []), [dados])
  const colunas = useMemo(() => (dados ? colunasDoDiario(dados) : []), [dados])

  const [lancamento, setLancamento] = useState<{ dia: LinhaDiario | null } | null>(null)
  const [excluir, setExcluir] = useState<LinhaDiario | null>(null)
  const [erroExcluir, setErroExcluir] = useState<unknown>(null)
  const [importando, setImportando] = useState(false)
  const [trocasAbertas, setTrocasAbertas] = useState(false)
  const [gerandoPdf, setGerandoPdf] = useState(false)
  // Seção Dados (água mês a mês, água e gás de cozinha dia a dia): fechada ao abrir a aba,
  // como no sistema anterior; o botão Dados abre e fecha.
  const [dadosAbertos, setDadosAbertos] = useState(false)
  const gravar = useGravarDiario()

  // A tabela mostra pelo menos 5 linhas (pedido do usuário, 11/12/2026): quando a janela fica
  // baixa (ou a seção Dados está aberta), a altura mínima da tabela segura 5 linhas e a aba rola.
  // Medido na própria tabela — moldura do DataReport (título, barra, rodapé, barra lateral) +
  // cabeçalho + 5 linhas —, sem número fixo: a barra quebra em 2 linhas em área estreita. A
  // moldura não muda com a altura da tabela, então a medida não se realimenta. No celular a
  // tabela vira cartões e a regra não vale.
  const caixaTabela = useRef<HTMLDivElement>(null)
  const [alturaMinima, setAlturaMinima] = useState<number | null>(null)
  const nLinhas = Math.min(linhas.length, 5)
  useEffect(() => {
    const caixa = caixaTabela.current
    if (!caixa || compacto || nLinhas === 0) return
    const medir = () => {
      const tabela = caixa.querySelector('table')
      const rolagem = tabela?.parentElement
      const linha = tabela?.querySelector('tbody tr')
      if (!tabela || !rolagem || !linha) return
      const moldura = caixa.offsetHeight - rolagem.clientHeight
      const cabecalho = tabela.querySelector('thead')?.offsetHeight ?? 0
      const precisa = Math.ceil(
        moldura + cabecalho + nLinhas * linha.getBoundingClientRect().height
      )
      setAlturaMinima((a) => (a === precisa ? a : precisa))
    }
    const observador = new ResizeObserver(medir)
    observador.observe(caixa)
    const tabela = caixa.querySelector('table')
    if (tabela) observador.observe(tabela)
    // Sem chamar `medir()` aqui: o ResizeObserver já mede ao começar a observar (e o ESLint do
    // host reprova setState no corpo do effect).
    return () => observador.disconnect()
  }, [compacto, nLinhas, colunas, q.isLoading])
  const usarAlturaMinima = !compacto && nLinhas > 0 && !q.isLoading

  useEffect(() => {
    onTotalRegistros(linhas.length)
  }, [linhas.length, onTotalRegistros])

  async function confirmarExclusao(l: LinhaDiario) {
    try {
      const res = await gravar.mutateAsync({
        empresaId: consulta.empresaId,
        acao: 'excluir',
        id: l.id,
      })
      toast.success(`Lançamento de ${fmtData(l.data)} excluído. O mês foi recalculado.`)
      void logAudit({
        evento: `${MODULE_ID}.diario.excluido`,
        targetType: 'loja',
        targetId: String(consulta.empresaId),
        metadata: { id: l.id, data: l.data, meses: res.meses },
      })
    } catch (e) {
      setErroExcluir(e)
    }
  }

  const colunasTabela = useMemo<ColumnDef<LinhaDiario, unknown>[]>(() => {
    const folha = (c: ColunaDiario): ColumnDef<LinhaDiario, unknown> => ({
      id: c.id,
      header: c.rotulo,
      accessorFn: (l) => c.valor(l),
      cell: ({ row }) => {
        const l = row.original
        const texto = textoDaCelula(c, l)
        const v = c.valor(l)
        if (c.id === 'data')
          return (
            <span className="whitespace-nowrap tabular-nums">
              {texto} <span className="text-muted-foreground">{diaDaSemana(l.data)}</span>
            </span>
          )
        const negativo = c.parte === 'consumo' && typeof v === 'number' && v < 0
        return (
          <span
            className={cn(
              'whitespace-nowrap',
              c.formato !== 'texto' && 'tabular-nums',
              v === null && 'text-muted-foreground',
              negativo && 'font-medium text-destructive'
            )}
          >
            {texto}
          </span>
        )
      },
      meta: {
        label: c.completo,
        calculadora: c.formato === 'numero' ? 'numero' : c.formato === 'pct' ? 'percentual' : false,
        mobile: c.id === 'data' ? 'primary' : 'detail',
      },
      ...(c.id === 'data' ? { size: 130 } : {}),
    })
    // Colunas seguidas do mesmo grupo viram um cabeçalho de grupo (utilidade, relógio, medidor).
    const out: ColumnDef<LinhaDiario, unknown>[] = []
    let k = 0
    while (k < colunas.length) {
      const g = colunas[k].grupo
      let fim = k
      while (fim + 1 < colunas.length && colunas[fim + 1].grupo === g) fim++
      const folhas = colunas.slice(k, fim + 1).map(folha)
      if (g) out.push({ id: `grupo-${colunas[k].id}`, header: g, columns: folhas })
      else out.push(...folhas)
      k = fim + 1
    }
    if (podeLancar)
      out.push({
        id: 'acoes',
        header: 'Ações',
        size: 96,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Dica content="Editar o dia">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar o lançamento de ${fmtData(row.original.data)}`}
                onClick={() => setLancamento({ dia: row.original })}
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </Button>
            </Dica>
            <Dica content="Excluir o dia">
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label={`Excluir o lançamento de ${fmtData(row.original.data)}`}
                onClick={() => setExcluir(row.original)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </Dica>
          </div>
        ),
        meta: { label: 'Ações', calculadora: false, mobile: 'hidden' },
      })
    return out
  }, [colunas, podeLancar])

  const visiveisNoInicio = useMemo(
    () => Object.fromEntries(colunas.filter((c) => c.escondida).map((c) => [c.id, false])),
    [colunas]
  )

  // Card do celular: data, quem leu e, por utilidade, leitura · consumo · evolução.
  const renderCard = (l: LinhaDiario, card: DataReportCardContext) => (
    <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold tabular-nums text-foreground">
            {fmtData(l.data)}{' '}
            <span className="font-normal text-muted-foreground">{diaDaSemana(l.data)}</span>
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {[l.hora, l.responsavel].filter(Boolean).join(' · ') || 'Sem hora nem responsável'}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-1.5 text-sm">
        {UTILIDADES.filter((u) => card.columnVisible(`${u}-consumo`)).map((u) => (
          <div key={u} className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-muted-foreground">{ROTULO_UTILIDADE[u]}</dt>
            <dd className="tabular-nums text-foreground">
              {valorNoCard(colunas, `${u}-leitura`, l)} ·{' '}
              <span className="font-medium">{valorNoCard(colunas, `${u}-consumo`, l)}</span> ·{' '}
              {valorNoCard(colunas, `${u}-evolucao`, l)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-[11px] text-muted-foreground">leitura · consumo em 24 h · evolução</p>
      {podeLancar && (
        <div className="flex gap-2 pt-1">
          <Button
            variant="secondary"
            className="h-11 flex-1"
            onClick={() => setLancamento({ dia: l })}
          >
            <Pencil className="h-4 w-4" aria-hidden />
            Editar
          </Button>
          <Button
            variant="ghost"
            className="h-11 flex-1 text-destructive"
            onClick={() => setExcluir(l)}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            Excluir
          </Button>
        </div>
      )}
    </div>
  )

  // Novo lançamento: hoje, se o mês aberto é o atual; senão, o dia seguinte ao último lançado.
  const hoje = hojeSP()
  const dataSugerida = (() => {
    if (hoje.startsWith(mes)) return hoje
    const ult = linhas[linhas.length - 1]?.data
    if (ult) {
      const [a, m, d] = ult.split('-').map(Number)
      const prox = new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10)
      if (prox.startsWith(mes) && prox <= hoje) return prox
    }
    return `${mes}-01`
  })()

  const seletorMes = (
    <div className="w-full @sm:w-52" data-tour="acompanhamento-consumo-mes">
      <DatePicker
        mode="month"
        size="md"
        controls={compacto ? false : 'md'}
        value={mes}
        min={meses[0]}
        max={ultimo}
        aria-label="Mês do diário"
        onChange={(v) => v && setEscolha({ chave: chaveConsulta, mes: v })}
      />
    </div>
  )

  const acoes = (
    <>
      <BotaoBarra
        icone={<ChartColumn className="h-4 w-4" aria-hidden />}
        rotulo="Dados"
        dica={
          dadosAbertos
            ? 'Ocultar os dados de água e gás'
            : 'Água mês a mês e água e gás de cozinha dia a dia, com gráfico'
        }
        compacto={compacto}
        tour="acompanhamento-consumo-botao-dados"
        expandido={dadosAbertos}
        onClick={() => setDadosAbertos((v) => !v)}
      />
      {podeLancar && (
        <BotaoBarra
          icone={<Plus className="h-4 w-4" aria-hidden />}
          rotulo="Novo lançamento"
          dica="Lançar as leituras de um dia"
          compacto={compacto}
          tour="acompanhamento-consumo-novo"
          variante="default"
          sempreRotulo
          disabled={!dados}
          onClick={() => setLancamento({ dia: null })}
        />
      )}
      {podeLancar && (
        <BotaoBarra
          icone={<Upload className="h-4 w-4" aria-hidden />}
          rotulo="Importar planilha"
          dica="Lançar vários dias de uma planilha (.xlsx ou .csv)"
          compacto={compacto}
          tour="acompanhamento-consumo-importar"
          disabled={!dados}
          onClick={() => setImportando(true)}
        />
      )}
      <BotaoBarra
        icone={<ArrowLeftRight className="h-4 w-4" aria-hidden />}
        rotulo="Trocas de medidor"
        dica="Trocas de relógio registradas na loja"
        compacto={compacto}
        tour="acompanhamento-consumo-trocas"
        disabled={!dados}
        onClick={() => setTrocasAbertas(true)}
      />
      <BotaoBarra
        icone={<FileText className="h-4 w-4" aria-hidden />}
        rotulo={gerandoPdf ? 'Gerando…' : 'PDF'}
        dica="Baixar o diário do mês em PDF"
        compacto={compacto}
        tour="acompanhamento-consumo-pdf"
        disabled={!dados || q.isFetching || linhas.length === 0 || gerandoPdf}
        onClick={async () => {
          setGerandoPdf(true)
          try {
            await exportarPdfDiario(linhas, colunas, consulta.nomeLoja, mes)
          } catch (e) {
            console.error('[acompanhamento-consumo] PDF do diário:', e)
            toast.error('Não foi possível gerar o PDF. Tente de novo.')
          } finally {
            setGerandoPdf(false)
          }
        }}
      />
    </>
  )

  const estadoVazio = q.error ? (
    <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
      <MensagemErro
        erro={q.error}
        origem={`Diário de ${fmtMes(mes)}`}
        onTentarDeNovo={() => void q.refetch()}
      />
    </div>
  ) : (
    <EmptyState
      // Sem ícone e sem o respiro próprio do EmptyState: a célula vazia do DataReport já tem
      // `py-12`, e os dois juntos passavam da altura da tabela (barra de rolagem com a tabela
      // vazia). O padrão do SDK para tabela vazia também é só texto.
      className="py-0"
      title={`Nenhum lançamento em ${fmtMes(mes)}`}
      description={
        podeLancar
          ? 'Use Novo lançamento para lançar as leituras do dia, ou Importar planilha para lançar vários dias.'
          : 'A loja ainda não lançou leituras neste mês.'
      }
    />
  )

  // Tabela vazia: só a coluna Data. Com todas as colunas, o cabeçalho passa da largura da
  // tela (barra de rolagem lateral) e a mensagem fica centrada na tabela inteira, fora do meio.
  const vazia = !q.isLoading && linhas.length === 0
  const colunasVazia = colunasTabela.filter((c) => c.id === 'data')

  return (
    <>
      {/* A coluna rola quando a tabela não caberia com 5 linhas (com ou sem a seção Dados). */}
      <div className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <Recolhivel visivel={dadosAbertos}>
          <DadosDiario consulta={consulta} mes={mes} dados={dados} aberta={dadosAbertos} />
        </Recolhivel>
        <div
          ref={caixaTabela}
          className="flex min-h-0 flex-1 flex-col"
          style={usarAlturaMinima && alturaMinima ? { minHeight: alturaMinima } : undefined}
          data-tour="acompanhamento-consumo-tabela-diario"
        >
          <DataReport
            // Remonta quando as colunas mudam (configuração da loja): a visibilidade inicial
            // (evolução dos relógios escondida) só vale na montagem.
            key={(vazia ? 'vazia|' : '') + colunas.map((c) => c.id).join('|')}
            title="Diário"
            subtitle={`${consulta.nomeLoja} · ${fmtMes(mes)}`}
            columns={vazia ? colunasVazia : colunasTabela}
            data={linhas}
            loading={q.isLoading}
            filters={seletorMes}
            actions={acoes}
            toolbarTourId="acompanhamento-consumo-exportar"
            getRowId={(l) => String(l.id)}
            fillHeight
            pageSize={50}
            countNoun="dias"
            columnVisibilityToggle
            initialColumnVisibility={visiveisNoInicio}
            columnPinning={{ left: ['data'], right: podeLancar ? ['acoes'] : [] }}
            calculadora={{ grade: 'diario', rotulo: 'Diário', contexto: `${chaveConsulta}|${mes}` }}
            emptyState={estadoVazio}
            renderCard={renderCard}
            onExport={async (visiveis) => {
              try {
                await exportarDiarioXlsx(visiveis, linhas.length, colunas, consulta.nomeLoja, mes)
              } catch (e) {
                console.error('[acompanhamento-consumo] Excel do diário:', e)
                toast.error('Não foi possível gerar a planilha. Tente de novo.')
              }
            }}
          />
        </div>
      </div>

      {lancamento && dados && (
        <LancamentoDialog
          empresaId={consulta.empresaId}
          config={dados.config}
          medidores={dados.medidores}
          inicial={lancamento.dia}
          dataSugerida={dataSugerida}
          onClose={() => setLancamento(null)}
        />
      )}

      <ConfirmDialog
        open={excluir !== null}
        onOpenChange={(o) => !o && setExcluir(null)}
        tone="danger"
        title="Excluir o lançamento?"
        description={
          excluir
            ? `O lançamento de ${fmtData(excluir.data)} será apagado, e o consumo de ${fmtMes(excluir.data.slice(0, 7))} (e do dia seguinte, mesmo no mês seguinte) será recalculado. A exclusão fica na auditoria.`
            : ''
        }
        confirmLabel="Excluir"
        onConfirm={() => (excluir ? confirmarExclusao(excluir) : undefined)}
      />

      <ErroAoGravar
        erro={erroExcluir}
        titulo="O lançamento não foi excluído"
        origem="Gravação do diário"
        aviso="Nada foi alterado. Veja o motivo abaixo."
        onFechar={() => setErroExcluir(null)}
      />

      {dados && (
        <>
          <ImportarPlanilha
            empresaId={consulta.empresaId}
            nomeLoja={consulta.nomeLoja}
            config={dados.config}
            medidores={dados.medidores}
            mes={mes}
            compacto={compacto}
            open={importando}
            onOpenChange={setImportando}
          />
          <TrocasDialog
            empresaId={consulta.empresaId}
            nomeLoja={consulta.nomeLoja}
            trocas={dados.trocas}
            podeLancar={podeLancar}
            compacto={compacto}
            open={trocasAbertas}
            onOpenChange={setTrocasAbertas}
          />
        </>
      )}
    </>
  )
}
