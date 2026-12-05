import { useEffect, useRef, useState, type FormEvent } from 'react'
import { readAdminSummary, saveDefaultCategory } from './admin-api'
import incomeArt from './category-objects/income.webp'
import expenseArt from './category-objects/expense.webp'
import { useWorkspace, type Category, type Direction } from './workspace-data'
import './admin-workspace.css'

const labels = { income: 'Gelir', expense: 'Gider' } as const
const artByKind = { income: incomeArt, expense: expenseArt } as const
const filters = [
  { value: '', label: 'Tümü' },
  { value: 'expense', label: 'Gider' },
  { value: 'income', label: 'Gelir' },
] as const
const integer = new Intl.NumberFormat('tr-TR')

function AdminSummary({ categories }: { categories: Category[] }) {
  const [userCount, setUserCount] = useState<number>()
  const [failed, setFailed] = useState(false)
  const incomeCount = categories.filter((category) => category.kind === 'income').length

  useEffect(() => {
    const request = new AbortController()
    readAdminSummary(request.signal)
      .then((summary) => setUserCount(summary.kullanici_sayisi))
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [])

  return (
    <section className="admin-summary" aria-labelledby="admin-summary-title">
      <div className="admin-summary__intro">
        <div className="admin-summary__privacy">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M6 10V8a6 6 0 1 1 12 0v2M4 10h16v11H4zM12 14v3"/></svg>
          Yalnızca yönetici
        </div>
        <h2 id="admin-summary-title">Yönetim özeti</h2>
        <p>Kullanıcı istatistiklerini anonim olarak görün ve varsayılan kategorileri yönetin.</p>
      </div>
      <dl className="admin-summary__numbers">
        <div>
          <dt>Kullanıcı</dt>
          <dd>{typeof userCount === 'number' ? integer.format(userCount) : failed ? '—' : '…'}</dd>
          <small>{failed ? 'Özet alınamadı' : 'Kayıtlı kullanıcı hesabı'}</small>
        </div>
        <div>
          <dt>Varsayılan kategori</dt>
          <dd>{integer.format(categories.length)}</dd>
          <small>{integer.format(incomeCount)} gelir · {integer.format(categories.length - incomeCount)} gider</small>
        </div>
      </dl>
    </section>
  )
}

export function AdminPage() {
  const { data, update } = useWorkspace()
  const categories = data.adminDefaults
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Direction | ''>('')
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Direction>('expense')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRequest = useRef(false)
  const field = useRef<HTMLInputElement>(null)
  const normalized = query.trim().toLocaleLowerCase('tr-TR')
  const visible = categories.filter((category) => (!filter || category.kind === filter) && category.name.toLocaleLowerCase('tr-TR').includes(normalized))

  function openEditor(category: Category | null) {
    setEditing(category)
    setName(category?.name ?? '')
    setKind(category?.kind ?? 'expense')
    setError('')
    setNotice('')
    field.current?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingRequest.current) return
    const value = name.trim()
    if (!value) return setError('Kategori adını gir.')
    if (categories.some((category) => category.id !== editing?.id && category.kind === kind && category.name.toLocaleLowerCase('tr-TR') === value.toLocaleLowerCase('tr-TR'))) {
      return setError('Bu türde aynı adlı kategori var.')
    }
    savingRequest.current = true
    setSaving(true)
    setError('')
    try {
      const record = await saveDefaultCategory(value, kind, editing?.id)
      function insertOrReplace(items: Category[]) {
        return items.some((category) => category.id === record.id)
          ? items.map((category) => category.id === record.id ? record : category)
          : [...items, record]
      }
      update((current) => ({ ...current, adminDefaults: insertOrReplace(current.adminDefaults), categories: insertOrReplace(current.categories) }))
      setQuery('')
      setFilter('')
      openEditor(null)
      setNotice(editing ? 'Kategori güncellendi.' : 'Kategori eklendi.')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Kategori kaydedilemedi.')
    } finally {
      savingRequest.current = false
      setSaving(false)
    }
  }

  return (
    <div className="admin-workspace">
      <AdminSummary categories={categories} />
      <div className="admin-grid">
        <section className="admin-surface admin-directory" aria-labelledby="admin-directory-title">
          <header className="admin-directory__header">
            <h2 id="admin-directory-title">Varsayılan kategoriler</h2>
            <button type="button" className="admin-add" disabled={saving} onClick={() => openEditor(null)}><span aria-hidden="true">+</span> Yeni kategori</button>
          </header>
          <div className="admin-directory__tools">
            <label className="admin-search">
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"><path d="m16 16 5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z" /></svg>
              <input type="search" aria-label="Varsayılan kategorilerde ara" placeholder="Kategori ara" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <div className="admin-filters" role="group" aria-label="Kategori türü">
              {filters.map((option) => <button key={option.label} type="button" aria-pressed={filter === option.value} onClick={() => setFilter(option.value)}>{option.label}</button>)}
            </div>
          </div>
          <table className="admin-table">
            <thead><tr><th scope="col">Kategori</th><th scope="col">Tür</th><th scope="col"><span className="admin-visually-hidden">İşlem</span></th></tr></thead>
            <tbody>
              {visible.map((category) => (
                <tr key={category.id} className={editing?.id === category.id ? 'admin-table__selected' : ''}>
                  <th scope="row">{category.name}</th>
                  <td><span className={`admin-kind admin-kind--${category.kind}`}><span aria-hidden="true">{category.kind === 'income' ? '↗' : '↘'}</span>{labels[category.kind]}</span></td>
                  <td className="admin-table__edit"><button type="button" disabled={saving} aria-label={`${category.name} kategorisini düzenle`} onClick={() => openEditor(category)}>Düzenle</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && <div className="admin-directory__empty"><p>Eşleşen kategori bulunamadı.</p><button type="button" className="workspace-secondary" onClick={() => { setQuery(''); setFilter('') }}>Filtreleri temizle</button></div>}
        </section>
        <section className="admin-surface admin-editor" aria-labelledby="admin-editor-title">
          <h2 id="admin-editor-title">{editing ? 'Kategoriyi düzenle' : 'Yeni kategori'}</h2>
          <form className="workspace-form" onSubmit={submit}>
            <label>Kategori adı<input ref={field} value={name} placeholder="Ör. Sağlık" onChange={(event) => { setName(event.target.value); setError(''); setNotice('') }} readOnly={saving} maxLength={45} required /></label>
            <fieldset className="admin-editor__types" disabled={saving}>
              <legend>İşlem türü</legend>
              {(Object.keys(labels) as Direction[]).map((item) => <label key={item} className={`admin-type-option admin-type-option--${item}`}>
                <input type="radio" name="default-category-kind" checked={kind === item} onChange={() => { setKind(item); setError(''); setNotice('') }} />
                <img src={artByKind[item]} alt="" width={480} height={480} />
                <span>{labels[item]}</span>
              </label>)}
            </fieldset>
            {error && <p className="form-error" role="alert">{error}</p>}
            {notice && <p className="admin-editor__notice" role="status">{notice}</p>}
            <div className="admin-editor__actions">
              <button className="account-primary" disabled={saving}>{editing ? 'Değişiklikleri kaydet' : 'Kategori ekle'}</button>
              {editing && <button type="button" className="workspace-secondary" disabled={saving} onClick={() => openEditor(null)}>Vazgeç</button>}
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
