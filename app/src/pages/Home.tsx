import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { usingFixtures } from '../content/load'
import { useData, useSettings } from '../state/store'
import { useAuth } from '../state/auth'
import { didStudyToday, streak, type Attempt } from '../lib/stats'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/Avatar'
import { CountUp, IconBadge, ProgressBar, type Hue } from '../components/ui'
import { MascotSays } from '../components/mascot'
import { LIcon } from '../components/lesson/kit'
import { useDailyPlan } from '../components/lesson/useDailyPlan'
import { useProfileLite } from '../components/lesson/useProfileLite'
import { useLessonProgress } from '../lib/lessonProgress'
import { SUBJECT_NAMES, nextLesson, pathProgress } from '../lib/lessons'
import { welcomeLine } from '../lib/mascotLines'
import { welcomeHost } from '../lib/mascotDirector'
import { DEFAULT_EXAM_DATE } from '../config'
import { ReminderPrompt } from '../components/ReminderPrompt'

function daysUntil(date: string, now: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  const exam = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((exam.getTime() - today.getTime()) / 86400e3)
}

function hello(now: Date): string {
  const h = now.getHours()
  return h < 5 || h >= 18 ? 'Bonsoir' : 'Bonjour'
}

export default function Home() {
  const data = useData()
  const { session, displayName, firstName: authFirst, username } = useAuth()
  const { examDate, coach } = useSettings()
  const { firstName, avatarUrl } = useProfileLite()
  const lessons = useLessonProgress()
  const plan = useDailyPlan()
  const now = new Date()

  // La série compte aussi les jours où une leçon a été terminée
  const days = useMemo(() => {
    const lessonDays: Attempt[] = Object.values(lessons.lessons)
      .filter((r) => r.done && r.completed_at)
      .map((r) => ({ card_id: '', subject: '', chapter: 0, section: '', correct: true, mode: 'swipe', ms: 0, created_at: r.completed_at! }))
    return [...data.attempts, ...lessonDays]
  }, [data.attempts, lessons.lessons])
  const s = streak(days, now)
  const today = didStudyToday(days, now)

  const j = daysUntil(examDate ?? DEFAULT_EXAM_DATE, now)
  const subject = plan.subject
  const path = pathProgress(subject, lessons.lessons)
  const next = nextLesson(subject, lessons.lessons)
  const remaining = Math.max(1, Math.ceil(plan.estimatedMin))
  const goalPct = plan.goalMin ? Math.min(1, plan.doneMin / plan.goalMin) : 0
  const dayIndex = Math.floor(now.getTime() / 86400e3)
  // Accueil alterné : un jour Igloo, le lendemain Plume (selon « Mon coach »)
  const line = welcomeLine(
    { hour: now.getHours(), streak: s, today, finished: plan.finished, daysToExam: j, dayIndex },
    welcomeHost(dayIndex, coach),
  )
  const danger = line.pose === 'sleep'

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/profil" aria-label="Mon profil" className="rounded-full ring-4 ring-brand-soft">
            <Avatar url={avatarUrl} name={displayName} firstName={authFirst} username={username} size={48} />
          </Link>
          <div className="min-w-0">
            <p className="text-sm font-bold text-muted">{hello(now)}</p>
            <h1 className="truncate text-2xl font-black tracking-tight md:text-3xl">{firstName}</h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`inline-flex min-h-11 items-center gap-1 rounded-2xl border-2 px-3 text-lg font-black ${
              today ? 'border-gold/50 bg-warn-soft text-warn' : danger ? 'border-bad/40 bg-bad-soft text-bad' : 'border-line bg-surface text-muted'
            }`}
            title={today ? 'Série prolongée aujourd’hui' : 'Fais ta session pour prolonger ta série'}
          >
            <Icon name="flame" size={22} strokeWidth={2.5} className={today ? 'fill-gold text-warn' : ''} />
            <CountUp value={s} />
            <span className="sr-only">jour{s > 1 ? 's' : ''} de série</span>
          </span>
          {j !== null && (
            <Link
              to="/reglages"
              className="press-3d edge-blue inline-flex min-h-11 items-center rounded-2xl bg-blue px-3 text-lg font-black text-surface [--edge-h:3px]"
              aria-label={j > 0 ? `Examen dans ${j} jour${j > 1 ? 's' : ''}` : j === 0 ? 'Examen aujourd’hui' : 'Date d’examen passée'}
            >
              {j > 0 ? <CountUp value={j} format={(n) => `J-${n}`} /> : j === 0 ? 'Jour J' : 'Passé'}
            </Link>
          )}
        </div>
      </header>

      <MascotSays who={line.who} text={line.text} pose={line.pose} size={76} className="animate-pop" />

      {usingFixtures && (
        <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn" role="note">
          Contenu de démonstration : les cartes ne sont pas encore générées.
        </p>
      )}

      <Link
        to="/apprendre/session"
        className={`group press-3d animate-pop block rounded-3xl p-5 [--edge-h:6px] ${plan.finished ? 'edge-ok bg-ok text-ok-fg' : 'edge-accent bg-accent text-accent-fg'}`}
      >
        <span className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/20 ring-2 ring-white/25">
            {plan.finished ? <Icon name="check" size={34} strokeWidth={3} /> : <LIcon name="play" size={32} filled />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xl leading-tight font-black">{plan.finished ? 'Fini pour aujourd’hui !' : `Ma session du jour (~${remaining} min)`}</span>
            <span className="mt-0.5 block text-sm font-bold">
              {plan.finished
                ? 'Objectif atteint, reviens demain.'
                : [
                    plan.lesson && '1 leçon',
                    plan.due.length && `${plan.due.length} à revoir`,
                    plan.fresh.length && `${plan.fresh.length} nouvelle${plan.fresh.length > 1 ? 's' : ''}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
            </span>
          </span>
          <Icon name="right" size={26} strokeWidth={3} className="transition group-hover:translate-x-1" />
        </span>
        <span className="mt-4 block">
          <span className="mb-1.5 flex justify-between text-xs font-extrabold tracking-wide uppercase">
            <span>Objectif du jour</span>
            <span className="tabular-nums">
              {Math.round(Math.min(plan.doneMin, plan.goalMin))}/{plan.goalMin} min
            </span>
          </span>
          <span className="block h-4 overflow-hidden rounded-full bg-black/20" aria-hidden="true">
            <span className="progress-shine block h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${Math.max(goalPct ? 6 : 0, Math.round(goalPct * 100))}%` }} />
          </span>
        </span>
      </Link>

      <ReminderPrompt />

      {path.total > 0 && (
        <Link to="/apprendre" className="card-3d animate-pop block rounded-3xl bg-surface p-4" style={{ animationDelay: '60ms' }}>
          <div className="flex items-center gap-3">
            <IconBadge hue="ok">
              <LIcon name="path" size={24} />
            </IconBadge>
            <div className="min-w-0 flex-1">
              <p className="font-black">
                Parcours {subject} <span className="font-bold text-muted">· {SUBJECT_NAMES[subject] ?? ''}</span>
              </p>
              <p className="line-clamp-2 text-sm text-muted">
                {next ? `Prochaine leçon : ${next.lesson.title_fr || next.lesson.title}` : 'Parcours terminé, bravo !'}
              </p>
            </div>
            <span className="text-sm font-black tabular-nums text-ok">
              {path.done}/{path.total}
            </span>
          </div>
          <div className="mt-3">
            <ProgressBar value={path.done / path.total} label={`Parcours ${subject}`} tone="ok" />
          </div>
        </Link>
      )}

      <section aria-labelledby="raccourcis">
        <h2 id="raccourcis" className="mb-3 text-sm font-black tracking-wider text-muted uppercase">
          Raccourcis
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Quick i={0} to="/apprendre" hue="ok" icon={<LIcon name="path" size={24} />} label="Apprendre" />
          <Quick i={1} to="/fiches" hue="violet" icon={<Icon name="book" size={24} strokeWidth={2.5} />} label="Fiches" />
          <Quick i={2} to="/examen" hue="bad" icon={<Icon name="timer" size={24} strokeWidth={2.5} />} label="Examen blanc" />
          {session ? (
            <Quick i={3} to="/leaderboard" hue="warn" icon={<Icon name="trophy" size={24} strokeWidth={2.5} />} label="Classements" />
          ) : (
            <Quick i={3} to="/dashboard" hue="blue" icon={<Icon name="chart" size={24} strokeWidth={2.5} />} label="Progrès" />
          )}
        </div>
      </section>
    </div>
  )
}

function Quick({ to, icon, label, hue, i }: { to: string; icon: ReactNode; label: string; hue: Hue; i: number }) {
  return (
    <Link
      to={to}
      className="card-3d animate-pop flex min-h-24 flex-col justify-between gap-2 rounded-3xl bg-surface p-4"
      style={{ animationDelay: `${100 + i * 40}ms` }}
    >
      <IconBadge hue={hue}>{icon}</IconBadge>
      <span className="font-black">{label}</span>
    </Link>
  )
}
