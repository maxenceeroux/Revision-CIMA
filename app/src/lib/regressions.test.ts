import { describe, expect, it, vi } from 'vitest'
import type { Card } from '../content/types'
import { buildSession, deckSubject } from './session'
import { gradeExam } from './exam'
import { signOutWithFallback } from './account'
import { nativeInvalidMessage, PASSWORD_TOO_SHORT } from './profile'
import { offsetFromDateHeader } from './clock'

const mk = (id: string, o: Partial<Card> = {}): Card =>
  ({ id, subject: 'P2', chapter: 1, section: 'A', topic: 't', type: 'mcq', difficulty: 1, question: id, options: ['a', 'b'], answer: [0], ...o }) as Card

describe('Deck : liste explicite de cartes', () => {
  it('ids fourni (session du jour) : aucune troncature à la taille de session', () => {
    const cards = Array.from({ length: 30 }, (_, i) => mk(`c${i}`))
    const ids = cards.map((c) => c.id)
    expect(buildSession(cards, {}, { ids, size: 20 })).toHaveLength(30)
    expect(buildSession(cards, {}, { size: 20 })).toHaveLength(20) // sans ids : taille de session
  })

  it('sans subject ni ids (rappel push) : matière des réglages', () => {
    const of = (id: string) => (id === 'e2-c1' ? 'E2' : undefined)
    expect(deckSubject(new URLSearchParams(''), 'F2', of)).toBe('F2')
    expect(deckSubject(new URLSearchParams('review=1'), 'E2', of)).toBe('E2')
    expect(deckSubject(new URLSearchParams('ids=e2-c1'), 'F2', of)).toBe('E2')
    expect(deckSubject(new URLSearchParams('subject=mcs'), 'F2', of)).toBe('MCS')
  })
})

describe('Examen : index de card_ids conservés', () => {
  const a = mk('a', { section: 'A' })
  const b = mk('b', { section: 'B', answer: [1] })
  const byId = (id: string) => ({ a, b })[id as 'a' | 'b']

  it('une carte disparue ne décale pas les réponses des suivantes', () => {
    const responses = [
      { kind: 'choice' as const, indexes: [0] }, // a : juste
      { kind: 'choice' as const, indexes: [0] }, // carte disparue
      { kind: 'choice' as const, indexes: [1] }, // b : juste
    ]
    const g = gradeExam(['a', 'gone', 'b'], responses, byId)
    expect(g.total).toBe(2)
    expect(g.correct).toBe(2)
    expect(g.items.map((x) => x.k)).toEqual([0, 2])
    expect(g.by_section).toEqual({ A: { correct: 1, total: 1 }, B: { correct: 1, total: 1 } })
  })

  it('réponse vide ou numérique blanche = non répondue (isAnswered)', () => {
    const num = mk('n', { type: 'numeric', answer: [5] })
    const g = gradeExam(['n', 'a', 'b'], [{ kind: 'numeric', raw: '  ' }, { kind: 'choice', indexes: [] }, null], (id) => ({ n: num, a, b })[id as 'n'])
    expect(g.items.map((x) => x.answered)).toEqual([false, false, false])
  })
})

describe('Déconnexion hors ligne', () => {
  it('erreur réseau : déconnexion locale + nettoyage local quand même', async () => {
    const calls: unknown[] = []
    const auth = {
      signOut: vi.fn(async (o?: { scope?: string }) => {
        calls.push(o?.scope ?? 'global')
        return { error: o?.scope === 'local' ? null : { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } }
      }),
    }
    const cleanup = vi.fn()
    await signOutWithFallback(auth as never, cleanup)
    expect(calls).toEqual(['global', 'local'])
    expect(cleanup).toHaveBeenCalledOnce()
  })

  it('exception réseau : même repli', async () => {
    const auth = { signOut: vi.fn(async (o?: { scope?: string }) => (o?.scope === 'local' ? { error: null } : Promise.reject(new TypeError('Failed to fetch')))) }
    const cleanup = vi.fn()
    await signOutWithFallback(auth as never, cleanup)
    expect(cleanup).toHaveBeenCalledOnce()
  })

  it('en ligne : déconnexion globale seulement', async () => {
    const auth = { signOut: vi.fn(async () => ({ error: null })) }
    const cleanup = vi.fn()
    await signOutWithFallback(auth as never, cleanup)
    expect(auth.signOut).toHaveBeenCalledOnce()
    expect(cleanup).not.toHaveBeenCalled()
  })
})

describe('Inscription : mot de passe trop court', () => {
  it('l’événement invalid du navigateur donne le message de l’app', () => {
    expect(nativeInvalidMessage({ autocomplete: 'new-password', value: 'Ab1!xyz' })).toBe(PASSWORD_TOO_SHORT)
    expect(nativeInvalidMessage({ autocomplete: 'new-password', value: '' })).toBe(PASSWORD_TOO_SHORT)
    expect(nativeInvalidMessage({ autocomplete: 'new-password', value: 'Ab1!xyzW' })).toBeNull()
    expect(nativeInvalidMessage({ autocomplete: 'email', value: 'x' })).toBeNull()
  })
})

describe('Horloge serveur', () => {
  it('décalage estimé depuis l’en-tête Date, bruit < 5 s ignoré', () => {
    const t = Date.parse('2026-12-14T09:00:00.000Z')
    // appareil 2 h en avance
    expect(offsetFromDateHeader('Mon, 14 Dec 2026 09:00:00 GMT', t + 2 * 3600e3, t + 2 * 3600e3 + 100)).toBeCloseTo(-2 * 3600e3 + 450, -2)
    expect(offsetFromDateHeader('Mon, 14 Dec 2026 09:00:00 GMT', t + 1000, t + 1200)).toBe(0)
    expect(offsetFromDateHeader(null, t, t)).toBeNull()
  })
})
