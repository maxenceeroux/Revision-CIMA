/**
 * Phrases d'Igloo (compatibilité). Les répliques des deux mascottes vivent dans mascotLines.ts.
 */
import { progressLine, welcomeLine, type GapsInput, type HomeInput } from './mascotLines'

export type IglooMood = 'idle' | 'happy' | 'party' | 'sad' | 'sleep' | 'think' | 'wave'
export interface IglooLine {
  text: string
  pose: IglooMood
}

/** Igloo n'utilise que ses propres poses dans ces répliques. */
const asIgloo = ({ text, pose }: { text: string; pose: string }): IglooLine => ({ text, pose: pose as IglooMood })

export function homeLine(o: HomeInput): IglooLine {
  return asIgloo(welcomeLine(o, 'igloo'))
}

/** Réaction d'Igloo aux lacunes (page Progrès). */
export function gapsLine(o: GapsInput): IglooLine {
  return asIgloo(progressLine(o, 'igloo'))
}
