import { SUBJECT_IDS, SUBJECTS, type SubjectId } from '../lib/subjects'

/**
 * Sélecteur de matière (P2, E2, F2, MCS), contrôlé.
 * Usage typique : const [subject, setSubject] = useSubject(); <SubjectPicker value={subject} onChange={setSubject} />
 * `subjects` restreint la liste (ex. OT_SUBJECTS pour l'examen blanc).
 */
export function SubjectPicker({
  value,
  onChange,
  subjects = SUBJECT_IDS,
}: {
  value: SubjectId
  onChange: (id: SubjectId) => void
  subjects?: SubjectId[]
}) {
  return (
    <div role="radiogroup" aria-label="Matière" className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-0.5 pb-2 [scrollbar-width:none]">
      {subjects.map((id) => {
        const s = SUBJECTS[id]
        const active = id === value
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            title={s.name}
            onClick={() => onChange(id)}
            className={`press-3d flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border-2 px-4 text-sm font-black [--edge-h:3px] ${
              active ? 'border-black/10 text-white [--edge-c:rgb(0_0_0/0.28)]' : 'border-line bg-surface text-fg'
            }`}
            style={active ? { backgroundColor: s.color } : undefined}
          >
            {!active && <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />}
            {id}
          </button>
        )
      })}
    </div>
  )
}
