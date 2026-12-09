# AcademyVerso — presentación interactiva con Slidev

Presentación oficial de la sesión «Programa con IA desde tu móvil: GitHub Copilot, Claude y Codex», con David Oliva y Sergio Valverde. Academyverso 2026 · 26 de noviembre · 15:00–15:55.

## Enlaces

- Presentación: https://davidop.github.io/academyverso-2026/presentation/
- Galaxia: https://davidop.github.io/academyverso-2026/
- Crear mundo: https://github.com/davidop/academyverso-2026/issues/new?template=crear-objeto.yml
- Código: https://github.com/davidop/academyverso-2026

## Desarrollo local

Requiere Node.js 22.12+ y npm.

1. cd presentation
2. npm install
3. npm run dev
4. npm run build

19 diapositivas 16:9 · animaciones de clic · componentes Vue · QR SVG generados sin servicios externos · universo 3D embebido · logos oficiales por HTTPS. Las notas están dentro de slides.md (modo presentador).

### Modo demo para la grabación

[Guion en Slidev (12 diapositivas, 9:20 min)](slides-demo.md). Es una segunda presentación para adjuntar al vídeo de la charla; no sustituye la presentación original de 55 minutos en `slides.md`.

- Desde `presentation/`, `npm run dev:demo` abre el deck local y `npm run build:demo` genera `dist-demo/`.
- Tras fusionar y desplegar GitHub Pages: [modo demo](https://davidop.github.io/academyverso-2026/presentation-demo/). La presentación original conserva `/presentation/`.
- **[Guion completo de grabación: storytelling y speech a dos voces](speech-demo.md)**. Incluye la locución propuesta de cada escena, transiciones, acciones en pantalla, ampliaciones técnicas, mapa mental y checklist de ensayo.
- Las notas incluyen locución, reparto propuesto entre David y Sergio, enlaces a evidencias, tiempos y alternativas si falla la aplicación. La duración incluye las salidas a GitHub y al universo; no se espera a agentes en directo.

| Tiempo | Bloque | Evidencia o acción |
| --- | --- | --- |
| 00:00–01:45 | Recapitulación y portal | Issue #37, ensayo #72 y vuelo real si hay dos mundos |
| 01:45–04:00 | Arquitectura, WorldSpec y Planet Factory | Explicar los dos circuitos: contenido y evolución de código |
| 04:00–05:20 | Panal ámbar | Issue #156, feature #191, PR #193/#194 y recibo de replay |
| 05:20–06:15 | Singularidad 404 | Issue #124, PR #184 y replay con alcance visual estático |
| 06:15–07:00 | Retención de capacidades | Prisma #196/#197 y prueba sintética #172/#173 |
| 07:00–08:30 | Gobernanza y trazabilidad | PR #198/#153, SHA exacto y recibo de replay |
| 08:30–09:20 | Conclusión | Universo y repositorio |

**Preparación:** verificar la web publicada, los dos destinos del portal y la presencia visual de los mundos antes de grabar. Abrir las Issues y PRs en pestañas ordenadas; ocultar notificaciones, credenciales y datos innecesarios. Los estados de las peticiones reflejan el 8/12/2026 y deben reconfirmarse. Si un mundo no está visible, enseñar la evidencia registrada y no afirmar que se acaba de publicar. No relanzar workflows ni fusionar código para esta grabación.

**Versión corta (~7 min):** abreviar el relevo y la navegación de GitHub, mostrar Prisma sin el segundo caso sintético y condensar la trazabilidad con el cierre del panal. Mantener la diferencia entre capacidades existentes, nuevas capacidades aprobadas y peticiones retenidas.

**Autoría y estado:** distinguir ensayo histórico, referencia ChatGPT y ejecuciones reales de los agentes. Claude y Codex se lanzan desde GitHub Agents, entorno Actions. La issue #149 sigue abierta; la demo no afirma autonomía completa ni auto-merge habilitado.

### Plantilla oficial

El diseño sigue `Template Academyverso.potx` (tema Eventekki):

- `layouts/cover.vue`, `layouts/default.vue` y `layouts/space.vue` reproducen la portada, el diseño «solo título» lavanda y el diseño oscuro espacial, con el motivo de píxeles y el footer de patrocinadores (`components/AvFooter.vue`).
- Paleta: lavanda `#DBD6FC`, verde `#243837`, crema `#F2F4D9`, lima `#B1FA63`, naranja `#FE7833` (variables en `style.css`).
- Tipos: Host Grotesk (Google Fonts). Los títulos usan CHANEY si está instalada en el equipo; si no, Unbounded (Google Fonts, OFL) como sustituto abierto. CHANEY no se extrae del .potx por licencia.
- Ilustraciones, logos, fondo y QR del Banco de Alimentos se copiaron de la plantilla a `assets/template/`.
- Se añadieron las diapositivas de patrocinadores y Banco de Alimentos que incluye la plantilla.

La presentación se aloja en /presentation/ dentro del mismo GitHub Pages, sin reemplazar la app Three.js de la raíz. El pipeline despliega ambas superficies.

## Rediseño en revisión

- [Guion de la charla y demo](storytelling.md)
- [Sistema de diseño](DESIGN.md)
- [Plan visual y de movimiento por escena](plan-visual.md)

Son documentos de trabajo; por sí solos no cambian las diapositivas publicadas. El guion y la narrativa del evento son los de `main`; estos documentos describen cómo se aplica el kit de movimiento sobre la plantilla oficial.

### Kit reutilizable sobre la plantilla

- [Archivo de maquetas](../docs/design/academyverso-mockups/README.md): referencias para revisión, nunca se importan al bundle.
- `ContributionPortal.vue` (S04): QR de Issue inmóvil con apertura reversible de ~950 ms y tres destellos SVG. Usa `clicks` de Slidev y respeta `prefers-reduced-motion`.
- `LiveUniverse.vue` (S07): iframe con estado de carga, `aria-live` y enlace de respaldo permanente. Apunta a `/?embed=1#universe`, que en la web oculta cabecera, portada, panel del portal y galería: solo queda el lienzo 3D.
- `MissionTrace.vue` (S10): recorrido de cinco pasos —GitHub Mobile, Issues, Actions, Worker + D1, Three.js— con progreso por clic y aviso de integración pendiente.
- `SpeakerPortrait.vue` (S02): retratos WebP locales dentro del marco `.speaker-photo` de la plantilla; el handle `@davidop` / `@svg153` se mantiene.
- El resto de escenas usa el HTML y las clases de la plantilla (`style.css`), no componentes propios.

Reglas al añadir una escena: reservar los 100 px del `AvFooter`, no tapar los logos de patrocinadores, no usar `position: absolute` a sangre sobre `.slidev-layout`, y no introducir colores fuera de los tokens `--av-*`.

Para revisar: abre /#/1, avanza y vuelve con el mando, prueba a 1280 × 720 y en móvil, y activa movimiento reducido.

## Riesgos y plan de respaldo

La galaxia mostrará objetos de ejemplo hasta que esté configurado el Worker y Cloudflare D1. No afirmar que las nuevas Issues aparecen en tiempo real antes de una prueba E2E. Los agentes Claude y Codex requieren acceso/políticas habilitados. Los resultados de consola de la diapositiva S15 son ilustrativos: el CI real debe consultarse. Tener abiertas las capturas/PR preparados y la web en una pestaña independiente si falla el iframe.

Guía de agentes: ../docs/activar-agentes.md  
Guion: ../docs/guion-demo.md

Branding original: materiales de Academyverso, fuera de la licencia MIT del repositorio.

## Pruebas visuales reproducibles

En el PR, el workflow CI usa Google Chrome preinstalado y ejecuta `npm run test:visual`, comprobando las escenas S01, S02, S04, S06, S07, S10, S12, S17 y S19 con Playwright y capturando además las 19 escenas. Comprueba los pasos del formulario, navegación reversible por teclado, enlaces, decodificación real de ambos QR (Issue y hub de sesión), retratos locales de los ponentes, el panel manual de la sesión, los logos de patrocinadores, movimiento reducido y una captura móvil. Las capturas se adjuntan al workflow como artifact `academyverso-visual-<run_id>` y pueden descargarse para inspección antes de fusionar.

Para ejecutarlo localmente:

```bash
cd presentation
npm install
npx playwright install chrome   # solo si no tienes Google Chrome instalado
npm run test:visual
```

La configuración usa `channel: 'chrome'` (Google Chrome, igual que en CI), así que el Chromium empaquetado de Playwright no sirve. Los informes se generan en `test-results/` y `playwright-report/`, que están ignorados por git.

**Importante:** el navegador automatizado no reemplaza una prueba con proyector, mando y dos móviles físicos. No mover este PR fuera de Draft antes del visto bueno de ambos ponentes.

[Checklist del ensayo con proyector y mando](ensayo-sala.md)

La diapositiva S07 usa el componente LiveUniverse.vue con indicador de carga y enlace de respaldo permanente a la galaxia en otra pestaña. El test visual captura también los estados revelados por clic de las escenas narrativas.

Las fotografías de S02 se importan localmente desde las imágenes de los ponentes incluidas en la presentación original (PPTX), optimizadas a WebP y servidas desde el propio bundle; no dependen de GitHub ni de una CDN externa.

## GTA VII: Grand Terraforming Agents

La presentación mantiene el título oficial. Se añaden dos diapositivas originales (hook paródico y elección de escenarios) y se adapta la secuencia de agentes. No se utilizan imágenes, marcas gráficas ni personajes de Rockstar Games. La dinámica real consiste en crear objetos etiquetados y mostrar contadores calculados desde D1; los escenarios jugables complejos son ideas para futuras PRs, no funciones existentes.

## Portal interdimensional · versión del evento

La charla de 55 minutos conserva el título oficial, la experiencia móvil y el público mixto. Añade una escena con `MissionBoard.vue`, un **panel de estados actualizado manualmente**; nunca muestra resultados falsos de coding agents.

- 15:00–15:05 introducción y QR.
- 15:05–15:15 creaciones del público y elección de dos mundos.
- 15:15–15:40 Copilot construye, Claude mejora, Codex verifica (una sola Issue de misión con relevo de agentes; respaldos escritos con ChatGPT).
- 15:40–15:50 portal entre los mundos elegidos.
- 15:50–15:55 conclusiones y preguntas.

**Aviso de autoría:** la versión preparada del portal procede de ChatGPT, no de los tres agentes; sus ejecuciones en vivo deberán identificarse mediante nuevas sesiones, PR y GitHub Actions.

[Guion operativo](../docs/guion-demo.md) · [GO/NO-GO](../docs/runbook-go-no-go-26nov.md) · [Prompts](../docs/prompts-agentes.md).
