import fs from 'node:fs'
import path from 'node:path'
import { REPO_ROOT } from './db'

/** Contenu embarqué dans l'app (lu depuis content/ pour connaître les bonnes réponses). */
const CONTENT = path.join(REPO_ROOT, 'content')

export interface Card {
  id: string
  subject: string
  chapter: number
  type: 'mcq' | 'multi' | 'numeric' | 'truefalse'
  question: string
  question_fr?: string
  options?: string[]
  options_fr?: string[]
  answer: number[]
}

export interface Question {
  qtype: Card['type']
  question: string
  options?: string[]
  answer: number[]
}

export type Step =
  | ({ type: 'pretest' | 'check' | 'case' } & Question)
  | { type: 'concept' | 'recap'; title?: string }
  | { type: 'worked'; title: string; rows: { label: string; value: number; blank?: boolean }[] }
  | { type: 'quiz'; questions: Question[] }

export interface Lesson {
  id: string
  title: string
  title_fr?: string
  steps: Step[]
}

const readJson = <T>(p: string): T => JSON.parse(fs.readFileSync(p, 'utf8')) as T

export function lessonsOf(subject: string, chapter: number): Lesson[] {
  const file = path.join(CONTENT, subject.toLowerCase(), 'lessons', `ch${String(chapter).padStart(2, '0')}.json`)
  return readJson<{ lessons: Lesson[] }>(file).lessons
}

export function cardsOf(subject: string): Card[] {
  const dir = path.join(CONTENT, subject.toLowerCase(), 'cards')
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => readJson<Card[]>(path.join(dir, f)))
}

/** Option « simple » : pas de markdown, unique dans la carte (repérage fiable dans le DOM). */
const plain = (s: string) => /^[\w\s.,%$£€'’()/:;-]+$/.test(s) && s.length > 2

/** Une carte de chaque type, plus une 2e QCM (réponse fausse volontaire). Options en texte brut. */
export function pickDeckCards(): { mcq: Card; mcqWrong: Card; multi: Card; numeric: Card; truefalse: Card } {
  const cards = cardsOf('P2').filter((c) => c.question_fr)
  const choice = (t: Card['type'], skip: string[] = []) =>
    cards.find(
      (c) =>
        c.type === t &&
        !skip.includes(c.id) &&
        (t === 'numeric' || ((c.options ?? []).every(plain) && new Set(c.options).size === c.options?.length)),
    )!
  const mcq = choice('mcq')
  return { mcq, mcqWrong: choice('mcq', [mcq.id]), multi: choice('multi'), numeric: choice('numeric'), truefalse: choice('truefalse') }
}

export interface McsTask {
  id: string
  title: string
}
export function mcsTasks(): McsTask[] {
  const raw = readJson<McsTask[] | { tasks: McsTask[] }>(path.join(CONTENT, 'mcs', 'tasks.json'))
  return Array.isArray(raw) ? raw : raw.tasks
}
