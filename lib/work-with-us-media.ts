/**
 * Photos for UP's own "Work with us" slide in Stories and card in the feed.
 *
 * Free-licence Unsplash photos already in use in the app (lib/resources/stock-covers.json),
 * picked because they show the audience a partner reaches: young African professionals,
 * a team at work, an event crowd. They take turns, so repeated slides do not look the same.
 */
export type WorkWithUsPhoto = { url: string; credit: string }

export const WORK_WITH_US_PHOTOS: WorkWithUsPhoto[] = [
  {
    url: "https://images.unsplash.com/photo-1716482554453-96d8b4213d77?w=1080&q=80&auto=format&fit=crop",
    credit: "Blessing Olarewaju / Unsplash",
  },
  {
    url: "https://images.unsplash.com/photo-1573164574397-dd250bc8a598?w=1080&q=80&auto=format&fit=crop",
    credit: "Christina @ wocintechchat.com M / Unsplash",
  },
  {
    url: "https://images.unsplash.com/photo-1689844759889-f8d92bd8a03a?w=1080&q=80&auto=format&fit=crop",
    credit: "Sydney Sibanda / Unsplash",
  },
]

/** The photo for the n-th Work with us slide or card (any integer, wraps round). */
export function workWithUsPhoto(n: number): WorkWithUsPhoto {
  const len = WORK_WITH_US_PHOTOS.length
  return WORK_WITH_US_PHOTOS[((Math.floor(n) % len) + len) % len]
}

/**
 * The words on the Work with us card and story slide. One is picked per showing,
 * mixed by day so the order changes daily, and stable within a day so a story
 * reopened at the same slide reads the same.
 */
export type WorkWithUsCopy = { title: string; body: string }

export const WORK_WITH_US_COPY: WorkWithUsCopy[] = [
  {
    title: "List your event, your job, your opportunity, with us on UP.",
    body: "Reach 19,000+ ambitious young Africans who are ready to apply, attend and show up.",
  },
  {
    title: "List your event, your job, your resource, with us on UP.",
    body: "Your next hire, attendee or scholar is already scrolling here.",
  },
  {
    title: "Hiring? Hosting? Offering a scholarship?",
    body: "List it with us on UP and get it in front of the people it's meant for.",
  },
  {
    title: "Your event. Your job. Your opportunity. On UP.",
    body: "List it with us and reach Africa's most driven young talent.",
  },
  {
    title: "Give access. Get seen on UP.",
    body: "List your opportunity, event, job or resource where 19,000+ young Africans look for what is next.",
  },
  {
    title: "Are you an organization? List it on UP.",
    body: "Put your opportunity, event, job or resource in front of 19,000+ ambitious young Africans.",
  },
  {
    title: "Got an opportunity, event, job or resource?",
    body: "List it on UP and put it in front of 19,000+ ambitious young Africans.",
  },
]

/** Lines for the floating button: the big label and the line under it. */
export const WORK_WITH_US_BUTTON_LINES: { label: string; sub: string }[] = [
  { label: "Work with us", sub: "List your opportunity, event, job or resource" },
  { label: "Work with us", sub: "List your event, job or opportunity on UP" },
  { label: "Work with us", sub: "Post your event, job or resource" },
  { label: "List with UP", sub: "Your event. Your job. Your opportunity." },
]

function dayHash(day: string): number {
  let h = 2166136261
  for (let i = 0; i < day.length; i++) {
    h ^= day.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** The words for the n-th Work with us showing on `day`. */
export function workWithUsCopy(n: number, day: string = new Date().toDateString()): WorkWithUsCopy {
  const len = WORK_WITH_US_COPY.length
  return WORK_WITH_US_COPY[(((Math.floor(n) + dayHash(day)) % len) + len) % len]
}
