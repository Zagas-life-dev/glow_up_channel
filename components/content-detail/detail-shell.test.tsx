/** The gift page keeps its action at the top and end of the read, in the rail and pinned on phones. */
import { expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { ContentDetailShell } from "@/components/content-detail/detail-shell"

it("shows the action in all four places", () => {
  render(<ContentDetailShell hero={null} action={<a href="#x">Open</a>}>body</ContentDetailShell>)
  expect(screen.getAllByText("Open")).toHaveLength(4)
})
