/**
 * Plume colours, sampled from brand/plume/plume-source.png (tuxedo kitten).
 * Kept in one place so the art and any future marketing export stay in sync.
 */
export const PLUME_COLORS = {
  fur: '#2C2828', // warm near-black (head, back, flanks)
  furHi: '#423B3B', // soft sheen on the black fur
  furDeep: '#1F1C1C', // shadows inside the black fur
  earIn: '#897B7A', // grey taupe inside the ears
  earTuft: '#2C2828',
  line: '#6F6564', // fine grey lines on the forehead (also her brows)
  cream: '#FBF6EE', // muzzle, chest, front legs, tail tip
  creamShade: '#E9E1DB', // haunches, chest shading
  outline: '#DCD2CB', // soft contour of the cream fur on light backgrounds
  toe: '#DED5CE',
  pad: '#E9A3A2',
  shadow: '#2A2030', // cool tone for drop shadows, always used with low opacity
  eye: '#FEFEFE',
  pupil: '#1D2536', // midnight blue
  nose: '#1C1819',
  noseHi: '#5B5152',
  whisker: '#F6F0E8',
  closedEye: '#F1EAE2', // closed / happy eyes drawn light on the black fur
  mouth: '#7A3340',
  tongue: '#F08A8C',
  blush: '#F48FA6',
} as const
