import { useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { SPRING } from './springs'

/**
 * Flame that lights up with a bounce (scale + wobble), with a soft glow pulse behind it.
 * Unlit = grey outline. Pure SVG, transform/opacity only.
 */
export function StreakFlame({ lit = true, size = 40, delay = 0, className = '' }: { lit?: boolean; size?: number; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  const id = useId().replace(/:/g, '')
  return (
    <span className={`relative inline-grid place-items-center ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      {lit && !reduce && (
        <motion.span
          className="absolute inset-0 rounded-full bg-warn/30 blur-md"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: [0.4, 1.4, 1.1], opacity: [0, 0.9, 0.5] }}
          transition={{ duration: 0.7, delay }}
        />
      )}
      <motion.svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        className="relative origin-bottom"
        initial={lit && !reduce ? { scale: 0, rotate: -12 } : false}
        animate={lit ? { scale: 1, rotate: 0 } : { scale: 1 }}
        transition={{ ...SPRING.pop, delay }}
      >
        <defs>
          <linearGradient id={`fl-${id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff6a00" />
            <stop offset="1" stopColor="#ffc53d" />
          </linearGradient>
        </defs>
        <path
          d="M12 2.5c.6 3-1.2 4.6-2.6 6.2C8 10.3 6.5 12 6.5 14.6A5.5 5.5 0 0 0 12 20.5a5.5 5.5 0 0 0 5.5-5.9c-.1-2.3-1.3-3.6-2.1-4.6-.3 1.4-1 2.2-1.9 2.6.6-3.6-.3-7.3-1.5-10.1z"
          fill={lit ? `url(#fl-${id})` : 'none'}
          stroke={lit ? 'none' : 'currentColor'}
          strokeWidth={1.6}
          className={lit ? '' : 'text-line'}
        />
        {lit && <path d="M12 12.2c-1.4 1.4-2.3 2.4-2.3 3.8a2.3 2.3 0 0 0 4.6 0c0-1.2-.7-2.2-2.3-3.8z" fill="#fff3c4" opacity=".9" />}
      </motion.svg>
    </span>
  )
}
