import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useSearchParams } from 'react-router'
import logoImage from './flams-logo.png'
import loginArt from './auth-card-login.webp'
import registerArt from './auth-card-register.webp'
import transactionsEmptyArt from './transactions-empty.webp'
import { OverviewInsights } from './overview-insights.jsx'
import { TransactionFilterFab } from './transaction-controls'
import { WorkspaceProvider, accountBalance, sortedEntries, useWorkspace } from './workspace-data'
import { OverviewBudgets, useReportMonth } from './workspace-pages'
import { AdminPage } from './admin-workspace'
import { readDefaultCategories } from './admin-api'
import { TransactionDialogRoute, WorkspaceDialogLink, workspaceDialogBackground } from './transaction-dialogs'
import { AccountsPage, AccountDialogRoute } from './accounts-workspace'
import { CategoriesPage, CategoryDialogRoute } from './categories-workspace'
import { BudgetsPage, BudgetDialogRoute } from './budgets-workspace'
import { ProfilePage } from './profile-workspace'
import './account.css'
import './auth.css'
import './transactions.css'

const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })
const clock = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const transactionClock = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short' })
const icons = {
  home: 'M3 10l9-7 9 7v10H3z M9 20v-6h6v6',
  list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01',
  chart: 'M3 19h18 M6 15v-4 M12 15V5 M18 15V8',
  person: 'M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  exit: 'M10 5H5v14h5 M9 12h12m-4-4 4 4-4 4',
  up: 'M6 18 18 6 M7 6h11v11',
  down: 'M6 6l12 12 M7 18h11V7',
  bag: 'M5 8h14l2 13H3z M9 9V6a3 3 0 0 1 6 0v3',
  repeat: 'M4 8h15l-4-4 M20 16H5l4 4',
  close: 'M6 6l12 12 M18 6 6 18',
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  eyeOff: 'm3 3 18 18 M10 6.2A10 10 0 0 1 12 6c6 0 10 6 10 6a18 18 0 0 1-3.2 3.4 M6.1 7.9A19 19 0 0 0 2 12s4 6 10 6c1.5 0 2.9-.4 4.1-1',
  right: 'M4 12h16m-7-7 7 7-7 7',
  search: 'M16.5 16.5 21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z',
  plus: 'M12 5v14M5 12h14',
  wallet: 'M3 6h16a2 2 0 0 1 2 2v10H3z M15 10h6v4h-6z M3 6l13-3',
  tag: 'M3 4h8l9 9-7 7-9-9z M7.5 8h.01',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  shield: 'M12 3l8 4v5c0 4-4 7-8 9-4-2-8-5-8-9V7z M9 12l2 2 4-4',
}
const sample = [
  { id: 5, title: 'McDonald’s', category: 'Yeme içme', cents: -32500, recordedAt: Date.UTC(2026, 10, 27, 12, 25) },
  { id: 6, title: 'Starbucks · Kahve', category: 'Yeme içme', cents: -16800, recordedAt: Date.UTC(2026, 10, 27, 10, 5) },
  { id: 1, title: 'Spotify Premium', category: 'Abonelik', cents: -54990, recordedAt: Date.UTC(2026, 10, 27, 9, 42) },
  { id: 7, title: 'Uber · Yolculuk', category: 'Diğer', cents: -24250, recordedAt: Date.UTC(2026, 10, 26, 16, 30) },
  { id: 2, title: 'Serbest çalışma ödemesi', category: 'Gelir', cents: 1425000, recordedAt: Date.UTC(2026, 10, 26, 8, 15) },
  { id: 8, title: 'Netflix · Aylık üyelik', category: 'Abonelik', cents: -22999, recordedAt: Date.UTC(2026, 10, 25, 13, 12) },
  { id: 3, title: 'IKEA · Ofis malzemeleri', category: 'Ofis', cents: -48900, recordedAt: Date.UTC(2026, 10, 25, 10, 22) },
  { id: 9, title: 'Amazon · Masa düzenleyici', category: 'Ofis', cents: -41990, recordedAt: Date.UTC(2026, 10, 24, 16, 48) },
  { id: 10, title: 'Google Play · Uygulama', category: 'Diğer', cents: -7499, recordedAt: Date.UTC(2026, 10, 24, 9, 10) },
  { id: 11, title: 'Shell · Yakıt', category: 'Diğer', cents: -105000, recordedAt: Date.UTC(2026, 10, 23, 13, 35) },
  { id: 4, title: 'Market alışverişi', category: 'Market', cents: -60568, recordedAt: Date.UTC(2026, 10, 23, 11, 4) },
  ...[
    { month: 9, income: 1290000, home: -923000, groceries: -286750, subscriptions: -47990 },
    { month: 8, income: 1080000, home: -830000, groceries: -204580, subscriptions: -47990 },
    { month: 7, income: 1610000, home: -1235000, groceries: -275530, subscriptions: -47990 },
    { month: 6, income: 1360000, home: -1072000, groceries: -233870, subscriptions: -44990 },
    { month: 5, income: 1180000, home: -890000, groceries: -245800, subscriptions: -44990 },
  ].flatMap(({ month, income, home, groceries, subscriptions }) => [
    { title: 'Tasarım aboneliği', category: 'Abonelik', cents: subscriptions },
    { title: 'Market alışverişi', category: 'Market', cents: groceries },
    { title: 'Ev giderleri', category: 'Diğer', cents: home },
    { title: 'Serbest çalışma ödemesi', category: 'Gelir', cents: income },
  ].map((row, index) => ({
    ...row,
    id: month * 10 + index,
    recordedAt: Date.UTC(2026, month, 25 - index * 5, 10),
  }))),
]

const merchants = [
  {
    id: 'mcdonalds',
    match: /\bmc\s*donald['’ʼ]?\s*s\b/iu,
    logo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/McDonald%27s_Golden_Arches.svg/330px-McDonald%27s_Golden_Arches.svg.png',
  },
  {
    id: 'spotify',
    match: /\bspotify\b/iu,
    logo: 'https://upload.wikimedia.org/wikipedia/commons/7/71/Spotify.png',
  },
  {
    id: 'ikea',
    match: /\bikea\b/iu,
    logo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Ikea_logo.svg/120px-Ikea_logo.svg.png',
  },
  {
    id: 'starbucks',
    match: /\bstarbucks\b/iu,
    logo: 'https://upload.wikimedia.org/wikipedia/commons/5/5e/Starbucks_coffee_wordmark.png',
  },
  {
    id: 'uber',
    match: /\buber\b/iu,
    logo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Uber_logo_2018.png/330px-Uber_logo_2018.png',
  },
  {
    id: 'netflix',
    match: /\bnetflix\b/iu,
    logo: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Netflix-new-icon.png',
  },
  {
    id: 'amazon',
    match: /\bamazon\b/iu,
    logo: 'https://upload.wikimedia.org/wikipedia/commons/d/de/Amazon_icon.png',
  },
  {
    id: 'google-play',
    match: /\bgoogle\s+play\b/iu,
    logo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Google_Play_2022_icon.svg/250px-Google_Play_2022_icon.svg.png',
  },
  {
    id: 'shell',
    match: /\bshell\b/iu,
    logo: 'https://upload.wikimedia.org/wikipedia/commons/5/55/Shell_express_logo.png',
  },
]

function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>
}

function Mark() {
  return <span className="brand__mark" aria-hidden="true" style={{ backgroundImage: `url(${logoImage})` }} />
}

class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function api(path, input, signal) {
  if (window.location.protocol === 'file:') {
    throw new ApiError(0, 'Bu işlem için Flams’i yerel sunucuda aç.')
  }
  const response = await fetch(`/api/${path}`, input === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
  const result = await response.json()
  if (!response.ok) throw new ApiError(response.status, result.error)
  return result
}

function errorText(error) {
  return error instanceof ApiError ? error.message : 'Flams sunucusuna ulaşılamadı. Biraz sonra tekrar dene.'
}

function AuthField({ label, icon, name, action, ...attributes }) {
  return (
    <div className="auth-field">
      <label htmlFor={`auth-${name}`}>{label}</label>
      <div className="auth-field__control">
        <span className="auth-field__icon"><Icon name={icon} size={18} /></span>
        <input id={`auth-${name}`} name={name} required {...attributes} />
        {action}
      </div>
    </div>
  )
}

export function AuthCard({ register, close, switchMode }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const request = useRef(null)
  const title = register ? 'Hesap oluştur' : 'Giriş yap'

  useEffect(() => () => request.current?.abort(), [])

  async function submit(event) {
    event.preventDefault()
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setError('')
    setPending(true)
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget))
      await api(register ? 'register' : 'login', data, controller.signal)
      if (!controller.signal.aborted) window.location.assign('?sayfa=panel')
    } catch (error) {
      if (controller.signal.aborted) return
      request.current = null
      setError(errorText(error))
      setPending(false)
    }
  }

  return (
    <div className="auth-card">
      <header className="auth-tools">
        <button className="auth-close" type="button" aria-label="Kartı kapat" onClick={close}><Icon name="close" size={18} /></button>
      </header>
      <div className="auth-art">
        <img src={register ? registerArt : loginArt} alt="" />
        <div className="auth-art__copy">
          <p>Modern finans için<br />modern araçlar.</p>
          <span>Gelirini ve harcamalarını tek yerden takip et.</span>
        </div>
      </div>
        <div className="auth-panel">
          <div className="auth-panel__body">
            <h2 id="auth-title" tabIndex="-1">{title}</h2>
            <p className="auth-intro">{register ? 'Bütçeni takip etmek için bir Flams hesabı aç.' : 'Flams hesabına devam et.'}</p>
            <form className="account-form auth-form" onSubmit={submit} aria-busy={pending}>
              {register && <AuthField label="Ad soyad" name="name" icon="person" autoComplete="name" placeholder="Adın ve soyadın" maxLength="70" />}
              <AuthField label="E-posta" name="email" icon="mail" type="email" autoComplete="email" placeholder="ornek@eposta.com" maxLength="254" />
              <AuthField label="Parola" name="password" icon="lock" type={showPassword ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'Bir parola oluştur' : 'Parolanı gir'}
                minLength={register ? 8 : 1} maxLength="128" aria-describedby={register ? 'auth-password-hint' : undefined}
                action={<button type="button" className="auth-field__toggle" onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Parolayı gizle' : 'Parolayı göster'} aria-controls="auth-password"><Icon name={showPassword ? 'eyeOff' : 'eye'} size={19} /></button>} />
              {register && <p className="form-hint" id="auth-password-hint">En az 8 karakter kullan.</p>}
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="account-primary auth-submit" disabled={pending}>
                {pending ? 'İşleniyor…' : register ? 'Kayıt ol' : 'Giriş yap'}
                <span><Icon name="right" size={17} /></span>
              </button>
            </form>
            <a className="auth-switch" href={register ? '?sayfa=giris' : '?sayfa=kayit'} onClick={switchMode}>
              {register ? 'Giriş yap' : 'Kayıt ol'}
            </a>
          </div>
        </div>
    </div>
  )
}

const views = [
  { path: '/ozet', title: 'Genel Bakış', icon: 'home' },
  { path: '/islemler', title: 'İşlemler', icon: 'list' },
  { path: '/hesaplar', title: 'Hesaplar', icon: 'wallet' },
  { path: '/kategoriler', title: 'Kategoriler', icon: 'tag' },
  { path: '/butceler', title: 'Bütçeler', icon: 'target' },
  { path: '/yonetim', title: 'Yönetim', icon: 'shield', adminOnly: true },
]
const dayLabel = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' })

function movementIcon(row) {
  return row.cents > 0 ? 'down' : row.category === 'Abonelik' ? 'repeat' : 'bag'
}

function MovementMark({ row }) {
  const [failed, setFailed] = useState(null)
  const merchant = merchants.find(({ match }) => match.test(row.title))
  if (merchant && failed !== merchant.id) {
    return (
      <span className={`move-icon merchant-mark merchant-mark--${merchant.id}`} aria-hidden="true">
        <img src={merchant.logo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(merchant.id)} />
      </span>
    )
  }

  return <span className={`move-icon ${row.cents > 0 ? 'move-icon--income' : ''}`}><Icon name={movementIcon(row)} size={18} /></span>
}

function movementAmount(row) {
  return `${row.cents > 0 ? '+' : ''}${money.format(row.cents / 100)}`
}

function MovementList({ rows }) {
  return (
    <section className="movements" aria-labelledby="movements-title">
      <div className="movements__top">
        <h2 id="movements-title">Son İşlemler</h2>
        <Link to="/islemler">Tümünü gör <span aria-hidden="true">↗</span></Link>
      </div>
      {rows.length ? <ul className="movements__list">
        {rows.slice(0, 4).map((row) => (
          <li key={row.id}>
            <MovementMark row={row} />
            <div><strong>{row.title}</strong><small>{row.hasTime === false ? dayLabel.format(row.recordedAt) : clock.format(row.recordedAt)} · {row.category}</small></div>
            <span className={row.cents > 0 ? 'positive' : ''}>{movementAmount(row)}</span>
          </li>
        ))}
      </ul> : <p className="workspace-empty">Henüz işlem kaydı yok.</p>}
    </section>
  )
}

const movementFilters = [
  { id: 'all', label: 'Tümü' },
  { id: 'income', label: 'Gelir' },
  { id: 'expense', label: 'Gider' },
]
const transactionsPerPage = 5

function TransactionEmpty({ hasRecords, clearFilters }) {
  return (
    <div className="transaction-empty-state">
      <img src={transactionsEmptyArt} alt="" width="224" height="224" />
      <h3>{hasRecords ? 'Eşleşen işlem bulunamadı' : 'Henüz işlem yok'}</h3>
      <p>{hasRecords ? 'Farklı bir arama dene veya filtreleri temizle.' : 'İlk gelir veya giderini ekleyerek işlem geçmişini oluştur.'}</p>
      {hasRecords
        ? <button type="button" className="workspace-secondary" onClick={clearFilters}>Arama ve filtreleri temizle</button>
        : <WorkspaceDialogLink className="account-primary" to="/islemler/yeni">İlk işlemi ekle</WorkspaceDialogLink>}
    </div>
  )
}

function TransactionWorkspace({ rows }) {
  const { data } = useWorkspace()
  const [params, setParams] = useSearchParams()
  const filter = params.get('tur') ?? 'all'
  const query = params.get('q') ?? ''
  const selection = params.get('islem')
  const from = params.get('baslangic') ?? ''
  const to = params.get('bitis') ?? ''
  const account = params.get('hesap') ?? ''
  const category = params.get('kategori') ?? ''
  const list = useRef(null)
  const detailHeading = useRef(null)
  const search = query.trim().toLocaleLowerCase('tr-TR')
  const visible = rows.filter((row) =>
    (filter === 'all' || (filter === 'income' ? row.cents > 0 : row.cents < 0))
    && `${row.title} ${row.category}`.toLocaleLowerCase('tr-TR').includes(search)
    && (!account || row.accountId === account)
    && (!category || row.categoryId === category)
    && (!from || row.date >= from)
    && (!to || row.date <= to)
  )
  const pageCount = Math.max(1, Math.ceil(visible.length / transactionsPerPage))
  const selectedPage = Math.floor(visible.findIndex((row) => row.id === selection) / transactionsPerPage) + 1
  const requestedPage = Math.trunc(Number(params.get('sayfa'))) || selectedPage || 1
  const currentPage = Math.min(Math.max(1, requestedPage), pageCount)
  const start = (currentPage - 1) * transactionsPerPage
  const displayed = visible.slice(start, start + transactionsPerPage)
  const current = displayed.find((row) => row.id === selection) ?? displayed[0]

  function setFilterParams(values) {
    const next = new URLSearchParams(params)
    next.delete('sayfa')
    next.delete('islem')
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  function goPage(page) {
    const next = new URLSearchParams(params)
    next.set('sayfa', String(page))
    next.delete('islem')
    setParams(next)
  }

  function select(id) {
    const next = new URLSearchParams(params)
    next.set('islem', id)
    setParams(next, { replace: true })
    if (window.matchMedia('(max-width: 840px)').matches) {
      detailHeading.current?.focus({ preventScroll: true })
      detailHeading.current?.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <div className={`transaction-workspace${current ? '' : ' transaction-workspace--empty'}`}>
      <section className="movements transaction-list" aria-labelledby="transaction-list-title" ref={list}>
        <header className="transaction-list__header">
          <h2 id="transaction-list-title">İşlem geçmişi</h2>
          {rows.length > 0 && <WorkspaceDialogLink className="transaction-create-fab" to="/islemler/yeni"><span aria-hidden="true"><Icon name="plus" size={17} /></span>Yeni işlem</WorkspaceDialogLink>}
        </header>
        <p className="transaction-result-status" role="status">{visible.length} işlem</p>
        <div className="transaction-toolbar">
          <label className="transaction-search">
            <Icon name="search" size={17} />
            <input type="search" aria-label="Açıklama veya kategori ara" placeholder="Açıklama veya kategori ara"
              value={query} onChange={(event) => setFilterParams({ q: event.target.value })} />
          </label>
          <TransactionFilterFab value={{ from, to, account, category }} accounts={data.accounts} categories={data.categories}
            onApply={(next) => setFilterParams({ baslangic: next.from, bitis: next.to, hesap: next.account, kategori: next.category })} />
        </div>
        {from && to && from > to && <p className="form-error" role="alert">Başlangıç tarihi bitiş tarihinden sonra olamaz.</p>}
        <div className="transaction-filters" role="group" aria-label="İşlem türü">
          {movementFilters.map(({ id, label }) => (
            <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilterParams({ tur: id === 'all' ? '' : id })}>{label}</button>
          ))}
        </div>
        {visible.length > 0 ? (
          <div className="transaction-paper">
            <ul className="transaction-rows">
              {displayed.map((row) => (
                <li key={row.id}>
                  <button type="button" className="transaction-row" aria-pressed={row.id === current?.id}
                    aria-controls="transaction-detail" onClick={() => select(row.id)}>
                    <MovementMark row={row} />
                    <span className="transaction-row__copy"><strong>{row.title}</strong><small>{row.category} · {row.account} · {row.hasTime === false ? dayLabel.format(row.recordedAt) : clock.format(row.recordedAt)}</small></span>
                    <span className={`transaction-row__amount ${row.cents > 0 ? 'transaction-row__amount--income' : ''}`}>{movementAmount(row)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : <TransactionEmpty hasRecords={rows.length > 0} clearFilters={() => setFilterParams({ q: '', tur: '', baslangic: '', bitis: '', hesap: '', kategori: '' })} />}
        {pageCount > 1 && (
          <nav className="transaction-pages" aria-label="İşlem sayfaları">
            <button type="button" disabled={currentPage === 1} onClick={() => goPage(currentPage - 1)}>Önceki</button>
            <span aria-live="polite">{currentPage} / {pageCount}</span>
            <button type="button" disabled={currentPage === pageCount} onClick={() => goPage(currentPage + 1)}>Sonraki</button>
          </nav>
        )}
      </section>
      {current && <section className="movements transaction-detail" id="transaction-detail" aria-labelledby="transaction-detail-title">
        <header className="transaction-detail__header">
          <h2 id="transaction-detail-title" tabIndex="-1" ref={detailHeading}>İşlem ayrıntısı</h2>
          <button className="transaction-detail__back" type="button"
            onClick={() => list.current?.querySelector('.transaction-row[aria-pressed="true"]')?.focus()}>Listeye dön</button>
        </header>
        <div className="receipt-stage" aria-live="polite">
            <div className="transaction-receipt">
              <header className="transaction-receipt__header">
                <MovementMark row={current} />
                <h3>{current.title}</h3>
              </header>
              <dl className="transaction-receipt__facts">
                <div><dt>{current.hasTime === false ? 'Tarih' : 'Tarih ve saat'}</dt><dd><time dateTime={current.hasTime === false ? current.date : new Date(current.recordedAt).toISOString()}>{current.hasTime === false ? dayLabel.format(current.recordedAt) : transactionClock.format(current.recordedAt)}</time></dd></div>
                <div><dt>Hesap</dt><dd>{current.account}</dd></div>
                <div><dt>Kategori</dt><dd>{current.category}</dd></div>
                <div><dt>Tür</dt><dd>{current.cents > 0 ? 'Gelir' : 'Gider'}</dd></div>
              </dl>
              <div className="transaction-receipt__total">
                <span>Toplam</span><strong className={current.cents > 0 ? 'transaction-row__amount--income' : undefined}>{movementAmount(current)}</strong>
              </div>
              <footer className="transaction-receipt__footer">Flams işlem kaydı</footer>
            </div>
        </div>
        <div className="workspace-actions transaction-detail__actions">
          <WorkspaceDialogLink to={`/islemler/${encodeURIComponent(current.id)}`}>Düzenle</WorkspaceDialogLink>
          <WorkspaceDialogLink className="workspace-danger" to={`/islemler/${encodeURIComponent(current.id)}/sil`}>Sil</WorkspaceDialogLink>
        </div>
      </section>}
    </div>
  )
}

function OverviewPage({ rows }) {
  const { data } = useWorkspace()
  const { month, selectMonth } = useReportMonth()
  const balance = data.accounts.reduce((sum, item) => sum + accountBalance(item, data.transactions), 0)

  return (
    <>
      <div className="dash-summary">
        <section className="balance" aria-labelledby="balance-title">
          <div className="balance__copy"><h2 id="balance-title">Toplam Bakiye</h2><p>{money.format(balance / 100)}</p><span>{rows.length} işlem</span></div>
          <div className="balance__card" aria-hidden="true">
            <span className="balance__chip" />
            <div className="balance__card-details"><span>•••• 9286</span><span>08/32</span><strong>VISA</strong></div>
          </div>
        </section>
        <div className="dash-actions">
          <WorkspaceDialogLink to="/islemler/yeni?tur=gelir"><span><Icon name="up" /></span><strong>Gelir ekle</strong></WorkspaceDialogLink>
          <WorkspaceDialogLink to="/islemler/yeni"><span><Icon name="down" /></span><strong>Gider ekle</strong></WorkspaceDialogLink>
        </div>
      </div>
      <OverviewInsights rows={rows} money={money} sample={data.sample} month={month} selectMonth={selectMonth} />
      <OverviewBudgets month={month} />
      <MovementList rows={rows} />
    </>
  )
}

function Panel({ account, logout, error }) {
  const { data, storageError } = useWorkspace()
  const isAdmin = account.rol === 'yonetici'
  const location = useLocation()
  const background = workspaceDialogBackground(location)
  const pageLocation = background ?? location
  const { pathname } = pageLocation
  const visiblePath = pathname === '/yonetim' && !isAdmin ? '/ozet' : pathname
  const rows = sortedEntries(data.transactions).map((row) => ({
    ...row,
    category: data.categories.find((item) => item.id === row.categoryId)?.name ?? 'Kategori',
    account: data.accounts.find((item) => item.id === row.accountId)?.name ?? 'Hesap',
  }))
  const title = visiblePath === '/profil' ? 'Hesabım' : views.find((view) => view.path === visiblePath)?.title ?? 'Genel Bakış'
  const initials = account.name.split(/\s+/).slice(0, 2).map((name) => Array.from(name)[0]).join('').toLocaleUpperCase('tr-TR')
  useEffect(() => { document.title = `${title} — Flams` }, [title])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])

  return (
    <main className="dashboard-layout">
      <aside className="dash-sidebar">
        <Link to="/ozet" className="dash-logo" aria-label="Flams genel bakış"><Mark /></Link>
        <nav aria-label="Hesap menüsü">
          {views.filter((view) => isAdmin || !view.adminOnly).map(({ path, title, icon }) => (
            <NavLink key={path} to={path} aria-label={title} title={title}><Icon name={icon} /></NavLink>
          ))}
        </nav>
        <div className="dash-sidebar__account">
          <NavLink to="/profil" className="dash-avatar" aria-label="Hesabım" title="Hesabım">{initials}</NavLink>
          <button onClick={logout} aria-label="Çıkış yap" title="Çıkış yap"><Icon name="exit" /></button>
        </div>
      </aside>
      <div className="dash-main workspace-main">
        <header className="dash-header">
          <h1>{title}</h1>
        </header>
        {error && <p className="form-error" role="alert">{error}</p>}
        {storageError && <p className="form-error" role="alert">Değişiklikler kaydedilemedi.</p>}
        <Routes location={pageLocation}>
          <Route path="/ozet" element={<OverviewPage rows={rows} />} />
          <Route path="/analiz" element={<Navigate replace to="/ozet" />} />
          <Route path="/islemler" element={<TransactionWorkspace rows={rows} />} />
          <Route path="/hesaplar" element={<AccountsPage />} />
          <Route path="/kategoriler" element={<CategoriesPage />} />
          <Route path="/butceler" element={<BudgetsPage />} />
          <Route path="/yonetim" element={isAdmin ? <AdminPage /> : <Navigate replace to="/ozet" />} />
          <Route path="/profil" element={<ProfilePage account={account} initials={initials} logout={logout} />} />
          <Route path="*" element={<Navigate replace to="/ozet" />} />
        </Routes>
      </div>
      {background && <Routes>
        <Route path="/islemler/yeni" element={<TransactionDialogRoute action="create" />} />
        <Route path="/islemler/:id" element={<TransactionDialogRoute action="edit" />} />
        <Route path="/islemler/:id/sil" element={<TransactionDialogRoute action="remove" />} />
        <Route path="/hesaplar/yeni" element={<AccountDialogRoute key="create" action="create" />} />
        <Route path="/hesaplar/:id" element={<AccountDialogRoute key="edit" action="edit" />} />
        <Route path="/hesaplar/:id/sil" element={<AccountDialogRoute key="remove" action="remove" />} />
        <Route path="/kategoriler/yeni" element={<CategoryDialogRoute key="create" action="create" />} />
        <Route path="/kategoriler/:id" element={<CategoryDialogRoute key="edit" action="edit" />} />
        <Route path="/kategoriler/:id/sil" element={<CategoryDialogRoute key="remove" action="remove" />} />
        <Route path="/butceler/yeni" element={<BudgetDialogRoute key="create" action="create" />} />
        <Route path="/butceler/:id" element={<BudgetDialogRoute key="edit" action="edit" />} />
        <Route path="/butceler/:id/sil" element={<BudgetDialogRoute key="remove" action="remove" />} />
      </Routes>}
    </main>
  )
}

export function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [unauthenticated, setUnauthenticated] = useState(false)

  useEffect(() => {
    let active = true
    const request = new AbortController()
    Promise.all([api('overview'), readDefaultCategories(request.signal).catch(() => undefined)]).then(([result, defaults]) => {
      if (active) setData({ ...result, defaults })
    }).catch((error) => {
      if (!active) return
      if (error.status === 401) setUnauthenticated(true)
      else setError(errorText(error))
    })
    return () => { active = false; request.abort() }
  }, [])

  async function logout() {
    try {
      await api('logout', {})
      window.location.replace('/')
    } catch (error) {
      setError(errorText(error))
    }
  }

  if (unauthenticated) return <Navigate replace to="/?sayfa=giris" />
  if (!data) return <main className="dashboard-loading"><p role={error ? 'alert' : 'status'}>{error || 'Bütçen yükleniyor…'}</p>{error && <Link to="/">Ana sayfaya dön</Link>}</main>

  const isSample = data.transactions.length === 0
  return <WorkspaceProvider key={data.account.id} id={data.account.id} source={isSample ? sample : data.transactions} sample={isSample} defaults={data.defaults}>
    <Panel account={data.account} logout={logout} error={error} />
  </WorkspaceProvider>
}
