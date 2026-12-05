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
- [ ] Watch the first index build on large collections (`page_views` partial index on
      `contentType, contentId, at`); run it off-peak if the data is big.

## 5. Cron worker (`cron-worker/`, Cloudflare)

- [ ] Redeploy the worker (`cron-worker/src/schedule.js` changed).
- [ ] New job: `savedReopen` daily 16:00 UTC (17:00 Lagos), "Still interested?" push
      for saves 3-10 days old never opened again.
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
- [ ] Spot-check `tap_counts` labels in production for anything personal (names,
      typed text). Names are stripped from profile links and `[data-private]` areas;
      add `data-private` to any other place that shows a person's name on a button.

## 7. Privacy (list item 48, before or with launch)

- [ ] Privacy policy update covering: share-link attribution, visitor id cookie
      (`up_vid`), first-touch referral cookie (`up_ref`), visitor-state cookies (`up_new`, `up_known`), page views, scroll and time on
      page, searches, outbound clicks (site only), learned interests, hashed IPs.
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

<!-- Items still to be built are added below as each batch is finished. -->
