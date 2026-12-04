# WorldSpec V1 Capability Catalog

This catalog explains what the renderer can represent for capability-gap triage. The executable source of truth is `web/worlds/spec.mjs` (`TYPES`, `ARCHETYPES`, `FEATURES`, and `validateWorldSpec`) plus `worker/src/worldgen/foundry.mjs` (`WORLD_SCHEMA`). If this document and those files disagree, treat the request as uncertain and keep it held until the catalog is corrected.

## Supported object and visual keys

- Object types: `planeta`, `estrella`, `luna`, `agujero-negro`, `estacion`, `asteroide`.
- Archetypes: `terrestrial`, `ocean`, `volcanic`, `ice`, `star`, `moon`, `station`, `asteroid`, `black_hole`.
- Features: `ocean`, `volcano`, `floating_city`, `moon`, `dome`, `ring`, `craters`, `satellite`, `aurora`, `forest`, `crystal`, `abandoned_planets`.
- Feature counts are bounded from 1 to 4. A ring may use the `gold` finish and `dawn` glow; a forest may use `bioluminescent` glow; an aurora may use `multicolor` glow. Abandoned planets are valid only for the `black_hole` archetype.
- Scale is limited to `small`, `standard`, or `large`. Animation is limited to `static` or `slow-orbit`. Palette and atmosphere are explicit colors and bounded numeric values.

These are static, declarative visual elements. The catalog does not promise that arbitrary prose is animated, visible, or behaviorally simulated just because a related visual feature exists.

## Known unsupported semantics from #120 and #124

Use stable lower-case kebab-case capability keys in feature requests. These examples are not schema keys:

- #120 `dream-responsive landscapes`: the environment changing in response to dreams or memories.
- #120 `upward waterfalls`: water-flow direction or fluid simulation.
- #120 `constellation fauna`: individual transparent animals with star patterns inside them.
- #120 `flying jellyfish`: distinct moving creature entities.
- #120 `metallic foliage`: a material/appearance property for tree leaves; `forest` only represents a bounded decorative forest feature.
- #124 `autonomous-agent narrative`: an agent escaping, interpreting the information paradox, or communicating a story. A black-hole archetype and decorative `abandoned_planets` do not represent this narrative behavior.

When a request combines supported visual keys with any unsupported or uncertain semantic requirement, it remains held as a whole; do not approve a partial object or imply the unsupported parts will render. Preserve the exact user text separately as untrusted source data.
