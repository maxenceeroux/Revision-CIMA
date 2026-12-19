import { describe, expect, it } from 'vitest'
import { LINES, fill, line, progressLine, rankLine, welcomeLine, type HomeInput } from './mascotLines'
import type { Character } from '../components/mascot/Mascot'

const WHO: Character[] = ['igloo', 'plume']
const MAX = 90
const base: HomeInput = { hour: 10, streak: 0, today: false, finished: false, daysToExam: 100, dayIndex: 0 }

/** Toutes les répliques possibles, avec des valeurs réalistes (2 chiffres, thème moyen). */
function everyLine(who: Character): string[] {
  const out: string[] = []
  for (const pool of Object.values(LINES[who])) for (const [t] of pool) out.push(fill(t, { min: 12 }))
  const homes: HomeInput[] = [
    { ...base, finished: true },
    { ...base, streak: 12, hour: 20 },
    { ...base, daysToExam: 12 },
    { ...base, streak: 12 },
    { ...base, hour: 15 },
    ...[0, 1, 2, 3].map((d) => ({ ...base, today: true, dayIndex: d })),
  ]
  for (const h of homes) out.push(welcomeLine(h, who).text)
  const topic = 'Coûts standards et écarts'
  for (const worst of [null, { topic, accuracy: 0.3 }, { topic, accuracy: 0.7 }]) out.push(progressLine({ attempts: 9, worst }, who).text)
  out.push(progressLine({ attempts: 0, worst: null }, who).text, progressLine({ attempts: 9, worst: null, exam: false }, who).text)
  for (const rank of [null, 1, 3, 8, 18]) out.push(rankLine({ rank, total: 20 }, who).text)
  return out
}

describe('répliques', () => {
  it.each(WHO)('%s : au moins 20 répliques, toutes ≤ 90 caractères', (who) => {
    const all = everyLine(who)
    expect(all.length).toBeGreaterThanOrEqual(20)
    for (const t of all) expect(t.length, t).toBeLessThanOrEqual(MAX)
  })

  it('aucun mot blessant chez Plume', () => {
    const banned = /nul|idiot|bête|stupide|naze|incapable|honte|pathétique/i
    for (const t of everyLine('plume')) expect(t).not.toMatch(banned)
  })

  it('tutoiement (jamais de vouvoiement)', () => {
    for (const who of WHO) for (const t of everyLine(who)) expect(t).not.toMatch(/\bvous\b|\bvotre\b/i)
  })

  it('Plume a ses poses à elle, Igloo jamais', () => {
    const poses = (who: Character) => Object.values(LINES[who]).flatMap((p) => p.map(([, pose]) => pose))
    expect(poses('plume')).toContain('smug')
    expect(poses('plume')).toContain('eyeroll')
    expect(poses('igloo')).not.toContain('smug')
    expect(poses('igloo')).not.toContain('eyeroll')
  })

  it('choix stable et paramètres remplis', () => {
    expect(line('plume', 'wrong', 7)).toEqual(line('plume', 'wrong', 7))
    expect(line('igloo', 'lessonStart', 0, { min: 8 }).text).toContain('8 minutes')
    expect(line('igloo', 'correct', -5).text.length).toBeGreaterThan(0)
  })

  it('accueil : série en danger le soir, pour les deux', () => {
    for (const who of WHO) {
      const l = welcomeLine({ ...base, streak: 4, hour: 19 }, who)
      expect(l.pose).toBe('sleep')
      expect(l.text).toContain('4 jours')
      expect(l.who).toBe(who)
    }
  })
})
