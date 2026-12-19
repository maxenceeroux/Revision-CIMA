/**
 * Qui parle, et quand : règles d'alternance entre Igloo et Plume. Fonctions pures, testées.
 *
 * - Chaque leçon a un animateur, choisi de façon déterministe (hash de l'id de leçon).
 * - Sur une réponse, c'est l'animateur qui réagit.
 * - Dans une leçon d'Igloo, Plume s'invite au plus une fois toutes les 3 questions, et seulement
 *   pour une erreur d'inattention, une série ≥ 3 ou une réponse juste très rapide.
 * - Après 2 erreurs d'affilée, Plume se tait (jusqu'à la prochaine bonne réponse) : Igloo rassure.
 * - Fin de leçon : duo (Igloo félicite, Plume glisse une petite pique).
 * - Accueil : alterné chaque jour. Classement : Plume commente le rang, Igloo propose quoi faire.
 * - Réglage « Mon coach » : les deux (défaut), Igloo seul ou Plume seule.
 */
import type { Character } from '../components/mascot/Mascot'
import { line, rankLine, type MascotLine, type Situation } from './mascotLines'

export type CoachPref = 'both' | 'igloo' | 'plume'

export const COACH_PREFS: readonly CoachPref[] = ['both', 'igloo', 'plume']

export function isCoachPref(v: unknown): v is CoachPref {
  return v === 'both' || v === 'igloo' || v === 'plume'
}

/** Hash FNV-1a 32 bits (stable entre navigateurs). */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Animateur d'une leçon : alternance déterministe selon l'id (ou le coach choisi). */
export function lessonHost(lessonId: string, pref: CoachPref = 'both'): Character {
  if (pref !== 'both') return pref
  return hashString(lessonId) % 2 === 0 ? 'igloo' : 'plume'
}

/** Accueil : un jour Igloo, le lendemain Plume. */
export function welcomeHost(dayIndex: number, pref: CoachPref = 'both'): Character {
  if (pref !== 'both') return pref
  return ((dayIndex % 2) + 2) % 2 === 0 ? 'igloo' : 'plume'
}

/** Écrans « secondaires » (Progrès, Fiches, Examen…) : même alternance que l'accueil. */
export const screenHost = welcomeHost

/** Une réponse « très rapide » (en ms), signe possible d'inattention si elle est fausse. */
export const FAST_MS = 4000
/** Écart minimal (en questions) entre deux apparitions de Plume dans une leçon d'Igloo. */
export const CAMEO_GAP = 3

export interface CastState {
  host: Character
  pref: CoachPref
  /** Questions notées déjà jouées dans la leçon. */
  asked: number
  rightStreak: number
  wrongStreak: number
  /** Index (asked) de la dernière apparition de Plume en invitée. */
  lastCameo: number | null
}

export function startCast(lessonId: string, pref: CoachPref = 'both'): CastState {
  return { host: lessonHost(lessonId, pref), pref, asked: 0, rightStreak: 0, wrongStreak: 0, lastCameo: null }
}

export interface AnswerEvent {
  correct: boolean
  /** Temps de réponse en ms. */
  ms: number
  /** Question réputée facile (vérification juste après la notion). */
  easy?: boolean
}

export interface Reaction {
  who: Character
  situation: Situation
  /** Plume intervient en invitée dans une leçon d'Igloo. */
  cameo: boolean
}

const STREAKS: Record<number, Situation> = { 3: 'streak3', 5: 'streak5', 10: 'streak10' }

/** Réaction à une réponse + nouvel état. */
export function react(s: CastState, e: AnswerEvent): { reaction: Reaction; state: CastState } {
  const asked = s.asked + 1
  const rightStreak = e.correct ? s.rightStreak + 1 : 0
  const wrongStreak = e.correct ? 0 : s.wrongStreak + 1
  const fast = e.ms < FAST_MS
  const careless = !e.correct && (fast || !!e.easy)
  // Plume se tait après 2 erreurs d'affilée (et tant qu'aucune bonne réponse n'est venue).
  const plumeQuiet = wrongStreak >= 2
  const cameoReady = s.pref === 'both' && s.host === 'igloo' && !plumeQuiet && (s.lastCameo === null || asked - s.lastCameo >= CAMEO_GAP)

  let reaction: Reaction
  if (!e.correct && plumeQuiet) {
    // Après deux erreurs, on rassure. Avec « Plume seule », elle rassure sans taquiner.
    const who: Character = s.pref === 'plume' ? 'plume' : 'igloo'
    reaction = { who, situation: 'reassure', cameo: false }
  } else if (e.correct) {
    const streak = STREAKS[rightStreak]
    if (cameoReady && (rightStreak >= 3 || fast)) reaction = { who: 'plume', situation: streak ?? (fast ? 'fast' : 'correct'), cameo: true }
    else reaction = { who: s.host, situation: streak ?? (fast && s.host === 'plume' ? 'fast' : 'correct'), cameo: false }
  } else if (careless && cameoReady) {
    reaction = { who: 'plume', situation: 'careless', cameo: true }
  } else {
    reaction = { who: s.host, situation: careless ? 'careless' : 'wrong', cameo: false }
  }

  return {
    reaction,
    state: { ...s, asked, rightStreak, wrongStreak, lastCameo: reaction.cameo ? asked : s.lastCameo },
  }
}

/** Réplique concrète d'une réaction (choix stable selon la graine). */
export function reactionLine(r: Reaction, seed: number): MascotLine {
  return line(r.who, r.situation, seed)
}

/**
 * Fin de leçon : Igloo félicite, puis Plume glisse sa pique (ou le seul coach choisi).
 * Leçon difficile (`struggled`, ex. moins de 50 % de réussite) : pas de pique, des mots doux.
 */
export function lessonEndLines(pref: CoachPref, o: { perfect: boolean; seed: number; struggled?: boolean }): MascotLine[] {
  const situation: Situation = o.struggled ? 'lessonEndGentle' : o.perfect ? 'lessonEndPerfect' : 'lessonEnd'
  const cast: Character[] = pref === 'both' ? ['igloo', 'plume'] : [pref]
  return cast.map((who, k) => line(who, situation, o.seed + k))
}

/** Classement : Plume commente le rang, Igloo propose quoi faire (ou le seul coach choisi fait les deux). */
export function leaderboardLines(pref: CoachPref, o: { rank: number | null; total: number; seed: number; missing?: number }): MascotLine[] {
  const commenter: Character = pref === 'igloo' ? 'igloo' : 'plume'
  const adviser: Character = pref === 'plume' ? 'plume' : 'igloo'
  return [rankLine({ rank: o.rank, total: o.total, missing: o.missing }, commenter), line(adviser, 'rankAction', o.seed)]
}

/** Test de passage : animateur choisi sur le chapitre (même règle que les leçons). */
export function placementHost(key: string, pref: CoachPref = 'both'): Character {
  return lessonHost(`placement:${key}`, pref)
}

/** Mascottes à montrer côte à côte (barre latérale, présentation). */
export function castFor(pref: CoachPref): Character[] {
  return pref === 'both' ? ['igloo', 'plume'] : [pref]
}
