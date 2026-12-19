import { MascotSays, type MascotSaysProps } from '../mascot/MascotSays'
import { iglooPose } from '../mascot/Mascot'
import type { IglooPose } from './Igloo'

export { charDelay, mouthFor } from '../mascot/MascotSays'

export type IglooSaysProps = Omit<MascotSaysProps, 'who' | 'pose'> & { pose?: IglooPose }

/** Compatibility alias: Igloo with a speech bubble (see MascotSays). */
export function IglooSays({ pose = 'idle', ...rest }: IglooSaysProps) {
  return <MascotSays who="igloo" pose={iglooPose(pose)} {...rest} />
}
