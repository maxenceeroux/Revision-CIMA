import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { CountUp } from './CountUp'
import { SPRING } from './springs'

const TONES = {
  warn: { box: 'border-warn bg-warn', text: 'text-warn' },
  ok: { box: 'border-ok bg-ok', text: 'text-ok' },
  accent: { box: 'border-accent bg-accent', text: 'text-accent' },
} as const

/**
 * End-of-session stat card: colored header label, white body with a counting number.
 * Pops in (spring + overshoot) after `delay` seconds; `skip` shows the final state at once.
 */
export function StatCard({
  label,
  value,
  format,
  icon,
  tone = 'accent',
  delay = 0,
  skip = false,
}: {
  label: string
  value: number
  format?: (n: number) => string
  icon?: ReactNode
  tone?: keyof typeof TONES
  delay?: number
  skip?: boolean
}) {
  const t = TONES[tone]
  return (
    <motion.div
      initial={skip ? false : { opacity: 0, y: 24, scale: 0.7 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...SPRING.pop, delay: skip ? 0 : delay }}
      className={`overflow-hidden rounded-2xl border-2 ${t.box}`}
    >
      <dt className="px-2 py-1 text-center text-[11px] font-extrabold uppercase tracking-wider text-white dark:text-black">{label}</dt>
      <dd className={`flex items-center justify-center gap-1 rounded-t-xl bg-surface px-2 py-3 text-xl font-extrabold ${t.text}`}>
        {icon}
        <CountUp value={value} format={format} delay={delay + 0.15} duration={0.8} skip={skip} />
      </dd>
    </motion.div>
  )
}
