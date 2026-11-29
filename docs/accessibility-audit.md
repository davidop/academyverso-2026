# Accessibility audit and evidence register

Baseline inventory: 2026-11-29; source ref 64b63eab90fbe76fe314c48a3c9564c3c9eee5e7.

- Scope: Public Three.js universe, contribution form, browser UI and Slidev presentation.
- Verified inventory: `web/index.html`
- Initial conformance: **unknown**. No manual assistive-technology tests or browser results recorded as of proposal.
- Priority assessment: Canvas navigation, keyboard equivalents, reduced motion, object descriptions and non-3D fallback; live contribution backend and slides are not covered by the initial smoke scan.

## Acceptance matrix

| Check | Method | Initial status |
| --- | --- | --- |
| Policy, reporting and ownership | CI structure check | Pending CI |
| Semantic labels, contrast and HTML rules | axe in Chromium, initial local routes only | Pending |
| Keyboard / focus order and no trap | Manual keyboard test or native accessibility navigation | Pending |
| Screen reader and text scaling | NVDA/VoiceOver or TalkBack, record OS/version | Pending |
| Motion, non-color cues, alternatives | Manual evaluation including reduced motion | Pending |
| Critical user journeys | Manual task-based review using synthetic data | Pending |

## CI and release gate
The separate accessibility baseline workflow enforces existence of the policy sections. It also runs axe on the listed local HTML entry points with external requests blocked; incomplete rendering and blocked assets limit coverage. Findings are reported in JSON and are initially non-blocking to establish a baseline. Existing workflows are unchanged. Review actual artifacts and classify findings before introducing a regression threshold; do not mark a release accessible solely from a green workflow. Keep reports free of secrets and private data.

For every subsequent evaluation record date, commit, test environment, exact scope, findings, manual result, issue links and remediation verification. Escalate critical issues and document exceptions with owner and review date.
