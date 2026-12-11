/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react'
import type { RouteObject } from 'react-router-dom'
import { Spinner } from '@gia-cb/ui'

const DashboardPlanoPorcionamentoDesperdicioView = lazy(() =>
  import('./views/DashboardPlanoPorcionamentoDesperdicioView').then((m) => ({
    default: m.DashboardPlanoPorcionamentoDesperdicioView,
  }))
)

function LazyDashboardPlanoPorcionamentoDesperdicioView() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <DashboardPlanoPorcionamentoDesperdicioView />
    </Suspense>
  )
}

export const dashboardPlanoPorcionamentoDesperdicioRoutes: RouteObject[] = [
  {
    path: '/dashboard-plano-porcionamento-desperdicio',
    element: <LazyDashboardPlanoPorcionamentoDesperdicioView />,
  },
]
