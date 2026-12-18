import { useEffect, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { QuestionLang } from '../../content/types'
import { PressButton } from '../fx/PressButton'
import { SPRING } from '../fx/springs'

/* ─── Icônes propres au parcours ──────────────────────────────────────────── */

const P = {
  star: 'M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z',
  crown: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  play: 'M8 5v14l11-7z',
  path: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a3 3 0 0 1 3-3h7M18 9v6a3 3 0 0 1-3 3H8',
  bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
} as const
export type LessonIconName = keyof typeof P

export function LIcon({ name, size = 22, className = '', filled = false }: { name: LessonIconName; size?: number; className?: string; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={P[name]} />
    </svg>
  )
}

export function Stars({ value, size = 16, className = '' }: { value: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex gap-0.5 ${className}`} role="img" aria-label={`${value} étoile${value > 1 ? 's' : ''} sur 3`}>
      {[1, 2, 3].map((i) => (
        <LIcon key={i} name="star" size={size} filled={i <= value} className={i <= value ? 'text-amber-400' : 'text-line'} />
      ))}
    </span>
  )
}

/* ─── Clavier : Entrée = action principale ────────────────────────────────── */

const INTERACTIVE = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'SUMMARY'])

/** Appelle `fn` sur Entrée (sauf si le focus est sur un élément qui gère déjà Entrée). */
export function useEnter(fn: () => void, enabled = true): void {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (!enabled) return
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.isComposing) return
      const t = e.target as HTMLElement | null
      if (t && INTERACTIVE.has(t.tagName)) return
      e.preventDefault()
      ref.current()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [enabled])
}

/* ─── Barre d'action (gros bouton en bas, zone du pouce) ──────────────────── */

export function ActionBar({ children, tone = 'none' }: { children: ReactNode; tone?: 'none' | 'ok' | 'bad' | 'info' }) {
  const bg = { none: '', ok: 'bg-ok-soft', bad: 'bg-bad-soft', info: 'bg-accent-soft' }[tone]
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 overflow-hidden border-t-2 border-line bg-bg px-4 pb-safe pt-3 md:-mx-8 md:px-8">
      {/* Bandeau de résultat : la couleur glisse depuis le bas (ressort) */}
      <AnimatePresence initial={false}>
        {tone !== 'none' && (
          <motion.div
            key={tone}
            aria-hidden="true"
            className={`absolute inset-0 ${bg}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={SPRING.bouncy}
          />
        )}
      </AnimatePresence>
      <div className="relative mx-auto max-w-2xl pb-3">{children}</div>
    </div>
  )
}

export function BigButton({
  children,
  onClick,
  disabled,
  variant = 'primary',
  autoFocus,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  variant?: 'primary' | 'ok' | 'bad' | 'secondary'
  autoFocus?: boolean
}) {
  return (
    <PressButton onClick={onClick} disabled={disabled} variant={variant} autoFocus={autoFocus}>
      {children}
    </PressButton>
  )
}

/** Petite pastille « clavier » visible seulement sur desktop. */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="ml-1 hidden rounded-md border border-current/30 px-1.5 text-xs font-medium opacity-70 md:inline">{children}</kbd>
}

/* ─── Bascule EN / FR de toute la leçon ───────────────────────────────────── */

export function LangSwitch({ lang, onChange }: { lang: QuestionLang; onChange: (l: QuestionLang) => void }) {
  const fr = lang === 'fr'
  return (
    <button
      type="button"
      aria-pressed={fr}
      aria-label="Afficher la leçon en français"
      title={fr ? 'Revenir à l’anglais (langue de l’examen)' : 'Afficher en français'}
      onClick={() => onChange(fr ? 'en' : 'fr')}
      className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-muted transition hover:border-accent"
    >
      <span className={fr ? 'opacity-50' : 'text-fg'}>EN</span>
      <span aria-hidden="true" className="opacity-40">/</span>
      <span className={fr ? 'text-accent' : 'opacity-50'}>FR</span>
    </button>
  )
}

/** Choisit la version FR si demandée et disponible. */
export function pick(lang: QuestionLang, en: string, fr?: string): string {
  return lang === 'fr' && fr?.trim() ? fr : en
}
