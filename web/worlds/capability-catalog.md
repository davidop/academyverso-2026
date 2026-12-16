# WorldSpec V1 Capability Catalog

This catalog explains what the renderer can represent for capability-gap triage. The executable source of truth is `web/worlds/spec.mjs` (`TYPES`, `ARCHETYPES`, `FEATURES`, and `validateWorldSpec`) plus `worker/src/worldgen/foundry.mjs` (`WORLD_SCHEMA`). If this document and those files disagree, treat the request as uncertain and keep it held until the catalog is corrected.

## Supported object and visual keys

- Object types: `planeta`, `estrella`, `luna`, `agujero-negro`, `estacion`, `asteroide`.
- Archetypes: `terrestrial`, `ocean`, `volcanic`, `ice`, `star`, `moon`, `station`, `asteroid`, `black_hole`.
- Features: `ocean`, `volcano`, `floating_city`, `moon`, `dome`, `ring`, `craters`, `satellite`, `aurora`, `forest`, `crystal`, `abandoned_planets`, `information_streams`, `static_ecosystems`, `escaped_agent_trace`, `honeycomb`, `holographic-surface`, `translucent-surface`.
- Feature counts are bounded from 1 to 4. `honeycomb` must have count 1 and is valid only for planetary archetypes; it renders a static, deterministic, fixed low-density outline pattern across the sphere, using `palette.secondary` for subtle contrast. An amber honeycomb request sets a compatible amber/gold palette; unrelated amber descriptions keep the ordinary fallback palette. A ring may use the `gold` finish and `dawn` glow; a forest may use `bioluminescent` glow; an aurora may use `multicolor` glow. `abandoned_planets`, `information_streams`, `static_ecosystems`, and `escaped_agent_trace` are valid only for the `black_hole` archetype.
- The three #124 narrative keys are static decorative geometry only: `information_streams` draws curves toward the black-hole horizon; `static_ecosystems` draws small orbiting landscape/plant clusters; `escaped_agent_trace` draws broken orbital arcs as fictional imagery. They do not ingest or absorb data, learn/adapt, generate ecosystems, execute instructions, or act autonomously. The source description remains untrusted text and cannot activate behavior.
- `holographic-surface` and `translucent-surface` must appear together exactly once, only on `terrestrial`, `ocean`, `volcanic`, or `ice` archetypes. Together they add a static latitude/longitude geometric grid across the whole sphere in `palette.emissive` and apply fixed partial transparency to the dark planetary shell. The pattern density and opacity are renderer-controlled, deterministic, and quality-adaptive; no custom shaders, code, URLs, assets, or user-controlled appearance parameters are accepted. The grid covers the exterior sphere for orbital views; interior viewing and animated projection are not supported. An incomplete pair is invalid and renders neither capability.
- Rendered features by archetype (`RENDERED_FEATURES` in `web/worlds/spec.mjs`): a feature only appears if the archetype draws it, and factory specs (`validateFactorySpec`) reject any other feature. `terrestrial`, `ocean`, `volcanic`, `ice`: `ocean`, `volcano`, `floating_city`, `moon`, `dome`, `ring`, `craters`, `satellite`, `aurora`, `forest`, `crystal`, `honeycomb`. `moon`: the same list without `honeycomb`. `asteroid`: `craters`, `crystal`, `ring`, placed on the deformed rock surface. `station`: `satellite`. `black_hole`: `ring`, `abandoned_planets`, `information_streams`, `static_ecosystems`, `escaped_agent_trace`. `star`: no features. A request whose features the object type does not draw (for example volcanoes on an asteroid, or an aurora on a star) is not covered and stays held.
- Scale is limited to `small`, `standard`, or `large`. Animation is limited to `static` or `slow-orbit`. Palette and atmosphere are explicit colors and bounded numeric values.

These are static, declarative visual elements. The catalog does not promise that arbitrary prose is animated, visible, or behaviorally simulated just because a related visual feature exists.

## Known unsupported semantics from #120 and #124

Use stable lower-case kebab-case capability keys in feature requests. These examples are not schema keys:

- #120 `dream-responsive landscapes`: the environment changing in response to dreams or memories.
- #120 `upward waterfalls`: water-flow direction or fluid simulation.
- #120 `constellation fauna`: individual transparent animals with star patterns inside them.
- #120 `flying jellyfish`: distinct moving creature entities.
- #120 `metallic foliage`: a material/appearance property for tree leaves; `forest` only represents a bounded decorative forest feature.
- #124 `autonomous-agent narrative`: real agent behavior, data ingestion/absorption, learning, instruction execution, or ecosystem generation remains unsupported. The accepted static motifs `information_streams`, `static_ecosystems`, and `escaped_agent_trace` can only illustrate that story; they do not simulate its semantics.
- `translucent architecture`: only the planetary surface can be translucent; this does not change the opacity of domes, buildings, fauna, or other objects.

When a request combines supported visual keys with any unsupported or uncertain semantic requirement, it remains held as a whole; do not approve a partial object or imply the unsupported parts will render. Preserve the exact user text separately as untrusted source data.
