# obscuradp.org

The public website for Obscura DP. Built with Astro (static HTML, TypeScript islands, build-time KaTeX and SVG charts) and deployed to Cloudflare Workers with static assets. One server route, `/api/contact`, handles the contact form.

## Requirements

- Node 22.23.4 or newer (see `.node-version`).
- npm 9.6.5 or newer.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies. |
| `npm run dev` | Dev server at `http://localhost:4321`. |
| `npm run build` | Type-check (`astro check`) and build into `dist/`. |
| `npm run preview` | Serve the build with the Cloudflare runtime (`wrangler dev`). |
| `npm run deploy` | Deploy with Wrangler from your machine (`wrangler deploy`). |
| `npm run sync-data` | Copy the result JSON files from `../Experiment */results/` and `../benchmarks/results/site/` into `src/data/`. The copies are committed, so builds never depend on the parent folders. Re-run after new experiment results land. |
| `npm run check:data` | Fail if a committed copy in `src/data/` differs from its source. Runs in CI. |
| `npm run check:claims` | Check every registered number on the site against its result file (`../benchmarks/claims/`). Needs Python 3, no packages. Runs in CI. |
| `npm run og` | Re-render `public/og.png` (1200×630) from `scripts/og/template.html` with Playwright. |
| `npm run lint:copy` | Fail on em dashes and banned marketing words in site copy and built HTML. |
| `npm run check:contrast` | Check every text/background pair for WCAG AA. |
| `npm run check:pages` | Fail if a built page shows more words on arrival than its limit, or if any source file forces text into capitals. Run `npm run build` first. Runs in CI. |
| `npm run screens` | Run the README's first example with the library from `../src` and render its privacy report and `obscuradp report verify` output as terminal images in `src/assets/screens/` (Python from `$OBSCURADP_PYTHON` or `../.venv`). `-- --tests` also captures the fast test suite. |
| `npm run pdf` | Build `public/downloads/obscuradp-technical-overview.pdf` from `scripts/pdf/template.html` with Playwright, and record its page count and size in `src/data/technical-overview.json`. Run `npm run screens` first. |
| `npm run screenshots` | Playwright screenshots of every page at 1440×900 and 390×844 (needs a running preview). |
| `npm run test:e2e` | Behaviour checks on every page: navigation, the phone menu, keyboard, held rows, the walkthrough, tabs, pop-up boxes, the typeface rule, form states (needs a running preview). |

The Playwright scripts use the globally installed Playwright when the package has none (`createRequire` + `NODE_PATH`).

## Project layout

```
src/
  data/            JSON copied from the experiments (committed)
  assets/brand/    logo.png, mark.png, founder.jpg (add these; fallbacks render until then)
  assets/sdg/      the UN's icons for the five goals on the impact page (never alter them; see CREDITS.md)
  assets/partners/ logos of the Global Goals Week creators (see CREDITS.md before replacing or adding one)
  styles/          tokens.css (design tokens), base.css, fonts.css
  lib/             site.ts (constants, header links and placeholders), founder.ts (founder statement), chart.ts (SVG helpers), motion.ts (reveals, count-up, heading entrance, reading progress), scrub.ts (scroll position of a block, used by the held rows), rng.ts, laplace.ts
  layouts/         Base.astro (head, header, footer, JSON-LD, Open Graph)
  components/      Header, Footer, PageHead, Section, Figure, Tabs, Rail, Bubble, Marquee, Math, Logo, ContactForm, visuals/, charts/, research/
  sections/        The blocks the pages are built from. sections/home/ holds the ones only the home page uses
  pages/           index, how-it-works, research, roadmap, impact, about, code, credits, 404, api/contact.ts
scripts/           sync-data, og/, extract-brand.py, make-icons, lint-copy, check-contrast, check-pages, screenshots, e2e
```

Everything that still needs a real value is in `src/lib/site.ts`: `contactEmail`, `preregistrationUrl`, `founderLinks`.

## Pages

| Page | What it holds |
|---|---|
| `/` | Six short sections for a first-time reader: the opening screen, the problem (the map), what the framework does, what has been measured, where the project stands, who is behind it and how to get in touch. |
| `/how-it-works` | The five-step walkthrough: the guarantee, the privacy dial, the three protections, the pipeline, how it compares. |
| `/research` | The three replicated studies and the benchmark, with every table and chart. |
| `/roadmap` | The phases and workstreams with their status. |
| `/impact` | The targets with what has been measured, and the UN goals the project is designed to help. |
| `/about` | The founder, and the mission and vision. |
| `/code` | What is open, how to install it, what a run prints, and the documents. |
| `/credits` | Photos, icons, logos, figures, fonts and data. |

The header links four of them (`NAV` in `src/lib/site.ts`), the footer and the phone menu all of them (`NAV` and `MORE`). The link of the page being shown is marked at build time from the page's `path`. A page other than the home page starts with `PageHead` (its `h1` and one or two sentences). The home page sends seven old in-page links, such as `/#impact`, on to their new pages (the script in `pages/index.astro`).

**Keep pages short.** Each page has a limit on the words a reader sees on arriving (`BUDGET` in `scripts/check-pages.mjs`; the home page's is 550). Detail a reader can skip goes into a pop-up box or onto `/research`; a bold title does not need a gray line under it that says the same thing in more words; and a technical name is replaced by what the thing does, unless a reader needs the name to look it up. The check fails the build when a page outgrows its limit, so raise a limit only on purpose.

## Design system

Every color, size and spacing step is a token in `src/styles/tokens.css`. Shared classes are in `src/styles/base.css`. Add a token before adding a new raw value. `scripts/check-contrast.mjs` reads its colors from `tokens.css` and checks every pair, so add a line there for any new pair of text and background.

**The look.** One warm off-white page (`--bg`, never pure white) with off-black type (`--ink`, never pure black) and blue as the only accent (`--brand`). There are two typefaces and one rule for choosing between them, by size and not by tag: text set at 21 px or larger (a heading, a card title, a number, a statement) is in the serif (Newsreader, weight 500, sentence case, pulled a little tighter at large sizes), and everything smaller (running text, labels, small titles, controls, chart labels) is in the sans (Public Sans, with weight 500 for labels and buttons), so two titles of the same size never differ. Code, commands and file names are in a monospace (IBM Plex Mono). Nothing is forced into capitals by the stylesheet: write a heading or a label the way it should read. The browser checks fail if any text on any page breaks the rule. A status needs no color of its own, because each one has its own mark and its own word: done takes the accent, in progress the ink, planned the gray. The UN goals are shown with the UN's own icons (`src/assets/sdg/`), which must never be recolored, cropped or otherwise changed.

**Sections.** `Section.astro` draws a thin rule above each section. Every section has the page's own background. Its `label` only names the section for the header menu, which marks the link of the section on screen; it is not drawn, because a section says what it is in its heading. A colored plate (`.is-accent`) takes the accent. Use one colored plate per section at most.

**The privacy-law map.** `visuals/WorldMap.astro` draws the map in "The problem" at build time from `src/data/privacy-laws.json`: UN Trade and Development's Global Cyberlaw Tracker, topic "Privacy and Data Protection", one status per country. `src/lib/privacy-laws.ts` works out everything the pages say from that file: the headline share (countries with no law or only a draft; the ones the source has no data for are counted on neither side), the key's counts, the lists of names, and the two lines in `Roadmap.astro` and `Community.astro` that quote the share. To update it, download the tracker's data file (the link is in the file's `source` block), rewrite `countries` from its "Privacy and Data Protection" column, and set `updated`, `retrieved`, `counts` and `total`; the build stops if the counts do not match the list or a status is unknown.

**Shared classes.** `.label` and `.micro` (small labels), `.mega` (very large numbers), `.note` (a small note under a figure or a paragraph), `.cols` (equal columns that wrap, `--col-min` sets their least width), `.plate` (a ruled card), `.frame` with `.frame-bar` (a framed figure with a caption bar; use the bar only when it says something the heading does not), `dl.spec` (ruled rows of name and value), `.btn` with `.btn-primary` or `.btn-outline`, `.arrow-link`, `.status-pill`.

**Components.**

- `Rail.astro`: a row of cards, passed as `<li>` children, with arrow buttons and a progress line; a counter ("Card 3 of 5") is there for screen readers only. With `pin` the row holds still under the header while the page scrolls and its cards travel sideways; after the last card the page carries on down. A pinned row needs `wrap={false}` on its `Section`. It goes back to a plain row you can swipe when the cards do not fit the window, with reduced motion, without scripts and in print. While held, the cards cover one and a half pixels sideways for each pixel scrolled, and the arrows move one card at a time whatever the cards' widths. A button with `data-rail-go="2" data-rail-target="<rail id>"` jumps to the third card.
- `Tabs.astro`: `variant="lines"`, `"pills"` or `"steps"`. `steps` with `pin` is a walkthrough: the section holds still while the page scrolls and the steps advance one by one. Every panel has to fit under the header for that; if one does not, the section stays a plain set of tabs. `stepper` adds Back and Next. Panels go in slots `tab-0` to `tab-5`. Without JavaScript every panel is shown.
- Held rows and walkthroughs are as tall as the distance they travel, which depends on the window. `scrub.ts` notes the reader's place whenever the page comes to rest and puts it back after a resize, a rotated phone or reduced motion being switched on (`sizer`, `remeasure`), so the same card or step stays on screen. Sizes come from the stable screen height (`100svh`), so a phone's address bar sliding away changes nothing.
- `Bubble.astro`: a small button that opens extra detail in a box laid over the page (a sheet from the bottom edge on phones). It uses the browser's own popover, prints in place, and needs its own `id`. Put it between blocks, never inside a paragraph. Use it for conditions, sources and notes: the page must still make sense with every bubble closed.
- `Marquee.astro`: the band of phrases on the opening screen. It stops while the pointer rests on the phrases and from its own button. With reduced motion, without scripts and in print it stands still and wraps.

**Charts on phones.** A chart is an SVG that scales with its box, so its text scales too. A chart that is too wide for a phone therefore carries two drawings: the wide one (class `chart-wide`) and a phone drawing (class `chart-compact`), which is 320 units wide and taller, with the same numbers. Rules for anyone adding or changing a chart:

- In a `Figure`, put the phone drawing in the slot `compact` (`<svg slot="compact" class="chart chart-compact" ...>`) and add `chart-wide` to the first drawing. `swap` (480, 520 or 560, default 480) is the width of the box, in px, under which the phone drawing is shown. Outside a `Figure`, wrap both drawings in an element with the classes `chart-swap swap-N` (N is 380, 440, 480, 520 or 560; the rules are in `base.css`).
- The switch reads the width of the box, not of the screen (a CSS container query), so a chart in a narrow column on a wide screen also gets the phone drawing. The hero illustration also uses its phone drawing at every width under 900 px, where the hero is one column.
- Do not set a text size in px inside a phone drawing. `base.css` sizes its text so that it renders between 12 and 14 px at any width; `.tick`, `.axis-title` and `.value-label` take that size and `.series-label` is 8% larger. A phone drawing never renders narrower than 260 px (the box scrolls below that) or wider than 420 px.
- Lay a phone drawing out for a text size of 15.2 units (16.4 for `.series-label`), which is what it gets at its narrowest. A label drawn inside the plot takes the class `halo` so gridlines do not run through it.
- An interactive chart must update both drawings (see the scripts in `HeroDemo.astro` and `PrivacySlider.astro`).
- Keep the data values, the `aria-label` and the `data-tip` texts the same in both drawings.

**Motion.** All of it lives in `src/lib/motion.ts` and `src/lib/scrub.ts`, and is switched on with attributes: `data-reveal` (a block rises into place once; `wipe`, `line` and `fade` are variants), `data-countup` (a number counts up once), `data-lit` (the words of a statement light up as it crosses the screen), headings (every `h1` and `h2` below the first screen comes in word by word, once; `data-no-entrance` leaves one alone, and the opening headline has its words wrapped at build time so it plays on load without scripts), `data-scrub` (gives the element `--p`, a number from 0 to 1 that follows it across the screen, for use in `transform` or `opacity`). The opening screen stays in place while the next section slides over it. With the visitor's reduced-motion setting on, nothing moves, nothing holds the page and the band stands still.

## Brand assets

The logo, mark and founder photo come from the slide deck PDF. Once you have the PDF:

```bash
python3 scripts/extract-brand.py path/to/deck.pdf --list   # check image indices
python3 scripts/extract-brand.py path/to/deck.pdf          # writes src/assets/brand/* and the icons
npm run og
```

The script needs `pdfimages` (poppler-utils) and Pillow. The header and footer show the mark (`mark.png`, in its own blue) beside the name typed in the site's own typeface, with DP in the accent color; see `Logo.astro`. The full logo file `logo.png` is not shown anywhere. The social preview image (`npm run og`) is drawn in the site's own fonts and colors and uses `mark.png` with the typed name, like the header.

### Founder photo

The portrait in the About section is read from `src/assets/brand/founder.jpg`. No code change is needed to add or replace it.

- **File:** `src/assets/brand/founder.jpg`. `.webp` also works; `.jpeg`, `.avif` and `.png` are accepted. If several exist, the first of jpg, jpeg, webp, avif, png wins.
- **Shape:** portrait, 4:5 (for example 1000x1250, 1200x1500 or 1600x2000).
- **Size:** at least 1000x1250 px. The build prints a warning if the 4:5 crop is under 800 px wide.
- **Format:** JPG (quality 85 to 95) or WebP. Use PNG only if nothing else is available.
- **Framing:** head and shoulders, face in the upper half, plain or soft background, even light.

To replace it: delete the old file in `src/assets/brand/`, save the new one there as `founder.jpg`, run `npm run build` and check the About section. At build time the photo is cropped to 4:5 (sharp's "attention" crop keeps the face in frame if the source has another shape) and served as AVIF and WebP at 360 to 1080 px wide, so it stays sharp on high-density screens. It shows at about 320 px wide on desktops, 280 px on tablets and the full column width on phones, in a square-cornered frame. While no file exists, the section shows an "AD" monogram in the same spot. Update the founder entry in `src/lib/credits.ts` if the photographer should be credited.

### Founder statement

The 3 to 4 sentence statement goes in `src/lib/founder.ts`: paste it between the two backticks of `founderStatement`. Write it in the first person, in plain words, with no em dashes (`npm run lint:copy` checks). It opens from the "Read the background" button in the founder's frame. While the string is empty, a short stand-in line is shown there instead.

## Contact form

Flow: browser validation → `POST /api/contact` → honeypot check → server validation → Turnstile `siteverify` → one email through Resend's REST API → nothing stored.

Configuration (all four documented here, none in code):

| Name | Kind | Where | Purpose |
|---|---|---|---|
| `RESEND_API_KEY` | Secret | Cloudflare → Worker → Settings → Variables and Secrets, or `npx wrangler secret put RESEND_API_KEY` | Sends the email. |
| `TURNSTILE_SECRET_KEY` | Secret | Same as above | Verifies the Turnstile token server-side. If unset, verification is skipped (development only). |
| `CONTACT_TO_EMAIL` | Variable | `wrangler.jsonc` `vars`, or the dashboard | Inbox that receives messages. |
| `CONTACT_FROM_EMAIL` | Variable | `wrangler.jsonc` `vars`, or the dashboard | Sender shown on the email. Defaults to Resend's test sender `onboarding@resend.dev`, which only delivers to the Resend account owner's own address. Set `Obscura DP <contact@obscuradp.org>` once the domain is verified in Resend. |
| `PUBLIC_TURNSTILE_SITE_KEY` | Variable (public) | `wrangler.jsonc` `vars`, or the dashboard | Renders the Turnstile widget. If unset, no widget is rendered. |
| `CONTACT_MOCK` | Variable (optional) | `.dev.vars` locally | `true` logs the email instead of sending it. |

Getting the form to deliver mail, in order: (1) create a free Resend account with the inbox address above, (2) create an API key and add it as the `RESEND_API_KEY` secret; messages now arrive via the test sender, (3) later, verify `obscuradp.org` in Resend (Domains, add the DNS records it gives you in the Cloudflare zone) and set `CONTACT_FROM_EMAIL` to `Obscura DP <contact@obscuradp.org>`. Until step 2 the endpoint answers "Email delivery is not configured yet" and the form shows the `mailto:` fallback.

Local development: copy `.dev.vars.example` to `.dev.vars`. It uses Cloudflare's public Turnstile test keys (the widget always passes) and `CONTACT_MOCK=true`.

## Deploy to Cloudflare

The Astro Cloudflare adapter targets Workers with static assets (Cloudflare Pages is no longer supported by the adapter). `wrangler.jsonc` is already configured: the Worker entry is the adapter's server entrypoint, static files are served from `dist/`, and a missing path returns the built `404.html`. The Worker is named `obscura-dp` (the `name` in `wrangler.jsonc` must match the project name in the Cloudflare dashboard exactly, or Workers Builds fails), so the first live URL is `https://obscura-dp.aayushdinker.workers.dev` until the custom domain is attached.

### Option A: Cloudflare dashboard (Workers Builds), the configured path

1. Workers & Pages → Create → Workers → *Import a repository* → pick `aaydinks/ObscuraDP`.
2. Project name `obscura-dp` (must equal the `name` in `wrangler.jsonc`). Build settings: root directory `website`, build command `npm run build`, deploy command `npx wrangler deploy`, build variable `NODE_VERSION` = `22.23.4`, production branch `main`.
3. Save and deploy. Every push to `main` redeploys; other branches get preview URLs. Make sure you are on the **Workers** tab, not Pages: the Pages form (framework preset, build output directory, `*.pages.dev`) does not work with this adapter.

If you would rather deploy from GitHub Actions, add a workflow that runs `npm ci && npm run build && npx wrangler deploy` in `website/` with a `CLOUDFLARE_API_TOKEN` repository secret (Workers Scripts: Edit, Account Settings: Read) and `CLOUDFLARE_ACCOUNT_ID` set. Do not run both paths at once.

### Option B: from a terminal

```bash
cd website
npm ci
npm run build
npx wrangler login
npx wrangler deploy
```

### After the first deploy

- **Secrets and variables** (Worker → Settings → Variables and Secrets): add secrets `RESEND_API_KEY` and `TURNSTILE_SECRET_KEY` when those services exist. `CONTACT_TO_EMAIL` and `CONTACT_FROM_EMAIL` are already set in `wrangler.jsonc`; `PUBLIC_TURNSTILE_SITE_KEY` is read at build time, so set it in `wrangler.jsonc` `vars` (or as a build variable) and redeploy.
- **Turnstile**: Cloudflare dashboard → Turnstile → Add widget → hostname `obscuradp.org` → copy the site key into `PUBLIC_TURNSTILE_SITE_KEY` and the secret key into `TURNSTILE_SECRET_KEY`.
- **Resend**: see the contact-form section above.
- **Custom domain**: the `obscuradp.org` zone must first be added to the Cloudflare account (Add a domain, then point the registrar's nameservers at Cloudflare). Then either Worker → Settings → Domains & Routes → Add → Custom domain → `obscuradp.org` (and `www.obscuradp.org`), or add to `wrangler.jsonc` and redeploy:

  ```jsonc
  "routes": [
    { "pattern": "obscuradp.org", "custom_domain": true },
    { "pattern": "www.obscuradp.org", "custom_domain": true }
  ]
  ```

## Continuous integration

`.github/workflows/website-ci.yml` runs on every pull request and every push to `main`: install, `npm run build` (type-check and build), copy lint, data and claims checks, contrast check, the page word limits, and `wrangler deploy --dry-run`. It deploys nothing and needs no secrets. This is the check that shows a pull request is safe to merge.

Cloudflare's own preview builds (the "Workers Builds: obscura-dp" check) can fail independently of the code: Workers Builds has open bugs where non-production builds ignore the saved Previews Base settings. If that check stays red while this workflow is green, turn off non-production branch builds in the Worker's Settings → Builds. Production deploys from `main` are not affected.

## Privacy and analytics

No cookies, no third-party trackers, no analytics. Workers observability is enabled in `wrangler.jsonc`, so Cloudflare keeps short-lived request logs for debugging; they are not used for analytics. The only third-party script is Cloudflare Turnstile on the contact form, and only when a site key is configured. The intro video on the home page is a local poster that links to YouTube; the YouTube player (from the `youtube-nocookie.com` domain) is only loaded after a visitor presses play, so nothing is requested from YouTube before that. The video ID is `SITE.introVideo` in `src/lib/site.ts`. If analytics is ever wanted, use Cloudflare Web Analytics (cookieless), enabled in the dashboard without touching the code.

## Quality checks

```bash
npm run build          # astro check + build, zero errors and warnings
npm run lint:copy      # no em dashes, no banned words (mission and vision are exempt)
npm run check:contrast # WCAG AA on every token pair in use
npm run check:pages    # word limit per page, no forced capitals
npm run preview        # then, in another terminal:
npm run test:e2e
npm run screenshots
```

Lighthouse (mobile) targets 95 or higher in Performance, Accessibility, Best Practices and SEO on every page.

<!-- SPDX-FileCopyrightText: 2026 Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
