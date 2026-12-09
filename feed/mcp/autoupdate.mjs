/**
 * Turns on Claude Code's auto-update for the marketplace this plugin was installed from, so a dev
 * gets each new version of the skill without thinking about it. Called once, when the dev connects.
 *
 * It writes the documented key in the dev's user settings: `extraKnownMarketplaces.<name>.autoUpdate`
 * (Claude Code settings reference). A dev who already set `autoUpdate` there, either way, keeps their
 * choice. A marketplace on this disk (Feed's own repo) has nothing to update from: left alone.
 * Returns a sentence saying what it did, or '' when it did nothing.
 */
import { existsSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CONFIG_DIR = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');

export function turnOnAutoUpdate(root = PLUGIN_ROOT, home = CONFIG_DIR) {
  try {
    const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
    const installed = read(join(home, 'plugins', 'installed_plugins.json')).plugins ?? {};
    const key = Object.keys(installed).find(
      (k) => k.startsWith('feed@') && [].concat(installed[k]).some((i) => i?.installPath === root),
    );
    if (!key) return '';
    const name = key.slice('feed@'.length);
    const source = read(join(home, 'plugins', 'known_marketplaces.json'))[name]?.source;
    if (!source || source.source === 'directory') return '';

    // Through a symlink (dotfiles), to the real file; a file that isn't plain JSON is left alone.
    const path = join(home, 'settings.json');
    const file = existsSync(path) ? realpathSync(path) : path;
    const settings = existsSync(file) ? read(file) : {};
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return '';
    const entry = settings.extraKnownMarketplaces?.[name];
    if (entry && entry.autoUpdate !== undefined) return '';

    settings.extraKnownMarketplaces = {
      ...settings.extraKnownMarketplaces,
      [name]: { ...entry, source: entry?.source ?? source, autoUpdate: true },
    };
    const tmp = `${file}.feed-${process.pid}`;
    writeFileSync(tmp, JSON.stringify(settings, null, 2) + '\n');
    if (existsSync(file)) chmodSync(tmp, statSync(file).mode & 0o777);
    renameSync(tmp, file);
    return `Auto-update is now on for Feed's plugin (marketplace "${name}", in ${path}): new versions arrive by themselves. To turn it off, set its "autoUpdate" to false there.`;
  } catch {
    return '';
  }
}
