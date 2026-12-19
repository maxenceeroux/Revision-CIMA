import { Link, useNavigate } from 'react-router-dom'
import { CARDS, cardsOf } from '../content/load'
import { allocate, drawSubjectExam, estimateScaled, examDurationMs, examFormat, examWeights, PASS_SCALED } from '../lib/exam'
import { sectionsOf, subjectConfig, useSubject } from '../lib/subjects'
import { SubjectPicker } from '../components/SubjectPicker'
import { useData, useSettings } from '../state/store'
import { loadRunning, saveRunning, uuid } from '../state/exam'
import { Button, buttonClass, IconBadge, PageHeader, Panel, type Hue } from '../components/ui'
import { CHARACTER_INFO, Mascot } from '../components/mascot'
import { screenHost } from '../lib/mascotDirector'
import { Icon } from '../components/Icon'

export default function ExamHome() {
  const { coach } = useSettings()
  const host = screenHost(Math.floor(Date.now() / 86400e3), coach)
  const nav = useNavigate()
  const data = useData()
  const running = loadRunning()
  const [subject, setSubject] = useSubject()
  const cfg = subjectConfig(subject)
  const header = <PageHeader title="Examen blanc" subtitle={cfg.exam ? `Simulation de l'Objective Test ${subject}.` : `${subject} : épreuve rédigée, sans Objective Test.`} />
  const picker = <SubjectPicker value={subject} onChange={setSubject} />

  if (!cfg.exam) {
    return (
      <div className="space-y-5">
        {header}
        {picker}
        <Panel>
          <p>
            Le {cfg.name} est un cas rédigé de 3 heures corrigé par un humain : pas de QCM. Entraîne-toi sur des exercices chronométrés avec
            barème et réponse modèle.
          </p>
          <Link to="/mcs" className={buttonClass('primary', 'mt-4 w-full')}>
            <Icon name="timer" /> Entraînement MCS
          </Link>
        </Panel>
      </div>
    )
  }

  const pool = cardsOf(subject)
  const fmt = examFormat(subject)
  const n = Math.min(fmt.questions, pool.length)
  const quotas = allocate(n, examWeights(subject))
  const tools = cfg.tables.length ? 'calculatrice, tables' : 'calculatrice'

  function start() {
    const cards = drawSubjectExam(CARDS, subject)
    saveRunning({
      id: uuid(),
      subject,
      card_ids: cards.map((c) => c.id),
      responses: cards.map(() => null),
      flags: cards.map(() => false),
      startedAt: Date.now(),
      durationMs: examDurationMs(subject, cards.length),
      current: 0,
    })
    nav('/examen/epreuve')
  }

  const history = [...data.exams].filter((e) => e.subject === subject).reverse()

  return (
    <div className="space-y-5">
      {header}
      {picker}
      <Panel>
        <ul className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <Fact icon="timer" hue="bad" label="Durée" value={`${fmt.minutes} min`} />
          <Fact icon="cards" hue="blue" label="Questions" value={String(n)} />
          <Fact icon="flag" hue="violet" label="Navigation" value="libre + drapeaux" />
          <Fact icon="calc" hue="ok" label="Outils" value={tools} />
        </ul>
        <p className="mt-4 text-sm text-muted">
          Tirage par section (blueprint 2026-27) : {sectionsOf(subject).map((s) => `${s} ${quotas[s] ?? 0}`).join(' · ')}. Aucun feedback pendant
          l'épreuve, pas de crédit partiel. Correction détaillée à la fin.
        </p>
        {n < fmt.questions && (
          <p className="mt-2 text-sm text-warn">
            {pool.length === 0
              ? `Aucune carte ${subject} pour l'instant : l'examen sera disponible dès la publication du contenu.`
              : `Seulement ${pool.length} carte(s) ${subject} disponibles : examen raccourci, durée proportionnelle.`}
          </p>
        )}
        {running && running.subject !== subject && (
          <p className="mt-4 text-sm text-muted">Un examen {running.subject} est déjà en cours : le recommencer l'abandonne.</p>
        )}
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {running && (
            <Button onClick={() => nav('/examen/epreuve')}>
              <Icon name="timer" /> Reprendre l'examen {running.subject} en cours
            </Button>
          )}
          <Button variant={running ? 'secondary' : 'primary'} onClick={start} disabled={pool.length === 0}>
            {running ? 'Recommencer un nouvel examen' : "Commencer l'examen"}
          </Button>
        </div>
      </Panel>

      <section aria-labelledby="hist">
        <h2 id="hist" className="mb-3 text-sm font-black tracking-wider text-muted uppercase">
          Historique
        </h2>
        {history.length === 0 ? (
          <div className="flex items-center gap-3 rounded-3xl border-2 border-dashed border-line p-4">
            <Mascot who={host} pose="think" size={64} />
            <p className="text-muted">Aucun examen blanc pour l'instant. {CHARACTER_INFO[host].name} t'attend pour le premier !</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {history.map((e) => {
              const pct = e.total ? e.correct / e.total : 0
              const scaled = estimateScaled(e.correct, e.total)
              return (
                <li key={e.id}>
                  <Link to={`/examen/resultat/${e.id}`} className="card-3d flex items-center gap-4 rounded-2xl bg-surface p-4">
                    <span className={`grid size-12 place-items-center rounded-2xl font-black tabular-nums ${scaled >= PASS_SCALED ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
                      {Math.round(pct * 100)}%
                    </span>
                    <div className="flex-1">
                      <p className="font-extrabold">
                        {e.correct}/{e.total} · ≈ {scaled}/150
                      </p>
                      <p className="text-sm text-muted">
                        {new Date(e.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} ·{' '}
                        {Math.round(e.duration_s / 60)} min
                      </p>
                    </div>
                    <Icon name="right" className="text-muted" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

function Fact({ icon, hue, label, value }: { icon: 'timer' | 'cards' | 'flag' | 'calc'; hue: Hue; label: string; value: string }) {
  return (
    <li className="rounded-2xl border-2 border-line p-3">
      <IconBadge hue={hue} size="sm">
        <Icon name={icon} size={20} strokeWidth={2.5} />
      </IconBadge>
      <p className="mt-2 text-xs text-muted">{label}</p>
      <p className="font-extrabold">{value}</p>
    </li>
  )
}
