import { useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  isoDay, money, type MonthlyReport,
  useWorkspace, validMonth,
} from './workspace-data'
import { errorText } from './api'
import { readMonthlyReport } from './workspace-api'
import './workspace.css'

function Empty({ children }: { children: ReactNode }) {
  return <p className="workspace-empty">{children}</p>
}

export function useReportMonth() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('ay')
  const month = validMonth(requested) ? requested : isoDay().slice(0, 7)
  function selectMonth(next: string) {
    if (validMonth(next)) setParams({ ay: next })
  }
  return { month, selectMonth }
}

export function useMonthlyReport(month: string) {
  const { data } = useWorkspace()
  const [state, setState] = useState<{ month: string; report?: MonthlyReport; error?: string }>()
  useEffect(() => {
    const controller = new AbortController()
    readMonthlyReport(month, controller.signal).then((report) => setState({ month, report })).catch((error) => {
      if (!controller.signal.aborted) setState({ month, error: errorText(error) })
    })
    return () => controller.abort()
  }, [month, data])
  return { report: state?.month === month ? state.report : undefined, reportError: state?.month === month ? state.error : undefined }
}

function BudgetBars({ report }: { report?: MonthlyReport }) {
  const { data } = useWorkspace()
  if (!report) return <Empty>Bütçe raporu yükleniyor…</Empty>
  if (!report.budgets.length) return <Empty>Bu ay için bütçe sınırı eklenmedi.</Empty>

  return (
    <ul className="workspace-budget-bars">
      {report.budgets.map((budget) => {
        const name = data.categories.find((category) => category.id === budget.categoryId)?.name ?? 'Kategori'
        const { spent, percent: percentage } = budget
        const status = percentage >= 100 ? 'danger' : percentage >= 80 ? 'warn' : 'normal'
        const label = percentage > 100 ? 'Limit aşıldı' : percentage === 100 ? 'Limite ulaştı' : percentage >= 80 ? 'Limite yakın' : 'Limit içinde'
        return (
          <li className={`workspace-budget-card workspace-budget-card--${status}`} key={budget.id}>
            <div className="workspace-budget-card__top"><strong>{name}</strong><span className="workspace-budget-card__status">{label}</span></div>
            <div className="workspace-budget-card__figures"><b>%{percentage}</b><span>{money(spent)} / {money(budget.limit)}</span></div>
            <meter className={`workspace-budget-meter workspace-budget-meter--${status}`} min={0} max={budget.limit} value={Math.min(spent, budget.limit)}
              aria-label={`${name} bütçesi, yüzde ${percentage} kullanıldı`} />
          </li>
        )
      })}
    </ul>
  )
}

const budgetMonthName = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })

export function OverviewBudgets({ month, report }: { month: string; report?: MonthlyReport }) {
  const [year, number] = month.split('-').map(Number)
  const date = new Date(0)
  date.setFullYear(year, number - 1, 1)
  return (
    <section className="workspace-panel workspace-overview-budgets" aria-labelledby="workspace-overview-budgets-title">
      <header className="workspace-panel__header">
        <div><h2 className="workspace-panel__title" id="workspace-overview-budgets-title">Bütçe doluluğu</h2><span className="overview-period">{budgetMonthName.format(date)}</span></div>
        <Link to={`/butceler?ay=${month}`}>Bütçeleri aç <span aria-hidden="true">↗</span></Link>
      </header>
      <BudgetBars report={report} />
    </section>
  )
}
