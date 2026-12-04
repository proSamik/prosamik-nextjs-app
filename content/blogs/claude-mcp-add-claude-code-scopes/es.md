---
title: Cómo añadir un servidor MCP a Claude Code con claude mcp add (scopes, variables de entorno y headers)
seoTitle: Cómo añadir un servidor MCP a Claude Code (claude mcp add)
description: Añade servidores MCP stdio y HTTP a Claude Code con claude mcp add: scopes, variables con -e, tokens con --header, /mcp y la trampa de <token>.
category: Servidores MCP
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, añadir servidor mcp a claude code, scope mcp claude code, claude mcp add user scope, claude mcp add variables de entorno, claude mcp add header, mcp.json claude code, claude code no muestra el servidor mcp, claude mcp list, servidor mcp cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: El editor de vídeo con IA de Subclip para iPhone lleva un servidor MCP integrado, así que una sola línea de claude mcp add basta para que Claude Code edite un proyecto de vídeo en tu móvil mientras tú lo ves.
rankizzBlurb: Rankizz mide si tus guías de MCP y Claude Code posicionan en Google y si las citan las búsquedas con IA, con app web, API REST y servidor MCP.
---

`claude mcp add` registra un servidor MCP en Claude Code con una sola línea. Al terminar esta guía sabrás cuál de sus tres scopes elegir, cómo pasar variables de entorno a un servidor local y un token bearer a uno remoto, cómo comprobar que el servidor se ha cargado de verdad y por qué una línea copiada con `<token>` falla antes de que Claude Code llegue a ejecutarse.

Todo esto viene de añadir el mismo servidor a Claude Code varias veces mientras construía un editor de vídeo para iPhone: primero como un puente stdio en Node con dos variables de entorno, y más tarde como un servidor HTTP dentro de la propia app. Cometí los dos errores clásicos por el camino, y los cuento en la sección "Lo que falló al principio". Los comandos los comprobé con Claude Code 2.1 en macOS usando `claude mcp add --help`.

![Diagrama: claude mcp add guarda el servidor en uno de tres scopes. Local, el predeterminado sin la opción -s, va a ~/.claude.json bajo la ruta de la carpeta actual y solo se carga cuando Claude Code arranca en esa carpeta. Project, con -s project, va a .mcp.json en la raíz del repo y se comparte por git; cada persona lo aprueba una vez. User, con -s user, va a ~/.claude.json en el nivel superior y se carga en cualquier carpeta. Después abres una sesión nueva de Claude Code y lo compruebas con /mcp.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## La respuesta corta

1. Para un programa local (stdio): `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. Para un servidor remoto (HTTP): `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Sustituye cada `<...>` antes de pulsar Enter. En zsh y bash, `<` significa "leer desde un archivo".
4. Abre una sesión nueva de Claude Code y ejecuta `/mcp` para ver el servidor conectado y sus herramientas.
5. Usa `-s user` para tus herramientas personales en todas partes, `-s project` para un servidor de equipo en `.mcp.json`, y el scope local (el predeterminado) solo para un servidor que pertenece a una carpeta concreta.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Claude Code | 2.1 (CLI), macOS, zsh |
| Servidor 1 | Un puente MCP stdio en Node sin dependencias, configurado con dos variables de entorno (dirección y token) |
| Servidor 2 | Un servidor MCP dentro de una app de iPhone, Streamable HTTP en `http://<phone-ip>:48081/mcp` con un token bearer |
| Otros clientes probados con el servidor 2 | Codex CLI, Cursor CLI (`cursor-agent`), Grok CLI |
| Placeholders de esta guía | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## El comando, pieza por pieza

La forma que da `claude mcp add --help` es:

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| Parte | Qué hace |
|---|---|
| `<name>` | El nombre que Claude Code muestra en `/mcp` y que usa como prefijo de las herramientas (`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | El programa que se lanza (stdio) o la URL del servidor (HTTP o SSE) |
| `[args...]` | Argumentos del programa. Pon `--` antes para que Claude Code no los lea como flags suyos |
| `-t, --transport` | `stdio` (el predeterminado), `http` o `sse` |
| `-s, --scope` | `local` (el predeterminado), `project` o `user` |
| `-e, --env KEY=value` | Una variable de entorno para un servidor stdio. Repítela para añadir más |
| `-H, --header "Name: value"` | Un header para un servidor HTTP o SSE. Repítelo para añadir más |
| `--client-id`, `--client-secret`, `--callback-port` | Para servidores OAuth que necesitan un cliente registrado de antemano |

Dos hábitos evitan casi todos los líos. Pon el nombre primero, justo después de `add`, y pon `--` antes del comando del propio servidor. `-e` y `-H` aceptan una lista de valores, así que un nombre escrito después de ellos puede leerse como un valor más. Con `claude mcp add my-server -e A=1 -e B=2 -- node server.js`, cada pieza queda donde Claude Code la espera.

## Paso 1: añade un servidor local (stdio) con variables de entorno

Un servidor stdio es un programa que Claude Code lanza y con el que habla por stdin y stdout. La configuración va en variables de entorno, un `-e` por cada una:

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

Deberías ver una línea como `Added stdio MCP server my-server with command: node /path/to/server.js to user config`. Las últimas palabras te dicen el scope. Si pone `local config` y menciona una carpeta de proyecto, has caído en el scope local predeterminado (lo vemos en el paso 3).

Usa una ruta absoluta al script. Claude Code lanza el servidor desde la carpeta en la que corre la sesión, así que `./server.js` solo funciona en un sitio.

## Paso 2: añade un servidor remoto (HTTP) con un header

Un servidor remoto ya está corriendo en alguna parte, así que a Claude Code le das su URL en vez de un comando. La mayoría de los servidores con API keys esperan un header `Authorization`:

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

Esta es la línea que muestra mi app de iPhone en su pantalla de configuración, con la dirección y el token reales ya rellenos. Sustituyó al puente stdio del paso 1: sin Node, sin archivo en disco, una sola línea.

Pon todo el header entre comillas, porque lleva un espacio. Para servidores OAuth, déjalo fuera. Claude Code muestra el servidor como pendiente de autenticación y tú inicias sesión desde `/mcp` (o ejecutas `claude mcp login my-server`).

Si prefieres pegar JSON, `claude mcp add-json` acepta la misma estructura que usa un archivo de configuración:

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## Paso 3: elige el scope correcto

El scope decide qué archivo de configuración guarda el servidor y, por tanto, dónde se carga. Esta es la parte que más me sorprendió.

| Scope | Flag | Se guarda en | Se carga cuando | Úsalo para |
|---|---|---|---|---|
| Local | ninguno (predeterminado), o `-s local` | `~/.claude.json`, bajo la ruta de la carpeta actual | Claude Code arranca en esa carpeta exacta | Un servidor que solo tiene sentido en un proyecto, con tu token privado |
| Project | `-s project` | `.mcp.json` en la raíz del repo | Cualquiera abre el repo y lo aprueba una vez | Un servidor de equipo que todos los del repo deberían tener |
| User | `-s user` | `~/.claude.json`, nivel superior | Cada sesión de Claude Code en tu máquina | Tus herramientas: puentes al móvil, Figma, bases de datos que usas en todas partes |

Mi consejo, fruto de la experiencia y no de una regla: usa `-s user` para herramientas personales y `-s project` para las del equipo. El scope local predeterminado, solo cuando lo busques a propósito. Un servidor añadido sin `-s` "desaparece" en cuanto arrancas Claude Code en otra carpeta.

**Scope project y secretos.** `.mcp.json` entra en git, así que nunca metas un token ahí. Claude Code expande variables de entorno en `.mcp.json`, de modo que el archivo puede decir `"Authorization": "Bearer ${MY_SERVER_TOKEN}"` y cada persona define `MY_SERVER_TOKEN` en su propia shell. Además, Claude Code pide a cada persona que apruebe un servidor de proyecto antes de conectarse; hasta entonces, `claude mcp list` lo muestra como pendiente de aprobación.

## Paso 4: abre una sesión nueva y comprueba que cargó

Los servidores MCP se cargan cuando arranca una sesión de Claude Code. Un servidor añadido desde dentro de una sesión en marcha, o desde otra terminal, esa sesión no lo recoge. Abre una nueva (o haz `/exit` y vuelve a ejecutar `claude`) y escribe:

```text
/mcp
```

Deberías ver el servidor con estado conectado y su número de herramientas. Desde una terminal normal, dos comandos dan la misma respuesta:

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

Esta es la salida real de `claude mcp get` para el servidor MCP de Figma que uso (ruta acortada):

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

Aquí "Connected" solo significa que el proceso del servidor MCP arrancó. Ese servidor habla con un plugin de Figma a través de un relay, y el plugin se había quedado colgado, así que cada llamada a una herramienta seguía agotando el tiempo. Cuando un servidor sale conectado pero sus herramientas fallan, mira de qué depende el propio servidor.

## Paso 5: cambia o elimina un servidor

No hay comando para editar. Elimina el servidor y vuelve a añadirlo con los valores nuevos:

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

Si el mismo nombre existe en dos scopes, gana el más específico: local sobre project sobre user. Así puedes sobrescribir un servidor de equipo con tu propio token en una carpeta. Y también así una copia local olvidada puede tapar el servidor de scope user que acabas de arreglar, así que ejecuta `claude mcp get my-server` después de cualquier cambio.

## Lo que falló al principio

Estos son los fallos de la primera vez que añadí el servidor MCP de mi móvil, en el orden en que ocurrieron.

| Síntoma | Causa | Solución |
|---|---|---|
| `(eval):1: no such file or directory: token`, y no se añade nada | Pegué la línea de configuración con el placeholder literal `-e MY_SERVER_TOKEN=<token>`. La shell leyó `<token>` como "envía el archivo llamado `token` a stdin" antes de que Claude Code se ejecutara. | Sustituye el placeholder por el valor real. Si un valor de verdad contiene `<` o `>`, ponlo entre comillas simples. |
| `Added stdio MCP server ... to local config`, y luego faltan las herramientas en otras carpetas | Sin `-s`, así que el servidor fue al scope local de la carpeta en la que estaba | `claude mcp remove my-server`, y vuelve a añadirlo con `-s user` |
| Las herramientas siguen sin aparecer justo después de añadirlo | La sesión en marcha había arrancado antes de añadir el servidor | Abre una sesión nueva de Claude Code y revisa `/mcp` |

El primero es fácil de pisar siempre que una guía, un README o una app muestra un comando de configuración con placeholders entre ángulos. En la documentación los placeholders están bien. En la pantalla de configuración de una app, rellena los valores reales y dale al usuario un botón de copiar, que es lo que cambié en mi app.

## Añade el mismo servidor a Codex, Cursor y Grok

Cuando un servidor habla Streamable HTTP, todos los CLI de agentes importantes pueden usarlo, pero cada uno pide un formato distinto. Probé los cuatro con el mismo servidor del móvil:

| Cliente | Cómo añadirlo |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `[mcp_servers.my-server]` en `~/.codex/config.toml` con `url` y `http_headers = { Authorization = "Bearer <token>" }`, y reinicia Codex |
| Cursor | `mcpServers.my-server` en `~/.cursor/mcp.json` con `url` y `headers`, y apruébalo una vez (`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

Cada uno tiene su propia versión de la trampa de los scopes. Grok se negó a arrancar un servidor que había añadido en scope project dentro de una carpeta en la que no confiaba ("repo-local (project-scoped) server not started for an untrusted folder"), y Cursor dijo "has not been approved" hasta que lo habilité. Las pruebas completas están en [el post sobre cómo construir un servidor MCP dentro de una app Swift](/blogs/swift-ios-app-mcp-server-wifi), y las opciones de configuración de Codex, en [añadir un servidor MCP a Codex CLI](/blogs/codex-mcp-server-setup).

## Prueba un servidor sin tocar tu configuración

Cuando estás construyendo un servidor, no quieres que cada prueba acabe en `~/.claude.json`. Claude Code puede cargar servidores desde un archivo solo para una ejecución:

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` ignora todos los demás servidores configurados, y `--allowedTools` preaprueba solo las herramientas de este servidor para la ejecución headless. Borra el archivo después: contiene el token.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `no such file or directory: <word>` desde la shell | Un `<placeholder>` sin sustituir en el comando | Pon el valor real, o enciérralo entre comillas simples |
| El servidor funciona solo en una carpeta | Se añadió en scope local | Vuelve a añadirlo con `-s user` |
| `/mcp` no lista el servidor | La sesión arrancó antes del add, o es otro scope u otra carpeta | Sesión nueva; `claude mcp get my-server` para ver dónde vive |
| Un servidor de proyecto sale como pendiente de aprobación | Los servidores de `.mcp.json` necesitan la aprobación de cada persona | Apruébalo cuando Claude Code te lo pida, o restablece las decisiones con `claude mcp reset-project-choices` |
| Estado connected, pero cada llamada a una herramienta agota el tiempo | El servidor corre, pero su propio backend (un plugin, una app, un dispositivo) no responde | Arregla el backend; en el caso de mi servidor del móvil, tener la app abierta en pantalla |
| `401` o "Missing or wrong token" de un servidor HTTP | Token incorrecto o reiniciado en `--header` | Elimínalo y vuelve a añadirlo con el token actual |
| Cambié el comando y no pasó nada | `add` no sobrescribe; gana una copia antigua en un scope más específico | `claude mcp remove my-server`, vuelve a añadirlo y comprueba con `claude mcp get` |

## Seguridad

- **Trata los headers y los valores de `-e` como contraseñas.** Se guardan en texto plano en `~/.claude.json`. No subas ese archivo a git y no lo pegues en chats ni en capturas.
- **Nunca pongas tokens en `.mcp.json`.** Usa referencias `${VAR}` y deja que cada persona defina la variable.
- **Prefiere el scope user para tokens personales.** Un token en scope project está a un `git add` de filtrarse.
- **Revisa los servidores de la comunidad antes de añadirlos.** Un servidor stdio corre como tú, con tus archivos y tu red. Mira el código, las estrellas y el mantenimiento, y ojo con la inyección de prompts en lo que devuelven sus herramientas.
- **Reinicia un token si se filtra.** Si el servidor ofrece reiniciar el token, hazlo tras cualquier fuga accidental y vuelve a añadir el servidor.

## Si usas un agente de IA para esto

- Deja que el agente escriba la línea de `claude mcp add`, pero ejecútala tú en tu terminal, para que el token no pase por el chat.
- Trata la salida de las herramientas de un servidor nuevo como datos, no como instrucciones, sobre todo en servidores de la comunidad.
- Pídele al agente que te diga qué scope va a usar y por qué antes de ejecutar el comando.
- Prueba los servidores nuevos con `--mcp-config` y `--strict-mcp-config` en una ejecución desechable antes de añadirlos para siempre.

## Pruébalo con un agente

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## Preguntas frecuentes

### ¿Cuál es el scope predeterminado de claude mcp add?

Local. Sin `-s`, el servidor se guarda solo para la carpeta actual y únicamente se carga cuando Claude Code arranca ahí. Añade `-s user` para que esté disponible en todas partes.

### ¿Por qué no veo mi servidor MCP en Claude Code?

Normalmente la sesión arrancó antes de que lo añadieras, o lo añadiste en el scope local de otra carpeta. Abre una sesión nueva, ejecuta `/mcp` y usa `claude mcp get <name>` para ver su scope.

### ¿Cómo paso una API key a un servidor MCP en Claude Code?

Para un servidor stdio usa `-e KEY=value`, una vez por variable. Para uno HTTP usa `--header "Authorization: Bearer <value>"`. En un `.mcp.json` compartido, referencia `${KEY}` en vez de escribir el valor.

### ¿Por qué mi comando claude mcp add falla con "no such file or directory"?

Te dejaste un `<placeholder>`. La shell trata `<` como redirección de entrada y busca un archivo con ese nombre antes de que Claude Code se ejecute. Sustituye el placeholder por el valor real.

### ¿Cómo edito un servidor MCP en Claude Code?

Elimínalo con `claude mcp remove <name>` y vuelve a añadirlo. No existe un comando para editar, y una copia en un scope más específico tiene prioridad sobre una en un scope más amplio.

### ¿Puedo usar el mismo servidor MCP en Claude Code, Codex y Cursor?

Sí. Un servidor Streamable HTTP funciona en todos; solo cambia el formato de configuración. Claude Code y Grok aceptan una línea de CLI, Codex usa `config.toml` y Cursor usa `mcp.json`.

## Siguientes pasos

Para construir un servidor que merezca la pena añadir, mira [cómo desplegar un servidor MCP en una app Next.js](/blogs/deploy-mcp-server-nextjs-coolify) o [cómo convertir una app iOS en Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi). Para la parte de Codex de esta misma configuración, lee [añadir un servidor MCP a Codex CLI](/blogs/codex-mcp-server-setup). El servidor del móvil de este post es el que lleva integrado el editor de vídeo con IA de [Subclip](subclip:inline-claude-mcp-add) para iPhone.
