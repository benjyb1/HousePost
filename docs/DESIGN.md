# Housepost design reference

Where the look of the site lives, so a design change lands in the right place
first time. The guardrails are in `/CLAUDE.md`; the step-by-step for trying a
design is the `try-a-design` skill (`.claude/skills/try-a-design/SKILL.md`).

The current look is **Paper** (live since 23 Nov 2026): warm off-white pages,
navy buttons and dark sections, orange only for a targeted home, Hanken
Grotesk, little text.

## How the look is built

1. **Tokens.** Every colour, the fonts, the corner scale and the heading weight
   are CSS variables in `app/globals.css`. Components use only these.
2. **Themes.** A file in `themes/` sets those variables. `themes/paper.ts` is
   Paper; `themes/index.ts` lists all themes and says which is live
   (`LIVE_THEME`). The other themes there are the 23 Nov colour previews:
   Green and brass, Charcoal and yellow, Night.
3. **The Design panel** (`components/design-panel/`) shows on preview links and
   local dev only. It switches themes and edits tokens live, and copies a link
   (`?look=...`) that reopens the same look.

### Tokens

| Token | Paper | Used for |
|---|---|---|
| `--color-paper` | `#f6f4ef` | page background |
| `--color-paper-hi` | `#fdfcf9` | cards, boxes, dialogs |
| `--color-paper-soft`, `--color-paper-mid` | `#f3eee5`, `#f1ebe0` | hover, tabs |
| `--color-linen`, `--color-oat`, `--color-oat-deep` | | panels, pressed tabs |
| `--color-line`, `-line-2`, `-line-3` | `#e3dacb` … | borders, light to dark |
| `--color-ink`, `-ink-2`, `-ink-3`, `-muted` | `#1c2420` … | text, strongest to faintest |
| `--color-error` | `#8a3324` | error text |
| `--color-navy` (+ `-hi`, `-tint`, `-ink`) | `#0f1f3d` | buttons, links, selected states |
| `--color-band`, `--color-on-band`, `--color-on-navy-2` | navy, paper | hero and pricing sections and their text |
| `--color-logo` | `#132251` | the logo (house and lettering) |
| `--color-orange` (+ `-deep`, `-tint`) | `#ff7614` | a targeted home. Nothing else. |
| `--color-button-off` | `#e4ded2` | disabled buttons |
| `--color-track-0/1/2` | | Tracking progress bars |
| `--color-map-*` | | the drawn map on the homepage |
| `--font-body`, `--font-display` | Hanken Grotesk | text, headings |
| `--round` | `1` | multiplies every corner radius (0 square, 2 softer) |
| `--heading-weight` | `600` | headings |
| `--shadow-rgb`, `--scrim-rgb` | `40 30 15`, `8 16 32` | shadow and photo-overlay tints |

Tailwind classes exist for the colours (`bg-paper`, `text-ink`, `border-line`,
`bg-navy`…). The shadcn/ui names (`--primary`, `--background`, `--border`…)
point at these tokens, so `components/ui` follows a theme too.

Adding a colour: put it in `app/globals.css`, in `COLOUR_TOKENS` in
`themes/types.ts`, and in `themes/paper.ts`. `npx vitest run themes` checks the
three agree. Never hard-code hex in a component. (Exceptions on purpose: the
postcard artwork and editor, which print on white card, and the Design panel's
own fixed styling.)

The two maps read the tokens too. The homepage map (`MonthMap.tsx`) follows
live changes; the signed-in map (`LeadsMap.tsx`, MapLibre) picks them up when
the page reloads.

## Quick edit map: to change X, open Y

| To change… | Open |
|---|---|
| Colours, fonts, corners, heading weight | a theme in `themes/` (or `app/globals.css` for Paper's defaults) |
| Homepage sections, copy | `app/page.tsx`, `components/marketing/home/home.module.css` |
| Homepage hero word roller | `components/marketing/home/TradeRoller.tsx` |
| Homepage map animation | `components/marketing/home/MonthMap.tsx` |
| Homepage demo loop (the app mock) | `components/marketing/home/DemoLoop.tsx`, `demo.module.css` |
| "Try it yourself" postcode box | `components/marketing/home/TryIt.tsx` |
| Logo | `components/brand/Logo.tsx` |
| Public top bar, footer | `components/layout/PublicNav.tsx`, `SiteFooter.tsx` |
| Help, privacy, opt-out, houses-sold pages | `app/help`, `app/privacy`, `app/opt-out`, `app/houses-sold`, styled by `components/layout/public.module.css` |
| Sign-in and sign-up pages (look only) | `app/(auth)/auth.module.css` |
| Signed-in top bar | `components/portal/AppBar.tsx`, `appbar.module.css` |
| Signed-in page headers and buttons | `components/portal/page-chrome.module.css` |
| Home (list + map + filters) | `components/portal/home/HomeClient.tsx`, `Picker.tsx`, `LeadsMap.tsx`, `home.module.css` |
| Designs (postcard designs) | `app/(portal)/postcards/design/page.tsx`, `components/postcards/` |
| Tracking (sent cards, in batches) | `components/portal/tracking/TrackingBatches.tsx`, `tracking.module.css` |
| Account | `components/portal/account/*`, `account.module.css` |
| Notifications | `components/portal/notifications/*` |
| Buttons, inputs, dialogs, toasts | `components/ui/` |
| Emails | `lib/email/resend.ts` (wording only) |

Old pages that now redirect: `/leads` → Home (`/dashboard`), `/settings` and
`/billing` → Account. `components/layout/Sidebar.tsx` and
`components/leads/LeadsTable.tsx` belong to the old site and aren't shown.

## Pages and how to see them

**Public, no login:** `/`, `/help`, `/houses-sold`, `/opt-out`, `/privacy`,
`/login`, `/signup`, `/forgot-password`.

**Signed in:** Home `/dashboard`, Designs `/postcards/design`, Tracking
`/postcards`, Account `/account`, `/notifications`. On a preview, log in with
your own account. Previews use the live database and live payment and printing
keys, so don't send or pay from one.

**Admin** (`/admin`) isn't design work.

## Rules of thumb

- Phones matter: check 390px wide (Design panel → Phone view). Nothing should
  overflow sideways.
- Icons: `lucide-react`.
- Photos on marketing pages only, never in the signed-in app.
- No pill badges, no rows of big stat numbers, plain UK English copy.
