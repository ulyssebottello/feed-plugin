---
name: test
description: Bring the CPO one call of each type through Feed (intent, design, text, data, question), to try every card end to end.
disable-model-invocation: true
---

Bring the CPO five calls through Feed, one of each type: intent, design, text, data, question. Write each card as the feed skill says.

For each type:

- If this project has a real product question of that type, one an agent couldn't settle alone, bring that one. Never invent a figure for a real call.
- Otherwise, bring the example from that type's page in the feed skill (`${CLAUDE_PLUGIN_ROOT}/skills/feed/references/<type>.md`) as it is, with "Test: " before its title, and the line "An example from /feed:test: nothing to apply" in its `details`.

If Feed sends errors back, fix them and send the card again. For the design call, make its mockups, the baseline's included, and send them with `feed_mockups` right after.

Then list the five call ids, one line each with its type, and stop. When the CPO writes back, Feed wakes this session with a `<feed>` message: act on it as the feed skill says. A decision on an example has nothing to apply: answer it with `feed_applied` and "An example from /feed:test: nothing applied".
