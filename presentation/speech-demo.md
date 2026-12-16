# AcademyVerso 2026: guion de grabación

**Del móvil al software evolutivo**

David Oliva y Sergio Valverde · Complemento al vídeo de la charla del 26/11/2026.

- [Presentación publicada](https://davidop.github.io/academyverso-2026/presentation-demo/)
- [Deck y notas de presentador](slides-demo.md)
- [Universo 3D](https://davidop.github.io/academyverso-2026/#universe)
- Duración objetivo: **10:50**, incluidas las acciones en pantalla. Versión corta: unos 7 min. Versión conversacional: 12–14 min si se amplían los detalles técnicos y se dejan respirar las demostraciones.
- Guion propuesto, no transcripción del evento. Reparto intercambiable. Las frases son locución sugerida; no hace falta memorizarlas literalmente.

## 1. Storytelling: qué queremos que recuerde quien vea el vídeo

La charla original tenía una pregunta: ¿podemos dirigir desarrollo de software desde el móvil? En esta continuación recuperamos el resultado de aquella misión, pero abrimos una segunda pregunta, más ambiciosa: **¿qué pasa cuando la necesidad de cambiar el software nace del usuario y no del equipo de desarrollo?**

El público no necesita conocer el código ni la charla de memoria. Primero mostramos algo tangible (el portal y la galaxia); luego explicamos cómo llega una descripción al universo; finalmente revelamos que una petición imposible para el catálogo actual puede originar un cambio de software gobernado.

El giro narrativo consiste en pasar de pedir a un agente que implemente una tarea conocida a detectar una necesidad de producto que todavía no está resuelta. No vendemos una IA que hace lo que quiere: demostramos un circuito en el que las personas aprueban el alcance, el código se verifica y la necesidad original se conserva hasta que se puede atender.

| Acto | Tiempo | Pregunta que responde | Prueba |
| --- | --- | --- | --- |
| I. Recuperamos la misión | 00:00–01:45 | ¿Qué queríamos demostrar en la charla? | Encargo, ensayo y portal |
| II. Abrimos la caja negra | 01:45–04:00 | ¿Cómo funciona y qué pasa cuando no puede responder? | Arquitectura, WorldSpec, Planet Factory |
| III. Lo demostramos | 04:00–07:00 | ¿Tenemos casos reales y límites? | Panal, Singularidad 404, Prisma y cascada |
| IV. Cerramos el círculo | 07:00–10:50 | ¿Cómo sabemos qué se ha aprobado y entregado? | CI, SHA, Projections, recibos, conclusión |

**Idea fuerza:** una petición puede generar contenido o revelar una nueva capacidad de producto. La IA propone; el contrato, las políticas y las personas determinan qué se puede entregar.

## 2. Speech por diapositiva

Las locuciones principales son deliberadamente compactas para reservar tiempo de navegación. Las ampliaciones son alternativas para la versión larga o para preparar respuestas. No leer las indicaciones técnicas ni los enlaces en voz alta. Las ventanas de tiempo son orientativas: ajustar tras un ensayo real.

### 01. Del móvil al software evolutivo

**00:00–00:20 | David | Apertura a cámara, después portada**

**Intención:** conectar con quien acaba de ver el evento sin volver a presentarnos.

**Locución:**

> En AcademyVerso planteamos una misión: construir y evolucionar una aplicación entre todos, utilizando agentes de IA desde el móvil. Nos quedó una parte de la demo por enseñar. Vamos a recuperarla y a contar algo más interesante: qué ocurre cuando alguien pide una funcionalidad que el producto todavía no sabe hacer.

**En pantalla:** portada. Evitar una segunda introducción de ponentes o patrocinadores; ya forman parte de la charla.

**Paso a Sergio:** «Empecemos por el encargo que planteamos aquel día».

### 02. Una Issue. Tres agentes.

**00:20–01:05 | Sergio | Del deck a GitHub**

**Intención:** mostrar que delegar no equivale a copiar código de un chat.

**Locución:**

> Partimos de una única Issue en GitHub: conectar dos mundos que habíamos creado en el universo. La idea era repartir el trabajo en tres etapas. Copilot construye la funcionalidad; Claude continúa sobre esa base y mejora la experiencia visual; Codex verifica el resultado, revisa el código y las pruebas. No son capacidades exclusivas de cada modelo, son los papeles que elegimos para este ensayo. Lo importante es que el encargo, los cambios y las comprobaciones quedan en GitHub. Aquí podéis ver el trabajo que quedó registrado. No estamos lanzando ahora los tres agentes, sino recuperando ese recorrido.

**En pantalla:** [misión #37](https://github.com/davidop/academyverso-2026/issues/37), luego [ensayo #72](https://github.com/davidop/academyverso-2026/issues/72). Mostrar en pocos segundos las PR [#73](https://github.com/davidop/academyverso-2026/pull/73), [#88](https://github.com/davidop/academyverso-2026/pull/88), [#94](https://github.com/davidop/academyverso-2026/pull/94) solo si están verificadas y abiertas de antemano.

**Ampliación opcional:** explicar dónde iniciar Copilot desde GitHub Mobile y dónde iniciar Claude/Codex en GitHub Agents, entorno Actions. La rama del ensayo fue `demo/portal-seed-26nov`. Distinguir agente de selector de modelos. Las PR de respaldo #23–#25 y la referencia #22 se prepararon con ChatGPT; no atribuirlas a nuevas ejecuciones.

**Paso a David:** «Y todo eso tiene sentido cuando podemos ver qué hace realmente el producto».

### 03. Un portal entre dos mundos

**01:05–01:45 | David | Universo 3D**

**Intención:** demostrar el resultado antes de explicar la arquitectura.

**Locución:**

> Este es el universo que utilizamos durante la sesión. Cada objeto representa una contribución. Podemos elegir un mundo como origen y otro como destino, activar el portal, viajar y regresar. Fijaos en que no estamos viendo una respuesta textual de un modelo: estamos interactuando con una funcionalidad de una aplicación. Este vuelo pertenece a la versión publicada que tenemos preparada. La pregunta ahora es: ¿cómo llega hasta aquí cada uno de los mundos que imagináis?

**Acción:** abrir el [universo](https://davidop.github.io/academyverso-2026/#universe), seleccionar dos objetos distintos, activar el portal y regresar. Mientras se ve la animación, dejar unos segundos sin locución. Si solo hay ejemplos, identificarlos; si no hay dos objetos válidos o falla el vuelo, usar clip verificado y rotulado como respaldo. [PR #22 de referencia](https://github.com/davidop/academyverso-2026/pull/22).

**Ampliación opcional:** explicar que una Issue de contribución y una Issue de desarrollo son tipos de trabajo distintos. El portal es código; los mundos son datos.

**Transición:** regresar al deck y mantener a David para el diagrama.

### 04. De la idea al universo

**01:45–02:30 | David | Diagrama de arquitectura**

**Intención:** construir un modelo mental sencillo, de izquierda a derecha.

**Locución:**

> Todo empieza con una descripción, desde GitHub Mobile o desde el formulario web. La convertimos en una Issue, que es nuestro registro trazable. A partir de ahí, GitHub Actions ejecuta los flujos de triage y validación. Cuando la petición está lista, la integración envía los datos a un Cloudflare Worker y los guarda en D1. La aplicación, que está servida en GitHub Pages, consulta esos datos y utiliza Three.js para representar el mundo. Lo importante es que no estamos ejecutando en el navegador el código que se le ocurra a la IA. La información que circula tiene un contrato. Y ese contrato nos permite separar la creatividad del usuario de los cambios en el software.

**En pantalla:** recorrer con el cursor las cinco cajas. No abrir el YAML ni los secretos.

**Ampliación opcional:** el formulario web usa credenciales de GitHub en el servidor; nunca se envían al navegador. El polling y la cola de Actions implican latencia variable. El diagrama es una simplificación del flujo, no una descripción de todas las rutas o flags de despliegue. [Diseño de WorldGen](https://github.com/davidop/academyverso-2026/blob/main/docs/worldgen-design.md).

**Paso a Sergio:** «Aquí es donde entra una de las decisiones más importantes del proyecto: WorldSpec».

### 05. La IA propone. WorldSpec limita.

**02:30–03:10 | Sergio | Contrato declarativo**

**Intención:** explicar por qué la generación de contenido no requiere generar código para cada usuario.

**Locución:**

> En lugar de pedir al modelo que escriba JavaScript para dibujar cada planeta, le pedimos una descripción estructurada, un WorldSpec. Ese contrato define el arquetipo, los colores, la semilla y las características que el motor sabe representar. El renderer conoce cómo construir esas geometrías. Así podemos validar lo que recibimos y obtener un resultado reproducible. Una descripción de un planeta no tiene permiso para convertirse en instrucciones ejecutables. Pero aparece una limitación: si el usuario pide una geometría que no existe en el catálogo, por muy bien que el modelo entienda su intención, no puede representarla correctamente.

**En pantalla:** señalar descripción, contrato y renderer. El panal es un ejemplo de capacidad ya incorporada posteriormente, no parte del catálogo inicial.

**Ampliación opcional:** no se admiten shaders o geometrías arbitrarios, scripts o recursos externos por petición. La semilla y los parámetros permiten reconstruir el resultado; la validación es un mecanismo de seguridad, no una garantía de que cualquier mundo sea visualmente idéntico en todos los dispositivos. No afirmar que Foundry esté activado.

**Transición:** «¿Qué hacemos entonces? ¿Le damos algo parecido y nos inventamos que hemos cumplido?».

### 06. ¿Y si el producto no sabe hacerlo?

**03:10–04:00 | Sergio | Momento central del storytelling**

**Intención:** revelar Planet Factory como respuesta a la pregunta anterior.

**Locución:**

> Aquí cambia la historia. En lugar de publicar un mundo a medias, detectamos la capacidad que falta y dejamos la petición original retenida. Un GitHub Agentic Workflow puede registrar una feature request vinculada a esa necesidad. A partir de ahí hay un proceso distinto: analizar el alcance, decidir si queremos incorporar esa capacidad, aprobarla e implementarla mediante una Pull Request. El código pasa por comprobaciones y revisión. Una vez integrada y desplegada la capacidad, podemos recuperar la petición original y procesarla con el nuevo catálogo. Esto es Planet Factory. Fijaos en la diferencia: el usuario no está programando directamente nuestra aplicación. Su necesidad alimenta un proceso gobernado de evolución del producto. Vamos a verlo con ejemplos, porque es donde se entiende de verdad.

**En pantalla:** señalar cada etapa en orden. Insistir en que las aprobaciones no son opcionales y que una feature puede ser rechazada, acotada o seguir pendiente.

**Ampliación opcional:** distinguir el triage de solicitudes del flujo de diseño, construcción y revisión de Planet Factory. La feature request se vincula a la Issue y a su cuerpo; no es una orden directa de implementación. La deduplicación, las evidencias exactas y la recuperación posterior son parte del diseño. No confundir GitHub Agentic Workflows con los coding agents utilizados en el relevo de la misión.

**Paso a David:** «David, enséñanos el caso en el que ese círculo sí se ha podido cerrar».

### 07. El planeta del panal ámbar

**04:00–05:20 | David | Caso principal: petición, entrega y replay**

**Intención:** enseñar la cadena completa con una necesidad fácil de comprender.

**Locución:**

> Una de las peticiones describía un planeta ámbar con dos lunas y una estructura repetitiva de hexágonos, como un panal de abejas. El color y las lunas sí existían en el catálogo. La estructura de panal, no. En lugar de eliminar esa parte y entregar un planeta que no cumplía la descripción, el sistema retuvo la solicitud y registró la funcionalidad que faltaba. Aquí está la petición vinculada. Después se incorporó al WorldSpec y al renderer una geometría esférica estática y determinista. Hubo incluso una corrección adicional para que el flujo pudiera recuperar esa petición con su alcance aprobado. Y aquí vemos el recibo del reprocesamiento completado. Lo interesante es que no hemos resuelto solamente un planeta: hemos añadido una capacidad reutilizable al producto, conservando las dos lunas que se habían pedido al principio.

**Acciones en pantalla (preabrir pestañas):**

1. 04:00–04:20: [Issue #156](https://github.com/davidop/academyverso-2026/issues/156), descripción y [comentario de retención](https://github.com/davidop/academyverso-2026/issues/156#issuecomment-7462486889).
2. 04:20–04:40: [feature #191](https://github.com/davidop/academyverso-2026/issues/191) y [PR #193](https://github.com/davidop/academyverso-2026/pull/193). Mostrar el título y el cambio en el catálogo, no todo el diff.
3. 04:40–04:55: [PR #194](https://github.com/davidop/academyverso-2026/pull/194) y [recibo](https://github.com/davidop/academyverso-2026/issues/156#issuecomment-7465162774). Señalar `state: complete`.
4. 04:55–05:20: buscar hachiLacajaambar en el universo y enseñar el panal y las lunas si se verifican. Si no está visible, enseñar el [WorldSpec registrado](https://github.com/davidop/academyverso-2026/issues/156#issuecomment-7465162977) y explicar qué evidencia tenemos y cuál no.

**Ampliación opcional:** la geometría combina hexágonos y pentágonos para cubrir una esfera, con densidad y alcance acotados. La PR #194 corrige el perfil de aprobación del replay, no autoriza geometría arbitraria. El contrato contiene una feature `honeycomb` y dos lunas. El recibo no sustituye la comprobación visual de la web. No afirmar que todo se hizo en una sola ejecución autónoma ni atribuir la implementación a un modelo sin evidencia.

**Paso a Sergio:** «Este caso era bastante claro. Pero hay peticiones que necesitan una decisión de producto, no solo código».

### 08. Singularidad 404

**05:20–06:15 | Sergio | Caso de alcance acotado**

**Intención:** demostrar que la evolución tiene límites semánticos y de seguridad.

**Locución:**

> Este segundo ejemplo es muy distinto. Se pedía un agujero negro relacionado con un agente que escapaba de sus instrucciones, absorbía información, aprendía y generaba ecosistemas. Podíamos representar la historia, pero no teníamos ni queríamos introducir todos esos comportamientos reales en el motor. La petición se mantuvo retenida mientras se aclaraba el alcance. Lo que se incorporó fueron corrientes visuales de información, pequeños ecosistemas orbitales estáticos y trazos de esa historia ficticia. Con ese alcance visual aprobado, la solicitud pudo reprocesarse. No hay un agente que aprende o se escapa dentro del planeta. La lección es que entender la intención de una persona no significa implementar literalmente cualquier comportamiento que describa. También hay decisiones de producto y seguridad.

**En pantalla:** [Issue #124](https://github.com/davidop/academyverso-2026/issues/124), [feature #182](https://github.com/davidop/academyverso-2026/issues/182), [PR #184](https://github.com/davidop/academyverso-2026/pull/184), [explicación del límite](https://github.com/davidop/academyverso-2026/issues/124#issuecomment-7457728981), [resultado registrado](https://github.com/davidop/academyverso-2026/issues/124#issuecomment-7459996613). Elegir dos o tres pantallas, no leer todas.

**Ampliación opcional:** el WorldSpec registrado incluye `information_streams`, `static_ecosystems` y `escaped_agent_trace`. Es narrativa visual, no ingestión de datos, aprendizaje, ejecución de instrucciones ni autonomía. Si se enseña la galaxia, verificar antes que el objeto está visible.

**Paso a David:** «¿Y si ni siquiera hemos decidido implementar la capacidad?».

### 09. También debe saber decir todavía no

**06:15–07:00 | David | Casos de espera**

**Intención:** mostrar que una ejecución exitosa también puede significar una retención correcta.

**Locución:**

> No todas las peticiones llegan a publicarse. En esta prueba de QA pedimos una superficie holográfica y translúcida. El sistema detectó que faltaban ambas capacidades y abrió una petición vinculada, manteniendo el planeta en espera. Tenemos otra prueba sintética: un mundo con cascadas que ascienden. Un océano no es una cascada invertida, aunque el modelo pudiera intentar hacer esa aproximación. En los dos casos lo valioso es precisamente que no inventamos un resultado. Un workflow puede terminar bien porque ha detectado una limitación y la ha registrado. Eso no quiere decir que la funcionalidad esté implementada o aprobada.

**En pantalla:** [Prisma #196](https://github.com/davidop/academyverso-2026/issues/196) y [feature #197](https://github.com/davidop/academyverso-2026/issues/197). Si cabe, [cascada #172](https://github.com/davidop/academyverso-2026/issues/172), [feature #173](https://github.com/davidop/academyverso-2026/issues/173) y [run registrado](https://github.com/davidop/academyverso-2026/actions/runs/47638789111).

**Nota de grabación:** estados descritos a 8/12/2026; reconfirmarlos antes de grabar. Si alguno ha evolucionado, explicarlo con la evidencia histórica, no afirmar que sigue abierto sin comprobar. Son pruebas, no atribuirlas a asistentes. No relanzar ni publicar los casos.

**Paso a Sergio:** «Esto funciona porque hemos puesto límites no solo a lo que se genera, también a cómo cambia el código».

### 10. El modelo no decide qué entra

**07:00–07:50 | Sergio | Gobernanza**

**Intención:** trasladar el ejemplo al desarrollo empresarial.

**Locución:**

> Si una aplicación va a evolucionar a partir de peticiones, no podemos dejar que el mismo modelo que propone el cambio decida si es seguro incorporarlo. Por eso separamos la revisión agéntica de las políticas de entrega. Por ejemplo, comprobamos que los checks corresponden al commit exacto y a la identidad esperada, exigimos CI independiente y, en el gate reforzado, una aprobación humana sobre esa revisión concreta. Una aprobación anterior no vale automáticamente para código nuevo. El modelo puede elevar el riesgo, pero no rebajar el que determinan las reglas. Si falta evidencia, el proceso se bloquea. No es una IA que se concede permiso para modificar producción: es un flujo de desarrollo con controles explícitos.

**En pantalla:** [PR #198](https://github.com/davidop/academyverso-2026/pull/198) y, si hay tiempo, [PR #153](https://github.com/davidop/academyverso-2026/pull/153). Señalar la aprobación exact-head y los checks independientes.

**Ampliación opcional:** explicar con un ejemplo: mover un fichero de código a una ruta de documentación no debe convertirlo en un cambio de bajo riesgo. Un check con el nombre esperado no basta si su emisor no es de confianza. La política no habilita auto-merge ni cambia protecciones del repositorio. La [issue #149](https://github.com/davidop/academyverso-2026/issues/149) seguía abierta al preparar este guion; no presentar el sistema como arquitectura finalizada.

**Paso a David:** «Y hay un último detalle: integrar una PR no significa que la necesidad original se haya resuelto».

### 11. ¿Qué ha cambiado en el sistema?

**07:50–08:40 | Sergio | Revisión estructural con Projections**

**Intención:** mostrar evidencia visual real de una PR generada por la factoría, sin descargar un archivo ni usar otro LLM para interpretar el diff.

**Locución:**

> Además de revisar el código y ejecutar los tests, hay otra pregunta: ¿qué ha cambiado realmente en el sistema? Hemos probado GitHub Next Projections con la feature del panal. En esta reproducción histórica, usando los commits originales de la PR, detectó once modificaciones en el mapa del repositorio. Los otros tres modelos no mostraron cambios. Aquí tenéis la comparación directamente en la conversación de GitHub, no hace falta descargar nada para verla. Es una forma adicional de orientar la revisión, no una prueba de que el comportamiento sea correcto. Conservamos Haiku, Copilot, los tests y el gate de riesgo. El HTML interactivo queda como opción para explorar más. A futuro queremos llevarlo también a la nueva pestaña Artifacts de GitHub.

**En pantalla:** [comentario con PNG real](https://github.com/davidop/academyverso-2026/pull/220#issuecomment-7754768673) en la PR de integración #220, [PR histórica del panal #193](https://github.com/davidop/academyverso-2026/pull/193), [run v0.6.0](https://github.com/davidop/academyverso-2026/actions/runs/49684576832). Mostrar primero la imagen y después el diff de código; no abrir el ZIP salvo que alguien quiera explorar el HTML. Si no carga la imagen, usar el PNG del slide o el artefacto descargado antes de grabar.

**Límites:** es un replay posterior con definiciones confiables actuales, no la revisión original de #193. La comparación nativa usa el merge commit; el revisor independiente compara base y HEAD exactos. La nueva integración no demuestra por sí sola el disparo de eventos de cada PR de agente. Verificar el estado antes de grabar. No anunciar soporte publicado para PR Artifacts de Projections ni usar sus PRs upstream sin release.

**Transición:** «Y cada tipo de cambio necesita una vista distinta».

### 12. No todas las PR cambian lo mismo

**08:40–09:20 | Sergio | Galería de vistas**

**Locución:**

> Y no tiene sentido utilizar siempre el mismo diagrama. En la PR de Singularidad 404 podemos ver tres capacidades nuevas del contrato WorldSpec. En la del panal, una. Si cambiamos cómo se gobiernan los agentes, nos interesa otra vista: qué herramientas y alcance declaran los workflows y cómo cambia su coordinación. Hemos reproducido tres PRs históricas con las dos versiones, 0.6.0 y la release candidate 0.7.0-rc.3. La galería oficial también tiene ejemplos de API, dependencias, bases de datos e infraestructura. Elegimos la vista según lo que queremos revisar.

**En pantalla:** [galería propia con PNG inline](https://github.com/davidop/academyverso-2026/pull/222#issuecomment-7755688880) y [galería oficial](https://github.com/githubnext/projections/blob/v0.6.0/docs/gallery.md), [web](https://projections.githubnext.com/). La [CI](https://github.com/davidop/academyverso-2026/actions/runs/49691514987) pasó en ambas versiones. No abrir descargas salvo para enseñar HTML. El extractor de capacidades solo lee declaraciones; no acredita el renderer de Three.js ni el comportamiento. No afirmar que la RC incorpora PR Artifacts: ese soporte sigue en PRs upstream.

**Paso a David:** «Y aunque podamos revisar mejor lo que ha cambiado, integrar código no significa que la necesidad original se haya resuelto».

### 13. No basta con que el PR esté verde

**09:20–10:00 | David | Recibo de replay**

**Intención:** cerrar la cadena entre una petición y su entrega, no solo el ciclo de código.

**Locución:**

> Volvamos al panal. Este es el recibo que relaciona la feature, el commit de integración, el despliegue, la petición original y el alcance que se aprobó. Así podemos saber qué se recuperó y bajo qué versión del producto. A esto lo llamamos replay: no perdemos la necesidad inicial cuando creamos una tarea de desarrollo. Después del despliegue, vuelve al circuito con sus condiciones verificadas. Una PR verde es una parte del camino; también necesitamos comprobar qué se entregó y si la solicitud se puede satisfacer. El recibo registra ese proceso, y la aplicación nos permite comprobar el resultado visual.

**En pantalla:** [recibo #156](https://github.com/davidop/academyverso-2026/issues/156#issuecomment-7465162774). Señalar `replay-key`, `state: complete` y la relación feature/merge/deploy/planet/scope. No desplazarse por el payload base64 entero.

**Ampliación opcional:** los hashes ayudan a detectar que el cuerpo o el alcance cambiaron; el replay usa referencias y evidencias concretas, no una aprobación genérica. Un registro completado no equivale a una comprobación independiente del renderer, ni acredita por sí solo todos los entornos.

**Transición:** «Ya tenemos los dos circuitos: generar contenido y evolucionar el código».

### 14. De generar mundos a evolucionar software

**10:00–10:50 | Ambos | Cierre a dos voces**

**Intención:** que el espectador recuerde el patrón y sepa trasladarlo a otro producto.

**Locución de Sergio:**

> Si os quedáis con una idea de esta demo, que sea esta: no es lo mismo generar contenido con las capacidades de una aplicación que detectar que esa aplicación necesita una capacidad nueva. En el primer caso validamos y generamos. En el segundo podemos transformar una necesidad real en una propuesta de desarrollo, sin saltarnos las decisiones de producto, revisión y seguridad.

**Locución de David:**

> El panal nos enseña cómo cerrar ese ciclo; Singularidad 404, cómo acotar una intención; y las pruebas retenidas, cómo reconocer que todavía no podemos ofrecer algo. El móvil es una puerta de entrada, GitHub conserva el trabajo y la IA ayuda a ejecutarlo, pero los contratos, las políticas y las personas siguen poniendo los límites.

**Sergio, cierre:**

> El universo es el ejemplo. Lo interesante es el patrón de desarrollo que podemos aplicar a otros productos. Tenéis el código, las Issues y las evidencias disponibles para explorarlo. Muchas gracias.

**En pantalla:** dejar el último slide unos segundos, con [universo](https://davidop.github.io/academyverso-2026/#universe), [repositorio](https://github.com/davidop/academyverso-2026) y [recursos](https://davidop.github.io/academyverso-2026/sesion.html). Evitar promesas de autonomía total o de que cualquier petición se vaya a implementar.

## 3. Mapa mental para ensayar sin leer

Recordad seis imágenes en orden, como estaciones del viaje:

1. **Móvil:** una Issue, tres agentes, una misión.
2. **Portal:** el trabajo se convierte en funcionalidad real.
3. **Plano del universo:** Issue, Actions, Worker, D1, Three.js y WorldSpec.
4. **Taller:** si falta una capacidad, retener, proponer, aprobar, construir, desplegar y recuperar.
5. **Tres señales:** panal completado; Singularidad con alcance acotado; Prisma/cascada retenidos.
6. **Pasaporte:** evidencia exacta, aprobación y replay. El mundo es el ejemplo; el patrón es la innovación.

**Puentes entre ponentes:** Sergio entrega la misión a David; David explica el producto; Sergio descubre el contrato y el taller; David demuestra el panal; Sergio introduce límites; David muestra retenciones; Sergio explica gobernanza y revisión estructural; David cierra la trazabilidad; ambos concluyen.

## 4. Versión corta y versión larga

| Bloque | Corta (~7 min) | Base (10:50) |
| --- | --- | --- |
| Misión y vuelo | 1:15 | 1:45 |
| Arquitectura, contrato, factoría | 1:30 | 2:15 |
| Panal | 1:10 | 1:20 |
| Singularidad | 0:45 | 0:55 |
| Prisma/cascada | 0:35 | 0:45 |
| Gobernanza y replay | 1:10 | 1:30 |
| Projections (replay histórico) | Opcional | 0:50 |
| Galería de vistas | Opcional | 0:40 |
| Cierre | 0:35 | 0:50 |

En versión corta, omitir las pantallas de respaldo de agentes, mostrar Prisma sin navegar al caso de cascada y explicar el recibo durante el panal. No eliminar la distinción entre contenido y código ni la aprobación humana. Para la versión larga, usar las ampliaciones de cada escena, con espacio para el vuelo y la navegación. No rellenar tiempo esperando ejecuciones nuevas.

## 5. Checklist antes de grabar

- [ ] Abrir [deck de grabación](https://davidop.github.io/academyverso-2026/presentation-demo/) y verificar sus 14 escenas.
- [ ] Abrir [PR #220 con el PNG incrustado](https://github.com/davidop/academyverso-2026/pull/220#issuecomment-7754768673) y [run histórico](https://github.com/davidop/academyverso-2026/actions/runs/49684576832); verificar imagen y guardar un respaldo local. No presentar el replay como una PR nueva.
- [ ] Ensayar con cronómetro; ajustar los tramos según la velocidad de locución y navegación real.
- [ ] Abrir las pestañas de GitHub en el orden de los casos; ajustar zoom para que se lean los fragmentos.
- [ ] Verificar dos mundos disponibles, vuelo y regreso; buscar el panal y Singularidad 404. Preparar respaldo identificado si algo no está disponible.
- [ ] Confirmar estados vigentes de #196/#197, #172/#173 y #149. Las ejecuciones históricas conservan su propio contexto.
- [ ] Probar captura del móvil, pantalla y audio. Desactivar notificaciones y ocultar secretos, credenciales y datos innecesarios.
- [ ] Acordar reparto, palabra de paso y qué persona controla pantalla. No hablar simultáneamente.
- [ ] Etiquetar en edición cualquier ensayo previo, clip de respaldo, ejecución histórica o caso sintético.
- [ ] No iniciar agentes, aprobar features, fusionar código ni publicar casos durante esta grabación.

**Criterio de éxito:** al terminar, quien vea el vídeo puede explicar con sus palabras los dos circuitos, identificar un caso completado y uno retenido, y entender por qué la IA no tiene la autoridad final de entrega.

## 6. Referencias y límites

Este guion se apoya en el deck de 14 escenas, el README, las Issues/PRs enlazadas y las evidencias de replay registradas. El estado de GitHub Pages del merge de la PR #199 se comprobó como exitoso el 8/12/2026. Esto no sustituye un ensayo visual a 1280 × 720 ni una prueba del estado actual de los objetos en D1. No se afirman costes, tiempos de ejecución, adopción o autonomía completa sin evidencia.

Prepared with ChatGPT; pendiente de ensayo y revisión por David y Sergio.
