export type ApiCall = {
  url: string
  host?: string
  method?: string
  cookie?: string
  body?: unknown
  origin?: string
  headers?: Record<string, string>
}

export function apiRequest(call: ApiCall): Request {
  const url = call.url
  const parsed = new URL(url)
  const host = call.host ?? parsed.host
  const headers = new Headers(call.headers)
  headers.set("host", host)
  headers.set("origin", call.origin ?? parsed.origin)
  headers.set("x-forwarded-host", host)
  headers.set("x-forwarded-proto", parsed.protocol.replace(":", ""))
  if (call.cookie) headers.set("cookie", call.cookie)
  if (call.body !== undefined) headers.set("content-type", "application/json")

  return new Request(url, {
    method: call.method ?? "GET",
    headers,
    body: call.body === undefined ? undefined : JSON.stringify(call.body),
  })
}

export async function jsonOf(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>
}

export async function errorOf(
  response: Response,
): Promise<{ code: string; message: string; details?: Record<string, unknown> }> {
  const body = await jsonOf(response)
  const error = body["error"]
  if (!error || typeof error !== "object") {
    throw new Error("Expected an error envelope, got: " + JSON.stringify(body))
  }
  return error as { code: string; message: string; details?: Record<string, unknown> }
}

export function expectStatus(response: Response, status: number): void {
  if (response.status !== status) {
    throw new Error("Expected HTTP " + status + ", got " + response.status)
  }
}
