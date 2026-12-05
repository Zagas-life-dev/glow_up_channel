# Handoff: tracking list + admin rebuild

Branch `claude/youthful-euler-tbmlpk` in both repos. Neither repo has unpushed work and neither is behind `main`.

| Repo | Role | Commits ahead of `main` | Latest |
|---|---|---|---|
| `glow_up_channel` | Next.js frontend | 21 | `8ff411b` |
| `latest-glowup-channel` | Express/MongoDB backend | 20 | `e4a7e96` |

Nothing has been merged into `main`, no PRs are open, and nothing has been deployed.
The full deploy checklist, with every env var, index and check, is
[`docs/PRE-DEPLOY-CHECKLIST.md`](./PRE-DEPLOY-CHECKLIST.md). This file is the short version.

---

## 1. To do on the laptop (in this order)

1. **Push the laptop's own work** to GitHub: Google sign-in (`POST /api/auth/google`),
   email-code sign-in (`/api/auth/code/request`, `/code/verify`) and the other local fixes.
2. **Merge** `claude/youthful-euler-tbmlpk` with the laptop work in both repos (hot spots in section 4).
3. **Run tests after the merge:**
   - Backend: `npx jest`.
   - Frontend: `npx vitest run` and `npx tsc --noEmit`.
   - Failures that already existed: backend `emailDeliverability.test.js` (1 test); frontend 6 test files that fail to load.
4. **Set env vars:**
   - Backend: `SHARE_CLICK_SECRET` (the same value as on the frontend), `IP_HASH_SALT`.
     Optional: `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`, `POSTHOG_API_HOST`.
   - Frontend: `SHARE_CLICK_SECRET`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
     Optional: `NEXT_PUBLIC_POSTHOG_KEY` (setting it turns the cookie notice on), `NEXT_PUBLIC_POSTHOG_HOST`,
     `NEXT_PUBLIC_REPLAY_SAMPLE`, `NEXT_PUBLIC_CLARITY_ID`.
   - Google Cloud: add the production domain to the OAuth client's JavaScript origins.
5. **Deploy the backend, then the frontend, then the Cloudflare cron worker:**
   - Redeploy `cron-worker/`, because `cron-worker/src/schedule.js` changed.
   - New daily jobs:
     - `savedReopen` at 16:00 UTC.
     - `atRiskFlags` at 03:15 UTC. Trigger it once by hand after deploy.
     - `retentionSweep` at 03:45 UTC. Back up first, then run the first sweep by hand off-peak, because it may delete a lot of old `user_activities`.
   - Check that `CRON_SECRET` is set on both the worker and the backend.

After deploy:

- Run `node scripts/hash-stored-ips.js --dry-run`, then run it for real.
- Let the new `page_views` indexes build off-peak.
- Work through checklist section 6 ("Check in production").
- Have someone responsible for legal read the Privacy and Cookie policies (checklist section 7).

## 2. What was built on this branch

**Tracking list, items 1–48** (5–8 were skipped earlier in the session):

- Share links with a code per share, and sign-up attribution.
- Personalised link previews.
- Visitor states.
- Traffic, discovery, journey, interactions, sign-up, retention and payments tracking.
- Replays and heatmaps (PostHog, consent only).
- Surveys after an apply.
- One event-name scheme.
- Cookie notice, "Delete my tracking data" and a 400-day retention sweep.

**Admin rebuild, 5 batches.** Analytics is now 5 sections (Overview, Growth, User flow, Engagement, Users) instead of 16 tabs, and old URLs still work:

| Batch | What | Backend | Frontend |
|---|---|---|---|
| 1 | Overview page and sidebar/section navigation. New `GET /api/analytics/health` | `1a62cee` | `7955bda` |
| 2 | Growth summary. New `GET /api/analytics/growth` | `51886b5` | `b6e7c03` |
| 3 | User flow summary (reuses existing reports) | — | `3ecf2fa` |
| 4 | Engagement summary (reuses existing reports) | — | `306d14a` |
| 5 | Users list and a page per person. New `GET /api/admin/people` and `/api/admin/people/:userId` (super admin only) | `e4a7e96` | `8ff411b` |

**Tests at hand-off:**

- Backend: 914 of 915 pass. The one failure is the `emailDeliverability` test, which already failed before this work.
- Frontend: 520 of 520 pass and `tsc` is clean, apart from the 6 test files above.
- Browser tests (all passed): Overview 13/13, Growth 14/14, User flow 10/10, Engagement 9/9, Users 13/13.

## 3. Missing, dropped or not yet done

1. **Old Users list features that were dropped in batch 5:**
   - The role and status filter dropdowns (replaced by groups: Everyone, Joined this week, Gone quiet, Email not confirmed, Staff).
   - The total/pending/approved/rejected stat cards.
   - The row buttons. Approve, reject, switch off and change role now live on the person page.
   - The user preferences block (`user_preferences`) from the old detail page.

   Add any of these back if they're still wanted.
2. **The browser test scripts are not in the repo.** They were in a temporary session folder and will be lost. Only the unit tests are committed:
   - Frontend: `lib/admin/people.test.ts`, `lib/analytics/{health,growth,flow,engagement}.test.ts`, `components/admin/nav.test.ts`.
   - Backend: `src/services/__tests__/userInsight.test.js`.
3. **Not built here (out of scope):** the Google sign-in and email-code backend routes. They are on the laptop.
4. **Items from the checklist that need a human:**
   - The legal review of the policies.
   - Deciding whether to email members about the policy change.
   - Spot-checking `tap_counts` labels in production for anything personal.
   - The PostHog project settings.
5. **Heavy queries to try once after deploy:** the 90-day views of Overview and Growth, and the per-person page for very active members. They read `page_views` by `userId` and `vid` (5,000 rows max per person, timeline capped at 150).

## 4. Where merges will conflict

**Backend (`latest-glowup-channel`):**

- `src/routes/auth.js` and `src/controllers/authController.js`: laptop sign-in code.
  Keep `privacyService.deleteTracking({ userId })` in `deleteAccount`. Error responses must use real HTTP status codes.
- `src/routes/admin.js`: the new `/people` routes and the `userInsight` require.
- `server.js`: route mounts (`/api/privacy`, analytics).
- `src/config/database.js`: new collections and indexes.
- `src/services/trafficService.js`: the beacon collector. Its event names must stay in step with the frontend's `lib/analytics/events.ts`.

**Frontend (`glow_up_channel`):**

- `lib/api-client.ts`: it now puts `status` on thrown errors.
- `middleware.ts`: share-click logging and the first-touch cookie.
- `components/up/passwordless-auth.tsx` and `components/google-one-tap.tsx`: keep the `trackAuth(...)` calls, and read `visitorId()` **before** sign-in.
- `app/dashboard/admin/users/page.tsx` and `app/dashboard/admin/users/[id]/page.tsx`: fully rewritten. Keep the new versions, and carry over any laptop changes to them by hand.
- `components/admin/nav.ts`, `components/admin/analytics-sections.ts`, and `app/privacy-policy` / `app/cookie-policy`.
