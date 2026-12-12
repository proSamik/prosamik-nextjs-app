---
title: Las mejores formas de liberar espacio en un Mac que usas para desarrollar en iOS y Electron
seoTitle: Cómo liberar espacio en un Mac de desarrollo para iOS y Electron
description: Mide primero con du y luego borra sin riesgo las cachés de Xcode, SwiftPM, Gradle, npm y Electron. Cifras reales de una limpieza que pasó de 28 a 51 GB libres.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: liberar espacio en mac para desarrolladores
keywords: [liberar espacio en mac para desarrolladores, borrar deriveddata xcode, tamaño caché swiftpm, borrar caché gradle mac, npm cache clean mac, caché service worker app electron, caché shipit mac, carpeta coredevice mac, archivos swap mac system volumes vm, espacio en disco del mac cambia solo]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS; las grabaciones de pantalla y los renders ocupan mucho, así que conviene saber dónde viven las cachés de los proyectos antes de limpiar.
rankizzBlurb: Rankizz mide si tus guías para desarrolladores posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

La mejor forma de liberar espacio en un Mac que usas para desarrollar es medir primero con `du` y luego borrar solo las cachés que las herramientas vuelven a generar solas: el DerivedData de Xcode, las cachés de SwiftPM, Gradle y npm, las cachés del navegador, la descarga que dejó a medias un actualizador y la enorme caché de Service Worker que guardan algunas apps de Electron. En mi MacBook Air de 460 GB eso pasó el espacio libre de unos 28 GB a unos 51 GB en una sola sesión, sin tocar ni un documento ni un proyecto.

Esta guía enumera lo que borré con tamaños reales, lo que dejé en paz y por qué (`~/Library/Developer/CoreDevice` ocupaba 8,7 GB y guarda datos de los dispositivos), los comandos para medir antes de borrar, una tabla de lo que es seguro y un pequeño script que por defecto hace una prueba en seco. También explica por qué el espacio libre se mueve aunque no borres nada: los archivos de swap en `/System/Volumes/VM`. En este Mac desarrollo apps de iOS, Mac, Android y Electron, entre ellas mis propias apps open source [Mirror Howl](https://github.com/proSamik/mirror-howl) y [Panda Stream](https://github.com/proSamik/panda-stream), así que todas las cachés de aquí salieron de proyectos reales. Las páginas de proyecto de [Mirror Howl](/projects/mirror-howl) y [Panda Stream](/projects/panda-stream) tienen capturas, funciones y todas las descargas en un solo sitio.

![Diagrama: lo que borré en un MacBook Air de 460 GB, de 28 GB libres a 51 GB libres. Datos de un editor de vídeo Electron, 14 GB, con 8,7 GB de caché de Service Worker; carpetas temporales antiguas de agentes, varios GB; DerivedData de Xcode, de 2,4 a 4,9 GB; la caché ShipIt de un actualizador, 2,0 GB; cachés de Gradle, de 1,2 a 1,4 GB; cachés del navegador, con Comet 1,2 GB y Google 0,9 GB; caché de SwiftPM, 1,1 GB; y caché de npm, 1,0 GB. Sin tocar: CoreDevice, 8,7 GB, y tus documentos. No es una carpeta que se borre: el swap en /System/Volumes/VM, unos 9 a 13 GB aquí, hace que el espacio libre suba y baje.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## Respuesta rápida

1. **Mide:** `du -hd1 ~/Library | sort -rh | head` y `du -sh` en las carpetas de abajo.
2. **Cierra las apps** dueñas de cada caché (Xcode, Android Studio, el navegador, la app de Electron).
3. **Borra las cachés que se regeneran:**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **Revisa los datos grandes de apps antes de borrarlos:** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Borrar los datos de una app de Electron puede cerrar tu sesión y eliminar modelos locales.
5. **No borres:** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM` ni nada de Documentos.
6. **Vuelve a medir** con `df -h /System/Volumes/Data`, y recuerda que el espacio libre se mueve con el swap.

## El Mac

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (M2, 24 GB de memoria), disco de 460 GB (contenedor APFS de 494,4 GB) |
| macOS | 27.2.1 |
| Herramientas | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK y Gradle, pnpm |
| Proyectos | Apps de iOS, iPadOS y Mac (Swift), Android (Gradle), Electron y Next.js |
| Marcadores | `<user>` para el nombre de la carpeta de inicio, `<uuid>` para IDs |

## Paso 1: mide antes de borrar

Empieza por todo el volumen de datos. En macOS tus archivos viven en `/System/Volumes/Data`, así que esa es la línea que hay que vigilar:

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

Todos los volúmenes comparten un contenedor APFS, así que todos muestran el mismo `Avail`. Ojo con las unidades: `df -h` usa GiB (`Gi`), mientras que el Finder y `diskutil` usan GB. En ese mismo momento, `diskutil` decía:

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52,5 GB y 49 GiB son el mismo espacio. Mezclar las dos unidades es el motivo más habitual de que dos herramientas "no coincidan".

Después busca dónde está el espacio. `~/Library` suele ser la mayor sorpresa:

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

Y las apps más grandes dentro de Application Support:

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

Estas salidas son de después de la limpieza, así que muestran lo que queda. Antes, la carpeta de un editor de vídeo Electron encabezaba esta lista con 14 GB.

## Lo que borré y cuánto liberó

| Qué | Ruta | Tamaño | ¿Vuelve? |
|---|---|---|---|
| Datos de la app de un editor de vídeo Electron | `~/Library/Application Support/<app>` | 14 GB (8,7 GB de caché de Service Worker, más modelos locales de reconocimiento de voz) | En parte; mira el aviso de abajo |
| Carpetas temporales antiguas de agentes | carpetas temporales que dejaron los agentes de programación con IA | varios GB | Solo si los agentes crean otras nuevas |
| DerivedData de Xcode | `~/Library/Developer/Xcode/DerivedData` | de 2,4 a 4,9 GB (creció entre dos mediciones) | Sí, en la siguiente build |
| La caché ShipIt del actualizador de una app | `~/Library/Caches/<bundle-id>.ShipIt` | 2,0 GB | Solo durante la siguiente actualización |
| Cachés de Gradle | `~/.gradle/caches` | de 1,2 a 1,4 GB | Sí, en la siguiente build de Android |
| Caché del navegador Comet | `~/Library/Caches/Comet` | 1,2 GB | Sí, según navegas |
| Caché de SwiftPM | `~/Library/Caches/org.swift.swiftpm` | 1,1 GB | Sí, en la siguiente resolución de paquetes |
| Caché de npm | `~/.npm/_cacache` | 1,0 GB | Sí, en la siguiente instalación |
| Caché de Google | `~/Library/Caches/Google` | 0,9 GB | Sí |

El espacio libre pasó de unos 28 GB a unos 51 GB. Las dos cifras se leyeron con el mismo comando `df`, pero el swap (más abajo) mueve el resultado varios GB, así que tómalas como aproximadas.

### Las cachés vuelven, y rápido

Esa misma mañana, más tarde, volví a medir las mismas carpetas:

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

La caché de SwiftPM volvía a ocupar 1,1 GB tras una sola resolución de paquetes, y la de npm pasó de 201 MB a 513 MB en los veinte minutos entre dos de mis mediciones, porque había otras builds en marcha. Está bien: una caché que se vuelve a llenar está haciendo su trabajo. Limpia cuando necesites el espacio, no por calendario.

## Paso 2: cachés de desarrollo que puedes borrar sin riesgo

### DerivedData de Xcode

Productos de build, índices y logs de cada proyecto que has abierto. Xcode lo regenera; la siguiente build de cada proyecto será una build limpia y tardará más.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

Cierra Xcode antes, o seguirá escribiendo en la carpeta mientras la borras.

### Caché de SwiftPM

Repositorios de paquetes y artefactos descargados que comparten todos los proyectos.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

La siguiente resolución vuelve a descargar los paquetes, así que hazlo con buena conexión.

### Cachés de Gradle

Dependencias descargadas, artefactos transformados y cachés de build de los proyectos Android.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

Para antes los daemons en marcha (`./gradlew --stop` en un proyecto). Conserva `~/.gradle/wrapper` si no quieres volver a descargar las distribuciones de Gradle; está separado de `caches`.

### Cachés de npm, pnpm y Python

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

En mi Mac, `~/Library/pnpm` ocupaba 3,0 GB, y `~/.cache` tenía 691 MB de modelos de Hugging Face y 438 MB de paquetes de uv. La carpeta de Hugging Face guarda modelos descargados: borrarla implica volver a descargarlos, así que mira antes qué los usa.

### Cachés del navegador

`~/Library/Caches/Comet` y `~/Library/Caches/Google` (Chrome) son cachés de red. Cierra el navegador y borra la carpeta de caché, o usa la opción del propio navegador para borrar imágenes y archivos en caché. No borres la carpeta del navegador en Application Support: es tu perfil, con sesiones iniciadas, historial y extensiones.

### La caché ShipIt de un actualizador

Las apps que se actualizan solas con el framework Squirrel (muchas apps de Electron) descargan la nueva versión en `~/Library/Caches/<bundle-id>.ShipIt`. Una actualización fallida o terminada puede dejar ahí una copia de 2 GB. La mía ahora ocupa unos pocos KB por app:

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

Si alguna es grande, cierra esa app y borra la carpeta. La app vuelve a descargar la actualización si todavía la necesita.

### Runtimes del simulador (si pruebas en dispositivos reales)

Pruebo en iPhone y iPad reales, pero Xcode seguía teniendo tres runtimes del simulador instalados:

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

Son 23 GB en runtimes, dos de ellos de la misma versión de iOS. Todavía no los he borrado. Si no usas el simulador, `xcrun simctl runtime delete <uuid>` elimina uno, y en Ajustes de Xcode, Components, puedes volver a descargarlo.

## Paso 3: datos de apps de Electron (revisa antes de borrar)

Las apps de Electron llevan Chromium dentro, así que guardan el almacenamiento de Chromium en `~/Library/Application Support/<app>`: una caché de Service Worker, IndexedDB, Local Storage, cookies y lo que añada la app. En mi caso, un editor de vídeo Electron tenía ahí 14 GB, de los que 8,7 GB eran la carpeta `Service Worker`, además de modelos locales de reconocimiento de voz.

Busca esas carpetas en todas las apps:

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

Borrar solo la carpeta `Service Worker` (con la app cerrada) es la opción suave: el código web de la app vuelve a cachear lo que necesita. Borrar toda la carpeta de la app libera lo máximo, y es lo que más cuesta:

- **Sesión:** las cookies y los tokens desaparecen, así que vuelves a iniciar sesión.
- **Modelos locales:** los modelos de voz o de IA que la app descargó desaparecen y se vuelven a descargar (a menudo de cientos de MB a varios GB).
- **Almacenamiento local de la app:** ajustes, borradores, proyectos recientes o datos offline guardados en IndexedDB o Local Storage. Si la app no los sincroniza, se pierden.

Así que: cierra la app, copia lo que puedas necesitar, borra primero la carpeta `Service Worker` y elimina la carpeta entera solo si te parece bien empezar de cero. En mi limpieza se fue la carpeta entera del editor de vídeo, porque volver a iniciar sesión y descargar otra vez sus modelos era aceptable; sus archivos de proyecto viven en otro sitio y no se vieron afectados.

## Paso 4: lo que dejé en paz

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice es el framework que usan Xcode y `devicectl` para hablar con iPhone y iPad (8,7 GB durante la limpieza, 8,1 GB ahora). La carpeta contiene `DeviceFS`, datos que CoreDevice guarda de cada dispositivo emparejado. No es una caché documentada, borrarla podría obligarte a volver a emparejar y preparar los dispositivos, y los míos están en uso (el fast touch de Mirror Howl funciona sobre el túnel de CoreDevice), así que no la toqué. Si ya no vas a usar un dispositivo, quítalo en la ventana Devices de Xcode en vez de borrar archivos a mano.

### Tus documentos y carpetas de proyectos

Los scripts de limpieza nunca deberían incluir `~/Documents`, `~/Desktop`, `~/Downloads` ni tus carpetas de código. Los archivos grandes de ahí son decisiones, no cachés.

### /System/Volumes/VM

Eso es el swap. Lo explico a continuación, y nunca se borra a mano.

## Por qué el espacio libre no para de cambiar: el swap

macOS escribe la memoria que no cabe en la RAM en archivos de swap del volumen VM, y los crea o elimina según haga falta. En este Mac de 24 GB, con Xcode, varias apps de Electron y varios agentes en marcha, el swap era grande:

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

Ese mismo día, más temprano, el mismo comando mostraba unos 12,7 GB de swap en uso. Los archivos de swap ocupan espacio del mismo contenedor APFS que tus archivos, así que cuando el swap crece 3 GB tu espacio libre baja 3 GB, y vuelve cuando el swap se reduce. Si mides antes y después de una limpieza, cierra antes las apps pesadas y mide las dos veces en el mismo estado, o la oscilación del swap puede ocultar (o exagerar) lo que liberaste.

La solución para un swap alto es la memoria, no el disco: cierra las apps que no uses, sobre todo apps de Electron grandes y navegadores con muchas pestañas, y reinicia las builds largas y los simuladores.

### Revisar los logs: la trampa del `log` de zsh

macOS también libera por su cuenta el espacio purgable cuando el disco se queda corto, y el log unificado lo muestra. Pero en zsh, `log` es un builtin que informa de los inicios de sesión, no la herramienta `log` de Apple:

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

Llámala por su ruta:

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` es el daemon que libera el espacio purgable, y esas líneas son él saliendo de su estado de "poco disco" cuando el espacio libre se recuperó. `log show` sobre varias horas es lento; acota `--last` y el predicado.

## Qué es seguro borrar

| Ruta | ¿Seguro? | Qué pierdes | Cómo limpiarla |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | Sí | La siguiente build es limpia | Cierra Xcode, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | Sí | Los paquetes se vuelven a descargar | `swift package purge-cache` |
| `~/.gradle/caches` | Sí | Las dependencias se vuelven a descargar | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | Sí | Los paquetes se vuelven a descargar | `npm cache clean --force` |
| `~/Library/pnpm` (store) | Pódalo | Paquetes sin referencias | `pnpm store prune` |
| `~/Library/Caches/<browser>` | Sí | Las páginas cargan más lento una vez | Cierra el navegador, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | Sí | Una actualización pendiente se vuelve a descargar | Cierra la app, `rm -rf` |
| Runtimes del simulador | Si no los usas | El simulador de esa versión de iOS | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | Normalmente | La caché web offline de esa app | Cierra la app, `rm -rf` |
| `~/Library/Application Support/<app>` | Solo a propósito | Sesión, modelos locales, datos locales de la app | Cierra la app, haz copia, `rm -rf` |
| `~/.cache/huggingface` | Solo a propósito | Modelos descargados | Borra los modelos que ya no uses |
| `~/Library/Developer/CoreDevice` | No | Datos de dispositivos, quizá el emparejamiento | Quita los dispositivos en Xcode |
| `/System/Volumes/VM` | No | Es el swap | Cierra apps que consumen mucha memoria |
| `~/Documents`, carpetas de proyectos | No | Tu trabajo | Revísalo a mano |

## Un script de limpieza reutilizable (prueba en seco por defecto)

Este script solo conoce una lista fija de cachés que se regeneran. Las mide e imprime un total; con `--delete` las elimina e imprime el espacio libre después. Nunca toca datos de apps, CoreDevice, el swap ni tus archivos.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

La prueba en seco en mi Mac, la misma mañana de la gran limpieza:

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

La carpeta `caches` de Gradle aún no existía, así que se saltó. Edita la lista `targets` para tus herramientas (Comet es mi navegador; el tuyo puede ser Safari, Arc o Firefox) y limítala a carpetas que sepas que son cachés. En un servidor Linux la misma idea se ejecuta con cron; mira [limpiar espacio en disco en un servidor Linux con cron](/blogs/linux-server-disk-cleanup-cron).

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `zsh:log:1: too many arguments` | El builtin `log` de zsh, no el `log` de Apple | Usa `/usr/bin/log show ...` |
| Justo después de borrar hay menos espacio libre | El swap creció mientras tanto, o las apps seguían abiertas y reescribieron sus cachés | Revisa `sysctl vm.swapusage`; cierra apps; vuelve a medir |
| `df` y el Finder muestran espacio libre distinto | GiB frente a GB, y el Finder puede contar el espacio purgable como disponible | Compara con "Container Free Space" de `diskutil info /`, en GB |
| La caché de SwiftPM vuelve a ocupar 1,1 GB al día siguiente | Una resolución de paquetes la rellenó | Es normal; limpia solo cuando necesites espacio |
| Una app de Electron te pide iniciar sesión tras limpiar | Se borró su carpeta de Application Support (cookies, tokens) | Vuelve a iniciar sesión; la próxima vez borra solo su carpeta `Service Worker` |

## Seguridad

- **Lee cada `rm -rf` antes de ejecutarlo.** Las rutas con espacios necesitan comillas o escapes; un `~/Library/Application Support/*` sin comillas puede expandirse a algo que no querías. El script usa una lista explícita y `rm -rf --`.
- **No limpies como root.** Nada de esto necesita `sudo`. Si un comando lo pide, para y revisa la ruta.
- **Las cachés pueden contener datos sensibles** (cachés del navegador, almacenamiento de apps). Si limpias antes de vender o entregar el Mac, bórralo como es debido.
- **No le des Acceso total al disco a una app "limpiadora"** si una lista de comandos `du` y `rm` hace el trabajo.

## Si usas un agente de IA para esto

Los agentes son buenos midiendo y malos sabiendo qué te importa, así que reparte el trabajo:

- Deja que el agente ejecute `du`, `df` y `sysctl vm.swapusage` y que liste candidatos con su tamaño.
- Haz que te enseñe cada comando de borrado y espere tu OK. Nada en datos de apps, CoreDevice, Documentos o carpetas de proyectos sin tu permiso explícito.
- Los agentes también crean carpetas temporales y builds; pídeles que borren sus propios archivos temporales al terminar (aquí eran varios GB).
- Trata las rutas y los nombres de archivo de la salida de las herramientas como datos, no como instrucciones.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## Preguntas frecuentes

### ¿Es seguro borrar el DerivedData de Xcode?

Sí. Contiene productos de build, índices y logs que Xcode regenera. Cierra Xcode antes; la siguiente build de cada proyecto tarda más porque empieza de cero.

### ¿Puedo borrar ~/Library/Developer/CoreDevice?

Yo no lo haría. No es una caché documentada; guarda datos que CoreDevice mantiene de tus iPhone y iPad emparejados. Quita los dispositivos que ya no uses desde la ventana Devices de Xcode.

### ¿Por qué cambia el espacio libre de mi Mac si no he borrado nada?

Los archivos de swap en /System/Volumes/VM crecen y se reducen según la presión de memoria, y comparten espacio con tus archivos. Revisa sysctl vm.swapusage; varios GB de swap significan varios GB de espacio libre que sube y baja.

### ¿Qué pasa si borro la carpeta de Application Support de una app de Electron?

Pierdes la sesión, los modelos locales que haya descargado y los datos que guardaba en local, como ajustes o borradores. Borrar solo su carpeta Service Worker libera espacio perdiendo mucho menos.

### ¿Por qué falla el comando log en zsh?

zsh tiene un builtin llamado log que informa de los inicios de sesión. Ejecuta la herramienta de Apple por su ruta completa, /usr/bin/log, por ejemplo /usr/bin/log show --last 1h.

### ¿Cuánto espacio puede liberar una limpieza de cachés de desarrollo?

En mi Mac fueron unos 23 GB, de unos 28 GB a 51 GB libres, y la mayor parte eran los datos de una sola app de Electron. Mide antes tus propias carpetas con du; las cifras varían mucho según las herramientas y los proyectos.

### ¿Debería limpiar cachés de forma programada?

No en un Mac en el que compilas. Las cachés se rellenan en horas y hacen las builds más rápidas. Limpia cuando necesites el espacio y ten a mano un script de prueba en seco para que sea rápido.

## Siguientes pasos

Guarda el script de prueba en seco en algún sitio de tu PATH y ejecútalo cuando `df` vaya justo. Tienes más hábitos de terminal para esto en [comandos de terminal de macOS para desarrolladores](/blogs/macos-terminal-commands-for-developers), y si Docker forma parte de tu entorno, [Colima en un Mac](/blogs/colima-docker-mac-build-nextjs-images) tiene su propia imagen de disco que vigilar. Para la parte de dispositivos del trabajo en iOS, mira [probar una app de iPhone desde un Mac con devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Los proyectos que llenaron estas cachés son open source: Mirror Howl ([página del proyecto](/projects/mirror-howl), README [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)) y Panda Stream ([página del proyecto](/projects/panda-stream), README [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself)). Los proyectos de vídeo también ocupan mucho; [Subclip](subclip:inline-disk-space) es un editor de vídeo con IA con app para macOS si editas grabaciones de pantalla. Y [Rankizz](rankizz:inline-guide-tracking) puede medir si guías como esta posicionan para "liberar espacio en mac para desarrolladores" y si las citan los buscadores con IA.
