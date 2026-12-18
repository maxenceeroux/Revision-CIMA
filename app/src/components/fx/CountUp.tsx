import { useLayoutEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'motion/react'

/**
 * Number that counts up from `from` to `value` (writes textContent directly: no React re-render
 * per frame). `skip` jumps to the final value. Single text node: its final text is the plain value.
 */
export function CountUp({
  value,
  from = 0,
  duration = 0.9,
  delay = 0,
  skip = false,
  format = (n: number) => String(Math.round(n)),
  className = '',
  onDone,
}: {
  value: number
  from?: number
  duration?: number
  delay?: number
  skip?: boolean
  format?: (n: number) => string
  className?: string
  onDone?: () => void
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const fmt = useRef(format)
  fmt.current = format
  const done = useRef(onDone)
  done.current = onDone

  // layout effect: the text is set before the first paint (no flash of an empty span)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (skip || reduce || value === from) {
      el.textContent = fmt.current(value)
      done.current?.()
      return
    }
    el.textContent = fmt.current(from)
    const c = animate(from, value, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = fmt.current(v)
      },
      onComplete: () => done.current?.(),
    })
    return () => c.stop()
  }, [value, from, duration, delay, skip, reduce])

  return (
    // no React-managed child: the text node is owned by the effect above
    <span ref={ref} className={`tabular-nums ${className}`} />
  )
}
