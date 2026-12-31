# UP event catalog (tracking list #46)

One pipeline, one naming scheme. Every event:

- is named `object_action`, past tense, snake_case;
- carries `up_vid` (visitor id, stored as `vid`), `sid` (session id) and `share` (the share code this browser first arrived by, from the `up_ref` cookie) when there is one;
- goes through `lib/traffic.ts` → `POST /api/metrics/traffic` → `trafficService.collect`, which stores the same `event` name on the row;
- is also sent to PostHog when it is marked **PH** and the visitor said yes in the cookie notice (`lib/analytics/posthog.ts`).

Names are defined twice and must match: `lib/analytics/events.ts` (frontend) and `eventName()` in `src/services/trafficService.js` (backend). A unit test in each repo pins them.

Nothing is recorded when the visitor turns off "UP's own usage statistics" in cookie settings.

## Beacon events (stored on UP's servers)

| Event | When | Collection | PH |
|---|---|---|---|
| `page_viewed` | A page is shown | `page_views` | ✓ |
| `page_performance_measured` | Web vitals for the page load | `page_views` (perf fields) | |
| `page_scrolled` / `page_time_recorded` | Leaving a page: depth, active time | `page_views` (updated) | |
| `listing_card_seen` | A card is on screen for 2s | `card_events` | |
| `listing_card_opened` | A card is opened | `card_events` | ✓ |
| `search_performed` | A search runs (text is stored on our servers only, never sent to PostHog) | `search_events` | ✓ |
| `apply_clicked` | An apply link is followed (via `apply` or `story`) | `outbound_clicks` | ✓ |
| `link_out_clicked` | Any other link off UP | `outbound_clicks` | ✓ |
| `returned_from_link` | Back on UP after a link out | `outbound_clicks` (updated) | ✓ |
| `element_tapped` / `rage_clicked` / `dead_clicked` | Taps (counted, not tied to a visitor) | `tap_counts` | |
| `reels_viewed` / `reel_opened` / `reel_double_tapped` / `reel_swipe_cancelled` | For You reels: feed shown; a listing opened (by what was tapped, or by swipe); a double tap; a swipe let go. One counter row per browser per day, never which listing | `reel_days` | |
| `auth_form_viewed`, `auth_email_entered`, `auth_code_sent`, `auth_code_send_failed`, `auth_code_entered`, `auth_code_rejected`, `auth_google_failed`, `auth_one_tap_shown` | Steps of signing up or in | `auth_events` | ✓ |
| `signed_up` / `signed_in` | Account created / signed in | `auth_events` | ✓ |
| `payment_price_viewed`, `payment_started`, `payment_completed`, `payment_failed`, `payment_resume_offered` | Paying for a Work with us order | `pay_events` | ✓ |
| `survey_shown`, `survey_answered`, `survey_dismissed` | One-question surveys | `survey_responses` | ✓ |

## App events (stored by their own feature; mirrored to PostHog via `track()`)

| Event | Where it is stored | Sent from |
|---|---|---|
| `listing_viewed` | view ledgers + `metrics.viewCount` | `ApiClient.recordFeedContentView` (only when newly counted) |
| `listing_saved` | `saved_items` | `ApiClient.saveItem` |
| `listing_liked` | likes | `ApiClient.likeItem` |
| `listing_shared` | share ledgers, `share_links` | `ApiClient.recordFeedShare` |
| `playlist_item_added` | playlists | `ApiClient.recordFeedPlaylistAdd` |
| `apply_outcome_reported` | application tracker | `trackTrackerAnswer(status)` |
| `guest_apply_test_recorded` | `anon_engagements` (A/B test, ended) | `recordGuestApplyEvent` |

## Properties sent to PostHog

Only these (see `safeProps`): path, contentType, contentId, surface, pos, via, host, awayMs, how, mode, method, newUser, reason, amountNg, track, state, ref, survey, answer, results, tab, source, medium, status, action, arm — plus `up_vid`, `sid`, `share`. Never search text, tap labels, emails or names.

## Identity in PostHog

- Anonymous: the distinct id is the visitor id (`up_vid`). `person_profiles: identified_only`, so anonymous visitors do not create person profiles.
- Signed in: `identify(accountId, { role })`. Never email or name.
- Signed out: `reset()`, then the visitor id is registered again as a property.
- Deleting tracking data: PostHog `reset(true)` in the browser; the backend deletes the person (and events) when `POSTHOG_PERSONAL_API_KEY` is set.

## Suggested PostHog funnels

1. **Visit → sign-up:** `page_viewed` → `auth_form_viewed` → `auth_code_sent` → `signed_up`.
2. **Discovery → apply:** `page_viewed` → `listing_card_opened` → `apply_clicked` → `apply_outcome_reported`.
3. **Share loop:** `listing_shared` → (other visitor, same `share`) `page_viewed` → `signed_up`. Break down by `share`.
4. **Paying:** `payment_price_viewed` → `payment_started` → `payment_completed`.
5. **Search success:** `search_performed` → `listing_card_opened` (within 5 min).

## Retention

All tracking rows are deleted after 400 days: by TTL index on the beacon collections, and by the daily `retentionSweep` job for older collections (`privacyService.SWEEP`).
