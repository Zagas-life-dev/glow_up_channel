/**
 * What a sheet or dialog focuses as it opens.
 *
 * On a touch screen a focused field brings the keyboard up, which covered half of every
 * sheet that opened on one before anyone had read it. There the sheet itself takes the
 * focus (screen readers still announce it) and the keyboard waits for a tap on the field.
 * With a mouse and a real keyboard, a field marked `data-autofocus` is ready to type in.
 */

export function isTouchScreen(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true
}

/** For Radix's `onOpenAutoFocus`. */
export function focusOnOpen(event: Event) {
  const box = event.currentTarget as HTMLElement | null
  if (!box) return
  const target = isTouchScreen() ? box : box.querySelector<HTMLElement>("[data-autofocus]")
  // Nothing marked: Radix's own choice, the first control.
  if (!target) return
  event.preventDefault()
  target.focus({ preventScroll: true })
}
