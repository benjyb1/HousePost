# Housepost — working notes for Claude

Housepost is a UK property-leads tool: it finds recently-sold homes near a
tradesperson's or agent's office (from HM Land Registry data) and posts them a
personalised postcard. Next.js 16 (App Router), React 19, TypeScript, Tailwind
v4, shadcn/ui, Supabase (auth + Postgres), Stripe (billing), Resend (email),
Stannp (postcard print/post). Hosted on Vercel.

## How to work here (read this first)

1. **Never commit to `main` directly.** Make a branch, commit there, open a pull
   request. Vercel builds a **preview deployment** for every PR — open that URL
   to see your change live before it's merged. That preview is how you check
   design work. `main` is locked by a GitHub ruleset: a pull request needs
   Benjy's approval before it can merge (Benjy, as admin, can bypass it; from
   his own sessions merge with `gh pr merge <n> --merge --admin`).
   `.github/CODEOWNERS` makes him the reviewer on every pull request.
2. **Never commit secrets.** All keys live in Vercel and Supabase, never in the
   repo. `.env.local` is gitignored — don't add it, don't paste keys into any
   file, don't print key values.
3. **`npm run build` must pass** before you open a PR. Keep `npx eslint` clean
   (0 errors).
4. Use **UK English** everywhere users can read (colour, organise, personalise).
5. Write like a person, not an AI. No inflated adjectives, no "delve / crucial /
   landscape / testament", no rule-of-three padding, no em-dash pile-ups. Vary
   sentence length, be plain, have an opinion. This applies to marketing copy,
   UI text and emails.

## If you're helping a non-developer make a design change

Some people working here (e.g. Freddie) just want the design changed and do not
want to see git, branches, code diffs, or GitHub. When that's the case:

- **Do all the git/GitHub yourself** — create the branch, commit, push, open the
  pull request. Never ask them to run a git command, name a branch, or read a
  diff, and don't paste raw code or diffs at them.
- **Reply in plain English.** End each task with one or two sentences on what
  changed and the **Vercel preview link** — nothing else.
- **They review on the preview link, not in code.** If they want tweaks,
  iterate and update the same PR/preview. When they're happy, tell them it's
  with Benjy: only he can approve a merge into `main`. Never try to get round
  that.
- **Still never push straight to `main`** — always go through the PR + preview,
  so a change can't hit the live site unseen. The PR is invisible plumbing to
  them; keep it that way, but keep it.

## Trying looks: themes and the Design panel

Follow the **`try-a-design` skill** (`.claude/skills/try-a-design/SKILL.md`)
for any design job. In short:

- Every colour, font, corner and heading weight is a token in
  `app/globals.css`. A theme in `themes/` sets them; `LIVE_THEME` in
  `themes/index.ts` is what housepost.co.uk shows (Paper). Only Benjy changes
  `LIVE_THEME`.
- Preview links show a **Design** button (bottom right) that switches themes,
  edits colours/fonts/corners live, has a phone view and copies a shareable
  `?look=` link. It never shows in production.
- The standing design preview, always the latest `main` (kept in step by
  `.github/workflows/design-preview.yml`):
  https://freddie-postmate-git-design-benjaminbream-4502s-projects.vercel.app
- Freddie's plain-English guide is `docs/FREDDIE-START-HERE.md`.

## Making design changes via Claude Design (for non-developers)

If you're working from a mockup made in **Claude Design**: Claude Design creates
the look, but it does **not** change this live site by itself. Turn it into a
real change with **Claude Code on the web** (claude.ai/code) — no local setup:

1. Design the change in Claude Design (it can read this repo's colours, fonts
   and components so mockups match the real site).
2. Open claude.ai/code, pick this repo, and ask it to implement the design —
   e.g. "restyle the homepage hero to match this Claude Design: <link/description>".
3. It edits the code and opens a **pull request**. Open the Vercel preview link
   on that PR to see it live, tweak by replying, then merge when happy.

Follow the same boundaries below — restyle freely, don't change how the money,
auth, database or compliance code behaves.

## What's safe to change (design & content — go ahead)

- **Themes:** anything in `themes/` except `LIVE_THEME`.
- **Pages & layout:** `app/page.tsx` (homepage), `app/help/`, `app/houses-sold/`,
  `app/opt-out/`, `app/privacy/`, and the portal pages under `app/(portal)/`
  (Home `/dashboard`, Designs `/postcards/design`, Tracking `/postcards`,
  Account `/account`, `/notifications`).
- **Components:** anything in `components/` — especially `components/marketing/`,
  `components/portal/`, `components/layout/` (public nav, footer) and the
  shadcn/ui primitives in `components/ui/`.
- **Styling:** `app/globals.css`, Tailwind classes, spacing, colour, type.
- **Copy:** headings, body text, button labels, email wording in
  `lib/email/resend.ts`.

## What NOT to touch for a design job (ask Benjy first)

These are the money, delivery, auth and data paths. A "make it look nicer" task
should never change how they behave:

- `app/api/postcards/**`, `lib/stripe/**`, `lib/postcards/**` — charging,
  refunds, the postcard send/hold/cancel pipeline, the monthly spend cap.
- `app/(auth)/**`, `app/auth/**`, `proxy.ts`, `lib/supabase/**` — login,
  sign-up, password reset, session handling.
- `supabase/migrations/**` — database schema. Never edit or add migrations for a
  design task.
- `app/api/cron/**`, `lib/leads/**` (suppression / opt-out screening),
  `app/api/opt-out/` logic — compliance and scheduled jobs.

You can restyle the *pages* that use these (e.g. make the send modal prettier),
just don't change the request/response logic, amounts, statuses or SQL.

## Design system

- **All colours are tokens**, defined in `app/globals.css` under `@theme`
  (full table in `docs/DESIGN.md`). Use them (`bg-paper`, `text-ink`,
  `border-line`, `bg-navy`…), never hard-coded hex. A new colour goes in
  `globals.css`, `themes/types.ts` and `themes/paper.ts`; `npx vitest run themes`
  checks they agree.
  - Buttons, including "Send", use navy (the `Button` default or `bg-navy`).
    No lighter blues on buttons (fix list Sept 2026, 3.1).
  - The accent (`--color-orange`, light blue #7bc9ed since 7 Dec 2026, name
    kept) means a targeted home and nothing else. Use `--color-orange-deep`
    for its edges and any large text; the light blue is too pale for small text.
- **Fonts and shape:** headings use `var(--font-display)` and
  `var(--heading-weight)`; corners use `calc(<n>px * var(--round))`.
- **Components:** prefer the shadcn/ui primitives already in `components/ui`
  (Button, Card, Input, Badge, Checkbox, Label). Match existing patterns.
- **Icons:** `lucide-react`.
- **Dark looks:** the Night theme in `themes/` is dark. If you add colours,
  check them in Paper and Night.
- **Responsive:** the app is used on phones. Check ~390px width — tables scroll,
  rows stack, nothing overflows.

## Running it locally (optional)

Design tweaks usually don't need a local server — push a branch and use the
Vercel PR preview. If you do want to run it, you'll need the env vars from Benjy
in a local `.env.local`, then `npm install` and `npm run dev`. Without those,
pages that need Supabase/Stripe won't fully load.

## Before you open a PR

- `npm run build` passes.
- `npx eslint app lib components themes` shows 0 errors.
- You looked at the change on the Vercel preview (or locally) — desktop **and**
  ~390px phone width.
- The PR description says what you changed and includes a screenshot for visual
  changes.

## When something fails in production (where to look)

Freddie can open preview links but not the Vercel dashboard or logs, and the
claude.ai Vercel/Supabase connectors are often pointed at the wrong account or
project. These are the paths that work:

- **Postcard failures:** from the app's admin panel, `/admin/ops` shows the print
  balance, every failed or delayed card with its raw error, and stuck jobs. Try
  there first. The full runbook is in `docs/OPERATIONS.md`.
- **Cron responses:** the release/poll/retention crons are fired by pg_cron via
  pg_net, which keeps each HTTP response body for about six hours in
  `net._http_response`. The release cron's `reasons[]` array carries the exact
  per-card error. Query it with the Supabase Management API using the
  `SUPABASE_ACCESS_TOKEN` from `.env.local` (never print the token).
- **Vercel runtime logs:** the Vercel CLI is logged in locally (`vercel ls
  freddie-postmate --prod`, `vercel env ls production`). If the claude.ai Vercel
  connector returns 403, use the CLI, do not keep retrying the connector.
- **Supabase connector:** the repo's `.mcp.json` defines `housepost-supabase`,
  pointed at the production project (PostcardMonthly, `dgscubksafqxpccjsqis`).
  A `supabase` server inherited from a parent directory points at a different,
  unrelated project. Use `housepost-supabase`.
- **Print balance:** `GET https://api-eu1.stannp.com/v1/accounts/balance` with
  the Stannp key as the Basic-auth username. A live order fails with
  `Insufficient funds` when this is below the card cost (about £0.96 per A6).
