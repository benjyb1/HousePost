// The two typefaces the card designs print in: Hanken Grotesk (the site's own
// face) and Instrument Serif. Both are open-licence (SIL OFL) and served from
// public/fonts/cards, so nothing is fetched from Google.
//
// On screen the faces come from @font-face rules in app/globals.css. A print
// file is a card SVG drawn onto a canvas, and an SVG drawn as an image can't
// load anything from outside itself, so at export the same font files are
// embedded in the SVG as data URLs (embedFontCss). Screen and print use the
// same files, which is why the text breaks in the same places in both.

export const CARD_SANS = "'HP Card Sans', 'Hanken Grotesk', Helvetica, Arial, sans-serif"
export const CARD_SERIF = "'HP Card Serif', 'Instrument Serif', Georgia, 'Times New Roman', serif"

const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'
const LATIN_EXT =
  'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF'

export const CARD_FONT_FILES = [
  { family: 'HP Card Sans', weight: '400 700', file: '/fonts/cards/hanken-latin.woff2', range: LATIN },
  { family: 'HP Card Sans', weight: '400 700', file: '/fonts/cards/hanken-latin-ext.woff2', range: LATIN_EXT },
  { family: 'HP Card Serif', weight: '400', file: '/fonts/cards/instrument-serif-latin.woff2', range: LATIN },
  { family: 'HP Card Serif', weight: '400', file: '/fonts/cards/instrument-serif-latin-ext.woff2', range: LATIN_EXT },
] as const

function faceRule(f: (typeof CARD_FONT_FILES)[number], src: string): string {
  return `@font-face{font-family:'${f.family}';src:url(${src}) format('woff2');font-weight:${f.weight};font-style:normal;unicode-range:${f.range}}`
}

let embedded: Promise<string> | null = null

/** The @font-face rules with each file inlined as a data URL. Browser only; cached. */
export function embedFontCss(): Promise<string> {
  if (!embedded) {
    embedded = Promise.all(
      CARD_FONT_FILES.map(async (f) => {
        const res = await fetch(f.file)
        if (!res.ok) throw new Error('Could not load the card fonts')
        const bytes = new Uint8Array(await res.arrayBuffer())
        let bin = ''
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
        return faceRule(f, `data:font/woff2;base64,${btoa(bin)}`)
      })
    )
      .then((rules) => rules.join(''))
      .catch((err) => {
        embedded = null
        throw err
      })
  }
  return embedded
}

/** Wait until the page has the card faces, so the first drawn cards don't use a fallback. */
export async function cardFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all([
    document.fonts.load("400 40px 'HP Card Sans'"),
    document.fonts.load("700 40px 'HP Card Sans'"),
    document.fonts.load("400 40px 'HP Card Serif'"),
  ]).catch(() => undefined)
}
