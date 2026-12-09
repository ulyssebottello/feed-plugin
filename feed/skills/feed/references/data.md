# A data card

The proof puts a figure on the gap; the visual shows it. `trend`: at least 2 series, one to compare against, one point per date in `x`, and a `marker` on what happened. `funnel`: 2 to 6 steps and the `leak`, the step where most are lost. `test`: per arm, its value, `low`, `high` and `n`. `guardrails`: the goal and at least one guardrail, each with its delta and range. No baseline. On the back: the level of proof (a correlation, a test, a reproduced bug), the sample and the period.

```json
{
  "type": "data",
  "title": "How do we stop new users leaving during sync?",
  "proof": "63% leave during the 11-minute wait after connecting a source. It’s the biggest leak in the funnel.",
  "visual": {
    "kind": "funnel",
    "title": "New signups, last 30 days",
    "steps": [
      { "label": "Signed up", "value": 4120 },
      { "label": "Connected a source", "value": 2554 },
      { "label": "Saw a first insight", "value": 947 },
      { "label": "Invited a teammate", "value": 568 }
    ],
    "leak": 2,
    "leakNote": "Median wait: 11 min"
  },
  "options": [
    { "id": "sample", "label": "Show sample data", "detail": "Ready today. Users explore a demo, then switch.", "action": "Build sample data" },
    { "id": "faster", "label": "Make sync faster", "detail": "Fixes the cause. About 2 weeks for Sasha’s team.", "action": "Prioritize faster sync" },
    { "id": "email", "label": "Email when ready", "detail": "Cheapest, but most have left by then.", "action": "Send ready emails" }
  ],
  "recommendation": { "optionId": "sample", "tradeoff": "The wait stays, but it ships today and doesn’t block a faster sync later.", "confidence": 0.7 },
  "judgment": { "kind": "tradeoff", "why": "Ship a patch today, or fix the cause in two weeks" }
}
```
