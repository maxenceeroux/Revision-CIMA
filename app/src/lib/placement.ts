/**
 * Test de passage (« Passer ce chapitre ») du parcours « Apprendre », façon Duolingo.
 *
 * - Portée : les leçons non faites du chapitre visé ET des chapitres précédents (sauter plusieurs
 *   chapitres d'un coup valide tout ce qui est sauté).
 * - Questions : tirées des leçons non faites (pretest, check, case, quiz) et des cartes de ces chapitres,
 *   réparties chapitre par chapitre, mélangées, sans explication ni indice pendant le test.
 * - Seuil : 80 % de bonnes réponses (arrondi au-dessus). Le test s'arrête dès que le seuil devient
 *   inatteignable.
 * - Réussite : chaque leçon couverte est marquée faite « par test » : `done`, 0 étoile, 0 XP, 0 passage.
 *   Pas de nouvelle colonne : dans lesson_progress, `stars = 0` avec `completed_at` renseigné ne peut
 *   venir que d'un test (une leçon jouée donne toujours au moins 1 étoile). Refaire la leçon plus tard
 *   remonte naturellement les étoiles (fusion « meilleur résultat », client et trigger serveur).
 * - Échec : rien ne change ; nouvel essai du même chapitre après PLACEMENT_COOLDOWN_MS (cet appareil).
 */
import type { Card } from '../content/types'
import { CARDS } from '../content/load'
import { shuffle } from './rng'
import {
  LESSON_CHAPTERS,
  chaptersFor,
  flatLessons,
  parseQuestion,
  type LessonChapter,
  type LessonQuestion,
  type LessonResult,
  type ProgressMap,
} from './lessons'

export const PLACEMENT_PASS_RATIO = 0.8
/** Taille de base du test (un seul chapitre). */
export const PLACEMENT_BASE_SIZE = 10
/** Taille maximale (plusieurs chapitres sautés : +1 question par chapitre en plus). */
export const PLACEMENT_MAX_SIZE = 15
/** Délai avant de retenter le même chapitre après un échec. */
export const PLACEMENT_COOLDOWN_MS = 60 * 60 * 1000

export interface PlacementScope {
  subject: string
  /** Chapitre visé par le bouton. */
  target: number
  /** Chapitres couverts (au moins une leçon non faite), dans l'ordre du parcours. */
  chapters: number[]
  /** Leçons non faites couvertes, dans l'ordre du parcours. */
  lessonIds: string[]
}

export interface PlacementQuestion {
  /** Identifiant stable : id de la carte, ou `<leçon>-<étape>[-<n>]` comme dans le lecteur de leçon. */
  key: string
  chapter: number
  source: 'lesson' | 'card'
  q: LessonQuestion
  scenario?: { en: string; fr?: string }
}

/** Portée du test pour le chapitre `target` : null si tout est déjà fait jusqu'à ce chapitre (ou chapitre inconnu). */
export function placementScope(
  subject: string,
  target: number,
  progress: ProgressMap,
  chapters: LessonChapter[] = LESSON_CHAPTERS,
): PlacementScope | null {
  const s = subject.toUpperCase()
  if (!chaptersFor(s, chapters).some((c) => c.chapter === target)) return null
  const all = flatLessons(s, chapters)
  const last = all.reduce((m, r, i) => (r.chapter === target ? i : m), -1)
  const todo = all.slice(0, last + 1).filter((r) => !progress[r.lesson.id]?.done)
  if (!todo.length) return null
  return {
    subject: s,
    target,
    chapters: [...new Set(todo.map((r) => r.chapter))],
    lessonIds: todo.map((r) => r.lesson.id),
  }
}

/** Nombre de questions : 10 pour un chapitre, +1 par chapitre supplémentaire, 15 au plus. */
export function placementSize(chapterCount: number): number {
  return Math.min(PLACEMENT_MAX_SIZE, PLACEMENT_BASE_SIZE + Math.max(0, chapterCount - 1))
}

/** Questions candidates par chapitre : leçons non faites de la portée + cartes de la matière. */
export function placementPool(
  scope: PlacementScope,
  chapters: LessonChapter[] = LESSON_CHAPTERS,
  cards: Card[] = CARDS,
): Map<number, PlacementQuestion[]> {
  const pool = new Map<number, PlacementQuestion[]>(scope.chapters.map((c) => [c, []]))
  const ids = new Set(scope.lessonIds)
  for (const ref of flatLessons(scope.subject, chapters)) {
    if (!ids.has(ref.lesson.id)) continue
    const list = pool.get(ref.chapter)!
    ref.lesson.steps.forEach((step, i) => {
      const base = `${ref.lesson.id}-${i}`
      if (step.type === 'quiz') {
        step.questions.forEach((q, n) => list.push({ key: `${base}-${n}`, chapter: ref.chapter, source: 'lesson', q }))
      } else if (step.type === 'pretest' || step.type === 'check' || step.type === 'case') {
        list.push({
          key: base,
          chapter: ref.chapter,
          source: 'lesson',
          q: asQuestion(step),
          scenario: step.type === 'case' ? { en: step.scenario_md, fr: step.scenario_fr_md } : undefined,
        })
      }
    })
  }
  for (const c of cards) {
    if (c.subject.toUpperCase() !== scope.subject) continue
    const list = pool.get(c.chapter)
    if (!list) continue
    const q = parseQuestion(c)
    if (q) list.push({ key: c.id, chapter: c.chapter, source: 'card', q })
  }
  return pool
}

/** Champs de question d'une étape (déjà validée par parseStep). */
function asQuestion(s: LessonQuestion): LessonQuestion {
  return {
    qtype: s.qtype,
    question: s.question,
    question_fr: s.question_fr,
    options: s.options,
    options_fr: s.options_fr,
    answer: s.answer,
    tolerance: s.tolerance,
    unit: s.unit,
    explanation_en: s.explanation_en,
    explanation_fr: s.explanation_fr,
  }
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** Alterne leçons et cartes (chacune mélangée) pour varier les sources. */
function interleave(list: PlacementQuestion[], rand: () => number): PlacementQuestion[] {
  const lessons = shuffle(list.filter((q) => q.source === 'lesson'), rand)
  const cards = shuffle(list.filter((q) => q.source === 'card'), rand)
  const out: PlacementQuestion[] = []
  const startWithCard = rand() < 0.5
  for (let i = 0; out.length < list.length; i++) {
    const a = startWithCard ? cards : lessons
    const b = startWithCard ? lessons : cards
    if (i < a.length) out.push(a[i])
    if (i < b.length) out.push(b[i])
  }
  return out
}

/**
 * Tirage des questions : chapitre visé d'abord puis tour de rôle sur les autres chapitres,
 * sans doublon d'énoncé, puis mélange final.
 */
export function pickPlacementQuestions(
  scope: PlacementScope,
  rand: () => number = Math.random,
  chapters: LessonChapter[] = LESSON_CHAPTERS,
  cards: Card[] = CARDS,
): PlacementQuestion[] {
  const pool = placementPool(scope, chapters, cards)
  const order = [scope.target, ...scope.chapters.filter((c) => c !== scope.target).reverse()].filter((c) => pool.has(c))
  const queues = order.map((c) => interleave(pool.get(c)!, rand))
  const size = placementSize(scope.chapters.length)
  const seen = new Set<string>()
  const out: PlacementQuestion[] = []
  let progressed = true
  while (out.length < size && progressed) {
    progressed = false
    for (const queue of queues) {
      if (out.length >= size) break
      while (queue.length) {
        const q = queue.shift()!
        const k = norm(q.q.question)
        if (seen.has(k)) continue
        seen.add(k)
        out.push(q)
        progressed = true
        break
      }
    }
  }
  return shuffle(out, rand)
}

/* ─── Seuil ───────────────────────────────────────────────────────────────── */

/** Bonnes réponses nécessaires (80 %, arrondi au-dessus). */
export function passMark(total: number): number {
  return Math.ceil(total * PLACEMENT_PASS_RATIO - 1e-9)
}

export function isPassed(correct: number, total: number): boolean {
  return total > 0 && correct >= passMark(total)
}

/** Erreurs encore permises avant que le seuil devienne inatteignable. */
export function mistakesLeft(wrong: number, total: number): number {
  return total - passMark(total) - wrong
}

/** Vrai quand il n'est plus possible d'atteindre le seuil : on arrête le test. */
export function cannotPass(wrong: number, total: number): boolean {
  return mistakesLeft(wrong, total) < 0
}

/* ─── Résultat ────────────────────────────────────────────────────────────── */

export { isTestedOut } from './lessons'

/**
 * Résultats à écrire après un test réussi : seulement les leçons encore non faites (idempotent :
 * un second appel, ou une leçon finie entre-temps, ne change rien et ne fait jamais baisser un résultat).
 */
export function testedOutResults(
  scope: PlacementScope,
  progress: ProgressMap,
  completedAt: string,
  chapters: LessonChapter[] = LESSON_CHAPTERS,
): Record<string, LessonResult> {
  const ids = new Set(scope.lessonIds)
  const out: Record<string, LessonResult> = {}
  for (const ref of flatLessons(scope.subject, chapters)) {
    if (!ids.has(ref.lesson.id) || progress[ref.lesson.id]?.done) continue
    out[ref.lesson.id] = {
      done: true,
      stars: 0,
      best: 0,
      total: 0,
      xp: 0,
      completed_at: completedAt,
      attempts: progress[ref.lesson.id]?.attempts ?? 0,
      subject: ref.subject,
      chapter: ref.chapter,
    }
  }
  return out
}

/** Moment où le chapitre pourra être retenté après un échec (null : tout de suite). */
export function retryAt(failedAt: string | null | undefined, now: number = Date.now()): number | null {
  if (!failedAt) return null
  const t = new Date(failedAt).getTime()
  if (!Number.isFinite(t)) return null
  const at = t + PLACEMENT_COOLDOWN_MS
  return at > now ? at : null
}

/** Clé d'un échec enregistré (matière + chapitre visé), cf. lib/lessonProgress.ts. */
export function placementFailKey(subject: string, chapter: number): string {
  return `${subject.toUpperCase()}:${chapter}`
}

/**
 * Délai de réessai d'un test visant `target` : un échec sur le chapitre F bloque pendant
 * PLACEMENT_COOLDOWN_MS tous les tests visant F ou un chapitre au-delà (ils couvrent F),
 * pas seulement le même chapitre. Les tests visant un chapitre avant F restent ouverts.
 */
export function placementRetryAt(
  fails: Record<string, string>,
  subject: string,
  target: number,
  now: number = Date.now(),
): number | null {
  const s = subject.toUpperCase()
  let at: number | null = null
  for (const [k, failedAt] of Object.entries(fails)) {
    const i = k.lastIndexOf(':')
    if (k.slice(0, i) !== s) continue
    const ch = Number(k.slice(i + 1))
    if (!Number.isFinite(ch) || ch > target) continue
    const r = retryAt(failedAt, now)
    if (r !== null && (at === null || r > at)) at = r
  }
  return at
}

/** Quitter le test en cours (bouton, retour, navigation, fermeture) après au moins une réponse = échec. */
export function abandonIsFailure(phase: string, answered: number): boolean {
  return phase === 'run' && answered > 0
}

export function placementPath(subject: string, chapter: number): string {
  return `/apprendre/${subject.toLowerCase()}/test/${chapter}`
}
