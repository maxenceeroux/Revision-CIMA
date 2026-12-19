import { useState } from 'react'
import { motion } from 'motion/react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { CARD_BY_ID } from '../content/load'
import { ALL_SECTIONS, type Card, type QuestionLang } from '../content/types'
import { sectionLabel } from '../lib/subjects'
import { checkAnswer, type Response } from '../lib/scoring'
import { PASS_SCALED, TARGET_RATIO, estimateScaled } from '../lib/exam'
import { loadExamDetail, useData, useSettings } from '../state/store'
import { AnswerInput, Explanation, LangToggle, QuestionText } from '../components/Answer'
import { Chip, PageHeader, Panel, ProgressBar, toneFor } from '../components/ui'
import { Icon } from '../components/Icon'
import { topicLabel } from '../lib/topics'
import { Mascot } from '../components/mascot'
import { castFor } from '../lib/mascotDirector'
import { Confetti } from '../components/fx/Confetti'
import { CountUp } from '../components/fx/CountUp'
import { SPRING } from '../components/fx/springs'

export default function ExamResult() {
  const { coach } = useSettings()
  const { id = '' } = useParams()
  const data = useData()
  const exam = data.exams.find((e) => e.id === id)
  const detail = loadExamDetail(id)
  const [filter, setFilter] = useState<'all' | 'wrong' | 'flagged'>('wrong')
  // Célébration seulement à l'arrivée juste après la soumission (pas en relisant l'historique)
  const [fresh] = useState(() => !!exam && Date.now() - new Date(exam.created_at).getTime() < 60_000)
  const [skip, setSkip] = useState(false)
  if (!exam) return <Navigate to="/examen" replace />

  const pct = exam.total ? exam.correct / exam.total : 0
  const scaled = estimateScaled(exam.correct, exam.total)
  const pass = scaled >= PASS_SCALED

  const items =
    detail?.card_ids
      .map((cid, k) => ({ card: CARD_BY_ID.get(cid), k }))
      .filter((x): x is { card: Card; k: number } => !!x.card)
      .map(({ card, k }) => ({ card, k, response: detail.responses[k], flag: detail.flags[k], ok: checkAnswer(card, detail.responses[k]) })) ?? []
  const translated = detail?.translated?.filter(Boolean).length ?? 0
  const shown = items.filter((x) => (filter === 'all' ? true : filter === 'wrong' ? !x.ok : x.flag))

  return (
    <div className="space-y-5">
      <PageHeader back="/examen" title="Résultat" subtitle={`${exam.subject} · ${new Date(exam.created_at).toLocaleString('fr-FR')}`} />
      {fresh && pass && !skip && <Confetti onEnd={() => setSkip(true)} />}
      <Panel className="text-center">
        <div onPointerDown={() => setSkip(true)}>
          <motion.div
            className="mx-auto w-fit"
            initial={fresh ? { scale: 0.3, y: 30, opacity: 0 } : false}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={SPRING.pop}
          >
            {/* Réussite : les deux chats font la fête. Échec : Igloo (ou le seul coach) réfléchit, sans moquerie. */}
            <div className="flex items-end justify-center">
              {(pass ? castFor(coach) : [coach === 'plume' ? ('plume' as const) : ('igloo' as const)]).map((who, i) => (
                <Mascot key={who} who={who} pose={pass ? 'party' : 'think'} size={fresh ? 104 : 72} className={i ? '-ml-4' : ''} />
              ))}
            </div>
          </motion.div>
          {fresh && (
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING.bouncy, delay: 0.2 }}
              className={`mb-1 text-base font-extrabold ${pass ? 'text-warn' : 'text-muted'}`}
            >
              {pass ? 'Seuil atteint, bravo !' : 'Chaque examen blanc te rapproche du seuil.'}
            </motion.p>
          )}
        </div>
        <p className={`text-5xl font-black tabular-nums ${pass ? 'text-ok' : 'text-bad'}`}>
          <CountUp value={Math.round(pct * 100)} format={(n) => `${Math.round(n)}%`} duration={1.1} delay={0.25} skip={!fresh || skip} />
        </p>
        <p className="mt-1 font-semibold">
          {exam.correct}/{exam.total} bonnes réponses · {Math.round(exam.duration_s / 60)} min
        </p>
        <p className="mt-3 inline-block rounded-2xl bg-surface-2 px-4 py-1.5 text-sm text-balance">
          Estimation ≈ <strong className="tabular-nums">{scaled}/150</strong> (seuil {PASS_SCALED}) · {pass ? 'réussite probable' : 'en dessous du seuil'}
        </p>
        {translated > 0 && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-2xl bg-warn-soft px-3 py-1.5 text-sm text-warn">
            🇫🇷 {translated} question{translated > 1 ? 's' : ''} lue{translated > 1 ? 's' : ''} en français · le jour J, tout sera en anglais
          </p>
        )}
        <p className="mt-2 text-xs text-muted">
          Estimation non officielle : CIMA met le score à l'échelle sans publier la conversion. Vise au moins {Math.round(TARGET_RATIO * 100)}&nbsp;% en examen blanc.
        </p>
      </Panel>

      <Panel>
        <h2 className="mb-4 font-semibold">Score par section</h2>
        <ul className="space-y-4">
          {ALL_SECTIONS.filter((s) => exam.by_section[s]).map((s) => {
            const sc = exam.by_section[s]
            const r = sc.total ? sc.correct / sc.total : 0
            return (
              <li key={s}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                  <span>
                    <strong>{s}</strong> <span className="text-muted">{sectionLabel(exam.subject, s)}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {sc.correct}/{sc.total} · {r >= TARGET_RATIO ? 'maîtrisé' : 'non maîtrisé'}
                  </span>
                </div>
                <ProgressBar value={r} label={`Section ${s}`} tone={toneFor(r)} />
              </li>
            )
          })}
        </ul>
      </Panel>

      {detail ? (
        <section aria-labelledby="corr">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 id="corr" className="mr-auto font-semibold">
              Correction détaillée
            </h2>
            <Chip active={filter === 'wrong'} onClick={() => setFilter('wrong')}>
              Erreurs ({items.filter((x) => !x.ok).length})
            </Chip>
            <Chip active={filter === 'flagged'} onClick={() => setFilter('flagged')}>
              Marquées
            </Chip>
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
              Toutes
            </Chip>
          </div>
          <ul className="space-y-3">
            {shown.map(({ card, k, response, ok, flag }) => (
              <CorrectionItem
                key={card.id}
                card={card}
                k={k}
                response={response}
                ok={ok}
                flag={flag}
                wasTranslated={!!detail.translated?.[k]}
              />
            ))}
            {shown.length === 0 && <p className="text-muted">Rien à afficher pour ce filtre.</p>}
          </ul>
        </section>
      ) : (
        <p className="text-sm text-muted">Le détail des réponses est conservé seulement sur l'appareil où l'examen a été passé.</p>
      )}
      <Link to="/examen" className="block py-3 text-center font-semibold text-accent">
        Retour aux examens
      </Link>
    </div>
  )
}

function CorrectionItem({
  card,
  k,
  response,
  ok,
  flag,
  wasTranslated,
}: {
  card: Card
  k: number
  response: Response | null
  ok: boolean
  flag: boolean
  wasTranslated: boolean
}) {
  const { questionLang } = useSettings()
  const [lang, setLang] = useState<QuestionLang>(questionLang)
  return (
    <li className="rounded-3xl border border-line bg-surface p-5 shadow-card">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className={`flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold ${ok ? 'text-ok' : 'text-bad'}`}>
          <Icon name={ok ? 'check' : 'close'} size={18} className="shrink-0" /> Question {k + 1} · Section {card.section} · {topicLabel(card.topic, lang)}
          {flag && <Icon name="flag" size={16} className="shrink-0 text-warn" />}
          {wasTranslated && <span className="font-medium text-muted">· lue en FR</span>}
        </p>
        <LangToggle card={card} lang={lang} onChange={setLang} />
      </div>
      <div className="space-y-4">
        <QuestionText card={card} lang={lang} />
        <AnswerInput card={card} response={response} reveal idPrefix={`res-${k}`} lang={lang} />
        <Explanation card={card} lang={lang} />
      </div>
    </li>
  )
}
