/**
 * A mockup's picture, taken on the dev's computer with the Chrome (or Chromium, Edge, Brave) it
 * already has, headless: nothing to install. No browser found, or it fails: no picture, and Feed
 * shows the page itself.
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAC_APPS = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser'];
const LINUX_BINS = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'];

let found;
/** The browser to take pictures with, or null. FEED_CHROME names one by hand. */
export function findChrome() {
  if (found !== undefined) return found;
  const candidates = [];
  if (process.env.FEED_CHROME) candidates.push(process.env.FEED_CHROME);
  if (process.platform === 'darwin') {
    for (const app of MAC_APPS) {
      const bin = app === 'Brave Browser' ? 'Brave Browser' : app;
      candidates.push(`/Applications/${app}.app/Contents/MacOS/${bin}`, join(homedir(), `Applications/${app}.app/Contents/MacOS/${bin}`));
    }
  }
  for (const c of candidates) if (existsSync(c)) return (found = c);
  if (process.platform !== 'win32') {
    for (const b of LINUX_BINS) {
      try {
        const p = execFileSync('which', [b], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        if (p) return (found = p);
      } catch {}
    }
  }
  return (found = null);
}

/** A PNG of the page at `file`, drawn in a w×h window, or null. */
export function capture(file, w, h) {
  const chrome = findChrome();
  if (!chrome) return Promise.resolve(null);
  const dir = mkdtempSync(join(tmpdir(), 'feed-shot-'));
  const out = join(dir, 'shot.png');
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--force-device-scale-factor=1',
    // Its own profile: never the dev's, and never in the way of a Chrome they have open.
    `--user-data-dir=${join(dir, 'profile')}`,
    `--window-size=${w},${h}`,
    // Time for fonts and the page's own script to settle before the picture.
    '--virtual-time-budget=4000',
    `--screenshot=${out}`,
    pathToFileURL(file).href,
  ];
  return new Promise((resolve) => {
    execFile(chrome, args, { timeout: 30_000 }, () => {
      let png = null;
      try {
        if (existsSync(out)) png = readFileSync(out);
      } catch {}
      rmSync(dir, { recursive: true, force: true });
      resolve(png && png.length > 100 ? png : null);
    });
  });
}

/**
 * What a page needs that Feed won't serve with it: Feed shows it alone, with no network (Google
 * Fonts aside). Each one, said plainly, so the agent can inline it.
 */
export function outsideRefs(html) {
  const refs = [];
  const fonts = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
  for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) refs.push(`script ${m[1]}`);
  for (const m of html.matchAll(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
    if (/rel\s*=\s*["']?(stylesheet|preload)/i.test(m[0]) && !fonts.test(m[1])) refs.push(`stylesheet ${m[1]}`);
  }
  for (const m of html.matchAll(/<(img|video|source|iframe)\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    if (!/^(data|blob):/.test(m[2])) refs.push(`${m[1]} ${m[2]}`);
  }
  return [...new Set(refs)].slice(0, 6);
}
