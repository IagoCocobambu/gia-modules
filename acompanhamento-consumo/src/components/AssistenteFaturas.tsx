import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileCheck,
  FileText,
  ListChecks,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import {
  Button,
  Checkbox,
  ConfirmDialog,
  DatePicker,
  Field,
  Input,
  Modal,
  SegmentedControl,
  Select,
  Skeleton,
  toast,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { logAudit } from '@gia-cb/sdk/audit'
import {
  useContas,
  useGravarFaturas,
  useLerFatura,
  useModoLeitura,
} from '../api/acompanhamento-consumo'
import {
  CAMPOS_VAZIOS,
  camposDaLeitura,
  mexeuNosCampos,
  corpoDoEnvio,
  errosDaFatura,
  estadoDoPasso,
  gruposPorMes,
  nomeDaFatura,
  repetidas,
  ROTULO_CAMPO,
  somaNoMes,
  type CampoFatura,
  type CamposFatura,
  type EstadoPasso,
  type FaturaNoAssistente,
} from '../assistente-faturas'
import { arquivoEmBase64, MAX_MB_FATURA, TIPOS_FATURA, tipoDaFatura } from '../form-conta'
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
import { lerPdfPeloModelo, type MotivoParaIa } from '../leitura-pdf'
import { lerNumero } from '../numero-digitado'
import { tarifa } from '../regras'
import type { ContaMes, LeituraFatura } from '../types'
import { EtapasFaturas } from './EtapasFaturas'
import { SeletorMes } from './SeletorMes'
import { useTamanho } from '../hooks/use-tamanho'
import { MensagemErro } from './MensagemErro'
import { PreviaFatura } from './PreviaFatura'

interface Props {
  empresaId: number
  nomeLoja: string
  /** As faturas escolhidas no botão "Enviar faturas" da aba. */
  arquivos: File[]
  onClose: () => void
}

/** Leituras ao mesmo tempo (cada uma é uma chamada ao `ler-fatura`). */
const LEITURAS_JUNTAS = 3
/**
 * Espera antes de cada nova tentativa quando a IA responde 503 (sobrecarregada ou no limite
 * de uso): o Google devolve isso em picos de uso, e a mesma fatura costuma passar segundos
 * depois. Falha rápida (1–5 s), então repetir não segura a fila. 504 (passou de 30 s) e os
 * outros erros não se repetem (padrão 9).
 */
const ESPERAS_NOVA_TENTATIVA = [3_000, 8_000, 15_000]

function statusDoErro(e: unknown): number | undefined {
  const s = (e as { requisicao?: { status?: number }; status?: number } | null) ?? null
  return s?.requisicao?.status ?? s?.status
}
const ACCEPT = [...new Set(Object.values(TIPOS_FATURA))].join(',')
/**
 * Janelas abertas **por cima** do assistente (erro, motivo da leitura, detalhes técnicos,
 * "Descartar as faturas?") ficam com fundo sólido: o vidro padrão deixava a fatura (PDF) de trás
 * aparecer através do texto. O `ConfirmDialog` e o `Modal` da `MensagemErro` (cópia, padrão 16)
 * não recebem classe, então a regra vale para toda janela de vidro **que não seja o próprio
 * assistente** (o cabeçalho do portal, que também usa o vidro, fica de fora), só enquanto ele
 * está aberto. Provisório até o SDK ter a variante sólida
 * (`docs/questionamentos-sdk/Q-04-assistente-passo-a-passo.md`): apagar quando o SDK a tiver.
 */
const MARCA_ASSISTENTE = 'data-assistente-faturas'
/**
 * Aviso "Campos lidos pela IA" (pedido do usuário, 11/12/2026): enquanto a pessoa não marca
 * "Conferi os campos com a fatura", um halo amarelo cresce para fora e um brilho suave aparece por
 * dentro, devagar, como uma respiração. Cor só do token `--color-warning` do SDK. O halo vai até
 * 4 px, a folga (`p-1`) da coluna dos campos, que rola. Sem animação com movimento reduzido.
 */
const CSS_AVISO_IA = `[data-aviso-ia][data-pulsando]{animation:aviso-ia-respira 2.8s cubic-bezier(.45,0,.55,1) infinite}@keyframes aviso-ia-respira{0%,100%{box-shadow:0 0 0 0 color-mix(in oklab,var(--color-warning) 0%,transparent),inset 0 0 0 0 color-mix(in oklab,var(--color-warning) 0%,transparent)}50%{box-shadow:0 0 0 4px color-mix(in oklab,var(--color-warning) 18%,transparent),inset 0 0 16px color-mix(in oklab,var(--color-warning) 14%,transparent)}}@media (prefers-reduced-motion:reduce){[data-aviso-ia][data-pulsando]{animation:none}}`

const CSS_JANELAS_SOLIDAS = `.glass-modal:is([role="dialog"],[role="alertdialog"]):not([${MARCA_ASSISTENTE}]){background-color:var(--color-surface);-webkit-backdrop-filter:none;backdrop-filter:none}`

interface Recusado {
  nome: string
  motivo: string
}

/** Arquivos escolhidos → faturas do assistente; os que não servem ficam de fora, com o motivo. */
function separar(
  arquivos: File[],
  primeiroId: number
): { faturas: FaturaNoAssistente[]; recusados: Recusado[] } {
  const faturas: FaturaNoAssistente[] = []
  const recusados: Recusado[] = []
  for (const arquivo of arquivos) {
    const tipo = tipoDaFatura(arquivo)
    if (!tipo)
      recusados.push({
        nome: arquivo.name,
        motivo: 'tipo não aceito: envie PDF, JPG, PNG ou WEBP',
      })
    else if (arquivo.size > MAX_MB_FATURA * 1024 * 1024)
      recusados.push({ nome: arquivo.name, motivo: `maior que ${MAX_MB_FATURA} MB` })
    else
      faturas.push({
        id: primeiroId + faturas.length + 1,
        arquivo,
        tipo,
        url: URL.createObjectURL(arquivo),
        leitura: 'aguardando',
        campos: { ...CAMPOS_VAZIOS },
        lidos: [],
        observacao: null,
        conferida: false,
      })
  }
  return { faturas, recusados }
}

/** O valor gravado hoje para a parcela desta fatura (energia: concessionária ou ML). */
function valorGravado(c: ContaMes, campos: CamposFatura): number | null {
  if (!campos.utilidade) return null
  if (campos.utilidade === 'energia' && campos.mercadoLivre) return c.valorEnergiaML
  return c.valores[campos.utilidade]
}

/**
 * O que muda em cada utilidade do mês: energia e água trocam o valor gravado; as notas de
 * gás somam ao gravado e entre si. Uma frase por utilidade.
 */
function mudancasDoMes(
  itens: { f: FaturaNoAssistente }[],
  gravada: ContaMes | undefined
): string[] {
  const porChave = new Map<string, CamposFatura[]>()
  for (const { f } of itens) {
    if (!f.campos.utilidade) continue
    const k = nomeDaFatura(f.campos)
    porChave.set(k, [...(porChave.get(k) ?? []), f.campos])
  }
  const frases: string[] = []
  for (const [nome, lista] of porChave) {
    const hoje = gravada ? valorGravado(gravada, lista[0]) : null
    const valores = lista.map((c) => lerNumero(c.valor))
    const novas = valores.reduce<number>((s, v) => s + (typeof v === 'number' ? v : 0), 0)
    if (somaNoMes(lista[0].utilidade)) {
      if (hoje === null && lista.length < 2) continue
      const notas = lista.length === 1 ? '1 nota' : `${lista.length} notas`
      frases.push(
        hoje === null
          ? `${nome}: ${notas} deste envio somadas → ${fmtMoeda(novas)}`
          : `${nome}: hoje ${fmtMoeda(hoje)} + ${notas} deste envio (${fmtMoeda(novas)}) → fica ${fmtMoeda(hoje + novas)}`
      )
    } else if (hoje !== null) {
      const novo = valores[valores.length - 1]
      frases.push(
        `${nome}: hoje ${fmtMoeda(hoje)} → fica ${fmtMoeda(typeof novo === 'number' ? novo : null)}`
      )
    }
  }
  return frases
}

/**
 * Assistente de faturas (R20; proposta B de `docs/artefatos/assistente-faturas-propostas.html`).
 * A IA lê as faturas (três ao mesmo tempo) e preenche os campos; a pessoa confere uma fatura
 * por passo, com a fatura ao lado, e vai para a próxima pela seta. As bolinhas do rodapé dizem
 * quantos passos são e quais já foram. O último passo agrupa por mês de pagamento (cada mês é
 * uma conta) e grava tudo de uma vez (`gravar-faturas`, uma transação). Nada é gravado antes.
 */
export function AssistenteFaturas({ empresaId, nomeLoja, arquivos, onClose }: Props) {
  const lerFatura = useLerFatura()
  const modoLeitura = useModoLeitura()
  const gravar = useGravarFaturas()
  const mesAtual = mesAtualSP()

  const inicial = useMemo(() => separar(arquivos, 0), [arquivos])
  const [faturas, setFaturasState] = useState<FaturaNoAssistente[]>(inicial.faturas)
  const [recusados, setRecusados] = useState<Recusado[]>(inicial.recusados)
  const [passo, setPasso] = useState(0)
  const [ver, setVer] = useState<'campos' | 'fatura'>('campos')
  const [perguntarFechar, setPerguntarFechar] = useState(false)
  const [perguntarLerDeNovo, setPerguntarLerDeNovo] = useState<number | null>(null)
  const [erroEnvio, setErroEnvio] = useState<unknown>(null)
  const [erroLeitura, setErroLeitura] = useState<unknown>(null)
  const recusaDeTeste = ehRecusaDeAmbienteDeTeste(erroEnvio)
  const maisArquivos = useRef<HTMLInputElement>(null)

  // Espelho para a fila (async) ler o estado atual.
  const faturasRef = useRef(faturas)
  const setFaturas = (f: (l: FaturaNoAssistente[]) => FaturaNoAssistente[]) => {
    faturasRef.current = f(faturasRef.current)
    setFaturasState(faturasRef.current)
  }
  const atualizar = (id: number, patch: Partial<FaturaNoAssistente>) =>
    setFaturas((l) => l.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  const proximoId = useRef(inicial.faturas.length)
  const urls = useRef(new Set(inicial.faturas.map((f) => f.url)))

  // ── Fila de leitura: até 3 chamadas ao mesmo tempo ────────────────────────
  const vivo = useRef(true)
  const ativas = useRef(0)
  const lerComNovaTentativa = async (
    f: FaturaNoAssistente,
    base64: string,
    motivo: MotivoParaIa
  ) => {
    for (let i = 0; ; i++) {
      try {
        return await lerFatura.mutateAsync({
          empresaId,
          arquivo: { nome: f.arquivo.name, tipo: f.tipo, base64 },
          motivo,
        })
      } catch (erro) {
        const espera = ESPERAS_NOVA_TENTATIVA[i]
        if (!vivo.current || espera === undefined || statusDoErro(erro) !== 503) throw erro
        atualizar(f.id, { tentativa: i + 1 })
        await new Promise((r) => setTimeout(r, espera))
        if (!vivo.current) throw erro
      }
    }
  }
  const aplicar = (f: FaturaNoAssistente, leitura: Omit<LeituraFatura, 'arquivo'>, por: string) => {
    const { campos, lidos } = camposDaLeitura({ ...leitura, arquivo: f.arquivo.name })
    atualizar(f.id, {
      leitura: 'lida',
      erro: undefined,
      tentativa: undefined,
      naIa: false,
      lerComIa: false,
      lidaPor: por,
      conferiuIa: false,
      campos,
      lidos,
      observacao: leitura.observacao,
      conferida: false,
    })
  }
  // PDF: primeiro o modelo da concessionária (no navegador, em milissegundos); se nenhum
  // servir, a IA. Foto e "Ler de novo" vão direto à IA.
  const ler = async (f: FaturaNoAssistente) => {
    try {
      // Teste da IA (`ACOMPANHAMENTO_CONSUMO_TESTE_IA`): pula os modelos.
      const testeIa = !f.lerComIa && (await modoLeitura.obter())
      if (!vivo.current) return
      let motivo: MotivoParaIa = f.lerComIa ? 'ler-de-novo' : testeIa ? 'teste-ia' : 'imagem'
      if (!f.lerComIa && !testeIa && f.tipo === 'application/pdf') {
        const r = await lerPdfPeloModelo(await f.arquivo.arrayBuffer())
        if (!vivo.current) return
        if (r.ok) return aplicar(f, r.leitura, r.modelo.nome)
        motivo = r.motivo
      }
      atualizar(f.id, { naIa: true })
      const base64 = await arquivoEmBase64(f.arquivo)
      const leitura = await lerComNovaTentativa(f, base64, motivo)
      if (vivo.current) aplicar(f, leitura, 'ia')
    } catch (erro) {
      if (vivo.current)
        atualizar(f.id, {
          leitura: 'erro',
          erro,
          tentativa: undefined,
          naIa: false,
          lidaPor: undefined,
        })
    }
  }
  const lerFila = () => {
    while (vivo.current && ativas.current < LEITURAS_JUNTAS) {
      const prox = faturasRef.current.find((f) => f.leitura === 'aguardando')
      if (!prox) return
      ativas.current += 1
      atualizar(prox.id, { leitura: 'lendo' })
      void ler(prox).finally(() => {
        ativas.current -= 1
        lerFila()
      })
    }
  }

  // Lê ao abrir. Ao fechar, a leitura para (a chamada em curso termina, mas o resultado é
  // descartado) e os endereços das prévias são liberados. O `setTimeout` deixa o StrictMode
  // do dev montar duas vezes sem ler em dobro nem liberar a prévia que ainda está na tela.
  useEffect(() => {
    vivo.current = true
    const t = setTimeout(() => lerFila(), 0)
    const lista = urls.current
    return () => {
      clearTimeout(t)
      vivo.current = false
      setTimeout(() => {
        if (!vivo.current) for (const u of lista) URL.revokeObjectURL(u)
      }, 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, [])

  const adicionar = (novos: File[]) => {
    const r = separar(novos, proximoId.current)
    proximoId.current += novos.length
    for (const f of r.faturas) urls.current.add(f.url)
    setRecusados((l) => [...l, ...r.recusados])
    if (r.faturas.length === 0) return
    const primeiro = faturasRef.current.length
    setFaturas((l) => [...l, ...r.faturas])
    setPasso(primeiro)
    setVer('campos')
    lerFila()
  }

  const tirar = (id: number) => {
    const i = faturasRef.current.findIndex((f) => f.id === id)
    if (i < 0) return
    setFaturas((l) => l.filter((f) => f.id !== id))
    setPasso((p) => (p > i ? p - 1 : p))
  }

  // ── Passos ────────────────────────────────────────────────────────────────
  const n = faturas.length
  const naRevisao = passo >= n
  const atual = naRevisao ? null : faturas[passo]
  const estados = faturas.map((f) => estadoDoPasso(f, mesAtual))
  const conferidas = estados.filter((e) => e === 'conferida').length
  const erros = atual ? errosDaFatura(atual.campos, mesAtual) : {}
  const lendoAtual = atual ? atual.leitura === 'aguardando' || atual.leitura === 'lendo' : false
  const podeConfirmar = !!atual && !lendoAtual && Object.keys(erros).length === 0
  const ultimaPendente = !!atual && estados.every((e, i) => i === passo || e === 'conferida')

  const irPara = (i: number) => {
    setPasso(i)
    setVer('campos')
  }
  const confirmar = () => {
    if (!atual || !podeConfirmar) return
    // Lida pela IA: só confirma depois de a pessoa marcar que conferiu com a fatura.
    if (atual.lidaPor === 'ia' && !atual.conferiuIa) {
      toast.info('Confira os campos lidos pela IA com a fatura e marque que conferiu.')
      document
        .querySelector<HTMLElement>('[data-aviso-ia]')
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    atualizar(atual.id, { conferida: true })
    // A próxima ainda não conferida depois desta (dá a volta); nenhuma = revisar.
    let destino = n
    for (let k = 1; k < n; k++) {
      const i = (passo + k) % n
      if (estados[i] !== 'conferida') {
        destino = i
        break
      }
    }
    irPara(destino)
  }

  /** Troca campos da fatura aberta; o que a pessoa mexeu deixa de ser "lido pela IA". */
  const lerDeNovo = (id: number) => {
    atualizar(id, {
      leitura: 'aguardando',
      erro: undefined,
      conferida: false,
      lerComIa: true,
      conferiuIa: false,
    })
    lerFila()
  }

  const mudarCampos = (patch: Partial<CamposFatura>) => {
    if (!atual) return
    const id = atual.id
    setFaturas((l) =>
      l.map((f) =>
        f.id === id
          ? {
              ...f,
              campos: { ...f.campos, ...patch },
              lidos: f.lidos.filter((x) => !(x in patch)),
            }
          : f
      )
    )
  }

  // ── Revisar e enviar ──────────────────────────────────────────────────────
  const grupos = useMemo(() => gruposPorMes(faturas), [faturas])
  const avisosRepetidas = useMemo(() => repetidas(faturas), [faturas])
  const mesesValidos = grupos.map((g) => g.mes).filter(Boolean)
  const contasGravadas = useContas(
    naRevisao && mesesValidos.length > 0 ? empresaId : null,
    mesesValidos[mesesValidos.length - 1] ?? mesAtual,
    mesesValidos[0] ?? mesAtual
  )
  const pendentes = faturas
    .map((f, i) => ({ f, i, e: estados[i] }))
    .filter((x) => x.e !== 'conferida')
  const podeEnviar = n > 0 && pendentes.length === 0 && avisosRepetidas.length === 0

  const enviar = async () => {
    if (!podeEnviar) return
    const corpo = corpoDoEnvio(empresaId, faturas)
    try {
      const r = await gravar.mutateAsync(corpo)
      const qtd = r.meses.length
      toast.success(
        `${qtd === 1 ? '1 conta gravada' : `${qtd} contas gravadas`} (${n === 1 ? '1 fatura' : `${n} faturas`}).`
      )
      void logAudit({
        evento: `${MODULE_ID}.faturas.enviadas`,
        targetType: MODULE_ID,
        targetId: `${empresaId}:${r.meses.map((m) => m.mes).join(',')}`,
        metadata: {
          loja: nomeLoja,
          meses: r.meses.map((m) => m.mes),
          faturas: n,
          origem: 'ia',
          // Quem leu cada fatura: modelo da concessionária (nome) ou IA.
          leitura: faturas.reduce<Record<string, number>>((acc, f) => {
            const k = f.lidaPor ?? 'manual'
            acc[k] = (acc[k] ?? 0) + 1
            return acc
          }, {}),
        },
      })
      onClose()
    } catch (e) {
      // Mensagem padrão (padrão 11) num modal; o que foi conferido continua no assistente.
      setErroEnvio(e)
    }
  }

  const fechar = () => {
    if (gravar.isPending) return
    if (faturas.length > 0) setPerguntarFechar(true)
    else onClose()
  }

  // ── Pedaços da tela ───────────────────────────────────────────────────────
  const subtitulo = naRevisao ? (
    <p className="flex items-center gap-2 text-sm font-medium text-foreground">
      <ListChecks className="h-4 w-4 text-muted-foreground" aria-hidden />
      Revisar e enviar
      <span className="font-normal text-muted-foreground">
        · {conferidas} de {n} conferidas
      </span>
    </p>
  ) : atual ? (
    <p className="flex min-w-0 items-center gap-2 text-sm text-foreground">
      <SeloEstado estado={estados[passo]} />
      <span className="shrink-0 font-semibold">
        Fatura {passo + 1} de {n}
      </span>
      <span className="shrink-0">· {nomeDaFatura(atual.campos)}</span>
      <span className="min-w-0 truncate text-muted-foreground">{atual.arquivo.name}</span>
    </p>
  ) : null

  const confirmarOuEnviar = naRevisao ? (
    <Button
      type="button"
      className="h-11 flex-1 md:h-9 md:flex-none"
      onClick={() => void enviar()}
      loading={gravar.isPending}
      disabled={!podeEnviar}
      data-tour="acompanhamento-consumo-assistente-enviar"
    >
      <Send className="h-4 w-4" aria-hidden />
      {grupos.length === 1 ? 'Enviar a conta' : `Enviar ${grupos.length} contas`}
    </Button>
  ) : (
    <Button
      type="button"
      className="h-11 flex-1 md:h-9 md:flex-none"
      onClick={confirmar}
      disabled={!podeConfirmar}
      data-tour="acompanhamento-consumo-assistente-confirmar"
    >
      {ultimaPendente ? 'Confirmar e revisar' : 'Confirmar e próxima'}
      <ChevronRight className="h-4 w-4" aria-hidden />
    </Button>
  )

  const anterior = (
    <Button
      type="button"
      variant="secondary"
      className="h-11 w-11 shrink-0 px-0 md:h-9 md:w-9"
      aria-label="Fatura anterior"
      disabled={passo === 0}
      onClick={() => irPara(passo - 1)}
    >
      <ChevronLeft className="h-4 w-4" aria-hidden />
    </Button>
  )

  const etapas = (
    <div data-tour="acompanhamento-consumo-assistente-etapas" className="min-w-0 md:flex-1">
      <EtapasFaturas
        passos={faturas.map((f, i) => ({ estado: estados[i], nome: nomeDaFatura(f.campos) }))}
        atual={passo}
        onIr={irPara}
      />
    </div>
  )

  let corpo: ReactNode
  if (naRevisao) {
    corpo = (
      <Revisao
        grupos={grupos}
        estados={estados}
        pendentes={pendentes.map(({ f, i }) => ({ i, nome: nomeDaFatura(f.campos) }))}
        pelaIa={faturas.flatMap((f, i) =>
          f.lidaPor === 'ia' ? [{ i, nome: nomeDaFatura(f.campos) }] : []
        )}
        repetidas={avisosRepetidas}
        recusados={recusados}
        contas={contasGravadas.data?.contas ?? []}
        onIr={irPara}
        onTirar={tirar}
        onAdicionar={() => maisArquivos.current?.click()}
      />
    )
  } else if (atual) {
    const campos = (
      <CamposDaFatura
        f={atual}
        erros={erros}
        lendo={lendoAtual}
        mesAtual={mesAtual}
        onCampos={mudarCampos}
        onLerDeNovo={() => {
          // Fatura já lida em que a pessoa mexeu: pergunta antes de trocar o que ela fez.
          if (atual.leitura === 'lida' && mexeuNosCampos(atual)) setPerguntarLerDeNovo(atual.id)
          else lerDeNovo(atual.id)
        }}
        onDetalhes={() => setErroLeitura(atual.erro ?? null)}
        onTirar={() => tirar(atual.id)}
        onConferiuIa={(v) => atualizar(atual.id, { conferiuIa: v })}
      />
    )
    const previa = (
      <PreviaFatura
        url={atual.url}
        tipo={atual.tipo}
        nome={atual.arquivo.name}
        className="h-full w-full"
      />
    )
    corpo = (
      <>
        <div className="md:hidden">
          <SegmentedControl
            value={ver}
            onChange={setVer}
            ariaLabel="Ver"
            className="w-full"
            options={[
              { value: 'campos', label: 'Campos', icon: ListChecks },
              { value: 'fatura', label: 'Fatura', icon: FileText },
            ]}
          />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 md:grid md:grid-cols-2 md:grid-rows-[minmax(0,1fr)]">
          <div
            className={cn('min-h-0 flex-1', ver === 'fatura' ? 'flex' : 'hidden', 'md:flex')}
            data-tour="acompanhamento-consumo-assistente-fatura"
          >
            {previa}
          </div>
          <div
            className={cn(
              'custom-scrollbar min-h-0 flex-1 overflow-y-auto p-1',
              ver === 'campos' ? 'block' : 'hidden',
              'md:block'
            )}
            data-tour="acompanhamento-consumo-assistente-campos"
          >
            {campos}
          </div>
        </div>
      </>
    )
  } else {
    corpo = (
      <div className="flex flex-col items-center gap-3 py-12 text-center text-sm text-muted-foreground">
        <p>Nenhuma fatura no envio.</p>
        <Button type="button" variant="secondary" onClick={() => maisArquivos.current?.click()}>
          <Plus className="h-4 w-4" aria-hidden /> Escolher faturas
        </Button>
      </div>
    )
  }

  return (
    <>
      <style>{CSS_JANELAS_SOLIDAS + CSS_AVISO_IA}</style>
      <Modal open onOpenChange={(o) => !o && fechar()}>
        <Modal.Content
          {...{ [MARCA_ASSISTENTE]: '' }}
          size="2xl"
          className="md:h-[min(46rem,90vh)]"
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            // Esc com a fatura em tela cheia só sai da tela cheia.
            if (document.fullscreenElement) return
            fechar()
          }}
        >
          <Modal.Header className="pr-8">
            <Modal.Title>Conferir faturas</Modal.Title>
            <Modal.Description>
              {nomeLoja} · confira o que foi lido de cada fatura; nada é gravado antes de enviar.
            </Modal.Description>
            {modoLeitura.testeIa && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-info-soft-foreground">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Modo de teste da IA: todas as faturas são lidas pela IA, sem os modelos de
                concessionária.
              </p>
            )}
            <div className="pt-1">{subtitulo}</div>
          </Modal.Header>
          <div className="flex min-h-0 flex-1 flex-col gap-3">{corpo}</div>
          <div className="flex shrink-0 flex-col gap-3 border-t border-border pt-3 md:flex-row md:items-center">
            <div className="md:hidden">{etapas}</div>
            <div className="flex items-center gap-2 md:contents">
              {anterior}
              <div className="hidden md:block md:flex-1">{etapas}</div>
              {confirmarOuEnviar}
            </div>
          </div>
          <input
            ref={maisArquivos}
            type="file"
            multiple
            accept={ACCEPT}
            className="hidden"
            aria-label="Mais faturas para a leitura por IA"
            onChange={(e) => {
              const lista = e.target.files ? Array.from(e.target.files) : []
              e.target.value = ''
              if (lista.length > 0) adicionar(lista)
            }}
          />
        </Modal.Content>
      </Modal>

      <ConfirmDialog
        open={perguntarLerDeNovo !== null}
        onOpenChange={(o) => !o && setPerguntarLerDeNovo(null)}
        title="Ler esta fatura de novo?"
        description="O que você mudou ou preencheu nos campos desta fatura é trocado pelo que a IA ler agora."
        confirmLabel="Ler com a IA"
        cancelLabel="Manter os campos"
        onConfirm={() => {
          if (perguntarLerDeNovo !== null) lerDeNovo(perguntarLerDeNovo)
          setPerguntarLerDeNovo(null)
        }}
      />

      <ConfirmDialog
        open={perguntarFechar}
        onOpenChange={setPerguntarFechar}
        title="Descartar as faturas?"
        description="As leituras e o que você conferiu se perdem. Nada foi gravado."
        confirmLabel="Descartar"
        cancelLabel="Continuar conferindo"
        onConfirm={onClose}
      />

      <Modal open={erroEnvio !== null} onOpenChange={(o) => !o && setErroEnvio(null)}>
        <Modal.Content size="md">
          <Modal.Header>
            <Modal.Title>As faturas não foram gravadas</Modal.Title>
            <Modal.Description>
              Nada foi gravado, e o que você conferiu continua no assistente. Veja o motivo abaixo.
            </Modal.Description>
          </Modal.Header>
          <Modal.Body>
            <MensagemErro
              erro={erroEnvio}
              origem="Gravação das faturas"
              {...(recusaDeTeste ? { titulo: 'Ambiente de teste', descricao: recusaDeTeste } : {})}
              onTentarDeNovo={() => {
                setErroEnvio(null)
                void enviar()
              }}
            />
          </Modal.Body>
        </Modal.Content>
      </Modal>

      <Modal open={erroLeitura !== null} onOpenChange={(o) => !o && setErroLeitura(null)}>
        <Modal.Content size="md">
          <Modal.Header>
            <Modal.Title>A IA não leu esta fatura</Modal.Title>
            <Modal.Description>
              Preencha os campos olhando a fatura, ou leia de novo.
            </Modal.Description>
          </Modal.Header>
          <Modal.Body>
            <MensagemErro
              erro={erroLeitura}
              origem="Leitura da fatura por IA"
              onTentarDeNovo={() => {
                setErroLeitura(null)
                if (atual) {
                  atualizar(atual.id, { leitura: 'aguardando', erro: undefined })
                  lerFila()
                }
              }}
            />
          </Modal.Body>
        </Modal.Content>
      </Modal>
    </>
  )
}

// ── Peças ──────────────────────────────────────────────────────────────────

const COR_SELO: Record<EstadoPasso, string> = {
  conferida: 'bg-success',
  pronta: 'bg-primary',
  atencao: 'bg-warning',
  falhou: 'bg-destructive',
  lendo: 'bg-muted-foreground animate-pulse motion-reduce:animate-none',
}

function SeloEstado({ estado }: { estado: EstadoPasso }) {
  return <span className={cn('h-2 w-2 shrink-0 rounded-full', COR_SELO[estado])} aria-hidden />
}

/** Destaque do campo que falta (some quando a pessoa preenche). */
function Destaque({ ligado, children }: { ligado: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-lg transition-[box-shadow,background-color] duration-fast',
        ligado && 'bg-warning-soft ring-2 ring-warning ring-offset-2 ring-offset-surface'
      )}
    >
      {children}
    </div>
  )
}

interface PropsCampos {
  f: FaturaNoAssistente
  erros: Partial<Record<CampoFatura, string>>
  lendo: boolean
  mesAtual: string
  onCampos: (patch: Partial<CamposFatura>) => void
  onLerDeNovo: () => void
  onDetalhes: () => void
  onTirar: () => void
  onConferiuIa: (conferiu: boolean) => void
}

function CamposDaFatura({
  f,
  erros,
  lendo,
  mesAtual,
  onCampos,
  onLerDeNovo,
  onDetalhes,
  onTirar,
  onConferiuIa,
}: PropsCampos) {
  // Setas « ‹ › » do mês só quando a coluna comporta (~172 px cada mês, duas colunas): no
  // tablet em pé a fatura e os campos ficam lado a lado e a coluna dos campos é estreita.
  const { ref: raiz, largura } = useTamanho<HTMLDivElement>()
  const setasDoMes = largura >= 380
  if (lendo)
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm text-foreground"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          {!f.naIa
            ? 'Lendo esta fatura…'
            : f.tentativa
              ? `A IA está sobrecarregada agora. Tentando de novo (${f.tentativa}ª nova tentativa de ${ESPERAS_NOVA_TENTATIVA.length})…`
              : 'A IA está lendo esta fatura. Os campos aparecem em instantes; dá para conferir outra enquanto isso. A IA pode errar: você vai conferir cada campo com a fatura antes de confirmar.'}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      </div>
    )

  const c = f.campos
  const u = c.utilidade
  const pelaIa = f.lidaPor === 'ia'
  const Marca = pelaIa ? Sparkles : FileCheck
  const rotulo = (k: CampoFatura, texto: string) => (
    <span className="inline-flex items-center gap-1">
      {texto}
      {f.lidos.includes(k) && (
        <>
          <Marca className="h-3 w-3 text-primary" aria-hidden />
          <span className="sr-only">{pelaIa ? '(lido pela IA)' : '(lido da fatura)'}</span>
        </>
      )}
    </span>
  )
  const estado = (k: CampoFatura) => {
    const e = erros[k]
    const falta = e === 'falta'
    return {
      destacar: falta,
      erro: falta ? undefined : e,
      help: falta
        ? f.leitura !== 'lida'
          ? 'Preencha.'
          : pelaIa
            ? 'A IA não leu — preencha.'
            : 'A fatura não traz — preencha.'
        : undefined,
    }
  }
  const data = (k: 'inicio' | 'fim' | 'mesPagamento' | 'mesReferencia') => {
    const s = estado(k)
    const mes = k === 'mesPagamento' || k === 'mesReferencia'
    return (
      <Destaque ligado={s.destacar}>
        <Field label={rotulo(k, ROTULO_CAMPO[k])} error={s.erro} help={s.help} required>
          {(p) =>
            mes ? (
              <SeletorMes
                {...p}
                controls={setasDoMes ? 'md' : false}
                size="md"
                max={k === 'mesPagamento' ? mesAtual : undefined}
                value={c[k]}
                invalid={!!s.erro}
                onChange={(v) => onCampos({ [k]: v })}
              />
            ) : (
              <DatePicker
                {...p}
                size="md"
                max={hojeSP()}
                value={c[k]}
                invalid={!!s.erro}
                onChange={(v) => onCampos({ [k]: v })}
              />
            )
          }
        </Field>
      </Destaque>
    )
  }
  const numero = (k: 'consumo' | 'valor', texto: string) => {
    const s = estado(k)
    return (
      <Destaque ligado={s.destacar}>
        <Field label={rotulo(k, texto)} error={s.erro} help={s.help} required>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              autoComplete="off"
              value={c[k]}
              invalid={!!s.erro}
              onChange={(e) => onCampos({ [k]: e.target.value })}
            />
          )}
        </Field>
      </Destaque>
    )
  }
  const sUt = estado('utilidade')
  const unidade = !u ? '' : u === 'gasCozinha' || u === 'gasAr' ? 'como na fatura' : UNIDADE[u]
  const consumoN = lerNumero(c.consumo)
  const valorN = lerNumero(c.valor)
  const t = tarifa(
    typeof valorN === 'number' ? valorN : null,
    typeof consumoN === 'number' ? consumoN : null
  )

  return (
    <div ref={raiz} className="flex flex-col gap-3">
      {f.leitura === 'erro' && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-destructive-soft-border bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground"
        >
          <p className="flex items-start gap-2">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />A IA não conseguiu ler esta
            fatura. Preencha olhando a fatura ou leia de novo.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-11 md:h-8"
              onClick={onLerDeNovo}
            >
              <RotateCcw className="h-4 w-4" aria-hidden /> Ler de novo
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-11 md:h-8"
              onClick={onDetalhes}
            >
              Ver o motivo
            </Button>
          </div>
        </div>
      )}
      {f.leitura === 'lida' && pelaIa && (
        <div
          data-aviso-ia
          data-pulsando={f.conferiuIa !== true ? '' : undefined}
          // Amarelo neutro (pedido do usuário, 11/12/2026): fundo e borda do `warning` do SDK com
          // transparência, texto na cor normal; o pulso está em `CSS_AVISO_IA`.
          className="flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning/[0.07] px-3 py-2 text-sm text-foreground dark:border-warning/40 dark:bg-warning/[0.11]"
        >
          <p className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <span>
              <strong>Campos lidos pela IA — ela pode cometer erros.</strong> Confira cada campo com
              a fatura (utilidade, meses, datas da leitura, consumo e valor) e corrija o que estiver
              diferente. O que for enviado entra nos indicadores da loja.
            </span>
          </p>
          <Checkbox
            checked={f.conferiuIa === true}
            onCheckedChange={onConferiuIa}
            label="Conferi os campos com a fatura"
            className="min-h-11 font-medium md:min-h-0"
          />
        </div>
      )}
      {f.leitura === 'lida' && !pelaIa && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Marca className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          {`Campos lidos do PDF pelo modelo ${f.lidaPor}. Confira com a fatura.`}
        </p>
      )}
      {f.observacao && (
        <p className="flex items-start gap-2 rounded-lg border border-warning-soft-border bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {f.observacao}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Destaque ligado={sUt.destacar}>
          <Field label={rotulo('utilidade', 'Utilidade')} help={sUt.help} required>
            {(p) => (
              <Select
                value={u || undefined}
                onValueChange={(v) =>
                  onCampos(
                    v === 'energia'
                      ? { utilidade: v }
                      : { utilidade: v as Utilidade, mercadoLivre: false }
                  )
                }
              >
                <Select.Trigger
                  id={p.id}
                  aria-describedby={p['aria-describedby']}
                  placeholder="Escolha"
                >
                  <Select.Value placeholder="Escolha" />
                </Select.Trigger>
                <Select.Content>
                  {UTILIDADES.map((x) => (
                    <Select.Item key={x} value={x}>
                      {ROTULO_UTILIDADE[x]}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            )}
          </Field>
        </Destaque>
        {data('mesPagamento')}
        {data('mesReferencia')}
        <div className="flex items-end pb-2">
          {u === 'energia' && (
            <Checkbox
              checked={c.mercadoLivre}
              onCheckedChange={(v) => onCampos({ mercadoLivre: v })}
              label="Mercado livre"
            />
          )}
        </div>
        {data('inicio')}
        {data('fim')}
        {numero('consumo', unidade ? `Consumo (${unidade})` : 'Consumo')}
        {numero('valor', 'Valor (R$)')}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Tarifa:{' '}
          <span className="font-medium tabular-nums text-foreground">
            {t === null || !u
              ? '—'
              : `R$ ${fmtNum(t, 4)}${u === 'energia' || u === 'agua' ? `/${UNIDADE[u]}` : ''}`}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-1">
          {f.leitura === 'lida' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-11 text-muted-foreground md:h-8"
              onClick={onLerDeNovo}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />{' '}
              {pelaIa ? 'Ler de novo' : 'Ler com a IA'}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11 text-muted-foreground md:h-8"
            onClick={onTirar}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Tirar do envio
          </Button>
        </div>
      </div>
    </div>
  )
}

interface PropsRevisao {
  grupos: ReturnType<typeof gruposPorMes>
  estados: EstadoPasso[]
  pendentes: { i: number; nome: string }[]
  /** Faturas lidas pela IA, para o lembrete antes de enviar. */
  pelaIa: { i: number; nome: string }[]
  repetidas: string[]
  recusados: Recusado[]
  contas: ContaMes[]
  onIr: (i: number) => void
  onTirar: (id: number) => void
  onAdicionar: () => void
}

function Revisao({
  grupos,
  estados,
  pendentes,
  pelaIa,
  repetidas: avisosRepetidas,
  recusados,
  contas,
  onIr,
  onTirar,
  onAdicionar,
}: PropsRevisao) {
  return (
    <div
      className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1"
      data-tour="acompanhamento-consumo-assistente-revisar"
    >
      {pendentes.length > 0 && (
        <Aviso tom="warning">
          Falta conferir {pendentes.length === 1 ? '1 fatura' : `${pendentes.length} faturas`}:{' '}
          {pendentes.map((p, k) => (
            <span key={p.i}>
              {k > 0 && ', '}
              <button type="button" className="font-semibold underline" onClick={() => onIr(p.i)}>
                {p.i + 1}. {p.nome}
              </button>
            </span>
          ))}
          .
        </Aviso>
      )}
      {pelaIa.length > 0 && (
        <Aviso tom="info">
          <strong>
            {pelaIa.length === 1 ? '1 fatura foi lida' : `${pelaIa.length} faturas foram lidas`}{' '}
            pela IA, que pode cometer erros.
          </strong>{' '}
          Antes de enviar, confira de novo os valores abaixo com as faturas:{' '}
          {pelaIa.map((p, k) => (
            <span key={p.i}>
              {k > 0 && ', '}
              <button type="button" className="font-semibold underline" onClick={() => onIr(p.i)}>
                {p.i + 1}. {p.nome}
              </button>
            </span>
          ))}
          .
        </Aviso>
      )}
      {avisosRepetidas.map((a) => (
        <Aviso key={a} tom="destructive">
          {a}
        </Aviso>
      ))}
      {recusados.length > 0 && (
        <Aviso tom="warning">
          Não entraram: {recusados.map((r) => `${r.nome} (${r.motivo})`).join('; ')}.
        </Aviso>
      )}
      {grupos.map((g) => {
        const gravada = g.mes ? contas.find((c) => c.mes === g.mes) : undefined
        return (
          <section
            key={g.mes || 'sem-mes'}
            className="flex flex-col gap-2 rounded-lg border border-border p-3"
            aria-label={g.mes ? `Pagamento ${fmtMes(g.mes)}` : 'Sem mês de pagamento'}
          >
            <header className="flex flex-wrap items-baseline gap-x-2">
              <h3 className="text-sm font-semibold text-foreground">
                {g.mes ? `Pagamento ${fmtMes(g.mes)}` : 'Sem mês de pagamento'}
              </h3>
              <span className="text-xs text-muted-foreground">
                {g.itens.length === 1 ? '1 fatura' : `${g.itens.length} faturas`} ·{' '}
                <span className="tabular-nums">{fmtMoeda(g.total)}</span>
              </span>
            </header>
            {(() => {
              const frases = g.mes ? mudancasDoMes(g.itens, gravada) : []
              if (!gravada && frases.length === 0) return null
              const temGas = g.itens.some(({ f }) => somaNoMes(f.campos.utilidade))
              return (
                <p className="rounded-md bg-info-soft px-2 py-1.5 text-xs text-info-soft-foreground">
                  {gravada && `${fmtMes(g.mes)} já tem conta gravada.`}
                  {frases.map((t) => ` ${t}.`).join('')}
                  {temGas && ' As notas de gás do mês são somadas.'}
                  {gravada && ' As outras utilidades do mês não mudam.'}
                </p>
              )
            })()}
            <ul className="flex flex-col divide-y divide-border">
              {g.itens.map(({ f, indice }) => {
                const c = f.campos
                return (
                  <li
                    key={f.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-sm"
                  >
                    <SeloEstado estado={estados[indice]} />
                    <span className="min-w-0 flex-1 basis-40 truncate font-medium text-foreground">
                      {indice + 1}. {nomeDaFatura(c)}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {c.mesReferencia ? `ref. ${fmtMes(c.mesReferencia)}` : 'sem referência'}
                      </span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {c.consumo || '—'}
                      {c.utilidade === 'energia' ? ' kWh' : c.utilidade === 'agua' ? ' m³' : ''}
                    </span>
                    <span className="tabular-nums font-medium text-foreground">
                      {fmtMoeda(
                        typeof lerNumero(c.valor) === 'number'
                          ? (lerNumero(c.valor) as number)
                          : null
                      )}
                    </span>
                    <span className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-11 md:h-8"
                        onClick={() => onIr(indice)}
                      >
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-11 w-11 px-0 text-muted-foreground md:h-8 md:w-8"
                        aria-label={`Tirar ${nomeDaFatura(c).toLowerCase()} do envio`}
                        onClick={() => onTirar(f.id)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <div>
        <Button type="button" variant="secondary" className="h-11 md:h-9" onClick={onAdicionar}>
          <Plus className="h-4 w-4" aria-hidden /> Adicionar faturas
        </Button>
      </div>
    </div>
  )
}

function Aviso({
  tom,
  children,
}: {
  tom: 'info' | 'warning' | 'destructive'
  children: ReactNode
}) {
  return (
    <p
      className={cn(
        'flex items-start gap-2 rounded-lg border px-3 py-2 text-sm',
        tom === 'info'
          ? 'border-info-soft-border bg-info-soft text-info-soft-foreground'
          : tom === 'warning'
            ? 'border-warning-soft-border bg-warning-soft text-warning-soft-foreground'
            : 'border-destructive-soft-border bg-destructive-soft text-destructive-soft-foreground'
      )}
    >
      {tom === 'info' ? (
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      )}
      <span>{children}</span>
    </p>
  )
}
