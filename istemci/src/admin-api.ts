import { api, jsonRequest } from './api'
import type { Category, Direction } from './workspace-data'
import { categoryFrom } from './workspace-api'

type CategoryPayload = Omit<Category, 'default'> & { userId: string | null }

export function readAdminSummary(signal: AbortSignal) {
  return api<{ userCount: number }>('yonetim/ozet', { signal })
}

export async function saveDefaultCategory(name: string, kind: Direction, id?: string) {
  const payload = await api<CategoryPayload>('yonetim/kategoriler', jsonRequest(id ? 'PUT' : 'POST', { ...(id && { id }), name, kind }))
  return categoryFrom(payload)
}
