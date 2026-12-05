import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { initialCategories } from './category-defaults.js'

export type Direction = 'income' | 'expense'
export type AccountType = 'cash' | 'bank' | 'credit'
export type Account = { id: string; name: string; type: AccountType; opening: number }
export type Category = { id: string; name: string; kind: Direction; default?: boolean }
export type LedgerEntry = { id: string; title: string; accountId: string; categoryId: string; cents: number; date: string; recordedAt: number; hasTime?: boolean }
export type Budget = { id: string; categoryId: string; month: string; limit: number }
type SourceEntry = { id: number; title: string; category: string; cents: number; recordedAt: number }
type Workspace = {
  accounts: Account[]
  categories: Category[]
  transactions: LedgerEntry[]
  budgets: Budget[]
  adminDefaults: Category[]
  sample: boolean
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
  return Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value))
}

function seed(source: SourceEntry[], sample: boolean): Workspace {
  const accounts: Account[] = [{ id: 'bank', name: 'Banka hesabım', type: 'bank', opening: 0 }]
  if (sample) accounts.push(
    { id: 'cash', name: 'Nakit cüzdan', type: 'cash', opening: 80000 },
    { id: 'credit', name: 'Kredi kartı', type: 'credit', opening: 0 },
  )
  const transactions = source.map((row) => {
    const kind = row.cents > 0 ? 'income' : 'expense'
    const categoryId = initialCategories.find((cat) => cat.name === row.category && cat.kind === kind)?.id
      ?? (kind === 'income' ? 'gelir' : 'diger')
    const accountId = !sample || kind === 'income' ? 'bank' : categoryId === 'yeme' ? 'cash' : 'credit'
    return { id: String(row.id), title: row.title, accountId, categoryId, cents: row.cents, date: isoDay(new Date(row.recordedAt)), recordedAt: row.recordedAt }
  })
  const month = transactions[0]?.date.slice(0, 7) ?? isoDay().slice(0, 7)
  const budgets = sample ? [
    { id: 'budget-market', categoryId: 'market', month, limit: 190000 },
    { id: 'budget-food', categoryId: 'yeme', month, limit: 55000 },
    { id: 'budget-subscription', categoryId: 'abonelik', month, limit: 70000 },
  ] : []
  return { accounts, categories: initialCategories, transactions, budgets, adminDefaults: initialCategories, sample }
}

function readWorkspace(key: string, initial: Workspace): Workspace {
  try {
    const item = localStorage.getItem(key)
    if (item) {
      const data = JSON.parse(item) as Workspace
      if (Array.isArray(data.accounts) && Array.isArray(data.categories) && Array.isArray(data.transactions)
        && Array.isArray(data.budgets) && Array.isArray(data.adminDefaults)) return data
    }
  } catch {
    return initial
  }
  return initial
}

const WorkspaceContext = createContext<{
  data: Workspace
  update: (change: (data: Workspace) => Workspace) => void
  storageError: boolean
} | null>(null)

export function WorkspaceProvider({ id, source, sample, defaults, children }: { id: number; source: SourceEntry[]; sample: boolean; defaults?: Category[]; children: ReactNode }) {
  const key = `flams-ui-v1-${id}`
  const [data, setData] = useState(() => {
    const stored = readWorkspace(key, seed(source, sample))
    if (!defaults) return stored
    return { ...stored, adminDefaults: defaults, categories: [...defaults, ...stored.categories.filter((category) => !category.default)] }
  })
  const current = useRef(data)
  const [storageError, setStorageError] = useState(false)

  function update(change: (data: Workspace) => Workspace) {
    const next = change(current.current)
    current.current = next
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    setData(next)
  }

  return <WorkspaceContext.Provider value={{ data, update, storageError }}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext)
  if (!workspace) throw new Error('Flams çalışma alanı yüklenmedi.')
  return workspace
}

export function accountBalance(account: Account, entries: LedgerEntry[]) {
  return entries.reduce((total, row) => row.accountId === account.id ? total + row.cents : total, account.opening)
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
