'use client'

import Image from 'next/image'
import type { Account } from '@/lib/nexa-accounts'
import { formatIdr } from '@/lib/nexa-accounts'

type NexaAccountCardProps = {
  account: Account
  index: number
  onOpen: (account: Account) => void
}

export default function NexaAccountCard({
  account,
  index,
  onOpen,
}: NexaAccountCardProps) {
  const soldOut = account.status === 'soldout'

  return (
    <article
      className={`account-card${soldOut ? ' is-soldout' : ''}`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <button
        className="card-open"
        type="button"
        onClick={() => onOpen(account)}
        aria-label={`Lihat detail ${account.title}`}
      >
        <div className="card-visual">
          <Image
            src={account.image}
            alt={`Mobil street racing untuk akun ${account.title}`}
            fill
            sizes="(max-width: 720px) 48vw, (max-width: 1000px) 48vw, 25vw"
          />
          <div className="card-topline">
            <span className={`rarity rarity-${account.rarity}`}>
              {account.rarityLabel}
            </span>
            <span className="account-code">{account.code}</span>
          </div>
          <div className="card-bottomline">
            <span>{account.collection}</span>
            <span>{soldOut ? 'SOLD OUT' : '● LIVE'}</span>
          </div>
        </div>
        <div className="card-info">
          <div className="card-title-row">
            <h3>{account.title}</h3>
            <span className="arrow-button" aria-hidden="true">
              ↗
            </span>
          </div>
          <div className="spec-row">
            <span><b>LVL</b> {account.level}</span>
            <span><b>CASH</b> {account.cash}</span>
            <span><b>CARS</b> {account.cars}</span>
          </div>
          <div className="card-price-row">
            <strong>{formatIdr(account.price)}</strong>
            <span className={`stock-status${soldOut ? ' out' : ''}`}>
              <i aria-hidden="true" />
              {account.statusLabel}
            </span>
          </div>
        </div>
      </button>
    </article>
  )
}
