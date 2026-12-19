import { useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Mascot, type Character, type MascotPose } from '../mascot'
import { Confetti } from './Confetti'
import { StatCard } from './StatCard'
import { StreakFlame } from './StreakFlame'
import { SPRING } from './springs'

export interface CelebrationStat {
  label: string
  value: number
  format?: (n: number) => string
  tone?: 'warn' | 'ok' | 'accent'
  icon?: ReactNode
}

/**
 * End-of-session screen: the mascot(s) jump in, title, optional extra (stars), stat cards popping in
 * one after the other with counting numbers, then the day streak flame lights up.
 * Whole sequence ≤ 2.2 s; one tap anywhere skips to the final state.
 */
export function Celebration({
  title,
  subtitle,
  pose = 'party',
  cast,
  confetti = true,
  stats,
  streakDays,
  extra,
  children,
}: {
  title: string
  subtitle?: ReactNode
  pose?: MascotPose
  /** Mascots shown side by side (default: Igloo alone, in `pose`). */
  cast?: { who: Character; pose: MascotPose }[]
  confetti?: boolean
  stats: CelebrationStat[]
  streakDays?: number
  /** Rendered between the title and the stat cards (e.g. stars). Receives `skip`. */
  extra?: (skip: boolean) => ReactNode
  children?: ReactNode
}) {
  const reduce = useReducedMotion()
  const [skip, setSkip] = useState(!!reduce)
  const base = extra ? 0.75 : 0.45
  const streakDelay = base + Math.max(stats.length, 3) * 0.18 + 0.5
  return (
    <div className="flex w-full flex-1 flex-col items-center justify-center gap-5 py-8 text-center" onPointerDown={() => setSkip(true)}>
      {confetti && !skip && <Confetti />}
      <motion.div
        initial={skip ? false : { scale: 0.3, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={SPRING.pop}
      >
        <div className="flex items-end justify-center">
          {(cast ?? [{ who: 'igloo' as const, pose }]).map((m, i) => (
            <Mascot key={m.who} who={m.who} pose={m.pose} size={cast && cast.length > 1 ? 116 : 132} className={i ? '-ml-4' : ''} />
          ))}
        </div>
      </motion.div>
      <motion.div initial={skip ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING.bouncy, delay: skip ? 0 : 0.15 }}>
        <h1 className="text-3xl font-extrabold tracking-tight text-warn">{title}</h1>
        {subtitle && <div className="mt-1 text-muted">{subtitle}</div>}
      </motion.div>
      {extra?.(skip)}
      {stats.length > 0 && (
        <dl className="grid w-full max-w-sm gap-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
          {stats.map((s, i) => (
            <StatCard key={s.label} {...s} delay={base + i * 0.18} skip={skip} />
          ))}
        </dl>
      )}
      {streakDays !== undefined && streakDays > 0 && (
        <motion.p
          initial={skip ? false : { opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ ...SPRING.pop, delay: skip ? 0 : streakDelay }}
          className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-4 py-1.5 font-extrabold text-warn"
        >
          <StreakFlame size={26} delay={skip ? 0 : streakDelay + 0.05} />
          Série : {streakDays} jour{streakDays > 1 ? 's' : ''}
        </motion.p>
      )}
      {children}
    </div>
  )
}
