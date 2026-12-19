import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react'
import { Button } from '../ui'
import { Mascot } from '../mascot'
import { Icon } from '../Icon'
import { CardDemo, ExamFacts, InstallGuide, SpacingDemo } from './illustrations'

interface Slide {
  title: string
  body: ReactNode
  visual: ReactNode
}

/** Les deux coachs, présentés côte à côte. */
function MeetTheCats() {
  return (
    <div className="flex items-end justify-center" aria-hidden="true">
      <Mascot who="igloo" pose="wave" size={150} />
      <Mascot who="plume" pose="smug" size={150} className="-ml-4" />
    </div>
  )
}

const SLIDES: Slide[] = [
  {
    title: 'Igloo et Plume',
    visual: <MeetTheCats />,
    body: (
      <>
        <strong className="text-accent">Igloo</strong> t’encourage, <strong className="text-violet">Plume</strong> te taquine (gentiment, promis).
        Ils t’accompagnent à chaque leçon. Tu peux choisir ton coach dans les réglages.
      </>
    ),
  },
  {
    title: 'Une carte, trois gestes',
    visual: <CardDemo />,
    body: (
      <>
        Réponds à la question, puis valide : la carte se retourne et affiche la correction. Glisse-la ensuite{' '}
        <strong className="text-ok">à droite si c’est maîtrisé</strong>, <strong className="text-bad">à gauche pour la revoir</strong>.
      </>
    ),
  },
  {
    title: 'La répétition espacée',
    visual: <SpacingDemo />,
    body: <>Chaque carte revient juste avant que tu ne l’oublies : plus tu la maîtrises, plus elle s’espace.</>,
  },
  {
    title: 'Les examens CIMA',
    visual: <ExamFacts />,
    body: (
      <ul className="flex flex-col gap-2 text-left">
        <li className="flex gap-2">
          <Icon name="close" size={18} className="mt-0.5 shrink-0 text-bad" />
          <span>
            <strong className="text-fg">Pas de point partiel</strong> : une question à plusieurs réponses est juste en entier ou
            fausse.
          </span>
        </li>
        <li className="flex gap-2">
          <Icon name="check" size={18} className="mt-0.5 shrink-0 text-ok" />
          <span>
            <strong className="text-fg">Réponds à tout</strong> : une mauvaise réponse ne retire rien, une case vide rapporte zéro.
          </span>
        </li>
        <li className="flex gap-2">
          <Icon name="check" size={18} className="mt-0.5 shrink-0 text-ok" />
          <span>
            <strong className="text-fg">E2, P2 et F2</strong> sont des Objective Tests ; le <strong className="text-fg">MCS</strong> est une étude de
            cas rédigée de 3 h.
          </span>
        </li>
      </ul>
    ),
  },
  {
    title: 'Installe l’app',
    visual: <InstallGuide />,
    body: <>Sur l’écran d’accueil, elle s’ouvre en plein écran et fonctionne même hors connexion.</>,
  },
]

const SWIPE_OFFSET = 60
const SWIPE_VELOCITY = 400

export function OnboardingCarousel({ onDone }: { onDone: () => void }) {
  const [[index, dir], setPage] = useState<[number, number]>([0, 0])
  const reduce = useReducedMotion()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const shownIndex = useRef(0)
  const last = index === SLIDES.length - 1
  const slide = SLIDES[index]

  const go = useCallback((next: number) => {
    setPage(([cur]) => {
      const clamped = Math.max(0, Math.min(SLIDES.length - 1, next))
      return clamped === cur ? [cur, 0] : [clamped, clamped > cur ? 1 : -1]
    })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
      else if (e.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index, onDone])

  // Déplace le focus sur le titre à chaque écran (lecteurs d'écran), sauf au premier rendu.
  useEffect(() => {
    // Comparaison à l'écran déjà affiché : robuste au double effet de StrictMode.
    if (shownIndex.current === index) return
    shownIndex.current = index
    headingRef.current?.focus({ preventScroll: true })
  }, [index])

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -SWIPE_OFFSET || info.velocity.x < -SWIPE_VELOCITY) go(index + 1)
    else if (info.offset.x > SWIPE_OFFSET || info.velocity.x > SWIPE_VELOCITY) go(index - 1)
  }

  const shift = reduce ? 0 : 48
  const variants = {
    enter: (d: number) => ({ x: d * shift, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: -d * shift, opacity: 0 }),
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg pt-safe pb-safe text-fg"
      role="region"
      aria-roledescription="carrousel"
      aria-label="Découverte de l’application"
    >
      <div className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-3">
        <span className="flex items-center gap-2 text-sm font-extrabold tabular-nums text-muted">
          <span className="flex items-end" aria-hidden="true">
            <Mascot who="igloo" pose={last ? 'party' : 'idle'} size={34} />
            <Mascot who="plume" pose={last ? 'party' : 'idle'} size={34} className="-ml-2" />
          </span>
          {index + 1} / {SLIDES.length}
        </span>
        {!last && (
          <button type="button" onClick={onDone} className="min-h-11 rounded-2xl px-4 text-sm font-black tracking-wide text-muted uppercase hover:bg-surface-2">
            Passer
          </button>
        )}
      </div>

      <div className="relative mx-auto flex w-full max-w-md flex-1 overflow-hidden">
        {/* Pas de initial={false} : il figerait les illustrations animées du premier écran sur leur dernière image. */}
        <AnimatePresence custom={dir} mode="popLayout">
          <motion.section
            key={index}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0.15 : 0.28, ease: 'easeOut' }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            dragDirectionLock
            onDragEnd={onDragEnd}
            style={{ touchAction: 'pan-y' }}
            role="group"
            aria-roledescription="écran"
            aria-label={`${index + 1} sur ${SLIDES.length}`}
            className="flex w-full flex-col items-center justify-center gap-7 overflow-y-auto px-6 py-4 text-center"
          >
            <div className="flex min-h-48 w-full items-center justify-center">{slide.visual}</div>
            <div className="flex max-w-sm flex-col gap-3">
              <h1 ref={headingRef} tabIndex={-1} className="text-[28px] leading-tight font-black tracking-tight outline-none">
                {slide.title}
              </h1>
              <div className="leading-relaxed text-muted">{slide.body}</div>
            </div>
          </motion.section>
        </AnimatePresence>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-6 pb-6 pt-2">
        <div className="flex">
          {SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => go(i)}
              aria-label={`Écran ${i + 1} : ${s.title}`}
              aria-current={i === index ? 'step' : undefined}
              className="grid h-11 min-w-11 place-items-center"
            >
              <span className={`h-3 rounded-full transition-all duration-300 ${i === index ? 'w-8 bg-accent' : 'w-3 bg-line-strong'}`} />
            </button>
          ))}
        </div>
        <div className="flex w-full gap-3">
          {index > 0 && (
            <Button variant="secondary" onClick={() => go(index - 1)} aria-label="Écran précédent" className="px-4">
              <Icon name="left" />
            </Button>
          )}
          <Button className="flex-1" onClick={last ? onDone : () => go(index + 1)}>
            {last ? 'C’est parti' : 'Suivant'}
            {!last && <Icon name="right" size={18} />}
          </Button>
        </div>
      </div>
    </div>
  )
}
