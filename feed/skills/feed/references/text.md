# A text card

The whole text is the option (`text`, 280 at most), under a short name. The baseline is today's text: Feed highlights what each option adds to it. `visual` says where it'll be read. On the back: the languages to ship, the brand's tone.

```json
{
  "type": "text",
  "title": "Connect Google Sheets: how do we word the known issue?",
  "proof": "About 30 tickets a week ask about it, and today’s line doesn’t say what to do.",
  "visual": { "kind": "text", "where": "Help center, Connect Google Sheets" },
  "baseline": { "text": "Large sheets may take a while to sync." },
  "options": [
    { "id": "workaround", "label": "The workaround", "text": "Large sheets may take a while to sync. Over 50,000 rows, split them into two tabs.", "action": "Choose the workaround" },
    { "id": "issue", "label": "A known issue", "text": "Large sheets may time out on the first sync. Over 50,000 rows, split them into two tabs.", "action": "Choose the known issue" },
    { "id": "date", "label": "With a date", "text": "Large sheets may time out on the first sync. Over 50,000 rows, split them into two tabs. A fix ships in January.", "action": "Choose with a date" }
  ],
  "recommendation": { "optionId": "issue", "tradeoff": "No date to reassure people, but a missed one would cost more trust.", "confidence": 0.78 },
  "judgment": { "kind": "precedent", "why": "What we admit in public" }
}
```
