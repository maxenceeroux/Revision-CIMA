import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useReducedMotion } from 'motion/react'
import { CHARACTER_INFO, Mascot, type Character, type MascotPose } from './Mascot'

export interface MascotSaysProps {
  who: Character
  text: string
  pose?: MascotPose
  /** Mascot size in px. */
  size?: number
  /** Which side the mascot stands on; the bubble takes the other side. */
  side?: 'left' | 'right'
  /** Called once the whole text is shown (typed out or revealed by a tap). */
  onDone?: () => void
  className?: string
  /** Milliseconds per character (default 24, i.e. fast). */
  speed?: number
  /** Show the speaker's name above the text (default true). */
  showName?: boolean
}

const VOWELS = /[aeiouyàâäéèêëîïôöùûüœæ]/i

/** Pause after a character, to give the typing a spoken rhythm. */
export function charDelay(ch: string, speed: number): number {
  if (/[.!?…]/.test(ch)) return speed * 9
  if (/[,;:]/.test(ch)) return speed * 5
  if (ch === '\n') return speed * 6
  return speed * (0.7 + Math.random() * 0.6)
}

/** How wide the mouth opens on a character: vowels open, consonants half, pauses close. */
export function mouthFor(ch: string): number {
  if (VOWELS.test(ch)) return 0.6 + Math.random() * 0.4
  if (/[a-zç]/i.test(ch)) return 0.15 + Math.random() * 0.25
  return 0
}

/** Name tag colour per character: Igloo orange, Plume violet ink. */
const TAG: Record<Character, string> = {
  igloo: 'text-accent',
  plume: 'text-violet',
}
const EDGE: Record<Character, string> = {
  igloo: 'border-line',
  plume: 'border-violet/25',
}

/**
 * A mascot with a speech bubble. The text types itself out quickly while the
 * mouth follows the letters; tapping the bubble shows everything at once.
 */
export function MascotSays({
  who,
  text,
  pose = 'idle',
  size = 96,
  side = 'left',
  onDone,
  className,
  speed = 24,
  showName = true,
}: MascotSaysProps) {
  const reduce = useReducedMotion() ?? false
  // Progress is tied to the text it belongs to, so a new text restarts cleanly.
  const [prog, setProg] = useState({ text, n: reduce ? text.length : 0 })
  if (prog.text !== text) setProg({ text, n: reduce ? text.length : 0 })
  const shown = prog.text === text ? prog.n : 0
  const finished = shown >= text.length
  const reveal = () => setProg({ text, n: text.length })

  const mouth = useMotionValue(0)
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  }, [onDone])

  useEffect(() => {
    if (finished) {
      mouth.set(0)
      return
    }
    const ch = text[shown] ?? ''
    mouth.set(mouthFor(ch))
    const t = setTimeout(() => setProg((p) => (p.text === text ? { text, n: p.n + 1 } : p)), charDelay(ch, speed))
    return () => clearTimeout(t)
  }, [shown, finished, text, speed, mouth])

  useEffect(() => {
    if (finished) doneRef.current?.()
  }, [finished, text])

  const bubbleOnRight = side === 'left'
  const name = CHARACTER_INFO[who].name

  return (
    <div
      className={`flex items-end gap-2 ${bubbleOnRight ? '' : 'flex-row-reverse'} ${className ?? ''}`}
      data-speaker={who}
    >
      <div className="shrink-0">
        <Mascot who={who} pose={pose} size={size} mouth={finished ? undefined : mouth} />
      </div>
      <motion.div
        className={`relative min-w-0 flex-1 cursor-pointer select-none rounded-2xl border ${EDGE[who]} bg-surface px-4 py-3 text-fg shadow-[var(--shadow)]`}
        style={{ originX: bubbleOnRight ? 0 : 1, originY: 1 }}
        initial={reduce ? false : { opacity: 0, scale: 0.85, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        onClick={reveal}
        data-testid={`${who}-bubble`}
      >
        {/* bubble tail pointing at the speaker */}
        <span
          aria-hidden="true"
          className={`absolute bottom-4 size-3 rotate-45 ${EDGE[who]} bg-surface ${
            bubbleOnRight ? '-left-[7px] border-b border-l' : '-right-[7px] border-t border-r'
          }`}
        />
        {showName && (
          <span aria-hidden="true" className={`mb-0.5 block text-xs font-black uppercase tracking-wide ${TAG[who]}`}>
            {name}
          </span>
        )}
        {/* Screen readers get the full sentence at once, politely, with the speaker's name. */}
        <span className="sr-only" aria-live="polite">
          {showName ? `${name} : ${text}` : text}
        </span>
        {/* Visible text: the full text reserves the final size, the typed part sits on top. */}
        <span aria-hidden="true" className="grid whitespace-pre-line leading-snug">
          <span className="invisible col-start-1 row-start-1">{text}</span>
          <span className="col-start-1 row-start-1">{text.slice(0, shown)}</span>
        </span>
      </motion.div>
    </div>
  )
}
