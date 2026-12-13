export type Rarity = 'legendary' | 'elite' | 'budget'
export type AccountStatus = 'available' | 'soldout'

export type Account = {
  id: string
  title: string
  code: string
  rarity: Rarity
  rarityLabel: string
  price: number
  level: number
  cash: string
  cars: number
  collection: string
  status: AccountStatus
  statusLabel: string
  image: string
  description: string
  tags: string[]
  createdAt: string
}

export const rarityLabels: Record<Rarity, string> = {
  legendary: 'Legendary',
  elite: 'Elite',
  budget: 'Budget pick',
}

export const statusLabels: Record<AccountStatus, string> = {
  available: 'Ready to ship',
  soldout: 'Gone for now',
}

export const rarityOptions: Rarity[] = ['legendary', 'elite', 'budget']

export const imageOptions = [
  '/nexa-night-runner.png',
  '/nexa-crimson-ghost.png',
  '/nexa-violet-static.png',
  '/nexa-hero.png',
  '/nexa-neon-apex.jpg',
  '/nexa-midnight-bloom.jpg',
  '/nexa-ash-circuit.jpg',
  '/nexa-hyper-drift.jpg',
]

export function formatIdr(price: number) {
  return `Rp ${new Intl.NumberFormat('id-ID').format(price)}`
}

export function emptyAccount(): Account {
  return {
    id: '',
    title: '',
    code: '',
    rarity: 'elite',
    rarityLabel: rarityLabels.elite,
    price: 0,
    level: 1,
    cash: '0',
    cars: 0,
    collection: '',
    status: 'available',
    statusLabel: statusLabels.available,
    image: imageOptions[0],
    description: '',
    tags: [],
    createdAt: new Date().toISOString().slice(0, 10),
  }
}
