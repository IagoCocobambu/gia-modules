import { useEffect, useMemo, useState } from 'react'
import { ListChecks, Search, Sparkles } from 'lucide-react'
import {
  AuditDiff,
  Badge,
  Button,
  DataReport,
  EmptyState,
  IconInput,
  Modal,
  Select,
  type ColumnDef,
} from '@gia-cb/ui'
import { useAuditoria } from '../api/acompanhamento-consumo'
import { diasNoMes, fmtDataHora, fmtMes } from '../helpers'
import { baixarPlanilha } from '../planilha-tabela'
import type { EventoAuditoria, MudancaAuditoria, PropsAba } from '../types'
import { MensagemErro } from './MensagemErro'

const TELAS: { valor: string; rotulo: string }[] = [
  { valor: 'diario', rotulo: 'Diário' },
  { valor: 'faturas', rotulo: 'Contas' },
  { valor: 'configuracoes', rotulo: 'Configurações' },
  { valor: 'trocas', rotulo: 'Trocas de medidor' },
]

const ACOES: { valor: string; rotulo: string }[] = [
  { valor: 'criacao', rotulo: 'Criação' },
  { valor: 'alteracao', rotulo: 'Alteração' },
  { valor: 'exclusao', rotulo: 'Exclusão' },
  { valor: 'importacao', rotulo: 'Importação' },
]

const TODAS = 'todas'

/** Uma linha do Excel: um campo alterado de um evento (ou o evento, sem mudança detalhada). */
interface LinhaPlanilha {
  e: EventoAuditoria
  m: MudancaAuditoria | null
}

const rotuloTela = (t: string) => TELAS.find((x) => x.valor === t)?.rotulo ?? t

/** A ação gravada (`importacao_lote` no legado) no grupo do filtro. */
function grupoAcao(a: string): string {
  return a.startsWith('importacao') ? 'importacao' : a
}
const rotuloAcao = (a: string) => ACOES.find((x) => x.valor === grupoAcao(a))?.rotulo ?? a

/** Busca sem acento e sem maiúsculas. */
function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function textoDoEvento(e: EventoAuditoria): string {
  return normalizar(
    [
      e.usuario,
      rotuloTela(e.tela),
      rotuloAcao(e.acao),
      e.resumo,
      e.origemIa ? 'leitura por ia' : '',
      ...e.mudancas.map((m) => `${m.rotulo} ${m.antes} ${m.depois}`),
    ].join(' ')
  )
}

/**
 * Aba Auditoria (D08): quem mudou o quê no diário, nas contas, nas configurações e nas trocas
 * de medidor da loja, no período. Abrir uma linha mostra o antes → depois de cada campo.
 */
export function AbaAuditoria({ consulta, onTotalRegistros }: PropsAba) {
  const de = `${consulta.de}-01`
  const ate = `${consulta.ate}-${String(diasNoMes(consulta.ate)).padStart(2, '0')}`
  const q = useAuditoria(consulta.empresaId, de, ate)

  const [tela, setTela] = useState(TODAS)
  const [acao, setAcao] = useState(TODAS)
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState<EventoAuditoria | null>(null)

  const eventos = useMemo(() => q.data?.eventos ?? [], [q.data])
  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim())
    return eventos.filter(
      (e) =>
        (tela === TODAS || e.tela === tela) &&
        (acao === TODAS || grupoAcao(e.acao) === acao) &&
        (!termo || textoDoEvento(e).includes(termo))
    )
  }, [eventos, tela, acao, busca])

  useEffect(() => {
    onTotalRegistros(q.data ? filtrados.length : 0)
  }, [onTotalRegistros, q.data, filtrados.length])

  const filtrando = tela !== TODAS || acao !== TODAS || busca.trim() !== ''

  const colunas = useMemo<ColumnDef<EventoAuditoria, unknown>[]>(
    () => [
      {
        id: 'criadoEm',
        accessorKey: 'criadoEm',
        header: 'Quando',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums">
            {fmtDataHora(row.original.criadoEm)}
          </span>
        ),
      },
      {
        id: 'usuario',
        accessorKey: 'usuario',
        header: 'Usuário',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => row.original.usuario || '—',
      },
      {
        id: 'tela',
        accessorFn: (e) => rotuloTela(e.tela),
        header: 'Tela',
        meta: { calculadora: false },
      },
      {
        id: 'acao',
        accessorFn: (e) => rotuloAcao(e.acao),
        header: 'Ação',
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-1.5">
            <span>{rotuloAcao(row.original.acao)}</span>
            {row.original.origemIa && (
              <Badge variant="info" className="gap-1 whitespace-nowrap">
                <Sparkles className="h-3 w-3" aria-hidden />
                Leitura por IA
              </Badge>
            )}
          </span>
        ),
      },
      {
        id: 'resumo',
        accessorKey: 'resumo',
        header: 'Resumo',
        meta: { calculadora: false, width: 280 },
        cell: ({ row }) => (
          <span className="block min-w-64 whitespace-normal">{row.original.resumo || '—'}</span>
        ),
      },
      {
        id: 'mudancas',
        accessorFn: (e) => e.mudancas.length,
        header: 'Mudanças',
        meta: { calculadora: false },
        cell: ({ row }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11 sm:h-8"
            onClick={(ev) => {
              ev.stopPropagation()
              setAberto(row.original)
            }}
          >
            <ListChecks className="h-4 w-4" aria-hidden />
            {row.original.mudancas.length === 0
              ? 'Ver'
              : row.original.mudancas.length === 1
                ? '1 campo'
                : `${row.original.mudancas.length} campos`}
          </Button>
        ),
      },
    ],
    []
  )

  const exportar = (visiveis: EventoAuditoria[]) =>
    baixarPlanilha<LinhaPlanilha>({
      aba: 'Auditoria',
      detalhe: `Auditoria - ${consulta.nomeLoja}`,
      periodo: `${consulta.de} a ${consulta.ate}`,
      titulo: `Auditoria · ${consulta.nomeLoja} · ${fmtMes(consulta.de)} a ${fmtMes(consulta.ate)}`,
      contexto: [
        tela !== TODAS ? `tela: ${rotuloTela(tela)}` : '',
        acao !== TODAS ? `ação: ${rotuloAcao(acao)}` : '',
        busca.trim() ? `busca: “${busca.trim()}”` : '',
        `${visiveis.length} de ${eventos.length} eventos`,
        q.data?.limitado ? 'lista limitada aos 1.000 eventos mais novos' : '',
      ].filter(Boolean),
      // Uma linha por campo alterado (o evento sem mudança detalhada vai numa linha só).
      colunas: [
        { titulo: 'Quando', largura: 20, valor: (l) => fmtDataHora(l.e.criadoEm) },
        { titulo: 'Usuário', largura: 22, valor: (l) => l.e.usuario || null },
        { titulo: 'Tela', largura: 16, valor: (l) => rotuloTela(l.e.tela) },
        { titulo: 'Ação', largura: 14, valor: (l) => rotuloAcao(l.e.acao) },
        { titulo: 'Leitura por IA', largura: 12, valor: (l) => (l.e.origemIa ? 'Sim' : 'Não') },
        { titulo: 'Resumo', largura: 50, valor: (l) => l.e.resumo || null },
        { titulo: 'Campo', largura: 30, valor: (l) => l.m?.rotulo || l.m?.campo || null },
        { titulo: 'Antes', largura: 30, valor: (l) => l.m?.antes ?? null },
        { titulo: 'Depois', largura: 30, valor: (l) => l.m?.depois ?? null },
      ],
      linhas: visiveis.flatMap<LinhaPlanilha>((e) =>
        e.mudancas.length === 0 ? [{ e, m: null }] : e.mudancas.map((m) => ({ e, m }))
      ),
    })

  if (q.error) {
    return (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem="Auditoria da loja"
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )
  }

  const filtros = (
    <div
      className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
      data-tour="acompanhamento-consumo-auditoria-filtros"
    >
      <div className="w-full sm:w-64">
        <IconInput
          icon={Search}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar usuário, resumo, campo…"
          aria-label="Buscar na auditoria"
        />
      </div>
      <div className="w-full sm:w-44">
        <Select value={tela} onValueChange={setTela}>
          <Select.Trigger aria-label="Tela">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={TODAS}>Todas as telas</Select.Item>
            {TELAS.map((t) => (
              <Select.Item key={t.valor} value={t.valor}>
                {t.rotulo}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      </div>
      <div className="w-full sm:w-40">
        <Select value={acao} onValueChange={setAcao}>
          <Select.Trigger aria-label="Ação">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={TODAS}>Todas as ações</Select.Item>
            {ACOES.map((a) => (
              <Select.Item key={a.valor} value={a.valor}>
                {a.rotulo}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      </div>
      {filtrando && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-11 sm:h-9"
          onClick={() => {
            setTela(TODAS)
            setAcao(TODAS)
            setBusca('')
          }}
        >
          Limpar filtros
        </Button>
      )}
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {q.data?.limitado && (
        <p
          role="status"
          className="shrink-0 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-foreground"
        >
          O período tem mais de 1.000 eventos: a lista mostra os 1.000 mais novos. Para ver os mais
          antigos, pesquise um período menor.
        </p>
      )}
      <div
        className="flex min-h-0 flex-1 flex-col"
        data-tour="acompanhamento-consumo-auditoria-tabela"
      >
        <DataReport
          fillHeight
          loading={q.isLoading}
          columns={colunas}
          data={filtrados}
          getRowId={(e) => String(e.id)}
          filters={filtros}
          conditionalFilters={false}
          onRowClick={setAberto}
          countNoun="eventos"
          pageSize={50}
          calculadora={false}
          onExport={exportar}
          emptyState={
            <EmptyState
              // Sem ícone e sem o respiro próprio (a célula vazia do DataReport já tem `py-12`): cabe na
              // tabela sem barra de rolagem mesmo com pouca altura. O padrão do SDK também é só texto.
              className="py-0"
              title={filtrando ? 'Nenhum evento com estes filtros' : 'Nenhuma alteração no período'}
              description={
                filtrando
                  ? 'Mude ou limpe os filtros para ver os outros eventos.'
                  : 'Toda gravação no módulo (dia, conta, configuração, troca de medidor) aparece aqui.'
              }
            />
          }
        />
      </div>

      <Modal open={aberto !== null} onOpenChange={(o) => !o && setAberto(null)}>
        <Modal.Content size="lg">
          {aberto && (
            <>
              <Modal.Header>
                <Modal.Title>
                  {rotuloAcao(aberto.acao)} · {rotuloTela(aberto.tela)}
                </Modal.Title>
                <Modal.Description>
                  {fmtDataHora(aberto.criadoEm)} · {aberto.usuario || 'usuário não informado'}
                </Modal.Description>
              </Modal.Header>
              <Modal.Body className="flex flex-col gap-3">
                {aberto.origemIa && (
                  <p className="flex items-start gap-2 rounded-lg border border-info/30 bg-info/10 px-3 py-2 text-sm text-foreground">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden />
                    Os dados vieram da leitura das faturas por IA e foram conferidos e aprovados por{' '}
                    {aberto.usuario || 'quem gravou'}.
                  </p>
                )}
                {aberto.resumo && <p className="text-sm text-foreground">{aberto.resumo}</p>}
                {aberto.mudancas.length > 0 ? (
                  <AuditDiff
                    campos={aberto.mudancas.map((m) => ({
                      campo: m.rotulo || m.campo,
                      de: m.antes,
                      para: m.depois,
                    }))}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Este evento não tem o antes e o depois de cada campo (criação, exclusão ou
                    importação guardam só o resumo acima).
                  </p>
                )}
              </Modal.Body>
            </>
          )}
        </Modal.Content>
      </Modal>
    </div>
  )
}
