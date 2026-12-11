---
name: send
description: For the CPO, in a call they took to their terminal with /feed:take. Send their own version of the call to Feed, which decides it: the dev's agent builds it. Use when the CPO says to send their version, or types /feed:send.
argument-hint: "[its name, or anything to add]"
---

# Send your version

This is the worktree of a call the CPO took from Feed: `.feed/call-<id>/` holds it, and its `README.md` says which call and in which frame the dev drew it. Their version goes to Feed as their decision on the call: the dev's agent builds it, its way, with these pages and this branch as the reference, never merged. Feed gives the CPO a few seconds, then ⌘Z, to take it back.

What the CPO added: "$ARGUMENTS".

## 1. Get it ready

Which call: the one in this worktree's `.feed/`. If there's none, or several, ask.

Write it in the card's language (`card.md`), from what the CPO said in this conversation:

- **Its name**, like an option's: 28 characters at most, saying what it does ("Trash for 30 days"), never "My version".
- **The idea, and why**: 600 characters at most, in the CPO's words. What it does that the dev's options didn't, and why. Not a summary of the code.
- **What else it touches**, a line each, 5 at most: only what the dev's agent wouldn't see in the pages (another screen, an email, a setting, data). Often none.
- **Its pages**, in `.feed/call-<id>/yours/`: one self-contained HTML page per screen (styles and script inline, no other files), the one to show first, first. Drawn in the dev's frame, in the product's own look: the components, type and colours of the dev's pages in `mockups/` and of the code here, so what differs is the idea, not the styling. Open each one and look before it goes. A design call doesn't go without at least one page: if there's none yet, make it from what the CPO built, or ask.
- **The code**, if the CPO wrote some here: commit it on this branch. Push it only if they say so.

## 2. Read it back

Show it in a few lines: the name, the idea, what it touches, the pages (which one shows first), and the branch, pushed or not. Say that sending it decides the call, and that the dev's agent builds it. Ask them to confirm, and wait.

## 3. Send it

On their yes, call `feed_counter` with the call_id, the name, the idea (`concept`), what it touches, the pages (`mockups`, the first first, each with what it shows), the frame (`width`, `height`) if it isn't 1440×900, `push_branch` if they said so, and in `cpo_said` their own words that sent it, quoted.

If Feed refuses it (a design call with no page, a field too long, the call decided meanwhile), say why in a line, fix what's yours to fix, and read it back again.

Then tell them in one line what Feed answered. Do nothing else.

If they'd rather let it go: `feed_drop`. The card stands as it is.
