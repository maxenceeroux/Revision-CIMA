import { describe, expect, it } from 'vitest'
import type { Card } from '../content/types'
import { buildPath, collectChapters, isUnlocked, learnedChapters, mergeResult, nextLesson, type LessonChapter, type LessonResult, type ProgressMap } from './lessons'
import {
  PLACEMENT_COOLDOWN_MS,
  abandonIsFailure,
  cannotPass,
  isPassed,
  isTestedOut,
  mistakesLeft,
  passMark,
  pickPlacementQuestions,
  placementPath,
  placementFailKey,
  placementPool,
  placementRetryAt,
  placementScope,
  placementSize,
  retryAt,
  testedOutResults,
} from './placement'
import { mulberry32 } from './rng'
import { mergeLessonRow, mergeLessons } from './sync'
import { lessonFromRow, lessonRow } from '../state/store'
import { buildDailyPlan } from './dailySession'

/* ─── Parcours de test : 3 chapitres P2 (questions de leçon) + cartes ──────── */

const q = (tag: string, i: number) => ({
  type: 'check',
  qtype: 'mcq',
  question: `${tag} question ${i}`,
  options: ['a', 'b'],
  answer: [0],
  explanation_en: 'e',
  explanation_fr: 'f',
})
const lesson = (id: string) => ({
  id,
  title: id,
  minutes: 5,
  steps: [
    { ...q(`${id} pre`, 0), type: 'pretest' },
    { type: 'concept', title: 'c', body_md: 'x' },
    q(id, 1),
    { ...q(`${id} case`, 2), type: 'case', scenario_md: 'You are…' },
    { type: 'quiz', questions: [q(`${id} quiz`, 3), q(`${id} quiz`, 4), q(`${id} quiz`, 5)] },
  ],
})
const chapters: LessonChapter[] = collectChapters({
  'content/p2/lessons/ch01.json': { subject: 'P2', chapter: 1, section: 'A', title: 'One', lessons: [lesson('a1'), lesson('a2')] },
  'content/p2/lessons/ch02.json': { subject: 'P2', chapter: 2, section: 'A', title: 'Two', lessons: [lesson('b1'), lesson('b2')] },
  'content/p2/lessons/ch03.json': { subject: 'P2', chapter: 3, section: 'B', title: 'Three', lessons: [lesson('c1')] },
  'content/e2/lessons/ch01.json': { subject: 'E2', chapter: 1, title: 'E', lessons: [lesson('e1')] },
})
const card = (id: string, chapter: number, subject = 'P2'): Card => ({
  id,
  subject,
  chapter,
  section: 'A',
  topic: 't',
  type: 'numeric',
  difficulty: 2,
  question: `card ${id}`,
  answer: [1234.5],
  tolerance: 0.5,
  explanation_en: 'e',
  explanation_fr: 'f',
})
const cards: Card[] = [
  ...Array.from({ length: 6 }, (_, i) => card(`p2-ch01-${i}`, 1)),
  ...Array.from({ length: 6 }, (_, i) => card(`p2-ch02-${i}`, 2)),
  ...Array.from({ length: 6 }, (_, i) => card(`p2-ch03-${i}`, 3)),
  card('e2-ch01-0', 1, 'E2'),
]
const played = (stars = 2): LessonResult => ({ done: true, stars, best: 2, total: 3, xp: 60, completed_at: '2026-12-10T08:00:00Z', attempts: 1 })
const NOW = '2026-12-18T10:00:00.000Z'

describe('portée du test de passage', () => {
  it('couvre les leçons non faites du chapitre et des chapitres précédents', () => {
    const s = placementScope('p2', 2, {}, chapters)!
    expect(s.subject).toBe('P2')
    expect(s.chapters).toEqual([1, 2])
    expect(s.lessonIds).toEqual(['a1', 'a2', 'b1', 'b2'])
  })
  it('ignore les leçons déjà faites', () => {
    const s = placementScope('P2', 2, { a1: played(), a2: played(), b1: played() }, chapters)!
    expect(s.chapters).toEqual([2])
    expect(s.lessonIds).toEqual(['b2'])
  })
  it('rien à passer si tout est fait, ou chapitre inconnu', () => {
    expect(placementScope('P2', 1, { a1: played(), a2: played() }, chapters)).toBeNull()
    expect(placementScope('P2', 9, {}, chapters)).toBeNull()
  })
  it('construit l’URL du test', () => {
    expect(placementPath('P2', 3)).toBe('/apprendre/p2/test/3')
  })
})

describe('sélection des questions', () => {
  it('10 questions pour un chapitre, +1 par chapitre sauté en plus, 15 au plus', () => {
    expect(placementSize(1)).toBe(10)
    expect(placementSize(3)).toBe(12)
    expect(placementSize(20)).toBe(15)
  })
  it('puise dans les leçons non faites (pretest, check, case, quiz) et les cartes des chapitres couverts', () => {
    const s = placementScope('P2', 2, { a1: played(), a2: played() }, chapters)!
    const pool = placementPool(s, chapters, cards)
    expect([...pool.keys()]).toEqual([2])
    const list = pool.get(2)!
    expect(list.filter((x) => x.source === 'lesson')).toHaveLength(2 * 6) // b1, b2 : 6 questions chacune
    expect(list.filter((x) => x.source === 'card')).toHaveLength(6)
    expect(list.some((x) => x.key.startsWith('a'))).toBe(false)
    expect(list.find((x) => x.key === 'b1-3')?.scenario?.en).toBe('You are…')
    expect(list.find((x) => x.key === 'b1-4-2')?.q.question).toBe('b1 quiz question 5')
  })
  it('tire ~10 questions distinctes, déterministes avec une graine, mélangeant leçons et cartes', () => {
    const s = placementScope('P2', 1, {}, chapters)!
    const a = pickPlacementQuestions(s, mulberry32(7), chapters, cards)
    const b = pickPlacementQuestions(s, mulberry32(7), chapters, cards)
    expect(a).toHaveLength(10)
    expect(a.map((x) => x.key)).toEqual(b.map((x) => x.key))
    expect(new Set(a.map((x) => x.q.question)).size).toBe(10)
    expect(a.some((x) => x.source === 'card')).toBe(true)
    expect(a.some((x) => x.source === 'lesson')).toBe(true)
    expect(a.every((x) => x.chapter === 1)).toBe(true)
  })
  it('sauter plusieurs chapitres : chaque chapitre couvert est représenté', () => {
    const s = placementScope('P2', 3, {}, chapters)!
    const picked = pickPlacementQuestions(s, mulberry32(1), chapters, cards)
    expect(picked).toHaveLength(12)
    for (const c of [1, 2, 3]) expect(picked.filter((x) => x.chapter === c).length).toBeGreaterThanOrEqual(3)
  })
  it('pas de doublon d’énoncé et s’arrête si le stock est trop petit', () => {
    const tiny = collectChapters({ 'content/p2/lessons/ch01.json': { subject: 'P2', chapter: 1, lessons: [{ id: 't1', title: 't', steps: [q('same', 1), q('same', 1), q('other', 2)] }] } })
    const s = placementScope('P2', 1, {}, tiny)!
    const picked = pickPlacementQuestions(s, mulberry32(3), tiny, [])
    expect(picked.map((x) => x.q.question).sort()).toEqual(['other question 2', 'same question 1'])
  })
  it('les réponses numériques des cartes gardent leur tolérance (virgule FR gérée par la correction des cartes)', () => {
    const s = placementScope('P2', 1, {}, chapters)!
    const c = placementPool(s, chapters, cards).get(1)!.find((x) => x.source === 'card')!
    expect(c.q).toMatchObject({ qtype: 'numeric', answer: [1234.5], tolerance: 0.5 })
  })
})

describe('seuil de 80 %', () => {
  it('arrondit au-dessus', () => {
    expect(passMark(10)).toBe(8)
    expect(passMark(12)).toBe(10)
    expect(passMark(15)).toBe(12)
    expect(passMark(5)).toBe(4)
  })
  it('réussite à partir de 80 %', () => {
    expect(isPassed(8, 10)).toBe(true)
    expect(isPassed(7, 10)).toBe(false)
    expect(isPassed(10, 12)).toBe(true)
    expect(isPassed(9, 12)).toBe(false)
    expect(isPassed(0, 0)).toBe(false)
  })
  it('arrête dès que le seuil est inatteignable', () => {
    expect(mistakesLeft(0, 10)).toBe(2)
    expect(cannotPass(2, 10)).toBe(false)
    expect(cannotPass(3, 10)).toBe(true)
  })
})

describe('réussite : déverrouillage', () => {
  it('marque les leçons couvertes « par test » (0 étoile, 0 XP) et débloque jusqu’au chapitre suivant', () => {
    const progress: ProgressMap = {}
    const s = placementScope('P2', 2, progress, chapters)!
    const res = testedOutResults(s, progress, NOW, chapters)
    expect(Object.keys(res)).toEqual(['a1', 'a2', 'b1', 'b2'])
    for (const r of Object.values(res)) {
      expect(r).toMatchObject({ done: true, stars: 0, xp: 0, attempts: 0, completed_at: NOW, subject: 'P2' })
      expect(isTestedOut(r)).toBe(true)
    }
    const after = { ...progress, ...res }
    expect(nextLesson('P2', after, chapters)?.lesson.id).toBe('c1')
    expect(isUnlocked('c1', after, chapters)).toBe(true)
    const path = buildPath('P2', after, chapters)
    expect(path.map((c) => c.crown)).toEqual([true, true, false])
    expect(path[0].goldCrown).toBe(false) // pas de couronne d’or sans avoir joué
    expect(path[2].nodes[0].status).toBe('current')
    // les cartes des chapitres passés deviennent « nouvelles » en révision (pas maîtrisées)
    expect([...learnedChapters('P2', after, chapters)]).toEqual([1, 2])
  })
  it('ne touche pas aux leçons déjà jouées ni aux autres matières', () => {
    const progress: ProgressMap = { a1: played(3) }
    const s = placementScope('P2', 1, progress, chapters)!
    const res = testedOutResults(s, progress, NOW, chapters)
    expect(Object.keys(res)).toEqual(['a2'])
    expect(isTestedOut(progress.a1)).toBe(false)
  })
  it('idempotent : un second passage ne réécrit rien', () => {
    const s = placementScope('P2', 2, {}, chapters)!
    const first = testedOutResults(s, {}, NOW, chapters)
    expect(testedOutResults(s, first, '2026-12-19T10:00:00Z', chapters)).toEqual({})
  })
  it('rejouer ensuite la leçon donne ses étoiles et son XP normalement', () => {
    const tested = testedOutResults(placementScope('P2', 1, {}, chapters)!, {}, NOW, chapters).a1
    const m = mergeResult(tested, { done: true, stars: 2, best: 2, total: 3, xp: 60, completed_at: '2026-12-20T10:00:00Z' })
    expect(m).toMatchObject({ stars: 2, xp: 60 })
    expect(isTestedOut(m)).toBe(false)
  })
  it('ne compte pas comme la leçon du jour', () => {
    const res = testedOutResults(placementScope('P2', 1, {}, chapters)!, {}, NOW, chapters)
    const plan = buildDailyPlan({ subject: 'P2', goalMin: 30, cards, states: {}, attempts: [], progress: res, chapters, now: new Date(NOW) })
    expect(plan.lesson?.lesson.id).toBe('b1')
  })
})

describe('synchronisation « par test » (lesson_progress, sans migration)', () => {
  const tested = () => testedOutResults(placementScope('P2', 1, {}, chapters)!, {}, NOW, chapters).a1

  it('aller-retour ligne serveur : reste faite et « par test »', () => {
    const row = lessonRow('a1', { ...tested(), updated_at: NOW })
    expect(row).toMatchObject({ stars: 0, xp: 0, attempts_count: 0, completed_at: NOW, subject: 'P2', chapter: 1 })
    const back = lessonFromRow(row)
    expect(back.done).toBe(true)
    expect(isTestedOut(back)).toBe(true)
  })
  it('un autre appareil récupère la validation ; une leçon jouée ailleurs l’emporte (meilleur résultat)', () => {
    const testRow = lessonRow('a1', { ...tested(), updated_at: NOW })
    const { toApply } = mergeLessons({}, [testRow])
    expect(isTestedOut(lessonFromRow(toApply[0]))).toBe(true)

    const playedRow = lessonRow('a1', { ...played(2), updated_at: '2026-12-01T00:00:00Z' })
    const merged = mergeLessonRow(testRow, playedRow)
    expect(merged.stars).toBe(2)
    expect(merged.xp).toBe(60)
    expect(isTestedOut(lessonFromRow(merged))).toBe(false)
  })
  it('fusion idempotente : renvoyer la même ligne ne change rien', () => {
    const row = lessonRow('a1', { ...tested(), updated_at: NOW })
    expect(mergeLessons({ a1: row }, [row])).toEqual({ toApply: [], toPush: [] })
  })
})

describe('réessai après un échec', () => {
  it('attend une heure avant de retenter le même chapitre', () => {
    const failed = Date.parse(NOW)
    expect(retryAt(null)).toBeNull()
    expect(retryAt(NOW, failed + 10 * 60_000)).toBe(failed + PLACEMENT_COOLDOWN_MS)
    expect(retryAt(NOW, failed + PLACEMENT_COOLDOWN_MS)).toBeNull()
    expect(retryAt('n’importe quoi')).toBeNull()
  })
})

describe('réessai : le délai couvre le chapitre raté et au-delà', () => {
  const failed = Date.parse(NOW)
  const fails = { [placementFailKey('p2', 2)]: NOW }
  const soon = failed + 10 * 60_000
  it('bloque le chapitre raté et tout test qui le couvre (chapitres suivants)', () => {
    expect(placementRetryAt(fails, 'P2', 2, soon)).toBe(failed + PLACEMENT_COOLDOWN_MS)
    expect(placementRetryAt(fails, 'P2', 3, soon)).toBe(failed + PLACEMENT_COOLDOWN_MS)
  })
  it('laisse ouverts les chapitres avant, les autres matières, et tout après une heure', () => {
    expect(placementRetryAt(fails, 'P2', 1, soon)).toBeNull()
    expect(placementRetryAt(fails, 'E2', 3, soon)).toBeNull()
    expect(placementRetryAt(fails, 'P2', 3, failed + PLACEMENT_COOLDOWN_MS)).toBeNull()
  })
  it('garde le délai le plus lointain', () => {
    const later = new Date(failed + 20 * 60_000).toISOString()
    expect(placementRetryAt({ ...fails, [placementFailKey('P2', 1)]: later }, 'P2', 3, soon)).toBe(failed + 20 * 60_000 + PLACEMENT_COOLDOWN_MS)
  })
  it('abandon après au moins une réponse = échec ; avant la première réponse ou hors test, non', () => {
    expect(abandonIsFailure('run', 1)).toBe(true)
    expect(abandonIsFailure('run', 0)).toBe(false)
    expect(abandonIsFailure('intro', 0)).toBe(false)
    expect(abandonIsFailure('passed', 10)).toBe(false)
    expect(abandonIsFailure('failed', 3)).toBe(false)
  })
})

describe('chapitre sans question', () => {
  const bare: LessonChapter[] = collectChapters({
    'content/p2/lessons/ch01.json': {
      subject: 'P2',
      chapter: 1,
      section: 'A',
      title: 'Bare',
      lessons: [{ id: 'z1', title: 'z1', minutes: 5, steps: [{ type: 'concept', title: 'c', body_md: 'x' }] }],
    },
  })
  it('aucun tirage (l’intro masque le bouton) ; sinon le nombre annoncé = questions réellement tirées', () => {
    const scope = placementScope('P2', 1, {}, bare)!
    expect(scope).not.toBeNull()
    expect(pickPlacementQuestions(scope, mulberry32(1), bare, [])).toEqual([])
    const few = pickPlacementQuestions(scope, mulberry32(1), bare, [card('p2-ch01-a', 1), card('p2-ch01-b', 1)])
    expect(few.length).toBeLessThan(placementSize(1))
    expect(few).toHaveLength(2)
  })
})
