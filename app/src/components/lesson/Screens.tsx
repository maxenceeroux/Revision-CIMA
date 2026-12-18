import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Plein écran au-dessus de la navigation du Shell (lecteur de leçon, test de passage). */
export function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-bg pt-safe">
      <div className="flex min-h-full flex-col px-4 md:px-8">{children}</div>
    </div>
  )
}

/** Écran d'impasse (leçon introuvable, verrouillée…) avec retour au parcours et action secondaire facultative. */
export function Blocked({
  title,
  text,
  subject,
  action,
}: {
  title: string
  text: string
  subject?: string
  action?: { to: string; label: string }
}) {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-muted">{text}</p>
        <div className="flex flex-col items-center gap-2">
          <Link
            to={subject ? `/apprendre/${subject.toLowerCase()}` : '/apprendre'}
            className="inline-flex min-h-12 items-center rounded-2xl bg-accent px-5 font-semibold text-accent-fg"
          >
            Voir le parcours
          </Link>
          {action && (
            <Link to={action.to} className="inline-flex min-h-12 items-center rounded-2xl px-5 font-semibold text-accent hover:bg-surface-2">
              {action.label}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
