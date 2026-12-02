import type { Theme } from './types'

/** From the 23 Nov colour previews: near-black with a yellow highlight. */
export const charcoalYellow: Theme = {
  id: 'charcoal-yellow',
  name: 'Charcoal and yellow',
  note: 'Cool greys, charcoal buttons, yellow for targeted homes.',
  colours: {
    paper: '#f4f4f1', 'paper-hi': '#ffffff', 'paper-soft': '#ecece8', 'paper-mid': '#e6e6e2',
    linen: '#ebebe7', oat: '#e0e0da', 'oat-deep': '#d4d4ce',
    line: '#deded8', 'line-2': '#c6c6bf', 'line-3': '#b0b0a8',
    ink: '#161718', 'ink-2': '#54575b', 'ink-3': '#b0b0aa', muted: '#8c8f92',
    navy: '#1c1e21', 'navy-hi': '#000000', 'navy-tint': '#e7e8ea', 'navy-ink': '#1c1e21', 'on-navy-2': '#c9cbce', logo: '#1c1e21',
    band: '#1c1e21', 'on-band': '#f4f4f1',
    orange: '#ffc400', 'orange-deep': '#d9a300', 'orange-tint': '#fff5cc',
    'button-off': '#e1e1dc', 'track-0': '#d6d8db', 'track-1': '#9da1a7', 'track-2': '#585c62',
    'map-ground': '#fbfbf9', 'map-block': '#ececea', 'map-building': '#e1e1dd', 'map-park': '#d8e5cf', 'map-tree': '#c9d9bd',
    'map-road': '#ffffff', 'map-road-edge': '#d6d6d0', 'map-house': '#c8c8c3',
  },
  tints: { shadow: '20 20 22', scrim: '14 15 17' },
}
