import { describe, expect, it } from 'vitest'
import { collectFiches, ficheIn, isFrenchFichePath } from '../content/load'
import { TOPIC_FR, topicLabel } from './topics'
import { SUBJECTS, chapterTitleFr } from './subjects'

const EN = '---\ntitle: "Leases"\nchapter: 5\nsection: B\n---\n## Key ideas\nEN body'
const FR = '---\ntitle: "Contrats de location"\nchapter: 5\nsection: B\n---\n## Idées clés\nCorps FR'

describe('fiches bilingues', () => {
  it('reconnaît les fichiers .fr.md', () => {
    expect(isFrenchFichePath('../../../content/f2/fiches/ch05.fr.md')).toBe(true)
    expect(isFrenchFichePath('../../../content/f2/fiches/ch05.md')).toBe(false)
  })

  it('fusionne chNN.fr.md dans la fiche chNN.md (pas de fiche en plus)', () => {
    const list = collectFiches({
      '../../../content/f2/fiches/ch05.md': EN,
      '../../../content/f2/fiches/ch05.fr.md': FR,
      '../../../content/f2/fiches/ch06.md': EN.replace('chapter: 5', 'chapter: 6'),
    })
    expect(list).toHaveLength(2)
    const f = list[0]
    expect(f).toMatchObject({ subject: 'F2', chapter: 5, title: 'Leases', title_fr: 'Contrats de location' })
    expect(ficheIn(f, 'fr')).toMatchObject({ title: 'Contrats de location', lang: 'fr' })
    expect(ficheIn(f, 'fr').body).toContain('Corps FR')
    expect(ficheIn(f, 'en').body).toContain('EN body')
    // sans version FR : repli sur l'anglais
    expect(ficheIn(list[1], 'fr')).toMatchObject({ title: 'Leases', lang: 'en' })
  })

  it('ignore une version FR orpheline', () => {
    expect(collectFiches({ '../../../content/f2/fiches/ch09.fr.md': FR })).toHaveLength(0)
  })
})

describe('titres et thèmes en français', () => {
  it('chaque chapitre a un titleFr', () => {
    for (const s of Object.values(SUBJECTS)) for (const c of s.chapters) expect(c.titleFr.trim()).not.toBe('')
    expect(chapterTitleFr('F2', 5)).toBe('Contrats de location')
  })

  it('traduit un thème connu et laisse un thème inconnu tel quel', () => {
    expect(Object.keys(TOPIC_FR).length).toBeGreaterThan(500)
    expect(topicLabel('Net present value', 'fr')).toBe('Valeur actuelle nette (VAN)')
    expect(topicLabel('Net present value', 'en')).toBe('Net present value')
    expect(topicLabel('Unknown topic', 'fr')).toBe('Unknown topic')
  })
})
