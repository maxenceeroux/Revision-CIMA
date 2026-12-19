import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { QuestionLang } from '../../content/types'
import { AnswerInput, QuestionText } from '../Answer'
import { Markdown } from '../Markdown'
import { Icon } from '../Icon'
import { checkAnswer, type Response } from '../../lib/scoring'
import { questionCard, type LessonQuestion } from '../../lib/lessons'
import { haptic } from '../../lib/haptics'
import { ActionBar, BigButton, Kbd, LIcon, pick, useEnter } from './kit'
import { CHARACTER_INFO, Mascot, type Character } from '../mascot'
import type { MascotLine } from '../../lib/mascotLines'
import { Burst } from '../fx/Burst'
import { StreakFlame } from '../fx/StreakFlame'
import { BOUNCE, BOUNCE_T, SHAKE, SHAKE_T, SPRING } from '../fx/springs'

/** `test` : test de passage, ni explication ni aide en français après la réponse (juste / faux + bonne réponse). */
export type QuestionKind = 'pretest' | 'check' | 'case' | 'quiz' | 'test'

const PRAISE = ['Bravo !', 'Exactement !', 'Bien vu !', 'Parfait !', 'Excellent !']

function filled(r: Response | null): boolean {
  if (!r) return false
  return r.kind === 'numeric' ? r.raw.trim().length > 0 : r.indexes.length > 0
}

/**
 * Question de leçon : réponse, validation, feedback immédiat + explication.
 * Le pretest est présenté comme « Devine ! » : une erreur n'est jamais pénalisée.
 */
export function QuestionStep({
  q,
  id,
  kind,
  lang,
  scenario,
  label,
  streak = 0,
  host = 'igloo',
  coach,
  onDone,
}: {
  q: LessonQuestion
  id: string
  kind: QuestionKind
  lang: QuestionLang
  scenario?: { en: string; fr?: string }
  label?: string
  /** Bonnes réponses d'affilée avant cette question (affichage seulement). */
  streak?: number
  /** Animateur de la leçon (mascotte par défaut). */
  host?: Character
  /** Réaction de la mascotte à la réponse (voir mascotDirector), appelée une fois à la validation. */
  coach?: (correct: boolean, ms: number) => MascotLine | null
  onDone: (correct: boolean) => void
}) {
  const card = useMemo(() => questionCard(q, id), [q, id])
  const [response, setResponse] = useState<Response | null>(null)
  const [result, setResult] = useState<boolean | null>(null)
  const revealed = result !== null
  const praise = useMemo(() => PRAISE[Math.floor(Math.random() * PRAISE.length)], [])
  const reduce = useReducedMotion()
  const shownAt = useRef(0)
  useEffect(() => {
    shownAt.current = Date.now()
  }, [])
  const [said, setSaid] = useState<MascotLine | null>(null)

  function validate() {
    if (revealed || !filled(response)) return
    const ok = checkAnswer(card, response)
    setResult(ok)
    if (coach) setSaid(coach(ok, Date.now() - shownAt.current))
    haptic(ok ? 'success' : kind === 'pretest' ? 'tap' : 'error')
  }
  function next() {
    if (result !== null) onDone(result)
  }
  useEnter(() => (revealed ? next() : validate()))

  // Raccourcis 1-8 pour choisir une option (desktop)
  useEffect(() => {
    if (revealed || q.qtype === 'numeric') return
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      const i = Number(e.key) - 1
      if (!Number.isInteger(i) || i < 0 || i >= (q.options?.length ?? 0)) return
      setResponse((prev) => {
        const cur = prev?.kind === 'choice' ? prev.indexes : []
        if (q.qtype === 'multi') return { kind: 'choice', indexes: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort() }
        return { kind: 'choice', indexes: [i] }
      })
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [revealed, q])

  const fr = lang === 'fr'
  const expl = pick(lang, q.explanation_en, q.explanation_fr)
  const other = fr ? (q.explanation_fr ? q.explanation_en : '') : q.explanation_fr
  const pretest = kind === 'pretest'
  const test = kind === 'test'
  const tone = !revealed ? 'none' : result ? 'ok' : pretest ? 'info' : 'bad'
  const combo = result && !pretest ? streak + 1 : 0
  const numeric = q.qtype === 'numeric'
  // Retour visuel : rebond si juste, tremblement doux si faux
  // (les choix QCM s'animent eux-mêmes dans AnswerInput ; ici seulement la saisie numérique)
  const answerFx = !revealed || reduce || !numeric ? undefined : result ? BOUNCE : pretest ? undefined : SHAKE

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-4">
        {pretest ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-warn-soft px-3 py-1 text-sm font-bold text-warn">
              <LIcon name="bulb" size={16} /> Devine !
            </span>
            <span className="text-sm text-muted">Aucune pénalité : essayer avant d’apprendre aide à retenir.</span>
          </div>
        ) : label ? (
          <p className="text-sm font-semibold uppercase tracking-wide text-accent">{label}</p>
        ) : null}
        {numeric && !revealed && (
          <div className="flex items-center gap-2 text-sm font-semibold text-muted">
            <Mascot who={host} pose="think" size={44} />
            <span>Sors la calculette, on réfléchit ensemble.</span>
          </div>
        )}

        {scenario && (
          <div className="rounded-3xl border border-line bg-surface-2 p-4" lang={fr && scenario.fr ? 'fr' : 'en'}>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Cas pratique</p>
            <Markdown className="text-[15px]">{pick(lang, scenario.en, scenario.fr)}</Markdown>
          </div>
        )}

        <QuestionText card={card} lang={lang} />
        <motion.div animate={answerFx} transition={result ? BOUNCE_T : SHAKE_T}>
          <AnswerInput
            card={card}
            response={response}
            onChange={(r) => {
              setResponse(r)
              if (r.kind === 'choice') haptic('tap')
            }}
            onSubmit={validate}
            reveal={revealed}
            idPrefix={id}
            lang={lang}
          />
        </motion.div>
      </div>

      <ActionBar tone={tone}>
        <AnimatePresence initial={false}>
          {revealed && (
            <motion.div
              key="fb"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING.bouncy, delay: 0.05 }}
              className="mb-3 max-h-[45dvh] space-y-2 overflow-y-auto overscroll-contain [@media(max-height:720px)]:max-h-[22dvh]"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-3">
                {/* petit écran : la réplique nomme déjà la mascotte, on gagne la hauteur du dessin */}
                <span className="shrink-0 [@media(max-height:720px)]:hidden">
                <Mascot
                  who={said?.who ?? host}
                  pose={said?.pose ?? (result ? (combo >= 3 ? 'party' : 'happy') : pretest ? 'think' : 'sad')}
                  size={56}
                />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`flex items-center gap-2 text-xl font-extrabold ${result ? 'text-ok' : pretest ? 'text-accent' : 'text-bad'}`}>
                    <motion.span
                      className="relative grid size-8 shrink-0 place-items-center rounded-full bg-current"
                      initial={reduce ? false : { scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={SPRING.pop}
                    >
                      <span className="text-white dark:text-black">
                        {result ? <Icon name="check" size={20} /> : pretest ? <LIcon name="bulb" size={18} /> : <Icon name="close" size={18} />}
                      </span>
                      {result && <Burst color="bg-ok" radius={34} />}
                    </motion.span>
                    {test ? (result ? 'Bonne réponse' : 'Réponse incorrecte') : result ? praise : pretest ? 'Bien essayé !' : 'Pas tout à fait…'}
                  </p>
                  {combo >= 3 ? (
                    <motion.p
                      initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ ...SPRING.pop, delay: 0.15 }}
                      className="mt-0.5 inline-flex origin-left items-center gap-1 text-sm font-extrabold text-warn"
                    >
                      <StreakFlame size={20} delay={0.15} /> {combo} d’affilée !
                    </motion.p>
                  ) : (
                    !result && !test && !said && <p className="mt-0.5 text-sm font-semibold text-muted">{pretest ? 'Voici la réponse, tu vas l’apprendre.' : 'Pas grave, on retient :'}</p>
                  )}
                  {said && (
                    <p className="mt-0.5 text-sm font-semibold text-fg" data-speaker={said.who}>
                      <span className={`font-black ${said.who === 'plume' ? 'text-violet' : 'text-accent'}`}>{CHARACTER_INFO[said.who].name} :</span> {said.text}
                    </p>
                  )}
                </div>
              </div>
              {!test && expl && <Markdown className="text-[15px]">{expl}</Markdown>}
              {!test && other && (
                <details className="text-sm text-muted">
                  <summary className="cursor-pointer py-3 font-semibold">{fr ? 'Version anglaise (langue de l’examen)' : 'Aide en français'}</summary>
                  <Markdown className="pt-1">{other}</Markdown>
                </details>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {revealed ? (
          <BigButton onClick={next} variant={result ? 'ok' : pretest ? 'primary' : 'bad'}>
            Continuer <Kbd>Entrée</Kbd>
          </BigButton>
        ) : (
          <BigButton onClick={validate} disabled={!filled(response)}>
            Valider <Kbd>Entrée</Kbd>
          </BigButton>
        )}
      </ActionBar>
    </div>
  )
}
