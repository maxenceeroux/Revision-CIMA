import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../state/auth'
import { useData } from '../state/store'
import { streak } from '../lib/stats'
import { countBadges, loadImage, removeAvatar, updateProfile, uploadAvatar, type DailyGoal } from '../lib/profile'
import { Avatar } from '../components/Avatar'
import { Button, CountUp, HUE, IconBadge, PageHeader, Panel, type Hue } from '../components/ui'
import { Icon, type IconName } from '../components/Icon'
import { Dialog } from '../components/Dialog'
import { Field, GoalPicker, UsernameField, useUsernameCheck } from '../components/profile/fields'
import { AvatarCropper } from '../components/profile/AvatarCropper'
import { NewPasswordForm } from './ResetPassword'
import { DELETE_CONFIRM_WORD, isDeleteConfirmed } from '../lib/account'

type Img = (ImageBitmap | HTMLImageElement) & { width: number; height: number }

function Stat({ icon, hue, label, value }: { icon: IconName; hue: Hue; label: string; value: number }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border-2 border-line p-3 text-center">
      <IconBadge hue={hue} size="sm">
        <Icon name={icon} size={20} strokeWidth={2.5} />
      </IconBadge>
      <dd className={`mt-1.5 text-2xl font-black ${HUE[hue].text}`}>
        <CountUp value={value} format={(n) => n.toLocaleString('fr-FR')} />
      </dd>
      <dt className="text-xs text-muted">{label}</dt>
    </div>
  )
}

function QuickStats({ badges }: { badges: number | null }) {
  const { attempts } = useData()
  const s = useMemo(() => {
    const xp = attempts.reduce((n, a) => n + (a.correct ? 10 : 2), 0)
    return { streak: streak(attempts), xp }
  }, [attempts])
  return (
    <dl className={`grid gap-2 ${badges === null ? 'grid-cols-2' : 'grid-cols-3'}`}>
      <Stat icon="flame" hue="warn" label={s.streak > 1 ? 'jours de série' : 'jour de série'} value={s.streak} />
      <Stat icon="bolt" hue="accent" label="XP total" value={s.xp} />
      {badges !== null && <Stat icon="trophy" hue="violet" label={badges > 1 ? 'badges' : 'badge'} value={badges} />}
    </dl>
  )
}

function AvatarEditor() {
  const { session, displayName, firstName, username, avatarUrl, refreshProfile, profile } = useAuth()
  const uid = session!.user.id
  const input = useRef<HTMLInputElement>(null)
  const [image, setImage] = useState<Img | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // permet de rechoisir le même fichier
    if (!file) return
    setError(null)
    try {
      setImage((await loadImage(file)) as Img)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image illisible.')
    }
  }

  async function save(blob: Blob) {
    const url = await uploadAvatar(uid, blob)
    if (profile) await refreshProfile({ ...profile, avatar_url: url })
    else await refreshProfile()
    setImage(null)
  }

  async function remove() {
    setBusy(true)
    setError(null)
    const err = await removeAvatar(uid)
    setBusy(false)
    if (err) setError(err)
    else if (profile) await refreshProfile({ ...profile, avatar_url: null })
  }

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative">
        <Avatar url={avatarUrl} name={displayName} firstName={firstName} username={username} size={104} label={avatarUrl ? `Photo de ${displayName}` : `Initiales de ${displayName}`} className="ring-4 ring-surface shadow-card" />
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="absolute -bottom-1 -right-1 grid size-10 place-items-center rounded-full border-2 border-surface bg-accent text-accent-fg shadow-card"
          aria-label="Changer la photo de profil"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        </button>
      </div>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void pick(e)} />
      <div className="mt-3 flex gap-1">
        <Button variant="ghost" className="min-h-11 px-3 text-sm" onClick={() => input.current?.click()}>
          {avatarUrl ? 'Changer la photo' : 'Ajouter une photo'}
        </Button>
        {avatarUrl && (
          <Button variant="ghost" className="min-h-11 px-3 text-sm text-muted" onClick={() => void remove()} disabled={busy}>
            Retirer
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">
          {error}
        </p>
      )}
      <Dialog open={!!image} onClose={() => setImage(null)} title="Recadrer la photo">
        {image && <AvatarCropper image={image} onCancel={() => setImage(null)} onDone={save} />}
      </Dialog>
    </div>
  )
}

function ProfileForm() {
  const { session, firstName, username, dailyGoal, profile, refreshProfile } = useAuth()
  const uid = session!.user.id
  const [first, setFirst] = useState(firstName)
  const [user, setUser] = useState(username)
  const [goal, setGoal] = useState<DailyGoal>(dailyGoal)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const { status } = useUsernameCheck(user, uid, username || null)

  // le profil arrive après le premier rendu : on pré-remplit une fois chargé
  const loaded = useRef(false)
  useEffect(() => {
    if (loaded.current || !profile) return
    loaded.current = true
    setFirst(firstName)
    setUser(username)
    setGoal(dailyGoal)
  }, [profile, firstName, username, dailyGoal])

  const dirty = first.trim() !== firstName || user !== username || goal !== dailyGoal

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (!first.trim()) return setMsg({ ok: false, text: 'Indique ton prénom.' })
    if (status === 'invalid' || status === 'idle') return setMsg({ ok: false, text: 'Pseudo invalide.' })
    if (status === 'taken') return setMsg({ ok: false, text: 'Ce pseudo est déjà pris.' })
    setBusy(true)
    const err = await updateProfile(uid, { first_name: first.trim(), username: user, daily_goal_min: goal })
    setBusy(false)
    if (err) return setMsg({ ok: false, text: err })
    await refreshProfile()
    setMsg({ ok: true, text: 'Profil enregistré.' })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Prénom" required autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} maxLength={40} />
      <UsernameField value={user} onChange={setUser} selfId={uid} current={username || null} />
      <GoalPicker value={goal} onChange={setGoal} />
      {msg && (
        <p role={msg.ok ? 'status' : 'alert'} className={`rounded-xl px-3 py-2 text-sm ${msg.ok ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
          {msg.text}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy || !dirty || status === 'taken' || status === 'invalid'}>
        {busy ? 'Enregistrement…' : 'Enregistrer'}
      </Button>
    </form>
  )
}

function SecurityPanel() {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  return (
    <Panel>
      <h2 className="text-lg font-black">Sécurité</h2>
      <p className="mt-1 text-sm text-muted">Choisis un nouveau mot de passe (8 caractères minimum). Il remplace l’ancien sur tous tes appareils.</p>
      {done && (
        <p role="status" className="mt-3 rounded-xl bg-ok-soft px-3 py-2 text-sm text-ok">
          Mot de passe modifié.
        </p>
      )}
      {open ? (
        <div className="mt-4">
          <NewPasswordForm
            submitLabel="Changer le mot de passe"
            onDone={() => {
              setOpen(false)
              setDone(true)
            }}
          />
          <Button variant="ghost" className="mt-2 w-full" onClick={() => setOpen(false)}>
            Annuler
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          className="mt-4 w-full"
          aria-expanded={open}
          onClick={() => {
            setDone(false)
            setOpen(true)
          }}
        >
          Changer mon mot de passe
        </Button>
      )}
    </Panel>
  )
}

function DangerZone() {
  const { deleteAccount } = useAuth()
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function close() {
    if (busy) return
    setStep(0)
    setTyped('')
    setError(null)
  }

  async function confirm(e: FormEvent) {
    e.preventDefault()
    if (!isDeleteConfirmed(typed) || busy) return
    setBusy(true)
    setError(null)
    const err = await deleteAccount()
    // succès : l'app repart sur l'accueil, ce composant disparaît
    if (err) {
      setBusy(false)
      setError(err)
    }
  }

  return (
    <section className="rounded-3xl border border-bad/40 bg-surface p-5 shadow-card" aria-labelledby="danger-title">
      <h2 id="danger-title" className="text-lg font-black text-bad">
        Zone danger
      </h2>
      <p className="mt-1 text-sm text-muted">
        Supprime ton compte et toutes tes données : progression, examens, leçons, badges, photo et place au classement. C’est définitif.
      </p>
      <Button variant="bad" className="mt-4 w-full" onClick={() => setStep(1)}>
        Supprimer mon compte
      </Button>
      <Dialog open={step > 0} onClose={close} title="Supprimer mon compte">
        {step === 1 ? (
          <div className="space-y-4">
            <p className="text-sm">
              Ton compte, ta progression, tes examens blancs, tes leçons, tes badges et ta photo seront effacés définitivement. Tu disparaîtras du classement de ta classe.
            </p>
            <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">Cette action est irréversible : rien ne pourra être récupéré.</p>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={close} data-autofocus>
                Annuler
              </Button>
              <Button variant="bad" className="flex-1" onClick={() => setStep(2)}>
                Continuer
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void confirm(e)} className="space-y-4">
            <label className="block text-sm">
              Pour confirmer, tape <strong className="font-mono tracking-wider">{DELETE_CONFIRM_WORD}</strong> :
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                aria-describedby={error ? 'delete-error' : undefined}
                className="mt-2 min-h-12 w-full rounded-2xl border-2 border-line bg-surface px-4 font-mono tracking-wider text-fg"
              />
            </label>
            {error && (
              <p id="delete-error" role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="flex-1" onClick={close} disabled={busy}>
                Annuler
              </Button>
              <Button type="submit" variant="bad" className="flex-1" disabled={busy || !isDeleteConfirmed(typed)}>
                {busy ? 'Suppression…' : 'Supprimer définitivement'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </section>
  )
}

function GuestProfile() {
  const { enabled, signOut } = useAuth()
  return (
    <div className="space-y-5">
      <Panel className="flex flex-col items-center text-center">
        <Avatar name="Invité" size={88} />
        <h2 className="mt-3 text-xl font-bold">Mode invité</h2>
        <p className="mt-1 max-w-xs text-sm text-muted">Ta progression est gardée sur cet appareil uniquement.</p>
        {enabled && (
          <Button className="mt-4 w-full max-w-xs" onClick={() => void signOut()}>
            Créer un compte ou se connecter
          </Button>
        )}
        {enabled && <p className="mt-2 text-xs text-muted">Ta progression invitée sera importée dans ton compte.</p>}
        <Link to="/confidentialite" className="mt-1 inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-2 hover:text-fg">
          Confidentialité et données personnelles
        </Link>
      </Panel>
      <Panel>
        <h2 className="mb-3 text-lg font-black">Mes stats</h2>
        <QuickStats badges={null} />
      </Panel>
    </div>
  )
}

export default function Profile() {
  const { session, displayName, firstName, classCode, signOut } = useAuth()
  const uid = session?.user.id
  const [badges, setBadges] = useState<number | null>(null)

  useEffect(() => {
    if (!uid) return
    let alive = true
    void countBadges(uid).then((n) => alive && setBadges(n))
    return () => {
      alive = false
    }
  }, [uid])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profil"
        back="/"
        right={
          <Link to="/reglages" aria-label="Réglages" className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface-2">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </Link>
        }
      />

      {!session ? (
        <GuestProfile />
      ) : (
        <>
          <Panel>
            <AvatarEditor />
            <div className="mt-3 text-center">
              <p className="text-xl font-bold">{firstName || displayName}</p>
              <p className="text-sm text-muted">@{displayName}</p>
            </div>
            <div className="mt-5">
              <QuickStats badges={badges} />
            </div>
          </Panel>

          <Panel>
            <h2 className="mb-4 text-lg font-black">Mes infos</h2>
            <ProfileForm />
          </Panel>

          <SecurityPanel />

          <Panel>
            <h2 className="text-lg font-black">Compte</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted">Email</dt>
              <dd className="truncate font-medium">{session.user.email}</dd>
              <dt className="text-muted">Code de classe</dt>
              <dd className="font-medium tracking-widest">{classCode || 'Aucun'}</dd>
            </dl>
            <p className="mt-2 text-xs text-muted">Le code de classe ne peut pas être modifié. Pour changer de classe, contacte l’admin de ta classe.</p>
            <Button variant="secondary" className="mt-4 w-full" onClick={() => void signOut()}>
              <Icon name="user" size={18} />
              Déconnexion
            </Button>
            <Link to="/confidentialite" className="mt-1 flex min-h-11 items-center justify-center text-sm text-muted underline underline-offset-2 hover:text-fg">
              Confidentialité et données personnelles
            </Link>
          </Panel>

          <DangerZone />
        </>
      )}
    </div>
  )
}
