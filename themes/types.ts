/**
 * A theme is one complete look for the site: colours, fonts, corner shape and
 * heading weight, plus optional extra CSS for anything deeper.
 *
 * Every colour key below is a CSS variable in app/globals.css (`paper` is
 * `--color-paper`, and so on). The components only ever use these variables,
 * so a theme repaints the whole site without touching a component.
 */
export const COLOUR_TOKENS = [
  // surfaces
  'paper', 'paper-hi', 'paper-soft', 'paper-mid', 'linen', 'oat', 'oat-deep',
  // lines
  'line', 'line-2', 'line-3',
  // text
  'ink', 'ink-2', 'ink-3', 'muted', 'error',
  // main colour (navy in Paper)
  'navy', 'navy-hi', 'navy-tint', 'navy-ink', 'on-navy-2', 'logo',
  // big dark sections (hero, pricing): navy in Paper, can differ from the buttons
  'band', 'on-band',
  // highlight (light blue in Paper since 7 Dec 2026, still named orange: a targeted home, nothing else)
  'orange', 'orange-deep', 'orange-tint',
  // buttons and tracking
  'button-off', 'track-0', 'track-1', 'track-2',
  // the drawn map on the homepage
  'map-ground', 'map-block', 'map-building', 'map-park', 'map-tree', 'map-road', 'map-road-edge', 'map-house',
  // the wooden shelf the example postcard stands on, in the homepage hero
  'shelf', 'shelf-edge',
] as const

export type ColourToken = (typeof COLOUR_TOKENS)[number]

export type Theme = {
  /** Short id used in links (?look=green-brass) and in themes/index.ts. */
  id: string
  /** The name people see in the Design panel. */
  name: string
  /** One line on what the look is going for. */
  note?: string
  /** Colours by token. Leave a token out and it keeps Paper's value. */
  colours: Partial<Record<ColourToken, string>>
  /**
   * Fonts. Either a Google Fonts family name ("Fraunces"), which previews load
   * from Google, or a CSS value such as "var(--font-fraunces)" for a font
   * loaded with next/font in app/layout.tsx (do that before a font goes live).
   */
  fonts?: { body?: string; headings?: string }
  shape?: {
    /** Scales every rounded corner: 0 square, 1 as Paper, 2 twice as round. */
    corners?: number
    /** 400 regular to 700 bold. Paper uses 600. */
    headingWeight?: number
  }
  /** Shadow and photo-overlay tints as "r g b" (Paper: "40 30 15", "8 16 32"). */
  tints?: { shadow?: string; scrim?: string }
  /** True for dark looks, so browser scrollbars and form controls go dark too. */
  dark?: boolean
  /**
   * Extra CSS, only applied while this theme is on. For deeper changes than
   * tokens allow: uppercase headings, underlined links, square photos. Start
   * selectors with `html ` so they beat the page's own styles.
   */
  css?: string
}
