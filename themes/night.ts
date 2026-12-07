import type { Theme } from './types'

/** From the 23 Nov colour previews: dark navy pages, cream buttons. */
export const night: Theme = {
  id: 'night',
  name: 'Night',
  note: 'Dark navy pages with cream buttons and text.',
  dark: true,
  colours: {
    paper: '#0e1626', 'paper-hi': '#152036', 'paper-soft': '#1a263d', 'paper-mid': '#1d2a42',
    linen: '#121c30', oat: '#2a3854', 'oat-deep': '#33425f',
    line: '#24314a', 'line-2': '#36465f', 'line-3': '#4a5a76',
    ink: '#eceae4', 'ink-2': '#a6afbe', 'ink-3': '#5f6b80', muted: '#7d8799', error: '#f08a76',
    navy: '#efe9dc', 'navy-hi': '#ffffff', 'navy-tint': '#22304b', 'navy-ink': '#c9d4ea', 'on-navy-2': '#b3bdd0', logo: '#efe9dc',
    band: '#1a2945', 'on-band': '#efe9dc',
    orange: '#ff7a1a', 'orange-deep': '#e0620a', 'orange-tint': '#33241a',
    'button-off': '#26334b', 'track-0': '#2d3b57', 'track-1': '#5e7097', 'track-2': '#9fb0d0',
    'map-ground': '#111a2c', 'map-block': '#16213a', 'map-building': '#1c2945', 'map-park': '#173226', 'map-tree': '#1f3a2c',
    'map-road': '#2a3955', 'map-road-edge': '#33435f', 'map-house': '#34435e',
    shelf: '#3a3226', 'shelf-edge': '#2b251c',
  },
  tints: { shadow: '0 0 0', scrim: '6 10 20' },
}
