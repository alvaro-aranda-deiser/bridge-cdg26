# Bridge · Decision log

Append-only. One entry per decision: what, why, and what it costs. Do not rewrite history: if a decision changes, add a new entry that supersedes the old one and mark the old one `Superseded by Dxx`.
Status: **Accepted**, **Open** (needs a decision) or **Superseded**. Dates are 2026 (YYYY-MM-DD).

| # | Decision | Status |
|---|---|---|
| D01 | Hexagonal architecture, entity first | Accepted |
| D02 | Strict TypeScript backend, Custom UI with Atlaskit, no UI Kit | Accepted |
| D03 | Everything in English | Accepted |
| D04 | Forge SQL for storage | Accepted |
| D05 | Build order: manual profiles, permissions, then automation | Accepted |
| D06 | Never store the analysed text | Accepted |
| D07 | Bridge advises, it does not evaluate | Accepted |
| D08 | Authorization in the backend; how roles are derived | Accepted |
| D09 | Rovo agent identity and consultation logging | Accepted |
| D10 | My progress is built before the Teamwork Graph work | Accepted |
| D11 | Teamwork Graph cannot run as the app | Accepted |
| D12 | Bots and app accounts stay visible in People for now | Accepted |
| D13 | Mock-up is guidance, not an exact copy | Accepted |
| D14 | DISC domain rules | Accepted |
| D15 | How text is ingested for automated analysis | **Open** |
| D17 | Forge LLM with Haiku for trait analysis | Accepted |
| D18 | Automatic analysis: one resumable async job | Accepted |
| D44 | Type scale, "on hold" wording and Avoid lists without "Do not" | Accepted |
| D45 | Styles are named with nouns again; tab changes return to the table | Accepted |
| D48 | Demo profiles for JSM customers, as if analysed by the AI | Accepted |
| D47 | Customers move from the Bridge page to a page in each JSM project | Accepted |
| D46 | Bridge Coach guides first and may show an example; merged prompt | Accepted |
| D16 | Graph reads in background use impersonation of the admin who enables AI tuning | **Proposed, needs a second test** |

---

## D01 · Hexagonal architecture, entity first (2026-12-03)
`src/<entity>/{controllers,services,infrastructure}`. Services hold domain, ports and use cases and never import `@forge/*`. Infrastructure implements the ports. An entity may use another entity's services, never its controllers or infrastructure. `src/container.ts` is the only composition root. `src/shared` is the shared kernel.
**Why:** swap storage or text sources without touching business rules; testable with in-memory fakes.
**Enforced by:** dependency-cruiser in `npm run lint`. The rules are never relaxed: fix the code.
**Cost:** more files and ports than a flat Forge app.

## D02 · Strict TypeScript, Custom UI with Atlaskit (2026-12-03)
Backend in strict TypeScript, no `any`. Frontend is Custom UI (React + Vite + TypeScript) with Atlaskit wherever a component exists. UI Kit is not used for the interface. Custom components only for the DISC wheel, the confidence meter and the trend bars. Types shared by both sides live in `shared/contracts/<entity>/`.
**Why:** the design needs layouts UI Kit cannot give; Atlaskit keeps it native to Jira.
**Known gotcha:** some Atlaskit CJS default imports (for example `@atlaskit/icon/core/*`) arrive as objects in the production build (React error #130). Use inline SVG or components known to work.

## D03 · Everything in English (2026-12-03)
Code, comments, docs, commit messages and every UI text. The Confluence definition is in Spanish and is the only exception.
**Why:** the Codegeist jury and Devpost are in English.

## D04 · Forge SQL for storage (2026-12-03)
Forge SQL, behind repository ports so storage can move without touching services. One migration runner for all entities, triggered on install/upgrade through an async queue consumer.
**Why:** relational counters and aggregates (consultations, trends) are natural in SQL.
**Cost and workaround:** a minor deploy auto-updates the installation but does not fire the trigger, so new migrations do not run. Workaround: set the `scheduledTrigger` to `fiveMinute`, deploy, wait for the log `Migrations applied: [...]`, set it back to `hour`, deploy. Forge SQL also rejects a bound `LIMIT ?`: inline a validated integer.

## D05 · Build order: manual, permissions, automation (2026-12-03)
1. Manual profiles first (with example presets). 2. Permissions next. 3. Automated analysis with the Teamwork Graph last.
**Why:** the manual path gives a complete, demoable product early; the automated path depends on unverified things (Graph access, background identity, LLM).
**Risk:** the Graph bonus rides on the last phase. Mitigation: Spike 0 early, and a reduced floor for the analysis (see PLAN F4).

## D06 · Never store the analysed text (2026-12-01)
Store traits, reasons and counters only. Consultations record the receiver, main colour, suggestion types and a timestamp, never message text.
**Why:** privacy is part of the pitch.
**Applies to:** the Rovo `log-consultation` action, the analysis pipeline (`processed_text` keeps only a source id and date) and any logging.

## D07 · Bridge advises, it does not evaluate (2026-12-01)
No rankings, no scores of people, no comparisons between people. Progress measures how much help the coach needed, never who someone is. My progress is visible only to its owner.
**Open point:** confirm that "evaluate" in the definition means nothing beyond profiling (PLAN §3 note). It would change the product.

## D08 · Authorization in the backend (2026-12-03)
Every resolver goes through a guard; hiding a tab is only a hint. Roles: **Bridge admin = Jira site admin** (`mypermissions?permissions=ADMINISTER`); **JSM agent = the caller can list the desk's customers** (there is no documented agent call). Customers and Settings are role-gated; People and My progress are for every authenticated user, with My progress scoped to the caller.
**Verified:** unit tests for denial on every resolver. **Not verified live** with non-admin and non-agent accounts.

## D09 · Rovo agent identity and consultation logging (2026-12-04)
The invoking user is `context.principal.accountId`. The agent calls `log-consultation` once per reviewed draft; Rovo asks the user to confirm it, and it sends only receiver id, colour and suggestion types. Select the agent from the agent picker: mentioning it with `@` in the generic Rovo chat answered with generic Rovo, which ignored the agent.
**Verified live:** the agent logs a consultation and My progress shows it.

## D10 · My progress before the Teamwork Graph (2026-12-04)
The user chose to build My progress first, then run the Graph spike.
**Why:** it was quicker and the spike was not blocked by it. It had been marked as the first thing to cut if time ran out; it is done.

## D11 · The Teamwork Graph cannot run as the app (2026-12-04)
`asApp()` has no `requestTeamworkGraph`; only `asUser()` does, so the Graph cannot be read from a scheduled job. Details and evidence in `docs/spikes/twg.md`. Scopes added to the manifest: `read:graph:issue:jira`, `read:graph:issue-comment:jira`, `read:graph:user:atlassian` (this made the release a major version, v5.0.0). New scopes were accepted on our dev site without an organization admin; unknown for the jury's site.
**Consequence:** any Graph read needs a person behind it (opening Bridge, a Refresh button, an agent action). See D15.

## D12 · Bots and app accounts stay in People (2026-12-04)
No filtering for now. The user list from Jira cannot reliably tell bots and app accounts from people. The plan is a Settings option for admins to hide accounts, if needed.

## D13 · Mock-up is guidance (2026-12-03)
The Claude artifact mock-up (People, Person, Progress, Settings) is followed closely for the jury, but is not an exact copy. `layout: blank` on the global page removes Jira's own title and frame so the Bridge header is the only one.

## D14 · DISC domain rules (2026-12-03) — scoring superseded by D27
Four colours D/I/S/C; 12 traits scored 0–10. Colour score = round(average of its traits × 10). Predominant = the highest colour plus any within 10 points. States: NO_DATA → LEARNING (manual, or at least 10 texts; 3 since D22) → STABLE (at least 40 texts; 10 since D22). Confidence: STABLE = High, LEARNING = Medium, NO_DATA with texts > 0 = Low, otherwise No data.
**Why:** simple, explainable, and consistent between the UI and the agent.

## D15 · How text is ingested for automated analysis — OPEN
Options, from the spike (see `docs/spikes/twg.md`):
- **A. Events plus REST as the app.** Jira and Confluence comment-created triggers feed text continuously with no user action; a scheduled job is the safety net and does the initial backfill. Not yet tested: event payload and scopes (likely `read:comment:jira`).
- **B. Teamwork Graph with a person behind it.** One admin "Refresh" walking project and team work items with the admin's permissions, plus per-user refresh on opening Bridge or from the agent. Adds Slack, Teams and Loom if connected, and is what the Teamwork Graph bonus needs. Not yet tested: whether the space-level queries return comments from several authors.
- **Recommended hybrid:** A as the automatic base, B as enrichment.
**Inputs still needed:** who is organization admin on the demo and jury sites; the demo seed with real comments; the LLM spike (Forge LLM availability and cost).

## D16 · Graph in background by impersonating the enabling admin — PROPOSED (2026-12-05)
Idea from the user: when an admin turns AI tuning on in Settings, store their accountId and have background jobs call the Graph as that user. Tested: from a scheduled job, `asUser(accountId)` returned HTTP 200 from the Graph once `allowImpersonation: true` was declared on the Graph scopes (see the addendum in `docs/spikes/twg.md`). This refines D11: the Graph still cannot run as the app, but it can run on behalf of a stored user.
**If it holds:** the Graph becomes automatic, so D15 can use it as the main source instead of only an admin Refresh. Results are limited to what that admin can see, so Settings must say "analysis runs with the permissions of X", and must handle that admin losing the role or leaving.
**Before accepting:** test it with a user other than the installer (consent?), check it after the token or role changes, and accept that the property is marked "not yet supported" in the schema and the Graph is Preview. Keep the REST-and-events path (D15 option A) as a fallback.
**Privacy:** the stored accountId is an identifier only; never store the text analysed (D06).

## D17 · Forge LLM with Haiku for trait analysis (2026-12-05)
The trait analyzer uses Forge LLM (`@forge/llm`, `llm` module) with `claude-haiku-5-5`, as the user asked for a low-cost model for tests. Tested from a scheduled job: 2.7 s, valid JSON, about $0.0008 per scoring call. Evidence and open points in `docs/spikes/llm.md`.
**Costs:** the `llm` module made the release a major version (v6.0.0) that an admin must approve on each install, and usage is billed to the developer.
**Fallback:** keep a heuristic analyzer for tests and for when the LLM is unavailable.
**Unknown:** real accuracy on real texts, and data residency and retention of prompts, which matter for the privacy pitch.

## D18 · Automatic analysis as one resumable async job (2026-12-05)
A daily `scheduledTrigger` (hourly at first, changed on 2026-12-05 at the user's request; "Run now" covers manual needs) only enqueues an event; the queue consumer (`timeoutSeconds: 900`) does the work: list people, read their texts from each source, ask the analyzer, fold the result into the profile (`ProfileService.applyAiObservation`). Settings has a "Run now" button for admins that enqueues the same event.
**One function now, ready to be split later:** the job keeps a time budget of 12 minutes, saves a cursor per person and source, and re-enqueues itself when the budget runs out. A lock row with an expiry stops two runs overlapping. Processed text ids (never the text) make it idempotent. The unit of work is already "one person from one source", so later sharding is only a matter of enqueuing one event per person or block.
**Reads as the admin who switched AI tuning on** (D16); the admin who first presses "Run now" becomes that identity if none is recorded. STABLE profiles are skipped, and the AI blends with manual profiles instead of overwriting them (a manual profile weighs as much as 10 texts).
**Source for now:** Jira comments through the Teamwork Graph, walking the work items a person reported or is assigned to (extended by D19 with viewed items; sources and weights by D21).
**Not done:** the heuristic fallback analyzer, Confluence and JSM sources, and `StaticSourceAvailabilityAdapter` still reports every source as not connected.

## D19 · Reach comments on other people's work items with the Graph's VIEWED role (2026-12-05)
First live run with real comments read 1 of 3: the other two were on a work item the author neither reported nor was assigned to. The user wants everything based on the Teamwork Graph, so no REST or event fallback. The Graph has no curated query for "comments written by a person" (the relationship "user created Jira work item comment" exists but only through a persisted Cypher query, which apparently can only be registered from a logged-in browser session).
**Decision:** the Jira comments source also walks `atlassianUserWorkItems(roles: [VIEWED], since: "P30D")` after reported and assigned, and keeps filtering comments by author. Tested live: `UPDATED` returned nothing for a commenter, `VIEWED` returned both items they commented on.
**Limits:** viewed items are Activity data that lasts about 30 days, so the first run cannot backfill old comments on other people's items; the daily runs catch new ones (a daily run still sees anything viewed in the last 30 days). An item can appear in several phases, and processed ids stop double analysis. Bridge still keeps only traits, reasons, counters and ids.
**Revisit if:** persisted Cypher queries become registrable from the app, which would give an exact "comments created by this user" query.

## D20 · Read each person as themselves, with the admin as fallback (2026-12-06)
Idea from the user: run `asUser(accountId)` with each person's own id instead of one stored admin. Tested live on the dev site: Forge issues the token, but the Graph answered "User is not permitted to query this organization" for 16 of 23 people (many are sample-data accounts; real licensed members not yet tested; customers will not qualify).
**Decision:** try the person's own identity first; if the Graph refuses it, read as the admin who enabled AI tuning (D16), remembered for the rest of the run. The source maps the refusal to `IdentityRefusedError`; transient messages ("temporarily unavailable") are not refusals. When neither identity can read, it counts as a failure.
**Consequences:** the admin identity is still recorded and needed (the run does nothing without one). Texts read as the admin are limited to what that admin sees, so customers' comments on items the admin cannot see are missed. D16 stays proposed until a second real account is tested.

## D21 · Three connectable sources, with weights (2026-12-06)
Settings lists three sources: **Jira comments** (default on), **Jira Service Management comments** and **Confluence pages**. The admin connects each with a switch (`setSourceEnabled`, admin only, enforced in the backend); a source that is not connected is skipped by every run. The static availability port is gone: "connected" now means "an admin allowed it". Slack, Teams, Loom and Confluence comments were removed from the list until they are needed.
**Jira vs JSM:** the Graph does not say what project a work item is in or what type it is. The project key in the work item key (`MKT-12` → `MKT`) is matched against the service desks JSM reports as the app (`/rest/servicedeskapi/servicedesk`). Same Graph walk, filtered by kind, so it runs twice. Only classification uses REST; every text still comes from the Graph.
**Confluence pages:** `atlassianUserContent(roles: [CREATED])`, body from `atlasDocFormat` or `storage` (code macros dropped). Needs `read:graph:page:confluence` (impersonation allowed, so a major version).
**Weights (to tune):** a comment counts 1; a page counts 0.5 when the creator is its only editor (from `confluencePageContributors`) and 0.25 when others edited it too or the editors cannot be read. The weight is the text count that blends into the profile and moves it towards STABLE (10 and 40 are in comment units). Counts are fractional: `profile.texts_weight` and `analysis_run.texts_weight` are DECIMAL; the old integer columns stay (floored) because SQL columns cannot be changed in place safely.
**Verified live (2026-12-06, dev site):** the app can list service desks (11 found); pages come back with a readable body; a run with the three sources read 66 weighted texts for 23 people with 0 failures, in about 7 minutes. `confluencePageContributors` fails with a "non null" error on pages with several editors (a contributor the Graph cannot resolve); that is read as "editors unknown" and weighs 0.25, which is the right answer for such pages anyway. The Forge LLM refused a few page texts ("High-risk Decisions") and they are skipped. Installing the new Confluence scope created a second, separate installation in Confluence with its own empty database: its scheduled runs end as `no-identity`.
**Watch:** a prolific page author reaches STABLE (40) in a single run (one sample person went from 0 to 42.25). Consider a cap per run or per source if that proves too fast.

## D22 · Lower confidence thresholds for demos (2026-12-06)
LEARNING (Medium confidence) now starts at 3 texts and STABLE (High, the AI stops changing the profile) at 10, down from 10 and 40, because the old numbers took too long to show anything in a demo. Low is anything above 0 and under 3; a manual adjustment still gives Medium on its own and never High. Texts are weighted (D21), so a page counts for 0.5 or 0.25 of a comment towards these thresholds.
**Side effect:** a manual profile weighs as many texts as the learning threshold, so it now weighs 3 texts (was 10) and the AI moves it faster.
**Revisit** with real data before production: these numbers are for demos, and 10 texts is a thin basis for "stable".

## D23 · Show what a profile is based on, not its change history (2026-12-07)
The History list on each profile (trait, from → to, manual or automatic) said little and filled with noise under the daily analysis. The user wants the screen to answer "why does this person have this profile?".
**Decision:** the history is still **stored** (`profile_change`, unchanged) but no resolver sends it and no screen shows it; `ProfileDetailDto.history` is gone. In its place each profile shows **What this profile is based on**: a "Set manually" mark when someone set or adjusted it by hand, and one bar split by source (Jira comments, Service Management comments, Confluence pages) with the count and share of each.
**Data:** new table `profile_source_text(subject_id, source_id, texts, weight)`, filled in the same step that blends a batch into the profile (`applyAiObservation` now takes the source and the number of texts). Counters only, never text. No backfill: texts read before this change could not be split by source, so development data was wiped and re-read (2026-12-07).
**Unweighted on screen:** every analysed text shows as 1 (`textsAnalysed`, in the people table, the profile header and the Settings run summary). The weights (D21) only drive the confidence and are still exposed (`textsRead`, `weight`) for a later legend on the chart. `analysis_run.texts_read` now holds the whole-text count of a run (it held the floored weight before); `texts_weight` keeps the weighted total.

## D24 · A user and a customer with the same account do not share a profile (2026-12-07)
`profile` is keyed by `subject_id` alone, so an account that is both a Jira user and a JSM customer (common on the dev site, where staff are customers of the desks) had one profile shown on both People and Customers, and manual edits or AI readings on one leaked into the other.
**Decision:** `SqlProfileRepository` is built per kind. Customer rows (profile, history and source counts) are stored under `subject_id = 'customer:<accountId>'`; users keep the bare account id, so no migration and no change to existing user data. The key is mapped back to the plain account id on read (`storageKey` / `subjectIdOf`, pure and tested), so services and the UI are unchanged.
**Consequences:** a customer profile starts empty even when the same person has a user profile. Rows written before this change by the customer screen kept the bare id and now belong to the user side (development data only). The automatic analysis still reads only people from the Jira user directory, so customer profiles are manual for now; analysing customers is a separate piece of work.

## D25 · A profile set by hand and the texts: blend, show both, allow removing the adjustment (2026-12-07) — superseded by D26
When a profile has a manual adjustment and analysed texts, neither wins outright and the last writer does not win either: **a hand-set profile weighs as a prior** (D22: 3 texts) and the texts blend into it, so evidence accumulates until the profile is STABLE. A manual edit made after the analysis keeps the texts and their per-source counters and weighs as the profile's texts plus that prior (tested).
**Shown together:** the "What this profile is based on" card lists "Set manually" and the texts by source. A new `analysisSuggests` field names the colours the texts alone point to when they disagree with a hand-set profile (at least 3 texts); the card shows an information note and Bridge never overrides the adjustment. To compute it the profile keeps `ai_traits` (v015): a running estimate from the texts only, weighted by texts read, never by the manual prior. Traits are not text, so this respects "never store the analysed text".
**Remove manual adjustment:** `removeManualAdjustment` (resolvers `removeManualAdjustment` / `removeCustomerManualAdjustment`, same guards as adjusting) deletes the profile row and its source counters, records each non-zero trait going to 0 in the history (author, reason "Manual adjustment removed") and asks the analysis to forget the person, so the next run reads their texts from the start. Refused when the profile was not set by hand. The traits cannot be un-blended, so a rebuild from the texts is the only honest result.
**Analysis bookkeeping:** `processed_text` now records `subject_id` (v016) so one person's processed texts can be deleted, together with their cursors (`AnalysisStateRepository.forgetSubject`, reached through the profile port `AnalysisResetPort`; customers have none). Rows written before v016 are unattributed and stay processed, so for people analysed before this change only newer texts are read again.
**Order and failure:** the analysis is reset first because that is safe to repeat; if deleting the profile then fails, the user retries. A run between the two steps could count a text twice, which is rare and low impact.

## D26 · Each profile is automatic or manual, never a blend (2026-12-07)
Supersedes D25. Blending a hand-set profile with analysed texts was hard to explain ("Set manually · 16 texts analysed": which one rules?), so the person chooses.
**Decision:** every profile has a **mode**. `AUTOMATIC` (the default for everybody): the analysis builds and refines it from the texts, as before. `MANUAL`: someone set it by hand and the analysis **skips the person entirely** (no reading, no LLM call). Customers are never analysed, so their profiles are manual (`automaticAvailable: false`, switching them to automatic is refused).
**Editing means going manual, explicitly.** `setTrait` is refused in automatic mode (validated in the service, not only the UI). The UI has one button per mode: "Switch to manual mode" (a dialog says the analysis stops for that person and what is kept) and, in manual mode, "Adjust traits" and "Switch to automatic mode". The example profiles (per-colour presets, `applyPreset`, `presetTraits`) are gone; the screen has no way to fill a profile besides the sliders.
**Going manual keeps the analysis, unused.** The current traits stay as the starting point for the edits and, if texts were read, are copied to `ai_traits` (now `Profile.automaticTraits`, only present while manual) next to the untouched counters (`texts_read`, `texts_weight`, `profile_source_text`). While manual the profile's state is derived from its traits alone (some trait set: LEARNING, else NO_DATA) and the UI shows a "Manual" lozenge instead of the confidence meter; the kept texts show faded as "kept aside".
**Going back restores it.** `setMode(AUTOMATIC)` replaces the hand-set traits by `automaticTraits` (each change recorded in the history with the user and the reason "Switched to automatic mode") and the profile continues from there. Nothing is forgotten: `processed_text` and the cursors are untouched, so texts already analysed are **never analysed twice**; texts written while manual are read at the next run because the cursor's `since` is older and only unprocessed ids pass. If nothing was kept aside (profiles that went manual under D25, which blended the texts into the traits and cannot be undone) the profile is emptied and the analysis forgets the person (`AnalysisResetPort`, using `processed_text.subject_id` from v016), so their texts are read again; rows before v016 are unattributed and stay processed.
**Race:** if a profile turns manual while a run is analysing it, `applyAiObservation` returns `applied: false` and the batch is **not** marked as processed, so those texts are read later if the profile goes back to automatic.
**Data:** no migration. The `manually_adjusted` column keeps its name and now stores the mode (1 = MANUAL, 0 = AUTOMATIC); `ai_traits` holds the automatic traits kept aside. Removed with this decision: `MANUAL_PRIOR_WEIGHT`, `analysisSuggests`, `removeManualAdjustment`, `applyPreset` and their resolvers (`setMode` / `setCustomerMode` replace them).
**Re-claiming legacy texts (added the same day):** switching Ada Isadora (a D25-era manual profile) to automatic emptied her, and her 16 Confluence pages stayed marked as processed with no owner, so they were never read again. Now a person with **nothing counted when the run starts** (`textsRead = 0`) has their own texts that are processed-without-owner treated as not analysed (`filterUnprocessed(..., reclaimFor)`), and `markProcessed` gives owners to rows that had none. It is safe because nothing could have been counted for them from those rows; people who already have counted texts keep their legacy rows as processed, so nothing is counted twice.

## D27 · Everybody shares the same 200 points (2026-12-07)
Supersedes the scoring of D14. Bridge measures behaviour, not capability, so nobody may score higher than anybody else, and a profile that is not clearly defined sits in the middle. Texts can only show relative emphasis, never absolute intensity.
**Model:** twelve traits, three per colour, each a whole number from **1 to 33**, always adding up to **200** (about half of the 396 the traits could hold). A colour's score is the **sum of its three traits** (3 to 99). The middle profile is 17, 17 and 16 points per colour, so 50 per colour. Nobody can be high in all four colours; three can be above the middle only if the fourth is clearly low; one colour can stand far out while the others sit near the middle. Traits are autonomous: no threshold ties the three traits of a colour together, and a person can have one very strong Dominance trait and two weak ones. Constants live in `shared/contracts/profile/points.ts` (backend and UI share them).
**Predominant** was first unchanged (see D28 for the change).
**AI:** the model still answers 0–10 per trait ("how strongly do these texts show it"), now read as relative emphasis. `pointsFromObservation` turns it into points (each AI step is 3.3 points, then every trait is shifted by the same amount, never leaving 1–33, until the total is 200, then rounded to whole points by largest remainder). A batch with no signal (all 0 or all 10) becomes the middle profile. The result is blended with the profile by weighted average in points (`blendPoints`), again rounded so the total stays 200. Pure code (`disc.ts`, `blend.ts`), tested.
**Manual editing:** the sliders are per trait (12) and do **not** rebalance each other. The editor shows "N points left to assign" or "N points over" and **Save stays disabled until the total is exactly 200**; an empty profile starts at the middle. The backend enforces it: `setTraits` (replaces `setTrait`; resolvers `setTraits` / `setCustomerTraits`) takes all twelve traits, rejects any out of 1–33 or a wrong total with a message saying how many points are left or over, and saves nothing partly. Each changed trait is still recorded in the history.
**Data:** no migration of values. Development data on the old 0–10 scale was wiped (profiles, source counters, history, processed texts and cursors) and the analysis re-run (a one-off migration, removed from the code afterwards); settings and coaching records were kept.

## D28 · 2026-12-07 · Predominant is the highest colour; above average is marked apart

**Context.** With 200 shared points the "within 10 points" margin listed all four colours for a balanced profile, and hid how close two colours were.

**Decision (revised in D30).** Predominant = the highest colour, however small its lead (several only on an exact tie). A profile with every colour at the average (50) has no predominant style. Colours over the average that are not predominant are shown as *above average*. The coaching agent says "balanced" for such a profile instead of asking for a profile, and mentions above-average colours as a softener. `PREDOMINANT_MARGIN` was removed.

## D29 · 2026-12-07 · Customers lists only portal customers

**Context.** The JSM customer listing of a desk also returns staff who were added to it as customers, so the same people appeared in People and in Customers.

**Decision.** `JsmCustomerDirectoryAdapter` keeps only accounts whose Jira account type is `customer` (checked in batches with `/rest/api/3/user/bulk`). Staff with an Atlassian account stay in People only. Still limited to the desks where the caller is an agent.

## D30 · 2026-12-07 · Predominant keeps the 10-point margin, only over the average; above average only in the profile

**Decision.** Predominant = the highest colour plus any other colour that is over the average (50) and less than 10 points below the highest, so a person can have several. No colour over the average means no predominant (balanced profile). `PREDOMINANT_MARGIN` is back. The tables (People, Customers) list every predominant colour and nothing else; *above average* (over 50 but not predominant) is shown only in the profile, so the Predominant column does not get confusing.

## D31 · 2026-12-07 · Wording: communicate, not write/read

**Decision.** The product language moves from "write to people the way they read" to **"communicate with people the way they expect"**: tagline, screen intros, "How to communicate with X", the DISC guide, the README, the Rovo agent (description, starters, prompt, action descriptions) and error messages. What stays: texts about the analysis (it reads written text from the Teamwork Graph) and the coaching advice itself, which still reviews written drafts ("message", "draft"). The internal name `WRITING_TIP` became `COMMUNICATION_TIP`.

## D32 · 2026-12-07 · Bridge access by Jira group: admins and users

**Context.** Until now anyone signed in could use Bridge and edit any profile; only Settings was limited (to Jira site admins).

**Decision.** Three roles, decided in the backend (`AccessService`): **admin** (opens Bridge, edits any profile, changes Settings and Access), **user** (opens Bridge, sees everyone, changes only their own profile, reads but never changes Settings) and **none** (cannot use Bridge; the UI shows an empty state and the backend refuses every call, including the Rovo actions, which answer the agent with an error instead of failing). Which Jira groups are admins and which are users is set on a new **Access** screen for admins and stored in the single-row `access_policy` table (groups kept by id, with the name they had when chosen). Rules:
- **Jira site admins are always Bridge admins**, so a site cannot lock itself out.
- **Nothing configured means nobody but site admins gets in** (fail closed). The Access screen says so.
- A member of both an admin and a user group is an admin.
- A failing group lookup grants nothing through groups (a site admin keeps their role).
- Users edit their **own** profile (manual traits, automatic/manual mode), never other people's: guard `requireSelfOrBridgeAdmin`, applied after the payload names the target. The UI hides the edit buttons when the caller cannot edit.
- Customers still needs a JSM agent, now on top of being a Bridge user.
- Group names shown on the screen are not refreshed when a group is renamed in Jira; the id is what grants access.

New entity `access` (policy, group search, caller groups); `user/AccessService` combines site admin, groups and desks. No new scope: `read:jira-user` already covers `groups/picker` and `user/groups` **[VERIFY live]**.

## D33 · 2026-12-07 · Access is a Jira admin page, only for Jira administrators

**Context.** In D32 any Bridge admin could open the Access tab, so one delegated through a group could add groups as admins (privilege escalation).

**Decision.** The Access screen moves out of the app to a `jira:adminPage` module (Jira settings > Apps > Bridge access), which Jira shows only to Jira administrators. The same Custom UI bundle serves it: `main.tsx` picks the screen from `view.getContext().extension.type`. In the backend, `getAccessPolicy`, `setAccessPolicy` and `searchGroups` now need `requireSiteAdmin` (the "Administer Jira" permission, `Access.isSiteAdmin`), not just a Bridge admin role. Jira administrators are always Bridge admins, shown as a fixed line on the page instead of a stored group (the permission is more robust than the name of `jira-administrators`). Bridge admins through a group still edit any profile and use Settings, which stays in the app.

## D34 · 2026-12-07 · Plug and play: the access policy starts with default Jira groups

**Context.** D32 failed closed: with no groups configured only Jira administrators could use Bridge, so a fresh install needed setup before anyone else could try it.

**Decision.** The first time the policy is read and none was ever saved, Bridge seeds it with the Jira administrators group (`jira-admins*`, `jira-administrators` or `administrators`) as Bridge admins and the group of all Jira users (`jira-users*`) as Bridge users, found with the group picker as the app (`pickDefaultGroups`, pure and tested). They are saved, shown on the Access page as ordinary groups an admin can change or remove, and never seeded again once an admin saved a policy, even an empty one. If no group looks like the defaults, or the lookup fails, nothing is stored and Bridge falls back to the D32 rule (only Jira administrators) until the next read. The fixed "Jira administrators are always admins" rule of D33 stays. Consequence: every member of the all-users group can see everyone's DISC profile by default; narrow it on the Access page.

## D35 · 2026-12-07 · Jira administrators are no longer always Bridge admins

**Decision.** The fixed rule of D32/D33 ("Jira administrators are always Bridge admins") is gone, in the text of the Access page and in the backend: the Bridge role (`ADMIN`, `USER`, `NONE`) comes only from the Jira groups in the policy. A Jira administrator who is in no listed group cannot open Bridge, but still reaches the Access page (it is a Jira admin page guarded by `requireSiteAdmin`), so the policy can always be fixed and nobody can lock the site out. In practice the default admin group (D34) holds the Jira administrators, so out of the box nothing changes for them. A failing group lookup now grants no role to anyone, site admins included.

## D36 · 2026-12-08 · Access is looked up per capability; default groups are those of this site

**Context.** A review found that every resolver (even listing People) called `getAccess`, which looked up the role (two Jira calls and a query), site admin and the JSM desks, one call per desk, whether the guard needed them or not. It also found that the default groups were the first match of a search that can list the groups of other sites (`jira-admins-other-site`).

**Decision.** `AccessProvider` now offers `getRole`, `isSiteAdmin` and `getAgentServiceDeskIds` besides `getAccess` (kept for the `getAccess` resolver, which needs all three). Each guard asks only for what it checks, and each lookup still fails closed on its own. `pickDefaultGroups` takes the site name (from `/rest/api/3/serverInfo`, the first part of `baseUrl`): only groups ending in `-<site>` or with the older names with no site name count, and the site's own wins. If the site name cannot be read, the first match is taken so Bridge still works out of the box. Not changed: `JsmCustomerDirectoryAdapter.getPerson` still lists every customer of the agent's desks to find one.

## D37 · 2026-12-08 · Settings: one "AI analysis" section that owns its runs and sources

**Context.** Settings showed three cards (AI tuning, Automatic analysis, Sources the AI reads), although "Run now" and the sources only matter while the switch is on, and the long paragraphs hid the privacy rules.

**Decision.** "AI tuning" is renamed "AI analysis" in the UI, messages, README and docs (internal names such as `aiTuningEnabled` stay, so the contract and storage do not change). Settings is a single card headed by the switch. Off: one sentence plus three assurances (written text only, texts never stored, you choose the sources) and nothing else. On: the same card adds the last run with "Run now" and the list of sources. The rules (what is read, how it reads, confidence levels, weights, what happens when it is turned off) go in a collapsed "How it works". Turning it off keeps the last calculated automatic profiles; nothing is deleted.

## D38 · 2026-12-09 · Bridge Coach speaks the same language as the profile page

**Context.** After D32-D37 the agent knew nothing about manual profiles, the Do/Avoid guidance or the access rules: it ignored `BALANCED` results and the `error` returned when the caller has no Bridge access.

**Decision.** `get-communication-advice` now also returns the profile guidance of the colours it advises on (`guidanceFor`, the same source as the profile page, `**` marks key words) and whether the receiver's profile is MANUAL or AUTOMATIC. The prompt asks for Do / Avoid lists, says what to do on `BALANCED` and on an access `error`, mentions a manual or still-learning profile only when it matters, and allows an adapted rewrite when the user asks. The conversation starters include an adapted rewrite for two styles. Authorization is unchanged (D32): the action requires a Bridge user.

## D39 · 2026-12-09 · Styles are named with adjectives; the score cards keep the noun — superseded by D45

**Context.** The UI called a style "Dominance", "Influence", "Steadiness" or "Conscientiousness". Those are dimensions, not descriptions of a person: "Alana is Conscientiousness" reads badly, the last name is the longest label, and the Rovo agent already spoke of "someone Dominant".

**Decision.** `COLOR_META` has two names. `name` is the adjective that describes a person (Dominant, Influential, Steady, Conscientious) and is used on style pills, the People filter and table, the DISC guide and the progress page. `dimension` is the noun for what is measured (Dominance, Influence, Steadiness, Conscientiousness) and stays on the four score cards and in the trait editor. "Conscientious" is preferred over "Compliant": it matches the C of the model and does not read as a judgement ("Bridge advises, it does not evaluate"). Letters, contracts and storage do not change; the colour parser already accepted both forms. The four score cards also follow the wheel (C, D / S, I).

## D40 · 2026-12-09 · No `@atlaskit/css-reset`; the table's pagination is styled in our own CSS

**Context.** The pagination under the People table (Atlaskit `DynamicTable`) rendered as bare browser buttons. Adding `@atlaskit/css-reset` was tried first and changed nothing: the cause is Forge's Content Security Policy (`style-src` has no `'unsafe-inline'`), which blocks the runtime CSS-in-JS (Emotion) that `@atlaskit/pagination` uses. Components built with compiled CSS (buttons, lozenges, tabs, toggles) are extracted into the bundle and are not affected.

**Decision.** Do not add the reset (it was not the cause and touches every page). `styles.css` restyles the page buttons (`Page N`, `Previous Page`, `Next Page`) with design tokens. When adding an Atlaskit component, check in the Forge-served page that its styles load; a `Refused to apply inline style` console message means it relies on Emotion and needs the same treatment.

## D41 · 2026-12-09 · The Confidence column explains itself

**Context.** People and Customers show Low / Medium / High with no hint of what they mean or how Confluence pages weigh against comments, so a reader had to trust the label.

**Decision.** The Confidence header carries an info icon that opens a modal ("How confidence is calculated"): the three levels with their thresholds in points (under 3, 3 to 9, 10 or more), the points each source adds (comment 1, page edited only by its author ½, page others edited ¼) and a note that manual profiles are not measured. A modal rather than a popup because it is the pattern already used by the DISC guide and it avoids Atlaskit popups that rely on runtime CSS-in-JS (see D40). The icon stops the click so it does not also sort the column. The numbers duplicate the domain constants (`MIN_TEXTS_TO_TUNE`, `MIN_TEXTS_TO_STABILISE`, the page weights): change both together.

## D42 · 2026-12-10 · Loom video transcripts are a text source

**Context.** The Teamwork Graph exposes `LoomVideo.transcript.phrases` (text, timestamp, speaker name) through `atlassianUserCreatedLoomVideos`. Spoken language is unrehearsed, so it is a rich signal of how someone communicates. The Graph gives no audio or video (only the transcript, the player URL and thumbnails), so tone and gestures cannot be analysed.

**Decision.** New source `loom-transcripts` (`GraphLoomTranscriptsSource`), off until an admin connects it in Settings. One video is one text and weighs as much as a comment (`WEIGHT_LOOM_TRANSCRIPT = WEIGHT_COMMENT`, to be tuned with real data). Scope `read:graph:video:loom` with `allowImpersonation: true` (a major version, 8.0.0). Only videos the person recorded are read, archived ones are skipped, and the owner is checked. The Graph names speakers by display name, not account, and leaves `speakerName` empty on a normal video, so: a video with no named speaker or one is the owner's words; a video with **several** named speakers is dropped whole, so nobody's profile is built from someone else's words. Splitting a meeting by person is left for when there is a way to match a speaker to an account.

**Verified live (2026-12-10).** The source read the admin's 56 s video from Forge as that person (615 characters, weight 1). The admin's own profile is manual, so the full analysis was not run on it (switching to automatic would replace the hand-set traits). Audio and video are never read: the README and Settings say so.

**Also.** The Confidence guide lists the Loom weight (1 point). `LoomMeeting` (recordings of meetings) is not read yet.

## D43 · 2026-12-10 · A forced-choice test to set a manual profile

**Decision.** A manual profile can be filled in by answering a 12-question test instead of (or before) moving the sliders. Each question has four statements, one per colour; the person picks the one that describes them most and the one that describes them least (classic forced-choice DISC, which fits the fixed budget of 200 points). Every trait is asked about in four questions with a different statement each time, and colours rotate position so the answer is not tied to where it sits.

**How it works.** `getAssessment` serves the questions without the trait each statement measures; `scoreAssessment` validates and scores the answers (+1 most, -1 least per trait, scaled and fitted to the total) and returns traits. Nothing is saved there: the editor shows the result on the sliders, the person adjusts it and saves through the existing `setTraits`, so authorization (self or admin) and history are unchanged. The answers are never stored, only the resulting traits. Statements are worded without a subject, so the same test serves someone describing themself and an editor describing a colleague or a customer (customers get their own resolver names).

**Not done, on purpose.** An AI-led conversation that adapts its questions was considered; see the evaluation below. The question bank is fixed for now and easy to replace.


## D44 · 2026-12-12 · Type scale, "on hold" wording, Avoid lists as actions

**Context.** Feedback from the team (page "Cambios") asked for a readable minimum size and a consistent look between the profile page and My progress. The order of the DISC scheme (wheel, score cards, quadrants of the guide) was explicitly left as it is.

**Decision.** Page title 24 px; card or section title 16 px semibold; normal text 14 px; 12 px is the floor and only for labels, table headers and metadata, never for a sentence. Modals are kept at 14 px. All cards (profile, My progress) share padding (24 px), spacing (24 px) and heading style. Texts set aside while a profile is manual are "on hold" (was "kept aside"). The Avoid lists of the guidance (profile page and Rovo agent) are worded as actions ("Burying the request...") because the heading already says Avoid. The profile page shows style names as nouns in the style label ("Dominance"); the rest of the app keeps adjectives until the pending decision on names. Product icons for the sources are inline SVGs; the Service Management one is a stand-in until the official mark is added.

## D45 · 2026-12-12 · Styles are named with nouns again; People starts from its table

**Decision.** Supersedes D39. Every style is called Dominance, Influence, Steadiness or Conscientiousness (style pills, filters, table, guide, progress, README, agent starters); the adjectives only appear inside descriptive phrases ("Analytical, precise and systematic"). The `dimension` field is gone: `COLOR_META.name` is the noun. Also in this round: the "Only people with a profile" toggle is removed (the style filters take its place on the right); changing tab always shows the table of People or Customers, never the last profile opened; the wheel's dotted ring has a legend ("the average"); "Save profile" is always active (it checks the total on click and says how many points are missing or over); and on your own profile the card reads "How others should communicate with you" with the summary in the second person. The table was already sorted A to Z by default.

## D46 · 2026-12-12 · Bridge Coach guides first and may show an example of the message

**Context.** The team's definition lists "rewriting messages in place of the user" as out of scope, and D38 had let the agent write an adapted rewrite when asked. The team also wrote its own prompt for the agent (page "Bridge: Enhancing Workplace Communication...").

**Decision.** Partly supersedes D38. The prompt (`resource/agent/prompts/bridge-coach.txt`) merges both: same answer order (receiver in plain language with how much evidence there is, where the styles clash, at most three points that do not fit with one tip each, Do and Avoid when there is no draft, a warm 🎉 when no changes are needed), evidence rules, several receivers, and the rule "guide, never rewrite": the agent never writes the message, not in full and not for a given style, even if asked; one short example phrase at most. Styles are named with nouns. For NO_PROFILE the agent says briefly it cannot know the style yet and gives no generic advice and no follow-up questions (the team's wording). To say "N messages" the advice now includes `textsAnalysed` of the receiver (a counter, never text). The agent description and conversation starters follow the team's page, without "How is my communication improving?" and without related Teamwork Graph data, because those actions (`get-my-progress`, `find-related-work`) do not exist yet; the prompt does not mention them so the agent never promises what it cannot do.

**Amendment, same day.** The team asked that the agent can give an example text: the agent exists so people learn to adapt messages, and an example also teaches. The rule "never rewrite" became "guide first": it always explains what to change and why, and then may show a short example (a few lines, labelled as an example, same facts and ask, with the two or three changes that make it work), when asked, when asked to rewrite, or after reviewing a draft. It never invents facts and never presents the example as the final message. The agent description says so ("with an example when it helps"). This keeps the definition's "Bridge never writes for you" in spirit (the user decides and sends) but not to the letter ("Reescribir mensajes en lugar del usuario" was listed as out of scope), so the definition should be updated.

## D47 · 2026-12-12 · Customers live in a page of each JSM project

**Context.** The definition had a Customers tab in the Bridge global page, listing the customers of every desk where the agent works. The team's change list asks to take Bridge out of the main screen for customers and show, in each JSM project, only the customers of that project.

**Decision.** Supersedes the Customers tab of the definition. The Customers tab is removed from the Bridge page. A new `jira:projectPage` module (sidebar title "Bridge") serves the same Custom UI bundle; `main.tsx` picks the view from the module type and the page shows `PeopleScreen` over the customer resolvers, narrowed to the project key from the page context. The narrowing is a `scope` on `listPeople` (request, filter, directory port): the JSM adapter keeps only the desk whose `projectKey` matches among the desks where the caller is an agent, so a project the caller is no agent of lists nobody. The detail, mode and trait resolvers are unchanged (any desk of the agent); the guard is still `requireJsmAgent`. The module is limited to JSM projects with `displayConditions: projectType: [service_desk, customer_service]` (checked on the dev site: the link shows in JSM and Customer Service projects, and not in software or business ones). The page keeps a short explanation for anyone who opens its URL directly in another project type. Only customers with a portal account are listed, as before: a project whose "customers" are all staff shows an empty table.

**Cost.** Whether a project's sidebar link shows for non-agents is decided by Jira: the backend refuses them anyway.

## D48 · 2026-12-14 · Demo profiles for the JSM customers

**Context.** The customers of a JSM project are external accounts with no comments Bridge can read yet (the analysis does not build customer profiles), so every customer showed "No data" in the demo.

**Decision.** Nine of the twelve portal customers of the dev site got a profile as if the AI had built it in automatic mode: traits adding up to 200, texts per source (`jsm-comments`, `jira-comments`, `loom-transcripts`; 5 to 52 texts, so seven are stable and two still learning) and a history of changes by the AI with a reason that describes the style, never quotes a message. Adam Miro stays as the manual profile that already existed; John Doe and Johny Appleseed stay without data. Only counters and traits are stored, like in the real analysis. The data was generated by a throwaway script that is not part of this repository (dates relative to `NOW()`, ids `demo-cust-chg-NNN`) and was loaded once with a temporary migration, removed afterwards, the same way as D44's progress data. The customer analysis does not exist, so nothing overwrites these rows.

**Cost.** It is invented data for the demo and the dev site only; it must not be loaded on a real installation. The confidence and the figures on screen are consistent with the stored counters, but the texts they claim to come from do not exist.

## D49 · 2026-12-14 · Progress page: months, percentages and highlighted improvements

**Context.** Feedback on "My progress" (Cambios 2): weekly bars labelled W1…W7 say little once the history is long, the right-hand KPI repeated its own description, and an improvement such as going from 3.8 suggestions per message to 0 was not called out.

**Decision.** The trend is monthly: the last six calendar months (UTC), oldest first, labelled with the month name (`months` in the contract replaces `weeks`). "Messages with no changes needed" shows a percentage with "5 of 12 messages" below. A KPI gets a green "Improving" / "Great progress" lozenge only when the author's own numbers got better: suggestions per message below where they started ("Great progress" when halved or better), or at least 75% of the latest messages needing no changes. It compares the author with their own past, never with other people. The list "People you improved with most" shows each person's avatar, style lozenge and how many messages to them went through the coach. Every DISC style lozenge in the app is the same `ColorChip` (bold colours, 3px radius).

**Cost.** Six months of history are shown; older consultations still count in the totals. The 75% and halved thresholds are a judgement call and live in `ProgressScreen.tsx`.

## D50 · 2026-12-14 · The agent does not invent improvements

**Decision.** The Bridge Coach prompt now says: if the message already works for the receiver, answer "No changes needed" and congratulate the user (🎉), without suggestions or an example added just to have something to say; point something out only if it would really get in the way of the message for that receiver. `log-consultation` is declared as `GET` instead of `CREATE` to try to avoid Rovo's confirm button on every review (Rovo confirms write verbs; the docs do not say so). It only stores counters about the user's own consultations.

**Cost.** `GET` does not describe an action that writes a counter, and the automation rule that blocks `CREATE`, `UPDATE`, `DELETE` and `TRIGGER` would let an automated agent call it. Revisit if the button does not go away or the verb causes problems.

## D51 · 2026-12-20 · People and Customers list a limited number of people

**Context.** People asked Jira for every user, up to 2,000 in one resolver call, and Customers asked JSM for every customer of the project, up to 1,000 per service desk. On a large site that is slow, and a Forge resolver is cut at 25 seconds. The old limit was silent: whoever came after it just did not appear.

**Decision.** A listing returns at most **500 people** (People) or **200 customers** (Customers of a project). The directory asks for one more than the limit, only to know whether there are more, and reports it (`PeopleListing.truncated`, `PeopleListDto.truncated`). The screen shows "Showing the first N people" only in that case; with fewer people than the limit nothing changes.

**Cost.** The search box and the style filters work on the people that were listed, so on a site with more than 500 users somebody past the limit cannot be found from the screen. The notice says so. The fix, if it is needed, is to send the search to the backend and to Jira's own user search. The automatic analysis builds its own list of people and does not depend on this limit.

## D52 · 2026-12-20 · Settings no longer shows the number of failed reads

**Context.** The last-run line in Settings ended with "N errors". Those errors are reads the Teamwork Graph refused from Forge: since 2026-12-06 its role-based queries (`roles: [VIEWED]`, `CREATED`) answer "not implemented yet" on `cypherQueryV2`, sometimes for every person and sometimes for a few, and it changes from one run to the next (see the addendum of 2026-12-07 in `docs/spikes/twg.md`). A Bridge admin cannot do anything about it, and the number read as if Bridge were broken.

**Decision.** The Settings card shows when the run finished, the texts read and the people analysed. The failures are still counted in the stored run and written to the logs, one line per source and person, and a run that Bridge itself aborted still says so.

**Cost.** An admin can no longer see from Settings that some sources could not be read, so a run with "0 texts" does not say why. The reason is in `forge logs`. If the Graph fixes the queries, nothing needs to change here.

## D53 · 2026-12-21 · The organization administrators are Bridge admins by default

**Context.** On a production install the person who had installed the app, an organization administrator with the `ADMINISTER` permission, did not see Settings: they belonged to `org-admins`, not to the Jira administrators group, and Bridge admins are defined by group (D35). A reviewer in the same position could not find Run now.

**Decision.** `pickDefaultGroups` also takes the group named `org-admins` (exact name, any case, no site name in it) as a default Bridge admin group, next to the Jira administrators group. The group picker query list gets `org-admins`. It is never a user group. The Access page lists it like any other group, so an admin can remove it. The README tells an administrator who does not see Settings to add one of their groups.

**Cost.** Only a policy that is being seeded changes: a site that already has a saved policy keeps it, so an existing install needs the group added by hand on the Access page. On a site whose organization administrators should not run Bridge, the group has to be removed there.
