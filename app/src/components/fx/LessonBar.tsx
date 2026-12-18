import { motion, useReducedMotion } from 'motion/react'
import { SPRING } from './springs'

const TONE = { accent: 'bg-accent', ok: 'bg-ok', warn: 'bg-warn' } as const

/**
 * Thick lesson progress bar: springy fill (translateX only), glossy highlight on top,
 * and a bright sheen sweep each time `flash` changes (streak of right answers).
 * The fill element is 125 % wide and parked to the left so an overshoot never shows a gap.
 */
export function LessonBar({
  value,
  label,
  tone = 'ok',
  flash = 0,
  hot = false,
  className = '',
}: {
  value: number
  label: string
  tone?: keyof typeof TONE
  /** Increment to replay the streak flash. 0 = never. */
  flash?: number
  /** Streak mode: warmer fill. */
  hot?: boolean
  className?: string
}) {
  const reduce = useReducedMotion()
  const p = Math.max(0, Math.min(1, value))
  const pct = Math.round(p * 100)
  const fill = hot ? 'bg-warn' : TONE[tone]
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`relative h-4 w-full overflow-hidden rounded-full bg-surface-2 ${className}`}
    >
      <motion.div
        className={`absolute inset-y-0 -left-1/4 w-[125%] rounded-full ${fill} transition-colors duration-300`}
        initial={false}
        animate={{ x: `${(p - 1) * 80}%` }}
        transition={reduce ? { duration: 0 } : SPRING.fill}
      >
        {/* reflet brillant */}
        <span aria-hidden="true" className="absolute left-[22%] right-3 top-[3px] h-[4px] rounded-full bg-white/45" />
      </motion.div>
      {flash > 0 && !reduce && (
        <motion.span
          key={flash}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/80 to-transparent"
          initial={{ x: '-120%', opacity: 1 }}
          animate={{ x: '320%', opacity: [1, 1, 0] }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      )}
    </div>
  )
}
