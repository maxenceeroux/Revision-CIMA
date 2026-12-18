import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { type PathChapter } from '../../lib/lessons'
import { placementPath } from '../../lib/placement'
import { Link } from 'react-router-dom'
import { LIcon } from './kit'
import { ChapterChest, PathNodeView, useFreshUnlocks } from './PathNode'
import { chapterTitle, chapterTitleFr } from '../../lib/subjects'
import { useSettings } from '../../state/store'

/** Décalage horizontal en zigzag (px), façon Duolingo. */
const OFFSETS = [0, 44, 66, 44, 0, -44, -66, -44]

export function PathMap({ path, resume, autoScroll = true }: { path: PathChapter[]; resume: Record<string, unknown>; autoScroll?: boolean }) {
  const currentRef = useRef<HTMLAnchorElement>(null)
  const reduce = useReducedMotion()
  const { questionLang } = useSettings()
  const fresh = useFreshUnlocks(path.flatMap((pc) => pc.nodes.filter((n) => n.status !== 'locked').map((n) => n.lesson.id)))
  useEffect(() => {
    if (autoScroll) currentRef.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }, [autoScroll, reduce])

  return (
    <ol className="space-y-8" aria-label="Parcours">
      {path.map((pc) => {
        const ch = pc.chapter
        // en FR : traduction exacte du titre officiel, titre anglais officiel dessous
        const officialFr = questionLang === 'fr' ? chapterTitleFr(ch.subject, ch.chapter) : undefined
        const official = chapterTitle(ch.subject, ch.chapter)
        const chTitle =
          officialFr && official
            ? { main: officialFr, sub: official }
            : { main: ch.title_fr || ch.title, sub: ch.title_fr ? ch.title : undefined }
        return (
          <li key={ch.chapter}>
            <div className={`flex items-center gap-3 rounded-3xl p-4 ${pc.crown ? 'bg-accent text-accent-fg' : 'border border-line bg-surface'} shadow-card`}>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-semibold uppercase tracking-wide ${pc.crown ? 'opacity-80' : 'text-muted'}`}>
                  Chapitre {ch.chapter}
                  {ch.section ? ` · section ${ch.section}` : ''} · {pc.done}/{pc.nodes.length}
                </p>
                <h2 className="font-bold leading-snug">{chTitle.main}</h2>
                {chTitle.sub && <p className={`text-sm ${pc.crown ? 'opacity-80' : 'text-muted'}`} lang="en">{chTitle.sub}</p>}
                {!pc.crown && (
                  <Link
                    to={placementPath(ch.subject, ch.chapter)}
                    aria-label={`Passer le chapitre ${ch.chapter} grâce à un test de passage`}
                    className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface-2 px-4 text-sm font-semibold text-accent transition hover:border-accent active:scale-95"
                  >
                    <LIcon name="spark" size={16} /> Passer ce chapitre
                  </Link>
                )}
              </div>
              {pc.crown && (
                <span title={pc.goldCrown ? 'Couronne d’or : tout à 3 étoiles' : 'Chapitre terminé'}>
                  <LIcon name="crown" size={32} filled className={pc.goldCrown ? 'text-amber-300' : 'opacity-90'} />
                  <span className="sr-only">{pc.goldCrown ? 'Couronne d’or' : 'Chapitre terminé'}</span>
                </span>
              )}
            </div>

            <ul className="mt-6 flex flex-col items-center gap-6">
              {pc.nodes.map((n) => (
                <PathNodeView
                  key={n.lesson.id}
                  ref={n.status === 'current' ? currentRef : undefined}
                  node={n}
                  x={OFFSETS[n.index % OFFSETS.length]}
                  started={!!resume[n.lesson.id]}
                  fresh={fresh.has(n.lesson.id)}
                  order={n.index}
                />
              ))}
              <ChapterChest open={pc.crown} gold={pc.goldCrown} />
            </ul>
          </li>
        )
      })}
    </ol>
  )
}
