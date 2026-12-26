/** The listing layout shows one action at a time; gifts keep the always-on bar. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, screen } from "@testing-library/react"
import { ContentDetailShell } from "@/components/content-detail/detail-shell"

let notify: (inView: boolean) => void

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
        notify = (inView) => cb([{ isIntersecting: inView }])
      }
      observe() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const bar = () => screen.queryByTestId("listing-action-bar")

describe("ContentDetailShell", () => {
  it("shows the bar only while the article's own action is out of view", () => {
    render(<ContentDetailShell hero={null} action={<a href="#x">Apply</a>} engagement={<p>counts</p>}>body</ContentDetailShell>)
    expect(bar()).toBeNull()
    act(() => notify(false))
    expect(bar()).not.toBeNull()
    act(() => notify(true))
    expect(bar()).toBeNull()
  })

  it("never shows a bar for a listing with no link", () => {
    render(
      <ContentDetailShell hero={null} action={<p>No link</p>} engagement={<p>counts</p>} showActionBar={false}>body</ContentDetailShell>,
    )
    act(() => notify(false))
    expect(bar()).toBeNull()
  })

  it("keeps the pinned bar and both article copies where engagement is not passed", () => {
    render(<ContentDetailShell hero={null} action={<a href="#x">Open</a>}>body</ContentDetailShell>)
    // Article top, article end, desktop rail, phone bar.
    expect(screen.getAllByText("Open")).toHaveLength(4)
  })
})
