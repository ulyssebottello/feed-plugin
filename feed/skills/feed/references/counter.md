# The CPO's own version

Sometimes none of your options is what the CPO wants, and words in the thread aren't enough: they take the call to their own terminal and make their own version of it, with their Claude. While they do (`taken`), Feed refuses your card and mockups: carry on with other work.

Their version comes as `counter`: a name, the idea and why, what else it touches, their pages, and sometimes the branch they made it on. **Get it with `feed_fetch`**: it writes it in `.feed/call-<id>/cpo/` in your repo, their pages in `pages/`, and fetches their branch. Their branch is a reference, to read (`git diff HEAD...origin/<their branch>`), never to merge: how to build it stays your call.

## Price it

Send the card again in full, with `feed_ask` and the `call_id`, with their version as one of the options:

- **its id is `cpo`**, its label the name they gave it. Until it's there, Feed refuses the card;
- **its `detail` says what it does**, in the same turn of phrase as your other options;
- **what it costs goes in the `tradeoff`** if it's your pick, and on the back (`details`) either way: the days it takes, what it touches that yours didn't, what it breaks;
- **your other options stay if they still hold**: 2 or 3 in all. Drop one that their version makes moot;
- **your pick may not be theirs**: if you'd still go with yours, say why in the `tradeoff`. The CPO decides.

Their first page goes on that option by itself: no `feed_mockups` for it. Your other options keep their mockups.

```json
{
  "type": "design",
  "title": "A rejected row: what does it say?",
  "proof": "Today the report shows an error code: 4 in 10 support tickets about import start there.",
  "visual": { "kind": "component" },
  "baseline": { "label": "The error code", "detail": "“Error: invalid_email”, and a download button." },
  "options": [
    { "id": "full", "label": "Say how to fix it", "detail": "The bad value, and a button to fix the file.", "action": "Choose the full message" },
    { "id": "cpo", "label": "Fix it in the list", "detail": "Each bad row is fixed right in the list, no file.", "action": "Go with your version" }
  ],
  "recommendation": { "optionId": "cpo", "tradeoff": "Two more days: an inline editor in the report. Nobody leaves the import.", "confidence": 0.7 },
  "judgment": { "kind": "taste", "why": "How far the report should go" },
  "details": ["Your version: 2 days, an editable row in the report, checked as it's typed", "It also touches the import summary: it counts the rows fixed"]
}
```

## Build it

When the CPO decides their version as it is, the decision says so ("their own version"). Get it with `feed_fetch` if you haven't, build it your way with their pages and branch as the reference, then `feed_applied` as for any decision.
