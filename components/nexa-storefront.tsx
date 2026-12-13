'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import NexaAccountCard from '@/components/nexa-account-card'
import { formatIdr, type Account, type Rarity } from '@/lib/nexa-types'

const supportEmail = 'hello@nexa.id'
const filterOptions = [
  { value: 'all', label: 'All stock' },
  { value: 'legendary', label: 'Legendary' },
  { value: 'elite', label: 'Elite' },
  { value: 'budget', label: 'Under 200K' },
] as const

type FilterValue = (typeof filterOptions)[number]['value']

function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <a className="brand" href="#top" aria-label="NEXA home">
      <span className="brand-mark" aria-hidden="true">
        N<span>/</span>
      </span>
      <span className="brand-name">NEXA <i>/</i> STREET GARAGE</span>
      {footer ? <span className="sr-only">NEXA home</span> : null}
    </a>
  )
}

function Header({ stockCount }: { stockCount: number }) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="nav-wrap">
      <nav className="nav container" aria-label="Navigasi utama">
        <Brand />
        <div className={`nav-links${menuOpen ? ' is-open' : ''}`} id="primary-navigation">
          <a href="#inventory" onClick={() => setMenuOpen(false)}>
            Stock <span>{String(stockCount).padStart(2, '0')}</span>
          </a>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>FAQ</a>
        </div>
        <a className="nav-cta" href={`mailto:${supportEmail}`}>
          Contact pit <span aria-hidden="true">↗</span>
        </a>
        <button
          className={`mobile-menu${menuOpen ? ' is-open' : ''}`}
          type="button"
          aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>
      </nav>
    </header>
  )
}

function Hero({ garageCount }: { garageCount: number }) {
  return (
    <section className="hero container" aria-labelledby="hero-title">
      <div className="hero-copy">
        <div className="eyebrow"><span className="pulse-dot" /> NEXA / DIGITAL GARAGE / DROP 04</div>
        <h1 id="hero-title">GARAGE<br /><em>FULL SEND.</em></h1>
        <p className="hero-lede">
          Akun CarX Street yang udah siap bikin lobby panas. No grind. No drama.
          Tinggal login, pilih ride, lalu gas.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="#inventory">Lihat stok <span aria-hidden="true">↓</span></a>
          <a className="text-link" href="#how-it-works">Kenapa NEXA? <span aria-hidden="true">↗</span></a>
        </div>
        <div className="hero-footnote">
          <span>LIVE DROP</span> — {garageCount} garage masuk hari ini <strong>●</strong>
        </div>
      </div>
      <div className="hero-art-wrap" aria-label="Visual kendaraan street racing">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-glow hero-glow-one" aria-hidden="true" />
        <div className="hero-glow hero-glow-two" aria-hidden="true" />
        <div className="hero-art">
          <Image
            src="/nexa-hero.png"
            alt="Mobil street racing biru di terowongan kota malam"
            fill
            priority
            sizes="(max-width: 720px) 100vw, 60vw"
          />
        </div>
        <div className="hero-sticker sticker-top"><span>DROP</span><b>04</b></div>
        <div className="hero-sticker sticker-bottom"><span>STATUS</span><b><i /> READY</b></div>
        <span className="hero-coordinate">-06.1751° / 106.8650°</span>
      </div>
    </section>
  )
}

function Ticker() {
  const highlights = ['NO GRIND', 'INSTANT DELIVERY', 'RARE BUILDS', 'SAFE CHECKOUT']
  const repeated = [...highlights, ...highlights]

  return (
    <div className="ticker" aria-label="Keunggulan NEXA">
      <div className="ticker-track" aria-hidden="true">
        {repeated.map((item, index) => (
          <span className="ticker-item" key={`${item}-${index}`}>
            {item}<i>✳</i>
          </span>
        ))}
      </div>
    </div>
  )
}

function matchesFilter(account: Account, filter: FilterValue) {
  if (filter === 'all') return true
  if (filter === 'budget') return account.price < 200000
  return account.rarity === (filter as Rarity)
}

function Inventory({
  accounts,
  onOpen,
}: {
  accounts: Account[]
  onOpen: (account: Account) => void
}) {
  const [filter, setFilter] = useState<FilterValue>('all')
  const visibleAccounts = accounts.filter((account) => matchesFilter(account, filter))
  const availableCount = accounts.filter((account) => account.status === 'available').length
  const countFor = (value: FilterValue) =>
    value === 'all' ? accounts.length : accounts.filter((account) => matchesFilter(account, value)).length

  return (
    <section className="inventory-section container" id="inventory">
      <div className="section-heading">
        <div>
          <div className="eyebrow"><span className="section-number">01</span> AVAILABLE NOW</div>
          <h2>Pick your<br /><em>main character.</em></h2>
        </div>
        <p>Setiap akun sudah di-curate biar kamu bisa langsung fokus ke bagian paling seru: bikin jalanan jadi milikmu.</p>
      </div>
      <div className="inventory-toolbar">
        <div className="filter-label">FILTER BY <span aria-hidden="true">↘</span></div>
        <div className="filter-group" role="group" aria-label="Filter akun">
          {filterOptions.map((option) => (
            <button
              className={`filter-chip${filter === option.value ? ' active' : ''}`}
              data-filter={option.value}
              key={option.value}
              onClick={() => setFilter(option.value)}
              type="button"
              aria-pressed={filter === option.value}
            >
              {option.label}<span>{String(countFor(option.value)).padStart(2, '0')}</span>
            </button>
          ))}
        </div>
        <div className="stock-indicator">
          <i /> {String(availableCount).padStart(2, '0')} / {String(accounts.length).padStart(2, '0')} AVAILABLE
        </div>
      </div>
      <div className="inventory-grid" aria-live="polite" aria-atomic="false">
        {visibleAccounts.map((account, index) => (
          <NexaAccountCard account={account} index={index} key={account.id} onOpen={onOpen} />
        ))}
      </div>
      {visibleAccounts.length === 0 ? (
        <div className="empty-state">
          <span>NO GARAGE MATCH</span>
          <p>Filter itu terlalu strict. Coba balik ke All stock.</p>
        </div>
      ) : null}
    </section>
  )
}

function Manifesto() {
  return (
    <section className="manifesto container" id="how-it-works">
      <div className="manifesto-mark" aria-hidden="true">N<span>/</span></div>
      <div className="manifesto-copy">
        <div className="eyebrow"><span className="section-number">02</span> THE NEXA STANDARD</div>
        <h2>Bukan akun kosong.<br /><em>Ini shortcut buat flex.</em></h2>
        <p>Kami cari garage yang punya personality — mobil yang sudah dibangun, cash yang cukup, dan collection yang bikin kamu pengin screenshot. Kamu tinggal pilih, bayar, dan masuk ke jalanan.</p>
        <a href="#faq" className="text-link">See the fine print <span aria-hidden="true">↗</span></a>
      </div>
      <div className="manifesto-stats" aria-label="Info layanan NEXA">
        <div><strong>98%</strong><span>repeat buyers</span></div>
        <div><strong>10M+</strong><span>cash moved</span></div>
        <div><strong>15m</strong><span>avg delivery</span></div>
      </div>
    </section>
  )
}

function Process() {
  const steps = [
    { number: '01', icon: '⌁', title: 'Pilih garage', text: 'Scroll drop yang lagi available. Cek stat, lihat ride, pilih yang paling kamu banget.' },
    { number: '02', icon: '↗', title: 'Lock it in', text: 'Kirim ID akun dan pilih metode pembayaran yang paling nyaman buat kamu.' },
    { number: '03', icon: '✦', title: 'Hit the road', text: 'Detail akun dikirim langsung. Tinggal login dan mulai bikin highlight.' },
  ]

  return (
    <section className="process-section container">
      <div className="section-heading compact">
        <div>
          <div className="eyebrow"><span className="section-number">03</span> ZERO RACE, ZERO WAIT</div>
          <h2>From cart<br /><em>to car.</em></h2>
        </div>
        <p>Simple seperti ganti lane. Semua langkah jelas, semua status dikirim ke kamu.</p>
      </div>
      <div className="process-grid">
        {steps.map((step) => (
          <article className="process-card" key={step.number}>
            <span className="process-no">{step.number}</span>
            <div className="process-icon" aria-hidden="true">{step.icon}</div>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

function FinalCallToAction() {
  return (
    <section className="final-cta container">
      <div className="cta-grid-lines" aria-hidden="true" />
      <div className="eyebrow"><span className="pulse-dot" /> YOUR MOVE</div>
      <h2>READY TO<br /><em>MAKE NOISE?</em></h2>
      <a className="button button-primary" href="#inventory">Enter the garage <span aria-hidden="true">↗</span></a>
      <span className="cta-coordinate">NEXA® / 2026</span>
    </section>
  )
}

function Faq() {
  return (
    <section className="faq-section container" id="faq">
      <div className="faq-intro">
        <div className="eyebrow"><span className="section-number">04</span> NEED TO KNOW</div>
        <h2>Keep it<br /><em>clean.</em></h2>
        <p>Masih ada yang bikin kamu ragu? Kita jawab yang penting-penting di sini.</p>
      </div>
      <div className="faq-list">
        <details open>
          <summary>Gimana cara beli akun di NEXA?<span aria-hidden="true">+</span></summary>
          <div className="faq-answer">Pilih akun yang kamu suka, buka detailnya, lalu klik <strong>Secure this garage</strong>. Tim kami akan menghubungi kamu untuk konfirmasi username, pembayaran, dan pengiriman detail akun.</div>
        </details>
        <details>
          <summary>Berapa lama akun dikirim?<span aria-hidden="true">+</span></summary>
          <div className="faq-answer">Biasanya kurang dari 15 menit setelah pembayaran terverifikasi. Untuk jam sibuk, pit crew akan update statusnya lewat kanal chat yang kamu pilih.</div>
        </details>
        <details>
          <summary>Akun ini aman dan bisa langsung dipakai?<span aria-hidden="true">+</span></summary>
          <div className="faq-answer">Setiap listing melewati pengecekan basic sebelum tayang. Setelah serah terima, kami sarankan langsung mengganti password dan menyalakan recovery sesuai opsi yang tersedia di game.</div>
        </details>
        <details>
          <summary>Bisa request garage atau mobil tertentu?<span aria-hidden="true">+</span></summary>
          <div className="faq-answer">Bisa. Kirim request ke <a href={`mailto:${supportEmail}`}>{supportEmail}</a> dan pit crew akan kabari saat ada build yang mendekati wishlist kamu.</div>
        </details>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="footer container">
      <Brand footer />
      <p>Digital garages for digital speed.</p>
      <div className="footer-links">
        <a href={`mailto:${supportEmail}`}>Contact pit crew</a>
        <a href="#faq">FAQ</a>
        <a href="/admin">Stock manager</a>
        <span>© 2026 NEXA</span>
      </div>
    </footer>
  )
}

function AccountDialog({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (account && !dialog.open) dialog.showModal()
    if (!account && dialog.open) dialog.close()
  }, [account])

  const soldOut = account?.status === 'soldout'
  const subject = account ? `Join waitlist - ${account.title}` : ''
  const waitlistHref = `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}`
  const checkoutHref = account ? `/checkout/${account.id}` : '#'

  return (
    <dialog
      className="account-dialog"
      ref={dialogRef}
      aria-labelledby="modal-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {account ? (
        <section className="account-modal" aria-modal="true" role="document">
          <button className="modal-close" type="button" aria-label="Tutup detail" onClick={onClose}>×</button>
          <div className="modal-image">
            <Image src={account.image} alt={`Mobil street racing untuk akun ${account.title}`} fill sizes="(max-width: 720px) 100vw, 40vw" />
          </div>
          <div className="modal-body">
            <div className="modal-kicker">{account.code} / {account.rarityLabel} / {account.collection}</div>
            <h2 id="modal-title">{account.title}</h2>
            <p>{account.description}</p>
            <div className="modal-specs">
              {account.tags.map((tag) => <span key={tag}>{tag}</span>)}
            </div>
            <div className="modal-bottom">
              <strong>{formatIdr(account.price)}</strong>
              <a
                className={`button button-primary${soldOut ? ' is-disabled' : ''}`}
                href={soldOut ? waitlistHref : checkoutHref}
              >
                {soldOut ? 'Join waitlist' : 'Secure this garage'} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </section>
      ) : null}
    </dialog>
  )
}

export default function NexaStorefront({ accounts }: { accounts: Account[] }) {
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)

  return (
    <div className="site-shell" id="top">
      <div className="noise" aria-hidden="true" />
      <Header stockCount={accounts.length} />
      <main>
        <Hero garageCount={accounts.length} />
        <Ticker />
        <Inventory accounts={accounts} onOpen={setSelectedAccount} />
        <Manifesto />
        <Process />
        <FinalCallToAction />
        <Faq />
      </main>
      <Footer />
      <AccountDialog account={selectedAccount} onClose={() => setSelectedAccount(null)} />
    </div>
  )
}
