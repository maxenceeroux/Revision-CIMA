import { supabase } from './supabase'

/** Drapeau lu par la page d'accueil pour confirmer la suppression après la déconnexion. */
export const ACCOUNT_DELETED_KEY = 'cima:v1:account-deleted'

/** Mot à taper pour confirmer la suppression du compte. */
export const DELETE_CONFIRM_WORD = 'SUPPRIMER'

export function isDeleteConfirmed(input: string): boolean {
  return input.trim().toUpperCase() === DELETE_CONFIRM_WORD
}

/**
 * Supprime définitivement le compte connecté : photo de profil (Storage API, avatars/<uid>/*)
 * puis RPC `delete_my_account` (auth.users + toutes les tables liées en cascade).
 * Renvoie un message d'erreur en français, ou null si succès.
 */
export async function deleteMyAccount(uid: string): Promise<string | null> {
  if (!supabase) return 'Comptes indisponibles sur cette version.'
  try {
    const bucket = supabase.storage.from('avatars')
    const { data: files } = await bucket.list(uid)
    const paths = (files ?? []).map((f) => `${uid}/${f.name}`)
    // noms connus en plus : le listage peut être vide si la politique de lecture change
    for (const p of [`${uid}/avatar.webp`, `${uid}/avatar.jpg`]) if (!paths.includes(p)) paths.push(p)
    await bucket.remove(paths)
  } catch {
    /* photo absente ou réseau : la suppression du compte reste prioritaire */
  }
  try {
    const { error } = await supabase.rpc('delete_my_account')
    if (!error) return null
    const m = error.message.toLowerCase()
    if (m.includes('fetch') || m.includes('network')) return 'Pas de connexion : réessaie une fois en ligne.'
    if (m.includes('jwt') || m.includes('not authenticated')) return 'Session expirée : reconnecte-toi puis réessaie.'
    return 'La suppression a échoué. Réessaie dans un instant.'
  } catch {
    return 'Pas de connexion : réessaie une fois en ligne.'
  }
}

/** Désabonne ce navigateur des rappels (la ligne serveur part avec le compte). */
export async function unsubscribePush(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator)) return
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    await sub?.unsubscribe()
  } catch {
    /* ignore */
  }
}

type SignOutAuth = { signOut(opts?: { scope?: 'global' | 'local' | 'others' }): Promise<{ error: unknown }> }

/**
 * Déconnexion : révocation globale si le réseau répond ; sinon (hors ligne, serveur injoignable)
 * déconnexion locale (session de l'appareil effacée) et nettoyage local quand même.
 * Sans ce repli, supabase-js garde la session en cas d'erreur réseau : l'élève resterait connecté.
 */
export async function signOutWithFallback(auth: SignOutAuth, cleanupLocal: () => void): Promise<void> {
  let failed: boolean
  try {
    failed = !!(await auth.signOut()).error
  } catch {
    failed = true
  }
  if (!failed) return
  try {
    await auth.signOut({ scope: 'local' })
  } catch {
    /* stockage indisponible : le nettoyage ci-dessous suffit à quitter le compte dans l'app */
  }
  cleanupLocal()
}
