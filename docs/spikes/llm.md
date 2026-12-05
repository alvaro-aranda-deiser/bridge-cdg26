# Spike 1 · Forge LLM (2026-12-05)

Goal: can the trait analyzer use Forge LLM with a low-cost model, from a job with no user. Probed live on `one-atlas-aklz.atlassian.net` (development) with synthetic text and `claude-haiku-5-5`. Probe removed.

## Result: it works

| Question | Answer |
|---|---|
| Works from a scheduled job (no user)? | **Yes.** `list()` and `chat()` both succeeded. |
| Latency and size | One scoring call on two short texts: **2.7 s**, 178 input + 302 output tokens. |
| Output | Valid JSON as asked: `{"D":{"score":7,"reason":"..."},...}`. `finish_reason: end_turn`. |
| Response shape | `choices[0].message.content` is an **array of parts** (`[{"type":"text","text":"..."}]`), not a string. The adapter must join the text parts, then validate the JSON (zod). |
| Cost of that call | About **$0.0008** (Haiku 5.5: 5 credits per million tokens in and out; $0.10 per input credit and $0.50 per output credit, so about $0.50 / $2.50 per million). Roughly $0.80 per 1,000 such calls. |
| Models | `claude-haiku-5-5` (Haiku, active), plus Sonnet 5.x and Opus 4.x/5.x. `list()` returns status and pricing at runtime. |
| Parameters | Haiku 5.5 rejects `temperature` and `top_p`: omit both. |
| Limits per installation | 100 requests/minute, 500,000 tokens/minute, Haiku context 200K in / 64K out, inference up to 5 minutes inside an async function with a long timeout. |

## What it needed
- `llm` module in the manifest (`model: [claude]`, one per app) and `@forge/llm` (^1.1.0).
- It is a **major version** and an admin must approve it on each install. Deploy with `forge deploy --approve MAJOR_VERSION_RULE`, then `forge install --upgrade` (v6.0.0). Relevant for the jury's install.
- Usage is billed to the developer. There is no free allowance.

## Not verified
- Quality of the scoring on real, longer texts and on several texts per call. The sample mixed two authors, so the result says nothing about accuracy.
- Behaviour inside an async queue consumer (documented, but we have only tested a scheduled function).
- Behaviour at the rate limits with many users.
- Where inference runs (data residency) and whether prompts are stored: the documentation does not say. Needed for the privacy pitch.

## Consequences for the plan
1. `ForgeLlmAnalyzer` is viable with Haiku. Keep `HeuristicAnalyzer` only as the deterministic test double and as a fallback if the LLM is unavailable.
2. Ask the model for trait deltas with a short reason, validate with zod, and join the text parts of the response.
3. Batch several texts per call to keep token cost and request count down; respect 100 requests/minute with a small delay between calls.
4. Never store the text sent (D06); log token usage only.

## Addendum · first real comments (2026-12-05)
- A batch of two short work comments came back once as `Forge LLM model prompt disallowed: High-risk Decisions` (a content policy of the platform), and passed on the next run. The service now treats that error as final for the text: it splits the batch, skips the refused text for good and does not count it as a failure (`AnalysisRejectedError`).
- With `max_completion_tokens: 600` one answer used all 600 output tokens and the JSON was cut off; the limit is now 1500.
