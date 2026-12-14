---
title: Cómo montar un servidor MCP de máquina virtual para automatizar pruebas en Windows
seoTitle: Pruebas en Windows con un servidor MCP de máquina virtual
description: Una forma independiente del hipervisor de que un agente pruebe apps de Windows: arquitectura, casos de prueba, imágenes golden, qué corre dónde y los límites.
category: Automatización de pruebas con VM
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: servidor mcp de máquina virtual
keywords: [servidor mcp de máquina virtual, automatizar pruebas en windows con vm, pruebas de gui con agente de ia, imagen golden, parallels vs utm vs vmware fusion, hyper-v mcp]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip es un editor de vídeo con IA que puede conectar servidores MCP, así que una prueba fallida del agente se convierte en un clip corto para adjuntar al reporte del bug.
rankizzBlurb: Rankizz comprueba si tus guías publicadas posicionan y si la búsqueda con IA las cita, desde su app web, su API REST y su servidor MCP.
---

Esta guía trata de diseñar el montaje de pruebas, no de instalar una herramienta concreta. Al final tendrás una estructura que funciona con cualquier hipervisor: el agente corre en un host, habla MCP por HTTP con un servidor dentro de una VM con Windows, restaura una imagen en buen estado antes de cada ejecución y genera un informe de pasa/falla con capturas como evidencia. La única instalación que probé de verdad fue Windows-MCP en UTM sobre un Mac. Para esa, mira [la guía de instalación](/blogs/windows-mcp-server-for-mac-utm-vm). Los controles específicos de UTM están en [el post de UTM](/blogs/utm-mcp-server-windows-test-automation). Aquí me quedo a un nivel que sirve igual para Parallels, VMware Fusion, Hyper-V o una VM en la nube.

![Diagrama: el host del agente, un Mac o un runner de CI, guarda el agente y las credenciales del modelo, los prompts de prueba con sus resultados esperados, los informes y el control del hipervisor. Habla MCP por HTTP con el servidor Windows-MCP de la VM de Windows, que controla la app en prueba y sus archivos de entrada y devuelve capturas. Antes de cada ejecución, el host restaura la imagen maestra: inicio de sesión automático, servidor al iniciar sesión, actualizaciones en pausa y nada de secretos.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## La respuesta corta

1. Elige un hipervisor con CLI para arrancar, parar y hacer snapshots, y con una red a la que llegue el host.
2. Construye una única imagen golden de Windows: sistema, app a probar, servidor MCP que arranque al iniciar sesión, un usuario desechable y el snapshot hecho.
3. Ejecuta el agente en el host, no en la VM. Se conecta a `http://<vm-ip>:<port>/mcp`.
4. En cada ejecución: restaura la imagen golden, arranca, espera a que el servidor responda, lanza un prompt determinista, guarda el informe y las capturas y apaga.
5. Trata un fallo como un resultado que necesita que una persona lo mire, no como un veredicto. Repite una vez antes de creértelo.

## La arquitectura

El host del agente llama a MCP por HTTP en streaming, y el servidor de la VM es quien hace los clics.

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

Por qué el agente se queda en el host: ahí están tus credenciales, tu repo y el acceso al modelo. La VM no debería tener nada de eso. La VM tiene la app y un escritorio. El agente nunca necesita iniciar sesión en la VM, salvo a través de las herramientas MCP.

Yo ejecuté justo esto con un MacBook como host, UTM y un invitado Windows 11 ARM en la red compartida de UTM (una dirección `192.168.x.x`). El servidor era `windows-mcp 0.8.9` en el puerto 8000, y un GET a `/mcp` devolvió `400 Bad Request: Missing session ID`, así supe que el camino del host a la VM funcionaba. Todo lo que digo abajo sobre otros hipervisores sale de conocimiento general y de la documentación de cada fabricante, no de mis pruebas.

## Elige un hipervisor

Elige según lo que necesitas automatizar y dónde corre el host, no según la marca.

| Opción | Ideal para | Ojo con |
|---|---|---|
| UTM (Mac) | Gratis, Windows 11 ARM en Apple Silicon, `utmctl` para scripts | Windows x86 va emulado y lento. Yo usé UTM. |
| Parallels Desktop (Mac) | Pulido, buen soporte de Windows, trae herramienta de línea de comandos | De pago. No lo he usado para esto. |
| VMware Fusion (Mac) | Flujo de VM conocido, herramientas de línea de comandos | Licencias. No lo he usado para esto. |
| Hyper-V (host Windows) | Host Windows o runner de CI, checkpoints | Necesita un host Windows. No lo he probado. |
| VM Windows en la nube | Repetible, sin recursos locales, corre en CI | Cuesta dinero mientras corre y hay que blindar bien la red. No lo he probado. |

Elijas lo que elijas, comprueba cuatro cosas en su documentación antes de comprometerte: si puedo arrancar y parar desde un script, si puedo hacer snapshot y restaurar desde un script, si el host llega a un puerto del invitado y si corre la arquitectura de Windows que mi app necesita. Si alguna respuesta es "solo desde la interfaz gráfica", el montaje no va a funcionar sin supervisión.

## Diseña la imagen golden

Una imagen golden es un snapshot en el que nunca pruebas nada. Cada ejecución parte de una copia, así que constrúyela con cuidado y mantenla pequeña.

- Un Windows limpio con la app a probar instalada pero sin abrir nunca, salvo que la prueba sea justo del primer arranque.
- El servidor MCP de Windows configurado para arrancar al iniciar sesión. En mi VM lo hice con `windows-mcp install`, que crea una tarea programada llamada `windows-mcp-server`.
- Inicio de sesión automático con un usuario local desechable; si no, una tarea de inicio de sesión nunca se dispara tras un arranque en frío.
- Actualizaciones en pausa, para que Windows no empiece a actualizarse en mitad de una prueba.
- Sin cuentas personales, sin sesiones del navegador, sin secretos.

Después haz el snapshot o expórtala y ponle una fecha en el nombre. Cuando cambie la app o la versión del servidor, construye una imagen nueva en vez de parchear la vieja.

## Qué corre en la VM y qué corre en el host

Mete en la VM solo lo que necesita ver el escritorio de Windows.

| En la VM | En el host |
|---|---|
| La app a probar | El agente y las credenciales del modelo |
| El servidor MCP | Los prompts de prueba y los resultados esperados |
| Archivos de entrada que abre la app | El informe, las capturas y los logs |
| Nada más | El control del hipervisor (arrancar, parar, restaurar) |

El servidor también puede ejecutar PowerShell y editar el registro en la VM. Windows-MCP lista herramientas como `PowerShell`, `FileSystem` y `Registry`. Para pruebas de interfaz casi nunca las necesitas, y upstream documenta `--exclude-tools` para desactivar herramientas. No he ejecutado ese flag, así que pruébalo antes de fiarte. Menos herramientas también son menos formas de que el agente se pierda por ahí.

## Escribe casos de prueba que un agente pueda ejecutar

Una buena prueba para un agente es un guion con comprobaciones, no un objetivo. Los objetivos vagos dan ejecuciones distintas cada vez.

- Da pasos numerados. "Haz clic en Guardar" gana a "guarda el archivo".
- Indica el resultado esperado de cada paso con palabras que la pantalla pueda confirmar: el texto de la barra de título, un mensaje, un nombre de archivo.
- Pide una captura después de cada paso importante y del estado final.
- Dile qué no debe hacer: nada de PowerShell, nada de instalar software, nada de hacer clic fuera de la app.
- Exige un resultado estructurado: una tabla con paso, esperado, real y PASS o FAIL.
- Dile que pare en el primer fallo y reporte el texto del error.

Las capturas son la evidencia. Un PASS del agente sin captura es una afirmación. Un PASS con la captura del mensaje de éxito es algo que una persona comprueba en cinco segundos.

## El bucle de ejecución

El bucle es el mismo en cualquier hipervisor. Solo cambian las tres líneas del hipervisor.

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

La comprobación de `400` es la puerta de disponibilidad. Es lo que devolvió mi servidor ante un GET simple cuando estaba sano. Si tu versión del servidor responde distinto, usa lo que devuelva tu build. Las líneas del hipervisor te toca rellenarlas a ti. Parallels, VMware Fusion y Hyper-V traen cada uno una herramienta de línea de comandos o cmdlets para snapshots, pero no los he ejecutado, así que lee su documentación para los comandos exactos. Para UTM, la documentación lista `utmctl snapshot restore`, que explico en [el post de UTM](/blogs/utm-mcp-server-windows-test-automation).

## Límites e inestabilidad

Un agente que maneja una interfaz gráfica es más lento y menos fiable que un test unitario, así que cuenta con ello.

- Puede interpretar mal la pantalla o hacer clic donde no toca, así que ejecuta dos veces las comprobaciones importantes antes de fiarte de un fallo.
- Un diálogo modal, un aviso emergente o una petición de actualización pueden descarrilar una ejecución. La imagen golden debería suprimir los que se puedan.
- La resolución y el escalado de pantalla cambian lo que ve el agente. Mantén fija la pantalla de la VM.
- Los tiempos varían. Usa esperas por estado ("espera hasta que aparezca el diálogo Guardar") en vez de pausas fijas. Windows-MCP lista las herramientas `Wait` y `WaitFor`.
- No va a encontrar un bug que nadie le dijo que buscara. Esto no es QA exploratorio.
- El coste y el tiempo crecen con cada captura, así que mantén cada caso corto.

No he medido lo inestable que es esto en ninguna app y no me voy a inventar un número. Mide el tuyo: ejecuta el mismo caso diez veces y cuenta.

## Solución de problemas

| Qué ves | Causa | Solución |
|---|---|---|
| El bucle de disponibilidad nunca ve `400` | La VM aún arranca, la tarea del servidor no ha empezado o el puerto está bloqueado | Revisa la tarea `windows-mcp-server`, la regla del firewall y el inicio de sesión automático. |
| `Microsoft Visual C++ 14.0 or greater is required` al compilar `pyyaml` | Windows ARM64 sin paquete precompilado | Usa `uvx --python 3.12 --no-build-package cryptography ...`. |
| La misma prueba pasa y luego falla | Tiempos de interfaz inestables o un popup | Usa pasos de espera por estado, repite una vez y arregla la imagen. |
| El agente edita archivos que no debería | Herramientas demasiado amplias | Excluye `PowerShell` y `Registry` y restaura la imagen golden. |
| Una ejecución deja la app en mal estado | Te saltaste la restauración | Restaura siempre antes de ejecutar, no solo después. |

## Seguridad

El puerto MCP es un mando a distancia de toda la VM. Yo arranqué mi servidor con `--allow-insecure-remote`, que significa sin autenticación, así que el aislamiento de la red es la única protección. En una configuración de CI o en la nube, no expongas ese puerto a internet. Pon la VM en una red privada a la que solo llegue el host del agente, usa un usuario desechable, restaura la imagen golden después de cada ejecución y no metas secretos. Upstream documenta `--auth-key`, una lista de IP permitidas y opciones de TLS, que no he ejecutado. Para cualquier cosa compartida, lee el README de Windows-MCP y pruébalas antes de fiarte. Para parar el servidor, detén la tarea programada o ejecuta `windows-mcp uninstall`.

## Pruébalo con un agente

Guarda esto como `tests/save-file.md` y adapta el nombre de la app. Está pensado para una imagen golden recién restaurada.

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

Cuando un caso falla, la evidencia puede ser una grabación. [Subclip](subclip:inline-failing-step-clip) es un editor de vídeo con IA que puede conectar servidores MCP, así que puedes recortar una ejecución grabada hasta el paso que falla.

## Preguntas frecuentes

### ¿Qué es un servidor MCP de máquina virtual?

Es un servidor MCP que corre dentro de una VM, para que un agente fuera de ella controle el escritorio del sistema invitado con herramientas. La VM contiene la app y el agente se queda en el host.

### ¿Qué hipervisor es mejor para esto?

El que te deja arrancar, parar y restaurar desde un script y llegar a un puerto del invitado. Yo usé UTM en un Mac. Parallels, VMware Fusion, Hyper-V y las VM en la nube encajan en el mismo diseño, pero no los he probado para esto.

### ¿Debería correr el agente dentro de la VM?

No. Mantén el agente en el host para que las credenciales se queden fuera de la VM, y conéctalo al servidor MCP de la VM por HTTP.

### ¿Puedo usarlo en CI?

El diseño lo permite: restaurar imagen, arrancar, esperar, ejecutar, informar. Yo solo lo he ejecutado a mano en un Mac. Un runner de CI necesita una VM que pueda controlar y una red privada hasta ella.

### ¿Qué tan fiables son las pruebas de GUI con agente?

Menos que las pruebas con scripts. Trata un fallo como algo que hay que confirmar, repite los casos importantes y guarda la evidencia. No tengo números, así que mide con tu propia app.

## Siguientes pasos

Monta el entorno una vez con un solo hipervisor. La instalación en Windows está en [Cómo montar un servidor MCP de Windows en un Mac](/blogs/windows-mcp-server-for-mac-utm-vm), y los detalles de UTM en [el post de UTM](/blogs/utm-mcp-server-windows-test-automation). Si tu app también sale en otras plataformas, el mismo diseño sirve para [VM con Linux](/blogs/virtual-machine-mcp-server-linux-test-automation) y [VM con macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).
