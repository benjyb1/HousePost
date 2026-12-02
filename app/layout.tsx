import type { Metadata } from 'next'
import { Hanken_Grotesk } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import { DesignPanel } from '@/components/design-panel/DesignPanel'
import { LIVE_THEME, getTheme } from '@/themes'
import { googleFontUrl, resolveTheme, themeCss, themeFonts } from '@/themes/compile'
import './globals.css'

// Loaded as a variable font with no `weight` list: an explicit weight list
// makes Google serve per-weight "l/font?kit=" files, which breaks the Vercel
// Turbopack build.
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', display: 'swap' })

// The live site's look comes from LIVE_THEME in themes/index.ts. Paper is the
// default in globals.css, so it needs nothing extra; any other theme is added
// as a small <style> block.
const liveBase = LIVE_THEME === 'paper' ? undefined : getTheme(LIVE_THEME)
const liveTheme = liveBase ? resolveTheme(liveBase) : null
const liveCss = liveTheme ? themeCss(liveTheme) : ''
const liveFonts = liveTheme ? themeFonts(liveTheme).flatMap((f) => googleFontUrl(f) ?? []) : []

// The Design panel exists only on Vercel preview links and in local dev, never
// on housepost.co.uk. EARLY_LOOK re-applies a look picked in the panel before
// the page paints, so moving between pages doesn't flash the live colours.
const designTools = process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'development'
const EARLY_LOOK = `try{var d=JSON.parse(localStorage.getItem('hp-look')||'null');if(d&&d.css){var s=document.createElement('style');s.id='hp-look';s.textContent=d.css;document.head.appendChild(s);(d.fonts||[]).forEach(function(h){var l=document.createElement('link');l.rel='stylesheet';l.href=h;l.setAttribute('data-hp-look','1');document.head.appendChild(l)})}}catch(e){}`

// Pages set a short title ("Sign in", "Account") and the template adds the
// brand. The homepage sits in this same segment, so the template doesn't touch
// its title. Relative URLs below resolve against metadataBase, and './' means
// "this page's own path", so every page gets its own canonical and og:url.
// og:title and og:description are left out on purpose: Next fills them from
// each page's own title and description.
export const metadata: Metadata = {
  metadataBase: new URL('https://www.housepost.co.uk'),
  title: { default: 'Housepost', template: '%s | Housepost' },
  description: 'Automated UK property lead generation and postcard dispatch',
  alternates: { canonical: './' },
  openGraph: {
    type: 'website',
    siteName: 'Housepost',
    locale: 'en_GB',
    url: './',
    images: [
      {
        url: '/home/og.jpg',
        width: 1200,
        height: 630,
        alt: 'Aerial view of terraced streets in an English town',
      },
    ],
  },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`scroll-smooth ${hanken.variable}`}>
      <head>
        {liveFonts.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {liveCss && <style id="hp-live-theme" dangerouslySetInnerHTML={{ __html: liveCss }} />}
        {designTools && <script dangerouslySetInnerHTML={{ __html: EARLY_LOOK }} />}
      </head>
      <body className="font-sans">
        {children}
        <Toaster richColors position="top-right" />
        {designTools && <DesignPanel />}
      </body>
    </html>
  )
}
