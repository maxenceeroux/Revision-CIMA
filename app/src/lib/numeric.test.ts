import { describe, expect, it } from 'vitest'
import { CARDS } from '../content/load'
import { checkAnswer, parseNumeric } from './scoring'
import { checkBlank, LESSON_CHAPTERS, questionCard, usingLessonFixtures, type LessonQuestion } from './lessons'

describe('parseNumeric : virgule décimale française', () => {
  it('« 0,909 » et « 1,125 » sont décimaux quand la réponse attendue est < 100', () => {
    expect(parseNumeric('0,909')).toBe(0.909)
    expect(parseNumeric('0,909', 0.909)).toBe(0.909)
    expect(parseNumeric('1,125', 1.125)).toBe(1.125)
    expect(parseNumeric('-1,125', -1.125)).toBe(-1.125)
    expect(parseNumeric('12,5')).toBe(12.5)
  })

  it('milliers toujours reconnus', () => {
    expect(parseNumeric('45 000', 45000)).toBe(45000)
    expect(parseNumeric('45000', 45000)).toBe(45000)
    expect(parseNumeric('45,000', 45000)).toBe(45000)
    expect(parseNumeric('45,000.50', 45000.5)).toBe(45000.5)
    expect(parseNumeric('1 234,5', 1234.5)).toBe(1234.5)
    expect(parseNumeric('1 234,5')).toBe(1234.5)
    expect(parseNumeric('1,234,567', 5)).toBe(1234567) // plusieurs virgules : jamais décimal
    expect(parseNumeric('1,125')).toBe(1125) // sans valeur attendue : comportement historique
    expect(parseNumeric('1,125', 1125)).toBe(1125)
  })

  it('checkAnswer passe la valeur attendue au parseur', () => {
    const card = { ...CARDS[0], type: 'numeric' as const, answer: [1.125], tolerance: 0.001 }
    expect(checkAnswer(card, { kind: 'numeric', raw: '1,125' })).toBe(true)
    expect(checkAnswer({ ...card, answer: [1125], tolerance: 0 }, { kind: 'numeric', raw: '1,125' })).toBe(true)
  })
})

/** Formats qu'un étudiant français peut taper pour la bonne réponse. */
function frenchInputs(v: number): string[] {
  const grouped = v.toLocaleString('fr-FR', { maximumFractionDigits: 10 }) // espace fine insécable
  const plain = v.toLocaleString('fr-FR', { maximumFractionDigits: 10, useGrouping: false })
  return [...new Set([grouped, plain, grouped.replace(/[  ]/g, ' ')])]
}

describe('contenu réel : la bonne réponse saisie au format FR est acceptée', () => {
  it('toutes les cartes numériques', () => {
    const numeric = CARDS.filter((c) => c.type === 'numeric')
    expect(numeric.length).toBeGreaterThan(0)
    const refused: string[] = []
    for (const c of numeric)
      for (const raw of frenchInputs(c.answer[0]))
        if (!checkAnswer(c, { kind: 'numeric', raw })) refused.push(`${c.id}: « ${raw} » (attendu ${c.answer[0]})`)
    expect(refused).toEqual([])
  })

  it('toutes les questions numériques et cases à remplir des leçons', () => {
    expect(usingLessonFixtures).toBe(false)
    const refused: string[] = []
    let n = 0
    for (const ch of LESSON_CHAPTERS)
      for (const l of ch.lessons)
        l.steps.forEach((step, si) => {
          const qs: LessonQuestion[] =
            step.type === 'quiz' ? step.questions : step.type === 'pretest' || step.type === 'check' || step.type === 'case' ? [step] : []
          for (const q of qs) {
            if (q.qtype !== 'numeric') continue
            const card = questionCard(q, `${l.id}-${si}`, ch.subject, ch.chapter)
            for (const raw of frenchInputs(q.answer[0])) {
              n++
              if (!checkAnswer(card, { kind: 'numeric', raw })) refused.push(`${l.id}#${si}: « ${raw} » (attendu ${q.answer[0]})`)
            }
          }
          if (step.type === 'worked')
            for (const row of step.rows.filter((r) => r.blank))
              for (const raw of frenchInputs(row.value)) {
                n++
                if (!checkBlank(raw, row)) refused.push(`${l.id}#${si} ${row.label}: « ${raw} » (attendu ${row.value})`)
              }
        })
    expect(n).toBeGreaterThan(0)
    expect(refused).toEqual([])
  })
})
