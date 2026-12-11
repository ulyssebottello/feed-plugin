/**
 * An invite as the CPO sent it: `https://feed.example.com/join/K7Q4-PM2X`, with or without the
 * https:// (http for this computer's own Feed). Or the link the CPO's own page gives to connect
 * their terminal as them: `…/terminal/K7Q4-PM2X` (`kind` "cpo"). Gives Feed's address, the code
 * and which it is, or null.
 */
export function parseInvite(text) {
  const m = String(text ?? '')
    .trim()
    .match(/^(?:(https?):\/\/)?([^/\s]+)\/(?:(join|terminal)\/)?([A-Za-z0-9]{4}-?[A-Za-z0-9]{4})\/?$/);
  if (!m) return null;
  const [, scheme, host, path, code] = m;
  const here = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  return { url: `${scheme ?? (here ? 'http' : 'https')}://${host}`, code: code.toUpperCase(), kind: path === 'terminal' ? 'cpo' : 'dev' };
}
