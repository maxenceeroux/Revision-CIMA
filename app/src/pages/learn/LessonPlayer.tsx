import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { QuestionLang } from '../../content/types'
import { recordLessonAnswer, useSettings } from '../../state/store'
import { Icon } from '../../components/Icon'
import { LessonBar } from '../../components/fx/LessonBar'
import { StreakFlame } from '../../components/fx/StreakFlame'
import { SPRING } from '../../components/fx/springs'
import { MascotSays } from '../../components/mascot'
import { hashString, lessonEndLines, react, reactionLine, startCast, type CastState } from '../../lib/mascotDirector'
import { line as mascotLine } from '../../lib/mascotLines'
import { QuestionStep } from '../../components/lesson/QuestionStep'
import { WorkedStep } from '../../components/lesson/WorkedStep'
import { ConceptStep, RecapStep } from '../../components/lesson/InfoSteps'
import { EndScreen } from '../../components/lesson/EndScreen'
import { LangSwitch, pick } from '../../components/lesson/kit'
import { Blocked, Overlay } from '../../components/lesson/Screens'
import { placementPath } from '../../lib/placement'
import {
  findLesson,
  isUnlocked,
  lessonAfter,
  lessonPath,
  lessonXp,
  starsFor,
  type LessonQuestion,
  type LessonStep,
} from '../../lib/lessons'
import { clearResume, completeLesson, getLessonProgress, saveResume, setLastSubject, useLessonProgress } from '../../lib/lessonProgress'

type Screen = { kind: 'step'; step: LessonStep; key: string } | { kind: 'quiz'; q: LessonQuestion; n: number; total: number; key: string }

function flatten(steps: LessonStep[]): Screen[] {
  const out: Screen[] = []
  steps.forEach((step, i) => {
    if (step.type === 'quiz') step.questions.forEach((q, n) => out.push({ kind: 'quiz', q, n, total: step.questions.length, key: `${i}-${n}` }))
    else out.push({ kind: 'step', step, key: String(i) })
  })
  return out
}

interface Counters {
  correct: number
  wrong: number
  quizCorrect: number
}

/** Remonte le lecteur à chaque leçon (état propre pour « leçon suivante »). */
export default function LessonPlayerRoute() {
  const { lessonId = '' } = useParams()
  return <LessonPlayer key={lessonId} lessonId={lessonId} />
}

function LessonPlayer({ lessonId }: { lessonId: string }) {
  const [params] = useSearchParams()
  const fromSession = params.get('session') === '1'
  const navigate = useNavigate()
  const progress = useLessonProgress()
  const ref = useMemo(() => findLesson(lessonId), [lessonId])
  const screens = useMemo(() => (ref ? flatten(ref.lesson.steps) : []), [ref])
  const { questionLang, coach } = useSettings()
  // Distribution de la leçon : animateur, séries, apparitions de Plume (purement présentationnel)
  const cast = useRef<CastState | null>(null)
  if (!cast.current) cast.current = startCast(lessonId, coach)
  const [lang, setLang] = useState<QuestionLang>(questionLang)
  // Leçon ouverte (aussi depuis la session du jour ou un lien direct) = dernière matière étudiée
  useEffect(() => {
    if (ref) setLastSubject(ref.subject)
  }, [ref])

  // Reprise là où on s'était arrêté
  const resume = useRef(getLessonProgress().resume[lessonId])
  const [i, setI] = useState(() => Math.min(resume.current?.screen ?? 0, Math.max(0, screens.length - 1)))
  const [c, setC] = useState<Counters>(() => ({
    correct: resume.current?.correct ?? 0,
    wrong: resume.current?.wrong ?? 0,
    quizCorrect: resume.current?.quizCorrect ?? 0,
  }))
  // `seconds` figé à la fin : recalculé à chaque rendu, le compteur du temps repartait de 0 (et avançait)
  // à chaque mise à jour du store pendant l'écran de fin
  const [finished, setFinished] = useState<{ stars: number; xp: number; seconds: number } | null>(null)
  // Purement visuel : série de bonnes réponses en cours (flamme + éclat de la barre), durée de la leçon
  const [combo, setCombo] = useState(0)
  const [flash, setFlash] = useState(0)
  const startedAt = useRef(Date.now())
  // Début d'affichage de l'écran courant (temps de réponse des attempts « lesson »)
  const shownAt = useRef(Date.now())
  useEffect(() => {
    shownAt.current = Date.now()
  }, [i])
  // Focus sur le nouvel écran (lecteurs d'écran, clavier) sans faire défiler.
  // Ref callback stable : appelée au montage de chaque écran. Un effet sur [i] focalisait l'écran
  // SORTANT (AnimatePresence mode="wait" garde l'ancien écran pendant sa sortie), puis le focus
  // retombait sur <body> à son démontage. Un champ déjà focalisé (autoFocus) n'est pas volé.
  const firstScreen = useRef(true)
  const stage = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    if (firstScreen.current) {
      firstScreen.current = false
      return
    }
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true })
  }, [])

  // Échap = quitter (avec sauvegarde)
  const quitRef = useRef<() => void>(() => {})
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') quitRef.current()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  if (!ref) {
    return <Blocked title="Leçon introuvable" text="Cette leçon n’existe pas ou plus." />
  }
  if (!isUnlocked(ref.lesson.id, progress.lessons) && !progress.lessons[ref.lesson.id]?.done) {
    return (
      <Blocked
        title="Leçon verrouillée"
        text="Termine d’abord les leçons précédentes du parcours, ou prouve que tu connais déjà ce chapitre."
        subject={ref.subject}
        action={{ to: placementPath(ref.subject, ref.chapter), label: 'Passer ce chapitre par un test' }}
      />
    )
  }

  const lesson = ref.lesson
  const host = cast.current.host
  const seed = hashString(lesson.id)
  const coachFor = (easy: boolean) => (correct: boolean, ms: number) => {
    const r = react(cast.current!, { correct, ms, easy })
    cast.current = r.state
    return reactionLine(r.reaction, seed + r.state.asked)
  }
  const subjectPath = `/apprendre/${ref.subject.toLowerCase()}`
  const quizTotal = screens.filter((s) => s.kind === 'quiz').length

  function quit() {
    if (!finished && (i > 0 || c.correct || c.wrong)) {
      saveResume({ lessonId: lesson.id, screen: i, ...c, saved_at: new Date().toISOString() })
    }
    navigate(fromSession ? '/apprendre/session' : subjectPath)
  }
  quitRef.current = quit

  function advance(delta: Partial<Counters> = {}) {
    const next: Counters = {
      correct: c.correct + (delta.correct ?? 0),
      wrong: c.wrong + (delta.wrong ?? 0),
      quizCorrect: c.quizCorrect + (delta.quizCorrect ?? 0),
    }
    setC(next)
    if (i + 1 < screens.length) {
      setI(i + 1)
      saveResume({ lessonId: lesson.id, screen: i + 1, ...next, saved_at: new Date().toISOString() })
      return
    }
    const stars = starsFor(next.quizCorrect, quizTotal)
    const xp = lessonXp(next.correct, next.wrong)
    completeLesson(lesson.id, {
      done: true,
      stars,
      best: next.quizCorrect,
      total: quizTotal,
      xp,
      completed_at: new Date().toISOString(),
    })
    setFinished({ stars, xp, seconds: Math.round((Date.now() - startedAt.current) / 1000) })
  }

  const answered = (correct: boolean, quiz = false, scored = true) => {
    // Quiz, vérifications et mises en situation : attempt mode 'lesson' (XP, série, classements du compte)
    if (scored)
      recordLessonAnswer({
        card_id: `${lesson.id}-${screens[i].key}`,
        subject: ref.subject,
        chapter: ref.chapter,
        section: ref.chapterData.section,
        correct,
        ms: Date.now() - shownAt.current,
      })
    if (scored) {
      const nextCombo = correct ? combo + 1 : 0
      setCombo(nextCombo)
      if (nextCombo >= 3) setFlash((f) => f + 1)
    }
    advance(scored ? { correct: correct ? 1 : 0, wrong: correct ? 0 : 1, quizCorrect: quiz && correct ? 1 : 0 } : {})
  }

  const nextRef = lessonAfter(lesson.id)
  const restart = () => {
    clearResume(lesson.id)
    setI(0)
    setC({ correct: 0, wrong: 0, quizCorrect: 0 })
  }

  if (finished) {
    return (
      <Overlay>
        <EndScreen
          title={pick(lang, lesson.title, lesson.title_fr)}
          stars={finished.stars}
          xp={finished.xp}
          quizCorrect={c.quizCorrect}
          quizTotal={quizTotal}
          correct={c.correct}
          wrong={c.wrong}
          seconds={finished.seconds}
          continueLabel={fromSession ? 'Suite de ma session' : nextRef ? 'Leçon suivante' : 'Retour au parcours'}
          onContinue={() => navigate(fromSession ? '/apprendre/session' : nextRef ? lessonPath(nextRef) : subjectPath)}
          onBack={() => navigate(subjectPath)}
          lines={lessonEndLines(coach, { perfect: finished.stars === 3, seed, struggled: c.correct + c.wrong > 0 && c.correct / (c.correct + c.wrong) < 0.5 })}
        />
      </Overlay>
    )
  }

  const screen = screens[i]
  const nextIsQuiz = screens[i + 1]?.kind === 'quiz'
  const id = `${lesson.id}-${screen.key}`

  let body
  if (screen.kind === 'quiz') {
    body = (
      <QuestionStep
        q={screen.q}
        id={id}
        kind="quiz"
        lang={lang}
        label={`Quiz final · question ${screen.n + 1}/${screen.total}`}
        streak={combo}
        host={host}
        coach={coachFor(false)}
        onDone={(ok) => answered(ok, true)}
      />
    )
  } else {
    const s = screen.step
    switch (s.type) {
      case 'pretest':
        body = <QuestionStep q={s} id={id} kind="pretest" lang={lang} host={host} onDone={() => answered(false, false, false)} />
        break
      case 'check':
        body = (
          <QuestionStep q={s} id={id} kind="check" lang={lang} label="Vérifie" streak={combo} host={host} coach={coachFor(true)} onDone={(ok) => answered(ok)} />
        )
        break
      case 'case':
        body = (
          <QuestionStep
            q={s}
            id={id}
            kind="case"
            lang={lang}
            label="Mise en situation"
            streak={combo}
            host={host}
            coach={coachFor(false)}
            scenario={{ en: s.scenario_md, fr: s.scenario_fr_md }}
            onDone={(ok) => answered(ok)}
          />
        )
        break
      case 'concept':
        body = <ConceptStep step={s} lang={lang} onDone={() => advance()} />
        break
      case 'recap':
        body = <RecapStep step={s} lang={lang} cta={nextIsQuiz ? 'Au quiz !' : 'Continuer'} onDone={() => advance()} />
        break
      case 'worked':
        body = (
          <WorkedStep
            title={pick(lang, s.title, s.title_fr)}
            context={s.context_md ? pick(lang, s.context_md, s.context_fr_md) : undefined}
            rows={s.rows}
            lang={lang}
            onDone={(ok, ko) => advance({ correct: ok, wrong: ko })}
          />
        )
        break
      default:
        body = null
    }
  }

  return (
    <Overlay>
      <header className="sticky top-0 z-20 -mx-4 bg-bg/95 px-4 pb-3 pt-3 backdrop-blur md:-mx-8 md:px-8">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            type="button"
            onClick={quit}
            aria-label="Quitter la leçon (progression sauvegardée)"
            title="Quitter (Échap) : ta progression est sauvegardée"
            className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <Icon name="close" />
          </button>
          <div className="min-w-0 flex-1">
            <LessonBar value={i / screens.length} label={`Progression de la leçon : écran ${i + 1} sur ${screens.length}`} tone="ok" flash={flash} hot={combo >= 3} />
          </div>
          <AnimatePresence initial={false}>
            {combo >= 3 && (
              <motion.span
                key="combo"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0, transition: { duration: 0.15 } }}
                transition={SPRING.pop}
                className="-ml-1 inline-flex items-center text-sm font-extrabold tabular-nums text-warn"
                aria-label={`${combo} bonnes réponses d’affilée`}
              >
                <StreakFlame size={22} />
                {combo}
              </motion.span>
            )}
          </AnimatePresence>
          <span className="hidden text-xs tabular-nums text-muted sm:inline" aria-hidden="true">
            {i + 1}/{screens.length}
          </span>
          <LangSwitch lang={lang} onChange={setLang} />
        </div>
        {i === 0 && (
          <div className="mx-auto mt-3 max-w-2xl">
            <h1 className="text-lg font-bold leading-tight">{pick(lang, lesson.title, lesson.title_fr)}</h1>
            {lesson.objective_fr && <p className="text-sm text-muted">Objectif : {lesson.objective_fr}</p>}
            {!resume.current && (
              <LessonHello who={host} seed={seed} minutes={lesson.minutes} />
            )}
          </div>
        )}
        {i > 0 && resume.current && i === resume.current.screen && (
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted">
            Reprise là où tu t’étais arrêté.{' '}
            <button type="button" onClick={restart} className="font-semibold text-accent underline-offset-2 hover:underline">
              Recommencer
            </button>
          </p>
        )}
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={id}
          ref={stage}
          tabIndex={-1}
          initial={{ opacity: 0, x: 48 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -48, transition: { duration: 0.14, ease: 'easeIn' } }}
          transition={SPRING.bouncy}
          className="mx-auto flex w-full max-w-2xl flex-1 flex-col outline-none"
        >
          {body}
        </motion.div>
      </AnimatePresence>
    </Overlay>
  )
}

function LessonHello({ who, seed, minutes }: { who: 'igloo' | 'plume'; seed: number; minutes: number }) {
  const l = mascotLine(who, 'lessonStart', seed, { min: minutes })
  return <MascotSays className="mt-3" who={l.who} pose={l.pose} size={56} text={l.text} />
}
