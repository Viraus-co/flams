import { useRef, useState, type CSSProperties, type FormEvent, type RefObject } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { FilterFab } from './transaction-controls'
import { WorkspaceDialog, WorkspaceDialogLink, workspaceDialogBackground, type DialogAction } from './transaction-dialogs'
import { money, parseMoney, spendingByCategory, toInputMoney, useWorkspace, validMonth, type Budget } from './workspace-data'
import { useReportMonth } from './workspace-pages'
import './budgets-workspace.css'

const artFiles = import.meta.glob<string>('./budget-objects/*.webp', { eager: true, import: 'default', query: '?url' })

function budgetArt(categoryId: string) {
  return artFiles[`./budget-objects/${categoryId}.webp`] ?? artFiles['./budget-objects/default.webp']
}

function BudgetObject({ categoryId, className }: { categoryId: string; className?: string }) {
  const src = budgetArt(categoryId)
  return src ? <img className={className} src={src} alt="" width={480} height={480} /> : null
}

const monthFormat = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })
const statuses = {
  normal: 'Limit içinde',
  near: 'Limite yakın',
  reached: 'Limite ulaştı',
  exceeded: 'Limit aşıldı',
} as const
type BudgetStatus = keyof typeof statuses
const statusesList = Object.keys(statuses) as BudgetStatus[]
const perPage = 5

function monthName(value: string) {
  const [year, month] = value.split('-').map(Number)
  const date = new Date(0)
  date.setFullYear(year, month - 1, 1)
  return monthFormat.format(date)
}

function selectionUrl(month: string, id?: string) {
  const query = new URLSearchParams({ ay: month })
  if (id) query.set('butce', id)
  return `/butceler?${query}`
}

function budgetPath(month: string, id: string, remove = false) {
  return `/butceler/${encodeURIComponent(id)}${remove ? '/sil' : ''}?ay=${month}`
}

function budgetStatus(spent: number, limit: number): BudgetStatus {
  if (spent > limit) return 'exceeded'
  if (spent === limit) return 'reached'
  return spent * 5 >= limit * 4 ? 'near' : 'normal'
}

function usedPercent(spent: number, limit: number) {
  return Math.floor(spent * 100 / limit)
}

function BudgetFab({ month, first = false }: { month: string; first?: boolean }) {
  return <WorkspaceDialogLink className="transaction-create-fab" to={`/butceler/yeni?ay=${month}`}>
    <span aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></span>
    {first ? 'İlk bütçeyi ekle' : 'Yeni bütçe'}
  </WorkspaceDialogLink>
}

function BudgetFilter({ month, status, onApply }: { month: string; status: string; onApply: (month: string, status: string) => void }) {
  const [draftMonth, setDraftMonth] = useState(month)
  const [draftStatus, setDraftStatus] = useState(status)
  return <FilterFab title="Bütçe filtreleri" activeCount={status ? 1 : 0} onOpen={() => { setDraftMonth(month); setDraftStatus(status) }}>
    {(close, header) => <form onSubmit={(event) => {
      event.preventDefault()
      if (validMonth(draftMonth)) {
        onApply(draftMonth, draftStatus)
        close()
      }
    }}>
      {header}
      <div className="transaction-filter-body budget-filters">
        <label className="workspace-month-input">Ay<input type="month" min="0001-01" max="9999-12" value={draftMonth} onChange={(event) => setDraftMonth(event.target.value)} required /></label>
        <div className="account-filter-options" role="group" aria-label="Bütçe durumu">
          <button type="button" aria-pressed={!draftStatus} onClick={() => setDraftStatus('')}>Tüm durumlar</button>
          {statusesList.map((item) => <button key={item} type="button" aria-pressed={draftStatus === item} onClick={() => setDraftStatus(item)}>{statuses[item]}</button>)}
        </div>
      </div>
      <footer><button type="button" className="transaction-filter-clear" onClick={() => { setDraftMonth(month); setDraftStatus('') }}>Temizle</button><button className="account-primary" disabled={!validMonth(draftMonth)}>Uygula</button></footer>
    </form>}
  </FilterFab>
}

type BudgetSummary = Budget & { name: string; spent: number; status: BudgetStatus }

function BudgetDetail({ budget, title, returnToList }: { budget: BudgetSummary; title: RefObject<HTMLHeadingElement | null>; returnToList: () => void }) {
  const { limit, spent, status } = budget
  const percent = usedPercent(spent, limit)
  const [year, month] = budget.month.split('-').map(Number)
  const end = new Date(0)
  end.setFullYear(year, month, 0)
  const movementQuery = new URLSearchParams({
    kategori: budget.categoryId, tur: 'expense',
    baslangic: `${budget.month}-01`, bitis: `${budget.month}-${end.getDate()}`,
  })
  const progress = { '--budget-percent': `${Math.min(100, (spent / limit) * 100)}%` } as CSSProperties
  return <section className="movements transaction-detail budget-detail" id="budget-detail" aria-labelledby="budget-detail-title">
    <header className="transaction-detail__header"><h2 id="budget-detail-title" ref={title} tabIndex={-1}>Bütçe ayrıntısı</h2><button type="button" className="transaction-detail__back" onClick={returnToList}>Listeye dön</button></header>
    <div className={`account-detail__paper budget-detail__paper budget-status--${status}`} aria-live="polite">
      <div className="account-detail__hero budget-detail__hero">
        <div>
          <span className="budget-status-label">{statuses[status]}</span>
          <h3>{budget.name}</h3>
          <p>{monthName(budget.month)}</p>
          <strong>{money(spent)}</strong>
          <span className="budget-detail__limit"> / {money(limit)}</span>
        </div>
        <BudgetObject categoryId={budget.categoryId} className="budget-detail__object" />
      </div>
      <div className="budget-detail__metrics">
        <div className="budget-gauge" role="img" aria-label={`Bütçe kullanımı, yüzde ${percent}`} style={progress}><div><b>%{percent}</b><span>Kullanılan</span></div></div>
        <dl className="account-detail__facts">
          <div><dt>Aylık limit</dt><dd>{money(limit)}</dd></div>
          <div><dt>Harcanan</dt><dd>{money(spent)}</dd></div>
          <div><dt>{spent > limit ? 'Aşan tutar' : 'Kalan tutar'}</dt><dd>{money(Math.abs(limit - spent))}</dd></div>
        </dl>
      </div>
    </div>
    <div className="account-detail__actions workspace-actions">
      <Link to={`/islemler?${movementQuery}`}>Bütçe işlemleri <span aria-hidden="true">↗</span></Link>
      <div className="workspace-actions"><WorkspaceDialogLink to={budgetPath(budget.month, budget.id)}>Düzenle</WorkspaceDialogLink><WorkspaceDialogLink className="workspace-danger" to={budgetPath(budget.month, budget.id, true)}>Sil</WorkspaceDialogLink></div>
    </div>
  </section>
}

export function BudgetsPage() {
  const { data } = useWorkspace()
  const { month: reportMonth } = useReportMonth()
  const [params, setParams] = useSearchParams()
  const selected = params.get('butce')
  const explicitMonth = params.get('ay')
  const month = validMonth(explicitMonth) ? explicitMonth : data.budgets.find((item) => item.id === selected)?.month ?? reportMonth
  const query = params.get('q') ?? ''
  const requestedStatus = params.get('durum')
  const status = statusesList.includes(requestedStatus as BudgetStatus) ? requestedStatus as BudgetStatus : ''
  const search = query.trim().toLocaleLowerCase('tr-TR')
  const totals = spendingByCategory(data.transactions, month)
  const budgets = data.budgets.filter((item) => item.month === month)
  const matching = budgets.map((item): BudgetSummary => {
    const name = data.categories.find((category) => category.id === item.categoryId)?.name ?? 'Kategori'
    const spent = totals.get(item.categoryId) ?? 0
    return { ...item, name, spent, status: budgetStatus(spent, item.limit) }
  }).filter((item) => (!status || item.status === status) && item.name.toLocaleLowerCase('tr-TR').includes(search))
  const count = Math.max(1, Math.ceil(matching.length / perPage))
  const selectedPage = Math.floor(matching.findIndex((item) => item.id === selected) / perPage) + 1
  const page = Math.min(count, Math.max(1, Math.trunc(Number(params.get('sayfa'))) || selectedPage || 1))
  const shown = matching.slice((page - 1) * perPage, page * perPage)
  const active = shown.find((item) => item.id === selected) ?? shown[0]
  const list = useRef<HTMLElement>(null)
  const detailTitle = useRef<HTMLHeadingElement>(null)

  function change(values: Record<string, string>, keepPage = false) {
    const next = new URLSearchParams(params)
    if (!keepPage) {
      next.delete('sayfa')
      next.delete('butce')
    }
    next.set('ay', month)
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setParams(next, { replace: true })
  }

  function select(id: string) {
    change({ butce: id }, true)
    if (window.matchMedia('(max-width: 840px)').matches) {
      detailTitle.current?.focus({ preventScroll: true })
      detailTitle.current?.scrollIntoView({ block: 'start' })
    }
  }

  return <div className={`transaction-workspace budget-workspace${active ? '' : ' transaction-workspace--empty'}`}>
    <section className="movements transaction-list budget-list" aria-labelledby="budget-list-title" ref={list}>
      <header className="transaction-list__header"><div><h2 id="budget-list-title">Bütçelerim</h2><span className="budget-month-label">{monthName(month)}</span></div>{budgets.length > 0 && <BudgetFab month={month} />}</header>
      <div className="transaction-toolbar account-toolbar">
        <label className="transaction-search">
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M16.5 16.5 21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z" /></svg>
          <input type="search" aria-label="Bütçe ara" placeholder="Bütçe ara" value={query} onChange={(event) => change({ q: event.target.value })} />
        </label>
        <BudgetFilter month={month} status={status} onApply={(nextMonth, nextStatus) => change({ ay: nextMonth, durum: nextStatus })} />
      </div>
      {active ? <div className="transaction-paper budget-paper"><ul className="transaction-rows budget-rows">
        {shown.map((item) => {
          const progress = Math.min(100, (item.spent / item.limit) * 100)
          return <li key={item.id}><button type="button" className={`transaction-row budget-row budget-status--${item.status}`} aria-pressed={active.id === item.id} aria-controls="budget-detail" onClick={() => select(item.id)}>
            <span className="budget-row__icon"><BudgetObject categoryId={item.categoryId} /></span>
            <span className="transaction-row__copy"><strong>{item.name}</strong><small>{statuses[item.status]}</small><span className="budget-row__bar" aria-hidden="true" style={{ '--budget-percent': `${progress}%` } as CSSProperties} /></span>
            <span className="transaction-row__amount budget-row__amount"><strong>%{usedPercent(item.spent, item.limit)}</strong><small>{money(item.limit)}</small></span>
          </button></li>
        })}
      </ul></div> : <div className="transaction-empty-state budget-empty">
        <BudgetObject categoryId="" />
        <h3>{budgets.length ? 'Eşleşen bütçe bulunamadı' : 'Bu ay için bütçe yok'}</h3>
        {budgets.length ? <button type="button" className="workspace-secondary" onClick={() => change({ q: '', durum: '' })}>Arama ve filtreyi temizle</button> : <BudgetFab month={month} first />}
      </div>}
      {count > 1 && <nav className="transaction-pages" aria-label="Bütçe sayfaları">
        <button type="button" disabled={page === 1} onClick={() => change({ sayfa: String(page - 1), butce: '' }, true)}>Önceki</button>
        <span aria-live="polite">{page} / {count}</span>
        <button type="button" disabled={page === count} onClick={() => change({ sayfa: String(page + 1), butce: '' }, true)}>Sonraki</button>
      </nav>}
    </section>
    {active && <BudgetDetail budget={active} title={detailTitle} returnToList={() => list.current?.querySelector<HTMLElement>('.budget-row[aria-pressed="true"]')?.focus()} />}
  </div>
}

function BudgetEditor({ budget, month: initialMonth, categoryId, selectCategory, close, save }: {
  budget?: Budget; month: string; categoryId: string; selectCategory: (id: string) => void; close: () => void; save: (record: Omit<Budget, 'id'>) => Promise<void>
}) {
  const { data } = useWorkspace()
  const [month, setMonth] = useState(budget?.month ?? initialMonth)
  const [amount, setAmount] = useState(budget ? toInputMoney(budget.limit) : '')
  const [error, setError] = useState('')
  const committed = useRef(false)
  const categories = data.categories.filter((item) => item.kind === 'expense')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (committed.current) return
    const limit = parseMoney(amount)
    if (!limit || !validMonth(month) || !categories.some((item) => item.id === categoryId)) {
      setError('Ayı, gider kategorisini ve limiti kontrol et.')
      return
    }
    if (data.budgets.some((item) => item.id !== budget?.id && item.categoryId === categoryId && item.month === month)) {
      setError('Bu ay ve kategori için zaten bir bütçe var.')
      return
    }
    committed.current = true
    try {
      await save({ categoryId, month, limit })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Bütçe kaydedilemedi.')
    } finally {
      committed.current = false
    }
  }

  return <>
    {!categories.length && <p className="entry-dialog__notice"><Link to="/kategoriler">Bütçe eklemek için gider kategorisi oluştur.</Link></p>}
    <form className="workspace-form entry-editor budget-editor" onSubmit={submit}>
      <label>Gider kategorisi<select value={categoryId} onChange={(event) => selectCategory(event.target.value)} required><option value="">Kategori seç</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Ay<input type="month" min="0001-01" max="9999-12" value={month} onChange={(event) => setMonth(event.target.value)} required /></label>
      <label>Aylık limit (₺)<input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="1000,00" required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="entry-dialog__actions"><button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button><button className="account-primary" disabled={!categories.length}>{budget ? 'Değişiklikleri kaydet' : 'Bütçeyi oluştur'}</button></footer>
    </form>
  </>
}

export function BudgetDialogRoute({ action }: { action: DialogAction }) {
  const { data, save: saveRecord, remove: removeRecord } = useWorkspace()
  const [removeError, setRemoveError] = useState('')
  const { month } = useReportMonth()
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const background = workspaceDialogBackground(location)
  const dismissed = useRef(false)
  const budget = data.budgets.find((item) => item.id === id)
  const [selection, setSelection] = useState<{ routeId: string | undefined; value: string }>()
  const categoryId = selection && selection.routeId === id ? selection.value : budget?.categoryId ?? ''
  const category = data.categories.find((item) => item.id === budget?.categoryId)?.name ?? 'Kategori'
  const missing = action !== 'create' && !budget
  const titles = { create: 'Yeni bütçe', edit: 'Bütçeyi düzenle', remove: 'Bütçeyi sil' }
  const descriptions = {
    create: 'Bir gider kategorisi için aylık harcama limiti belirle.',
    edit: 'Kategori, ay veya harcama limitini güncelle.',
    remove: 'Seçilen ayın bütçe limiti kaldırılacak. Bu bütçeyle takip edilen harcamalar işlem geçmişinde kalır.',
  }
  function close() {
    if (dismissed.current) return
    dismissed.current = true
    if (background && location.state?.background === background) navigate(-1)
    else navigate(selectionUrl(budget?.month ?? month, budget?.id), { replace: true })
  }
  async function save(record: Omit<Budget, 'id'>) {
    const result = await saveRecord<Budget>('butceler', record, budget?.id)
    navigate(selectionUrl(result.month, result.id), { replace: true })
  }
  async function remove() {
    if (!budget || dismissed.current) return
    dismissed.current = true
    try {
      await removeRecord('butceler', budget.id)
    } catch (failure) {
      dismissed.current = false
      setRemoveError(failure instanceof Error ? failure.message : 'Bütçe silinemedi.')
      return
    }
    const next = new URLSearchParams(background?.search)
    next.set('ay', budget.month)
    if (next.get('butce') === budget.id) next.delete('butce')
    navigate({ pathname: '/butceler', search: next.toString() }, { replace: true })
  }

  return <WorkspaceDialog action={action} title={missing ? 'Bütçe bulunamadı' : titles[action]}
    description={missing ? 'Bütçe listesine dönerek başka bir kayıt seçebilirsin.' : descriptions[action]}
    close={close} artUrl={budgetArt(categoryId)} artStyle="object">
    {missing ? <footer className="entry-dialog__actions"><button type="button" className="account-primary" onClick={close}>Bütçelere dön</button></footer>
      : action === 'remove' && budget ? <>
        {removeError && <p className="form-error" role="alert">{removeError}</p>}
        <div className="entry-delete-summary"><strong>{category}</strong><b>{money(budget.limit)}</b><small>{monthName(budget.month)}</small></div>
        <footer className="entry-dialog__actions"><button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button><button type="button" className="entry-dialog__danger" onClick={remove}>Bütçeyi sil</button></footer>
      </> : <BudgetEditor key={budget?.id ?? 'new'} budget={budget} month={month} categoryId={categoryId}
        selectCategory={(value) => setSelection({ routeId: id, value })} close={close} save={save} />}
  </WorkspaceDialog>
}
