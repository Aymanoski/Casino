# Product

<!-- impeccable:product-schema 1 -->

> Kept in line with `AGENTS.md` (Section 15 Change Request 1 and Section 16 Quiz Module Demo). If the two disagree, `AGENTS.md` wins.

## Platform

web

## Users

- **Prospective Celebrity Sponsor & Host (Marwan Serry):** Evaluating the live pitch prototype on `/` and `/final` to decide on sponsoring the tournament and attending the Grand Final as the special guest 3rd participant (1v1v1 against the two finalists).
- **Super Admin:** Full operational oversight: players and avatars, staff managers/roles, group draw and manual moves, knockout bracket, match scheduling (tables, slots, judges), segments library, tournament settings, absence reversal, result overrides with Impact Preview, the Consistency check with Repair by recomputation, results feed, complete audit log, and full Quiz admin (dashboard, question bank, settings, results, attempt resets, tournament handoff).
- **Judge / Scorer:** Runs assigned 1v1 group and knockout matches, and the 3-participant Final, on a tablet (landscape) or phone. Operates the segment timer, taps who buzzed first, applies `+1`, `−1`, Yellow card (`−1`) and Red card (`−2`) with optional notes, undoes their last action, marks players absent, moves between segments, resolves tie-breaks, and views contact info only for players in their assigned matches (audited as `contact.viewed`).
- **Check-In Staff:** Views today's matches and players, sees player contacts for check-in, and records arrival status (`registered`, `checkedIn`, `absent`) at the venue gate.
- **Content Manager:** Edits schedule blurbs, announcements, sponsor details, rules text, segment descriptions, and the Quiz question bank (`/admin/quiz/questions` only), without access to scores, bracket, players, contacts, or quiz results/settings.
- **Tournament Players (default 720, procedurally generated):** Log in to view their profile and avatar (photo upload or 3D library), stats, post-match history, and upcoming match details: opponent, date and time, round and group, table number, and a judge contact card. Upcoming and live match segments are never shown to them.
- **Quiz Applicants (no login):** Take the 20-question, 10-seconds-each registration quiz on `/quiz` (Arabic-first, RTL) to compete for a top-N place in the tournament.
- **Public Spectators:** Follow the pitch overview, final night showcase, groups, bracket, live leaderboard, schedule, general "how it works" rules, segments overview, sponsors, and big-screen venue views.

## Product Purpose

An end-to-end tournament operations platform and sponsor pitch prototype for a Ramadan trivia and skill game-show tournament inspired by **"Casino El Al3ab"**. Applicants qualify through a registration quiz, play a group stage of 1v1 round-robin matches, then 1v1 single-elimination knockouts. The tournament ends in a 1v1v1 Grand Final where the last 2 finalists play against Marwan Serry himself.

## Positioning

Combines a broadcast-ready sponsor pitch with a working multi-role live event system: a zero-mistake Scorer Console, real-time cross-window Big Screen sync, a configurable groups-plus-knockouts engine that scales to 720 players, an event-sourced data model with automatic cascades and a Consistency check, a chronological Results Feed, a tamper-evident Audit Log, and a registration quiz funnel, all in English and Arabic.

## Operating Context

- Runs across mobile web (320px–430px portrait and phone landscape), tablets (768px–1024px, including landscape scorer console operation), laptops (1280px–1536px), large desktop monitors (1920px–2560px), and venue/stream Big Screens (legible from 10 meters up to 4K).
- **Current phase is a front-end pitch prototype with no backend or database.** All reads go through async repositories and all writes through the `/lib/commands` pipeline, backed by IndexedDB (`idb`) in the browser, with `BroadcastChannel` cross-window sync published only after each commit. Auth is mocked with a demo account picker. The structure lets a real database and auth drop in later without UI rewrites; every swap point is listed in `TODO.md`.
- **Undecided / editable placeholders:** event dates ("Ramadan 2027" placeholder), venue, prize details, and sponsor tier packages ("Contact us" instead of prices). Tournament numbers are editable in `Settings.tournament` (defaults: `totalPlayers` 720, `groupSize` 3, `advancePerGroup` 1, `pointsPerGroupWin` 3, `tablesCount` 12, `slotMinutes` 30). Quiz numbers are editable in `Settings.quiz`.

## Capabilities and Constraints

- **Group Stage:** Players are drawn into numbered groups of `groupSize` (720 players = 240 groups of 3). Matches inside a group are 1v1 round-robin (A vs B, B vs C, A vs C). A win gives 3 group points. Draws are not allowed: a level match goes to `needsTieBreak` and the Tie-Breaker segment (#16). Group ranking order: group points, head-to-head (two-way ties), points difference, fewer red then yellow cards, then an automatic tie-break match.
- **Knockouts:** The top `advancePerGroup` players of each group enter 1v1 single-elimination, seeded by group number (Group 1 vs Group 2, and so on). When the qualifier count is not a power of two (240 qualifiers in a 256 bracket), the best group winners get visible BYE nodes.
- **Grand Final Format:** The only non-1v1 match. The 2 finalists play Marwan Serry (`player-marwan`, `isGuest`) and the highest total wins (ties go to a tie-break). Marwan is excluded from groups, rankings, standings and player stats.
- **Scheduling:** A conflict-free auto-scheduler gives every match a table number, time slot and judge, never double-booking a player, table or judge, with manual overrides.
- **Manual Buzzing:** The judge taps who buzzed first on the Scorer Console. There are no contestant phone buzzers.
- **Scoring & Auditability:** Uniform Scorer v2 actions (`+1`, `−1`, Yellow card `−1`, Red card `−2`) with optional note and compensating undo. Card counts derive from `ScoreEvent.kind`. **Mark absent** ends a 1v1 as an immediate walkover; if both players are absent the match becomes `void` and needs a super admin decision; in the Final it prompts the super admin. Every action appends an immutable event and an `AuditEntry` with date and time.
- **Data Integrity:** The append-only event log is the single source of truth. Winners, standings, qualifiers, bracket participants, player status and stats are all derived by the pure `/lib/engine` and never stored by hand. Changes cascade downstream: matches that have not started update automatically, while live or finished ones go to `needsReview` behind an Impact Preview. Optimistic concurrency uses `Match.version`. Nine invariants are checked after every command and on `/admin/consistency`.
- **Player Privacy:** Players never see segments of upcoming or live matches, enforced in the repository and permission layer. Contact info is role-scoped and every view is audited.
- **Registration Quiz (frontend-only demo):** 20 randomized questions, 10 seconds each, one attempt per verified phone/email. Results are ranked by score, then total response time. The top N (synced to `totalPlayers`) qualify, and an idempotent handoff creates tournament players. A persistent "DEMO MODE" pill marks it, because the timer, verification (test code `123456`) and integrity signals run in the browser here and must be server-enforced in production.
- **Player onboarding:** Admins can also create players directly, bulk import CSV, or load the procedural presets (12, 48 or 720 players).
- **Role-Based Access (Mock Auth):** Demo account picker per role (`/login` plus a quick presenter switcher) enforcing `Super Admin`, `Scorer`, `Check-In Staff`, `Content Manager`, `Player`, and `Public Visitor` permissions.

## Brand Commitments

- **Show Energy & Ramadan Context:** Bold, joyful "Casino El Al3ab" game-show personality with subtle Ramadan seasonal touches (lanterns/crescent) secondary to the show energy.
- **Bilingual First-Class Parity:** English (LTR) default with a full Arabic (`ar`, RTL) toggle and mirrored layouts across every screen, using Western numerals by default with an optional Arabic-Indic numeral setting. Quiz routes default to Arabic.
- **Legal & Brand Safety (Strict):**
  - Use **Marwan Serry's name only as text**. Never use photos of Marwan Serry or any real people. Fallback avatars come from an original 24-avatar 3D-style library, and uploaded photos are players' own.
  - Do not copy or trace the real show's logo, lettering, artwork, or copy. All visuals, graphics, segment descriptions and quiz questions are original.
  - Skill and trivia game-show framing only. Never use real-money gambling language or imagery (no slot machines, 777, jackpots, or cash prizes).
  - Never invent real sponsor prices or claims. Keep sponsor tiers and unconfirmed logistics clearly marked as placeholders.

## Evidence on Hand

- Procedural seed in `src/lib/seed/index.ts` with presets for 12, 48 and 720 players. The default has 720 fictional players (the first 27 from the original name list) with clearly fake contacts (`010-0000-0001`…), plus the Marwan Serry guest slot, 240 groups and 720 group matches. A 256-slot knockout skeleton with 16 BYE nodes and TBD placeholders leads to the 1v1v1 Final, plus one isolated exhibition demo match. The demo story has 12 completed groups (including a 3-way cycle and an absence walkover), 3 live group matches with scores, cards and buzzes, and the rest scheduled. All derived values pass `checkInvariants()` with 0 violations.
- Demo accounts: Admin, Scorer 1–4, Gate Staff (check-in), Content Editor, and 3 sample player logins.
- 16 original bilingual segments across 5 categories.
- Quiz seed in `src/lib/seed/quizSeed.ts`: 1,200 procedural applicants (about 40 incomplete, about 50 with client-side integrity flags) and 64 original bilingual questions, all marked `draft` for human review.
- Design system specification in `DESIGN.md` and implementation decisions in `ASSUMPTIONS.md`.

## Product Principles

1. **Right Tone per Surface:** Dramatic game-show spectacle on public showcase, quiz play and Big Screen routes; calm, data-dense clarity in Admin tools; high-contrast, mistake-proof speed in the Scorer Console.
2. **Derive, Never Store:** Winners, ranks and statuses always come from the event log through the engine, so a correction anywhere flows correctly everywhere.
3. **Real-Time Multi-Screen Sync:** Every score, buzz, timer change, or segment transition immediately updates connected Big Screens and leaderboards, broadcast only after the data is committed.
4. **Complete Bilingual RTL Parity:** English and Arabic layouts, typography, directional icons, and interactive controls receive equal craft.
5. **Swappable Repository Boundary:** UI components never touch seed data or storage directly. Reads go through async repositories and writes through commands.
6. **Built for Scale:** Virtualized tables, pagination, search, jump-to and a viewport-culled zoomable bracket keep 720 players and about 1,000 matches fast.
7. **Responsive Across All Viewports:** Deliberately designed layouts and touch ergonomics from 320px phones to 2560px monitors and 10m Big Screens.

## Accessibility & Inclusion

- Meet WCAG AA contrast on all real backgrounds. Never rely on color alone for positive/negative point changes or cards (always pair with `+`/`−` signs, card shapes and icons).
- Minimum `44px x 44px` touch targets everywhere (`56px+` height on Scorer Console actions), and a minimum `16px` font size on form controls to prevent mobile auto-zoom.
- Full keyboard navigation (including `1`–`4` answer keys in quiz play), visible high-contrast focus indicators, and explicit confirmation dialogs for destructive actions.
- Respect `prefers-reduced-motion` while preserving clear functional state feedback (including the quiz countdown urgency state), and no auto-playing audio.
