import { motion, useReducedMotion } from 'motion/react'

/**
 * Radial sparkle burst (8 dots flying out and fading, 500 ms). Place it inside a `relative`
 * element; replay it by changing `key`. Nothing with reduced motion.
 */
export function Burst({ color = 'bg-accent', count = 8, radius = 44, className = '' }: { color?: string; count?: number; radius?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute left-1/2 top-1/2 ${className}`}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2
        return (
          <motion.span
            key={i}
            className={`absolute -ml-1 -mt-1 block size-2 rounded-full ${color}`}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{ x: Math.cos(a) * radius, y: Math.sin(a) * radius, scale: 0.3, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.3, 1] }}
          />
        )
      })}
    </span>
  )
}
