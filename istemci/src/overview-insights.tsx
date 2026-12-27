import type { Category, LedgerEntry, MonthlyReport } from './workspace-data'

export type EnrichedEntry = LedgerEntry & { category: string; account: string }

interface MonthBucket {
  date: Date
  key: number
  value: string
  income: number
  spending: number
  categories: Map<string, number>
}

const monthName = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })
const monthShort = new Intl.DateTimeFormat('tr-TR', { month: 'short' })
const compactMoney = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', notation: 'compact', maximumFractionDigits: 1 })
const categoryColors: Record<string, string> = {
  Abonelik: '#b84935',
  Market: '#ec943f',
  'Yeme içme': '#d65e55',
  Ofis: '#7d3a43',
  Gelir: '#23806c',
  Diğer: '#a67846',
}

function monthKey(date: Date) {
  return date.getFullYear() * 12 + date.getMonth()
}

function summarizeMonths(rows: EnrichedEntry[], activeKey: number): MonthBucket[] {
  const latest = rows.length ? new Date(rows[0].recordedAt) : new Date()
  const recentKey = monthKey(new Date(Math.max(latest.getTime(), Date.now())))
  const endKey = activeKey >= recentKey - 5 && activeKey <= recentKey ? recentKey : activeKey
  const months: MonthBucket[] = Array.from({ length: 6 }, (_, index) => {
    const key = endKey - 5 + index
    const date = new Date(0)
    date.setFullYear(Math.floor(key / 12), key % 12, 1)
    return {
      date,
      key,
      value: `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      income: 0,
      spending: 0,
      categories: new Map<string, number>(),
    }
  })
  const byKey = new Map(months.map((month) => [month.key, month]))
  for (const row of rows) {
    const [year, monthNumber] = row.date.split('-').map(Number)
    const month = byKey.get(year * 12 + monthNumber - 1)
    if (!month) continue
    if (row.cents >= 0) {
      month.income += row.cents
    } else {
      month.spending -= row.cents
      month.categories.set(row.category, (month.categories.get(row.category) ?? 0) - row.cents)
    }
  }
  return months
}

function tickSize(months: MonthBucket[]) {
  const third = Math.max(300, ...months.flatMap(({ income, spending }) => [income, spending])) / 3
  const magnitude = 10 ** Math.floor(Math.log10(third))
  return Math.ceil(third / magnitude) * magnitude
}

function SpendingBreakdown({ month, money }: { month: MonthBucket; money: Intl.NumberFormat }) {
  let turn = 0
  const entries = Array.from(month.categories)
    .sort((left, right) => right[1] - left[1])
    .map(([category, cents]) => {
      const from = turn
      turn += month.spending > 0 ? cents / month.spending : 0
      const color = categoryColors[category] ?? categoryColors.Diğer
      return { category, cents, color, from, to: Math.min(turn, 1) }
    })
  const stops = entries.map(({ color, from, to }) => `${color} ${from}turn ${to}turn`).join(', ')

  return (
    <section className="movements overview-card overview-breakdown" aria-labelledby="overview-breakdown-title">
      <header className="overview-card__header">
        <h2 id="overview-breakdown-title">Kategoriye göre harcama</h2>
        <span className="overview-period">{monthName.format(month.date)}</span>
      </header>
      <div className="overview-breakdown__body" aria-live="polite">
        <div className="overview-ring">
          <div className="overview-ring__track" aria-hidden="true" style={stops ? { background: `conic-gradient(${stops})` } : undefined} />
          <div className="overview-ring__label"><span>Toplam gider</span><strong>{money.format(month.spending / 100)}</strong></div>
        </div>
        {entries.length ? (
          <ul className="overview-categories">
            {entries.map(({ category, cents, color }) => (
              <li key={category}>
                <span className="overview-dot" style={{ background: color }} aria-hidden="true" />
                <span>{category}</span><strong>{money.format(cents / 100)}</strong>
              </li>
            ))}
          </ul>
        ) : <p className="overview-empty">Bu ay için gider kaydı yok.</p>}
      </div>
    </section>
  )
}

interface OverviewInsightsProps {
  rows: EnrichedEntry[]
  money: Intl.NumberFormat
  month: string
  selectMonth: (next: string) => void
  report?: MonthlyReport
  categories: Category[]
}

export function OverviewInsights({ rows, money, month, selectMonth, report, categories }: OverviewInsightsProps) {
  const [year, number] = month.split('-').map(Number)
  const activeKey = year * 12 + number - 1
  const months = summarizeMonths(rows, activeKey)
  const selected = months.find((item) => item.key === activeKey) ?? months[months.length - 1]
  const active: MonthBucket = report ? {
    ...selected,
    income: report.income,
    spending: report.expense,
    categories: new Map(Object.entries(report.spending).map(([id, cents]) => [categories.find((item) => item.id === id)?.name ?? id, cents])),
  } : selected
  const step = tickSize(months)
  const axis = [step * 3, step * 2, step, 0]

  return (
    <div className="overview-insights">
      <section className="movements overview-card overview-cashflow" aria-labelledby="overview-cashflow-title">
        <header className="overview-card__header">
          <div><h2 id="overview-cashflow-title">Aylık nakit akışı</h2><p>6 aylık gelir ve gider karşılaştırması</p></div>
          <div className="overview-cashflow__controls">
            <label className="workspace-month-input"><span className="overview-month-label">Rapor ayı</span><input type="month" value={month} onChange={(event) => selectMonth(event.target.value)} /></label>
            <div className="overview-legend" aria-hidden="true">
              <span><i className="overview-dot overview-dot--income" />Gelir</span>
              <span><i className="overview-dot overview-dot--expense" />Gider</span>
            </div>
          </div>
        </header>
        <div className="overview-chart">
          <div className="overview-chart__axis" aria-hidden="true">
            {axis.map((tick) => <span key={tick}>{compactMoney.format(tick / 100)}</span>)}
          </div>
          <div className="overview-chart__plot" role="group" aria-label="Harcama dağılımını görmek için ay seç">
            {months.map((item) => (
              <button key={item.key} type="button" className="overview-chart__month" aria-pressed={active.key === item.key}
                aria-label={`${monthName.format(item.date)}, gelir ${money.format(item.income / 100)}, gider ${money.format(item.spending / 100)}`}
                onClick={() => selectMonth(item.value)}>
                <span className="overview-chart__bars" aria-hidden="true">
                  <i style={{ height: `${(item.income / axis[0]) * 100}%` }} />
                  <i style={{ height: `${(item.spending / axis[0]) * 100}%` }} />
                </span>
                <span className="overview-chart__label" aria-hidden="true">{monthShort.format(item.date)}</span>
              </button>
            ))}
          </div>
        </div>
        <dl className="overview-cashflow__totals" aria-live="polite">
          <div><dt>Gelir</dt><dd>{money.format(active.income / 100)}</dd></div>
          <div><dt>Gider</dt><dd>{money.format(active.spending / 100)}</dd></div>
          <div><dt>Net</dt><dd>{money.format((report?.net ?? active.income - active.spending) / 100)}</dd></div>
        </dl>
      </section>
      <SpendingBreakdown month={active} money={money} />
    </div>
  )
}
