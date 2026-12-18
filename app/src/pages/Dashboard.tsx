import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { CARDS, CARD_BY_ID } from '../content/load'
import { sectionLabel, sectionLabelEn } from '../lib/subjects'
import { useData } from '../state/store'
import { ChapterTitle, useTopicLabel } from '../components/ChapterTitle'
import { activeTimeMs, formatDuration, streak } from '../lib/stats'
import {
  activity,
  bestStreak,
  chapterInsights,
  confidentSummary,
  examTrend,
  excerpt,
  readiness,
  sectionInsights,
  timeSpentSince,
  topicGaps,
  unseenByChapter,
  weakSpots,
  type TopicGap,
  type UnseenChapter,
} from '../lib/insights'
import { Icon, type IconName } from '../components/Icon'
import { buttonClass, CountUp, HUE, IconBadge, PageHeader, Panel, type Hue } from '../components/ui'
import { Igloo, IglooSays } from '../components/igloo'
import { gapsLine } from '../lib/iglooLines'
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

export default function Dashboard() {
  const data = useData()
  const tl = useTopicLabel()
  const now = useMemo(() => new Date(), [])
  const p2 = useMemo(() => CARDS.filter((c) => c.subject === 'P2'), [])

  const v = useMemo(() => {
    const attempts = data.attempts.filter((a) => a.subject === 'P2')
    const exams = data.exams.filter((e) => e.subject === 'P2')
    const sections = sectionInsights(p2, data.states, now)
    return {
      attempts,
      sections,
      chapters: chapterInsights(p2, data.states, now),
      ready: readiness(sections, exams),
      weak: weakSpots(CARD_BY_ID, attempts),
      gaps: topicGaps(CARD_BY_ID, attempts),
      unseen: unseenByChapter(p2, data.states),
      sure: confidentSummary(CARD_BY_ID, attempts),
      trend: examTrend(exams),
      days: activity(attempts, 30, now),
      streak: streak(attempts, now),
      best: bestStreak(attempts),
      // Temps actif toutes matières : même mesure que l'objectif du jour de l'accueil
      time: activeTimeMs(data.attempts),
      time7: timeSpentSince(data.attempts, 7, now),
    }
  }, [data, p2, now])

  const isNew = v.attempts.length === 0 && v.trend.length === 0
  const due = v.sections.reduce((n, s) => n + s.due, 0)
  const seen = v.sections.reduce((n, s) => n + s.seen, 0)
  const activeDays = v.days.filter((d) => d.count > 0).length
  const worst = v.gaps.find((g) => g.accuracy < 0.8)
  const igloo = gapsLine({ attempts: v.attempts.length, worst: worst ? { topic: tl(worst.topic), accuracy: worst.accuracy } : null })

  return (
    <div className="space-y-5">
      <PageHeader title="Progrès" subtitle="Où tu en es sur le P2, et quoi réviser ensuite." />

      {isNew ? <Welcome /> : <IglooSays text={igloo.text} pose={igloo.pose} size={68} className="animate-pop" />}

      <Reveal i={0} className="grid gap-4 lg:grid-cols-5">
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

        <div className="grid grid-cols-2 gap-3 lg:col-span-2">
          <Tile icon="flame" hue="warn" label="Série" value={<CountUp value={v.streak} format={(n) => `${n} j`} />} hint={v.best ? `record ${v.best} j` : 'commence aujourd’hui'} />
          <Tile icon="repeat" hue="accent" label="Dues aujourd’hui" value={<CountUp value={due} />} hint={due ? 'à réviser' : 'rien en retard'} to={due ? '/deck?review=1' : undefined} />
          <Tile icon="timer" hue="ok" label="Temps total" value={formatDuration(v.time)} hint={`${formatDuration(v.time7)} sur 7 j`} />
          <Tile icon="cards" hue="blue" label="Cartes vues" value={<CountUp value={seen} />} hint={`sur ${p2.length}`} />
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
                    <p className="font-medium leading-snug" title={sectionLabelEn('P2', s.section)}>
                      {sectionLabel('P2', s.section)}
                    </p>
                    <p className="text-xs text-muted">Poids examen {Math.round(s.weight * 100)} %</p>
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
                  <Link to={`/deck?sec=${s.section}`} className="-my-2 ml-auto inline-flex min-h-11 items-center px-2 font-extrabold text-accent hover:underline">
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
                  <Link to={`/deck?ch=${c.chapter}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
                    <span className="w-7 shrink-0 text-sm font-semibold tabular-nums text-muted">{String(c.chapter).padStart(2, '0')}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <ChapterTitle chapter={c.chapter} className="min-w-0 break-words text-sm font-medium leading-snug [overflow-wrap:anywhere]" />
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
                    to={`/deck?${new URLSearchParams({ ch: String(w.chapter), topic: w.topic })}`}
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
        <TopicGaps gaps={v.gaps} className="lg:col-span-3" />
        <UnseenChapters unseen={v.unseen} className="lg:col-span-2" />
      </Reveal>

      <Reveal i={5} className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <SectionTitle title="Examens blancs" subtitle="Score estimé sur 150" />
          {v.trend.length === 0 ? (
            <Empty text="Pas encore d’examen blanc. 60 questions en 90 minutes, comme le jour J." action={{ to: '/examen', label: 'Passer un examen blanc' }} />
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

        <Panel>
          <SectionTitle title="Activité" subtitle="30 derniers jours" />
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

function TopicGaps({ gaps, className }: { gaps: TopicGap[]; className?: string }) {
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
                  to={`/deck?${new URLSearchParams({ topic: g.topic })}`}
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

function UnseenChapters({ unseen, className }: { unseen: UnseenChapter[]; className?: string }) {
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
              <Link to={`/deck?ch=${u.chapter}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
                <span className="w-7 shrink-0 text-sm font-semibold tabular-nums text-muted">{String(u.chapter).padStart(2, '0')}</span>
                <ChapterTitle chapter={u.chapter} className="flex-1 break-words text-sm leading-snug [overflow-wrap:anywhere]" />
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

function Empty({ text, action }: { text: string; action?: { to: string; label: string } }) {
  return (
    <div className="mt-3 flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-5 text-center">
      <Igloo pose="sleep" size={56} />
      <p className="text-sm text-muted">{text}</p>
      {action && (
        <Link to={action.to} className={buttonClass('primary', 'mt-1 min-h-11 px-4 text-sm')}>
          {action.label}
        </Link>
      )}
    </div>
  )
}

function Welcome() {
  return (
    <Panel className="border-brand/40 bg-accent-soft">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <Igloo pose="wave" size={96} />
        <div className="min-w-0">
          <h2 className="text-lg font-black">Ton tableau de bord se remplit en révisant</h2>
          <p className="mt-1 text-sm text-muted">
            Score de préparation, points faibles et historique apparaissent dès tes premières cartes. Igloo te dira où creuser. Commence par une session
            courte.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
            <Link to="/deck?mix=1" className={buttonClass('primary', 'min-h-11 px-4')}>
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
