import { useLayoutEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Icon, type IconName } from './Icon'
import { Mascot } from './mascot'
import { useAuth } from '../state/auth'
import { useSyncStatus } from '../state/store'

type NavHue = 'accent' | 'ok' | 'blue' | 'violet' | 'bad' | 'warn'
type NavItem = { to: string; label: string; icon: IconName; hue: NavHue }

const NAV: NavItem[] = [
  { to: '/', label: 'Accueil', icon: 'home', hue: 'accent' },
  { to: '/apprendre', label: 'Apprendre', icon: 'bolt', hue: 'ok' },
  { to: '/reviser', label: 'Réviser', icon: 'cards', hue: 'blue' },
  { to: '/fiches', label: 'Fiches', icon: 'book', hue: 'violet' },
  { to: '/examen', label: 'Examen', icon: 'timer', hue: 'bad' },
  { to: '/dashboard', label: 'Progrès', icon: 'chart', hue: 'warn' },
]
const PROFILE: NavItem = { to: '/profil', label: 'Profil', icon: 'user', hue: 'blue' }
const BOARD: NavItem = { to: '/leaderboard', label: 'Classement', icon: 'trophy', hue: 'warn' }

/** Couleur de l'icône (toujours) et état actif (fond doux + bordure) par teinte. */
const HUES: Record<NavHue, { icon: string; active: string }> = {
  accent: { icon: 'text-accent', active: 'border-accent/60 bg-accent-soft text-accent' },
  ok: { icon: 'text-ok', active: 'border-ok/60 bg-ok-soft text-ok' },
  blue: { icon: 'text-blue', active: 'border-blue/60 bg-blue-soft text-blue' },
  violet: { icon: 'text-violet', active: 'border-violet/60 bg-violet-soft text-violet' },
  bad: { icon: 'text-bad', active: 'border-bad/60 bg-bad-soft text-bad' },
  warn: { icon: 'text-warn', active: 'border-warn/60 bg-warn-soft text-warn' },
}

function SideLink({ n }: { n: NavItem }) {
  return (
    <NavLink
      to={n.to}
      end={n.to === '/'}
      className={({ isActive }) =>
        `flex min-h-12 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-[15px] font-extrabold tracking-wide uppercase transition ${
          isActive ? HUES[n.hue].active : 'border-transparent text-muted hover:bg-surface-2 hover:text-fg'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span key={isActive ? 'on' : 'off'} className={`${HUES[n.hue].icon} ${isActive ? 'animate-hop' : ''}`}>
            <Icon name={n.icon} size={26} strokeWidth={2.5} />
          </span>
          {n.label}
        </>
      )}
    </NavLink>
  )
}

export function Shell() {
  const { session } = useAuth()
  const sync = useSyncStatus()
  const { pathname } = useLocation()
  // Avant le rendu : sinon iOS affiche une image avec l'ancien défilement sur une page plus courte
  // et la barre du bas « saute » le temps de recaler.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const side = [...NAV, PROFILE, ...(session ? [BOARD] : [])]
  const bottom = session ? NAV.map((n) => (n.to === '/fiches' ? BOARD : n)) : NAV
  return (
    <div className="min-h-full md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:p-3">
        Aller au contenu
      </a>
      <nav aria-label="Navigation principale" className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r-2 border-line bg-surface p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-1 pt-1">
          <span className="flex shrink-0 items-end" aria-hidden="true">
            <Mascot who="igloo" pose="wave" size={46} />
            <Mascot who="plume" pose="idle" size={46} className="-ml-3" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-xl font-black tracking-tight">
              <span className="text-accent">Igloo</span> <span className="text-muted">&amp;</span> <span className="text-violet">Plume</span>
            </span>
            <span className="block text-xs font-bold text-muted">Révision CIMA</span>
          </span>
        </div>
        <ul className="space-y-1.5">
          {side.map((n) => (
            <li key={n.to}>
              <SideLink n={n} />
            </li>
          ))}
        </ul>
        {session && (
          <p className="mt-auto flex items-center gap-2 px-3 text-xs text-muted" aria-live="polite">
            <Icon name="cloud" size={16} />
            {sync === 'syncing' ? 'Synchronisation…' : sync === 'offline' ? 'Hors ligne, en attente' : sync === 'error' ? 'Sync en échec, nouvel essai bientôt' : 'Synchronisé'}
          </p>
        )}
      </nav>
      <main id="main" className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-28 pt-safe md:px-8 md:pb-12">
        <div className="pt-5 md:pt-10">
          <Outlet />
        </div>
      </main>
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-30 transform-gpu border-t-2 border-line bg-surface/95 pb-safe backdrop-blur-xl md:hidden"
      >
        <ul className="mx-auto flex max-w-lg px-0.5 pt-1.5 pb-1">
          {bottom.map((n) => (
            <li key={n.to} className="min-w-0 flex-1">
              <NavLink
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 text-[10.5px] font-extrabold tracking-tight transition-colors ${
                    isActive ? HUES[n.hue].active : 'border-transparent text-muted'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span key={isActive ? 'on' : 'off'} className={`${HUES[n.hue].icon} ${isActive ? 'animate-hop' : 'opacity-85'}`}>
                      <Icon name={n.icon} size={26} strokeWidth={2.5} />
                    </span>
                    <span className="max-w-full truncate">{n.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
