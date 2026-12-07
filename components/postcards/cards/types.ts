// Types for the card designs (the eight drawn designs added in Dec 2026).

/** A ready-made colour pair: background, text, accent, plus each drawing's own colours. */
export type Palette = {
  /** Name shown under the swatch. */
  n: string
  bg: string
  ink: string
  acc: string
  /** A deeper shade used for the back headline and contact line. */
  deep: string
} & Record<string, string>

/** The words on a card. Every field is the user's own text. */
export interface CardWords {
  /** Front headline. */
  head: string
  /** Area the business covers, a small line on the front. */
  area: string
  /** Business name. */
  biz: string
  /** Back headline. */
  bhead: string
  /** Back message. */
  msg: string
  /** The person's name, signed on the back. */
  name: string
  phone: string
  web: string
}

export type CardField = keyof CardWords

/** Everything about a card that isn't a picture. Stored in the design's sidecar. */
export interface CardValues extends CardWords {
  /** Index into the design's palettes, or 'custom' for the user's own colour. */
  palette: number | 'custom'
  /** The user's own colour, as #rrggbb, when palette is 'custom'. */
  custom?: string
}

/** A picture placed on the card: an href (an object URL on screen, a data URL in print) and its size. */
export interface CardImage {
  href: string
  w: number
  h: number
}

export interface CardAssets {
  logo?: CardImage | null
  photo?: CardImage | null
}

export interface RenderOptions {
  /** 'edit' adds click targets and shows empty fields as faint placeholders. */
  mode?: 'print' | 'edit' | 'view'
  /** Draw a pretend stamp and address on the back (screen only, never printed). */
  mock?: boolean
  /** Prefix for ids inside the SVG, so two cards on one page never share a gradient. */
  uid?: string
  /** @font-face rules to embed (print files only). */
  fontCss?: string
}

export interface CardDesign {
  id: string
  name: string
  family: 'serif' | 'sans'
  /** Which palette colour the "your own colour" swatch replaces. */
  drive: string
  /** Default front and back headlines. */
  head: string
  bhead: string
  /** The photo slot's size on the card in px, for designs with one. A photo that covers it prints sharp. */
  photo?: { w: number; h: number }
  pals: Palette[]
  front: (v: CardValues, p: Palette, a: CardAssets, o: Required<Pick<RenderOptions, 'mode' | 'uid'>>) => string
}
