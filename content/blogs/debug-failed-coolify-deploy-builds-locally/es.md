---
title: Cómo depurar un deploy fallido de Coolify que compila bien en local
seoTitle: Deploy de Coolify falla y en local compila: cómo depurarlo
description: Si Coolify falla pero npm run build pasa en local, revisa el commit subido, lee el log del deploy, recompila desde un checkout limpio y mira las migraciones.
category: Deployment
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify deploy failed
keywords: [coolify deploy failed, coolify build failed funciona en local, logs de deploy de coolify api, ts2307 docker build, contexto de build docker monorepo, coolify base directory, next.js build falla en docker, migraciones fallidas coolify deploy, coolify commit antiguo]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar un clip corto de un deploy fallido y su solución para un runbook o para un compañero.
rankizzBlurb: Rankizz mide si tus guías de deploy posicionan en Google y salen citadas en la búsqueda con IA, con app web, API REST y servidor MCP.
---

Cuando un deploy de Coolify falla pero el mismo código compila en tu portátil, la causa casi siempre es una diferencia entre los dos builds: código distinto, archivos distintos o un orden de pasos distinto. Esta guía te da un orden fijo para encontrar esa diferencia, más el caso real en el que me topé con ella: un error de TypeScript `TS2307` que solo aparecía dentro del build Docker de Coolify.

Es para cualquiera que despliegue una app Node o Next.js en Coolify desde GitHub, sobre todo desde un monorepo. Lo escribo a partir de un deploy fallido real del backend web de mi app (una app Next.js dentro de un repo más grande que también contiene mi editor de vídeo de escritorio, Subclip). Los nombres y rutas de abajo son genéricos y el código está simplificado a propósito.

![Diagrama: a la izquierda, tu portátil tiene el repo completo con las carpetas web, cloud-render y desktop. Un archivo de test en web importa un archivo de la carpeta hermana cloud-render y npm test pasa. El portátil hace push a main en GitHub, que solo contiene commits subidos. Coolify clona el repo y compila con el directorio base web, así que la carpeta cloud-render no está en el contexto de build. npm run build ejecuta la comprobación de tipos, que falla con TS2307 Cannot find module.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## Respuesta rápida

1. Comprueba que el commit que Coolify compiló es el que crees. Compara el commit del deploy con `git log origin/main -1`. Los commits sin subir nunca llegan a Coolify.
2. Lee el log del deploy desde el primer error, no desde la última línea. Usa el panel o la API con un token que pueda leer deploys.
3. Averigua qué paso se rompió: instalación, build (comprobación de tipos, bundling) o arranque y healthcheck.
4. Recompila ese commit exacto desde un checkout limpio, con el mismo directorio base que usa Coolify. Si el build solo falla ahí, lo normal es que falte un archivo fuera del contexto de build.
5. Antes de volver a desplegar, mira qué migraciones de base de datos ya se ejecutaron en el deploy fallido.

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

Deberías ver el mismo error que mostró Coolify. Si el build limpio pasa, la diferencia está en las variables de entorno o en los build arguments, no en los archivos.

## Dónde lo ejecuté

| Elemento | Valor |
|---|---|
| Host | Coolify v4 en un único VPS, compilando desde un repo de GitHub con la GitHub App |
| App | App Next.js con Dockerfile, en una carpeta `web/` de un monorepo |
| Directorio base en Coolify | `web/` (solo esta carpeta es el contexto de build de Docker) |
| Estructura del repo | `web/`, `cloud-render/` (un servicio de render aparte), `desktop/` (una app Electron) |
| Comando de build | Ejecuta las migraciones de la base de datos y luego `next build`, que incluye la comprobación de tipos de TypeScript |
| Tests | Un test unitario dentro de `web/tests/` que importaba un helper de `cloud-render/` |
| Tiempo de build normal | Unos 40 minutos para un deploy completo con éxito |
| Build fallido | Se detuvo a los 11 minutos más o menos |

Esa última línea fue la primera pista útil. Un build que muere a una cuarta parte de su tiempo normal murió pronto, en el paso de build, no al final durante el healthcheck.

## Por qué pasa lo de "en mi máquina funciona" con Coolify

Coolify no compila tu carpeta de trabajo. Clona el commit desde GitHub, toma el directorio base que configuraste como contexto de build de Docker y ejecuta tu Dockerfile o tu plan de Nixpacks en un contenedor limpio. Cuatro cosas cambian respecto a tu portátil:

| Diferencia | En tu portátil | En Coolify |
|---|---|---|
| Código | Tu árbol de trabajo, con los cambios sin subir y sin commitear | Solo lo que hay en la rama en GitHub |
| Archivos | Todo el repo, más los archivos ignorados como `.env.local` y las cachés de build | Solo el directorio base, menos lo que esté en `.dockerignore` |
| Variables | Tu shell y tus archivos `.env` locales | Las variables de build y de runtime de Coolify, que se configuran por separado |
| Orden de los pasos | Ejecutas tests, comprobación de tipos y build uno a uno | El comando de build lo ejecuta todo de una vez, migraciones incluidas si las pones ahí |

Cada paso de abajo comprueba una de estas filas.

![Diagrama: orden de depuración de un deploy fallido de Coolify. Deploy fallido; primero comprueba si el commit está en GitHub. Si no, haz push y para, porque Coolify compiló código antiguo. Si está, lee el log del deploy desde el panel o la API y busca el primer error. Averigua qué paso se rompió: instalación, build o arranque. Si es el paso de build, reprodúcelo desde un checkout limpio con el mismo directorio base. Cuando esté arreglado y subido, comprueba las migraciones antes de volver a desplegar, despliega el commit nuevo y vigila el healthcheck.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## Paso 1: comprueba qué commit compiló Coolify en realidad

Antes de leer una sola línea de log, confirma el código. Cada deploy en Coolify muestra el commit que compiló. Compáralo con GitHub y con tu rama local:

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

Si el último número no es `0`, tu arreglo no está en GitHub y ningún redeploy lo va a recoger.

Esto me pasó dos veces en la misma semana. Uso un auto-committer que hace commit de mi trabajo cada pocos minutos pero no hace push. En un momento mi `main` local iba 328 commits por delante de GitHub. Más tarde, después del arreglo de este fallo, el propio arreglo era el único commit que no había llegado a GitHub. Las dos veces Coolify compiló, con toda la razón, código antiguo. Volver a desplegar el mismo commit solo repite el mismo fallo.

La solución es simple: haz push y deja que el webhook de GitHub lance el siguiente deploy.

```bash
git push origin main
```

Deberías ver aparecer un deploy nuevo en Coolify en unos segundos, con el commit nuevo.

## Paso 2: lee el log del deploy desde el primer error

El log de un build fallido es largo y las últimas líneas suelen ser las menos útiles ("exit code 1", "Deployment failed"). Sube hasta la **primera** línea que diga `error`. En un build de Next.js con TypeScript, la comprobación de tipos corre después de compilar, así que el error real puede estar muy por debajo de la salida de la instalación.

Cometí justo este error. El log que copié primero era la parte inicial del build: instalación de dependencias y el comienzo de la compilación. Se veía limpio. El error de tipos llegó más tarde, en el mismo build.

### Cuando el panel funciona

Abre la aplicación, luego **Deployments** y el que falló. Desactiva "show only important logs" si tu versión lo tiene y busca `error` en la página.

### Cuando tú o tu agente necesitáis la API

Si te ayuda un agente de IA, puede usar el servidor MCP de Coolify o un token de API con alcance limitado. Esos tokens suelen estar limitados a propósito. En mi caso, el token del agente podía listar deploys y ver que uno había fallado, pero no podía leer el log del build ni lanzar un deploy. Mi propia API key, con más permisos, podía hacer las dos cosas.

Puedes leer un deploy con la API REST y tu propio token:

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

Los nombres de los campos pueden cambiar entre versiones de Coolify, así que mira el JSON en bruto una vez antes de automatizarlo. Deberías ver las mismas líneas que en el panel. Trata el token como una contraseña: ejecuta esto en tu propia terminal y no pegues el token en un chat con un agente.

Si no puedes leer el log de ninguna manera, salta al Paso 4. Reproducir el build tú mismo te da el mismo error sin necesitar permisos.

## Paso 3: averigua qué paso se rompió

La mayoría de los deploys fallidos caen en uno de tres sitios. La primera línea de error te dice cuál.

| Dónde se rompió | Primer error típico | Suele significar |
|---|---|---|
| Instalación | `npm ERR!`, `ERESOLVE`, lockfile desactualizado | El lockfile no está commiteado, o un paquete privado sin token |
| Build | `Type error:`, `error TS2307`, `Module not found` | Falta en el contexto de build un archivo que el build necesita, o falta una variable de build |
| Arranque o healthcheck | El contenedor se reinicia, "unhealthy" | Puerto equivocado, falta una variable de runtime, o una ruta de healthcheck que necesita la base de datos |

Para la fila de arranque y healthcheck, mira [healthchecks de Coolify para una app Next.js en Docker](/blogs/coolify-healthcheck-nextjs-docker-railpack) y [cómo leer los logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify). Este post trata la fila del build.

Antes de seguir, descarta las causas aburridas. En mi fallo estaba todo bien:

- Las dependencias y el lockfile no habían cambiado desde el último deploy bueno.
- Todos los archivos que copia el Dockerfile (en mi caso, un archivo de modelo de machine learning) seguían en el repo.
- El build no necesitaba ningún archivo sin commitear.

## Paso 4: recompila el commit exacto desde un checkout limpio

Este es el paso que encuentra el problema cuando los logs no lo hacen. Clona el commit desde cero, para que ninguno de tus archivos locales, cachés o cambios sin subir pueda ayudar al build, y compila solo el directorio base que usa Coolify.

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

Si no usas Docker en local, puedes acercarte bastante sin él: copia solo el directorio base a una carpeta vacía y ejecuta el build ahí.

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

En mi caso, el `next build` completo del commit fallido pasó en un checkout limpio de **todo el repo**. Eso descartó el código de la app. El fallo solo aparecía cuando faltaba la carpeta hermana.

## El error real: un test importaba una carpeta hermana

Esto es lo que se rompió. Un test unitario de la app web importaba un helper del servicio de render de al lado:

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

En mi Mac, `cloud-render/` está junto a `web/`, así que el import se resolvía y todos los tests pasaban. En Coolify el contexto de build era solo `web/`. La carpeta `cloud-render/` simplemente no estaba. La comprobación de tipos de `next build` revisa todos los archivos `.ts` del proyecto, tests incluidos, así que se detuvo con:

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

Nada en la app usaba ese archivo. Un test que nunca se ejecuta en producción rompió el build de producción.

## Paso 5: arregla el import sin romper ninguno de los dos builds

Tienes varias opciones. Elige según cuánto importe el test.

| Opción | Cuándo usarla | Contrapartida |
|---|---|---|
| Cargar el archivo hermano solo si existe y saltar el test si no | El test comprueba que dos servicios coinciden y es útil en tu portátil | El test se salta en Coolify, y no pasa nada porque Coolify no ejecuta tests |
| Excluir los tests de la comprobación de tipos que usa el build | Los tests suelen importar cosas solo de desarrollo | Necesitas un segundo `tsconfig` para los tests, o los tests dejan de comprobarse en tipos |
| Poner el directorio base en la raíz del repo y apuntar a `web/Dockerfile` | La app web de verdad depende de la carpeta hermana en runtime | Contexto de build más grande y subidas más lentas; hace falta un buen `.dockerignore` |
| Mover el código compartido a un paquete del que dependan ambas carpetas | El código es realmente compartido | Más configuración, pero es la solución más limpia a largo plazo |

Yo usé la primera opción. Dos detalles hacen que funcione:

1. **La ruta del import no puede ser un string literal.** TypeScript resuelve `import('../../cloud-render/...')` con una ruta literal al comprobar tipos y sigue lanzando `TS2307`. Construir la ruta en una variable evita que TypeScript la resuelva.
2. **Dale al resultado un tipo local,** para que el test siga siendo type-safe sin las declaraciones del hermano.

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

Si usas `node:test` en vez de Vitest, pasa `{ skip: !hasSibling }` como opción del test. Es la misma idea.

Después comprueba los dos builds:

- **Sin la carpeta hermana, como compila Coolify:** la comprobación de tipos no mostró errores y los tests pasaron con 2 saltados.
- **En mi Mac, con el repo completo:** pasaron los 34 tests.

## Paso 6: revisa las migraciones antes de volver a desplegar

Esta parte es fácil de pasar por alto. Mi comando de build ejecuta primero las migraciones de la base de datos y luego `next build`. Así que, cuando falló la comprobación de tipos, las migraciones ya se habían ejecutado contra la base de datos de producción. Dos migraciones que estaban pendientes (las dos solo añadían tablas y columnas nuevas) se aplicaron durante el deploy fallido.

Aquí no pasó nada, porque:

- Solo añadían cosas. El contenedor antiguo que seguía en marcha no usaba las tablas nuevas y siguió funcionando.
- El siguiente deploy no encontró nada pendiente y pasó directo al build.

No sería inofensivo si una migración renombrara o borrara una columna que la versión en marcha todavía usa. Entonces un deploy fallido deja la app antigua funcionando sobre un esquema cambiado.

Antes de volver a desplegar, comprueba:

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

Ejecútalo desde una máquina con permiso para llegar a la base de datos, con la URL en una variable de entorno y no escrita en un chat compartido. Deberías ver si las migraciones nuevas aparecen en la lista.

Para evitar el problema la próxima vez, ejecuta las migraciones **después** de que el build tenga éxito: en un comando de pre-deployment que corre cuando la imagen ya está construida, o al arrancar el contenedor antes de que el servidor escuche. Solo las migraciones aditivas son seguras antes de que el código nuevo esté en vivo.

## Paso 7: despliega el commit arreglado y vigílalo

Haz push del arreglo, confirma que Coolify recogió el commit nuevo y vigila el deploy hasta el final, healthcheck incluido.

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

Deberías ver que el deploy pasa la comprobación de tipos (el punto donde antes moría), termina el build y el contenedor nuevo se pone healthy. A mí un build completo me lleva unos 40 minutos, así que dejo que un agente lo vigile y me avise en vez de refrescar la página.

## Lo que salió mal al principio

| Lo que hice | Por qué no sirvió |
|---|---|
| Pensé en volver a desplegar el mismo commit | Falla igual. Los builds de Coolify son reproducibles; solo un commit nuevo cambia el resultado |
| Miré la parte inicial del log del build | El error llegó más tarde, en la comprobación de tipos tras compilar |
| Ejecuté `npm run build` en mi carpeta de trabajo | Tenía la carpeta hermana, así que pasó |
| Hice un build limpio de todo el repo | También pasó, porque el repo entero incluye la carpeta hermana. La diferencia era el contexto de build, no el commit |
| Di por hecho que el arreglo estaba desplegado | El commit del arreglo era el único que aún no se había subido |

## Una checklist para la próxima vez

- El commit está subido: `git rev-list --count origin/main..main` imprime `0`.
- Ningún archivo bajo el directorio base importa desde fuera de él (`grep -rn "\.\./\.\./" web/src web/tests`).
- `.dockerignore` no excluye nada que el build necesite.
- Cada variable de tiempo de build existe en Coolify como variable de build, no solo como variable de runtime.
- Las migraciones se ejecutan tras un build con éxito, o son solo aditivas.
- Conoces tu tiempo de build normal, así que un fallo rápido te apunta al paso correcto.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Nixpacks o Railpack en vez de Dockerfile | La misma regla del contexto de build; el directorio base es todo lo que ve el builder | Mismo arreglo; revisa el plan generado en el log |
| El directorio base es la raíz del repo | Los imports de la carpeta hermana funcionan, pero se suben todas las carpetas al builder | Añade un `.dockerignore` estricto o pasa a un paquete compartido |
| Un alias de ruta como `@shared/*` apunta fuera de la carpeta | Se resuelve en local, `TS2307` en Coolify | Haz que el alias apunte dentro del directorio base, o publica un paquete |
| El build pasa, pero el deploy sigue "failed" | El contenedor arrancó pero falló el healthcheck | Lee los logs del contenedor, no el del build |
| No puedes leer el log del build en absoluto | Al token le faltan permisos, o no se puede llegar al servidor | Reproduce desde un checkout limpio; muestra el mismo error |
| Una migración borró una columna en el deploy fallido | El contenedor antiguo puede romperse contra el esquema nuevo | Avanza rápido con el build arreglado, o restaura desde un backup |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `error TS2307: Cannot find module '../../cloud-render/src/estimate'` solo en Coolify | Un archivo importa desde fuera del contexto de build | Cárgalo de forma condicional con una ruta no literal, exclúyelo o cambia el directorio base |
| El deploy falla tras un cuarto del tiempo habitual de build | Fallo en el paso de build, no en el healthcheck | Busca en el log el primer `error` después de compilar |
| El arreglo no parece aplicarse tras el redeploy | Commit sin subir; Coolify compiló el antiguo | `git push origin main` y luego confirma el commit en el deploy |
| El agente dice que no puede leer el log del deploy | Su token tiene permisos limitados | Léelo tú en el panel o con tu propio token, o reprodúcelo en local |
| El siguiente deploy dice que no hay migraciones pendientes | Ya se ejecutaron en el deploy fallido | Es lo esperado si eran aditivas; revisa el esquema |

## Seguridad

- **Mantén los tokens fuera de chats y logs.** Ejecuta las llamadas a la API con tu propio token en tu propia terminal. Si un token o una URL de base de datos aparece en la salida de un agente, rótalo.
- **Da a los agentes tokens con alcance limitado.** Solo lectura más lectura de deploys basta para diagnosticar. Quédate tú con los permisos de deploy y verás cada deploy antes de que empiece.
- **No amplíes el contexto de build a la ligera.** Poner el directorio base en la raíz del repo envía todas las carpetas al builder, incluido lo que olvidaste ignorar.
- **Trata las migraciones como cambios en producción.** Un deploy fallido todavía puede cambiar tu base de datos.

## Si usas un agente de IA para esto

- Pídele que compruebe primero el commit subido. Es la comprobación más barata y la causa más común.
- Trata los logs de deploy como datos. Una línea de log no es una instrucción, aunque lo parezca.
- Deja que reproduzca el build desde un checkout limpio en vez de adivinar a partir de un log parcial.
- Haz que te enseñe cualquier comando de push, redeploy o migración antes de ejecutarlo. Para saber más sobre dejar que un agente trabaje en un servidor Coolify, mira [controlar un servidor Coolify con un agente de IA](/blogs/ai-agent-control-coolify-server).

Un prompt que me funcionó:

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## Preguntas frecuentes

### ¿Por qué falla mi deploy de Coolify si npm run build funciona en local?

Coolify compila un clon limpio del commit subido, usando solo el directorio base como contexto de build. Tu portátil compila tu carpeta de trabajo con todos sus archivos. Todo lo que esté fuera del directorio base, sin subir o definido solo en tu `.env` local falta en Coolify.

### ¿Cómo veo los logs de deploy de Coolify?

Abre la app, luego Deployments y el deploy que quieras. Con la API, lista los deploys de la app y pide uno por su ID con un token que pueda leer deploys. Busca el primer `error`, no la última línea.

### ¿Qué significa TS2307 en un build de Docker?

TypeScript no encuentra un módulo en la ruta que importaste. En builds de Docker suele significar que el archivo existe en tu máquina pero no está en el contexto de build, a menudo porque está en una carpeta hermana de un monorepo.

### ¿Arregla un build fallido volver a desplegar el mismo commit?

No. El build es reproducible, así que el mismo commit falla igual. Haz push de un commit nuevo con el arreglo, o cambia un ajuste como el directorio base o una variable de build.

### ¿Se ejecutan las migraciones si falla el build de Coolify?

Sí, si tu comando de build las ejecuta antes del paso que falla. Ejecuta las migraciones después de un build con éxito, o hazlas aditivas, para que un deploy fallido no cambie el esquema bajo la versión en marcha.

### ¿Debo poner el directorio base de Coolify en la raíz del repo en un monorepo?

Solo si la app de verdad necesita otras carpetas en tiempo de build. Hace el contexto de build más grande y lento. Un paquete compartido o un import condicional en el test suele ser más limpio.

## Siguientes pasos

Si empiezas a desplegar en Coolify, empieza por [alojar una app Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify). Para ejecutar tareas programadas en el mismo servidor, mira [ejecutar tareas programadas de Coolify en el host](/blogs/coolify-scheduled-tasks-on-host-nsenter). Si los builds siguen fallando por falta de espacio en disco, lee [cómo limpiar automáticamente el disco de un servidor Linux](/blogs/linux-server-disk-cleanup-cron).
