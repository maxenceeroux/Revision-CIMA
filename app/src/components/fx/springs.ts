import type { Transition } from 'motion/react'

/**
 * Shared motion vocabulary: bouncy springs with a light overshoot, short feedback,
 * transform/opacity only (compositor-friendly, 60 fps on mid-range phones).
 */
export const SPRING = {
  /** Snappy pop with visible overshoot (badges, stars, icons). */
  pop: { type: 'spring', stiffness: 520, damping: 17, mass: 0.8 } satisfies Transition,
  /** Bouncy but settled (sheets, cards). */
  bouncy: { type: 'spring', stiffness: 380, damping: 24 } satisfies Transition,
  /** Progress bar fill: a little overshoot, then settles. */
  fill: { type: 'spring', stiffness: 170, damping: 16, mass: 0.9 } satisfies Transition,
  /** Gentle (screen transitions). */
  soft: { type: 'spring', stiffness: 300, damping: 30 } satisfies Transition,
} as const

/** Soft horizontal shake for a wrong answer (≈ 380 ms). */
export const SHAKE = { x: [0, -10, 9, -7, 5, -2, 0] }
export const SHAKE_T: Transition = { duration: 0.38, ease: 'easeOut' }

/** Squash & stretch bounce for a right answer (≈ 360 ms). */
export const BOUNCE = { scale: [1, 1.06, 0.98, 1.01, 1], y: [0, -4, 0, -1, 0] }
export const BOUNCE_T: Transition = { duration: 0.36, ease: 'easeOut' }

/** True when the OS asks for reduced motion (read once per call; cheap). */
export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
