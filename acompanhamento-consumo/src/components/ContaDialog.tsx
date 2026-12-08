import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Sparkles } from 'lucide-react'
import { DatePicker, Field, FormModal, FormSection, Input, Modal, toast } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { logAudit } from '@gia-cb/sdk/audit'
import { useGravarConta, useLerFatura } from '../api/acompanhamento-consumo'
import {
  aplicarLeitura,
  arquivoEmBase64,
  comCampo,
  paresDe,
  formDaConta,
  formVazio,
  MAX_MB_FATURA,
  tipoDaFatura,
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
import { EnviarFaturas, type ArquivoNaFila } from './EnviarFaturas'
import { MensagemErro } from './MensagemErro'

interface Props {
  empresaId: number
  nomeLoja: string
  /** Conta existente (editar ou ver) ou `null` (cadastro). */
  conta: ContaMes | null
  /** Mês de pagamento já escolhido no cadastro (linha pendente). */
  mesSugerido?: string | null
  /** Faturas escolhidas pelo botão "Enviar faturas" da aba — lidas assim que abre. */
  arquivosIniciais?: File[]
  /** Sem `.aprovar`: só mostra. */
  somenteLeitura: boolean
  /** Meses de pagamento que já têm conta (o cadastro recusa). */
  mesesComConta: string[]
  onClose: () => void
}

interface EstadoForm {
  form: FormConta
  /** Campos que a IA preencheu (mostram "lido pela IA"). */
  lidos: Set<ChaveCampo>
  /** Campos que a IA não leu (destacados enquanto vazios). */
  faltando: Set<ChaveCampo>
  avisos: string[]
  /** Alguma leitura por IA entrou no formulário: grava com `origem: 'ia'`. */
  origemIa: boolean
}

/** Arquivos escolhidos → itens da fila (os que não servem já entram recusados). */
function paraFila(arquivos: File[], primeiroId: number): ArquivoNaFila[] {
  return arquivos.map((arquivo, i) => {
    const id = primeiroId + i + 1
    if (!tipoDaFatura(arquivo))
      return {
        id,
        arquivo,
        situacao: 'recusado',
        texto: 'Tipo não aceito: envie PDF, JPG, PNG ou WEBP.',
      }
    if (arquivo.size > MAX_MB_FATURA * 1024 * 1024)
      return {
        id,
        arquivo,
        situacao: 'recusado',
        texto: `Maior que ${MAX_MB_FATURA} MB. Envie um arquivo menor (ou uma foto da fatura).`,
      }
    return { id, arquivo, situacao: 'aguardando' }
  })
}

/**
 * Cadastro, edição e revisão da conta do mês (R19, R20): o mesmo formulário serve ao
 * preenchimento à mão e ao da leitura por IA. Só "Salvar" / "Aprovar e salvar" grava.
 */
export function ContaDialog({
  empresaId,
  nomeLoja,
  conta,
  mesSugerido,
  arquivosIniciais,
  somenteLeitura,
  mesesComConta,
  onClose,
}: Props) {
  const novo = conta === null
  const gravar = useGravarConta()
  const lerFatura = useLerFatura()

  const [estado, setEstadoState] = useState<EstadoForm>(() => ({
    form: conta ? formDaConta(conta) : formVazio(mesSugerido ?? ''),
    lidos: new Set(),
    faltando: new Set(),
    avisos: [],
    origemIa: false,
  }))
  // Espelho do estado para a leitura em sequência (async) decidir sobre o formulário atual.
  const estadoRef = useRef(estado)
  const mudar = (f: (e: EstadoForm) => EstadoForm) => {
    estadoRef.current = f(estadoRef.current)
    setEstadoState(estadoRef.current)
  }

  const [tentou, setTentou] = useState(false)
  const [erroSalvar, setErroSalvar] = useState<unknown>(null)
  const recusaDeTeste = ehRecusaDeAmbienteDeTeste(erroSalvar)

  // ── Fila de leitura por IA: um arquivo por chamada, em sequência ────────────
  // As faturas escolhidas na aba entram na fila já ao abrir e são lidas logo em seguida.
  const [fila, setFilaState] = useState<ArquivoNaFila[]>(() =>
    somenteLeitura ? [] : paraFila(arquivosIniciais ?? [], 0)
  )
  const filaRef = useRef(fila)
  const proximoId = useRef(arquivosIniciais?.length ?? 0)
  const rodando = useRef(false)
  const vivo = useRef(true)
  const setFila = (f: (l: ArquivoNaFila[]) => ArquivoNaFila[]) => {
    filaRef.current = f(filaRef.current)
    setFilaState(filaRef.current)
  }
  const atualizar = (id: number, patch: Partial<ArquivoNaFila>) =>
    setFila((l) => l.map((a) => (a.id === id ? { ...a, ...patch } : a)))

  const rodar = async () => {
    if (rodando.current) return
    rodando.current = true
    try {
      for (;;) {
        if (!vivo.current) break
        const prox = filaRef.current.find((a) => a.situacao === 'aguardando')
        if (!prox) break
        atualizar(prox.id, { situacao: 'lendo', texto: undefined, erro: undefined })
        try {
          const tipo = tipoDaFatura(prox.arquivo) ?? prox.arquivo.type
          const base64 = await arquivoEmBase64(prox.arquivo)
          const leitura = await lerFatura.mutateAsync({
            empresaId,
            arquivo: { nome: prox.arquivo.name, tipo, base64 },
          })
          if (!vivo.current) break
          const e = estadoRef.current
          const r = aplicarLeitura(e.form, { ...leitura, arquivo: prox.arquivo.name }, e.lidos)
          const lidos = new Set(e.lidos)
          const faltando = new Set(e.faltando)
          for (const k of r.preenchidos) {
            lidos.add(k)
            faltando.delete(k)
          }
          for (const k of r.faltando) {
            faltando.add(k)
            lidos.delete(k)
          }
          mudar(() => ({
            form: r.form,
            lidos,
            faltando,
            avisos: [...e.avisos, ...r.avisos],
            origemIa: true,
          }))
          atualizar(prox.id, { situacao: 'lido', texto: r.resumo })
        } catch (erro) {
          if (!vivo.current) break
          atualizar(prox.id, {
            situacao: 'erro',
            erro,
            texto: 'Preencha os campos desta fatura à mão ou use “Ler de novo”.',
          })
        }
      }
    } finally {
      rodando.current = false
    }
  }

  const adicionar = (arquivos: File[]) => {
    const novos = paraFila(arquivos, proximoId.current)
    proximoId.current += arquivos.length
    setFila((l) => [...l, ...novos])
    void rodar()
  }

  // Lê a fila que veio da aba. Ao fechar, a leitura para (a chamada em curso termina, mas o
  // resultado é descartado). O `setTimeout` deixa o StrictMode do dev montar duas vezes sem
  // ler em dobro.
  useEffect(() => {
    vivo.current = true
    const t = setTimeout(() => void rodar(), 0)
    return () => {
      clearTimeout(t)
      vivo.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, [])

  const lendo = fila.some((a) => a.situacao === 'lendo' || a.situacao === 'aguardando')
  const { form, lidos, faltando, avisos, origemIa } = estado
  const origem = origemIa ? 'ia' : 'manual'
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

  const setCampo = (k: ChaveCampo, v: string) =>
    mudar((e) => ({ ...e, form: comCampo(e.form, k, v) }))

  const salvar = async () => {
    setTentou(true)
    const { entrada } = validarConta(form, { novo, origem, mesesComConta })
    if (!entrada || esvaziadas.length > 0) {
      toast.error('Revise os campos marcados.')
      return
    }
    try {
      const r = await gravar.mutateAsync({ empresaId, conta: entrada })
      toast.success(origemIa ? 'Conta aprovada e salva.' : 'Conta salva.')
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

  /** Props do campo: erro, destaque "a IA não leu" e o aviso "lido pela IA". */
  const estadoCampo = (k: ChaveCampo) => {
    const vazio = valorDoCampo(form, k).trim() === ''
    const destacar = faltando.has(k) && vazio
    return {
      erro: errosVisiveis[k],
      destacar,
      help: destacar
        ? 'A IA não leu este campo — preencha.'
        : lidos.has(k)
          ? 'Lido pela IA — confira.'
          : undefined,
    }
  }

  const campoNumero = (k: ChaveCampo, rotulo: string) => {
    const s = estadoCampo(k)
    return (
      <CampoDestacado destacar={s.destacar}>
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
      </CampoDestacado>
    )
  }

  const campoData = (k: ChaveCampo, rotulo: string, modo: 'date' | 'month') => {
    const s = estadoCampo(k)
    return (
      <CampoDestacado destacar={s.destacar}>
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
      </CampoDestacado>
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

  const sMes = estadoCampo('mes')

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
        saveDisabled={lendo}
        saveLabel={origemIa ? 'Aprovar e salvar' : 'Salvar'}
        readOnly={somenteLeitura}
      >
        <p className="text-sm text-muted-foreground">
          {nomeLoja} · uma fatura por utilidade, com o mês de referência e o período de leitura. A
          tarifa é o valor ÷ o consumo de cada fatura (na energia, de cada parcela).
        </p>

        {!somenteLeitura && (
          <FormSection
            title="Leitura por IA"
            help="Envie as faturas pagas e confira o que a IA preencher. Também dá para preencher tudo à mão."
          >
            <EnviarFaturas
              fila={fila}
              onEscolher={adicionar}
              onTentarDeNovo={(id) => {
                atualizar(id, { situacao: 'aguardando', erro: undefined, texto: undefined })
                void rodar()
              }}
              disabled={gravar.isPending}
            />
          </FormSection>
        )}

        {origemIa && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-warning-soft-border bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground"
          >
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <div className="flex flex-col gap-1">
              <p className="font-semibold">Confira antes de aprovar.</p>
              <p>
                Os campos foram preenchidos pela leitura por IA e podem ter erros. Os que ela não
                leu estão destacados. Nada foi gravado ainda: só “Aprovar e salvar” grava.
              </p>
              {avisos.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {avisos.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <FormSection title="Pagamento">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CampoDestacado destacar={sMes.destacar}>
              <Field
                label="Mês de pagamento"
                required
                error={errosVisiveis.mes}
                help={sMes.help ?? (novo ? undefined : 'O mês de pagamento não muda na edição.')}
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
            </CampoDestacado>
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

/** Destaque do campo que a IA não leu (some quando a pessoa preenche). */
function CampoDestacado({ destacar, children }: { destacar: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-lg transition-[box-shadow,background-color] duration-fast',
        destacar && 'bg-warning-soft ring-2 ring-warning ring-offset-2 ring-offset-surface'
      )}
    >
      {children}
    </div>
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
