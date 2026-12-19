import { memo } from 'react'
import type { MotionValue } from 'motion/react'
import { Igloo, type IglooPose } from '../igloo/Igloo'
import { Plume, type PlumePose } from './Plume'

export type Character = 'igloo' | 'plume'

/** Every pose any mascot knows. Igloo maps the two Plume-only poses onto his own. */
export type MascotPose = PlumePose

export const CHARACTERS: readonly Character[] = ['igloo', 'plume']

export const CHARACTER_INFO: Record<Character, { name: string; pronoun: 'il' | 'elle' }> = {
  igloo: { name: 'Igloo', pronoun: 'il' },
  plume: { name: 'Plume', pronoun: 'elle' },
}

/** Igloo has no smug / eyeroll: he falls back on his closest pose. */
export function iglooPose(pose: MascotPose): IglooPose {
  if (pose === 'smug') return 'happy'
  if (pose === 'eyeroll') return 'think'
  return pose
}

export interface MascotProps {
  who: Character
  pose?: MascotPose
  size?: number
  talking?: boolean
  mouth?: MotionValue<number>
  className?: string
  label?: string
}

function MascotImpl({ who, pose = 'idle', ...rest }: MascotProps) {
  return who === 'plume' ? <Plume pose={pose} {...rest} /> : <Igloo pose={iglooPose(pose)} {...rest} />
}

/** One entry point for both cats: `<Mascot who="plume" pose="smug" />`. */
export const Mascot = memo(MascotImpl)
