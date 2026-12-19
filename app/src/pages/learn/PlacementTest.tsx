import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { QuestionLang } from '../../content/types'
import { recordLessonAnswer, useSettings } from '../../state/store'
import { Icon } from '../../components/Icon'
import { LessonBar } from '../../components/fx/LessonBar'
import { SPRING } from '../../components/fx/springs'
import { CHARACTER_INFO, Mascot, type Character } from '../../components/mascot'
import { placementHost } from '../../lib/mascotDirector'
import { line as mascotLine, type MascotLine } from '../../lib/mascotLines'
import { QuestionStep } from '../../components/lesson/QuestionStep'
import { Confetti } from '../../components/lesson/EndScreen'
import { BigButton, Kbd, LIcon, LangSwitch, useEnter } from '../../components/lesson/kit'
import { Blocked, Overlay } from '../../components/lesson/Screens'
import { haptic } from '../../lib/haptics'
import { chaptersFor, lessonPath, nextLesson } from '../../lib/lessons'
import { getLessonProgress, readPlacementFails, recordPlacementFailure, setLastSubject, testOutLessons } from '../../lib/lessonProgress'
import {
  PLACEMENT_COOLDOWN_MS,
  abandonIsFailure,
  cannotPass,
  isPassed,
  mistakesLeft,
  passMark,
  pickPlacementQuestions,
  placementPath,
  placementRetryAt,
  placementScope,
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
  const { questionLang, coach } = useSettings()
  // Animateur du test : même alternance déterministe que les leçons (présentation seulement)
  const host = placementHost(`${subject}-${chapter}`, coach)
  const [lang, setLang] = useState<QuestionLang>(questionLang)
  // Portée figée à l'ouverture : la réussite modifie la progression, l'écran final doit rester stable.
  const [scope] = useState<PlacementScope | null>(() => placementScope(subject, chapter, getLessonProgress().lessons))
  const [phase, setPhase] = useState<Phase>('intro')
  // Tirage fait dès l'intro : elle annonce le vrai nombre de questions (et aucun bouton si le stock est vide)
  const [planned] = useState<PlacementQuestion[]>(() => (scope ? pickPlacementQuestions(scope) : []))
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

  // Test en cours avec au moins une réponse : quitter de n'importe quelle façon compte comme un échec
  // (bouton, Échap, retour, navigation = démontage, fermeture d'onglet = pagehide)
  const abandon = useRef(false)
  abandon.current = abandonIsFailure(phase, correct + wrong)
  useEffect(() => {
    const leave = () => {
      if (!abandon.current) return
      abandon.current = false
      recordPlacementFailure(subject, chapter)
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      leave()
    }
  }, [subject, chapter])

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

  const total = questions.length || planned.length
  const wait = placementRetryAt(readPlacementFails(), subject, chapter)
  const others = scope.chapters.filter((c) => c !== chapter)

  function quit() {
    // Abandon après au moins une réponse = échec (enregistré au démontage, cf. `abandon`).
    navigate(subjectPath)
  }
  quitRef.current = quit

  function start() {
    if (!planned.length || placementRetryAt(readPlacementFails(), subject, chapter)) return
    setQuestions(planned)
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
      abandon.current = false
      recordPlacementFailure(subject, chapter)
      setPhase('failed')
    } else if (last) {
      abandon.current = false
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
          say={mascotLine(host, 'placementPass')}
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
          say={mascotLine(host, 'placementFail')}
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
          host={host}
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
            <LessonBar value={i / questions.length} label={`Test de passage : question ${i + 1} sur ${questions.length}`} tone="accent" />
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
          initial={{ opacity: 0, x: 48 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -48, transition: { duration: 0.14, ease: 'easeIn' } }}
          transition={SPRING.bouncy}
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
  host,
}: {
  host: Character
  chapter: number
  others: number[]
  lessons: number
  total: number
  wait: number | null
  onStart: () => void
  onCancel: () => void
}) {
  const empty = total === 0
  useEnter(onStart, !wait && !empty)
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-8">
      <div className="text-center">
        <motion.span
          className="mx-auto block w-fit"
          initial={{ scale: 0.4, y: 30, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={SPRING.pop}
        >
          <Mascot who={host} pose={mascotLine(host, 'placementIntro').pose} size={104} />
        </motion.span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Passer le chapitre {chapter}</h1>
        <Said line={mascotLine(host, 'placementIntro')} className="mt-1" />
        <p className="mt-1 text-muted">Réussis le test et avance directement.</p>
      </div>
      {!empty && (
      <motion.ul
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SPRING.bouncy, delay: 0.12 }}
        className="space-y-2 rounded-3xl border border-line bg-surface p-4 text-[15px] shadow-card"
      >
        <li>
          <strong>{plural(total, 'question')}</strong> mélangées, sans explication ni indice.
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
      </motion.ul>
      )}
      {empty ? (
        <p className="rounded-2xl bg-warn-soft px-4 py-3 text-center text-sm text-warn" role="status">
          Pas encore de questions pour tester ce chapitre : fais les leçons du parcours.
        </p>
      ) : wait ? (
        <p className="rounded-2xl bg-warn-soft px-4 py-3 text-center text-sm text-warn" role="status">
          Test raté récemment : tu pourras le retenter à {hhmm(wait)}.
        </p>
      ) : null}
      <div className="space-y-2">
        {!empty && (
          <BigButton onClick={onStart} disabled={!!wait} autoFocus={!wait}>
            Commencer le test {!wait && <Kbd>Entrée</Kbd>}
          </BigButton>
        )}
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
  say,
}: {
  icon: 'crown' | 'spark'
  title: string
  lines: string[]
  primary: { label: string; onClick: () => void }
  secondary?: { label: string; onClick: () => void }
  confetti?: boolean
  /** Réplique de l'animateur du test. */
  say: MascotLine
}) {
  useEnter(primary.onClick)
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-8 text-center" role="status" aria-live="polite">
      {confetti && <Confetti />}
      <motion.div
        className="relative"
        initial={{ scale: 0.3, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={SPRING.pop}
      >
        <Mascot who={say.who} pose={confetti ? 'party' : say.pose} size={128} />
        {confetti && (
          <motion.span
            className="absolute -right-2 -top-1 grid size-11 place-items-center rounded-full bg-amber-400 text-white shadow-card"
            initial={{ scale: 0, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ ...SPRING.pop, delay: 0.35 }}
          >
            <LIcon name={icon} size={24} filled={icon === 'crown'} />
          </motion.span>
        )}
      </motion.div>
      <div className="max-w-sm space-y-2">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING.bouncy, delay: 0.15 }}
          className={`text-3xl font-extrabold tracking-tight ${confetti ? 'text-warn' : ''}`}
        >
          {title}
        </motion.h1>
        <Said line={say} />
        {lines.map((l, k) => (
          <motion.p
            key={l}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING.bouncy, delay: 0.3 + k * 0.12 }}
            className="text-muted first-of-type:font-semibold first-of-type:text-fg"
          >
            {l}
          </motion.p>
        ))}
      </div>
      <div className="w-full max-w-sm space-y-2">
        <BigButton onClick={primary.onClick} autoFocus>
          {primary.label} <Kbd>Entrée</Kbd>
        </BigButton>
        {secondary && (
          <button type="button" onClick={secondary.onClick} className="min-h-12 w-full rounded-2xl font-bold uppercase tracking-wide text-accent hover:bg-surface-2">
            {secondary.label}
          </button>
        )}
      </div>
    </div>
  )
}

/** Une réplique en ligne, précédée du nom de la mascotte (couleur propre). */
function Said({ line, className = '' }: { line: MascotLine; className?: string }) {
  return (
    <p className={`font-semibold text-fg ${className}`} data-speaker={line.who}>
      <span className={`font-black ${line.who === 'plume' ? 'text-violet' : 'text-accent'}`}>{CHARACTER_INFO[line.who].name} :</span> {line.text}
    </p>
  )
}
