import { checkOverflow, expect, isMobile, open, skipOnboarding, test } from '../lib/app'

test.describe('Pages publiques', () => {
  test('1. Landing : titre, vidéo teaser, lien Confidentialité lisible sans compte', async ({ page, request }, info) => {
    await open(page, '/')
    // premier lancement : la présentation (5 écrans) précède la landing
    const carousel = page.getByRole('region', { name: 'Découverte de l’application' })
    await expect(carousel).toBeVisible()
    await expect(carousel.getByText('1 / 5')).toBeVisible()
    await checkOverflow(page, info, 'présentation')
    await skipOnboarding(page)

    await expect(page).toHaveTitle(/CIMA/i)
    await expect(page.getByRole('heading', { level: 1, name: /Réviser le CIMA\s*en 10 min par jour/ })).toBeVisible()

    const video = page.locator('video')
    await expect(video).toHaveCount(1)
    await expect(video).toHaveAttribute('aria-label', /Vidéo de présentation/)
    const src = await video.evaluate((v: HTMLVideoElement) => v.currentSrc || v.src)
    // une seule vidéo : verticale sur téléphone, 16:9 sur ordinateur
    expect(src).toMatch(isMobile(info) ? /teaser-mobile\.mp4$/ : /\/teaser\.mp4$/)
    const head = await request.get(src)
    expect(head.status(), 'teaser.mp4 répond 200').toBe(200)
    expect(head.headers()['content-type']).toMatch(/video\/mp4/)
    const poster = await video.getAttribute('poster')
    expect(poster).toBeTruthy()
    expect((await request.get(new URL(poster!, page.url()).toString())).status(), 'poster répond 200').toBe(200)
    await checkOverflow(page, info, 'landing')

    await page.getByRole('link', { name: 'Confidentialité et données personnelles' }).click()
    await expect(page).toHaveURL(/#\/confidentialite$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Confidentialité/i)
    const text = await page.locator('body').innerText()
    expect(text.length, 'page de confidentialité avec du contenu').toBeGreaterThan(800)
    expect(text).not.toMatch(/undefined/)
    // aucune connexion requise : pas de formulaire de connexion sur la page
    await expect(page.getByRole('tab', { name: 'Se connecter' })).toHaveCount(0)
    await checkOverflow(page, info, 'confidentialité')

    // accès direct à froid (nouvel onglet sans présentation vue)
    await page.evaluate(() => localStorage.clear())
    await open(page, '/confidentialite')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Confidentialité/i)
    await expect(page.getByRole('region', { name: 'Découverte de l’application' })).toHaveCount(0)
  })

  test('3a. Mauvais mot de passe → message ; mot de passe oublié → message neutre + anti-spam 60 s', async ({ page }, info) => {
    await open(page, '/')
    await skipOnboarding(page)
    const email = `e2e.inexistant.${Date.now()}@example.com`

    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Mot de passe', { exact: true }).fill('mauvais-mot-de-passe')
    await page.getByRole('button', { name: 'Se connecter', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText('Email ou mot de passe incorrect.')
    await checkOverflow(page, info, 'landing avec erreur')

    let recoverCalls = 0
    page.on('request', (r) => {
      if (r.url().includes('/auth/v1/recover')) recoverCalls++
    })
    await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click()
    const panel = page.locator('#forgot-panel')
    await expect(panel.getByLabel('Email')).toHaveValue(email) // repris du formulaire
    await panel.getByRole('button', { name: 'Recevoir le lien' }).click()
    await expect(panel.getByRole('status')).toContainText('Si un compte existe avec cette adresse, un email vient d’être envoyé.')
    await expect(panel.getByRole('alert')).toHaveCount(0)
    const resend = panel.getByRole('button', { name: /Renvoyer dans \d+ s/ })
    await expect(resend).toBeDisabled()
    const left = Number((await resend.innerText()).match(/(\d+)/)![1])
    expect(left).toBeGreaterThan(55)
    expect(left).toBeLessThanOrEqual(60)
    // tentatives de spam : clic forcé et Entrée dans le champ
    await resend.click({ force: true }).catch(() => undefined)
    await panel.getByLabel('Email').press('Enter')
    await page.waitForTimeout(1500)
    expect(recoverCalls, 'une seule requête de récupération envoyée').toBe(1)
    // le compte à rebours survit à un rechargement (anti-spam côté appareil)
    await page.reload()
    await skipOnboarding(page)
    await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click()
    await page.locator('#forgot-panel').getByLabel('Email').fill(email)
    await expect(page.locator('#forgot-panel').getByRole('button', { name: /Renvoyer dans \d+ s/ })).toBeDisabled()
    expect(recoverCalls).toBe(1)
  })
})
