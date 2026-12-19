import { Link } from 'react-router-dom'
import { cardsOf, fichesOf, ficheIn } from '../content/load'
import { useSubject } from '../lib/subjects'
import { SubjectPicker } from '../components/SubjectPicker'
import { useData, useSettings } from '../state/store'
import { PageHeader, ProgressBar, toneFor } from '../components/ui'
import { Icon } from '../components/Icon'
import { Mascot } from '../components/mascot'
import { screenHost } from '../lib/mascotDirector'

export default function Fiches() {
  const data = useData()
  const { questionLang, coach } = useSettings()
  const [subject, setSubject] = useSubject()
  const fiches = fichesOf(subject)
  const cards = cardsOf(subject)
  return (
    <div>
      <PageHeader title="Fiches" subtitle={`L'essentiel de chaque chapitre ${subject}, en deux écrans.`} />
      <div className="mb-4">
        <SubjectPicker value={subject} onChange={setSubject} />
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {fiches.map((f) => {
          const cs = cards.filter((c) => c.chapter === f.chapter)
          const shown = ficheIn(f, questionLang)
          const ratio = cs.length ? cs.filter((c) => data.states[c.id]?.mastered).length / cs.length : 0
          return (
            <li key={f.chapter}>
              <Link
                to={`/fiches/${subject.toLowerCase()}/${f.chapter}`}
                className="card-3d animate-pop flex h-full flex-col rounded-3xl bg-surface p-4"
                style={{ animationDelay: `${Math.min(fiches.indexOf(f), 8) * 30}ms` }}
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-soft text-lg font-black text-violet tabular-nums">{f.chapter}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold leading-snug" lang={shown.lang}>{shown.title}</p>
                    {shown.lang === 'fr' && shown.title !== f.title && (
                      <p className="text-xs text-muted" lang="en">
                        {f.title}
                      </p>
                    )}
                    <p className="text-sm text-muted">
                      Section {f.section || '?'} · {cs.length} carte{cs.length > 1 ? 's' : ''}
                    </p>
                  </div>
                  <Icon name="right" className="mt-2 text-muted" size={18} />
                </div>
                <div className="mt-auto pt-3">
                  <ProgressBar value={ratio} label={`Maîtrise du chapitre ${f.chapter}`} tone={toneFor(ratio)} />
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
      {fiches.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <Mascot who={screenHost(Math.floor(Date.now() / 86400e3) + 1, coach)} pose="think" size={88} />
          <p className="text-muted">Aucune fiche {subject} disponible pour l'instant.</p>
        </div>
      )}
    </div>
  )
}
