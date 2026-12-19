import zlib from 'node:zlib'
import { test as base, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test'
import {
  CLASS_CODE,
  checkOverflow,
  escapeRe,
  expect,
  expectHome,
  fillSignUp,
  freshDevice,
  isMobile,
  mainNav,
  makeAccount,
  nav,
  open,
  runStamp,
  signIn,
  signOut,
  signUp,
  skipOnboarding,
  trackContext,
  waitSynced,
  type Account,
  type Tracker,
} from '../lib/app'
import { lessonsOf, mcsTasks, pickDeckCards, type Card, type Question, type Step } from '../lib/content'
import { deleteE2eUsers, rowsForUser, sql } from '../lib/db'

/**
 * Parcours complet d'un compte (sériel) : inscription → apprentissage → révision → fiches → examens → MCS
 * → pages compte → synchro sur un 2e appareil → isolation entre comptes → suppression du compte.
 * Un contexte navigateur partagé (compte A) traverse les étapes ; ses erreurs JS sont vérifiées après chaque test.
 */
const test = base
test.describe.configure({ mode: 'serial' })

const EXAM_DATE = '2027-05-20'
const DRAFT = 'Draft written by the e2e suite: revenue grew 12% while ROCE fell from 13.75% to 10.5%.'

let stamp = ''
let A: Account
let B: Account
let uidA = ''
let ctxA: BrowserContext
let page: Page
const errors: Tracker = { errors: [] }
const extra: BrowserContext[] = []
const deck = pickDeckCards()
const lesson = lessonsOf('P2', 1)[0]
const lesson2 = lessonsOf('P2', 1)[1]
const tasks = mcsTasks()
let xpAfterActivity = ''
let seenCards = ''

function daysUntil(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86400e3)
}

test.beforeAll(async ({ browser }, info) => {
  expect(CLASS_CODE, 'E2E_CLASS_CODE doit être défini').not.toBe('')
  stamp = runStamp(info)
  A = makeAccount(stamp, 1)
  B = makeAccount(stamp, 2)
  const dev = await freshDevice(browser, info, errors, 'A')
  ctxA = dev.context
  page = dev.page
})

test.afterEach(async () => {
  const errs = errors.errors.splice(0)
  expect(errs, 'aucune erreur JS / console.error ni dialogue natif').toEqual([])
})

test.afterAll(async () => {
  for (const c of extra) await c.close().catch(() => undefined)
  await ctxA?.close().catch(() => undefined)
  if (process.env.E2E_KEEP_ACCOUNTS !== '1' && stamp) deleteE2eUsers(`e2e.${stamp}.%@example.com`)
})

async function device(info: TestInfo, label: string): Promise<Page> {
  const dev = await freshDevice(page.context().browser()!, info, errors, label)
  extra.push(dev.context)
  return dev.page
}

/* ─── 2. Inscription ─────────────────────────────────────────────────────── */

test('2. Inscription : code faux, pseudo pris, mot de passe court refusés ; inscription valide → onboarding → accueil', async ({}, info) => {
  // B existe déjà (pseudo « pris » pour A, et compte de l'étape isolation)
  const pb = await device(info, 'B')
  await signUp(pb, B)
  await pb.context().close()

  // A : présentation complète au premier lancement
  await open(page, '/')
  const carousel = page.getByRole('region', { name: 'Découverte de l’application' })
  await expect(carousel).toBeVisible()
  for (let i = 1; i <= 4; i++) {
    await expect(carousel.getByText(`${i} / 5`)).toBeVisible()
    await page.getByRole('button', { name: 'Suivant' }).click()
  }
  await expect(carousel.getByText('5 / 5')).toBeVisible()
  await page.getByRole('button', { name: 'C’est parti' }).click()
  await expect(page.getByRole('heading', { name: /Réviser le CIMA/ })).toBeVisible()

  let signups = 0
  page.on('request', (r) => {
    if (r.url().includes('/auth/v1/signup')) signups++
  })

  // code de classe faux (refusé côté serveur)
  await fillSignUp(page, A, 'FAUXCODE-E2E')
  await expect(page.getByText(`« ${A.username} » est disponible.`)).toBeVisible()
  await page.getByRole('button', { name: 'Créer mon compte', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Code de classe invalide ou inactif')
  expect(signups).toBe(1)
  expect(sql(`select count(*)::int as n from auth.users where email = '${A.email}'`)[0].n).toBe(0)
  await checkOverflow(page, info, 'inscription (erreur)')

  // pseudo déjà pris (celui de B)
  await page.getByLabel(/^Pseudo/).fill(B.username)
  await expect(page.getByText(`« ${B.username} » est déjà pris.`)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Créer mon compte', exact: true })).toBeDisabled()
  await page.getByLabel(/^Pseudo/).fill(A.username)
  await expect(page.getByText(`« ${A.username} » est disponible.`)).toBeVisible()

  // mot de passe < 8 : bloqué avant tout envoi
  await page.getByLabel('Code de classe').fill(CLASS_CODE)
  const pwd = page.getByLabel('Mot de passe', { exact: true })
  await pwd.fill('Ab1!xyz')
  await page.getByRole('button', { name: 'Créer mon compte', exact: true }).click()
  expect(await pwd.evaluate((el: HTMLInputElement) => el.validity.tooShort || !el.checkValidity())).toBe(true)
  await page.waitForTimeout(800)
  expect(signups, 'aucune requête avec un mot de passe court').toBe(1)
  await expect(page.getByRole('heading', { name: /Réviser le CIMA/ })).toBeVisible()

  // inscription valide
  await pwd.fill(A.password)
  await page.getByRole('button', { name: 'Créer mon compte', exact: true }).click()
  await expectHome(page)
  expect(signups).toBe(2)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(A.firstName)
  const j = daysUntil('2027-06-25')
  await expect(page.getByRole('link', { name: `Examen dans ${j} jours` })).toHaveText(`J-${j}`)
  await expect(page.getByText(/^0\/15 min$/)).toBeVisible()
  await expect(page.getByText(/Ma session du jour/)).toBeVisible()
  await checkOverflow(page, info, 'accueil')

  const rows = sql(`select u.id::text as id, p.username, p.class_code, p.first_name from auth.users u join public.profiles p on p.id = u.id where u.email = '${A.email}'`)
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ username: A.username, class_code: CLASS_CODE.trim().toUpperCase(), first_name: A.firstName })
  uidA = String(rows[0].id)
})

/* ─── 3. Connexion / déconnexion ─────────────────────────────────────────── */

test('3b. Déconnexion puis reconnexion', async ({}, info) => {
  await signOut(page)
  await checkOverflow(page, info, 'landing après déconnexion')
  // les données locales du compte sont effacées à la déconnexion
  const keys = await page.evaluate((uid) => Object.keys(localStorage).filter((k) => k.startsWith(`cima:v1:${uid}:`)), uidA)
  expect(keys).toEqual([])
  await signIn(page, A)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(A.firstName)
})

/* ─── 4. Apprendre ───────────────────────────────────────────────────────── */

async function answerQuestion(p: Page, q: Question): Promise<void> {
  if (q.qtype === 'numeric') {
    await p.locator('input[id$="-num"]').fill(String(q.answer[0]))
  } else {
    const group = p.getByRole(q.qtype === 'multi' ? 'group' : 'radiogroup', { name: 'Options de réponse' })
    for (const i of q.answer) await group.getByRole(q.qtype === 'multi' ? 'checkbox' : 'radio').nth(i).click()
  }
  await p.getByRole('button', { name: /^Valider/ }).click()
  const fb = p.getByRole('status').filter({ hasText: /Bravo|Exactement|Bien vu|Parfait|Excellent/ })
  await expect(fb).toBeVisible()
  await p.getByRole('button', { name: /^Continuer/ }).click()
}

async function playStep(p: Page, step: Step, wrongOnce: { done: boolean }): Promise<void> {
  switch (step.type) {
    case 'pretest':
    case 'check':
    case 'case':
      if (step.type === 'case') await expect(p.getByText('Cas pratique')).toBeVisible()
      return answerQuestion(p, step)
    case 'concept':
      await expect(p.getByText('À retenir')).toBeVisible()
      await p.getByRole('button', { name: /^J’ai compris/ }).click()
      return
    case 'recap':
      await expect(p.getByText('Récap', { exact: true })).toBeVisible()
      await p.getByRole('button', { name: /^(Au quiz !|Continuer)/ }).click()
      return
    case 'worked': {
      await expect(p.getByText('Exemple guidé')).toBeVisible()
      for (let r = 0; r < step.rows.length; r++) {
        const row = step.rows[r]
        if (row.blank) {
          const input = p.locator(`#blank-${r}`)
          if (!wrongOnce.done) {
            // une fausse saisie d'abord : message, puis la bonne valeur
            await input.fill(String(row.value * 3 + 1))
            await p.getByRole('button', { name: /^Vérifier/ }).click()
            await expect(p.getByRole('alert').filter({ hasText: 'Pas encore' })).toBeVisible()
            wrongOnce.done = true
          }
          await input.fill(String(row.value))
          await p.getByRole('button', { name: /^Vérifier/ }).click()
          await expect(input).toHaveCount(0)
        }
        const last = r === step.rows.length - 1
        await p.getByRole('button', { name: last ? /^Continuer/ : /^Ligne suivante/ }).click()
      }
      return
    }
    case 'quiz':
      throw new Error('quiz aplati par l’appelant')
  }
}

test('4. Apprendre : leçon P2 complète (toutes étapes, saisie guidée), déblocage de la suivante, bascule EN/FR', async ({}, info) => {
  await nav(page, '/apprendre/p2')
  await expect(page.getByRole('heading', { name: 'Apprendre' })).toBeVisible()
  const t1 = lesson.title_fr || lesson.title
  const t2 = lesson2.title_fr || lesson2.title
  await expect(page.getByRole('img', { name: `${t2} : verrouillée` })).toBeVisible()
  await checkOverflow(page, info, 'apprendre')
  await page.getByRole('link', { name: new RegExp(`^Commencer : ${escapeRe(t1)}`) }).click()

  // bascule EN/FR sur le premier écran
  const sw = page.getByRole('button', { name: 'Afficher la leçon en français' })
  await expect(page.getByRole('heading', { level: 1, name: lesson.title })).toBeVisible()
  await sw.click()
  await expect(sw).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { level: 1, name: lesson.title_fr! })).toBeVisible()
  await expect(page.locator('[lang="fr"]').first()).toBeVisible()
  await sw.click()
  await expect(sw).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('heading', { level: 1, name: lesson.title })).toBeVisible()
  await checkOverflow(page, info, 'leçon')

  type Screen = { quiz: Question } | { step: Step }
  const screens: Screen[] = lesson.steps.flatMap((s): Screen[] => (s.type === 'quiz' ? s.questions.map((q) => ({ quiz: q })) : [{ step: s }]))
  const wrongOnce = { done: false }
  for (let i = 0; i < screens.length; i++) {
    await expect(page.getByRole('progressbar', { name: `Progression de la leçon : écran ${i + 1} sur ${screens.length}` })).toBeAttached()
    const s = screens[i]
    if ('quiz' in s) {
      await expect(page.getByText(new RegExp(`Quiz final · question`))).toBeVisible()
      await answerQuestion(page, s.quiz)
    } else await playStep(page, s.step, wrongOnce)
  }
  expect(wrongOnce.done, 'au moins une saisie guidée').toBe(true)

  await expect(page.getByRole('heading', { name: 'Leçon terminée !' })).toBeVisible()
  await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible()
  const quizN = screens.filter((s) => 'quiz' in s).length
  await expect(page.getByText(`${quizN}/${quizN}`, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Leçon suivante/ })).toBeVisible()
  await checkOverflow(page, info, 'fin de leçon')
  await page.getByRole('button', { name: 'Retour au parcours' }).click()

  await expect(page.getByRole('link', { name: `${t1} : terminée, 3 étoiles` })).toBeVisible()
  await expect(page.getByRole('link', { name: `${t2} : à faire` })).toBeVisible()
  await expect(page.getByRole('link', { name: new RegExp(`^Continuer : ${escapeRe(t2)}`) })).toBeVisible()
  await expect(page.getByText(/^1\/\d+ leçons$/)).toBeVisible()
})

/* ─── 5. Réviser ─────────────────────────────────────────────────────────── */

type Kind = 'mcq' | 'mcqWrong' | 'multi' | 'numeric' | 'truefalse'

async function identify(face: Locator): Promise<Kind> {
  if (await face.locator('input[inputmode="decimal"]').count()) return 'numeric'
  if (await face.getByRole('checkbox').count()) return 'multi'
  const radios = face.getByRole('radio')
  if ((await radios.count()) === 2) return 'truefalse'
  const names = (await radios.allInnerTexts()).join(' | ')
  if (names.includes(deck.mcq.options![deck.mcq.answer[0]])) return 'mcq'
  if (names.includes(deck.mcqWrong.options![deck.mcqWrong.answer[0]])) return 'mcqWrong'
  throw new Error(`carte non reconnue : ${names}`)
}

async function fill(face: Locator, card: Card, indexes: number[]): Promise<void> {
  if (card.type === 'numeric') await face.locator('input[inputmode="decimal"]').fill(String(card.answer[0]))
  else for (const i of indexes) await face.getByRole(card.type === 'multi' ? 'checkbox' : 'radio').nth(i).click()
}

async function swipe(p: Page, dir: 1 | -1): Promise<void> {
  const box = (await p.locator('section[aria-hidden="false"]').boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + 60
  await p.mouse.move(x, y)
  await p.mouse.down()
  for (let i = 1; i <= 12; i++) await p.mouse.move(x + dir * i * 22, y + 2, { steps: 2 })
  await p.mouse.up()
}

test('5. Réviser : 5 cartes de 4 types, confiance, flip, swipe/boutons/clavier, bonne et mauvaise réponse, bascule FR', async ({}, info) => {
  const ids = [deck.mcq, deck.mcqWrong, deck.multi, deck.numeric, deck.truefalse].map((c) => c.id)
  await nav(page, `/deck?ids=${ids.join(',')}`)
  const counter = page.getByText(/^\d+\/\d+$/).first()
  await expect(counter).toHaveText('1/5')
  await checkOverflow(page, info, 'deck')

  const seen = new Set<Kind>()
  let frChecked = false
  // 5 cartes + 2 reprises en fin de session (erreur, et « À revoir » sur la multi)
  for (let n = 0; n < 7; n++) {
    const face = page.locator('section[aria-hidden="false"]')
    await expect(face).toHaveCount(1)
    const kind = await identify(face)
    const card = deck[kind]
    const again = seen.has(kind)
    seen.add(kind)

    if (!frChecked && card.question_fr) {
      const t = face.getByRole('button', { name: 'Afficher la question en français' })
      await t.click()
      await expect(t).toHaveAttribute('aria-pressed', 'true')
      await expect(face.locator('div[lang="fr"]').first()).toBeVisible()
      if (card.options_fr && card.type !== 'numeric') await expect(face.getByRole(card.type === 'multi' ? 'checkbox' : 'radio').first()).toContainText(card.options_fr[0].slice(0, 12))
      frChecked = true
    }

    // swipe impossible avant d'avoir répondu (rappel actif)
    if (n === 0) {
      await swipe(page, 1)
      await expect(counter).toHaveText('1/5')
    }

    const wrong = kind === 'mcqWrong' && !again
    const idx = wrong ? [card.answer[0] === 0 ? 1 : 0] : card.answer
    await fill(face, card, idx)
    await face.getByRole('button', { name: 'Valider, confiance 4 sur 5' }).click()

    const back = page.locator('section[aria-hidden="false"]')
    await expect(back.getByRole('status')).toHaveText(new RegExp(wrong ? 'Pas tout à fait' : 'Bonne réponse'))
    if (wrong) {
      await expect(back.getByRole('button', { name: /Compris, à revoir/ })).toBeVisible()
      await expect(back.getByRole('button', { name: /Je maîtrise/ })).toHaveCount(0)
      await expect(back.getByRole('button', { name: /^À revoir/ })).toHaveCount(0)
      await expect(back.getByText('(bonne réponse)')).toHaveCount(card.answer.length)
      await checkOverflow(page, info, 'deck (verso erreur)')
      await back.getByRole('button', { name: /Compris, à revoir/ }).click()
    } else if (kind === 'mcq') {
      await swipe(page, 1) // glisser à droite = je maîtrise
    } else if (kind === 'multi') {
      await back.getByRole('button', { name: /^À revoir/ }).click()
    } else if (kind === 'numeric' && !isMobile(info)) {
      await page.keyboard.press('ArrowRight')
    } else {
      await back.getByRole('button', { name: /Je maîtrise/ }).click()
    }
    if (n < 6) await expect(counter).toHaveText(new RegExp(`^${n + 2}/[567]$`))
  }

  await expect(page.getByRole('heading', { name: 'Session terminée' })).toBeVisible()
  // premières réponses : 4/5 justes ; maîtrisées = mcq (swipe), numeric, truefalse ; XP = 6 justes × 10 + 1 erreur × 2
  await expect(page.getByText('4/5', { exact: true })).toBeVisible()
  await expect(page.getByText('+62 XP')).toBeVisible()
  const stat = (label: string) => page.getByText(label, { exact: true }).locator('xpath=preceding-sibling::p[1]')
  await expect(stat('Maîtrisées')).toHaveText('3')
  await expect(stat('À revoir')).toHaveText('2')
  await checkOverflow(page, info, 'fin de session')
  await waitSynced(page)
  const states = sql(`select card_id from public.card_states where user_id = '${uidA}'`).map((r) => r.card_id)
  expect(states.sort()).toEqual([...ids].sort())
})

/* ─── 6. Fiches ──────────────────────────────────────────────────────────── */

const RAW_MD = [/\*\*[^*]+\*\*/, /^#{1,6}\s/m, /\]\([^)]*\)/, /^\s*\|?\s*:?-{3,}:?\s*\|/m, /```/, /undefined/, /\bnull\b/, /\[object Object\]/]

async function checkFicheBody(p: Page): Promise<void> {
  const body = p.locator('article div[lang]').first()
  const text = await body.innerText()
  expect(text.length).toBeGreaterThan(300)
  for (const re of RAW_MD) expect(text, `pas de « ${re} » dans la fiche`).not.toMatch(re)
}

test('6. Fiches : liste par matière, fiche P2/E2/F2/MCS, bascule EN/FR, ni « undefined » ni markdown brut', async ({}, info) => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const { REPO_ROOT } = await import('../lib/db')
  for (const subject of ['P2', 'E2', 'F2', 'MCS']) {
    await nav(page, '/fiches')
    await page.getByRole('radiogroup', { name: 'Matière' }).getByRole('radio', { name: subject }).click()
    await expect(page.getByRole('radio', { name: subject })).toHaveAttribute('aria-checked', 'true')
    const expected = fs.readdirSync(path.join(REPO_ROOT, 'content', subject.toLowerCase(), 'fiches')).filter((f) => /^ch\d+\.md$/.test(f)).length
    const links = page.locator(`a[href^="#/fiches/${subject.toLowerCase()}/"]`)
    await expect(links).toHaveCount(expected)
    await checkOverflow(page, info, `fiches ${subject}`)
    await links.first().click()
    await expect(page).toHaveURL(new RegExp(`#/fiches/${subject.toLowerCase()}/1$`))
    await expect(page.getByText(`${subject} · Chapitre 1 · Section`)).toBeVisible()
    const en = page.getByRole('heading', { level: 1 })
    const titleEn = await en.innerText()
    await checkFicheBody(page)
    await expect(page.locator('article div[lang="en"]')).toBeVisible()
    const toggle = page.getByRole('button', { name: 'Afficher la fiche en français' })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('article div[lang="fr"]')).toBeVisible()
    await checkFicheBody(page)
    const titleFr = await en.innerText()
    expect(titleFr, `titre FR différent pour ${subject}`).not.toBe(titleEn)
    await checkOverflow(page, info, `fiche ${subject} ch1`)
  }
})

/* ─── 7. Examen blanc ────────────────────────────────────────────────────── */

async function tableCell(dialog: Locator, row: string, col: string): Promise<string> {
  return dialog.locator('table').evaluate(
    (t, [r, c]) => {
      const heads = Array.from(t.querySelectorAll('thead th')).map((th) => th.textContent!.trim())
      const ci = heads.indexOf(c)
      const tr = Array.from(t.querySelectorAll('tbody tr')).find((x) => x.querySelector('th')!.textContent!.trim() === r)
      return tr ? tr.children[ci]?.textContent?.trim() ?? '' : ''
    },
    [row, col] as const,
  )
}

test('7. Examen blanc P2 (réponses, drapeau, calculatrice, tables, revue, soumission, /150) puis F2 (formules)', async ({}, info) => {
  await nav(page, '/examen')
  await page.getByRole('radio', { name: 'P2' }).click()
  await expect(page.getByText('60', { exact: true })).toBeVisible()
  await checkOverflow(page, info, 'examen')
  await page.getByRole('button', { name: "Commencer l'examen" }).click()
  await expect(page.getByText('Question 1 / 60')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveAccessibleName(/Temps restant (89|90):\d\d/)
  await checkOverflow(page, info, 'épreuve')

  // 3 réponses
  for (let q = 0; q < 3; q++) {
    await expect(page.getByText(`Question ${q + 1} / 60`)).toBeVisible()
    await page.waitForTimeout(500) // transition de sortie de la question précédente (AnimatePresence)
    const num = page.locator('input[id$="-num"]')
    if (await num.count()) await num.fill('100')
    else {
      const opt = page.getByRole('group', { name: 'Options de réponse' }).or(page.getByRole('radiogroup', { name: 'Options de réponse' }))
      await opt.locator('button').first().click()
      await expect(opt.locator('button').first()).toHaveAttribute('aria-checked', 'true')
    }
    if (q === 1) {
      await page.getByRole('button', { name: 'Marquer pour revoir' }).click()
      await expect(page.getByRole('button', { name: 'Marquée' })).toHaveAttribute('aria-pressed', 'true')
    }
    await page.getByRole('button', { name: 'Question suivante' }).click()
  }
  await expect(page.getByText('3/60')).toBeVisible()

  // calculatrice
  await page.getByRole('button', { name: 'Calculatrice' }).click()
  const calc = page.getByRole('dialog', { name: 'Calculatrice' })
  await calc.getByLabel('Expression').fill('1.1^-3')
  await calc.getByLabel('Expression').press('Enter')
  await expect(calc.locator('p[aria-live]')).toHaveText('0.7513148009')
  await calc.getByRole('button', { name: '×' }).click()
  await calc.getByRole('button', { name: '2' }).click()
  await calc.getByRole('button', { name: '=' }).click()
  await expect(calc.locator('p[aria-live]')).toHaveText('1.5026296018')
  await checkOverflow(page, info, 'calculatrice')
  await calc.getByRole('button', { name: 'Fermer' }).click()
  await expect(calc).toBeHidden()

  // tables
  await page.getByRole('button', { name: 'Tables' }).click()
  const tables = page.getByRole('dialog', { name: 'Tables' })
  await expect(tables.getByRole('tab', { name: 'Valeur actuelle' })).toHaveAttribute('aria-selected', 'true')
  expect(await tableCell(tables, '1', '10%')).toBe('0.909')
  expect(await tableCell(tables, '5', '10%')).toBe('0.621')
  await tables.getByRole('tab', { name: 'VA cumulée' }).click()
  expect(await tableCell(tables, '5', '10%')).toBe('3.791')
  await tables.getByRole('tab', { name: 'Loi normale' }).click()
  expect(await tableCell(tables, '1.0', '0.00')).toBe('0.3413')
  expect(await tableCell(tables, '1.9', '0.06')).toBe('0.4750')
  await expect(tables.getByRole('tab', { name: 'Formules' })).toHaveCount(0)
  await checkOverflow(page, info, 'tables')
  await tables.getByRole('button', { name: 'Fermer' }).click()

  // revue puis soumission (confirmation de l'app, pas de dialogue natif)
  await page.getByRole('button', { name: 'Revue des réponses' }).click()
  await expect(page.getByRole('heading', { name: 'Revue avant soumission' })).toBeVisible()
  await expect(page.getByText(/3 répondues · 57 sans réponse · 1 marquée/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Question 2, répondue, marquée' })).toBeVisible()
  await checkOverflow(page, info, 'revue');
  await page.getByRole('button', { name: "Soumettre l'examen" }).click()
  const confirm = page.getByRole('dialog', { name: 'Soumettre ?' })
  await expect(confirm).toContainText('57 question(s) sans réponse')
  await confirm.getByRole('button', { name: 'Oui, soumettre' }).click()

  await expect(page).toHaveURL(/#\/examen\/resultat\/[0-9a-f-]+$/)
  await expect(page.getByText(/\d+\/60 bonnes réponses/)).toBeVisible()
  const est = page.getByText(/Estimation ≈ \d+\/150/)
  await expect(est).toBeVisible()
  const scaled = Number((await est.innerText()).match(/≈ (\d+)\/150/)![1])
  expect(scaled).toBeGreaterThanOrEqual(0)
  expect(scaled).toBeLessThanOrEqual(150)
  await expect(page.getByRole('heading', { name: 'Correction détaillée' })).toBeVisible()
  await page.getByRole('button', { name: 'Toutes' }).click()
  await expect(page.locator('section[aria-labelledby="corr"] > ul > li')).toHaveCount(60)
  await checkOverflow(page, info, 'résultat examen')

  // F2 : fiche de formules
  await nav(page, '/examen')
  await page.getByRole('radio', { name: 'F2' }).click()
  await page.getByRole('button', { name: "Commencer l'examen" }).click()
  await expect(page.getByText(/^Question 1 \/ \d+$/)).toBeVisible()
  await page.getByRole('button', { name: 'Tables' }).click()
  const f2 = page.getByRole('dialog', { name: 'Tables' })
  await f2.getByRole('tab', { name: 'Formules' }).click()
  await expect(f2.getByRole('tab', { name: 'Formules' })).toHaveAttribute('aria-selected', 'true')
  await expect(f2.getByText('WACC = keg × [VE / (VE + VD)] + kd (1 − t) × [VD / (VE + VD)]')).toBeVisible()
  await expect(f2.getByText('P0 = d1 / (ke − g)')).toBeVisible()
  await expect(f2.getByRole('tab', { name: 'Loi normale' })).toHaveCount(0)
  await checkOverflow(page, info, 'formules F2')
  await f2.getByRole('button', { name: 'Fermer' }).click()
  await nav(page, '/examen')
  await expect(page.getByRole('button', { name: /Reprendre l'examen F2 en cours/ })).toBeVisible()
  await page.getByRole('radio', { name: 'P2' }).click()
  await waitSynced(page)
  expect(sql(`select count(*)::int as n from public.exam_sessions where user_id = '${uidA}' and subject = 'P2' and details is not null`)[0].n).toBe(1)
})

/* ─── 8. MCS ─────────────────────────────────────────────────────────────── */

test('8. MCS : exercice chronométré, saisie, soumission, barème auto-évalué, réponse modèle ; brouillon d’un 2e exercice', async ({}, info) => {
  await nav(page, '/mcs')
  await expect(page.getByRole('heading', { name: 'Entraînement MCS' })).toBeVisible()
  await checkOverflow(page, info, 'liste MCS')
  await page.locator(`a[href="#/mcs/${tasks[0].id}"]`).click()
  await page.getByRole('button', { name: /Lancer le minuteur/ }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  const area = page.getByRole('textbox', { name: 'Ta réponse' })
  await area.fill('ROCE fell from 13.75% to 10.5%. Gearing rose. Liquidity weakened: current ratio 1.2. Recommend tighter working capital control.')
  await expect(page.getByRole('timer')).toContainText('18 mots')
  await checkOverflow(page, info, 'MCS rédaction')
  await page.getByRole('button', { name: 'Soumettre et voir le corrigé' }).click()
  await page.getByRole('dialog', { name: 'Soumettre ?' }).getByRole('button', { name: 'Oui, soumettre' }).click()

  await expect(page.getByRole('heading', { name: 'Barème : auto-évaluation' })).toBeVisible()
  const total = await page.locator('h2:text("Barème : auto-évaluation") + span').innerText()
  const [, max] = total.match(/^0\/(\d+)$/)!
  const boxes = page.getByRole('checkbox')
  expect(await boxes.count()).toBeGreaterThan(1)
  const marks = async (i: number) => Number((await boxes.nth(i).locator('xpath=../span[last()]').innerText()).match(/\d+/)![0])
  const m = (await marks(0)) + (await marks(1))
  await boxes.nth(0).check()
  await boxes.nth(1).check()
  await expect(page.locator('h2:text("Barème : auto-évaluation") + span')).toHaveText(`${m}/${max}`)
  await expect(page.getByRole('heading', { name: 'Réponse modèle' })).toBeVisible()
  const model = page.getByRole('heading', { name: 'Réponse modèle' }).locator('xpath=..')
  expect((await model.innerText()).length).toBeGreaterThan(200)
  expect(await model.innerText()).not.toMatch(/undefined|\*\*/)
  await page.getByRole('button', { name: 'Afficher en français' }).click()
  await expect(page.getByRole('button', { name: 'Afficher en français' })).toHaveAttribute('aria-pressed', 'true')
  await checkOverflow(page, info, 'MCS corrigé')

  // 2e exercice : brouillon non soumis (vérifié sur l'autre appareil)
  await nav(page, `/mcs/${tasks[1].id}`)
  await page.getByRole('button', { name: /Lancer le minuteur/ }).click()
  await page.getByRole('textbox', { name: 'Ta réponse' }).fill(DRAFT)
  await page.waitForTimeout(2500)
  await nav(page, '/mcs')
  await expect(page.locator(`a[href="#/mcs/${tasks[0].id}"]`)).toContainText(`Fait · ${m}/${max}`)
  await expect(page.locator(`a[href="#/mcs/${tasks[1].id}"]`)).toContainText('En cours')
  await waitSynced(page)
})

/* ─── 9. Progrès, classements, profil, réglages ──────────────────────────── */

/** PNG 64×64 généré à la volée (dégradé). */
function png(): Buffer {
  const w = 64
  const raw = Buffer.alloc((w * 3 + 1) * w)
  for (let y = 0; y < w; y++) {
    raw[y * (w * 3 + 1)] = 0
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3
      raw[o] = x * 4
      raw[o + 1] = y * 4
      raw[o + 2] = 160
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (b: Buffer) => {
    let c = 0xffffffff
    for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type), data])
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(td))
    return Buffer.concat([len, td, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(w, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

test('9. Progrès, Classements (5 onglets), Profil (objectif → accueil sans rechargement, avatar PNG), Réglages', async ({}, info) => {
  // Progrès
  await nav(page, '/dashboard')
  await expect(page.getByRole('heading', { level: 1, name: 'Progrès' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Score de préparation' })).toBeVisible()
  const seen = page.locator('p', { hasText: /^Cartes vues$/ }).locator('xpath=preceding-sibling::p[1]')
  await expect(seen).toHaveText(/^\d+$/)
  // compteur animé (CountUp) : attendre la valeur finale, stable
  await expect.poll(async () => Number(await seen.innerText()), { timeout: 10_000 }).toBeGreaterThanOrEqual(5)
  await page.waitForTimeout(1500)
  seenCards = await seen.innerText()
  expect(Number(seenCards)).toBeGreaterThanOrEqual(5)
  await checkOverflow(page, info, 'progrès')

  // Classements
  await nav(page, '/leaderboard')
  await expect(page.getByRole('heading', { level: 1, name: 'Classement' })).toBeVisible()
  const tabs = page.getByRole('tablist', { name: 'Catégories' }).getByRole('tab')
  await expect(tabs).toHaveCount(5)
  const meRanked: string[] = []
  for (let i = 0; i < 5; i++) {
    const tab = tabs.nth(i)
    const title = (await tab.innerText()).replace(/^\S+\s*/u, '').trim()
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('tabpanel').getByRole('heading', { level: 2 })).toContainText(title)
    await checkOverflow(page, info, `classement onglet ${i + 1}`)
    await page.waitForTimeout(600)
    // ligne « (toi) » ou place sur le podium (aria-label « … (toi) »)
    const panel = page.getByRole('tabpanel')
    if ((await panel.getByText('(toi)').count()) + (await panel.locator('[aria-label$="(toi)"]').count())) meRanked.push(title)
  }
  expect(meRanked.length, 'A classé (ligne « (toi) ») dans au moins une catégorie').toBeGreaterThan(0)
  expect(await page.content()).not.toContain(A.email)

  // Profil : objectif quotidien
  await nav(page, '/profil')
  await expect(page.getByRole('heading', { level: 1, name: 'Profil' })).toBeVisible()
  await expect(page.getByText(A.email)).toBeVisible() // seul l'intéressé voit son email
  await checkOverflow(page, info, 'profil')
  const xp = page.locator('dt', { hasText: 'XP total' }).locator('xpath=preceding-sibling::dd[1]')
  // compteur animé (CountUp) : attendre une valeur stable avant de la retenir
  await expect.poll(async () => {
    const a = await xp.innerText()
    await page.waitForTimeout(800)
    return a === (await xp.innerText()) && Number(a.replace(/\D/g, '')) > 0
  }, { timeout: 15_000 }).toBe(true)
  xpAfterActivity = await xp.innerText()
  expect(Number(xpAfterActivity.replace(/\D/g, ''))).toBeGreaterThan(0)
  await page.getByRole('button', { name: '30 minutes par jour' }).click()
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Profil enregistré.' })).toBeVisible()

  // avatar
  await page.locator('input[type="file"]').setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: png() })
  const crop = page.getByRole('dialog', { name: 'Recadrer la photo' })
  await expect(crop).toBeVisible()
  await crop.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(crop).toBeHidden()
  await expect(page.getByRole('img', { name: `Photo de ${A.username}` })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Changer la photo', exact: true })).toBeVisible()
  const objects = sql(`select name from storage.objects where bucket_id = 'avatars' and name like '${uidA}/%'`)
  expect(objects.length).toBe(1)

  // retour à l'accueil sans recharger : objectif mis à jour
  const marker = await page.evaluate(() => ((window as unknown as { __e2e: number }).__e2e = Math.random()))
  await mainNav(page).getByRole('link', { name: 'Accueil' }).click()
  await expect(page.getByText(/^\d+\/30 min$/)).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __e2e: number }).__e2e)).toBe(marker)

  // Réglages : confiance, langue, date d'examen
  await nav(page, '/reglages')
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible()
  await checkOverflow(page, info, 'réglages')
  await page.getByRole('button', { name: 'Confiance 1-5 activée' }).click()
  await expect(page.getByRole('button', { name: 'Confiance 1-5 désactivée' })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('group', { name: 'Langue des questions' }).getByRole('button', { name: /Français/ }).click()
  await expect(page.getByRole('group', { name: 'Langue des questions' }).getByRole('button', { name: /Français/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Date d’examen').fill(EXAM_DATE)
  await expect(page.getByRole('button', { name: 'Date par défaut' })).toBeVisible()
  await mainNav(page).getByRole('link', { name: 'Accueil' }).click()
  const j = daysUntil(EXAM_DATE)
  await expect(page.getByRole('link', { name: `Examen dans ${j} jours` })).toHaveText(`J-${j}`)
  await waitSynced(page)
  await expect.poll(() => sql(`select exam_date::text as d from public.profiles where id = '${uidA}'`)[0].d).toBe(EXAM_DATE)
})

/* ─── 10. Synchronisation ────────────────────────────────────────────────── */

test('10. Synchro : nouvel appareil vierge → leçons, cartes, examen, réglages, MCS, profil présents', async ({}, info) => {
  await waitSynced(page)
  const p2 = await device(info, 'A-appareil-2')
  await signIn(p2, A)
  await checkOverflow(p2, info, 'accueil appareil 2')
  const j = daysUntil(EXAM_DATE)
  await expect(p2.getByRole('link', { name: `Examen dans ${j} jours` })).toHaveText(`J-${j}`)
  await expect(p2.getByText(/^\d+\/30 min$/)).toBeVisible()
  await expect(p2.getByRole('link', { name: 'Mon profil' }).locator('img[src*="/avatars/"]')).toBeVisible()

  // leçons
  await nav(p2, '/apprendre/p2')
  await expect(p2.getByRole('link', { name: `${lesson.title_fr} : terminée, 3 étoiles` })).toBeVisible()
  await expect(p2.getByRole('link', { name: `${lesson2.title_fr} : à faire` })).toBeVisible()

  // cartes vues + XP identiques
  await nav(p2, '/dashboard')
  await expect(p2.locator('p', { hasText: /^Cartes vues$/ }).locator('xpath=preceding-sibling::p[1]')).toHaveText(seenCards)
  const states = await p2.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => /^cima:v1:[0-9a-f-]{36}:data$/.test(x))
    return k ? Object.keys(JSON.parse(localStorage.getItem(k)!).states ?? {}) : []
  })
  for (const c of [deck.mcq, deck.mcqWrong, deck.multi, deck.numeric, deck.truefalse]) expect(states).toContain(c.id)
  await nav(p2, '/profil')
  await expect(p2.locator('dt', { hasText: 'XP total' }).locator('xpath=preceding-sibling::dd[1]')).toHaveText(xpAfterActivity)

  // examen (avec la correction détaillée)
  await nav(p2, '/examen')
  await p2.getByRole('radio', { name: 'P2' }).click()
  const hist = p2.locator('a[href^="#/examen/resultat/"]')
  await expect(hist).toHaveCount(1)
  await hist.click()
  await expect(p2.getByText(/Estimation ≈ \d+\/150/)).toBeVisible()
  await expect(p2.getByRole('heading', { name: 'Correction détaillée' })).toBeVisible()
  await p2.getByRole('button', { name: 'Marquées' }).click()
  await expect(p2.locator('section[aria-labelledby="corr"] > ul > li')).toHaveCount(1)

  // réglages
  await nav(p2, '/reglages')
  await expect(p2.getByRole('button', { name: 'Confiance 1-5 désactivée' })).toBeVisible()
  await expect(p2.getByRole('group', { name: 'Langue des questions' }).getByRole('button', { name: /Français/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(p2.getByLabel('Date d’examen')).toHaveValue(EXAM_DATE)

  // MCS : corrigé et brouillon
  await nav(p2, '/mcs')
  await expect(p2.locator(`a[href="#/mcs/${tasks[0].id}"]`)).toContainText('Fait ·')
  await p2.locator(`a[href="#/mcs/${tasks[1].id}"]`).click()
  await expect(p2.getByRole('textbox', { name: 'Ta réponse' })).toHaveValue(DRAFT)
  await p2.context().close()
})

/* ─── 11. Isolation ──────────────────────────────────────────────────────── */

test('11. Isolation : le compte B ne voit rien de A (sauf pseudo/score au classement, jamais l’email)', async ({}, info) => {
  const pb = await device(info, 'B')
  let apikey = ''
  let auth = ''
  let restBase = ''
  pb.on('request', (r) => {
    const h = r.headers()
    if (r.url().includes('/rest/v1/') && h.apikey && h.authorization) {
      apikey = h.apikey
      auth = h.authorization
      restBase = r.url().split('/rest/v1/')[0]
    }
  })
  await signIn(pb, B)
  await expect(pb.getByRole('heading', { level: 1 })).toContainText(B.firstName)
  const j = daysUntil('2027-06-25')
  await expect(pb.getByRole('link', { name: `Examen dans ${j} jours` })).toBeVisible()

  await nav(pb, '/apprendre/p2')
  await expect(pb.getByText(/^0\/\d+ leçons$/)).toBeVisible()
  await expect(pb.getByRole('link', { name: new RegExp(`^Commencer : `) })).toBeVisible()
  await nav(pb, '/examen')
  await pb.getByRole('radio', { name: 'P2' }).click()
  await expect(pb.locator('a[href^="#/examen/resultat/"]')).toHaveCount(0)
  await nav(pb, '/mcs')
  await expect(pb.getByText(/Fait ·|En cours|Brouillon/)).toHaveCount(0)
  await nav(pb, '/dashboard')
  await expect(pb.getByRole('heading', { level: 1, name: 'Progrès' })).toBeVisible()
  await nav(pb, '/reglages')
  await expect(pb.getByRole('button', { name: 'Confiance 1-5 activée' })).toBeVisible()
  await expect(pb.getByLabel('Date d’examen')).toHaveValue('2027-06-25')

  // classement : pseudo et score de A visibles, email jamais
  await nav(pb, '/leaderboard')
  await expect(pb.getByRole('heading', { level: 1, name: 'Classement' })).toBeVisible()
  await expect(pb.getByRole('tablist', { name: 'Catégories' })).toBeVisible()
  const tabsB = pb.getByRole('tablist', { name: 'Catégories' }).getByRole('tab')
  let seenA = false
  for (let i = 0; i < 5 && !seenA; i++) {
    await tabsB.nth(i).click()
    await pb.waitForTimeout(600)
    const panel = pb.getByRole('tabpanel')
    seenA = (await panel.getByText(A.username, { exact: true }).count()) + (await panel.locator(`[aria-label*=": ${A.username},"]`).count()) > 0
  }
  expect(seenA, 'pseudo de A visible au classement de B').toBe(true)
  const html = await pb.content()
  expect(html).not.toContain(A.email)
  expect(html).not.toContain(A.firstName === A.username ? '__' : A.email)

  // API directe avec le jeton de B : aucune ligne de A
  expect(apikey && auth).toBeTruthy()
  const get = async (q: string) => {
    const r = await pb.request.get(`${restBase}/rest/v1/${q}`, { headers: { apikey, authorization: auth } })
    expect(r.status(), q).toBeLessThan(300)
    return (await r.json()) as Record<string, unknown>[]
  }
  for (const t of ['card_states', 'attempts', 'exam_sessions', 'lesson_progress', 'mcs_drafts']) {
    expect(await get(`${t}?select=user_id&user_id=eq.${uidA}`), `${t} de A invisible`).toEqual([])
  }
  expect(await get(`profiles?select=id&id=eq.${uidA}`), 'profil de A invisible').toEqual([])
  const lb = await get('leaderboard_weekly?select=*')
  expect(JSON.stringify(lb)).not.toContain(A.email)
  expect(JSON.stringify(lb)).not.toMatch(/@example\.com/)
  await pb.context().close()
})

/* ─── 12. Suppression de compte ──────────────────────────────────────────── */

test('12. Suppression du compte : SUPPRIMER → landing ; reconnexion impossible ; plus aucune ligne en base', async ({}, info) => {
  await nav(page, '/profil')
  await page.getByRole('button', { name: 'Supprimer mon compte' }).click()
  const dlg = page.getByRole('dialog', { name: 'Supprimer mon compte' })
  await dlg.getByRole('button', { name: 'Continuer' }).click()
  const confirm = dlg.getByRole('button', { name: 'Supprimer définitivement' })
  await dlg.getByRole('textbox').fill('supprimer ?')
  await expect(confirm).toBeDisabled()
  await dlg.getByRole('textbox').fill('SUPPRIMER')
  await checkOverflow(page, info, 'dialogue suppression')
  await confirm.click()

  await expect(page.getByRole('status').filter({ hasText: 'Ton compte et toutes tes données ont été supprimés définitivement.' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('heading', { name: /Réviser le CIMA/ })).toBeVisible()
  const left = await page.evaluate((uid) => Object.keys(localStorage).filter((k) => k.includes(uid)), uidA)
  expect(left, 'plus aucune clé locale du compte').toEqual([])

  await skipOnboarding(page)
  await page.getByLabel('Email', { exact: true }).fill(A.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(A.password)
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Email ou mot de passe incorrect.')

  const rows = rowsForUser(uidA)
  expect(Object.keys(rows).length).toBeGreaterThan(5)
  for (const [table, n] of Object.entries(rows)) expect(n, `lignes restantes dans ${table}`).toBe(0)
  // l'autre compte n'est pas touché
  expect(sql(`select count(*)::int as n from auth.users where email = '${B.email}'`)[0].n).toBe(1)
})
