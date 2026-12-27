import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router'

export type UserRole = 'kullanici' | 'yonetici'
export type AuthUser = { id: string; name: string; email: string; rol: UserRole }

interface ProtectedRouteProps {
  account: AuthUser | null
  allowedRoles?: UserRole[]
  children: ReactNode
}

export function ProtectedRoute({ account, allowedRoles, children }: ProtectedRouteProps) {
  if (!account) {
    return <Navigate replace to="/?sayfa=giris" />
  }

  if (allowedRoles && !allowedRoles.includes(account.rol)) {
    return (
      <section className="workspace-panel protected-forbidden" role="alert" aria-labelledby="forbidden-title">
        <h2 className="workspace-panel__title" id="forbidden-title">Erişim yetkiniz yok (403)</h2>
        <p className="workspace-empty">Bu sayfayı yalnızca yönetici rolündeki hesaplar görüntüleyebilir.</p>
        <div className="workspace-actions protected-forbidden__actions">
          <Link to="/ozet">Genel bakışa dön</Link>
        </div>
      </section>
    )
  }

  return <>{children}</>
}
