# Phase 1 report: scaffold

**Status:** done. All 9 tickets merged with every check green. Phase 2 starts only after "start the next phase".

Phase 1 built the base everything else stands on: tokens, fonts and components, the motion layer, the whole landing page (including the live 3D section), and the app shell with both role menus. It also built a screenshot harness that compares every section with `/mockup`. Nothing has a backend yet. Every figure on screen is sample data and is labelled as such.

## Needs your decision

1. **Phones don't show the hero's render label.** The rule (section 8) is that "on site" images carry the week and "render". In the hero, the label "On site, week 14 · render" is hidden at 600 px and below, by the mockup's `.wlab` rule, which ticket 5 copied. On phones the hero's on-site render is marked as a render only in its alt text. The dollhouse and developer images show their label at every width. **Proposed:** show the hero label on phones too (a small pill above the drag bar), as the first fix in Phase 2. It will differ from the mockup at 390 px.
2. **Render labels are a deliberate difference from the mockup.** Both the hero and the on-site dollhouse and developer images carry a visible "· render" label, and their alt text starts "Render of …". The mockup shows them as if they were site photos. This accounts for the only measurable differences on the landing page (0.02% hero, 0.47% / 1.42% developer section). Say if you want them removed.
3. **Mockup bugs fixed in the app shell** (ticket 8, PR #17). Each one blocked something in the mockup:

   | Where | Mockup | App |
   |---|---|---|
   | Phone top bar | the menu gets 0 px and can't be reached | the menu has its own second row that scrolls sideways |
   | Short desktop windows | the role switch falls below the sidebar, unreachable | the menu scrolls inside the sidebar |
   | Phone bell panel | opens off the left of the screen | spans the screen under the top bar |
   | Phone menu highlight | tints the whole menu row | sits on the current item |
   | Room tooltip in 3D | an empty blue pill stays in the corner | hidden until a room is pointed at |
   | 3D with WebGL off | "Loading 3D…" forever | "3D needs WebGL, which is off in this browser." |

4. **Left out on purpose:** the mockup's language picker (a Hindi menu preview). Languages are Phase 8; the app is English only until then, with all text in `messages/en.json`.

## What was built

| # | Ticket | PR | What it delivered |
|---|---|---|---|
| 1 | Repo setup and CI | #10 | npm workspaces (`apps/web`, Next.js 15, TypeScript strict); lint, format, type check, Vitest, Playwright; GitHub Actions job `check`; `.gitignore` for secrets before the first commit; `main` protected (PRs only, `check` must pass, squash merge) |
| 2 | Tokens, fonts, base components | #11 | the mockup's colour tokens as plain hex, light only (device dark mode is ignored); self-hosted Unbounded, Manrope, JetBrains Mono; Button, Tag, Seg, Card, Field, Wipe; next-intl with a lint rule that forbids text written straight into components; `/styleguide` |
| 3 | Screenshot comparison | #12 | serves `/mockup` and compares each section pixel by pixel with the app (2% limit, reduced motion, 3D masked); proves itself: identical page 0.00%, altered page 80%+ |
| 4 | Motion layer | #13 | reveals on scroll, number count-up (Indian digit grouping), magnetic buttons, ripples, card glow, page entry; all of it off with reduced motion |
| 5 | Landing nav and hero | #14 | site nav; drag between the site this week and the finished flat |
| 6 | Instant 3D model | #15 | `mockup/plan3d.js` ported once to three.js 0.187 as a module Phase 4c reuses (`lib/three/plan.ts` rules are unit-tested); live 3D landing section cycling flat, bungalow, shop, office and clinic |
| 7 | Rest of the landing page | #16 | tour dollhouse with room pins, design studio, any building, decide and pay, for developers, blue closing band, footer |
| 8 | App shell | #17 | sidebar (top bar on phones), owner and site-engineer menus from section 5c, bell with an empty state, Back to home page, Viewing as switch (DEMO only), an empty page for each of the 20 menu items |
| 9 | This report | this PR | |

The product name lives in one place, `config/app.ts`, and messages reference it as `{app}`. Demo controls show unless the server runs with `DEMO=0`.

## Still sample data

Each of these is seed data (`sample: true` in code) and is replaced in Phase 3 or later:

- **The sample flat** (`lib/plans/flat.ts`): rooms, areas and dollhouse pin positions. The 3D sample plans for all five building types are in `lib/plans/samples.ts`.
- **The project** (`lib/sample.ts`): Flat 1204, Tower B, Skyline Residences, Baner; 3 BHK, 104.6 m²; build week 14; demo people S. Kale (owner) and Vikram (site engineer).
- **Landing figures:** 38 weeks, ₹48,800 saved, the hob move (₹0 now, ₹14,000 after plaster, by 11 Jan), blockwork and plaster instalments, the week schedule.
- **Every image** is a render of the sample flat from `/mockup/img`, copied into the app at build time and not committed twice.
- **Notifications** are empty until Phase 2 seeds them.

The footer says the project, people and amounts are samples, and every app page carries the line "Sample project, people and amounts."

## Screenshots compared with the mockup

Each section is compared at 1440 and 390 px, with the device in light and in dark mode. The site must stay light, so both modes are compared with the light mockup. Limit 2%. Figures are from the last full run:

| Section | 1440 | 390 | Why it differs |
|---|---|---|---|
| Hero | 0.02% | 0.00% | render label |
| Live 3D | 0.03% | 0.31% | 3D masked; text anti-aliasing |
| Tour | 0.00% | 0.00% | |
| Design studio | 0.00% | 0.00% | |
| Any building | 0.00% | 0.00% | |
| Decide and pay | 0.00% | 0.00% | |
| For developers | 0.47% | 1.42% | render label |
| Closing band | 0.00% | 0.00% | |
| Footer | 0.00% | 0.00% | |
| App sidebar | 0.00% | n/a | phone bar layout differs on purpose; its role select: 0.00% |

Light and dark device modes gave identical figures.

Mockup on the left, app on the right (blue line between), WebGL off in both:

**Landing, 1440 px** (shown at half size)

![Landing page at 1440 px: mockup left, app right](phase-1/landing-1440.png)

**Landing, 390 px**

![Landing page at 390 px: mockup left, app right](phase-1/landing-390.png)

**App shell, 1440 px** (shown at half size). The mockup's Overview has content; the app's pages are empty until Phase 2. The sidebars match.

![App shell at 1440 px: mockup left, app right](phase-1/app-shell-1440.png)

**App shell, 390 px.** The menu row under the app's top bar is the fix described above.

![App shell at 390 px: mockup left, app right](phase-1/app-shell-390.png)

Per-ticket screenshots, with the device in dark mode, are in `docs/screenshots/ticket-N/`.

## How to run it and test it

Node 22 (`.nvmrc`). From the repo root:

```sh
npm ci
npx playwright install chromium   # once
npm run dev                        # http://localhost:3000
npm run check                      # lint, format, type check, unit tests, Playwright
```

`npm run e2e` builds the app and starts three servers itself: the app on 3100, the same build with `DEMO=0` on 3101, and `/mockup` on 3200. Playwright projects:

| Project | What it runs |
|---|---|
| `desktop`, `phone` | behaviour at 1440 and 390 px |
| `visual-desktop`, `visual-phone` | screenshot comparison with `/mockup` (WebGL off) |
| `desktop-3d`, `phone-3d` | live WebGL tests, run last on their own |

Current totals: 66 unit tests and 121 Playwright tests. 7 are skipped by design: the magnetic button needs a mouse, and some checks exist for one screen size only. A full run takes about 3–4 minutes locally and about 3.5 minutes in CI. Comparison images (mockup, app, diff) for each pair are saved in `apps/web/test-results/`.

## Known limits

- **Software WebGL is slow in tests.** Headless Chrome (and CI) renders 3D in software at about 4 frames a second. The renderer detects this and lowers its quality, and the 3D tests run in their own projects. The landing counters can take seconds to finish there while the model mounts; on a real GPU they take 1.4 s. Merging static geometry in Phase 4c should cut draw calls.
- **3D is about 10–15% brighter than the mockup.** three.js 0.187 lights differently from the mockup's r128. The 3D is masked in comparisons.
- **The mockup's images were missing from the first commit.** The unzip skipped `mockup/img`; ticket 3 restored all 68 files, byte-identical to the archive.
- **Placeholder routes:** `/signin` says plainly that phone sign-in comes in Phase 8.

## Next

Phase 2: every screen on seed data, using the mockup's renders, with a route sweep on desktop and phone and role-gate tests. Waiting for "start the next phase".
