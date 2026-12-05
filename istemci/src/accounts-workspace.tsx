import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { FilterFab } from './transaction-controls'
import { WorkspaceDialog, WorkspaceDialogLink, workspaceDialogBackground, type DialogAction } from './transaction-dialogs'
import { accountTypes, money, parseMoney, toInputMoney, useWorkspace, type Account, type AccountType } from './workspace-data'
import './accounts-workspace.css'

const objectFiles = import.meta.glob<string>('./account-objects/*.webp', { eager: true, import: 'default', query: '?url' })
const types = Object.keys(accountTypes) as AccountType[]
const accountsPerPage = 5

function artFor(type: AccountType) {
  return objectFiles[`./account-objects/${type}.webp`]
}

function AccountObject({ type }: { type: AccountType }) {
  const url = artFor(type)
  return url ? <img className="account-object" src={url} alt="" width={480} height={480} /> : null
}

function Plus() {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
}

function AccountFab({ children }: { children: ReactNode }) {
  return <WorkspaceDialogLink className="transaction-create-fab" to="/hesaplar/yeni"><span aria-hidden="true"><Plus /></span>{children}</WorkspaceDialogLink>
}

function AccountFilter({ type, onApply }: { type: string; onApply: (next: string) => void }) {
  const [draft, setDraft] = useState(type)
  return (
    <FilterFab activeCount={type ? 1 : 0} title="Hesap filtreleri" onOpen={() => setDraft(type)}>
      {(close, header) => <form onSubmit={(event) => { event.preventDefault(); onApply(draft); close() }}>
        {header}
        <div className="transaction-filter-body">
          <div className="account-filter-options" role="group" aria-label="Hesap türü">
            <button type="button" aria-pressed={!draft} onClick={() => setDraft('')}>Tüm hesaplar</button>
            {types.map((item) => <button key={item} type="button" aria-pressed={draft === item} onClick={() => setDraft(item)}>{accountTypes[item]}</button>)}
          </div>
        </div>
        <footer><button type="button" className="transaction-filter-clear" onClick={() => setDraft('')}>Temizle</button><button className="account-primary">Uygula</button></footer>
      </form>}
    </FilterFab>
  )
}

function AccountDetail({ account, returnToList }: { account: Account; returnToList: () => void }) {
  const { data } = useWorkspace()
  const entries = data.transactions.filter((row) => row.accountId === account.id)
  const income = entries.reduce((sum, row) => sum + Math.max(0, row.cents), 0)
  const spending = entries.reduce((sum, row) => sum + Math.max(0, -row.cents), 0)
  const path = `/hesaplar/${encodeURIComponent(account.id)}`

  return (
    <section className="movements transaction-detail account-detail" id="account-detail" aria-labelledby="account-detail-title">
      <header className="transaction-detail__header"><h2 id="account-detail-title" tabIndex={-1}>Hesap ayrıntısı</h2><button type="button" className="transaction-detail__back" onClick={returnToList}>Listeye dön</button></header>
      <div className={`account-detail__paper account-detail__paper--${account.type}`} aria-live="polite">
        <div className="account-detail__hero">
          <div>
            <span className="account-detail__type">{accountTypes[account.type]}</span><h3>{account.name}</h3>
            <p>Güncel bakiye</p><strong>{money(account.balance)}</strong>
          </div>
          <AccountObject type={account.type} />
        </div>
        <dl className="account-detail__facts">
          <div><dt>Açılış bakiyesi</dt><dd>{money(account.opening)}</dd></div>
          <div><dt>Toplam gelir</dt><dd>{money(income)}</dd></div>
          <div><dt>Toplam gider</dt><dd>{money(spending)}</dd></div>
        </dl>
      </div>
      <div className="account-detail__actions workspace-actions">
        <Link to={`/islemler?hesap=${encodeURIComponent(account.id)}`}>Hesap işlemleri <span aria-hidden="true">↗</span></Link>
        <div className="workspace-actions"><WorkspaceDialogLink to={path}>Düzenle</WorkspaceDialogLink><WorkspaceDialogLink className="workspace-danger" to={`${path}/sil`}>Sil</WorkspaceDialogLink></div>
      </div>
    </section>
  )
}

export function AccountsPage() {
  const { data } = useWorkspace()
  const [params, setParams] = useSearchParams()
  const list = useRef<HTMLElement>(null)
  const query = params.get('q') ?? ''
  const requestedType = params.get('tur') ?? ''
  const type = types.includes(requestedType as AccountType) ? requestedType : ''
  const selected = params.get('hesap')
  const needle = query.trim().toLocaleLowerCase('tr-TR')
  const matches = data.accounts.filter((account) => (!type || account.type === type)
    && `${account.name} ${accountTypes[account.type]}`.toLocaleLowerCase('tr-TR').includes(needle))
  const count = Math.max(1, Math.ceil(matches.length / accountsPerPage))
  const selectedPage = Math.floor(matches.findIndex((account) => account.id === selected) / accountsPerPage) + 1
  const page = Math.min(Math.max(1, Math.trunc(Number(params.get('sayfa'))) || selectedPage || 1), count)
  const visible = matches.slice((page - 1) * accountsPerPage, page * accountsPerPage)
  const account = visible.find((item) => item.id === selected) ?? visible[0]

  function change(values: Record<string, string>, keepPage = false) {
    const next = new URLSearchParams(params)
    if (!keepPage) {
      next.delete('sayfa')
      next.delete('hesap')
    }
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  function select(id: string) {
    change({ hesap: id }, true)
    if (window.matchMedia('(max-width: 840px)').matches) {
      const target = document.getElementById('account-detail-title')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <div className={`transaction-workspace account-workspace${account ? '' : ' transaction-workspace--empty'}`}>
      <section className="movements transaction-list account-list" aria-labelledby="account-list-title" ref={list}>
        <header className="transaction-list__header"><h2 id="account-list-title">Hesaplarım</h2>{data.accounts.length > 0 && <AccountFab>Yeni hesap</AccountFab>}</header>
        {data.accounts.length > 0 && <div className="transaction-toolbar account-toolbar">
          <label className="transaction-search">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M16.5 16.5 21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z" /></svg>
            <input type="search" aria-label="Hesap ara" placeholder="Hesap ara" value={query} onChange={(event) => change({ q: event.target.value })} />
          </label>
          <AccountFilter type={type} onApply={(value) => change({ tur: value })} />
        </div>}
        {account ? (
          <div className="transaction-paper account-paper"><ul className="transaction-rows account-rows">
            {visible.map((item) => (
              <li key={item.id}>
                <button type="button" className="transaction-row account-row" aria-pressed={account.id === item.id} aria-controls="account-detail" onClick={() => select(item.id)}>
                  <span className={`account-row__art account-row__art--${item.type}`}><AccountObject type={item.type} /></span>
                  <span className="transaction-row__copy"><strong>{item.name}</strong><small>{accountTypes[item.type]}</small></span>
                  <span className="transaction-row__amount">{money(item.balance)}</span>
                </button>
              </li>
            ))}
          </ul></div>
        ) : (
          <div className="transaction-empty-state account-empty">
            <div className="account-empty__objects">{types.map((item) => <AccountObject key={item} type={item} />)}</div>
            <h3>{data.accounts.length ? 'Eşleşen hesap bulunamadı' : 'Henüz hesap yok'}</h3>
            {data.accounts.length ? <button type="button" className="workspace-secondary" onClick={() => change({ q: '', tur: '' })}>Arama ve filtreyi temizle</button>
              : <AccountFab>İlk hesabı ekle</AccountFab>}
          </div>
        )}
        {count > 1 && <nav className="transaction-pages" aria-label="Hesap sayfaları">
          <button type="button" disabled={page === 1} onClick={() => change({ sayfa: String(page - 1), hesap: '' }, true)}>Önceki</button>
          <span aria-live="polite">{page} / {count}</span>
          <button type="button" disabled={page === count} onClick={() => change({ sayfa: String(page + 1), hesap: '' }, true)}>Sonraki</button>
        </nav>}
      </section>
      {account && <AccountDetail account={account} returnToList={() => list.current?.querySelector<HTMLElement>('.account-row[aria-pressed="true"]')?.focus()} />}
    </div>
  )
}

function AccountEditor({ account, type, onType, close, onSave }: { account?: Account; type: AccountType; onType: (type: AccountType) => void; close: () => void; onSave: (account: Omit<Account, 'id' | 'balance'>) => Promise<void> }) {
  const [name, setName] = useState(account?.name ?? '')
  const [opening, setOpening] = useState(account ? toInputMoney(account.opening) : '')
  const [error, setError] = useState('')
  const committed = useRef(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (committed.current) return
    const cents = parseMoney(opening || '0', true)
    if (!name.trim() || cents === null) {
      setError('Hesap adını ve açılış bakiyesini kontrol et.')
      return
    }
    committed.current = true
    try {
      await onSave({ name: name.trim(), type, opening: cents })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Hesap kaydedilemedi.')
    } finally {
      committed.current = false
    }
  }

  return <form className="workspace-form entry-editor account-editor" onSubmit={submit}>
    <label>Hesap adı<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ör. Nakit cüzdanım" maxLength={60} required /></label>
    <fieldset className="account-type-options"><legend>Hesap türü</legend>
      {types.map((item) => <label key={item} className={`account-type-option account-row__art--${item}`}>
        <input type="radio" name="account-type" checked={type === item} onChange={() => onType(item)} />
        <AccountObject type={item} /><span>{accountTypes[item]}</span>
      </label>)}
    </fieldset>
    <label>Açılış bakiyesi (₺)<input value={opening} onChange={(event) => setOpening(event.target.value)} inputMode="decimal" placeholder="0,00" /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer className="entry-dialog__actions"><button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button><button className="account-primary">{account ? 'Değişiklikleri kaydet' : 'Hesabı oluştur'}</button></footer>
  </form>
}

export function AccountDialogRoute({ action }: { action: DialogAction }) {
  const { data, save: saveRecord, remove: removeRecord } = useWorkspace()
  const [removeError, setRemoveError] = useState('')
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const background = workspaceDialogBackground(location)
  const account = data.accounts.find((item) => item.id === id)
  const [type, setType] = useState<AccountType>(account?.type ?? 'bank')
  const dismissed = useRef(false)
  const linked = account ? data.transactions.filter((row) => row.accountId === account.id).length : 0
  const missing = action !== 'create' && !account
  const titles = { create: 'Yeni hesap', edit: 'Hesabı düzenle', remove: 'Hesabı sil' }
  const instructions = {
    create: 'Hesap türünü seç ve açılış bakiyesini gir.',
    edit: 'Hesabın adını, türünü veya açılış bakiyesini güncelle.',
    remove: linked ? `Hesapla birlikte bu hesaba bağlı ${linked} işlem de silinecek.` : 'Bu hesap silindiğinde hesap listesinden kaldırılır.',
  }
  function close() {
    if (dismissed.current) return
    dismissed.current = true
    if (background && location.state?.background === background) navigate(-1)
    else navigate({ pathname: '/hesaplar', search: account ? `?hesap=${encodeURIComponent(account.id)}` : '' }, { replace: true })
  }
  async function save(record: Omit<Account, 'id' | 'balance'>) {
    const result = await saveRecord<Account>('hesaplar', record, account?.id)
    navigate('/hesaplar?hesap=' + encodeURIComponent(result.id), { replace: true })
  }
  async function remove() {
    if (!account) return
    try {
      await removeRecord('hesaplar', account.id)
    } catch (failure) {
      setRemoveError(failure instanceof Error ? failure.message : 'Hesap silinemedi.')
      return
    }
    const next = new URLSearchParams(background?.search)
    if (next.get('hesap') === account.id) next.delete('hesap')
    navigate({ pathname: '/hesaplar', search: next.toString() }, { replace: true })
  }

  return <WorkspaceDialog action={action} title={missing ? 'Hesap bulunamadı' : titles[action]}
    description={missing ? 'Bu hesap artık listede görünmüyor.' : instructions[action]} close={close} artUrl={artFor(type)} artStyle="object">
    {missing ? <footer className="entry-dialog__actions"><button className="account-primary" onClick={close}>Hesaplara dön</button></footer>
      : action === 'remove' && account ? (
        <>
          {removeError && <p className="form-error" role="alert">{removeError}</p>}
          <div className="entry-delete-summary"><strong>{account.name}</strong><b>{money(account.balance)}</b><small>{accountTypes[account.type]}</small></div>
          <footer className="entry-dialog__actions"><button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button><button type="button" className="entry-dialog__danger" onClick={remove}>Hesabı sil</button></footer>
        </>
      ) : <AccountEditor account={account} type={type} onType={setType} close={close} onSave={save} />}
  </WorkspaceDialog>
}
