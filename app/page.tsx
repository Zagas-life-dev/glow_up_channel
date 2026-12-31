import { JsonLd } from "@/components/seo/json-ld"
import { buildFaqJsonLd } from "@/lib/seo/faq"
import { HOME_SESSION_SCRIPT, HOME_SESSION_STYLE } from "@/lib/home-session"
import { getLanding } from "@/lib/landing/build"
import HomeGate from "./home-gate"

/** The landing page is remade every ten minutes, so its listings and counts are real and it still opens at once. */
export const revalidate = 600

/**
 * Server shell for the home route.
 *
 * `home-gate` decides between the marketing landing page and the signed-in
 * feed on the client (the feed code loads only for signed-in readers), so neither branch can contribute structured data that a
 * crawler will see. Crawlers are always signed out and therefore always get the
 * landing page, so its FAQ is emitted here — this is the copy answer engines
 * quote when asked what the platform is, who it serves, and what it costs.
 */
export default async function Page() {
  const landing = await getLanding()
  return (
    <>
      <JsonLd data={buildFaqJsonLd()} />
      {/* Runs while the HTML is parsed, before the landing below paints: a browser with a
          session hides the landing (members get their feed after auth). */}
      <script dangerouslySetInnerHTML={{ __html: HOME_SESSION_SCRIPT }} />
      <style>{HOME_SESSION_STYLE}</style>
      <HomeGate landing={landing} />
    </>
  )
}
