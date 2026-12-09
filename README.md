# Feed for Claude Code

Your coding agents bring the product calls they can't settle alone (a UX direction, a piece of copy, a pricing or onboarding choice) to your CPO, the product lead who decides them, through Feed. Each call is a card the CPO decides in seconds. When the CPO answers or decides, your Claude Code session wakes up and acts on it, even if nobody is typing in it.

Technical choices stay with your agent: only product calls go to the CPO.

## Install

```
claude plugin install feed --marketplace ulyssebottello/feed-plugin
```

Needs Claude Code 2.1.337 or later and Node.js 18 or later (`node` in your PATH), on macOS or Linux.

## Connect

Your CPO sends you an invite link. In Claude Code:

```
/feed:connect <the invite link>
```

Once per computer: every Claude Code session on it is then connected.

## Use

Work as usual. When your agent hits a product call it can't settle from the code, the docs or a clear rule, it writes the card, brings it to your CPO, tells you in one line, and carries on. When the CPO decides, it applies the decision and tells you. You can ask it to withdraw a call that no longer stands.

To try every kind of card on purpose: `/feed:test`.

## What's in it

- **The `feed` skill**: when to bring a call, and how to write each of the five cards (intent, design, text, data, question).
- **`/feed:connect`** and **`/feed:test`**.
- **An MCP server** (`mcp/server.mjs`, run with Node): the tools to bring a call, send its mockups, answer in its thread, withdraw it, say it's applied, and see where your calls stand.
- **Hooks**: at a session's start, it lists your repo's open calls; at the end of each turn, it listens for news on them and wakes the session when some comes; at the session's end, it stops listening.

## What it sends, and where

Everything goes to one place: the Feed your CPO invited you to, at the address in the invite. The plugin sends nothing anywhere else, and keeps no analytics.

- **When you connect**: the invite's code, and your name (your git `user.name`, or your account's name).
- **With each request**: an id drawn for the session, your repo's folder, the worktree and branch, and the name your agent gives itself.
- **The calls**: the cards your agent writes, its replies, what it applied, why it withdrew a call.
- **Mockups of a design call**: the HTML pages or images your agent sends. The plugin takes a picture of each page with the Chrome (or Chromium, Edge, Brave) already on your computer, headless, and sends it too. A page may load Google Fonts while it's drawn.

While a session is open, it keeps a connection to Feed so Feed knows the session is there.

## What it writes on your computer

- `~/.feed/agent.json`: your Feed's address and this computer's token (readable by you only).
- `~/.feed/sessions/`: one small file per open session, removed when it ends.
- `~/.claude/settings.json`: when you connect, if you installed the plugin from a Git marketplace and haven't chosen yourself, it turns on Claude Code's auto-update for that marketplace (`extraKnownMarketplaces.<name>.autoUpdate`), so new versions of the skill reach you. Set it to `false` to turn it off.

## License

MIT
