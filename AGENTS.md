# AGENTS.md — Project Brief (read every session)

> This is the **condensed, current** brief. Full detail, history and rationale live in **`docs/SPEC.md`** (same section numbers as the original long AGENTS.md, so code comments citing "AGENTS.md §15.4" / "§16.1" refer to `docs/SPEC.md`). Read the relevant SPEC section before working on that area.
> Also read `DESIGN.md` before building or restyling any UI. Product summary: `PRODUCT.md`. Decisions log: `ASSUMPTIONS.md`. Production swap checklist: `TODO.md`.
> If your tool prefers `GEMINI.md` or a rules folder, copy this file there too.

## 1. What this is

A web platform for a **Ramadan tournament inspired by the Egyptian game show "Casino El Al3ab"** (host: **Marwan Serry**). It is a **pitch prototype** to convince Marwan Serry to sponsor the event and play in the final. It must look impressive and have the full functionality of the final product, except:

- **No backend, no database, mocked auth.** Data is procedural dummy data behind a swappable repository layer (IndexedDB in the browser). Every production swap point is listed in `TODO.md`.
- Event details (dates, venue, prizes, sponsor tiers) are **placeholders**, editable in admin settings.
- When something is unclear: **pick a sensible default, record it in `ASSUMPTIONS.md`, continue.** Ask the product owner only when a decision would be expensive to undo.

## 2. Tournament format (current; SPEC §15.1)

All numbers are adjustable in `Settings.tournament` (defaults: `totalPlayers` 720, `groupSize` 3, `advancePerGroup` 1, `pointsPerGroupWin` 3, `tablesCount` 12, `slotMinutes` 30).

- **Registration quiz → groups → knockouts → final.**
- **Groups:** random draw into numbered groups (720 = 240 groups of 3, players A/B/C), re-draw and manual moves before start. **1v1 round-robin** (`n(n-1)/2` matches). Win = 3 group points. **No draws:** level scores → `needsTieBreak` (Tie-Breaker segment #16).
- **Group ranking:** group points → head-to-head (two-way tie only) → points difference → fewer red, then fewer yellow cards → automatic admin-triggered tie-break match. A 3-way cycle is resolved from rule 3 onward.
- **Knockouts:** 1v1 single elimination, seeded by group number (G1 vs G2, G3 vs G4…; pair by rank within group pairs if `advancePerGroup > 1`). Non-power-of-two qualifiers → visible **BYE** nodes for the best group winners (group points, points difference, fewer cards). No draws.
- **Final:** the only non-1v1 match: 2 finalists + **Marwan Serry** (1v1v1). Highest total wins; tie → tie-break. Marwan is a **guest participant** (`isGuest`), excluded from groups, rankings, standings and player stats.
- **Scheduling:** every match has a table number, time slot and judge from a conflict-free auto-scheduler (no double-booked player, table or judge), with manual overrides.
- **Naming:** the entity is **Match** (`group | knockout | final`); `gameRepo` and `/admin/games` are legacy aliases.

## 3. Scoring & scorer console (SPEC §15.2, §8)

- Per player: **+1**, **−1**, **Yellow card (−1)**, **Red card (−2)**, each with an optional note. No presets, no custom amounts. **Undo** appends a compensating event (never deletes).
- Card counts are derived from `ScoreEvent.kind` (`point | yellow | red | undo`) and shown as card icons; log text reads "Yellow card (−1)" / "Red card (−2)" everywhere.
- **Buzz:** the judge taps who buzzed first (no phone buzzers).
- **Mark absent** (with confirm): 1v1 → immediate walkover (opponent wins/qualifies); both absent → `void`, super admin decides; in the Final → prompt the super admin. Super admin can reverse absences (triggers the cascade).
- **Contact button** per player → role-scoped dialog (call / WhatsApp / email / copy), logs `contact.viewed`.
- 2 panels for 1v1, 3 for the Final; segment timer, next/previous segment, finish match. Must work on tablet landscape and one-handed on a phone.

## 4. Roles (SPEC §4)

| Role | Can | Cannot |
|---|---|---|
| Super admin | Everything incl. overrides, absence reversal, Impact Preview, Consistency check & repair, audit log, all contacts, full Quiz admin | — |
| Judge / Scorer | Run **assigned** matches (buzz, points, cards, undo own action, mark absent, segments); contacts only for players in assigned matches (audited) | Bracket, players, settings, others' matches, reverse absences, overrides, Quiz admin |
| Check-in staff | Today's matches/players, contacts for check-in, record `registered / checkedIn / absent` | Scores, cards, bracket, settings, derived status, Quiz admin |
| Content manager | Schedule blurbs, announcements, sponsors, rules, segment descriptions, **Quiz question bank only** | Scores, bracket, players, contacts, quiz results/settings/resets/handoff |

Players see only their profile, avatar editor, post-match history, and upcoming match details (opponent, date/time, round/group, table number, judge contact card) — **never segments of upcoming or live matches**, enforced in the repo/permission layer, not just the UI. Visitors see public pages with general "how it works" only. Auth is a mock demo-account picker structured for real auth later.

## 5. Tech stack

Next.js (App Router) + TypeScript · Tailwind with `DESIGN.md` tokens · shadcn/ui (Radix), fully restyled · Framer Motion · Zod · light custom i18n (`en`, `ar` with `dir="rtl"`) · Lucide · `idb` (IndexedDB) · Vitest + fake-indexeddb. No backend.

## 6. Data architecture — THE most important rule (SPEC §6, §15.4)

- **No component or page imports mock data or storage directly.** Reads go through `/lib/repos`; **every mutation goes through a command in `/lib/commands`.**
- **Nothing outside `/lib/engine` and `/lib/commands` writes derived fields** (`winner`, `rank`, `status`, `result`, `stats`, `advancingPlayerIds`). Enforced by `scripts/check-derived-writes.mjs` in `npm run lint`.
- **Single source of truth = append-only event log:** `ScoreEvent`, `AbsenceEvent`, `BuzzEvent`, `MatchLifecycleEvent`, `CheckInEvent`, `QuizAttemptEvent`, `QuizHandoffEvent`. Reverts append compensating events; past events are never deleted.
- **Everything else is derived** by the pure engine (`/lib/engine`, zero UI/storage/realtime imports): match results, group standings, qualifiers, knockout participants, round status, player status/stats, leaderboards, quiz scores/ranks.
- **Command pipeline:** permission → validate → version check → append events → engine recompute → cascade + Impact Preview → audit entries → `checkInvariants()` → atomic IndexedDB commit → realtime broadcast **after** the commit.
- **Cascades:** a changed result recomputes winner → standings → qualifiers → knockout slots. Downstream **not started** → auto-update (audited); **live or finished** → `needsReview` + Impact Preview + super admin confirmation (default: invalidate and replay). Never silently rewrite history.
- **Optimistic concurrency:** `Match.version`; stale writes throw `VersionConflictError` (friendly message).
- **Invariants** (9 tournament + quiz ones) run after every command and on `/admin/consistency` with **Repair by recomputation**.
- Layout: `/lib/schemas` (Zod, source of truth for types) · `/lib/engine` · `/lib/commands` · `/lib/repos` · `/lib/seed` (presets 12 / 48 / 720) · `/lib/storage` (IndexedDB adapter) · `/lib/realtime` (BroadcastChannel + storage fallback) · `/lib/feedback` (no-op delighter stubs).
- Entity field lists: `src/lib/schemas/index.ts` and `src/lib/schemas/quiz.ts` (SPEC §6 "Entities" for prose).
- Keep **"Reset demo data"** in admin settings.

## 7. Registration Quiz — frontend-only demo (SPEC §16)

- 20 questions drawn per attempt (no replacement), 10 s each; deterministic shuffle from `(attemptId, shuffleSeed)`; no going back, no pause, no right/wrong reveal; timeout = wrong + full 10,000 ms; refresh resumes from stored deadlines.
- **One attempt per verified person** (normalized phone/email); only the Super Admin can reset (reason required, audited, appends a `reset` event).
- Rank: score ↓, total response time ↑, earlier `submittedAt`, then `attemptId`. Top N qualify (N synced to `totalPlayers` unless a custom cutoff is set); others `waitlisted`.
- Settings in `Settings.quiz` (`/admin/quiz/settings`). Default window: opened 48 h ago, closes 30 days later; in Demo Mode an expired window auto re-opens on load unless a Super Admin deliberately closed it.
- **Arabic-first RTL** on `/quiz*` (EN toggle always reachable). Persistent **"DEMO MODE"** pill on every quiz route: timer, OTP (test code `123456`) and integrity signals run in-browser here and are server-enforced in production (see `TODO.md`).
- Idempotent `handoffQualifiedToTournament` (preview first, zero duplicate players). Applicant contacts are Super Admin only.
- 64 seeded original questions all `draft`; play falls back to drafts in Demo Mode until enough are approved.

## 8. Routes

- **Public:** `/` (pitch: final-night hero → live demo → … → sponsor tiers) · `/final` · `/groups` · `/bracket` · `/leaderboard` · `/schedule` · `/rules` · `/segments` · `/sponsors`
- **Quiz:** `/quiz` · `/quiz/register` · `/quiz/rules` · `/quiz/play` · `/quiz/result` · `/quiz/how-it-works`
- **Auth:** `/login` · **Player:** `/player` · `/player/history` · **Scorer:** `/scorer` · `/scorer/[matchId]`
- **Big screen:** `/screen/[gameId]` (folder name kept from before the Match rename; 2 panels, or 3 for the Final with Marwan centered, name only) · `/screen/leaderboard` (no Marwan)
- **Admin:** `/admin` · `players` · `managers` · `groups` · `bracket` · `matches` (`/admin/games` redirects) · `segments` · `results` (newest first, date + time, filters, CSV) · `audit` (before/after diffs, incl. automatic cascade entries) · `consistency` · `check-in` · `content` · `sponsors` · `settings` · `quiz` · `quiz/questions` · `quiz/settings` · `quiz/results`

Segments: 16 original bilingual segments in 5 categories (list in SPEC §7). Write all descriptions yourself; never copy the real show or any website.

## 9. Legal & brand safety (non-negotiable; SPEC §10)

- Marwan Serry: **name only, as text.** No photos of him or any real people.
- Never use the real show's logo, lettering, artwork or text. All graphics are original CSS/SVG; generic icons only.
- Avatars: player-uploaded photo or the original 24-avatar 3D library — never real people or celebrity likenesses.
- Skill/trivia framing only: no real-money gambling language or imagery.
- No real data about real people, no real prices: sponsor tiers say "Contact us"; placeholders look like placeholders.

## 10. Rules of work

1. **Plan first, then build**, phase by phase.
2. `DESIGN.md` is the creative foundation (palette, fonts, motifs, mood); push it further, never default unthemed shadcn or generic AI look.
3. Keep `ASSUMPTIONS.md` (decisions, dated) and `TODO.md` (production swap points) current.
4. **Commit after every phase** with a clear message.
5. **Verify in the browser** after each screen: EN (LTR) and AR (RTL), phone width; fix the biggest gaps against `DESIGN.md`.
6. **Done means:** no console errors, `npm run lint` + `npm run typecheck` + tests pass, keyboard accessible, readable contrast, works in EN and AR across the device matrix, empty and loading states handled.
7. **Scope will grow.** Do what the product owner asks; on scope change: update `AGENTS.md`/`docs/SPEC.md`, log it in `ASSUMPTIONS.md` with the date, check screens/seed/repos still work, continue. Propose better approaches briefly; the product owner decides.
8. **Creative partner:** add at least one unrequested improvement per phase (small ones built and marked "Bonus idea" in `ASSUMPTIONS.md`; big ones proposed in 2–3 lines).
9. **Delighters (DESIGN.md §11: confetti, sound, haptics, 3D, easter eggs, page transitions…) are Phase 10 only** — not until the product owner says "start Delighters". Keep hook points: `AnimatedNumber`, `ChipBadge`, `PlayerPanel`, realtime events (`score.changed`, `buzz.recorded`, `segment.changed`, `game.finished`, `final.revealed`, `quiz.*`), no-op `/lib/feedback` (`play`, `haptic`), `delighters` setting default **off**.
10. **Impeccable skill** (if installed): use it for craft quality; `DESIGN.md` wins on brand, `AGENTS.md` wins on product decisions; no "overdrive"-style commands before Phase 10.

## 11. Responsive & devices (required for every screen; SPEC §13)

- Mobile-first; breakpoints `sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536 · 3xl 1920`. Fluid type/spacing with `clamp()`, container queries, `dvh/svh` not `vh`, safe-area insets, portrait and landscape.
- Hover only under `@media (hover: hover)`; touch targets ≥ 44px (scorer ≥ 56px); inputs ≥ 16px font. **No horizontal page scroll** at any width; tables/numbers scroll inside their own container.
- Test matrix: phones 320/360/390/430 + landscape · tablets 768/820/1024 · laptops 1280/1366/1440/1536 · desktops 1920/2560 · big screen to 4K, legible at 10 m · Chrome/Safari/Firefox/Edge · each in EN and AR. Browser zoom to 200%, Windows scaling 125/150%, short 1366×768.
- Patterns: public header → drawer on phones (mirrors in RTL); admin/scorer sidebars → bottom bar/drawer on phones, rail on tablets; admin tables → card lists or sticky-first-column scroll; dialogs → bottom sheets on phones; big screen never scrolls and fits 16:9/16:10/21:9; bracket zooms/pans with current-round focus.
- Scale: virtualized tables, pagination, search, filters and jump-to for 720 players / ~1,000 matches; lazy-load heavy parts; GPU-friendly animation.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

**This graph is code-only** (see `.graphifyignore`): `.md`, `.txt` and `.svg` files are not in it. Read docs (`AGENTS.md`, `docs/SPEC.md`, `DESIGN.md`, `ASSUMPTIONS.md`, `TODO.md`, `PRODUCT.md`) directly, and only the section you need. Use the graph for code questions.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
