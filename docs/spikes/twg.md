# Spike 0 · Teamwork Graph (2026-12-04)

Goal: is the automated analysis feasible, and how. Probed live on `one-atlas-aklz.atlassian.net` (development) as a site admin, with a throwaway resolver (removed).

## Findings

| Question | Answer | Evidence |
|---|---|---|
| Is `asApp` available? | **No.** `asApp()` has no `requestTeamworkGraph`; only `asUser()` does. Docs: "Forge apps can't call the Teamwork Graph API as the app". | `@forge/api` 8.5.1 `out/api/fetch.js`; Atlassian docs |
| Decision | **Plan B** (ARCHITECTURE §5.3): analysis is triggered by a person (open Bridge, "Refresh", agent action) and runs with that user's `asUser`. Results are filtered by that user's permissions. The scheduled job can only use Jira/Confluence REST with `asApp`. | |
| Does a call work? | Yes. `requestTeamworkGraph` returned HTTP 200 with the scopes below. | probe |
| Scopes needed | `read:graph:issue:jira`, `read:graph:issue-comment:jira`, `read:graph:user:atlassian` (Jira comments). Confluence comments add `read:graph:comment:confluence` and `read:graph:page:confluence`. Declared in `manifest.yml` (cap 50). | manifest schema; probe |
| Consent | Adding scopes is a **major version**: `forge deploy --approve MAJOR_VERSION_RULE`, then `forge install --upgrade`. On our dev site (we are site admin) it needed **no organization admin**. Still **unknown** for the jury's site. | v5.0.0 |
| Missing scope | Not an error: empty results. Right after the upgrade one call returned "Permission checks temporarily unavailable"; it worked about a minute later. Retry with delay. | probe |
| Comments written by a user | **No curated query.** Walk `atlassianUserReportedJiraWorkItems(userId, first: 25)` then `jiraWorkItemComments(id, since)` per item, filter by author. Or a saved Cypher query (not tried). | catalog; probe |
| Query shape that validates | `jiraWorkItemComments(id: $id, since: "P3650D") { edges { node { ... on JiraWorkItemComment { id createdAt content author { ... } } } } }`. `JiraWorkItemComment` fields: id, webUrl, createdAt, updatedAt, deleted, threadParentId, **content**, **author: User**, lastEditor. `User` has no `accountId` field (use its `id` ARI, to verify). `JiraWorkItem` has summary (not title), reporter, assignee, key. | introspection |
| Operation names | Must look like `company_operation`, company ≥ 3 chars, operation ≥ 4 chars (e.g. `bridge_comments`). | server error |
| Page size | Max 25 per page. | docs |

## Not verified
- Real comment payloads: the one item probed had 0 comments. Needs the demo seed (F6).
- Whether the jury's site needs an organization admin to accept the scopes.
- Conversations/Messages (Slack, Teams) and Confluence comments.
- Saved Cypher queries.

## Consequences for the plan
1. F4 (as of the first spike): `analysis` entity with an `AnalyzeUser` use case triggered by user action. **Revised by the addendum below and D16:** a background job may use the Graph by impersonating a stored admin.
2. The Jira comments source can fall back to Jira REST (`asApp`) for the scheduled safety net.
3. Settings must show a source as unavailable when its scope is missing or the call returns empty.
4. Operation names and the `since` window go in one place (the Graph adapter).

## Addendum · acting on behalf of a stored user (2026-12-05)

Probe in a scheduled job (no user in the invocation), with the accountId of the site admin who installed the app (probe removed).

| Call from the job | Result |
|---|---|
| `asUser()` without id | `401 AUTH_TYPE_UNAVAILABLE` (a job has no user, as expected) |
| `asUser(accountId)` with no impersonation scopes declared | `401 NO_IMPERSONATION_SCOPES_DEFINED` |
| `asUser(accountId)` after declaring `allowImpersonation: true` on the three Graph scopes | **Graph: HTTP 200 with the user's work items** |
| `asUser(accountId).requestJira('/myself')` | `401 IMPERSONATED_USER_UNAUTHORIZED` (impersonation was declared only on `read:user:jira`, not on `read:jira-user`, which `/myself` needs) |

How to enable it: in `manifest.yml`, write `permissions.scopes` as a map and set `allowImpersonation: true` on each scope that will be used on behalf of a user. The manifest schema marks the property "not yet supported", but it deployed as a minor version (v5.9.0) and worked.

Still unknown:
- Whether it works for a user other than the installing admin, and whether that user must consent first. `IMPERSONATED_USER_UNAUTHORIZED` suggests a per-user authorisation exists for scopes where it is not granted.
- Whether it keeps working once the admin loses the role or the token expires.
- Whether this is stable: the schema says "not yet supported", and the Graph itself is Preview.
- Whether the jury's site accepts it without an organization admin.

## Addendum · reaching comments on other people's items (2026-12-05)
Schema read from `GET /gateway/api/graphql/twg/schema` (needs the `X-Query-Context: ari:cloud:jira::site/<cloudId>` header when called outside Forge). Curated user queries: assigned, reported, `atlassianUserWorkItems(roles, since)`, `atlassianUserContent`, recently viewed, pull requests, goals. `AtlassianUserWorkItemRole`: ASSIGNED, CREATED, REPORTED, UPDATED, VIEWED. No query returns comments by a user; `customQuery` runs persisted Cypher by key.
Live test as a commenter who was neither reporter nor assignee: `UPDATED` empty, `VIEWED` returned both items. Used by the source (see D19).

## Addendum · Confluence pages and project kind (2026-12-06)
`ConfluencePage` exposes id, title, author, owner, lastEditor, createdAt, lastUpdatedAt, space and `content { atlasDocFormat, storage }` (each `{ representation, value }`). `confluencePageContributors(id)` returns `AtlassianUser { accountId }`. No curated query for Confluence comments. `JiraWorkItem` has no project or space field and `JiraSpace` has no type, so service projects are told apart by key prefix against the JSM service desk list. See D21.

## Addendum 2026-12-07 · Graph rate limit and a Confluence regression
- **Rate limit:** with three sources and 23 people the Graph answered "Rate limit exceeded for this request" to about a third of the reads. `queryTeamworkGraph` now spaces calls by 300 ms and retries a rate-limited call up to 4 times, waiting 3, 6, 12 and 24 seconds.
- **`atlassianUserContent` fails from Forge:** from the evening of 2026-12-06 every role-based call (CREATED, MENTIONED, WATCHES, asking for `id` only) made from the app as a person answers "An operation is not implemented: In evaluation not implemented yet" on `/graphStore/cypherQueryV2`, for every person including the admin. The same query typed in the browser (same site, same people, `X-Query-Context`, operation name `bridge_*`) returns the pages with no errors. Without a role the call is accepted and returns nothing. It worked from the app the day before (66 weighted texts). Work-item queries (`atlassianUserWorkItems`) are not affected. Treated as a Graph-side regression in the preview; nothing in Bridge changed in that code.
- Gotcha for browser experiments: the Graph requires an operation name of the shape `company_operation` with an operation of at least 4 characters (`bridge_pages` works, `bridge_c30` does not).

## Addendum 2026-12-10 · Loom transcripts
Schema read from `/gateway/api/graphql/twg/schema`. Loom is in the Graph:
- Curated queries: `atlassianUserCreatedLoomVideos(userId, first)`, `atlassianUserLinkedLoomVideos(userId, since, first)`, `atlassianUserLinkedLoomMeetings(userId, window, first)`, `loomVideoMeetingInvitees(videoAri)`. Page size max 25.
- `LoomVideo.transcript.phrases[] { speakerName, ts, value }`, plus `transcriptLanguage`, `meeting`, `playableDuration`, `owner`, `createdAt`, `url`, `thumbnails`. Scope: `read:graph:video:loom` (comments `read:graph:comment:loom`, meetings `read:graph:meeting:loom`).
- **Audio and video are not exposed**: only the transcript, the player `url` and thumbnails. Tone and gestures cannot be read through the Graph. Timing (`ts`, `playableDuration`) allows pace and pauses.
- **Probe:** the three-argument queries validate (HTTP 200, no errors) for all 13 people on the dev site, but return **0 videos**: no Loom data is connected to this site yet. Not tested from Forge, so `allowImpersonation` on the Loom scopes and the transcript payload are still unverified. Nothing was changed in the manifest.
- **Update, later the same day:** after Loom was connected to the site (it took a while to show up), `atlassianUserCreatedLoomVideos` and `atlassianUserLinkedLoomVideos` returned the admin's video: 56 s, language `en`, `meeting: false`, transcript of 4 phrases and 116 words. **`speakerName` is null** on a non-meeting video, so those phrases must be attributed to the video's owner; the speaker split probably only exists on meeting recordings (untested). Phrases are coarse chunks (about 29 words), so pace from `ts` is approximate. Still not tested from Forge (`allowImpersonation` on the Loom scope).
- **Verified from Forge (2026-12-10):** with `read:graph:video:loom` + `allowImpersonation: true`, `asUser(accountId)` returned the video and its transcript (615 characters). See D42.
