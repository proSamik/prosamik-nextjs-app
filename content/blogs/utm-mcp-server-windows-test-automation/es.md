---
title: Cómo usar un servidor MCP con UTM para automatizar tests de apps Windows
seoTitle: Servidor MCP con UTM para automatizar tests en Windows
description: Usa UTM como banco de pruebas para un servidor MCP de Windows con agentes: elige la red, encuentra la IP, restaura con snapshots y controla UTM desde el Mac.
category: Automatización de pruebas con VM
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: servidor mcp utm
keywords: [servidor mcp utm, automatización de tests windows utm, utmctl, snapshots utm, red compartida utm, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip es un editor de vídeo con IA que puede conectar servidores MCP, útil cuando quieres un clip corto de una prueba en UTM en vez de un montón de capturas.
rankizzBlurb: Rankizz mide si tus guías publicadas posicionan y si las citan los buscadores de IA, con su app web, su API REST y su servidor MCP.
---

Esta guía te enseña a convertir una VM de Windows en UTM en un banco de pruebas repetible para un agente: elegir bien el modo de red, encontrar la IP del invitado sin errores, devolver la VM a un estado limpio antes de cada ejecución y controlar UTM desde la línea de comandos del Mac. Doy por hecho que el servidor MCP de Windows ya corre en la VM. Si no, empieza por [la guía de instalación](/blogs/windows-mcp-server-for-mac-utm-vm). Aquí todo va de UTM, no del servidor.

Probé yo mismo el invitado Windows 11 ARM, la red compartida y la parte del servidor MCP. Las partes de `utmctl` y AppleScript salen de la documentación de UTM y no he ejecutado esos comandos tal cual. Lo aviso donde importa.

![Diagrama: antes de cada prueba de Windows corre un ciclo de seis pasos. utmctl detiene la VM, restaura el snapshot clean-with-mcp y la vuelve a arrancar. Luego buscas la IP del invitado con utmctl ip-address o arp -a, consultas el puerto 8000 con curl hasta que devuelva 400 y dejas que el agente ejecute el prompt de prueba. El snapshot se toma una vez, con Windows con la sesión iniciada, el servidor MCP corriendo y la app sin tocar.](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## Respuesta rápida

1. Usa Shared Network salvo que tengas un motivo para no hacerlo. El Mac llega al invitado en una dirección tipo `192.168.x.x`.
2. Haz un snapshot de la VM limpia, con la sesión iniciada y el servidor MCP de Windows ya en marcha.
3. Antes de cada prueba, restaura ese snapshot, arranca la VM, busca su IP y comprueba que `curl http://<ip>:8000/mcp` devuelve `400 Bad Request: Missing session ID`.
4. Apunta el agente a `http://<ip>:8000/mcp` y lanza el prompt de prueba.
5. Usa Windows 11 ARM en Apple Silicon. Windows x86 emulado es mucho más lento.
6. Haz que UTM arranque con tu sesión del Mac y que Windows inicie sesión solo, así la VM está lista sin que toques nada.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Host | MacBook (macOS), Apple Silicon |
| Hipervisor | UTM, Shared Network |
| Invitado | Windows 11 ARM64, Shared Network (una dirección `192.168.x.x`) |
| Servidor MCP | windows-mcp 0.8.9, streamable HTTP en el puerto 8000 |

## Elige un modo de red en UTM

Shared Network es la opción por defecto correcta, porque el Mac y el invitado se ven directamente. La documentación de UTM describe cuatro modos:

| Modo | Qué hace | Úsalo cuando |
|---|---|---|
| Shared Network | El host enruta el tráfico; invitado y host se alcanzan sin configurar nada. UTM lo recomienda para VMs nuevas. | Agente en el Mac, servidor en la VM. Es lo que usé. |
| Host Only | Como Shared, pero el invitado no sale a internet. | Quieres el máximo aislamiento y la app no necesita internet. |
| Bridged | Puente de capa 2 con una interfaz a elegir, así el invitado recibe una dirección de tu LAN. | Quieres que otras máquinas lleguen a la VM. La documentación avisa de que con Wi-Fi hace falta trabajo extra. |
| Emulated VLAN | Red privada en espacio de usuario por VM; el tráfico parece venir del proceso de UTM. | No necesitas acceso entrante desde el Mac. Aquí no encaja. |

Para un servidor MCP sin autenticación, Shared u Host Only mantienen el puerto fuera de tu LAN. Bridged lo deja en tu LAN. Host Only tiene un problema: Windows no puede descargar la app ni las actualizaciones, y según la documentación no hay DHCP en una red de host separada, así que quizá tengas que fijar la IP a mano. No he probado Host Only.

## Encuentra la IP del invitado sin abrir la ventana de la VM

La IP puede cambiar entre arranques, así que búscala en cada ejecución. Dentro de Windows, `ipconfig` te la da. Desde el Mac, `utmctl ip-address` lista las direcciones de una VM según la documentación de UTM:

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

No los ejecuté. La documentación dice que `exec` necesita el guest agent, y la guía de Windows dice que las SPICE guest tools traen los drivers de red, así que instala primero las guest tools. Si `ip-address` no devuelve nada en tu caso, usa `arp -a` en el Mac y busca una entrada `192.168.x.x`, o dale a la VM una dirección fija.

Después comprueba que el servidor responde antes de que arranque el agente. Es una barrera, no un adorno: una prueba que no llega al servidor no te dice nada de la app:

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

En mi configuración, un GET simple devolvió `400`. Un `400` aquí significa que el servidor es alcanzable. Cualquier otra cosa, o un timeout, significa que debes parar y arreglar el banco de pruebas.

## Restablece el estado de prueba con snapshots

Un snapshot hace que cada ejecución parta del mismo Windows. Hazlo una sola vez, con Windows con sesión iniciada, el servidor MCP en marcha y tu app instalada pero sin tocar. UTM puede hacer snapshots desde el menú de la VM. La documentación también lista un comando `snapshot` en `utmctl` con `create`, `list`, `restore`, `overwrite`, `rename`, `delete` y `scan`, y da estos ejemplos para una VM llamada "Ubuntu":

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

Cambia el nombre por el de tu VM. No los he ejecutado con Windows, y los subcomandos de snapshot dependen de tu versión de UTM, así que ejecuta antes `utmctl help snapshot`. La documentación avisa de que `delete` no pide confirmación.

Un bucle por ejecución quedaría así:

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

Restaurar un snapshot hecho con la VM en marcha puede devolverla en marcha, y entonces el servidor ya está activo. Si la tuya se reanuda o arranca en frío depende de cómo lo hiciste, así que pruébalo una vez. Como la tarea programada de la guía de instalación arranca al iniciar sesión, un arranque en frío solo funciona si Windows inicia sesión solo.

## Controla UTM desde el host

`utmctl` es un envoltorio de línea de comandos sobre la interfaz AppleScript de UTM, según la documentación. Los comandos que leí allí son `list`, `status`, `start` (con `--disposable` para descartar cambios), `suspend`, `stop`, `ip-address`, `exec` y `snapshot`. Las VMs se identifican por nombre o UUID. La documentación también avisa de que no todas las funciones están disponibles por automatización.

Merece la pena conocer `start --disposable`. Ejecuta la VM sin guardar cambios, otra forma de conseguir un estado limpio. No lo he probado con Windows.

## ARM64 o x86 en Apple Silicon

Usa la imagen de Windows 11 ARM64. La guía de Windows de UTM dice que arm64 es para Apple Silicon y amd64 para Intel. Emular x86 en Apple Silicon funciona, pero la guía indica que por defecto se usa un solo núcleo, porque varios núcleos emulados corren sobre uno real, y forzar más puede provocar cierres raros. Todo lo de este post, y la instalación del servidor, lo hice en ARM64.

El límite es tu app. Una compilación nativa ARM64 es lo que mejor va. Windows 11 ARM puede ejecutar muchas apps x86 con su propia emulación, pero no he probado cuáles, así que prueba tu app pronto. Si necesita un driver solo x86, una VM ARM no te sirve como banco de pruebas.

## Deja la VM lista para probar al iniciar sesión

Dos cosas tienen que arrancar solas: la VM y el servidor que corre dentro.

- Dentro de Windows, la tarea programada `windows-mcp-server` de la guía de instalación arranca el servidor al iniciar sesión. Para eso Windows tiene que iniciar sesión solo. No he configurado el inicio de sesión automático. Es un ajuste de Windows y guarda credenciales, así que usa una cuenta desechable.
- En el Mac, añade UTM a los Elementos de inicio de sesión y arranca la VM con `utmctl start "Windows 11"` desde un launch agent o un script de inicio. No lo he montado. Es sencillo con los comandos de arriba, pero pruébalo.

No lo uses en un portátil que llevas de un lado a otro, porque la VM consume memoria todo el día.

## Solución de problemas

| Qué ves | Causa | Solución |
|---|---|---|
| `curl` a la IP del invitado se queda colgado tras restaurar | El invitado aún arranca, o la tarea del servidor no ha empezado | Haz polling con el bucle `until` y un timeout. |
| `curl` se cuelga y la VM está encendida | Puerto 8000 bloqueado | Añade la regla de firewall de entrada de la guía de instalación. |
| La IP del invitado es otra hoy | Cambió la concesión DHCP | Búscala en cada ejecución (`ipconfig`, `utmctl ip-address`). |
| `utmctl ip-address` o `exec` no devuelve nada | Falta el guest agent o las herramientas SPICE | Instala las SPICE guest tools en Windows. |
| `Microsoft Visual C++ 14.0 or greater is required` en el primer arranque del servidor | No hay paquete ARM64 precompilado | Usa `--python 3.12 --no-build-package cryptography`, mira la guía de instalación. |
| Otros dispositivos de la LAN llegan al puerto 8000 | Modo Bridged | Cambia a Shared u Host Only. |

## Seguridad

Shared Network deja el puerto MCP sin autenticación accesible solo desde tu Mac y el invitado. Ese es el motivo principal para usarlo. El modo Bridged expone el puerto a toda tu LAN, y el servidor iniciado con `--allow-insecure-remote` no tiene autenticación. Restaura siempre un snapshot después de una ejecución que haya instalado o cambiado algo. Usa un usuario de Windows desechable y no metas secretos en la VM. No redirijas nunca el puerto 8000 desde el router. Páralo con `Stop-ScheduledTask -TaskName "windows-mcp-server"` dentro de Windows, o con `utmctl stop` desde el Mac.

## Pruébalo con un agente

Lánzalo después del bucle de restauración, con el servidor conectado como `windows-vm`:

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

Si quieres enseñar un fallo, una grabación de pantalla corta vale más que diez capturas. [Subclip](subclip:inline-test-recording) puede conectar servidores MCP dentro de su editor de vídeo con IA, y así recortar la grabación hasta el paso que falla es rápido.

## Preguntas frecuentes

### ¿UTM tiene un servidor MCP?

No que yo haya encontrado. En esta configuración el servidor MCP corre dentro de Windows, y UTM es el host de la VM que controlas con `utmctl` o AppleScript. "Servidor MCP de UTM" aquí significa un servidor MCP de Windows corriendo en una VM de UTM.

### ¿Qué modo de red de UTM debo usar para MCP?

Shared Network. El Mac y el invitado se alcanzan sin configurar nada y el puerto no sale a tu LAN. Usa Bridged solo si otras máquinas tienen que llegar a la VM.

### ¿Puedo restablecer la VM entre ejecuciones de prueba?

Sí, con un snapshot. Haz uno cuando la VM esté limpia y el servidor en marcha, y restáuralo antes de cada ejecución. La documentación de UTM lista `utmctl snapshot restore`, aunque no lo he ejecutado en Windows.

### ¿Es mejor Windows 11 ARM o x86 en Apple Silicon?

ARM64. La propia guía de UTM dice que arm64 es para Apple Silicon, y la emulación x86 usa un solo núcleo por defecto. Mi instalación y mis pruebas usaron ARM64.

### ¿Puede UTM arrancar la VM automáticamente?

No lo he configurado. La documentación muestra `utmctl start`, así que lo más probable es hacerlo con un script de inicio o un launch agent. Además, Windows necesita inicio de sesión automático para que se ejecute la tarea de inicio del servidor.

## Sobre esta serie

Desarrollo en un Mac, pero las apps que publico también tienen que funcionar en Windows y Linux. Probar a mano significaba arrancar una VM, repetir el mismo flujo con clics y esperar acordarme de cada paso. Un servidor MCP dentro de una máquina virtual de UTM le da a un agente de IA en el Mac una pantalla, un ratón y un teclado, así que el agente puede abrir la app, seguir un guion de prueba y contar lo que vio. Esta serie cuenta cómo lo monté, con los comandos exactos y los errores que me encontré.

Empecé con Windows porque era el hueco en mis propias pruebas, y funciona de principio a fin: una VM con Windows 11 en mi Mac arranca el servidor MCP al iniciar sesión y el Mac llega a él por la red local. No fue un solo comando. El Python por defecto intentó compilar paquetes desde el código fuente en Windows ARM y luego otro paquete falló por falta del enlazador de C++. Fijar Python 3.12 lo resolvió, tras cerca de una hora de compilaciones fallidas. Cuando OpenSSH Server no terminaba de instalarse, culpé al comando; antes debí comprobar que Windows podía llegar a Windows Update.

Dos lecciones dieron forma a estas guías. Arrancar el servidor como tarea programada al iniciar sesión es lo que convierte una demo en algo en lo que puedes confiar. Y un agente que controla un escritorio es tan potente como suena: el servidor no tiene autenticación, así que mantén la VM en Shared Network, toma un snapshot antes de cada ejecución, usa una cuenta desechable y no redirijas nunca el puerto. Las guías de Linux y macOS están investigadas a partir de la documentación oficial y todavía no he ejecutado esas configuraciones.

Lee la serie en orden:

1. Windows: esta guía, después de [la instalación del servidor MCP para Windows](/blogs/windows-mcp-server-for-mac-utm-vm).
2. Linux: [Linux en UTM](/blogs/utm-mcp-server-linux-test-automation), junto con [la configuración del servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
3. macOS: [macOS en UTM](/blogs/utm-mcp-server-macos-test-automation), junto con [la configuración del servidor MCP para macOS](/blogs/macos-mcp-server-computer-use).

## Siguientes pasos

Si usas más de un hipervisor, o quieres esto en CI, lee [Cómo montar un servidor MCP en una máquina virtual para automatizar tests en Windows](/blogs/virtual-machine-mcp-server-windows-test-automation). Las versiones de este banco de pruebas para Linux y macOS son [Linux en UTM](/blogs/utm-mcp-server-linux-test-automation) y [macOS en UTM](/blogs/utm-mcp-server-macos-test-automation). La instalación de Windows está en [la guía principal](/blogs/windows-mcp-server-for-mac-utm-vm).
