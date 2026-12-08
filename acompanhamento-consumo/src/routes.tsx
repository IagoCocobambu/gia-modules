/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react'
import type { RouteObject } from 'react-router-dom'
import { Spinner } from '@gia-cb/ui'

const AcompanhamentoConsumoView = lazy(() =>
  import('./views/AcompanhamentoConsumoView').then((m) => ({
    default: m.AcompanhamentoConsumoView,
  }))
)

function LazyAcompanhamentoConsumoView() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <AcompanhamentoConsumoView />
    </Suspense>
  )
}

export const acompanhamentoConsumoRoutes: RouteObject[] = [
  { path: '/acompanhamento-consumo', element: <LazyAcompanhamentoConsumoView /> },
]
