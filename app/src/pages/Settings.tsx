import { useId } from 'react'
import { Link } from 'react-router-dom'
import { setExamDate, updateSettings, useSettings } from '../state/store'
import { useAuth } from '../state/auth'
import { Button, buttonClass, Chip, PageHeader, Panel } from '../components/ui'
import { ReminderSettings } from '../components/ReminderSettings'
import { Icon } from '../components/Icon'
import { DEFAULT_EXAM_DATE } from '../config'
import { Mascot } from '../components/mascot'
import { castFor, type CoachPref } from '../lib/mascotDirector'

const COACH_CHOICES: [CoachPref, string][] = [
  ['both', 'Les deux'],
  ['igloo', 'Igloo seul'],
  ['plume', 'Plume seule'],
]

export default function Settings() {
  const settings = useSettings()
  const { session } = useAuth()
  const dateId = useId()
  const examDate = settings.examDate ?? DEFAULT_EXAM_DATE
  const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-5">
      <PageHeader title="Réglages" subtitle="Examen, révision et rappels." back="/" />

      <Panel>
        <h2 className="text-lg font-black">Date d’examen</h2>
        <p className="mt-1 text-sm text-muted">
          Sert au compte à rebours et à l’objectif quotidien de l’accueil.
          {session ? ' Enregistrée aussi dans ton profil.' : ' Enregistrée sur cet appareil.'}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor={dateId} className="sr-only">
            Date d’examen
          </label>
          <input
            id={dateId}
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value || null)}
            className="min-h-12 rounded-2xl border-2 border-line bg-surface px-4 font-bold text-fg"
          />
          {settings.examDate && settings.examDate !== DEFAULT_EXAM_DATE && (
            <Button variant="ghost" onClick={() => setExamDate(null)}>
              Date par défaut
            </Button>
          )}
        </div>
        {!settings.examDate && (
          <p className="mt-2 text-xs text-muted">Date par défaut : {fmtDate(DEFAULT_EXAM_DATE)}. Modifie-la si ta session est différente.</p>
        )}
      </Panel>

      <Panel>
        <h2 className="text-lg font-black">Révision</h2>
        <p className="mt-1 text-sm text-muted">
          Indiquer ta confiance (1 à 5) avant de valider repère les erreurs commises avec certitude.
        </p>
        <div className="mt-3">
          <Chip active={settings.confidence} onClick={() => updateSettings({ confidence: !settings.confidence })}>
            Confiance 1-5 {settings.confidence ? 'activée' : 'désactivée'}
          </Chip>
        </div>
      </Panel>

      <Panel>
        <h2 className="text-lg font-black">Langue des questions</h2>
        <p className="mt-1 text-sm text-muted">
          Langue affichée par défaut quand une carte est traduite. Le bouton 🇬🇧 EN / 🇫🇷 FR de chaque question permet de basculer.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Langue des questions">
          <Chip active={settings.questionLang === 'en'} onClick={() => updateSettings({ questionLang: 'en' })}>
            🇬🇧 Anglais
          </Chip>
          <Chip active={settings.questionLang === 'fr'} onClick={() => updateSettings({ questionLang: 'fr' })}>
            🇫🇷 Français
          </Chip>
        </div>
        <p className="mt-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn" role="note">
          À l’examen tout est en anglais : entraîne-toi surtout en anglais.
        </p>
      </Panel>

      <Panel>
        <h2 className="text-lg font-black">Mon coach</h2>
        <p className="mt-1 text-sm text-muted">
          Igloo t’encourage, Plume te taquine (gentiment). Choisis qui t’accompagne pendant tes révisions.
        </p>
        <div className="mt-3 flex items-end gap-1" aria-hidden="true">
          {castFor(settings.coach).map((who) => (
            <Mascot key={who} who={who} pose={who === 'plume' ? 'smug' : 'happy'} size={64} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Mon coach">
          {COACH_CHOICES.map(([value, label]) => (
            <Chip key={value} active={settings.coach === value} onClick={() => updateSettings({ coach: value })}>
              {label}
            </Chip>
          ))}
        </div>
      </Panel>

      <ReminderSettings />

      <Panel>
        <h2 className="text-lg font-black">Compte</h2>
        <p className="mt-1 text-sm text-muted">
          {session ? 'Photo, prénom, pseudo, objectif quotidien et déconnexion sont dans ton profil.' : 'Mode invité : progression gardée sur cet appareil.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            to="/profil"
            className={buttonClass('secondary')}
          >
            <Icon name="user" size={18} />
            Mon profil
          </Link>
          <Link
            to="/bienvenue"
            className={buttonClass('secondary')}
          >
            <Icon name="book" size={18} />
            Revoir la présentation
          </Link>
          <Link
            to="/confidentialite"
            className={buttonClass('secondary')}
          >
            <Icon name="shield" size={18} />
            Confidentialité
          </Link>
        </div>
      </Panel>
    </div>
  )
}
