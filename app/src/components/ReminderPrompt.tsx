import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import {
  DEFAULT_REMINDER_HOUR,
  IOS_INSTALL_STEPS,
  detectPushSupport,
  enableReminders,
  loadReminderPrefs,
  sendServerTest,
  vapidPublicKey,
} from '../lib/push'
import { Button } from './ui'

const dismissKey = (userId: string) => `cima:v1:reminder-prompt-dismissed:${userId}`

function readDismissed(userId: string): boolean {
  try {
    const v = localStorage.getItem(dismissKey(userId))
    // « Plus tard » masque la carte 7 jours
    return v !== null && Date.now() - Number(v) < 7 * 86400e3
  } catch {
    return false
  }
}

/**
 * Carte d'accueil « Active tes rappels » : visible tant que ce téléphone n'est
 * pas abonné. Le bouton appelle enableReminders directement dans le clic
 * (obligatoire sur iOS), puis envoie une vraie notification de test par le serveur.
 */
export function ReminderPrompt() {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const key = vapidPublicKey()
  const [support] = useState(() => detectPushSupport())
  const [needed, setNeeded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [showSteps, setShowSteps] = useState(false)

  useEffect(() => {
    if (!supabase || !userId || !key) return
    if (support.status !== 'supported' && support.status !== 'ios-needs-install') return
    if (readDismissed(userId)) return
    let alive = true
    const granted = typeof Notification !== 'undefined' && Notification.permission === 'granted'
    loadReminderPrefs(supabase, userId)
      .then((p) => alive && setNeeded(!(p.enabled && granted)))
      .catch(() => {
        /* hors ligne : on ne dérange pas */
      })
    return () => {
      alive = false
    }
  }, [userId, key, support.status])

  if (!supabase || !userId || !key || !needed) return null
  const client = supabase

  const onEnable = async () => {
    setBusy(true)
    setMessage(null)
    const r = await enableReminders({ client, userId }, DEFAULT_REMINDER_HOUR)
    if (!r.ok) {
      setBusy(false)
      setMessage({
        tone: 'bad',
        text:
          r.reason === 'denied'
            ? 'Notifications refusées. Sur iPhone : Réglages › Notifications › Révision CIMA › Autoriser. Sur Android : appui long sur l’icône › Infos › Notifications.'
            : `Activation impossible${r.message ? ` : ${r.message}` : ''}.`,
      })
      return
    }
    const t = await sendServerTest(client)
    setBusy(false)
    setDone(true)
    setMessage(
      t.ok
        ? { tone: 'ok', text: `C’est activé ! Une notification de test arrive. Rappel chaque jour à ${DEFAULT_REMINDER_HOUR} h si tu n’as pas révisé (modifiable dans Réglages).` }
        : { tone: 'ok', text: `Rappels activés à ${DEFAULT_REMINDER_HOUR} h. Le test n’a pas pu partir, réessaie depuis Réglages.` },
    )
  }

  const onLater = () => {
    try {
      localStorage.setItem(dismissKey(userId), String(Date.now()))
    } catch {
      /* ignore */
    }
    setNeeded(false)
  }

  return (
    <section className="rounded-3xl border border-accent/40 bg-accent-soft p-4 shadow-card" aria-labelledby="rappels-titre">
      <div className="flex items-start gap-3">
        <span className="text-2xl" aria-hidden="true">
          🔔
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="rappels-titre" className="font-semibold">
            {done ? 'Rappels activés' : 'Active tes rappels'}
          </h2>
          {support.status === 'supported' && !done && (
            <p className="mt-1 text-sm text-muted">
              Un petit message à {DEFAULT_REMINDER_HOUR} h, seulement les jours où tu n’as pas encore révisé.
            </p>
          )}
          {support.status === 'ios-needs-install' && (
            <>
              <p className="mt-1 text-sm text-muted">
                Sur iPhone, les notifications ne marchent que dans l’app ouverte depuis son icône sur l’écran d’accueil
                (pas dans Safari).
              </p>
              <button type="button" className="mt-2 text-sm font-semibold text-accent underline" onClick={() => setShowSteps((v) => !v)}>
                {showSteps ? 'Masquer' : 'Comment faire ?'}
              </button>
              {showSteps && (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {IOS_INSTALL_STEPS.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              )}
            </>
          )}
          {message && (
            <p className={`mt-2 text-sm ${message.tone === 'ok' ? 'text-ok' : 'text-bad'}`} role="status">
              {message.text}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {support.status === 'supported' && !done && (
              <Button onClick={() => void onEnable()} disabled={busy}>
                {busy ? 'Activation…' : 'Activer les rappels'}
              </Button>
            )}
            {done ? (
              <Link to="/reglages" className="text-sm font-semibold text-accent underline">
                Changer l’heure
              </Link>
            ) : (
              <button type="button" className="min-h-10 px-2 text-sm text-muted underline" onClick={onLater}>
                Plus tard
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default ReminderPrompt
