import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { api, errorText, jsonRequest } from './api'
import { readWorkspace } from './workspace-api'

export type Direction = 'income' | 'expense'
export type AccountType = 'cash' | 'bank' | 'credit'
export type Account = { id: string; name: string; type: AccountType; opening: number; balance: number }
export type Category = { id: string; name: string; kind: Direction; default?: boolean }
export type LedgerEntry = { id: string; title: string; accountId: string; categoryId: string; cents: number; date: string; recordedAt: number; hasTime: boolean }
export type Budget = { id: string; categoryId: string; month: string; limit: number }
export type MonthlyReport = {
  month: string; income: number; expense: number; net: number; spending: Record<string, number>
  budgets: { id: string; categoryId: string; limit: number; spent: number; percent: number }[]
}
export type Workspace = {
  accounts: Account[]
  categories: Category[]
  transactions: LedgerEntry[]
  budgets: Budget[]
  adminDefaults: Category[]
}

export const accountTypes = { cash: 'Nakit', bank: 'Banka kartı', credit: 'Kredi kartı' } as const
export const formatMoney = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })
export const money = (cents: number) => formatMoney.format(cents / 100)
export const toInputMoney = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')
export function parseMoney(value: string, allowZero = false) {
  const match = /^(\d{1,9})(?:[,.](\d{1,2}))?$/.exec(value.trim())
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents > 0 || allowZero ? cents : null
}

export function isoDay(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function validMonth(value: string | null): value is string {
  return Boolean(value && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value))
}

type Save = <T extends { id: string }>(path: string, record: object, id?: string) => Promise<T>
const WorkspaceContext = createContext<{
  data: Workspace
  save: Save
  remove: (path: string, id: string) => Promise<void>
  refresh: () => Promise<void>
  update: (change: (data: Workspace) => Workspace) => void
  syncError: string
} | null>(null)

export function WorkspaceProvider({ initial, children }: { initial: Workspace; children: ReactNode }) {
  const [data, setData] = useState(initial)
  const [syncError, setSyncError] = useState('')
  const active = useRef(false)

  async function mutate<T>(path: string, request: RequestInit) {
    if (active.current) throw new Error('Önceki kayıt işlemi tamamlanıyor.')
    active.current = true
    setSyncError('')
    try {
      const result = await api<T>(path, request)
      try {
        setData(await readWorkspace())
      } catch (error) {
        setSyncError(`Kayıt tamamlandı, ancak liste yenilenemedi. Sayfayı yenile. ${errorText(error)}`)
      }
      return result
    } finally {
      active.current = false
    }
  }

  const save: Save = (path, record, id) => mutate(id ? `${path}/${encodeURIComponent(id)}` : path, jsonRequest(id ? 'PUT' : 'POST', record))
  const remove = (path: string, id: string) => mutate<void>(`${path}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  async function refresh() {
    setSyncError('')
    try {
      setData(await readWorkspace())
    } catch (error) {
      setSyncError(`Liste yenilenemedi. Sayfayı yenile. ${errorText(error)}`)
    }
  }

  return <WorkspaceContext.Provider value={{ data, save, remove, refresh, update: setData, syncError }}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext)
  if (!workspace) throw new Error('Flams çalışma alanı yüklenmedi.')
  return workspace
}

export function sortedEntries(entries: LedgerEntry[]) {
  return [...entries].sort((left, right) => right.date.localeCompare(left.date) || right.recordedAt - left.recordedAt || right.id.localeCompare(left.id))
}

export function spendingByCategory(entries: LedgerEntry[], month: string) {
  const spending = new Map<string, number>()
  for (const entry of entries) {
    if (entry.cents < 0 && entry.date.startsWith(month)) spending.set(entry.categoryId, (spending.get(entry.categoryId) ?? 0) - entry.cents)
  }
  return spending
}
