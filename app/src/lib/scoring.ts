import type { Card } from '../content/types'

export type Response =
  | { kind: 'choice'; indexes: number[] }
  | { kind: 'numeric'; raw: string }

/** En dessous de cette valeur attendue, « 1,125 » se lit 1.125 (virgule décimale) et non 1125. */
export const AMBIGUOUS_COMMA_DECIMAL_BELOW = 100

/**
 * Lit une saisie numérique tolérante : "1,234.5", "1 234,5", "0,909", "$-260", "(260)", "12%".
 * Une seule virgule suivie de 3 chiffres (« 1,125 ») est ambiguë : décimale (format FR) si la valeur
 * attendue `expected` est < 100 en valeur absolue, séparateur de milliers sinon (ou si `expected` est inconnu).
 * Retourne null si illisible.
 */
export function parseNumeric(raw: string, expected?: number): number | null {
  let s = raw.trim().replace(/[$€£%\s  ]/g, '')
  if (!s) return null
  let neg = false
  if (/^\(.*\)$/.test(s)) {
    neg = true
    s = s.slice(1, -1)
  }
  s = s.replace(/^[−–]/, '-')
  if (s.startsWith('-')) {
    neg = !neg
    s = s.slice(1)
  }
  if (s.startsWith('+')) s = s.slice(1)
  const hasDot = s.includes('.')
  const hasComma = s.includes(',')
  if (hasDot && hasComma) {
    // le dernier séparateur est le séparateur décimal
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (hasComma) {
    // "1,234" (milliers) vs "12,5" / "0,909" (décimal FR)
    const commas = s.split(',').length - 1
    let thousands = /^\d{1,3}(,\d{3})+$/.test(s)
    if (thousands && commas === 1) {
      const intPart = s.slice(0, s.indexOf(','))
      const smallExpected = expected !== undefined && Number.isFinite(expected) && Math.abs(expected) < AMBIGUOUS_COMMA_DECIMAL_BELOW
      if (intPart === '0' || smallExpected) thousands = false
    }
    if (thousands) s = s.replace(/,/g, '')
    else if (commas === 1) s = s.replace(',', '.')
    else return null
  }
  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return neg ? -n : n
}

export function isNumericCorrect(value: number | null, expected: number, tolerance = 0): boolean {
  if (value === null) return false
  const tol = Math.max(0, tolerance) + 1e-9 * Math.max(1, Math.abs(expected))
  return Math.abs(value - expected) <= tol
}

export function sameSet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false
  const s = new Set(a)
  return b.every((x) => s.has(x)) && s.size === a.length
}

export function checkAnswer(card: Card, r: Response | null | undefined): boolean {
  if (!r) return false
  if (card.type === 'numeric') {
    if (r.kind !== 'numeric') return false
    return isNumericCorrect(parseNumeric(r.raw, card.answer[0]), card.answer[0], card.tolerance ?? 0)
  }
  if (r.kind !== 'choice') return false
  return sameSet(r.indexes, card.answer)
}

export function isAnswered(r: Response | null | undefined): boolean {
  if (!r) return false
  return r.kind === 'numeric' ? r.raw.trim() !== '' : r.indexes.length > 0
}

export function formatNumber(n: number, unit?: string): string {
  const s = n.toLocaleString('en-GB', { maximumFractionDigits: 4 })
  if (!unit) return s
  if (unit === '$' || unit === '£' || unit === '€') return n < 0 ? `−${unit}${s.slice(1)}` : `${unit}${s}`
  return `${s} ${unit}`
}
