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
