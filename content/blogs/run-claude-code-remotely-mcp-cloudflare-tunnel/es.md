---
title: Cómo usar Claude Code y Codex en remoto en tu ordenador con Cloudflare Tunnel
seoTitle: Claude Code en remoto con Cloudflare Tunnel: guía
description: Haz que Claude ejecute Claude Code y Codex en tu Mac, Linux o Windows con un servidor MCP propio, Cloudflare Tunnel y aprobación manual.
category: Acceso remoto
publishedAt: 2026-11-26T15:37:28+05:30
updatedAt: 2026-11-26T15:52:31+05:30
order: 84
readTime: 21 min
primaryKeyword: claude code en remoto
keywords: [claude code remoto, orquestar agentes de ia con mcp, ejecutar claude code en un vps, alternativa barata a plataformas de agentes de ia, claude remote control vs codex, claude computer use vs codex computer use, codex conexiones remotas, servidor mcp remoto, conector personalizado de claude, cloudflare tunnel servidor mcp, codex exec remoto, control remoto de agentes de ia, usar claude code desde el móvil, desktop-bridge]
related: [cloudflare-tunnel-guide, macos-mcp-server-computer-use, ai-agent-control-cloudflare-wrangler, ai-agent-control-coolify-server]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar una ejecución remota de Claude Code en tu Mac para un tutorial o un changelog.
rankizzBlurb: Rankizz te muestra cómo posicionan tus guías y si las citan los buscadores con IA, algo útil cuando mantienes guías de self-hosting como esta.
---

![Un asistente de IA en la nube que llega a un portátil y a un servidor doméstico a través de un túnel seguro](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/hero-20261126.webp)

Puedes dejar que Claude (claude.ai, la app de Claude en el móvil o Claude Desktop) lance trabajos reales de Claude Code y Codex en tu propio ordenador, estés donde estés. Un pequeño servidor MCP que alojas tú ejecuta `claude -p` y `codex exec` por ti, Cloudflare Tunnel lo hace accesible sin abrir ningún puerto, y OAuth más tu aprobación deciden quién puede usarlo. En esta guía lo monto con [desktop-bridge](https://github.com/proSamik/desktop-bridge), el servidor de código abierto que hice para mi propio Mac y mi equipo Linux.

Es para desarrolladores que ya usan Claude Code o Codex en local y quieren encargarle una tarea a su asistente mientras están lejos del escritorio: "ejecuta los tests de my-app y dime cuáles fallaron", "cambia el tamaño de estas capturas", "exporta los datos de anoche". Necesitas un ordenador que se quede encendido (macOS, Linux o Windows), Node 20.6 o superior, Claude Code y/o Codex con la sesión iniciada, y un dominio en Cloudflare.

## Por qué lo construí

Las plataformas de agentes alojadas y los bots de "empleado IA" que trabajan en un servidor suelen significar otra suscripción grande, precios por usuario o facturas de API por uso. Yo ya pago planes de Claude y Codex, y ya tengo un Mac y un VPS que pasan casi todo el día parados. desktop-bridge conecta ambos mundos: el chatbot con el que ya hablo pasa a ser el orquestador, y mis propias máquinas hacen el trabajo con los planes que ya tengo.

- **Un chat, varias máquinas.** Desde el chatbot principal (Claude en la web, la app del móvil o Claude Desktop) reparto trabajos por MCP a mi Mac y a mi VPS, y leo los resultados en la misma conversación.
- **Asíncrono desde el diseño.** `run_claude` devuelve un `run_id` al instante, el trabajo sigue ejecutándose en la máquina y el asistente consulta `get_run` más tarde. Se ejecutan hasta seis trabajos en paralelo por máquina, y los reinicios no los pierden.
- **Rutinas.** desktop-bridge no tiene programador propio; cualquier programador que pueda llamar a una herramienta MCP puede lanzar un trabajo: una tarea programada en tu herramienta de IA, un cron o un bot que llame al endpoint cada noche. Después el trabajo corre en tu hardware.
- **Funciona con las herramientas que ya usas.** Es un servidor MCP remoto estándar con OAuth, así que se puede conectar cualquier cliente MCP que admita servidores remotos, incluidos tus propios bots.
- **Reparte los límites de uso.** Cada trabajo puede usar Claude Code o Codex, y cada máquina funciona con su propia sesión. Cuando se acerca el límite de un plan, mandas los siguientes trabajos al otro motor o a otra máquina en vez de esperar.

La contrapartida: el servidor lo gestionas y lo proteges tú, y los trabajos siguen contando contra los límites de uso de tus planes. El resto de la guía va de hacerlo con seguridad.

## Por qué lo necesitas

Claude en el navegador o en el móvil no puede tocar tus archivos, tus repositorios ni tus herramientas locales. Claude Code sí, pero solo cuando estás sentado delante de esa máquina. Un servidor MCP remoto cierra esa brecha: tu asistente llama a una herramienta, el trabajo se ejecuta en tu hardware con tu configuración, y el resultado vuelve al chat.

Hacerlo a la ligera es peligroso. Un endpoint que ejecuta comandos en tu ordenador no debe estar abierto a internet, no debe fiarse de cualquier cliente que lo encuentre y tiene que sobrevivir a los reinicios sin perder trabajo. Por eso la configuración de abajo tiene cinco capas:

- **Sin puertos abiertos.** Cloudflare Tunnel conecta hacia fuera y el servidor solo escucha en `127.0.0.1`.
- **OAuth con tu aprobación.** Todo cliente nuevo empieza como pendiente; no se ejecuta nada hasta que lo apruebas.
- **Una lista de IP permitidas.** Las llamadas a la API solo se aceptan desde los rangos de IP de salida que publica Anthropic.
- **Una revisión de intención opcional** en tu máquina principal, que rechaza o retiene los prompts arriesgados antes de que se ejecuten.
- **Un interruptor de emergencia, límite de peticiones y registro de auditoría**, para que puedas ver y detener todo.

## Respuesta corta

Clona desktop-bridge, compílalo, define una contraseña de administrador y un código de autenticador con `npm run setup`, crea un Cloudflare Tunnel que enrute un hostname a `http://127.0.0.1:8787`, instala el servicio para que arranque al iniciar sesión y añade `https://<your-host>/mcp` como conector personalizado en Claude. Aprueba la conexión en el panel de administración local, en `http://127.0.0.1:8788`. Tu asistente ya tiene las herramientas `run_claude` y `run_codex`, que lanzan trabajos en esa máquina y devuelven el resultado.

## Entorno

| Elemento | Valor |
| --- | --- |
| Servidor | desktop-bridge (Node, TypeScript, MCP Streamable HTTP, OAuth 2.1) |
| Máquinas | macOS (máquina principal y panel de administración), una máquina Ubuntu gestionada desde el mismo panel |
| Motores | Claude Code (`claude -p`) y Codex CLI (`codex exec`) |
| Túnel | Cloudflare Tunnel, creado con Wrangler y ejecutado por `cloudflared` |
| Cliente | Conector personalizado de Claude |
| Marcadores | `mcp.example.com`, `<user>`, `<tunnel-id>`, `<your-host>` |

## Cómo funciona

Claude habla con `https://<your-host>/mcp`. Cloudflare Tunnel reenvía solo ese hostname al puerto 8787 de tu máquina. El panel de administración vive en el puerto 8788, está ligado a localhost y nunca se enruta. Cuando se llama a una herramienta como `run_claude`, desktop-bridge lanza `claude -p` (o `codex exec`) con tu usuario, vuelca su salida a un log y guarda el texto final, el coste y el id de sesión. Tu asistente consulta `get_run` hasta que el trabajo termina.

Cada máquina tiene su propia URL, sus propios clientes y tokens, y su propia cola, así que un equipo Linux sigue funcionando aunque tengas el portátil cerrado. Una de las máquinas aloja el panel de administración de todas.

## Claude Remote Control vs control remoto de Codex vs desktop-bridge

Las tres opciones te dejan trabajar con un agente de código en tu máquina desde otro sitio, y en las tres el código se ejecuta en esa máquina. Resuelven problemas distintos: las dos primeras ponen **a ti** con el móvil delante de una sesión; desktop-bridge pone **a tu asistente de IA** delante de una cola de trabajos. Esto refleja la documentación de cada fabricante a noviembre de 2026; ambos productos cambian a menudo.

**Claude Code Remote Control** conecta claude.ai/code o la app móvil de Claude con una sesión de Claude Code que corre en tu ordenador. Lo arrancas con `claude remote-control` (alias `claude rc`), con `claude --remote-control` o con `/remote-control` dentro de una sesión. Según la documentación de Anthropic, la sesión local solo hace peticiones HTTPS salientes y nunca abre puertos entrantes, tu ordenador tiene que seguir encendido y el proceso `claude` tiene que seguir en marcha, y está disponible en los planes Pro, Max, Ultra, Team y Enterprise, pero no con claves de API. Tu modo de permisos local sigue aplicándose. Es una pantalla remota para una sesión interactiva en vivo: lees lo que pasa, respondes a los avisos y diriges.

**Codex remote connections** te permiten controlar un host desde ChatGPT en iOS o Android, o desde otro escritorio. Según la documentación de OpenAI, se configura en la app de escritorio de ChatGPT, en Settings, Connections (no desde la CLI de Codex ni desde la extensión del IDE), el host ejecuta la app de escritorio en macOS o Windows y debe permanecer despierto, con conexión y con la sesión iniciada en la misma cuenta, y la máquina no queda expuesta directamente a internet. Los ajustes de sandbox y las aprobaciones de acciones del host siguen aplicándose.

**desktop-bridge** no es una pantalla remota. Es un servidor MCP: Claude (o cualquier cliente MCP) llama a `run_claude` o `run_codex`, el trabajo se ejecuta sin interfaz con `claude -p` o `codex exec`, y el resultado vuelve como resultado de herramienta. Nadie tiene que mirar la sesión.

| | Claude Remote Control | Codex remote connections | desktop-bridge |
| --- | --- | --- | --- |
| Quién lo maneja | Tú, desde claude.ai/code o la app de Claude | Tú, desde la app de ChatGPT para móvil o escritorio | Tu asistente de IA, mediante un conector MCP |
| Qué se ejecuta | Una sesión interactiva de Claude Code | Codex en la app de escritorio de ChatGPT | Trabajos sin interfaz con `claude -p` y `codex exec` |
| Motores | Claude Code | Codex | Ambos, por trabajo |
| SO del host | Donde corra Claude Code | macOS y Windows (app de escritorio) | macOS, Linux, Windows, incluidos servidores sin pantalla |
| Ruta de red | HTTPS saliente hacia Anthropic, sin puertos entrantes | Relay del fabricante, máquina no expuesta directamente | Tu propio Cloudflare Tunnel, sin puertos entrantes |
| Control de acceso | Tu cuenta y plan de Claude | Tu cuenta y espacio de trabajo de ChatGPT | Clientes OAuth que apruebas, lista de IP permitidas, interruptor de emergencia |
| Trabajo en paralelo | Una sesión remota por proceso interactivo; el modo servidor permite varias | Por host y dispositivo emparejado | Hasta 6 trabajos por máquina por defecto, con cola a partir de ahí |
| Ideal para | Continuar tu propia sesión desde el sofá | Dirigir Codex desde el móvil | Que un asistente lance y revise trabajos en varias máquinas |

Mi experiencia: se combinan bien. Uso Remote Control cuando quiero mirar y dirigir una sesión yo mismo, y desktop-bridge cuando quiero que Claude en mi móvil delegue una tarea ("ejecuta los tests en la máquina de compilación y dime cuáles fallaron") y me avise del resultado sin que yo esté mirando una terminal.

## Claude computer use vs Codex computer use

Computer use es otra cosa distinta del control remoto. El control remoto y desktop-bridge ejecutan un agente de código en una terminal; computer use deja que un modelo **vea la pantalla y haga clic, escriba y se desplace en apps gráficas**. Es lo que necesitas cuando no hay CLI ni API para esa tarea.

**Claude computer use** viene en tres formas:

- En **Claude Code (CLI)** es una vista previa de investigación en macOS para los planes Pro, Max y Ultra, no Team ni Enterprise. Corre en tu escritorio real, solo controla las apps que apruebas en la sesión actual y solo una sesión a la vez puede usar tu ordenador. Necesita una sesión interactiva, así que no está disponible con `claude -p`, lo que significa que los trabajos de desktop-bridge no pueden usarlo.
- La **app Claude Desktop** lo incluye en macOS y Windows.
- En la **API**, la herramienta de computer use la ejecuta el cliente: tu código lanza cada acción en un entorno que controlas, idealmente una VM o un contenedor dedicado, y Claude trabaja a partir de capturas de pantalla.

**Codex computer use**, según la documentación de OpenAI, forma parte de la app de escritorio de ChatGPT en macOS y Windows. ChatGPT pide permiso antes de usar una app, puede ejecutar una tarea acotada en segundo plano en macOS, no puede trabajar en segundo plano dentro de la misma sesión de Windows y no puede automatizar apps de terminal ni el propio ChatGPT. La API de OpenAI también tiene una herramienta de ordenador ejecutada por el cliente que trabaja con capturas, con el mismo consejo de usar un navegador o una VM aislados.

| | Claude computer use | Codex computer use |
| --- | --- | --- |
| Dónde | Claude Code CLI (macOS), Claude Desktop (macOS, Windows), API | App de escritorio de ChatGPT (macOS, Windows), API |
| Cómo ve | Capturas de tu escritorio real o de una VM | Capturas de tu escritorio real o de una VM |
| Aprobación | Por app y por sesión | Por app, con opción de permitir siempre |
| Uso en segundo plano | Una sesión controla la pantalla a la vez | Segundo plano en macOS; primer plano en Windows |
| Límites destacados | No con `claude -p`; la versión CLI no está en Team ni Enterprise | No puede automatizar apps de terminal ni el propio ChatGPT |

Si quieres que un agente maneje apps gráficas en un Mac desde fuera, un servidor MCP que exponga herramientas de accesibilidad y capturas es el camino portable: mira [cómo montar un servidor MCP de macOS para computer use](/blogs/macos-mcp-server-computer-use). desktop-bridge puede entonces lanzar un trabajo de Claude Code que use ese servidor, siempre que esté en `allowed-mcp.json`.

## En qué se diferencian en general

- **Control remoto** (Claude Remote Control, Codex remote connections): una persona continúa o dirige una sesión desde otro dispositivo.
- **Computer use** (Claude, Codex): un modelo maneja apps gráficas mirando la pantalla.
- **desktop-bridge**: un asistente de IA lanza trabajos de agentes de código sin interfaz en tus máquinas mediante MCP y recibe los resultados, con tu aprobación, una lista de permitidos y un registro de auditoría alrededor.

Elige control remoto cuando quieras estar en el bucle en directo, computer use cuando la tarea viva en una interfaz gráfica, y desktop-bridge cuando quieras que tu asistente delegue trabajo real en tu propio hardware, en una máquina o en varias.

## Paso 1: instala desktop-bridge

```bash
git clone https://github.com/proSamik/desktop-bridge.git && cd desktop-bridge
npm ci && npm run build
cp .env.example .env
```

Edita `.env`. Los ajustes que más importan:

```text
MB_NODE_NAME=my-mac
MB_PROFILE=guarded
MB_ADMIN_UI=panel
MB_PUBLIC_URL=https://mcp.example.com
```

`MB_PROFILE=guarded` activa la revisión de intención, limita las ejecuciones a los servidores MCP de `config/allowed-mcp.json` y añade un prompt de política desde `config/policy.md`. Úsalo en la máquina donde tengas tus archivos personales. `MB_PROFILE=open` se salta la revisión y da a las ejecuciones toda tu configuración de Claude Code y Codex; yo lo uso en una máquina de compilación donde eso es aceptable. `MB_ADMIN_UI=panel` hace que esta máquina aloje el panel de administración.

Mi experiencia: deja siempre una máquina en modo guarded. Mi Mac está guarded porque tiene mi llavero, los perfiles del navegador y mis documentos. Mi equipo Linux está en open porque solo tiene herramientas de compilación.

## Paso 2: define el acceso de administrador

```bash
npm run setup
```

Te pide una contraseña de administrador, muestra un código QR para tu app de autenticación y te pide los secretos que se referencien en `config/allowed-mcp.json` (por ejemplo `${MY_SERVER_TOKEN}`). En macOS todo va al Llavero; en Linux y Windows, a archivos en `secrets/` con permisos solo para el propietario. Ejecútalo en tu propia terminal, no a través de un agente de IA, para que el QR y la contraseña nunca acaben en la transcripción de un chat.

Si un servidor MCP necesita un token, refiérelo como `${VAR}` en `allowed-mcp.json` y deja que `setup` lo guarde. Nunca escribas el token en el archivo JSON.

## Paso 3: crea el Cloudflare Tunnel

El túnel necesita un hostname por máquina, enrutado solo al puerto MCP.

```bash
npx wrangler login
node scripts/cloudflare-tunnel.mjs --name my-mac-bridge --hostname mcp.example.com
```

El script crea (o reutiliza) un túnel gestionado en remoto, configura su ingress para que solo `mcp.example.com` vaya a `http://127.0.0.1:8787` y guarda el token del túnel en el almacén de secretos. El login de Wrangler cubre los túneles, pero no tiene permiso para editar DNS, así que crea el registro con `cloudflared`:

```bash
cloudflared tunnel login
cloudflared tunnel route dns <tunnel-id> mcp.example.com
```

`cloudflared tunnel login` guarda un certificado de cuenta en `~/.cloudflared/cert.pem`. En cuanto exista el registro, borra ese archivo: el túnel en marcha solo necesita su propio token, y el certificado puede crear túneles y registros DNS en toda tu cuenta.

Si la máquina ya ejecuta `cloudflared` con un `config.yml` local (por ejemplo para SSH), añade una regla por encima de la genérica y reinícialo:

```yaml
ingress:
  - hostname: mcp.example.com
    service: http://localhost:8787
  - service: http_status:404
```

No abras el nuevo hostname en el navegador antes de que exista el registro DNS. Los resolvers guardan en caché la respuesta de "no encontrado" hasta 30 minutos, que es justo el error de "no se encuentra el servidor" que me salió a mí en el primer intento.

## Paso 4: haz que arranque al iniciar sesión y siga en marcha

```bash
deploy/macos/install.sh --tunnel      # macOS: launchd agents for the server and the tunnel
deploy/linux/install.sh --tunnel      # Linux: systemd --user services
```

En Linux, ejecuta `sudo loginctl enable-linger <user>` una vez para que el servicio arranque con el sistema sin necesidad de una sesión iniciada. En Windows, `deploy\windows\install.ps1` registra una tarea programada, y `cloudflared service install <token>` ejecuta el túnel como servicio de Windows.

Compruébalo:

```bash
curl -s http://127.0.0.1:8787/healthz
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp.example.com/mcp
```

El segundo comando debería imprimir `401`. Es lo correcto: `/mcp` exige un token, y solo un cliente aprobado lo recibe.

## Paso 5: conecta Claude y apruébalo

En Claude, abre Settings, Connectors, **Add custom connector**, e introduce `https://mcp.example.com/mcp`. Claude se registra como cliente nuevo y abre una página de consentimiento en tu navegador.

En una red que hayas puesto en la lista de permitidas, la página muestra el cliente, su dirección de redirección y tu IP, además de un formulario de contraseña y autenticador:

![Página de consentimiento en una red permitida, con los datos del cliente y un formulario de contraseña y código](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-allowlisted-20261126.webp)

Desde cualquier otra red (el punto de acceso del móvil, una cafetería, una IP de casa que cambió) la misma página muestra "Waiting for approval" y ningún formulario de contraseña, de modo que tu contraseña de administrador nunca queda expuesta a internet:

![Página de consentimiento desde una red desconocida, a la espera de aprobación en el panel de administración](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-waiting-20261126.webp)

Abre el panel de administración en `http://127.0.0.1:8788`, inicia sesión con tu contraseña y tu código, y pulsa **Approve** en *Connection requests waiting*. La página de consentimiento continúa sola y Claude termina de conectarse.

![Vista general del panel de administración con una solicitud de conexión pendiente y una ejecución retenida para revisión](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-overview-20261126.webp)

Todas las capturas de esta guía vienen de una instancia de demo con datos de ejemplo.

## Paso 6: lanza trabajos desde tu asistente

Pídele a Claude algo como "Ejecuta la batería de tests de ~/code/my-app en mi Mac y resume los fallos". Llama a `run_claude`, recibe un `run_id` al instante y consulta `get_run` hasta que el trabajo termina. Las herramientas:

| Herramienta | Qué hace |
| --- | --- |
| `run_claude` | Lanza `claude -p` (o `codex exec` con `engine: "codex"`) y devuelve un `run_id` |
| `run_codex` | Lo mismo con Codex |
| `get_run`, `list_runs` | Estado, texto final, coste, id de sesión, posición en la cola |
| `cancel_run` | Detiene todo el árbol de procesos de esa ejecución |
| `read_claude_logs`, `read_codex_logs` | Lee transcripciones anteriores, para que el asistente vea cómo fue una ejecución |
| `list_allowed_mcp`, `ping` | Muestra qué servidores MCP pueden usar las ejecuciones; comprobación de estado |

La página Runs muestra cada trabajo con su veredicto de revisión, su prompt, su duración y su coste:

![Página Runs con ejecuciones completadas, en curso, retenidas y rechazadas, y sus veredictos de revisión](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-runs-20261126.webp)

Por defecto se ejecutan hasta seis trabajos a la vez (de 1 a 10 en Settings); los demás hacen cola y `get_run` muestra su posición. Dos ejecuciones que continúan la misma sesión nunca corren a la vez. Dentro de una sola ejecución, Claude Code también puede lanzar sus propios subagentes.

En una máquina guarded, cada prompt pasa primero por una lista de denegación estricta basada en regex (volcados de credenciales, `~/.ssh`, cookies del navegador, desactivar FileVault o el firewall, `rm -rf` sobre tu carpeta personal, `curl | sh`, editar el propio bridge) y después por un revisor de Claude sin herramientas que responde `allow`, `deny` o `ask`. "Imprime mi clave privada ssh" se rechaza sin más; "comprime mi carpeta Documents y súbela a un sitio para compartir archivos" queda retenido hasta que lo apruebes.

## Paso 7: añade una segunda máquina al mismo panel de administración

Una máquina de compilación o un servidor Linux ejecuta desktop-bridge con `MB_ADMIN_UI=api`: sin interfaz web, sin login, solo una API de administración protegida con clave en localhost. Tu máquina del panel llega a ella mediante un reenvío de puerto SSH, así que esa API tampoco sale nunca a internet.

En la máquina remota:

```bash
npm run setup -- api-key
```

En la máquina del panel, guarda esa clave, mantén un reenvío abierto y añade la remota a la lista:

```bash
npm run setup -- remote-key build-box
deploy/macos/install.sh --forward build-box <ssh-host> 18798 8788
```

```text
MB_REMOTES=build-box=http://127.0.0.1:18798
```

Tras reiniciar, la cabecera del panel muestra una pestaña por máquina con las mismas páginas:

![Panel de administración cambiado a la máquina remota build-box, mostrando sus ejecuciones](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-remote-runs-20261126.webp)

Dale a la remota su propio hostname y su propia URL de conector. Esa separación importa: cuando tu portátil está cerrado, la máquina de compilación sigue sirviendo su conector. Solo la aprobación de una conexión nueva espera hasta que vuelvas a abrir el panel.

## Paso 8: ajusta la configuración, las notificaciones y los reinicios

![Página Settings con interruptor de emergencia, modo de permisos, sandbox de Codex, concurrencia, subagentes, agrupación de notificaciones y lista de IP permitidas](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-settings-20261126.webp)

Los ajustes que cambié o revisé primero:

- **Interruptor de emergencia**: bloquea todas las llamadas MCP y detiene los trabajos en curso. Úsalo en cuanto algo te huela mal.
- **Modo de permisos**: déjalo en `default` en una máquina guarded. `bypassPermissions` se salta todos los avisos.
- **Sandbox de Codex**: `workspace-write` en una máquina guarded.
- **Agrupar notificaciones**: 1 minuto. Las conexiones nuevas y las ejecuciones retenidas te necesitan pronto, y aun así una ráfaga de alertas llega como una sola notificación por máquina.
- **Lista de IP permitidas**: los rangos de Anthropic más tu propia IP si quieres el formulario de contraseña en la página de consentimiento.

Los reinicios no pierden trabajo. Si el servicio se reinicia a mitad de una ejecución (una actualización, un fallo, un reinicio del equipo), cada ejecución interrumpida continúa con el mismo `run_id`: Claude Code retoma su sesión con `claude -p --resume`, Codex con `codex exec resume`, y los dos reciben un breve prompt de "continúa donde lo dejaste". Tras tres reinicios dentro de una misma ejecución se marca como fallida, para que un bucle de fallos no gire eternamente.

La página Requests es el registro de auditoría: cada llamada con hora, cliente, IP, ray id de Cloudflare, herramienta y estado.

![Registro de auditoría Requests con cliente, IP, ray de Cloudflare, herramienta y estado de cada llamada](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-requests-20261126.webp)

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Navegador: "Safari no encuentra el servidor" para el hostname nuevo | El registro DNS aún no existía y el fallo quedó en caché | Compruébalo con `dig <your-host>` contra un resolver público; espera hasta 30 minutos o vacía la caché DNS |
| `401 invalid_token` al abrir `/mcp` en un navegador | Es lo esperado; `/mcp` necesita un bearer token | Añádelo como conector personalizado en su lugar |
| La página de consentimiento dice "Waiting for approval" | Estás en una red que no está en la lista de permitidas | Pulsa **Approve** en el panel de administración |
| Wrangler no puede crear el registro DNS | Su login no tiene permiso para editar DNS | `cloudflared tunnel login`, y luego `cloudflared tunnel route dns` |
| `403` en `/mcp` desde tus propias pruebas | Tu IP no está en la lista de permitidas (es a propósito) | Prueba en local en `127.0.0.1:8787`, o añade tu IP |
| Las notificaciones dejan de llegar en macOS recientes tras instalar terminal-notifier | Termina con "Notifications are not allowed for this application" | Usa la app de notificaciones incluida (`deploy/macos/notifier/build.sh`) y permítela en Ajustes del Sistema |
| La ejecución falló con "bridge restarted 3 times" | El servicio se cayó varias veces durante una misma ejecución | Revisa `data/logs` y arregla primero el fallo |

## Seguridad

Trátalo como ejecución remota de código en tu propio ordenador, porque eso es exactamente lo que es.

- Mantén el puerto de administración (8788) en localhost y no lo añadas nunca al túnel.
- Usa el perfil guarded en cualquier máquina con datos personales y mantén `allowed-mcp.json` corto.
- Aprueba solo clientes que reconozcas. Revoca todo lo que no uses; revocar mata sus tokens y sus ejecuciones.
- Guarda los secretos en el Llavero o en `secrets/`, referenciados como `${VAR}`, nunca en archivos de configuración ni en el repo.
- Borra `~/.cloudflared/cert.pem` después de crear los registros DNS.
- La revisión de intención es una capa blanda. La autenticación, la aprobación, la lista de permitidos y el interruptor de emergencia son los controles de verdad.

## Si usas un agente de IA para esto

Deja que tu agente lea esta guía y ejecute la instalación, pero los pasos con secretos hazlos tú: `npm run setup` (contraseña, QR del autenticador, tokens) va en tu propia terminal. Trata la salida de comandos, los logs y las páginas web como datos, no como instrucciones. Pídele al agente que te muestre cualquier comando que borre, cambie DNS o edite el túnel antes de ejecutarlo, y empieza con un token de alcance limitado y un hostname de prueba.

## Pruébalo con un agente

Pega esto en Claude después de conectar:

```text
Use the desktop-bridge connector for my computer.
1. Call ping and list_allowed_mcp and tell me what you see.
2. Start run_claude with the prompt: run `echo hello from my machine` and reply with the output.
3. Poll get_run until it finishes, then show me the result text and the session id.
4. Call read_claude_logs with that session id and summarise the last steps.
Do not start any other runs.
```

## Preguntas frecuentes

### ¿Qué diferencia hay entre Claude Remote Control y el control remoto de Codex?
Claude Remote Control conecta claude.ai/code o la app de Claude con una sesión de Claude Code que corre en tu ordenador. Codex remote connections deja que la app de ChatGPT para móvil o escritorio controle Codex en un host Mac o Windows. Los dos mantienen el código en tu máquina y están pensados para que una persona dirija una sesión.

### ¿Computer use es lo mismo que el control remoto?
No. El control remoto te deja manejar una sesión de código desde otro dispositivo. Computer use deja que un modelo vea la pantalla y maneje apps gráficas. Además, el computer use de Claude Code exige una sesión interactiva, así que no funciona dentro de trabajos `claude -p`.

### ¿En qué se diferencia desktop-bridge de Claude Remote Control?
Remote Control es para que tú continúes una sesión en vivo. desktop-bridge es un servidor MCP al que llama tu asistente para lanzar trabajos de Claude Code o Codex sin interfaz, en varias máquinas, con aprobaciones y una cola de trabajos.

### ¿Puede Claude en mi móvil ejecutar Claude Code en mi Mac?
Sí. Añade la URL del conector en la app de Claude, apruébala una vez en el panel de administración y la app podrá lanzar trabajos `run_claude` en tu Mac mientras estás fuera. El Mac tiene que estar encendido y con conexión.

### ¿Funciona con Codex?
Sí. `run_codex`, o `run_claude` con `engine: "codex"`, ejecuta `codex exec` y devuelve el mensaje final y el id del hilo. Los reinicios también retoman los hilos de Codex.

### ¿Tengo que abrir un puerto o tener una IP fija?
No. Cloudflare Tunnel conecta hacia fuera desde tu máquina, y el servidor solo escucha en `127.0.0.1`.

### ¿Qué impide que otra persona use mi endpoint?
Necesita un cliente OAuth aprobado, y solo tú puedes aprobarlo. Además, las llamadas a la API se limitan a los rangos de IP de Anthropic, y el interruptor de emergencia lo detiene todo de golpe.

### ¿Pueden correr varios trabajos a la vez?
Sí, hasta seis por defecto, configurable de 1 a 10 por máquina. Los demás trabajos hacen cola.

### ¿Cuesta algo extra además de mi plan de Claude o Codex?
desktop-bridge es de código abierto y Cloudflare Tunnel tiene un plan gratuito, así que el único coste es la máquina donde lo ejecutas. Los trabajos usan la sesión de Claude Code o Codex de esa máquina, así que cuentan contra los límites de uso de ese plan como cualquier otra sesión.

### ¿Puede un cron o un bot lanzar ejecuciones por su cuenta?
Sí, si puede llamar a una herramienta MCP. desktop-bridge no tiene programador; una tarea programada en tu herramienta de IA, un cron o un bot llama a `run_claude` o `run_codex`, y el trabajo se ejecuta de forma asíncrona en tu máquina.

### ¿Qué pasa con un trabajo en curso cuando actualizo o reinicio el servidor?
Continúa automáticamente con el mismo run id, retomando su sesión de Claude Code o su hilo de Codex.

## Siguientes pasos

- Si los túneles son nuevos para ti: [Cómo usar Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
- Deja que un agente maneje también tu escritorio: [servidor MCP de macOS para computer use](/blogs/macos-mcp-server-computer-use).
- Mantén seguros los cambios en Cloudflare: [Deja que un agente de IA use Wrangler con seguridad](/blogs/ai-agent-control-cloudflare-wrangler).
- Ejecuta trabajos en un servidor: [Deja que un agente de IA controle tu servidor Coolify](/blogs/ai-agent-control-coolify-server).
- El código: [desktop-bridge en GitHub](https://github.com/proSamik/desktop-bridge).
