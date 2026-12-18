/**
 * Phrases d'Igloo (mascotte, « il ») selon la série, l'heure et l'examen. Fonctions pures : testables.
 */
export type IglooMood = 'idle' | 'happy' | 'party' | 'sad' | 'sleep' | 'think' | 'wave'
export interface IglooLine {
  text: string
  pose: IglooMood
}

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`

const TIPS = [
  'Petit rappel : une carte ratée aujourd’hui, c’est une carte retenue demain.',
  'Astuce : à l’examen, réponds à tout, une case vide ne rapporte rien.',
  'Dix minutes par jour valent mieux qu’une nuit blanche la veille.',
  'Tes erreurs reviennent au bon moment : c’est fait exprès !',
]

export function homeLine(o: { hour: number; streak: number; today: boolean; finished: boolean; daysToExam: number | null; dayIndex: number }): IglooLine {
  const { hour, streak, today, finished, daysToExam } = o
  if (finished) return { text: 'Objectif du jour atteint ! Je suis fier de toi, à demain.', pose: 'party' }
  // Série en danger : Igloo s'endort en fin de journée tant que rien n'est fait.
  if (streak > 0 && !today && hour >= 17) return { text: `Ta série de ${plural(streak, 'jour')} s’endort… Une petite session et je me réveille !`, pose: 'sleep' }
  if (daysToExam !== null && daysToExam > 0 && daysToExam <= 14) return { text: `Plus que ${plural(daysToExam, 'jour')} avant l’examen. On revoit tes points faibles ?`, pose: 'think' }
  if (streak > 0 && !today) return { text: `${plural(streak, 'jour')} de série ! On la prolonge aujourd’hui ?`, pose: 'wave' }
  if (today) return { text: TIPS[((o.dayIndex % TIPS.length) + TIPS.length) % TIPS.length], pose: 'happy' }
  if (hour < 12) return { text: 'Bonjour ! Dix minutes ce matin et ta série démarre.', pose: 'wave' }
  return { text: 'Une petite session ? Ta série commence aujourd’hui.', pose: 'wave' }
}

/** Réaction d'Igloo aux lacunes (page Progrès). */
export function gapsLine(o: { attempts: number; worst: { topic: string; accuracy: number } | null; exam?: boolean }): IglooLine {
  if (o.attempts === 0) return { text: 'Je n’ai encore rien à analyser. Fais quelques cartes et je te dis où creuser.', pose: 'idle' }
  if (!o.worst)
    return {
      text: o.exam === false ? 'Aucun thème sous 80 % : tu gères ! Un exercice rédigé pour t’entraîner ?' : 'Aucun thème sous 80 % : tu gères ! Un examen blanc pour confirmer ?',
      pose: 'happy',
    }
  const pct = Math.round(o.worst.accuracy * 100)
  if (o.worst.accuracy < 0.5) return { text: `Aïe, « ${o.worst.topic} » coince (${pct} %). On le retravaille ensemble ?`, pose: 'sad' }
  return { text: `« ${o.worst.topic} » est à ${pct} %. Encore un effort et c’est acquis !`, pose: 'think' }
}
