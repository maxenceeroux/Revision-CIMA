import { expect, test as base, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test'

/* ─── Comptes de test ─────────────────────────────────────────────────────── */

export const CLASS_CODE = process.env.E2E_CLASS_CODE ?? ''
export const PASSWORD = 'E2e-Test-Pass-2026!'

/** Horodatage du run, distinct par projet (les comptes d'un projet sont supprimés par son afterAll). */
export function runStamp(info: TestInfo): string {
  const tag = info.project.name === 'mobile' ? 'm' : 'd'
  return `${Date.now().toString(36)}${tag}`
}

export interface Account {
  email: string
  username: string
  firstName: string
  password: string
}

export function makeAccount(stamp: string, n: number): Account {
  // pseudo ≤ 20 caractères : e2e_ + 10 car. d'horodatage + _n
  const short = stamp.slice(-10)
  return {
    email: `e2e.${stamp}.${n}@example.com`,
    username: `e2e_${short}_${n}`.toLowerCase(),
    firstName: `Testeur${n}`,
    password: PASSWORD,
  }
}

/* ─── Erreurs console / JS ───────────────────────────────────────────────── */

/** Ressources réseau en échec (400 d'un mauvais mot de passe, etc.) : pas des erreurs JS. */
const IGNORED = [/Failed to load resource/i, /the server responded with a status of/i]

export interface Tracker {
  errors: string[]
}

/** Collecte pageerror + console.error d'une page ; refuse toute boîte de dialogue native du navigateur. */
export function track(page: Page, tracker: Tracker, label = ''): void {
  page.on('pageerror', (e) => tracker.errors.push(`[pageerror${label}] ${e.message}`))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const text = m.text()
    if (IGNORED.some((r) => r.test(text))) return
    tracker.errors.push(`[console.error${label}] ${text} @ ${m.location().url}`)
  })
  page.on('dialog', (d) => {
    tracker.errors.push(`[dialog natif${label}] ${d.type()} : ${d.message()}`)
    void d.dismiss()
  })
}

export function trackContext(context: BrowserContext, tracker: Tracker, label = ''): void {
  context.pages().forEach((p) => track(p, tracker, label))
  context.on('page', (p) => track(p, tracker, label))
}

/** Fixture : `tracker` collecte les erreurs du contexte par défaut, vérifiées à la fin de chaque test. */
export const test = base.extend<{ tracker: Tracker }>({
  tracker: [
    async ({ context }, use) => {
      const tracker: Tracker = { errors: [] }
      trackContext(context, tracker)
      await use(tracker)
      expect(tracker.errors, 'aucune erreur JS / console.error ni dialogue natif').toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

/* ─── Navigation ─────────────────────────────────────────────────────────── */

export const isMobile = (info: TestInfo) => info.project.name === 'mobile'

/** Vérifie l'absence de débordement horizontal (projet mobile uniquement). */
export async function checkOverflow(page: Page, info: TestInfo, where: string): Promise<void> {
  if (!isMobile(info)) return
  await page.waitForTimeout(150)
  const { sw, iw, culprit } = await page.evaluate(() => {
    const iw = window.innerWidth
    const sw = document.documentElement.scrollWidth
    let culprit = ''
    if (sw > iw) {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
        const r = el.getBoundingClientRect()
        if (r.right > iw + 1 && r.width > 0) {
          culprit = `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 80)} (right=${Math.round(r.right)})`
          break
        }
      }
    }
    return { sw, iw, culprit }
  })
  expect(sw, `débordement horizontal sur ${where} : ${culprit}`).toBeLessThanOrEqual(iw)
}

/** Navigation interne (HashRouter) sans rechargement. */
export async function nav(page: Page, path: string): Promise<void> {
  await page.evaluate((p) => {
    window.location.hash = `#${p}`
  }, path)
}

/** Ouvre l'app (rechargement complet) sur une route. */
export async function open(page: Page, path = '/'): Promise<void> {
  await page.goto(`./#${path}`)
}

/** Passe la présentation si elle s'affiche (premier lancement sur l'appareil). */
export async function skipOnboarding(page: Page): Promise<void> {
  const carousel = page.getByRole('region', { name: 'Découverte de l’application' })
  const landing = page.getByRole('heading', { name: /Réviser le CIMA/ })
  const home = page.getByRole('navigation', { name: 'Navigation principale' }).first()
  await expect(carousel.or(landing).or(home).first()).toBeVisible({ timeout: 30_000 })
  if (await carousel.isVisible()) {
    await carousel.getByRole('button', { name: 'Passer' }).click()
    await expect(carousel).toBeHidden()
  }
}

export function mainNav(page: Page) {
  return page.getByRole('navigation', { name: 'Navigation principale' }).filter({ visible: true }).first()
}

/** Attend l'accueil connecté (carte « Ma session du jour » / objectif). */
export async function expectHome(page: Page): Promise<void> {
  // accueil connecté : lien profil (avatar) + titre + carte de la session du jour
  await expect(page.getByRole('link', { name: 'Mon profil' }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.getByText('Objectif du jour', { exact: false }).first()).toBeVisible()
}

export async function signIn(page: Page, a: Pick<Account, 'email' | 'password'>): Promise<void> {
  await open(page, '/')
  await skipOnboarding(page)
  await page.getByRole('tab', { name: 'Se connecter' }).click()
  await page.getByLabel('Email', { exact: true }).fill(a.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(a.password)
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click()
  await expectHome(page)
}

export async function signOut(page: Page): Promise<void> {
  await nav(page, '/profil')
  await page.getByRole('button', { name: 'Déconnexion' }).click()
  await expect(page.getByRole('heading', { name: /Réviser le CIMA/ })).toBeVisible()
}

/** Remplit le formulaire d'inscription (sans valider). */
export async function fillSignUp(page: Page, a: Account, classCode: string): Promise<void> {
  await page.getByRole('tab', { name: 'Créer mon compte' }).click()
  await page.getByLabel('Prénom').fill(a.firstName)
  await page.getByLabel(/^Pseudo/).fill(a.username)
  await page.getByLabel('Email', { exact: true }).fill(a.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(a.password)
  await page.getByLabel('Code de classe').fill(classCode)
}

/** Crée un compte depuis la landing (onboarding passé) et attend l'accueil. */
export async function signUp(page: Page, a: Account): Promise<void> {
  await open(page, '/')
  await skipOnboarding(page)
  await fillSignUp(page, a, CLASS_CODE)
  await expect(page.getByText(`« ${a.username} » est disponible.`)).toBeVisible()
  await page.getByRole('button', { name: 'Créer mon compte', exact: true }).click()
  await expectHome(page)
}

/** Nouveau contexte vierge (« autre appareil ») avec les mêmes réglages de projet. */
export async function freshDevice(browser: Browser, info: TestInfo, tracker: Tracker, label: string): Promise<{ context: BrowserContext; page: Page }> {
  const { baseURL, viewport, userAgent, deviceScaleFactor, isMobile: mob, hasTouch, locale, timezoneId } = info.project.use
  const context = await browser.newContext({ baseURL, viewport, userAgent, deviceScaleFactor, isMobile: mob, hasTouch, locale, timezoneId })
  trackContext(context, tracker, ` ${label}`)
  const page = await context.newPage()
  return { context, page }
}

/** Attend que la file de synchronisation soit vide (indicateur desktop ou clé localStorage). */
export async function waitSynced(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i)!
            if (/^cima:v1:sync:.+:queue$/.test(k)) {
              const v = localStorage.getItem(k)
              if (v && v !== '[]' && v !== '{}' && v !== 'null') return false
            }
          }
          return true
        }),
      { timeout: 45_000, message: 'file de synchronisation vidée' },
    )
    .toBe(true)
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
