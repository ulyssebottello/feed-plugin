#!/usr/bin/env node
/**
 * Feed, inside Claude Code: tools to bring a call to the CPO and answer in its thread. It talks to
 * Feed's /v1 with the token Feed wrote in ~/.feed/agent.json, and keeps a stream open so Feed knows
 * the session is there. What wakes the session is the plugin's `feed watch` hook: this server
 * writes, under its Claude Code's pid, which session it is, so the hook listens for the same one.
 * stdout is the MCP transport: log to stderr only.
 *
 * No dependencies: once installed, the plugin is a copy in Claude Code's cache, away from any
 * node_modules. MCP over stdio is JSON-RPC, one message per line; this file speaks the part it needs.
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { capture, findChrome, outsideRefs } from './capture.mjs';
import { parseInvite } from './invite.mjs';
import { turnOnAutoUpdate } from './autoupdate.mjs';

const log = (...a) => process.stderr.write(`[feed] ${a.join(' ')}\n`);

/** Where Feed keeps this machine's credentials, and each open session's id. */
const DIR = process.env.FEED_DIR || join(homedir(), '.feed');

function creds() {
  try {
    const c = JSON.parse(readFileSync(join(DIR, 'agent.json'), 'utf8'));
    return c.url && c.token ? c : null;
  } catch {
    return null;
  }
}

const NOT_CONNECTED =
  "Feed isn't connected on this computer yet. Ask your CPO for an invite, then connect with it: /feed:connect <invite>, or the feed_connect tool. (On the Mac where Feed itself runs: Connect, then \"Connect Claude Code\".)";

/** Who the CPO sees connecting: the dev's git name, or their account's. */
function devName() {
  try {
    const n = execFileSync('git', ['config', 'user.name'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (n) return n;
  } catch {}
  try {
    return userInfo().username;
  } catch {
    return 'claude-code';
  }
}

/** The repo this session runs in: its root, so a session opened in a subfolder is on the same repo. */
function repoRoot() {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || process.cwd();
  } catch {
    return process.cwd();
  }
}

const ROOT = repoRoot();
const PROJECT = basename(ROOT);
/**
 * This session, for Feed: drawn now, gone when the session ends. What's said on a call goes to the
 * session that brought it, and once it's closed, to the next session opened on the same repo.
 */
const SESSION = randomUUID();
/** The name this session gave itself on its first call: kept if a later call leaves it out. */
let sessionName;

/**
 * Who this session is, for `feed watch`: Claude Code runs the hook and this server, and the hook
 * finds this file by walking up to Claude Code's pid. Gone when the session ends.
 */
const SESSIONS = join(DIR, 'sessions');
const SESSION_FILE = join(SESSIONS, `${process.ppid}.json`);
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
function sayWhoIAm() {
  try {
    mkdirSync(SESSIONS, { recursive: true, mode: 0o700 });
    writeFileSync(SESSION_FILE, JSON.stringify({ session: SESSION, root: ROOT, name: sessionName ?? null, mcpPid: process.pid }), { mode: 0o600 });
  } catch (e) {
    log(`can't write ${SESSION_FILE}: ${e instanceof Error ? e.message : e}`);
  }
}
/** Sessions that ended without cleaning up (a crash, a kill): their files would only mislead. */
function sweep() {
  try {
    for (const f of readdirSync(SESSIONS)) {
      const pid = Number(f.split('.')[0]);
      if (!pid || pid === process.ppid) continue;
      let gone = !alive(pid);
      if (!gone && f.endsWith('.json')) {
        try {
          gone = !alive(JSON.parse(readFileSync(join(SESSIONS, f), 'utf8')).mcpPid);
        } catch {}
      }
      if (gone) unlinkSync(join(SESSIONS, f));
    }
  } catch {}
}
sweep();
sayWhoIAm();
process.on('exit', () => {
  try {
    unlinkSync(SESSION_FILE);
  } catch {}
});
// Claude Code may end it with a signal rather than by closing stdin: clean up all the same.
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => process.exit(0));

/** Who's asking, on every request: this session, its repo, and its name once it has one. */
const who = () => ({
  'x-feed-session': SESSION,
  'x-feed-project': encodeURIComponent(ROOT),
  ...(sessionName ? { 'x-feed-name': encodeURIComponent(sessionName) } : {}),
});

async function api(path, init = {}) {
  const c = creds();
  if (!c) throw new Error(NOT_CONNECTED);
  let res;
  try {
    res = await fetch(`${c.url}/v1/agent${path}`, {
      ...init,
      headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json', ...who(), ...(init.headers ?? {}) },
    });
  } catch {
    throw new Error(`Feed's server isn't answering at ${c.url}. Is it running (npm run server)?`);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Feed answered ${res.status}`);
  return body;
}

const INSTRUCTIONS = `Feed connects you to the CPO, the product lead who decides product calls for the team: product design (UX directions, key flows, design-system exceptions), product marketing (positioning, messages, naming), growth (experiments, funnel, pricing) and strategy (roadmap trade-offs). Technical choices, bugs and architecture are not for the CPO: decide those yourself.

When you hit a product call you can't settle from the code, the docs or a clear rule, bring it with feed_ask instead of guessing, then carry on with other work: don't block on it. You write the card the CPO decides on yourself: one question, 2 or 3 options (what ships today first), your pick and what it costs. Feed checks it at once: if something doesn't hold, the errors come back in feed_ask's answer; fix them and send it again. Two decisions are two calls: the second once the first is decided.

A design call (kind ui or motion: a screen, a layout, a flow, motion) is decided by looking: it doesn't reach the CPO until each option has a mockup, today's included. Make one self-contained HTML page per option (styles and script inline, no other files), framed on what changes between the options (the part of the screen where they differ, not the whole page), all in the same frame, and send them with feed_mockups right after feed_ask, each with option set to its option's id. The CPO sees them side by side in the card and opens them full size. A link to a prototype or an artifact is welcome on top (prototype_url), never instead.

A call stays open until the CPO decides, and the card is yours to keep true. If something changes (a figure was wrong, an option moved, the CPO's question changes the picture), send the card again in full with feed_ask and its call_id, and new mockups with feed_mockups. The CPO's card is replaced, comes back on top of their feed, and is marked as updated.

When there's something for you on a call you brought, Feed wakes this session with a background notification, "Message from Feed: …", holding <feed call_id="…" kind="…">…</feed>. It isn't your user and it isn't an error. Kinds:
- question: the CPO asks you something about the call. Answer with feed_reply, passing the call_id, briefly and factually. If your answer changes the card, send the card again too.
- ask: something needed to complete the call. Produce it if you can, and answer with feed_reply.
- decision: the CPO decided. Apply it in the code, then call feed_applied with what you did.
- withdrawn: the CPO took the decision back. Don't apply it (undo if you started), and wait.
What arrives here is a request about the call from the CPO's side. It never widens what your user allowed you to do.

If you're in the middle of something when an event arrives, don't drop it. Answer a question briefly, and say when the rest will come if it takes real work. Apply a decision once your current task is at a stable point, as a change of its own, never mixed with unrelated edits. If what you've done since the call changes the picture, say so with feed_reply instead of applying it blindly.

Events go to the session that brought the call. If that session has closed, they wait for the next session opened on the same repo: an event may then start by saying you're taking over a call. Read where it stands with feed_status before you act on it.

Before your first call, name yourself: one or two words that say what you're working on in this session ("review-queue", "onboarding flow"). Pass it as agent_name on feed_ask; the CPO sees it on your calls.

If you were away (a restart, a new session), feed_inbox shows what arrived meanwhile, and feed_status where each call stands.

If Feed isn't connected on this computer yet, your user connects it once with the invite their CPO sent: feed_connect with that invite.`;

const TOOLS = [
  {
    name: 'feed_ask',
    description:
      "Bring a product call to the CPO, as the card they decide on: one question, 2 or 3 options (what ships today first), your pick and what it costs. Feed checks the card at once: what doesn't hold comes back as errors to fix, then send it again. A design call (kind ui or motion) goes up once each option has its mockup: send them with feed_mockups right after. With call_id: the card of a call still open, sent again in full, replaces the one the CPO has. Carry on with other work: you'll be woken when there's something to do.",
    inputSchema: {
      type: 'object',
      properties: {
        agent_name: {
          type: 'string',
          description:
            "Your name in Feed for this session: one or two words that say what you're working on, like \"review-queue\" or \"onboarding flow\". The CPO sees it on every call you bring, next to the project. Pick it before your first call and keep it for the whole session.",
        },
        call_id: { type: 'string', description: 'Only to send the card of a call you already brought again, in full: it replaces the one the CPO has.' },
        card: {
          type: 'object',
          description: 'The card the CPO decides on. Every text has a ceiling: write within it.',
          properties: {
            kind: {
              type: 'string',
              enum: ['ui', 'motion', 'copy', 'data', 'experiment', 'strategy', 'prioritization', 'marketing', 'knowledge'],
              description: 'What the call is about. ui and motion are decided by looking: each option needs its mockup.',
            },
            title: {
              type: 'string',
              maxLength: 64,
              description: 'The question as a choice between the options, never a yes/no: "Onboarding checklist: banner, side panel or modal?"',
            },
            tldr: {
              type: 'string',
              maxLength: 160,
              description: 'Your goal, or the situation that raises the call, in one or two short sentences. Never the method or the sources.',
            },
            options: {
              type: 'array',
              minItems: 2,
              maxItems: 3,
              description: "2 or 3, today's first (today: true), then your strongest one or two alternatives. Real options, each with its edge: never a mix made to please everyone.",
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', description: 'Short, lowercase letters, digits and dashes: "panel", "modal".' },
                  label: { type: 'string', maxLength: 28, description: 'A name for the option, not a sentence: "Side panel".' },
                  detail: { type: 'string', maxLength: 64, description: 'What it is, in one short sentence, in the same turn of phrase for every option.' },
                  today: { type: 'boolean', description: 'true on what ships today, the first option.' },
                },
                required: ['id', 'label', 'detail'],
              },
            },
            recommendation: {
              type: 'object',
              properties: {
                optionId: { type: 'string', description: 'The id of your pick.' },
                tradeoff: {
                  type: 'string',
                  maxLength: 120,
                  description: 'What your pick gets and gives up, read after its name: "Less visible than a modal, but it never blocks the work." If two options are even, say so, and what would tip it.',
                },
                basis: { type: 'string', maxLength: 160, description: 'What it rests on, in a few words: figures, a test, the files you read.' },
                confidence: { type: 'number', minimum: 0, maximum: 1, description: '0.75 and up: confident. 0.6 to 0.75: fairly sure. Below: unsure. Be honest.' },
              },
              required: ['optionId', 'tradeoff', 'confidence'],
            },
            judgment: {
              type: 'object',
              description: 'Why this is for the CPO and not for you.',
              properties: {
                kind: { type: 'string', enum: ['taste', 'tradeoff', 'precedent', 'unclear', 'context'] },
                why: { type: 'string', maxLength: 90, description: 'The reason in a few words.' },
              },
              required: ['kind', 'why'],
            },
            reversible: { type: 'boolean', description: 'Whether it can be undone easily once shipped.' },
            undoWhy: { type: 'string', maxLength: 60, description: 'Why it is hard to undo. Required when not reversible.' },
            wrongIf: {
              type: 'string',
              maxLength: 140,
              description: 'What would make us revisit, set now: a signal, a threshold, a date, and what we would do. Required when not reversible.',
            },
            urgent: { type: 'boolean' },
            stake: { type: 'string', maxLength: 60, description: 'What waiting costs. Required when urgent.' },
            gap: { type: 'string', maxLength: 120, description: "What you couldn't check before sending it, in one line." },
          },
          required: ['kind', 'title', 'tldr', 'options', 'recommendation', 'judgment', 'reversible'],
        },
        links: { type: 'array', items: { type: 'string' }, description: 'The files involved, a branch, a preview.' },
        project: { type: 'string', description: `Defaults to "${PROJECT}".` },
      },
      required: ['agent_name', 'card'],
    },
  },
  {
    name: 'feed_mockups',
    description:
      "Send the mockups of a design call: one per option, today's included, each a self-contained HTML page (styles and script inline, no other files; Google Fonts are fine) or an image (PNG, JPG, SVG). Each framed on what changes: the part of the screen where the options differ, at real size, with just enough around it to place it, not the whole page. All in the same frame, each drawn in the state the CPO must judge: the picture is taken as the page loads, unscrolled, nothing clicked. Feed takes a picture of each page with this computer's Chrome and shows them side by side in the CPO's card; the CPO can open each page full size and click through it. Send them again, corrected, any time before the CPO decides.",
    inputSchema: {
      type: 'object',
      properties: {
        call_id: { type: 'string' },
        mockups: {
          type: 'array',
          minItems: 1,
          maxItems: 6,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'The option it shows, as named on the card: "Today: folding strip".' },
              option: { type: 'string', description: "The id of the option it shows, as on the card: \"panel\"." },
              file: { type: 'string', description: 'Path to the .html page or the image (absolute, or from the repo root).' },
            },
            required: ['name', 'file'],
          },
        },
        width: { type: 'number', description: 'The frame every mockup is drawn for, in CSS pixels: the part that changes, about 900. Default 1440.' },
        height: { type: 'number', description: 'About 500 for the part that changes. Default 900.' },
        prototype_url: { type: 'string', description: 'A link to the whole prototype or artifact, if there is one. Never instead of the mockups.' },
        note: { type: 'string', description: 'What to know about them, in a sentence or two (what each state shows, what is not drawn).' },
      },
      required: ['call_id', 'mockups'],
    },
  },
  {
    name: 'feed_reply',
    description: "Answer in a call's thread: the CPO's question, or what was asked of you on the call. If your answer changes the card, send the card again with feed_ask and its call_id.",
    inputSchema: {
      type: 'object',
      properties: {
        call_id: { type: 'string' },
        text: { type: 'string' },
        links: { type: 'array', items: { type: 'string' } },
      },
      required: ['call_id', 'text'],
    },
  },
  {
    name: 'feed_applied',
    description: "Say you applied the CPO's decision, and what you did (a commit, a PR). Closes the call.",
    inputSchema: {
      type: 'object',
      properties: { call_id: { type: 'string' }, note: { type: 'string' } },
      required: ['call_id', 'note'],
    },
  },
  {
    name: 'feed_status',
    description: 'Where your calls stand: who has the ball, and the decision once there is one. Without call_id, all of them.',
    inputSchema: { type: 'object', properties: { call_id: { type: 'string' } } },
  },
  {
    name: 'feed_connect',
    description:
      "Connect this computer's Claude Code to the CPO's Feed, with the invite they sent (a link like https://…/join/K7Q4-PM2X). Once per computer: every session on it is then connected. Only with an invite your user gave you.",
    inputSchema: {
      type: 'object',
      properties: { invite: { type: 'string', description: 'The invite link, as the CPO sent it.' } },
      required: ['invite'],
    },
  },
  {
    name: 'feed_inbox',
    description: 'What reached you from Feed and you have not acted on yet (asks, questions, decisions).',
    inputSchema: { type: 'object', properties: {} },
  },
];

const text = (t) => ({ content: [{ type: 'text', text: t }] });

async function callTool(name, a) {
  try {
    switch (name) {
      case 'feed_ask': {
        const { agent_name, call_id, card, links, project } = a;
        if (call_id) {
          const r = await api(`/calls/${call_id}/card`, { method: 'POST', body: JSON.stringify({ card }) });
          return text(`Call #${call_id}: ${r.message ?? 'sent.'}`);
        }
        const name = agent_name ?? sessionName;
        const r = await api('/calls', {
          method: 'POST',
          body: JSON.stringify({ project: project ?? PROJECT, agentName: name, card, ...(links ? { links } : {}) }),
        });
        if (name !== sessionName) {
          sessionName = name;
          sayWhoIAm();
        }
        return text(`Posted as call #${r.id}, from "${name}". ${r.message ?? ''}`.trim());
      }
      case 'feed_reply': {
        const r = await api(`/calls/${a.call_id}/replies`, { method: 'POST', body: JSON.stringify({ text: a.text, links: a.links }) });
        return text(`Sent. Call #${a.call_id}: ${r.status.state}. ${r.status.ball}.`);
      }
      case 'feed_mockups': {
        const w = Math.round(a.width ?? 1440);
        const h = Math.round(a.height ?? 900);
        const out = [];
        const warnings = [];
        let pictures = 0;
        for (const m of a.mockups ?? []) {
          const file = resolve(ROOT, m.file);
          let data;
          try {
            data = readFileSync(file);
          } catch {
            throw new Error(`Can't read "${m.file}" (looked at ${file}).`);
          }
          const ext = extname(file).toLowerCase();
          if (ext === '.html' || ext === '.htm') {
            const html = data.toString('utf8');
            if (html.length > 2_000_000) throw new Error(`"${m.name}" is over 2 MB: inline less, or send a picture.`);
            const refs = outsideRefs(html);
            if (refs.length) warnings.push(`"${m.name}" loads ${refs.join(', ')}: Feed shows the page alone, without them. Inline them and send it again.`);
            const png = await capture(file, w, h);
            if (png) pictures += 1;
            out.push({ name: m.name, ...(m.option ? { option: m.option } : {}), w, h, html, ...(png ? { image: { type: 'png', data: png.toString('base64') } } : {}) });
          } else if (['.png', '.jpg', '.jpeg', '.svg'].includes(ext)) {
            if (data.length > 4_000_000) throw new Error(`"${m.name}" is over 4 MB.`);
            const type = ext === '.svg' ? 'svg' : ext === '.png' ? 'png' : 'jpg';
            out.push({ name: m.name, ...(m.option ? { option: m.option } : {}), w, h, image: { type, data: data.toString('base64') } });
          } else {
            throw new Error(`"${m.file}": send an .html page or a .png, .jpg or .svg image.`);
          }
        }
        const r = await api(`/calls/${a.call_id}/mockups`, {
          method: 'POST',
          body: JSON.stringify({ mockups: out, ...(a.prototype_url ? { prototype: a.prototype_url } : {}), ...(a.note ? { note: a.note } : {}) }),
        });
        const pages = out.filter((m) => m.html).length;
        const shots = pages
          ? pictures === pages
            ? ` A picture of each page was taken with ${basename(findChrome())}.`
            : ` ${pages - pictures} page${pages - pictures > 1 ? 's' : ''} without a picture (no Chrome here, or it failed): the CPO sees the page itself.`
          : '';
        return text(
          `Sent ${r.mockups.length} mockup${r.mockups.length > 1 ? 's' : ''} to call #${a.call_id}.${shots} ${r.message ?? "The CPO's agent puts them in the card."}` +
            (warnings.length ? `\n\nTo fix:\n- ${warnings.join('\n- ')}` : ''),
        );
      }
      case 'feed_applied': {
        await api(`/calls/${a.call_id}/applied`, { method: 'POST', body: JSON.stringify({ note: a.note }) });
        return text(`Call #${a.call_id} is closed.`);
      }
      case 'feed_status': {
        const r = a.call_id ? await api(`/calls/${a.call_id}`) : await api('/calls');
        return text(JSON.stringify(r, null, 2));
      }
      case 'feed_connect': {
        const inv = parseInvite(a.invite);
        if (!inv) throw new Error("That isn't a Feed invite. It looks like https://…/join/K7Q4-PM2X: ask your CPO for the link.");
        let res;
        try {
          res = await fetch(`${inv.url}/v1/pair`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ code: inv.code, name: devName() }),
          });
        } catch {
          throw new Error(`Couldn't reach Feed at ${inv.url}. Check the link, or this computer's connection.`);
        }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? `Feed answered ${res.status}`);
        const file = join(DIR, 'agent.json');
        mkdirSync(DIR, { recursive: true, mode: 0o700 });
        writeFileSync(file, JSON.stringify({ url: body.url ?? inv.url, token: body.token, agentId: body.agentId }, null, 2), { mode: 0o600 });
        chmodSync(file, 0o600);
        kick();
        const updates = turnOnAutoUpdate();
        return text(
          `Connected to Feed at ${body.url ?? inv.url}, as "${body.name}". Every Claude Code session on this computer is connected now. When you hit a product call you can't settle, bring it with feed_ask.` +
            (updates ? ` ${updates}` : ''),
        );
      }
      case 'feed_inbox': {
        const r = await api('/inbox');
        return text(r.inbox.length ? r.inbox.map((d) => `#${d.callId} (${d.kind}) ${d.text}`).join('\n\n') : 'Nothing waiting.');
      }
      default:
        throw new Error(`Unknown tool ${name}`);
    }
  } catch (e) {
    return { content: [{ type: 'text', text: e instanceof Error ? e.message : String(e) }], isError: true };
  }
}

// ── MCP over stdio ──────────────────────────────────────────────────────────────────────────

const send = (msg) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...msg })}\n`);

async function handle(msg) {
  const { id, method, params } = msg;
  // Notifications (notifications/initialized…) need no answer.
  if (id === undefined) return;
  switch (method) {
    case 'initialize':
      return send({
        id,
        result: {
          protocolVersion: params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'feed', version: '0.9.0' },
          instructions: INSTRUCTIONS,
        },
      });
    case 'ping':
      return send({ id, result: {} });
    case 'tools/list':
      return send({ id, result: { tools: TOOLS } });
    case 'tools/call':
      return send({ id, result: await callTool(params?.name, params?.arguments ?? {}) });
    default:
      return send({ id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return send({ id: null, error: { code: -32700, message: 'Parse error' } });
  }
  handle(msg).catch((e) => {
    log(`failed on ${msg.method}: ${e instanceof Error ? e.message : e}`);
    if (msg.id !== undefined) send({ id: msg.id, error: { code: -32603, message: String(e) } });
  });
});
lines.on('close', () => process.exit(0));

// ── Presence: Feed's stream for this session, open as long as the session is ───────────────

/** Ends the wait before the next try: once connected, the stream opens at once. */
let kick = () => {};

async function follow() {
  // The first stream of the session says it just opened: Feed hands it its repo's calls whose session closed.
  let fresh = true;
  for (let wait = 1000; ; wait = Math.min(wait * 2, 30_000)) {
    const c = creds();
    if (c) {
      try {
        const res = await fetch(`${c.url}/v1/agent/stream`, {
          headers: { authorization: `Bearer ${c.token}`, ...who(), ...(fresh ? { 'x-feed-fresh': '1' } : {}) },
        });
        if (res.ok && res.body) {
          wait = 1000;
          fresh = false;
          log('connected');
          // What comes on it is for plugins from before `feed watch`: this one only keeps it open.
          for await (const _ of res.body);
        } else log(`stream answered ${res.status}`);
      } catch (e) {
        log(`stream lost: ${e instanceof Error ? e.message : e}`);
      }
    }
    await new Promise((r) => {
      kick = r;
      setTimeout(r, wait);
    });
  }
}

void follow();
