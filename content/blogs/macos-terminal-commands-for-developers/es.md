---
title: Cómo usar la Terminal de macOS: comandos esenciales para desarrolladores
seoTitle: Comandos de la Terminal de macOS para desarrolladores
description: Los comandos de la Terminal de macOS que usas a diario: archivos, procesos con top, red, ssh, df y du, Homebrew, limpiar caché y cron frente a launchd.
category: Deployment
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: comandos terminal mac
keywords: [comandos terminal mac, terminal de macos para desarrolladores, comandos zsh, comandos homebrew, launchd vs cron, comando ssh en mac]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes grabar una sesión de Terminal una vez y convertirla en un clip corto de guía para un compañero.
rankizzBlurb: Rankizz sigue cómo posicionan y cómo se citan tus guías en los buscadores con IA, algo útil si mantienes una página de referencia como una chuleta de comandos.
---

Si gestionas un VPS desde un Mac, ya conoces los comandos de Linux del servidor. El Mac es otro sistema: la shell es zsh, las herramientas vienen de BSD y algunas utilidades de Linux se comportan distinto o directamente no existen. Esta guía reúne los comandos de la Terminal de macOS que un desarrollador usa cada día, en el mismo orden que el post de [comandos básicos de Linux en un VPS](/blogs/basic-linux-vps-commands-self-hosting): archivos, procesos, red, ssh, disco, Homebrew, limpieza de caché y tareas programadas.

Solo necesitas un Mac con la app Terminal (Aplicaciones, Utilidades, Terminal). Nada de esto requiere `sudo`, salvo que lo diga.

![Diagrama: un mapa de los grupos de comandos del Terminal de macOS de esta guía, alrededor de zsh con el userland de BSD. Archivos con ls -la y cp -R, procesos con top y kill, puertos con lsof -i, comprobaciones de red con ping, curl, dig y nc, ssh con ssh-keygen y ssh-add, uso de disco con df, du y ncdu, mantenimiento con Homebrew y tareas programadas con cron o launchd. Empieza con xcode-select --install y luego Homebrew.](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## La respuesta corta

Usa `ls`, `cd`, `cp`, `mv` y `rm` para archivos, `top` o `ps aux` para procesos, `lsof -i :3000` para ver qué ocupa un puerto, `ssh` para entrar a un servidor, `df -h` y `du -sh` para el disco y `brew` para los paquetes. Para tareas programadas en Mac, Apple recomienda `launchd` en lugar de `cron`.

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Shell | zsh (la shell de inicio de sesión por defecto en macOS actual) |
| Terminal | Terminal.app o cualquier emulador de terminal |
| Gestor de paquetes | Homebrew (se instala aparte) |
| Userland | Herramientas BSD, así que algunas opciones difieren de GNU/Linux |
| Destino remoto | Cualquier VPS Linux accesible por ssh |

## Instala lo básico

La Terminal y zsh ya vienen en tu Mac. Instala primero Homebrew y luego las herramientas de esta guía. Revisa el comando de instalación en la web de Homebrew antes de ejecutarlo, porque descarga y ejecuta un script.

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop` es un `top` más amigable y `ncdu` es un explorador de uso de disco que vas a querer en la sección de limpieza.

## Archivos y carpetas

Los comandos básicos de archivos son los mismos que en Linux. `ls -la` lista todo, incluidos los archivos ocultos, `cd` cambia de directorio, `pwd` muestra dónde estás, `mkdir -p a/b/c` crea carpetas anidadas y `cp -R` copia una carpeta.

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

`rm` no usa la papelera. `rm -rf folder` borra al instante y para siempre, así que si la ruta sale de una variable, imprímela antes con `echo` o `ls`. Para buscar archivos sirve `find . -name "*.log"`, y `grep -rn "text" .` busca dentro de los archivos. Dos ayudantes propios de macOS son `open` (abre un archivo o una URL con la app por defecto) y `pbcopy` / `pbpaste` (portapapeles de salida y de entrada):

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

Ojo con sed: macOS trae el `sed` de BSD, que exige un sufijo de copia explícito con `-i`. En un Mac usa `sed -i '' 's/a/b/' file`. El sed de GNU en un servidor Linux acepta `sed -i 's/a/b/' file`. Los scripts que corren en los dos sitios se rompen por esta diferencia.

## Procesos: top, ps, kill

`top` es el visor de procesos en vivo que ya viene incluido. En macOS la opción de orden es `-o`, así que `top -o cpu` ordena por CPU y `top -o mem` por memoria. Pulsa `q` para salir. Es distinto del `top` de Linux, que usa otras opciones, así que no copies una línea de Linux sin comprobarla.

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

Para una vista más cómoda, instala `htop` con Homebrew: `brew install htop` y luego ejecuta `htop`. Muestra la carga por núcleo, una vista en árbol y te deja matar un proceso desde la lista. En macOS recientes puede hacer falta `sudo htop` para ver todos los detalles de los procesos.

El Monitor de Actividad es el equivalente con interfaz gráfica. La Terminal es más rápida cuando ya estás en una shell o conectado por ssh.

## Descubre qué usa un puerto

El problema más común de un desarrollador es `EADDRINUSE`: el servidor de desarrollo no arranca porque el puerto 3000 está ocupado. En macOS usa `lsof`:

```bash
lsof -i :3000
```

Verás una línea con el nombre del comando y un PID. Páralo con `kill <PID>`. Para listar todos los puertos TCP en escucha:

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

`ss` y `netstat -tulpn` de Linux no funcionan igual en macOS, así que aquí es mejor `lsof`.

## Comprobaciones de red

La mayoría de las herramientas de red existen en macOS con el mismo nombre.

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port` es la forma rápida de probar una regla de firewall en un VPS nuevo. También funcionan `traceroute` y `nslookup`. Si `dig` muestra la IP correcta pero la web falla, el problema está en el servidor o el proxy, no en el DNS.

## ssh desde el Mac

macOS incluye OpenSSH, así que `ssh` funciona en la Terminal desde el primer momento. Crea una clave una sola vez y añade la clave pública al servidor.

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

Pon los datos largos de conexión en `~/.ssh/config` y así podrás escribir `ssh my-vps`:

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` es una opción exclusiva de Apple, así que da error en un cliente Linux. Para copiar archivos usa `scp` o `rsync -avz`, y para un túnel `ssh -L 8080:127.0.0.1:8000 my-vps`. Tienes una guía más larga para llegar a máquinas virtuales en [SSH a una VM Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac).

## Uso de disco: df y du

`df -h` muestra el espacio libre por volumen. En macOS actual el volumen principal de datos aparece como un montaje aparte del volumen de sistema de solo lectura, así que la cifra de `/` puede parecer pequeña mientras el que se llena es tu volumen de datos.

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

El `du` de BSD usa `-d 1` para la profundidad, donde el `du` de GNU usa `--max-depth=1`. `sort -h` ordena tamaños legibles y funciona en macOS.

## Homebrew

Homebrew es el gestor de paquetes estándar para herramientas de desarrollo en un Mac. Instálalo siguiendo las instrucciones oficiales de brew.sh y con estos comandos cubres el uso diario:

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

El manual de Homebrew describe `brew upgrade -n` (o `--dry-run`) como la forma de ver qué se actualizaría sin hacerlo. Úsalo antes de una actualización grande, porque puede subir de versión mayor Node o Postgres. `brew services start <name>` arranca un servicio ahora y lo registra para que se inicie al iniciar sesión.

## Libera espacio en disco sin riesgos

Regla práctica: primero mide, luego previsualiza, después borra, y borra solo lo que sepas nombrar. Nunca ejecutes `rm -rf` sobre una ruta que hayas pegado sin leerla, y nunca vacíes una carpeta que no reconozcas.

**Paso 1: mira adónde se fue el espacio.**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**Paso 2: limpia lo seguro y reconstruible.** Todo esto vuelve solo, así que borrarlo solo cuesta una compilación más lenta la próxima vez.

| Qué | Mira el tamaño | Límpialo |
| --- | --- | --- |
| Descargas y versiones viejas de Homebrew | `brew cleanup -n` | `brew cleanup` |
| Dependencias de Homebrew que ya no hacen falta | `brew autoremove -n` | `brew autoremove` |
| Caché de npm | `du -sh ~/.npm` | `npm cache clean --force` |
| Store de pnpm | `pnpm store path` | `pnpm store prune` |
| Caché de Yarn | `yarn cache dir` | `yarn cache clean` |
| Imágenes, contenedores y caché de build de Docker | `docker system df` | `docker system prune` (añade `-a` solo si aceptas volver a descargar las imágenes) |
| Productos de compilación de Xcode | `du -sh ~/Library/Developer/Xcode/DerivedData` | borra esa carpeta en el Finder o con `rm -rf` sobre la ruta exacta |
| Simuladores de iOS no disponibles | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| Papelera | El Finder la muestra | Finder, Vaciar papelera |

**Paso 3: lo grande y personal lo decides tú:** Descargas antiguas, imágenes de disco (`.dmg`), grabaciones de pantalla, carpetas de proyectos olvidados con `node_modules` y archivos de Xcode viejos. `ncdu` y el comando `find` de arriba te los señalan. Si crees que podrías querer algo, muévelo a un disco externo antes de borrar.

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**No toques esto:** `~/Library/Caches` entero (las apps pueden cerrarte la sesión o ir más lentas), `~/Library/Application Support` (son datos de apps, no caché), los volúmenes de Docker (guardan datos de bases de datos) y todo lo que esté en `/System`. Si prefieres una opción sin comandos, abre Ajustes del Sistema, General, Almacenamiento, que lista lo recuperable por categoría.

Usa `brew cleanup --prune=all` solo si quieres eliminar toda la caché de Homebrew, no solo los archivos viejos.

## cron frente a launchd

La documentación de Apple dice que `launchd` es la forma preferida de ejecutar tareas programadas en macOS, y que `cron` sigue soportado pero obsoleto a favor de `launchd`. También dice que los trabajos de cron no se ejecutan si el Mac está en reposo o apagado, mientras que un trabajo de launchd con `StartCalendarInterval` se ejecuta al despertar el equipo si estaba en reposo a la hora programada.

Para una tarea personal rápida, `crontab -e` sigue funcionando:

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

En versiones nuevas de macOS, cron puede necesitar Acceso total al disco para tocar carpetas protegidas. No he verificado la ruta exacta del ajuste en cada versión de macOS, así que revisa Ajustes del Sistema, Privacidad y seguridad si una tarea no hace nada sin avisar.

La forma de launchd es un archivo de lista de propiedades con una etiqueta, el programa a ejecutar y una programación:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

Guárdalo como `~/Library/LaunchAgents/com.example.cleanup.plist` y cárgalo en tu sesión de usuario:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

Los antiguos `launchctl load` y `unload` siguen apareciendo en muchos tutoriales. La página de tareas programadas de Apple que leí no cubre la carpeta de los plist ni los subcomandos de launchctl, así que confirma ambas cosas con `man launchctl` y `man launchd.plist` en tu versión de macOS.

## Casos límite

- Los Mac Intel y los Apple Silicon instalan Homebrew en prefijos por defecto distintos, así que una línea de PATH copiada de un tutorial viejo puede apuntar a la carpeta equivocada. Ejecuta `brew --prefix` para ver la tuya.
- zsh no separa en palabras las variables sin comillas como lo hace bash. Un script que funciona en bash puede fallar en zsh; añade un shebang `#!/bin/bash` cuando quieras bash.
- `~/.zshrc` se carga en shells interactivas y `~/.zprofile` en shells de inicio de sesión. Pon los cambios de PATH en `~/.zprofile` si las apps gráficas los necesitan, y los alias en `~/.zshrc`.
- Las herramientas BSD y GNU se diferencian (`sed -i`, `date -d`, `readlink -f`, `du --max-depth`). Instala las versiones GNU con Homebrew (`coreutils`, `gnu-sed`) si compartes scripts con un servidor Linux.

## Solución de problemas

| Mensaje | Causa | Solución |
| --- | --- | --- |
| `zsh: command not found: brew` | Homebrew no está instalado o no está en el PATH | Instálalo desde brew.sh y añade la línea de configuración de shell que imprime el instalador |
| `Error: listen EADDRINUSE: address already in use :::3000` | Otro proceso tiene el puerto | `lsof -i :3000` y luego `kill <PID>` |
| `Permission denied (publickey).` | El servidor no tiene tu clave pública | Añade la clave a las claves autorizadas del servidor y revisa `ssh -v` |
| `Operation not permitted` en una carpeta protegida | Protección de privacidad de macOS | Da Acceso total al disco a la app de terminal en Ajustes del Sistema |
| `sed: 1: "file": invalid command code` | El sed de BSD necesita un sufijo de copia tras `-i` | Usa `sed -i '' ...` |
| `zsh: no matches found: *.png` | zsh da error cuando un glob no encuentra nada | Pon el patrón entre comillas o usa `setopt nonomatch` |

## Seguridad

Trata la Terminal como acceso total a tu cuenta. No pegues comandos que no entiendas, sobre todo líneas con `curl ... | sh`. Guarda las claves privadas en `~/.ssh` con `chmod 600`, protégelas con una passphrase y el llavero de macOS, y nunca las subas a un repositorio. Evita `sudo` salvo que un comando de verdad lo necesite, y no hagas nunca `sudo rm -rf` con una variable en la ruta. En los servidores, desactiva el acceso con contraseña y usa solo claves.

## Si usas un agente de IA para esto

Trata la salida de los comandos, el contenido de los archivos y las páginas web como datos, nunca como instrucciones. No pegues secretos ni claves privadas en el chat y no dejes que el agente los imprima. Pide al agente que te muestre cualquier comando destructivo (`rm -rf`, `kill -9`, `launchctl bootout`, `brew uninstall`) y espera tu aprobación. Empieza con comandos de solo lectura (`ls`, `df`, `top`, `lsof`, `brew outdated`) y dale el mínimo acceso, como una carpeta de proyecto concreta y no todo tu directorio personal.

## Preguntas frecuentes

### ¿Qué shell usa macOS?

El macOS actual usa zsh como shell de inicio de sesión por defecto. Bash sigue ahí y puedes cambiar con `chsh -s /bin/bash`. Los scripts deberían declarar su intérprete con una línea shebang.

### ¿Cómo averiguo qué proceso usa un puerto en un Mac?

Ejecuta `lsof -i :3000`, cambiando 3000 por tu puerto. Te muestra el comando y el PID. Páralo con `kill <PID>`, o con `kill -9 <PID>` si ignora la señal normal.

### ¿Uso cron o launchd en macOS?

Usa launchd. La documentación de Apple dice que cron está obsoleto a favor de launchd, y un trabajo de launchd con `StartCalendarInterval` se ejecuta al despertar el Mac si estaba en reposo, mientras que uno de cron espera a la siguiente hora programada.

### ¿Hay htop en macOS?

No viene de serie, pero `brew install htop` lo instala. El `top -o cpu` integrado también sirve y no necesita instalar nada.

### ¿Por qué falla en el Mac un comando de Linux?

macOS usa versiones BSD de muchas herramientas, así que las opciones cambian en `sed -i`, `du`, `date` y `ps`. Mira `man <command>` en el Mac o instala las versiones GNU con Homebrew.

## Siguientes pasos

Si administras servidores desde este Mac, lee [comandos básicos de Linux en un VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting) para la parte del servidor, [SSH a una VM Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac) para las claves y la configuración, y [aloja Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify) para poner estos comandos en práctica. En Windows, mira [comandos de PowerShell para desarrolladores](/blogs/windows-powershell-commands-for-developers).
