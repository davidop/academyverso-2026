# AcademyVerso — diseño WorldGen

Objetivo: interpretación declarativa de mundos 3D mediante Microsoft Foundry y render procedural Three.js. El cliente usa Three.js vanilla desde CDN, sin React.

WorldSpecV1 contiene schemaVersion, seed, archetype, palette, features, atmosphere y animation. `scale` es opcional para conservar compatibilidad con especificaciones persistidas anteriores; sus únicos valores son `small`, `standard` y `large` (las especificaciones antiguas se renderizan como `standard`). El fallback asigna esos valores de forma determinista. `craters` es una feature cerrada con conteo de 1 a 4 y se renderiza determinísticamente en planetas, lunas y asteroides: cada cráter es un fondo oscuro con un borde más claro, apoyado sobre la superficie y repartido alrededor del cuerpo cerca del ecuador; conteos fuera del límite no se aceptan como WorldSpec. `honeycomb` acepta exactamente una feature y solo en arquetipos planetarios; el renderer crea una decoración estática y determinista de densidad baja y fija sobre la esfera, con trazos sutiles usando la paleta secundaria declarada. No admite parámetros de geometría o densidad.

La respuesta strict de Foundry requiere todas las propiedades declaradas: las propiedades opcionales del contrato (`scale`, `glow`, `finish`) usan `null` como ausencia. El validador web admite esos `null` y también la omisión de esos campos en WorldSpecs persistidos anteriores. `glow=dawn` y `finish=gold` solo son válidos en anillos; `glow=bioluminescent` solo en bosques y `glow=multicolor` solo en auroras. `abandoned_planets` admite de 1 a 4 esferas orbitales apagadas únicamente en el arquetipo de agujero negro. Son efectos geométricos explícitos: los cristales no modelan almacenamiento de luz lunar y el efecto no convierte narrativas en capacidades renderizadas.

`web/worlds/spec.mjs` implementa el contrato, la validación estricta y un fallback determinista para objetos de D1 sin especificación persistida. Para agujeros negros, `information_streams`, `static_ecosystems` y `escaped_agent_trace` son claves visuales cerradas (conteos de 1 a 4): curvas estáticas hacia el horizonte, pequeños hábitats orbitales con vegetación y arcos orbitales interrumpidos de ficción, respectivamente. Son motivos geométricos, no absorción/ingesta de datos, aprendizaje, creación de ecosistemas, escape, ejecución de instrucciones ni autonomía; el texto descriptivo no puede activar comportamiento. `abandoned_planets` sigue representando solo esferas apagadas. La factoría solo debe declarar listo un objeto cuando el contrato cubre todos sus requisitos visuales aceptados; paisajes oníricos, cascadas ascendentes y fauna/arquitectura fantástica no se infieren de los efectos visuales cercanos y permanecen sin soporte explícito.

Para #197, `holographic-surface` y `translucent-surface` forman un par requerido, una entrada de cada una, permitido solo en arquetipos `terrestrial`, `ocean`, `volcanic` e `ice`. El renderer combina un patrón geométrico estático y determinista de líneas de latitud/longitud sobre toda la esfera con transparencia parcial fija del material base; el patrón se reduce con el nivel de calidad. No hay proyección animada, controles de densidad, shaders ni activos externos. Una especificación parcial o ubicada en otro arquetipo se rechaza para impedir el render parcial.

Reglas:
- Mantener Issues → Actions/HMAC → Worker/D1 → /api/objects → Three.js.
- No ejecutar scripts, shaders o URLs proporcionados por IA.
- Implementar detalles tridimensionales visibles, no simples variaciones de color.
- Conservar el control de cámara, fichas, móvil y prefers-reduced-motion.
- Mantener el circuito anterior y feature flags hasta el ensayo físico del 25 de noviembre.
- Instalar skills externas de manera selectiva y con revisión de licencias/permisos.

Prueba: node --test web/test/world-spec.test.mjs.
