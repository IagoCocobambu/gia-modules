import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, Download, FileSpreadsheet, Upload } from 'lucide-react'
import {
  aplicarCorrecoes,
  Button,
  Field,
  ImportPreviewModal,
  Input,
  Modal,
  planejarImportacao,
  toast,
  type AbaImport,
  type PlanoImport,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { logAudit } from '@gia-cb/sdk/audit'
import { createServerClient } from '@gia-cb/sdk/server-client'
import { useGravarDiario } from '../api/acompanhamento-consumo'
import { fmtData, MODULE_ID } from '../helpers'
import {
  baixarModelo,
  entradaDaLinha,
  ErroDePlanilha,
  interpretarPlanilha,
  lerArquivo,
  medidoresDaPlanilha,
  periodoDaLeitura,
  type LeituraDaPlanilha,
} from '../planilha-diario'
import type { Configuracoes, EntradaDia, MedidorEnergia, RespostaDiario } from '../types'
import { ErroAoGravar } from './ErroAoGravar'

const server = createServerClient(MODULE_ID)
/** O mesmo limite do handler (`gravar-diario`). */
const MAX_DIAS = 1000
/** Meses consultados ao mesmo tempo para saber quais dias já existem. */
const PARALELO = 4
const IDENTIDADE = { tipo: 'composta', colunas: ['data'] } as const

interface Props {
  empresaId: number
  nomeLoja: string
  config: Configuracoes
  medidores: MedidorEnergia[]
  /** Mês aberto na aba (o modelo traz os dias dele). */
  mes: string
  compacto: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Celulas = Awaited<ReturnType<typeof lerArquivo>>

/**
 * Importar planilha (R23): escolher o arquivo → confirmar o ano das datas (S24) → prévia do
 * SDK (`ImportPreviewModal`) com o status de cada linha (Novo / Atualizar / Erro) → gravação
 * de tudo de uma vez (`acao: 'importar'`), numa transação: ou grava tudo, ou nada.
 */
export function ImportarPlanilha({
  empresaId,
  nomeLoja,
  config,
  medidores,
  mes,
  compacto,
  open,
  onOpenChange,
}: Props) {
  const qc = useQueryClient()
  const gravar = useGravarDiario()
  const entrada = useRef<HTMLInputElement>(null)
  const ativos = useMemo(() => medidoresDaPlanilha(config, medidores), [config, medidores])

  const [arquivo, setArquivo] = useState<string>('')
  const [celulas, setCelulas] = useState<Celulas | null>(null)
  const [leitura, setLeitura] = useState<LeituraDaPlanilha | null>(null)
  const [ano, setAno] = useState('')
  const [lendo, setLendo] = useState(false)
  const [baixando, setBaixando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [previa, setPrevia] = useState(false)
  const [chaves, setChaves] = useState<Set<string> | null>(null)
  const [erro, setErro] = useState<{ erro: unknown; titulo: string; aviso: string } | null>(null)
  const ultimoEnvio = useRef<EntradaDia[] | null>(null)

  const limpar = () => {
    setArquivo('')
    setCelulas(null)
    setLeitura(null)
    setAno('')
    setAviso(null)
    setChaves(null)
  }

  async function escolher(f: File) {
    setLendo(true)
    setAviso(null)
    try {
      const c = await lerArquivo(f)
      const l = interpretarPlanilha(c, config, ativos, null)
      if (l.total === 0) {
        setAviso(
          'Nenhum lançamento encontrado. Use o modelo: 1ª aba, ano na célula A3, cabeçalhos nas linhas 5 a 7 e os dias a partir da linha 8, com ao menos uma leitura preenchida.'
        )
        return
      }
      setArquivo(f.name)
      setCelulas(c)
      setLeitura(l)
      setAno(String(l.ano))
    } catch (e) {
      setAviso(
        e instanceof ErroDePlanilha
          ? e.message
          : 'Não foi possível ler o arquivo. Confira se é uma planilha .xlsx ou .csv (UTF-8) válida.'
      )
    } finally {
      setLendo(false)
    }
  }

  const anoNum = /^\d{4}$/.test(ano) ? Number(ano) : NaN
  const anoValido = anoNum >= 2000 && anoNum <= 2100
  function trocarAno(v: string) {
    setAno(v)
    if (celulas && /^\d{4}$/.test(v) && Number(v) >= 2000 && Number(v) <= 2100)
      setLeitura(interpretarPlanilha(celulas, config, ativos, Number(v)))
  }

  // ── Prévia ──
  const planoBase = useMemo<PlanoImport | null>(
    () =>
      leitura
        ? planejarImportacao({
            matriz: leitura.matriz,
            colunas: leitura.colunas,
            identidade: IDENTIDADE,
            chavesExistentes: chaves,
          })
        : null,
    [leitura, chaves]
  )

  async function conferirExistentes(l: LeituraDaPlanilha) {
    const meses = [
      ...new Set(
        l.matriz
          .slice(1)
          .map((r) => r[0])
          .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
          .map((d) => d.slice(0, 7))
      ),
    ]
    const existentes = new Set<string>()
    const fila = [...meses]
    const trabalhador = async () => {
      for (let m = fila.shift(); m; m = fila.shift()) {
        const mesAlvo = m
        const r = await qc.fetchQuery({
          queryKey: [MODULE_ID, 'diario', empresaId, mesAlvo],
          queryFn: () => server.call<RespostaDiario>('diario', { empresaId, mes: mesAlvo }),
          staleTime: 60_000,
        })
        for (const d of r.dias) existentes.add(d.data)
      }
    }
    try {
      await Promise.all(Array.from({ length: Math.min(PARALELO, meses.length) }, trabalhador))
      setChaves(existentes)
    } catch (e) {
      setPrevia(false)
      setErro({
        erro: e,
        titulo: 'Não foi possível conferir os dias já lançados',
        aviso:
          'Nada foi gravado. Sem essa conferência, a prévia não sabe quais dias seriam substituídos.',
      })
    }
  }

  function abrirPrevia() {
    if (!leitura || !anoValido) return
    setChaves(null)
    onOpenChange(false)
    setPrevia(true)
    void conferirExistentes(leitura)
  }

  async function enviar(dias: EntradaDia[]) {
    ultimoEnvio.current = dias
    const id = toast.loading(`Importando ${dias.length} ${dias.length === 1 ? 'dia' : 'dias'}…`)
    try {
      const res = await gravar.mutateAsync({ empresaId, acao: 'importar', dias })
      toast.dismiss(id)
      toast.success(
        `${res.gravados} ${res.gravados === 1 ? 'dia importado' : 'dias importados'}. Os meses tocados foram recalculados.`
      )
      void logAudit({
        evento: `${MODULE_ID}.diario.importado`,
        targetType: 'loja',
        targetId: String(empresaId),
        metadata: { arquivo, dias: res.gravados, meses: res.meses },
      })
      ultimoEnvio.current = null
      limpar()
    } catch (e) {
      toast.dismiss(id)
      setErro({
        erro: e,
        titulo: 'A importação não foi gravada',
        aviso:
          'Nada foi gravado: a importação é tudo ou nada. Corrija o motivo abaixo e importe de novo.',
      })
    }
  }

  const aba: AbaImport | null =
    leitura && planoBase
      ? {
          id: 'diario',
          label: 'Diário',
          colunas: leitura.colunas,
          plano: planoBase,
          replanejar: (correcoes, opcoes) =>
            planejarImportacao({
              matriz: aplicarCorrecoes(leitura.matriz, planoBase, correcoes),
              colunas: leitura.colunas,
              identidade: IDENTIDADE,
              chavesExistentes: chaves,
              ...opcoes,
            }),
          avisos: () => {
            const out: string[] = []
            if (leitura.repetidas.length > 0) {
              const lista = leitura.repetidas
                .slice(0, 5)
                .map((r) => `${fmtData(r.data)} (${r.vezes}×)`)
                .join(', ')
              const mais =
                leitura.repetidas.length > 5 ? ` e mais ${leitura.repetidas.length - 5}` : ''
              out.push(
                `Datas repetidas na planilha: ${lista}${mais}. Vale a última linha de cada uma.`
              )
            }
            if (leitura.linhasSemAno > 0)
              out.push(
                `${leitura.linhasSemAno} ${leitura.linhasSemAno === 1 ? 'data sem ano recebeu' : 'datas sem ano receberam'} o ano ${leitura.ano}, confirmado antes da prévia.`
              )
            out.push(
              'Linhas "Atualizar" substituem o lançamento já gravado naquele dia. Campo vazio ou "n/a" fica sem dado (não vira zero); sem hora, vale 09:00.'
            )
            return out
          },
        }
      : null

  return (
    <>
      <Modal
        open={open}
        onOpenChange={(o) => {
          if (!o) limpar()
          onOpenChange(o)
        }}
      >
        <Modal.Content size="lg">
          <Modal.Header>
            <Modal.Title>Importar planilha</Modal.Title>
            <Modal.Description>
              Lança vários dias de uma vez, no formato do modelo. Antes de gravar, você confere o
              ano e vê a prévia de cada linha.
            </Modal.Description>
          </Modal.Header>
          <Modal.Body className="space-y-4">
            {!leitura ? (
              <>
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  <li>Arquivo .xlsx ou .csv; vale só a primeira aba.</li>
                  <li>
                    A célula <strong>A3</strong> traz o ano, usado nas datas escritas sem ano (ex.:{' '}
                    <code>02/nov</code>).
                  </li>
                  <li>
                    Os dias começam na linha 8, depois da linha com <strong>DATA</strong> na coluna
                    A. Cada utilidade tem três colunas (leitura, consumo em 24 h e evolução):
                    preencha a de entrada — a leitura, ou o consumo quando a loja lança consumo.
                  </li>
                  <li>
                    Vazio ou <code>n/a</code> fica sem dado; sem hora, vale 09:00; data repetida:
                    vale a última linha.
                  </li>
                </ul>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="secondary"
                    className={cn(compacto && 'h-11')}
                    disabled={baixando}
                    onClick={async () => {
                      setBaixando(true)
                      try {
                        await baixarModelo(config, medidores, nomeLoja, mes)
                      } finally {
                        setBaixando(false)
                      }
                    }}
                  >
                    <Download className="h-4 w-4" aria-hidden />
                    {baixando ? 'Gerando…' : 'Baixar o modelo do mês'}
                  </Button>
                  <Button
                    className={cn(compacto && 'h-11')}
                    disabled={lendo}
                    onClick={() => entrada.current?.click()}
                  >
                    <Upload className="h-4 w-4" aria-hidden />
                    {lendo ? 'Lendo…' : 'Escolher arquivo'}
                  </Button>
                  <input
                    ref={entrada}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    aria-label="Planilha para importar"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (f) void escolher(f)
                    }}
                  />
                </div>
                {aviso && (
                  <p
                    role="alert"
                    className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-foreground"
                  >
                    {aviso}
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                  <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate font-medium text-foreground">{arquivo}</p>
                    <p className="tabular-nums text-muted-foreground">
                      {leitura.total} {leitura.total === 1 ? 'linha' : 'linhas'}
                      {leitura.primeira ? ` · ${periodoDaLeitura(leitura)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <CalendarCheck className="h-4 w-4 text-primary" aria-hidden />
                    Confirme o ano das datas
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {leitura.linhasSemAno > 0
                      ? `${leitura.linhasSemAno} ${leitura.linhasSemAno === 1 ? 'linha tem' : 'linhas têm'} a data sem o ano (ex.: 02/nov) e ${leitura.linhasSemAno === 1 ? 'recebe' : 'recebem'} o ano abaixo${leitura.anoA3 ? ` (na célula A3: ${leitura.anoA3})` : ' (a célula A3 não traz um ano)'}. Confira antes de seguir: uma planilha de um ano gravada como outro mistura os meses.`
                      : 'As datas da planilha já trazem o ano. Confira se é o ano certo antes de seguir.'}
                  </p>
                  {leitura.linhasSemAno > 0 && (
                    <Field
                      label="Ano das datas sem ano"
                      required
                      error={anoValido ? undefined : 'Informe um ano entre 2000 e 2100.'}
                      className="max-w-[12rem]"
                    >
                      {(c) => (
                        <Input
                          {...c}
                          value={ano}
                          inputMode="numeric"
                          maxLength={4}
                          className="tabular-nums"
                          onChange={(e) => trocarAno(e.target.value.replace(/\D/g, ''))}
                        />
                      )}
                    </Field>
                  )}
                  <p className="text-sm tabular-nums text-foreground">
                    {leitura.anos.length === 0
                      ? 'Nenhuma data válida encontrada.'
                      : `Ano das datas: ${leitura.anos.join(', ')}`}
                  </p>
                </div>
              </>
            )}
          </Modal.Body>
          {leitura && (
            <Modal.Footer>
              <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="ghost" className={cn(compacto && 'h-11')} onClick={limpar}>
                  Escolher outro arquivo
                </Button>
                <Button
                  className={cn(compacto && 'h-11')}
                  disabled={!anoValido}
                  onClick={abrirPrevia}
                >
                  {anoValido
                    ? `O ano é ${leitura.anos.join(', ') || ano}: ver a prévia`
                    : 'Ver a prévia'}
                </Button>
              </div>
            </Modal.Footer>
          )}
        </Modal.Content>
      </Modal>

      {aba && (
        <ImportPreviewModal
          open={previa}
          onOpenChange={(o) => {
            setPrevia(o)
            if (!o) limpar()
          }}
          abas={[aba]}
          origem={arquivo}
          onConfirm={(porAba) => {
            const linhas = porAba.find((a) => a.id === 'diario')?.linhas ?? []
            const dias = linhas.map((l) => entradaDaLinha(l.valores, config, ativos))
            if (dias.length === 0) {
              toast.error('Nenhuma linha pronta para importar.')
              return
            }
            if (dias.length > MAX_DIAS) {
              toast.error(`Importe no máximo ${MAX_DIAS} dias de uma vez. Divida a planilha.`)
              return
            }
            setPrevia(false)
            void enviar(dias)
          }}
        />
      )}

      <ErroAoGravar
        erro={erro?.erro ?? null}
        titulo={erro?.titulo ?? ''}
        origem="Importação do diário"
        aviso={erro?.aviso}
        onFechar={() => {
          setErro(null)
          ultimoEnvio.current = null
          limpar()
        }}
        onTentarDeNovo={() => {
          const dias = ultimoEnvio.current
          setErro(null)
          if (dias) void enviar(dias)
          else if (leitura) abrirPrevia()
        }}
      />
    </>
  )
}
