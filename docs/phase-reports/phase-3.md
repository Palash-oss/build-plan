# Phase 3 report: data, sign-in and rules on the server

**Status:** done, running locally. The flat's decisions, payments, updates, photos and signed records are now in a database, and the server decides who may change them. Two people on two devices see the same flat. The people and amounts are still sample data, and a few screens still save only in the browser tab.

**It isn't online yet.** That needs a Supabase project, which only you can create, and then one more piece from me: photo storage on Supabase. The steps are under "Connecting Supabase".

## Worth a look

1. **Signatures now say "Demo code".** The mockup says "OTP to +91 98200 •••45", but no code is really sent until Phase 8, so a record shouldn't claim one was. The five seeded records keep the mockup's text.
2. **An update needs some text.** An empty one used to be posted as "Work continued on site.", which nobody had written.
3. **Each demo visitor gets a private copy of the sample project.** Two devices can join the same copy with its code, but there's no button for that yet; only the tests do it. Tell me if you want to show the demo on two phones.
4. **Two actions have no screen yet:** undoing a decision, and changing a single specification item (LH-05). Both work and are tested on the server.

## What was built

| Ticket | PR | What it delivered |
|---|---|---|
| #53 Database | #60 | the section 4 tables, migrations and sample seed; tested on Postgres 17 too |
| #54 Rules | #61 | LH-01 to LH-05, history that can't be edited, hash-chained audit log with a check |
| #55 Sign-in | #62 | signed sessions, demo sign-in, and what each of the four roles can see |
| #56 API | #63 | one wrapper and one access table for all routes |
| #57 Photos | #64 | type checked from the content, location and device details removed, links that expire after 10 minutes |
| #58 Screens | #65 | the screens read and write through the API; photos shown to the owner; site work from an accepted design (LH-09) |
| #59 This gate | this PR | sweep on server data, this report |

## The rules and where each is tested

| Rule | Tests in `apps/web/tests/server/` |
|---|---|
| LH-01 only the owner decides or releases | `rules.test.ts`, and every route with every role in `api.test.ts` |
| LH-02 a decision is complete | `rules.test.ts`; the database refuses an incomplete one too |
| LH-03 a demand has proof, one at a time | `rules.test.ts`, including two raised at the same moment; `db.test.ts` |
| LH-04 append-only history | `rules.test.ts`: edits refused by the database; the check names an entry changed behind the app's back |
| LH-05 specifications lock at their stage | `rules.test.ts` |
| LH-06 photos are private, links expire | `photos.test.ts` |
| LH-07 money in whole paise | `db.test.ts` |

**The phase check** is `tests/e2e/shared.spec.ts`. In two separate browsers, the engineer raises a decision, the owner approves it, and the engineer sees it. The same is done for a demand with photos. A third test checks that another visitor can't open that flat.

## What the gate found

| Found by | Fault | Fix |
|---|---|---|
| Two 3D runs, one here and one in CI | After a restart, the first visitor waited about 4 seconds for the database to open, and so did every other request | it opens as the server starts; the slowest page change in 32 runs is now 0.6 s |
| "Post from phone" test (#58) | Switching role right after posting sent the post as the new role, and it was refused | a change goes out as whoever made it |

## Still sample data, or only in the browser tab

| What | Becomes real in |
|---|---|
| The project, people and amounts (`sample: true` on every seeded row) | when a real project is added |
| Design versions, notification settings: in the browser tab only | Phases 4b and 7 |
| Snags, uploaded documents, the bank letter, notices: in the browser tab only | Phase 8 |
| New project: not saved | Phase 4c |
| Sample updates' photos: a count, no image | real updates have real photos |
| WhatsApp and email: shown, never sent | Phase 7 |
| One-time codes, and the "taken on site" check | Phase 8 |

## How to run it and test it

From the repo root, with Node 22. Nothing to install or sign up for: the database runs inside the app and keeps its data in `apps/web/.data/`.

```sh
npm ci
npm run dev      # http://localhost:3000
npm run check    # every test
```

To follow one story by hand, use "Viewing as" to switch role:

1. As the site engineer, open **Demands**, add a photo, tick "complete" and raise it.
2. As the owner, open **Payments**. The photo is there. Release it with the code shown.
3. Open **Signed records** and choose "Check the records".
4. Reload the page: it's all still there.

| Suite | Result |
|---|---|
| Unit and server | 253 passed; the server tests also run on Postgres 17 in CI |
| Playwright | 403 passed, 7 skipped on purpose |
| Screenshot comparison, 1440 and 390 px, device light and dark | every screen within the 2% limit |

The sweep of every route now waits until the flat has come from the server before it checks the screen.

## Connecting Supabase

You:

1. Create a free project at supabase.com, region **Mumbai (ap-south-1)**.
2. Copy `DATABASE_URL` from Connect → Transaction pooler, and put it in `apps/web/.env.local`, which git ignores. Don't send it in chat.
3. In the same file, set `SESSION_SECRET` to a random text of at least 32 characters.

Then I will:

1. write and test the Supabase Storage version of photo storage; until then uploads are refused on a hosted database;
2. run the migrations and tests against the project;
3. set up the private demo on Vercel, which also needs your account.

## Known limits

- **Removing the newest audit entries isn't noticed.** Any other change to the log is. Catching this needs a copy of the latest hash kept somewhere else.
- **The other side's changes appear within 20 seconds,** or at once on coming back to the page. It isn't instant.
- **"Taken on site" is what the phone says.** The server doesn't check it until Phase 8.
- **Demo copies are never deleted.** That matters once the demo is online on a free plan, so clean-up belongs with going live.

## Next

Phase 4: the render pipeline. It needs Docker Desktop running on this PC.
