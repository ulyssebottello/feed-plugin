# Feed for Claude Code

Your coding agents bring the product calls they can't settle alone (a UX direction, a piece of copy, a pricing or onboarding choice) to your CPO, through Feed. When the CPO answers or decides, your Claude Code session wakes up and acts on it, even if nobody is typing in it.

## Install

```
claude plugin install feed --marketplace ulyssebottello/feed-plugin
```

## Connect

Your CPO sends you an invite link. In Claude Code:

```
/feed:connect <the invite link>
```

Once per computer: every Claude Code session on it is then connected.

## Use

Work as usual. When your agent hits a product call it can't settle from the code, the docs or a clear rule, it brings it to your CPO and carries on. To try it on purpose: `/feed:test`.

Version 0.7.0. Needs Claude Code 2.1.337 or later and Node.js 18 or later (`node` in your PATH), on macOS or Linux.
