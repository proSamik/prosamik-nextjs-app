---
title: Cómo montar un servidor MCP de máquina virtual para automatizar pruebas en macOS
seoTitle: Pruebas en macOS con un servidor MCP de máquina virtual
description: Compara UTM, Tart, Parallels, VMware Fusion y Lume para invitados macOS y monta una imagen base y un ciclo de pruebas repetible para un agente con servidor MCP.
category: Automatización de pruebas con VM
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: servidor mcp de máquina virtual
keywords: [máquina virtual macos tart, imagen base macos vm, lume macos vm, parallels macos mcp, máquina virtual macos para ci, pruebas automáticas con agente de ia en macos]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip es un editor de vídeo con IA que se conecta a servidores MCP y tiene app para macOS, útil para convertir las ejecuciones grabadas del agente en clips de evidencia cuando falla una prueba.
rankizzBlurb: Rankizz sigue palabras clave y citas en buscadores con IA de guías como esta, con app web, API REST y servidor MCP.
---

En esta guía montas un entorno de pruebas en macOS repetible para agentes de IA: eliges hipervisor, preparas una imagen base con un servidor MCP de macOS, clonas una VM limpia en cada ejecución y guardas la evidencia. Es la versión pensada para CI de la [guía práctica con UTM](/blogs/utm-mcp-server-macos-test-automation), que cubre una sola VM y una sola persona.

Todavía no he probado esta configuración. Los comandos y los datos de producto salen de la documentación oficial, revisada el 2026-11-17. Cuando una fuente no decía nada o se contradecía, lo indico.

![Diagrama: la VM maestra tiene macOS, un usuario desechable, Remote Login, macos-mcp y los permisos de Accessibility y Screen Recording concedidos una vez. Cada ejecución la copia con tart clone, la arranca con tart run, saca la IP con tart ip, abre un túnel SSH al puerto 8000, corre la prueba del agente con el servidor macos-vm y borra el clon con tart stop y tart delete. La VM maestra no se toca.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## Respuesta rápida

1. Elige un hipervisor que soporte invitados macOS en Apple Silicon. Tart es el más cómodo de automatizar; UTM es la opción gráfica más sencilla.
2. Crea una VM base: macOS, un usuario desechable, SSH activado y un servidor MCP de macOS instalado.
3. Concede Accesibilidad y Grabación de pantalla una sola vez en la interfaz del invitado y guarda esa VM como imagen base.
4. En cada ejecución, clona la imagen base, arráncala, saca su IP y conecta tu agente por un túnel SSH.
5. Lanza un prompt de prueba acotado, guarda capturas como evidencia y borra el clon.

## Conoce las restricciones de cualquier invitado macOS

Estos límites valen para cualquier hipervisor, porque los pone Apple, no la herramienta.

- **Host con Apple Silicon.** La documentación de UTM dice que los invitados macOS necesitan un host con Apple Silicon. Tart también lo pide (macOS 13 o posterior).
- **Dos VM de macOS a la vez por Mac.** Un ingeniero de DTS de Apple cuenta en los foros de desarrolladores que el framework de virtualización tiene un tope de dos y que un tercer invitado no arranca. Eso limita a dos las ejecuciones de agentes en paralelo por máquina. Si escalas, comprueba la licencia vigente.
- **Finalidad de la licencia.** La licencia de macOS permite copias virtuales para desarrollo de software, pruebas durante el desarrollo, macOS Server y uso personal. No he leído el texto actual y varias fuentes señalan que el uso comercial es una zona gris. Lee la licencia de Apple para tu versión de macOS.
- **Los permisos son manuales.** Mira la sección sobre imágenes base más abajo.

## Elige un hipervisor

Para invitados macOS, en la práctica eliges entre cuatro herramientas, más una que conviene evitar. Esto es lo que pude confirmar.

| Herramienta | Invitado macOS en Apple Silicon | Superficie de automatización | Coste y licencia |
|---|---|---|---|
| UTM | Sí, con la virtualización de Apple (host con Apple Silicon, macOS 12+) | Pensado para la interfaz gráfica. Las instantáneas y el modo desechable para invitados macOS requieren macOS 27+ | No lo verifiqué, mira la web de UTM |
| Tart (cirruslabs/tart) | Sí. Imágenes OCI desde registros | `tart clone`, `tart run`, `tart ip`; se instala con `brew install openai/tools/tart` | La licencia ha cambiado. Los términos Fair Source anteriores tenían un límite de 100 núcleos; se habla de una licencia nueva, pero no pude confirmarla. Lee el LICENSE del repositorio |
| Parallels Desktop | Sí | La línea de comandos `prlctl` requiere la edición Pro o Business | Suscripción de pago |
| VMware Fusion | Floja. El KB de Broadcom dice que VMware no se compromete a soportar las nuevas versiones de macOS como invitado | No recomendado para invitados macOS | Se menciona que es gratis para uso personal, sin verificar |
| Lume (trycua/cua) | Sí, basado en Virtualization.Framework de Apple | CLI para crear, ejecutar y entrar por SSH a VM de macOS | MIT para Lume según el README del repositorio |

Elige según tu forma de trabajar:

- **Local, de vez en cuando y con interfaz gráfica:** UTM.
- **Repetible, con scripts, tipo CI:** Tart o Lume.
- **Ya pagas Parallels y quieres `prlctl`:** Parallels Pro.
- **Fusion:** solo si necesitas otro tipo de invitado. No cuentes con invitados macOS ahí.

## Diseña la arquitectura

El agente se queda en el host. El servidor MCP de macOS corre en el invitado. Se hablan por un túnel SSH.

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

Mantén el servidor ligado a `localhost` dentro del invitado. El túnel es la única vía de entrada. Es el mismo patrón que en la versión para Windows, [servidor MCP de máquina virtual para Windows](/blogs/virtual-machine-mcp-server-windows-test-automation), solo que allí el servidor era accesible desde la dirección de la VM, y por eso conviene blindarlo.

## Crea la imagen base

La imagen base es una VM de macOS con todo instalado y los permisos ya concedidos, para que cada ejecución parta de un estado conocido.

Con Tart, los pasos documentados son:

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

La imagen de ejemplo del README pesa unos 25 GB. La documentación de Tart dice que todas sus imágenes usan el usuario `admin` con la contraseña `admin` para entrar por la interfaz y por SSH. Cámbiala en cualquier imagen que conserves, porque esas credenciales son públicas.

Dentro del invitado, activa Acceso remoto (Ajustes del Sistema > General > Compartir) e instala el servidor:

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

`tart ip` devuelve la dirección del invitado cuando está en marcha y acepta SSH, y `ssh admin@$(tart ip tahoe-base)` es el patrón de la guía de inicio rápido de Tart.

### Qué puedes y qué no puedes conceder de antemano

Accesibilidad y Grabación de pantalla hay que aprobarlas una vez en la interfaz del invitado. Hazlo en la ventana de la VM o por Compartir pantalla: abre Ajustes del Sistema > Privacidad y seguridad y activa ambos para la app que lanza el servidor MCP.

Esto es lo que pude comprobar:

- macOS guarda estos permisos en TCC y los asocia a la firma y la identidad de una app.
- Los perfiles de privacidad MDM (PPPC) pueden preaprobar algunos servicios, como Accesibilidad. Según las fuentes que encontré, Grabación de pantalla solo admite "aprobación del usuario estándar", así que no se puede conceder en silencio.
- No encontré ningún comando soportado para conceder ninguno de los dos permisos. `tccutil` solo restablece.
- Editar la base de datos de TCC con un script se menciona para cámara y micrófono, no para Grabación de pantalla, y no construiría nada encima de eso.

Así que lo sensato es conceder los permisos a mano una vez y guardar la VM. Cada clon hereda los permisos. Si cambias la app que lanza el servidor (otra terminal o un binario firmado de nuevo), puede que el permiso deje de valer y necesites otra imagen base.

Un detalle si trabajas sin pantalla, de las preguntas frecuentes de Tart: desde macOS 15, una VM no arranca sin un llavero de inicio de sesión desbloqueado. Tienen dos soluciones: iniciar sesión una vez por la interfaz (con Compartir pantalla) o crear y desbloquear el llavero desde la terminal con comandos de `security`.

## Un clon por prueba

Clonar, arrancar, abrir el túnel, probar, borrar. Este es el ciclo que conviene automatizar.

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

Después arranca el servidor en el invitado y regístralo en tu agente:

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

La documentación de Tart no describe ninguna opción para ejecutar sin pantalla en las páginas que consulté, así que mira `tart run --help` para ver las opciones gráficas antes de usar esto en un servidor sin monitor. El `sleep` fijo es un marcador de posición; mejor consulta `tart ip` en bucle.

Cuando termina la ejecución:

```bash
tart stop run-001
tart delete run-001
```

Deberías ver que el clon ha desaparecido y que la imagen base sigue intacta. La documentación de Tart no cubría `stop` ni `delete` en las páginas que leí, así que confírmalo con `tart --help`.

## Diseña pruebas que un agente pueda ejecutar

Una buena prueba para un agente es corta, acotada y con una condición de éxito sin ambigüedad. Las pruebas largas y abiertas son donde nace la inestabilidad.

- Un objetivo por prueba: "crea un proyecto y comprueba que aparece el banner de éxito", no "explora la app".
- Nombra el servidor en el prompt para que el agente no toque el host.
- Describe la señal de éxito con las palabras que muestra la interfaz ("un banner que dice Project saved").
- Pide una captura en cada comprobación, no solo al final.
- Dile al agente que se detenga ante diálogos de contraseña o autenticación. Estos servidores MCP no pueden manejarlos.

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## Guarda la evidencia

Trata las capturas y el registro de pasos del agente como los artefactos de tu prueba, y guárdalos fuera de la VM antes de borrarla. Copia los archivos con `scp` o escríbelos en una carpeta del host que controle el agente.

Si quieres vídeo, graba la ventana de la VM en el host. [Subclip](subclip:inline-test-recording) es un editor de vídeo con IA que se conecta a servidores MCP y tiene app para macOS, así que puedes recortar una ejecución grabada hasta el paso que falla.

## Reduce la inestabilidad

La mayoría de las pruebas de agente inestables fallan por tiempos y por estado, no por el modelo.

- Empieza siempre desde un clon nuevo, nunca uno reutilizado.
- Espera a que aparezca el texto, no tiempos fijos. Pide al agente que confirme que existe un elemento antes de actuar.
- Fija la versión de macOS y la build de la app en la imagen base.
- Fija la resolución de pantalla, porque los clics por coordenadas dependen de ella.
- Desactiva el salvapantallas y la suspensión en el invitado.
- Repite un fallo una vez en un clon nuevo antes de llamarlo regresión.

## Solución de problemas

| Error o síntoma | Causa | Solución |
|---|---|---|
| Una tercera VM de macOS no arranca | Tope de dos VM del framework de virtualización | Ejecuta como máximo dos clones a la vez |
| `tart ip` no devuelve nada | La VM no ha arrancado o Acceso remoto está desactivado | Espera a que arranque y activa Acceso remoto en el invitado |
| `Permission denied` por SSH | Usuario o contraseña incorrectos | Las imágenes de Tart usan `admin` / `admin`; usa claves en tus propias imágenes |
| La VM no arranca sin pantalla en macOS 15+ | No hay un llavero de inicio de sesión desbloqueado | Inicia sesión una vez por la interfaz o desbloquea el llavero con `security` (FAQ de Tart) |
| Captura en blanco o clics ignorados en un clon | Los permisos no estaban concedidos antes de guardar la imagen | Concédelos en la interfaz del invitado y vuelve a guardar la imagen base |
| Los permisos desaparecen al actualizar el servidor | Cambió la app que lo lanza o su firma | Vuelve a conceder los permisos y reconstruye la imagen |
| `permission_denied` desde un servidor | Falta un permiso del sistema operativo | Restaura el permiso y reinicia el servidor |
| El invitado Fusion no soporta el nuevo macOS | Broadcom no se compromete con nuevos invitados macOS | Usa UTM, Tart, Parallels o Lume |

## Seguridad

El clon es desechable, pero la imagen base y el host no, así que protégelos.

- No pongas nunca tu Apple ID, cuentas reales ni secretos en la imagen base.
- Cambia la contraseña `admin` por defecto en cualquier imagen que conserves.
- Liga el servidor MCP a `localhost` en el invitado y usa un túnel SSH. No expongas nunca el puerto.
- No compartas carpetas del host ni el portapapeles salvo que una prueba lo necesite.
- Limita Acceso remoto a un solo usuario con autenticación por clave.
- Borra los clones después de cada ejecución para que no quede ningún dato de prueba.
- Mantén corta la lista de servidores del agente, para que un prompt no llegue hasta tu host.

## Preguntas frecuentes

### ¿Qué hipervisor debo usar para automatizar pruebas en macOS?
Tart o Lume para ejecuciones repetibles con scripts, UTM si prefieres trabajar con interfaz gráfica y Parallels si ya tienes la edición Pro para usar `prlctl`. VMware Fusion es una mala opción para invitados macOS.

### ¿Puedo conceder Accesibilidad y Grabación de pantalla de antemano en una imagen base?
Puedes concederlas una vez a mano en la interfaz del invitado y guardar la imagen, y así los clones las heredan. No encontré ningún comando soportado para concederlas, y los perfiles MDM no pueden conceder Grabación de pantalla en silencio.

### ¿Cuántas VM de macOS pueden correr en paralelo en un Mac?
Dos. El framework de virtualización rechaza una tercera, según un ingeniero de DTS de Apple en los foros de desarrolladores.

### ¿Necesito una imagen base distinta por cada versión de macOS?
Sí. Crea una por cada versión de macOS y cada build de la app que pruebes, y vuelve a conceder los permisos en cada una.

### ¿Sirve la misma configuración para probar apps de Windows y Linux?
La estructura es la misma, con un servidor MCP distinto por invitado. Mira las versiones para [Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) y [Linux](/blogs/virtual-machine-mcp-server-linux-test-automation).

## Próximos pasos

Empieza con una VM en [UTM](/blogs/utm-mcp-server-macos-test-automation) y luego conviértela en imagen base. Para el servidor en sí, mira [cómo configurar un servidor MCP de macOS](/blogs/macos-mcp-server-computer-use). Cuando publiques tu propia guía, [Rankizz](rankizz:inline-guide-tracking) puede seguir si posiciona y si los buscadores con IA la citan.
