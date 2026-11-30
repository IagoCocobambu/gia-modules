/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react'
import type { RouteObject } from 'react-router-dom'
import { Spinner } from '@gia-cb/ui'

const PlanoPrecoView = lazy(() =>
  import('./views/PlanoPrecoView').then((m) => ({ default: m.PlanoPrecoView })),
)

function LazyPlanoPrecoView() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <PlanoPrecoView />
    </Suspense>
  )
}

export const planoPrecoRoutes: RouteObject[] = [
  { path: '/plano-preco', element: <LazyPlanoPrecoView /> },
]
