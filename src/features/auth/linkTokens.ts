export interface AuthLink {
  tokens: { access_token: string; refresh_token: string } | null;
  /** `signup`, `recovery`, … as Supabase reports it. */
  type: string | null;
  /** Set when Supabase could not verify the link (expired or already used). */
  error: string | null;
}

/**
 * Reads what Supabase appends to an email-link redirect (`...#access_token=…&refresh_token=…&type=…`
 * or `...#error=…&error_description=…`). Null when the URL carries neither.
 * Parsed by hand because the URL fragment is not something URLSearchParams handles reliably in React Native.
 */
export function parseAuthLink(url: string): AuthLink | null {
  const hash = url.split('#')[1];
  if (!hash) return null;
  const params: Record<string, string> = {};
  for (const pair of hash.split('&')) {
    const i = pair.indexOf('=');
    if (i > 0) params[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '));
  }
  const { access_token, refresh_token, type, error, error_description } = params;
  const tokens = access_token && refresh_token ? { access_token, refresh_token } : null;
  const err = error_description || error || null;
  return tokens || err ? { tokens, type: type ?? null, error: err } : null;
}
