import { describe, expect, it } from 'vitest'
import { isDeleteConfirmed } from './account'

describe('confirmation de suppression du compte', () => {
  it('exige le mot SUPPRIMER (casse et espaces tolérés)', () => {
    expect(isDeleteConfirmed('SUPPRIMER')).toBe(true)
    expect(isDeleteConfirmed(' supprimer ')).toBe(true)
    expect(isDeleteConfirmed('SUPPRIME')).toBe(false)
    expect(isDeleteConfirmed('')).toBe(false)
  })
})
