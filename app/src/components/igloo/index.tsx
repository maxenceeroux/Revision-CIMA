/**
 * TEMPORARY STUB — replaced at merge by the animated Igloo component (same API).
 * Igloo is the app mascot: a ginger kitten (he/him).
 */
import { useEffect } from 'react'
import { motion, type TargetAndTransition } from 'motion/react'

export type IglooPose = 'idle' | 'happy' | 'party' | 'sad' | 'sleep' | 'think' | 'wave'

const POSE: Record<IglooPose, TargetAndTransition> = {
  idle: { y: [0, -2, 0], rotate: 0, transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } },
  happy: { y: [0, -14, 0, -6, 0], scaleY: [1, 1.06, 0.94, 1.02, 1], rotate: 0, transition: { duration: 0.6 } },
  party: { y: [0, -18, 0], rotate: [0, -8, 8, 0], transition: { duration: 0.7, repeat: 2 } },
  sad: { y: 4, rotate: -6, scaleY: 0.96, transition: { type: 'spring', stiffness: 200, damping: 14 } },
  sleep: { rotate: 8, y: 2, transition: { duration: 0.6 } },
  think: { rotate: [0, 6, 6], y: 0, transition: { duration: 0.5 } },
  wave: { rotate: [0, -6, 6, -6, 0], y: 0, transition: { duration: 0.9 } },
}

export function Igloo({
  pose = 'idle',
  size = 96,
  talking = false,
  className = '',
}: {
  pose?: IglooPose
  size?: number
  talking?: boolean
  className?: string
}) {
  return (
    <motion.span
      key={pose}
      aria-hidden="true"
      className={`inline-block shrink-0 origin-bottom ${className}`}
      style={{ width: size, height: size }}
      animate={talking ? { scaleY: [1, 1.03, 1], transition: { duration: 0.3, repeat: Infinity } } : POSE[pose]}
    >
      <img src={`${import.meta.env.BASE_URL}igloo.png`} alt="" width={size} height={size} draggable={false} className="size-full select-none object-contain" />
    </motion.span>
  )
}

export function IglooSays({
  text,
  pose = 'idle',
  size = 72,
  side = 'left',
  onDone,
  className = '',
}: {
  text: string
  pose?: IglooPose
  size?: number
  side?: 'left' | 'right'
  onDone?: () => void
  className?: string
}) {
  useEffect(() => {
    if (!onDone) return
    const t = window.setTimeout(onDone, 2600)
    return () => window.clearTimeout(t)
  }, [onDone, text])
  return (
    <div className={`flex items-end gap-2 ${side === 'right' ? 'flex-row-reverse' : ''} ${className}`}>
      <Igloo pose={pose} size={size} />
      <motion.p
        role="status"
        initial={{ opacity: 0, scale: 0.8, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 26 }}
        className={`relative mb-3 max-w-64 rounded-2xl border-2 border-line bg-surface px-3 py-2 text-[15px] font-semibold leading-snug ${side === 'right' ? 'origin-bottom-right' : 'origin-bottom-left'}`}
      >
        {text}
      </motion.p>
    </div>
  )
}
