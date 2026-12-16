import { useMemo, type ReactNode } from 'react'
import { DataReport, toast, type ColumnDef } from '@gia-cb/ui'
import { exportarAba } from '../exportar'
import { MODULO_ID } from '../helpers'
import { ALTURA_NO_CELULAR } from '../hooks/use-altura-minima'
import { comDica, formatar } from '../titulos'
import { CartaoDaTabela } from './CartaoDaTabela'
import { MolduraDaTabela } from './MolduraDaTabela'
import type { Coluna } from './TabelaPorConta'

// Uma lista sem árvore na tela cheia de um cartão da Visão geral (ex.: as lojas do ranking de
// preço, os itens que mais pesam): o `DataReport` com busca, ordenação, colunas, calculadora e
// o Exportar do módulo (`exportarAba`, o mesmo das tabelas por conta). As colunas são as
// `Coluna<T>` do módulo, com a dica no título (padrão 25) e tudo à esquerda (padrão 21).

const CALCULADORA = {
  kg: 'numero',
  qtd: 'numero',
  pct: 'percentual',
  moeda: 'moeda',
  texto: false,
} as const

interface Props<T> {
  linhas: T[]
  idDe: (l: T) => string
  colunas: Coluna<T>[]
  titulo: string
  subtitulo?: ReactNode
  /** O nome da planilha do Excel. */
  aba: string
  /** A 2ª linha da planilha (plano, período, lojas). */
  contexto: string
  /** O período no nome do arquivo. */
  periodo?: string
  countNoun: string
  busca: string
  preencher: boolean
  carregando?: boolean
}

export function TabelaPlana<T>({
  linhas,
  idDe,
  colunas,
  titulo,
  subtitulo,
  aba,
  contexto,
  periodo,
  countNoun,
  busca,
  preencher,
  carregando = false,
}: Props<T>) {
  const columns = useMemo<ColumnDef<T, unknown>[]>(
    () =>
      colunas.map((c, k) => ({
        id: c.id,
        header: comDica(c.titulo, c.dica),
        accessorFn: (l: T) => c.item(l),
        meta: {
          label: c.nome,
          calculadora: CALCULADORA[c.formato],
          ...(k === 0 ? { mobile: 'primary' as const } : {}),
        },
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums">
            {formatar(c.formato, c.item(row.original))}
          </span>
        ),
      })),
    [colunas]
  )
  return (
    <MolduraDaTabela preencher={preencher}>
      <DataReport<T>
        columns={columns}
        data={linhas}
        loading={carregando}
        title={titulo}
        subtitle={subtitulo}
        getRowId={idDe}
        countNoun={countNoun}
        pageSize={100}
        enableSorting
        globalSearch
        searchPlaceholder={busca}
        // No celular: a 1ª coluna é o nome do cartão e as outras, os valores (conceito §28).
        renderCard={(l, { columnVisible }) => (
          <CartaoDaTabela
            cabecalho={
              <p className="text-sm font-semibold text-foreground">
                {formatar(colunas[0].formato, colunas[0].item(l))}
              </p>
            }
            blocos={[
              {
                id: 'valores',
                campos: colunas
                  .slice(1)
                  .filter((c) => columnVisible(c.id))
                  .map((c) => ({
                    id: c.id,
                    rotulo: c.titulo,
                    valor: formatar(c.formato, c.item(l)),
                  })),
              },
            ]}
          />
        )}
        calculadora
        fillHeight={preencher}
        maxBodyHeight={ALTURA_NO_CELULAR}
        fullscreenToggle={false}
        columnVisibilityToggle
        onExport={async (visiveis) => {
          try {
            await exportarAba<T>({ aba, contexto, periodo, fixas: [], colunas, linhas: visiveis })
          } catch (e) {
            console.error(`[${MODULO_ID}] exportar tabela do cartão:`, e)
            toast.error('Não foi possível gerar o Excel. Tente de novo.')
          }
        }}
      />
    </MolduraDaTabela>
  )
}
