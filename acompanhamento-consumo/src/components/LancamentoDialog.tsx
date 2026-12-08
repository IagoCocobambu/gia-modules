import { useMemo, useRef, useState } from 'react'
import {
  ConfirmDialog,
  DatePicker,
  Field,
  FormModal,
  FormSection,
  Input,
  TimeInput,
  toast,
} from '@gia-cb/ui'
import { logAudit } from '@gia-cb/sdk/audit'
import { useDiario, useGravarDiario } from '../api/acompanhamento-consumo'
import {
  fmtData,
  fmtNum,
  hojeSP,
  MODULE_ID,
  ROTULO_UTILIDADE,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import {
  ajudaDoCampo,
  avisosDoDia,
  lerNumero,
  mensagemDoErro,
  paraCampo,
  statusDoErro,
  type Atipico,
} from '../lancamento-diario'
import type {
  Configuracoes,
  EntradaDia,
  LancamentoDia,
  MedidorEnergia,
  PorUtilidade,
} from '../types'
import { ErroAoGravar } from './ErroAoGravar'

interface Props {
  empresaId: number
  config: Configuracoes
  medidores: MedidorEnergia[]
  /** Dia a editar; `null` = novo lançamento. */
  inicial: LancamentoDia | null
  /** Data sugerida no novo lançamento (`AAAA-MM-DD`). */
  dataSugerida: string
  onClose: () => void
}

interface Rascunho {
  data: string
  hora: string
  responsavel: string
  valores: Record<Utilidade, string>
  relogiosAgua: string[]
  relogiosGas: string[]
  medidores: Record<number, string>
}

type Erros = Partial<Record<string, string>>

type Pergunta =
  | { tipo: 'dia-anterior' }
  | { tipo: 'atipico'; atipicos: Atipico[] }
  | { tipo: 'substituir'; mensagem: string }

const NOMES_PADRAO_AGUA = ['Água 1', 'Água 2', 'Água 3', 'Água 4', 'Água 5']
const NOMES_PADRAO_GAS = ['Gás de cozinha 1', 'Gás de cozinha 2']

/** Hora atual em Brasília, `HH:MM`. */
function horaAgoraSP(): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date())
}

/** O valor que a pessoa digita: a leitura ou o consumo, conforme o modo da utilidade. */
function valorDigitado(dia: LancamentoDia, u: Utilidade, config: Configuracoes): number | null {
  return config.lancarConsumo[u] ? dia.consumo[u] : dia.leitura[u]
}

function rascunhoInicial(
  inicial: LancamentoDia | null,
  dataSugerida: string,
  config: Configuracoes,
  medidores: MedidorEnergia[]
): Rascunho {
  const valores = Object.fromEntries(
    UTILIDADES.map((u) => [u, inicial ? paraCampo(valorDigitado(inicial, u, config)) : ''])
  ) as Record<Utilidade, string>
  const relogio = (qual: 'agua' | 'gas', n: number) =>
    Array.from({ length: n }, (_, i) => {
      if (!inicial) return ''
      const u: Utilidade = qual === 'agua' ? 'agua' : 'gasCozinha'
      const r = qual === 'agua' ? inicial.relogiosAgua : inicial.relogiosGasCozinha
      return paraCampo(config.lancarConsumo[u] ? r.consumo[i] : r.leitura[i])
    })
  const porConsumo = new Map(medidores.map((m) => [m.id, m.lancarConsumo]))
  const med: Record<number, string> = {}
  for (const m of inicial?.medidores ?? [])
    med[m.medidorId] = paraCampo(porConsumo.get(m.medidorId) ? m.consumo : m.leitura)
  return {
    data: inicial?.data ?? dataSugerida,
    hora: inicial?.hora ?? horaAgoraSP(),
    responsavel: inicial?.responsavel ?? '',
    valores,
    relogiosAgua: relogio('agua', 5),
    relogiosGas: relogio('gas', 2),
    medidores: med,
  }
}

/** Soma dos relógios preenchidos; `null` quando nenhum foi. */
function soma(v: (number | null)[]): number | null {
  return v.every((x) => x === null)
    ? null
    : Math.round(v.reduce<number>((s, x) => s + (x ?? 0), 0) * 100) / 100
}

/**
 * Novo lançamento / editar um dia (R1–R4, R11–R14, R25). O campo de cada utilidade é a
 * leitura ou o consumo, conforme a configuração; com relógios, um campo por relógio e o total
 * somado à vista; medidores internos ativos (fora do total). Antes de gravar, os avisos da
 * tela: dia anterior faltando (R14) e consumo atípico (R11). Dia já lançado: pergunta e
 * reenvia com `substituir`.
 */
export function LancamentoDialog({
  empresaId,
  config,
  medidores,
  inicial,
  dataSugerida,
  onClose,
}: Props) {
  const [r, setR] = useState<Rascunho>(() =>
    rascunhoInicial(inicial, dataSugerida, config, medidores)
  )
  const [erros, setErros] = useState<Erros>({})
  const [perguntas, setPerguntas] = useState<Pergunta[]>([])
  const [erroGravar, setErroGravar] = useState<unknown>(null)
  // O ConfirmDialog chama onOpenChange(false) logo depois do onConfirm: sem esta marca, o
  // fechamento apagaria a próxima pergunta da fila.
  const confirmando = useRef(false)
  const gravar = useGravarDiario()
  const hoje = hojeSP()

  // Diário do mês da data lançada: dia anterior (R14), leitura anterior e consumos recentes
  // (R11). No mês da tela vem do cache; em outro mês, busca.
  const mesDaData = /^\d{4}-\d{2}-\d{2}$/.test(r.data) ? r.data.slice(0, 7) : null
  const contexto = useDiario(empresaId, mesDaData)
  const verificando = mesDaData !== null && contexto.isFetching && !contexto.data

  // Medidores no formulário: os ativos e os que já têm valor neste dia (sem eles, a edição
  // apagaria a leitura de um medidor desativado).
  const medidoresDoForm = useMemo(
    () =>
      medidores
        .filter(
          (m) =>
            (config.multiEnergia && m.ativo) ||
            inicial?.medidores.some(
              (x) => x.medidorId === m.id && (x.leitura !== null || x.consumo !== null)
            )
        )
        .sort((a, b) => a.ordem - b.ordem || a.id - b.id),
    [medidores, config.multiEnergia, inicial]
  )

  const num = (t: string) => {
    const n = lerNumero(t)
    return n === undefined ? null : n
  }
  const totalAgua = soma(r.relogiosAgua.map(num))
  const totalGas = soma(r.relogiosGas.map(num))
  const totais = Object.fromEntries(
    UTILIDADES.map((u) => [
      u,
      u === 'agua' && config.multiAgua
        ? totalAgua
        : u === 'gasCozinha' && config.multiGasCozinha
          ? totalGas
          : num(r.valores[u]),
    ])
  ) as Record<Utilidade, number | null>

  function validar(): Erros {
    const e: Erros = {}
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.data)) e.data = 'Escolha a data.'
    else if (r.data > hoje) e.data = 'A data não pode ser futura.'
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.hora)) e.hora = 'Informe a hora (HH:MM).'
    if (r.responsavel.trim().length > 120) e.responsavel = 'No máximo 120 caracteres.'
    const conferir = (chave: string, texto: string) => {
      if (lerNumero(texto) === undefined) e[chave] = 'Número inválido.'
    }
    for (const u of UTILIDADES) {
      if (u === 'agua' && config.multiAgua)
        r.relogiosAgua.forEach((t, i) => conferir(`agua${i}`, t))
      else if (u === 'gasCozinha' && config.multiGasCozinha)
        r.relogiosGas.forEach((t, i) => conferir(`gas${i}`, t))
      else conferir(u, r.valores[u])
    }
    for (const m of medidoresDoForm) conferir(`m${m.id}`, r.medidores[m.id] ?? '')
    const algum =
      UTILIDADES.some((u) => totais[u] !== null) ||
      medidoresDoForm.some((m) => num(r.medidores[m.id] ?? '') !== null)
    if (Object.keys(e).length === 0 && !algum)
      e.geral = 'Preencha ao menos uma leitura (ou consumo) do dia.'
    return e
  }

  function montarDia(): EntradaDia {
    const valores = Object.fromEntries(UTILIDADES.map((u) => [u, totais[u]])) as PorUtilidade
    const dia: EntradaDia = {
      data: r.data,
      hora: r.hora,
      responsavel: r.responsavel.trim(),
      valores,
    }
    if (inicial) dia.id = inicial.id
    if (config.multiAgua) dia.relogiosAgua = r.relogiosAgua.map(num)
    if (config.multiGasCozinha) dia.relogiosGasCozinha = r.relogiosGas.map(num)
    if (medidoresDoForm.length > 0)
      dia.medidores = medidoresDoForm.map((m) => ({
        medidorId: m.id,
        valor: num(r.medidores[m.id] ?? ''),
      }))
    return dia
  }

  async function enviar(substituir: boolean) {
    const dia = montarDia()
    try {
      const res = await gravar.mutateAsync({ empresaId, acao: 'salvar', dia, substituir })
      toast.success(`Lançamento de ${fmtData(dia.data)} salvo.`)
      void logAudit({
        evento: `${MODULE_ID}.diario.salvo`,
        targetType: 'loja',
        targetId: String(empresaId),
        metadata: { data: dia.data, edicao: !!inicial, substituiu: substituir, meses: res.meses },
      })
      onClose()
    } catch (e) {
      const msg = mensagemDoErro(e)
      if (!inicial && !substituir && statusDoErro(e) === 409 && /substituir/i.test(msg)) {
        setPerguntas([{ tipo: 'substituir', mensagem: msg }])
        return
      }
      setErroGravar(e)
    }
  }

  function aoSalvar() {
    const e = validar()
    setErros(e)
    if (Object.keys(e).length > 0) return
    const avisos = avisosDoDia(
      r.data,
      {
        totais,
        medidorPorLeitura: medidoresDoForm.some(
          (m) => !m.lancarConsumo && num(r.medidores[m.id] ?? '') !== null
        ),
      },
      config,
      contexto.data
    )
    const fila: Pergunta[] = []
    if (avisos.faltaDiaAnterior) fila.push({ tipo: 'dia-anterior' })
    if (avisos.atipicos.length > 0) fila.push({ tipo: 'atipico', atipicos: avisos.atipicos })
    if (fila.length > 0) setPerguntas(fila)
    else void enviar(false)
  }

  function confirmarPergunta() {
    confirmando.current = true
    const [atual, ...resto] = perguntas
    setPerguntas(resto)
    if (atual?.tipo === 'substituir') void enviar(true)
    else if (resto.length === 0) void enviar(false)
  }

  const pergunta = perguntas[0] ?? null
  const set = (p: Partial<Rascunho>) => setR((x) => ({ ...x, ...p }))

  const campoNumero = (
    chave: string,
    rotulo: string,
    valor: string,
    aoMudar: (v: string) => void,
    ajuda?: string
  ) => (
    <Field key={chave} label={rotulo} help={ajuda} error={erros[chave]}>
      {(c) => (
        <Input
          {...c}
          value={valor}
          onChange={(ev) => aoMudar(ev.target.value)}
          inputMode="decimal"
          autoComplete="off"
          placeholder="—"
          className="tabular-nums"
        />
      )}
    </Field>
  )

  const ajuda = (u: Utilidade) =>
    ajudaDoCampo(u, num(r.valores[u]), config, r.data, contexto.data, UNIDADE[u])

  const rotuloModo = (u: Utilidade) =>
    config.lancarConsumo[u] ? `consumo do dia (${UNIDADE[u]})` : `leitura (${UNIDADE[u]})`

  const blocoRelogios = (u: 'agua' | 'gasCozinha') => {
    const agua = u === 'agua'
    const textos = agua ? r.relogiosAgua : r.relogiosGas
    const nomes = agua ? config.nomesAgua : config.nomesGasCozinha
    const padrao = agua ? NOMES_PADRAO_AGUA : NOMES_PADRAO_GAS
    const total = agua ? totalAgua : totalGas
    return (
      <div key={u} className="space-y-3 rounded-lg border border-border p-3 sm:col-span-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-sm font-medium text-foreground">
            {ROTULO_UTILIDADE[u]} — {config.lancarConsumo[u] ? 'consumo' : 'leitura'} de cada
            relógio ({UNIDADE[u]})
          </p>
          <p className="text-sm tabular-nums text-muted-foreground">
            Total: <span className="font-semibold text-foreground">{fmtNum(total)}</span>{' '}
            {UNIDADE[u]}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {textos.map((t, i) =>
            campoNumero(`${agua ? 'agua' : 'gas'}${i}`, nomes[i]?.trim() || padrao[i], t, (v) =>
              set(
                agua
                  ? { relogiosAgua: textos.map((x, k) => (k === i ? v : x)) }
                  : { relogiosGas: textos.map((x, k) => (k === i ? v : x)) }
              )
            )
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          O total de {ROTULO_UTILIDADE[u].toLowerCase()} é a soma dos relógios.
        </p>
      </div>
    )
  }

  const titulo = inicial ? `Editar o lançamento de ${fmtData(inicial.data)}` : 'Novo lançamento'

  return (
    <>
      {erroGravar === null && (
        <FormModal
          title={titulo}
          onClose={onClose}
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            aoSalvar()
          }}
          saving={gravar.isPending}
          saveDisabled={verificando}
          size="3xl"
        >
          <FormSection title="Dia e responsável">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Data" required error={erros.data}>
                {(c) => (
                  <DatePicker
                    {...c}
                    value={r.data}
                    max={hoje}
                    invalid={!!erros.data}
                    onChange={(v) => set({ data: v })}
                  />
                )}
              </Field>
              <Field label="Hora da leitura" required error={erros.hora}>
                {(c) => (
                  <TimeInput
                    {...c}
                    value={r.hora}
                    invalid={!!erros.hora}
                    onValueChange={(v) => set({ hora: v })}
                  />
                )}
              </Field>
              <Field
                label="Responsável"
                help="Quem leu o relógio. Quem grava fica registrado à parte."
                error={erros.responsavel}
              >
                {(c) => (
                  <Input
                    {...c}
                    value={r.responsavel}
                    maxLength={120}
                    onChange={(ev) => set({ responsavel: ev.target.value })}
                  />
                )}
              </Field>
            </div>
          </FormSection>

          <FormSection
            title="Leituras do dia"
            help="Preencha só o que foi lido. Campo vazio fica sem dado (não vira zero)."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {UTILIDADES.map((u) =>
                (u === 'agua' && config.multiAgua) || (u === 'gasCozinha' && config.multiGasCozinha)
                  ? blocoRelogios(u)
                  : campoNumero(
                      u,
                      `${ROTULO_UTILIDADE[u]} — ${rotuloModo(u)}`,
                      r.valores[u],
                      (v) => set({ valores: { ...r.valores, [u]: v } }),
                      ajuda(u)
                    )
              )}
            </div>
            {erros.geral && (
              <p role="alert" className="text-sm text-destructive">
                {erros.geral}
              </p>
            )}
          </FormSection>

          {medidoresDoForm.length > 0 && (
            <FormSection
              title="Medidores internos de energia"
              help="Acompanham partes da loja e não entram no total de energia."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {medidoresDoForm.map((m) =>
                  campoNumero(
                    `m${m.id}`,
                    `${m.nome}${m.ativo ? '' : ' (desativado)'} — ${
                      m.lancarConsumo ? 'consumo do dia' : 'leitura'
                    } (kWh)`,
                    r.medidores[m.id] ?? '',
                    (v) => set({ medidores: { ...r.medidores, [m.id]: v } })
                  )
                )}
              </div>
            </FormSection>
          )}
        </FormModal>
      )}

      <ConfirmDialog
        open={pergunta !== null}
        onOpenChange={(o) => {
          if (o) return
          if (confirmando.current) confirmando.current = false
          else setPerguntas([])
        }}
        tone="warning"
        title={
          pergunta?.tipo === 'substituir'
            ? 'Substituir o lançamento do dia?'
            : pergunta?.tipo === 'atipico'
              ? 'Consumo fora do comum'
              : 'Falta o dia anterior'
        }
        description={<DescricaoDaPergunta pergunta={pergunta} data={r.data} />}
        confirmLabel={pergunta?.tipo === 'substituir' ? 'Substituir' : 'Salvar assim mesmo'}
        cancelLabel="Voltar e conferir"
        onConfirm={confirmarPergunta}
      />

      <ErroAoGravar
        erro={erroGravar}
        titulo="O lançamento não foi salvo"
        origem="Gravação do diário"
        onFechar={() => setErroGravar(null)}
        onTentarDeNovo={() => {
          setErroGravar(null)
          void enviar(false)
        }}
      />
    </>
  )
}

function DescricaoDaPergunta({ pergunta, data }: { pergunta: Pergunta | null; data: string }) {
  if (!pergunta) return null
  if (pergunta.tipo === 'substituir')
    return (
      <span>
        {pergunta.mensagem} Ao substituir, os valores de {fmtData(data)} passam a ser os deste
        formulário, e o mês é recalculado.
      </span>
    )
  if (pergunta.tipo === 'dia-anterior')
    return (
      <span>
        Não há lançamento no dia anterior a {fmtData(data)}. Falta o dia anterior; o consumo deste
        dia ficará vazio até o dia anterior ser lançado.
      </span>
    )
  return (
    <span className="block space-y-2">
      <span className="block">Confira antes de salvar:</span>
      <span className="block space-y-1">
        {pergunta.atipicos.map((a) => (
          <span key={a.utilidade} className="block tabular-nums">
            <strong>{ROTULO_UTILIDADE[a.utilidade]}</strong>: consumo de {fmtNum(a.consumo)}{' '}
            {UNIDADE[a.utilidade]}
            {a.motivo === 'negativo'
              ? ' — negativo (a leitura é menor que a do dia anterior).'
              : ` — acima de ${fmtNum(a.limite)} ${UNIDADE[a.utilidade]} (5 vezes o consumo típico dos últimos dias).`}
          </span>
        ))}
      </span>
      <span className="block">Se a leitura está certa, salve assim mesmo.</span>
    </span>
  )
}
