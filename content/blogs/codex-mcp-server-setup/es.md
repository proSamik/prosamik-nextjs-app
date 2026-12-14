---
title: Cómo añadir un servidor MCP a Codex CLI (config.toml y codex mcp add)
seoTitle: Cómo añadir un servidor MCP a Codex CLI (config.toml)
description: Añade servidores MCP locales y remotos a OpenAI Codex con codex mcp add o config.toml, usa bearer tokens y OAuth, ajusta timeouts y limita las herramientas.
category: Agentes de IA
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: servidor mcp codex
keywords: [servidor mcp codex, codex mcp add, codex config.toml mcp, codex cli mcp oauth, configurar mcp_servers]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: Subclip graba y edita demos de pantalla, útil para enseñarle a un compañero cómo se ve una llamada a una herramienta MCP dentro de Codex.
rankizzBlurb: Rankizz ofrece un servidor MCP con datos de SEO y de búsqueda con IA, un buen ejemplo de servidor remoto que puedes conectar a Codex.
---

Codex CLI se conecta a servidores MCP de dos formas: con el comando `codex mcp add` o con una tabla `[mcp_servers.<name>]` en `config.toml`. Las dos llegan al mismo resultado: un servidor cuyas herramientas Codex puede llamar. Esta guía se basa en la documentación de MCP de OpenAI para Codex y no muestra listas de servidores ni tokens reales.

No probé todos los comandos de abajo en una máquina limpia para este post. Los comandos y las claves salen de la documentación oficial, y lo que la documentación no cubría lo marco como tal.

![Diagrama: un servidor local stdio añadido con codex mcp add <name> -- <command> y un servidor remoto streamable HTTP añadido con --url escriben los dos una tabla [mcp_servers.<name>] en config.toml. Ese archivo es ~/.codex/config.toml para todos los proyectos o .codex/config.toml solo para proyectos de confianza. Lo comparten la app de escritorio, Codex CLI y la extensión del IDE, y lo compruebas con codex mcp list o /mcp.](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## La respuesta corta

Para un servidor local que ejecuta un comando, usa `codex mcp add <server-name> -- <command>`. Para uno remoto, usa `codex mcp add <server-name> --url https://mcp.example.com`. Si el servidor usa OAuth, ejecuta `codex mcp login <server-name>`. Para ver qué tienes conectado, usa `codex mcp list`, o `/mcp` dentro de la TUI de Codex.

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Cliente | OpenAI Codex CLI |
| Configuración global | `~/.codex/config.toml` |
| Configuración de proyecto | `.codex/config.toml` (solo proyectos de confianza) |
| Compartida por | La app de escritorio de ChatGPT, Codex CLI y la extensión para IDE |
| Instalación (según la documentación) | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` en macOS y Linux |

Según la documentación, la app de escritorio, la CLI y la extensión para IDE comparten un solo archivo de configuración, así que un servidor que añades una vez se ve en las tres.

## Paso 1: añade un servidor local (stdio)

Un servidor stdio es un comando que Codex arranca y con el que habla por la entrada y la salida estándar.

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

El `--` separa las opciones de Codex del comando del servidor. El ejemplo de la documentación es `codex mcp add context7 -- npx -y @upstash/context7-mcp`. El mismo servidor en `config.toml`:

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

La documentación lista estas claves para stdio: `command` (obligatoria), `args`, `env`, `env_vars` y `cwd`. `env_vars` indica qué variables de tu shell se pasan al servidor, así los valores no acaban escritos en el archivo.

## Paso 2: añade un servidor remoto (streamable HTTP)

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

En `config.toml`, un servidor remoto usa `url` y, si quieres, un bearer token leído de una variable de entorno:

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

Las claves HTTP que lista la documentación son `url` (obligatoria), `bearer_token_env_var`, `http_headers`, `env_http_headers` y `auth`. `bearer_token_env_var` es el nombre de la variable de entorno que guarda el token, y Codex lo envía en la cabecera `Authorization`. Exporta la variable en tu shell o en tu gestor de secretos. No escribas el token en `config.toml`.

## Paso 3: inicia sesión con OAuth

Si el servidor admite OAuth, empieza el inicio de sesión con:

```bash
codex mcp login <server-name>
```

En una máquina sin navegador local, la documentación dice que añadas `--no-browser`, abras en otro equipo la URL que se imprime, inicies sesión y pegues de vuelta en la terminal la URL de redirección completa.

```bash
codex mcp login <server-name> --no-browser
```

Si tienes tu propio servidor MCP, tiene que implementar bien el descubrimiento de OAuth para que esto funcione. Para ver un ejemplo completo, mira [cómo desplegar un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

## Paso 4: comprueba la conexión

```bash
codex mcp list
```

Deberías ver tu servidor en la lista. Dentro de la interfaz de terminal de Codex, ejecuta `/mcp` para ver los servidores activos. Si el servidor no aparece ahí, no está conectado: arregla la configuración antes de ponerte a depurar prompts.

## Paso 5: ajusta timeouts y limita las herramientas

La documentación recoge dos timeouts. `startup_timeout_sec` es el tiempo que tiene un servidor para arrancar, 10 segundos por defecto. `tool_timeout_sec` es el tiempo que tiene una llamada a una herramienta, 60 segundos por defecto.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

Para restringir lo que Codex puede llamar, usa `enabled_tools` como lista de permitidas y `disabled_tools` como lista de bloqueadas. La documentación dice que `disabled_tools` se aplica después de `enabled_tools`. Su ejemplo habilita `open` y `screenshot`, y luego deshabilita `screenshot`, así que solo queda `open`.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

Para las aprobaciones, la documentación lista `default_tools_approval_mode` con los valores `auto`, `prompt`, `writes` y `approve`, donde `writes` pide confirmación en las herramientas que no están marcadas como de solo lectura. Para una herramienta concreta puedes usar `tools.<tool>.approval_mode`. Empieza con `prompt` o `writes` en cualquier servidor que pueda cambiar datos.

## Configuración global o de proyecto

Pon un servidor en el archivo global si lo quieres en todas partes, como una herramienta de consulta de documentación. Ponlo en `.codex/config.toml` si solo tiene sentido en un repositorio, como un servidor que habla con el backend de staging de ese proyecto. La documentación dice que la configuración de proyecto solo se aplica a proyectos de confianza, así que un repositorio clonado no puede añadir servidores a escondidas hasta que le des tu confianza. Es una propiedad muy útil: revisa cualquier `.codex/config.toml` que te llegue de otra persona antes de confiar en el proyecto, porque una entrada de servidor puede ejecutar un comando en tu máquina.

Ponles a los servidores un nombre que diga qué hacen, no el de una persona o una cuenta, y usa una tabla por servidor. Quita los que ya no uses, porque cada servidor conectado añade herramientas que el agente puede llamar. Una lista corta se audita mucho mejor que una larga.

## Casos límite

| Caso | Qué dice la documentación | Qué hacer |
| --- | --- | --- |
| La configuración de proyecto no se carga | `.codex/config.toml` funciona solo en proyectos de confianza | Confía en el proyecto o usa el archivo global |
| El servidor tarda más de 10 segundos en arrancar | El `startup_timeout_sec` por defecto es 10 | Súbelo |
| Las llamadas largas a herramientas fallan | El `tool_timeout_sec` por defecto es 60 | Súbelo para ese servidor |
| Ejecuciones en la nube | Puede que los servidores MCP locales y algunos transportes no estén disponibles en la nube | Comprueba por separado la conectividad y la autenticación |
| El mismo nombre en dos configuraciones | No aparece en las páginas que leí | Usa nombres distintos |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El servidor no aparece en `codex mcp list` | Falló el paso de añadirlo o es otro archivo de configuración | Vuelve a ejecutar `codex mcp add`; revisa `~/.codex/config.toml` |
| Timeout de arranque | El servidor tarda más de 10 segundos | Sube `startup_timeout_sec` |
| 401 desde un servidor remoto | Bearer token ausente o incorrecto, o OAuth sin completar | Exporta la variable indicada en `bearer_token_env_var`, o ejecuta `codex mcp login` |
| El login no puede abrir un navegador | Máquina sin interfaz gráfica | Usa `--no-browser` y pega la URL de redirección |
| Las llamadas a herramientas se quedan colgadas | Tardan más que `tool_timeout_sec` | Súbelo, o divide el trabajo |
| Una herramienta que deshabilitaste parece seguir disponible | `disabled_tools` se aplica después de `enabled_tools`; mira las dos listas | Revisa las dos claves |

## Seguridad

- Un servidor MCP es código y datos que dejas usar a un agente. Añade solo servidores en los que confíes.
- Guarda los tokens en variables de entorno con `bearer_token_env_var` o `env_vars`, nunca en `config.toml` ni en un repositorio.
- Usa tokens de solo lectura o con alcance limitado, y `enabled_tools` para exponer solo lo que necesita la tarea.
- Prefiere la aprobación `prompt` o `writes` en los servidores que puedan modificar cosas.
- La salida de una herramienta son datos. Una página web o un resultado de herramienta puede traer texto que intenta darle instrucciones al agente.

## Si usas un agente de IA para esto

Puedes pedirle a un agente que edite `config.toml`, pero fija antes las reglas.

- Dile que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues nunca tokens en el chat ni dejes que el agente los imprima, ni tampoco tu entorno.
- Haz que te muestre los comandos destructivos y los cambios de configuración antes de aplicarlos, y que espere tu aprobación.
- Dale los permisos mínimos y pruébalo primero en un proyecto desechable.

## Preguntas frecuentes

### ¿Dónde está el archivo de configuración de MCP en Codex?
En `~/.codex/config.toml` a nivel global, y en `.codex/config.toml` para proyectos de confianza. La app, la CLI y la extensión para IDE lo comparten.

### ¿Cómo añado un servidor MCP a Codex?
Ejecuta `codex mcp add <server-name> -- <command>` para un servidor local, o `codex mcp add <server-name> --url <url>` para uno remoto.

### ¿Cómo uso un bearer token?
Pon en `bearer_token_env_var` el nombre de una variable de entorno. Codex envía su valor en la cabecera `Authorization`.

### ¿Cómo inicio sesión en un servidor con OAuth?
Ejecuta `codex mcp login <server-name>`, y añade `--no-browser` si la máquina no tiene navegador.

### ¿Cómo veo los servidores conectados?
Ejecuta `codex mcp list`, o escribe `/mcp` en la TUI de Codex.

## Siguientes pasos

- Crea tu propio servidor: [Despliega un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Programa Codex para que se ejecute solo: [Automatización de emails diarios con Codex](/blogs/codex-daily-email-automation).
- Una tarea completa con Codex: [Lanza una app de iOS con Codex](/blogs/launch-ios-app-app-store-with-codex).

Si quieres saber cómo citan guías como esta las búsquedas con IA, [Rankizz](rankizz:inline-guide-tracking) es un espacio de trabajo para eso, y además ofrece un servidor MCP que puedes conectar de la misma forma.
