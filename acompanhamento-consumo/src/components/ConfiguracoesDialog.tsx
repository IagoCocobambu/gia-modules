import { useState, type ReactNode } from 'react'
import { Info, Plus, Trash2, Undo2 } from 'lucide-react'
import {
  Button,
  Field,
  FormModal,
  FormSection,
  Input,
  Modal,
  SegmentedControl,
  Spinner,
  Switch,
  Tabs,
  toast,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { logAudit } from '@gia-cb/sdk/audit'
import { useConfiguracoes, useGravarConfiguracoes } from '../api/acompanhamento-consumo'
import {
  ehRecusaDeAmbienteDeTeste,
  fmtDataHora,
  MODULE_ID,
  ROTULO_UTILIDADE,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from '../helpers'
import { lerNumero, numeroParaTexto } from '../numero-digitado'
import type {
  EntradaConfiguracoes,
  EntradaMedidor,
  PorUtilidade,
  RespostaConfiguracoes,
} from '../types'
import { MensagemErro } from './MensagemErro'

interface Props {
  empresaId: number
  nomeLoja: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Configurações da loja (só com `.configurar`). Monta o formulário quando abre. */
export function ConfiguracoesDialog(props: Props) {
  if (!props.open) return null
  return <Dialogo {...props} />
}

const NOMES_AGUA = 5
const NOMES_GAS = 2
const MAX_MEDIDORES = 30

interface MedidorForm {
  /** Chave da linha na tela (o medidor novo ainda não tem `id`). */
  chave: number
  id?: number
  nome: string
  ordem: string
  ativo: boolean
  lancarConsumo: boolean
  desativadoEm: string | null
  desativadoPor: string | null
}

interface FormConfig {
  lancarConsumo: PorUtilidade<boolean>
  multiAgua: boolean
  nomesAgua: string[]
  multiGasCozinha: boolean
  nomesGasCozinha: string[]
  multiEnergia: boolean
  metas: PorUtilidade<string>
  referencias: PorUtilidade<string>
  limites: PorUtilidade<string>
  aguaMensal: string
  aguaDiario: string
  gasCozinhaDiario: string
  medidores: MedidorForm[]
}

type Erros = Record<string, string>

/**
 * Barra de rolagem fina e discreta na janela (o corpo do `FormModal` rola quando a aba é alta)
 * e na lista de abas (rola para o lado no celular). O `FormModal` não aceita `className`: o
 * corpo é achado pela marca `data-config-loja` que está dentro dele.
 */
const ALVO_ROLAGEM =
  ':is([role="dialog"] .overflow-y-auto:has([data-config-loja]),[data-config-abas])'
const COR_ROLAGEM = 'color-mix(in oklab,var(--color-muted-foreground) 40%,transparent)'
// Chrome, Edge e Safari: barra de 6 px, sem as setas, com o polegar arredondado. Firefox (que
// não tem os pseudo-elementos): `scrollbar-width: thin`. No Chrome, as propriedades padrão
// desligariam os pseudo-elementos (e as setas voltariam), por isso só no Firefox.
const CSS_ROLAGEM_FINA = [
  `${ALVO_ROLAGEM}::-webkit-scrollbar{width:6px;height:6px}`,
  `${ALVO_ROLAGEM}::-webkit-scrollbar-button{display:none;width:0;height:0}`,
  `${ALVO_ROLAGEM}::-webkit-scrollbar-track,${ALVO_ROLAGEM}::-webkit-scrollbar-corner{background:transparent}`,
  `${ALVO_ROLAGEM}::-webkit-scrollbar-thumb{background:${COR_ROLAGEM};border-radius:999px}`,
  `${ALVO_ROLAGEM}::-webkit-scrollbar-thumb:hover{background:var(--color-muted-foreground)}`,
  `@supports (-moz-appearance:none){${ALVO_ROLAGEM}{scrollbar-width:thin;scrollbar-color:${COR_ROLAGEM} transparent}}`,
].join('\n')

/** As abas, na ordem do passo a passo da loja sem configuração. */
const ABAS = [
  { id: 'lancamento', rotulo: 'Lançamento', curto: 'Lançamento' },
  { id: 'medidores', rotulo: 'Medidores', curto: 'Medidores' },
  { id: 'mapa', rotulo: 'Mapa de calor', curto: 'Mapa' },
  { id: 'metas', rotulo: 'Metas', curto: 'Metas' },
] as const
type Aba = (typeof ABAS)[number]['id']

/** Aba onde fica o campo de cada chave de erro de `validar`. */
function abaDoCampo(chave: string): Aba {
  if (
    chave.startsWith('nomesAgua') ||
    chave.startsWith('nomesGasCozinha') ||
    chave.startsWith('medidor')
  )
    return 'medidores'
  if (chave.startsWith('referencias') || chave.startsWith('limites')) return 'mapa'
  return 'metas'
}

const porU = <T,>(f: (u: Utilidade) => T) =>
  Object.fromEntries(UTILIDADES.map((u) => [u, f(u)])) as PorUtilidade<T>

const completar = (l: string[], n: number) => Array.from({ length: n }, (_, i) => l[i] ?? '')

function formDe(r: RespostaConfiguracoes): FormConfig {
  const c = r.config
  return {
    lancarConsumo: { ...c.lancarConsumo },
    multiAgua: c.multiAgua,
    nomesAgua: completar(c.nomesAgua, NOMES_AGUA),
    multiGasCozinha: c.multiGasCozinha,
    nomesGasCozinha: completar(c.nomesGasCozinha, NOMES_GAS),
    multiEnergia: c.multiEnergia,
    metas: porU((u) => numeroParaTexto(c.metas[u])),
    referencias: porU((u) => numeroParaTexto(c.referencias[u])),
    limites: porU((u) => numeroParaTexto(c.limites[u])),
    aguaMensal: numeroParaTexto(c.aguaMensal),
    aguaDiario: numeroParaTexto(c.aguaDiario),
    gasCozinhaDiario: numeroParaTexto(c.gasCozinhaDiario),
    medidores: [...r.medidores]
      .sort((a, b) => a.ordem - b.ordem || a.id - b.id)
      .map((m) => ({
        chave: m.id,
        id: m.id,
        nome: m.nome,
        ordem: String(m.ordem),
        ativo: m.ativo,
        lancarConsumo: m.lancarConsumo,
        desativadoEm: m.desativadoEm,
        desativadoPor: m.desativadoPor,
      })),
  }
}

/** Número de 0 a `max` (R17), ou o erro. */
function faixa(
  texto: string,
  max: number | null
): { n: number; erro?: undefined } | { erro: string } {
  const n = lerNumero(texto)
  if (n === null) return { erro: 'Informe um valor.' }
  if (n === undefined) return { erro: 'Número inválido.' }
  if (n < 0) return { erro: 'Não pode ser negativo.' }
  if (max !== null && n > max) return { erro: `Use um valor de 0 a ${max}.` }
  return { n }
}

/** Confere o formulário como o servidor (`gravar-configuracoes`) confere. */
function validar(f: FormConfig): {
  erros: Erros
  config: EntradaConfiguracoes | null
  medidores: EntradaMedidor[]
} {
  const erros: Erros = {}
  const num = (chave: string, texto: string, max: number | null): number => {
    const r = faixa(texto, max)
    if (r.erro !== undefined) {
      erros[chave] = r.erro
      return 0
    }
    return r.n
  }
  const metas = porU((u) => num(`metas.${u}`, f.metas[u], 100))
  const limites = porU((u) => num(`limites.${u}`, f.limites[u], 100))
  const referencias = porU((u) => num(`referencias.${u}`, f.referencias[u], null))
  const aguaMensal = num('aguaMensal', f.aguaMensal, null)
  const aguaDiario = num('aguaDiario', f.aguaDiario, null)
  const gasCozinhaDiario = num('gasCozinhaDiario', f.gasCozinhaDiario, null)
  f.nomesAgua.forEach((n, i) => {
    if (n.trim().length > 60) erros[`nomesAgua.${i}`] = 'No máximo 60 caracteres.'
  })
  f.nomesGasCozinha.forEach((n, i) => {
    if (n.trim().length > 60) erros[`nomesGasCozinha.${i}`] = 'No máximo 60 caracteres.'
  })
  if (f.medidores.length > MAX_MEDIDORES)
    erros.medidores = `No máximo ${MAX_MEDIDORES} medidores internos.`
  const medidores: EntradaMedidor[] = f.medidores.map((m) => {
    const nome = m.nome.trim()
    if (!nome) erros[`medidor.${m.chave}.nome`] = 'Informe o nome.'
    else if (nome.length > 80) erros[`medidor.${m.chave}.nome`] = 'No máximo 80 caracteres.'
    const ordem = Number(m.ordem.trim())
    if (m.ordem.trim() === '' || !Number.isInteger(ordem) || ordem < 0 || ordem > 9999)
      erros[`medidor.${m.chave}.ordem`] = 'Número inteiro de 0 a 9999.'
    return {
      ...(m.id !== undefined ? { id: m.id } : {}),
      nome,
      ordem,
      ativo: m.ativo,
      // Ligados, os medidores somam o total de energia e seguem o modo dela (R4).
      lancarConsumo: f.multiEnergia && m.ativo ? f.lancarConsumo.energia : m.lancarConsumo,
    }
  })
  if (Object.keys(erros).length > 0) return { erros, config: null, medidores }
  return {
    erros,
    medidores,
    config: {
      metas,
      referencias,
      limites,
      lancarConsumo: { ...f.lancarConsumo },
      multiAgua: f.multiAgua,
      nomesAgua: f.nomesAgua.map((n) => n.trim()),
      multiGasCozinha: f.multiGasCozinha,
      nomesGasCozinha: f.nomesGasCozinha.map((n) => n.trim()),
      multiEnergia: f.multiEnergia,
      aguaMensal,
      aguaDiario,
      gasCozinhaDiario,
    },
  }
}

function Dialogo({ empresaId, nomeLoja, onOpenChange }: Props) {
  const q = useConfiguracoes(empresaId, true)
  const fechar = () => onOpenChange(false)
  const titulo = `Configurações · ${nomeLoja}`

  // Recarregando depois de uma gravação: espera o dado novo (nunca edita o antigo).
  if (q.isLoading || (q.isFetching && q.isStale) || (!q.data && !q.error)) {
    return (
      <FormModal title={titulo} onClose={fechar} onSubmit={(e) => e.preventDefault()} saveDisabled>
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      </FormModal>
    )
  }
  if (!q.data) {
    return (
      <FormModal title={titulo} onClose={fechar} onSubmit={(e) => e.preventDefault()} readOnly>
        <div className="flex justify-center py-6">
          <MensagemErro
            erro={q.error}
            origem="Configurações da loja"
            onTentarDeNovo={() => void q.refetch()}
          />
        </div>
      </FormModal>
    )
  }
  return (
    <Formulario
      titulo={titulo}
      empresaId={empresaId}
      nomeLoja={nomeLoja}
      dados={q.data}
      onClose={fechar}
    />
  )
}

function Formulario({
  titulo,
  empresaId,
  nomeLoja,
  dados,
  onClose,
}: {
  titulo: string
  empresaId: number
  nomeLoja: string
  dados: RespostaConfiguracoes
  onClose: () => void
}) {
  const gravar = useGravarConfiguracoes()
  const [f, setF] = useState<FormConfig>(() => formDe(dados))
  const [proximaChave, setProximaChave] = useState(-1)
  const [tentou, setTentou] = useState(false)
  const [erroSalvar, setErroSalvar] = useState<unknown>(null)
  const recusaDeTeste = ehRecusaDeAmbienteDeTeste(erroSalvar)
  const [aba, setAba] = useState<Aba>('lancamento')
  // Loja sem configuração: as abas viram um passo a passo (Próxima até a última).
  const nova = !dados.config.existe
  const posAba = ABAS.findIndex((a) => a.id === aba)
  const ultimaAba = posAba === ABAS.length - 1

  const { erros } = validar(f)
  const erro = (k: string) => (tentou ? erros[k] : undefined)
  const abasComErro = new Set(tentou ? Object.keys(erros).map(abaDoCampo) : [])
  const modosMudaram = UTILIDADES.some((u) => f.lancarConsumo[u] !== dados.config.lancarConsumo[u])

  const salvar = async () => {
    setTentou(true)
    const v = validar(f)
    if (!v.config) {
      // Leva à primeira aba com erro, na ordem das abas.
      const comErro = new Set(Object.keys(v.erros).map(abaDoCampo))
      const primeira = ABAS.find((a) => comErro.has(a.id))
      if (primeira) setAba(primeira.id)
      toast.error(
        primeira ? `Revise os campos marcados em ${primeira.rotulo}.` : 'Revise os campos marcados.'
      )
      return
    }
    try {
      await gravar.mutateAsync({ empresaId, config: v.config, medidores: v.medidores })
      toast.success('Configurações salvas.')
      void logAudit({
        evento: `${MODULE_ID}.configuracoes.salvas`,
        targetType: MODULE_ID,
        targetId: String(empresaId),
        metadata: {
          loja: nomeLoja,
          modoConsumo: UTILIDADES.filter((u) => v.config?.lancarConsumo[u]),
          multiAgua: v.config.multiAgua,
          multiGasCozinha: v.config.multiGasCozinha,
          multiEnergia: v.config.multiEnergia,
          medidores: v.medidores.length,
        },
      })
      onClose()
    } catch (e) {
      setErroSalvar(e)
    }
  }

  const setMedidor = (chave: number, patch: Partial<MedidorForm>) =>
    setF((x) => ({
      ...x,
      medidores: x.medidores.map((m) => (m.chave === chave ? { ...m, ...patch } : m)),
    }))

  const numeroUtil = (grupo: 'metas' | 'referencias' | 'limites', u: Utilidade, rotulo: string) => (
    <Field key={u} label={rotulo} error={erro(`${grupo}.${u}`)}>
      {(p) => (
        <Input
          {...p}
          inputMode="decimal"
          autoComplete="off"
          value={f[grupo][u]}
          invalid={!!erro(`${grupo}.${u}`)}
          onChange={(e) => setF((x) => ({ ...x, [grupo]: { ...x[grupo], [u]: e.target.value } }))}
        />
      )}
    </Field>
  )

  const numeroSimples = (
    chave: 'aguaMensal' | 'aguaDiario' | 'gasCozinhaDiario',
    rotulo: string,
    help?: string
  ) => (
    <Field label={rotulo} error={erro(chave)} help={help}>
      {(p) => (
        <Input
          {...p}
          inputMode="decimal"
          autoComplete="off"
          value={f[chave]}
          invalid={!!erro(chave)}
          onChange={(e) => setF((x) => ({ ...x, [chave]: e.target.value }))}
        />
      )}
    </Field>
  )

  const nomes = (chave: 'nomesAgua' | 'nomesGasCozinha', rotulo: string) =>
    f[chave].map((n, i) => (
      <Field key={i} label={`${rotulo} ${i + 1}`} error={erro(`${chave}.${i}`)}>
        {(p) => (
          <Input
            {...p}
            value={n}
            maxLength={60}
            invalid={!!erro(`${chave}.${i}`)}
            onChange={(e) =>
              setF((x) => ({
                ...x,
                [chave]: x[chave].map((y, j) => (j === i ? e.target.value : y)),
              }))
            }
          />
        )}
      </Field>
    ))

  const c = dados.config

  return (
    <>
      <FormModal
        title={titulo}
        size="3xl"
        onClose={onClose}
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (nova && !ultimaAba) setAba(ABAS[posAba + 1].id)
          else void salvar()
        }}
        saving={gravar.isPending}
        saveLabel={nova ? (ultimaAba ? 'Salvar configuração' : 'Próxima') : 'Salvar'}
      >
        <p className="text-sm text-muted-foreground">
          {c.existe
            ? `Última alteração por ${c.atualizadoPor || 'usuário não informado'} em ${fmtDataHora(c.atualizadoEm)}.`
            : 'Esta loja ainda não tem configuração gravada: valem os valores padrão. Confira aba por aba com Próxima; ao salvar, eles passam a ser os da loja.'}{' '}
          Toda alteração vai para a Auditoria.
        </p>

        <style>{CSS_ROLAGEM_FINA}</style>
        <Tabs
          value={aba}
          onValueChange={(v) => setAba(v as Aba)}
          className="flex min-w-0 flex-col gap-4"
          data-config-loja=""
        >
          {/* Se as abas não couberem (celular estreito), a lista rola para o lado. */}
          <div className="-mx-1 overflow-x-auto px-1 pb-0.5" data-config-abas="">
            <Tabs.List aria-label="Partes da configuração">
              {ABAS.map((a) => (
                <Tabs.Trigger key={a.id} value={a.id}>
                  <span className="sm:hidden">{a.curto}</span>
                  <span className="hidden sm:inline">{a.rotulo}</span>
                  {abasComErro.has(a.id) && (
                    <span className="h-2 w-2 rounded-full bg-destructive">
                      <span className="sr-only">(com erro)</span>
                    </span>
                  )}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </div>

          <Tabs.Content value="lancamento" className="flex flex-col gap-4">
            <div data-tour="acompanhamento-consumo-config-modo">
              <FormSection
                title="Modo de lançamento"
                help="Leitura: a loja digita o número do relógio e o consumo do dia é a diferença para o dia anterior. Consumo: a loja digita o consumo do dia, e a leitura é montada somando à anterior."
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {UTILIDADES.map((u) => (
                    <div key={u} className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-foreground">
                        {ROTULO_UTILIDADE[u]}
                      </span>
                      <SegmentedControl
                        value={f.lancarConsumo[u] ? 'consumo' : 'leitura'}
                        onChange={(v) =>
                          setF((x) => ({
                            ...x,
                            lancarConsumo: { ...x.lancarConsumo, [u]: v === 'consumo' },
                          }))
                        }
                        ariaLabel={`Modo de lançamento de ${ROTULO_UTILIDADE[u].toLowerCase()}`}
                        options={[
                          { value: 'leitura', label: 'Leitura do relógio' },
                          { value: 'consumo', label: 'Consumo do dia' },
                        ]}
                      />
                    </div>
                  ))}
                </div>
                <Aviso destaque={modosMudaram}>
                  Mudar o modo vale para os próximos lançamentos: o que já foi gravado não é
                  reescrito.
                </Aviso>
              </FormSection>
            </div>
          </Tabs.Content>

          <Tabs.Content value="medidores" className="flex flex-col gap-4">
            <FormSection
              title="Relógios de água"
              help="Para a loja com mais de um relógio de água: o diário pede a leitura de cada um, e o total da loja é a soma deles."
              action={
                <Switch
                  checked={f.multiAgua}
                  onCheckedChange={(v) => setF((x) => ({ ...x, multiAgua: v }))}
                  aria-label="Somar vários relógios de água"
                />
              }
            >
              <Recolhe aberto={f.multiAgua}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {nomes('nomesAgua', 'Relógio')}
                </div>
              </Recolhe>
              {!f.multiAgua && (
                <p className="text-xs text-muted-foreground">Desligado: um relógio só de água.</p>
              )}
            </FormSection>

            <FormSection
              title="Relógios de gás de cozinha"
              help="Para a loja com dois relógios de gás de cozinha: o total é a soma dos dois."
              action={
                <Switch
                  checked={f.multiGasCozinha}
                  onCheckedChange={(v) => setF((x) => ({ ...x, multiGasCozinha: v }))}
                  aria-label="Somar dois relógios de gás de cozinha"
                />
              }
            >
              <Recolhe aberto={f.multiGasCozinha}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {nomes('nomesGasCozinha', 'Relógio')}
                </div>
              </Recolhe>
              {!f.multiGasCozinha && (
                <p className="text-xs text-muted-foreground">
                  Desligado: um relógio só de gás de cozinha.
                </p>
              )}
            </FormSection>
            <FormSection
              title="Medidores internos de energia"
              help="Para a loja com mais de um medidor de energia (cozinha, bar, shopping…): o diário pede a leitura de cada um, e o total de energia da loja é a soma deles. Os medidores seguem o modo de lançamento da energia."
              action={
                <Switch
                  checked={f.multiEnergia}
                  onCheckedChange={(v) => setF((x) => ({ ...x, multiEnergia: v }))}
                  aria-label="Controlar medidores internos de energia"
                />
              }
            >
              <Recolhe aberto={f.multiEnergia}>
                <div className="flex flex-col gap-2">
                  {f.medidores.length === 0 && (
                    <p className="text-sm text-muted-foreground">Nenhum medidor cadastrado.</p>
                  )}
                  {f.medidores.map((m) => (
                    <div
                      key={m.chave}
                      className={cn(
                        'flex flex-col gap-3 rounded-lg border border-border p-3 transition-opacity duration-fast',
                        !m.ativo && 'opacity-60'
                      )}
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_6rem]">
                        <Field label="Nome" error={erro(`medidor.${m.chave}.nome`)}>
                          {(p) => (
                            <Input
                              {...p}
                              value={m.nome}
                              maxLength={80}
                              invalid={!!erro(`medidor.${m.chave}.nome`)}
                              onChange={(e) => setMedidor(m.chave, { nome: e.target.value })}
                            />
                          )}
                        </Field>
                        <Field label="Ordem" error={erro(`medidor.${m.chave}.ordem`)}>
                          {(p) => (
                            <Input
                              {...p}
                              inputMode="numeric"
                              value={m.ordem}
                              invalid={!!erro(`medidor.${m.chave}.ordem`)}
                              onChange={(e) => setMedidor(m.chave, { ordem: e.target.value })}
                            />
                          )}
                        </Field>
                      </div>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-muted-foreground">
                          {m.ativo
                            ? `Modo: ${f.lancarConsumo.energia ? 'consumo do dia' : 'leitura do relógio'}, o mesmo da energia.`
                            : `Modo: ${m.lancarConsumo ? 'consumo do dia' : 'leitura do relógio'}.`}
                        </p>
                        {m.id === undefined ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-11 sm:h-9"
                            onClick={() =>
                              setF((x) => ({
                                ...x,
                                medidores: x.medidores.filter((y) => y.chave !== m.chave),
                              }))
                            }
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                            Remover
                          </Button>
                        ) : m.ativo ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-11 sm:h-9"
                            onClick={() => setMedidor(m.chave, { ativo: false })}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                            Desativar
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-11 sm:h-9"
                            onClick={() => setMedidor(m.chave, { ativo: true })}
                          >
                            <Undo2 className="h-4 w-4" aria-hidden />
                            Reativar
                          </Button>
                        )}
                      </div>
                      {!m.ativo && (
                        <p className="text-xs text-muted-foreground">
                          {m.desativadoEm
                            ? `Desativado em ${fmtDataHora(m.desativadoEm)}${m.desativadoPor ? ` por ${m.desativadoPor}` : ''}. `
                            : 'Será desativado ao salvar. '}
                          As leituras antigas continuam guardadas; o diário deixa de pedir este
                          medidor.
                        </p>
                      )}
                    </div>
                  ))}
                  {erro('medidores') && (
                    <p className="text-sm text-destructive">{erro('medidores')}</p>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-11 self-start sm:h-9"
                    disabled={f.medidores.length >= MAX_MEDIDORES}
                    onClick={() => {
                      const ordem =
                        f.medidores.reduce((mx, m) => Math.max(mx, Number(m.ordem) || 0), 0) + 1
                      setF((x) => ({
                        ...x,
                        medidores: [
                          ...x.medidores,
                          {
                            chave: proximaChave,
                            nome: '',
                            ordem: String(ordem),
                            ativo: true,
                            lancarConsumo: false,
                            desativadoEm: null,
                            desativadoPor: null,
                          },
                        ],
                      }))
                      setProximaChave((k) => k - 1)
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                    Adicionar medidor
                  </Button>
                </div>
              </Recolhe>
              {!f.multiEnergia && (
                <p className="text-xs text-muted-foreground">
                  Desligado: o diário não pede os medidores internos
                  {f.medidores.some((m) => m.ativo) ? ' (os cadastrados ficam guardados)' : ''}.
                </p>
              )}
            </FormSection>
          </Tabs.Content>

          <Tabs.Content value="mapa" className="flex flex-col gap-4">
            <FormSection
              title="Referências diárias do mapa de calor"
              help="O consumo por dia esperado da loja. No mapa de calor, o que passa da referência fica vermelho e o que fica abaixo, verde. 0 = sem referência (sem cor)."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {UTILIDADES.map((u) =>
                  numeroUtil('referencias', u, `${ROTULO_UTILIDADE[u]} (${UNIDADE[u]}/dia)`)
                )}
              </div>
            </FormSection>

            <FormSection
              title="Limites de cor (%)"
              help="A partir de quantos % de diferença para a referência a cor aparece no mapa de calor. Abaixo do limite, a célula fica sem cor. De 0 a 100."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {UTILIDADES.map((u) => numeroUtil('limites', u, `${ROTULO_UTILIDADE[u]} (%)`))}
              </div>
            </FormSection>
          </Tabs.Content>

          <Tabs.Content value="metas" className="flex flex-col gap-4">
            <div data-tour="acompanhamento-consumo-config-metas">
              <FormSection
                title="Metas (%)"
                help="A meta do mês é o consumo por R$ 1.000 vendidos do último trimestre × este %. Ex.: 95 = consumir 5% menos que no último trimestre. De 0 a 100."
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {UTILIDADES.map((u) => numeroUtil('metas', u, `${ROTULO_UTILIDADE[u]} (%)`))}
                </div>
              </FormSection>
            </div>

            <FormSection
              title="Metas diárias"
              help="Valores de referência por dia usados nas análises de água e de gás de cozinha da loja."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {numeroSimples('aguaMensal', 'Água — visão mensal (m³/dia)')}
                {numeroSimples('aguaDiario', 'Água — visão diária (m³/dia)')}
                {numeroSimples('gasCozinhaDiario', 'Gás de cozinha (m³/dia)')}
              </div>
            </FormSection>
          </Tabs.Content>
        </Tabs>
      </FormModal>

      <Modal open={erroSalvar !== null} onOpenChange={(o) => !o && setErroSalvar(null)}>
        {/* Acima do formulário (o FormModal fica em z-65). */}
        <Modal.Content size="md" className="z-[80]">
          <Modal.Header>
            <Modal.Title>As configurações não foram salvas</Modal.Title>
            <Modal.Description>
              O que você mudou continua no formulário. Veja o motivo abaixo.
            </Modal.Description>
          </Modal.Header>
          <Modal.Body>
            <MensagemErro
              erro={erroSalvar}
              origem="Gravação das configurações"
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

/** Abre e fecha com animação de altura (grid-rows 0fr ↔ 1fr + fade). */
function Recolhe({ aberto, children }: { aberto: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-default',
        aberto ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      )}
      aria-hidden={!aberto}
      inert={!aberto}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

function Aviso({ destaque, children }: { destaque: boolean; children: ReactNode }) {
  return (
    <p
      className={cn(
        'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-fast',
        destaque
          ? 'border-warning/30 bg-warning/10 text-foreground'
          : 'border-border bg-muted/40 text-muted-foreground'
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {children}
    </p>
  )
}
