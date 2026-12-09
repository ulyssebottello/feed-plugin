---
description: Bring a real product call from this project to the CPO through Feed, to try the loop end to end.
---

Look through this project for one real product question an agent couldn't settle alone: a UX direction, a piece of copy, an onboarding or pricing choice, something the CPO would want a say in. Not a technical choice.

Bring it to the CPO with `feed_ask`, writing the card as the feed skill says. If Feed sends back errors, fix them and send it again. If it's a design question, make one mockup per option, today's included, and send them with `feed_mockups` right after.

Then tell me the call id in one line and stop. When the CPO writes back, Feed wakes this session with a `<feed>` message: act on it as the feed skill says.
