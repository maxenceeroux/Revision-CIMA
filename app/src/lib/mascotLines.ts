/**
 * Répliques des mascottes, par situation et par personnage. Fonctions pures : testables.
 *
 * Igloo (« il ») : doux, encourageant. Plume (« elle ») : taquine, pince-sans-rire, toujours
 * gentille : elle taquine l'erreur, jamais l'élève, et se tait après des erreurs répétées
 * (voir mascotDirector). Tutoiement, phrases courtes (≤ 90 caractères une fois remplies).
 */
import type { Character, MascotPose } from '../components/mascot/Mascot'

export type { Character } from '../components/mascot/Mascot'

export interface MascotLine {
  who: Character
  text: string
  pose: MascotPose
}

export type Situation =
  | 'lessonStart'
  | 'correct'
  | 'fast'
  | 'streak3'
  | 'streak5'
  | 'streak10'
  | 'wrong'
  | 'careless'
  | 'reassure'
  | 'lessonEnd'
  | 'lessonEndPerfect'
  | 'lessonEndGentle'
  | 'placementIntro'
  | 'placementPass'
  | 'placementFail'
  | 'rankAction'

type Entry = readonly [text: string, pose: MascotPose]

/** Répliques sans paramètre. `{min}` = durée de la leçon (minutes), remplacé par `fill`. */
export const LINES: Record<Character, Record<Situation, readonly Entry[]>> = {
  igloo: {
    lessonStart: [
      ['C’est parti ! {min} minutes et c’est dans la poche.', 'wave'],
      ['Nouvelle leçon, nouvelles notions. On y va ensemble ?', 'wave'],
      ['Prends ton temps, je suis juste à côté.', 'happy'],
    ],
    correct: [
      ['Bonne réponse, bravo !', 'happy'],
      ['Exactement ! Tu as tout compris.', 'happy'],
      ['Juste ! Continue comme ça.', 'happy'],
      ['Super, c’est bien ça !', 'happy'],
    ],
    fast: [['Rapide et juste, bravo !', 'happy']],
    streak3: [['3 d’affilée ! Tu es sur une belle lancée.', 'party']],
    streak5: [['5 bonnes réponses de suite, quelle forme !', 'party']],
    streak10: [['10 d’affilée ! Je suis tellement fier de toi.', 'party']],
    wrong: [
      ['Pas grave, on apprend en se trompant.', 'sad'],
      ['Presque ! Lis l’explication, ça va venir.', 'sad'],
      ['Ce n’est pas encore ça, mais tu t’en approches.', 'sad'],
      ['Cette carte reviendra au bon moment, promis.', 'sad'],
    ],
    careless: [
      ['Oups, un peu trop vite ! Tu la connais, celle-là.', 'think'],
      ['Prends une seconde de plus, tu sais le faire.', 'think'],
    ],
    reassure: [
      ['On ralentit un peu ? Lis bien l’explication, tu vas y arriver.', 'idle'],
      ['Ce n’est pas grave du tout. Une question à la fois, ensemble.', 'idle'],
      ['Les notions difficiles prennent du temps. Je reste avec toi.', 'idle'],
    ],
    lessonEnd: [
      ['Leçon terminée ! Je suis fier de toi.', 'party'],
      ['Bravo, une leçon de plus dans la poche !', 'party'],
      ['Bien joué, tu as fait du super travail !', 'party'],
    ],
    lessonEndPerfect: [['Zéro faute ! Quelle leçon, bravo !', 'party']],
    lessonEndGentle: [['Leçon terminée, et c’est ça qui compte. On la reverra ensemble.', 'happy']],
    placementIntro: [['Tu connais déjà ce chapitre ? Montre-le et on passe à la suite !', 'think']],
    placementPass: [['Chapitre validé, bravo ! Tu peux passer à la suite.', 'party']],
    placementFail: [['Pas encore, et ce n’est rien : la leçon t’attend, on y va ensemble.', 'sad']],
    rankAction: [
      ['Une leçon par jour, et tu grimpes vite !', 'wave'],
      ['Termine une leçon aujourd’hui pour gagner des points.', 'wave'],
      ['Garde ta série : c’est là que les points s’accumulent.', 'wave'],
    ],
  },
  plume: {
    lessonStart: [
      ['Allez, montre-moi ce que tu sais. Je prends des notes.', 'smug'],
      ['{min} minutes. Les chiffres t’attendent, moi aussi.', 'wave'],
      ['On commence ? Promis, je ne regarde pas… beaucoup.', 'smug'],
    ],
    correct: [
      ['Juste. Je n’aurais pas dit mieux. Enfin, si, mais bon.', 'smug'],
      ['Bien vu. Ton futur toi, diplômé du CIMA, te dit merci.', 'happy'],
      ['Correct. Je note, je note.', 'smug'],
      ['Pas mal du tout. Je suis presque impressionnée.', 'happy'],
    ],
    fast: [
      ['Rapide et juste. Tu m’enlèves les mots de la bouche.', 'smug'],
      ['Déjà répondu ? J’avais à peine fini de lire.', 'smug'],
    ],
    streak3: [['Trois de suite ? Bon, je retire ce que je n’ai pas dit.', 'smug']],
    streak5: [['Cinq d’affilée. Je commence à craindre pour ma réputation.', 'happy']],
    streak10: [['Dix sans faute ! Même un bilan n’est pas aussi bien équilibré.', 'party']],
    wrong: [
      ['Raté, mais avec panache. Regarde l’explication.', 'eyeroll'],
      ['Cette réponse avait l’air sûre d’elle. Elle avait tort.', 'smug'],
      ['Ah, le piège classique. Il en a eu d’autres avant toi.', 'smug'],
      ['Pas celle-là. Débit et crédit adorent nous embrouiller.', 'eyeroll'],
    ],
    careless: [
      ['Plus vite que ton ombre… mais l’énoncé, lui, n’était pas pressé. On relit ?', 'eyeroll'],
      ['Celle-là était facile. Elle va se vexer, tu sais.', 'smug'],
      ['Doucement ! Même les questions faciles aiment être lues.', 'eyeroll'],
      ['Trop rapide ! Les chiffres ne vont pas s’envoler.', 'smug'],
    ],
    reassure: [
      ['Hé, ça arrive à tout le monde. On reprend tranquillement.', 'idle'],
      ['Pas de souci. Lis l’explication, je t’attends.', 'idle'],
    ],
    lessonEnd: [
      ['Pas mal. On en refait une demain ? Pour le plaisir.', 'smug'],
      ['Terminé. Même le compte de résultat est content.', 'smug'],
      ['Bon. Je dois admettre que c’était propre.', 'smug'],
    ],
    lessonEndPerfect: [['Zéro faute. Rien à redire, et ça m’agace un peu.', 'smug']],
    lessonEndGentle: [['Celle-là était coriace. Tu l’as finie quand même, chapeau.', 'happy']],
    placementIntro: [['Alors comme ça, tu connais déjà tout ? Prouve-le.', 'smug']],
    placementPass: [['Validé. D’accord, tu ne bluffais pas.', 'party']],
    placementFail: [['Presque ! On repasse par la leçon, c’est plus sûr.', 'idle']],
    rankAction: [
      ['Une leçon de plus et tu doubles quelqu’un. Je dis ça…', 'smug'],
      ['Ta série, c’est ton meilleur investissement. Rendement garanti.', 'smug'],
    ],
  },
}

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`

/** Choix stable dans une liste : même graine, même réplique. */
export function pickIndex(len: number, seed: number): number {
  return ((Math.trunc(seed) % len) + len) % len
}

export function fill(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))
}

/** Réplique d'une situation pour un personnage. */
export function line(who: Character, situation: Situation, seed = 0, vars?: Record<string, string | number>): MascotLine {
  const pool = LINES[who][situation]
  const [text, pose] = pool[pickIndex(pool.length, seed)]
  return { who, text: fill(text, vars), pose }
}

/* ─── Accueil (selon l'heure, la série, la date d'examen) ────────────────────── */

const TIPS: Record<Character, readonly Entry[]> = {
  igloo: [
    ['Petit rappel : une carte ratée aujourd’hui, c’est une carte retenue demain.', 'happy'],
    ['Astuce : à l’examen, réponds à tout, une case vide ne rapporte rien.', 'happy'],
    ['Dix minutes par jour valent mieux qu’une nuit blanche la veille.', 'happy'],
    ['Tes erreurs reviennent au bon moment : c’est fait exprès !', 'happy'],
  ],
  plume: [
    ['Astuce : un bilan qui ne s’équilibre pas, c’est rarement la faute du bilan.', 'smug'],
    ['Rappel : un écart défavorable, ce n’est pas une opinion.', 'smug'],
    ['Réponds à tout à l’examen. Une case vide, c’est zéro garanti.', 'smug'],
    ['Tes erreurs reviennent te voir exprès. Moi aussi, d’ailleurs.', 'smug'],
  ],
}

export interface HomeInput {
  hour: number
  streak: number
  today: boolean
  finished: boolean
  daysToExam: number | null
  dayIndex: number
}

/** Accueil, dit par `who`. */
export function welcomeLine(o: HomeInput, who: Character): MascotLine {
  const { hour, streak, today, finished, daysToExam } = o
  const igloo = who === 'igloo'
  const say = (text: string, pose: MascotPose): MascotLine => ({ who, text, pose })
  if (finished) return igloo ? say('Objectif du jour atteint ! Je suis fier de toi, à demain.', 'party') : say('Objectif du jour atteint. Je l’avoue : tu m’impressionnes un peu.', 'party')
  // Série en danger : la mascotte s'endort en fin de journée tant que rien n'est fait.
  if (streak > 0 && !today && hour >= 17)
    return igloo
      ? say(`Ta série de ${plural(streak, 'jour')} s’endort… Une petite session et je me réveille !`, 'sleep')
      : say(`Ta série de ${plural(streak, 'jour')} fait la sieste. Ne la laisse pas hiberner.`, 'sleep')
  if (daysToExam !== null && daysToExam > 0 && daysToExam <= 14)
    return igloo
      ? say(`Plus que ${plural(daysToExam, 'jour')} avant l’examen. On revoit tes points faibles ?`, 'think')
      : say(`J-${daysToExam} avant l’examen. Tes points faibles ne vont pas se réviser seuls.`, 'think')
  if (streak > 0 && !today)
    return igloo
      ? say(`${plural(streak, 'jour')} de série ! On la prolonge aujourd’hui ?`, 'wave')
      : say(`${plural(streak, 'jour')} de série. S’arrêter là, ce serait du gâchis.`, 'wave')
  if (today) {
    const tips = TIPS[who]
    const [text, pose] = tips[pickIndex(tips.length, o.dayIndex)]
    return say(text, pose)
  }
  if (hour < 12)
    return igloo ? say('Bonjour ! Dix minutes ce matin et ta série démarre.', 'wave') : say('Bonjour. Un café, puis dix minutes de compta ? Dans cet ordre.', 'wave')
  return igloo ? say('Une petite session ? Ta série commence aujourd’hui.', 'wave') : say('Une petite session ? Promis, je ne compte pas tes erreurs. Presque.', 'smug')
}

/* ─── Progrès : réaction à la lacune la plus forte ───────────────────────────── */

export interface GapsInput {
  attempts: number
  worst: { topic: string; accuracy: number } | null
  exam?: boolean
}

export function progressLine(o: GapsInput, who: Character): MascotLine {
  const igloo = who === 'igloo'
  const say = (text: string, pose: MascotPose): MascotLine => ({ who, text, pose })
  if (o.attempts === 0)
    return igloo
      ? say('Je n’ai encore rien à analyser. Fais quelques cartes et je te dis où creuser.', 'idle')
      : say('Rien à analyser pour l’instant. Même moi, je ne lis pas dans les pensées.', 'idle')
  if (!o.worst) {
    if (!igloo) return say('Aucun thème sous 80 %. Je cherche une faille… rien. Bravo.', 'smug')
    return say(
      o.exam === false ? 'Aucun thème sous 80 % : tu gères ! Un exercice rédigé pour t’entraîner ?' : 'Aucun thème sous 80 % : tu gères ! Un examen blanc pour confirmer ?',
      'happy',
    )
  }
  const pct = Math.round(o.worst.accuracy * 100)
  const t = o.worst.topic
  if (o.worst.accuracy < 0.5)
    return igloo ? say(`Aïe, « ${t} » coince (${pct} %). On le retravaille ensemble ?`, 'sad') : say(`« ${t} » coince (${pct} %). On s’y met avant qu’il s’installe ?`, 'think')
  return igloo ? say(`« ${t} » est à ${pct} %. Encore un effort et c’est acquis !`, 'think') : say(`« ${t} » à ${pct} %. Encore un effort, il est presque à toi.`, 'smug')
}

/* ─── Classement : commentaire du rang ───────────────────────────────────────── */

/**
 * `missing` : l'élève a des points mais n'est pas classé (seuil de réponses de la catégorie, ex. Cerveau
 * 50 réponses) : nombre de réponses manquantes, 0 si la raison est autre. Absent : aucun point.
 */
export function rankLine(o: { rank: number | null; total: number; missing?: number }, who: Character): MascotLine {
  const { rank, total, missing } = o
  const igloo = who === 'igloo'
  const say = (text: string, pose: MascotPose): MascotLine => ({ who, text, pose })
  if (rank === null && missing !== undefined && missing > 0)
    return igloo
      ? say(`Encore ${plural(missing, 'réponse')} et tu entres au classement !`, 'wave')
      : say(`Plus que ${plural(missing, 'réponse')} avant le classement. Tu y es presque.`, 'smug')
  if (rank === null && missing !== undefined)
    return igloo ? say('Pas encore classé ici cette semaine. Continue, ça vient !', 'wave') : say('Pas encore classé ici. Le classement t’attend, il est patient.', 'smug')
  if (rank === null)
    return igloo ? say('Pas encore de points cette semaine. Une leçon et tu entres au classement !', 'wave') : say('Pas encore de points cette semaine. Le classement t’attend, il est patient.', 'smug')
  if (rank === 1) return igloo ? say('Numéro 1 ! Je suis tellement fier de toi.', 'party') : say('Numéro 1. Je savais que tu avais ça en toi. Bon, je l’espérais.', 'party')
  if (rank <= 3) return igloo ? say(`${rank}e, sur le podium ! Bravo !`, 'happy') : say(`${rank}e. Les autres vont devoir réviser leurs prévisions.`, 'smug')
  if (rank <= Math.max(3, Math.ceil(total / 2)))
    return igloo ? say(`${rank}e sur ${total}, belle place ! Le podium n’est pas loin.`, 'happy') : say(`${rank}e sur ${total}. Pas mal, mais le podium a une place pour toi.`, 'smug')
  return igloo ? say(`${rank}e sur ${total}. Chaque leçon te fait monter, on continue ?`, 'wave') : say(`${rank}e sur ${total}. Le meilleur moment pour grimper, c’est maintenant.`, 'wave')
}
