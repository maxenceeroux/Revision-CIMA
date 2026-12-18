import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type PressVariant = 'primary' | 'ok' | 'bad' | 'secondary' | 'warn'

const FACE: Record<PressVariant, string> = {
  primary: 'bg-accent text-accent-fg',
  ok: 'bg-ok text-white dark:text-black',
  bad: 'bg-bad text-white dark:text-black',
  warn: 'bg-warn text-white dark:text-black',
  secondary: 'border-2 border-line bg-surface text-fg',
}
/** Lip (the "thickness" under the face): same hue, darker. Static: only the face moves. */
const LIP: Record<PressVariant, string> = {
  primary: 'bg-accent brightness-[0.72]',
  ok: 'bg-ok brightness-[0.72]',
  bad: 'bg-bad brightness-[0.72]',
  warn: 'bg-warn brightness-[0.72]',
  secondary: 'bg-line',
}

/**
 * Raised 3D button that physically sinks on press (translateY on the face only, 70 ms) and
 * springs back on release. Disabled = flat, no lip.
 */
export function PressButton({
  children,
  variant = 'primary',
  className = '',
  faceClassName = '',
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: PressVariant; faceClassName?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      className={`group relative block w-full touch-manipulation select-none rounded-2xl pb-1 outline-offset-4 disabled:cursor-not-allowed ${className}`}
    >
      {!disabled && <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 top-1 rounded-2xl ${LIP[variant]}`} />}
      <span
        className={`relative flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-extrabold uppercase tracking-wide transition-transform duration-[70ms] ease-out will-change-transform ${
          disabled ? 'translate-y-1 bg-surface-2 text-muted' : `${FACE[variant]} group-active:translate-y-1`
        } ${faceClassName}`}
      >
        {children}
      </span>
    </button>
  )
}
