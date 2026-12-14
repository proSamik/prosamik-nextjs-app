---
title: Cómo usar un VPS Linux para self-hosting: comandos, htop y cron de limpieza de Docker
seoTitle: Cómo usar un VPS Linux: comandos, htop y limpieza Docker
description: Comandos de VPS Linux para Coolify o Docker: SSH, actualizaciones, htop, disco, logs, firewall ufw y un cron que limpia imágenes y caché de build de Docker.
category: Despliegue
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: comandos básicos de linux vps
keywords: [comandos básicos de linux vps, htop, docker prune cron, borrar caché de build de docker, comandos vps para desarrolladores, self hosting linux, comandos ssh, comandos docker vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar una sesión de terminal como un clip corto de runbook para tu equipo.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las citan los buscadores de IA tus guías publicadas, algo útil cuando escribes tutoriales de servidores y quieres saber si la gente los encuentra.
---

Un VPS es un servidor Linux que controlas por SSH, y unos veinte comandos cubren casi todo lo que necesitas para hacer self-hosting de una app Next.js. Esta guía los lista en el orden en que se usan: entrar, actualizar, revisar recursos, leer logs, inspeccionar Docker y configurar un firewall. También incluye `htop` para leer la lista de procesos en vivo y un cron que limpia imágenes y caché de build antiguos de Docker para que el disco no se llene. Está pensada para desarrolladores que despliegan con Coolify o con Docker a secas y nunca han administrado un servidor.

Este post trata del servidor Linux. Si tu portátil usa macOS o Windows, los comandos locales están en [comandos de la Terminal de macOS para desarrolladores](/blogs/macos-terminal-commands-for-developers) y [comandos de PowerShell de Windows para desarrolladores](/blogs/windows-powershell-commands-for-developers).

Uso estos comandos en el servidor donde corren mis apps Next.js alojadas con Coolify. Los detalles del firewall y de Docker salen de la documentación de Ubuntu y de Docker, y de la página de firewall de Coolify.

![Diagrama: comandos de un VPS Linux en el orden en que los usas. 1. Entrar con ssh root@<server-ip>. 2. Actualizar con apt update y apt upgrade -y. 3. Revisar recursos con df -h, free -h y htop. 4. Docker con docker ps, docker logs y docker system df. 5. Firewall con ufw allow 22 y ufw enable, más el firewall del proveedor, porque los puertos publicados se saltan ufw. 6. Un cron semanal de limpieza con image y builder prune, until=168h y flock -n. Un recuadro rojo avisa que nunca hagas prune de volúmenes, porque pueden guardar los datos de tu base de datos, y uno gris resume la limpieza integrada de Coolify: diaria, umbral de disco del 80 % y volúmenes desactivados por defecto.](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## Respuesta rápida

Entra con `ssh root@<server-ip>`, ejecuta `apt update && apt upgrade -y`, mira el espacio con `df -h` y la memoria con `free -h`, vigila los procesos con `htop`, lista los contenedores con `docker ps`, lee los logs con `docker logs`, abre solo los puertos que necesites con `ufw` (ojo: los puertos publicados por Docker pueden saltarse ufw) y programa `docker image prune` y una limpieza de la caché de build con cron (nunca limpies volúmenes a ciegas).

## Entorno

| Elemento | Valor |
| --- | --- |
| SO | Ubuntu LTS (comandos de la familia Debian) |
| Acceso | SSH con clave |
| Herramientas | Docker Engine, instalado por Coolify |
| Marcadores | `<server-ip>`, `<container-name>`, `my-app` |

Los comandos de paquetes cambian en otras distribuciones. Coolify admite sistemas basados en Debian, Red Hat, SUSE, Arch y Alpine, pero los ejemplos de aquí usan `apt`.

## 1. Entra por SSH

```bash
ssh root@<server-ip>
```

Si SSH escucha en otro puerto, añade `-p <port>`. Mejor entrar con clave. La documentación de Coolify pone `PubkeyAuthentication yes` y `PermitRootLogin prohibit-password` en `/etc/ssh/sshd_config`, valida con `sshd -t` y recomienda mantener abierta tu sesión original hasta que una segunda terminal confirme que el nuevo acceso funciona.

Copia un archivo al servidor y de vuelta:

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. Actualiza el sistema

```bash
apt update
apt upgrade -y
```

`apt update` refresca la lista de paquetes y `apt upgrade` instala las versiones nuevas. Reinicia si se actualizó el kernel.

```bash
reboot
```

Al reiniciar pierdes la sesión SSH. Espera un minuto y vuelve a entrar.

## 3. Mira qué está haciendo el servidor

| Comando | Qué muestra |
| --- | --- |
| `uptime` | La carga y cuánto lleva encendido |
| `df -h` | Espacio en disco por punto de montaje, en formato legible |
| `free -h` | Memoria y swap |
| `top` | Procesos en vivo (pulsa `q` para salir), o usa `htop` más abajo |
| `du -sh /var/lib/docker` | Espacio que ocupan los datos de Docker |

```bash
df -h
free -h
```

Deberías ver espacio libre en `/` y memoria disponible. El mínimo de Coolify es 2 GB de RAM y 10 GB de disco libre. Si el disco está lleno, los builds y la base de datos fallan de formas confusas, así que cuando algo se rompa mira primero `df -h`.

## 4. htop: qué se come la CPU y la memoria

`top` viene instalado en todas partes, pero `htop` se lee mucho mejor. Es un paquete aparte, así que instálalo primero.

```bash
apt install -y htop
htop
```

La parte de arriba de la pantalla muestra una barra por cada núcleo de CPU, una barra de memoria, otra de swap, el número de tareas, la carga media y el uptime. Debajo está la tabla de procesos. Las columnas se leen así:

| Columna | Significado |
| --- | --- |
| PID | ID del proceso, el número que le pasas a `kill` |
| USER | Qué usuario lo ejecuta |
| CPU% | Porcentaje de un núcleo, así que un proceso con varios hilos puede pasar de 100 |
| MEM% | Porcentaje de la RAM física |
| RES | Memoria residente que el proceso ocupa de verdad |
| TIME+ | Tiempo total de CPU usado |
| Command | La línea de comandos del proceso |

Teclas dentro de htop, tal como aparecen en su pie de pantalla y en el manual:

| Tecla | Acción |
| --- | --- |
| `F6` o `<` `>` | Elegir la columna de orden, por ejemplo MEM% o CPU% |
| `F4` o `\` | Filtrar la lista por texto |
| `F3` o `/` | Buscar un proceso |
| `F5` o `t` | Alternar la vista de árbol, que muestra procesos padre e hijo |
| `u` | Mostrar solo los procesos de un usuario |
| `F9` o `k` | Enviar una señal al proceso seleccionado (por defecto SIGTERM) |
| `F2` | Configuración, para columnas y medidores |
| `F10` o `q` | Salir |

Los contenedores Docker aparecen como procesos normales del host, así que un proceso de Node.js desbocado dentro de un contenedor se ve aquí. Ordena por MEM% cuando el servidor vaya lento y mira la barra de swap: si se usa mucho, te has quedado sin RAM. Matar un proceso en htop lo mata en el host, así que antes de pulsar `F9` comprueba que no sea tu base de datos.

Alternativas: `top` (siempre disponible, `q` para salir, `M` ordena por memoria y `P` por CPU), `btop` (un monitor de aspecto más gráfico; instálalo con `apt install btop` si tu versión de Ubuntu lo empaqueta) y `docker stats --no-stream` para ver cifras por contenedor. No he comparado estas herramientas entre sí con benchmarks.

## 5. Archivos y permisos

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh` y `chmod 600 ~/.ssh/authorized_keys` son los permisos que usa la guía de Coolify para añadir un servidor. Ten cuidado con `rm -rf`. Borra sin preguntar y no hay papelera, así que revisa dos veces la ruta antes de pulsar enter.

## 6. Servicios y logs

La mayoría de los servicios del sistema corren bajo systemd.

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

`systemctl status` te dice si un servicio está activo. `journalctl -u <service>` lee sus logs. Reiniciar Docker reinicia el runtime de contenedores, así que los contenedores pueden quedar un momento sin servicio. La documentación de Coolify avisa de lo mismo al validar el servidor.

## 7. Comandos de Docker

Coolify ejecuta tus apps como contenedores Docker, así que estos son los comandos que acabas usando.

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| Comando | Para qué sirve |
| --- | --- |
| `docker ps` | Contenedores en ejecución |
| `docker ps -a` | Incluye los detenidos |
| `docker logs --tail 100 <name>` | Últimas 100 líneas del log |
| `docker logs -f <name>` | Seguir los logs en vivo |
| `docker stats --no-stream` | CPU y memoria por contenedor |
| `docker exec -it <name> sh` | Abrir una shell dentro de un contenedor |

Coolify genera los nombres de los contenedores, así que cópialos de `docker ps` en vez de adivinarlos. No pegues nombres reales de contenedores en posts públicos ni en chats.

Si Coolify en sí se comporta raro, `docker restart coolify` es el comando que da su documentación cuando la página de registro muestra "Setup window closed".

## 8. Limpieza de disco

Los builds van dejando imágenes. Mira antes de borrar.

```bash
docker system df
```

Coolify tiene una función de limpieza automática de Docker que aparece en la documentación de servidores, así que revisa eso primero. Evita ejecutar `docker system prune -a` a mano en un servidor con imágenes de las que dependes, porque elimina todas las imágenes que no use un contenedor en ejecución.

## 9. Firewall con ufw

La página de firewall de Coolify lista los puertos que necesita un servidor Coolify autoalojado: `22/tcp` (SSH), `80/tcp` y `443/tcp` (proxy), y `8000/tcp`, `6001/tcp`, `6002/tcp` para acceder al panel por IP, que se pueden cerrar cuando el panel funcione con un dominio.

La documentación de firewall de Ubuntu muestra estos comandos de ufw:

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

Permite SSH antes de activar el firewall, o puedes quedarte fuera. Mantén tu sesión actual abierta mientras pruebas desde una segunda.

La advertencia importante viene de Docker y de Coolify. La documentación de Docker dice que los puertos publicados de los contenedores se gestionan en la tabla `nat`, así que el tráfico se desvía antes de llegar a las cadenas que usa ufw y tus reglas de ufw pueden ignorarse. Por eso la página de firewall de Coolify dice que no te apoyes solo en UFW y que prefieras el firewall de tu proveedor, o la herramienta comunitaria ufw-docker si no tienes ninguno. Elijas lo que elijas, prueba desde fuera del servidor con un escaneo de puertos o un simple `curl`.

Así que `ufw` es la capa interna, no la única. Crea también un firewall en el panel de tu proveedor (Hetzner Cloud Firewall, o el firewall de hPanel en Hostinger). Funciona fuera de tu servidor, así que los intentos de fuerza bruta y los escaneos se bloquean antes de llegar y el servidor de detrás no cae por ese tráfico. Mantén los dos, con las mismas reglas. Para tener los puertos web cerrados del todo, pon delante un [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

## 10. Usuarios y buenas prácticas con SSH

```bash
adduser deploy
usermod -aG sudo deploy
```

Un usuario que no sea root es buena práctica, pero el camino documentado por Coolify para añadir un servidor usa `root`, y las demás cuentas necesitan antes su configuración para usuarios no root. Decídelo antes de añadir el servidor a Coolify.

## 11. Cron para limpiar Docker y cachés de build antiguas

Las imágenes y la caché de build antiguas son la razón habitual de que un servidor con Coolify se quede sin disco. Un cron puede limpiarlas de forma programada. Primero mira los números, luego limpia con filtros y después prográmalo.

### Mira antes de limpiar

```bash
df -h /
docker system df
```

`docker system df` reparte el uso de Docker entre imágenes, contenedores, volúmenes locales y caché de build, y muestra cuánto se puede recuperar de cada uno. Si las líneas grandes son la caché de build o las imágenes antiguas, limpiarlas es seguro en principio. Si la línea grande son los volúmenes locales, para: los volúmenes pueden contener los datos de tu base de datos.

### Comandos de limpieza que respetan un límite de antigüedad

La documentación de Docker sobre limpieza describe estos. Cada uno pide confirmación salvo que añadas `-f`.

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h` conserva todo lo creado en los últimos siete días, lo que protege la imagen que acabas de desplegar y tu rollback. `docker image prune` sin `-a` solo elimina las imágenes huérfanas (dangling), es decir, sin etiqueta y sin uso. Con `-a` elimina todas las imágenes que no use un contenedor existente y que sean más antiguas que el filtro. La página de limpieza de Docker documenta `docker buildx prune` para la caché de build; `docker builder prune` es el mismo tipo de comando, pero no verifiqué sus flags en esa página, así que ejecuta antes `docker builder prune --help` en tu servidor. `docker system prune --filter "until=168h"` combina contenedores detenidos, redes sin uso, imágenes huérfanas y caché de build sin uso en un solo comando. Por defecto no toca los volúmenes.

### Por qué no limpiar volúmenes a ciegas

La documentación de Docker dice que los volúmenes nunca se eliminan automáticamente porque podría destruir datos. `docker system prune --volumes` y `docker volume prune` eliminan los volúmenes anónimos que no usa ningún contenedor, y con `-a` también eliminan los volúmenes con nombre. El volumen de un contenedor de base de datos detenido parece "sin uso" mientras el contenedor está parado, así que una limpieza en el momento equivocado puede borrar una base de datos. La documentación de limpieza de Coolify dice lo mismo: su opción "Delete unused volumes" viene desactivada por defecto y conviene hacer backup de los volúmenes antes. Deja los volúmenes fuera de tu cron.

### Sintaxis de crontab y `crontab -e`

Una línea de crontab tiene cinco campos de tiempo y luego el comando: minuto, hora, día del mes, mes, día de la semana.

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

Esa línea se ejecuta a las 03:30 todos los domingos. Edita tu propio crontab con `crontab -e` y lístalo con `crontab -l`. Usa un script para que el comando sea corto y fácil de probar.

### Un script de limpieza seguro con bloqueo y log

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

Luego añade la programación con `crontab -e`, envuelta en `flock` para que dos ejecuciones nunca se solapen si una va lenta:

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

`flock -n` sale al instante en vez de esperar si el bloqueo está tomado. Ejecuta el script a mano una vez y lee `/var/log/docker-cleanup.log` antes de fiarte de la programación. Cron usa un entorno mínimo, así que usa rutas absolutas y confirma que `docker` está en el PATH del crontab si el log muestra `docker: command not found`.

### La limpieza integrada de Coolify

Coolify trae una limpieza de Docker integrada por servidor. Su documentación describe una frecuencia de limpieza (por defecto `0 0 * * *`, una vez al día a medianoche), un disparador que puede ser "Run on every schedule" u "Only above disk threshold", un umbral de disco que por defecto es 80, y opciones de limpieza avanzada: "Delete unused volumes" y "Delete unused networks" (ambas desactivadas por defecto) y "Delete all old images" (por defecto Coolify conserva las imágenes retenidas para el rollback). También hay una acción manual "Run cleanup". Si usas Coolify, empieza con estos ajustes y añade tu propio cron solo para lo que no cubran, como la caché de build en un servidor de builds aparte. Usar ambos es seguro mientras ninguno limpie volúmenes.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Disco lleno | Fallan los builds y las bases de datos | `df -h`, y luego limpia imágenes y logs viejos |
| Sin memoria | El kernel mata procesos | `free -h`, añade RAM o swap, mueve los builds a otro sitio |
| Firewall activado antes de permitir SSH | Pierdes el acceso | Usa la consola del proveedor para arreglar las reglas |
| `reboot` durante un deploy | El deploy falla | Espera a que termine el deploy |
| Regla de ufw para un puerto publicado de un contenedor | El puerto puede seguir accesible | Usa el firewall del proveedor |
| `docker logs -f` de larga duración | La terminal se inunda | Usa `--tail` y Ctrl+C |
| La limpieza por cron corre durante un deploy | Se puede borrar caché o imagen a mitad de build | Ejecútala a una hora tranquila con un filtro `until` |
| `docker system prune --volumes` en cron | Puede borrar volúmenes de datos | No lo programes nunca |

## Solución de problemas

| Error | Causa | Solución |
| --- | --- | --- |
| `Permission denied (publickey)` | La clave no está en `authorized_keys` o es otra clave | Vuelve a añadir la clave pública y revisa los permisos 700 y 600 |
| `Connection refused` | OpenSSH no está corriendo o usa otro puerto | Arráncalo, usa `-p <port>` |
| `Connection timed out` | El firewall bloquea SSH o la dirección es incorrecta | Revisa el firewall del proveedor y la IP |
| `No space left on device` | Disco lleno | `df -h`, `docker system df`, limpia |
| `Cannot connect to the Docker daemon` | Docker no está corriendo | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | Hay otro proceso de apt en marcha | Espera y reintenta |
| `docker: command not found` en el log de cron | Cron tiene un PATH mínimo | Usa la ruta completa a `docker` o define el PATH en el script |
| El cron nunca se ejecuta | Error de sintaxis o el script no es ejecutable | `crontab -l`, `chmod +x`, revisa `/var/log/docker-cleanup.log` |

## Seguridad

- Usa claves SSH y desactiva el login de root con contraseña cuando la clave ya funcione.
- Abre solo los puertos que uses y cierra 8000, 6001 y 6002 cuando el panel esté en un dominio.
- Usa el firewall del proveedor delante de Docker.
- Mantén el sistema actualizado.
- Ejecuta primero `df -h` y `docker system df`, y nunca dejes que una tarea programada limpie volúmenes.
- No pegues nunca claves privadas ni tokens en una sesión de terminal que estés grabando o compartiendo.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues secretos en el chat ni dejes que el agente los imprima. Comprueba que la salida de comandos que compartes no lleve tokens.
- Haz que te muestre los comandos destructivos (`rm -rf`, cualquier comando `prune`, ediciones de crontab, cambios de firewall, reinicios) y que espere tu aprobación.
- Dale el acceso mínimo: primero un servidor que no sea de producción y, si se puede, un usuario limitado.

## Preguntas frecuentes

### ¿Qué comandos de Linux necesito para manejar un VPS?
`ssh`, `apt update && apt upgrade`, `df -h`, `free -h`, `systemctl`, `journalctl`, `docker ps`, `docker logs` y `ufw`. Con eso cubres el acceso, las actualizaciones, las revisiones de estado, los logs y el firewall.

### ¿Cómo veo por qué falla mi contenedor?
Ejecuta `docker ps -a` para encontrarlo y luego `docker logs --tail 100 <container-name>`.

### ¿Basta ufw para proteger los contenedores Docker?
No. La documentación de Docker dice que los puertos publicados pueden saltarse las reglas de ufw. Usa el firewall de tu proveedor, como aconseja la documentación de Coolify.

### ¿Cuánto disco y RAM necesita Coolify?
La documentación indica como mínimo 2 núcleos de CPU, 2 GB de RAM y 10 GB de disco libre.

### ¿Cómo borro imágenes Docker viejas y caché de build automáticamente?
Programa con cron `docker image prune -a --filter "until=168h" -f` y una limpieza de la caché de build, envueltas en `flock -n`, y guarda la salida en un log. Mira antes `docker system df` y no incluyas nunca los volúmenes. Coolify también tiene sus propios ajustes de limpieza por servidor.

### ¿Es seguro ejecutar docker system prune?
Con un filtro `until` y sin `--volumes` suele serlo, porque elimina contenedores detenidos, redes sin uso, imágenes huérfanas y caché de build sin uso. Eso incluye los contenedores detenidos que quieras conservar, así que lee el aviso de confirmación.

### ¿Qué es htop y cómo salgo?
`htop` es un visor interactivo de procesos. Pulsa `F10` o `q` para salir.

### ¿Cómo evito quedarme fuera de SSH?
Permite SSH primero, mantén una sesión abierta y prueba un segundo login antes de cerrar la primera.

## Próximos pasos

- Pon los comandos a trabajar: [Aloja una app Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Añade otra máquina: [Añade varios servidores a Coolify](/blogs/add-multiple-servers-coolify).
- Comandos para tu equipo local: [comandos de la Terminal de macOS](/blogs/macos-terminal-commands-for-developers) y [comandos de PowerShell de Windows](/blogs/windows-powershell-commands-for-developers).
- Elige proveedor: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
