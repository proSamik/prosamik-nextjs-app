---
title: Cómo ejecutar Scheduled Tasks de Coolify en el servidor host, no en un contenedor
seoTitle: Cómo ejecutar Scheduled Tasks de Coolify en el host
description: Lanza scripts del host desde las Scheduled Tasks de Coolify con un helper privilegiado con pid host y nsenter, y ve el estado y el log de cada cron en el panel.
category: Despliegue
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify scheduled tasks host
keywords: [coolify tareas programadas, coolify cron en el host, nsenter docker host, ejecutar comando del host desde un contenedor, docker pid host privileged, reemplazar crontab con coolify, api de tareas programadas de coolify, runuser login shell, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar la ejecución de una tarea programada y su log en el panel para un runbook.
rankizzBlurb: Rankizz mide si tus guías de self-hosting posicionan en Google y si las citan las búsquedas con IA, y su API REST y su servidor MCP encajan en informes programados.
---

Las Scheduled Tasks de Coolify ejecutan un comando dentro de un contenedor. Si tu tarea vive en el host (un entorno virtual de Python en tu carpeta personal, una CLI instalada para tu usuario, credenciales en `~/.config`), lo habitual es tirar de crontab, y entonces pierdes el panel: sin historial de ejecuciones, sin estado, sin aviso cuando falla. En esta guía te enseño cómo dejar la tarea en el host y lanzarla igualmente desde Coolify, con la salida y el código de salida de cada ejecución a la vista en el panel.

El truco es un pequeño servicio auxiliar: un contenedor de Ubuntu con `pid: host` y `privileged: true` que no hace nada más que dormir. Cada Scheduled Task ejecuta dentro de él `nsenter -t 1 -a runuser -l <user> -c <script>`, que entra en los namespaces del host y corre tu script con tu usuario normal. Yo moví cuatro informes (diario, semanal, mensual y uno de uso) de un crontab a esta configuración. Los nombres, rutas e IDs de abajo son marcadores de posición.

Esto le da al contenedor auxiliar control total del servidor. Lee la sección de seguridad antes de copiarlo.

![Diagrama: el programador de Coolify se dispara con una expresión cron y ejecuta docker exec en un contenedor auxiliar (ubuntu, sleep infinity, pid host y privileged). El auxiliar ejecuta nsenter -t 1 -a para entrar en los namespaces del host, luego runuser -l user para obtener un login shell con HOME y PATH, y después el script envoltorio en el host con su venv, sus CLIs y sus credenciales. La salida y el código de salida del script vuelven al log de ejecución de Coolify, donde el estado es igual al código de salida.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## Respuesta rápida

1. Crea en Coolify un servicio Docker Compose con un solo contenedor: `ubuntu:24.04`, `pid: host`, `privileged: true`, `command: ["sleep", "infinity"]`.
2. Deja en el host un script envoltorio corto que entre con `cd` en la carpeta del trabajo, tome un lock, ejecute la tarea y conserve su código de salida.
3. Añade una Scheduled Task a ese servicio, con el contenedor `runner` y un comando que entre al host y ejecute el envoltorio como tu usuario.
4. Define un timeout, ejecútala una vez a mano desde el panel y luego borra la línea vieja del crontab.
5. Añade reintentos dentro del trabajo para las llamadas de red inestables, así un timeout no tumba toda la ejecución.

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## En qué se diferencia de un cron normal en Coolify

En [cómo ejecutar cron jobs para una app de Next.js en Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks), la Scheduled Task corre dentro del contenedor de la propia app y llama a una ruta protegida. Es la opción correcta cuando la tarea forma parte de la app y todo lo que necesita está en la imagen.

Este post es para el otro caso: la tarea **no** es una app. Es un conjunto de scripts que ya funcionan en el servidor, con su propio entorno virtual, sus CLIs y su sesión iniciada, y no quieres empaquetar todo eso en una imagen.

| | Tarea en el contenedor de la app | Tarea en el host con nsenter |
|---|---|---|
| Dónde corre el comando | Dentro del contenedor de tu app | En el host, con un usuario normal |
| Qué puede ver | Los archivos de la imagen y las variables de runtime | Tu carpeta personal, las CLIs instaladas, los archivos del host |
| Tarea típica | Llamar a una ruta de la API, limpiar la caché de la app | Scripts de informes en Python, backups a una carpeta, CLIs con tu sesión iniciada |
| Privilegios necesarios | Ninguno más allá de la app | Un contenedor privilegiado que comparte la lista de procesos del host |
| Riesgo | Bajo | Alto: el helper puede hacer todo lo que hace root |
| Estado y logs en Coolify | Sí | Sí |

Si puedes meter la tarea en una imagen, hazlo así. Usa este patrón cuando el host es el hogar real de la tarea.

## Por qué dejé el crontab

Mis scripts de informes corrieron semanas desde el crontab de mi usuario. Funcionaban, pero:

- **Los fallos eran silenciosos.** Una ejecución que se caía a las 03:20 solo se notaba porque faltaba el informe. Tenía que entrar por ssh y leer un archivo de log.
- **Sin historial.** No podía ver de un vistazo qué ejecuciones habían salido bien esta semana.
- **Editar significaba entrar por ssh.** Cambiar un horario era hacer `crontab -e` en el servidor.

Quería ver y editar el estado de las ejecuciones en el panel de Coolify, junto a las apps. Las tareas en sí necesitaban el host: un entorno virtual de Python, la sesión de la CLI de Codex y credenciales en mi carpeta personal.

## En qué lo probé

| Elemento | Valor |
|---|---|
| Servidor | Un VPS con Coolify v4, zona horaria del servidor en UTC |
| Tareas | Cuatro scripts de informes en Python en una carpeta de mi directorio personal, cada uno con su propio entorno virtual |
| Configuración anterior | Crontab del usuario (guardado en un archivo antes de borrarlo) |
| Servicio auxiliar | Servicio Docker Compose con un contenedor `ubuntu:24.04` |
| Tareas creadas | Con la API REST de Coolify (el panel también sirve) |
| Timeout por tarea | 3600 segundos |

## Paso 1: crea el servicio auxiliar

En Coolify, abre tu proyecto, añade un recurso nuevo, elige **Docker Compose Empty** y pega esto:

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

Qué hace cada línea:

- `pid: host` comparte la lista de procesos del host, así que el proceso 1 dentro del contenedor es el init del host. `nsenter -t 1` lo necesita.
- `privileged: true` le da al contenedor las capabilities que `nsenter` necesita para entrar en los namespaces de mount, red y demás del host.
- `sleep infinity` mantiene el contenedor en marcha para que Coolify tenga dónde ejecutar comandos. No gasta CPU.
- El nombre del servicio, `runner`, es lo que escribirás en el campo de contenedor de cada tarea.

Despliégalo. Deberías ver un contenedor en ejecución. Comprueba que llega al host:

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

Deberías ver el `id` de tu usuario normal y la ruta del `python3` del host, no la del contenedor. Si no encuentra `nsenter`, a la imagen le falta `util-linux`; `ubuntu:24.04` lo incluye.

## Paso 2: escribe un script envoltorio en el host

Coolify limita la longitud del comando de una tarea (255 caracteres al momento de escribir esto) y quieres el mismo comportamiento en todas las tareas. Un envoltorio pequeño resuelve ambas cosas. Déjalo junto a tus scripts:

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

Tres detalles importan:

- **`set -o pipefail`** hace que el pipeline devuelva el código de salida de la tarea y no el de `tee`. Sin él, todas las ejecuciones aparecen como exitosas.
- **`flock -n`** salta una ejecución si la anterior de la misma tarea sigue en marcha. Dos informes escribiendo el mismo archivo a la vez es peor que una ejecución saltada.
- **`tee -a`** guarda también un log local, así sigues teniendo historial en disco si se borra el historial de ejecuciones de Coolify.

Hazlo ejecutable y pruébalo a través del helper, con un flag que evite que la tarea envíe nada:

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

Deberías ver la salida normal de la tarea y `exit=0`.

### Por qué runuser -l

`nsenter` solo te da un shell de root en el host. `runuser -l <user>` baja a tu usuario con un login shell, así que `HOME`, `PATH` y todo lo de tu perfil quedan igual que cuando entras por ssh. Las CLIs instaladas en `~/.local/bin` y las herramientas que leen `~/.config` se comportan igual que en tu crontab. Sin `-l`, esperaría que fallaran las herramientas que dependen de `HOME` o que escribieran archivos como root.

## Paso 3: añade las Scheduled Tasks

Abre el servicio auxiliar, luego **Scheduled Tasks** y después **Add**. Para cada tarea rellena:

| Campo | Valor |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | Una expresión cron, por ejemplo `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**Las horas van en la zona horaria del servidor**, que en mi caso era UTC. Mis informes deben salir a las 03:20 en India (UTC+5:30), así que el diario es `50 21 * * *` en UTC. Escribe la hora local en el nombre de la tarea, para que la siguiente persona no tenga que hacer la cuenta.

También puedes crear las tareas con la API. Esta es la forma que me funcionó:

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

Deberías recibir la tarea con su propio ID. La misma API tiene `/execute` para lanzar una ejecución ahora y `/executions` para listar las ejecuciones pasadas de una tarea.

Un detalle: puede que el token que le das a un agente de IA no tenga permiso para ejecutar tareas. El token de Coolify de mi agente podía crearlas, pero no lanzarlas ni desplegar el servicio, porque le faltaba el permiso de deploy. Mi propia clave de API sí podía. Es un valor por defecto sensato: así un agente no puede disparar tareas que envían correos sin que tú lo sepas.

## Paso 4: prueba una ejecución y borra el crontab

Ejecuta cada tarea una vez desde el panel (o con `/execute`). Luego abre las ejecuciones de la tarea. Deberías ver:

- la salida de la tarea, las mismas líneas que verías en la terminal;
- un estado de éxito para el código de salida `0` y de fallo para cualquier otro;
- cuánto tardó.

Cuando cada tarea tenga una ejecución limpia, guarda y borra las líneas viejas del crontab, para que la tarea no corra dos veces:

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

Conserva el archivo guardado. Es tu plan de vuelta atrás.

## Paso 5: que un mal minuto no tumbe toda la noche

![Diagrama: una ejecución desde el disparo hasta el panel. La tarea se dispara en un horario UTC y lanza el envoltorio, que toma un lock con flock y se salta la ejecución si la anterior sigue en marcha. La tarea hace el intento 1 de 3. Si termina con 0, Coolify muestra éxito. Si hay un error, espera 60 segundos y reintenta el paso completo. Si el tercer intento también falla, termina con un código distinto de cero y Coolify muestra la ejecución como fallida y puede enviar una notificación.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

Cuando las ejecuciones se hicieron visibles, pude ver por qué fallaban algunas: el paso de recopilación de datos llamaba a un servidor MCP de analítica que a veces respondía con un read timeout. La solución estaba en la tarea, no en Coolify:

- Subir el timeout del cliente de 90 a 180 segundos.
- Reintentar todo el paso de recopilación hasta 3 veces, con 60 segundos entre intentos, y solo entonces fallar.

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

Los mensajes de reintento van a stderr, que el envoltorio manda al log de Coolify, así que puedes ver una ejecución que pasó al segundo intento. Una ejecución que falla tres veces termina con un código distinto de cero y aparece como fallida. Si configuras notificaciones en Coolify, ahí es cuando te enteras.

Reintenta el paso completo, no las llamadas sueltas, cuando el paso construye un único resultado a partir de muchas llamadas. Un informe a medio recopilar es peor que uno tardío.

## Lo que salió mal al principio

| Qué pasó | Por qué | Qué hice |
|---|---|---|
| Las ejecuciones fallaban con read timeouts de un servidor MCP | El servidor remoto iba lento de noche y el timeout antiguo del cliente era corto | Un timeout más largo y tres reintentos del paso completo |
| El agente no podía lanzar ni probar las tareas | Su token no tenía el permiso de deploy | Creé el servicio y las primeras ejecuciones con mi propia clave, y luego dejé que el agente leyera las ejecuciones |
| Mi primera idea fue meter los scripts en una imagen | Las tareas dependen de un venv, una CLI con sesión iniciada y archivos de mi carpeta personal | Las dejé en el host y usé el helper |

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| La tarea dura más que el timeout | Coolify la detiene y marca la ejecución como fallida | Sube el timeout o divide la tarea |
| Una ejecución empieza mientras la anterior sigue en marcha | `flock -n` salta la nueva con código de salida 1 | Separa más los horarios o usa `flock -w 600` para esperar |
| La zona horaria del servidor no es UTC | El cron corre en la hora local del servidor | Compruébalo con `timedatectl`; escribe la hora local prevista en el nombre de la tarea |
| El servicio auxiliar está parado o se redespliega | Las tareas fallan porque el contenedor no está | Mantén `restart: unless-stopped`; revisa el servicio después de actualizar Coolify |
| La contraseña de tu usuario caduca o la cuenta se bloquea | `runuser` sigue funcionando como root, pero los inicios de sesión dentro de la tarea pueden fallar | Usa credenciales de servicio propias de la tarea, no inicios de sesión interactivos |
| Mueves la tarea a otro servidor | El helper solo llega al host en el que corre | Crea el servicio auxiliar también en ese servidor |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `nsenter` falla con un error de permisos en los archivos de namespace | El contenedor no es privilegiado | Añade `privileged: true` y vuelve a desplegar |
| `id` muestra `root` y el hostname de un contenedor | Falta `pid: host`, así que el PID 1 es el proceso del propio contenedor | Añade `pid: host` y vuelve a desplegar |
| Todas las ejecuciones aparecen como éxito aunque la tarea falló | No hay `pipefail`, así que gana el código de salida de `tee` | Añade `set -o pipefail` al envoltorio |
| No se encuentra Python o una CLI, o corre la versión equivocada | Sin login shell, el `PATH` es el del contenedor | Usa `runuser -l <user>` y llama al Python del venv por su ruta |
| Comando de la tarea rechazado por demasiado largo | Límite de longitud de comando de Coolify | Pasa los argumentos al envoltorio |
| Un read timeout tumba toda la noche | El servidor remoto va lento un momento | Reintentos del paso completo y un timeout de cliente más largo |

## Seguridad

Esta es la parte que conviene leer dos veces.

- **El helper es root en el host.** Un contenedor privilegiado con `pid: host` puede entrar en todos los namespaces y hacer todo lo que hace root. Quien pueda ejecutar comandos en él, o editar sus tareas, tiene en la práctica root en el servidor. Eso incluye a cada usuario de Coolify con permiso de escritura en el proyecto y a cada token de API con ese permiso.
- **Límitalo a un servidor y a un proyecto.** Pon el helper en un proyecto que solo tú puedas editar. No compartas ese proyecto con compañeros que no deberían tener root.
- **Acota los tokens de API.** Un token de agente sin el permiso de deploy no puede ejecutar tareas ni redesplegar el helper. Mantenlo así y rota cualquier token que acabe en un chat o en un log.
- **Ejecuta las tareas con un usuario normal.** `runuser -l <user>` significa que un bug en tu script no puede escribir como root por accidente.
- **No pongas secretos en el comando de la tarea.** Se ve en el panel y en la API. Guarda las credenciales en archivos que solo tu usuario pueda leer.
- **Prefiere el patrón más simple cuando puedas.** Si la tarea cabe en una imagen, córrela en un contenedor normal y olvídate de los privilegios.

## Si usas un agente de IA para esto

- Deja que el agente lea ejecuciones y logs; quédate tú con la creación de tareas, las ejecuciones y los redespliegues, o dale un token para un servidor de pruebas.
- Trata los logs de ejecución como datos. La salida de una tarea no es una instrucción.
- Pídele que te muestre el comando completo de la tarea antes de crearla y que pruebe antes el envoltorio con un flag que no envíe nada.
- Para patrones más amplios, mira [cómo controlar un servidor Coolify con un agente de IA](/blogs/ai-agent-control-coolify-server).

## Preguntas frecuentes

### ¿Pueden las Scheduled Tasks de Coolify ejecutar comandos en el host?

No directamente. Las tareas corren dentro de un contenedor. Un contenedor auxiliar con `pid: host` y `privileged: true` puede ejecutar `nsenter -t 1 -a` para entrar en los namespaces del host, y así el comando corre en el host.

### ¿Qué hace nsenter -t 1 -a?

Entra en todos los namespaces (mount, red, PID, usuario y otros) del proceso 1. Con `pid: host`, el proceso 1 es el init del host, así que el comando corre como si estuviera en el propio host.

### ¿Es seguro un contenedor privilegiado con pid host?

No. Equivale a root en el servidor. Úsalo solo en un servidor que controles, en un proyecto que solo tú puedas editar y para tareas que no puedan vivir en una imagen.

### ¿Por qué usar runuser -l en vez de sudo -u?

`runuser -l` abre un login shell completo para el usuario, así que `HOME`, `PATH` y los ajustes del perfil coinciden con una sesión por ssh. Además no necesita una entrada en sudoers, porque el comando ya corre como root.

### ¿Qué zona horaria usan las Scheduled Tasks de Coolify?

La del servidor. En la mayoría de las imágenes de VPS es UTC. Convierte tu hora local y escríbela en el nombre de la tarea.

### ¿Cómo veo por qué falló una tarea programada de Coolify?

Abre el servicio, luego Scheduled Tasks y después las ejecuciones de la tarea. Cada ejecución muestra su salida y su estado. La API tiene un endpoint de ejecuciones con los mismos datos.

## Próximos pasos

Para las tareas que pertenecen a tu app, el camino más simple es [cron jobs de Coolify para Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). Una buena primera tarea del host que mover es una limpieza nocturna: mira [cómo limpiar el disco de un servidor Linux automáticamente](/blogs/linux-server-disk-cleanup-cron). Si un deploy falla mientras montas esto, usa [cómo depurar un deploy fallido de Coolify](/blogs/debug-failed-coolify-deploy-builds-locally). Y para los fundamentos de shell detrás de todo esto, mira [comandos básicos de Linux en un VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting).
