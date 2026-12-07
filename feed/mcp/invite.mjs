/**
 * An invite as the CPO sent it: `https://feed.example.com/join/K7Q4-PM2X`, with or without the
 * https:// (http for this computer's own Feed). Gives Feed's address and the code, or null.
 */
export function parseInvite(text) {
  const m = String(text ?? '')
    .trim()
    .match(/^(?:(https?):\/\/)?([^/\s]+)\/(?:join\/)?([A-Za-z0-9]{4}-?[A-Za-z0-9]{4})\/?$/);
  if (!m) return null;
  const [, scheme, host, code] = m;
  const here = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  return { url: `${scheme ?? (here ? 'http' : 'https')}://${host}`, code: code.toUpperCase() };
}
