import { ImageResponse } from "next/og"

export const size = { width: 192, height: 192 }
export const contentType = "image/png"

/**
 * Store-7 app icon. A route handler (not the `icon.tsx` convention) so the
 * emitted URL stays `/store-7/icon` — the convention would link to the
 * internal `/tenant/[slug]/store-7/icon` path, which the proxy 404s.
 */
export async function GET() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #fc8019 0%, #e8590c 100%)",
        color: "#ffffff",
        fontSize: 84,
        fontWeight: 800,
        letterSpacing: -2,
      }}
    >
      S7
    </div>,
    { ...size }
  )
}
