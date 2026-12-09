# An intent card

The proof says what the spec says or what the product does today. The options play the same case out. A visual when there is one: `sources` (exactly 2 that disagree, each with `label`, `meta`, `quote` and `mark`, the words of the quote to highlight), `criteria` (2 to 5 criteria, the goal first, and a score from 0 to 3 per option and criterion in `scores`), or `bets` (2 to 8 pieces of work with `impact` and `effort` from 0 to 1, and the options that take each one `in`). On the back: how often the case comes up, each option's effort.

```json
{
  "type": "intent",
  "title": "Import: what about rows with no email?",
  "proof": "One row in 20 in our test files has no email address.",
  "baseline": { "label": "Skipped without a word", "detail": "Nothing says which rows were left out." },
  "options": [
    { "id": "keep", "label": "Import them", "detail": "They come in, marked “no email”.", "action": "Import them" },
    { "id": "list", "label": "Skip them, and say so", "detail": "Listed in the report, to fix and import again.", "action": "Skip and list them" }
  ],
  "recommendation": { "optionId": "keep", "tradeoff": "A few contacts you can’t email yet, but none lost without a word.", "confidence": 0.7 },
  "judgment": { "kind": "tradeoff", "why": "Losing contacts or keeping them half-filled" }
}
```
