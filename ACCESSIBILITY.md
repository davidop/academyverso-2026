# Accessibility statement

Last reviewed: 2026-11-29 (initial statement proposed; no conformity assessment completed).

## Scope and commitment
Public Three.js universe, contribution form, browser UI and Slidev presentation.

We aim for WCAG 2.2 Level AA on web content and equivalent platform accessibility practices for native apps. This is a target, **not a certification or claim of conformance**. Tested assistive technologies and supported combinations are not yet established.

## Known limitations and evaluation status
Canvas navigation, keyboard equivalents, reduced motion, object descriptions and non-3D fallback; live contribution backend and slides are not covered by the initial smoke scan.
These are assessment priorities, not confirmed defects. The current conformance status is unknown. See [audit plan and evidence](docs/accessibility-audit.md).

## Reporting a barrier
Open an accessibility issue in this repository via [Issues](https://github.com/davidop/academyverso-2026/issues/new/choose). Include affected version/page, steps, expected behavior, assistive technology and browser/OS if relevant. Do not include personal data, credentials, recordings or private traces. If issue creation is unavailable, contact the repository maintainer through an existing authorized channel. Maintainers aim to acknowledge reports within 7 days, subject to availability; no resolution SLA is guaranteed.

## Contributor expectations and maintenance
New changes should preserve keyboard operation, focus, names, contrast, non-color cues, text alternatives and reduced motion. Provide automated and manual evidence as appropriate. Critical barriers should be triaged before release; maintainers review the statement at each release or at least quarterly. Automated checks are partial and do not replace manual evaluation.

Reference: [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
