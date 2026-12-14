/**
 * Heure serveur approximative : décalage entre l'horloge de l'appareil et celle du serveur web,
 * lu dans l'en-tête `Date` d'une requête même origine (les en-têtes Supabase ne l'exposent pas en CORS).
 * Sert à ne jamais envoyer un created_at dans le futur quand l'horloge de l'appareil est en avance
 * (le serveur le refuserait ou le bornerait, cf. migration 20261214000000_security_fixes).
 */

/** Décalage (serveur − appareil, ms) ; 0 tant qu'il est inconnu ou négligeable. */
let offsetMs = 0
/** En dessous, l'écart est du bruit (en-tête Date à la seconde, latence) : ignoré. */
const MIN_SKEW_MS = 5_000

export function serverNow(): number {
  return Date.now() + offsetMs
}

export function clockOffset(): number {
  return offsetMs
}

/** Calcule le décalage à partir d'un en-tête Date reçu entre `sentAt` et `receivedAt` (horloge appareil). */
export function offsetFromDateHeader(dateHeader: string | null, sentAt: number, receivedAt: number): number | null {
  const server = dateHeader ? Date.parse(dateHeader) : NaN
  if (!Number.isFinite(server)) return null
  // l'en-tête est tronqué à la seconde : +500 ms en moyenne
  const o = server + 500 - (sentAt + receivedAt) / 2
  return Math.abs(o) >= MIN_SKEW_MS ? Math.round(o) : 0
}

export function setClockOffset(o: number): void {
  offsetMs = Number.isFinite(o) ? o : 0
}

/** Mesure le décalage (HEAD sur un fichier de l'app, hors cache). Sans effet en cas d'échec. */
export async function syncServerClock(): Promise<void> {
  if (typeof fetch === 'undefined' || typeof location === 'undefined') return
  try {
    const url = `${import.meta.env.BASE_URL}manifest.webmanifest?clock=${Date.now()}`
    const sentAt = Date.now()
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' })
    const o = offsetFromDateHeader(res.headers.get('date'), sentAt, Date.now())
    if (o !== null) setClockOffset(o)
  } catch {
    /* hors ligne : décalage inchangé */
  }
}
