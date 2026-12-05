import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  isoDay, money, spendingByCategory,
  useWorkspace, validMonth,
} from './workspace-data'
import './workspace.css'

function Empty({ children }: { children: ReactNode }) {
  return <p className="workspace-empty">{children}</p>
}

export function useReportMonth() {
  const { data } = useWorkspace()
  const [params, setParams] = useSearchParams()
  const requested = params.get('ay')
  const sampleDate = data.sample ? data.transactions.reduce((latest, row) => row.date > latest ? row.date : latest, '') : ''
  const month = validMonth(requested) ? requested : (sampleDate || isoDay()).slice(0, 7)
  function selectMonth(next: string) {
    if (validMonth(next)) setParams({ ay: next })
  }
  return { month, selectMonth }
}

function BudgetBars({ month }: { month: string }) {
  const { data } = useWorkspace()
  const budgets = data.budgets.filter((budget) => budget.month === month)
  const totals = spendingByCategory(data.transactions, month)
  if (!budgets.length) return <Empty>Bu ay için bütçe sınırı eklenmedi.</Empty>

  return (
    <ul className="workspace-budget-bars">
      {budgets.map((budget) => {
        const name = data.categories.find((category) => category.id === budget.categoryId)?.name ?? 'Kategori'
        const spent = totals.get(budget.categoryId) ?? 0
        const percentage = Math.floor(spent * 100 / budget.limit)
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

export function OverviewBudgets({ month }: { month: string }) {
  const [year, number] = month.split('-').map(Number)
  const date = new Date(0)
  date.setFullYear(year, number - 1, 1)
  return (
    <section className="workspace-panel workspace-overview-budgets" aria-labelledby="workspace-overview-budgets-title">
      <header className="workspace-panel__header">
        <div><h2 className="workspace-panel__title" id="workspace-overview-budgets-title">Bütçe doluluğu</h2><span className="overview-period">{budgetMonthName.format(date)}</span></div>
        <Link to={`/butceler?ay=${month}`}>Bütçeleri aç <span aria-hidden="true">↗</span></Link>
      </header>
      <BudgetBars month={month} />
    </section>
  )
}
