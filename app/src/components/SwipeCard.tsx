import { forwardRef, useImperativeHandle, useState } from 'react'
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import type { Card, QuestionLang } from '../content/types'
import type { Response } from '../lib/scoring'
import { AnswerInput, Explanation, LangToggle, QuestionText } from './Answer'
import { useSettings } from '../state/store'
import { Icon } from './Icon'
import { topicLabel } from '../lib/topics'
import type { Swipe } from '../lib/srs'

export interface SwipeCardHandle {
  fling: (dir: Swipe) => void
}

const THRESHOLD = 110
/** Position de la carte suivante sous la carte du dessus. */
export const PREVIEW_SCALE = 0.95
export const PREVIEW_Y = 10
const VELOCITY = 500

/**
 * Carte du dessus : recto = question + saisie, verso = correction.
 * Le swipe n'est actif qu'une fois la carte retournée (rappel actif obligatoire).
 */
export const SwipeCard = forwardRef<
  SwipeCardHandle,
  {
    card: Card
    flipped: boolean
    correct: boolean
    response: Response | null
    onResponse: (r: Response) => void
    onSubmit: () => void
    onSwiped: (dir: Swipe) => void
    footer: React.ReactNode
  }
>(function SwipeCard({ card, flipped, correct, response, onResponse, onSubmit, onSwiped, footer }, ref) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-240, 240], [-14, 14])
  const rightOpacity = useTransform(x, [20, THRESHOLD], [0, 1])
  const leftOpacity = useTransform(x, [-THRESHOLD, -20], [1, 0])
  const [leaving, setLeaving] = useState(false)
  const { questionLang } = useSettings()
  const [lang, setLang] = useState<QuestionLang>(questionLang)

  function fling(dir: Swipe) {
    if (leaving) return
    setLeaving(true)
    const w = typeof window !== 'undefined' ? window.innerWidth : 800
    void animate(x, dir === 'right' ? w + 200 : -w - 200, { type: 'tween', duration: 0.28, ease: 'easeIn' }).then(() =>
      onSwiped(dir),
    )
  }
  useImperativeHandle(ref, () => ({ fling }))

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x > THRESHOLD || info.velocity.x > VELOCITY) fling('right')
    else if (info.offset.x < -THRESHOLD || info.velocity.x < -VELOCITY) fling('left')
    else void animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 })
  }

  return (
    <motion.div
      className="absolute inset-0"
      style={{ x, rotate, touchAction: flipped ? 'pan-y' : 'auto' }}
      drag={flipped && !leaving ? 'x' : false}
      dragDirectionLock
      dragElastic={0.7}
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={onDragEnd}
      // part exactement de la position de l'aperçu (CardPreview) : aucune carte vide entre deux cartes
      initial={{ scale: PREVIEW_SCALE, y: PREVIEW_Y }}
      animate={{ scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      {/* réaction à la correction : petit rebond si juste, secousse douce si faux */}
      <motion.div
        className="relative h-full w-full"
        style={{ perspective: 1400 }}
        initial={false}
        animate={flipped ? (correct ? { scale: [1, 1.035, 0.99, 1], x: 0 } : { x: [0, -10, 9, -6, 4, 0], scale: 1 }) : { scale: 1, x: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut', delay: flipped && correct ? 0.12 : 0 }}
      >
        <motion.div
          className="relative h-full w-full"
          style={{ transformStyle: 'preserve-3d' }}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        >
          {/* Recto */}
          <section
            aria-hidden={flipped}
            inert={flipped}
            className="backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-[28px] border border-line bg-surface shadow-card"
          >
            <CardMeta card={card} lang={lang} onLang={setLang} />
            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-5">
              <QuestionText card={card} lang={lang} />
              <AnswerInput card={card} response={response} onChange={onResponse} onSubmit={onSubmit} idPrefix={card.id} lang={lang} />
            </div>
            <div className="border-t border-line bg-surface px-4 py-3">{!flipped && footer}</div>
          </section>

          {/* Verso */}
          <section
            aria-hidden={!flipped}
            inert={!flipped}
            className="backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-[28px] border border-line bg-surface shadow-card"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <div className={`flex items-center gap-2 px-5 py-3 font-bold ${correct ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`} role="status">
              <motion.span
                className="grid"
                initial={false}
                animate={flipped ? { scale: [0.4, 1.25, 1], rotate: [-30, 8, 0] } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.4, delay: 0.18 }}
              >
                <Icon name={correct ? 'check' : 'close'} />
              </motion.span>
              {correct ? 'Bonne réponse' : 'Pas tout à fait'}
              <span className="ml-auto text-xs font-medium text-muted">{topicLabel(card.topic, lang)}</span>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
              <details className="rounded-2xl bg-surface-2 px-4 py-2">
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-muted">Revoir l'énoncé</summary>
                <QuestionText card={card} small lang={lang} />
              </details>
              <AnswerInput card={card} response={response} reveal idPrefix={`${card.id}-r`} lang={lang} />
              <Explanation card={card} lang={lang} />
            </div>
            <div className="border-t border-line bg-surface px-4 py-3">{flipped && footer}</div>
          </section>
        </motion.div>
      </motion.div>

      {/* Tampons de swipe */}
      <motion.div
        aria-hidden
        style={{ opacity: rightOpacity }}
        className={`pointer-events-none absolute left-5 top-14 -rotate-12 rounded-xl border-4 px-3 py-1 text-xl font-black uppercase ${correct ? 'border-ok text-ok' : 'border-bad text-bad'}`}
      >
        {correct ? 'Maîtrisé' : 'À revoir'}
      </motion.div>
      <motion.div
        aria-hidden
        style={{ opacity: leftOpacity }}
        className="pointer-events-none absolute right-5 top-14 rotate-12 rounded-xl border-4 border-bad px-3 py-1 text-xl font-black uppercase text-bad"
      >
        À revoir
      </motion.div>
    </motion.div>
  )
})

/**
 * Carte suivante, déjà rendue (recto, non interactive) sous la carte du dessus : quand celle-ci part,
 * la suivante est visible tout de suite et la nouvelle carte du dessus démarre au même endroit.
 */
export function CardPreview({ card, footer }: { card: Card; footer: React.ReactNode }) {
  const { questionLang } = useSettings()
  return (
    <div
      aria-hidden
      inert
      className="pointer-events-none absolute inset-0"
      style={{ transform: `translateY(${PREVIEW_Y}px) scale(${PREVIEW_SCALE})`, zIndex: -1 }}
    >
      <section className="flex h-full flex-col overflow-hidden rounded-[28px] border border-line bg-surface shadow-card">
        <CardMeta card={card} lang={questionLang} onLang={() => undefined} />
        <div className="flex-1 space-y-5 overflow-hidden px-5 pb-5">
          <QuestionText card={card} lang={questionLang} />
          <AnswerInput card={card} response={null} idPrefix={`${card.id}-preview`} lang={questionLang} />
        </div>
        <div className="border-t border-line bg-surface px-4 py-3">{footer}</div>
      </section>
    </div>
  )
}

function CardMeta({ card, lang, onLang }: { card: Card; lang: QuestionLang; onLang: (l: QuestionLang) => void }) {
  return (
    <div className="flex items-center gap-2 px-5 pb-3 pt-4 text-xs font-medium text-muted">
      <span className="shrink-0 whitespace-nowrap rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent">
        {card.subject} · Ch. {card.chapter} · {card.section}
      </span>
      <span className="line-clamp-2 min-w-0 leading-tight">{topicLabel(card.topic, lang)}</span>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        <LangToggle card={card} lang={lang} onChange={onLang} />
      </span>
      <span className="shrink-0" aria-label={`Difficulté ${card.difficulty} sur 3`}>
        {'●'.repeat(card.difficulty)}
        <span className="opacity-30">{'●'.repeat(3 - card.difficulty)}</span>
      </span>
    </div>
  )
}
