import { useCallback, useLayoutEffect, useState } from 'react'
import { Gauge, Lock } from 'lucide-react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import {
  EmptyState,
  GridTabsBar,
  mesAtual,
  Spinner,
  toast,
  TourReplayButton,
  WidthFrame,
} from '@gia-cb/ui'
import { useTourReplayTrigger } from '@gia-cb/sdk/modules'
import { useCanAccess, useCanAccessState } from '@gia-cb/sdk/permissions'
import { useLojas } from '../api/acompanhamento-consumo'
import { AbaAnaliseAgua } from '../components/AbaAnaliseAgua'
import { AbaAuditoria } from '../components/AbaAuditoria'
import { AbaDiario } from '../components/AbaDiario'
import { AbaPainel } from '../components/AbaPainel'
import { AbaValores } from '../components/AbaValores'
import { ConfiguracoesDialog } from '../components/ConfiguracoesDialog'
import { FiltrosBar, type FiltrosValor } from '../components/FiltrosBar'
import { MensagemErro } from '../components/MensagemErro'
import { ABAS, MAX_MESES, mesAtualSP, mesesDoPeriodo, MODULE_ID, somarMeses } from '../helpers'
import type { AbaId, Consulta, Escala, Medida, PropsAba } from '../types'

/** Abaixo desta largura (px) da área do módulo, a tela usa o layout de celular. */
const LARGURA_COMPACTA = 768
/** Abaixo desta largura (px), a barra de filtros fica sem o subtítulo (padrão 19). */
const LARGURA_ESTREITA = 900
/**
 * Abaixo desta largura (px), depois da pesquisa, a linha enxuta (padrão 8) não cabe. Com as
 * chaves Por R$ 1.000 | Consumo e Mês | Dia no cabeçalho (10/12/2026), a linha precisa de
 * ~1.200 px com mouse e ~1.320 px no toque (Configurações com rótulo, padrão 2); abaixo disso
 * fica a barra completa, em duas linhas.
 */
const LARGURA_ENXUTA = 1200
const LARGURA_ENXUTA_TOQUE = 1320
/** Abaixo desta largura (px), o título da barra completa fica em cima dos campos. */
const LARGURA_EMPILHADA = 1400

/** `true` quando a ÁREA do módulo é menor que `limite` (mede o elemento, não a janela). */
function useMenorQue(el: HTMLElement | null, limite: number): boolean {
  const [menor, setMenor] = useState(false)
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const medir = (largura: number) => setMenor(largura > 0 && largura < limite)
    medir(el.getBoundingClientRect().width)
    const ro = new ResizeObserver((entries) => medir(entries[0]?.contentRect.width ?? 0))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el, limite])
  return menor
}

const COMPONENTE_DA_ABA: Record<AbaId, (props: PropsAba) => React.JSX.Element> = {
  painel: AbaPainel,
  diario: AbaDiario,
  valores: AbaValores,
  agua: AbaAnaliseAgua,
  auditoria: AbaAuditoria,
}

function periodoPadrao() {
  // `mesAtual` do SDK é o do navegador; o limite do módulo é o mês atual em Brasília.
  const ate = mesAtualSP() || mesAtual()
  return { de: somarMeses(ate, -(MAX_MESES - 1)), ate }
}

export function AcompanhamentoConsumoView() {
  // Sem `allowed` antes das permissões chegarem (api-reference §1.2).
  const { allowed: podeVer, loading: carregandoAcesso } = useCanAccessState(
    'acompanhamento-consumo.ler'
  )
  const podeConfigurar = useCanAccess('acompanhamento-consumo.configurar')
  const replayTour = useTourReplayTrigger(MODULE_ID)
  const qc = useQueryClient()

  const lojas = useLojas()
  const [filtros, setFiltros] = useState<FiltrosValor>(() => ({
    empresaId: null,
    periodo: periodoPadrao(),
  }))
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [aba, setAba] = useState<AbaId>('painel')
  // Por R$ 1.000 ou Consumo, no cabeçalho: vale para o módulo inteiro (pedido da diretoria,
  // 10/12/2026). Só muda a apresentação; não pesquisa de novo.
  const [medida, setMedida] = useState<Medida>('consumo')
  const [escala, setEscala] = useState<Escala>('mensal')
  // A linha enxuta (padrão 8) com as duas chaves: no toque, o Configurações leva o rótulo
  // (padrão 2, `[@media(hover:none)]:inline`) e a linha precisa de mais largura. Mesma
  // consulta do CSS que mostra o rótulo.
  const [comRotulo] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches
  )
  const [totais, setTotais] = useState<Partial<Record<AbaId, number>>>({})
  const [configAberta, setConfigAberta] = useState(false)

  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const compacto = useMenorQue(area, LARGURA_COMPACTA)
  const estreito = useMenorQue(area, LARGURA_ESTREITA)
  const empilhado = useMenorQue(area, LARGURA_EMPILHADA)
  const semLinhaEnxuta = useMenorQue(area, comRotulo ? LARGURA_ENXUTA_TOQUE : LARGURA_ENXUTA)

  const consultando = useIsFetching({ queryKey: [MODULE_ID] }) > 0
  const mesmaPesquisa =
    consulta !== null &&
    consulta.empresaId === filtros.empresaId &&
    consulta.de === filtros.periodo.de &&
    consulta.ate === filtros.periodo.ate

  const pesquisar = (): boolean => {
    const loja = lojas.escopo.find((l) => l.empresaId === filtros.empresaId)
    if (!loja) {
      toast.error('Escolha a loja.')
      return false
    }
    const { de, ate } = filtros.periodo
    if (ate > mesAtualSP()) {
      toast.error('O período não pode passar do mês atual.')
      return false
    }
    if (mesesDoPeriodo(de, ate).length > MAX_MESES) {
      toast.error(`Escolha no máximo ${MAX_MESES} meses.`)
      return false
    }
    if (mesmaPesquisa) {
      // Atualizar: busca de novo o que está na tela.
      void qc.invalidateQueries({ queryKey: [MODULE_ID] })
      return true
    }
    setConsulta({
      empresaId: filtros.empresaId as number,
      ref: loja.ref,
      nomeLoja: loja.nome,
      de,
      ate,
    })
    setTotais({})
    return true
  }

  const aoMudarTotal = useCallback(
    (id: AbaId) => (n: number) => setTotais((t) => (t[id] === n ? t : { ...t, [id]: n })),
    []
  )

  if (carregandoAcesso) {
    return (
      <WidthFrame className="flex h-64 items-center justify-center">
        <Spinner />
      </WidthFrame>
    )
  }
  if (!podeVer) {
    return (
      <WidthFrame className="h-[calc(100vh-6.5rem)] md:h-[calc(100vh-7.5rem)]">
        <EmptyState
          icon={Lock}
          title="Sem acesso"
          description="Você não tem a permissão para consultar o Acompanhamento de Consumo."
        />
      </WidthFrame>
    )
  }

  const Aba = COMPONENTE_DA_ABA[aba]
  let conteudo
  if (lojas.error) {
    conteudo = (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={lojas.error}
          origem="Lista de lojas"
          onTentarDeNovo={() => void qc.invalidateQueries({ queryKey: [MODULE_ID, 'lojas'] })}
        />
      </div>
    )
  } else if (consulta === null) {
    conteudo = (
      <EmptyState
        icon={Gauge}
        title="Escolha a loja e o período"
        description="Depois clique em Pesquisar para ver o painel, o diário, as contas e a auditoria da loja."
      />
    )
  } else {
    conteudo = (
      <>
        <div className="flex min-h-0 flex-1 flex-col gap-3" data-tour="acompanhamento-consumo-aba">
          <Aba
            key={aba}
            consulta={consulta}
            medida={medida}
            escala={escala}
            compacto={compacto}
            onTotalRegistros={aoMudarTotal(aba)}
          />
        </div>
        {/* Abas EMBAIXO do conteúdo (padrão 7), como o SDK entrega. */}
        <div className="shrink-0" data-tour="acompanhamento-consumo-abas">
          <GridTabsBar
            tabs={ABAS.map((a) => ({ id: a.id, label: a.label, disabled: a.emBreve }))}
            activeId={aba}
            onChange={(id) => {
              if (!ABAS.find((a) => a.id === id)?.emBreve) setAba(id as AbaId)
            }}
            totalRegistros={totais[aba] ?? 0}
            itensAlterados={0}
          />
        </div>
      </>
    )
  }

  return (
    <WidthFrame
      // O canto entre as duas barras: a `custom-scrollbar` do SDK não o pinta e, no tema escuro,
      // fica um quadrado branco no canto do `DataReport` (dashboard-preco Q-03).
      // Apagar a classe quando o SDK pintar o canto.
      className="flex h-[calc(100vh-6.5rem)] flex-col gap-3 md:h-[calc(100vh-7.5rem)] [&_*::-webkit-scrollbar-corner]:bg-transparent"
    >
      <FiltrosBar
        value={filtros}
        onValueChange={setFiltros}
        lojas={lojas.escopo}
        lojasLoading={lojas.isLoading}
        consultando={consultando}
        onPesquisar={pesquisar}
        mesmaPesquisa={mesmaPesquisa}
        onConfiguracoes={podeConfigurar ? () => setConfigAberta(true) : undefined}
        medida={medida}
        onMedida={setMedida}
        escala={escala}
        onEscala={setEscala}
        compacto={compacto}
        estreito={estreito}
        empilhado={empilhado}
        enxuto={consulta !== null && !semLinhaEnxuta}
        tituloExtra={<TourReplayButton onClick={replayTour} />}
      />
      <div
        ref={setArea}
        className="flex min-h-0 flex-1 flex-col gap-3"
        data-tour="acompanhamento-consumo-conteudo"
      >
        {conteudo}
      </div>
      {podeConfigurar && filtros.empresaId !== null && (
        <ConfiguracoesDialog
          empresaId={filtros.empresaId}
          nomeLoja={
            lojas.escopo.find((l) => l.empresaId === filtros.empresaId)?.nome ??
            String(filtros.empresaId)
          }
          open={configAberta}
          onOpenChange={setConfigAberta}
        />
      )}
    </WidthFrame>
  )
}
