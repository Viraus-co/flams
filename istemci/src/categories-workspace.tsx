import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { FilterFab } from './transaction-controls'
import { WorkspaceDialog, WorkspaceDialogLink, workspaceDialogBackground, type DialogAction } from './transaction-dialogs'
import { money, useWorkspace, type Category, type Direction } from './workspace-data'
import expenseArt from './category-objects/expense.webp'
import incomeArt from './category-objects/income.webp'
import './categories-workspace.css'

const labels = { expense: 'Gider', income: 'Gelir' } as const
const categoryArt = { expense: expenseArt, income: incomeArt } as const
const kinds = Object.keys(labels) as Direction[]
const perPage = 5

const categoryIcons: Record<string, string> = {
  market: 'M3 4h2l2.2 10h11.5l2-7H6 M9 19h.01 M17 19h.01',
  ulasim: 'M5 17V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10H5Zm1 0v2m12-2v2M5 11h14m-11 3h.01m8 0h.01',
  kira: 'M3 11l9-8 9 8m-2-2v11H5V9m5 11v-6h4v6',
  abonelik: 'M4 10a8 8 0 0 1 13-4l3 3m0-5v5h-5m5 5a8 8 0 0 1-13 4l-3-3m0 5v-5h5',
  yeme: 'M5 3v5a3 3 0 0 0 6 0V3M8 3v18m11-18c-2 2-3 5-3 8v2h3m0-10v18',
  ofis: 'M3 8h18v12H3V8Zm5 0V4h8v4M3 12h18m-11 0v3h4v-3',
  diger: 'M5 12h.01M12 12h.01M19 12h.01',
  maas: 'M3 6h18v12H3V6Zm12 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-9 0h.01m12 0h.01',
  burs: 'm2 9 10-5 10 5-10 5L2 9Zm4 2v5c3.5 3 8.5 3 12 0v-5m4-2v6',
}

function CategoryIcon({ kind, id }: { kind: Direction; id?: string }) {
  const direction = kind === 'income' ? 'M12 19V5m-6 6 6-6 6 6' : 'M12 5v14m-6-6 6 6 6-6'
  return (
    <span className={`category-icon category-art--${kind}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d={id && Object.hasOwn(categoryIcons, id) ? categoryIcons[id] : direction} />
      </svg>
    </span>
  )
}

function CategoryArt({ kind }: { kind: Direction }) {
  return <img className="account-object category-art" src={categoryArt[kind]} alt="" width="480" height="480" />
}

function CategoryFab({ children }: { children: string }) {
  return <WorkspaceDialogLink className="transaction-create-fab" to="/kategoriler/yeni"><span aria-hidden="true">+</span>{children}</WorkspaceDialogLink>
}

function CategoryFilter({ value, apply }: { value: string; apply: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  return (
    <FilterFab activeCount={value ? 1 : 0} title="Kategori filtreleri" onOpen={() => setDraft(value)}>
      {(close, header) => (
        <form onSubmit={(event) => { event.preventDefault(); apply(draft); close() }}>
          {header}
          <div className="transaction-filter-body">
            <div className="account-filter-options" role="group" aria-label="Kategori türü">
              <button type="button" aria-pressed={!draft} onClick={() => setDraft('')}>Tümü</button>
              {kinds.map((kind) => <button key={kind} className="category-filter-option" type="button" aria-pressed={draft === kind} onClick={() => setDraft(kind)}><CategoryArt kind={kind} />{labels[kind]}</button>)}
            </div>
          </div>
          <footer><button type="button" className="transaction-filter-clear" onClick={() => setDraft('')}>Temizle</button><button className="account-primary">Uygula</button></footer>
        </form>
      )}
    </FilterFab>
  )
}

function CategoryDetail({ category, returnToList }: { category: Category; returnToList: () => void }) {
  const { data } = useWorkspace()
  const rows = data.transactions.filter((row) => row.categoryId === category.id)
  const budgetCount = data.budgets.filter((budget) => budget.categoryId === category.id).length
  const total = rows.reduce((sum, row) => sum + Math.abs(row.cents), 0)
  const path = `/kategoriler/${encodeURIComponent(category.id)}`

  return (
    <section className="movements transaction-detail category-detail" id="category-detail" aria-labelledby="category-detail-title">
      <header className="transaction-detail__header"><h2 id="category-detail-title" tabIndex={-1}>Kategori ayrıntısı</h2><button type="button" className="transaction-detail__back" onClick={returnToList}>Listeye dön</button></header>
      <div className={`account-detail__paper category-paper--${category.kind}`} aria-live="polite">
        <div className="account-detail__hero">
          <div><span className="account-detail__type">{labels[category.kind]}</span><h3>{category.name}</h3><p>{category.kind === 'expense' ? 'Toplam gider' : 'Toplam gelir'}</p><strong>{money(total)}</strong></div>
          <CategoryArt kind={category.kind} />
        </div>
        <dl className="account-detail__facts">
          <div><dt>İşlem sayısı</dt><dd>{rows.length}</dd></div>
          {category.kind === 'expense' && <div><dt>Bağlı bütçe</dt><dd>{budgetCount}</dd></div>}
          <div><dt>Kaynak</dt><dd>{category.default ? 'Varsayılan' : 'Kişisel'}</dd></div>
        </dl>
      </div>
      <div className="account-detail__actions workspace-actions">
        <Link to={`/islemler?kategori=${encodeURIComponent(category.id)}`}>Kategori işlemleri <span aria-hidden="true">↗</span></Link>
        {!category.default && <div className="workspace-actions"><WorkspaceDialogLink to={path}>Düzenle</WorkspaceDialogLink><WorkspaceDialogLink className="workspace-danger" to={`${path}/sil`}>Sil</WorkspaceDialogLink></div>}
      </div>
    </section>
  )
}

export function CategoriesPage() {
  const { data } = useWorkspace()
  const [params, setParams] = useSearchParams()
  const list = useRef<HTMLElement>(null)
  const query = params.get('q') ?? ''
  const requestedKind = params.get('tur')
  const kind = requestedKind === 'expense' || requestedKind === 'income' ? requestedKind : ''
  const selection = params.get('kategori')
  const needle = query.trim().toLocaleLowerCase('tr-TR')
  const matches = data.categories.filter((item) => (!kind || item.kind === kind)
    && `${item.name} ${labels[item.kind]}`.toLocaleLowerCase('tr-TR').includes(needle))
  const pages = Math.max(1, Math.ceil(matches.length / perPage))
  const selectedPage = Math.floor(matches.findIndex((item) => item.id === selection) / perPage) + 1
  const page = Math.min(Math.max(1, Math.trunc(Number(params.get('sayfa'))) || selectedPage || 1), pages)
  const visible = matches.slice((page - 1) * perPage, page * perPage)
  const category = visible.find((item) => item.id === selection) ?? visible[0]

  function change(values: Record<string, string>, keepPage = false) {
    const next = new URLSearchParams(params)
    if (!keepPage) {
      next.delete('kategori')
      next.delete('sayfa')
    }
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  function select(id: string) {
    change({ kategori: id }, true)
    if (window.matchMedia('(max-width: 840px)').matches) {
      const heading = document.getElementById('category-detail-title')
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <div className={`transaction-workspace category-workspace${category ? '' : ' transaction-workspace--empty'}`}>
      <section className="movements transaction-list category-list" aria-labelledby="category-list-title" ref={list}>
        <header className="transaction-list__header"><h2 id="category-list-title">Kategori listesi</h2>{data.categories.length > 0 && <CategoryFab>Yeni kategori</CategoryFab>}</header>
        {data.categories.length > 0 && <div className="transaction-toolbar account-toolbar">
          <label className="transaction-search">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M16.5 16.5 21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z" /></svg>
            <input type="search" aria-label="Kategori ara" placeholder="Kategori ara" value={query} onChange={(event) => change({ q: event.target.value })} />
          </label>
          <CategoryFilter value={kind} apply={(value) => change({ tur: value })} />
        </div>}
        {category ? (
          <div className="transaction-paper"><ul className="transaction-rows">
            {visible.map((item) => <li key={item.id}>
              <button type="button" className="transaction-row category-row" aria-pressed={item.id === category.id} aria-controls="category-detail" onClick={() => select(item.id)}>
                <CategoryIcon kind={item.kind} id={item.id} />
                <span className="transaction-row__copy"><strong>{item.name}</strong><small>{labels[item.kind]}</small></span>
                <span className="category-row__source">{item.default ? 'Varsayılan' : 'Kişisel'}</span>
              </button>
            </li>)}
          </ul></div>
        ) : (
          <div className="transaction-empty-state category-empty">
            <div className="category-empty__icons">{kinds.map((item) => <CategoryIcon key={item} kind={item} />)}</div>
            <h3>{data.categories.length ? 'Eşleşen kategori bulunamadı' : 'Henüz kategori yok'}</h3>
            {data.categories.length ? <button type="button" className="workspace-secondary" onClick={() => change({ q: '', tur: '' })}>Arama ve filtreyi temizle</button> : <CategoryFab>İlk kategoriyi ekle</CategoryFab>}
          </div>
        )}
        {pages > 1 && <nav className="transaction-pages" aria-label="Kategori sayfaları">
          <button type="button" disabled={page === 1} onClick={() => change({ sayfa: String(page - 1), kategori: '' }, true)}>Önceki</button>
          <span aria-live="polite">{page} / {pages}</span>
          <button type="button" disabled={page === pages} onClick={() => change({ sayfa: String(page + 1), kategori: '' }, true)}>Sonraki</button>
        </nav>}
      </section>
      {category && <CategoryDetail category={category} returnToList={() => list.current?.querySelector<HTMLElement>('.category-row[aria-pressed="true"]')?.focus()} />}
    </div>
  )
}

export function CategoryDialogRoute({ action }: { action: DialogAction }) {
  const { data, save: saveRecord, remove: removeRecord } = useWorkspace()
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const background = workspaceDialogBackground(location)
  const category = data.categories.find((item) => item.id === id)
  const [name, setName] = useState(category?.name ?? '')
  const [kind, setKind] = useState<Direction>(category?.kind ?? 'expense')
  const [error, setError] = useState('')
  const finished = useRef(false)
  const linked = Boolean(category && (data.transactions.some((row) => row.categoryId === category.id) || data.budgets.some((budget) => budget.categoryId === category.id)))
  const missing = action !== 'create' && !category
  const locked = action !== 'create' && Boolean(category?.default)
  const blocked = missing || locked || (action === 'remove' && linked)
  const titles = { create: 'Yeni kategori', edit: 'Kategoriyi düzenle', remove: 'Kategoriyi sil' }
  const title = missing ? 'Kategori bulunamadı' : locked ? 'Varsayılan kategori' : titles[action]
  const descriptions = {
    create: 'Kategori adını gir ve işlem türünü seç.',
    edit: linked ? 'Bu kategori bir işlem veya bütçeye bağlı. Adını değiştirebilirsin.' : 'Kategori adını veya türünü güncelle.',
    remove: linked ? 'İşlem veya bütçeye bağlı kategoriler silinemez.' : 'Bu kategori listeden kaldırılacak.',
  }
  const description = missing ? 'Bu kategori artık listede görünmüyor.' : locked ? 'Varsayılan kategoriler düzenleme ve silmeye kapalı.' : descriptions[action]

  function close() {
    if (finished.current) return
    finished.current = true
    if (background && location.state?.background === background) navigate(-1)
    else navigate({ pathname: '/kategoriler', search: background?.search ?? '' }, { replace: true })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (finished.current || blocked) return
    const value = name.trim()
    if (!value) return setError('Kategori adını gir.')
    const nextKind = linked && category ? category.kind : kind
    if (data.categories.some((item) => item.id !== category?.id && item.kind === nextKind && item.name.toLocaleLowerCase('tr-TR') === value.toLocaleLowerCase('tr-TR'))) {
      return setError('Bu türde aynı adlı kategori var.')
    }
    finished.current = true
    try {
      const record = await saveRecord<Category>('kategoriler', { name: value, kind: nextKind }, category?.id)
      navigate('/kategoriler?kategori=' + encodeURIComponent(record.id), { replace: true })
    } catch (failure) {
      finished.current = false
      setError(failure instanceof Error ? failure.message : 'Kategori kaydedilemedi.')
    }
  }

  async function remove() {
    if (finished.current || !category || blocked) return
    finished.current = true
    try {
      await removeRecord('kategoriler', category.id)
    } catch (failure) {
      finished.current = false
      setError(failure instanceof Error ? failure.message : 'Kategori silinemedi.')
      return
    }
    const query = new URLSearchParams(background?.search)
    if (query.get('kategori') === category.id) query.delete('kategori')
    navigate({ pathname: '/kategoriler', search: query.toString() }, { replace: true })
  }

  return (
    <WorkspaceDialog action={action} title={title} description={description} close={close} artStyle="object" artUrl={categoryArt[kind]}>
      {blocked ? <footer className="entry-dialog__actions"><button className="account-primary" onClick={close}>Kategorilere dön</button></footer> :
        action === 'remove' && category ? <>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="entry-delete-summary"><strong>{category.name}</strong><small>{labels[category.kind]}</small></div>
          <footer className="entry-dialog__actions"><button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button><button type="button" className="entry-dialog__danger" onClick={remove}>Kategoriyi sil</button></footer>
        </> : <form className="workspace-form entry-editor category-editor" onSubmit={save}>
          <label>Kategori adı<input value={name} onChange={(event) => { setName(event.target.value); setError('') }} placeholder="Ör. Eğitim, sağlık" maxLength={45} required /></label>
          <fieldset className="account-type-options" disabled={linked}>
            <legend>Kategori türü</legend>
            {kinds.map((item) => <label key={item} className={`account-type-option category-art--${item}`}>
              <input type="radio" name="category-kind" checked={kind === item} onChange={() => { setKind(item); setError('') }} />
              <CategoryArt kind={item} /><span>{labels[item]}</span>
            </label>)}
          </fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <footer className="entry-dialog__actions"><button type="button" className="workspace-secondary" onClick={close}>Vazgeç</button><button className="account-primary">{category ? 'Değişiklikleri kaydet' : 'Kategoriyi oluştur'}</button></footer>
        </form>}
    </WorkspaceDialog>
  )
}
