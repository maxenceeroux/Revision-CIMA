import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { QuestionLang } from '../../content/types'
import { recordLessonAnswer, useSettings } from '../../state/store'
import { Icon } from '../../components/Icon'
import { ProgressBar } from '../../components/ui'
import { QuestionStep } from '../../components/lesson/QuestionStep'
import { Confetti } from '../../components/lesson/EndScreen'
import { BigButton, Kbd, LIcon, LangSwitch, useEnter } from '../../components/lesson/kit'
import { Blocked, Overlay } from '../../components/lesson/Screens'
import { haptic } from '../../lib/haptics'
import { chaptersFor, lessonPath, nextLesson } from '../../lib/lessons'
import { getLessonProgress, placementFailedAt, recordPlacementFailure, setLastSubject, testOutLessons } from '../../lib/lessonProgress'
import {
  PLACEMENT_COOLDOWN_MS,
  cannotPass,
  isPassed,
  mistakesLeft,
  passMark,
  pickPlacementQuestions,
  placementPath,
  placementScope,
  placementSize,
  retryAt,
  testedOutResults,
  type PlacementQuestion,
  type PlacementScope,
} from '../../lib/placement'

type Phase = 'intro' | 'run' | 'passed' | 'failed'

const hhmm = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`

/** /apprendre/:subject/test/:chapter : test de passage d'un chapitre (remonté à chaque chapitre). */
export default function PlacementTestRoute() {
  const { subject = '', chapter = '' } = useParams()
  return <PlacementTest key={`${subject}-${chapter}`} subject={subject.toUpperCase()} chapter={Number(chapter)} />
}

function PlacementTest({ subject, chapter }: { subject: string; chapter: number }) {
  const navigate = useNavigate()
  const { questionLang } = useSettings()
  const [lang, setLang] = useState<QuestionLang>(questionLang)
  // Portée figée à l'ouverture : la réussite modifie la progression, l'écran final doit rester stable.
  const [scope] = useState<PlacementScope | null>(() => placementScope(subject, chapter, getLessonProgress().lessons))
  const [phase, setPhase] = useState<Phase>('intro')
  const [questions, setQuestions] = useState<PlacementQuestion[]>([])
  const [i, setI] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [wrong, setWrong] = useState(0)
  const [written, setWritten] = useState(0)
  const shownAt = useRef(Date.now())
  useEffect(() => {
    shownAt.current = Date.now()
  }, [i, phase])
  useEffect(() => {
    if (scope) setLastSubject(scope.subject)
  }, [scope])

  const subjectPath = `/apprendre/${subject.toLowerCase()}`
  const quitRef = useRef<() => void>(() => {})
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') quitRef.current()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  if (!scope) {
    const known = chaptersFor(subject).some((c) => c.chapter === chapter)
    return (
      <Blocked
        title={known ? 'Chapitre déjà validé' : 'Test introuvable'}
        text={known ? 'Toutes les leçons jusqu’à ce chapitre sont déjà faites.' : 'Ce chapitre n’existe pas dans le parcours.'}
        subject={known ? subject : undefined}
      />
    )
  }

  const total = questions.length || placementSize(scope.chapters.length)
  const wait = retryAt(placementFailedAt(subject, chapter))
  const others = scope.chapters.filter((c) => c !== chapter)

  function quit() {
    // Abandon après au moins une erreur = échec (sinon on pourrait contourner le délai de réessai).
    if (phase === 'run' && wrong > 0) recordPlacementFailure(subject, chapter)
    navigate(subjectPath)
  }
  quitRef.current = quit

  function start() {
    const qs = pickPlacementQuestions(scope!)
    if (!qs.length) return
    setQuestions(qs)
    setI(0)
    setCorrect(0)
    setWrong(0)
    setPhase('run')
  }

  function answered(ok: boolean) {
    const q = questions[i]
    // Réponse normale (attempt mode 'lesson') : même barème qu'une carte, ni forfait de leçon ni bonus.
    recordLessonAnswer({
      card_id: q.key,
      subject: scope!.subject,
      chapter: q.chapter,
      section: chaptersFor(scope!.subject).find((c) => c.chapter === q.chapter)?.section ?? '',
      correct: ok,
      ms: Date.now() - shownAt.current,
    })
    const c = correct + (ok ? 1 : 0)
    const w = wrong + (ok ? 0 : 1)
    setCorrect(c)
    setWrong(w)
    const last = i + 1 >= questions.length
    if (cannotPass(w, questions.length) || (last && !isPassed(c, questions.length))) {
      recordPlacementFailure(subject, chapter)
      setPhase('failed')
    } else if (last) {
      // seules les leçons encore non faites sont écrites (lecture fraîche : une leçon finie entre-temps garde son résultat)
      setWritten(testOutLessons(testedOutResults(scope!, getLessonProgress().lessons, new Date().toISOString())).length)
      haptic('success')
      setPhase('passed')
    } else setI(i + 1)
  }

  if (phase === 'passed') {
    const after = chaptersFor(subject).find((c) => c.chapter > chapter)
    const canChain = !!after && !!placementScope(subject, after.chapter, getLessonProgress().lessons)
    return (
      <Overlay>
        <EndPanel
          icon="crown"
          title={scope.chapters.length > 1 ? 'Chapitres validés !' : 'Chapitre validé !'}
          lines={[
            `${correct}/${questions.length} bonnes réponses.`,
            `${plural(written, 'leçon')} ${written > 1 ? 'validées' : 'validée'} par test. Le parcours est débloqué${after ? ` jusqu’au chapitre ${after.chapter}` : ''}.`,
            'Les cartes de ces chapitres arrivent dans tes révisions, comme d’habitude.',
          ]}
          primary={{ label: 'Continuer le parcours', onClick: () => navigate(subjectPath) }}
          secondary={canChain ? { label: `Tester aussi le chapitre ${after!.chapter}`, onClick: () => navigate(placementPath(subject, after!.chapter)) } : undefined}
          confetti
        />
      </Overlay>
    )
  }

  if (phase === 'failed') {
    const next = nextLesson(subject, getLessonProgress().lessons)
    return (
      <Overlay>
        <EndPanel
          icon="spark"
          title="Pas encore cette fois"
          lines={[
            `${correct} bonne${correct > 1 ? 's' : ''} réponse${correct > 1 ? 's' : ''} : il en fallait ${passMark(questions.length)} sur ${questions.length}.`,
            'Rien n’est perdu : les leçons vont vite quand on connaît déjà une partie du chapitre.',
            `Tu pourras retenter ce test dans ${Math.round(PLACEMENT_COOLDOWN_MS / 3_600_000)} h (à ${hhmm(Date.now() + PLACEMENT_COOLDOWN_MS)}).`,
          ]}
          primary={next ? { label: 'Faire la prochaine leçon', onClick: () => navigate(lessonPath(next)) } : { label: 'Retour au parcours', onClick: () => navigate(subjectPath) }}
          secondary={next ? { label: 'Retour au parcours', onClick: () => navigate(subjectPath) } : undefined}
        />
      </Overlay>
    )
  }

  if (phase === 'intro') {
    return (
      <Overlay>
        <Intro
          chapter={chapter}
          others={others}
          lessons={scope.lessonIds.length}
          total={total}
          wait={wait}
          onStart={start}
          onCancel={() => navigate(subjectPath)}
        />
      </Overlay>
    )
  }

  const q = questions[i]
  const id = `placement-${q.key}`
  const left = mistakesLeft(wrong, questions.length)
  return (
    <Overlay>
      <header className="sticky top-0 z-20 -mx-4 bg-bg/95 px-4 pb-3 pt-3 backdrop-blur md:-mx-8 md:px-8">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            type="button"
            onClick={quit}
            aria-label="Quitter le test (rien n’est validé)"
            title="Quitter (Échap)"
            className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <Icon name="close" />
          </button>
          <div className="min-w-0 flex-1">
            <ProgressBar value={i / questions.length} label={`Test de passage : question ${i + 1} sur ${questions.length}`} tone="accent" />
          </div>
          <span className="hidden text-xs tabular-nums text-muted sm:inline" aria-hidden="true">
            {i + 1}/{questions.length}
          </span>
          <LangSwitch lang={lang} onChange={setLang} />
        </div>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted">
          {left > 0 ? `Encore ${plural(left, 'erreur')} ${left > 1 ? 'permises' : 'permise'}` : 'Plus aucune erreur permise'}
        </p>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.2 }}
          className="mx-auto flex w-full max-w-2xl flex-1 flex-col"
        >
          <QuestionStep
            q={q.q}
            id={id}
            kind="test"
            lang={lang}
            label={`Test de passage · chapitre ${q.chapter} · question ${i + 1}/${questions.length}`}
            scenario={q.scenario}
            onDone={answered}
          />
        </motion.div>
      </AnimatePresence>
    </Overlay>
  )
}

function Intro({
  chapter,
  others,
  lessons,
  total,
  wait,
  onStart,
  onCancel,
}: {
  chapter: number
  others: number[]
  lessons: number
  total: number
  wait: number | null
  onStart: () => void
  onCancel: () => void
}) {
  useEnter(onStart, !wait)
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-8">
      <div className="text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-accent-soft text-accent">
          <LIcon name="spark" size={40} />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Passer le chapitre {chapter}</h1>
        <p className="mt-1 text-muted">Tu connais déjà ce chapitre ? Prouve-le et avance directement.</p>
      </div>
      <ul className="space-y-2 rounded-3xl border border-line bg-surface p-4 text-[15px] shadow-card">
        <li>
          <strong>{total} questions</strong> mélangées, sans explication ni indice.
        </li>
        <li>
          Il faut <strong>{passMark(total)} bonnes réponses sur {total}</strong> (80 %).
        </li>
        {others.length > 0 && (
          <li>
            Le test couvre aussi {others.length > 1 ? 'les chapitres' : 'le chapitre'} {others.join(', ')}, pas encore {others.length > 1 ? 'faits' : 'fait'}.
          </li>
        )}
        <li>
          Réussi : {plural(lessons, 'leçon')} {lessons > 1 ? 'validées' : 'validée'} d’un coup (sans XP de leçon).
        </li>
        <li>Les cartes du chapitre restent dans tes révisions.</li>
      </ul>
      {wait ? (
        <p className="rounded-2xl bg-warn-soft px-4 py-3 text-center text-sm text-warn" role="status">
          Test raté récemment : tu pourras le retenter à {hhmm(wait)}.
        </p>
      ) : null}
      <div className="space-y-2">
        <BigButton onClick={onStart} disabled={!!wait} autoFocus={!wait}>
          Commencer le test {!wait && <Kbd>Entrée</Kbd>}
        </BigButton>
        <button type="button" onClick={onCancel} className="min-h-12 w-full rounded-2xl font-semibold text-muted hover:bg-surface-2">
          Plus tard
        </button>
      </div>
    </div>
  )
}

function EndPanel({
  icon,
  title,
  lines,
  primary,
  secondary,
  confetti = false,
}: {
  icon: 'crown' | 'spark'
  title: string
  lines: string[]
  primary: { label: string; onClick: () => void }
  secondary?: { label: string; onClick: () => void }
  confetti?: boolean
}) {
  useEnter(primary.onClick)
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-8 text-center" role="status" aria-live="polite">
      {confetti && <Confetti />}
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className={`grid size-24 place-items-center rounded-full shadow-card ${confetti ? 'bg-accent text-accent-fg' : 'bg-accent-soft text-accent'}`}
      >
        <LIcon name={icon} size={48} filled={icon === 'crown'} />
      </motion.div>
      <div className="max-w-sm space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {lines.map((l) => (
          <p key={l} className="text-muted first:font-semibold first:text-fg">
            {l}
          </p>
        ))}
      </div>
      <div className="w-full max-w-sm space-y-2">
        <BigButton onClick={primary.onClick} autoFocus>
          {primary.label} <Kbd>Entrée</Kbd>
        </BigButton>
        {secondary && (
          <button type="button" onClick={secondary.onClick} className="min-h-12 w-full rounded-2xl font-semibold text-accent hover:bg-surface-2">
            {secondary.label}
          </button>
        )}
      </div>
    </div>
  )
}
