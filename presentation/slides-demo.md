---
theme: default
title: 'AcademyVerso 2026: modo demo'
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

<div class="cover-kicker">ACADEMYVERSO 2026 / MODO DEMO</div>
<h1 class="cover-title">Un portal<br>desde el <span class="lime">móvil</span></h1>
<div class="cover-sub">Copilot, Claude y Codex</div>
<div class="cover-stamp">DAVID OLIVA Y SERGIO VALVERDE</div>


<!--
David abre (10 s): «Vamos a dirigir desde el móvil el trabajo para conectar dos mundos. Al final cruzaremos el portal».
Pieza independiente para añadir a la grabación. Duración orientativa: 3 minutos más 45 segundos opcionales.
Si editáis el vídeo, recortad las esperas y señalad qué es un ensayo o un respaldo. No presentéis un montaje como una ejecución nueva.
-->

---
layout: demo-space
---

<div class="kicker">01 / RELEVO DE AGENTES</div>
<h1 class="headline">Una sola Issue para el relevo</h1>
<p class="demo-intro">La #37 reúne la misión en GitHub. Cada agente continúa el trabajo del anterior en la rama de ensayo.</p>

<div class="demo-grid">
  <section><h2>01. Copilot</h2><p>Construye el portal. El relevo arranca en GitHub Mobile.</p></section>
  <section><h2>02. Claude</h2><p>Mejora la iluminación y las partículas.</p></section>
  <section><h2>03. Codex</h2><p>Verifica el cambio con pruebas y revisa CI.</p></section>
</div>

<p class="demo-note">Claude y Codex: pestaña Agents de GitHub, entorno Actions.</p>
<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/37">Abrir misión #37</a>
  <a href="https://github.com/davidop/academyverso-2026/issues/72">Ver ensayo #72</a>
</div>

<!--
75–90 s. David abre #37 y muestra Copilot en GitHub Mobile. Sergio enseña el relevo a Claude en GitHub Agents, entorno Actions y rama demo/portal-seed-26nov. David muestra Codex por la misma vía y abre los checks del ensayo.
En #72 se usaron las PR #73, #88 y #94. Si enseñáis los respaldos #23–#25, decid que se prepararon con ChatGPT. No asignéis Claude desde el panel de asignados de la Issue. No hace falta abrir PR, fusionar ni relanzar workflows durante esta grabación.
-->

---
layout: demo-space
---

<div class="kicker">02 / UNIVERSO 3D</div>
<h1 class="headline">El vuelo entre dos mundos</h1>
<p class="demo-intro">Elegimos origen y destino, cruzamos el portal y volvemos a la galaxia.</p>

<div class="demo-route" aria-label="Recorrido ilustrativo entre dos mundos">
  <div><span class="demo-planet" aria-hidden="true"></span><strong>Marea Azul</strong></div>
  <div><span class="demo-gate" aria-hidden="true"></span><strong>Portal</strong></div>
  <div><span class="demo-planet demo-planet-dest" aria-hidden="true"></span><strong>Segundo mundo</strong></div>
</div>

<div class="demo-links">
  <a class="action-link" href="https://davidop.github.io/academyverso-2026/#universe">Abrir el universo</a>
  <a href="https://github.com/davidop/academyverso-2026/issues/130">Ver Marea Azul #130</a>
</div>

<!--
Sergio toma el control (45–60 s): abre Universo, selecciona dos mundos distintos, activa el portal, deja que se vea el destino y pulsa Regresar.
Comprobad la tarjeta de Marea Azul y el segundo mundo justo antes de grabar. Si no hay dos en el universo, usad el modo de ejemplo y nombradlo como tal. Si la web falla, usad un clip disponible del vuelo y rotuladlo.
El vuelo muestra la versión estable (PR #22). No atribuir el despliegue a una ejecución nueva ni a las PR de referencia ChatGPT como si fueran trabajo de los tres agentes.
-->

---
layout: demo-space
---

<div class="kicker">03 / PRUEBA OPCIONAL</div>
<h1 class="headline">¿Y si pedimos una cascada que suba?</h1>
<p class="demo-intro">Una solicitud de prueba plantea algo que el generador aún no admite.</p>
<blockquote class="demo-quote">«Un planeta con cascadas que ascienden al cielo»</blockquote>

<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/172">Abrir solicitud de prueba #172</a>
</div>

<!--
David abre los 45 s opcionales. Aclarad que #172 es una prueba sintética, no una aportación de asistentes. Si se omite este bloque, saltad a la diapositiva 6.
-->

---
layout: demo-space
---

<div class="kicker">03 / RESULTADO DE LA PRUEBA</div>
<h1 class="headline">La solicitud quedó en espera</h1>
<p class="demo-intro">El flujo registró la capacidad que faltaba y no publicó un mundo a medias.</p>

<div class="demo-grid">
  <section><h2>#172: en espera</h2><p>El planeta solicitado no se publicó.</p></section>
  <section><h2>#173: capacidad pendiente</h2><p>El flujo abrió una solicitud vinculada.</p></section>
  <section><h2>5 de 5 tareas</h2><p>La ejecución terminó correctamente, sin aprobar el cambio.</p></section>
</div>

<div class="demo-links">
  <a class="action-link" href="https://github.com/davidop/academyverso-2026/issues/173#issuecomment-7455960016">Ver registro #173</a>
  <a href="https://github.com/davidop/academyverso-2026/actions/runs/47638789111">Ver ejecución en GitHub Actions</a>
</div>

<!--
Sergio (30–35 s): mostrar planet:held en #172, abrir #173 y enseñar que el resultado fue orientativo y mantuvo la espera.
Las cinco tareas terminaron correctamente. Eso no significa que la cascada esté implementada ni que se haya aprobado publicarla. Usar la ejecución existente, sin relanzar.
-->

---
layout: demo-space
---

<div class="kicker">04 / RECURSOS</div>
<h1 class="headline">De la misión al resultado</h1>
<p class="demo-intro">La Issue permite seguir el trabajo. El portal muestra la versión publicada.</p>

<div class="demo-grid demo-grid-two">
  <section>
    <h2>La misión y sus cambios</h2>
    <p><a href="https://github.com/davidop/academyverso-2026/issues/37">Ver la Issue #37</a></p>
    <p><a href="https://github.com/davidop/academyverso-2026">Abrir el repositorio</a></p>
  </section>
  <section>
    <h2>El portal en el universo</h2>
    <p><a href="https://davidop.github.io/academyverso-2026/#universe">Explorar el universo</a></p>
  </section>
</div>

<p class="demo-note">David Oliva y Sergio Valverde</p>

<!--
Despedida (10 s): «Si queréis seguir el trabajo, todo empieza en la Issue #37. Y si queréis probar el resultado, abrid el universo».
Antes de grabar: abrir la misión y los checks, tener dos mundos listos, y preparar #172, #173 y el run si se incluye el cierre opcional. Activar No molestar y ocultar notificaciones, credenciales y datos de asistentes.
-->
