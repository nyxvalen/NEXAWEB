import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { Account } from '@/lib/nexa-types'

const dataFile = path.join(process.cwd(), 'data', 'accounts.json')

export async function getAccounts(): Promise<Account[]> {
  const raw = await fs.readFile(dataFile, 'utf8')
  return JSON.parse(raw) as Account[]
}

export async function saveAccounts(accounts: Account[]): Promise<void> {
  await fs.writeFile(dataFile, `${JSON.stringify(accounts, null, 2)}\n`, 'utf8')
}
