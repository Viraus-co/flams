import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { transactionCategories } from '../src/transaction-categories.js'
import { initialCategories } from '../src/category-defaults.js'

const deriveKey = promisify(scrypt)
const sessionDuration = 7 * 24 * 60 * 60
const sessionName = 'flams_session'
const databasePath = process.env.FLAMS_DATA_PATH ?? fileURLToPath(new URL('../.flams-data/accounts.sqlite', import.meta.url))
const invalidLogin = 'E-posta adresi veya parola hatalı.'
const passwordSalt = randomBytes(16).toString('hex')
const hashToken = (value) => createHash('sha256').update(value).digest('hex')

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function reply(res, status, value, cookie) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(cookie && { 'Set-Cookie': cookie }),
  })
  res.end(JSON.stringify(value))
}

function sessionCookie(value, maxAge, secure) {
  return `${sessionName}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`
}

async function readInput(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) {
    throw new RequestError(415, 'İstek biçimi geçersiz.')
  }

  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > 8192) break
    chunks.push(chunk)
  }
  if (size > 8192) throw new RequestError(413, 'İstek çok büyük.')

  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error()
    return value
  } catch {
    throw new RequestError(400, 'İstek biçimi geçersiz.')
  }
}

function credentials(input, registration) {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
  const password = typeof input.password === 'string' ? input.password : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      Buffer.byteLength(password, 'utf8') > 256 || password.length < 1) {
    throw new RequestError(400, registration ? 'Geçerli bir e-posta ve parola gir.' : invalidLogin)
  }
  if (registration && password.length < 8) throw new RequestError(400, 'Parolan en az 8 karakter olmalı.')
  return { email, password }
}

function transaction(input) {
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  const { cents, kind, category } = input
  if (!title || title.length > 80 || !transactionCategories.includes(category) ||
      !['income', 'expense'].includes(kind) || !Number.isSafeInteger(cents) || cents < 1 || cents > 999999999) {
    throw new RequestError(400, 'İşlem bilgilerini ve tutarı kontrol et.')
  }
  return { title, category, cents: kind === 'expense' ? -cents : cents }
}

export function flamsAccounts() {
  let database
  const authAttempts = new Map()

  function configure(server) {
    mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 })
    database = new DatabaseSync(databasePath)
    database.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        salt TEXT NOT NULL, hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'kullanici' CHECK (role IN ('kullanici', 'yonetici'))
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id),
        valid_until INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id),
        title TEXT NOT NULL, category TEXT NOT NULL, cents INTEGER NOT NULL, recorded_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS transactions_account ON transactions(account_id, recorded_at DESC);
      CREATE TABLE IF NOT EXISTS default_categories (
        id TEXT PRIMARY KEY, ad TEXT NOT NULL, ad_key TEXT NOT NULL,
        tur TEXT NOT NULL CHECK (tur IN ('gelir', 'gider')), UNIQUE (ad_key, tur)
      );
    `)
    database.exec('BEGIN IMMEDIATE')
    try {
      if (!database.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get('accounts', 'role')) {
        database.exec("ALTER TABLE accounts ADD COLUMN role TEXT NOT NULL DEFAULT 'kullanici' CHECK (role IN ('kullanici', 'yonetici'))")
      }
      const seed = database.prepare('INSERT INTO default_categories (id, ad, ad_key, tur) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING')
      for (const category of initialCategories) {
        seed.run(category.id, category.name, category.name.toLocaleLowerCase('tr-TR'), category.kind === 'income' ? 'gelir' : 'gider')
      }
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
    server.httpServer?.once('close', () => database.close())
    server.middlewares.use('/api', (req, res) => {
      handle(req, res).catch((error) => {
        if (!res.writableEnded && !res.destroyed) {
          reply(res, error.status || 500, { error: error.status ? error.message : 'İşlem tamamlanamadı.' })
        }
        if (!error.status) server.config.logger.error('Flams API: beklenmeyen sunucu hatası.')
      })
    })
  }

  function throttle(address, route, now) {
    for (const [key, attempt] of authAttempts) {
      if (attempt.until <= now) authAttempts.delete(key)
    }
    const key = `${address}:${route}`
    const attempt = authAttempts.get(key) ?? { count: 0, until: now + 60000 }
    if (attempt.count >= 12) throw new RequestError(429, 'Çok fazla deneme yapıldı. Bir dakika sonra tekrar dene.')
    attempt.count += 1
    authAttempts.set(key, attempt)
  }

  function createSession(res, accountID, now, secure) {
    const token = randomBytes(32).toString('hex')
    database.prepare('DELETE FROM sessions WHERE valid_until <= ?').run(now)
    database.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hashToken(token), accountID, now + sessionDuration * 1000)
    reply(res, 200, { ok: true }, sessionCookie(token, sessionDuration, secure))
  }

  function getTransactions(accountID) {
    return database.prepare(`SELECT id, title, category, cents, recorded_at AS recordedAt
      FROM transactions WHERE account_id = ? ORDER BY recorded_at DESC, id DESC`).all(accountID)
  }

  async function handle(req, res) {
    const route = req.url.split('?')[0]
    const requestTime = Date.now()
    const secure = Boolean(req.socket.encrypted)
    if (['POST', 'PUT'].includes(req.method) && req.headers.origin !== `${secure ? 'https' : 'http'}://${req.headers.host}`) {
      throw new RequestError(403, 'İstek doğrulanamadı.')
    }

    const session = req.headers.cookie?.match(/(?:^|;\s*)flams_session=([a-f\d]{64})(?:;|$)/)?.[1]
    const sessionHash = session ? hashToken(session) : null

    if (req.method === 'POST' && route === '/logout') {
      if (sessionHash) database.prepare('DELETE FROM sessions WHERE token = ?').run(sessionHash)
      return reply(res, 200, { ok: true }, sessionCookie('', 0, secure))
    }

    if (req.method === 'POST' && ['/register', '/login'].includes(route)) {
      throttle(req.socket.remoteAddress, route, requestTime)
      const input = await readInput(req)
      const registration = route === '/register'
      const { email, password } = credentials(input, registration)
      const account = database.prepare('SELECT id, salt, hash FROM accounts WHERE email = ?').get(email)
      if (!registration) {
        const key = await deriveKey(password, account?.salt ?? passwordSalt, 64)
        if (!account || !timingSafeEqual(key, Buffer.from(account.hash, 'hex'))) throw new RequestError(401, invalidLogin)
        if (sessionHash) database.prepare('DELETE FROM sessions WHERE token = ?').run(sessionHash)
        return createSession(res, account.id, requestTime, secure)
      }

      const name = typeof input.name === 'string' ? input.name.trim() : ''
      if (!name || name.length > 70) throw new RequestError(400, 'Adını ve soyadını gir.')
      const salt = randomBytes(16).toString('hex')
      const key = await deriveKey(password, salt, 64)
      const insert = database.prepare('INSERT OR IGNORE INTO accounts (name, email, salt, hash) VALUES (?, ?, ?, ?)')
      const result = insert.run(name, email, salt, key.toString('hex'))
      if (!result.changes) throw new RequestError(409, 'Bu e-posta adresiyle zaten bir hesap var.')
      if (sessionHash) database.prepare('DELETE FROM sessions WHERE token = ?').run(sessionHash)
      return createSession(res, result.lastInsertRowid, requestTime, secure)
    }

    const signedIn = sessionHash && database.prepare(`SELECT accounts.id, accounts.name, accounts.email, accounts.role AS rol
      FROM sessions JOIN accounts ON accounts.id = sessions.account_id
      WHERE sessions.token = ? AND sessions.valid_until > ?`).get(sessionHash, requestTime)
    if (!signedIn) throw new RequestError(401, 'Devam etmek için giriş yap.')

    if (req.method === 'GET' && route === '/overview') {
      return reply(res, 200, { account: signedIn, transactions: getTransactions(signedIn.id) })
    }
    if (req.method === 'GET' && route === '/kategoriler') {
      const rows = database.prepare('SELECT id, ad, tur, NULL AS kullanici_id FROM default_categories ORDER BY rowid').all()
      return reply(res, 200, rows)
    }
    if (req.method === 'GET' && route === '/yonetim/ozet') {
      if (signedIn.rol !== 'yonetici') throw new RequestError(403, 'Yönetici yetkisi gerekiyor.')
      const aggregate = database.prepare("SELECT COUNT(*) AS kullanici_sayisi FROM accounts WHERE role = 'kullanici'").get()
      return reply(res, 200, aggregate)
    }
    if (['POST', 'PUT'].includes(req.method) && route === '/yonetim/kategoriler') {
      if (signedIn.rol !== 'yonetici') throw new RequestError(403, 'Yönetici yetkisi gerekiyor.')
      const input = await readInput(req)
      const ad = typeof input.ad === 'string' ? input.ad.trim() : ''
      const { tur } = input
      const creating = req.method === 'POST'
      const id = creating ? randomUUID() : input.id
      if (!ad || ad.length > 45 || !['gelir', 'gider'].includes(tur) || typeof id !== 'string') {
        throw new RequestError(422, 'Kategori adını ve işlem türünü kontrol et.')
      }
      const adKey = ad.toLocaleLowerCase('tr-TR')
      if (!creating && !database.prepare('SELECT 1 FROM default_categories WHERE id = ?').get(id)) {
        throw new RequestError(404, 'Kategori bulunamadı.')
      }
      const result = creating
        ? database.prepare('INSERT INTO default_categories (id, ad, ad_key, tur) VALUES (?, ?, ?, ?) ON CONFLICT(ad_key, tur) DO NOTHING').run(id, ad, adKey, tur)
        : database.prepare('UPDATE OR IGNORE default_categories SET ad = ?, ad_key = ?, tur = ? WHERE id = ?').run(ad, adKey, tur, id)
      if (!result.changes) throw new RequestError(409, 'Bu türde aynı adlı kategori var.')
      return reply(res, creating ? 201 : 200, { id, ad, tur, kullanici_id: null })
    }
    if (req.method === 'POST' && route === '/transactions') {
      const record = transaction(await readInput(req))
      database.prepare(`INSERT INTO transactions (account_id, title, category, cents, recorded_at)
        VALUES (?, ?, ?, ?, ?)`).run(signedIn.id, record.title, record.category, record.cents, requestTime)
      return reply(res, 201, { transactions: getTransactions(signedIn.id) })
    }

    throw new RequestError(404, 'Bu işlem bulunamadı.')
  }

  return { name: 'flams-accounts', configureServer: configure, configurePreviewServer: configure }
}
