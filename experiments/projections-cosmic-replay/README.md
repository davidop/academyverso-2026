# Projections: cosmic feature review and release candidate laboratory

Refs #214, #220 and #221. This draft is isolated from production and must not be merged as a demo workflow. It compares real, historical PRs with the currently trusted definitions: [Singularity #184](https://github.com/davidop/academyverso-2026/pull/184), [Honeycomb #193](https://github.com/davidop/academyverso-2026/pull/193) and [workflow/risk routing #153](https://github.com/davidop/academyverso-2026/pull/153). The feature projection extracts only the exported static FEATURES literal, never imports historical JavaScript. It cannot prove a capability renders, is safe, or was approved. Existing behavioral tests and replay receipts remain independent.

## Review with several lenses

- Repository map: which areas changed.
- Agentic workflows: declared tools, write scope, triggers and budgets.
- CI and coordinator: jobs and dependencies.
- World capabilities: newly declared product features (synthetic *view* of real historical source, not a simulated PR).
- [Official gallery](https://github.com/githubnext/projections/blob/v0.6.0/docs/gallery.md), [website](https://projections.githubnext.com/): database, architecture, infrastructure, dependencies, API, runtime policy and other supported examples. These are upstream examples, not our measured outputs.

## Release candidate checkpoint

Stable remains v0.6.0. [v0.7.0-rc.3](https://github.com/githubnext/projections/releases/tag/v0.7.0-rc.3), published 15 Dec 2026, has an attestation bundle and does NOT have the pr-artifacts workflow input. The [stack #1196](https://github.com/githubnext/projections/pull/1196), [#1197](https://github.com/githubnext/projections/pull/1197), [#1198](https://github.com/githubnext/projections/pull/1198) is still open, planned after the next release. [Alex confirmed](https://github.com/githubnext/projections/issues/1181#issuecomment-7755272265) all three CSP constraints and innerHTML initialization in the actual Artifacts tab, invited validation with both projects, and noted precomputed mode may help large comparisons.

The matrix tests stable and existing RC on frozen inputs with checksums, without switching the default branch. For the future RC containing the full stack:
1. Confirm all three PRs merged and their code is included in the published tag (inspect the workflow input and CLI --help; do not infer from commit messages).
2. Update candidate tag, binary digest and immutable Action/workflow SHA together; verify attestation and compatibility. Review flat-definition layout migration and manifests.
3. Test positive, no-change, stale HEAD, missing base, partial failure, size cap, safe fork, and scoped pruning. Compare PNG visibility and optional full HTML, then actual Artifacts tab with preview enabled.
4. Only then change the producer/consumer pins and add `pr-artifacts: true` to the consumer. Use a candidate-only isolated repository or approved branch deployment before merge; workflow_run executes default-branch workflow, so a draft cannot itself validate the live consumer on main.
5. Keep historical ADAD receipts separate from mutable PR artifacts. Roll back by restoring both stable pins and removing the input.

## Actual new agent-generated PR

No open feature request has the approval label at this checkpoint. Do not approve a capability, add agent-proposed to a human-created PR, or launch a paid model merely for a video. A real feature candidate is #197 (holographic/translucent surface): David resolved functional scope on 7 Dec (static, exterior visibility, real partial translucency, deterministic pattern). He explicitly did NOT authorize paid inference or feature:approved-for-implementation. It requires separate budget authorization; #173 is a synthetic held test, not a feature candidate without new product confirmation. #159 has a threat warning and is not suitable for this demo. Record the originating issue, accepted scope, agent run ID, head, native PNG comment and independent receipt. A draft can show native PNG before non-draft advisory review; keep the risk gate. No production changes or merges from this lab.

## Verified checkpoint, 16 December

Both versions passed the [same replay run](https://github.com/davidop/academyverso-2026/actions/runs/49691514987), including 5 parser tests each. Counts:

| PR | repository-map | world-capabilities | agentic-workflows | coordinator | CI |
| --- | ---: | ---: | ---: | ---: | ---: |
| 184 | 9 | 6 | 0 | 0 | 0 |
| 193 | 11 | 2 | 0 | 0 | 0 |
| 153 | 26 | n/a | 2 | 1 | 0 |

[Inline gallery, no download required](https://github.com/davidop/academyverso-2026/pull/222#issuecomment-7755688880). Optional ZIPs retain native HTML, PNG and JSON. Images were copied from the verified stable run into an immutable snapshots commit `65657d9c089b67d55388078569bb872ae7f6a9af`; the one-off publishing workflow has been removed. The lab remains a draft, not a production pin migration. Identical counts are not proof of byte-for-byte identical output or complete compatibility. No live agent launch, no native PR Artifacts test in RC3.
