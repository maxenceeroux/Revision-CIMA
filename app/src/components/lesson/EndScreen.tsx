import { useEffect, useMemo } from 'react'
import { motion } from 'motion/react'
import { haptic } from '../../lib/haptics'
import { streak } from '../../lib/stats'
import { useData } from '../../state/store'
import { Celebration } from '../fx/Celebration'
import { Confetti as CanvasConfetti } from '../fx/Confetti'
import { SPRING } from '../fx/springs'
import { BigButton, Kbd, LIcon, useEnter } from './kit'
import { CHARACTER_INFO } from '../mascot'
import type { MascotLine } from '../../lib/mascotLines'

/** Confettis légers (canvas), masqués si mouvement réduit. */
export function Confetti() {
  return <CanvasConfetti />
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`

export function EndScreen({
  title,
  stars,
  xp,
  quizCorrect,
  quizTotal,
  correct,
  wrong = 0,
  seconds,
  onContinue,
  continueLabel,
  onBack,
  lines = [],
}: {
  title: string
  stars: number
  xp: number
  quizCorrect: number
  quizTotal: number
  correct: number
  wrong?: number
  seconds?: number
  onContinue: () => void
  continueLabel: string
  onBack: () => void
  /** Duo de fin : Igloo félicite, puis Plume glisse sa pique (voir mascotDirector). */
  lines?: MascotLine[]
}) {
  useEffect(() => haptic('success'), [])
  useEnter(onContinue)
  const { attempts } = useData()
  const days = useMemo(() => streak(attempts), []) // eslint-disable-line react-hooks/exhaustive-deps
  const msg = stars === 3 ? 'Sans faute, impressionnant !' : stars === 2 ? 'Très bien joué !' : 'Tu l’as finie, c’est ça qui compte !'
  const answered = correct + wrong
  const accuracy = answered ? correct / answered : quizTotal ? quizCorrect / quizTotal : 1
  return (
    <Celebration
      title="Leçon terminée !"
      subtitle={
        <>
          <p>{title}</p>
          <p className="mt-1 font-bold text-fg">{msg}</p>
        </>
      }
      pose={stars >= 2 ? 'party' : 'happy'}
      cast={lines.length ? lines.map((l) => ({ who: l.who, pose: l.pose })) : undefined}
      streakDays={days}
      extra={(skip) => (
        <div className="flex gap-2" role="img" aria-label={`${stars} étoile${stars > 1 ? 's' : ''} sur 3`}>
          {[1, 2, 3].map((i) => (
            <motion.span
              key={i}
              initial={skip ? false : { scale: 0, rotate: -40, y: 10 }}
              animate={{ scale: 1, rotate: 0, y: 0 }}
              transition={{ ...SPRING.pop, delay: skip ? 0 : 0.25 + i * 0.14 }}
              className={i === 2 ? '-translate-y-2' : ''}
            >
              <LIcon name="star" size={i === 2 ? 52 : 44} filled={i <= stars} className={i <= stars ? 'text-amber-400 drop-shadow-sm' : 'text-line'} />
            </motion.span>
          ))}
        </div>
      )}
      stats={[
        { label: 'XP gagnés', value: xp, format: (n) => `+${Math.round(n)}`, tone: 'warn', icon: <LIcon name="spark" size={18} /> },
        { label: 'Précision', value: Math.round(accuracy * 100), format: (n) => `${Math.round(n)} %`, tone: 'ok' },
        ...(seconds !== undefined
          ? [{ label: 'Temps', value: seconds, format: fmtTime, tone: 'accent' as const }]
          : [{ label: 'Quiz', value: quizCorrect, format: (n: number) => `${Math.round(n)}/${quizTotal}`, tone: 'accent' as const }]),
      ]}
    >
      {lines.length > 0 && <EndDialogue lines={lines} />}
      <p className="text-sm font-semibold text-muted">
        Quiz final : <span className="font-extrabold text-fg">{`${quizCorrect}/${quizTotal}`}</span> · {correct} bonne{correct > 1 ? 's' : ''} réponse{correct > 1 ? 's' : ''}
      </p>
      <div className="w-full max-w-sm space-y-2 pt-2">
        <BigButton onClick={onContinue} autoFocus>
          {continueLabel} <Kbd>Entrée</Kbd>
        </BigButton>
        <button type="button" onClick={onBack} className="min-h-12 w-full rounded-2xl font-bold uppercase tracking-wide text-muted hover:bg-surface-2">
          Retour au parcours
        </button>
      </div>
    </Celebration>
  )
}

/** Les répliques de fin, sans redessiner les mascottes (le duo est déjà en haut de l'écran). */
function EndDialogue({ lines }: { lines: MascotLine[] }) {
  return (
    <div className="w-full max-w-sm space-y-2 text-left" aria-live="polite">
      {lines.map((l, i) => (
        <p
          key={l.who + i}
          data-speaker={l.who}
          className={`animate-pop rounded-2xl border bg-surface px-4 py-3 leading-snug text-fg shadow-[var(--shadow)] ${l.who === 'plume' ? 'border-violet/25' : 'border-line'}`}
          style={{ animationDelay: `${i * 400}ms` }}
        >
          <span className={`mb-0.5 block text-xs font-black uppercase tracking-wide ${l.who === 'plume' ? 'text-violet' : 'text-accent'}`}>{CHARACTER_INFO[l.who].name}</span>
          {l.text}
        </p>
      ))}
    </div>
  )
}
