import { memo, useId } from 'react'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
  type TargetAndTransition,
} from 'motion/react'
import {
  Confetti,
  ThinkDots,
  Zzz,
  fade,
  floppy,
  hop,
  hopEar,
  hopRoot,
  loop,
  pivot,
  settle,
  soft,
  still,
  strokeBoost,
  useBlink,
  useMouthDrive,
  usePosePop,
} from './engine'
import { PLUME_COLORS as C } from './plumePalette'

export type PlumePose = 'idle' | 'happy' | 'party' | 'sad' | 'sleep' | 'think' | 'wave' | 'smug' | 'eyeroll'

export const PLUME_POSES: readonly PlumePose[] = ['idle', 'happy', 'party', 'sad', 'sleep', 'think', 'wave', 'smug', 'eyeroll']

const POSE_LABEL: Record<PlumePose, string> = {
  idle: 'tranquille',
  happy: 'contente',
  party: 'fait la fête',
  sad: 'un peu triste',
  sleep: 'endormie',
  think: 'réfléchit',
  wave: 'te salue',
  smug: 'moqueuse',
  eyeroll: 'lève les yeux au ciel',
}

export function plumeLabel(pose: PlumePose, talking = false): string {
  return `Plume, la mascotte, ${POSE_LABEL[pose]}${talking ? ', parle' : ''}`
}

export interface PlumeProps {
  pose?: PlumePose
  /** Rendered width and height in px (the art is square). */
  size?: number
  /** Mouth opens and closes on its own, with an irregular rhythm. */
  talking?: boolean
  /** Drives the mouth from outside (0 = closed, 1 = wide open). Takes over from `talking`. */
  mouth?: MotionValue<number>
  className?: string
  /** Overrides the default French accessible name. */
  label?: string
}

/* ------------------------------------------------------------------ */
/* Geometry. 1000 x 1000 box, traced over brand/plume/plume-source.png  */
/* scaled 0.9 and offset (-138,-67), so she stands at Igloo's scale.    */
/* ------------------------------------------------------------------ */

const P = {
  head: 'M102,352 C118,292 180,214 312,186 C380,170 450,164 502,167 C604,178 690,236 726,312 C752,366 772,418 777,470 C782,536 744,588 684,612 C604,640 504,644 420,644 C330,644 230,634 160,602 C102,574 72,530 74,480 C74,432 86,392 102,352 Z',
  earL: 'M108,356 C88,292 78,214 84,152 C88,112 100,92 120,90 C146,90 186,106 236,130 C276,150 306,168 334,190 L250,330 Z',
  earLIn: 'M132,302 C120,252 112,202 116,162 C118,140 126,130 138,132 C168,142 198,168 224,202 L184,252 Z',
  earLTufts: [
    'M226,198 C204,194 180,200 160,214 C182,210 202,214 216,224 Z',
    'M210,234 C190,238 170,250 154,268 C176,258 194,256 206,260 Z',
    'M190,262 C176,268 164,280 156,294 C170,286 182,284 192,286 Z',
  ],
  earR: 'M478,172 C522,140 584,100 644,70 C668,58 694,56 708,68 C724,84 732,124 735,172 C739,232 736,282 726,320 L600,300 Z',
  earRIn: 'M584,180 C612,148 646,116 676,100 C690,94 700,100 702,116 C706,160 704,226 696,282 L650,240 Z',
  earRTufts: [
    'M582,182 C604,170 630,166 652,172 C632,178 618,186 606,198 Z',
    'M612,214 C632,204 654,206 672,220 C652,220 638,226 626,236 Z',
    'M640,244 C656,238 674,244 684,258 C670,254 656,256 648,262 Z',
  ],
  faceCream: 'M0,476 L344,476 C356,488 370,496 386,500 L444,500 C460,496 474,488 486,474 L1000,466 L1000,1000 L0,1000 Z',
  cheekL:
    'M96,468 L356,468 L352,488 L330,498 L322,502 L316,508 L302,512 L310,518 L296,526 L302,532 L288,540 L292,548 L276,560 C254,572 228,580 198,581 C170,580 146,574 128,562 L120,552 L110,548 L116,538 L106,530 L114,520 L104,510 L112,500 L102,490 Z',
  cheekR:
    'M478,468 L780,468 L774,482 L756,494 L750,508 L740,520 L732,534 L718,546 L700,558 C676,568 644,571 614,569 C590,567 568,560 552,548 L546,542 L536,538 L544,532 L528,526 L536,520 L518,514 L526,508 L508,502 C496,497 486,493 480,488 Z',
  mustache:
    'M338,553 C352,546 372,549 386,546 C398,543 405,538 410,532 L419,532 C424,538 432,543 446,546 C462,549 482,546 498,552 C494,561 485,567 472,570 C468,581 457,590 445,588 C437,597 425,597 415,590 C405,598 390,597 382,589 C370,592 359,585 357,575 C347,572 340,564 338,553 Z',
  nose: 'M378,494 C374,485 382,481 394,481 L436,481 C448,481 456,487 451,496 L424,524 C419,530 411,530 406,524 Z',
  philtrum: 'M408,520 L422,520 L421,540 L409,540 Z',
  mouthOpen: 'M392,548 C404,544 424,544 436,548 C441,584 429,608 414,609 C399,608 387,584 392,548 Z',
  frown: 'M392,618 Q414,604 436,618',
  smirk: 'M468,568 Q492,568 508,546',
  body: 'M252,626 C210,684 166,760 154,840 C146,900 168,946 214,968 C236,979 262,986 300,987 L610,987 C660,985 702,966 718,932 C734,896 730,846 714,804 C692,736 644,668 598,622 Z',
  flankL:
    'M120,600 L258,600 L252,640 L246,700 L258,712 L250,722 L270,746 L262,752 L288,770 L300,766 L314,792 L322,822 L318,846 L304,858 L292,852 L284,866 L270,860 L262,880 L256,930 L246,990 L100,990 Z',
  flankR:
    'M592,600 L780,600 L780,990 L640,990 L604,962 L576,904 L560,892 L552,856 L540,848 L546,808 L552,800 L560,770 L564,736 L578,722 L572,712 L582,700 L588,660 Z',
  haunchL:
    'M206,886 L220,872 L230,882 L248,866 L260,876 L282,862 L294,880 L300,928 C292,954 264,968 236,966 C218,954 208,920 206,886 Z',
  haunchR:
    'M604,800 L616,814 L626,806 L638,828 L652,822 L662,852 L668,900 C664,940 646,962 618,966 C600,958 592,930 594,900 C596,860 600,830 604,800 Z',
  chestShadeL: 'M250,632 C282,642 318,646 350,644 C316,656 288,682 268,724 C262,690 256,660 250,632 Z',
  chestShadeR: 'M478,644 C522,642 562,634 598,626 C592,660 588,688 584,716 C564,680 526,656 478,644 Z',
  gap: 'M390,792 C400,818 412,838 420,854 C428,838 440,818 452,800 C446,830 436,860 430,890 L428,948 L414,948 L412,890 C404,860 396,826 390,792 Z',
  tail: 'M600,975 C690,970 768,940 804,884 C830,842 834,780 822,730 L820,706 L808,700 L800,688 L790,692 L780,678 L768,682 L758,668 L748,674 L738,662 L728,668 C716,712 708,768 712,820 C716,872 690,930 600,975 Z',
}

const EYE_L = { cx: 271, cy: 400, rx: 90, ry: 87, px: 292, py: 409, hx: 256, hy: 374 }
const EYE_R = { cx: 570, cy: 396, rx: 90, ry: 88, px: 556, py: 405, hx: 528, hy: 372 }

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
  | 'lidL'
  | 'lidR'
  | 'browL'
  | 'browR'
  | 'blush'
  | 'frown'
  | 'smirk'
  | 'mustache'

type Anims = Record<Layer, TargetAndTransition>

function anims(pose: PlumePose): Anims {
  const base: Anims = {
    root: { y: 0, scaleX: 1, scaleY: 1, rotate: 0, transition: settle },
    shadow: { scaleX: 1, opacity: 1, transition: settle },
    breath: { scaleY: [1, 1.02, 1], scaleX: [1, 0.995, 1], transition: loop(3.6) },
    head: { y: [0, -4, 0], rotate: [0, -1.5, 0], transition: { y: loop(3.6, { delay: 0.22 }), rotate: loop(7.2) } },
    earL: { rotate: [0, 0, 0, -10, 3, 0], transition: loop(5.8, { times: [0, 0.6, 0.78, 0.82, 0.88, 1] }) },
    earR: { rotate: [0, 0, 8, -2, 0, 0], transition: loop(4.6, { times: [0, 0.3, 0.34, 0.4, 0.46, 1] }) },
    // A cat's patience: the tail sways, the tip flicks now and then.
    tail: { rotate: [-2, 4, -2], transition: loop(3.4) },
    tailTip: { rotate: [0, 0, 14, -6, 0, 0], transition: loop(3.4, { times: [0, 0.55, 0.62, 0.7, 0.78, 1] }) },
    legL: { rotate: 0, scaleY: 1, x: 0, transition: settle },
    legR: { rotate: 0, scaleY: 1, x: 0, transition: settle },
    pupils: {
      x: [0, 0, -9, -9, 7, 7, 0],
      y: [0, 0, -3, -3, 2, 2, 0],
      transition: loop(10, { times: [0, 0.35, 0.4, 0.6, 0.65, 0.85, 0.9], ease: 'easeOut' }),
    },
    openEyes: { scaleY: 1, opacity: 1, transition: soft },
    joyEyes: { scaleY: 0.3, opacity: 0, transition: fade },
    sleepEyes: { scaleY: 0.3, opacity: 0, transition: fade },
    lidL: { y: -130, rotate: 0, transition: soft },
    lidR: { y: -130, rotate: 0, transition: soft },
    browL: { y: 0, rotate: 0, transition: soft },
    browR: { y: 0, rotate: 0, transition: soft },
    blush: { opacity: 0, transition: fade },
    frown: { opacity: 0, transition: fade },
    smirk: { opacity: 0, pathLength: 0.2, transition: fade },
    mustache: { rotate: 0, y: 0, transition: soft },
  }

  switch (pose) {
    case 'idle':
      return base
    case 'happy': {
      const d = 1.15
      const r = 0.6
      return {
        ...base,
        root: hopRoot(110, d, r),
        shadow: {
          scaleX: [1, 1.08, 0.85, 0.65, 0.85, 1.1, 1, 1],
          opacity: [1, 1, 0.7, 0.45, 0.7, 1, 1, 1],
          transition: hop(d, r),
        },
        breath: { scaleY: 1, scaleX: 1, transition: soft },
        head: { y: [0, 6, -10, -4, 4, 10, -2, 0], rotate: 0, transition: hop(d, r) },
        earL: hopEar(1, d, r),
        earR: hopEar(-1, d, r),
        tail: { rotate: [-9, 11, -9], transition: loop(0.5) },
        tailTip: { rotate: [-8, 10, -8], transition: loop(0.5, { delay: 0.08 }) },
        legL: { rotate: [0, 0, 8, 12, 6, 0, 0, 0], transition: hop(d, r) },
        legR: { rotate: [0, 0, -8, -12, -6, 0, 0, 0], transition: hop(d, r) },
        pupils: { x: 0, y: 0, transition: soft },
        openEyes: { scaleY: 0.1, opacity: 0, transition: fade },
        joyEyes: { scaleY: 1, opacity: 1, transition: settle },
        browL: { y: -10, rotate: 0, transition: soft },
        browR: { y: -10, rotate: 0, transition: soft },
        blush: { opacity: 0.6, transition: fade },
      }
    }
    case 'party': {
      const d = 0.62
      const r = 0.12
      return {
        ...base,
        root: hopRoot(70, d, r),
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
        legL: {
          rotate: [122, 146, 122],
          scaleY: 0.86,
          x: -60,
          transition: { rotate: loop(0.37), scaleY: settle, x: settle },
        },
        legR: {
          rotate: [-122, -146, -122],
          scaleY: 0.86,
          x: 60,
          transition: { rotate: loop(0.37, { delay: 0.18 }), scaleY: settle, x: settle },
        },
        pupils: { x: 0, y: 0, transition: soft },
        openEyes: { scaleY: 0.1, opacity: 0, transition: fade },
        joyEyes: { scaleY: 1, opacity: 1, transition: settle },
        browL: { y: -14, rotate: 0, transition: soft },
        browR: { y: -14, rotate: 0, transition: soft },
        blush: { opacity: 0.65, transition: fade },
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
        tail: { rotate: [9, 12, 9], transition: loop(4) },
        tailTip: { rotate: [5, 8, 5], transition: loop(4, { delay: 0.4 }) },
        pupils: { x: 0, y: 18, transition: soft },
        lidL: { y: -18, rotate: -14, transition: soft },
        lidR: { y: -18, rotate: 14, transition: soft },
        browL: { y: -6, rotate: -14, transition: soft },
        browR: { y: -6, rotate: 14, transition: soft },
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
        browL: { y: 8, rotate: 0, transition: soft },
        browR: { y: 8, rotate: 0, transition: soft },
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
        legR: { rotate: 124, scaleY: 0.84, x: 60, transition: settle },
        pupils: { x: [16, 22, 16], y: [-40, -36, -40], transition: { ...loop(2.6), type: 'tween' } },
        lidL: { y: -26, rotate: 6, transition: soft },
        browL: { y: 10, rotate: 8, transition: soft },
        browR: { y: [-22, -26, -22], rotate: -8, transition: { y: loop(2.6), rotate: soft } },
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
          rotate: [114, 142, 114],
          scaleY: 0.88,
          x: -60,
          transition: { rotate: loop(0.56, { delay: 0.25 }), scaleY: settle, x: settle },
        },
        pupils: { x: -6, y: -2, transition: soft },
        browL: { y: -8, rotate: 0, transition: soft },
        browR: { y: -8, rotate: 0, transition: soft },
        blush: { opacity: 0.45, transition: fade },
      }
    case 'smug':
      // Half-closed eyes, a side glance, one brow up and the mustache lifted in a lopsided grin.
      return {
        ...base,
        root: { y: 0, scaleX: 1, scaleY: 1, rotate: -1.5, transition: settle },
        head: { y: [-2, -5, -2], rotate: -7, transition: { y: loop(3.4), rotate: settle } },
        earL: { rotate: -6, transition: floppy },
        earR: { rotate: [6, 6, 16, 4, 6], transition: loop(3.2, { times: [0, 0.62, 0.68, 0.76, 1] }) },
        tail: { rotate: [-4, 8, -4], transition: loop(2.4) },
        tailTip: { rotate: [0, 0, 18, -8, 0], transition: loop(2.4, { times: [0, 0.5, 0.6, 0.72, 1] }) },
        pupils: { x: -16, y: 10, transition: soft },
        lidL: { y: 36, rotate: -6, transition: soft },
        lidR: { y: 30, rotate: 6, transition: soft },
        browL: { y: 10, rotate: 6, transition: soft },
        browR: { y: [-28, -32, -28], rotate: -10, transition: { y: loop(2.4), rotate: soft } },
        smirk: { opacity: 1, pathLength: 1, transition: settle },
        mustache: { rotate: -6, y: -2, transition: settle },
      }
    case 'eyeroll':
      // Pupils sweep up and stay there, lids drop a little, head tips back: "oh, really?"
      return {
        ...base,
        root: { y: 0, scaleX: 1, scaleY: 1, rotate: 1, transition: settle },
        head: { y: -6, rotate: [0, 7, 5], transition: { y: soft, rotate: { duration: 0.9, ease: 'easeOut' } } },
        earL: { rotate: -12, transition: floppy },
        earR: { rotate: 12, transition: floppy },
        tail: { rotate: [-2, 6, -2], transition: loop(1.8) },
        tailTip: { rotate: [-10, 10, -10], transition: loop(1.8, { delay: 0.15 }) },
        pupils: {
          x: [-24, -16, 4, 2],
          y: [4, -32, -46, -44],
          transition: { duration: 0.9, ease: 'easeOut', times: [0, 0.35, 0.7, 1] },
        },
        lidL: { y: -14, rotate: 0, transition: soft },
        lidR: { y: -14, rotate: 0, transition: soft },
        browL: { y: -16, rotate: -4, transition: soft },
        browR: { y: -16, rotate: 4, transition: soft },
        mustache: { rotate: 0, y: 2, transition: soft },
      }
  }
}

/** Smile/opening the mouth keeps between sentences, per pose. */
const MOUTH_REST: Record<PlumePose, number> = {
  idle: 0,
  happy: 0.6,
  party: 1,
  sad: 0,
  sleep: 0,
  think: 0,
  wave: 0.4,
  smug: 0,
  eyeroll: 0,
}

/** Plume's confetti: ink and violet first, then the shared accents. */
const PLUME_CONFETTI = ['#7c3aed', '#c4b5fd', '#4f46e5', '#4ade80', '#fbbf24', '#f9a8d4', '#38bdf8']

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

/** Front leg (white sock), shown only when raised: at rest it melts into the chest. */
function legColumn(cx: number): string {
  const l = cx - 62
  const r = cx + 62
  return `M${l},760 C${l},700 ${r},700 ${r},760 L${r - 4},930 L${l + 4},930 Z`
}

function Pads({ x }: { x: number }) {
  return (
    <g fill={C.pad}>
      <ellipse cx={x} cy={930} rx={30} ry={21} />
      <ellipse cx={x - 44} cy={956} rx={15} ry={13} />
      <ellipse cx={x} cy={966} rx={16} ry={13} />
      <ellipse cx={x + 44} cy={956} rx={15} ry={13} />
    </g>
  )
}

function Leg({
  cx,
  paw,
  toes,
  anim,
  raised,
  palm,
  sw,
}: {
  cx: number
  paw: number
  toes: [number, number]
  anim: TargetAndTransition
  raised: boolean
  palm: boolean
  sw: (w: number) => number
}) {
  const pawAnim = {
    x: raised ? cx - paw : 0,
    scaleX: raised ? 0.78 : 1,
    scaleY: raised ? 1.08 : 1,
    transition: settle,
  }
  return (
    <motion.g style={pivot(cx, 712)} animate={anim}>
      <motion.g initial={false} animate={{ opacity: raised ? 1 : 0 }} transition={fade}>
        <path d={legColumn(cx)} fill={C.cream} stroke={C.outline} strokeWidth={sw(6)} />
        <path d={`M${cx - 58},930 L${cx + 58},930 L${cx + 58},900 L${cx - 58},900 Z`} fill={C.cream} />
      </motion.g>
      <motion.g style={pivot(paw, 948)} initial={false} animate={pawAnim}>
        <ellipse cx={paw} cy={944} rx={86} ry={44} fill={C.cream} stroke={C.outline} strokeWidth={sw(7)} />
        <motion.g initial={false} animate={{ opacity: raised && palm ? 0 : 1 }} transition={fade}>
          <g stroke={C.toe} strokeWidth={sw(11)} strokeLinecap="round">
            <line x1={toes[0]} y1={928} x2={toes[0]} y2={978} />
            <line x1={toes[1]} y1={928} x2={toes[1]} y2={978} />
          </g>
        </motion.g>
        <motion.g initial={false} animate={{ opacity: raised && palm ? 1 : 0 }} transition={fade}>
          <Pads x={paw} />
        </motion.g>
      </motion.g>
    </motion.g>
  )
}

function PlumeImpl({ pose = 'idle', size = 96, talking = false, mouth, className, label }: PlumeProps) {
  const reduce = useReducedMotion() ?? false
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const a = reduce ? still(anims(pose)) : anims(pose)
  // Frozen eyeroll shows where the eyes end up (up), not where the roll starts.
  if (reduce && pose === 'eyeroll') a.pupils = { x: 2, y: -44, transition: { duration: 0 } }

  const eyesOpen = pose !== 'happy' && pose !== 'party' && pose !== 'sleep'
  const lid = useBlink(eyesOpen && !reduce)

  const rest = MOUTH_REST[pose]
  const { target } = useMouthDrive({ talking, mouth, reduce, rest })
  const mouthSpring = useSpring(target, { stiffness: 700, damping: 30, mass: 0.6 })
  const mouthScale = useTransform(mouthSpring, (v) => Math.max(0.04, Math.min(1.1, v)))
  const mouthOpacity = useTransform(mouthSpring, (v) => (v < 0.03 ? 0 : 1))
  const whiskerY = useTransform(mouthSpring, (v) => v * 8)

  const popScope = usePosePop(pose, reduce)
  const sw = strokeBoost(size)
  const ariaLabel = label ?? plumeLabel(pose, talking || !!mouth)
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
      shapeRendering="geometricPrecision"
      data-pose={pose}
      data-character="plume"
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
        <clipPath id={`${uid}-eyeL`}>
          <ellipse cx={EYE_L.cx} cy={EYE_L.cy} rx={EYE_L.rx} ry={EYE_L.ry} />
        </clipPath>
        <clipPath id={`${uid}-eyeR`}>
          <ellipse cx={EYE_R.cx} cy={EYE_R.cy} rx={EYE_R.rx} ry={EYE_R.ry} />
        </clipPath>
        <clipPath id={`${uid}-mouth`}>
          <path d={P.mouthOpen} />
        </clipPath>
        <radialGradient id={`${uid}-ground`}>
          <stop offset="0" stopColor={C.shadow} stopOpacity={0.26} />
          <stop offset="0.6" stopColor={C.shadow} stopOpacity={0.12} />
          <stop offset="1" stopColor={C.shadow} stopOpacity={0} />
        </radialGradient>
        {/* soft sheen on the black fur, so the head reads as a volume */}
        <radialGradient id={`${uid}-sheen`} cx="0.5" cy="0.35" r="0.6">
          <stop offset="0" stopColor={C.furHi} stopOpacity={0.9} />
          <stop offset="1" stopColor={C.furHi} stopOpacity={0} />
        </radialGradient>
      </defs>

      {/* ground shadow */}
      <motion.ellipse
        cx={440}
        cy={990}
        rx={370}
        ry={32}
        fill={`url(#${uid}-ground)`}
        style={pivot(430, 994)}
        animate={a.shadow}
      />

      <motion.g data-layer="root" style={pivot(430, 994)} animate={a.root}>
        <g ref={popScope} style={pivot(430, 994)}>
          {/* tail: black with a white tip, the tip trails behind (follow-through) */}
          <motion.g data-layer="tail" style={pivot(690, 940)} animate={a.tail}>
            <motion.g style={pivot(724, 780)} animate={a.tailTip}>
              <ellipse
                cx={798}
                cy={656}
                rx={66}
                ry={52}
                transform="rotate(-14 798 656)"
                fill={C.cream}
                stroke={C.outline}
                strokeWidth={sw(7)}
              />
            </motion.g>
            <path d={P.tail} fill={C.fur} />
            <g clipPath={clip('tail')}>
              <ellipse cx={700} cy={900} rx={60} ry={90} fill={C.furDeep} fillOpacity={0.35} />
              <path d="M806,730 C816,780 814,830 796,872" fill="none" stroke={C.furHi} strokeWidth={12} strokeLinecap="round" strokeOpacity={0.35} />
            </g>
          </motion.g>

          {/* torso */}
          <motion.g data-layer="body" style={pivot(430, 994)} animate={a.breath}>
            <path d={P.body} fill={C.cream} stroke={C.outline} strokeWidth={sw(8)} />
            <g clipPath={clip('body')}>
              <path d={P.flankL} fill={C.fur} />
              <path d={P.flankR} fill={C.fur} />
              <path d="M178,760 C168,800 164,850 172,890" fill="none" stroke={C.furHi} strokeWidth={16} strokeLinecap="round" strokeOpacity={0.55} />
              <path d={P.haunchL} fill={C.creamShade} />
              <path d={P.haunchR} fill={C.creamShade} />
              <path d={P.chestShadeL} fill={C.creamShade} />
              <path d={P.chestShadeR} fill={C.creamShade} />
              <path d={P.gap} fill={C.creamShade} />
            </g>
          </motion.g>

          {/* head */}
          <motion.g data-layer="head" style={pivot(424, 650)} animate={a.head}>
            {/* soft contour first, so it never draws across the ear bases */}
            <path d={P.head} fill="none" stroke={C.outline} strokeWidth={sw(8)} strokeOpacity={0.8} />
            <motion.g data-layer="ear-left" style={pivot(200, 270)} animate={a.earL}>
              <path d={P.earL} fill={C.fur} />
              <path d={P.earLIn} fill={C.earIn} />
              <g fill={C.earTuft}>
                {P.earLTufts.map((d) => (
                  <path key={d} d={d} />
                ))}
              </g>
            </motion.g>
            <motion.g data-layer="ear-right" style={pivot(640, 260)} animate={a.earR}>
              <path d={P.earR} fill={C.fur} />
              <path d={P.earRIn} fill={C.earIn} />
              <g fill={C.earTuft}>
                {P.earRTufts.map((d) => (
                  <path key={d} d={d} />
                ))}
              </g>
            </motion.g>

            <path d={P.head} fill={C.fur} />
            <g clipPath={clip('head')}>
              <ellipse cx={424} cy={290} rx={260} ry={130} fill={`url(#${uid}-sheen)`} fillOpacity={0.45} />
              <path d={P.faceCream} fill={C.cream} />
              <path d={P.cheekL} fill={C.fur} />
              <path d={P.cheekR} fill={C.fur} />
            </g>

            {/* side fur strands */}
            <g fill="none" stroke={C.furHi} strokeWidth={sw(8)} strokeLinecap="round">
              <path d="M80,446 Q94,424 116,412" />
              <path d="M770,446 Q758,424 738,412" />
            </g>

            {/* fine grey forehead lines; the diagonal ones double as her brows */}
            <g fill="none" stroke={C.line} strokeWidth={sw(9)} strokeLinecap="round">
              <path d="M298,206 Q330,252 342,302" />
              <path d="M524,196 Q498,242 488,298" />
              <motion.path d="M230,278 Q284,282 324,312" style={pivot(277, 292)} initial={false} animate={a.browL} />
              <motion.path d="M592,266 Q540,278 506,310" style={pivot(549, 288)} initial={false} animate={a.browR} />
            </g>

            <motion.g fill={C.blush} initial={false} animate={a.blush}>
              <ellipse cx={160} cy={474} rx={40} ry={20} />
              <ellipse cx={690} cy={468} rx={40} ry={20} />
            </motion.g>

            {/* eyes */}
            <g data-layer="eyes">
              <motion.g style={pivot(420, 398)} initial={false} animate={a.openEyes}>
                {([EYE_L, EYE_R] as const).map((e, i) => (
                  <motion.g key={i} style={{ ...pivot(e.cx, e.cy), scaleY: lid }}>
                    {/* The lid cuts the eye (no cover shape): on black fur the cut reads as the lid. */}
                    <defs>
                      <clipPath id={`${uid}-lid${i}`}>
                        <motion.path
                          d={`M${e.cx - 140},${e.cy - 40} Q${e.cx},${e.cy - 58} ${e.cx + 140},${e.cy - 40} L${e.cx + 140},${e.cy + 420} L${e.cx - 140},${e.cy + 420} Z`}
                          style={pivot(e.cx, e.cy)}
                          initial={false}
                          animate={i ? a.lidR : a.lidL}
                        />
                      </clipPath>
                    </defs>
                    <g clipPath={clip(`lid${i}`)}>
                      <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={C.eye} />
                      <g clipPath={clip(i ? 'eyeR' : 'eyeL')}>
                        <motion.g animate={a.pupils}>
                          <ellipse cx={e.px} cy={e.py} rx={47} ry={63} fill={C.pupil} />
                          <circle cx={e.hx} cy={e.hy} r={27} fill={C.eye} />
                        </motion.g>
                      </g>
                    </g>
                  </motion.g>
                ))}
              </motion.g>
              <motion.g
                style={pivot(420, 390)}
                fill="none"
                stroke={C.closedEye}
                strokeWidth={sw(24)}
                strokeLinecap="round"
                initial={false}
                animate={a.joyEyes}
              >
                <path d="M200,424 Q271,344 342,424" />
                <path d="M499,420 Q570,340 641,420" />
              </motion.g>
              <motion.g
                style={pivot(420, 410)}
                fill="none"
                stroke={C.closedEye}
                strokeWidth={sw(20)}
                strokeLinecap="round"
                initial={false}
                animate={a.sleepEyes}
              >
                <path d="M198,402 Q271,454 344,402" />
                <path d="M497,398 Q570,450 643,398" />
              </motion.g>
            </g>

            {/* the black "mustache" under the nose, lifted on one side when she smirks */}
            <motion.g style={pivot(418, 560)} initial={false} animate={a.mustache}>
              <path d={P.mustache} fill={C.fur} />
              <motion.path
                d={P.smirk}
                fill="none"
                stroke={C.fur}
                strokeWidth={sw(13)}
                strokeLinecap="round"
                initial={false}
                animate={a.smirk}
              />
            </motion.g>
            <path d={P.philtrum} fill={C.fur} />

            {/* mouth: absent at rest, like the source art */}
            <motion.g style={{ ...pivot(414, 546), scaleY: mouthScale, opacity: mouthOpacity }}>
              <path d={P.mouthOpen} fill={C.mouth} />
              <g clipPath={clip('mouth')}>
                <ellipse cx={414} cy={606} rx={24} ry={18} fill={C.tongue} />
              </g>
            </motion.g>
            <motion.path
              d={P.frown}
              fill="none"
              stroke={C.fur}
              strokeWidth={sw(10)}
              strokeLinecap="round"
              initial={false}
              animate={a.frown}
            />
            <path d={P.nose} fill={C.nose} />
            <ellipse cx={404} cy={490} rx={14} ry={6} fill={C.noseHi} fillOpacity={0.8} />

            <motion.g style={{ y: whiskerY }} stroke={C.whisker} strokeWidth={sw(9)} strokeLinecap="round" fill="none">
              <path d="M70,480 Q136,471 194,476" />
              <path d="M96,524 Q156,502 212,496" />
              <path d="M148,568 Q180,538 214,520" />
              <path d="M650,472 Q716,465 782,468" />
              <path d="M634,490 Q694,496 756,516" />
              <path d="M632,516 Q668,532 698,558" />
            </motion.g>
          </motion.g>

          {/* front legs, in front of the head so a raised paw can reach the chin */}
          <g data-layer="legs">
            <Leg
              cx={340}
              paw={340}
              toes={[312, 366]}
              anim={a.legL}
              raised={pose === 'party' || pose === 'wave'}
              palm
              sw={sw}
            />
            <Leg
              cx={510}
              paw={512}
              toes={[486, 540]}
              anim={a.legR}
              raised={pose === 'party' || pose === 'think'}
              palm={pose === 'party'}
              sw={sw}
            />
          </g>
        </g>
      </motion.g>

      <AnimatePresence>
        {pose === 'party' && (
          <motion.g key="confetti" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Confetti still={reduce} colors={PLUME_CONFETTI} />
          </motion.g>
        )}
        {pose === 'sleep' && (
          <motion.g key="zzz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Zzz still={reduce} />
          </motion.g>
        )}
        {pose === 'think' && (
          <motion.g key="think" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ThinkDots still={reduce} fill="#B9A8E8" />
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  )
}

/** Plume, Igloo's friend: a flat tuxedo kitten drawn in SVG, animated per pose. */
export const Plume = memo(PlumeImpl)
