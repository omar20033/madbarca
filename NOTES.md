# MadridVBarca — project notes

## CRITICAL: Tickets for Real Madrid vs Barcelona, 9 May 2027 (Bernabéu)
- Page: `tickets.html` (EN only so far; ES/FR/AR still to do). Linked from the EN nav and listed in sitemap.xml.
- Status 1 Nov 2026: club has NOT opened sale. Everything listed is resale, well above face value, possibly speculative.
- Kick-off time NOT confirmed (sellers show 15:00 to 21:00). Do not state a time until La Liga confirms.
- Prices in the table are a 1 Nov 2026 snapshot. RE-CHECK WEEKLY, then daily from 4 weeks out. Change the date in the page text each time.
- When the club announces sale dates: add them to the "Read this first" block and to watch.html / next-match.js.
- Never claim an official or affiliate relationship with any seller. Add `rel="sponsored nofollow"` if we ever add affiliate links.
- Sources checked: StubHub, Hellotickets, SeatPick, TickPick, SeatData, Love1Ticket, FootballTicketNet, VisitFootball, Koobit/Ticombo.

## SEO keywords (Semrush, Spain database)
- Target now: "entradas para barcelona contra real madrid" (4,400/mo, KD 18) -> tickets page, ES version.
- Target next: "estadísticas de fc barcelona contra real madrid" (60,500, KD 38) and "cronología de real madrid contra fc barcelona" (60,500, KD 43) -> clasico.html head-to-head / timeline.
- Fan travel: "trenes barcelona madrid" (9,900, KD 28, CPC 0.58) -> travel block on tickets page.
- Lineups ("alineaciones", 74k-110k): only worth a match-day page; Google's own match panel likely dominates. Check the SERP first.
- Ignore Espanyol and Atlético pairings in the export: off-topic for this site.

## News section
- Cards render from `news-data.js` (one list per language, newest first) via `news.js`; each story needs one page per language: `news/`, `es/news/`, `fr/news/`, `ar/news/`.
- The ES/FR/AR folders load their OWN `style.css`, so any new CSS (e.g. `.news-card`, `.article`) must be added to all four stylesheets, otherwise the cards show as plain text.
- Add each new story to `sitemap.xml` (4 URLs) and to the `<noscript>` list in each `news.html`.

## Title odds (odds.html, all languages)
- `odds-outright.js` shows La Liga and Champions League winner odds for Barcelona and Real Madrid, live from Polymarket (event slugs `ligaSlug` / `uclSlug` in `odds-config.js`). It falls back to a Polymarket search if a slug stops working, and hides itself if no prices load.

## Next-match odds (odds.html and the home pages, all languages) — fully automatic
- `next-odds.js` searches Polymarket for each club's upcoming single-match events (slug ends in the match date), skips finished ones (kick-off + 3 h, or match day over) and shows the earliest left. Nothing to update by hand; when a match ends the card moves on at the next refresh (every minute).
- If Polymarket has not opened a market for the next game yet, the card says so and fills in later by itself.
- `odds-page.js` and `odds.js` (old single-Clásico widgets) were removed. The title-odds block (`odds-outright.js`) is separate.
