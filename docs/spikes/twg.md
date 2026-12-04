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
1. F4 uses plan B: `analysis` entity with an `AnalyzeUser` use case triggered by user action; no Graph in the scheduled job.
2. The Jira comments source can fall back to Jira REST (`asApp`) for the scheduled safety net.
3. Settings must show a source as unavailable when its scope is missing or the call returns empty.
4. Operation names and the `since` window go in one place (the Graph adapter).
