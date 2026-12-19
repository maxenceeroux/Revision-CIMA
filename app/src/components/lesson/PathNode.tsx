import { forwardRef, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Icon } from '../Icon'
import { lessonPath, type PathNode as PathNodeData } from '../../lib/lessons'
import { currentUser } from '../../state/store'
import { Burst } from '../fx/Burst'
import { SPRING } from '../fx/springs'
import { LIcon, Stars } from './kit'

/* ─── Mémoire locale des nœuds déjà vus débloqués (animation de déblocage une seule fois) ── */

/** Par compte (id ou 'guest') : un autre compte du même appareil a son propre historique. */
const seenKey = () => `cima:v1:${currentUser()}:fx-unlocked`

function readSeen(): Set<string> | null {
  try {
    localStorage.removeItem('cima.fx.unlocked') // ancienne clé commune à tous les comptes
    const raw = localStorage.getItem(seenKey())
    return raw ? new Set(JSON.parse(raw) as string[]) : null
  } catch {
    return null
  }
}

/**
 * Renvoie les ids des nœuds débloqués depuis la dernière visite de la carte (à animer).
 * Première visite : on mémorise sans rien animer. Purement visuel (localStorage).
 */
export function useFreshUnlocks(unlockedIds: string[]): Set<string> {
  const [fresh] = useState(() => {
    const seen = readSeen()
    if (!seen) return new Set<string>()
    return new Set(unlockedIds.filter((id) => !seen.has(id)))
  })
  const key = unlockedIds.join('|')
  useEffect(() => {
    try {
      const seen = readSeen() ?? new Set<string>()
      for (const id of unlockedIds) seen.add(id)
      localStorage.setItem(seenKey(), JSON.stringify([...seen]))
    } catch {
      /* stockage indisponible : pas d'animation de déblocage, rien de grave */
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return fresh
}

/* ─── Nœud du parcours : rond en relief qui s'enfonce, sautille, se débloque ─────────── */

export const PathNodeView = forwardRef<
  HTMLAnchorElement,
  { node: PathNodeData; x: number; started: boolean; fresh: boolean; order: number }
>(function PathNodeView({ node: n, x, started, fresh, order }, ref) {
  const reduce = useReducedMotion()
  const title = n.lesson.title_fr || n.lesson.title
  const isCurrent = n.status === 'current'
  const locked = n.status === 'locked'
  // déblocage : on montre d'abord le cadenas, puis il saute et laisse place à l'icône
  const [unlocking, setUnlocking] = useState(fresh && !reduce)
  const timer = useRef(0)
  useEffect(() => {
    if (!unlocking) return
    timer.current = window.setTimeout(() => setUnlocking(false), 450 + order * 120)
    return () => window.clearTimeout(timer.current)
  }, [unlocking, order])

  const face = locked
    ? 'bg-surface-2 text-muted'
    : n.status === 'done'
      ? 'bg-amber-400 text-white'
      : 'bg-accent text-accent-fg'
  const lip = locked ? 'bg-line' : n.status === 'done' ? 'bg-amber-600' : 'bg-accent brightness-[0.72]'

  const icon = unlocking ? (
    <motion.span key="lock" exit={{ scale: 0, rotate: 25, opacity: 0, transition: { duration: 0.16 } }} animate={{ rotate: [0, -12, 12, -8, 0] }} transition={{ duration: 0.4 }}>
      <LIcon name="lock" size={26} />
    </motion.span>
  ) : (
    <motion.span
      key={n.status}
      initial={fresh && !reduce ? { scale: 0, rotate: -30 } : false}
      animate={{ scale: 1, rotate: 0 }}
      transition={SPRING.pop}
    >
      {n.status === 'done' ? <Icon name="check" size={34} /> : isCurrent ? <LIcon name="play" size={30} filled /> : <LIcon name="lock" size={26} />}
    </motion.span>
  )

  const inner = (
    <>
      {isCurrent && (
        <motion.span
          aria-hidden="true"
          className="relative z-10 mb-2 rounded-xl border-2 border-line bg-surface px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-accent shadow-card"
          initial={reduce ? false : { y: 8, opacity: 0, scale: 0.8 }}
          animate={reduce ? { opacity: 1 } : { y: [0, -4, 0], opacity: 1, scale: 1 }}
          transition={reduce ? undefined : { y: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }, default: SPRING.pop }}
        >
          {started ? 'Reprendre' : 'Commencer'}
          <span className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-line bg-surface" />
        </motion.span>
      )}
      <motion.span
        className="relative block size-[76px]"
        // sautille doucement (squash & stretch) pour la leçon en cours
        animate={isCurrent && !reduce ? { y: [0, -7, 0, 0], scaleY: [1, 1.05, 0.95, 1], scaleX: [1, 0.97, 1.04, 1] } : undefined}
        transition={isCurrent ? { duration: 0.7, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' } : undefined}
        style={{ transformOrigin: '50% 100%' }}
      >
        <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 top-[7px] rounded-full ${lip}`} />
        <span
          className={`absolute inset-x-0 bottom-[7px] top-0 grid place-items-center rounded-full transition-transform duration-[70ms] ease-out group-active:translate-y-[6px] ${face}`}
        >
          {/* reflet */}
          {!locked && <span aria-hidden="true" className="absolute left-[18%] top-[12%] h-[18%] w-[34%] -rotate-[20deg] rounded-full bg-white/35" />}
          <AnimatePresence mode="wait" initial={false}>
            {icon}
          </AnimatePresence>
          {fresh && !unlocking && !reduce && <Burst color={n.status === 'done' ? 'bg-amber-400' : 'bg-accent'} radius={52} count={10} />}
        </span>
        {isCurrent && !reduce && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-[7px] top-0 rounded-full border-4 border-accent"
            animate={{ scale: [1, 1.3], opacity: [0.55, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
          />
        )}
      </motion.span>
      {n.status === 'done' &&
        (n.stars > 0 ? (
          <Stars value={n.stars} className="mt-2" />
        ) : (
          <span className="mt-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">Validée par test</span>
        ))}
      <span className={`mt-1 max-w-44 text-center text-sm font-semibold leading-tight ${locked ? 'text-muted' : ''}`}>{title}</span>
      {isCurrent && (
        <span className="mt-1 rounded-full bg-accent-soft px-3 py-0.5 text-xs font-bold text-accent">
          {started ? 'Reprendre' : 'Commencer'} · {n.lesson.minutes} min
        </span>
      )}
    </>
  )
  const label = `${title} : ${n.status === 'done' ? (n.stars > 0 ? `terminée, ${n.stars} étoile${n.stars > 1 ? 's' : ''}` : 'validée par test') : isCurrent ? (started ? 'en cours, reprendre' : 'à faire') : 'verrouillée'}`
  return (
    <li style={{ transform: `translateX(${x}px)` }}>
      {locked ? (
        <span className="flex cursor-not-allowed flex-col items-center opacity-80" aria-label={label} role="img">
          {inner}
        </span>
      ) : (
        <Link ref={ref} to={lessonPath(n)} aria-label={label} className="group flex touch-manipulation flex-col items-center rounded-3xl p-1">
          {inner}
        </Link>
      )}
    </li>
  )
})

/* ─── Coffre de fin de chapitre : fermé et gris, puis doré et ouvert quand le chapitre est fini ── */

export function ChapterChest({ open, gold }: { open: boolean; gold: boolean }) {
  const reduce = useReducedMotion()
  return (
    <li aria-hidden="true" className="pt-2">
      <motion.span
        className="relative grid size-[68px] place-items-center"
        initial={false}
        animate={open && !reduce ? { rotate: [0, -6, 6, 0] } : undefined}
        transition={{ duration: 0.6, repeat: open ? Infinity : 0, repeatDelay: 3 }}
      >
        {open && !reduce && (
          <motion.span
            className="absolute inset-0 rounded-full bg-warn/25 blur-md"
            animate={{ scale: [0.9, 1.15, 0.9], opacity: [0.5, 0.9, 0.5] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
        <svg viewBox="0 0 48 48" width={60} height={60} className="relative">
          {/* couvercle */}
          <g style={{ transformOrigin: '24px 20px', transform: open ? 'rotate(-14deg) translateY(-3px)' : undefined }}>
            <path d="M8 20c0-6 4-10 10-10h12c6 0 10 4 10 10z" fill={open ? (gold ? '#f5b400' : '#ff9a3c') : 'var(--line)'} />
            <rect x="21" y="15" width="6" height="7" rx="1.5" fill={open ? '#fff3c4' : 'var(--surface-2)'} />
          </g>
          {/* corps */}
          <rect x="8" y="21" width="32" height="18" rx="3" fill={open ? (gold ? '#e09a00' : '#f07c12') : 'var(--line)'} />
          <rect x="8" y="27" width="32" height="3" fill="rgba(0,0,0,.12)" />
          {open && <path d="M24 3l1.6 3.4 3.7.5-2.7 2.6.7 3.7L24 11.4l-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#fff3c4" />}
        </svg>
      </motion.span>
    </li>
  )
}
