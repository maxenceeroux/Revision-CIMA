import { memo, useEffect, useId, useRef } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useAnimate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
  type TargetAndTransition,
  type Transition,
} from 'motion/react'
import { IGLOO_COLORS as C } from './palette'

export type IglooPose = 'idle' | 'happy' | 'party' | 'sad' | 'sleep' | 'think' | 'wave'

export const IGLOO_POSES: readonly IglooPose[] = ['idle', 'happy', 'party', 'sad', 'sleep', 'think', 'wave']

const POSE_LABEL: Record<IglooPose, string> = {
  idle: 'tranquille',
  happy: 'content',
  party: 'fait la fête',
  sad: 'un peu triste',
  sleep: 'endormi',
  think: 'réfléchit',
  wave: 'te salue',
}

export function iglooLabel(pose: IglooPose, talking = false): string {
  return `Igloo, la mascotte, ${POSE_LABEL[pose]}${talking ? ', parle' : ''}`
}

export interface IglooProps {
  pose?: IglooPose
  /** Rendered width and height in px (the art is square). */
  size?: number
  /** Mouth opens and closes on its own, with an irregular rhythm. */
  talking?: boolean
  /**
   * Drives the mouth from outside (0 = closed, 1 = wide open), e.g. synced to
   * a typewriter. Takes over from `talking` when given.
   */
  mouth?: MotionValue<number>
  className?: string
  /** Overrides the default French accessible name. */
  label?: string
}

/* ------------------------------------------------------------------ */
/* Geometry. Coordinates live in a 1000 x 1000 box traced over the     */
/* 1254 px source image (offset 200,130).                              */
/* ------------------------------------------------------------------ */

const P = {
  head: 'M410,116 C470,116 530,126 590,146 C680,178 738,250 760,330 C772,372 774,410 772,446 C768,510 740,556 692,584 C628,612 520,620 410,620 C300,620 188,614 128,584 C78,556 46,506 44,446 C42,400 50,360 64,326 C90,250 150,174 240,144 C290,126 350,116 410,116 Z',
  faceCream:
    'M0,430 L330,430 L347,390 L360,365 L376,340 C388,322 398,300 405,298 C412,300 422,322 434,340 L451,365 L473,390 L490,412 L1000,410 L1000,1000 L0,1000 Z',
  earL: 'M72,300 C58,250 52,190 54,140 C56,95 72,60 104,52 C124,48 140,54 160,64 C210,88 260,116 300,146 L220,280 Z',
  earLIn: 'M100,266 C90,220 86,170 88,128 C90,106 100,96 116,100 C160,112 200,138 240,168 L160,230 Z',
  earR: 'M500,156 C540,118 600,76 660,52 C690,40 716,46 728,62 C740,80 746,110 747,150 C749,200 746,250 736,300 L600,260 Z',
  earRIn: 'M560,178 C590,140 630,104 668,86 C690,76 708,84 712,104 C716,140 716,200 710,250 L640,220 Z',
  stripes: [
    'M318,184 C326,178 340,180 344,192 C348,220 348,250 344,272 C338,276 334,272 332,266 C322,240 314,210 318,184 Z',
    'M386,126 C400,120 420,120 432,128 C428,190 420,250 410,288 C404,291 400,289 398,284 C390,240 384,180 386,126 Z',
    'M470,160 C478,158 486,166 486,180 C486,210 482,240 474,258 C466,262 460,258 456,250 C452,225 454,195 460,172 Z',
  ],
  nose: 'M378,462 C372,452 380,444 392,444 L436,444 C448,444 456,452 450,462 L422,492 C417,498 409,498 404,492 Z',
  mouthOpen: 'M380,500 C400,494 426,494 446,500 C450,540 436,566 413,568 C390,566 376,540 380,500 Z',
  frown: 'M390,528 C402,514 424,514 436,528',
  body: 'M188,604 C160,650 132,700 120,760 C110,820 112,880 132,920 C145,948 175,972 215,982 C226,985 238,986 250,986 L580,986 C640,984 690,962 712,930 C734,895 738,840 732,800 C724,730 692,660 640,604 Z',
  chestShade: 'M180,604 L650,604 C640,650 630,690 622,720 L210,720 C200,690 190,650 180,604 Z',
  belly:
    'M232,604 L594,604 C604,630 616,660 620,700 C620,760 600,820 580,870 L580,990 L256,990 L256,870 C236,820 214,760 214,700 C216,660 226,630 232,604 Z',
  hauchL: 'M258,800 C220,800 170,820 148,860 C130,895 132,940 160,962 C185,980 215,990 258,990 Z',
  hauchR: 'M578,800 C600,770 650,760 690,775 C730,800 745,860 735,900 C725,950 690,980 640,990 L578,990 Z',
  flankStripe: 'M100,728 C150,726 190,740 212,764 C214,774 206,780 196,778 C160,772 130,778 100,782 Z',
  gap: 'M394,832 C420,840 440,856 440,872 C434,905 430,945 430,990 L404,990 C404,945 400,905 396,872 C394,856 392,845 394,832 Z',
  tail: 'M722,940 C775,928 832,902 860,866 C880,838 880,800 884,770 C888,742 878,712 880,690 C884,668 896,650 910,640 L905,560 C870,540 836,540 812,552 C784,566 766,596 762,632 C758,680 768,728 764,766 C760,795 744,815 722,830 Z',
  tailStripes: [
    'M740,600 L790,612 C820,630 845,650 862,670 C830,678 790,684 740,690 Z',
    'M740,705 L780,710 C820,725 850,745 870,768 C830,772 790,762 740,752 Z',
    'M700,780 L760,782 C800,800 818,840 812,875 C806,905 790,925 760,945 L700,945 Z',
  ],
}

/** SVG transform pivot expressed in art coordinates. */
const pivot = (x: number, y: number) => ({ transformBox: 'view-box' as const, transformOrigin: `${x}px ${y}px` })

const EYE_L = { cx: 248, cy: 361, rx: 98, ry: 95, px: 270, py: 376, hx: 244, hy: 336 }
const EYE_R = { cx: 568, cy: 356, rx: 96, ry: 96, px: 554, py: 372, hx: 528, hy: 333 }

/* ------------------------------------------------------------------ */
/* Pose choreography                                                    */
/* ------------------------------------------------------------------ */

type Layer =
  | 'root'
  | 'shadow'
  | 'breath'
  | 'head'
  | 'earL'
  | 'earR'
  | 'tail'
  | 'tailTip'
  | 'legL'
  | 'legR'
  | 'pupils'
  | 'openEyes'
  | 'joyEyes'
  | 'sleepEyes'
  | 'lids'
  | 'blush'
  | 'frown'

type Anims = Record<Layer, TargetAndTransition>

const settle: Transition = { type: 'spring', stiffness: 240, damping: 15, mass: 0.9 }
const floppy: Transition = { type: 'spring', stiffness: 150, damping: 8, mass: 0.8 }
const soft: Transition = { type: 'spring', stiffness: 170, damping: 20 }
const fade: Transition = { duration: 0.18, ease: 'easeOut' }

const loop = (duration: number, extra: Transition = {}): Transition => ({
  duration,
  repeat: Infinity,
  ease: 'easeInOut',
  ...extra,
})

/** One hop: anticipation squash, stretch on take-off, float, squash on landing, settle. */
const HOP_TIMES = [0, 0.16, 0.3, 0.46, 0.62, 0.72, 0.86, 1]
const hop = (duration: number, repeatDelay: number): Transition => ({
  duration,
  times: HOP_TIMES,
  repeat: Infinity,
  repeatDelay,
  ease: ['easeOut', 'easeOut', 'easeOut', 'easeIn', 'easeIn', 'easeOut', 'easeInOut'],
})

function hopRoot(height: number, duration: number, repeatDelay: number): TargetAndTransition {
  return {
    y: [0, 0, -height * 0.45, -height, -height * 0.4, 0, 0, 0],
    scaleY: [1, 0.84, 1.1, 1, 1.06, 0.86, 1.04, 1],
    scaleX: [1, 1.1, 0.93, 1, 0.96, 1.1, 0.98, 1],
    rotate: 0,
    transition: hop(duration, repeatDelay),
  }
}

/** Ears and tail trail behind the body (follow-through). */
function hopEar(side: 1 | -1, duration: number, repeatDelay: number): TargetAndTransition {
  return {
    rotate: [0, 6, -20, -6, 10, 14, -6, 0].map((v) => v * side),
    transition: hop(duration, repeatDelay),
  }
}

function anims(pose: IglooPose): Anims {
  const base: Anims = {
    root: { y: 0, scaleX: 1, scaleY: 1, rotate: 0, transition: settle },
    shadow: { scaleX: 1, opacity: 1, transition: settle },
    breath: { scaleY: [1, 1.022, 1], scaleX: [1, 0.994, 1], transition: loop(3.2) },
    head: { y: [0, -5, 0], rotate: 0, transition: { y: loop(3.2, { delay: 0.22 }), rotate: settle } },
    earL: { rotate: [0, 0, 0, -9, 3, 0], transition: loop(5.4, { times: [0, 0.6, 0.78, 0.82, 0.88, 1] }) },
    earR: { rotate: [0, 0, 7, -2, 0, 0], transition: loop(6.6, { times: [0, 0.3, 0.34, 0.4, 0.46, 1] }) },
    tail: { rotate: [-3, 5, -3], transition: loop(2.8) },
    tailTip: { rotate: [-4, 6, -4], transition: loop(2.8, { delay: 0.25 }) },
    legL: { rotate: 0, scaleY: 1, transition: settle },
    legR: { rotate: 0, scaleY: 1, transition: settle },
    pupils: {
      x: [0, 0, 9, 9, -6, -6, 0],
      y: [0, 0, -4, -4, 2, 2, 0],
      transition: loop(9, { times: [0, 0.35, 0.4, 0.6, 0.65, 0.85, 0.9], ease: 'easeOut' }),
    },
    openEyes: { scaleY: 1, opacity: 1, transition: soft },
    joyEyes: { scaleY: 0.3, opacity: 0, transition: fade },
    sleepEyes: { scaleY: 0.3, opacity: 0, transition: fade },
    lids: { y: -150, transition: soft },
    blush: { opacity: 0, transition: fade },
    frown: { opacity: 0, transition: fade },
  }

  switch (pose) {
    case 'idle':
      return base
    case 'happy': {
      const d = 1.15
      const r = 0.55
      return {
        ...base,
        root: hopRoot(120, d, r),
        shadow: {
          scaleX: [1, 1.08, 0.85, 0.65, 0.85, 1.1, 1, 1],
          opacity: [1, 1, 0.7, 0.45, 0.7, 1, 1, 1],
          transition: hop(d, r),
        },
        breath: { scaleY: 1, scaleX: 1, transition: soft },
        head: { y: [0, 6, -10, -4, 4, 10, -2, 0], rotate: 0, transition: hop(d, r) },
        earL: hopEar(1, d, r),
        earR: hopEar(-1, d, r),
        tail: { rotate: [-10, 12, -10], transition: loop(0.45) },
        tailTip: { rotate: [-8, 10, -8], transition: loop(0.45, { delay: 0.08 }) },
        legL: { rotate: [0, 0, 8, 12, 6, 0, 0, 0], transition: hop(d, r) },
        legR: { rotate: [0, 0, -8, -12, -6, 0, 0, 0], transition: hop(d, r) },
        pupils: { x: 0, y: 0, transition: soft },
        openEyes: { scaleY: 0.1, opacity: 0, transition: fade },
        joyEyes: { scaleY: 1, opacity: 1, transition: settle },
        blush: { opacity: 0.55, transition: fade },
      }
    }
    case 'party': {
      const d = 0.62
      const r = 0.12
      return {
        ...base,
        root: { ...hopRoot(70, d, r) },
        shadow: {
          scaleX: [1, 1.06, 0.9, 0.78, 0.9, 1.08, 1, 1],
          opacity: [1, 1, 0.8, 0.6, 0.8, 1, 1, 1],
          transition: hop(d, r),
        },
        breath: { scaleY: 1, scaleX: 1, transition: soft },
        head: { y: 0, rotate: [-6, 6, -6], transition: { rotate: loop(1.48), y: soft } },
        earL: hopEar(1, d, r),
        earR: hopEar(-1, d, r),
        tail: { rotate: [-12, 14, -12], transition: loop(0.4) },
        tailTip: { rotate: [-10, 12, -10], transition: loop(0.4, { delay: 0.08 }) },
        legL: { rotate: [116, 142, 116], scaleY: 0.9, transition: loop(0.37) },
        legR: { rotate: [-116, -142, -116], scaleY: 0.9, transition: loop(0.37, { delay: 0.18 }) },
        pupils: { x: 0, y: 0, transition: soft },
        openEyes: { scaleY: 0.1, opacity: 0, transition: fade },
        joyEyes: { scaleY: 1, opacity: 1, transition: settle },
        blush: { opacity: 0.6, transition: fade },
      }
    }
    case 'sad':
      return {
        ...base,
        root: { y: 6, scaleY: 0.965, scaleX: 1.025, rotate: 0, transition: soft },
        breath: { scaleY: [1, 1.015, 1], scaleX: 1, transition: loop(4.2) },
        head: { y: [16, 19, 16], rotate: -5, transition: { y: loop(4.2, { delay: 0.3 }), rotate: soft } },
        earL: { rotate: -30, transition: floppy },
        earR: { rotate: 30, transition: floppy },
        tail: { rotate: [10, 13, 10], transition: loop(4) },
        tailTip: { rotate: [6, 9, 6], transition: loop(4, { delay: 0.4 }) },
        pupils: { x: 0, y: 20, transition: soft },
        lids: { y: 0, transition: soft },
        frown: { opacity: 1, transition: fade },
      }
    case 'sleep':
      return {
        ...base,
        root: { y: 0, scaleY: 0.98, scaleX: 1.01, rotate: 0, transition: soft },
        breath: { scaleY: [1, 1.04, 1], scaleX: [1, 1.01, 1], transition: loop(4.4) },
        head: {
          y: [20, 28, 20],
          rotate: [7, 9, 7],
          transition: { y: loop(4.4, { delay: 0.35 }), rotate: loop(4.4, { delay: 0.35 }) },
        },
        earL: { rotate: -14, transition: floppy },
        earR: { rotate: 12, transition: floppy },
        tail: { rotate: -8, transition: soft },
        tailTip: { rotate: [-2, 2, -2], transition: loop(4.4) },
        pupils: { x: 0, y: 0, transition: soft },
        openEyes: { scaleY: 0.1, opacity: 0, transition: fade },
        sleepEyes: { scaleY: 1, opacity: 1, transition: settle },
      }
    case 'think':
      return {
        ...base,
        root: { y: 0, scaleX: 1, scaleY: 1, rotate: -1.5, transition: settle },
        head: { y: [-4, -8, -4], rotate: -8, transition: { y: loop(3.2), rotate: settle } },
        earL: { rotate: -4, transition: floppy },
        earR: { rotate: [8, 8, 14, 8], transition: loop(3, { times: [0, 0.7, 0.8, 1] }) },
        tail: { rotate: [-2, 7, -2], transition: loop(1.6) },
        tailTip: { rotate: [-6, 8, -6], transition: loop(1.6, { delay: 0.18 }) },
        legR: { rotate: 136, scaleY: 0.64, transition: settle },
        pupils: { x: [16, 22, 16], y: [-40, -36, -40], transition: { ...loop(2.6), type: 'tween' } },
      }
    case 'wave':
      return {
        ...base,
        root: { y: 0, scaleX: 1, scaleY: 1, rotate: 1.5, transition: settle },
        head: { y: [0, -5, 0], rotate: 6, transition: { y: loop(3.2, { delay: 0.2 }), rotate: settle } },
        earL: { rotate: [-2, -8, -2], transition: loop(1.1) },
        earR: { rotate: 4, transition: floppy },
        tail: { rotate: [-7, 9, -7], transition: loop(0.9) },
        tailTip: { rotate: [-8, 10, -8], transition: loop(0.9, { delay: 0.12 }) },
        legL: {
          rotate: [112, 140, 112],
          scaleY: 0.92,
          transition: loop(0.56, { delay: 0.25 }),
        },
        pupils: { x: -6, y: -2, transition: soft },
        blush: { opacity: 0.4, transition: fade },
      }
  }
}

/** Reduced motion: every loop freezes on its resting frame, changes are instant. */
function still(a: Anims): Anims {
  const out = {} as Anims
  for (const key of Object.keys(a) as Layer[]) {
    const t: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(a[key])) {
      if (k === 'transition') continue
      t[k] = Array.isArray(v) ? v[0] : v
    }
    out[key] = { ...t, transition: { duration: 0 } } as TargetAndTransition
  }
  return out
}

/** Smile/opening the mouth keeps between sentences, per pose. */
const MOUTH_REST: Record<IglooPose, number> = {
  idle: 0,
  happy: 0.7,
  party: 1,
  sad: 0,
  sleep: 0,
  think: 0,
  wave: 0.45,
}

/* ------------------------------------------------------------------ */
/* Hooks                                                                */
/* ------------------------------------------------------------------ */

/** Natural-looking blinks: random gaps, sometimes a double blink. */
function useBlink(enabled: boolean): MotionValue<number> {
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
function useChatter(target: MotionValue<number>, enabled: boolean, rest: number) {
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

/* ------------------------------------------------------------------ */
/* Effects                                                              */
/* ------------------------------------------------------------------ */

const CONFETTI_COLORS = ['#4f46e5', '#F8C076', '#FC9C7B', '#22c55e', '#fbbf24', '#8f90fa', '#E4934A']

function Confetti({ still }: { still: boolean }) {
  const pieces = Array.from({ length: 16 }, (_, i) => {
    const r = (n: number) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1
    return {
      x: 40 + r(1) * 920,
      drift: (r(2) - 0.5) * 120,
      delay: r(3) * 1.6,
      dur: 1.6 + r(4) * 0.9,
      spin: (r(5) > 0.5 ? 1 : -1) * (200 + r(6) * 360),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      w: 16 + r(7) * 10,
      h: 26 + r(8) * 14,
      y0: -60 + r(9) * 520,
    }
  })
  return (
    <g aria-hidden="true">
      {pieces.map((p, i) =>
        still ? (
          <rect
            key={i}
            x={p.x}
            y={p.y0}
            width={p.w}
            height={p.h}
            rx={4}
            fill={p.color}
            transform={`rotate(${p.spin / 8} ${p.x} ${p.y0})`}
          />
        ) : (
          <motion.rect
            key={i}
            x={p.x}
            y={-80}
            width={p.w}
            height={p.h}
            rx={4}
            fill={p.color}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
            initial={{ opacity: 0 }}
            animate={{
              y: [0, 380, 760],
              x: [0, p.drift, p.drift * 0.4],
              rotate: [0, p.spin / 2, p.spin],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration: p.dur,
              delay: p.delay,
              repeat: Infinity,
              ease: 'easeIn',
              opacity: { duration: p.dur, delay: p.delay, repeat: Infinity, times: [0, 0.1, 0.75, 1] },
            }}
          />
        ),
      )}
    </g>
  )
}

const Z_PATH = 'M0,0 L44,0 L0,50 L44,50'

function Zzz({ still }: { still: boolean }) {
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

function ThinkDots({ still }: { still: boolean }) {
  const dots = [
    { cx: 790, cy: 170, r: 14 },
    { cx: 840, cy: 110, r: 20 },
    { cx: 905, cy: 40, r: 28 },
  ]
  return (
    <g aria-hidden="true" fill="#A3ADDF">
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

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

/** One closed outline for a front leg: rounded shoulder, column, wide paw. */
function legPath(cx: number, paw: number): string {
  const l = cx - 70
  const r = cx + 70
  const pl = paw - 101
  const pr = paw + 101
  return [
    `M${l},760 C${l},700 ${r},700 ${r},760`,
    `L${r},902 C${pr - 8},910 ${pr},926 ${pr},943`,
    `C${pr},970 ${paw + 52},987 ${paw},987 C${paw - 52},987 ${pl},970 ${pl},943`,
    `C${pl},926 ${pl + 10},910 ${l},902 Z`,
  ].join(' ')
}

function Leg({
  cx,
  paw,
  toes,
  anim,
  raised,
}: {
  cx: number
  paw: number
  toes: [number, number]
  anim: TargetAndTransition
  raised: boolean
}) {
  // Column from the shoulder down to the paw; the outline only shows once it leaves the belly.
  return (
    <motion.g style={pivot(cx, 712)} animate={anim}>
      <motion.path
        d={legPath(cx, paw)}
        fill={C.cream}
        stroke={C.limb}
        strokeWidth={10}
        initial={false}
        animate={{ strokeOpacity: raised ? 1 : 0 }}
        transition={{ duration: 0.2 }}
      />
      <g stroke={C.toe} strokeWidth={15} strokeLinecap="round">
        <line x1={toes[0]} y1={928} x2={toes[0]} y2={978} />
        <line x1={toes[1]} y1={928} x2={toes[1]} y2={978} />
      </g>
    </motion.g>
  )
}

function IglooImpl({ pose = 'idle', size = 96, talking = false, mouth, className, label }: IglooProps) {
  const reduce = useReducedMotion() ?? false
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const a = reduce ? still(anims(pose)) : anims(pose)

  const eyesOpen = pose !== 'happy' && pose !== 'party' && pose !== 'sleep'
  const lid = useBlink(eyesOpen && !reduce)

  const rest = MOUTH_REST[pose]
  const mouthTarget = useMotionValue(rest)
  const mouthSpring = useSpring(mouthTarget, { stiffness: 700, damping: 30, mass: 0.6 })
  const internalChatter = talking && !mouth && !reduce
  useChatter(mouthTarget, internalChatter, rest)

  useEffect(() => {
    if (internalChatter) return
    if (!mouth || reduce) {
      mouthTarget.set(rest)
      return
    }
    const sync = (v: number) => mouthTarget.set(Math.max(rest * 0.6, v))
    sync(mouth.get())
    return mouth.on('change', sync)
  }, [mouth, rest, reduce, internalChatter, mouthTarget])

  const mouthScale = useTransform(mouthSpring, (v) => Math.max(0.04, Math.min(1.1, v)))
  const mouthOpacity = useTransform(mouthSpring, (v) => (v < 0.03 ? 0 : 1))
  const whiskerY = useTransform(mouthSpring, (v) => v * 9)

  // Squash & stretch "pop" whenever the pose changes, so changes never feel like a cut.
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

  const ariaLabel = label ?? iglooLabel(pose, talking || !!mouth)
  const clip = (name: string) => `url(#${uid}-${name})`

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox="0 0 1000 1000"
      width={size}
      height={size}
      className={className}
      style={{ overflow: 'visible', display: 'block' }}
      data-pose={pose}
    >
      <defs>
        <clipPath id={`${uid}-head`}>
          <path d={P.head} />
        </clipPath>
        <clipPath id={`${uid}-body`}>
          <path d={P.body} />
        </clipPath>
        <clipPath id={`${uid}-tail`}>
          <path d={P.tail} />
        </clipPath>
        <clipPath id={`${uid}-tip`}>
          <circle cx={905} cy={590} r={56} />
        </clipPath>
        <clipPath id={`${uid}-eyeL`}>
          <ellipse cx={EYE_L.cx} cy={EYE_L.cy} rx={EYE_L.rx} ry={EYE_L.ry} />
        </clipPath>
        <clipPath id={`${uid}-eyeR`}>
          <ellipse cx={EYE_R.cx} cy={EYE_R.cy} rx={EYE_R.rx} ry={EYE_R.ry} />
        </clipPath>
        <clipPath id={`${uid}-mouth`}>
          <path d={P.mouthOpen} />
        </clipPath>
      </defs>

      {/* ground shadow */}
      <motion.ellipse
        cx={420}
        cy={994}
        rx={330}
        ry={16}
        fill="#7a4a1a"
        fillOpacity={0.1}
        style={pivot(420, 994)}
        animate={a.shadow}
      />

      <motion.g data-layer="root" style={pivot(420, 994)} animate={a.root}>
        <g ref={popScope} style={pivot(420, 994)}>
          {/* tail */}
          <motion.g data-layer="tail" style={pivot(735, 900)} animate={a.tail}>
            <path d={P.tail} fill={C.furTail} />
            <g clipPath={clip('tail')} fill={C.stripe}>
              {P.tailStripes.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
            {/* tip trails behind the tail (follow-through) */}
            <motion.g style={pivot(800, 700)} animate={a.tailTip}>
              <circle cx={905} cy={590} r={56} fill={C.furTail} />
              <g clipPath={clip('tip')}>
                <circle cx={922} cy={580} r={68} fill={C.cream} />
              </g>
            </motion.g>
          </motion.g>

          {/* torso */}
          <motion.g data-layer="body" style={pivot(420, 994)} animate={a.breath}>
            <path d={P.body} fill={C.fur} />
            <g clipPath={clip('body')}>
              <path d={P.flankStripe} fill={C.stripe} />
              <path d={P.chestShade} fill={C.creamShade} />
              <path d={P.hauchL} fill={C.creamShade} />
              <path d={P.hauchR} fill={C.creamShade} />
              <path d={P.belly} fill={C.cream} />
              <path d={P.gap} fill={C.creamShade} />
            </g>
          </motion.g>

          {/* head */}
          <motion.g data-layer="head" style={pivot(410, 640)} animate={a.head}>
            <motion.g data-layer="ear-left" style={pivot(190, 250)} animate={a.earL}>
              <path d={P.earL} fill={C.stripe} />
              <path d={P.earLIn} fill={C.earIn} />
            </motion.g>
            <motion.g data-layer="ear-right" style={pivot(640, 240)} animate={a.earR}>
              <path d={P.earR} fill={C.stripe} />
              <path d={P.earRIn} fill={C.earIn} />
            </motion.g>

            <path d={P.head} fill={C.fur} />
            <g clipPath={clip('head')}>
              <path d={P.faceCream} fill={C.cream} />
            </g>
            <g fill={C.stripe}>
              {P.stripes.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>

            <motion.g fill={C.blush} initial={false} animate={a.blush}>
              <ellipse cx={168} cy={478} rx={44} ry={22} />
              <ellipse cx={654} cy={470} rx={44} ry={22} />
            </motion.g>

            {/* eyes */}
            <g data-layer="eyes">
              <motion.g style={pivot(407, 358)} initial={false} animate={a.openEyes}>
                {([EYE_L, EYE_R] as const).map((e, i) => (
                  <motion.g key={i} style={{ ...pivot(e.cx, e.cy), scaleY: lid }}>
                    <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={C.eye} />
                    <g clipPath={clip(i ? 'eyeR' : 'eyeL')}>
                      <motion.g animate={a.pupils}>
                        <ellipse cx={e.px} cy={e.py} rx={46} ry={64} fill={C.pupil} />
                        <circle cx={e.hx} cy={e.hy} r={21} fill={C.eye} />
                      </motion.g>
                      <motion.path
                        d={
                          i
                            ? 'M460,250 L680,250 L680,312 C620,280 540,272 460,300 Z'
                            : 'M140,250 L360,250 L360,306 C290,276 210,284 140,316 Z'
                        }
                        fill={C.fur}
                        initial={false}
                        animate={a.lids}
                      />
                    </g>
                  </motion.g>
                ))}
              </motion.g>
              <motion.g
                style={pivot(407, 350)}
                fill="none"
                stroke={C.pupil}
                strokeWidth={26}
                strokeLinecap="round"
                initial={false}
                animate={a.joyEyes}
              >
                <path d="M178,386 Q246,296 314,386" />
                <path d="M500,380 Q568,290 636,380" />
              </motion.g>
              <motion.g
                style={pivot(407, 370)}
                fill="none"
                stroke={C.pupil}
                strokeWidth={22}
                strokeLinecap="round"
                initial={false}
                animate={a.sleepEyes}
              >
                <path d="M176,362 Q246,416 316,362" />
                <path d="M498,358 Q568,412 638,358" />
              </motion.g>
            </g>

            {/* mouth (absent at rest, like the source art) */}
            <motion.g style={{ ...pivot(413, 498), scaleY: mouthScale, opacity: mouthOpacity }}>
              <path d={P.mouthOpen} fill={C.mouth} />
              <g clipPath={clip('mouth')}>
                <ellipse cx={413} cy={568} rx={28} ry={22} fill={C.tongue} />
              </g>
            </motion.g>
            <motion.path
              d={P.frown}
              fill="none"
              stroke={C.nose}
              strokeWidth={9}
              strokeLinecap="round"
              initial={false}
              animate={a.frown}
            />
            <path d={P.nose} fill={C.nose} />

            <motion.g style={{ y: whiskerY }} stroke={C.whisker} strokeWidth={17} strokeLinecap="round" fill="none">
              <path d="M92,470 Q140,462 184,458" />
              <path d="M116,520 Q156,500 196,488" />
              <path d="M656,460 Q700,463 738,472" />
              <path d="M628,490 Q676,500 718,518" />
            </motion.g>
          </motion.g>

          {/* front legs, in front of the head so a raised paw can reach the chin */}
          <g data-layer="legs">
            <Leg cx={325} paw={307} toes={[285, 338]} anim={a.legL} raised={pose === 'party' || pose === 'wave'} />
            <Leg cx={509} paw={528} toes={[495, 548]} anim={a.legR} raised={pose === 'party' || pose === 'think'} />
          </g>
        </g>
      </motion.g>

      <AnimatePresence>
        {pose === 'party' && (
          <motion.g key="confetti" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Confetti still={reduce} />
          </motion.g>
        )}
        {pose === 'sleep' && (
          <motion.g key="zzz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Zzz still={reduce} />
          </motion.g>
        )}
        {pose === 'think' && (
          <motion.g key="think" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ThinkDots still={reduce} />
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  )
}

/** Igloo, the app mascot: a flat ginger tabby kitten drawn in SVG, animated per pose. */
export const Igloo = memo(IglooImpl)
