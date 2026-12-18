# Live home: master build prompt for Claude Code (v11)

To start:
1. Unzip `livehome-mockup.zip` into your repo:
   - `/mockup` gets the UI: `index.html`, `app.js`, `tour.js` and the `img/` folder.
   - `/render` gets `build.py`, the Blender scene that produced every 3D image.
2. Paste this file into Claude Code as your first message.

---

## 0. How we work

You are building **Live home**. Buyers of flats under construction in India use it to:
- see their exact flat in photoreal 3D,
- follow the real site every week,
- make decisions while they're cheap,
- pay construction-linked instalments only after seeing proof.

Developers pay for it.

**Rules for working on this:**
- **The mockup is the source of truth** for design, copy and behaviour.
  - Match it at 1440 px and 390 px wide (light mode only).
  - At the end of each phase, compare screenshots with the mockup.
- **The look is blue, grey and white, light mode only.**
  - The site is always light, even when the visitor's device is in dark mode (`color-scheme: light` and a `color-scheme` meta tag). No dark theme for now.
  - Fonts: Unbounded for h1 and h2 only, Manrope for everything else (h3, h4 and text), JetBrains Mono for numbers and codes (all Google Fonts).
  - Tokens: page and panel `#FFFFFF`, sunk `#F1F2F5`, ink `#0A0B0E`, ink2 `#3A3E47`, muted `#6B7080`, line `#E3E5EA`, line2 `#CDD1D9`, accent blue `#1F3BE8` (hover `#162CC0`, accent text `#1A33CF`, soft `#E8ECFF`), good `#1F6B45`, warn `#7A5B00`, error `#B3261E`.
  - Blue marks primary actions, the selected item, progress and the closing band (solid blue with white text and a white button). No orange or beige; status colours stay for status only.
  - Every section background is white. Blue appears in places: buttons, selected items, the rotating word, room labels and tooltips in the 3D, toasts, the app's "Back to home page" button, and the one solid blue closing band. Black is for text only; grey for lines, cards and secondary text. No black or dark section backgrounds (photos and 3D scenes excepted).
  - Inside the app, a blue "Back to home page" button sits above the role switch in the sidebar, so the landing page is always one click away.
  - Write colours as plain values, not `light-dark()`: some viewers force a dark colour scheme on embedded pages, which would flip every `light-dark()` token. Set `color-scheme: light only` on `html` and `body`.
  - Landing order: the photoreal hero first ("See your flat before it exists. And every week while it's built.", drag to compare site today and finished), then the live 3D section on white with a faint 56 px grey grid ("Draw any bungalow and walk through it", word rotating with the 3D model's building type).
  - Pill-shaped buttons and toggles, 14 px card radius, hairline borders. No emoji; gradients only in photo scrims and the 3D sky.
- **Motion has a job.** `motion.js` is the reference: the hero word rotates with the 3D model's building type; sections and feature cards rise in once when scrolled to; numbers count up; pages enter with a short stagger; the nav highlight slides; buttons ripple on press and primary buttons lean toward the pointer; cards get a soft blue glow under the cursor. Everything settles instantly with `prefers-reduced-motion`.
- **Work in phases (section 9). Do only the phase I name.** After each one, report:
  - what you built,
  - what is still sample data,
  - how to run the tests.
- **Before writing any code, reply with three things, then wait for my answers:**
  - your stack,
  - your folder structure,
  - numbered questions about anything unclear.
- **Never fake success.** Label seeded data in the UI. Budget is near zero: free tiers only, unless you ask me first.

## 1. Product

**For any building type.** The same flow works for a flat, an independent house (up to 3 floors), a shop, an office and a clinic or restaurant. Every project starts from its plan.

**Shared by owner and builder:**
- **Design studio:** a car-configurator-style screen.
  - Large photoreal views (several cameras per layout).
  - Categories: walls, feature wall, floor, woodwork, sofa, rug, cabinets, countertop, backsplash, kitchen floor, TV, sound and air, lighting, fridge, kitchen appliances.
  - Every option shows its price; anything that needs site work is flagged.
- **Versions:** both sides edit.
  - Save as version N with a note, then send. The other side is notified and can accept, or propose a new version back.
  - Compare any version with the draft using a wipe slider.
  - On accept, site work from the design (water point, AC point, fan hook, extra sockets, niche widening) becomes decisions with cost now and cost later.
- **Notifications:** a bell with unread count. In-app always; WhatsApp and email per user preference.
- **New project:** pick the building type, then upload the drawing or draw rooms in the plan editor (0.5 m snap, multiple floors). An instant white 3D model updates live; photoreal views are queued overnight.

**Owner (buyer) screens:**
- **Overview:** progress, amount paid, decisions waiting, the next instalment, the floor cutaway with room pins, and this week's site update.
- **Virtual tour:** 360° view per room, with "Finished" and "On site, week N" toggles, hotspots to walk between rooms, and a mini plan with a view cone.
- **Decisions:** cost now vs cost later, a lock date, approve / decline / ask a question.
- **Payments:** construction-linked schedule, and demands with proof that the owner releases.
- **Schedule:** the stages, with the date each choice locks.
- **Specifications:** finishes per room, with "Ask for a change".

**Developer site-team screens:**
- **This week:** post the stage, progress, a note and photos.
- **Raise a decision:** cost now, cost later, lock date, room.
- **Demands:** raise the next instalment with proof photos.

## 2. Roles

| Role | Sees | Can do |
|---|---|---|
| Owner | Their own flat only | Approve, decline, ask questions, release instalments, request spec changes |
| Site engineer | Their assigned towers and floors | Post updates, raise decisions and demands |
| Architect | Their assigned projects | Raise decisions, answer questions |
| Developer admin | All projects | Manage projects and users. Can't change decisions |

**Enforcement:** enforce roles in the API, and write a test for every route and role combination.

## 3. Rules as code (one test each)

- **LH-01.** Only the flat's owner can approve or decline a decision, or release a demand.
- **LH-02.** Every decision needs a reason, a cost now (0 allowed), a cost later, a lock stage or date, and a room.
- **LH-03.** A demand needs at least 1 proof photo and a "stage complete" confirmation. Only one open demand per flat at a time.
- **LH-04.** Decisions are append-only. Undo creates a new event. The audit log is hash-chained (`sha256(prev + event)`) and has a verify endpoint.
- **LH-05.** Spec choices lock at their stage: sockets at plaster, tiles at flooring, kitchen layout at kitchen, paint at paint. After a lock, a change becomes a decision with both costs.
- **LH-06.** Photos and renders are private. Use signed URLs that expire.
- **LH-07.** Store money as integer paise.

## 4. Data model (Postgres)

```
project(id, name, city, developer_id) ; tower(id, project_id, name) ; flat(id, tower_id, number, floor, carpet_m2, layout_id, owner_id)
layout(id, name, plan_json)        -- rooms, walls, openings, furniture: the same shape as ROOMS/OPEN in build.py
render(id, layout_id, flat_id null, kind[cutaway|still|pano], room null, state[finished|site], week null, storage_key, meta jsonb)
stage(id, project_id, name, week_from, week_to, ord, locks text null)
update(id, flat_id or tower_id, week, stage_id, pct, text, author_id, created_at) ; photo(id, update_id null, decision_id null, storage_key)
decision(id, flat_id, kind[change|demand], room, title, reason, now_paise, later_paise, lock_stage_id null, lock_date null,
         amount_paise null, milestone_id null, status[open|approved|declined], created_by, created_at)
decision_event(id, decision_id, actor_id, action, text, at)
milestone(id, flat_id, name, pct, amount_paise, ord, status[later|next|raised|paid], paid_at)
spec_item(id, flat_id, room, slot, value, locks_at_stage_id)
audit_event(id, flat_id, seq, at, actor_id, action, target, payload jsonb, prev_hash, hash)
```

## 5. The 3D pipeline (most important)

The realism comes from **offline path tracing in Blender Cycles**, not from real-time 3D. `render/build.py` is the working reference. Read it fully before you start Phase 4.

- **Input.** A layout's `plan_json`:
  - rooms (rectangles, with a floor finish),
  - openings (windows, sliding doors, doors, arches, open spans; each with sill and head height),
  - furniture placements per room.

  Walls are derived from the room edges. Wall ends are kept hidden inside the walls they meet, so there are no coplanar faces.
- **Outputs per layout:**
  - `cutaway` (orthographic, roof off, walls cut at 2.45 m, transparent background, plus a `meta` file with the screen position of each room for the pins),
  - one `still` per hero room,
  - one equirectangular `pano` (2048 × 1024) per room at eye height 1.45 m.
- **Outputs per flat, per week ("On site"):** the same cameras with the `today` state: brick, screed and the current stage's work (conduits during electrical, and so on).
  - **Later:** replace these with real 360° photos from a site camera, mapped to the same room and camera position.
- **Settings:** AgX view transform, OpenImageDenoise, adaptive sampling, sky plus sun, window portals.
  - **Render times on 2 CPU cores:** about 3 minutes for a cutaway, about 7 minutes for a pano.
  - **For a pilot:** run renders as a queued job on a cheap CPU box, or a GPU spot instance when there's volume.
- **Viewer (`tour.js`):**
  - three.js sphere.
  - **Image orientation:** the centre of the image (u = 0.5) looks along +X, and u increases clockwise when seen from above.
  - **Hotspots:** placed from the room positions using `uvOf()`.
  - **Mini plan:** drawn from `plan_json`, with a view cone.
  - **Fallback:** if WebGL is off, show the still image.

## 5a. Instant 3D model and live walk-through (`plan3d.js`)

This is the real-time model every project gets the moment its plan exists, before any overnight render. `plan3d.js` in the mockup is the working reference.

- **Walls from rooms.** Every room edge is split into runs owned by one room (outside wall) or two rooms (shared wall). Shared runs get doors, outside runs get windows.
- **Doors, automatically.** Hub rooms (living, hall, corridor, foyer, dining, workspace, showroom, waiting, reception) connect to each other with wide arches. Every other room gets one door to a hub; bathrooms and dressing rooms prefer a bedroom; kitchens and dining get an arch. Any group still cut off gets a door on its longest shared wall. Door leaves swing into the room they serve.
- **Windows and the front door.** Outside runs of 1.4 m or more get windows (bathrooms get high, narrow ones). The entrance room's outside wall gets the main door; a shop gets a full glass front.
- **Floors by room name:** wood for living and bedrooms, tile for wet rooms and kitchens, terrazzo for public rooms, decking or pavers outside. All textures are drawn procedurally in canvas, so there are no image downloads.
- **Furniture by room name:** beds, sofa sets with TV wall, dining sets, kitchen runs with fridge, bathroom fittings, desks, meeting tables, reception counters, shop shelves, racks, stairs, a car in the porch. Furniture that is too tall to step over blocks walking.
- **Lighting:** ACES tone mapping, a sun with soft shadows, an image-based sky light from a generated equirectangular map, and in walk mode six warm room lights near the camera. If the sky light renders black (some software renderers), switch it off and raise the hemisphere light.
- **Two modes:** "Look around" (orbit, pinch and scroll zoom, cut walls or full height) and "Walk inside" (eye height 1.6 m, W A S D or arrows, drag to look, tap the floor to walk there, on-screen arrows on touch screens, the current room's name shown, full screen). Double-clicking a room in "Look around" walks you into it. Collision is a 0.22 m circle against wall and furniture boxes.
- **Time of day:** a slider from 06:00 to 21:30 moves the sun, turns the sky gold at sunset and navy at night, switches room lights on and makes windows glow.
- **Rooms are live:** hovering a room shows its name and area; clicking selects it, flies the camera to it and outlines it in blue. The plan editor selects the same room, and selecting in the plan flies the 3D there.
- **Idle motion:** on the landing page the model turns slowly when nobody is touching it, and stops the moment someone does.
- **Plan editor:** draw by dragging, move by dragging, resize from four corner handles, live width and depth labels, arrow keys nudge by 0.5 m (Shift for 1 m), Delete removes, Escape deselects, Undo and Redo buttons plus Ctrl or Cmd+Z and Ctrl+Y (60 steps). A new room's name field gets focus straight away.
- **Later:** replace the procedural furniture with the furniture chosen in the Design studio, and let the builder mark real door and window positions in the plan editor.

## 5b. Design studio rendering (how finishes change instantly)

`render/config.py` is the reference. For each camera view, render once per layout:
- `base`: the beauty image without swappable items.
- `alb`: albedo. Every material's surface is swapped for an emission of its base colour, rendered with the Standard view transform.
- `mask`: group IDs in the red channel (group × 16). 1 sample, filter width 0.01, **dither 0**.
- `var_<group>_<option>`: albedo of alternative materials (floors, stone, tiles).
- `item_<name>`: an RGBA layer per appliance or furniture item. Render the full scene once with the item (same seed and settings as `base`, cropped to the item with a render border) and once as a flat mask (item white, everything else black, no lights). Offline, keep item pixels from the render and, outside the mask, only the darkening the item causes (its shadow) as alpha. The simpler shadow-catcher/holdout method breaks when the item touches non-shell furniture such as kitchen counters.

**Recolouring in the browser** (`studio.js`):
- **Colour options:** `out = base × newAlbedo / oldAlbedo` per pixel inside the group mask, where `newAlbedo = colour × (luminance(oldAlbedo) / mean luminance of the group)`. This keeps the texture.
- **Variant options:** use the variant's albedo instead.
- **Ratio clamp:** clamp the ratio at 4.
- **Items:** composite the item layers on top.

This costs about 1 minute of compute per variant albedo and 3 minutes per item layer. A layout change needs a new render; a finish change never does.

**Data model additions:**
```
design_version(id, flat_id, n, author_id, role, note, cfg jsonb, status[saved|sent|agreed|superseded], created_at)
notification(id, user_id, text, link, read_at, created_at) ; notify_pref(user_id, channel[app|whatsapp|email], on)
catalog_option(id, layout_id, category, name, kind[colour|variant|item|toggle], value, price_paise, site_work jsonb null)
plan(id, project_id, building_type, floors jsonb)  -- rooms per floor, from upload tracing or the editor
```

**Rules:**
- **LH-08.** Only the latest version from the other side can be accepted.
- **LH-09.** Accepting creates decisions for each site-work item, unless one already exists.
- **LH-10.** Every send creates a notification for the other side.

## 5c. Launch features (`features.js` in the mockup is the reference)

These are what make it usable by real buyers and builders. Each one is in the mockup with sample data.

- **Sign in with a phone OTP.** Choose "I'm buying a home" or "I'm building", enter a 10-digit Indian mobile number, then the 6-digit code sent by SMS and WhatsApp. No passwords. Rate-limit codes (5 per hour per number) and expire them after 10 minutes.
- **Signed approvals.** Approving, declining or releasing a payment opens a confirm step with the item, cost now, cost later and signer, and asks for an OTP. Each signed action becomes a record: what, amount, who, method, time, the previous record's hash and its own SHA-256 hash. "Signed records" lists them and "Check the records" re-hashes the chain. The agreement itself is signed with Aadhaar e-sign through a licensed provider.
- **WhatsApp alerts.** Every notification can also go out as a WhatsApp Business template message with a link back into the app. Replies never sign anything: approvals always need the in-app OTP. Opt-out in settings or by replying STOP.
- **Post from phone (site engineer).** Pick the flat, the whole floor or common areas; stage; progress; photos from the camera. Each photo is stamped with time and GPS, and the GPS is checked against the site boundary. Updates without a match are marked "not verified". With no signal, the update queues on the phone and sends later (offline-first PWA). Posting to a whole floor reaches every buyer on it.
- **Snag list.** The owner taps the spot on the flat's cutaway and adds what's wrong, severity (major, minor, cosmetic) and photos. The builder assigns who fixes it and by when, then marks it fixed with a photo. Only the owner can close a snag, or send it back with a note. Pins are coloured by status; "Handover ready" is the share closed.
- **Documents.** One place per flat, grouped and searchable: agreement, allotment letter, RERA registration, approved plan, commencement and occupancy certificates, loan papers, automatic payment receipts, every design version and every signed record. Both sides can upload, and the other side is notified.
- **Home loan.** Sanctioned amount, own contribution paid first, then the bank's share per stage. For the next stage the app drafts the developer's demand letter to the bank, with the stage, the amount, the loan share and stamped site photos. It can be printed or saved as PDF, and its status shows as "sent to bank" until it's paid.
- **Possession tracker** on the overview: progress bar with the promised (RERA-registered) date and the forecast from real progress, and how many weeks late.
- **Material list.** Built from the current studio design: item, specification, quantity with wastage, rate and amount, plus a total. Download as CSV or send to the other side. Quantities come from the plan; rates are per project and confirmed by the site team.
- **Interiors.** After possession, partner studios quote on the buyer's saved design. Mark partners as partners and say that referral fees never change the order. Show no ratings or reviews until there are real ones.
- **All flats (developer).** Towers by floor as a grid; highlight sold, decisions waiting, overdue payments or open snags. KPIs on top, a side panel per flat, reminders per flat, and notices to a tower or a group of buyers by app and WhatsApp.
- **Plan reading.** An uploaded architect's plan is read automatically into rooms in the plan editor (vision model plus a vector-PDF parser), then checked by a person before photoreal renders.
- **Languages.** English first; Hindi and Marathi next. The mockup only translates the menu as a preview.
- **Menu groups.** Owner: Overview, Design studio, Virtual tour, Decisions, Schedule; Money (Payments, Home loan); Handover (Snag list, Documents, Signed records); More (WhatsApp, Material list, Interiors, Specifications, New project). Builder: All flats, This week, Post from phone, Design studio, Raise a decision, Demands; Handover; More.

## 6. Notifications

- **Channels:** in-app first. WhatsApp and email come in phase 7, behind interfaces with fake implementations for tests.
- **Triggers:**
  - a new decision,
  - a lock date in 72 hours,
  - a demand raised,
  - a weekly update posted.

## 7. Stack (confirm or propose)

- Next.js + TypeScript, with Tailwind tokens taken from the mockup's CSS variables.
- Supabase in the Mumbai region: Postgres, auth (phone OTP for owners), storage.
- A Python worker that runs Blender (the `bpy` package) for renders, fed by a Postgres-backed job queue.
- three.js for the tour.
- Vitest and Playwright for tests.

## 8. Things never to do

- Never show a render as a site photo. "On site" images are labelled with the week, and with "render" until they're replaced by real captures.
- Never let a decision skip its cost-later figure.
- Never let a demand be released without proof.

## 9. Phases

1. **Scaffold:** tokens, shell, sidebar, role switch, landing page. Check: screenshots compared with the mockup.
2. **All screens on seed data,** using the mockup's renders. Checks: a route sweep on desktop and phone, with the device in both light and dark mode (the site must stay light), and role-gate tests.
3. **Data, auth and rules:** LH-01 to LH-07, the audit chain, photo upload. Check: a Playwright journey: engineer raises a decision → owner approves → engineer sees it.
4. **Render pipeline:**
   - turn `build.py` into a job that takes `plan_json`,
   - store the outputs and meta,
   - add a cutaway pin editor for admins.

   Checks: render a second sample layout end to end, and run a pixel-diff smoke test.
4b. **Design studio:** config renders per layout, the compositor, catalogue, prices and site-work checks, versions with send, accept and compare, and notifications. Checks: recolour pixel tests against a reference render, and a Playwright journey: owner sends v4 → builder notified → builder accepts → decisions created.
4c. **Any building:** building types, the plan editor with floors, the instant furnished 3D model and the walk-through (section 5a); the upload-and-trace queue with an admin tracing screen. Checks: create one project of each type; a test that resizes a room from a corner, undoes it and gets the original size back; a test that clicking a room in 3D selects it in the plan; a Playwright test that walks from the living room through a doorway into the next room and sees the room name change; a test that walking into a wall stops you.
5. **Tour:** wire the viewer to real renders per flat, plus the weekly "On site" set. Checks: hotspot positions, and the WebGL fallback.
6. **Payments:** demands, proof, release. No payment gateway yet. Checks: one open demand per flat, and money totals in paise.
7. **Notifications and onboarding:** WhatsApp and email adapters, and an import of a developer's towers and flats from CSV.
8. **Launch features (section 5c), in this order:** phone OTP sign-in; signed approvals with the hash chain; post from phone with GPS check and offline queue; snag list; documents; all-flats view; home loan letters; possession tracker; material list; interiors; plan reading; languages. Checks: an OTP brute-force test (locks after 5 wrong codes); a tamper test that edits one record and sees "Check the records" fail; a snag journey (owner reports → builder assigns → builder fixes → owner reopens → fixed → owner closes); an offline test that posts with the network off and sees it sent when back online; the CSV opens in Excel with the right totals.

**Every phase passes its gate before the next one starts:** tests green, no console errors, screenshots matched, and a report of what is still sample data.
