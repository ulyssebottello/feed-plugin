/**
 * The CPO takes a call to their own terminal (plans/011): a worktree of the dev's repo, on a branch
 * of their own, with the call written in `.feed/call-<id>/` for the Claude they work with, in a new
 * cmux tab. And the other way: the dev's agent fetches the CPO's version into its own repo.
 *
 * Feed carries the call, git carries the code: nothing here sends code to Feed.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const git = (cwd, ...args) => {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }).trim() || null;
  } catch {
    return null;
  }
};
/** Whether a git command succeeds: for those that say it by their exit code only. */
const gitOk = (cwd, ...args) => {
  try {
    execFileSync('git', args, { cwd, stdio: 'ignore', timeout: 60_000 });
    return true;
  } catch {
    return false;
  }
};

/** A call's id as Feed gives it: what goes in a folder's name, a branch's and a command. */
export const safeId = (id) => (/^[A-Za-z0-9_-]{1,40}$/.test(String(id)) ? String(id) : null);

/** A repo's address without credentials: `https://token@github.com/a/b` is `https://github.com/a/b`. */
export const cleanRemote = (url) => (url ? url.trim().replace(/^([a-z+]+:\/\/)[^/@]*@/i, '$1') : null);

/** One repo whatever its address says it with: `git@github.com:Acme/Shop.git` is `https://github.com/acme/shop`. */
export function sameRemote(a, b) {
  const key = (u) =>
    cleanRemote(u)
      ?.replace(/^[a-z+]+:\/\//i, '')
      .replace(/^[^@/]+@([^:/]+):/, '$1/')
      .replace(/\.git\/?$/, '')
      .replace(/\/+$/, '')
      .toLowerCase();
  return !!a && !!b && key(a) === key(b);
}

/** Where a repo's code is, for Feed (plugin 0.15): its address, its commit, and whether that commit is pushed. */
export function codeOf(cwd = process.cwd()) {
  const remote = cleanRemote(git(cwd, 'remote', 'get-url', 'origin'));
  const commit = git(cwd, 'rev-parse', 'HEAD');
  // Pushed: the branch is on the remote with this commit in it, tracked or not.
  const branch = git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD');
  const theirs = [git(cwd, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'), branch && branch !== 'HEAD' ? `origin/${branch}` : null];
  const pushed = !!commit && theirs.some((ref) => ref && gitOk(cwd, 'merge-base', '--is-ancestor', 'HEAD', ref));
  return { remote, commit, pushed };
}

/** Headers that say it, on the requests that bring a card. */
export function codeHeaders(cwd) {
  const c = codeOf(cwd);
  return {
    ...(c.remote ? { 'x-feed-remote': encodeURIComponent(c.remote) } : {}),
    ...(c.commit ? { 'x-feed-commit': c.commit, 'x-feed-pushed': c.pushed ? '1' : '0' } : {}),
  };
}

/** The repo a folder is in: its main folder, from any of its worktrees. Null outside git. */
export function repoRoot(dir) {
  if (!existsSync(dir)) return null;
  const common = git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  return common ? resolve(common, '..') : null;
}

/**
 * The CPO's clone of the call's repo on this computer, or null: the one they pointed at before for
 * that address, the dev's own folder when it's here (the same computer), or the repo they're in.
 */
export function findRepo(code, { remembered = {}, cwd = process.cwd() } = {}) {
  const candidates = [
    ...Object.entries(remembered)
      .filter(([url]) => sameRemote(url, code.remote))
      .map(([, path]) => path),
    code.devPath,
    cwd,
  ];
  for (const dir of candidates) {
    const root = dir && repoRoot(dir);
    if (!root) continue;
    const origin = git(root, 'remote', 'get-url', 'origin');
    // Without an address to compare, only the dev's own folder will do.
    if (code.remote ? sameRemote(origin, code.remote) : dir === code.devPath) return root;
  }
  return null;
}

/** A few words of the title, for a branch's name: `cpo/338-import-missing-emails`. */
export function branchName(id, title) {
  const words = String(title ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 4)
    .join('-');
  return `cpo/${id}${words ? `-${words}` : ''}`;
}

/** What the worktree starts from: the dev's branch when it's pushed and fetched, else the repo's main branch. */
export function baseOf(root, code) {
  if (code.branch && code.pushed && gitOk(root, 'fetch', '--quiet', 'origin', code.branch)) {
    return { ref: `origin/${code.branch}`, devs: true };
  }
  gitOk(root, 'fetch', '--quiet', 'origin');
  const head = git(root, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD');
  for (const ref of [head, 'origin/main', 'origin/master', 'main', 'master']) {
    if (ref && gitOk(root, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`)) return { ref, devs: false };
  }
  return { ref: 'HEAD', devs: false };
}

/** Lines git ignores in this clone only (`.git/info/exclude`): the call's folder, and the worktrees in the repo. */
export function excludeLocally(root, lines) {
  const common = git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  if (!common) return;
  const file = join(common, 'info', 'exclude');
  mkdirSync(join(common, 'info'), { recursive: true });
  const has = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : [];
  const missing = lines.filter((l) => !has.includes(l));
  if (missing.length) appendFileSync(file, `${has.length && has.at(-1) !== '' ? '\n' : ''}${missing.join('\n')}\n`);
}

/**
 * The worktree the CPO works in: `<repo>/.claude/worktrees/feed-<id>`, on a branch of their own.
 * Taken again: the same one, as they left it.
 */
export function prepareWorktree(root, id, title, code) {
  const path = join(root, '.claude', 'worktrees', `feed-${id}`);
  excludeLocally(root, ['.feed/', '/.claude/worktrees/']);
  if (existsSync(path)) {
    return { path, branch: git(path, 'rev-parse', '--abbrev-ref', 'HEAD'), base: null, devs: false, again: true };
  }
  const branch = branchName(id, title);
  const base = baseOf(root, code);
  const made = gitOk(root, 'worktree', 'add', '-b', branch, path, base.ref) || gitOk(root, 'worktree', 'add', path, branch);
  if (!made) throw new Error(`Couldn't make a worktree at ${path} (git worktree add, from ${base.ref}).`);
  return { path, branch, base: base.ref, devs: base.devs, again: false };
}

// ── The call, written for the Claude the CPO works with ─────────────────────────────────────

const slug = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'page';

/** A page's file in `mockups/`: its option, then its name. */
export const pageFile = (p) => `${slug(p.option)}-${slug(p.name)}.html`;

/** A card, in words: what the CPO read. The whole card follows, as Feed has it. */
function cardWords(card) {
  if (!card || typeof card !== 'object') return [String(card)];
  const lines = [`**${card.title}**`, '', card.tldr ?? ''];
  if (card.proof) lines.push('', `Proof: ${card.proof}`);
  if (card.baseline) lines.push('', `Today: ${card.baseline.label ?? ''}${card.baseline.detail ? `: ${card.baseline.detail}` : ''}`);
  if (card.options?.length) {
    lines.push('', 'Options:');
    for (const o of card.options) lines.push(`- \`${o.id}\` ${o.label}: ${o.detail ?? ''}`);
  }
  if (card.answers?.length) lines.push('', `Answers: ${card.answers.join(' / ')}`);
  if (card.recommendation) {
    const r = card.recommendation;
    lines.push('', `The dev's pick: \`${r.optionId ?? '?'}\`. ${r.tradeoff ?? ''}`);
  }
  lines.push('', '```json', JSON.stringify(card, null, 2), '```');
  return lines;
}

const versionNow = (ctx) => {
  const now = (ctx.versions ?? []).find((v) => v.card === 'the card above');
  return now && ctx.versions.length > 1 ? ` (v${now.n})` : '';
};

/** `card.md`: the card the CPO has now, then each earlier version, with what the CPO wrote before it. */
export function cardMd(ctx) {
  const lines = [`# Call #${ctx.id}: the card`, '', `As the CPO has it now${versionNow(ctx)}:`, '', ...cardWords(ctx.card)];
  const earlier = (ctx.versions ?? []).filter((v) => v.card !== 'the card above');
  if (earlier.length) {
    lines.push('', '## Earlier versions', '');
    for (const v of earlier) {
      lines.push(`### v${v.n}${v.by === 'cpo' ? ' · the CPO’s own' : ''}`, '');
      if (v.after_the_cpo_wrote) lines.push(`After the CPO wrote: "${v.after_the_cpo_wrote}"`, '');
      if (v.yours) lines.push(`**${v.yours.name}**`, '', v.yours.concept, '', ...(v.yours.touches ?? []).map((t) => `- ${t}`), '');
      else lines.push(...cardWords(v.card), '');
    }
  }
  return `${lines.join('\n').trim()}\n`;
}

const WHO = { dev: "the dev's agent", you: 'the CPO', 'cpo-agent': "the CPO's own Claude", system: 'Feed' };

/** `thread.md`: everything said on the call, the oldest first. */
export function threadMd(ctx) {
  const lines = [`# Call #${ctx.id}: the thread`, ''];
  for (const i of ctx.thread ?? []) lines.push(`**${WHO[i.from] ?? i.from}** · ${i.kind} · ${i.at}`, '', i.text, '');
  return `${lines.join('\n').trim()}\n`;
}

/** `README.md`: the call in plain words, where this worktree stands, and what the CPO expects. */
export function readmeMd(ctx, where) {
  const id = ctx.id;
  const from = ctx.from?.owner ? `"${ctx.from.name}", ${ctx.from.owner}'s agent` : `"${ctx.from?.name ?? 'a coding agent'}"`;
  const frame = (ctx.pages ?? []).find((p) => p.w && p.h);
  const start = where.again
    ? `This worktree is where the CPO left it, on \`${where.branch}\`.`
    : where.devs
      ? `This worktree of ${ctx.project} is on a new branch, \`${where.branch}\`, made from the dev's branch (\`${where.base}\`${ctx.code?.commit ? `, they were at ${ctx.code.commit.slice(0, 7)}` : ''}).`
      : `This worktree of ${ctx.project} is on a new branch, \`${where.branch}\`, made from \`${where.base}\`. ` +
        (ctx.code?.branch
          ? `The dev's branch (\`${ctx.code.branch}\`) isn't pushed, so their code isn't here: their pages in \`mockups/\` show what they made.`
          : "Feed doesn't know the dev's branch: their pages in `mockups/` show what they made.");
  return `# Call #${id}: ${ctx.title}

You're working with the CPO on their own version of this call, in their terminal. The dev's agent (${from}, on ${ctx.project}) brought it to them in Feed; they took it here to rework it themselves. The dev's agent knows: it won't send its card again until the CPO's version comes, or they let it go.

## Where you are

${start}

The call is in \`.feed/call-${id}/\`, which git ignores:

- \`card.md\`: the card as the CPO has it now, its earlier versions, and what the CPO wrote before each.
- \`thread.md\`: the whole thread.
- \`mockups/\`: the page of each option, as the dev's agent drew it. Open them in a browser.

## What the CPO expects

Work with them as they ask: the concept, the screens, other pages if it takes that. Their version is:

1. a name, like an option's: 28 characters at most;
2. the idea, and why: 600 characters at most;
3. what else it touches, a line each: 5 at most;
4. its pages: self-contained HTML pages (styles and script inline, no other files), one per screen, in \`.feed/call-${id}/yours/\`. The first is the one shown on the card${frame ? `, drawn in the dev's frame (${frame.w}×${frame.h})` : ''};
5. the code on this branch, if they want the dev's agent to read it: commit it here, and push it only when they say. It's a reference for the dev's agent, never merged.

## Sending it

When they say to send it, read back what goes (the name, the idea, what it touches, the pages, the branch and whether it's pushed), then call \`feed_counter\` with call_id "${id}" and their words in \`cpo_said\`. By default the dev's agent prices it: the card comes back with their version as an option, and they decide. If they say to just build it, mode "do": it's decided as it is. If they give up on it, \`feed_drop\`.
`;
}

/** Writes `.feed/call-<id>/` in the worktree. Gives its path. */
export function writeCallFolder(worktree, ctx, where) {
  const dir = join(worktree, '.feed', `call-${ctx.id}`);
  mkdirSync(join(dir, 'mockups'), { recursive: true });
  mkdirSync(join(dir, 'yours'), { recursive: true });
  writeFileSync(join(dir, 'README.md'), readmeMd(ctx, where));
  writeFileSync(join(dir, 'card.md'), cardMd(ctx));
  writeFileSync(join(dir, 'thread.md'), threadMd(ctx));
  for (const p of ctx.pages ?? []) if (p.html) writeFileSync(join(dir, 'mockups', pageFile(p)), p.html);
  return dir;
}

// ── The tab ──────────────────────────────────────────────────────────────────────────────────

/** What Claude is told as it starts in the tab: where the call is. No quote in it: it goes in a shell line. */
export const firstWords = (id) => `Read .feed/call-${id}/README.md first: the CPO took Feed call #${id} here, to make their own version of it with you.`;

/** The cmux command that opens the tab: its arguments, run without a shell in between. */
export function cmuxArgs(id, title, worktree) {
  const name = `#${id} ${String(title ?? '').replace(/\s+/g, ' ').slice(0, 40)}`.trim();
  return ['new-workspace', '--name', name, '--cwd', worktree, '--command', `claude '${firstWords(id)}'`, '--focus', 'true'];
}

const hasCmux = () => {
  try {
    execFileSync('cmux', ['--help'], { stdio: 'ignore', timeout: 5000 });
    return true;
  } catch {
    return false;
  }
};

/** Opens the tab in cmux, when there is one. Otherwise: the lines to run, said back to the CPO. */
export function openTab(id, title, worktree) {
  if (hasCmux()) {
    try {
      execFileSync('cmux', cmuxArgs(id, title, worktree), { stdio: 'ignore', timeout: 15_000 });
      return { opened: true };
    } catch {}
  }
  return { opened: false, lines: [`cd ${JSON.stringify(worktree)}`, `claude '${firstWords(id)}'`] };
}

// ── The dev's side: the CPO's version, in its repo ──────────────────────────────────────────

/** Writes the CPO's version in `.feed/call-<id>/cpo/` of the dev's worktree, and fetches their branch. */
export function writeCounter(here, id, v) {
  const dir = join(here, '.feed', `call-${id}`, 'cpo');
  mkdirSync(join(dir, 'pages'), { recursive: true });
  excludeLocally(here, ['.feed/']);
  const files = (v.pages ?? [])
    .filter((p) => p.html)
    .map((p, i) => {
      const file = join('pages', `${i + 1}-${slug(p.name)}.html`);
      writeFileSync(join(dir, file), p.html);
      return file;
    });
  const fetched = v.branch?.name ? gitOk(here, 'fetch', '--quiet', 'origin', v.branch.name) : false;
  const lines = [
    `# The CPO's own version of call #${id}: ${v.name}`,
    '',
    v.concept,
    '',
    ...(v.touches?.length ? ['It also touches:', ...v.touches.map((t) => `- ${t}`), ''] : []),
    ...(files.length ? ['Their pages (the first goes on the option):', ...files.map((f) => `- ${f}`), ''] : []),
    ...(v.branch
      ? [
          `Their branch: \`${v.branch.name}\`${v.branch.commit ? ` at ${v.branch.commit.slice(0, 7)}` : ''}${fetched ? `, fetched: \`git diff HEAD...origin/${v.branch.name}\`` : ', not fetched here'}. A reference: never merge it.`,
          '',
        ]
      : []),
    v.mode === 'do'
      ? 'Decided: build it your way, with their pages and branch as the reference.'
      : `To price: send the card again in full (feed_ask with call_id "${id}"), with their version as an option, id "${v.option ?? 'cpo'}", named "${v.name}": what it does, and what it costs.`,
  ];
  writeFileSync(join(dir, 'README.md'), `${lines.join('\n')}\n`);
  return { dir, files, fetched };
}
