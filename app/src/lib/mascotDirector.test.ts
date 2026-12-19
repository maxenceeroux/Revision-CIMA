import { describe, expect, it } from 'vitest'
import {
  CAMEO_GAP,
  castFor,
  hashString,
  isCoachPref,
  leaderboardLines,
  lessonEndLines,
  lessonHost,
  react,
  startCast,
  welcomeHost,
  type AnswerEvent,
  type CastState,
} from './mascotDirector'

const SLOW = 9000
const ok: AnswerEvent = { correct: true, ms: SLOW }
const ko: AnswerEvent = { correct: false, ms: SLOW }

/** Trouve un id de leçon animée par `who` (le hash est déterministe). */
function lessonOf(who: 'igloo' | 'plume'): string {
  for (let i = 0; i < 100; i++) if (lessonHost(`L${i}`) === who) return `L${i}`
  throw new Error('no lesson')
}

function play(s: CastState, events: AnswerEvent[]) {
  const out = []
  for (const e of events) {
    const r = react(s, e)
    out.push(r.reaction)
    s = r.state
  }
  return { reactions: out, state: s }
}

describe('animateur de leçon', () => {
  it('est déterministe et alterne entre les leçons', () => {
    expect(hashString('p2-c1-l1')).toBe(hashString('p2-c1-l1'))
    expect(lessonHost('p2-c1-l1')).toBe(lessonHost('p2-c1-l1'))
    const hosts = new Set(Array.from({ length: 20 }, (_, i) => lessonHost(`p2-c${i}-l1`)))
    expect(hosts).toEqual(new Set(['igloo', 'plume']))
  })
  it('respecte le réglage « Mon coach »', () => {
    expect(lessonHost(lessonOf('plume'), 'igloo')).toBe('igloo')
    expect(lessonHost(lessonOf('igloo'), 'plume')).toBe('plume')
  })
})

describe('accueil alterné par jour', () => {
  it('alterne et gère les index négatifs', () => {
    expect(welcomeHost(10)).not.toBe(welcomeHost(11))
    expect(welcomeHost(-1)).toBe(welcomeHost(1))
    expect(welcomeHost(11, 'igloo')).toBe('igloo')
  })
})

describe('réactions dans une leçon', () => {
  it('l’animateur réagit aux erreurs ordinaires', () => {
    const s = startCast(lessonOf('plume'))
    expect(react(s, ko).reaction).toMatchObject({ who: 'plume', situation: 'wrong', cameo: false })
    const t = startCast(lessonOf('igloo'))
    expect(react(t, ko).reaction).toMatchObject({ who: 'igloo', situation: 'wrong' })
  })

  it('Plume s’invite chez Igloo sur une erreur d’inattention, au plus 1 fois / 3 questions', () => {
    const s = startCast(lessonOf('igloo'))
    const fastKo: AnswerEvent = { correct: false, ms: 1500 }
    const { reactions } = play(s, [fastKo, ok, fastKo, ok, fastKo])
    expect(reactions[0]).toMatchObject({ who: 'plume', situation: 'careless', cameo: true })
    expect(reactions[2]).toMatchObject({ who: 'igloo', situation: 'careless', cameo: false })
    // question 5 : 4 questions après la première apparition (≥ CAMEO_GAP)
    expect(CAMEO_GAP).toBe(3)
    expect(reactions[4]).toMatchObject({ who: 'plume', cameo: true })
  })

  it('question facile ratée = inattention', () => {
    const s = startCast(lessonOf('igloo'))
    expect(react(s, { correct: false, ms: SLOW, easy: true }).reaction).toMatchObject({ who: 'plume', situation: 'careless' })
  })

  it('Plume commente une série de 3 chez Igloo', () => {
    const { reactions } = play(startCast(lessonOf('igloo')), [ok, ok, ok])
    expect(reactions.slice(0, 2).every((r) => r.who === 'igloo')).toBe(true)
    expect(reactions[2]).toMatchObject({ who: 'plume', situation: 'streak3', cameo: true })
  })

  it('séries 5 et 10 annoncées par l’animateur', () => {
    const { reactions } = play(startCast(lessonOf('plume')), Array(10).fill(ok))
    expect(reactions[4].situation).toBe('streak5')
    expect(reactions[9].situation).toBe('streak10')
    expect(reactions.every((r) => r.who === 'plume')).toBe(true)
  })

  it('après 2 erreurs d’affilée Plume se tait et Igloo rassure, même dans sa leçon', () => {
    const { reactions, state } = play(startCast(lessonOf('plume')), [ko, ko, { correct: false, ms: 1000 }])
    expect(reactions[0].who).toBe('plume')
    expect(reactions[1]).toMatchObject({ who: 'igloo', situation: 'reassure' })
    expect(reactions[2]).toMatchObject({ who: 'igloo', situation: 'reassure' })
    // une bonne réponse rend la parole à l'animatrice
    expect(react(state, ok).reaction.who).toBe('plume')
  })

  it('pas d’apparition de Plume avec « Igloo seul »', () => {
    const { reactions } = play(startCast(lessonOf('plume'), 'igloo'), [{ correct: false, ms: 500 }, ok, ok, ok, ko, ko])
    expect(reactions.every((r) => r.who === 'igloo')).toBe(true)
  })

  it('avec « Plume seule », elle rassure sans taquiner', () => {
    const { reactions } = play(startCast(lessonOf('igloo'), 'plume'), [ko, ko])
    expect(reactions[1]).toMatchObject({ who: 'plume', situation: 'reassure' })
  })

  it('réponse juste très rapide : Plume s’invite', () => {
    expect(react(startCast(lessonOf('igloo')), { correct: true, ms: 1200 }).reaction).toMatchObject({ who: 'plume', situation: 'fast' })
  })
})

describe('duos', () => {
  it('fin de leçon : Igloo félicite puis Plume pique', () => {
    const l = lessonEndLines('both', { perfect: false, seed: 3 })
    expect(l.map((x) => x.who)).toEqual(['igloo', 'plume'])
    expect(lessonEndLines('plume', { perfect: true, seed: 0 }).map((x) => x.who)).toEqual(['plume'])
  })
  it('fin de leçon difficile : jamais de pique de Plume', () => {
    const [, p] = lessonEndLines('both', { perfect: false, seed: 1, struggled: true })
    expect(p.who).toBe('plume')
    expect(p.pose).not.toBe('smug')
    expect(p.pose).not.toBe('eyeroll')
  })
  it('classement : Plume commente le rang, Igloo propose quoi faire', () => {
    const [a, b] = leaderboardLines('both', { rank: 2, total: 12, seed: 0 })
    expect(a.who).toBe('plume')
    expect(a.text).toContain('2e')
    expect(b.who).toBe('igloo')
    expect(leaderboardLines('igloo', { rank: null, total: 0, seed: 0 }).every((x) => x.who === 'igloo')).toBe(true)
  })
  it('classement : non classé faute de réponses (Cerveau < 50) ≠ « pas encore de points »', () => {
    const [a] = leaderboardLines('both', { rank: null, total: 12, seed: 0, missing: 20 })
    expect(a.text).toContain('20 réponses')
    expect(a.text).not.toMatch(/pas encore de points/i)
    const [o] = leaderboardLines('igloo', { rank: null, total: 12, seed: 0, missing: 0 })
    expect(o.text).not.toMatch(/pas encore de points/i)
    const [n] = leaderboardLines('both', { rank: null, total: 12, seed: 0 })
    expect(n.text).toMatch(/pas encore de points/i)
  })
  it('distribution et validation du réglage', () => {
    expect(castFor('both')).toEqual(['igloo', 'plume'])
    expect(castFor('plume')).toEqual(['plume'])
    expect(isCoachPref('both')).toBe(true)
    expect(isCoachPref('x')).toBe(false)
  })
})
