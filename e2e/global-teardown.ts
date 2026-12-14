import { deleteE2eUsers, e2eUserIds } from './lib/db'

/** Filet de sécurité : supprime tout compte e2e restant (afterAll du parcours = suppression par run). */
export default function globalTeardown(): void {
  if (process.env.E2E_KEEP_ACCOUNTS === '1') return
  try {
    if (e2eUserIds('e2e.%@example.com').length) deleteE2eUsers('e2e.%@example.com')
  } catch (e) {
    console.warn(`[e2e] nettoyage global impossible : ${String(e).slice(0, 300)}`)
  }
}
