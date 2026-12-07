import { useMemo, type ReactNode } from 'react'
import { DataReport, toast } from '@gia-cb/ui'
import { colunasDosCampos, excelDosCampos, type Campo } from '../colunas-do-painel'
import { exportarTabelaDoCartao } from '../exportar'
import type { Consulta } from '../types'

/**
 * A tabela de um cartão em tela cheia: o `DataReport` com o Exportar em Excel (todas as colunas,
 * mesmo as escondidas na tela) e o botão de colunas.
 */
export function TabelaDoCartao<T>({
  campos,
  dados,
  nome,
  contexto,
  countNoun,
  busca,
  preencher,
  consulta,
  acoes,
  carregando = false,
}: {
  campos: Campo<T>[]
  dados: T[]
  /** Nome da planilha e do arquivo. */
  nome: string
  contexto: string
  countNoun: string
  busca: string
  preencher: boolean
  consulta: Consulta
  /** Na barra da tabela, antes do Exportar (ex.: Período | Mês a mês). */
  acoes?: ReactNode
  /** Os dados ainda não chegaram (a tabela mostra o carregamento dela). */
  carregando?: boolean
}) {
  const colunas = useMemo(() => colunasDosCampos(campos), [campos])
  // As colunas `oculta` começam escondidas; o botão de colunas mostra (o Excel leva todas).
  const visibilidade = useMemo(
    () => Object.fromEntries(campos.filter((c) => c.oculta).map((c) => [c.id, false])),
    [campos]
  )
  return (
    <DataReport<T>
      columns={colunas}
      data={dados}
      loading={carregando}
      countNoun={countNoun}
      pageSize={50}
      enableSorting
      globalSearch
      searchPlaceholder={busca}
      calculadora
      fillHeight={preencher}
      fullscreenToggle={false}
      columnVisibilityToggle
      initialColumnVisibility={visibilidade}
      actions={acoes}
      onExport={async (linhas) => {
        try {
          await exportarTabelaDoCartao(nome, contexto, excelDosCampos(campos), linhas, consulta)
        } catch (e) {
          console.error('[dashboard-preco] exportar tabela do cartão:', e)
          toast.error('Não foi possível gerar o Excel. Tente de novo.')
        }
      }}
    />
  )
}
