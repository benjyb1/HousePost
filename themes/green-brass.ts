import type { Theme } from './types'

/** From the 23 Nov colour previews: deep green with a brass highlight. */
export const greenBrass: Theme = {
  id: 'green-brass',
  name: 'Green and brass',
  note: 'Deep green in place of navy, brass for targeted homes.',
  colours: {
    paper: '#f2f2ec', 'paper-hi': '#fbfbf7', 'paper-soft': '#eaece1', 'paper-mid': '#e3e6d9',
    linen: '#e7e9de', oat: '#dcdfcf', 'oat-deep': '#d0d4c3',
    line: '#dadccf', 'line-2': '#c1c5b2', 'line-3': '#aab09a',
    ink: '#18221d', 'ink-2': '#4e5a53', 'ink-3': '#a9ad9f', muted: '#8a928b',
    navy: '#1e3b2e', 'navy-hi': '#142a20', 'navy-tint': '#e0eae3', 'navy-ink': '#1b3a2b', 'on-navy-2': '#cfdcd3', logo: '#1e3b2e',
    band: '#1e3b2e', 'on-band': '#f2f2ec',
    orange: '#e3a21a', 'orange-deep': '#b88010', 'orange-tint': '#faf0d4',
    'button-off': '#dfe1d5', 'track-0': '#cfdcd3', 'track-1': '#94ae9f', 'track-2': '#4d7261',
    'map-ground': '#fafaf5', 'map-block': '#eaece2', 'map-building': '#dfe1d6', 'map-park': '#d2e3c4', 'map-tree': '#bfd6ac',
    'map-road': '#f3efe1', 'map-road-edge': '#dcd5bd', 'map-house': '#c5c8bb',
  },
  tints: { shadow: '20 30 22', scrim: '10 22 16' },
}
