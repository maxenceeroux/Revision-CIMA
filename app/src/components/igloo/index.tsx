/**
 * STUB TEMPORAIRE de la mascotte Igloo (chaton roux, « il »).
 * API définitive : remplacée à la fusion par le composant animé. Ne pas enrichir ici :
 * l'image fixe `public/igloo.png` et une bulle simple suffisent à placer Igloo dans les pages.
 */
import { useEffect } from 'react'

export type IglooPose = 'idle' | 'happy' | 'party' | 'sad' | 'sleep' | 'think' | 'wave'

const POSE_CLASS: Record<IglooPose, string> = {
  idle: '',
  happy: '',
  party: '-rotate-3',
  sad: 'rotate-6 saturate-50',
  sleep: 'opacity-80 saturate-50',
  think: '-rotate-6',
  wave: 'rotate-3',
}

export function Igloo({
  pose = 'idle',
  size = 96,
  talking = false,
  className = '',
}: {
  pose?: IglooPose
  size?: number
  talking?: boolean
  className?: string
}) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }} data-pose={pose} data-talking={talking || undefined}>
      <img
        src={`${import.meta.env.BASE_URL}igloo.png`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        draggable={false}
        className={`size-full select-none object-contain transition-transform ${POSE_CLASS[pose]}`}
      />
      {pose === 'sleep' && (
        <span aria-hidden="true" className="absolute -top-1 right-0 text-sm font-black text-muted">
          z<span className="text-xs">z</span>
        </span>
      )}
      {pose === 'party' && (
        <span aria-hidden="true" className="absolute -top-1 -right-1 text-lg">
          🎉
        </span>
      )}
    </span>
  )
}

export function IglooSays({
  text,
  pose = 'idle',
  size = 72,
  side = 'left',
  onDone,
  className = '',
}: {
  text: string
  pose?: IglooPose
  size?: number
  side?: 'left' | 'right'
  onDone?: () => void
  className?: string
}) {
  useEffect(() => {
    if (!onDone) return
    const t = window.setTimeout(onDone, 600 + text.length * 30)
    return () => window.clearTimeout(t)
  }, [text, onDone])
  return (
    <div className={`flex items-end gap-3 ${side === 'right' ? 'flex-row-reverse' : ''} ${className}`}>
      <Igloo pose={pose} size={size} talking />
      <p
        className={`relative min-w-0 flex-1 rounded-2xl border-2 border-line bg-surface px-4 py-3 text-[15px] font-bold leading-snug text-fg shadow-card ${
          side === 'right' ? 'rounded-br-md' : 'rounded-bl-md'
        }`}
      >
        {text}
      </p>
    </div>
  )
}
