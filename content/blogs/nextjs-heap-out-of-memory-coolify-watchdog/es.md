---
title: "Cómo solucionar el JavaScript heap out of memory de Next.js en Coolify (y mantener la web en pie)"
seoTitle: Cómo solucionar heap out of memory de Next.js en Coolify
description: Una fuga de memoria dejó mi Next.js en Coolify con 503 y sin reinicio. Cómo leí el crash, por qué Docker no reinició y el cron watchdog que añadí.
category: Despliegue
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, fuga de memoria node docker, coolify contenedor unhealthy reiniciar, docker reiniciar contenedor unhealthy, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip es un editor de vídeo de escritorio cuya web corre en Next.js y Coolify, y esta fuga de memoria le tocó a su app web.
rankizzBlurb: Rankizz vigila si tus páginas posicionan en Google y si las citan los buscadores con IA, así unos minutos de 503 no pasan desapercibidos en tu tráfico.
---

Mi app de Next.js en Coolify se cayó a las 2 a. m. UTC con la página 503 "Site not available" de Traefik. El día anterior el mismo síntoma tuvo otra causa: un scraper machacando páginas sin caché ([la historia está aquí](/blogs/nextjs-dynamic-routes-503-scraper-coolify)). Esta vez el tráfico era normal. El proceso de Node estaba perdiendo memoria. Cuando el heap se acercó a su límite, el garbage collector se puso a trabajar sin parar, cada petición tardaba entre 10 y 30 segundos y el healthcheck se quedó sin respuesta.

Lo peor: nada lo reinició. Docker solo reinicia un contenedor cuando el proceso termina, y un proceso atascado en el garbage collection no ha terminado. Simplemente no puede responder.

En este post te cuento cómo leí el crash en los logs, por qué el contenedor siguió roto, el cron watchdog que ahora mantiene la web en pie y cómo estoy buscando la fuga en sí.

![Diagrama: el contenedor arranca con unos 950 MB, la memoria crece unos 2 GB por hora, el heap de V8 se acerca a su límite de 2,2 GB y el garbage collection trabaja sin parar al 155 % de CPU con peticiones de 10 a 30 segundos. Si la memoria se queda justo por debajo del límite, /api/health agota el tiempo 3 veces, Coolify marca el contenedor como unhealthy y Traefik sirve la página 503 mientras el proceso sigue vivo, así que nada lo reinicia. Si supera el límite, V8 termina con "JavaScript heap out of memory" y Docker lo reinicia. La solución: un cron watchdog cada 5 minutos reinicia el contenedor cuando está unhealthy o supera los 3 GB.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## Respuesta rápida

1. Busca `heap out of memory` en los logs del contenedor. Si aparece, al proceso de Node se le acabó el heap, no al servidor.
2. Mira el tráfico en el access log del proxy. Si las peticiones por minuto eran normales, es una fuga, no una avalancha.
3. Docker no reinicia un contenedor por estar `unhealthy`. Añade un cron en el host que lo reinicie cuando esté unhealthy o pase de un límite de memoria.
4. Haz que el cron sea seguro: que no actúe durante los deploys, durante los rolling deploys ni en los primeros 10 minutos tras un arranque.
5. Encuentra la fuga con un heap snapshot: arranca Node con `--heapsnapshot-near-heap-limit=1` y compara snapshots en Chrome DevTools.

## Dónde lo ejecuté

| Elemento | Valor |
| --- | --- |
| App | La web de marketing y la app web de Subclip, un editor de vídeo de escritorio |
| Framework | Next.js 16.3, App Router, standalone output, build con Dockerfile |
| Runtime | Node.js 24, agente de New Relic 14.3.4 precargado con `node -r` |
| Host | Coolify, proxy Traefik, un contenedor de la app |
| Servidor | VPS de 2 vCPU y 8 GB de RAM |
| Healthcheck | `/api/health`, cada 30 s, timeout de 10 s, 3 reintentos |
| Fecha | Diciembre de 2026 |

## Cómo se veía la caída

Los visitantes vieron la página 503 sin más durante unos seis minutos. En el servidor:

- El contenedor estaba `unhealthy`.
- Usaba un 155 % de CPU (casi los dos núcleos) y 3,6 GB de memoria.
- `/api/health`, una ruta que devuelve unos pocos bytes, tardaba más de 10 segundos.
- `docker inspect` mostraba `RestartCount: 1` y `OOMKilled: false`.

Un reinicio significaba que algo ya se había caído antes esa noche. `OOMKilled: false` significaba que no lo había matado el kernel de Linux.

## Qué significa "JavaScript heap out of memory"

Cada objeto que crea tu JavaScript (strings, arrays, JSON de la base de datos, HTML renderizado, entradas de caché) vive en una zona de memoria llamada **heap**. Node ejecuta JavaScript sobre V8, el mismo motor que Chrome, y V8 gestiona ese heap por ti. Tú nunca liberas memoria a mano. Lo hace el **garbage collector** (GC), que cada cierto tiempo busca los objetos a los que ya no apunta nada y los libera.

V8 divide el heap en dos:

| Parte | Qué vive ahí | Cómo se limpia |
| --- | --- | --- |
| Young generation | Objetos nuevos y de vida corta, como los datos de una petición | **Scavenge**: pequeño, rápido, se ejecuta muy a menudo |
| Old generation | Objetos que sobrevivieron a varios scavenges, como cachés, módulos y conexiones de larga vida | **Mark-Compact**: recorre todos los objetos vivos, es lento y pausa el JavaScript |

La mayor parte de la memoria la libera el Scavenge, que es barato: termina una petición, sus objetos dejan de ser alcanzables y desaparecen. La memoria solo se vuelve un problema cuando los objetos se **promocionan** una y otra vez a la old generation y nunca mueren.

La old generation tiene un tamaño máximo. Cuando el heap se acerca a él, V8 ejecuta Mark-Compact cada vez más seguido para hacer sitio. Cada pasada libera menos, porque los objetos siguen en uso. Esta es la fase lenta:

- **El JavaScript se detiene mientras trabaja el GC.** Node ejecuta tu código en un solo hilo, así que mientras corre el GC no se atiende ninguna petición. Ni siquiera un healthcheck.
- **La CPU pasa del 100 %.** V8 hace parte del GC en hilos auxiliares, así que un solo proceso de Node puede usar más de un núcleo. El mío marcaba un 155 % en un servidor de 2 núcleos.
- **Las peticiones que tardaban 50 ms pasan a tardar entre 10 y 30 segundos,** porque esperan detrás de las pausas del GC.

Al final una asignación pide memoria, ni un Mark-Compact completo consigue liberar suficiente y V8 detiene el proceso con `FATAL ERROR: ... JavaScript heap out of memory`. Este error no se puede capturar en el código. El proceso desaparece.

Así que "heap out of memory" no significa que al servidor se le haya acabado la RAM. Significa que **el heap de JavaScript llegó al límite de V8**, y casi siempre pasa por una de estas dos razones:

| Causa | Qué pasa | Cómo se ve |
| --- | --- | --- |
| **Fuga** | Algo guarda referencias a objetos que ya no necesita: una caché que solo crece, event listeners que se añaden en cada petición, timers o closures que retienen datos de la petición | La memoria sube de forma constante y el crash llega tras un tiempo parecido en cada ejecución |
| **Pico** | Una petición carga muchísimo de golpe, como una tabla entera o un archivo grande leído en memoria | La memoria salta de repente, muchas veces justo después de una petición concreta |

La mía era del primer tipo.

## Leer el crash en los logs

Los logs del contenedor tenían la respuesta del crash anterior:

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

Cómo leer una línea de GC: `2015.0 (2042.0) -> 1978.2 (1998.5) MB` es el heap en uso (y el heap reservado) antes y después de esa recolección. `mu` es la **mutator utilization**: la parte del tiempo en que tu JavaScript pudo ejecutarse en lugar del GC. `current mu = 0.269` significa que justo antes del crash el GC se llevaba cerca del 73 % del tiempo.

Cuatro cosas ahí dentro:

- **"Ineffective mark-compacts near heap limit"** significa que el garbage collector hizo una recolección completa y casi no liberó nada: de 2015 MB a 1978 MB, con un límite de unos 2,2 GB. Algo sigue referenciando esa memoria, así que no se puede liberar. Así es una fuga.
- **Ni siquiera el Scavenge podía con todo.** "allocation failure" ahí significa que un objeto nuevo no cabía, así que V8 tuvo que recolectar antes. Con casi todo todavía en uso, apenas se liberó nada.
- **El crash llegó a los 2.800.390 ms, unos 47 minutos después de arrancar el proceso.** Ese es el número al principio de cada línea de GC. Un proceso que muere con esa regularidad pierde memoria de forma constante, no reacciona a una petición mala.
- **Es V8 rindiéndose, no el kernel.** V8 tiene su propio límite de heap y aborta el proceso al llegar a él. Por eso `OOMKilled` era false: el contenedor no tenía límite de memoria y al servidor aún le sobraba RAM.

Puedes comprobar tu límite de heap dentro del contenedor:

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

En mi servidor de 8 GB devolvió `2240`, o sea unos 2,2 GB. Node elige el valor por defecto según la memoria de la máquina y puedes cambiarlo con `--max-old-space-size`. La memoria total del contenedor (3,6 GB) era mayor que el heap porque los buffers, el código nativo y el propio código viven fuera del heap.

## Descartar un pico de tráfico

El día anterior un scraper había provocado el mismo 503, así que revisé primero el tráfico. El access log JSON de Traefik en el host tiene una línea por petición. Peticiones por minuto de la app antes de la caída:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

Se mantuvo entre 50 y 100 peticiones por minuto, lo habitual. Lo que cambió fue el tiempo que tardaba cada una. Suma `Duration` por minuto (está en nanosegundos) y el salto salta a la vista:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

Las mismas peticiones, diez veces más tiempo total. La app se volvió lenta por sí sola. En una avalancha, las dos cifras suben a la vez.

## Por qué el contenedor nunca se reinició

Esto puede acabar de dos maneras, y solo una se arregla sola:

| Qué pasa | Resultado |
| --- | --- |
| El heap supera el límite | V8 aborta, el proceso termina y Docker reinicia el contenedor. Una caída corta. |
| El heap se queda justo por debajo del límite | El garbage collection trabaja sin parar. El proceso sigue vivo, así que Docker no hace nada. El healthcheck falla, Traefik saca el contenedor del enrutado y el 503 dura hasta que alguien lo reinicia a mano. |

La segunda fue la que me tocó a las 2 a. m. Docker a secas nunca reinicia un contenedor por estar `unhealthy`. El healthcheck solo cambia el estado, y Traefik usa ese estado para dejar de enviarle tráfico. Con un solo contenedor, no queda nada a lo que enrutar.

## El cron watchdog

Reiniciar el contenedor libera la memoria. No se puede limpiar desde fuera, porque la memoria pertenece al proceso de Node.

La solución simple sería un reinicio cada hora. No lo hice: con un solo contenedor, cada reinicio son unos 20 segundos de 503, aunque la memoria esté bien. En su lugar, un script se ejecuta cada 5 minutos y reinicia solo cuando algo va mal.

![Diagrama: cada 5 minutos cron ejecuta el watchdog. Si hay un deploy de Coolify en marcha (existe un contenedor coolify-helper), no hace nada. Si no hay exactamente un contenedor de la app, es un rolling deploy, así que no hace nada. Si el contenedor lleva menos de 10 minutos arriba, no hace nada. Si está unhealthy o por encima de 3 GB de memoria, hace docker restart del contenedor y registra el motivo; si no, no hace nada.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

Guárdalo en el host como `~/bin/app-watchdog.sh`:

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

Después dale permisos de ejecución y añádelo al crontab de un usuario que pueda ejecutar `docker`:

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

Por qué está cada comprobación:

- **El UUID de la app de Coolify, no el nombre completo del contenedor.** Coolify añade al nombre una marca de tiempo del deploy, así que el nombre cambia en cada deploy. El prefijo del UUID no.
- **Salta mientras corra `coolify-helper`.** Ese contenedor existe durante los builds y los deploys. Reiniciar la app en mitad de un deploy puede dejar a Coolify sin saber cuál es el contenedor actual.
- **Salta si hay dos contenedores de la app.** En un rolling deploy el contenedor viejo y el nuevo corren a la vez, y el nuevo muchas veces aún está arrancando.
- **Salta durante los primeros 10 minutos.** Next.js gasta más CPU y memoria mientras calienta, y el healthcheck tiene un start period.
- **`sed 's/B$//'` antes de `numfmt`.** `docker stats` imprime `849.2MiB`, y `numfmt` solo entiende `849.2Mi`.
- **Límite de 3 GB.** El límite del heap es de unos 2,2 GB y el contenedor usa cerca de 1 GB más que el heap. Por encima de 3 GB ya está cerca de la fase lenta. Ajústalo a lo que veas en tu servidor.

Saltó de verdad en la primera hora:

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

La app había pasado de unos 950 MB a 3,1 GB en una hora. `docker restart` tardó 11 segundos y la web volvió unos 20 segundos después. Sin el watchdog, habría sido otro 503 hasta que alguien se diera cuenta.

## Otras formas de mantenerla en pie

| Opción | Qué hace | Por qué no me quedé ahí |
| --- | --- | --- |
| Bajar `--max-old-space-size` | V8 se cae antes y Docker lo reinicia | La fase lenta previa al crash sigue ocurriendo, solo que antes |
| Límite de memoria del contenedor en Coolify | El kernel mata el contenedor al llegar al límite y Docker lo reinicia | Igual: solo actúa después de la fase lenta. Y un límite demasiado bajo mata la app durante los builds de páginas grandes |
| Dos réplicas | Se puede reiniciar un contenedor mientras el otro sirve tráfico | Coolify ejecuta un contenedor por app en un solo servidor, salvo en los rolling deploys |
| Reiniciar cada hora | Libera memoria con un horario fijo | Unos 20 segundos de 503 cada hora, aunque la memoria esté bien |

El watchdog más un límite de heap basta para mantener la web en pie. No arregla la fuga.

## Pon límites de memoria antes del próximo incidente

Una fuga no es la única forma en que una app de Next.js se come un servidor pequeño. Los builds y el renderizado bajo demanda también lo hacen, y puedes limitar ambos de antemano:

1. **Limita los workers del build** con `experimental: { cpus: 2 }` en `next.config.ts`. Cada worker de generación estática puede gastar cerca de 1 GB, y Coolify construye en el mismo servidor donde corre la app.
2. **Limita el heap** con `NODE_OPTIONS=--max-old-space-size=<MB>` como variable solo de runtime. En Coolify, desmarca "Available at Buildtime", o `next build` corre con el mismo heap pequeño y falla.
3. **Pon un límite de memoria al contenedor** unos 400 MB por encima del tope del heap, para que el kernel reinicie la app antes de que deje sin memoria a la base de datos.
4. **Prerenderiza todo lo que puedas**, incluidas las rutas `opengraph-image`, y cachea las lecturas a la base de datos con `unstable_cache`.

Medí cada uno de estos ajustes en un build de 4.800 páginas, con las cifras de antes y después, en [cómo limitar la memoria de una app Next.js en un VPS](/blogs/nextjs-memory-limits-vps-coolify).

## Encontrar la fuga

Reiniciar cada hora no es una solución. Para encontrar qué retiene la memoria necesitas un heap snapshot: un archivo que lista cada objeto del heap y qué lo mantiene vivo.

**Consigue un snapshot automáticamente.** Añade esto a las variables de entorno de la app en Coolify y vuelve a desplegar:

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

Cuando el heap se acerca a su límite, Node escribe un archivo `.heapsnapshot` en el directorio de trabajo del proceso. Un `docker restart` conserva los archivos del contenedor, así que luego puedes copiarlo fuera. Un redeploy reemplaza el contenedor, así que copia el archivo antes de volver a desplegar:

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

El nombre del archivo lleva la fecha, la hora y el ID del proceso, algo como `Heap.20261204.030412.1.0.001.heapsnapshot`. `/app` es el directorio de trabajo en el Dockerfile standalone habitual de Next.js.

Escribir el snapshot necesita casi tanta memoria libre como el propio heap y pausa la app un rato. Pon el límite del watchdog lo bastante alto para que el snapshot se escriba antes del reinicio.

**O saca dos snapshots a mano.** Añade `--heapsnapshot-signal=SIGUSR2` a `NODE_OPTIONS` y envía la señal cuando la memoria ronde 1,2 GB y otra vez hacia los 2 GB. En la imagen habitual de Next.js, Node corre como proceso 1 dentro del contenedor, así que Docker puede enviarle la señal directamente:

```bash
docker kill --signal=SIGUSR2 <container>
```

**Compáralos.** Abre Chrome DevTools, ve a la pestaña Memory y carga los dos archivos. Elige la vista "Comparison" y ordena por "Size Delta". Lo que creció entre los dos snapshots es la fuga. Haz clic en un objeto y mira el panel "Retainers": muestra la cadena de referencias que lo mantiene vivo, que suele acabar en una variable a nivel de módulo.

### Mi principal sospechoso: el agente de APM

Los logs tenían una pista más. En los minutos previos al crash, el agente de New Relic (versión 14.3.4, cargado con `node -r`) escribió el mismo aviso cientos de veces:

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

Contándolos por hora desde que arrancó el contenedor:

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

Hubo 1.112 en unas cuatro horas, y la cifra subía y bajaba con el tráfico. Next.js 16 crea sus propios spans de OpenTelemetry, y mi agente está configurado para leerlos (`opentelemetry: { enabled: true }` en `newrelic.js`). Un aviso por tocar un span que ya terminó sugiere que el agente sigue guardando datos de peticiones ya acabadas. Esa es la clase de cosa que provoca fugas.

Todavía no está demostrado. La prueba es barata: pon `NEW_RELIC_ENABLED=false` unas horas y mira si la memoria sigue subiendo unos 2 GB por hora. Comparé el agente con Sentry en [New Relic vs Sentry para Next.js en Coolify](/blogs/new-relic-vs-sentry-nextjs-coolify).

### Por qué apareció justo ahora

El agente llevaba meses funcionando. Mi hipótesis: subo cambios a la rama main a menudo, y cada push redespliega la app y arranca un contenedor nuevo. Un contenedor que nunca vive más de una hora nunca se acerca al límite del heap. La noche del incidente fue el primer tramo largo sin deploys, así que la fuga tuvo tiempo de llenar el heap.

### Otras causas habituales

- **Cachés `Map` o arrays a nivel de módulo sin límite de tamaño.** La fuga clásica de Node: una caché que solo crece.
- **Rutas que cargan archivos enteros en un buffer.** Una ruta de descarga que lee un vídeo en memoria con `arrayBuffer()` lo retiene hasta que termina la petición. Eso es un pico, no una fuga, pero una petición que nunca termina lo convierte en una.

Actualizaré este post cuando la prueba y el snapshot confirmen la causa.

## Solución de problemas

| Síntoma | Causa probable | Qué revisar |
| --- | --- | --- |
| Página 503, contenedor `unhealthy`, 0 reinicios, CPU alta | La app está demasiado ocupada para responder: una fuga en su fase lenta, o demasiadas peticiones sin caché | `docker stats`, y luego el tráfico en el access log |
| `RestartCount` subió, `OOMKilled: false` | V8 llegó a su propio límite de heap y abortó | `docker logs` buscando `heap out of memory` |
| `RestartCount` subió, `OOMKilled: true` | El contenedor llegó a su límite de memoria y el kernel lo mató | Los límites de recursos de la app en Coolify |
| El watchdog nunca reinicia nada | `APP_PREFIX` incorrecto, o el usuario de cron no puede ejecutar `docker` | Ejecuta el script a mano con `bash -x` |
| `numfmt: invalid suffix in input` | `docker stats` imprime `MiB`, `numfmt` espera `Mi` | Quita la `B` final antes de `numfmt` |
| El watchdog reinicia durante un deploy | La comprobación de deploy no encaja con tu configuración | `docker ps` durante un deploy y busca el contenedor helper |

## Preguntas frecuentes

### ¿Qué significa "Ineffective mark-compacts near heap limit"?
V8 ejecutó una recolección completa cerca de su límite de heap y casi no liberó nada, así que aborta el proceso. Algo en tu código sigue reteniendo referencias a esa memoria: una fuga, o una sola petición que carga muchísimos datos.

### ¿Docker reinicia un contenedor unhealthy?
No. En Docker a secas y en Docker Compose, un healthcheck que falla solo cambia el estado a `unhealthy`. La política de reinicio solo actúa cuando el proceso termina. Un proxy como Traefik usa el estado para dejar de enrutar tráfico al contenedor. Necesitas otra cosa, como un cron, para reiniciarlo.

### ¿Debería subir --max-old-space-size sin más?
Solo si la app necesita más memoria para su trabajo normal. Con una fuga, un heap mayor solo retrasa el crash, y la fase lenta previa se alarga, porque cada garbage collection tiene más memoria que recorrer.

### ¿Por qué la memoria del contenedor es mayor que el límite del heap de Node?
El heap solo contiene objetos de JavaScript. Los buffers, los módulos nativos, el código compilado y las pilas de los hilos viven fuera. En un servidor de Next.js, el total suele ser cerca de 1 GB más que el heap.

### ¿Es seguro reiniciar un contenedor de Coolify desde cron?
Sí, si el job se salta los deploys y los rolling deploys y deja en paz a los contenedores nuevos. `docker restart` conserva el mismo contenedor, así que Coolify sigue sabiendo de él. Cuenta con unos segundos de 503 mientras la app arranca.

## Siguientes pasos

- Limita la memoria del build y del runtime antes del próximo incidente: [Cómo limitar la memoria de una app Next.js en un VPS](/blogs/nextjs-memory-limits-vps-coolify).
- Asegúrate de que tu healthcheck sea ligero y esté bien configurado: [Healthchecks para Next.js en Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Lee los logs de tu app desde Coolify: [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify).
- Descarta la otra causa del mismo 503: [Cómo un scraper tumbó mi app de Next.js en Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

Cuando la web vuelva a estar arriba, [Rankizz](rankizz:inline-guide-tracking) te dice si la caída te costó posiciones en Google o citas en los buscadores con IA.
