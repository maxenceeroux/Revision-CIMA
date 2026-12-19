import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Mascot, MascotSays, PLUME_POSES, Plume, iglooPose, plumeLabel } from './index'

describe('Plume', () => {
  it.each(PLUME_POSES)('rend la pose %s, vectorielle, avec un nom accessible', (pose) => {
    const html = renderToStaticMarkup(createElement(Plume, { pose, size: 32 }))
    expect(html).toContain('role="img"')
    expect(html).toContain(`aria-label="${plumeLabel(pose)}"`)
    expect(html).toContain(`data-pose="${pose}"`)
    expect(html).toContain('width="32"')
    expect(html).toContain('shape-rendering="geometricPrecision"')
    expect(html).not.toMatch(/<image|data:image/)
  })

  it('libellés au féminin', () => {
    expect(plumeLabel('happy')).toBe('Plume, la mascotte, contente')
    expect(plumeLabel('smug')).toBe('Plume, la mascotte, moqueuse')
    expect(plumeLabel('eyeroll', true)).toBe('Plume, la mascotte, lève les yeux au ciel, parle')
  })

  it('identifiants de clipPath uniques par instance', () => {
    const html = renderToStaticMarkup(createElement('div', null, createElement(Plume), createElement(Plume)))
    const ids = [...html.matchAll(/<clipPath id="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('Mascot', () => {
  it('choisit le bon personnage', () => {
    expect(renderToStaticMarkup(createElement(Mascot, { who: 'plume', pose: 'wave' }))).toContain('data-character="plume"')
    expect(renderToStaticMarkup(createElement(Mascot, { who: 'igloo', pose: 'wave' }))).toContain('aria-label="Igloo, la mascotte, te salue"')
  })

  it('Igloo se replie sur ses poses pour smug et eyeroll', () => {
    expect(iglooPose('smug')).toBe('happy')
    expect(iglooPose('eyeroll')).toBe('think')
    expect(renderToStaticMarkup(createElement(Mascot, { who: 'igloo', pose: 'eyeroll' }))).toContain('data-pose="think"')
  })
})

describe('MascotSays', () => {
  it('affiche le nom du personnage et lit la phrase entière', () => {
    const html = renderToStaticMarkup(createElement(MascotSays, { who: 'plume', text: 'Correct. Je note.', pose: 'smug' }))
    expect(html).toContain('data-speaker="plume"')
    expect(html).toContain('>Plume</span>')
    expect(html).toContain('Plume : Correct. Je note.')
    expect(html).toContain('text-violet')
    expect(html).toContain('aria-label="Plume, la mascotte, moqueuse, parle"')
  })
  it('Igloo en orange', () => {
    const html = renderToStaticMarkup(createElement(MascotSays, { who: 'igloo', text: 'Bravo !' }))
    expect(html).toContain('text-accent')
    expect(html).toContain('>Igloo</span>')
  })
})
