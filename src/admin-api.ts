import type { Category, Direction } from './workspace-data'

type CategoryPayload = { id: string | number; ad: string; tur: 'gelir' | 'gider'; kullanici_id: string | number | null }

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/${path}`, options)
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    const message = result?.detail ?? result?.error
    throw new Error(typeof message === 'string' ? message : 'İşlem tamamlanamadı.')
  }
  return response.json()
}

function categoryFrom(payload: CategoryPayload): Category {
  return { id: String(payload.id), name: payload.ad, kind: payload.tur === 'gelir' ? 'income' : 'expense', default: payload.kullanici_id === null }
}

export async function readDefaultCategories(signal: AbortSignal) {
  const rows = await request<CategoryPayload[]>('kategoriler', { signal })
  return rows.filter((row) => row.kullanici_id === null).map(categoryFrom)
}

export async function readAdminSummary(signal: AbortSignal) {
  return request<{ kullanici_sayisi: number }>('yonetim/ozet', { signal })
}

export async function saveDefaultCategory(name: string, kind: Direction, id?: string) {
  const payload = await request<CategoryPayload>('yonetim/kategoriler', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(id && { id }), ad: name, tur: kind === 'income' ? 'gelir' : 'gider' }),
  })
  return categoryFrom(payload)
}
