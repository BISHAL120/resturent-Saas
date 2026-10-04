/**
 * Docs page (`/docs`).
 *
 * The actual page UI lives in `components/docs/docs-page.tsx` so it
 * can be reused or wrapped in different layouts in the future.
 * This thin server component exists so the route is statically
 * rendered and metadata applies cleanly.
 */
import * as React from "react"

import { DocsPage } from "@/components/docs/docs-page"

export default function Page() {
  return <DocsPage />
}
