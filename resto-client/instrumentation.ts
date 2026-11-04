/**
 * Boot-time environment validation. Node runtime only; a misconfigured
 * deployment should fail loudly at startup instead of at the first request.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { env } = await import("./lib/platform/env")
  env()
}
