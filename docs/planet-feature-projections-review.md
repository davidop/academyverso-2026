# Planet Feature Projections review (advisory)

Revisor estructural **independiente, determinista y solo advisory** para PRs
`agent-proposed` de la Planet Feature Factory, en paralelo a la review Haiku.
Implementa la primera parte de [#214](https://github.com/davidop/academyverso-2026/issues/214):
usar [githubnext/projections](https://github.com/githubnext/projections) como
segunda fuente de evidencia estructural, sin sustituir a la review existente ni
al risk gate.

## Qué hace y qué no hace

El workflow `.github/workflows/planet-feature-projections-review.yml` se ejecuta en PRs
`agent-proposed` no draft de PRs de primer contribuidor dentro del repo, cuando
`ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'`:

1. Descarga el CLI `gh-projections` **v0.6.0** (release inmutable) y verifica su
   digest SHA-256 hardcoded antes de ejecutarlo.
2. Hace checkout del SHA exacto de la base (solo PRs contra la rama por defecto) y extrae helper y definiciones de ese commit. El head se consulta como datos Git, nunca como directorio de trabajo del revisor.
3. Ejecuta `projections compare BASE..HEAD` por proyección contra SHAs exactos
   del evento (`base.sha` / `head.sha`), con `--definition-revision BASE`, sin caché y sin `--trust`.
4. El helper puro `experiments/planet-feature-factory/projections-review.mjs`
   convierte la salida en un receipt JSON v1 + resumen acotado (≤25 hallazgos)
   publicados como step summary y artifact `planet-feature-projections-review`
   (retención 30 días), con su digest registrado en el summary.

**No hace**: comentar en el PR, crear issues, tocar el risk gate, fallar el job
por hallazgos del revisor (solo fallan instalación/etapas de infra), ni
bloquear el merge en ningún caso. Es puramente evidence adicional para
mantenedores.

## Por qué `compare` y no `pr`

El subcomando `projections pr` necesita GitHub auth y resuelve refs por API;
`compare` con SHAs explícitos da **binding exacto de revisiones** (no demuestra que la PR siga en ese head al finalizar): si el SHA del evento ya no
existe localmente (force-push, rama borrada), el receipt queda `incomplete`
fail-closed en vez de comparar revisiones equivocadas.

## Definiciones de proyección (`.github/projections/`)

Solo extractores que **no ejecutan código del repositorio** (verificado contra el
CLI real v0.4.0; todos corren sin contenedor ni `--trust`):

| Proyección | Extractor | Cubre |
|---|---|---|
| `planet-factory-coordinator` | `github-actions-jobs` | DAG de jobs del coordinador de la factoría |
| `ci-workflows` | `github-actions-jobs` | `.github/workflows/ci.yml` |
| `agentic-workflows` | `github-agentic-workflows` | Workflows gh-aw agénticos |
| `repository-map` | `repository-map` | Mapa de ficheros del repositorio |

Una quinta definición (`workspace-dependencies`) se **descartó**: el repo no
tiene `package.json` en la raíz y la extracción devolvía 0 entidades; una
proyección vacía sería ruido. Los tests fallan si se añade una definición con un
extractor fuera del allowlist.

## Limitaciones conocidas (documentar antes de escalar el rollout)

- **Supresión de GITHUB_TOKEN**: los PRs abiertos por gh-aw con `GITHUB_TOKEN`
  no disparan workflows `pull_request`. Este revisor solo cubre PRs `agent-proposed`
  creados con una credencial que sí dispara el evento (por ejemplo un
  contribuidor humano o una GitHub App). Para gh-aw se necesitaría un modelo
  `workflow_run` separado.
- **Cobertura estructural limitada**: no hay cobertura de runtime JS de la web
  (`web/app.js`), Three.js/WorldSpec, WebMCP ni escenas Slidev; los extractores
  custom requerirían confianza de código, fuera de alcance de esta fase. Solo
  `ci.yml` y el DAG del coordinador están mapeados como workflows.
- **Bootstrap**: el helper se ejecuta desde la rama por defecto, así que el PR
  que introduce este feature no puede auto-revisarse; el job lo detecta y anota
  "skipped (bootstrap)" en el summary. La review se activa con el primer PR
  `agent-proposed` posterior al merge.
- **Línea base PR #184**: `projections pr 184` sobre el histórico real devolvió
  `changedProjections` vacío, así que no existe un baseline estructural previo
  medible; las mediciones comparativas empezarán con los próximos PRs.

## Go/no-go y rollback

Criterio de go (ya cumplido en este PR): definiciones validadas con el CLI real,
digest del CLI verificado, tests de contrato en verde, y el job es advisory (no
afecta checks requeridos ni gates).

Rollback, en orden de preferencia:

1. Poner `ACADEMYVERSO_PLANET_FACTORY_ENABLED` a `false` (el job no se ejecuta).
2. Borrar o deshabilitar el workflow `.github/workflows/planet-feature-projections-review.yml`.

No hay estado persistente ni writes sobre el repo: los artifacts expiran a los
30 días y el rollback no requiere limpieza.

## Cómo probarlo localmente

```bash
# Definiciones y comparación contra el histórico real (requiere gh autenticado
# solo para clonar; compare funciona offline con el repo local)
gh-projections compare HEAD~1..HEAD -p repository-map --json --no-cache

# Tests de contrato del revisor
node --test experiments/planet-feature-factory/projections-review.test.mjs
```
## Ampliación del piloto (#214, 10/12/2026)

A raíz del [análisis práctico de Sulat](https://news.sulat.com/2026/12/10/github-next-projections/), mantener `compare` como ruta primaria hasta contrastar el comportamiento de `pr` con los mismos commits. El evento `labeled` cubre PRs que reciben agent-proposed después de estar listas; otras etiquetas no activan el revisor. El checkout del evento base evita que paths/symlinks del head sustituyan el helper, binario o artifacts de revisión. La revisión sigue siendo advisory; no publicar SARIF ni añadir permisos de escritura antes del piloto.

Siguiente evidencia: comparar un cambio estructural positivo, uno sin cambios para cada proyección y un caso de fallo; conservar SHA, versión, duración, tamaño, salida y cobertura. Evaluar reglas nativas con enforce y SARIF en artifacts, sin upload privilegiado. No inferir cobertura de runtime ni ahorro de tokens. La CI de la PR anterior estaba verde pero el workflow estructural aparecía skipped; no confundirlo con una ejecución end-to-end.

## Migración v0.6.0 y experiencia de PR (candidata)

El productor `projections-native-preview.yml` usa el commit de integración de las PRs de la feature factory, incluidas las draft, y el commit de cada push a main. El consumidor oficial separado genera comentarios sticky con imágenes cuando hay cambios estructurales y un ZIP HTML opcional. No ejecuta código de la PR. El revisor independiente mantiene base/head exactos, definiciones de la base y receipt advisory; sus resultados no son equivalentes a la comparación del commit de integración. El layout plano sigue admitido (deprecated) en v0.6.0; migrarlo en un cambio coordinado posterior para no romper el helper histórico.

Validación pendiente: CI de esta PR, push a main con artifact base, PR agent-proposed real con una adición de fichero o cambio de workflow, comparación, comentario visible y HTML si hay cambios; verificar también supresión de eventos gh-aw. No introducir credenciales nuevas ni generar features de pago para probar sin un presupuesto explícito. Si la PR no cambia las dimensiones proyectadas, el comentario nativo puede desaparecer y eso no demuestra corrección funcional. Rollback: revertir esta PR, conservar los receipts y artifacts históricos.
