import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { isoDay, type Account, type Category } from './workspace-data'
import './transaction-controls.css'

export type AdvancedFilters = { from: string; to: string; account: string; category: string }

const emptyFilters: AdvancedFilters = { from: '', to: '', account: '', category: '' }
const longDay = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' })
const longMonth = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })
const weekdays = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa']

const iconPaths = {
  filter: 'M4 7h16M4 17h16M9 4v6m6 4v6',
  calendar: 'M4 7h16M8 3v4m8-4v4M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z',
  close: 'm6 6 12 12M6 18 18 6',
  previous: 'm15 6-6 6 6 6',
  next: 'm9 6 6 6-6 6',
}

function ControlIcon({ name, size = 18 }: { name: keyof typeof iconPaths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>
}

function localDate(year: number, month: number, day: number) {
  const date = new Date(0)
  date.setFullYear(year, month, day)
  date.setHours(12, 0, 0, 0)
  return date
}

function parseDay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const date = localDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return isoDay(date) === value ? date : null
}

function addDays(date: Date, amount: number) {
  return localDate(date.getFullYear(), date.getMonth(), date.getDate() + amount)
}

function addMonths(date: Date, amount: number) {
  const month = date.getMonth() + amount
  const lastDay = localDate(date.getFullYear(), month + 1, 0).getDate()
  return localDate(date.getFullYear(), month, Math.min(date.getDate(), lastDay))
}

function DateButton({ id, calendarId, label, value, open, toggle }: {
  id: string; calendarId: string; label: string; value: string; open: boolean; toggle: () => void
}) {
  const date = parseDay(value)
  return (
    <div className="flams-date-field">
      <label htmlFor={id}>{label}</label>
      <button type="button" id={id} className="flams-date-trigger" aria-expanded={open} aria-controls={calendarId} aria-describedby={`${id}-value`} onClick={toggle}>
        <ControlIcon name="calendar" size={17} />
        <span id={`${id}-value`}>{date ? longDay.format(date) : 'Tarih seç'}</span>
      </button>
    </div>
  )
}

function DateCalendar({ id, label, value, anchor, onChoose, close }: {
  id: string; label: string; value: string; anchor?: string; onChoose: (date: string) => void; close: () => void
}) {
  const [cursor, setCursor] = useState(() => parseDay(value) ?? parseDay(anchor ?? '') ?? new Date())
  const selectedButton = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(true)
  const month = cursor.getMonth()
  const first = localDate(cursor.getFullYear(), month, 1)
  const offset = (first.getDay() + 6) % 7
  const last = localDate(cursor.getFullYear(), month + 1, 0).getDate()
  const today = isoDay()

  useEffect(() => {
    if (moveFocus.current) {
      selectedButton.current?.focus({ preventScroll: true })
      moveFocus.current = false
    }
  }, [cursor])

  function onDayKey(event: KeyboardEvent<HTMLButtonElement>, date: Date) {
    let next
    switch (event.key) {
      case 'ArrowLeft': next = addDays(date, -1); break
      case 'ArrowRight': next = addDays(date, 1); break
      case 'ArrowUp': next = addDays(date, -7); break
      case 'ArrowDown': next = addDays(date, 7); break
      case 'Home': next = addDays(date, -((date.getDay() + 6) % 7)); break
      case 'End': next = addDays(date, 6 - ((date.getDay() + 6) % 7)); break
      case 'PageUp': next = addMonths(date, -1); break
      case 'PageDown': next = addMonths(date, 1); break
      default: return
    }
    event.preventDefault()
    moveFocus.current = true
    setCursor(next)
  }

  return (
    <div className="flams-calendar" id={id} role="group" aria-label={`${label} takvimi`} onKeyDown={(event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        close()
      }
    }}>
      <div className="flams-calendar__heading">
        <button type="button" aria-label="Önceki ay" onClick={() => setCursor(addMonths(cursor, -1))}><ControlIcon name="previous" size={17} /></button>
        <strong aria-live="polite">{longMonth.format(cursor)}</strong>
        <button type="button" aria-label="Sonraki ay" onClick={() => setCursor(addMonths(cursor, 1))}><ControlIcon name="next" size={17} /></button>
      </div>
      <div className="flams-calendar__days">
        {weekdays.map((day) => <span className="flams-calendar__weekday" key={day} aria-hidden="true">{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
        {Array.from({ length: last }, (_, index) => {
          const day = index + 1
          const date = localDate(cursor.getFullYear(), month, day)
          const key = isoDay(date)
          const isCursor = day === cursor.getDate()
          return <button type="button" key={key} ref={isCursor ? selectedButton : null} tabIndex={isCursor ? 0 : -1}
            aria-label={longDay.format(date)} aria-pressed={value === key} aria-current={today === key ? 'date' : undefined}
            onKeyDown={(event) => onDayKey(event, date)} onClick={() => onChoose(key)}>{day}</button>
        })}
      </div>
      <div className="flams-calendar__actions">
        <button type="button" onClick={() => onChoose(today)}>Bugün</button>
        <button type="button" disabled={!value} onClick={() => onChoose('')}>Tarihi temizle</button>
      </div>
    </div>
  )
}

export function TransactionDateField({ label, value, onChange }: { label: string; value: string; onChange: (date: string) => void }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => { document.removeEventListener('pointerdown', outside) }
  }, [open])
  function close() {
    setOpen(false)
    document.getElementById(id)?.focus({ preventScroll: true })
  }

  return <div className="flams-standalone-date" ref={root}>
    <DateButton id={id} calendarId={`${id}-calendar`} label={label} value={value} open={open} toggle={() => setOpen(!open)} />
    {open && <DateCalendar id={`${id}-calendar`} label={label} value={value} close={close} onChoose={(next) => { onChange(next); close() }} />}
  </div>
}

export function FilterFab({ activeCount, title, onOpen, onClose, handleEscape, children }: {
  activeCount: number
  title: string
  onOpen: () => void
  onClose?: () => void
  handleEscape?: () => boolean
  children: (close: () => void, header: ReactNode) => ReactNode
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState<{ above: boolean; height: number }>()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  function close(restoreFocus = true) {
    setOpen(false)
    onClose?.()
    if (restoreFocus) trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false)
        onClose?.()
      }
    }
    document.addEventListener('pointerdown', outside)
    return () => { document.removeEventListener('pointerdown', outside) }
  }, [open, onClose])

  useLayoutEffect(() => {
    if (!open) return
    const viewport = window.visualViewport
    function place() {
      const button = trigger.current?.getBoundingClientRect()
      if (!button) return
      const top = viewport?.offsetTop ?? 0
      const below = top + (viewport?.height ?? window.innerHeight) - button.bottom - 18
      const above = button.top - top - 18
      const flip = below < 270 && above > below
      setPlacement({ above: flip, height: Math.floor(Math.min(540, Math.max(130, flip ? above : below))) })
    }

    place()
    window.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    viewport?.addEventListener('resize', place)
    viewport?.addEventListener('scroll', place, { passive: true })
    return () => {
      window.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
      viewport?.removeEventListener('resize', place)
      viewport?.removeEventListener('scroll', place)
    }
  }, [open])

  const header = (
    <header>
      <h3 id={`${id}-title`}>{title}</h3>
      <button type="button" className="transaction-filter-close" aria-label="Filtreleri kapat" onClick={() => close()}><ControlIcon name="close" size={16} /></button>
    </header>
  )

  return (
    <div className="transaction-filter-control" ref={root} onKeyDown={(event) => {
      if (event.key === 'Escape' && open) {
        event.preventDefault()
        event.stopPropagation()
        if (!handleEscape?.()) close()
      }
    }}>
      <button type="button" className="transaction-filter-fab" aria-expanded={open} aria-controls={id} ref={trigger}
        aria-label={activeCount ? `Filtrele, ${activeCount} etkin filtre` : 'Filtrele'} onClick={() => {
          if (open) close()
          else { onOpen(); setOpen(true) }
        }}>
        <ControlIcon name="filter" /><span>Filtrele</span>
        {activeCount > 0 && <b aria-hidden="true">{activeCount}</b>}
      </button>
      {open && (
        <section className={`transaction-filter-panel${placement?.above ? ' transaction-filter-panel--above' : ''}`} id={id}
          aria-labelledby={`${id}-title`} style={placement ? { maxHeight: placement.height } : undefined}>
          {children(close, header)}
        </section>
      )}
    </div>
  )
}

export function TransactionFilterFab({ value, accounts, categories, onApply }: {
  value: AdvancedFilters
  accounts: Account[]
  categories: Category[]
  onApply: (filters: AdvancedFilters) => void
}) {
  const [draft, setDraft] = useState(value)
  const [calendar, setCalendar] = useState<'from' | 'to' | null>(null)
  const rangeId = useId()
  const invalidRange = Boolean(draft.from && draft.to && draft.from > draft.to)
  function closeCalendar() {
    if (calendar) document.getElementById(`${rangeId}-${calendar}`)?.focus({ preventScroll: true })
    setCalendar(null)
  }

  return (
    <FilterFab activeCount={Object.values(value).filter(Boolean).length} title="İşlem filtreleri"
      onOpen={() => setDraft(value)} onClose={() => setCalendar(null)} handleEscape={() => {
        if (!calendar) return false
        closeCalendar()
        return true
      }}>
      {(close, header) => (
          <form onSubmit={(event) => { event.preventDefault(); if (!invalidRange) { onApply(draft); close() } }}>
            {header}
            <div className="transaction-filter-body">
              <div className="transaction-filter-dates">
                <DateButton id={`${rangeId}-from`} calendarId={`${rangeId}-calendar`} label="Başlangıç tarihi" value={draft.from}
                  open={calendar === 'from'} toggle={() => setCalendar(calendar === 'from' ? null : 'from')} />
                <DateButton id={`${rangeId}-to`} calendarId={`${rangeId}-calendar`} label="Bitiş tarihi" value={draft.to}
                  open={calendar === 'to'} toggle={() => setCalendar(calendar === 'to' ? null : 'to')} />
              </div>
              {calendar && <DateCalendar key={calendar} id={`${rangeId}-calendar`} label={calendar === 'from' ? 'Başlangıç tarihi' : 'Bitiş tarihi'}
                value={draft[calendar]} anchor={calendar === 'from' ? draft.to : draft.from} close={closeCalendar} onChoose={(date) => {
                  setDraft({ ...draft, [calendar]: date })
                  closeCalendar()
                }} />}
              <div className="transaction-filter-selects">
                <label>Hesap<select value={draft.account} onChange={(event) => setDraft({ ...draft, account: event.target.value })}><option value="">Tüm hesaplar</option>{accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Kategori<select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}><option value="">Tüm kategoriler</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              </div>
              {invalidRange && <p className="form-error" role="alert">Başlangıç tarihi bitiş tarihinden sonra olamaz.</p>}
            </div>
            <footer>
              <button type="button" className="transaction-filter-clear" onClick={() => { setDraft(emptyFilters); setCalendar(null) }}>Temizle</button>
              <button className="account-primary" disabled={invalidRange}>Uygula</button>
            </footer>
          </form>
      )}
    </FilterFab>
  )
}
