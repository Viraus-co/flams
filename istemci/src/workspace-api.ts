import { api } from './api'
import type { Account, Budget, Category, LedgerEntry, MonthlyReport, Workspace } from './workspace-data'

type CategoryPayload = Omit<Category, 'default'> & { userId: string | null }
type EntryPage = { items: LedgerEntry[]; total: number }

export function categoryFrom({ userId, ...row }: CategoryPayload): Category {
  return { ...row, default: userId === null }
}

export function readEntries(params: URLSearchParams, signal?: AbortSignal) {
  return api<EntryPage>(`islemler?${params}`, { signal })
}

export function exportEntriesUrl(params: URLSearchParams) {
  const query = params.toString()
  return query ? `/api/islemler/disa-aktar?${query}` : '/api/islemler/disa-aktar'
}

export function importEntriesCsv(file: File) {
  const body = new FormData()
  body.append('dosya', file)
  return api<{ imported: number }>('islemler/ice-aktar', { method: 'POST', body })
}

export function deleteProfile() {
  return api<void>('auth/ben', { method: 'DELETE' })
}

async function listEntries(signal?: AbortSignal) {
  const transactions: LedgerEntry[] = []
  for (let page = 1; ; page += 1) {
    const { items, total } = await readEntries(new URLSearchParams({ sayfa: String(page), boyut: '100' }), signal)
    transactions.push(...items)
    if (!items.length || transactions.length >= total) return transactions
  }
}

export async function readWorkspace(signal?: AbortSignal): Promise<Workspace> {
  const [accounts, categories, transactions, budgets] = await Promise.all([
    api<Account[]>('hesaplar', { signal }),
    api<CategoryPayload[]>('kategoriler', { signal }).then((rows) => rows.map(categoryFrom)),
    listEntries(signal),
    api<Budget[]>('butceler', { signal }),
  ])
  return { accounts, categories, transactions, budgets, adminDefaults: categories.filter((row) => row.default) }
}

export function readMonthlyReport(month: string, signal: AbortSignal) {
  return api<MonthlyReport>(`raporlar/aylik?ay=${encodeURIComponent(month)}`, { signal })
}
