import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { CARDS, CARD_BY_ID } from '../content/load'
import type { Card } from '../content/types'
import { checkAnswer, isAnswered, type Response } from '../lib/scoring'
import { buildSession, deckSubject } from '../lib/session'
import type { Swipe } from '../lib/srs'
import { haptic } from '../lib/haptics'
import { recordSwipe, useData, useSettings } from '../state/store'
import { CardPreview, SwipeCard, type SwipeCardHandle } from '../components/SwipeCard'
import { Button } from '../components/ui'
import { LessonBar } from '../components/fx/LessonBar'
import { StreakFlame } from '../components/fx/StreakFlame'
import { Celebration } from '../components/fx/Celebration'
import { PressButton } from '../components/fx/PressButton'
import { CountUp } from '../components/fx/CountUp'
import { SPRING } from '../components/fx/springs'
import { streak } from '../lib/stats'
import { Icon } from '../components/Icon'
import { useTopicLabel } from '../components/ChapterTitle'

interface Result {
  card: Card
  correct: boolean
  swipe: Swipe
  confidence: number | null
}

export default function DeckPage() {
  const [k, setK] = useState(0)
  // La session est figée au montage : changer de filtres (query string) doit recréer le deck.
  const { search } = useLocation()
  return <Deck key={`${search}#${k}`} onRestart={() => setK((x) => x + 1)} />
}

function Deck({ onRestart }: { onRestart: () => void }) {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const data = useData()
  const settings = useSettings()

  // la session est figée au montage (les états changent pendant la révision)
  const [queue, setQueue] = useState<Card[]>(() =>
    buildSession(CARDS, data.states, {
      subject: deckSubject(params, settings.subject, (id) => CARD_BY_ID.get(id)?.subject),
      chapter: params.get('ch') ? Number(params.get('ch')) : null,
      section: params.get('sec'),
      topic: params.get('topic'),
      ids: params.get('ids')?.split(',').filter(Boolean) ?? null,
      reviewOnly: params.get('review') === '1',
      mix: params.get('mix') === '1',
      size: settings.sessionSize,
    }),
  )
  const [initial] = useState(queue.length)
  const [index, setIndex] = useState(0)
  const [response, setResponse] = useState<Response | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [correct, setCorrect] = useState(false)
  const [confidence, setConfidence] = useState<number | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const [requeued] = useState(() => new Set<string>())
  const shownAt = useRef(Date.now())
  const answerMs = useRef(0)
  const cardRef = useRef<SwipeCardHandle>(null)
  // Purement visuel : série de bonnes réponses (flamme + éclat de la barre)
  const [combo, setCombo] = useState(0)
  const [flash, setFlash] = useState(0)
  // série tenue dans une ref : pas de setState imbriqué dans un updater (doublé en StrictMode)
  const comboRef = useRef(0)
  const onReveal = useCallback((ok: boolean) => {
    const n = ok ? comboRef.current + 1 : 0
    comboRef.current = n
    setCombo(n)
    if (n >= 3) setFlash((f) => f + 1)
  }, [])

  const card = queue[index]
  const done = index >= queue.length

  const submit = useCallback(
    (conf: number | null = null) => {
      if (!card || flipped || !isAnswered(response)) return
      const ok = checkAnswer(card, response)
      answerMs.current = Date.now() - shownAt.current
      setConfidence(conf)
      setCorrect(ok)
      setFlipped(true)
      onReveal(ok)
      haptic(ok ? 'success' : 'error')
    },
    [card, flipped, response, onReveal],
  )

  const onResponse = (r: Response) => {
    setResponse(r)
    haptic('tap')
    // QCM / vrai-faux sans échelle de confiance : un tap suffit
    if (!settings.confidence && r.kind === 'choice' && card && card.type !== 'multi') {
      const ok = checkAnswer(card, r)
      answerMs.current = Date.now() - shownAt.current
      setCorrect(ok)
      setFlipped(true)
      onReveal(ok)
      haptic(ok ? 'success' : 'error')
    }
  }

  const onSwiped = useCallback(
    (swiped: Swipe) => {
      if (!card) return
      // Après une erreur, les deux directions valent « à revoir » (Again) : pas de « je maîtrise ».
      const dir: Swipe = correct ? swiped : 'left'
      haptic('swipe')
      void recordSwipe(card, correct, dir, answerMs.current, confidence)
      setResults((r) => [...r, { card, correct, swipe: dir, confidence }])
      // une carte ratée revient une fois en fin de session
      if ((dir === 'left' || !correct) && !requeued.has(card.id)) {
        requeued.add(card.id)
        setQueue((q) => [...q, card])
      }
      setIndex((i) => i + 1)
      setResponse(null)
      setFlipped(false)
      setConfidence(null)
      shownAt.current = Date.now()
    },
    [card, correct, confidence, requeued],
  )

  // Clavier : 1-5/A-E options (A-E seulement si confiance active), Entrée ou 1-5 (confiance) valider, ← → swipe
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!card || done) return
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
      if (flipped) {
        if (e.key === 'ArrowRight') cardRef.current?.fling(correct ? 'right' : 'left')
        else if (e.key === 'ArrowLeft') cardRef.current?.fling('left')
        else if (!correct && e.key === 'Enter' && !typing) {
          e.preventDefault()
          cardRef.current?.fling('left')
        }
        return
      }
      if (e.key === 'Enter' && !typing && isAnswered(response) && !settings.confidence) {
        e.preventDefault()
        submit(null)
        return
      }
      // Confidence mode: once answered, digits 1-5 validate with that confidence; options use letters A-H only.
      if (settings.confidence && !typing && isAnswered(response) && /^[1-5]$/.test(e.key)) {
        e.preventDefault()
        submit(Number(e.key))
        return
      }
      if (typing || card.type === 'numeric') return
      const k = e.key.toLowerCase()
      const idx = !settings.confidence && /^[1-8]$/.test(k) ? Number(k) - 1 : 'abcdefgh'.indexOf(k)
      if (idx >= 0 && idx < (card.options?.length ?? 0)) {
        const cur = response?.kind === 'choice' ? response.indexes : []
        const next = card.type === 'multi' ? (cur.includes(idx) ? cur.filter((x) => x !== idx) : [...cur, idx].sort()) : [idx]
        onResponse({ kind: 'choice', indexes: next })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const footer = useMemo(() => {
    if (!card) return null
    if (flipped && !correct) {
      return (
        <div>
          <p className="mb-2 text-center text-xs font-medium text-muted" role="note">
            Réponse incorrecte : la carte revient en fin de session et plus tôt dans tes révisions.
          </p>
          <Button variant="bad" onClick={() => cardRef.current?.fling('left')} aria-keyshortcuts="ArrowLeft ArrowRight Enter" className="w-full whitespace-nowrap px-3">
            Compris, à revoir <Icon name="right" />
          </Button>
        </div>
      )
    }
    if (flipped) {
      return (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="bad" onClick={() => cardRef.current?.fling('left')} aria-keyshortcuts="ArrowLeft" className="whitespace-nowrap px-3">
            <Icon name="left" /> À revoir
          </Button>
          <Button variant="ok" onClick={() => cardRef.current?.fling('right')} aria-keyshortcuts="ArrowRight" className="whitespace-nowrap px-3">
            Je maîtrise <Icon name="right" />
          </Button>
        </div>
      )
    }
    const ready = isAnswered(response)
    if (settings.confidence) {
      return (
        <div>
          <p className="mb-2 text-center text-xs font-medium text-muted" id="conf-label">
            {ready ? 'Valide avec ta confiance : 1 = au hasard, 5 = certain' : 'Réponds, puis indique ta confiance'}
          </p>
          <div className="grid grid-cols-5 gap-2" role="group" aria-labelledby="conf-label">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                disabled={!ready}
                onClick={() => submit(n)}
                aria-label={`Valider, confiance ${n} sur 5`}
                className="min-h-12 rounded-2xl border-2 border-line bg-surface text-lg font-bold transition enabled:hover:border-accent enabled:hover:bg-accent-soft enabled:active:scale-95 disabled:opacity-40"
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )
    }
    return (
      <Button className="w-full" disabled={!ready} onClick={() => submit(null)}>
        Valider
      </Button>
    )
  }, [card, flipped, correct, response, settings.confidence, submit])

  // pied de la carte suivante (aperçu figé, état « pas encore répondu »)
  const idleFooter = settings.confidence ? (
    <div>
      <p className="mb-2 text-center text-xs font-medium text-muted">Réponds, puis indique ta confiance</p>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="grid min-h-12 place-items-center rounded-2xl border-2 border-line bg-surface text-lg font-bold opacity-40">
            {n}
          </span>
        ))}
      </div>
    </div>
  ) : (
    <Button className="w-full" disabled tabIndex={-1}>
      Valider
    </Button>
  )

  if (queue.length === 0) {
    return (
      <Centered>
        <span className="grid size-16 place-items-center rounded-3xl bg-accent-soft text-accent">
          <Icon name="check" size={32} />
        </span>
        <h1 className="mt-4 text-2xl font-bold">Rien à réviser ici</h1>
        <p className="mt-2 text-muted">Aucune carte ne correspond à ces filtres pour le moment.</p>
        <Button className="mt-6" onClick={() => nav('/reviser')}>
          Changer les filtres
        </Button>
      </Centered>
    )
  }

  if (done) return <Summary results={results} onAgain={onRestart} />

  return (
    <div className="mx-auto flex h-dvh max-w-xl flex-col px-3 pb-safe pt-safe md:px-4">
      <header className="flex items-center gap-3 py-3">
        <Link to="/" aria-label="Quitter la session" className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface-2">
          <Icon name="close" />
        </Link>
        <div className="flex-1">
          <LessonBar value={Math.min(results.length, initial) / initial} label="Progression de la session" tone="accent" flash={flash} hot={combo >= 3} />
        </div>
        <AnimatePresence initial={false}>
          {combo >= 3 && (
            <motion.span
              key="combo"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0, transition: { duration: 0.15 } }}
              transition={SPRING.pop}
              className="-mx-1 inline-flex items-center text-sm font-extrabold tabular-nums text-warn"
              aria-label={`${combo} bonnes réponses d’affilée`}
            >
              <StreakFlame size={22} />
              {combo}
            </motion.span>
          )}
        </AnimatePresence>
        <span className="min-w-12 text-right text-sm font-medium tabular-nums text-muted" aria-live="polite">
          {Math.min(index + 1, queue.length)}/{queue.length}
        </span>
      </header>

      <div className="relative flex-1">
        {/* pile : 3e carte (silhouette), puis la carte suivante déjà rendue sous celle du dessus */}
        {queue[index + 2] && (
          <div
            aria-hidden
            className="absolute inset-0 rounded-[28px] border border-line bg-surface shadow-card"
            style={{ transform: 'translateY(20px) scale(0.9)', zIndex: -2, opacity: 0.6 }}
          />
        )}
        {queue[index + 1] && <CardPreview key={`${queue[index + 1].id}-${index + 1}`} card={CARD_BY_ID.get(queue[index + 1].id) ?? queue[index + 1]} footer={idleFooter} />}
        <AnimatePresence initial={false}>
          {card && (
            <SwipeCard
              key={`${card.id}-${index}`}
              ref={cardRef}
              card={CARD_BY_ID.get(card.id) ?? card}
              flipped={flipped}
              correct={correct}
              response={response}
              onResponse={onResponse}
              onSubmit={() => (settings.confidence ? undefined : submit(null))}
              onSwiped={onSwiped}
              footer={footer}
            />
          )}
        </AnimatePresence>
      </div>
      <p className="hidden py-3 text-center text-xs text-muted md:block">
        {flipped ? (correct ? '← à revoir · → je maîtrise' : '← → ou Entrée : compris, à revoir') : card?.type === 'numeric' ? 'Saisis ta réponse puis valide' : settings.confidence ? 'Touches A-E pour choisir, puis 1-5 pour valider avec ta confiance' : 'Touches 1-5 ou A-E pour choisir'}
      </p>
      <div className="h-3 md:hidden" />
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center pt-safe pb-safe">{children}</main>
  )
}

function Summary({ results, onAgain }: { results: Result[]; onAgain: () => void }) {
  const tl = useTopicLabel()
  const { attempts } = useData()
  const [days] = useState(() => streak(attempts))
  const firsts = new Map<string, Result>()
  for (const r of results) if (!firsts.has(r.card.id)) firsts.set(r.card.id, r)
  const list = [...firsts.values()]
  const ok = list.filter((r) => r.correct).length
  const mastered = list.filter((r) => r.correct && r.swipe === 'right').length
  const sure = list.filter((r) => !r.correct && (r.confidence ?? 0) >= 4)
  const xp = results.reduce((s, r) => s + (r.correct ? 10 : 2), 0)
  const ratio = ok / Math.max(1, list.length)
  useEffect(() => haptic('success'), [])
  return (
    <Centered>
      <Celebration
        title="Session terminée"
        subtitle={<p className="text-lg font-extrabold text-warn">+{xp} XP</p>}
        pose={ratio >= 0.75 ? 'party' : 'happy'}
        confetti={ratio >= 0.5}
        streakDays={days}
        stats={[]}
        extra={(skip) => (
          <div className="grid w-full grid-cols-3 gap-3">
            <Big label="Justes" value={ok} total={list.length} tone="text-ok" delay={0.45} skip={skip} />
            <Big label="Maîtrisées" value={mastered} tone="text-accent" delay={0.63} skip={skip} />
            <Big label="À revoir" value={list.length - mastered} tone="text-warn" delay={0.81} skip={skip} />
          </div>
        )}
      >
        {sure.length > 0 && (
          <div className="w-full rounded-3xl border border-warn/30 bg-warn-soft p-4 text-left">
            <p className="font-semibold text-warn">Erreurs commises avec certitude</p>
            <p className="mb-2 text-sm text-muted">Les plus utiles à revoir : tu pensais savoir.</p>
            <ul className="space-y-1 text-sm">
              {sure.map((r) => (
                <li key={r.card.id}>
                  Ch. {r.card.chapter} · {tl(r.card.topic)}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid w-full gap-2">
          <PressButton onClick={onAgain}>Nouvelle session</PressButton>
          <Link to="/" className="min-h-12 rounded-2xl px-5 py-3 font-bold uppercase tracking-wide text-accent hover:bg-surface-2">
            Retour à l'accueil
          </Link>
        </div>
      </Celebration>
    </Centered>
  )
}

function Big({ label, value, total, tone, delay, skip }: { label: string; value: number; total?: number; tone: string; delay: number; skip: boolean }) {
  return (
    <motion.div
      initial={skip ? false : { opacity: 0, y: 24, scale: 0.7 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...SPRING.pop, delay: skip ? 0 : delay }}
      className="rounded-3xl border-2 border-b-4 border-line bg-surface p-3"
    >
      <p className={`text-2xl font-extrabold tabular-nums ${tone}`}>
        <CountUp value={value} delay={delay + 0.1} duration={0.7} skip={skip} format={(n) => (total === undefined ? String(Math.round(n)) : `${Math.round(n)}/${total}`)} />
      </p>
      <p className="text-xs font-semibold text-muted">{label}</p>
    </motion.div>
  )
}
