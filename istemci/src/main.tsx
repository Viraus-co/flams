import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import heroImage from './hero.webp'
import logoImage from './flams-logo.png'
import budgetImage from './budget.webp'
import './style.css'
import { AuthCard, Dashboard } from './account'
import { api } from './api'
import type { AuthUser } from './protected-route'

const features = [
  {
    id: 'islemler',
    icon: 'wallet',
    title: 'Gelir ve gider',
    description: 'Günlük işlemlerini kaydet, paranı tek yerden takip et.',
  },
  {
    id: 'butce',
    icon: 'target',
    title: 'Aylık bütçe',
    description: 'Kategorilere limit koy, ay boyunca ne kadar kaldığını gör.',
  },
  {
    id: 'analiz',
    icon: 'bars',
    title: 'Harcama analizi',
    description: 'Harcama dağılımını gör, bütçendeki değişimleri fark et.',
  },
] as const

const exampleMonths = {
  Kasım: { income: 32000, categories: [['Ev ve faturalar', 9700], ['Market', 5250], ['Ulaşım', 1950]] as const },
  Aralık: { income: 34500, categories: [['Ev ve faturalar', 10200], ['Market', 4700], ['Ulaşım', 1630]] as const },
}
type ExampleMonthKey = keyof typeof exampleMonths

const currency = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 0,
})

const questions = [
  ['Flams hesabında neleri takip edebilirim?', 'Gelir ve giderlerini kaydedebilir, toplam bakiyeni ve işlem geçmişini genel bakış ekranından takip edebilirsin.'],
  ['Banka hesabı veya kart bağlamam gerekiyor mu?', 'Hayır. Gelir ve gider kayıtlarını kendin eklersin. Flams kart bilgisi istemez.'],
] as const

function Brand() {
  return (
    <a className="brand" href="#baslangic" aria-label="Flams ana sayfa">
      <span className="brand__mark" aria-hidden="true" style={{ backgroundImage: `url(${logoImage})` }}></span>
      <span>flams<span className="brand__period">.</span></span>
    </a>
  )
}

function MonthlyBudget() {
  const limit = 20000
  const spent = exampleMonths.Aralık.categories.reduce((total, [, amount]) => total + amount, 0)

  return (
    <section className="landing-section budget-section" id="butce" aria-labelledby="budget-title">
      <div className="budget-art">
        <img src={budgetImage} alt="" width="1024" height="1024" loading="lazy" />
        <div className="budget-readout">
          <div className="budget-readout__label"><span>Aralık bütçesi</span></div>
          <strong>{currency.format(limit - spent)} kaldı</strong>
          <meter min={0} max={limit} value={spent} aria-label="Aylık bütçeden harcanan tutar" />
          <div className="budget-readout__amount"><span>{currency.format(spent)} harcandı</span><span>{currency.format(limit)} limit</span></div>
        </div>
      </div>
      <div className="section-copy">
        <p className="section-kicker">Aylık bütçe</p>
        <h2 id="budget-title">Ay başlamadan<br />planını yap.</h2>
        <p>Kira, market ve ulaşım gibi harcamalarına ay başında pay ayır. Her kategoriye ne kadar harcadığını ve ayı tamamlamak için ne kadar bütçen kaldığını gör.</p>
        <a className="text-link" href="#analiz">Harcama dağılımını incele <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  )
}

function SpendingBreakdown() {
  const [month, setMonth] = useState<ExampleMonthKey>('Aralık')
  const { income, categories } = exampleMonths[month]
  const expenses = categories.reduce((total, [, amount]) => total + amount, 0)

  return (
    <section className="landing-section analysis-section" id="analiz" aria-labelledby="analysis-title">
      <div className="section-copy">
        <p className="section-kicker">Harcama analizi</p>
        <h2 id="analysis-title">Paranın nereye<br />gittiğini gör.</h2>
        <p>Hangi kategorinin bütçende en büyük payı aldığını gör ve aylar arasındaki değişimi karşılaştır.</p>
      </div>
      <div className="analysis-card">
        <div className="analysis-card__header">
          <h3>Harcama dağılımı</h3>
          <div className="month-switch" role="group" aria-label="Analiz ayı">
            {(Object.keys(exampleMonths) as ExampleMonthKey[]).map((name) => (
              <button type="button" aria-pressed={month === name} key={name} onClick={() => setMonth(name)}>{name}</button>
            ))}
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <dl className="analysis-card__totals" id="islemler">
            <div><dt>Gelir</dt><dd>{currency.format(income)}</dd></div>
            <div><dt>Gider</dt><dd>{currency.format(expenses)}</dd></div>
            <div><dt>Kalan</dt><dd>{currency.format(income - expenses)}</dd></div>
          </dl>
          <ul className="analysis-card__categories">
            {categories.map(([name, amount]) => (
              <li key={name}>
                <div><span>{name}</span><strong>{currency.format(amount)}</strong></div>
                <meter min={0} max={expenses} value={amount} aria-label={`${name}, toplam gider içindeki payı`} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

interface LandingProps {
  openAuth: (event: MouseEvent<HTMLAnchorElement>) => void
  account: AuthUser | null
  goDashboard?: (event: MouseEvent<HTMLAnchorElement>) => void
}

function Landing({ openAuth, account, goDashboard }: LandingProps) {
  return (
    <main className="page" id="baslangic">
      <div className="frame">
        <div className="frame__top" aria-hidden="true"><i></i><i></i><i></i></div>
        <section className="hero" aria-labelledby="hero-title">
          <img className="hero__image" src={heroImage} alt="" fetchPriority="high" />
          <header className="hero__header">
            <Brand />
            <nav className="hero__nav" aria-label="Ana menü">
              <a href="#ozellikler">Özellikler</a>
              <a href="#butce">Bütçe</a>
              <a href="#analiz">Analiz</a>
            </nav>
            <div className="hero-auth">
              {account ? (
                <a className="hero-auth__sign-up" href="/ozet" onClick={goDashboard}>Panele git</a>
              ) : (
                <>
                  <a className="hero-auth__sign-in" href="?sayfa=giris" onClick={openAuth}>Giriş yap</a>
                  <a className="hero-auth__sign-up" href="?sayfa=kayit" onClick={openAuth}>Kayıt ol</a>
                </>
              )}
            </div>
          </header>
          <div className="hero__content">
            <p className="hero__eyebrow"><span aria-hidden="true"></span>Kişisel bütçe takibi</p>
            <h1 id="hero-title">Paranı tanı.<br />Bütçeni yönet.</h1>
            <p className="hero__description">Gelirini ve harcamalarını tek yerden takip et. Paran nereye gidiyor, her ay net bir şekilde gör.</p>
            {account ? (
              <a className="hero__button" href="/ozet" onClick={goDashboard}>
                Panele git <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <a className="hero__button" href="#ozellikler">
                Özellikleri keşfet <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        </section>
      </div>
      <section className="features" id="ozellikler" aria-label="Flams özellikleri">
        {features.map(({ id, icon, title, description }) => (
          <a className="feature" href={`#${id}`} key={id}>
            <span className="feature__icon" aria-hidden="true"><i className={icon}></i></span>
            <div><h2>{title}</h2><p>{description}</p></div>
          </a>
        ))}
      </section>
      <MonthlyBudget />
      <SpendingBreakdown />
      <section className="landing-section faq" id="sorular" aria-labelledby="faq-title">
        <div className="section-copy">
          <p className="section-kicker">Flams hesabı</p>
          <h2 id="faq-title">Sık sorulanlar</h2>
        </div>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="closing" aria-labelledby="closing-title">
        <div>
          <h2 id="closing-title">{account ? 'Bütçen seni bekliyor.' : 'Bütçeni takip etmeye başla.'}</h2>
          <p>{account ? `${account.name} hesabıyla oturumun açık.` : 'Gelirini ve harcamalarını kendi Flams hesabında kaydet.'}</p>
        </div>
        <div className="closing-auth">
          {account ? (
            <a className="hero__button closing__button" href="/ozet" onClick={goDashboard}>Panele git <span aria-hidden="true">↗</span></a>
          ) : (
            <>
              <a className="hero-auth__sign-in" href="?sayfa=giris" onClick={openAuth}>Giriş yap</a>
              <a className="hero__button closing__button" href="?sayfa=kayit" onClick={openAuth}>Kayıt ol <span aria-hidden="true">↗</span></a>
            </>
          )}
        </div>
      </section>
      <footer className="footer">
        <Brand />
        <nav aria-label="Alt menü">
          <a href="#ozellikler">Özellikler</a>
          <a href="#analiz">Analiz</a>
          <a href="#sorular">Sık sorulanlar</a>
        </nav>
        <a className="footer__top" href="#baslangic">Başa dön <span aria-hidden="true">↑</span></a>
      </footer>
    </main>
  )
}

type AuthMode = 'giris' | 'kayit' | null

function readAuthMode(search?: string): AuthMode {
  const mode = new URLSearchParams(search ?? window.location.search).get('sayfa')
  return mode === 'giris' || mode === 'kayit' ? mode : null
}

function FlamsHome({ search, goDashboard }: { search?: string; goDashboard?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const [mode, setMode] = useState<AuthMode>(() => readAuthMode(search))
  const [account, setAccount] = useState<AuthUser | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  useEffect(() => {
    setMode(readAuthMode(search))
  }, [search])

  useEffect(() => {
    if (window.location.protocol === 'file:') return
    const controller = new AbortController()
    api<AuthUser>('auth/ben', { signal: controller.signal })
      .then((user) => setAccount(user))
      .catch(() => setAccount(null))
    return () => controller.abort()
  }, [])

  useEffect(() => {
    function restoreLocation() {
      setMode(readAuthMode())
    }
    window.addEventListener('popstate', restoreLocation)
    return () => window.removeEventListener('popstate', restoreLocation)
  }, [])

  useEffect(() => {
    const node = dialog.current
    document.title = mode === 'giris' ? 'Giriş yap — Flams' : mode === 'kayit' ? 'Kayıt ol — Flams' : 'Flams — Kişisel bütçe takibi'
    if (!node) return
    if (mode) {
      if (!node.open) node.showModal()
      node.querySelector<HTMLElement>('#auth-title')?.focus({ preventScroll: true })
    } else if (node.open) {
      node.close()
    }
  }, [mode])

  function updateAuth(event: MouseEvent<HTMLAnchorElement>) {
    if (window.location.protocol === 'file:') return
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const next = new URL(event.currentTarget.href).searchParams.get('sayfa')
    if (next !== 'giris' && next !== 'kayit') return
    const location = new URL(window.location.href)
    location.searchParams.set('sayfa', next)
    if (mode) {
      window.history.replaceState(window.history.state, '', location)
    } else {
      opener.current = event.currentTarget
      window.history.pushState({ flamsAuth: true }, '', location)
    }
    setMode(next)
  }

  function closeAuth() {
    if (!mode) return
    if (window.history.state?.flamsAuth) {
      window.history.back()
    } else {
      const location = new URL(window.location.href)
      location.searchParams.delete('sayfa')
      if (location.protocol === 'file:') {
        window.location.replace(location)
        return
      }
      window.history.replaceState(window.history.state, '', location)
      setMode(null)
    }
  }

  function closeFromBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) closeAuth()
  }

  return (
    <>
      <Landing openAuth={updateAuth} account={account} goDashboard={goDashboard} />
      <dialog
        className="auth-modal"
        ref={dialog}
        aria-labelledby="auth-title"
        onCancel={(event) => { event.preventDefault(); closeAuth() }}
        onClick={closeFromBackdrop}
        onClose={() => opener.current?.focus({ preventScroll: true })}
      >
        {mode && <AuthCard key={mode} register={mode === 'kayit'} close={closeAuth} switchMode={updateAuth} />}
      </dialog>
    </>
  )
}

function HomeRoute() {
  const { search } = useLocation()
  const navigate = useNavigate()
  function goDashboard(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate('/ozet')
  }
  return new URLSearchParams(search).get('sayfa') === 'panel' ? <Navigate replace to="/ozet" /> : <FlamsHome search={search} goDashboard={goDashboard} />
}

const rootElement = document.getElementById('root')
if (rootElement) {
  createRoot(rootElement).render(window.location.protocol === 'file:' ? <FlamsHome /> : (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/giris" element={<Navigate replace to="/?sayfa=giris" />} />
        <Route path="/kayit" element={<Navigate replace to="/?sayfa=kayit" />} />
        <Route path="/*" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  ))
}
