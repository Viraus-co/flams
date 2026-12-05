export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/${path}`, options)
  if (response.status === 204) return undefined as T
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = result?.detail
    throw new ApiError(response.status, typeof detail === 'string' ? detail : 'İşlem tamamlanamadı. Girdi ve bağlantıyı kontrol et.')
  }
  return result as T
}

export function jsonRequest(method: 'POST' | 'PUT', body: object): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export function errorText(error: unknown) {
  return error instanceof ApiError ? error.message : 'Flams sunucusuna ulaşılamadı. Biraz sonra tekrar dene.'
}
