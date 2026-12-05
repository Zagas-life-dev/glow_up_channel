# Before production: tracking list rollout

Everything on branch `claude/youthful-euler-tbmlpk` (frontend `glow_up_channel`
and backend `latest-glowup-channel`) that still has to happen before it goes
live. Coding first; all of this is done on the laptop at the end.

Kept up to date as each batch of the tracking list is finished.

## 1. Merge and consolidate (laptop)

- [ ] Push the laptop's local work to GitHub: Google sign-in (`POST /api/auth/google`)
      and email-code sign-in (`POST /api/auth/code/request`, `/api/auth/code/verify`),
      plus the other local fixes.
- [ ] Pull `claude/youthful-euler-tbmlpk` in both repos and merge with the laptop work.
      Expect conflicts in `src/routes/auth.js`, `src/controllers/authController.js`,
      `lib/api-client.ts`, `middleware.ts`.
- [ ] When merging the laptop's sign-in code, keep the sign-up tracking (#37-38):
      `components/up/passwordless-auth.tsx` and `components/google-one-tap.tsx` call
      `trackAuth(...)` at each step and read `visitorId()` **before** signing in
      (signing in clears the visitor id). If the laptop version of these files wins
      the merge, add those calls back.
- [ ] The laptop's `/api/auth/code/request`, `/code/verify` and `/google` must answer
      errors with a real HTTP status (400 wrong code, 429 too many, ...): the funnel
      records the status as the failure reason. `lib/api-client.ts` now puts
      `status` on thrown errors.
- [ ] After merging, run the tests in both repos (`npx jest` in the backend,
      `npx vitest run` and `npx tsc --noEmit` in the frontend) and fix anything
      the merge broke.
- [ ] Known failures that were already there before this work (fix or accept):
  - Backend: `src/services/__tests__/emailDeliverability.test.js` (1 test).
  - Frontend: 6 test files that fail to load because they import backend paths;
    5 `tsc` errors in those same test files.

## 2. Environment variables

Backend (Render / server):

- [ ] `SHARE_CLICK_SECRET`: a long random string. **Must be the same value** on the
      frontend (middleware signs share clicks with it).
- [ ] `IP_HASH_SALT`: a long random string, set once and never changed (IP addresses
      are stored only as salted hashes; changing it breaks matching of old rows).
      Falls back to `JWT_SECRET` if unset; set it explicitly.

Frontend (Vercel):

- [ ] `SHARE_CLICK_SECRET`: same value as the backend.
- [ ] `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: Google OAuth web client id, for One Tap. One Tap
      also needs the backend's `/api/auth/google` from the laptop.
- [ ] Google Cloud console: add the production domain (and `www.`) to the OAuth client's
      Authorised JavaScript origins, or One Tap will not show.
- [ ] `NEXT_PUBLIC_BACKEND_URL`: unchanged, confirm it points at production.
- [ ] Session replays and heatmaps (#44), all optional; leave unset to keep them off:
  - `NEXT_PUBLIC_POSTHOG_KEY`: the PostHog project key (`phc_...`).
  - `NEXT_PUBLIC_POSTHOG_HOST`: `https://eu.i.posthog.com` (default) or
    `https://us.i.posthog.com`, matching where the project was made.
  - `NEXT_PUBLIC_REPLAY_SAMPLE`: share of sessions recorded, `0.25` by default.
  - `NEXT_PUBLIC_CLARITY_ID`: Microsoft Clarity project id (optional, free heatmaps).
- [ ] PostHog project settings: turn on "Discard client IP data", session replay,
      and heatmaps; set the recording domain to the production domain. Leave
      autocapture off (UP's own beacon counts pages and taps).
- [ ] Clarity project settings (if used): masking "Strict" or "Balanced", and add the
      production domain. Clarity also masks inputs by default.
- [ ] Replays and heatmaps only start after the visitor agrees to non-essential
      tracking. The cookie notice that asks comes with #48; **until #48 is live,
      nothing is recorded** even with the keys set.

## 3. One-off scripts (backend, after deploy)

- [ ] `node scripts/hash-stored-ips.js --dry-run`, check the count, then
      `node scripts/hash-stored-ips.js` to replace stored IP addresses with hashes.

## 4. Database

New collections and indexes are created automatically when the backend starts
(`src/config/database.js`). Check after the first start that they exist:

- [ ] `share_links`, `share_clicks` (share attribution).
- [ ] `page_views`, `page_perf` (traffic, 400-day TTL).
- [ ] `card_events`, `search_events`, `user_interests` (discovery; first two 400-day TTL).
- [ ] `outbound_clicks` (journey, 400-day TTL).
- [ ] `auth_events` (sign-up and sign-in steps, 400-day TTL).
- [ ] `tap_counts` (taps, dead and rage clicks, 400-day TTL), `subscription_events`
      (dated subscribe/unsubscribe history; no TTL, small).
- [ ] `survey_responses` (one-question surveys after an apply, 400-day TTL).
- [ ] `pay_events` (Work with us payment steps, 400-day TTL), `churn_flags` (one row
      per spell away for at-risk members; no TTL, small).
- [ ] New indexes on existing big collections (#40-42): `page_views` `{userId, at}`
      (partial) and `{vid, at}`; `users` `atRisk.flaggedAt` (sparse). `page_views` is
      the largest collection: let these build off-peak.
- [ ] Watch the first index build on large collections (`page_views` partial index on
      `contentType, contentId, at`); run it off-peak if the data is big.

## 5. Cron worker (`cron-worker/`, Cloudflare)

- [ ] Redeploy the worker (`cron-worker/src/schedule.js` changed).
- [ ] New job: `savedReopen` daily 16:00 UTC (17:00 Lagos), "Still interested?" push
      for saves 3-10 days old never opened again.
- [ ] New job: `atRiskFlags` daily 03:15 UTC (04:15 Lagos). Sends nothing: flags
      members away 14+ days (`users.atRisk`) and clears the flag when they return.
      Admin > Analytics > Retention says "Not checked yet" until it has run once; to
      fill it straight away, trigger it once by hand after deploy.
- [ ] Check `CRON_SECRET` is still set on both the worker and the backend.

## 6. Check in production after deploy

- [ ] Share a listing on WhatsApp: the preview says "<name> shared this with you".
- [ ] Open a shared link in a fresh browser: the click shows in Admin > Analytics > Shares.
- [ ] Admin > Analytics > Traffic, Discovery, Journey all load and start filling.
- [ ] Click an apply button: a row appears in `outbound_clicks` with the host only.
- [ ] Open UP inside Instagram/TikTok: the "Open in browser" bar shows.
- [ ] Admin > Analytics > Interactions: taps start counting within minutes; check the
      Dead clicks table after a day for buttons that really are broken.
- [ ] Sign up with a fresh email on the live site: Admin > Analytics > Sign-up shows
      one visitor through every step, and the new account under "Email code".
- [ ] Admin > Analytics > Retention loads; push "came back" fills within a day.
- [ ] Start a Work with us promotion order, press pay, close Paystack and come back:
      `pay_events` shows `price_view`, `pay_click`, `unpaid` with Paystack's method and
      status. Then one real (small) paid order: a `paid` row and the order's
      `payment.channel` show under "How they paid".
- [ ] Apply to a listing while signed in, come back after 20+ seconds, answer
      "Submitted": the "How easy was it to apply?" card follows. Answers show in
      Admin > Analytics > Journey under "After an apply".
- [ ] With PostHog set and consent given: open a listing and check a replay appears
      in PostHog, with typed text and your name in the sidebar masked.
- [ ] Spot-check `tap_counts` labels in production for anything personal (names,
      typed text). Names are stripped from profile links and `[data-private]` areas;
      add `data-private` to any other place that shows a person's name on a button.

## 7. Privacy (list item 48, before or with launch)

- [ ] Privacy policy update covering: share-link attribution, visitor id cookie
      (`up_vid`), first-touch referral cookie (`up_ref`), visitor-state cookies (`up_new`, `up_known`), page views, scroll and time on
      page, searches, outbound clicks (site only), learned interests, hashed IPs,
      payment steps (amount, method, order ref; no card or contact details), and the
      "away 14+ days" flag on accounts, answers to one-question surveys, and (with
      consent) session replays and heatmaps by PostHog and Microsoft Clarity on key
      pages, with typed text and names masked. Name both as processors.
- [ ] Retention limits stated: tracking data kept 400 days (enforced by TTL indexes).

## 8. Notes for the record

- List item 36 asks for video plays. UP has no video player, so "plays" are story
  decks (completion and the frame people stop at) and walking through a playlist.
  If video is added later, it needs its own play/progress events.
- Sign-up steps, method per account and the per-method split of time to first
  action start at deploy; accounts made before show as "Before tracking".
- Google sign-up is paused on the sign-up page (button shows on sign-in only), so
  the Google button row will only show sign-ins until that is switched back on.
- Subscribe history starts at deploy (`subscription_events`); earlier subscribes
  show in the live counts but not in the per-day report.

- Retention (#40): day 1 = the next day, day 7 = any day 7-13, day 30 = any day
  30-59 after signing up; members too new for a window are left out. "First came
  from" uses the share referral, else the earliest page view of the account's
  visitor ids, so accounts made before the traffic beacon read "Before tracking".
- Notifications (#41): `notification_log` keeps 90 days, so ranges over 90 show 90.
  Email opens are unreliable (Apple Mail opens everything); clicks and "came back
  within 24 h" are the firmer numbers.
- Payments (#43): Paystack only reports the method for finished payments and for
  people who come back from Paystack. Closing the Paystack tab shows as "Not known".
  `/work-with-us/api/verify` now also returns `channel`, `state` and `ref`.
- At-risk (#42) only flags; it does not send a win-back push. The existing comeback
  pushes are unchanged.

- Replays and heatmaps (#44) run on key pages only: home, listing pages, search,
  playlists, sign-up/sign-in, Work with us. Account, dashboard, admin and settings
  pages are never recorded. Add `data-private` to anything that shows a person's
  name or email on a key page, and `data-no-replay` to hide a whole area.
  PostHog's heatmaps load its own small dead-click helper; that is expected.
- Surveys (#45): members get a follow-up after answering the tracker sheet
  ("Submitted": how easy; "Started": what's holding you up). Visitors not signed in
  get "Did you apply?" after a story apply link. The guest apply A/B test ended
  4 Dec (everyone gets "Sign in to apply"); if it is switched back on, its "track
  it" offer now appears inside the "Did you apply?" card instead of a separate toast,
  and still records `track_ask_shown` / `signup_start`.
- New frontend dependency: `posthog-js` (loaded only after consent, on key pages).

<!-- Items still to be built are added below as each batch is finished. -->
