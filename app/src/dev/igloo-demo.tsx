/**
 * Dev-only validation board for the Igloo mascot.
 * Served by `npm run dev` at /igloo-demo.html; not part of the production build
 * (vite only bundles index.html).
 */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig, motion } from 'motion/react'
import { Igloo, IglooSays, IGLOO_POSES, type IglooPose } from '../components/igloo'
import '../index.css'

const SOURCE = new URL('../../../brand/igloo/igloo-source.png', import.meta.url).href

const params = new URLSearchParams(location.search)
const only = params.get('only') // 'board' | 'talk' | 'compare'
const onionDefault = params.has('onion')

const LINES: Record<IglooPose, string> = {
  idle: 'Salut ! Prêt à réviser ?',
  happy: 'Bonne réponse, bravo !',
  party: 'Leçon terminée, nouveau record !',
  sad: 'Pas grave, on réessaie ensemble.',
  sleep: 'Ta série va s’endormir…',
  think: 'Hmm, celle-ci est coriace.',
  wave: 'Bienvenue sur Révision CIMA !',
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow)]">
      <h2 className="mb-3 text-sm font-semibold text-muted">{title}</h2>
      {children}
    </section>
  )
}

/** The art box is the source's 1000 px crop at (200,130): place it on the 240 px image. */
const CMP = Number(params.get('cmp') ?? 240)
const K = CMP / 1254
function Aligned() {
  return (
    <div className="absolute" style={{ left: 200 * K, top: 130 * K }}>
      <Igloo pose="idle" size={1000 * K} />
    </div>
  )
}

function Compare() {
  const [onion, setOnion] = useState(onionDefault)
  return (
    <Card title="Source (PNG) vs SVG">
      <div className="flex flex-wrap items-center gap-6">
        <figure className="text-center">
          <img src={SOURCE} alt="Image source d'Igloo" width={CMP} height={CMP} style={{ clipPath: 'inset(0)' }} />
          <figcaption className="text-xs text-muted">source</figcaption>
        </figure>
        <figure className="text-center">
          <div className="relative" style={{ width: CMP, height: CMP }}>
            <Aligned />
          </div>
          <figcaption className="text-xs text-muted">SVG (idle)</figcaption>
        </figure>
        <figure className="text-center">
          <div className="relative" style={{ width: CMP, height: CMP }}>
            <img src={SOURCE} alt="" width={CMP} height={CMP} className="absolute inset-0" />
            <div className="absolute inset-0" style={{ opacity: onion ? 0.55 : 0 }}>
              <Aligned />
            </div>
          </div>
          <figcaption className="text-xs text-muted">
            <label>
              <input type="checkbox" checked={onion} onChange={(e) => setOnion(e.target.checked)} /> calque superposé
            </label>
          </figcaption>
        </figure>
      </div>
    </Card>
  )
}

function Board() {
  return (
    <Card title="Poses">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {IGLOO_POSES.map((p) => (
          <figure key={p} className="flex flex-col items-center gap-2 rounded-xl bg-surface-2 p-3" data-pose-card={p}>
            <div className="grid h-[200px] w-[200px] place-items-center">
              <Igloo pose={p} size={170} />
            </div>
            <figcaption className="font-mono text-sm">{p}</figcaption>
          </figure>
        ))}
        <figure className="flex flex-col items-center gap-2 rounded-xl bg-surface-2 p-3">
          <div className="grid h-[200px] w-[200px] place-items-center">
            <Igloo pose="idle" size={170} talking />
          </div>
          <figcaption className="font-mono text-sm">idle + talking</figcaption>
        </figure>
      </div>
    </Card>
  )
}

function Sizes() {
  return (
    <Card title="Tailles (32 → 240 px)">
      <div className="flex flex-wrap items-end gap-6">
        {[32, 48, 64, 96, 160, 240].map((s) => (
          <figure key={s} className="flex flex-col items-center gap-1">
            <Igloo pose="idle" size={s} />
            <figcaption className="text-xs text-muted">{s}px</figcaption>
          </figure>
        ))}
      </div>
    </Card>
  )
}

function Playground() {
  const [pose, setPose] = useState<IglooPose>('idle')
  const [n, setN] = useState(0)
  return (
    <Card title="Transitions + IglooSays (touchez la bulle pour tout afficher)">
      <div className="mb-4 flex flex-wrap gap-2">
        {IGLOO_POSES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setPose(p)
              setN((x) => x + 1)
            }}
            className={`rounded-full border px-3 py-1 text-sm ${p === pose ? 'border-accent bg-accent text-accent-fg' : 'border-line'}`}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="max-w-md" data-testid="talk">
        <IglooSays key={n} text={LINES[pose]} pose={pose} size={140} />
      </div>
      <div className="mt-6 max-w-md">
        <IglooSays
          key={`r${n}`}
          side="right"
          size={96}
          pose="think"
          text="Une variance défavorable sur les coûts ? Regardons d’abord le prix standard."
        />
      </div>
    </Card>
  )
}

type Scene = { pose: IglooPose; say?: string }

declare global {
  interface Window {
    /** Driven by the Playwright renderer: switch pose, optionally with a line of dialogue. */
    __iglooScene?: (scene: Scene) => void
  }
}

/** Full-bleed stage for HD captures: one big Igloo on a plain light background. */
function Stage() {
  const [scene, setScene] = useState<Scene>({ pose: (params.get('pose') as IglooPose) ?? 'idle' })
  const [n, setN] = useState(0)
  useEffect(() => {
    window.__iglooScene = (s) => {
      setScene(s)
      setN((x) => x + 1)
    }
  }, [])
  const size = Number(params.get('size') ?? 300)
  return (
    <MotionConfig reducedMotion="user">
      <div id="stage" className="grid h-screen w-screen place-items-center" style={{ background: '#F7F4EE' }}>
        {scene.say ? (
          <motion.div
            key="say"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35 }}
            style={{ width: 524, fontSize: 23 }}
          >
            <IglooSays key={n} text={scene.say} pose={scene.pose} size={size * 0.58} />
          </motion.div>
        ) : (
          <div style={{ paddingTop: size * 0.08 }}>
            <Igloo pose={scene.pose} size={size} />
          </div>
        )}
      </div>
    </MotionConfig>
  )
}

function Demo() {
  if (params.has('stage')) return <Stage />
  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4" id="demo">
        <h1 className="text-xl font-bold">Igloo, planche de validation</h1>
        {(!only || only === 'compare') && <Compare />}
        {(!only || only === 'board') && <Board />}
        {!only && <Sizes />}
        {(!only || only === 'talk') && <Playground />}
      </main>
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
)
