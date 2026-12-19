/**
 * Dev-only validation board for Plume (and the Igloo + Plume duo).
 * Served by `npm run dev` at /plume-demo.html; not part of the production build
 * (vite only bundles index.html).
 *
 * Modes: default board, `?only=compare|board|sizes|talk|duo`, `?stage` (HD captures,
 * driven by window.__mascotScene), `?duo` stage (both cats side by side).
 */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig, motion } from 'motion/react'
import { Mascot, MascotSays, PLUME_POSES, Plume, type Character, type MascotPose, type PlumePose } from '../components/mascot'
import '../index.css'

const SOURCE = new URL('../../../brand/plume/plume-source.png', import.meta.url).href

const params = new URLSearchParams(location.search)
const only = params.get('only')
const onionDefault = params.has('onion')

const LINES: Record<PlumePose, string> = {
  idle: 'Salut. Moi, c’est Plume.',
  happy: 'Pas mal du tout. Je suis presque impressionnée.',
  party: 'Leçon bouclée ! Même le bilan est équilibré.',
  sad: 'Oh… on la reprend tranquillement, d’accord ?',
  sleep: 'Ta série fait la sieste… comme moi.',
  think: 'Hmm. Coût fixe ou variable ? Réfléchissons.',
  wave: 'Coucou ! Prête à faire parler les chiffres ?',
  smug: 'Cette erreur-là, je l’ai vue venir de loin.',
  eyeroll: 'Débit à droite ? Vraiment ? Allez, on corrige.',
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow)]">
      <h2 className="mb-3 text-sm font-semibold text-muted">{title}</h2>
      {children}
    </section>
  )
}

/** The art box is the source scaled 0.9 at offset (-138,-67). */
const CMP = Number(params.get('cmp') ?? 260)
const K = CMP / 1000
function SourceImg({ className, opacity = 1 }: { className?: string; opacity?: number }) {
  return (
    <div className={`absolute inset-0 overflow-hidden ${className ?? ''}`} style={{ opacity }}>
      <img
        src={SOURCE}
        alt=""
        className="absolute max-w-none"
        style={{ left: -138 * K, top: -67 * K, width: 1254 * 0.9 * K, height: 1254 * 0.9 * K }}
      />
    </div>
  )
}

function Compare() {
  const [onion, setOnion] = useState(onionDefault)
  return (
    <Card title="Source (PNG) vs SVG">
      <div className="flex flex-wrap items-center gap-6" data-section="compare">
        <figure className="text-center">
          <div className="relative bg-white" style={{ width: CMP, height: CMP }}>
            <SourceImg />
          </div>
          <figcaption className="text-xs text-muted">source</figcaption>
        </figure>
        <figure className="text-center">
          <div className="relative bg-white" style={{ width: CMP, height: CMP }}>
            <Plume pose="idle" size={CMP} />
          </div>
          <figcaption className="text-xs text-muted">SVG (idle)</figcaption>
        </figure>
        <figure className="text-center">
          <div className="relative bg-white" style={{ width: CMP, height: CMP }}>
            <SourceImg />
            <div className="absolute inset-0" style={{ opacity: onion ? 0.55 : 0 }}>
              <Plume pose="idle" size={CMP} />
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
    <Card title="Poses (9)">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5" data-section="board">
        {PLUME_POSES.map((p) => (
          <figure key={p} className="flex flex-col items-center gap-2 rounded-xl bg-surface-2 p-3" data-pose-card={p}>
            <div className="grid h-[180px] w-[180px] place-items-center">
              <Plume pose={p} size={160} />
            </div>
            <figcaption className="font-mono text-sm">{p}</figcaption>
          </figure>
        ))}
        <figure className="flex flex-col items-center gap-2 rounded-xl bg-surface-2 p-3">
          <div className="grid h-[180px] w-[180px] place-items-center">
            <Plume pose="idle" size={160} talking />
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
      <div className="flex flex-wrap items-end gap-6" data-section="sizes">
        {[32, 48, 64, 96, 160, 240].map((s) => (
          <figure key={s} className="flex flex-col items-center gap-1">
            <div className="flex items-end gap-1">
              <Mascot who="igloo" pose="idle" size={s} />
              <Plume pose="idle" size={s} />
            </div>
            <figcaption className="text-xs text-muted">{s}px</figcaption>
          </figure>
        ))}
      </div>
    </Card>
  )
}

function Talk() {
  const [pose, setPose] = useState<PlumePose>('smug')
  const [n, setN] = useState(0)
  return (
    <Card title="Bulles (MascotSays)">
      <div className="mb-4 flex flex-wrap gap-2">
        {PLUME_POSES.map((p) => (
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
      <div className="flex max-w-md flex-col gap-4" data-section="talk">
        <MascotSays key={`i${n}`} who="igloo" pose="happy" text="Bonne réponse, bravo ! Tu progresses vite." size={96} />
        <MascotSays key={`p${n}`} who="plume" side="right" pose={pose} text={LINES[pose]} size={96} />
      </div>
    </Card>
  )
}

const DUO: [MascotPose, MascotPose][] = [
  ['idle', 'idle'],
  ['wave', 'wave'],
  ['happy', 'smug'],
  ['party', 'party'],
  ['think', 'eyeroll'],
  ['sleep', 'sleep'],
]

function Duo() {
  return (
    <Card title="Igloo et Plume">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3" data-section="duo">
        {DUO.map(([a, b]) => (
          <figure key={a + b} className="flex flex-col items-center gap-2 rounded-xl bg-surface-2 p-3">
            <div className="flex items-end">
              <Mascot who="igloo" pose={a} size={130} />
              <Mascot who="plume" pose={b} size={130} />
            </div>
            <figcaption className="font-mono text-xs">
              {a} + {b}
            </figcaption>
          </figure>
        ))}
      </div>
    </Card>
  )
}

type Scene = { who?: Character; pose: MascotPose; say?: string; pose2?: MascotPose; duo?: boolean }

declare global {
  interface Window {
    /** Driven by the Playwright renderer: switch pose, optionally with a line of dialogue. */
    __mascotScene?: (scene: Scene) => void
  }
}

/** Full-bleed stage for HD captures. `?duo` shows both cats. */
function Stage() {
  const [scene, setScene] = useState<Scene>({ who: 'plume', pose: (params.get('pose') as MascotPose) ?? 'idle' })
  const [n, setN] = useState(0)
  useEffect(() => {
    window.__mascotScene = (s) => {
      setScene(s)
      setN((x) => x + 1)
    }
  }, [])
  const size = Number(params.get('size') ?? 300)
  const who = scene.who ?? 'plume'
  const duo = scene.duo ?? params.has('duo')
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
            <MascotSays key={n} who={who} text={scene.say} pose={scene.pose} size={size * 0.58} side={who === 'plume' ? 'right' : 'left'} />
          </motion.div>
        ) : duo ? (
          <div className="flex items-end" style={{ paddingTop: size * 0.08 }}>
            <Mascot who="igloo" pose={scene.pose} size={size * 0.66} />
            <Mascot who="plume" pose={scene.pose2 ?? scene.pose} size={size * 0.66} className="-ml-4" />
          </div>
        ) : (
          <div style={{ paddingTop: size * 0.08 }}>
            <Mascot who={who} pose={scene.pose} size={size} />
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
        <h1 className="text-xl font-bold">Plume, planche de validation</h1>
        {(!only || only === 'compare') && <Compare />}
        {(!only || only === 'board') && <Board />}
        {(!only || only === 'sizes') && <Sizes />}
        {(!only || only === 'talk') && <Talk />}
        {(!only || only === 'duo') && <Duo />}
      </main>
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
)
