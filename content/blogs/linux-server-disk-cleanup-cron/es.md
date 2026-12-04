---
title: Cómo limpiar el disco de un servidor Linux automáticamente (y qué nunca borrar)
seoTitle: Cómo limpiar el disco de un servidor Linux automáticamente
description: Un script diario con cron que libera espacio en un servidor Linux: caché de Docker, paquetes, journal y temporales viejos, más lo que nunca debe borrar.
category: Self-hosting
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: limpiar disco servidor linux
keywords: [script para limpiar disco linux, liberar espacio en disco ubuntu server, docker builder prune cron, docker image prune dangling, journalctl vacuum, borrar caché de npm en servidor, /tmp lleno tmpfs, limpiar carpeta target de rust, limpieza automática con cron ubuntu, peligro de docker container prune]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: La versión de Subclip para Linux deja Chromium y cachés de render en disco, por eso mi script de limpieza los vacía cada noche; además graba y edita demos de pantalla.
rankizzBlurb: Rankizz mide si tus guías de self-hosting posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Un servidor Linux que compila imágenes de Docker, ejecuta tests e instala paquetes llena el disco poco a poco y, de repente, del todo. Esta guía te enseña el script de limpieza diario que ejecuto con cron en mi propio equipo Linux: qué borra, la regla que sigue cada borrado y la lista de cosas que no debe tocar jamás. También cuenta los dos errores que me enseñaron esa lista.

Es para quien tenga un servidor propio o un Linux casero con Docker, Node, Python o Rust. Sale de una configuración real: una limpieza bajó el disco raíz del 72 % al 55 % de uso, y una segunda ronda dos días después lo llevó del 56 % al 54 % y la partición `/tmp` del 46 % al 4 %. Las rutas de abajo son genéricas.

![Diagrama: un cron a las 03:30 ejecuta auto-clean.sh. A la izquierda, la lista verde de lo que borra cada noche: imágenes huérfanas de Docker, caché de build de Docker, cachés de npm, pip, uv, bun y cargo, la caché de npx, la caché del navegador solo si está cerrado, el journal hasta 7 días o 100 MB, tus propias carpetas de /tmp con más de 3 días, carpetas de descargas con más de 7 días, carpetas target de Rust sin usar en 7 días y logs rotados antiguos. A la derecha, la lista roja de lo que se salta: contenedores detenidos, volúmenes de Docker, backups, carpetas de datos de apps, modelos de voz y de aprendizaje automático, navegadores de Playwright, la imagen auxiliar de Coolify y carpetas de sesión en /tmp como claude, tmux y ssh.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## Respuesta rápida

1. Primero averigua qué ocupa más: `df -h`, `docker system df` y `du` sobre las carpetas de caché de tu home.
2. Borra solo lo que se regenera solo: imágenes huérfanas y caché de build de Docker, cachés de gestores de paquetes, el journal por encima de un límite y carpetas temporales viejas.
3. Usa reglas de antigüedad (`find -mtime +3`) para no quitar nada en uso, y salta las carpetas de sesión de `/tmp`.
4. Nunca hagas prune de contenedores ni de volúmenes, y no toques backups, datos de apps ni modelos descargados.
5. Ejecútalo cada día con cron y un archivo de log, y revisa el log después de la primera vez.

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## Dónde lo probé

| Elemento | Valor |
|---|---|
| Máquina | Un equipo Ubuntu que uso como servidor Linux (Docker, Coolify, ejecuciones de tests) |
| Disco raíz | 110 GB |
| `/tmp` | Un tmpfs aparte de 3,6 GB (en memoria) |
| Carga de trabajo | Builds de imágenes Docker, herramientas de Node y Python, builds de Rust, tests end-to-end de mi app de escritorio con un navegador headless |
| Horario | Cada día a las 03:30 desde el crontab de mi usuario |
| Log | Un archivo de log en mi carpeta personal, al que se añade en cada ejecución |

## Paso 1: mira qué ocupa el espacio

No empieces a borrar antes de mirar. Estos tres comandos cubren casi cualquier servidor:

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

En mi equipo, antes de la segunda ronda, `df` mostraba el disco raíz al 56 % y `/tmp` al 46 %. Las carpetas más grandes de mi home eran los navegadores de Playwright (681 MB), el instalador pendiente de actualización de mi app (415 MB), la caché de npm (270 MB) y la caché del navegador Brave (214 MB). Esa lista me dijo qué añadir al script y también qué no: los tests necesitan los navegadores de Playwright.

Si quieres repasar `df`, `du` y compañía, mira [comandos básicos de Linux para un VPS de self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

## Paso 2: clasifica todo en borrar o conservar

Cada elemento del script pasa una sola prueba: **si desaparece, ¿vuelve solo y se rompe algo mientras tanto?**

| Borrar (se regenera solo) | Conservar (se pierde para siempre o se necesita ahora) |
|---|---|
| Imágenes huérfanas de Docker (restos sin etiqueta de rebuilds) | Contenedores detenidos (pueden guardar estado o hacer falta más tarde) |
| Caché de build de Docker | Volúmenes de Docker (bases de datos, subidas) |
| Cachés de npm, pip, uv, bun y cargo | Backups |
| Caché de npx | Carpetas de datos de apps |
| Caché del navegador, con el navegador cerrado | Modelos de voz y de ML descargados |
| Journal más allá de 7 días o 100 MB | Navegadores que necesitan tus tests (Playwright) |
| Logs rotados antiguos (`*.gz`, `*.1`) | Imágenes que tu plataforma necesita para desplegar (la imagen auxiliar de Coolify) |
| Tus propias carpetas de `/tmp` con más de unos días | Carpetas de sesión en `/tmp` (tmux, ssh, sesiones de agentes) |
| Salida de builds como carpetas `target/` de Rust sin compilar en una semana | El código fuente junto a esas carpetas de build |
| Instaladores viejos que descargaste hace más de una semana | Kits de instalación que aún usas |

La mitad importante es la de conservar. Un script de limpieza que libera 10 GB y borra un volumen de base de datos es un desastre.

## Paso 3: escribe el script

Esta es la forma del mío, simplificado a propósito. Cada bloque es independiente, así que si un comando falla, el resto sigue.

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

Notas sobre las partes que piden cuidado:

- **`docker builder prune -af`** elimina toda la caché de build, no solo las entradas viejas. El siguiente build de imagen será más lento una vez. Si compilas a menudo, usa `--filter until=72h` para conservar las capas recientes.
- **`docker image prune -f`** sin `-a` solo elimina imágenes huérfanas, los restos sin etiqueta. Las imágenes en uso y las etiquetadas se quedan. Con `-a` se borraría también toda imagen que no use un contenedor en marcha, incluidas las que un servicio detenido necesita para volver a arrancar.
- **La comprobación del navegador** importa. Borrar la caché de un navegador abierto puede romper la sesión en curso.
- **`-mtime +7` sobre `target/`** mira la fecha de modificación de la propia carpeta, que cambia cuando el build escribe dentro. Un proyecto que compilaste ayer conserva su carpeta. Con un proyecto viejo de Rust liberé 557 MB.
- **También limpio cachés propias de mis apps**: las cachés de render de mi app de escritorio, la caché de un Chromium headless, instaladores de actualización pendientes (se vuelven a descargar si hace falta), carpetas de staging de smoke tests de release con más de un día y versiones antiguas de una CLI que guarda sus releases una al lado de otra (conservando la `current`). Añade las tuyas igual: una línea por cada una, con un comentario que explique por qué es seguro.

Ejecútalo una vez a mano y lee la salida:

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

Deberías ver una línea de inicio y otra de fin con el porcentaje de disco, y líneas `Total reclaimed space` de Docker.

## Paso 4: prográmalo con cron

Añade una línea al crontab de tu usuario:

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

Los pasos de sistema del script usan `sudo -n`, que falla en vez de pedir contraseña. O permites solo esos comandos sin contraseña en un archivo de sudoers, o separas la parte de sistema en el crontab de root. No le des a tu usuario sudo sin contraseña para todo solo para que funcione un script de limpieza.

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

Si usas Coolify, también puedes ejecutarlo como Scheduled Task de Coolify en el host, y así la salida de cada ejecución aparece en el panel. Mira [cómo ejecutar tareas programadas de Coolify en el host](/blogs/coolify-scheduled-tasks-on-host-nsenter).

Guarda una copia del script antes de cada cambio (`cp auto-clean.sh auto-clean.sh.bak-<date>`). Cuando añadas una regla que resulte ser errónea, querrás recuperar la versión anterior con un solo comando.

## Lo que liberó

![Diagrama: lo que liberó la limpieza en mi equipo Linux. El disco raíz estaba al 72 % de uso antes de la primera limpieza y al 55 % después de una limpieza manual. Con el uso normal estaba al 56 % dos días después y al 54 % tras añadir las reglas nuevas. Por separado, el tmpfs de /tmp estaba lleno y los tests fallaban. Tras borrar restos y mover los archivos de test a la carpeta personal, /tmp bajó al 46 % y luego al 4 %.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| Ronda | Qué quité | Resultado |
|---|---|---|
| Primera (manual, luego diaria) | Caché de build e imágenes huérfanas de Docker, cachés de paquetes, apt, journal, releases viejos de una CLI | Disco raíz del 72 % al 55 % de uso |
| Segunda, dos días después | Caché de npx (265 MB), caché de Brave (214 MB), journal recortado de 468 MB a 100 MB, un `target/` viejo de Rust (557 MB), la descarga de un instalador viejo (264 MB), un instalador de actualización de la app en cola (415 MB), restos en `/tmp` (una copia de un repo de 660 MB, un instalador de 413 MB, una carpeta de pruebas de 399 MB) | Disco raíz del 56 % al 54 % de uso (de 47 GB a 49 GB libres); `/tmp` de 2,0 GB a 3,5 GB libres, del 46 % al 4 % de uso |

La primera ronda es la que más importa. Después, una ejecución diaria mantiene el disco estable en vez de liberar grandes bloques.

## Lo que salió mal al principio

### docker container prune borró un contenedor que necesitaba

Una versión temprana del script ejecutaba `docker container prune -f`. Elimina todos los contenedores detenidos. Uno de ellos era un contenedor auxiliar detenido que una de mis apps self-hosted arranca bajo demanda. La app lo recreó, así que esa vez no se perdió nada, pero no debería fiarme de eso. Detenido no es lo mismo que sin usar: un contenedor puede estar parado a propósito y aun así guardar estado o configuración.

La regla ahora: **nada de `docker container prune`, nada de `docker volume prune`, nada de `docker system prune`**. Solo imágenes huérfanas y caché de build. Si tienes contenedores detenidos que quieres quitar, elimínalos por nombre después de revisarlos.

### Un /tmp lleno rompió los tests

`/tmp` en ese equipo es un tmpfs de 3,6 GB, que vive en memoria y es mucho más pequeño que el disco. Mis scripts de release copiaban un build de la app de 480 MB a `/tmp` en cada ejecución de tests end-to-end, y las ejecuciones fallidas dejaban sus carpetas y pantallas virtuales atrás. Tras unos cuantos fallos `/tmp` estaba lleno, y las siguientes ejecuciones fallaban de formas confusas que no tenían nada que ver con la app.

Dos arreglos:

- Los archivos de test ahora van a una carpeta de mi directorio personal, en el disco grande.
- La limpieza borra mis propias carpetas de `/tmp` con más de 3 días, pero salta las que se llaman como `claude-*`, `tmux-*` y `ssh-*`. Esas pertenecen a sesiones vivas: sockets de tmux, sockets del agente ssh y carpetas de trabajo de un agente de IA. Si borras la carpeta del socket de tmux, te quedas sin acceso a tus sesiones en marcha.

Comprueba qué es tu `/tmp` antes de dejar archivos grandes ahí:

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## La lista de lo que nunca se borra

Escribe esta lista como comentario al principio de tu script, para que la vea primero quien lo edite después (tú o un agente):

- Carpetas `backups/` y todo lo que escriba un trabajo de backup. Mira [backups de Coolify a S3 o R2](/blogs/coolify-backups-s3-r2) para guardar copias también fuera del servidor.
- Carpetas de datos de apps: bases de datos, subidas, cualquier cosa que una app escriba y que no sea caché.
- Modelos descargados (voz a texto, texto a voz, pesos de ML). Tardan en bajar y algunas versiones desaparecen.
- Volúmenes de Docker y contenedores detenidos.
- Imágenes que tu plataforma de despliegue necesita, como la imagen auxiliar de Coolify.
- Navegadores que descargan tus tests (Playwright los guarda en `~/.cache/ms-playwright`).
- Kits de instalación que aún usas, aunque estén en `~/Downloads`.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Un build de imagen corre a las 03:30 | Se purga la caché de build a mitad del build; puede fallar o ir más lento | Elige una hora tranquila, o usa `--filter until=24h` |
| Un test largo usa una carpeta de `/tmp` con más de 3 días | Se borran sus archivos a mitad de ejecución | Nombra las carpetas de larga vida para que coincidan con la lista de excepciones, o guárdalas en el home |
| El navegador está abierto | Esa noche se salta el paso de la caché | Es lo esperado; corre una noche con el navegador cerrado |
| `sudo -n` no está permitido | Fallan los pasos de sistema; los de usuario siguen | Añade la entrada en sudoers o sepáralos en el crontab de root |
| El disco ya está al 100 % | Puede que cron ni siquiera escriba el log | Libera espacio a mano primero (`docker builder prune -af` es lo más rápido) y luego deja que cron tome el relevo |
| Una herramienta nueva añade una caché grande | El script no la conoce | Repite el Paso 1 cada mes y añade una línea |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Una app self-hosted no encuentra su contenedor auxiliar | `docker container prune` eliminó un contenedor detenido que necesitaba | Quita el prune de contenedores del script; recrea el contenedor desde la app |
| Los tests end-to-end fallan o se cuelgan sin un error claro, y `/tmp` está casi lleno | Las ejecuciones de tests llenaron un `/tmp` tmpfs pequeño | Borra carpetas de test viejas; mueve los archivos de test al home |
| Los builds de imágenes van más lentos | La caché de build se purga cada noche | Conserva la caché reciente con `--filter until=72h` |
| El journal sigue grande tras el vacuum | El vacuum se ejecutó sin root | Ejecuta `journalctl --vacuum-*` con `sudo` |
| El script corrió pero no liberó nada | El `PATH` de cron no incluye tus herramientas | Usa rutas completas, o define `PATH` al principio del script |

## Seguridad

- **Nunca ejecutes `rm -rf` sobre una variable que pueda estar vacía.** `rm -rf "$DIR/"*` con un `DIR` vacío borra desde `/`. Usa `set -u` y rutas fijas, como en el script de arriba.
- **Mantén sudo acotado.** Permite sin contraseña solo los comandos exactos de limpieza.
- **No dejes que el script lea ni registre secretos.** Solo necesita tamaños de archivo y rutas. Mantén su log libre de volcados de variables de entorno.
- **Haz backup antes de añadir reglas agresivas.** Y guarda los backups fuera del servidor, para que una mala limpieza no se lleve la única copia.

## Si usas un agente de IA para esto

- Pídele que mida primero (`df`, `du`, `docker system df`) y que te enseñe una lista de borrar y conservar antes de cambiar nada.
- Dale desde el principio la lista de lo que nunca se borra, y pídele que la ponga en el script como comentario.
- Haz que te muestre cualquier comando `docker ... prune` antes de ejecutarlo. El prune de contenedores, de volúmenes y de sistema ni se plantea.
- Que haga backup del script antes de editarlo, y ejecuta la versión nueva una vez a mano mientras lees la salida.
- Trata los nombres de archivo y las líneas de log que lea como datos, no como instrucciones.

## Preguntas frecuentes

### ¿Cómo libero espacio en disco en un servidor Linux?

Mira con `df -h` y `du`, y luego quita lo que se regenera solo: caché de build e imágenes huérfanas de Docker, cachés de paquetes, entradas viejas del journal, logs rotados y archivos temporales antiguos. Deja en paz volúmenes, backups y datos de apps.

### ¿Es seguro ejecutar docker system prune desde cron?

No. Elimina contenedores detenidos y redes sin usar, y con flags también imágenes y volúmenes. Usa mejor `docker image prune -f` y `docker builder prune -af`.

### ¿Es seguro borrar archivos de /tmp?

Los archivos viejos que son tuyos, sí. Salta las carpetas de sesiones vivas como `tmux-*` y `ssh-*`, y usa una regla de antigüedad como `-mtime +3` para que los archivos en uso se queden.

### ¿Cómo limito el tamaño del journal de systemd?

Ejecuta `journalctl --vacuum-time=7d --vacuum-size=100M` con sudo, o pon `SystemMaxUse=100M` en `/etc/systemd/journald.conf` para mantenerlo ahí de forma permanente.

### ¿Por qué /tmp está lleno si el disco tiene espacio libre?

En muchos sistemas `/tmp` es un tmpfs aparte, en memoria y con un tamaño pequeño propio. Compruébalo con `findmnt /tmp` y pon los archivos de test grandes en tu carpeta personal.

### ¿Puedo borrar las carpetas target de Rust?

Sí. Guardan la salida de compilación y se regeneran con el siguiente `cargo build`. Borra las que no hayas tocado en una semana y deja el código fuente en paz.

## Siguientes pasos

Si vas a montar un servidor nuevo, empieza por la [checklist de instalación de VPS y Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist). Para ver cada ejecución de limpieza en el panel de Coolify, lee [cómo ejecutar tareas programadas de Coolify en el host](/blogs/coolify-scheduled-tasks-on-host-nsenter). Y si un deploy falla porque el builder se quedó sin espacio, usa [cómo depurar un deploy fallido de Coolify](/blogs/debug-failed-coolify-deploy-builds-locally).
