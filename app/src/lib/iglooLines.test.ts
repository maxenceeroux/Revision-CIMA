import { describe, expect, it } from 'vitest'
import { gapsLine, homeLine } from './iglooLines'

const base = { hour: 10, streak: 0, today: false, finished: false, daysToExam: 100, dayIndex: 0 }

describe('homeLine', () => {
  it('fête l’objectif atteint avant tout', () => {
    expect(homeLine({ ...base, finished: true, streak: 3, hour: 22 }).pose).toBe('party')
  })
  it('endort Igloo quand la série est en danger le soir', () => {
    const l = homeLine({ ...base, streak: 4, hour: 19 })
    expect(l.pose).toBe('sleep')
    expect(l.text).toContain('4 jours')
  })
  it('ne parle pas de danger le matin', () => {
    expect(homeLine({ ...base, streak: 1, hour: 9 })).toEqual({ text: '1 jour de série ! On la prolonge aujourd’hui ?', pose: 'wave' })
  })
  it('rappelle l’examen proche', () => {
    expect(homeLine({ ...base, daysToExam: 5 }).pose).toBe('think')
  })
  it('donne une astuce stable une fois la série prolongée', () => {
    const a = homeLine({ ...base, today: true, streak: 2, dayIndex: 7 })
    expect(a.pose).toBe('happy')
    expect(homeLine({ ...base, today: true, streak: 2, dayIndex: 7 })).toEqual(a)
    expect(homeLine({ ...base, today: true, dayIndex: -3 }).text.length).toBeGreaterThan(0)
  })
})

describe('gapsLine', () => {
  it('réagit selon la lacune la plus forte', () => {
    expect(gapsLine({ attempts: 0, worst: null }).pose).toBe('idle')
    expect(gapsLine({ attempts: 30, worst: null }).pose).toBe('happy')
    expect(gapsLine({ attempts: 30, worst: { topic: 'ABC', accuracy: 0.3 } })).toMatchObject({ pose: 'sad' })
    expect(gapsLine({ attempts: 30, worst: { topic: 'ABC', accuracy: 0.7 } }).text).toContain('70 %')
  })
})
