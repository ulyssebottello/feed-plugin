---
name: take
description: For the CPO. Take a call from your Feed to this terminal, to make your own version of it.
argument-hint: <call number>
disable-model-invocation: true
---

Take Feed call "$ARGUMENTS" to my terminal: call the `feed_take` tool with call_id "$ARGUMENTS". If that's empty, ask me which call first.

If it says it can't find the repo, ask me where my clone is (or where to clone it), then call it again with what I say.

Then tell me in a line or two what it answered: where the call opened, and that `/feed:send`, in that tab, sends my version once it's ready. Do nothing else.
