# Phase 2 report: every screen on seed data

**Status:** done. Every menu item for both roles now opens a working screen. There is still no backend: the data is sample data, and changes last only as long as the browser tab.

The gate added a sweep of every route and a set of role tests. The gate work turned up four faults and one leftover file, all fixed in this PR (see "What the gate found").

## Worth a look

1. **A demand could be raised and released with no photo.** This broke the rule "never let a demand be released without proof", and one of my own unit tests had accepted it. A demand now needs at least one photo to be raised, and one without proof can't be released.
2. **New project was nearly left out.** The Virtual tour PR (#42) noted that its link opened a placeholder until Phase 4c, but no Phase 2 ticket covered the screen. Issue #50 added it. PR #51 says the screen "was missed", which leaves out that earlier note.
3. **Role gates are not security yet.** Anyone using the demo can switch role, and the rules run in the browser. Phase 3 moves them to the server.
4. **Raise a decision accepts an empty reason.** It requires a title, both costs and a lock date. Rule LH-02 also asks for a reason, and Phase 3 enforces that.

## What was built

| Ticket | PR | What it delivered |
|---|---|---|
| #19 Hero label | #35 | "On site, week 14 · render" also shows on phones (Phase 1, decision 1) |
| #20 Demo data | #36 | seed data, one store with pure rules, bell, menu badges, toasts, dialogs |
| #22 Decisions | #37 | approve, decline, release and ask, with a signing step and a demo code |
| #21 Overview | #38 | progress, money, possession date, dollhouse, latest site update |
| #23 Signed records | #39 | SHA-256 chain; the check names the record that was changed |
| #24 Payments, Home loan | #40 | instalment plan, release, own and bank share, bank letter to print |
| #25 Schedule, Specifications | #41 | stages with their lock dates, specification per room, ask for a change |
| #26 Virtual tour | #42 | 360° rooms with doorway hotspots; still images when WebGL is off |
| #27 Design studio | #43 | finishes and appliances, prices, site-work checks, versions |
| #28 Site engineer screens | #44 | This week, Raise a decision, Demands |
| #29 Post from phone | #45 | post to a flat, floor or tower; saved while there's no signal; location check |
| #30 All flats | #46 | 168 flats by floor, highlights, notices |
| #31 Snag list | #47 | report on the cutaway, assign, fix; only the owner closes |
| #32 Documents, WhatsApp | #48 | search, receipts and signed records filed automatically, template messages |
| #33 Material list, Interiors | #49 | quantities and rates from the design, CSV for Excel, partner estimates |
| #50 New project | #51 | five building types, plan editor with undo, live 3D, walk mode |
| #34 This gate | this PR | route sweep, role tests, the fixes below, this report |

## What the gate found

| Found by | Fault | Fix |
|---|---|---|
| Route sweep | All flats, This week, Raise a decision, Demands and Post from phone didn't say their data is sample | the sample line is on all five |
| Reading back the ticket notes | A demand could be raised and released with no photo | refused in the rules, the form and the release button |
| Screenshot comparison | On phones, text spilled out of the Specifications cards and the page scrolled sideways (same in the mockup) | one column on phones |
| Screenshots | In a 900 px tall window, the current menu item could be hidden below the sidebar's edge | the menu scrolls to it |
| Clean-up | The Phase 1 placeholder route was still there, though nothing used it | removed |

Issue #34 also asked for the cause of a "35 px strip" on phones, which I had blamed on the screenshot tool. That was wrong. On Specifications it was the sideways overflow above. On Overview, the 0.51% is the "render" label we added on purpose.

## How the app differs from the mockup

**Honesty rules**

- Images standing in for site photos are labelled as renders in the tour, on Overview and in the bank letter. The mockup's letter called them "Site photo".
- A tour room with no on-site view says so on screen.
- Five screens have a sample line that the mockup lacks.
- A demand needs a photo, and an off-site post is marked "Not verified" for the owner.

**Things the mockup only claimed to do.** It showed a message, but nothing happened. The app now does them within the demo:

- raising a decision or demand, posting an update, asking a question, or asking for a change tells the other side;
- updates saved with no signal are posted when it returns;
- sharing the material list tells the other side.

**Mockup bugs fixed**

- Accepting a design twice added the same site work twice.
- Sending a snag back lost the owner's note and kept the old fix.
- A notice reached the demo owner whoever it was addressed to.
- Uploads said "Uploaded by you" to both sides.
- The CSV had no total, and Excel misread "m²" and treated numbers as text.
- Undo in New project could bring back rooms from a different building type.

**Sample data changed:** flats B-1201 to B-1203 are sold, so posting to a whole floor reaches more than one buyer.

## Still sample data

| What | Becomes real in |
|---|---|
| Project, people, decisions, payments, snags, records (`lib/demo/seed.ts`) | Phase 3 |
| Photos and uploads: only a count, or a name and size, is kept | Phase 3 |
| Renders, 360° views and design studio images: made in advance for one sample flat | Phases 4, 4b, 5 |
| New project: an uploaded plan always loads the sample flat, and projects aren't saved | Phase 4c |
| WhatsApp and email: shown, never sent | Phase 7 |
| One-time codes: a fixed demo code, shown on screen | Phase 8 |
| Location check on photos: simulated | Phase 8 |
| Bank, interior studios, rates and prices | needs real partners |

"Today" is fixed at 16 Dec 2026, week 14.

## Screenshots compared with the mockup

Each screen is compared at 1440 and 390 px with the device in light and in dark mode; both modes gave the same figures. The limit is 2% of pixels. 3D and tour areas are masked.

| Screen | 1440 | 390 | Why it differs |
|---|---|---|---|
| Overview | 0.23% | 0.51% | render label, dollhouse card edge |
| All flats | 1.12% | 0.97% | the three extra sold flats |
| Post from phone | 0.23% | 0.49% | clock, "Try off site" link |
| WhatsApp | 0.25% | 0.81% | clock |
| Raise a decision | 0.03% | 0.06% | |
| This week | 0.00% | 0.07% | |
| Snag list | 0.01% | 0.01% | |
| Studio, Tour, Decisions, Payments, Home loan, Schedule, Specifications, Records, Demands, Documents, Material list, Interiors, New project | 0.00% | 0.00% | |
| Landing: hero | 0.02% | 1.31% | render label, now on phones too |
| Landing: for developers | 0.47% | 1.42% | render label |
| Landing: live 3D | 0.03% | 0.31% | 3D masked, text edges |
| Landing: other sections; sidebar | 0.00% | 0.00% | |

**Two adjustments to the mockup's side of the comparison.** Without them, a deliberate change moves the page and hides everything else:

- The five screens that gained the sample line are compared with the same line added to the mockup. Without that they differ by up to 5.4%, because the page is one line taller.
- On phones, Specifications is compared with the one-column fix applied to the mockup too. Without it: 0.66%.

Mockup on the left, app on the right:

**Overview, 1440 px** (half size)

![Overview: mockup left, app right](phase-2/overview-1440.png)

**All flats, 1440 px** (half size)

![All flats: mockup left, app right](phase-2/portfolio-1440.png)

**New project, 1440 px** (half size, 3D masked)

![New project: mockup left, app right](phase-2/newproj-1440.png)

**Payments, 390 px**

![Payments on a phone: mockup left, app right](phase-2/payments-390.png)

**Snag list, 390 px**

![Snag list on a phone: mockup left, app right](phase-2/snags-390.png)

Screenshots for each ticket, with the device in dark mode, are in `docs/screenshots/ticket-N/`.

## How to run it and test it

From the repo root, with Node 22:

```sh
npm ci
npx playwright install chromium   # once
npm run dev                        # http://localhost:3000
npm run check                      # everything below
```

To follow one story by hand, use "Viewing as" at the foot of the sidebar to switch role:

1. As the site engineer, open **Demands**, add a photo, tick "complete" and raise it.
2. As the owner, open **Payments**, release it and enter the code shown.
3. Open **Documents** for the receipt, then **Signed records** and "Check the records".

| Suite | Tests | What it covers |
|---|---|---|
| Unit | 158 | rules: money, decisions, payments, snags, records, studio, plan editor |
| Playwright | 397 passed, 7 skipped on purpose | screens, stories across roles, 3D, screenshot comparison |
| `sweep.spec.ts` | in the above | every route, both sizes, device light and dark: no console errors, stays light, one heading, no sideways scroll, nothing outside its card, sample line |
| `roles.spec.ts` | in the above | each role is offered only its own actions |

CI runs the static checks and four groups of Playwright tests on separate machines. `check` passes only if all of them do.

## Known limits

- **3D tests are slow without a graphics card.** CI draws 3D in software. PR #51 failed its first CI run because the live 3D starved the plan editor tests of mouse events. Those tests now run with WebGL off, and the 3D has its own tests.
- **A few tests timed out under load on the development PC** during the phase. All passed when rerun, and in CI.
- **English only** until Phase 8. All text is in `messages/en.json`.

## Next

Phase 3: data, sign-in and rules LH-01 to LH-07 on the server, the audit chain and photo upload. The live version needs a Supabase project in the Mumbai region, which only you can create.
