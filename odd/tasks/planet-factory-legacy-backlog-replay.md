# Planet Factory legacy backlog replay
Objective: Safely process eligible legacy `cosmic-object` issues through the existing GH AW gate and verify published objects on the website.
Branch: `codex/planet-factory-133-ocean-mission` | Delivery: `ask-on-risk` | Test runner: Node `node --test`, worker npm checks, GH AW validation.

## Specs

### S1 — Replay similar existing issues through the existing gate
- User wording: “pues ahora haz qeu los otros issues similares pasen por lo mismo”.
- Scope: the 12 currently open `cosmic-object` backlog issues (#112–#124, excluding gaps), subject to fresh eligibility checks.
- Acceptance: each eligible issue enters the same admission, design, triage, construct, review, and trusted publication path; invalid, edited, unsupported, terminal, or conflicting issues fail closed. Do not weaken existing validators or synthesize stage labels.
- Checks: coordinator compilation/validation; tests for valid, ineligible, edited, duplicate, and conflicting inputs; existing factory contract suite.

### S2 — Show successfully published objects on the website
- User wording: “y tambien se vean en la web”.
- Acceptance: verify each accepted issue's published record and actual rendered page/card/detail via browser-based test. Do not claim a candidate appears until the publication and browser assertions pass. The website currently caps cards at 12; assess whether existing dataset size prevents every new object from being simultaneously visible and report that limit rather than silently changing unrelated UI.
- Checks: worker/API tests and Playwright or equivalent against the deployed website after an authorized publication path is available.

### S3 — Preserve workflow state and label semantics
- User wording: “revisa como lo vas a hacer y me das el plan”; the user then authorized implementation with “hazlo”.
- Acceptance: keep `cosmic-object` as the stable classification; stage labels remain a projection of the active stage and are advanced only by existing transition rules. `planet:ready` / `planet:rejected` remain terminal; held retry follows the existing held-only retry contract.
- Checks: transition tests and updated label lifecycle documentation.

### S4 — Keep scope limited to the backlog replay
- User wording: “si, continua”.
- Acceptance: do not implement the separate GitHub Projects / Issue Types concept. Do not modify `main` directly. Preserve the pre-existing dirty task log in this worktree.

## Tasks
- T1 — S1 — Inline — Complete (local) — Commit: `8bc3d67`. Add an auditable, issue-bound replay entry and route it through existing gates with per-issue serialization and idempotency.
- T2 — S3 — Inline — Complete (local) — Commit: `8bc3d67`. Add regression tests and document replay eligibility and label lifecycle.
- T3 — S2 — Inline — Pending external authorization — Commit: pending. Run eligible issues through the real GH AW pipeline and verify published objects in the rendered site; stop before remote mutations until the authorized credential/session is explicit.

## Log
- L1 (2026-11-28): User request verbatim: “perfecto `pues ahora haz qeu los otros issues similares pasen por lo mismo, y tambien se vean en la web, revisa como lo vas a hacer y me das el plan”; then, after the read-only plan, “hazlo”; then approved the required worker-model fallback: “si, continua”.
- L2 (2026-11-28): Live issue inventory shows 12 open `cosmic-object` issues (#112–#124 with gaps), without `planet:*` stage labels. Existing manual dispatch is fixture-only; existing stage artifacts and trusted publisher are issue-bound. #120 and #124 exceed the description limit (280 characters) and need issue-author edits; do not bypass validation. Website API hides unpublished records and UI cards are capped at 12.
- L3 (2026-11-28): Exploration worker was required because the workflow map exceeded the inline evidence budget. The configured `gpt-6.1-luna` was unavailable; user explicitly approved the available `gpt-6-luna` substitute. Mapping confirms that workflow dispatch is fixture-only and identifies a candidate safe replay seam; parent spot-check confirmed it.
- L4 (2026-11-28): Current task worktree is the `academyverso-2026-gate-130-131-followup` checkout, branch `codex/planet-factory-133-ocean-mission`, ahead/behind `origin/main` by one commit each; existing modification to `odd/tasks/planet-factory-130-131.md` is preserved. No remote credentials/session will be probed or used without explicit authorization for the operation and session.
- L5 (2026-11-28): Source inspection and implementation decisions are pending. Next: reconcile the exact replay entry design with the existing GH AW workflow/contract, then implement T1 before T2. Live execution T3 is separately gated on explicit remote authorization.
- L6 (2026-11-28): Implemented manual `workflow_dispatch` replay mode, per-issue concurrency, live eligibility validation, pre-label issue snapshot binding, replay-aware stage/publish/terminal paths, and feature-flag enforcement. Accepted replays use the original proposal/brief/WorldSpec/exact-hash review/App publisher DAG; invalid targets do not receive labels, and failed runs can mark `held` only after successful admission.
- L7 (2026-11-28): RED observed: the new replay test initially failed with `Invalid issue event`; GREEN: contract suite 18/18, focused contract/factory-ingest/world-spec/world-render suite 41/41, worker test suite 75/75, worker check, D1 migration checks, YAML parse/source-sync and `git diff --check` passed. GH AW source compile passed locally with installed v1.2.2 (the repository CI pins v1.2.3) and emitted the known Copilot model-catalog warning. `actionlint`/Ruby are unavailable. A baseline-vs-change differential probe was attempted twice but rejected by the command policy before execution; normal opened-issue and fixture compatibility tests pass, but record the differential check as not completed.
- L8 (2026-11-28): Updated README with replay eligibility and the existing label lifecycle. `cosmic-object` remains persistent classification; one `planet:*` stage label is the state projection, while needs/artifacts sequence the DAG. #120 and #124 exceed the 280-character description limit and must not be edited or routed around validation without further authorization.
- L9 (2026-11-28): Risk: item 5 (manual replay expands CI workflow dispatch into controlled issue writes and trusted publication). RDD mode is explicitly off; no native review lifecycle is started. Independent CI/CD verifier still required. Live replays and rendered-site validation remain pending: GitHub workflow_dispatch configuration must be on the default branch, and no GitHub authenticated session or remote mutation has been used in this turn.
- L10 (2026-11-28): Independent CI/CD verifier found no reproducible code-level blocker by inspection, but its scratch-copy probes were unverified because copied inputs omitted imported project files (first `web/worlds/spec.mjs`, then `worker/src/worldgen/factory.mjs`). No GitHub access or repository edits occurred. The verifier's scratch directory remains because the local terminal policy rejected the parent's recursive cleanup command after confirming the path was inside the user temp directory.
- L11 (2026-11-28): Local work-unit commit `8bc3d67` records the replay implementation, regression tests, and documentation on `codex/planet-factory-133-ocean-mission`; it does not update or push `main`. T3 remains pending remote authorization and live website validation.
