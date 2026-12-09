import { useState, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import {
  DatePicker,
  Field,
  FormModal,
  FormSection,
  Input,
  Modal,
  Switch,
  Tabs,
  toast,
} from '@gia-cb/ui'
import { logAudit } from '@gia-cb/sdk/audit'
import { useGravarConta } from '../api/acompanhamento-consumo'
import {
  comCampo,
  paresDe,
  formDaConta,
  formVazio,
  validarConta,
  valorDoCampo,
  type ChaveCampo,
  type ErrosConta,
  type FormConta,
} from '../form-conta'
import {
  ehRecusaDeAmbienteDeTeste,
  fmtMes,
  fmtMoeda,
  fmtNum,
  hojeSP,
  mesAtualSP,
  MODULE_ID,
  ROTULO_UTILIDADE,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { lerNumero } from '../numero-digitado'
import { tarifa } from '../regras'
import type { ContaMes } from '../types'
import { SeletorMes } from './SeletorMes'
import { MensagemErro } from './MensagemErro'

/** Uma aba por utilidade, na ordem do passo a passo da conta nova. */
const ABAS: { id: Utilidade; curto: string }[] = [
  { id: 'energia', curto: 'Energia' },
  { id: 'agua', curto: 'Água' },
  { id: 'gasCozinha', curto: 'Gás coz.' },
  { id: 'gasAr', curto: 'Gás ar' },
]

/** Aba onde fica o campo de cada chave de erro (`mes` e `geral` ficam fora das abas). */
function abaDoCampo(chave: string): Utilidade | null {
  if (chave.startsWith('energiaML.')) return 'energia'
  const u = chave.split('.')[0]
  return (UTILIDADES as readonly string[]).includes(u) ? (u as Utilidade) : null
}

interface Props {
  empresaId: number
  nomeLoja: string
  /** Conta existente (editar ou ver) ou `null` (cadastro). */
  conta: ContaMes | null
  /** Mês de pagamento já escolhido no cadastro (linha pendente). */
  mesSugerido?: string | null
  /** Sem `.aprovar`: só mostra. */
  somenteLeitura: boolean
  /** Meses de pagamento que já têm conta (o cadastro recusa). */
  mesesComConta: string[]
  onClose: () => void
}

/**
 * Cadastro, edição e consulta da conta do mês (R19), preenchida à mão. As faturas lidas por IA
 * entram pelo assistente de faturas (`AssistenteFaturas`, R20). Só "Salvar" grava.
 */
export function ContaDialog({
  empresaId,
  nomeLoja,
  conta,
  mesSugerido,
  somenteLeitura,
  mesesComConta,
  onClose,
}: Props) {
  const novo = conta === null
  const gravar = useGravarConta()
  const [form, setForm] = useState<FormConta>(() =>
    conta ? formDaConta(conta) : formVazio(mesSugerido ?? '')
  )

  // Abre na primeira utilidade que a conta já tem; na conta nova, as abas viram um passo a passo
  // (Próxima até a última), como nas Configurações.
  const [aba, setAba] = useState<Utilidade>(
    () => ABAS.find((a) => conta?.faturas.some((f) => f.utilidade === a.id))?.id ?? 'energia'
  )
  const posAba = ABAS.findIndex((a) => a.id === aba)
  const ultimaAba = posAba === ABAS.length - 1
  const passoAPasso = novo && !somenteLeitura

  const [tentou, setTentou] = useState(false)
  const [erroSalvar, setErroSalvar] = useState<unknown>(null)
  const recusaDeTeste = ehRecusaDeAmbienteDeTeste(erroSalvar)

  const origem = 'manual' as const
  const { erros } = validarConta(form, { novo, origem, mesesComConta })
  // O servidor não apaga a fatura de uma utilidade que deixou de vir (como o legado): na
  // edição, esvaziar uma utilidade que tinha fatura deixaria a fatura antiga gravada.
  const esvaziadas = UTILIDADES.filter(
    (u) =>
      conta?.faturas.some((f) => f.utilidade === u) &&
      !paresDe(u).some(
        (p) => valorDoCampo(form, p.consumo).trim() || valorDoCampo(form, p.valor).trim()
      ) &&
      !form.faturas[u].mesReferencia &&
      !form.faturas[u].inicio &&
      !form.faturas[u].fim
  )
  for (const u of esvaziadas)
    erros[`${u}.consumo`] =
      `A conta já tem fatura de ${ROTULO_UTILIDADE[u].toLowerCase()}: corrija os campos em vez de apagar (a fatura não é excluída por aqui).`
  const errosVisiveis: ErrosConta = tentou ? erros : {}
  // O mês já com conta aparece na hora (não espera o Salvar).
  if (!tentou && erros.mes && novo && form.mes && mesesComConta.includes(form.mes))
    errosVisiveis.mes = erros.mes

  const abasComErro = new Set(
    Object.keys(errosVisiveis)
      .map(abaDoCampo)
      .filter((u) => u !== null)
  )

  const setCampo = (k: ChaveCampo, v: string) => setForm((f) => comCampo(f, k, v))

  // Mercado livre: ligado quando a conta já tem o par do mercado livre. Desligar esvazia o par
  // (não vai no Salvar) e guarda o que foi digitado, para voltar se ligar de novo.
  const [comML, setComML] = useState(
    () =>
      valorDoCampo(form, 'energiaML.consumo').trim() !== '' ||
      valorDoCampo(form, 'energiaML.valor').trim() !== ''
  )
  const [mlGuardado, setMlGuardado] = useState({ consumo: '', valor: '' })
  const ligarML = (ligar: boolean) => {
    setComML(ligar)
    if (ligar) {
      setForm((f) =>
        comCampo(
          comCampo(f, 'energiaML.consumo', mlGuardado.consumo),
          'energiaML.valor',
          mlGuardado.valor
        )
      )
    } else {
      setMlGuardado({
        consumo: valorDoCampo(form, 'energiaML.consumo'),
        valor: valorDoCampo(form, 'energiaML.valor'),
      })
      setForm((f) => comCampo(comCampo(f, 'energiaML.consumo', ''), 'energiaML.valor', ''))
    }
  }

  const salvar = async () => {
    setTentou(true)
    const { entrada } = validarConta(form, { novo, origem, mesesComConta })
    if (!entrada || esvaziadas.length > 0) {
      // Leva à primeira aba com erro, na ordem das abas (o mês fica fora delas, sempre à vista).
      const comErro = new Set(Object.keys(erros).map(abaDoCampo))
      const primeira = ABAS.find((a) => comErro.has(a.id))
      if (primeira) setAba(primeira.id)
      toast.error(
        primeira && !erros.mes
          ? `Revise os campos marcados em ${ROTULO_UTILIDADE[primeira.id]}.`
          : 'Revise os campos marcados.'
      )
      return
    }
    try {
      const r = await gravar.mutateAsync({ empresaId, conta: entrada })
      toast.success('Conta salva.')
      void logAudit({
        evento: `${MODULE_ID}.conta.salva`,
        targetType: MODULE_ID,
        targetId: `${empresaId}:${r.mes}`,
        metadata: {
          loja: nomeLoja,
          mesPagamento: r.mes,
          novo,
          origem,
          utilidades: entrada.faturas.map((f) => f.utilidade),
        },
      })
      onClose()
    } catch (e) {
      // Mensagem padrão (padrão 11) num modal; o que foi digitado continua no formulário.
      setErroSalvar(e)
    }
  }

  const titulo = somenteLeitura
    ? `Conta de ${fmtMes(form.mes)}`
    : novo
      ? 'Nova conta do mês'
      : `Editar conta de ${fmtMes(form.mes)}`

  /** Props do campo: o erro, depois do primeiro Salvar. */
  const estadoCampo = (k: ChaveCampo) => ({ erro: errosVisiveis[k], help: undefined })

  const campoNumero = (k: ChaveCampo, rotulo: string) => {
    const s = estadoCampo(k)
    return (
      <div>
        <Field label={rotulo} error={s.erro} help={s.help}>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              autoComplete="off"
              value={valorDoCampo(form, k)}
              invalid={!!s.erro}
              onChange={(e) => setCampo(k, e.target.value)}
            />
          )}
        </Field>
      </div>
    )
  }

  const campoData = (k: ChaveCampo, rotulo: string, modo: 'date' | 'month') => {
    const s = estadoCampo(k)
    return (
      <div>
        <Field label={rotulo} error={s.erro} help={s.help}>
          {(p) =>
            modo === 'month' ? (
              <SeletorMes
                {...p}
                size="md"
                value={valorDoCampo(form, k)}
                invalid={!!s.erro}
                onChange={(v) => setCampo(k, v)}
              />
            ) : (
              <DatePicker
                {...p}
                size="md"
                max={hojeSP()}
                value={valorDoCampo(form, k)}
                invalid={!!s.erro}
                onChange={(v) => setCampo(k, v)}
              />
            )
          }
        </Field>
      </div>
    )
  }

  const tarifaDoPar = (consumo: ChaveCampo, valor: ChaveCampo, u: Utilidade) => {
    const c = lerNumero(valorDoCampo(form, consumo))
    const v = lerNumero(valorDoCampo(form, valor))
    const t = tarifa(typeof v === 'number' ? v : null, typeof c === 'number' ? c : null)
    return (
      <p className="text-xs text-muted-foreground">
        Tarifa:{' '}
        <span className="font-medium tabular-nums text-foreground">
          {t === null ? '—' : `R$ ${fmtNum(t, 4)}/${UNIDADE[u]}`}
        </span>
      </p>
    )
  }

  const secaoUtilidade = (u: Utilidade) => (
    <FormSection
      key={u}
      title={ROTULO_UTILIDADE[u]}
      help={
        u === 'energia'
          ? 'Uma fatura de energia: o período é um só, com o consumo e o valor da concessionária. Se a loja também compra energia no mercado livre, ligue o mercado livre e informe o consumo e o valor dele em separado.'
          : 'Deixe em branco se a loja não tem esta conta no mês.'
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {campoData(`${u}.mesReferencia`, 'Mês de referência', 'month')}
        {campoData(`${u}.inicio`, 'Início da leitura', 'date')}
        {campoData(`${u}.fim`, 'Fim da leitura', 'date')}
      </div>
      {u === 'energia' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Bloco titulo="Concessionária">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {campoNumero('energia.consumo', `Consumo (${UNIDADE.energia})`)}
              {campoNumero('energia.valor', 'Valor (R$)')}
            </div>
            {tarifaDoPar('energia.consumo', 'energia.valor', 'energia')}
          </Bloco>
          <Bloco
            titulo="Mercado livre"
            acao={
              <Switch
                checked={comML}
                onCheckedChange={ligarML}
                disabled={somenteLeitura}
                aria-label="A loja tem energia do mercado livre neste mês"
              />
            }
          >
            {comML ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {campoNumero('energiaML.consumo', `Consumo (${UNIDADE.energia})`)}
                  {campoNumero('energiaML.valor', 'Valor (R$)')}
                </div>
                {tarifaDoPar('energiaML.consumo', 'energiaML.valor', 'energia')}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Desligado: sem energia do mercado livre neste mês.
              </p>
            )}
          </Bloco>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {campoNumero(`${u}.consumo`, `Consumo (${UNIDADE[u]})`)}
            {campoNumero(`${u}.valor`, 'Valor (R$)')}
          </div>
          {tarifaDoPar(`${u}.consumo`, `${u}.valor`, u)}
        </div>
      )}
    </FormSection>
  )

  const totalValor =
    UTILIDADES.reduce((s, u) => {
      const v = lerNumero(form.faturas[u].valor)
      return s + (typeof v === 'number' ? v : 0)
    }, 0) + (typeof lerNumero(form.valorML) === 'number' ? (lerNumero(form.valorML) as number) : 0)

  return (
    <>
      <FormModal
        title={titulo}
        size="3xl"
        onClose={onClose}
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (passoAPasso && !ultimaAba) setAba(ABAS[posAba + 1].id)
          else void salvar()
        }}
        saving={gravar.isPending}
        saveLabel={passoAPasso ? (ultimaAba ? 'Salvar conta' : 'Próxima') : 'Salvar'}
        readOnly={somenteLeitura}
      >
        <p className="text-sm text-muted-foreground">
          {nomeLoja} · uma fatura por utilidade, com o mês de referência e o período de leitura. A
          tarifa é o valor ÷ o consumo de cada fatura (na energia, de cada parcela).
          {passoAPasso &&
            ' Passe pelas utilidades com Próxima; deixe em branco a que a loja não tem.'}
        </p>

        <FormSection title="Pagamento">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Field
                label="Mês de pagamento"
                required
                error={errosVisiveis.mes}
                help={novo ? undefined : 'O mês de pagamento não muda na edição.'}
              >
                {(p) => (
                  <SeletorMes
                    {...p}
                    size="md"
                    max={mesAtualSP()}
                    disabled={!novo}
                    value={form.mes}
                    invalid={!!errosVisiveis.mes}
                    onChange={(v) => setCampo('mes', v)}
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-col justify-end gap-1 text-sm">
              <span className="text-xs text-muted-foreground">Total das faturas</span>
              <span className="font-semibold tabular-nums text-foreground">
                {fmtMoeda(totalValor)}
              </span>
            </div>
          </div>
        </FormSection>

        <Tabs
          value={aba}
          onValueChange={(v) => setAba(v as Utilidade)}
          className="flex min-w-0 flex-col gap-4"
        >
          {/* Se as abas não couberem (celular estreito), a lista rola para o lado. */}
          <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
            <Tabs.List aria-label="Faturas da conta">
              {ABAS.map((a) => (
                <Tabs.Trigger key={a.id} value={a.id}>
                  <span className="sm:hidden">{a.curto}</span>
                  <span className="hidden sm:inline">{ROTULO_UTILIDADE[a.id]}</span>
                  {abasComErro.has(a.id) && (
                    <span className="h-2 w-2 rounded-full bg-destructive">
                      <span className="sr-only">(com erro)</span>
                    </span>
                  )}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </div>
          {ABAS.map((a) => (
            <Tabs.Content key={a.id} value={a.id} className="flex flex-col gap-4">
              {secaoUtilidade(a.id)}
            </Tabs.Content>
          ))}
        </Tabs>

        {errosVisiveis.geral && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            {errosVisiveis.geral}
          </p>
        )}
      </FormModal>

      <Modal open={erroSalvar !== null} onOpenChange={(o) => !o && setErroSalvar(null)}>
        {/* Acima do formulário (o FormModal fica em z-65). */}
        <Modal.Content size="md" className="z-[80]">
          <Modal.Header>
            <Modal.Title>A conta não foi salva</Modal.Title>
            <Modal.Description>
              O que você preencheu continua no formulário. Veja o motivo abaixo.
            </Modal.Description>
          </Modal.Header>
          <Modal.Body>
            <MensagemErro
              erro={erroSalvar}
              origem="Gravação da conta"
              {...(recusaDeTeste ? { titulo: 'Ambiente de teste', descricao: recusaDeTeste } : {})}
              onTentarDeNovo={() => {
                setErroSalvar(null)
                void salvar()
              }}
            />
          </Modal.Body>
        </Modal.Content>
      </Modal>
    </>
  )
}

function Bloco({
  titulo,
  acao,
  children,
}: {
  titulo: string
  /** Controle à direita do título (ex.: o switch do mercado livre). */
  acao?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 self-start rounded-lg border border-border p-3">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {titulo}
        </p>
        {acao}
      </div>
      {children}
    </div>
  )
}
