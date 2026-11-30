/**
 * "Where did you hear about UP?" sources. Keys are stored on the profile as `heardFrom.source`;
 * the backend keeps the same list in latest-glowup-channel/src/config/constants.js
 * (HEARD_FROM_SOURCES) — change both together.
 */
export const HEARD_FROM_OPTIONS = [
  { value: 'tiktok', label: 'TikTok' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'x', label: 'X (Twitter)' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'snapchat', label: 'Snapchat' },
  { value: 'word-of-mouth', label: 'Friend / word of mouth' },
  { value: 'google', label: 'Google search' },
  { value: 'school', label: 'School or university' },
  { value: 'event', label: 'An event' },
  { value: 'other', label: 'Other' },
] as const

/** Sources where a page or video link makes sense. */
export const HEARD_FROM_SOCIAL = new Set<string>([
  'tiktok', 'instagram', 'x', 'facebook', 'linkedin', 'youtube', 'whatsapp', 'snapchat',
])

export const heardFromLabel = (source?: string) =>
  HEARD_FROM_OPTIONS.find((o) => o.value === source)?.label || source || ''
