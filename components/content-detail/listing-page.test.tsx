/** Listing pages: the way out is always pinned, drawers open one at a time. */
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ListingPage } from "./listing-page"
import { Fold, FoldList } from "./sections"

vi.stubGlobal("scrollBy", vi.fn())

const page = (props: object = {}) =>
  render(
    <ListingPage kind="job" id="1" hero={null} title="Trainee" facts={[{ label: "Closes", value: "Today", hot: true }]} engagement={<p>counts</p>} action={<a href="#x">Apply</a>} {...props}>
      body
    </ListingPage>,
  )

describe("ListingPage", () => {
  it("pins the action on phones and keeps Work with us on the page", () => {
    page()
    expect(screen.getByTestId("listing-action-bar").textContent).toBe("Apply")
    for (const link of screen.getAllByRole("link", { name: /Work with us/ })) expect(link.getAttribute("href")).toBe("/work-with-us")
  })

  it("keeps playlists, and a second Work with us under them, to the PC rail", () => {
    page({ playlists: <p>In playlists</p> })
    const rail = screen.getByRole("complementary")
    expect(screen.getAllByText("In playlists")).toHaveLength(1)
    expect(rail.contains(screen.getByText("In playlists"))).toBe(true)
    expect(screen.getAllByRole("link", { name: /Work with us/ })).toHaveLength(2)
    // Stretched to the page's height: without it the Apply button scrolls away.
    expect(rail.className).toContain("self-stretch")
  })

  it("shows no bar for a listing with no link, and says so on the page", () => {
    page({ action: <p>No link</p>, showActionBar: false })
    expect(screen.queryByTestId("listing-action-bar")).toBeNull()
    expect(screen.getAllByText("No link")).toHaveLength(2)
  })
})

describe("FoldList", () => {
  it("shuts the open drawer when another is opened", () => {
    render(
      <FoldList>
        <Fold label="What you get">a</Fold>
        <Fold label="About">b</Fold>
      </FoldList>,
    )
    const [first, second] = screen.getAllByRole("group") as HTMLDetailsElement[]
    first.open = true
    fireEvent.click(screen.getByText("About"))
    expect(first.open).toBe(false)
    second.open = true
    fireEvent.click(screen.getByText("What you get"))
    expect(second.open).toBe(false)
  })
})
