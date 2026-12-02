/**
 * Local development only: a sample advent calendar for `?adventMock=1`.
 *
 * There are no real door gifts before an admin sets them, and the doors only
 * open from 13 December, so the whole flow (auto-open, tapping a door, the
 * gift popup) cannot otherwise be tried locally. This pretends it is
 * 16 December 10:00 Lagos: doors 1-4 are open, 1-2 already opened, door 4 is
 * today. Gift ids start with "preview-", which the gift popup treats as
 * samples (its View button just closes). Never used in a production build.
 */

import type { AdventCalendar, Gift } from "@/lib/gifts/types"

const TITLES = [
  "Free CV template pack",
  "LinkedIn profile masterclass",
  "Scholarship guide 2027",
  "Interview cheat sheet",
  "Cover letter toolkit",
  "Remote job board list",
  "Salary negotiation script",
  "Personal branding workbook",
  "Grant writing starter kit",
  "Portfolio templates",
  "Networking message bank",
  "2027 opportunity planner",
]

function sampleGift(day: number, opened: boolean): Gift {
  return {
    _id: `preview-advent-${day}`,
    title: TITLES[day - 1],
    description: "A ready-to-use pack from UP to help you land your next opportunity. Door " + day + " of your advent calendar.",
    category: "template",
    giftType: "link",
    linkUrl: "https://example.com",
    listing: null,
    fileType: null,
    fileSize: null,
    pageCount: null,
    fileName: null,
    allowDownload: false,
    image: null,
    tags: [],
    adventDay: day,
    adventYear: 2026,
    isActive: true,
    metrics: { viewCount: 0, openCount: 0, likeCount: 0, saveCount: 0, playlistAddCount: 0, downloadCount: 0 },
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    liked: false,
    saved: false,
    openedAt: opened ? new Date().toISOString() : null,
    isNew: !opened,
  }
}

export function mockAdventCalendar(): AdventCalendar {
  const now = Date.parse("2026-12-16T09:00:00Z")
  const days = Array.from({ length: 12 }, (_, i) => {
    const day = i + 1
    const unlockAt = new Date(Date.UTC(2026, 11, 12 + day, -1)).toISOString()
    const unlocked = Date.parse(unlockAt) <= now
    const opened = day <= 2
    return {
      day,
      date: 12 + day,
      unlockAt,
      unlocked,
      hasGift: true,
      canOpen: unlocked,
      opened,
      expired: false,
      adminPreview: false,
      gift: unlocked ? sampleGift(day, opened) : null,
    }
  })
  return {
    year: 2026,
    startsAt: new Date(Date.UTC(2026, 11, 13, -1)).toISOString(),
    closesAt: new Date(Date.UTC(2027, 1, 1, -1)).toISOString(),
    now: new Date(now).toISOString(),
    isAdmin: false,
    signedIn: true,
    closed: false,
    openCount: 4,
    days,
  }
}
