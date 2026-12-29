/**
 * Post-auth redirect targets come from the query string, so they are
 * attacker-controlled. Only same-origin relative paths are honoured:
 * the value must start with a single "/" (not "//" or "/\", which browsers
 * treat as protocol-relative URLs to another host) and contain no backslashes
 * or control characters. Anything else falls back to `fallback`.
 */
const PARSE_BASE = "http://same-origin.invalid";
const UNSAFE_CHARACTERS = /[\\\u0000-\u001f\u007f]/;

export function safeRedirectPath(candidate: unknown, fallback = "/"): string {
  if (typeof candidate !== "string" || candidate.length === 0 || candidate.length > 2048) {
    return fallback;
  }
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (UNSAFE_CHARACTERS.test(candidate)) return fallback;

  const parsed = new URL(candidate, PARSE_BASE);
  if (parsed.origin !== PARSE_BASE) return fallback;
  // Dot-segment normalisation can turn "/a/..//evil.com" into "//evil.com"; re-check the result.
  const normalised = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  return normalised.startsWith("//") ? fallback : normalised;
}
