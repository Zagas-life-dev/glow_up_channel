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
- [ ] PostHog deletion on request (#48), optional. Without these, "Delete my tracking
      data" and account deletion clear UP's own data and reset PostHog in the browser,
      but the person's past events stay in PostHog until its own retention ends:
  - `POSTHOG_PERSONAL_API_KEY`: a PostHog personal API key with `person:write` on
    the project (Settings > Personal API keys). Server only, never `NEXT_PUBLIC_`.
  - `POSTHOG_PROJECT_ID`: the project's number (in the project URL).
  - `POSTHOG_API_HOST`: `https://eu.posthog.com` (default) or `https://us.posthog.com`.

Frontend (Vercel):

- [ ] `SHARE_CLICK_SECRET`: same value as the backend.
- [ ] `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: Google OAuth web client id, for One Tap. One Tap
      also needs the backend's `/api/auth/google` from the laptop.
- [ ] Google Cloud console: add the production domain (and `www.`) to the OAuth client's
      Authorised JavaScript origins, or One Tap will not show.
- [ ] `NEXT_PUBLIC_BACKEND_URL`: unchanged, confirm it points at production.
- [ ] PostHog and Clarity (#44, #47), all optional; leave unset to keep them off.
      **Setting `NEXT_PUBLIC_POSTHOG_KEY` (or the Clarity id) is what turns the cookie
      notice on**: with neither set, no notice shows and nothing third-party loads.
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
- [ ] PostHog only loads after the visitor taps Accept in the cookie notice (#48).
      Then it gets the named events on every page; replays and heatmaps run on key
      pages only. Browsers sending Global Privacy Control get no notice and nothing
      loads.
- [ ] PostHog project settings, also: data retention 1 year or less (Settings >
      Project > Data retention), to match the privacy policy; "Person profiles:
      identified only" is set from the code.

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
      per spell away for at-risk members).
- [ ] 400-day TTL on `subscription_events.at` and `churn_flags.flaggedAt` (#48). If
      either collection already has a plain index on that field in production, the
      startup log skips it (error 85): drop the old index once, then restart so the
      TTL one is made. Check with `db.subscription_events.getIndexes()`.
- [ ] Every beacon row now also stores `event` (the canonical name), `sid` and `share`
      (#46). Rows from before deploy do not have them; nothing needs backfilling.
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
- [ ] New job: `retentionSweep` daily 03:45 UTC (04:45 Lagos). Deletes tracking rows
      older than 400 days from the older collections that have no TTL index
      (`share_clicks`, `user_activities`, `content_engagement_events`,
      `playlist_item_clicks`, `playlist_save_events`, `story_events`,
      `anon_engagements`, `click_tracking`). **The first run may delete a lot** if
      production has years of `user_activities`: run it once by hand off-peak, and take
      a backup first if anyone wants old data kept as totals.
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
- [ ] Fresh browser on the live site: the cookie notice shows (after the location
      prompt is closed). Decline: nothing goes to PostHog (DevTools > Network, filter
      "posthog"). Accept in another browser: `page_viewed` shows in PostHog >
      Activity with `up_vid`, `sid` and `share` properties.
- [ ] Sign in with consent given: the PostHog person changes to the account id, with
      `role` and no email.
- [ ] Cookie policy page > "Delete my tracking data": confirms, and `page_views` rows
      for that visitor id are gone. Admin > Settings (super admin) > Privacy requests:
      delete by email works.
- [ ] Build the funnels in PostHog (listed in `docs/EVENTS.md`): visit to sign-up,
      discovery to apply, share loop by `share`, paying, search success.
- [ ] Admin > Analytics opens the new Overview: alerts, five headline numbers, the
      visit-to-outcome funnel and three daily charts fill in. The 16 old tabs are now
      5 sections (Overview, Growth, User flow, Engagement, Users); old bookmarks still
      open, inside their section. Growth > Summary shows the channels table filled.
- [ ] Spot-check `tap_counts` labels in production for anything personal (names,
      typed text). Names are stripped from profile links and `[data-private]` areas;
      add `data-private` to any other place that shows a person's name on a button.

## 7. Privacy (#48): built, needs a human review

- [ ] Have someone responsible for legal read the updated **Privacy Policy**
      (`app/privacy-policy/page.tsx`, dated 5 Dec 2026) and the rewritten **Cookie
      Policy** (`app/cookie-policy/page.tsx`). They now cover: first-party usage
      statistics under legitimate interests with an opt-out; PostHog and Microsoft
      Clarity as processors, consent only; the full cookie list (`up_vid`, `up_ref`,
      `up_new`, `up_known`, `up_consent`, `up_traffic`, `up_out`, `up_survey`, PostHog
      `ph_*`, Clarity `_clck`/`_clsk`); Paystack as a processor; Global Privacy Control;
      400-day retention; "Delete my tracking data". The old Cookie Policy mentioned
      Adsterra advertising cookies; UP has no ad code, so that section was removed.
      Put it back if ads are planned.
- [ ] If Clarity will never be used, remove its rows from both policies.
- [ ] Decide whether to email members about the policy change (material change to
      tracking).
- [ ] Account deletion (`DELETE /api/auth/delete-account`) now deletes tracking data
      first. If the laptop has its own version of `authController.deleteAccount`, keep
      the `privacyService.deleteTracking({ userId })` call when merging.
- [ ] New backend route `/api/privacy` (`delete-tracking`, 10 per hour per IP;
      `admin/delete-tracking`, admins). Check the production rate limiter and CORS
      allow `POST` from the site.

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
- New frontend dependency: `posthog-js` (loaded only after consent).
- Event names (#46): one scheme, listed with where each is stored in
  `docs/EVENTS.md`. Frontend `lib/analytics/events.ts` and backend
  `trafficService.eventName` must stay in step; both have a test with the same
  fixture. Taps stay anonymous (counted, no visitor id), by design.
- "UP's own usage statistics" can be turned off in cookie settings; then nothing is
  sent to UP's beacon or to PostHog. It is on by default (legitimate interests).

- Admin restructure, batch 1: new backend route `GET /api/analytics/health?days=7|30|90`
  (admins) feeds the Overview. It reads existing collections only; on a big
  `page_views` the 90-day view is the slowest query, so try it once after deploy.
  The "Needs a look" alerts fire on: a button tapped 10+ times with no response, any
  unfinished payment, sign-in codes that failed to send, pages slower than 4 s
  (p75, 20+ loads), over 20% of searches finding nothing (20+ searches), and members
  newly gone quiet.

- Admin restructure, batch 2: `GET /api/analytics/growth?days=` (admins) feeds
  Analytics > Growth > Summary: new vs returning visitors, sign-ups and sign-up rate
  per channel (first touch: share referral, else the first visit's source), and
  week-2 return per channel. It looks up the first visit of every visitor in the
  period, so the 90-day view is heavy on a big `page_views`: try it once after
  deploy. The Growth summary also reads the existing traffic, shares, locations,
  demographics and heard-from reports; if one fails, its block shows loading and
  the rest still work.

### Admin rebuild, batch 3: User flow summary (frontend only)
- New page `/dashboard/admin/analytics/flow` (was a redirect). Built from the existing sign-up, discovery, journey and surveys reports, so there's **no new backend route**.
- Shows "What to fix first" findings, 4 stages (becoming a member, finding a listing, applying, after applying) and tables of problems.
- After deploy: open Analytics → User flow. Check that the findings and stage cards load, and that each "See detail" link opens the right sub-page.

### Admin rebuild, batch 4: Engagement summary (frontend only)
- New page `/dashboard/admin/analytics/engagement` (was a redirect to Coming back). Built from the existing retention, email deliverability, interactions, listings and playlists reports, so there's **no new backend route**.
- Shows 4 headline numbers, "What to look at first" findings, week-2 return by sign-up week and by channel, which messages bring people back, email health, usage cards and top listings and playlists.
- Week-2 return always looks back at least 30 days of sign-ups, even on the 7-day view, so it has people to measure.
- After deploy: open Analytics → Engagement. Check that it opens on Summary, the cards load and each detail link works.

### Admin rebuild, batch 5: Users list and per-person page (backend + frontend)
- New backend routes, **super admin only** (personal data): `GET /api/admin/people` (list, search,
  groups, paging) and `GET /api/admin/people/:userId` (everything about one member).
  Service: `src/services/userInsightService.js`. Nothing new is stored, so there's no new index.
  It reads `page_views` by `userId` and `vid` (indexes already listed in section 4).
- `/dashboard/admin/users` was rewritten. It shows a search box (name or email), groups (Everyone, Joined this
  week, Gone quiet, Email not confirmed, Staff) with counts, and a table showing joined, last seen, came from,
  active days, apply clicks and flags. Excel export and the Pending approvals link stay on this page.
- `/dashboard/admin/users/[id]` was rewritten. It shows a one-line summary, 6 totals, a day-by-day timeline with filters,
  how they joined (method, channel, who shared UP with them, heard-from), the account, profile answers,
  outcomes after applying, devices, messages sent, payments, and account actions.
  - The actions are approve/reject, change role, switch off and delete tracking data. Delete uses the existing
    `/api/privacy/admin/delete-tracking`.
  - The old list page's row buttons (approve, reject, switch off, change role) **moved to this page**.
- If the laptop also changed `app/dashboard/admin/users/page.tsx`, `app/dashboard/admin/users/[id]/page.tsx` or
  `src/routes/admin.js`, merge by hand. Keep the new pages, and carry over any new action into the person page.
- After deploy:
  1. Admin > Users: search a known member by surname. Their row shows where they came from.
  2. Open the member: the timeline fills and "How they joined" is right.
  3. On a test account, press "Delete their tracking data". The account stays and their `page_views` are gone.

<!-- Items still to be built are added below as each batch is finished. -->
