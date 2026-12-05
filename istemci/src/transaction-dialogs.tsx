import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams, type Location } from 'react-router'
import { TransactionDateField } from './transaction-controls'
import { isoDay, money, parseMoney, toInputMoney, useWorkspace, type Direction, type LedgerEntry } from './workspace-data'
import './transaction-dialogs.css'

export type DialogAction = 'create' | 'edit' | 'remove'
const dialogArt = import.meta.glob<string>('./transaction-dialog-art/*.webp', { eager: true, import: 'default', query: '?url' })
const day = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' })

export function WorkspaceDialogLink(props: Omit<ComponentProps<typeof Link>, 'state'>) {
  const background = useLocation()
  return <Link {...props} state={{ background }} />
}

const workspaceSelection = { islemler: 'islem', hesaplar: 'hesap', kategoriler: 'kategori', butceler: 'butce' } as const

export function workspaceDialogBackground(location: Location): Location | null {
  const match = /^\/(islemler|hesaplar|kategoriler|butceler)\/([^/]+)(\/sil)?\/?$/.exec(location.pathname)
  if (!match) return null
  const [, route, item] = match
  const section = route as keyof typeof workspaceSelection
  const pathname = `/${section}`
  const background = location.state?.background as Location | undefined
  if (background?.pathname === pathname || (section === 'islemler' && background?.pathname === '/ozet')) return background
  const params = new URLSearchParams(section === 'butceler' ? location.search : '')
  if (item !== 'yeni') {
    const selection = new URLSearchParams(`item=${item}`).get('item') ?? item
    params.set(workspaceSelection[section], selection)
  }
  const search = params.size ? `?${params}` : ''
  return { ...location, pathname, search, hash: '', state: null }
}

export function WorkspaceDialog({ action, title, description, close, children, artUrl, artStyle }: {
  action: DialogAction; title: string; description: string; close: () => void; children: ReactNode; artUrl?: string; artStyle?: 'object'
}) {
  const titleId = useId()
  const descriptionId = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const art = artStyle === 'object' ? artUrl : dialogArt[`./transaction-dialog-art/${action}.webp`]

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    heading.current?.focus({ preventScroll: true })
    return () => { if (dialog.open) dialog.close() }
  }, [])

  return (
    <dialog ref={ref} className={`entry-dialog entry-dialog--${action}`} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); close() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
      }}>
      <div className="entry-dialog__layout">
        {art && <div className={`entry-dialog__art${artStyle === 'object' ? ' entry-dialog__art--object' : ''}`}><img src={art} alt="" width={640} height={800} /></div>}
        <div className="entry-dialog__content">
          <header className="entry-dialog__header">
            <div><h2 id={titleId} ref={heading} tabIndex={-1}>{title}</h2><p id={descriptionId}>{description}</p></div>
            <button type="button" className="entry-dialog__close" onClick={close} aria-label="Pencereyi kapat">×</button>
          </header>
          {children}
        </div>
      </div>
    </dialog>
  )
}

function EntryEditor({ entry, kind: initialKind, close, onSave }: {
  entry?: LedgerEntry; kind: Direction; close: () => void; onSave: (id: string) => void
}) {
  const { data, save } = useWorkspace()
  const [kind, setKind] = useState<Direction>(entry ? entry.cents > 0 ? 'income' : 'expense' : initialKind)
  const [accountId, setAccount] = useState(entry?.accountId ?? data.accounts[0]?.id ?? '')
  const [categoryId, setCategory] = useState(entry?.categoryId ?? '')
  const [title, setTitle] = useState(entry?.title ?? '')
  const [amount, setAmount] = useState(entry ? toInputMoney(Math.abs(entry.cents)) : '')
  const [date, setDate] = useState(entry?.date ?? isoDay())
  const [error, setError] = useState('')
  const committed = useRef(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (committed.current) return
    const cents = parseMoney(amount)
    const category = data.categories.find((item) => item.id === categoryId && item.kind === kind)
    if (!cents || !title.trim() || !date || !category || !data.accounts.some((item) => item.id === accountId)) {
      setError('İşlem bilgilerini ve tutarı kontrol et.')
      return
    }
    const recordedAt = entry?.date === date ? entry.recordedAt : new Date(`${date}T12:00:00`).getTime()
    if (!Number.isFinite(recordedAt)) {
      setError('Geçerli bir işlem tarihi gir.')
      return
    }
    committed.current = true
    try {
      const row = await save<LedgerEntry>('islemler', {
        title: title.trim(), accountId, categoryId, amount: cents, date, recordedAt,
        hasTime: entry?.date === date && entry.hasTime,
      }, entry?.id)
      onSave(row.id)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'İşlem kaydedilemedi.')
    } finally {
      committed.current = false
    }
  }

  return (
    <>
      {!data.accounts.length && <p className="entry-dialog__notice"><Link to="/hesaplar">İşlem eklemeden önce bir hesap oluştur.</Link></p>}
      <form className="workspace-form entry-editor" onSubmit={submit}>
        <div className="entry-editor__types" role="group" aria-label="İşlem türü">
          <button type="button" aria-pressed={kind === 'expense'} onClick={() => { if (kind !== 'expense') { setKind('expense'); setCategory('') } }}><span aria-hidden="true">↘</span> Gider</button>
          <button type="button" aria-pressed={kind === 'income'} onClick={() => { if (kind !== 'income') { setKind('income'); setCategory('') } }}><span aria-hidden="true">↗</span> Gelir</button>
        </div>
        <label>Açıklama<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ör. Market alışverişi" maxLength={80} required /></label>
        <div className="workspace-form__pair">
          <label>Tutar (₺)<input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="125,50" required /></label>
          <TransactionDateField label="Tarih" value={date} onChange={setDate} />
        </div>
        <div className="workspace-form__pair">
          <label>Hesap<select value={accountId} onChange={(event) => setAccount(event.target.value)} required><option value="">Hesap seç</option>{data.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
          <label>Kategori<select value={categoryId} onChange={(event) => setCategory(event.target.value)} required><option value="">Kategori seç</option>{data.categories.filter((item) => item.kind === kind).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <footer className="entry-dialog__actions">
          <button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button>
          <button className="account-primary" disabled={!data.accounts.length}>{entry ? 'Değişiklikleri kaydet' : 'İşlemi oluştur'}</button>
        </footer>
      </form>
    </>
  )
}

export function TransactionDialogRoute({ action }: { action: DialogAction }) {
  const { data, remove: removeRecord } = useWorkspace()
  const [removeError, setRemoveError] = useState('')
  const { id } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const dismissed = useRef(false)
  const background = workspaceDialogBackground(location)
  const entry = data.transactions.find((row) => row.id === id)
  const titles = { create: 'Yeni işlem', edit: 'İşlemi düzenle', remove: 'İşlemi sil' }

  function close() {
    if (dismissed.current) return
    dismissed.current = true
    if (background && location.state?.background === background) navigate(-1)
    else navigate({ pathname: '/islemler', search: entry ? `?islem=${encodeURIComponent(entry.id)}` : '' }, { replace: true, preventScrollReset: true })
  }

  function complete(id: string) {
    navigate(`/islemler?islem=${encodeURIComponent(id)}`, { replace: true, preventScrollReset: true })
  }

  async function remove() {
    if (!entry) return
    try {
      await removeRecord('islemler', entry.id)
    } catch (failure) {
      setRemoveError(failure instanceof Error ? failure.message : 'İşlem silinemedi.')
      return
    }
    const next = new URLSearchParams(background?.search)
    if (next.get('islem') === entry.id) next.delete('islem')
    navigate({ pathname: '/islemler', search: next.toString() }, { replace: true, preventScrollReset: true })
  }

  const missing = action !== 'create' && !entry
  const description = missing ? 'Bu işlem artık listede görünmüyor.' : action === 'remove'
    ? 'Bu işlem silindiğinde hesap bakiyesi ve aylık özet yeniden hesaplanır.'
    : action === 'edit' ? 'İşlem bilgilerini güncelle ve değişiklikleri kaydet.' : 'Gelir veya gideri ait olduğu hesaba kaydet.'
  return (
    <WorkspaceDialog action={action} title={missing ? 'İşlem bulunamadı' : titles[action]} description={description} close={close}>
      {missing ? <footer className="entry-dialog__actions"><button className="account-primary" onClick={close}>İşlemlere dön</button></footer>
        : action === 'remove' && entry ? (
          <>
            <div className="entry-delete-summary">
              {removeError && <p className="form-error" role="alert">{removeError}</p>}
              <strong>{entry.title}</strong>
              <b>{entry.cents > 0 ? '+' : ''}{money(entry.cents)}</b>
              <small>{data.accounts.find((account) => account.id === entry.accountId)?.name ?? 'Hesap'} · {day.format(entry.recordedAt)}</small>
            </div>
            <footer className="entry-dialog__actions">
              <button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button>
              <button type="button" className="entry-dialog__danger" onClick={remove}>İşlemi sil</button>
            </footer>
          </>
        ) : <EntryEditor key={entry?.id ?? params.get('tur') ?? 'new'} entry={entry} kind={params.get('tur') === 'gelir' ? 'income' : 'expense'} close={close} onSave={complete} />}
    </WorkspaceDialog>
  )
}
