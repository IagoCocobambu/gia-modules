import { useState, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { DatePicker, Field, FormModal, FormSection, Input, Modal, toast } from '@gia-cb/ui'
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
import { MensagemErro } from './MensagemErro'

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

  const setCampo = (k: ChaveCampo, v: string) => setForm((f) => comCampo(f, k, v))

  const salvar = async () => {
    setTentou(true)
    const { entrada } = validarConta(form, { novo, origem, mesesComConta })
    if (!entrada || esvaziadas.length > 0) {
      toast.error('Revise os campos marcados.')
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
              <DatePicker
                {...p}
                mode="month"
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
          ? 'Uma fatura de energia: o período é um só; consumo e valor da concessionária e do mercado livre em separado. Deixe em branco o que a loja não tem.'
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
          <Bloco titulo="Mercado livre">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {campoNumero('energiaML.consumo', `Consumo (${UNIDADE.energia})`)}
              {campoNumero('energiaML.valor', 'Valor (R$)')}
            </div>
            {tarifaDoPar('energiaML.consumo', 'energiaML.valor', 'energia')}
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
          void salvar()
        }}
        saving={gravar.isPending}
        saveLabel="Salvar"
        readOnly={somenteLeitura}
      >
        <p className="text-sm text-muted-foreground">
          {nomeLoja} · uma fatura por utilidade, com o mês de referência e o período de leitura. A
          tarifa é o valor ÷ o consumo de cada fatura (na energia, de cada parcela).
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
                  <DatePicker
                    {...p}
                    mode="month"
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

        {UTILIDADES.map(secaoUtilidade)}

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

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {titulo}
      </p>
      {children}
    </div>
  )
}
