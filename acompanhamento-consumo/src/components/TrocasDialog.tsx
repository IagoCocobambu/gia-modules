import { useCallback, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  ConfirmDialog,
  DataReport,
  DatePicker,
  Field,
  FormModal,
  FormSection,
  Input,
  Modal,
  Select,
  Switch,
  toast,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { logAudit } from '@gia-cb/sdk/audit'
import { useGravarTroca } from '../api/acompanhamento-consumo'
import {
  fmtData,
  fmtDataHora,
  fmtNum,
  hojeSP,
  MODULE_ID,
  ROTULO_UTILIDADE,
  TRACO,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { lerNumero, paraCampo } from '../lancamento-diario'
import type { EntradaTroca, TrocaMedidor } from '../types'
import { Dica } from './Dica'
import { ErroAoGravar } from './ErroAoGravar'

interface Props {
  empresaId: number
  nomeLoja: string
  trocas: TrocaMedidor[]
  /** `.lancar`: registra, edita e exclui. Sem ela, só a lista. */
  podeLancar: boolean
  compacto: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface Rascunho {
  id?: number
  utilidade: Utilidade | ''
  data: string
  leituraAntiga: string
  leituraNova: string
  observacao: string
  /** Editar uma troca excluída a reativa. */
  excluida: boolean
}

const VAZIO: Rascunho = {
  utilidade: '',
  data: '',
  leituraAntiga: '',
  leituraNova: '',
  observacao: '',
  excluida: false,
}

/**
 * Trocas de medidor da loja (R15): a lista, o registro (nova/editar) e a exclusão (lógica).
 * A troca só fica REGISTRADA — leitura final do relógio antigo, inicial do novo e a diferença
 * — e não entra na conta do consumo: o consumo do dia da troca sai como a conta dá (pode ficar
 * negativo).
 */
export function TrocasDialog({
  empresaId,
  nomeLoja,
  trocas,
  podeLancar,
  compacto,
  open,
  onOpenChange,
}: Props) {
  const [verExcluidas, setVerExcluidas] = useState(false)
  const [editando, setEditando] = useState<Rascunho | null>(null)
  const [erros, setErros] = useState<Partial<Record<keyof Rascunho, string>>>({})
  const [excluir, setExcluir] = useState<TrocaMedidor | null>(null)
  const [erroGravar, setErroGravar] = useState<{ erro: unknown; titulo: string } | null>(null)
  const gravar = useGravarTroca()
  const hoje = hojeSP()

  const lista = useMemo(
    () =>
      trocas
        .filter((t) => verExcluidas || t.ativo)
        .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id),
    [trocas, verExcluidas]
  )
  const excluidas = trocas.filter((t) => !t.ativo).length

  const abrirEdicao = useCallback(
    (t: TrocaMedidor | null) => {
      setErros({})
      setEditando(
        t
          ? {
              id: t.id,
              utilidade: t.utilidade,
              data: t.data,
              leituraAntiga: paraCampo(t.leituraAntiga),
              leituraNova: paraCampo(t.leituraNova),
              observacao: t.observacao,
              excluida: !t.ativo,
            }
          : { ...VAZIO, data: hoje }
      )
    },
    [hoje]
  )

  const colunas = useMemo<ColumnDef<TrocaMedidor, unknown>[]>(() => {
    const cols: ColumnDef<TrocaMedidor, unknown>[] = [
      {
        id: 'data',
        header: 'Data',
        accessorFn: (t) => t.data,
        cell: ({ row }) => <span className="tabular-nums">{fmtData(row.original.data)}</span>,
        meta: { mobile: 'primary', calculadora: false },
      },
      {
        id: 'utilidade',
        header: 'Utilidade',
        accessorFn: (t) => ROTULO_UTILIDADE[t.utilidade] ?? t.utilidade,
        meta: { mobile: 'primary' },
      },
      {
        id: 'antiga',
        header: 'Leitura final do antigo',
        accessorFn: (t) => t.leituraAntiga,
        cell: ({ row }) => (
          <span className="tabular-nums">{fmtNum(row.original.leituraAntiga)}</span>
        ),
        meta: { calculadora: 'numero' },
      },
      {
        id: 'nova',
        header: 'Leitura inicial do novo',
        accessorFn: (t) => t.leituraNova,
        cell: ({ row }) => <span className="tabular-nums">{fmtNum(row.original.leituraNova)}</span>,
        meta: { calculadora: 'numero' },
      },
      {
        id: 'diferenca',
        header: 'Diferença',
        accessorFn: (t) => t.diferenca,
        cell: ({ row }) => (
          <span className="tabular-nums">
            {fmtNum(row.original.diferenca)}
            {row.original.diferenca !== null && ` ${UNIDADE[row.original.utilidade] ?? ''}`}
          </span>
        ),
        meta: { calculadora: 'numero' },
      },
      {
        id: 'observacao',
        header: 'Observação',
        accessorFn: (t) => t.observacao || TRACO,
      },
      { id: 'usuario', header: 'Usuário', accessorFn: (t) => t.usuario || TRACO },
      {
        id: 'alteradoEm',
        header: 'Alterado em',
        accessorFn: (t) => t.alteradoEm,
        cell: ({ row }) => (
          <span className="tabular-nums">{fmtDataHora(row.original.alteradoEm)}</span>
        ),
        meta: { calculadora: false },
      },
    ]
    if (verExcluidas)
      cols.push({
        id: 'situacao',
        header: 'Situação',
        accessorFn: (t) => (t.ativo ? 'Registrada' : 'Excluída'),
        cell: ({ row }) =>
          row.original.ativo ? (
            <Badge variant="success">Registrada</Badge>
          ) : (
            <Badge variant="secondary">Excluída</Badge>
          ),
      })
    if (podeLancar)
      cols.push({
        id: 'acoes',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Dica content={row.original.ativo ? 'Editar a troca' : 'Editar e reativar a troca'}>
              <Button
                variant="ghost"
                size={compacto ? 'md' : 'icon'}
                className={cn(compacto && 'h-11')}
                aria-label={`Editar a troca de ${fmtData(row.original.data)}`}
                onClick={() => abrirEdicao(row.original)}
              >
                <Pencil className="h-4 w-4" aria-hidden />
                <span className={compacto ? 'inline' : 'hidden'}>Editar</span>
              </Button>
            </Dica>
            {row.original.ativo && (
              <Dica content="Excluir a troca">
                <Button
                  variant="ghost"
                  size={compacto ? 'md' : 'icon'}
                  className={cn('text-destructive', compacto && 'h-11')}
                  aria-label={`Excluir a troca de ${fmtData(row.original.data)}`}
                  onClick={() => setExcluir(row.original)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  <span className={compacto ? 'inline' : 'hidden'}>Excluir</span>
                </Button>
              </Dica>
            )}
          </div>
        ),
        meta: { mobile: 'primary', calculadora: false, label: 'Ações' },
      })
    return cols
  }, [podeLancar, verExcluidas, compacto, abrirEdicao])

  function validar(r: Rascunho) {
    const e: Partial<Record<keyof Rascunho, string>> = {}
    if (!r.utilidade) e.utilidade = 'Escolha a utilidade.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.data)) e.data = 'Escolha a data da troca.'
    else if (r.data > hoje) e.data = 'A data não pode ser futura.'
    const antiga = lerNumero(r.leituraAntiga)
    const nova = lerNumero(r.leituraNova)
    if (antiga === null) e.leituraAntiga = 'Informe a leitura.'
    else if (antiga === undefined) e.leituraAntiga = 'Número inválido.'
    if (nova === null) e.leituraNova = 'Informe a leitura.'
    else if (nova === undefined) e.leituraNova = 'Número inválido.'
    if (r.observacao.trim().length > 500) e.observacao = 'No máximo 500 caracteres.'
    return e
  }

  async function salvar(r: Rascunho) {
    const troca: EntradaTroca = {
      utilidade: r.utilidade as Utilidade,
      data: r.data,
      leituraAntiga: lerNumero(r.leituraAntiga) as number,
      leituraNova: lerNumero(r.leituraNova) as number,
      observacao: r.observacao.trim(),
    }
    if (r.id) troca.id = r.id
    try {
      await gravar.mutateAsync({ empresaId, acao: 'salvar', troca })
      toast.success(r.excluida ? 'Troca de medidor reativada.' : 'Troca de medidor registrada.')
      void logAudit({
        evento: `${MODULE_ID}.troca.salva`,
        targetType: 'loja',
        targetId: String(empresaId),
        metadata: { id: r.id ?? null, utilidade: troca.utilidade, data: troca.data },
      })
      setEditando(null)
    } catch (e) {
      setErroGravar({ erro: e, titulo: 'A troca de medidor não foi salva' })
    }
  }

  async function confirmarExclusao(t: TrocaMedidor) {
    try {
      await gravar.mutateAsync({ empresaId, acao: 'excluir', id: t.id })
      toast.success(`Troca de ${fmtData(t.data)} excluída.`)
      void logAudit({
        evento: `${MODULE_ID}.troca.excluida`,
        targetType: 'loja',
        targetId: String(empresaId),
        metadata: { id: t.id, utilidade: t.utilidade, data: t.data },
      })
    } catch (e) {
      setErroGravar({ erro: e, titulo: 'A troca de medidor não foi excluída' })
    }
  }

  const antiga = editando ? lerNumero(editando.leituraAntiga) : null
  const nova = editando ? lerNumero(editando.leituraNova) : null
  const diferenca =
    typeof antiga === 'number' && typeof nova === 'number'
      ? Math.round((antiga - nova) * 100) / 100
      : null
  const set = (p: Partial<Rascunho>) => setEditando((x) => (x ? { ...x, ...p } : x))

  return (
    <>
      {/*
        A lista sai da tela enquanto o formulário está aberto: o `Modal` (Radix) trava o clique
        fora dele (`pointer-events: none` no body) e o `FormModal` abre por portal fora dele —
        com os dois abertos, nenhum campo do formulário recebe o clique. Volta ao salvar ou
        cancelar. Apagar quando o SDK permitir `FormModal` sobre `Modal`
        (docs/questionamentos-sdk/Q-06-formmodal-sobre-modal.md).
      */}
      <Modal open={open && editando === null} onOpenChange={onOpenChange}>
        <Modal.Content size="2xl">
          <Modal.Header>
            <Modal.Title>Trocas de medidor · {nomeLoja}</Modal.Title>
            <Modal.Description>
              Quando um relógio é trocado, registre a leitura final do antigo e a inicial do novo. A
              troca fica só registrada: ela não entra na conta do consumo, e o consumo do dia da
              troca sai como a conta dá (pode ficar negativo).
            </Modal.Description>
          </Modal.Header>
          <Modal.Body className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Switch
                checked={verExcluidas}
                onCheckedChange={setVerExcluidas}
                label={`Mostrar as excluídas${excluidas > 0 ? ` (${excluidas})` : ''}`}
                labelSide="right"
              />
              {podeLancar && (
                <Button className={cn(compacto && 'h-11')} onClick={() => abrirEdicao(null)}>
                  <Plus className="h-4 w-4" aria-hidden />
                  Registrar troca
                </Button>
              )}
            </div>
            <DataReport
              columns={colunas}
              data={lista}
              getRowId={(t) => String(t.id)}
              fullscreenToggle={false}
              maxBodyHeight="50vh"
              countNoun="trocas"
              pageSize={50}
              emptyState={
                <p className="text-sm text-muted-foreground">
                  Nenhuma troca de medidor registrada nesta loja.
                </p>
              }
            />
          </Modal.Body>
        </Modal.Content>
      </Modal>

      {editando && erroGravar === null && (
        <FormModal
          title={
            editando.id
              ? editando.excluida
                ? 'Editar e reativar a troca de medidor'
                : 'Editar a troca de medidor'
              : 'Registrar troca de medidor'
          }
          saveLabel={editando.excluida ? 'Salvar e reativar' : 'Salvar'}
          onClose={() => setEditando(null)}
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            const er = validar(editando)
            setErros(er)
            if (Object.keys(er).length === 0) void salvar(editando)
          }}
          saving={gravar.isPending}
        >
          <FormSection title="Troca" help="Só registro: a diferença não muda o consumo do diário.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Utilidade" required error={erros.utilidade}>
                {(c) => (
                  <Select
                    value={editando.utilidade || undefined}
                    onValueChange={(v) => set({ utilidade: v as Utilidade })}
                  >
                    <Select.Trigger
                      id={c.id}
                      aria-describedby={c['aria-describedby']}
                      invalid={!!erros.utilidade}
                      placeholder="Escolha"
                    >
                      <Select.Value placeholder="Escolha" />
                    </Select.Trigger>
                    <Select.Content>
                      {UTILIDADES.map((u) => (
                        <Select.Item key={u} value={u}>
                          {ROTULO_UTILIDADE[u]}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                )}
              </Field>
              <Field label="Data da troca" required error={erros.data}>
                {(c) => (
                  <DatePicker
                    {...c}
                    value={editando.data}
                    max={hoje}
                    invalid={!!erros.data}
                    onChange={(v) => set({ data: v })}
                  />
                )}
              </Field>
              <Field label="Leitura final do relógio antigo" required error={erros.leituraAntiga}>
                {(c) => (
                  <Input
                    {...c}
                    value={editando.leituraAntiga}
                    inputMode="decimal"
                    autoComplete="off"
                    className="tabular-nums"
                    onChange={(ev) => set({ leituraAntiga: ev.target.value })}
                  />
                )}
              </Field>
              <Field label="Leitura inicial do relógio novo" required error={erros.leituraNova}>
                {(c) => (
                  <Input
                    {...c}
                    value={editando.leituraNova}
                    inputMode="decimal"
                    autoComplete="off"
                    className="tabular-nums"
                    onChange={(ev) => set({ leituraNova: ev.target.value })}
                  />
                )}
              </Field>
            </div>
            <p className="text-sm tabular-nums text-muted-foreground">
              Diferença (antigo − novo):{' '}
              <span className="font-semibold text-foreground">{fmtNum(diferenca)}</span>
              {diferenca !== null && editando.utilidade ? ` ${UNIDADE[editando.utilidade]}` : ''}
            </p>
            <Field label="Observação" error={erros.observacao}>
              {(c) => (
                <Input
                  {...c}
                  value={editando.observacao}
                  maxLength={500}
                  onChange={(ev) => set({ observacao: ev.target.value })}
                />
              )}
            </Field>
          </FormSection>
        </FormModal>
      )}

      <ConfirmDialog
        open={excluir !== null}
        onOpenChange={(o) => !o && setExcluir(null)}
        tone="danger"
        title="Excluir a troca de medidor?"
        description={
          excluir
            ? `A troca de ${ROTULO_UTILIDADE[excluir.utilidade] ?? excluir.utilidade} em ${fmtData(excluir.data)} sai da lista (fica nas excluídas e pode ser reativada pela edição). O consumo do diário não muda.`
            : ''
        }
        confirmLabel="Excluir"
        onConfirm={() => (excluir ? confirmarExclusao(excluir) : undefined)}
      />

      <ErroAoGravar
        erro={erroGravar?.erro ?? null}
        titulo={erroGravar?.titulo ?? ''}
        origem="Trocas de medidor"
        aviso={editando ? undefined : 'Nada foi alterado. Veja o motivo abaixo.'}
        onFechar={() => setErroGravar(null)}
      />
    </>
  )
}
