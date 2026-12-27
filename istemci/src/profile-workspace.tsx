import { useState } from 'react'
import { Link } from 'react-router'
import bankArt from './account-objects/bank.webp'
import budgetArt from './budget-objects/default.webp'
import { errorText } from './api'
import type { AuthUser } from './protected-route'
import { deleteProfile } from './workspace-api'
import { useWorkspace } from './workspace-data'
import './profile-workspace.css'

export function ProfilePage({ account, initials, logout }: { account: AuthUser; initials: string; logout: () => Promise<void> }) {
  const { data } = useWorkspace()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const shortcuts = [
    { to: '/hesaplar', title: 'Hesaplarım', count: data.accounts.length, label: 'hesap', art: bankArt },
    { to: '/butceler', title: 'Bütçelerim', count: data.budgets.length, label: 'bütçe', art: budgetArt },
  ]

  async function removeAccount() {
    if (deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteProfile()
      window.location.replace('/')
    } catch (error) {
      setDeleteError(errorText(error))
      setDeleting(false)
    }
  }

  return (
    <div className="profile-workspace">
      <section className="profile-identity" aria-labelledby="profile-name">
        <div className="profile-identity__monogram" aria-hidden="true">{initials}</div>
        <div className="profile-identity__copy">
          <h2 id="profile-name">{account.name}</h2>
          <p>{account.email}</p>
        </div>
        <span className="profile-identity__role">{account.rol === 'yonetici' ? 'Yönetici' : 'Kişisel hesap'}</span>
      </section>

      <div className="profile-grid">
        <section className="profile-panel profile-shortcuts" aria-labelledby="profile-workspace-title">
          <h2 id="profile-workspace-title">Çalışma alanım</h2>
          <ul>
            {shortcuts.map((shortcut) => (
              <li key={shortcut.to}>
                <Link to={shortcut.to}>
                  <div className="profile-shortcut__image"><img src={shortcut.art} alt="" width={480} height={480} /></div>
                  <div><strong>{shortcut.title}</strong><span>{shortcut.count} {shortcut.label}</span></div>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="profile-panel profile-session" aria-labelledby="profile-session-title">
          <span className="profile-session__icon" aria-hidden="true">
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d="M8 10V7a4 4 0 1 1 8 0v3M5 10h14v11H5zM12 14v3" /></svg>
          </span>
          <div>
            <h2 id="profile-session-title">Oturum</h2>
            <p>Bu tarayıcıda oturumun açık.</p>
          </div>
          <button type="button" className="workspace-secondary" onClick={logout}>
            Çıkış yap
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10 5H5v14h5 M9 12h11m-4-4 4 4-4 4" /></svg>
          </button>
        </section>
      </div>

      <section className="profile-panel profile-danger" aria-labelledby="profile-danger-title">
        <div>
          <h2 id="profile-danger-title">Hesabı sil</h2>
          <p>Hesabını sildiğinde tüm hesapların, kişisel kategorilerin, işlemlerin ve bütçelerin veritabanından kalıcı olarak silinir.</p>
        </div>
        {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
        {confirmDelete ? (
          <div className="workspace-actions profile-danger__actions">
            <button type="button" className="workspace-secondary" disabled={deleting} onClick={() => setConfirmDelete(false)}>Vazgeç</button>
            <button type="button" className="workspace-danger profile-danger__confirm" disabled={deleting} onClick={removeAccount}>
              {deleting ? 'Siliniyor…' : 'Evet, hesabımı ve tüm verilerimi sil'}
            </button>
          </div>
        ) : (
          <button type="button" className="workspace-secondary profile-danger__trigger" onClick={() => setConfirmDelete(true)}>
            Hesabımı sil
          </button>
        )}
      </section>
    </div>
  )
}
