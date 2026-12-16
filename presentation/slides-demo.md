---
theme: default
title: 'AcademyVerso 2026: del móvil al software evolutivo'
colorSchema: dark
aspectRatio: 16/9
canvasWidth: 1280
routerMode: hash
transition: fade
layout: cover
fonts:
  sans: Host Grotesk
  serif: Unbounded
  mono: JetBrains Mono
  weights: '400,500,600,700,800'
  provider: google
---

<div class="cover-kicker">ACADEMYVERSO 2026 / DEMO EXTENDIDA</div>
<h1 class="cover-title">Del móvil<br>al software<br><span class="lime">evolutivo</span></h1>
<div class="cover-sub">Copilot, Claude, Codex y Planet Factory</div>
<div class="cover-stamp">DAVID OLIVA Y SERGIO VALVERDE</div>

<!--
00:00–00:20 · David. «En la charla creamos un universo entre todos y delegamos trabajo en agentes desde el móvil. Aquí recuperamos la demo que no pudimos completar y enseñamos cómo el producto puede evolucionar cuando alguien pide algo que aún no existe».
Pieza independiente para añadir al vídeo del evento. Duración objetivo: 10:50, incluyendo pantallas de GitHub y del universo; se puede recortar a 7 minutos omitiendo los detalles de revisión y el segundo caso retenido. Mostrar ejecuciones históricas como tales, no relanzar agentes, publicar objetos ni fusionar código durante la grabación. 
-->

---
layout: demo-space
---

<div class="kicker">01 / LA MISIÓN ORIGINAL</div>
<h1 class="headline compact">Una Issue. <span class="gradient">Tres agentes.</span></h1>
<p class="demo-intro">El encargo del evento era conectar dos mundos. Cada agente tenía un papel dentro del mismo relevo.</p>

<div class="demo-grid">
  <section><h2>Copilot · construir</h2><p>Inicia el encargo desde GitHub Mobile.</p></section>
  <section><h2>Claude · mejorar</h2><p>Continúa el trabajo en GitHub Agents.</p></section>
  <section><h2>Codex · verificar</h2><p>Revisa código, pruebas y checks.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/37">Abrir misión</a>
  <a href="https://github.com/davidop/academyverso-2026/issues/72">Ver ensayo registrado</a>
</div>

<!--
00:20–01:05 · Sergio. Abrir la Issue #37, mostrar el flujo de asignación a Copilot en móvil y el ensayo #72 (PR #73, #88 y #94). Claude y Codex se lanzan desde GitHub Agents, entorno Actions, rama demo/portal-seed-26nov. No confundir selector de modelo de chat con agente. Las PR #23–#25 son respaldos escritos con ChatGPT; no atribuirlas a los agentes ni presentar el ensayo como ejecución en directo. Frase puente: «Esto es una funcionalidad que nosotros decidimos construir. ¿Y si la necesidad nace del propio usuario?»
-->

---
layout: demo-space
---

<div class="kicker">02 / EL RESULTADO</div>
<h1 class="headline compact">Un portal entre dos mundos</h1>
<p class="demo-intro">La aplicación publicada permite seleccionar dos objetos distintos, viajar y regresar a la galaxia.</p>

<div class="demo-route" aria-label="Recorrido ilustrativo entre dos mundos">
  <div><span class="demo-planet" aria-hidden="true"></span><strong>Origen</strong></div>
  <div><span class="demo-gate" aria-hidden="true"></span><strong>Portal</strong></div>
  <div><span class="demo-planet demo-planet-dest" aria-hidden="true"></span><strong>Destino</strong></div>
</div>
<div class="demo-links">
  <a class="action-link" href="https://davidop.github.io/academyverso-2026/#universe">Abrir el universo</a>
  <a href="https://github.com/davidop/academyverso-2026/pull/22">Ver integración de referencia</a>
</div>

<!--
01:05–01:45 · David. Abrir el universo publicado y realizar un vuelo real, regresar. Comprobar antes de grabar que existen dos objetos distintos. Si se usa modo de ejemplo, decirlo y rotularlo. Si falla, mostrar clip identificado. La PR #22 es código de referencia ChatGPT, no atribuirla al relevo. Evitar esperar en pantalla a nuevos agentes. Corte: «Ahora veamos la arquitectura que hay detrás de cada planeta».
-->

---
layout: demo-space
---

<div class="kicker">03 / ARQUITECTURA DEL PRODUCTO</div>
<h1 class="headline compact">De la idea al universo</h1>
<p class="demo-intro">La Issue es el registro de la petición. El navegador no ejecuta código generado por la IA.</p>

<div class="flow" aria-label="Flujo de una solicitud de planeta">
  <div class="node"><b>Móvil o web</b><small>Descripción creativa</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>GitHub Issues</b><small>Registro trazable</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>Actions + IA</b><small>Triage y validación</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>Worker + D1</b><small>Ingesta y persistencia</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>Three.js</b><small>Universo en Pages</small></div>
</div>
<p class="demo-note">La generación de contenido y los cambios de código son dos circuitos distintos.</p>

<!--
01:45–02:30 · David. Señalar los cinco pasos. El formulario web usa un Worker con credenciales en servidor; GitHub Mobile crea la Issue. GitHub Actions aplica triage y las validaciones, Worker/D1 almacenan y Three.js renderiza en Pages. El navegador consulta periódicamente los datos, no hay garantía de latencia instantánea. Aclarar que el diagrama simplifica la topología y que no se está activando Foundry ni prometiendo despliegues adicionales.
-->

---
layout: demo-space
---

<div class="kicker">04 / EL CONTRATO</div>
<h1 class="headline compact">La IA propone. <span class="gradient">WorldSpec limita.</span></h1>
<p class="demo-intro">WorldSpec V1 define qué puede representar el motor, sin aceptar JavaScript, shaders arbitrarios ni assets externos.</p>

<div class="demo-grid">
  <section><h2>Descripción</h2><p>Planeta ámbar con dos lunas y un panal.</p></section>
  <section><h2>Contrato declarativo</h2><p>Arquetipo, paleta, semilla, features y límites.</p></section>
  <section><h2>Renderer</h2><p>Construcción procedural reproducible.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/blob/main/docs/worldgen-design.md">Ver contrato WorldGen</a>
</div>

<!--
02:30–03:10 · Sergio. Explicar la diferencia entre inventar un mundo y programar una funcionalidad. La IA propone un JSON WorldSpec validado; el renderer implementa la geometría y los límites. Si se pide algo no representable, no se inventa una equivalencia. El ejemplo del panal es el resultado después de ampliar el catálogo, no afirmar que existía antes. No afirmar que Foundry esté activado.
-->

---
layout: demo-space
---

<div class="kicker">05 / PLANET FACTORY</div>
<h1 class="headline compact">¿Y si el producto no sabe hacerlo?</h1>
<p class="demo-intro">Una petición no soportada se mantiene retenida. La factoría registra la capacidad que falta.</p>

<div class="flow" aria-label="Flujo de evolución por capacidad ausente">
  <div class="node"><b>Detectar</b><small>Brecha en WorldSpec</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>Retener</b><small>Sin publicar a medias</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>Proponer</b><small>Feature request</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>Construir</b><small>PR, CI y revisión</small></div><span class="arrow" aria-hidden="true">→</span>
  <div class="node"><b>Reprocesar</b><small>Tras despliegue y aprobación</small></div>
</div>
<p class="demo-note">Si la capacidad existe, se sigue la ruta normal de generación. Si no, el producto evoluciona con control humano.</p>

<!--
03:10–04:00 · Sergio. Explicar el ciclo: petición original, detección, issue vinculada y deduplicación, triage de feature, aprobación humana, implementación mediante PR, despliegue y replay verificado. La petición no se publica parcialmente. Los agentes no reciben permiso de merge o despliegue por detectar una brecha. Las capacidades que no son apropiadas pueden rechazarse o acotarse. Mostrar que Planet Factory orquesta el caso específico mediante GitHub Agentic Workflows.
-->

---
layout: demo-space
---

<div class="kicker">06 / CASO COMPLETADO</div>
<h1 class="headline compact">El planeta del panal ámbar</h1>
<p class="demo-intro">Una solicitud real pedía dos lunas y una geometría hexagonal que el catálogo no tenía.</p>

<blockquote class="demo-quote">«Un planeta de color ámbar con dos lunas, decorado con una estructura geométrica repetitiva de hexágonos»</blockquote>
<div class="demo-grid" style="margin-top: 20px;">
  <section><h2>Antes</h2><p>Retenido: faltaba la geometría.</p></section>
  <section><h2>Cambio</h2><p>Panal esférico estático y determinista.</p></section>
  <section><h2>Después</h2><p>Replay completado con las dos lunas.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/156">Solicitud y evidencias</a>
  <a href="https://github.com/davidop/academyverso-2026/pull/193">Implementación</a>
  <a href="https://github.com/davidop/academyverso-2026/pull/194">Corrección de replay</a>
</div>

<!--
04:00–05:20 · David. Caso central, mostrar pantallas reales: Issue #156, comentario de retención, feature #191 (y #192), PR #193 con WorldSpec y renderer, PR #194 con alcance permitido de replay. Abrir el comentario final de #156: https://github.com/davidop/academyverso-2026/issues/156#issuecomment-7465162977 y el recibo https://github.com/davidop/academyverso-2026/issues/156#issuecomment-7465162774. El recibo registra complete y el WorldSpec contiene moon count 2 y honeycomb count 1. Abrir el universo y buscar hachiLacajaambar; mostrar el panal solo si el objeto se encuentra y se ve. No confundir recibo de replay con una prueba independiente del renderer publicado. Si no aparece, usar evidencia del PR rotulada como tal. Señalar que la primera implementación necesitó corregir el parser de aprobación antes de que el replay funcionara.
-->

---
layout: demo-space
---

<div class="kicker">07 / CASO CON ALCANCE ACOTADO</div>
<h1 class="headline compact">Singularidad 404</h1>
<p class="demo-intro">La idea original describía un agente que aprendía y creaba ecosistemas. El resultado aceptado es una representación visual ficticia.</p>

<div class="demo-grid">
  <section><h2>Petición original</h2><p>Comportamiento autónomo no soportado.</p></section>
  <section><h2>Decisión</h2><p>Limitar a narrativa y motivos estáticos.</p></section>
  <section><h2>Resultado</h2><p>Corrientes de información, ecosistemas orbitales y trazos visuales.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/124">Solicitud y replay</a>
  <a href="https://github.com/davidop/academyverso-2026/pull/184">Capacidad visual</a>
</div>

<!--
05:20–06:15 · Sergio. Mostrar #124 y la feature #182. Abrir el comentario que explica qué no se implementa y después la evidencia del replay: https://github.com/davidop/academyverso-2026/issues/124#issuecomment-7459996613. La PR #184 incorporó motivos estáticos; el alcance fue aprobado y quedó vinculado a la petición modificada. No existe aprendizaje, ingestión de datos, autonomía real ni ejecución de instrucciones. Buscar Singularidad 404 en el universo solo si se verifica antes de grabar; si no, mostrar la evidencia. La lección es que entender una intención no equivale a autorizar todas sus consecuencias.
-->

---
layout: demo-space
---

<div class="kicker">08 / CASO RETENIDO</div>
<h1 class="headline compact">También debe saber decir <span class="gradient">todavía no</span></h1>
<p class="demo-intro">No todas las peticiones deben convertirse inmediatamente en código ni en un planeta publicado.</p>

<div class="demo-grid demo-grid-two">
  <section><h2>Prisma Holo QA</h2><p>Superficie holográfica y translúcida: dos capacidades pendientes.</p></section>
  <section><h2>Cascada inversa</h2><p>Prueba sintética: un océano no es una cascada que asciende.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/196">Prisma: solicitud</a>
  <a href="https://github.com/davidop/academyverso-2026/issues/197">Prisma: feature</a>
  <a href="https://github.com/davidop/academyverso-2026/issues/172">Cascada: prueba</a>
  <a href="https://github.com/davidop/academyverso-2026/issues/173">Cascada: feature</a>
</div>

<!--
06:15–07:00 · David. Abrir #196 y #197 (distinguir que Prisma es QA, no aportación de asistentes). Mostrar el comentario de retención. Si hay tiempo enseñar #172/#173, prueba sintética, y el run registrado https://github.com/davidop/academyverso-2026/actions/runs/47638789111. Un workflow exitoso no significa que la feature esté aprobada ni implementada. Estos eran sus estados al preparar el deck el 8/12/2026; reconfirmarlos antes de grabar o explicar su evolución. No relanzar ni publicar los casos de prueba.
-->

---
layout: demo-space
---

<div class="kicker">09 / CONTROL DE ENTREGA</div>
<h1 class="headline compact">El modelo no decide qué entra</h1>
<p class="demo-intro">El resultado de un agente es una propuesta. Las políticas deterministas conservan la autoridad.</p>

<div class="demo-grid">
  <section><h2>Evidencia exacta</h2><p>SHA del código, origen de checks y alcance aprobado.</p></section>
  <section><h2>Revisión independiente</h2><p>CI y revisión humana; una aprobación antigua no basta.</p></section>
  <section><h2>Fail-closed</h2><p>Si falta evidencia o hay conflicto, no avanzar.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/pull/198">Ver hardening de riesgo</a>
  <a href="https://github.com/davidop/academyverso-2026/pull/153">Ver reglas de decisión</a>
</div>

<!--
07:00–07:50 · Sergio. Abrir PR #198 y destacar CI independiente, check-app identity y aprobación humana sobre el SHA exacto. Los renombrados desde código/workflows a documentación siguen siendo de alto riesgo. La IA puede escalar el riesgo, no reducir el de las reglas deterministas. #153/#198 no habilitan auto-merge ni cambian protecciones. Diferenciar revisión agéntica de autorización. No afirmar que todo el circuito está terminado: #149 sigue abierto.
-->

---
layout: demo-space
---

<div class="kicker">10 / REVISIÓN ESTRUCTURAL</div>
<h1 class="headline compact">¿Qué ha cambiado en el sistema?</h1>
<p class="demo-intro" style="margin-top:12px">Projections v0.6.0 · replay histórico de la feature Panal (#193).</p>

<div style="display:grid;grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);gap:24px;align-items:center;margin-top:18px">
  <img src="https://raw.githubusercontent.com/davidop/academyverso-2026/fcd5fcd1f6021e76be61ef0bc7b3ed525416c900/pull/193/replay-49684576832/repository-map.dark.png" alt="Mapa real del repositorio con once cambios detectados por Projections" style="width:100%;height:315px;object-fit:contain;background:#101820;border:1px solid #536274;border-radius:8px" />
  <div>
    <h2 style="font-size:29px;margin:0 0 8px">11 cambios</h2>
    <p style="font-size:20px;margin:0 0 12px">Mapa del repositorio.</p>
    <p style="font-size:20px;margin:0 0 12px">0 en los otros tres modelos.</p>
    <p style="font-size:19px;color:var(--av-cream);margin:0">Evidencia advisory, no aprobación. No sustituye tests ni code review.</p>
  </div>
</div>
<div class="demo-links" style="margin-top:12px">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/pull/220#issuecomment-7754768673">Ver imágenes en la PR</a>
  <a href="https://github.com/davidop/academyverso-2026/actions/runs/49684576832">Evidencia CI</a>
</div>

<!--
07:50–08:40 · Sergio. Abrir la conversación de #220: PNG real incrustado con variante clara y oscura, resultado histórico de #193, no un comentario original de esa PR. Mostrar 11 cambios del repository-map, cero en los otros tres modelos, y comparar con Files changed de #193. El productor y consumidor nativos v0.6.0 están diseñados para mostrar diferencias en futuras PRs elegibles; no afirmar ejecución en vivo salvo que se haya comprobado. El revisor exact-head es independiente; Haiku, Copilot, CI y risk gate no cambian. HTML descargable como opción; la pestaña PR Artifacts está en preview y el soporte nativo de Projections aún no está publicado. No relanzar agentes.
-->

---
layout: demo-space
---

<div class="kicker">11 / VARIAS VISTAS, UN MISMO FLUJO</div>
<h1 class="headline compact">No todas las PR cambian lo mismo</h1>
<p class="demo-intro" style="margin-top:12px">Reproducciones de PRs reales con las mismas definiciones confiables.</p>

<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:26px;margin-top:18px">
  <section>
    <h2 style="font-size:23px;margin:0 0 8px">Singularidad 404 · #184</h2>
    <img src="https://raw.githubusercontent.com/davidop/academyverso-2026/65657d9c089b67d55388078569bb872ae7f6a9af/pull/184/replay-49691514987/world-capabilities.dark.png" alt="Grafo real de tres nuevas capacidades WorldSpec y sus relaciones" style="width:100%;height:230px;object-fit:contain;background:#101820;border:1px solid #536274;border-radius:8px" />
    <p style="font-size:18px;margin:8px 0">3 capacidades declaradas nuevas · 6 cambios.</p>
  </section>
  <section>
    <h2 style="font-size:23px;margin:0 0 8px">Gobernanza agéntica · #153</h2>
    <img src="https://raw.githubusercontent.com/davidop/academyverso-2026/65657d9c089b67d55388078569bb872ae7f6a9af/pull/153/replay-49691514987/agentic-workflows.dark.png" alt="Comparación real de las capacidades declaradas de workflows agénticos" style="width:100%;height:230px;object-fit:contain;background:#101820;border:1px solid #536274;border-radius:8px" />
    <p style="font-size:18px;margin:8px 0">2 cambios de agentic-workflows · 1 del coordinador.</p>
  </section>
</div>
<div class="demo-links" style="margin-top:8px;gap:18px">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/pull/222#issuecomment-7755688880">Galería en nuestra PR</a>
  <a href="https://projections.githubnext.com/">Web de Projections</a>
  <a href="https://github.com/githubnext/projections/blob/v0.6.0/docs/gallery.md">Otros renderers</a>
</div>

<!--
08:40–09:20 · Sergio. Abrir la galería #222: cinco PNG inline, sin descarga. Comparar tres cambios de capacidad de #184 con uno de #193 y las vistas de permisos/alcance declarado y coordinador en #153. No decir que las capacidades se renderizan por aparecer en el grafo: la vista custom solo lee el literal FEATURES. Los tres replays pasaron tanto en 0.6.0 como en 0.7.0-rc.3, con recuentos iguales; no es prueba de compatibilidad completa ni de PR Artifacts. Los ejemplos de bases de datos, API, dependencias e infraestructura son de la galería upstream. Si hay poco tiempo, enseñar solo las dos miniaturas y los enlaces.
-->

---
layout: demo-space
---

<div class="kicker">12 / TRAZABILIDAD</div>
<h1 class="headline compact">No basta con que el PR esté verde</h1>
<p class="demo-intro">La necesidad original debe volver al circuito de producto tras un despliegue comprobable.</p>

<div class="demo-grid">
  <section><h2>Identidad</h2><p>Issue y hash de la petición.</p></section>
  <section><h2>Entrega</h2><p>SHA del merge y del despliegue.</p></section>
  <section><h2>Replay</h2><p>Alcance aprobado, WorldSpec y recibo.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/156#issuecomment-7465162774">Abrir recibo de replay</a>
  <a href="https://github.com/davidop/academyverso-2026/pull/194">Ver alcance aprobado</a>
</div>

<!--
09:20–10:00 · David. Mostrar el replay-key del panal: feature, merge, deploy, planet, hash de origen y scope. Explicar que el recibo completo permite rastrear qué versión y autorización se usaron. Evitar enseñar el payload base64 entero, secretos, notificaciones o datos de terceros. El estado complete acredita el circuito registrado, no prueba por sí solo que la escena esté visible en todos los dispositivos.
-->

---
layout: demo-space
---

<div class="kicker">13 / CONCLUSIÓN</div>
<h1 class="headline compact">De generar mundos a <span class="gradient">evolucionar software</span></h1>
<p class="demo-intro">La misma petición puede ser contenido o revelar una nueva necesidad de producto.</p>

<div class="demo-grid">
  <section><h2>Contenido</h2><p>Generar con capacidades existentes.</p></section>
  <section><h2>Evolución</h2><p>Crear backlog cuando falta una capacidad.</p></section>
  <section><h2>Gobernanza</h2><p>Validar, aprobar, entregar y recuperar la petición.</p></section>
</div>
<div class="demo-links">
  <a class="action-link" href="https://davidop.github.io/academyverso-2026/#universe">Explorar AcademyVerso</a>
  <a href="https://github.com/davidop/academyverso-2026">Código y evidencias</a>
  <a href="https://davidop.github.io/academyverso-2026/sesion.html">Recursos de la charla</a>
</div>

<!--
10:00–10:50 · Ambos. «El móvil es la puerta de entrada; GitHub es el registro; la IA propone; los contratos y las personas ponen los límites». No es software que se modifica sin control: es una demostración de desarrollo guiado por necesidades reales y gobernado. Recapitular el panal completado, Singularidad acotada y los casos retenidos. Cerrar sobre el universo real o la diapositiva. Antes de grabar: comprobar links, dos mundos, objetos, estados de issues, navegador y audio; abrir pestañas ordenadas; ocultar credenciales y notificaciones. Rotular toda ejecución histórica, respaldo o simulación.
-->
