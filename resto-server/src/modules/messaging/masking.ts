/**
 * Contact masking for logs and console providers. Logs must never contain a
 * full email address or phone number.
 */

export function maskEmail(value: string): string {
  const trimmed = value.trim()
  const at = trimmed.lastIndexOf("@")
  if (at <= 0 || at === trimmed.length - 1) return "***"

  const local = trimmed.slice(0, at)
  const domain = trimmed.slice(at + 1)
  const dot = domain.lastIndexOf(".")
  const tld = dot > 0 ? domain.slice(dot + 1) : ""
  const domainHead = domain[0]

  return (
    local.slice(0, 1) +
    "***@" +
    domainHead +
    (tld ? "." + tld : "***")
  )
}

export function maskPhone(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length <= 6) return "***"
  return trimmed.slice(0, 5) + "***" + trimmed.slice(-2)
}
