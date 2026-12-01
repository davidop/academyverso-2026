# Planet Feature Request Factory

Objective: deliver a phased capability-gap and feature implementation pipeline, plus WorldSpec/render support for Issues #120 and #124.
Branch: `codex/planet-feature-factory` (based on merged PR #146); delivery: one new PR as explicitly requested; tests: repository Node/Worker tests, GH AW compile/validate, and website smoke where deployment allows.

## Specs

### S1 — Correct model selection
- User request: “Actualiza el modelo GPT-6-1 Luna que tendrás escrito en algún lado de la configuración del worker por el de GPT-6-Luna porque el 6-1 no existe.”
- Locate the actual worker/model configuration and use the exact supported identifier `gpt-6-luna` wherever a configured worker currently references `gpt-6.1-luna`; do not change unrelated models. If no such incorrect reference exists in repository-controlled configuration, record evidence and use `gpt-6-luna` for the newly added coding workflow.
- Check: repository-wide exact search and GH AW model validation/compile for changed workflows.

### S2 — Implement held planet requests #120 and #124
- User request: “Y luego también continúa con esa PR 146 y para seguir ampliando el WordSpec para la 120 y 124.”
- PR #146 is already merged. Extend the closed WorldSpec/render pipeline only for the supported details needed by #120 and #124; preserve the exact-candidate gate and fail closed for any remaining unsupported detail. Do not silently drop requested semantics or publish partial objects as ready.
- Acceptance: generated/validated specs capture newly supported semantics; renderer visibly realizes them; deterministic schema/renderer tests cover them; unresolved requirements stay held and identify the gap.
- Check: focused Node/Worker tests, full relevant suite, GH AW validation if workflow prompts change, browser/site smoke after deployment if available.

### S3 — Disclose unsupported functionality and open a feature request
- User request: “cuando se detecta que hay funcionalidades nuevas que no están mapeadas, pues le avise al usuario mediante un mensaje diciendo lo que no es admitido por ahora en su descripción de planeta y lo que se haga sea crear un issue de funcionalidad nueva.”
- On a request that is not fully covered by the closed capability catalog, report the specific unsupported details to the requester and create/link a bounded functionality issue. Keep the original planet issue authoritative and held; never imply that unsupported details will render. Deduplicate equivalent feature requests and keep user-provided text untrusted.
- Acceptance: the existing planet gate still blocks partial output; the user-facing result names unsupported capabilities and links the functionality issue; repeat processing does not create duplicates. The asynchronous intake result must gate coordinator admission through an exact trusted label event, never through an uncorrelated comment or concurrent `issues.opened` run.
- Check: contract tests for supported/partial/unsupported outcomes, issue deduplication and safe output linkage, and GH AW compile/validate.

### S4 — Feature-oriented triage and refined specification
- User request: “hacer un agentic workflow de triaje como el que tenemos ahora, pero principalmente orientado a la funcionalidad para ver cómo encaja, qué habría que hacer. Eso generaría también una descripción nueva que sería actualizar la que ya venía o dejarlo como un comentario en la propia issue.”
- Add a separate feature-request triage flow that assesses fit, constraints, and implementation scope. Preserve the source issue text; record the refined functional specification in the issue (prefer a traceable comment unless safe, deterministic replacement semantics are already available). Link it back to every originating planet request.
- Acceptance: triage output is scoped, source-linked, auditable, and does not modify unrelated issues; ambiguous requirements remain held for human input.
- Check: workflow contract tests, generated lock compilation/validation, and safe-output permission audit.

### S5 — Code implementation PR and independent Haiku review
- User request: “Eso haría saltar otro de la creación del código que lo podríamos hacer con un agentic workflow con un GPT-6 Luna. Y luego eso generaría la PR que luego ya haría saltar un revisor de Haiku de un agentic workflow de revisor de Haiku aparte de la propio Copilot review por defecto que ya tiene integrado el Copilot Code Review Cloud.”
- Add a distinct code-generation workflow using `gpt-6-luna`; it may propose changes and create a branch/PR through scoped safe outputs but must not merge or deploy. Add a separate Haiku reviewer workflow that inspects the exact PR head and submits advisory findings; it complements rather than replaces GitHub-required reviews, checks, and Copilot Code Review.
- Acceptance: all PR writes are explicitly scoped, candidate SHA-bound, and no issue-triggered agent receives direct merge/deploy permissions.
- Check: GH AW compile/validate, permission audit, prompt/contract tests, and PR workflow dry-run or safe fixture.

### S6 — Risk-gated merge and post-deploy replay
- User request: “Si eso revisa y está todo correcto, pues entonces podríamos autorizar la PR, salvo que tenga un nivel crítico muy alto de cambios de código y demás, que entonces eso tendría que poner a un revisor humano para que la revise. Si los cambios son medianamente pequeños o sin riesgo, pues se podría mezclar directamente. Y entonces cuando se mezclara eso haría saltar otro automatismo que determinaría que eso ya está integrado y desplegado y entonces ya haría saltar otra vez el issue de la petición del planeta nuevo que creó originalmente esa funcionalidad nueva para volver a saltar ese flujo del planeta y entonces ya poder integrarlo.”
- Preserve existing GitHub branch protections and required checks. High/critical or unclassified changes require a human review; auto-merge is limited to mechanically allowlisted low-risk changes after all required checks/reviews pass and only via GitHub's protected auto-merge capability. If repository configuration does not permit it, leave the PR awaiting normal human merge.
- Replay the original planet issue only after verified merge AND successful deployment for the linked feature revision. Use a durable/idempotent correlation key so a workflow retry cannot create a loop or replay a different feature revision. Existing gate remains the sole authority for publishing a planet.
- Check: risk classifier tests are fail-closed, event/dispatch contract tests cover duplicate/reordered deliveries, GH AW permissions are least privilege, and site smoke is run after deployment when available.

### S7 — Phased delivery and single PR
- User request: “Todo puedes montarlo directamente, sácalo en fases y lo vas creando todo esto en una PR nueva para incluirlo.”
- Implement in coherent phases with tests and documentation alongside behavior. Use one new PR, never direct changes to `main`; existing protections and human decisions for critical/high-risk code remain in force.
- Check: worktree is based on current main, no unrelated user edits are included, full relevant test/compile set passes, PR is opened against main and accurately reports checks, risk gates, and limitations.

## Tasks

- T1 (S1): verify and correct model configuration; route: inline; status: complete — current configured reviewer already uses `copilot/gpt-6-luna`, and no incorrect `gpt-6.1-luna` reference exists in current workflow configuration; commit: n/a
- T2 (S2): add WorldSpec/render behavior required by #120; route: delegated; status: partial — bioluminescent forest/multicolor aurora render locally; exact unsupported details are now held by deterministic admission; #120 remains held for all remaining unrendered details and live site verification is pending; commit: `2642fab`
- T3 (S2): add WorldSpec/render behavior required by #124; route: delegated; status: partial — black-hole/abandoned-planet rendering locally; escaped-agent/information narrative is now held by deterministic admission; #124 remains held pending support and live site verification; commit: `2642fab`
- T4 (S3): detect capability gaps, disclose them, and create/dedupe linked feature requests; route: delegated; status: complete locally — safe-output intake emits only a trusted capability-approved or held label, and the coordinator admits only the configured App's approval event; unknown/uncertain cases are held by policy; live GH run pending; commit: `2642fab`
- T5 (S4): add feature-oriented triage and traceable refined specification; route: delegated; status: complete locally for source-preserving advisory comment and human-only approval label; live GH run pending; commit: `2642fab`
- T6 (S5): add GPT-6-Luna code-PR and separate Haiku review workflows; route: delegated; status: complete locally for human-triggered draft PR and advisory exact-SHA review; live GH run pending; commit: `2642fab`
- T7 (S6): add fail-closed risk, protected auto-merge, deploy-confirmation and idempotent replay logic; route: delegated; status: partial — receipt-backed replay is implemented, but auto-merge remains unavailable (`allow_auto_merge=false`) and all proposed feature PRs stay on human review; no live deployment/replay; commit: `2642fab`
- T8 (S7): docs, integration tests, GH AW compilation/validation, reconcile phases, and open the single PR; route: inline; status: complete — draft PR #148 opened against `main`, `davidop` requested as reviewer; commit: `2642fab`

## Log

### L1 — Original user request
“Actualiza el modelo GPT-6-1 Luna que tendrás escrito en algún lado de la configuración del worker por el de GPT-6-Luna porque el 6-1 no existe. Y luego también continúa con esa PR 146 y para seguir ampliando el WordSpec para la 120 y 124. Y luego también aquí habría que plantearse la posibilidad de poder que cuando se detecta que hay funcionalidades nuevas que no están mapeadas, pues le avise al usuario mediante un mensaje diciendo lo que no es admitido por ahora en su descripción de planeta y lo que se haga sea crear un issue de funcionalidad nueva. Y entonces aquí entraríamos en otro flujo de factoría de software donde estaríamos hablando de flujos de funcionalidades nuevas y no tanto de petición de objetos, donde aquí ya sí que al crear el issue lo que haríamos sería hacer un agentic workflow de triaje como el que tenemos ahora, pero principalmente orientado a la funcionalidad para ver cómo encaja, qué habría que hacer. Eso generaría también una descripción nueva que sería actualizar la que ya venía o dejarlo como un comentario en la propia issue. Eso haría saltar otro de la creación del código que lo podríamos hacer con un agentic workflow con un GPT-6 Luna. Y luego eso generaría la PR que luego ya haría saltar un revisor de Haiku de un agentic workflow de revisor de Haiku aparte de la propio Copilot review por defecto que ya tiene integrado el Copilot Code Review Cloud. Pues tendríamos otro agentic workflow para esa revisión. Si eso revisa y está todo correcto, pues entonces podríamos autorizar la PR, salvo que tenga un nivel crítico muy alto de cambios de código y demás, que entonces eso tendría que poner a un revisor humano para que la revise. Si los cambios son medianamente pequeños o sin riesgo, pues se podría mezclar directamente. Y entonces cuando se mezclara eso haría saltar otro automatismo que determinaría que eso ya está integrado y desplegado y entonces ya haría saltar otra vez el issue de la petición del planeta nuevo que creó originalmente esa funcionalidad nueva para volver a saltar ese flujo del planeta y entonces ya poder integrarlo. Todo puedes montarlo directamente, sácalo en fases y lo vas creando todo esto en una PR nueva para incluirlo”

### L2 — Exploration and baseline
- PR #146 and PR #145 are already merged; current main is `333367b36df2d874c690eb26fa8e2fd4e0b18f81`.
- Current Planet Factory stages publish validated WorldSpecs, not source-code PRs. #120 and #124 remain held; #124 requests an `agujero-negro`.
- The live `planet-c-review.md` already selects `copilot/gpt-6-luna`; the requested `gpt-6.1-luna` was not found in inspected main workflow sources. The new implementation workflow must use exact supported `gpt-6-luna`.
- Preserve the pre-existing `.gitignore` edit in the unrelated worktree `academyverso-2026`; implementation is isolated in this fresh worktree.
- External docs confirm GH AW supports `gpt-6-luna`; GH AW safe outputs separate agent requests from permission-controlled GitHub writes; GitHub auto-merge still waits for repository merge requirements. Links: https://github.github.io/gh-aw/reference/model-routing/ ; https://github.github.io/gh-aw/reference/safe-outputs/ ; https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-auto-merge-for-pull-requests-in-your-repository
- The merged workflow will be high-risk under CI/deploy (risk item 5); human review remains required for high/critical/unclassified generated-code PRs. Auto-merge may not bypass protections.
- #120 requests pearlescent seas, skyward waterfalls, bioluminescent forests, crystals storing light from three moons, multicolor aurora, iridescent clouds, floating particles, translucent crystal architecture, flower homes, suspended bridges, levitating cities, transparent fauna, flying jellyfish, metallic-leaved trees, musical flowers, and dream/memory-evolving landscapes.
- #124 requests an `agujero-negro` with abandoned planets and an escaped autonomous-agent narrative; local tests have rendered the black-hole/abandoned-planet portion, but the deterministic gate had not been checking narrative completeness.
- Repository-wide search found no live configured worker using `gpt-6.1-luna`; `planet-c-review.md` and its lock use `copilot/gpt-6-luna`. The new code implementation workflow will pin `copilot/gpt-6-luna` explicitly.
- Parallel writer units started: T2/T3 own `web/worlds/**`, `web/test/world-render.test.mjs`, `worker/src/worldgen/**`, build/review prompts and their locks; T4–T7 own new feature workflows, their contracts/tests/locks and any coordinator code outside those paths. The task document and Git history remain parent-owned.

### L3 — Merge-policy environment check
- Read-only GitHub repository metadata reports `allow_auto_merge: false`; `GET /branches/main/protection` returned 404. Do not change repository settings or weaken protections. The new flow must leave otherwise eligible low-risk PRs to the normal human merge path when auto-merge is unavailable; high/critical/unclassified changes always require human review.

### L4 — Renderer slice verification
- WorldSpec/render slice added bounded `forest.biome=bioluminescent`, `aurora.palette=multicolor`, and a black-hole archetype with orbiting abandoned planets. The renderer test initially could not resolve `three`; installed `three@0.170.0` with `--no-save --no-package-lock --ignore-scripts` in ignored `node_modules` (no manifest/lock edits) and then `node --test web/test/world-render.test.mjs` passed 14/14. Worker suite passed 80 tests; `web/test/world-spec.test.mjs` passed 11; syntax checks for spec/builder passed. No live GH event or production deployment was run; #120/#124 must remain held for unsupported requested details.

### L5 — Feature workflow slice verification
- Feature contracts passed 6/6; full web tests passed 67/67; Worker tests passed 80/80. `gh aw validate` passed all six changed/new Markdown workflows but reported: the existing App private key as a new restricted-secret reference in the new request workflow (same secret is already used by `cosmic-object-triage.md` and the publish job), plus Copilot-token/engine.cooldown warnings for the build/review engines. Compile/lock generation and human security review note remain pending.
- The new request path reports unsupported feature keys and creates/deduplicates a linked feature issue; triage leaves a source-preserving advisory comment; implementation requires a human `feature:approved-for-implementation` label and creates a draft PR using `copilot/gpt-6-luna`; Haiku review is a separate advisory comment on non-draft `agent-proposed` PRs.
- The risk workflow fails closed to human review and does not grant merge capability. The coordinator replay implementation was being completed; see L6 for its reconciled state and the remaining T7 limitation.

### L6 — Replay integration and merge limitation
- The deployment replay was completed in `.github/workflows/planet-factory-c.yml` and the existing coordinator, with exact merged-feature ancestry, source-body snapshot, idempotency key and prepared/complete publication receipt. The separate `planet-feature-replay.yml` was only a permanently fail-closed placeholder and contradicted the working coordinator path, so it was removed; regression coverage now asserts the real coordinator trigger.
- T7/S6 remains partial: the repository reports `allow_auto_merge=false`, and the added risk-gate workflow intentionally does not grant merge permissions. The current code does not perform path-based risk classification or automated merges; human review is the safe fallback until the repository enables protected auto-merge and a concrete, tested risk policy is approved. No settings/protections were changed.
- Deployment replay is covered by deterministic tests, but no real merged deployment or production site was exercised from this draft branch. The REST API does not document conditional issue PATCH, so the documented pre-patch hash check retains a narrow simultaneous-edit race.

### L7 — Independent verification blocker and correction
- Independent verification reproduced schema-valid, exact-digest-approved candidates for #120 and #124 omitting material user-requested details that passed the gate. The original issue intake/admission path did not deterministically preserve these known gaps as held, so S2/S3 were reopened. Correction: (1) expand deterministic preflight matchers for the actual #120/#124 requests and test that each known unsupported detail blocks publication; and (2) replace concurrent opened-event execution with a trusted GH App `planet:capability-approved` safe-output label handshake, so the existing coordinator starts only after capability intake succeeds. Unknown/unresolved descriptions remain held, and the App-authored feature-source comment carries the exact source snapshot marker for post-deployment replay.

### L8 — Recheck and final local state
- The limited independent correction recheck cleared the original blocker. Parent reran targeted gate/workflow/replay contract tests; the independent verifier also passed all three targeted probes. Full local suites: web 67/67, worker 80/80, feature-factory 6/6, planet-coordinator 44/44; Node syntax, PyYAML parse of the standard coordinator workflow, `gh aw compile`/`gh aw validate` on six AW Markdown workflows and `git diff --check` passed.
- #120/#124 are intentionally still held; only the subset explicitly represented by WorldSpec/render is implemented. No real GitHub AW event, feature issue, PR run, deployment, or live website rendering was exercised from this draft branch. Generic capability-gap recognition still depends on the intake model/catalog; deterministic matchers pin the currently known #120/#124 omissions.
- GH AW emitted four warnings: Copilot token/catalog warning for the existing build and new Haiku review workflows, plus engine cooldown metadata checks for existing build/review. The App private key is an existing repository secret reused by the new workflow through GH AW's separate safe-output job; actual GitHub App scope still requires maintainer inspection. The REST issue PATCH race remains documented in L6.

### L9 — Draft pull request
- Created/pushed feature branch `codex/planet-feature-factory` at `2642fab3368a1007c694a8061e31c215bb80f5c1` and opened draft PR [#148](https://github.com/davidop/academyverso-2026/pull/148) against `main`; GitHub confirms `isDraft=true` and reviewer request `davidop`. No merge was attempted.
