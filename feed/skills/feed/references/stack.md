# A stack: several calls on one subject

You have several decisions on one subject, and each can be decided without the others' answers. Bring them together: each with `feed_ask`, as always, with the same `stack` on each card. The CPO first sees a card that says where the subject stands and what's already settled, then takes the calls back to back, without switching context.

Each call keeps its own number, thread and mockups. Each decision comes on its own call: apply it, and `feed_applied` on that call.

## When, and when not

- **Independent decisions on one subject**: a stack. Send them one after the other, right away.
- **A decision that depends on another one's answer**: not yet. Bring it once that one is decided, with the same stack `title`: it joins the stack.
- **One decision**: no stack.
- **Five open calls at most** in a stack. Feed refuses a sixth until the CPO decides some.

## The field

| Field | What goes in | At most |
| --- | --- | --- |
| `title` | The subject, in two or three words: "CSV import". The same on every card of the stack: with your repo, it's how Feed puts them together. Case and spacing don't matter. | 40 characters |
| `summary` | Where the subject stands, and what these calls unlock. The card that came last sets it: update it when you add a call. | 140 |
| `settled` | Optional. What's already decided on this subject, outside Feed: "Max file: 10 MB". What the CPO decides on the stack's own calls already shows in it, with what they chose: don't repeat it here. | 4 lines of 40 |

## Example

Two cards, sent one after the other with `feed_ask`. Their facts are made up: write your project's.

```json
[
  {
    "type": "intent",
    "title": "Import: what about rows with no email?",
    "proof": "One row in 20 in our test files has no email address.",
    "baseline": {
      "label": "Skipped without a word",
      "detail": "Nothing says which rows were left out."
    },
    "options": [
      { "id": "keep", "label": "Import them", "detail": "They come in, marked “no email”.", "action": "Import them" },
      { "id": "list", "label": "Skip them, and say so", "detail": "Listed in the report, to fix and import again.", "action": "Skip and list them" }
    ],
    "recommendation": {
      "optionId": "keep",
      "tradeoff": "A few contacts you can’t email yet, but none lost without a word.",
      "confidence": 0.7
    },
    "judgment": { "kind": "tradeoff", "why": "Losing contacts or keeping them half-filled" },
    "stack": {
      "title": "CSV import",
      "summary": "Import works end to end. Two calls before it opens to all accounts.",
      "settled": ["Max file: 10 MB", "Duplicates: merged by email"]
    }
  },
  {
    "type": "question",
    "title": "Where do most of our customers’ CSV files come from?",
    "proof": "Column names differ from one tool to the next. I’ll match the most common one by default, and keep building meanwhile.",
    "judgment": { "kind": "context", "why": "Only you know where customers come from" },
    "answers": ["HubSpot", "Salesforce", "A spreadsheet"],
    "stack": {
      "title": "CSV import",
      "summary": "Import works end to end. Two calls before it opens to all accounts.",
      "settled": ["Max file: 10 MB", "Duplicates: merged by email"]
    }
  }
]
```

## What Feed answers

The first: "It opens the stack "CSV import": it shows as a stack once another call joins it." The next: "It's in the stack "CSV import", with #12." Tell your user in one line, as for any call. `feed_status` says it too.
