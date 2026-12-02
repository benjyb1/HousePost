---
name: try-a-design
description: Use whenever someone wants to change or try out how the Housepost website looks - colours, fonts, a colour scheme, a whole new style or theme, restyling a page or section, or "make me a preview I can send Benjy". Often this is Freddie, who isn't a developer. Covers the Design panel on preview links, adding a theme in themes/, deeper restyles, what is off limits, and how to finish with a preview link.
---

# Try a design

Housepost's look is set up so it can be tried and changed safely:

- Every colour, font, corner and heading weight on the site is a CSS variable in
  `app/globals.css`. Components only use those variables.
- A **theme** in `themes/` sets those variables. Paper (`themes/paper.ts`) is the
  live look. `LIVE_THEME` in `themes/index.ts` says which theme the real site uses.
- On **preview links** (Vercel builds one for every pull request, plus the
  standing design preview below) a **Design** button sits in the bottom-right
  corner. It switches between themes and lets anyone change colours, fonts,
  corners and heading weight live, check a phone-sized view, and copy a link
  that opens the preview with that exact look. It never appears on
  housepost.co.uk.

Standing design preview (always the latest live code, with the Design button):
https://freddie-postmate-git-design-benjaminbream-4502s-projects.vercel.app

## Who you're probably helping

Freddie co-runs Housepost. He isn't technical. Do all the git and GitHub work
yourself, never ask him to run a command or read code, and reply in plain
English. End every job with one or two sentences on what changed and the
preview link. Benjy reviews everything before it goes live.

## Pick the route

1. **Just colours, fonts, corners or heading weight, to look at or send to
   Benjy.** No code. Tell him to open the standing design preview, press
   Design, and use "Copy link to this look" when he likes it. If he pastes you
   a look from "Copy for my Claude", go to route 2.
2. **Save a look as a named theme, or build a scheme from a brief or a
   reference site.** Add a theme file (below) and open a pull request.
3. **Deeper changes**: a different type scale, a new button style, a section
   laid out differently, a restyled page. Edit the components and CSS modules
   (map in `docs/DESIGN.md`) on a branch and open a pull request. If the change
   should be switchable rather than replace Paper, put it in a theme's `css`
   field instead.

## Adding a theme

1. Copy `themes/green-brass.ts` to `themes/<id>.ts`. Give it a short kebab-case
   `id`, a `name` people will see, and a one-line `note`.
2. Set `colours`. Keys are listed in `themes/types.ts`; any you leave out keep
   Paper's value. Use hex. Keep these meanings:
   - `orange` is the highlight for **targeted homes only**. Don't use it for
     anything else.
   - `navy` is buttons and links; `band` / `on-band` are the big dark sections
     (hero, pricing) and their text. They can differ.
   - Text must stay readable: `ink` and `ink-2` on `paper`, and `on-band` on
     `band`, at a contrast ratio of at least 4.5:1.
3. `fonts`: `body` and `headings` take a Google Fonts family name ("Fraunces")
   for previews. A font can't go live like that (see "Going live").
4. `shape`: `corners` (0 square, 1 Paper, 2 softer) and `headingWeight`
   (400 to 700).
5. For a dark theme set `dark: true` and `tints.shadow` to `'0 0 0'`.
6. For anything tokens can't do, add `css`. It only applies while the theme
   is on. Start each selector with `html ` so it beats the page's own styles,
   for example `html h1, html h2 { text-transform: uppercase; }`. CSS module
   class names on the built site look like `home-module__x1y2z3__strap`, so
   target them with `[class*="__strap"]`, and check the name in the page first.
7. Add it to `THEMES` in `themes/index.ts`. **Don't change `LIVE_THEME`.**
8. Run `npx vitest run themes`. The test rejects bad colour values and unknown
   tokens.
9. Open the pull request (below). The preview opens straight on the theme with
   `?look=<id>` on the end of the link.

## Deeper restyles

- Read `docs/DESIGN.md` for where each page and piece lives.
- No hard-coded colours. If you need a new one, add it in three places:
  `--color-<name>` in `app/globals.css`, the name in `COLOUR_TOKENS` in
  `themes/types.ts`, and the value in `themes/paper.ts`. The test checks the
  three match. Then every theme and the Design panel can set it.
- Headings use `var(--font-display)` and `var(--heading-weight)`; body text uses
  `var(--font-sans)`. Corners use `calc(<n>px * var(--round))`.
- Check the result at desktop width and at 390px (the Design panel's Phone view).

## What's off limits

Restyle anything, but never change how these behave (ask Benjy first):
`app/api/**`, `lib/stripe/**`, `lib/postcards/**`, `lib/leads/**`,
`lib/supabase/**`, `app/(auth)/**` logic, `app/auth/**`, `proxy.ts`,
`supabase/migrations/**`, cron jobs. You can change how those pages *look*;
leave request/response logic, prices, statuses and SQL alone. Never commit keys
or `.env` files.

**Previews use the live database and the live payment and printing accounts.**
Signing in on a preview signs in to the real account. Look, don't send: never
press Send, buy or pay on a preview.

## Opening the pull request and getting the link

1. Branch from `main` (`freddie/<short-description>`), commit, push, open a pull
   request describing the change in plain words with a screenshot.
2. `npm run build` must pass and `npx eslint app lib components themes` must
   show 0 errors.
3. Vercel comments on the pull request with a **Preview** link within a couple
   of minutes (`gh pr view <number> --comments`). Open it yourself and check it
   before sending it on.
4. Send Freddie the link (with `?look=<id>` for a theme). Benjy reviews and
   merges. You can't merge into `main`: it needs Benjy's approval.

## Going live (Benjy's call)

A theme goes live when Benjy approves a pull request that sets `LIVE_THEME` to
it. Before that, any font that isn't Hanken Grotesk is loaded with `next/font`
in `app/layout.tsx` (with a `variable`, like Hanken) and the theme's font set to
`var(--font-<name>)`, so the live site doesn't fetch fonts from Google.

## Taste notes from Benjy's reviews

- Paper is the current look: warm off-white, navy, orange only for targeted
  homes, Hanken Grotesk, very little text.
- What Freddie asks for wins over any design skill's own ideas.
- He rejects: rows of big stat numbers at the top of pages, pill-shaped
  badges, gimmicky animation, and copy that sounds AI-written.
- UK English everywhere (colour, organise).
