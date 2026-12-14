---
title: Cómo desplegar tu propio servidor MCP en una app Next.js con Coolify
seoTitle: Cómo desplegar un servidor MCP en Next.js con Coolify
description: Añade un endpoint MCP sin estado y con OAuth a un route handler de Next.js, despliégalo en Coolify, pruébalo con curl y conéctalo a Claude Code o Codex.
category: Despliegue
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: desplegar servidor mcp
keywords: [servidor mcp nextjs, servidor mcp remoto, streamable http mcp, mcp oauth, servidor mcp coolify, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip graba y edita demos de producto, ideal para mostrar en un clip corto a un agente llamando a tu nueva herramienta MCP.
rankizzBlurb: Rankizz es un espacio de trabajo de SEO y búsqueda con IA con su propia API REST y su servidor MCP, un ejemplo real de producto que expone herramientas a agentes.
---

Puedes tener un servidor MCP remoto dentro de una app Next.js que ya tengas: un solo route handler, sin estado, solo POST y con OAuth por delante. Yo lo uso en una web pequeña con Next.js 16 alojada en Coolify. En este post te enseño cómo es la ruta, las comprobaciones que la rodean, cómo desplegarla y cómo probarla con `curl` antes de añadirla a Claude Code o Codex.

Necesitas una app Next.js, una base de datos Postgres, un proveedor OAuth que controles (yo uso los plugins de OAuth provider y MCP de Better Auth) y un servidor Coolify con dominio. Mis posts anteriores sobre MCP ([macOS](/blogs/macos-mcp-server-computer-use), [Windows](/blogs/windows-mcp-server-for-mac-utm-vm), [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)) ejecutan servidores MCP en local. Este es el otro tipo: un endpoint HTTPS público.

![Diagrama: Claude Code o Codex envía un POST con tools/list por HTTPS al proxy de Coolify (Traefik), que lo pasa al route handler sin estado POST /api/mcp. Después la petición pasa tres comprobaciones en orden: que Origin coincida con MY_PUBLIC_APP_URL, si no 403 Forbidden; el rate limit con ventanas guardadas en Postgres, si no 429; y un bearer token válido, si no 401 con WWW-Authenticate. Solo entonces createMcpHandler ejecuta la herramienta. Notas al margen: el discovery de OAuth en /.well-known/* atraviesa el proxy y nunca se reescribe, un 401 inicia el login OAuth (/mcp en Claude Code) y el healthcheck usa GET /api/health con 200, no /api/mcp.](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## Respuesta rápida

1. Crea `app/api/mcp/route.ts` con `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` y solo un export `POST`.
2. Exige un bearer token. Devuelve `401` con `WWW-Authenticate` cuando falte.
3. Comprueba `Origin` contra la URL pública que tengas configurada, nunca contra `Host` ni `X-Forwarded-*`.
4. Sirve el descubrimiento de OAuth bajo `/.well-known/` y asegúrate de que el proxy no lo toque.
5. Despliega en Coolify con los secretos como variables de runtime y prueba:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Esperado: `HTTP/2 401` y una cabecera `www-authenticate: Bearer ...`. Eso demuestra que el enrutado, el proxy y la autenticación funcionan.

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16, App Router |
| Node.js | 22 o superior |
| SDK de MCP | SDK oficial de TypeScript (`@modelcontextprotocol/server`, línea v2) |
| Autenticación | OAuth con bearer tokens, descubrimiento bajo `/.well-known/` |
| Base de datos | Postgres, un recurso aparte en Coolify |
| Host | Coolify con Traefik, build pack Railpack o Dockerfile |
| Placeholders | `app.example.com`, `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL` |

## 1. La ruta

Mi endpoint es un route handler en `POST /api/mcp`. No tiene estado, así que no hay un almacén de sesiones que compartir entre instancias. Solo monto `POST`, de modo que un `GET` normal devuelve 405 desde Next.js.

El SDK ahora está dividido en paquetes. Cuando escribo esto, el repositorio del SDK lista `@modelcontextprotocol/server` para servidores, y su documentación muestra un helper de handler estándar web llamado `createMcpHandler`, que recibe una factoría que devuelve un `McpServer` nuevo en cada petición. Esos nombres los he verificado contra la documentación del SDK. No he verificado todas las opciones de ese helper, y la documentación v2 del SDK puede cambiar, así que mira la [documentación del SDK sobre serving](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html) de la versión que instales. Si usas el paquete antiguo `@modelcontextprotocol/sdk`, la configuración del transporte es distinta.

Este es el esqueleto. Las llamadas al SDK son como en la documentación. El código que las rodea es mío, y las partes marcadas con TODO dependen de tu librería de autenticación.

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

Lo que conviene confirmar es `handler(request)`: la documentación que leí muestra el handler como export por defecto para entornos web estándar, y los route handlers de Next.js también reciben un `Request` y devuelven un `Response`, pero no he ejecutado este esqueleto exacto de principio a fin para este post. Pruébalo con las llamadas `curl` de más abajo.

Los códigos de estado que devuelvo, todos con `Cache-Control: private, no-store` y `Vary: Authorization, Origin`:

| Estado | Cuándo |
| --- | --- |
| `401` | Token ausente o inválido, con `WWW-Authenticate: Bearer error="invalid_token"` |
| `403` | La cabecera `Origin` no está permitida |
| `429` | Se supera el límite de peticiones |
| `503` | Falta un ajuste obligatorio, con un cuerpo genérico |

Los cuerpos de error se quedan genéricos. Nunca metas en ellos stack traces, nombres de tablas ni nombres de variables de entorno.

## 2. La comprobación del origen

Un endpoint MCP sobre HTTP debería validar `Origin`, porque si no una página web abierta en el navegador de la víctima podría llamarlo. Detrás de un proxy, la trampa es sutil. Dentro del contenedor, `Host` y `X-Forwarded-*` describen el salto del proxy, y muchas veces el cliente también puede fijarlos. Si construyes el origen permitido a partir de esas cabeceras, un atacante puede ampliar lo que aceptas.

Por eso comparo con una única URL pública configurada. Si no está configurada, recurro a una comprobación estricta de mismo origen.

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

Aquí hay dos decisiones de criterio. La primera: las peticiones sin `Origin` pasan, porque los clientes de línea de comandos no lo envían. Lo que las protege es el bearer token. La segunda: mi código real hace una comprobación explícita de mismo origen cuando no hay URL pública. La versión de arriba es más estricta y simplemente rechaza. Elige la que te encaje, pero nunca leas el origen permitido de las cabeceras de la petición.

Esa misma URL configurada tiene que ser la que use tu librería de autenticación como base URL. Si no coinciden, los tokens emitidos para un issuer fallan la validación contra el otro.

## 3. Límites de peticiones en Postgres

Los contadores en memoria se rompen en cuanto tienes dos instancias o redespliegas. Guardo contadores de ventana fija en Postgres, así todas las instancias ven los mismos números. Las ventanas caducadas se limpian de forma oportunista con `FOR UPDATE SKIP LOCKED`, para que la limpieza nunca bloquee una petición. El tráfico sin autenticar tiene límites más estrictos que el autenticado, porque es el más barato de abusar.

La tabla es simple: una clave (token o bucket de IP), el inicio de la ventana y un contador. Incrementa en una sola sentencia, compara con el límite y devuelve `429` si te pasas. Haz la comprobación antes de verificar el token en el tráfico anónimo, para que una avalancha de tokens malos nunca llegue a tu código de autenticación.

## 4. Descubrimiento de OAuth bajo `/.well-known`

Los clientes MCP descubren cómo iniciar sesión pidiendo metadatos a `/.well-known/...` en tu host. En mi app, una ruta catch-all bajo `/.well-known/` reenvía al handler de autenticación, y este valida las rutas exactas de issuer y de recurso que espera.

En Coolify el proxy es Traefik. Nada delante de la app puede interceptar ni reescribir `/.well-known/*`. Si tienes una regla de redirección, una respuesta estática catch-all o un middleware que cubra rutas amplias, excluye este prefijo. En un archivo `proxy`/middleware de Next.js, comprueba también que el matcher no lo capture.

Compruébalo desde fuera:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

Deberías recibir JSON, no HTML. La ruta exacta que publica tu servidor depende de tu librería de autenticación y de la revisión de la especificación MCP, así que confírmala en la documentación de tu proveedor.

## 5. Registro dinámico de clientes nativos

Claude Code y Codex se registran solos con registro dinámico de clientes y usan redirect URIs de loopback como `http://127.0.0.1:<port>/callback`. Algunas librerías de OAuth rechazan el registro cuando el tipo de aplicación no es evidente. Añadí lógica que infiere un tipo de aplicación nativa cuando las redirect URIs son de loopback, para que el registro funcione, y tests unitarios para ella. Si el registro falla en un cliente de CLI con un error del estilo invalid-request, mira aquí primero.

Mantén la excepción estrecha. Las redirecciones a loopback están bien para clientes nativos. No relajes la validación para redirecciones `https` arbitrarias solo para que un cliente funcione.

## 6. Logs de acceso

Mantengo una tabla `mcp_access_logs` que registra el uso de las herramientas. Responde dos preguntas: qué herramientas se usan y quién llama al endpoint. Guarda el nombre de la herramienta, el código de estado y el tiempo. No guardes los argumentos de las herramientas ni los tokens, porque ambos pueden contener datos privados.

## 7. Despliegue en Coolify

1. **Variables.** Define `MY_DB_URL`, `MY_AUTH_SECRET` y `MY_PUBLIC_APP_URL` como variables de runtime en Coolify. No marques "Available at Buildtime" para los secretos salvo que el build de verdad los necesite. Solo los valores `NEXT_PUBLIC_*` hacen falta en build time.
2. **Dominio y HTTPS.** Asigna `app.example.com` a la aplicación en Coolify y deja que emita el certificado. `MY_PUBLIC_APP_URL` tiene que ser exactamente `https://app.example.com`.
3. **Migraciones.** Coolify no ejecuta el `vercel-build` de Vercel. Ejecuta las migraciones tú, en el build de Docker o como paso del despliegue, para que la tabla de logs y la de límites existan antes de que arranque el código nuevo.
4. **Healthcheck.** Añade un `GET /api/health` público que devuelva `200 {"status":"ok"}`. El healthcheck de Coolify se ejecuta dentro del contenedor con `curl` o `wget`, así que la imagen necesita uno de los dos. Mira [el post del healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).
5. **Healthcheck frente a la ruta con autenticación.** No apuntes el healthcheck a `/api/mcp`. Recibiría `401` o `405` y el despliegue se marcaría como no saludable. Una ruta aparte sin autenticación separa el estado de vida de la autenticación.
6. **Logs.** Usa los logs de la aplicación en Coolify. Sin la observabilidad de Vercel, la tabla de accesos y los logs de Coolify son lo que tienes.

Los trabajos recurrentes de la misma app funcionan igual, como explico en [cron jobs de Coolify para Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).

## 8. Pruébalo con curl

POST sin autenticar:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Esperado:

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

Origen incorrecto:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

Esperado: `403`. Un `GET` normal a `/api/mcp` debería devolver `405`, ya que solo está montado `POST`.

Si la primera llamada devuelve un 404 de Traefik o una página HTML, el enrutado está mal. Si devuelve 503, falta una variable obligatoria en runtime.

## 9. Añádelo a Claude Code y Codex

Claude Code, según la documentación actual:

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

Después ejecuta `/mcp` dentro de Claude Code y sigue el inicio de sesión en el navegador. Claude Code interpreta un `401` como "hace falta autenticarse", por eso importa el `401` de la sección 1. Si le pasas una cabecera `Authorization`, Claude Code la usa como credencial y no recurre a OAuth. Para OAuth, no pongas la cabecera. Desde una terminal, la documentación también incluye `claude mcp login <name>`.

Codex, según su documentación:

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

La entrada equivalente en `~/.codex/config.toml`:

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Codex usa OAuth por defecto en los servidores HTTP. Los flags y las claves de configuración cambian entre versiones, así que revisa `codex mcp --help` si algo te lo rechaza.

[Rankizz](rankizz:inline-mcp-example) es un ejemplo real de este patrón en un producto: expone una API REST y un servidor MCP, así que los agentes pueden usarlo como herramientas.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Despliegue marcado como no saludable, pero la web funciona | La imagen no tiene `curl` ni `wget` para el healthcheck de la UI | Añade uno, o desactiva la comprobación hasta que lo hagas |
| El healthcheck devuelve 401 o 405 | La comprobación apunta a `/api/mcp` | Usa un `GET /api/health` aparte |
| El cliente dice que no puede descubrir la autenticación | `/.well-known/*` interceptado o reescrito | Excluye el prefijo de las reglas del proxy y de los matchers del middleware |
| Token válido pero siempre 401 | La URL pública difiere de la base URL de la librería de autenticación | Pon en ambas la URL pública `https` exacta |
| `403` para un cliente basado en navegador | Su origen no es tu URL configurada | Permite solo el origen que quieras, nunca lo derives de cabeceras |
| El cliente de CLI no consigue registrarse | No se infiere el tipo de aplicación para una redirect URI de loopback | Infiere el tipo nativo para redirect URIs de loopback |
| `503` en todas las llamadas | Falta una variable de runtime obligatoria | Defínela en Coolify y vuelve a desplegar |
| Los límites se reinician al desplegar | Contadores en memoria | Guarda las ventanas en Postgres |
| Una CDN o el navegador cachea la respuesta | Faltan cabeceras de caché | Envía `Cache-Control: private, no-store` y `Vary` |

## Seguridad

Define `MY_AUTH_SECRET` y `MY_DB_URL` solo como variables de runtime, nunca en el repositorio, en una capa de la imagen ni en código de cliente. Usa un rol de base de datos con solo los permisos que la app necesita. Trata los argumentos de las herramientas como entrada no confiable y mantén cada herramienta acotada, porque un agente conectado llamará a todo lo que expongas. Devuelve errores genéricos. Registra nombres de herramientas y códigos de estado, no payloads ni tokens. Mantén los scopes de OAuth pequeños y exige HTTPS en todas partes. Nunca confíes en `Host` ni en `X-Forwarded-*` para decidir quién tiene permiso.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues secretos en el chat y no dejes que el agente los imprima.
- Haz que te muestre los comandos destructivos (borrar tablas, eliminar volúmenes, cambios de DNS, despliegues forzados) y que espere tu aprobación.
- Dale los permisos mínimos: tokens de API acotados y, primero, un proyecto de staging.

## Preguntas frecuentes

### ¿Necesito sesiones para un servidor MCP remoto?

No. Un servidor sin estado que trata cada POST por separado funciona bien para herramientas que no necesitan conservar la conversación en el servidor. Además escala entre instancias sin un almacén de sesiones.

### ¿Por qué devolver 401 con `WWW-Authenticate`?

Clientes como Claude Code leen un `401` como la señal para iniciar OAuth. La cabecera les indica el esquema y que el token faltaba o era inválido.

### ¿Por qué no usar la cabecera `Host` para construir el origen permitido?

Detrás de un proxy, `Host` y `X-Forwarded-*` pueden venir fijados por quien llama o describir el salto interno. Compara mejor con una única URL pública configurada.

### ¿Dónde deben vivir los límites de peticiones?

En un almacén compartido como Postgres. Los contadores en memoria dan a cada instancia su propio límite y se reinician en cada despliegue.

### ¿El healthcheck debe llamar a la ruta MCP?

No. Usa un `GET /api/health` aparte y sin autenticación, para que un `401` de la ruta MCP nunca se confunda con un despliegue fallido.

## Siguientes pasos

Configura primero el [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) y luego lee [cómo pasé de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify) para las reglas de variables de build time frente a runtime. Si quieres una demo corta de un agente llamando a tu herramienta, [Subclip](subclip:inline-mcp-demo) puede grabarla y editarla. Para la parte de MCP en tu máquina local, mira [servidor MCP de UTM para automatizar pruebas en Windows](/blogs/utm-mcp-server-windows-test-automation) y [VNC vs RDP](/blogs/vnc-vs-rdp).
