# A design card

Each option is shown by its mockup, side by side; the baseline's mockup beside them for reference. `visual` says what they show: `page` (the whole screen), `component` (framed on what changes), `flow` (the steps), `motion` (with `specs`: a duration and a curve per option, "240 ms ease-out"), `creative` (with `variants`: theme, eyebrow, headline, sub and cta per option), `video` (with `variants`: length "0:20" and format per option). Never an option "keep today's": if none fits, the CPO says so in the thread. On the back: the screen and format, the Figma file or prototype.

```json
{
  "type": "design",
  "title": "A rejected row: what does it say?",
  "proof": "Today the report shows an error code: 4 in 10 support tickets about import start there.",
  "visual": { "kind": "component" },
  "baseline": { "label": "The error code", "detail": "“Error: invalid_email”, and a download button." },
  "options": [
    { "id": "short", "label": "Say what’s wrong", "detail": "One sentence. The download stays.", "action": "Choose the short one" },
    { "id": "full", "label": "Say how to fix it", "detail": "The bad value, and a button to fix the file.", "action": "Choose the full message" }
  ],
  "recommendation": { "optionId": "full", "tradeoff": "Longer, but people fix the file without asking support.", "confidence": 0.8 },
  "judgment": { "kind": "taste", "why": "Tone of an error message" }
}
```

## The mockups

**The card waits for all its mockups**, and the baseline's when it has one: it reaches the CPO once each one is in. Nothing ships today (a new screen): no baseline, and no mockup for it. Send them with `feed_mockups` right after `feed_ask`, without waiting to be asked:

```json
{
  "call_id": "42",
  "width": 720,
  "height": 400,
  "mockups": [
    { "option": "baseline", "name": "Today: error code", "file": "mockups/baseline.html" },
    { "option": "short", "name": "Say what’s wrong", "file": "mockups/short.html" },
    { "option": "full", "name": "Say how to fix it", "file": "mockups/full.html" }
  ]
}
```

- **One self-contained HTML page per option**, and one for the baseline: styles and script inline, no other files, no network (Google Fonts are fine). Or a picture (PNG, JPG, SVG) when you have one.
- **`option`**: the id of the option it shows, or `"baseline"` for what ships today.
- **The same frame for all.** A page: the whole screen, 1440×900. Anything else: framed on what changes, at real size, with just enough around it to place it (about 900×500).
- **Real labels and real content, drawn in the state to judge**: the picture is taken as the page loads, unscrolled, nothing clicked. The CPO opens each one full size, and holds 0 to see the baseline in its place.

A link to a prototype or an artifact is welcome as `prototype_url` or in the card's `links`, never instead of the mockups.
