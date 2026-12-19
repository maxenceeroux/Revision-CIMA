import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Igloo, IGLOO_POSES, IglooSays, iglooLabel } from './index'
import { charDelay, mouthFor } from './IglooSays'

describe('Igloo', () => {
  it.each(IGLOO_POSES)('rend la pose %s avec un nom accessible en français', (pose) => {
    const html = renderToStaticMarkup(createElement(Igloo, { pose, size: 64 }))
    expect(html).toContain('role="img"')
    expect(html).toContain(`aria-label="${iglooLabel(pose)}"`)
    expect(html).toContain(`data-pose="${pose}"`)
    expect(html).toContain('width="64"')
    // vectoriel uniquement : aucune image raster embarquée
    expect(html).not.toMatch(/<image|data:image/)
  })

  it('libellés attendus', () => {
    expect(iglooLabel('happy')).toBe('Igloo, la mascotte, content')
    expect(iglooLabel('sad')).toBe('Igloo, la mascotte, un peu triste')
    expect(iglooLabel('idle', true)).toBe('Igloo, la mascotte, tranquille, parle')
  })

  it('taille par défaut 96 px et libellé personnalisable', () => {
    const html = renderToStaticMarkup(createElement(Igloo, { label: 'Igloo applaudit' }))
    expect(html).toContain('width="96"')
    expect(html).toContain('aria-label="Igloo applaudit"')
  })

  it('identifiants de clipPath uniques par instance', () => {
    const html = renderToStaticMarkup(
      createElement('div', null, createElement(Igloo, { pose: 'idle' }), createElement(Igloo, { pose: 'idle' })),
    )
    const ids = [...html.matchAll(/<clipPath id="([^"]+)"/g)].map((m) => m[1])
    expect(ids.length).toBeGreaterThan(0)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('IglooSays', () => {
  it('le texte complet est disponible pour les lecteurs d’écran dès le départ', () => {
    const text = 'Bonne réponse, bravo !'
    const html = renderToStaticMarkup(createElement(IglooSays, { text, pose: 'happy' }))
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain(`<span class="sr-only" aria-live="polite">Igloo : ${text}</span>`)
    expect(html).toContain('aria-label="Igloo, la mascotte, content, parle"')
  })

  it('la bouche s’ouvre sur les voyelles et se ferme sur la ponctuation', () => {
    expect(mouthFor('a')).toBeGreaterThanOrEqual(0.6)
    expect(mouthFor('é')).toBeGreaterThanOrEqual(0.6)
    expect(mouthFor('t')).toBeLessThan(0.45)
    expect(mouthFor(' ')).toBe(0)
    expect(mouthFor('!')).toBe(0)
  })

  it('pauses plus longues après la ponctuation', () => {
    expect(charDelay('.', 20)).toBeGreaterThan(charDelay(',', 20))
    expect(charDelay(',', 20)).toBeGreaterThan(charDelay('a', 20))
  })
})
