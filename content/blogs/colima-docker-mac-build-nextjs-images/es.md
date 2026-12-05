---
title: "Cómo compilar imágenes Docker de Next.js en Mac con Colima (sin Docker Desktop)"
seoTitle: "Cómo usar Colima Docker en Mac para imágenes de Next.js"
description: Cómo saqué los builds de Next.js de mi VPS con Coolify a un Linux y luego a mi Mac con Docker Desktop y Colima, con cada error y los tiempos de build.
category: Despliegue
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-06T02:00:00+05:30
order: 150
readTime: 19 min
primaryKeyword: colima docker
keywords: [colima docker, alternativa a docker desktop, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip es un editor de vídeo de escritorio cuya web corre en Next.js y Coolify, en el mismo VPS al que estos builds solían dejar sin aire.
rankizzBlurb: Rankizz vigila si tus páginas posicionan en Google y si las citan los buscadores con IA, así un deploy que tumba tu web se nota en tus números.
---

Ahora compilo mis imágenes Docker de Next.js en mi Mac con **Colima Docker**, una alternativa gratuita a Docker Desktop que funciona por línea de comandos, las subo al GitHub Container Registry (GHCR) y dejo que Coolify solo las descargue y las ejecute. Mi VPS ya no corre `next build` nunca. Llegar hasta aquí me llevó cuatro pasos: un portátil viejo con Linux en casa, luego Docker Desktop en el Mac, después Colima y, por último, un cambio en el Dockerfile que dejó de emular el build y lo bajó a unos 4 minutos. Este post es la historia completa, con los números, los pros y contras y todos los errores que cometí por el camino.

¿Para qué tanto lío? Coolify compila tu app en el mismo servidor donde la ejecuta. Mi servidor tiene 2 vCPUs y 8 GB de RAM y corre más de una app. Un build de Next.js ahí gastaba unos 3,3 GB de RAM y casi toda la CPU durante más de 20 minutos, y mientras duraba, otra app del mismo servidor se quedaba sin memoria y devolvía 503. La solución es fácil de decir: compila en otro sitio y entrégale al servidor una imagen terminada.

![Diagrama de antes y después. Antes: un git push hace que Coolify ejecute next build en el VPS de producción, con unos 3,3 GB de RAM durante más de 20 minutos; otra app del mismo VPS se queda sin recursos y su health check falla con un 503. Después: npm run deploy en el Mac compila una imagen linux/amd64 con Colima o en un Linux casero, la sube a un registro privado de GHCR con una etiqueta de commit y latest, y llama a la API de Coolify; el VPS descarga la imagen y cambia el contenedor solo cuando el nuevo está healthy, sin build en el VPS.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## Respuesta rápida

1. Escribe un Dockerfile multi-stage para tu app de Next.js y compílalo con `docker build --platform linux/amd64`, porque casi todos los VPS son x86_64.
2. En un Mac con Apple Silicon, instala Colima e inícialo con Rosetta: `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. Usa el mismo motor de Docker que Docker Desktop, sin app y sin icono en la barra de menús.
3. No emules todo el build: usa `FROM --platform=$BUILDPLATFORM` en las etapas de instalación y build, así solo la etapa de runtime es x86. En mi Mac eso bajó el build de unos 8 minutos a 4.
4. Sube la imagen a un registro. GHCR es gratis y puede ser privado; inicia sesión en el servidor con un token que solo tenga `read:packages`.
5. En Coolify, usa el build pack **Docker Image**, desactiva el deploy al hacer push y lanza los deploys con la API (`POST /api/v1/deploy`).
6. Limita los workers del build de Next.js (`experimental.cpus`) a lo que aguante la memoria de tu VM de Docker, o el build morirá con `cannot allocate memory`.

## Con qué trabajo

- **Producción:** un VPS con 2 vCPUs y 8 GB de RAM, x86_64, con Coolify y unas cuantas apps de Next.js.
- **La app de este post:** esta web, una app de Next.js que pre-renderiza unas 4.800 páginas en el build (posts del blog en 10 idiomas).
- **Máquina de build 1:** un MacBook Air Intel viejo en casa con Ubuntu: x86_64, 4 núcleos, 7,3 GB de RAM.
- **Máquina de build 2:** mi Mac de todos los días, Apple Silicon (arm64), 24 GB de RAM.

Si tus números son otros, los pasos son los mismos. La sección de memoria de [mi post sobre límites de memoria de Next.js](/blogs/nextjs-memory-limits-vps-coolify) explica por qué los builds necesitan mucha más RAM que la app en marcha.

## Paso 1: compilar en un Linux en casa

La máquina más fácil para compilar es una con la misma arquitectura de CPU que el servidor. El portátil viejo es x86_64 como mi VPS, así que una imagen compilada ahí corre en el servidor tal cual.

El script de deploy de mi Mac hace esto:

1. Envía el árbol de trabajo a la máquina por SSH (`git ls-files` redirigido a `tar`), así que `node_modules`, `.next` y los archivos `.env` se quedan donde están.
2. Envía por separado el archivo de variables de entorno del build y lo monta como secreto de BuildKit, para que nunca acabe en una capa de la imagen.
3. Ejecuta `docker build`, sube dos etiquetas (el commit y `latest`) y llama a la API de Coolify.

El Dockerfile es un setup multi-stage normal de Next.js. Lo importante es la etapa de build:

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

Y el comando de build:

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` alimenta `experimental.cpus` en `next.config.ts`, que define cuántos workers pre-renderizan páginas. Cada uno guarda su propia copia de la app en memoria, así que este es el número que decide si un build cabe o no:

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

Resultado: unos **25 minutos** por build (17,5 de ellos pre-renderizando páginas con 3 workers), más unos 4 minutos para subir la imagen desde casa. Lento, pero el VPS se mantuvo tranquilo, y de eso se trataba.

El problema: el portátil tiene que estar encendido y accesible. Mi script lo prueba primero en la red local y luego a través de un Cloudflare Tunnel, porque el nombre `.local` solo se resuelve por mDNS, que no cruzaba entre mi red por cable y mi Wi-Fi. Eso me empujó a mirar la máquina más rápida que tenía sobre el escritorio.

## Paso 2: el problema del Mac, ARM contra x86

Mi Mac es Apple Silicon, o sea arm64. Mi VPS es x86_64. De ahí salen dos problemas distintos:

1. **macOS no puede ejecutar contenedores Linux.** Los contenedores comparten el kernel del host, y macOS no tiene kernel de Linux. Todas las herramientas de Docker en un Mac levantan una pequeña máquina virtual Linux y ejecutan los contenedores dentro.
2. **Esa VM también es arm64.** Un `docker build` normal en el Mac produce una imagen arm64. Si la ejecutas en un servidor x86, falla con `exec format error`. Tienes que pedir la arquitectura del servidor con `docker build --platform linux/amd64`.

Así que la VM tiene que ejecutar código x86_64. Hay dos maneras:

- **La emulación con QEMU** traduce cada instrucción por software. Funciona en todas partes, pero es muchas veces más lenta, y un build grande de Next.js puede tardar horas o quedarse sin memoria.
- **Rosetta**, el traductor x86 de Apple, puede correr dentro de una VM Linux a través del Virtualization.framework de Apple. Es mucho más rápido. Tanto Docker Desktop como Colima pueden usarlo.

Hay una tercera opción, que descubrí la última: no ejecutar casi nada del build como x86. Eso es el paso 5.

![Diagrama de cómo un Mac con Apple Silicon compila una imagen Linux x86: macOS en arm64 no tiene kernel de Linux, así que el Virtualization.framework de Apple ejecuta una VM Linux arm64 con el motor de Docker, de Colima (a través de Lima) o de Docker Desktop. Las etapas de build (npm ci, next build) usan FROM --platform=$BUILDPLATFORM y corren de forma nativa en arm64, sin emulación. Solo la etapa de runtime (node_modules de producción, next start) es linux/amd64 y corre con Rosetta. Antes, todo el build corría bajo Rosetta: el pre-renderizado tardaba 6,5 minutos y las descargas de Google Fonts fallaban por tiempo de forma aleatoria. Después: pre-renderizado en menos de 2 minutos, el build entero en unos 4 minutos y sin fallos de fuentes. El resultado es una imagen linux/amd64 que corre tal cual en un VPS x86, porque la salida de .next es JavaScript plano.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205b.svg)

## Paso 3: Docker Desktop

Docker Desktop fue la primera opción obvia: `brew install --cask docker-desktop`, arrancarlo y compilar. Rosetta viene activado por defecto en Apple Silicon.

Funcionó, pero antes salieron dos problemas:

1. **El build murió en la página 625 de 4.803** con `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`. Ese mensaje no dice nada de memoria, pero era eso: la VM tenía solo 3,8 GB (ajustes viejos de una instalación anterior), los workers de Next.js la llenaron y el motor de Docker dentro de la VM murió. Cuando subí la memoria a 15 GB en Settings > Resources, el mismo build pasó.
2. **No pude automatizar sus ajustes.** Docker Desktop guarda la configuración en un archivo dentro de `~/Library/Group Containers/`, que macOS protege. Desde una terminal, leerlo falla con `Operation not permitted`. La memoria, Rosetta y "abrir al iniciar sesión" son clics en la app.

Con 15 GB y 3 workers, el pre-renderizado tardó **9,6 minutos** y el build entero unos **11 minutos**, más del doble de rápido que el portátil, aunque cada instrucción pase por Rosetta.

Lo que no me gustó: el icono de la ballena se queda en la barra de menús todo el tiempo que Docker Desktop está abierto, y quiere arrancar al iniciar sesión. Yo solo necesito Docker unos minutos por deploy. Existen `docker desktop start` y `docker desktop stop`, así que el script podría encenderlo y apagarlo, pero sigue siendo una app de escritorio completa para un trabajo en segundo plano.

## Paso 4: Colima, la alternativa a Docker Desktop que me quedé

[Colima](https://github.com/abiosoft/colima) es una herramienta de línea de comandos gratuita y de código abierto que ejecuta una VM Linux con el motor de Docker, construida sobre [Lima](https://lima-vm.io/) (máquinas virtuales Linux para macOS). No hay app, ni ventana, ni icono en la barra de menús. Usas el mismo comando `docker`, el mismo Dockerfile y el mismo login al registro, y las imágenes salen idénticas, porque el motor de dentro es el mismo que usan Docker Desktop y tu servidor Linux.

Lo que no tienes: el panel de Docker Desktop, las extensiones, Docker Scout ni el interruptor de Kubernetes. Un script de build no necesita nada de eso.

Instalación:

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` usa el Virtualization.framework de Apple, `--vz-rosetta` activa Rosetta para imágenes x86, y los ajustes son simples flags, así que un script puede definirlos. El primer `colima start` crea la VM; los siguientes la reutilizan.

En mi script de deploy, el build en el Mac arranca la VM, compila y la vuelve a apagar, incluso si el build falla:

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Libera el disco después de cada deploy

Apagar la VM devuelve su memoria, no su disco. La caché del build de Docker vive dentro del archivo de disco de la VM, y en una sola tarde con tres deploys ese archivo creció hasta 24 GB y a mi Mac le quedaban solo 10 GB libres. Después del push las imágenes ya están en GHCR, así que en local ya no hace falta nada. Ahora el script limpia justo después del push:

```bash
free_disk() {
  docker builder prune -af          # the build cache
  docker image prune -af            # local images, already in GHCR
  colima ssh -- sudo fstrim -a      # give the freed blocks back to macOS
}
docker push "$IMAGE:$TAG" && docker push "$IMAGE:latest"
free_disk
stop_vm
```

La última línea es la que importa. Borrar archivos dentro de la VM no encoge el archivo de disco en el Mac: la VM tiene que decirle a macOS qué bloques están libres. Con `fstrim /` el archivo se quedó en 21 GB, porque los datos de Docker están en otro punto de montaje dentro de la VM. `fstrim -a` hace trim de todos los puntos de montaje, y el archivo pasó de 21 GB a 2,2 GB.

La contrapartida es que el siguiente deploy compila sin caché. En una app de Next.js más grande que despliego de la misma forma, son unos 21 minutos en vez de 14. Yo elegí el disco libre. Si haces deploy muchas veces al día, conserva mejor una parte de la caché: `docker builder prune -af --keep-storage 10GB`.

### Tiempos de build con Colima

Estos tiempos son con todo el build corriendo bajo Rosetta. El paso 5 los reduce a la mitad.

| Setup | Workers | Pre-renderizado | Build completo |
| --- | --- | --- | --- |
| Colima, 12 GB | 3 | 13,4 min | unos 14 min |
| Colima, 16 GB | 4 | 6,6 min | 8 min 22 s |
| Colima, 16 GB | 8 | 9,5 min | unos 11 min |

Más workers no es más rápido: con 8, los workers, el proceso principal de Next.js y Rosetta compiten por las 8 CPUs de la VM, y el prerenderizado tardó 9,5 minutos en vez de 6,6. Cuatro es el punto óptimo en este Mac.

Con 16 GB y 4 workers, un deploy completo (build, subida a GHCR, cambio en Coolify) tardó unos **12 minutos**. En el portátil de casa tardaba unos 30, y en el propio VPS más de 20 minutos mientras tumbaba la otra app. Durante el build la VM usa 16 de los 24 GB de mi Mac; apagada no usa nada.

## Paso 5: deja de emular el build con $BUILDPLATFORM

Colima funcionaba, pero cada pocos builds uno fallaba en el primer minuto:

```
There was an issue establishing a connection while requesting https://fonts.gstatic.com/s/...woff2
Error: Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'
```

`next/font/google` descarga los archivos de las fuentes durante el build, y mi web carga cinco fuentes manuscritas, entre ellas japonesas, chinas y coreanas, que Google divide en cientos de archivos pequeños. Al principio culpé a la red de la VM, pero pasó todas las pruebas: 300 descargas en paralelo de esos mismos archivos funcionaron en un contenedor normal y dentro de un paso de `docker build`, tres veces seguidas. Lo lento era el propio descargador. Corre dentro del binario nativo de Turbopack, y en el Mac ese binario era código x86 ejecutándose con Rosetta, así que a veces se quedaba sin tiempo.

La solución de verdad es no ejecutar el build como x86 en absoluto. Un Dockerfile multi-stage puede ejecutar algunas etapas en la CPU de la propia máquina y solo la última en la CPU de destino. Docker pasa `$BUILDPLATFORM` (la máquina donde compilas) a cada build:

```dockerfile
# Install and build on the build machine's own CPU: native arm64 on a Mac, amd64 on an x86 box.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS deps
# ...npm ci...

FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
# ...COPY, npm run build...

# Production dependencies and the runtime stay on the target platform (linux/amd64).
FROM node:22-bookworm-slim AS prod-deps
# ...npm ci --omit=dev...

FROM node:22-bookworm-slim AS runtime
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build --exclude=node_modules --exclude=.next/cache /app ./
```

Esto es seguro porque la salida de `.next` es JavaScript plano y archivos estáticos que corren en cualquier CPU. Lo único que depende de la CPU en una app de Next.js es `node_modules` (paquetes nativos como `sharp`), y el runtime los recibe de `prod-deps`, instalados para amd64. En la máquina de build x86 no cambia nada, porque ahí `$BUILDPLATFORM` ya es amd64.

Comprobé el resultado antes de desplegar: `docker image inspect` indica `amd64`, `node -p process.arch` dentro del contenedor imprime `x64`, y la home, el blog y este post en tres idiomas devolvieron 200.

| Colima, 16 GB, 4 workers | Pre-renderizado | Build completo |
| --- | --- | --- |
| Todo el build bajo Rosetta | 6,6 min | 8 min 22 s |
| Etapas de build nativas (`$BUILDPLATFORM`) | **menos de 2 min** (116 s) | **4 min 6 s** |

El código compila en 8 segundos en vez de 13 a 21, y los errores de fuentes desaparecieron. Un deploy completo desde el Mac ahora tarda unos 7 u 8 minutos, y casi todo es subir la imagen desde casa.

## Colima vs Docker Desktop vs un Linux en casa

| | Linux en casa | Docker Desktop | Colima |
| --- | --- | --- | --- |
| Compila imágenes x86 | De forma nativa | Rosetta (solo la etapa de runtime con `$BUILDPLATFORM`) | Igual que Docker Desktop |
| Build completo (esta web) | ~25 min | ~11 min (15 GB, todo el build bajo Rosetta) | ~4 min (16 GB, etapas de build nativas) |
| Interfaz o icono en la barra de menús | Ninguno | Sí, mientras corre | Ninguno |
| Ajustes desde un script | Sí | No (archivo protegido) | Sí (flags) |
| Tiene que estar encendido y accesible | Sí | No | No |
| Usa la RAM de tu Mac | No | Sí, mientras corre | Sí, mientras corre |
| Precio | Hardware que ya tienes | Gratis para uso personal y pequeñas empresas | Gratis, código abierto |

**OrbStack** es la otra alternativa popular a Docker Desktop (y "orbstack vs docker desktop" es una búsqueda habitual). Es una app de Mac pulida y rápida, con soporte de Rosetta y gratis para uso personal. No la probé, porque yo quería cero interfaz, y Colima me da justo eso.

## Cómo encaja Coolify

Coolify puede ejecutar una imagen ya compilada en vez de compilar desde Git. Hay cuatro cosas que configurar, y cada una me costó un intento fallido.

**1. Una imagen privada necesita un login al registro en el servidor.** Mi paquete de GHCR es privado, así que el pull de Coolify falló hasta que el servidor inició sesión. Usa un token de GitHub que solo tenga `read:packages` e inicia sesión con el usuario que ejecuta Docker para Coolify, que es root en una instalación estándar:

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

Mi primer intento como usuario normal falló con `error saving credentials: ... permission denied`, porque la carpeta `~/.docker` de ese usuario pertenecía a root. La máquina de build necesita un token aparte con `write:packages` para subir.

**2. No se puede cambiar el build pack de una app existente.** Intenté pasar mi app de Railpack a Docker Image con la API de Coolify y me salió `The selected build pack is invalid`. Crear una app nueva con Docker Image y mover los dominios funciona, a costa de un minuto de caída y de copiar todas las variables de entorno. Yo cambié el ajuste en la propia base de datos de Coolify, tras guardar una copia de la fila. Funciona, pero es una edición directa de una base de datos de producción: hazlo solo si sabes cómo deshacerla.

**3. El health check de Coolify necesita curl dentro del contenedor.** Ejecuta `curl` (o `wget`) dentro de tu contenedor. Las imágenes `node:*-slim` no traen ninguno, así que todos los deploys se marcarían como unhealthy y se revertirían. Añade una línea a la etapa de runtime:

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. Haz el deploy con la API y desactiva el deploy al hacer push.** Si no, cada `git push` lanza un deploy. El endpoint de deploy ahora usa POST; un GET devuelve `405` con `This endpoint has changed to a POST request.`:

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

El token solo necesita el permiso **deploy**. Lo guardo en el `.env` del proyecto, que está en el gitignore, y `.env.example` documenta la variable con un valor de ejemplo.

## El orden del script de deploy

`npm run deploy` elige dónde compilar, y Coolify nunca compila:

![Diagrama de lo que hace npm run deploy: si hay Colima o Docker Desktop en este Mac, compila en el Mac (arranca la VM, compila linux/amd64, reintenta una vez si falla, sube la imagen, apaga la VM). Si no, prueba el Linux de casa en la red local y luego a través de un Cloudflare Tunnel, y compila ahí (envía el código, compila, sube, limpia). Si ninguno funciona, se detiene con un error y la web conserva la imagen actual. Ambos builds terminan con un deploy por la API de Coolify: el VPS descarga latest y cambia el contenedor cuando está healthy. Coolify nunca compila; un git push solo respalda el código.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` fuerza el Linux de casa, que uso mientras el Mac está ocupado grabando. Si todo falla, no se pierde nada: la web en vivo conserva la imagen que ya tiene. Para volver atrás, pon en Coolify la etiqueta de una imagen con un commit anterior y vuelve a hacer el deploy.

## Errores que cometí y cómo los arreglé

| Qué pasó | Causa | Solución |
| --- | --- | --- |
| Otra app del VPS devolvía 503 en cada deploy | `next build` en el servidor de 8 GB gastaba unos 3,3 GB y casi toda la CPU durante más de 20 min | Compilar en otro sitio y descargar una imagen |
| El primer build falló con `Google OAuth is not configured` | El build necesita variables de entorno del servidor que solo tenía Coolify | `.env.build` montado como secreto de BuildKit |
| La imagen era de 3 GB en una sola capa, así que cada push subía 3 GB | Las dependencias y la app en el mismo `COPY` | Etapa separada de dependencias de producción, `COPY --exclude=node_modules --exclude=.next/cache`: dos capas de 649 MB y 1,1 GB, 2,7 GB en total |
| `ssh` a la máquina de casa fallaba | El nombre `.local` solo se resuelve por mDNS | Recurrir a un Cloudflare Tunnel |
| El build en el Mac murió con `error reading from server: EOF` | La VM de Docker se quedó sin memoria (3,8 GB) | Más memoria para la VM; limitar los workers |
| No podía cambiar los ajustes de Docker Desktop desde la terminal | macOS protege su archivo de ajustes | Colima: los ajustes son flags |
| Un build de prueba de una app más grande murió en `Collecting page data using 7 workers` con `cannot allocate memory` | Next.js arranca un worker por CPU menos uno; con 8 CPUs eran 7 copias de un bundle de servidor grande | Limitar `experimental.cpus` (2 workers caben en 12 GB) |
| Algunos builds en el Mac fallaban al azar: las descargas de Google Fonts terminaban con "issue establishing a connection" | Todo `next build` corría como x86 bajo Rosetta y el descargador de fuentes de Turbopack se quedaba sin tiempo. La red de la VM estaba bien: 300 descargas en paralelo pasaron en un contenedor y en un paso de build | `FROM --platform=$BUILDPLATFORM` en las etapas de instalación y build, así solo la etapa de runtime es x86. Un contenedor de calentamiento y un reintento solo ayudaban a veces |
| `colima delete` apenas liberó disco | Colima conserva el disco de datos por defecto | `colima delete --data` |
| El disco de Colima se quedó en 21 GB después de limpiar la caché del build | El archivo de disco de la VM solo encoge cuando la VM hace trim, y `fstrim /` se saltó el punto de montaje de los datos de Docker | `colima ssh -- sudo fstrim -a` después del prune: de 21 GB a 2,2 GB |
| Tras desinstalar Docker Desktop, los logins a registros dejaron de funcionar | `credsStore: desktop` apunta a un helper que viene con Docker Desktop | `brew install docker-credential-helper`, poner `"credsStore": "osxkeychain"` y volver a iniciar sesión |
| El paso de deploy devolvió 405 | El endpoint de deploy de Coolify ahora es POST | `curl -X POST` |

## Pros y contras de compilar en tu Mac

**Pros**

- Rápido: unos 4 minutos para un build que tardaba 25 en el portátil de casa y más de 20 en el VPS.
- El VPS solo descarga y ejecuta imágenes, así que un deploy no puede dejar sin recursos a las demás apps.
- Sin minutos de GitHub Actions y sin una máquina extra que tenga que estar encendida.
- Cada build tiene una etiqueta de commit, así que volver atrás es elegir una etiqueta anterior.

**Contras**

- El Mac va ocupado esos minutos: ventiladores y 16 GB de RAM.
- Disco: el disco de la VM y la caché del build ocupan espacio. Mi disco libre pasó de 46 GB a 11 GB después de probar una segunda app, más grande. Ahora el script borra la caché y las imágenes después de cada push y hace trim de la VM, así que se queda en unos 2 GB; el coste es un build sin caché la próxima vez.
- Subir una capa de 1 GB desde una conexión doméstica tarda unos minutos.
- La tubería es tuya: cuando Coolify o GHCR cambian algo (como el endpoint POST), el script necesita un arreglo.

## Probar primero con una app más grande

Antes de pasar una segunda app a este sistema, la compilé una vez en Colima. Dos lecciones:

1. **Vigila el número de workers.** Next.js usa un worker por CPU menos uno para recoger datos de página y pre-renderizar. El VPS tiene 2 CPUs, así que solo usaba 1 worker. La VM del Mac tenía 8, arrancó 7 y se quedó sin memoria. Con 2 workers el build tardó 14 minutos; el VPS tarda unos 40.
2. **Revisa qué hace tu build además de compilar.** Esa app ejecuta migraciones de base de datos y publica assets estáticos en un CDN durante `docker build`. Un build de prueba con los ajustes de producción habría cambiado producción. Probé con el `.env` de desarrollo y la subida al CDN desactivada, y luego ejecuté la imagen en local y comprobé su endpoint de salud y sus páginas.

## Preguntas frecuentes

### ¿Colima es lo mismo que Docker?
Colima ejecuta el mismo motor de Docker (`dockerd`) dentro de una VM Linux, así que el comando `docker`, los Dockerfiles, buildx y los logins a registros funcionan igual, y las imágenes son idénticas. Lo que deja fuera es la app de escritorio que rodea al motor: el panel, las extensiones y el icono de la barra de menús.

### Colima vs Docker Desktop: ¿cuál debería usar?
Si quieres interfaz gráfica, extensiones o Kubernetes con un clic, usa Docker Desktop. Si usas Docker desde la terminal o desde scripts, Colima es más ligero, no tiene icono y sus ajustes son flags de línea de comandos. En mis builds, Colima con 16 GB y etapas de build nativas fue el más rápido de los setups que probé.

### ¿Cómo compilo una imagen linux/amd64 en un Mac M1, M2 o M3?
Ejecuta Docker en una VM con Rosetta (Colima: `--vz-rosetta`; Docker Desktop: "Use Rosetta for x86_64/amd64 emulation") y compila con `docker build --platform linux/amd64`. Sin el flag de plataforma obtienes una imagen arm64 que falla en un servidor x86 con `exec format error`. Más rápido aún: ejecuta las etapas de instalación y build de forma nativa con `FROM --platform=$BUILDPLATFORM`, así Rosetta solo ejecuta la pequeña etapa de runtime.

### ¿Por qué falló mi build de Docker con `error reading from server: EOF`?
Normalmente la VM de Docker se quedó sin memoria y el motor murió a mitad del build. Dale más memoria a la VM o reduce el paralelismo del build. En Next.js, baja `experimental.cpus`.

### ¿Cómo libero el espacio en disco que usa Colima?
Borra la caché del build y las imágenes con `docker builder prune -af` y `docker image prune -af`, y luego ejecuta `colima ssh -- sudo fstrim -a` para que la VM devuelva el espacio liberado a macOS. Sin el trim, el archivo de disco en el Mac no encoge. Para quitarlo todo, `colima delete --data` borra la VM y su disco de datos.

### ¿Puede Coolify descargar una imagen privada de GHCR?
Sí. Inicia sesión en `ghcr.io` con el Docker del servidor usando un token con `read:packages`, con el usuario con el que Coolify ejecuta Docker (root en una instalación estándar), y luego usa el build pack Docker Image con el nombre y la etiqueta de tu imagen.

### ¿Sigo necesitando GitHub Actions?
No. La imagen se compila en tu propia máquina y se sube directamente al registro. Un `git push` solo respalda el código.

## Siguientes pasos

Si tu app de Next.js se queda sin memoria en el propio VPS, lee [cómo configuro los límites de memoria de Next.js en Coolify](/blogs/nextjs-memory-limits-vps-coolify) y [el watchdog para heap out of memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog). Si un deploy de Coolify sigue fallando el health check, [este post sobre health checks de Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack) cubre las causas más comunes.
