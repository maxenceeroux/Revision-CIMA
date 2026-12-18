import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'

const COLORS = ['#ff8a1f', '#ffb547', '#2fbf71', '#ffd23f', '#ff6b8b', '#5ec8ff', '#ffffff']

interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  w: number
  h: number
  color: string
  wobble: number
}

/**
 * Light canvas confetti: one burst from the top-center, gravity + drag, ≤ 1.8 s, then the
 * canvas unmounts its loop. Hidden with reduced motion. `play` toggles a new burst.
 * `count` stays small (≈ 70) so one frame costs well under 1 ms.
 */
export function Confetti({ play = true, count = 70, onEnd }: { play?: boolean; count?: number; onEnd?: () => void }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)
  const endRef = useRef(onEnd)
  endRef.current = onEnd

  useEffect(() => {
    if (!play || reduce) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = window.innerWidth
    const H = window.innerHeight
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.scale(dpr, dpr)

    const bits: Bit[] = Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9
      const v = 9 + Math.random() * 9
      return {
        x: W / 2 + (Math.random() - 0.5) * 60,
        y: H * 0.32,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.4,
        w: 7 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        color: COLORS[i % COLORS.length],
        wobble: Math.random() * Math.PI * 2,
      }
    })

    const DURATION = 1800
    let start = 0
    let raf = 0
    let last = 0
    const frame = (t: number) => {
      if (!start) {
        start = t
        last = t
      }
      const elapsed = t - start
      const dt = Math.min(2.5, (t - last) / 16.67)
      last = t
      ctx.clearRect(0, 0, W, H)
      const fade = elapsed > DURATION - 400 ? Math.max(0, (DURATION - elapsed) / 400) : 1
      ctx.globalAlpha = fade
      for (const b of bits) {
        b.vx *= 0.985 ** dt
        b.vy = b.vy * 0.985 ** dt + 0.42 * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.rot += b.vr * dt
        b.wobble += 0.18 * dt
        ctx.save()
        ctx.translate(b.x, b.y)
        ctx.rotate(b.rot)
        ctx.scale(1, Math.cos(b.wobble))
        ctx.fillStyle = b.color
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h)
        ctx.restore()
      }
      if (elapsed < DURATION) raf = requestAnimationFrame(frame)
      else {
        ctx.clearRect(0, 0, W, H)
        endRef.current?.()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [play, reduce, count])

  if (reduce || !play) return null
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] size-full" />
}
