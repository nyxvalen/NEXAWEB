export type Account = {
  id: string
  title: string
  code: string
  rarity: 'legendary' | 'elite' | 'budget'
  rarityLabel: string
  price: number
  level: number
  cash: string
  cars: number
  collection: string
  status: 'available' | 'soldout'
  statusLabel: string
  image: string
  description: string
  tags: string[]
}

export const accounts: Account[] = [
  {
    id: 'night-runner',
    title: 'NIGHT RUNNER',
    code: 'NX-041',
    rarity: 'legendary',
    rarityLabel: 'Legendary',
    price: 349000,
    level: 38,
    cash: '4.8M',
    cars: 42,
    collection: 'Neon Syndicate',
    status: 'available',
    statusLabel: 'Ready to ship',
    image: '/nexa-night-runner.png',
    description:
      'Akun malam dengan garage hitam-lime yang sudah dibangun buat race, drift, dan pamer di lobby.',
    tags: ['42 cars', '4.8M cash', 'Elite parts'],
  },
  {
    id: 'crimson-ghost',
    title: 'CRIMSON GHOST',
    code: 'NX-038',
    rarity: 'elite',
    rarityLabel: 'Elite',
    price: 279000,
    level: 31,
    cash: '2.1M',
    cars: 29,
    collection: 'Redline Club',
    status: 'available',
    statusLabel: 'Ready to ship',
    image: '/nexa-crimson-ghost.png',
    description:
      'Garage crimson yang clean, cepat, dan punya cukup banyak hidden gem untuk bikin orang nanya build-mu.',
    tags: ['29 cars', '2.1M cash', '12 rare rides'],
  },
  {
    id: 'violet-static',
    title: 'VIOLET STATIC',
    code: 'NX-032',
    rarity: 'elite',
    rarityLabel: 'Elite',
    price: 189000,
    level: 24,
    cash: '980K',
    cars: 18,
    collection: 'Midnight Club',
    status: 'available',
    statusLabel: 'Ready to ship',
    image: '/nexa-violet-static.png',
    description:
      'Pilihan compact dengan visual ungu yang stand out dan starter collection yang sudah jauh dari basic.',
    tags: ['18 cars', '980K cash', '6 rare rides'],
  },
  {
    id: 'starter-boost',
    title: 'STARTER BOOST',
    code: 'NX-019',
    rarity: 'budget',
    rarityLabel: 'Budget pick',
    price: 99000,
    level: 16,
    cash: '340K',
    cars: 11,
    collection: 'Street Basics',
    status: 'soldout',
    statusLabel: 'Gone for now',
    image: '/nexa-hero.png',
    description:
      'Budget-friendly dan tetap punya enough sauce buat mulai build pertama tanpa grinding dari nol.',
    tags: ['11 cars', '340K cash', 'Quick start'],
  },
]

export function formatIdr(price: number) {
  return `Rp ${new Intl.NumberFormat('id-ID').format(price)}`
}
