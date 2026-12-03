import { useMemo } from 'react'
import { DataReport, toast } from '@gia-cb/ui'
import { colunasDosCampos, excelDosCampos, type Campo } from '../colunas-do-painel'
import { exportarTabelaDoCartao } from '../exportar'
import type { Consulta } from '../types'

/** A tabela de um cartão em tela cheia: o `DataReport` com o Exportar em Excel. */
export function TabelaDoCartao<T>({
  campos,
  dados,
  nome,
  contexto,
  countNoun,
  busca,
  preencher,
  consulta,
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
}) {
  const colunas = useMemo(() => colunasDosCampos(campos), [campos])
  return (
    <DataReport<T>
      columns={colunas}
      data={dados}
      countNoun={countNoun}
      pageSize={50}
      enableSorting
      globalSearch
      searchPlaceholder={busca}
      calculadora
      fillHeight={preencher}
      fullscreenToggle={false}
      onExport={async (linhas) => {
        try {
          await exportarTabelaDoCartao(nome, contexto, excelDosCampos(campos), linhas, consulta)
        } catch (e) {
          console.error('[plano-preco] exportar tabela do cartão:', e)
          toast.error('Não foi possível gerar o Excel. Tente de novo.')
        }
      }}
    />
  )
}
