/**
 * Shared animation engine for the mascots (Igloo, Plume): spring presets, hop choreography,
 * reduced-motion freezing, natural blinks, irregular chatter, pose-change "pop" and the
 * small scene effects (confetti, Zzz, thinking dots). Every character draws its own art
 * and pose table but moves with the same physics, so they feel like one family.
 */
import { useEffect, useRef } from 'react'
import {
  animate,
  motion,
  useAnimate,
  useMotionValue,
  type MotionValue,
  type TargetAndTransition,
  type Transition,
} from 'motion/react'

/** SVG transform pivot expressed in art coordinates (1000 x 1000 view box). */
export const pivot = (x: number, y: number) => ({ transformBox: 'view-box' as const, transformOrigin: `${x}px ${y}px` })

export const settle: Transition = { type: 'spring', stiffness: 240, damping: 15, mass: 0.9 }
export const floppy: Transition = { type: 'spring', stiffness: 150, damping: 8, mass: 0.8 }
export const soft: Transition = { type: 'spring', stiffness: 170, damping: 20 }
export const fade: Transition = { duration: 0.18, ease: 'easeOut' }

export const loop = (duration: number, extra: Transition = {}): Transition => ({
  duration,
  repeat: Infinity,
  ease: 'easeInOut',
  ...extra,
})

/** One hop: anticipation squash, stretch on take-off, float, squash on landing, settle. */
export const HOP_TIMES = [0, 0.16, 0.3, 0.46, 0.62, 0.72, 0.86, 1]
export const hop = (duration: number, repeatDelay: number): Transition => ({
  duration,
  times: HOP_TIMES,
  repeat: Infinity,
  repeatDelay,
  ease: ['easeOut', 'easeOut', 'easeOut', 'easeIn', 'easeIn', 'easeOut', 'easeInOut'],
})

export function hopRoot(height: number, duration: number, repeatDelay: number): TargetAndTransition {
  return {
    y: [0, 0, -height * 0.45, -height, -height * 0.4, 0, 0, 0],
    scaleY: [1, 0.84, 1.1, 1, 1.06, 0.86, 1.04, 1],
    scaleX: [1, 1.1, 0.93, 1, 0.96, 1.1, 0.98, 1],
    rotate: 0,
    transition: hop(duration, repeatDelay),
  }
}

/** Ears and tail trail behind the body (follow-through). */
export function hopEar(side: 1 | -1, duration: number, repeatDelay: number): TargetAndTransition {
  return {
    rotate: [0, 6, -20, -6, 10, 14, -6, 0].map((v) => v * side),
    transition: hop(duration, repeatDelay),
  }
}

/** Reduced motion: every loop freezes on its resting frame, changes are instant. */
export function still<K extends string>(a: Record<K, TargetAndTransition>): Record<K, TargetAndTransition> {
  const out = {} as Record<K, TargetAndTransition>
  for (const key of Object.keys(a) as K[]) {
    const t: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(a[key])) {
      if (k === 'transition') continue
      t[k] = Array.isArray(v) ? v[0] : v
    }
    out[key] = { ...t, transition: { duration: 0 } } as TargetAndTransition
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Hooks                                                                */
/* ------------------------------------------------------------------ */

/** Natural-looking blinks: random gaps, sometimes a double blink. */
export function useBlink(enabled: boolean): MotionValue<number> {
  const lid = useMotionValue(1)
  useEffect(() => {
    if (!enabled) {
      lid.set(1)
      return
    }
    let timer: ReturnType<typeof setTimeout>
    let alive = true
    const blink = () => {
      if (!alive) return
      const double = Math.random() < 0.2
      animate(lid, double ? [1, 0.08, 1, 0.08, 1] : [1, 0.08, 1], {
        duration: double ? 0.36 : 0.17,
        ease: 'easeInOut',
      })
      timer = setTimeout(blink, 2200 + Math.random() * 3800)
    }
    timer = setTimeout(blink, 800 + Math.random() * 2000)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [enabled, lid])
  return lid
}

/** Irregular "syllables": open, close, and a breath every few words. */
export function useChatter(target: MotionValue<number>, enabled: boolean, rest: number) {
  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout>
    let alive = true
    let syllables = 0
    const step = (open: boolean) => {
      if (!alive) return
      if (open) {
        target.set(0.35 + Math.random() * 0.65)
        syllables++
        timer = setTimeout(() => step(false), 70 + Math.random() * 90)
      } else {
        target.set(Math.max(rest * 0.5, Math.random() * 0.15))
        const pause = syllables % (4 + Math.floor(Math.random() * 5)) === 0
        timer = setTimeout(() => step(true), pause ? 220 + Math.random() * 220 : 45 + Math.random() * 70)
      }
    }
    step(true)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [enabled, rest, target])
}

/**
 * Mouth target fed by the internal chatter or by an external value (typewriter sync).
 * Returns the raw target; the character springs it.
 */
export function useMouthDrive(opts: {
  talking: boolean
  mouth?: MotionValue<number>
  reduce: boolean
  rest: number
}): { target: MotionValue<number> } {
  const { talking, mouth, reduce, rest } = opts
  const target = useMotionValue(rest)
  const internalChatter = talking && !mouth && !reduce
  useChatter(target, internalChatter, rest)
  useEffect(() => {
    if (internalChatter) return
    if (!mouth || reduce) {
      target.set(rest)
      return
    }
    const sync = (v: number) => target.set(Math.max(rest * 0.6, v))
    sync(mouth.get())
    return mouth.on('change', sync)
  }, [mouth, rest, reduce, internalChatter, target])
  return { target }
}

/** Squash & stretch "pop" whenever the pose changes, so changes never feel like a cut. */
export function usePosePop<T extends string>(pose: T, reduce: boolean) {
  const [popScope, animatePop] = useAnimate<SVGGElement>()
  const prevPose = useRef(pose)
  useEffect(() => {
    if (prevPose.current === pose) return
    prevPose.current = pose
    if (reduce || !popScope.current) return
    animatePop(
      popScope.current,
      { scaleY: [1, 0.9, 1.07, 0.98, 1], scaleX: [1, 1.08, 0.95, 1.01, 1] },
      { duration: 0.55, ease: 'easeOut', times: [0, 0.2, 0.5, 0.78, 1] },
    )
  }, [pose, reduce, animatePop, popScope])
  return popScope
}

/** Thin lines get thicker as the mascot gets smaller, so whiskers and toes never vanish at 32 px. */
export function strokeBoost(size: number): (w: number) => number {
  const boost = size < 48 ? 1.8 : size < 96 ? 1.35 : 1
  return (w: number) => w * boost
}

/* ------------------------------------------------------------------ */
/* Effects                                                              */
/* ------------------------------------------------------------------ */

/** App accent + Igloo palette, so the party matches the product. */
const CONFETTI_COLORS = ['#4f46e5', '#8f90fa', '#4ade80', '#fbbf24', '#FC9C7B', '#F8C076', '#38bdf8']
type ConfettiShape = 'strip' | 'dot' | 'tri' | 'squiggle' | 'star'
const CONFETTI_SHAPES: ConfettiShape[] = ['strip', 'dot', 'squiggle', 'tri', 'strip', 'star']

function ConfettiPiece({ shape, color }: { shape: ConfettiShape; color: string }) {
  switch (shape) {
    case 'strip':
      return <rect x={-8} y={-20} width={16} height={40} rx={6} fill={color} />
    case 'dot':
      return <circle r={12} fill={color} />
    case 'tri':
      return <path d="M0,-17 L16,12 L-16,12 Z" fill={color} strokeLinejoin="round" stroke={color} strokeWidth={6} />
    case 'squiggle':
      return <path d="M-22,0 q11,-14 22,0 t22,0" fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" />
    case 'star':
      return <path d="M0,-18 Q4,-4 18,0 Q4,4 0,18 Q-4,4 -18,0 Q-4,-4 0,-18 Z" fill={color} />
  }
}

export function Confetti({ still, colors = CONFETTI_COLORS }: { still: boolean; colors?: readonly string[] }) {
  const pieces = Array.from({ length: 22 }, (_, i) => {
    const r = (n: number) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1
    return {
      x: 20 + r(1) * 960,
      drift: (r(2) - 0.5) * 140,
      delay: r(3) * 1.8,
      dur: 1.9 + r(4) * 1,
      spin: (r(5) > 0.5 ? 1 : -1) * (160 + r(6) * 300),
      flip: 0.35 + r(7) * 0.35,
      color: colors[i % colors.length],
      shape: CONFETTI_SHAPES[i % CONFETTI_SHAPES.length],
      scale: 0.8 + r(8) * 0.5,
      y0: -40 + r(9) * 520,
    }
  })
  return (
    <g aria-hidden="true">
      {pieces.map((p, i) =>
        still ? (
          <g key={i} transform={`translate(${p.x} ${p.y0}) rotate(${p.spin / 6}) scale(${p.scale})`}>
            <ConfettiPiece shape={p.shape} color={p.color} />
          </g>
        ) : (
          <g key={i} transform={`translate(${p.x} -60) scale(${p.scale})`}>
            <motion.g
              initial={{ opacity: 0 }}
              animate={{
                y: [0, 420, 820],
                x: [0, p.drift, p.drift * 0.3],
                rotate: [0, p.spin / 2, p.spin],
                opacity: [0, 1, 1, 0],
              }}
              transition={{
                duration: p.dur,
                delay: p.delay,
                repeat: Infinity,
                ease: 'linear',
                y: { duration: p.dur, delay: p.delay, repeat: Infinity, ease: [0.3, 0, 0.7, 1] },
                opacity: { duration: p.dur, delay: p.delay, repeat: Infinity, times: [0, 0.08, 0.78, 1] },
              }}
            >
              {/* paper flutter: the piece flips like a falling card */}
              <motion.g
                animate={{ scaleX: [1, -1, 1] }}
                transition={{ duration: p.flip, repeat: Infinity, ease: 'easeInOut' }}
              >
                <ConfettiPiece shape={p.shape} color={p.color} />
              </motion.g>
            </motion.g>
          </g>
        ),
      )}
    </g>
  )
}

const Z_PATH = 'M0,0 L44,0 L0,50 L44,50'

export function Zzz({ still }: { still: boolean }) {
  const zs = [
    { x: 760, y: 170, s: 0.7 },
    { x: 830, y: 100, s: 0.95 },
    { x: 905, y: 20, s: 1.2 },
  ]
  return (
    <g aria-hidden="true" fill="none" stroke="#7C8BC9" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round">
      {zs.map((z, i) =>
        still ? (
          <path key={i} d={Z_PATH} transform={`translate(${z.x} ${z.y}) scale(${z.s})`} />
        ) : (
          <motion.g
            key={i}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0], y: [60, 0, -30, -70], x: [-20, 0, 12, 24], scale: [0.5, 1, 1.05, 1.1] }}
            transition={{ duration: 3.3, repeat: Infinity, delay: i * 1.1, ease: 'easeOut', times: [0, 0.25, 0.7, 1] }}
          >
            <path d={Z_PATH} transform={`translate(${z.x} ${z.y}) scale(${z.s})`} />
          </motion.g>
        ),
      )}
    </g>
  )
}

export function ThinkDots({ still, fill = '#A3ADDF' }: { still: boolean; fill?: string }) {
  const dots = [
    { cx: 790, cy: 170, r: 14 },
    { cx: 840, cy: 110, r: 20 },
    { cx: 905, cy: 40, r: 28 },
  ]
  return (
    <g aria-hidden="true" fill={fill}>
      {dots.map((d, i) =>
        still ? (
          <circle key={i} {...d} />
        ) : (
          <motion.circle
            key={i}
            {...d}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.15, 1, 1, 0], opacity: [0, 1, 1, 1, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.25, times: [0, 0.15, 0.25, 0.85, 1] }}
          />
        ),
      )}
    </g>
  )
}
