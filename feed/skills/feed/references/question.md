# A question card

The proof says what you already checked, and why the question matters. Closed: 2 or 3 `answers`, one click sends. Open: none, the CPO writes. Never options, a recommendation or a visual.

```json
{
  "type": "question",
  "title": "Where do most of our customers’ CSV files come from?",
  "proof": "Column names differ from one tool to the next. I’ll match the most common one by default, and keep building meanwhile.",
  "judgment": { "kind": "context", "why": "Only you know where customers come from" },
  "answers": ["HubSpot", "Salesforce", "A spreadsheet"]
}
```
