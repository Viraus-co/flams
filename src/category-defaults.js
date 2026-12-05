/** @type {{ id: string, name: string, kind: 'income' | 'expense', default: true }[]} */
export const initialCategories = [
  { id: 'market', name: 'Market', kind: 'expense', default: true },
  { id: 'ulasim', name: 'Ulaşım', kind: 'expense', default: true },
  { id: 'kira', name: 'Kira', kind: 'expense', default: true },
  { id: 'abonelik', name: 'Abonelik', kind: 'expense', default: true },
  { id: 'yeme', name: 'Yeme içme', kind: 'expense', default: true },
  { id: 'ofis', name: 'Ofis', kind: 'expense', default: true },
  { id: 'diger', name: 'Diğer', kind: 'expense', default: true },
  { id: 'gelir', name: 'Gelir', kind: 'income', default: true },
  { id: 'maas', name: 'Maaş', kind: 'income', default: true },
  { id: 'burs', name: 'Burs', kind: 'income', default: true },
]
