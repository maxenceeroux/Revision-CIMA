import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { animate, motion, useReducedMotion } from 'motion/react'
import { Icon } from './Icon'

type Variant = 'primary' | 'secondary' | 'ghost' | 'ok' | 'bad'

/** Boutons en relief : ombre basse pleine qui s'enfonce au toucher (classes `press-3d` / `edge-*` de index.css). */
const VARIANTS: Record<Variant, string> = {
  primary: 'press-3d edge-accent bg-accent text-accent-fg disabled:border-transparent disabled:bg-line disabled:text-muted',
  secondary: 'press-3d border-2 border-line bg-surface text-fg disabled:text-muted',
  ghost: 'text-accent hover:bg-surface-2 active:bg-accent-soft transition disabled:opacity-50',
  ok: 'press-3d edge-ok bg-ok text-ok-fg disabled:bg-line disabled:text-muted',
  bad: 'press-3d edge-bad bg-bad text-bad-fg disabled:bg-line disabled:text-muted',
}

const BASE = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-extrabold tracking-wide'

/** Classes d'un bouton, pour styler un lien comme un bouton. */
export function buttonClass(variant: Variant = 'primary', className = ''): string {
  return `${BASE} ${VARIANTS[variant]} ${className}`
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button {...rest} className={buttonClass(variant, className)}>
      {children}
    </button>
  )
}

/** Lien de navigation avec l'apparence d'un bouton en relief. */
export function LinkButton({ variant = 'primary', className = '', ...rest }: LinkProps & { variant?: Variant }) {
  return <Link {...rest} className={buttonClass(variant, className)} />
}

export function ProgressBar({ value, label, tone = 'accent' }: { value: number; label: string; tone?: 'accent' | 'ok' | 'warn' | 'bad' }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  const color = { accent: 'bg-accent', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }[tone]
  return (
    <div
      className="h-4 w-full overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset"
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full ${color} ${pct > 4 ? 'progress-shine' : ''} transition-[width] duration-500 ease-[var(--ease-spring)]`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export function toneFor(ratio: number): 'ok' | 'warn' | 'bad' | 'accent' {
  if (ratio >= 0.75) return 'ok'
  if (ratio >= 0.4) return 'accent'
  if (ratio > 0) return 'warn'
  return 'bad'
}

export function PageHeader({ title, subtitle, back, right }: { title: string; subtitle?: string; back?: string; right?: ReactNode }) {
  return (
    <header className="mb-5 flex items-start gap-3">
      {back && (
        <Link to={back} aria-label="Retour" className="press-3d grid size-11 shrink-0 place-items-center rounded-2xl border-2 border-line bg-surface text-muted">
          <Icon name="left" strokeWidth={2.75} />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] leading-tight font-black tracking-tight md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 font-semibold text-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  )
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`animate-pop rounded-3xl border-2 border-line bg-surface p-5 shadow-card ${className}`}>{children}</section>
}

export function Chip({
  active,
  children,
  onClick,
  label,
}: {
  active?: boolean
  children: ReactNode
  onClick?: () => void
  label?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      className={`press-3d min-h-11 shrink-0 rounded-2xl border-2 px-4 text-sm font-extrabold [--edge-h:3px] ${
        active ? 'edge-accent border-transparent bg-accent text-accent-fg' : 'border-line bg-surface text-fg'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Nombre qui monte jusqu'à sa valeur (≤ 300 ms) puis rebondit ; affichage direct si « réduire les animations ».
 * Le texte final est toujours rendu tel quel pour les lecteurs d'écran (aria-label du parent conseillé).
 */
export function CountUp({ value, format = String, className = '' }: { value: number; format?: (n: number) => string; className?: string }) {
  const reduce = useReducedMotion()
  const from = useRef(reduce ? value : 0)
  const [shown, setShown] = useState(from.current)
  const [bump, setBump] = useState(0)
  useEffect(() => {
    if (reduce || from.current === value) {
      from.current = value
      setShown(value)
      return
    }
    const ctl = animate(from.current, value, {
      duration: 0.3,
      ease: 'easeOut',
      onUpdate: (v) => setShown(Math.round(v)),
      onComplete: () => setBump((b) => b + 1),
    })
    from.current = value
    return () => ctl.stop()
  }, [value, reduce])
  return (
    <motion.span
      key={bump}
      className={`inline-block tabular-nums ${className}`}
      initial={false}
      animate={bump && !reduce ? { scale: [1, 1.2, 1] } : undefined}
      transition={{ duration: 0.25 }}
    >
      {format(shown)}
    </motion.span>
  )
}

/** Pastille d'icône colorée et ronde (raccourcis, tuiles, en-têtes de cartes). */
export type Hue = 'accent' | 'ok' | 'bad' | 'warn' | 'blue' | 'violet'
export const HUE: Record<Hue, { soft: string; text: string; solid: string; edge: string }> = {
  accent: { soft: 'bg-accent-soft', text: 'text-accent', solid: 'bg-accent text-accent-fg', edge: 'edge-accent' },
  ok: { soft: 'bg-ok-soft', text: 'text-ok', solid: 'bg-ok text-ok-fg', edge: 'edge-ok' },
  bad: { soft: 'bg-bad-soft', text: 'text-bad', solid: 'bg-bad text-bad-fg', edge: 'edge-bad' },
  // text-surface : blanc en clair, encre en sombre (les teintes sombres sont claires) → AA dans les deux thèmes
  warn: { soft: 'bg-warn-soft', text: 'text-warn', solid: 'bg-warn text-surface', edge: '' },
  blue: { soft: 'bg-blue-soft', text: 'text-blue', solid: 'bg-blue text-surface', edge: 'edge-blue' },
  violet: { soft: 'bg-violet-soft', text: 'text-violet', solid: 'bg-violet text-surface', edge: 'edge-violet' },
}

export function IconBadge({ hue = 'accent', size = 'md', children }: { hue?: Hue; size?: 'sm' | 'md' | 'lg'; children: ReactNode }) {
  const s = { sm: 'size-9 rounded-xl', md: 'size-11 rounded-2xl', lg: 'size-14 rounded-2xl' }[size]
  return <span className={`grid shrink-0 place-items-center ${s} ${HUE[hue].soft} ${HUE[hue].text}`}>{children}</span>
}
