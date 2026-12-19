import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { CARDS, CARD_BY_ID } from '../content/load'
import { isSubjectId, sectionLabel, sectionLabelEn, SUBJECT_IDS, SUBJECTS, subjectConfig, useSubject, type SubjectId } from '../lib/subjects'
import { currentUser, useData, useSettings } from '../state/store'
import { SubjectPicker } from '../components/SubjectPicker'
import { useCurrentSubject } from '../components/lesson/useDailyPlan'
import { useLessonProgress } from '../lib/lessonProgress'
import { pathProgress } from '../lib/lessons'
import { MCS_TASKS, loadAttempt, selfScore } from './mcs/tasks'
import { ChapterTitle, useTopicLabel } from '../components/ChapterTitle'
import { activeTimeMs, formatDuration, streak } from '../lib/stats'
import {
  activity,
  bestStreak,
  chapterInsights,
  confidentSummary,
  examTrend,
  excerpt,
  mcsSummary,
  readiness,
  sectionInsights,
  subjectOverview,
  timeSpentSince,
  topicGaps,
  unseenByChapter,
  weakSpots,
  type McsSummary,
  type SubjectOverview,
  type TopicGap,
  type UnseenChapter,
} from '../lib/insights'
import { Icon, type IconName } from '../components/Icon'
import { buttonClass, CountUp, HUE, IconBadge, PageHeader, Panel, type Hue } from '../components/ui'
import { Mascot, MascotSays, type Character } from '../components/mascot'
import { progressLine } from '../lib/mascotLines'
import { screenHost } from '../lib/mascotDirector'
import { ScoreGauge } from '../components/charts/ScoreGauge'
import { StackedBar, StackedLegend } from '../components/charts/StackedBar'
import { ScoreLine } from '../components/charts/ScoreLine'
import { Heatmap } from '../components/charts/Heatmap'

const pct = (x: number) => `${Math.round(x * 100)} %`

const RELIABILITY: Record<string, string> = {
  faible: 'Estimation peu fiable : encore trop peu de cartes vues.',
  moyenne: 'Estimation indicative : continue pour l’affiner.',
  bonne: 'Estimation assez solide, à confirmer en examen blanc.',
}

/** Matière affichée sur la page Progrès : mémorisée sur l'appareil par compte, sinon la matière du parcours en cours. */
const progressSubjectKey = (uid: string) => `cima:v1:${uid}:progress-subject`

function readProgressSubject(): SubjectId | null {
  try {
    localStorage.removeItem('cima:v1:progress-subject') // ancienne clé commune à tous les comptes
    const v = localStorage.getItem(progressSubjectKey(currentUser()))
    return isSubjectId(v) ? v : null
  } catch {
    return null
  }
}

function useProgressSubject(): [SubjectId, (id: SubjectId) => void] {
  const current = useCurrentSubject()
  const [subject, setSubject] = useState<SubjectId>(() => readProgressSubject() ?? (isSubjectId(current) ? current : 'P2'))
  useEffect(() => {
    try {
      localStorage.setItem(progressSubjectKey(currentUser()), subject)
    } catch {
      /* stockage indisponible : choix non mémorisé */
    }
  }, [subject])
  return [subject, setSubject]
}

/** Liens vers le deck, toujours sur la matière affichée. */
function deckLink(subject: string, params: Record<string, string> = {}): string {
  return `/deck?${new URLSearchParams({ subject, ...params })}`
}

export default function Dashboard() {
  const data = useData()
  const { coach } = useSettings()
  const tl = useTopicLabel()
  const now = useMemo(() => new Date(), [])
  const [subject, setSubject] = useProgressSubject()
  const [, setExamSubject] = useSubject()
  const progress = useLessonProgress()
  const cfg = subjectConfig(subject)
  const isOt = cfg.exam != null
  const cards = useMemo(() => CARDS.filter((c) => c.subject === subject), [subject])

  const overview = useMemo(
    () =>
      subjectOverview(
        SUBJECT_IDS,
        CARDS,
        data.states,
        Object.fromEntries(SUBJECT_IDS.map((s) => [s, pathProgress(s, progress.lessons)])),
      ),
    [data.states, progress.lessons],
  )

  const v = useMemo(() => {
    const attempts = data.attempts.filter((a) => a.subject === subject)
    const exams = data.exams.filter((e) => e.subject === subject)
    const sections = sectionInsights(cards, data.states, now, subject)
    return {
      attempts,
      sections,
      chapters: chapterInsights(cards, data.states, now),
      ready: readiness(sections, exams),
      weak: weakSpots(CARD_BY_ID, attempts),
      gaps: topicGaps(CARD_BY_ID, attempts),
      unseen: unseenByChapter(cards, data.states),
      sure: confidentSummary(CARD_BY_ID, attempts),
      trend: examTrend(exams),
      // Activité et série : toutes matières (la série est commune à tout le CIMA)
      days: activity(data.attempts, 30, now),
      streak: streak(data.attempts, now),
      best: bestStreak(data.attempts),
      // Temps actif toutes matières : même mesure que l'objectif du jour de l'accueil
      time: activeTimeMs(data.attempts),
      time7: timeSpentSince(data.attempts, 7, now),
    }
  }, [data, cards, subject, now])

  // Exercices rédigés MCS (brouillons du compte, lus depuis le store local)
  const mcs = useMemo<McsSummary | null>(() => {
    if (subject !== 'MCS') return null
    return mcsSummary(
      MCS_TASKS.map((t) => {
        const a = loadAttempt(t.id)
        return {
          id: t.id,
          totalMarks: t.totalMarks,
          score: a.submittedAt ? selfScore(t, a.checked) : null,
          status: a.submittedAt ? 'done' : a.startedAt || a.draft ? 'started' : 'todo',
        }
      }),
    )
    // data : recalcul quand le store change (brouillons synchronisés en même temps)
  }, [subject, data])

  const lessons = overview.find((o) => o.subject === subject)
  const isNew = v.attempts.length === 0 && v.trend.length === 0
  const due = v.sections.reduce((n, s) => n + s.due, 0)
  const seen = v.sections.reduce((n, s) => n + s.seen, 0)
  const activeDays = v.days.filter((d) => d.count > 0).length
  const worst = v.gaps.find((g) => g.accuracy < 0.8)
  // Progrès : l'autre chat que celui de l'accueil du jour (selon « Mon coach »)
  const host = screenHost(Math.floor(now.getTime() / 86400e3) + 1, coach)
  const coachLine = progressLine({ attempts: v.attempts.length, worst: worst ? { topic: tl(worst.topic), accuracy: worst.accuracy } : null, exam: isOt }, host)

  return (
    <div className="space-y-5">
      <PageHeader title="Progrès" subtitle="Où tu en es au CIMA, matière par matière, et quoi réviser ensuite." />

      <Overview rows={overview} value={subject} onChange={setSubject} />

      <div>
        <SubjectPicker value={subject} onChange={setSubject} />
        <p className="text-sm text-muted">
          <b className="text-fg">{cfg.name}</b> · {isOt ? 'Objective Test : 60 questions, 90 min, réussite à 100/150' : 'Étude de cas rédigée : 3 h, réussite à 80/150'}
        </p>
      </div>

      {isNew ? (
        <Welcome subject={subject} who={host} />
      ) : (
        <MascotSays who={coachLine.who} text={coachLine.text} pose={coachLine.pose} size={68} className="animate-pop" />
      )}

      <Reveal i={0} className="grid gap-4 lg:grid-cols-5">
        {!isOt ? (
          <McsPanel className="lg:col-span-3" summary={mcs} lessons={lessons} />
        ) : (
        <Panel className="lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">Score de préparation</h2>
              <p className="text-sm text-muted">Estimation non officielle sur 150, réussite à 100</p>
            </div>
            <span className="shrink-0 rounded-full bg-warn-soft px-2.5 py-1 text-xs font-extrabold text-warn">Estimation</span>
          </div>
          <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            <ScoreGauge value={v.ready.scaled} label={`Score estimé ${v.ready.scaled} sur 150, seuil 100`} />
            <ul className="w-full space-y-2.5">
              {v.ready.parts.map((p) => (
                <li key={p.section}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>
                      <b>{p.section}</b> <span className="text-muted">· {Math.round(p.weight * 100)} %</span>
                    </span>
                    <span className="tabular-nums text-muted">
                      {p.points.toFixed(0)} / {p.max.toFixed(0)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset">
                    <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${p.mastery * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 text-xs text-muted">
            {RELIABILITY[v.ready.reliability]} Calcul : 150 × Σ poids × maîtrise de la section ({pct(v.ready.coverage)} des cartes vues
            {v.trend.length ? ', mélangée aux 3 derniers examens blancs' : ''}). CIMA ne publie pas sa conversion.
          </p>
        </Panel>
        )}

        <div className="grid grid-cols-2 gap-3 lg:col-span-2">
          <Tile icon="flame" hue="warn" label="Série" value={<CountUp value={v.streak} format={(n) => `${n} j`} />} hint={v.best ? `record ${v.best} j` : 'commence aujourd’hui'} />
          <Tile icon="repeat" hue="accent" label="Dues aujourd’hui" value={<CountUp value={due} />} hint={due ? 'à réviser' : 'rien en retard'} to={due ? deckLink(subject, { review: '1' }) : undefined} />
          <Tile icon="timer" hue="ok" label="Temps total" value={formatDuration(v.time)} hint={`${formatDuration(v.time7)} sur 7 j`} />
          <Tile icon="cards" hue="blue" label="Cartes vues" value={<CountUp value={seen} />} hint={`sur ${cards.length}`} />
        </div>
      </Reveal>

      <Reveal i={1}>
        <Panel>
          <SectionTitle title="Maîtrise par section" right={<StackedLegend />} />
          <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {v.sections.map((s) => (
              <li key={s.section} className="rounded-2xl border-2 border-line p-4">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft font-black text-accent">{s.section}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug" title={sectionLabelEn(subject, s.section)}>
                      {sectionLabel(subject, s.section)}
                    </p>
                    {isOt && <p className="text-xs text-muted">Poids examen {Math.round(s.weight * 100)} %</p>}
                  </div>
                  <span className="text-lg font-black tabular-nums">{pct(s.ratio)}</span>
                </div>
                <div className="mt-3">
                  <StackedBar total={s.total} mastered={s.mastered} seen={s.seen} label={`Section ${s.section} : ${pct(s.ratio)} maîtrisé`} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>
                    {s.seen}/{s.total} vues
                  </span>
                  <span>{s.mastered} maîtrisées</span>
                  <span>{s.toReview} à revoir</span>
                  {s.due > 0 && <span className="font-semibold text-accent">{s.due} dues</span>}
                  <Link to={deckLink(subject, { sec: s.section })} className="-my-2 ml-auto inline-flex min-h-11 items-center px-2 font-extrabold text-accent hover:underline">
                    Réviser
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </Reveal>

      <Reveal i={2}>
        <Panel>
          <SectionTitle title="Par chapitre" />
          {v.chapters.length === 0 ? (
            <Empty text="Aucune carte disponible pour le moment." />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {v.chapters.map((c) => (
                <li key={c.chapter}>
                  <Link to={deckLink(subject, { ch: String(c.chapter) })} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
                    <span className="w-7 shrink-0 text-sm font-semibold tabular-nums text-muted">{String(c.chapter).padStart(2, '0')}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <ChapterTitle chapter={c.chapter} subject={subject} className="min-w-0 break-words text-sm font-medium leading-snug [overflow-wrap:anywhere]" />
                        <span className="shrink-0 text-xs tabular-nums text-muted">
                          {c.mastered}/{c.total}
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <StackedBar total={c.total} mastered={c.mastered} seen={c.seen} label={`Chapitre ${c.chapter} : ${pct(c.ratio)} maîtrisé`} />
                      </div>
                      <p className="mt-1 text-[11px] text-muted">
                        {c.seen} vues · {c.toReview} à revoir
                        {c.due > 0 && <span className="font-semibold text-accent"> · {c.due} dues</span>}
                      </p>
                    </div>
                    <Icon name="right" size={18} className="shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </Reveal>

      <Reveal i={3} className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <SectionTitle title="Points faibles" subtitle="Thèmes les plus ratés sur tes 20 dernières réponses" />
          {v.weak.length === 0 ? (
            <Empty
              text={
                v.attempts.length < 10
                  ? 'Réponds à quelques cartes : tes points faibles apparaîtront ici.'
                  : 'Aucun thème sous 80 % de réussite. Bien joué !'
              }
            />
          ) : (
            <ol className="mt-3 space-y-2">
              {v.weak.map((w, i) => (
                <li key={`${w.chapter}-${w.topic}`} className="flex items-center gap-3 rounded-2xl border-2 border-line p-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-bad-soft text-sm font-black text-bad">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium leading-snug [overflow-wrap:anywhere]">{tl(w.topic)}</p>
                    <p className="text-xs text-muted">
                      Ch. {w.chapter} · {w.errors} erreur{w.errors > 1 ? 's' : ''} sur {w.attempts} · {pct(w.accuracy)} de réussite
                    </p>
                  </div>
                  <Link
                    to={deckLink(subject, { ch: String(w.chapter), topic: w.topic })}
                    className={buttonClass('primary', 'min-h-11 shrink-0 px-3 text-sm')}
                  >
                    Réviser ça
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel>
          <SectionTitle
            title="Erreurs avec certitude"
            subtitle="Confiance 4 ou 5, mais réponse fausse"
            right={
              v.sure.items.length > 0 ? (
                <Link
                  to={`/deck?ids=${v.sure.items.map((m) => encodeURIComponent(m.card_id)).join(',')}`}
                  className={buttonClass('primary', 'min-h-11 px-3 text-sm')}
                >
                  Réviser ça
                </Link>
              ) : undefined
            }
          />
          {!v.sure.available ? (
            <Empty text="Indique ta confiance (1 à 5) avant de répondre : on repérera ici les erreurs dont tu étais sûr·e." />
          ) : v.sure.total === 0 ? (
            <Empty text="Aucune erreur sûre de soi. Ta confiance est bien calibrée." />
          ) : (
            <>
              <p className="mt-2 text-sm">
                <b className="tabular-nums">{v.sure.total}</b> erreur{v.sure.total > 1 ? 's' : ''},{' '}
                <span className="text-muted">soit {pct(v.sure.overconfidence)} de tes réponses « sûres ». Ce sont les plus utiles à revoir.</span>
              </p>
              <ul className="mt-3 space-y-2">
                {v.sure.items.map((m) => {
                  const c = CARD_BY_ID.get(m.card_id)
                  return (
                    <li key={m.card_id}>
                      <Link to={`/deck?ids=${encodeURIComponent(m.card_id)}`} className="card-3d flex items-start gap-3 rounded-2xl p-3">
                        <span className={`mt-0.5 size-2.5 shrink-0 rounded-full ${m.fixed ? 'bg-ok' : 'bg-bad'}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm">{c ? excerpt(c.question) : m.card_id}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            Ch. {m.chapter} · {tl(m.topic)}
                            {m.count > 1 ? ` · ${m.count} fois` : ''} · {m.fixed ? 'corrigée depuis' : 'pas encore corrigée'}
                          </p>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </Panel>
      </Reveal>

      <Reveal i={4} className="grid gap-4 lg:grid-cols-5">
        <TopicGaps subject={subject} gaps={v.gaps} className="lg:col-span-3" />
        <UnseenChapters subject={subject} unseen={v.unseen} className="lg:col-span-2" />
      </Reveal>

      <Reveal i={5} className="grid gap-4 lg:grid-cols-2">
        {isOt && (
        <Panel>
          <SectionTitle title={`Examens blancs ${subject}`} subtitle="Score estimé sur 150" />
          {v.trend.length === 0 ? (
            <Empty
              text={`Pas encore d’examen blanc ${subject}. 60 questions en 90 minutes, comme le jour J.`}
              action={{ to: '/examen', label: 'Passer un examen blanc', onClick: () => setExamSubject(subject) }}
            />
          ) : (
            <>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-3xl font-black">
                  <CountUp value={v.trend[v.trend.length - 1].scaled} />
                </span>
                <span className="text-sm text-muted">dernier score · {pct(v.trend[v.trend.length - 1].pct)} de bonnes réponses</span>
              </div>
              <div className="mt-2">
                <ScoreLine points={v.trend.map((p) => ({ id: p.id, date: p.date, value: p.scaled }))} label="Évolution du score aux examens blancs" />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {v.trend
                  .slice(-4)
                  .reverse()
                  .map((p) => (
                    <Link
                      key={p.id}
                      to={`/examen/resultat/${p.id}`}
                      className={`inline-flex min-h-11 items-center rounded-full px-3 text-xs font-extrabold ${p.passed ? 'bg-ok-soft text-ok' : 'bg-surface-2 text-muted'}`}
                    >
                      {new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · {p.scaled}
                    </Link>
                  ))}
              </div>
            </>
          )}
        </Panel>
        )}

        <Panel className={isOt ? undefined : 'lg:col-span-2'}>
          <SectionTitle title="Activité" subtitle="30 derniers jours, toutes matières" />
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <Heatmap days={v.days} label="Questions travaillées par jour sur 30 jours" />
            <dl className="grid grid-cols-3 gap-4 text-center sm:grid-cols-1 sm:text-left">
              <Fact label="Jours actifs" value={`${activeDays}/30`} />
              <Fact label="Série actuelle" value={`${v.streak} j`} />
              <Fact label="Record" value={`${v.best} j`} />
            </dl>
          </div>
          {activeDays === 0 && <p className="mt-3 text-sm text-muted">Une session de 10 minutes suffit pour allumer la première case.</p>}
        </Panel>
      </Reveal>
    </div>
  )
}

const GAPS_SHOWN = 8

function TopicGaps({ subject, gaps, className }: { subject: string; gaps: TopicGap[]; className?: string }) {
  const tl = useTopicLabel()
  const [all, setAll] = useState(false)
  const list = all ? gaps : gaps.slice(0, GAPS_SHOWN)
  return (
    <Panel className={className}>
      <SectionTitle title="Mes lacunes par thème" subtitle="Thèmes travaillés au moins 2 fois, du plus raté au mieux réussi" />
      {gaps.length === 0 ? (
        <Empty text="Réponds au moins 2 fois sur un même thème pour le voir apparaître ici." />
      ) : (
        <>
          <ul className="mt-3 divide-y divide-line">
            {list.map((g) => (
              <li key={g.topic} className="flex items-center gap-3 py-2.5">
                <span
                  className={`grid min-w-12 shrink-0 place-items-center rounded-xl px-1.5 py-1 text-sm font-bold tabular-nums ${
                    g.accuracy < 0.5 ? 'bg-bad-soft text-bad' : g.accuracy < 0.8 ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok'
                  }`}
                >
                  {pct(g.accuracy)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium leading-snug [overflow-wrap:anywhere]">{tl(g.topic)}</p>
                  <p className="text-xs text-muted">
                    Ch. {g.chapter} · {g.attempts} tentative{g.attempts > 1 ? 's' : ''} · {pct(g.accuracy)} de réussite
                  </p>
                </div>
                <Link
                  to={deckLink(subject, { topic: g.topic })}
                  aria-label={`Réviser ce thème : ${tl(g.topic)}`}
                  className={buttonClass('secondary', 'min-h-11 shrink-0 px-3 text-sm text-accent')}
                >
                  Réviser
                </Link>
              </li>
            ))}
          </ul>
          {gaps.length > GAPS_SHOWN && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(!all)}
              className="mt-2 inline-flex min-h-11 items-center text-sm font-extrabold text-accent hover:underline"
            >
              {all ? 'Afficher moins' : `Afficher les ${gaps.length} thèmes`}
            </button>
          )}
        </>
      )}
    </Panel>
  )
}

function UnseenChapters({ subject, unseen, className }: { subject: string; unseen: UnseenChapter[]; className?: string }) {
  const total = unseen.reduce((n, u) => n + u.unseen, 0)
  return (
    <Panel className={className}>
      <SectionTitle title="Cartes jamais vues" subtitle={total ? `${total} carte${total > 1 ? 's' : ''} à découvrir` : undefined} />
      {unseen.length === 0 ? (
        <Empty text="Tu as vu toutes les cartes au moins une fois." />
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {unseen.map((u) => (
            <li key={u.chapter}>
              <Link to={deckLink(subject, { ch: String(u.chapter) })} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
                <span className="w-7 shrink-0 text-sm font-semibold tabular-nums text-muted">{String(u.chapter).padStart(2, '0')}</span>
                <ChapterTitle chapter={u.chapter} subject={subject} className="flex-1 break-words text-sm leading-snug [overflow-wrap:anywhere]" />
                <span className="shrink-0 text-xs tabular-nums text-muted">
                  <b className="text-fg">{u.unseen}</b>/{u.total}
                </span>
                <Icon name="right" size={18} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Reveal({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: i * 0.05, type: 'spring', stiffness: 520, damping: 26 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function SectionTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-lg font-black">{title}</h2>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

function Tile({ icon, hue, label, value, hint, to }: { icon: IconName; hue: Hue; label: string; value: ReactNode; hint: string; to?: string }) {
  const body = (
    <>
      <IconBadge hue={hue} size="sm">
        <Icon name={icon} size={20} strokeWidth={2.5} />
      </IconBadge>
      <div>
        <p className={`text-2xl font-black tabular-nums ${HUE[hue].text}`}>{value}</p>
        <p className="text-xs font-extrabold">{label}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
    </>
  )
  const cls = 'flex min-h-28 flex-col justify-between gap-2 rounded-3xl bg-surface p-4'
  return to ? (
    <Link to={to} className={`card-3d ${cls}`}>
      {body}
    </Link>
  ) : (
    <div className={`${cls} border-2 border-line shadow-card`}>{body}</div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-lg font-black tabular-nums">{value}</dd>
    </div>
  )
}

function Empty({ text, action }: { text: string; action?: { to: string; label: string; onClick?: () => void } }) {
  return (
    <div className="mt-3 flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-5 text-center">
      <span className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-muted" aria-hidden="true">
        <Icon name="cards" size={22} />
      </span>
      <p className="text-sm text-muted">{text}</p>
      {action && (
        <Link to={action.to} onClick={action.onClick} className={buttonClass('primary', 'mt-1 min-h-11 px-4 text-sm')}>
          {action.label}
        </Link>
      )}
    </div>
  )
}

function Welcome({ subject, who }: { subject: string; who: Character }) {
  return (
    <Panel className="border-brand/40 bg-accent-soft">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <Mascot who={who} pose="wave" size={96} />
        <div className="min-w-0">
          <h2 className="text-lg font-black">Ton tableau de bord {subject} se remplit en révisant</h2>
          <p className="mt-1 text-sm text-muted">
            Score de préparation, points faibles et historique apparaissent dès tes premières cartes. {who === 'plume' ? 'Plume' : 'Igloo'} te dira où creuser. Commence par une session
            courte.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
            <Link to={deckLink(subject, { mix: '1' })} className={buttonClass('primary', 'min-h-11 px-4')}>
              Première session
            </Link>
            <Link to="/reviser" className={buttonClass('secondary', 'min-h-11 px-4')}>
              Choisir un chapitre
            </Link>
          </div>
        </div>
      </div>
    </Panel>
  )
}

function Overview({ rows, value, onChange }: { rows: SubjectOverview[]; value: SubjectId; onChange: (id: SubjectId) => void }) {
  return (
    <Reveal i={0}>
      <Panel>
        <SectionTitle title="Vue d’ensemble CIMA" subtitle="Cartes maîtrisées et leçons terminées, par matière" />
        <ul className="mt-3 space-y-1">
          {rows.map((r) => {
            const id = r.subject as SubjectId
            const s = SUBJECTS[id]
            const active = id === value
            return (
              <li key={r.subject}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange(id)}
                  className={`-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-surface-2 ${active ? 'bg-surface-2' : ''}`}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl text-xs font-black text-white" style={{ backgroundColor: `color-mix(in srgb, ${s.color} 78%, black)` }}>
                    {id}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-bold">{s.nameFr}</span>
                      <span className="shrink-0 text-sm font-black tabular-nums">{pct(r.ratio)}</span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset">
                      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${r.ratio * 100}%`, backgroundColor: s.color }} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {r.mastered}/{r.total} cartes maîtrisées
                      {r.lessonsTotal > 0 ? ` · ${r.lessonsDone}/${r.lessonsTotal} leçons` : ''}
                    </p>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      </Panel>
    </Reveal>
  )
}

function McsPanel({ summary, lessons, className }: { summary: McsSummary | null; lessons?: SubjectOverview; className?: string }) {
  const s = summary ?? { total: 0, done: 0, started: 0, avgPct: null }
  return (
    <Panel className={className}>
      <SectionTitle title="Étude de cas MCS" subtitle="Épreuve rédigée : pas d’estimation de score Objective Test" />
      <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-2xl border-2 border-line p-3">
          <dt className="text-xs text-muted">Leçons</dt>
          <dd className="text-xl font-black tabular-nums">
            {lessons?.lessonsDone ?? 0}/{lessons?.lessonsTotal ?? 0}
          </dd>
        </div>
        <div className="rounded-2xl border-2 border-line p-3">
          <dt className="text-xs text-muted">Exercices faits</dt>
          <dd className="text-xl font-black tabular-nums">
            {s.done}/{s.total}
          </dd>
        </div>
        <div className="rounded-2xl border-2 border-line p-3">
          <dt className="text-xs text-muted">Auto-éval.</dt>
          <dd className="text-xl font-black tabular-nums">{s.avgPct == null ? '–' : pct(s.avgPct)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-muted">
        {s.started > 0 ? `${s.started} exercice${s.started > 1 ? 's' : ''} en cours. ` : ''}
        Le jour J : 3 heures, seuil 80/150. Rédige en temps limité puis compare-toi au barème et à la réponse modèle.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link to="/mcs" className={buttonClass('primary', 'min-h-11 px-4 text-sm')}>
          Exercices rédigés
        </Link>
        <Link to="/apprendre/MCS" className={buttonClass('secondary', 'min-h-11 px-4 text-sm')}>
          Leçons MCS
        </Link>
      </div>
    </Panel>
  )
}
