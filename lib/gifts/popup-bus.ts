/**
 * Open the gift popup for a specific gift, from anywhere in the app.
 *
 * The popup normally shows only the gift announcement (newest unseen gift).
 * The advent calendar uses this instead: tapping an open door hands that
 * day's gift straight to the celebratory popup (confetti, the dressed mascot,
 * the holiday fly-by). A window event keeps the two components decoupled.
 */

import type { Gift } from "@/lib/gifts/types"

export const GIFT_POPUP_EVENT = "up:open-gift-popup"

export function openGiftPopup(gift: Gift): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent<Gift>(GIFT_POPUP_EVENT, { detail: gift }))
}
