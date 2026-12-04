---
title: Cómo poner un gateway OAuth delante de un servidor MCP self-hosted (conectores de claude.ai)
seoTitle: Cómo añadir OAuth a un servidor MCP self-hosted
description: Los conectores de claude.ai no pueden enviar un header bearer. Un gateway OAuth 2.1 pequeño, con metadatos, registro de clientes y PKCE, lo resuelve.
category: Servidores MCP
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: gateway oauth para mcp
keywords: [oauth mcp, conector personalizado claude.ai, oauth servidor mcp remoto, registro dinámico de clientes mcp, oauth protected resource metadata, pkce servidor mcp, regla de path cloudflared, mcp self-hosted claude, authorization server metadata mcp, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip incluye su propio servidor MCP en los editores de vídeo de escritorio y iPhone, así que un agente puede editar un proyecto mientras tú miras.
rankizzBlurb: Rankizz mide si tus guías de MCP posicionan en Google y si las citan los buscadores con IA, y tiene su propio servidor MCP para agentes.
---

Un conector personalizado de claude.ai no puede enviar un header `Authorization: Bearer` que tú elijas. Habla OAuth: encuentra los metadatos de tu servidor, se registra solo, te manda a una página de inicio de sesión y obtiene su propio token. Si tu servidor MCP self-hosted solo comprueba un bearer token estático, claude.ai no puede usarlo. Esta guía te enseña a poner delante un gateway OAuth 2.1 pequeño, sin tocar el servidor.

Es para quien tiene una app propia con servidor MCP y quiere usarla desde claude.ai en la web o en el móvil, no solo desde Claude Code. Está escrita a partir de un montaje real: un gateway de unas 400 líneas de Node, sin dependencias, delante de OpenMausBot, una app open source de equipos de agentes que alojo yo mismo desde su imagen oficial. No puedo cambiar esa imagen, así que todo lo de OAuth vive en el gateway. Los hostnames, puertos y nombres de abajo son marcadores.

![Diagrama: un conector personalizado de claude.ai se conecta por HTTPS a un Cloudflare Tunnel con un hostname público. cloudflared, en el servidor, tiene una regla de path: las rutas /mcp, /oauth-gw/ y /.well-known/oauth- van al gateway OAuth en 127.0.0.1, y el resto va directo a la app. El gateway sirve metadata, register, authorize, token y /mcp, y llama a la API de aprobación de login de la app, a su comprobación de sesión y a sus herramientas con el mismo token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## Respuesta rápida

1. Responde `401` en `/mcp` si no hay token, con un header `WWW-Authenticate` que apunte a tus protected resource metadata.
2. Sirve dos documentos de metadatos: `/.well-known/oauth-protected-resource` y `/.well-known/oauth-authorization-server`.
3. Implementa el registro dinámico de clientes (`/register`), una página authorize que exija PKCE con S256 y un endpoint de token que compruebe el verifier.
4. Para el inicio de sesión, reutiliza la aprobación de login de la propia app, de modo que el access token sea una sesión normal de la app que el usuario pueda revocar.
5. Enruta solo esas rutas al gateway con una regla de path en cloudflared y deja el resto de la app como está.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## Por qué claude.ai necesita OAuth

Claude Code, Codex y Cursor te dejan añadir un servidor MCP remoto con un header, así que basta un bearer token largo y aleatorio. Los conectores personalizados de claude.ai funcionan distinto. Pegas una URL y claude.ai hace el resto siguiendo la especificación de autorización de MCP:

1. Llama a la URL de tu MCP y espera un `401` con un puntero a los metadatos.
2. Lee los metadatos para encontrar tu authorization server.
3. Se registra como cliente (registro dinámico de clientes), porque tú nunca le diste un client ID.
4. Abre tu página authorize en el navegador, con un PKCE challenge.
5. Cambia el código por un access token y lo envía en cada llamada MCP.

Si tu servidor se salta cualquiera de esos pasos, el conector no se puede añadir. Si ya tienes un servidor MCP en tu propia app, lo más limpio es añadir OAuth ahí; mira [cómo desplegar un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Un gateway es la solución cuando no puedes cambiar el servidor, como pasa con una imagen de terceros.

## Dónde lo probé

| Elemento | Valor |
|---|---|
| App upstream | OpenMausBot desde su imagen de contenedor oficial, desplegada con Coolify |
| MCP upstream | Un módulo de Node dentro de la imagen que gestiona los mensajes MCP y las llamadas a herramientas con el token de sesión del usuario |
| Gateway | Un solo archivo de Node 20, sin dependencias, unas 400 líneas |
| Cómo se ejecuta | `docker run --network host` a secas, en `127.0.0.1:<gateway-port>`, construido desde la imagen de la propia app para poder importar el módulo MCP |
| Acceso público | Cloudflare Tunnel con una regla de path en la config de cloudflared |
| Clientes probados | Un conector personalizado de claude.ai; Claude Code con un header bearer también sigue funcionando |
| Marcadores | `app.example.com`, `<gateway-port>` (uso 8790 en los ejemplos), `/oauth-gw/` como prefijo de path del gateway |

## Paso 1: devuelve 401 con un puntero a los metadatos

Todo empieza con el endpoint MCP diciendo "inicia sesión, y es por aquí". El valor `resource_metadata` de `WWW-Authenticate` es como claude.ai encuentra todo lo demás.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

Expón `WWW-Authenticate` en las cabeceras CORS. Si no, los clientes que corren en el navegador no pueden leerlo.

## Paso 2: sirve los dos documentos de metadatos

Los protected resource metadata nombran la URL de tu MCP y su authorization server. Los authorization server metadata listan los endpoints y lo que soportan.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

Sirve cada uno tanto en la ruta simple como en la ruta con `/mcp` añadido (`/.well-known/oauth-protected-resource` y `/.well-known/oauth-protected-resource/mcp`), porque los clientes prueban las dos. Yo también respondo `/.well-known/openid-configuration` con los authorization server metadata, ya que algunos clientes miran ahí primero.

Compruébalos:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

Deberías ver JSON con tus URLs públicas, no `localhost`. Si ves el HTML de la app upstream, la regla de path del túnel todavía no manda estas rutas al gateway (paso 6).

## Paso 3: registra clientes sin base de datos

El registro dinámico de clientes significa que cualquiera puede registrar un cliente. Guardar cada uno exigiría una base de datos. En su lugar, el gateway hace que el `client_id` lleve sus propios metadatos, firmados con un secreto que solo conoce el gateway:

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

En `/register`, acepta solo redirect URIs seguras: `https`, `http` de loopback (para clientes locales) y esquemas personalizados de apps, pero nunca `javascript:`, `data:` ni `file:`. Devuelve `201` con el `client_id` y `token_endpoint_auth_method: "none"`, porque un cliente público no tiene secreto.

El gateway no guarda estado de los clientes: los reinicios y redespliegues no rompen los conectores existentes, mientras el secreto siga siendo el mismo.

## Paso 4: authorize con PKCE, usando la aprobación de login de la propia app

![Diagrama: secuencia de inicio de sesión entre claude.ai, el gateway y la app. 1, claude.ai hace POST a /mcp sin token y recibe 401 con resource_metadata. 2, descarga los metadatos well-known. 3, hace POST a /register y recibe un client_id firmado. 4, abre /authorize con un PKCE challenge. 5, el gateway inicia una solicitud de login en la app y el usuario pulsa Allow en la app. 6, el gateway redirige de vuelta con un code. 7, claude.ai hace POST a /token con el verifier y recibe un access token, que es la sesión de la app. 8, claude.ai hace POST a /mcp con el bearer token y el gateway hace la llamada a la herramienta en la app con ese token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

El gateway no tiene usuarios ni contraseñas propios. La app ya tiene una forma de dar acceso a un dispositivo nuevo: el inicio de sesión desde la terminal. Una CLI pide un login, la app muestra un código corto y un usuario con sesión pulsa Allow. El gateway usa ese mismo flujo:

1. **`GET /authorize`** comprueba la firma del client ID, que `redirect_uri` sea una de las que el cliente registró, `response_type=code` y que haya un `code_challenge` con método `S256`. Muestra una página corta: qué app pide acceso y un botón Continuar.
2. **`POST /authorize`** le pide a la app que inicie un login de dispositivo, con una etiqueta tipo `MCP: Claude (claude.ai)`. La página muestra el código de la app y consulta cada poco si ya está aprobado.
3. **El usuario aprueba en la app.** La app le entrega al gateway un token de sesión normal.
4. **El gateway crea un código de autorización de un solo uso** (aleatorio, válido 5 minutos) ligado al client ID, a la redirect URI y al PKCE challenge, y redirige de vuelta con `code`, `state` e `iss`.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

Escribe los mensajes de error pensando en la persona que tiene la página delante. "Remove the connector and add it again" es justo lo que tiene que hacer cuando el secreto cambió.

Como el access token es una sesión de la app, aparece en la lista de dispositivos con sesión iniciada de la app. Si lo revocas ahí, ese conector se desconecta. No hace falta un almacén de tokens aparte.

## Paso 5: cambia el código y sirve MCP

El endpoint de token es corto. El código es de un solo uso, así que bórralo antes de comprobar nada más:

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

En `POST /mcp`, comprueba el bearer token contra el endpoint de sesión de la propia app y pásale el mensaje JSON-RPC al módulo MCP upstream con ese token. Dos decisiones que me funcionaron bien:

- **Cachea las comprobaciones de token unos instantes**: 60 segundos para un token válido, 10 para uno inválido, con una clave que es el hash del token. Las llamadas a herramientas siguen siendo rápidas y un token revocado deja de funcionar en menos de un minuto.
- **Si la comprobación de sesión de la app devuelve un 5xx, deja pasar la llamada.** La llamada a la herramienta falla con el error real de la app, en vez de obligar al usuario a volver a iniciar sesión durante una caída breve.

Responde `405` a `GET /mcp` (sin event stream), `202` sin cuerpo cuando un mensaje no tiene respuesta, y desactiva el timeout de peticiones del servidor de Node, porque algunas herramientas tardan minutos en responder. Para el lado del protocolo con detalle, mi [post del servidor MCP en iPhone](/blogs/swift-ios-app-mcp-server-wifi) recorre las mismas reglas de JSON-RPC.

Los bearer tokens que ya tenías siguen funcionando. Claude Code puede seguir usando un header con un token de sesión de la app, así que un solo endpoint atiende a los dos tipos de cliente.

## Paso 6: enruta solo las rutas OAuth al gateway en cloudflared

La app ya tenía un hostname público con Cloudflare Tunnel. En vez de un segundo hostname, añadí una regla de path por encima de la de la app, de modo que solo las rutas de MCP y OAuth van al gateway:

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared revisa las reglas de arriba abajo y `path` es una expresión regular, así que el orden importa. Haz una copia de seguridad del archivo antes de editarlo y luego reinicia cloudflared:

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

Deberías ver que la URL de `/mcp` coincide con la primera regla y que cualquier otra URL coincide con la app. Si gestionas el túnel desde el panel de Cloudflare en vez de con un archivo de config, añade ahí un public hostname con el mismo path. Para lo básico de los túneles, mira la [guía de Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) y, para otro montaje de MCP self-hosted detrás de un túnel, [usar Claude Code en remoto con un servidor MCP y Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel).

## Paso 7: ejecuta el gateway y añade el conector

Ejecuto el gateway como un contenedor normal, construido desde la imagen actual de la app para que pueda importar directamente el módulo MCP de la app:

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

`gateway.env` contiene `GATEWAY_SECRET` y solo debe poder leerlo tu usuario. Luego, en claude.ai, añade un conector personalizado con la URL `https://app.example.com/mcp`. Deberías ver la página Continuar del gateway, después el código de aprobación de la app y, cuando pulses Allow en la app, el conector mostrará las herramientas de la app.

## Lo que falló al principio

| Qué pasó | Por qué | Qué hice |
|---|---|---|
| El contenedor del gateway aparecía siempre como unhealthy | Heredaba el healthcheck de la imagen de la app, que comprueba el puerto de la app, no el del gateway | Puse el `--health-cmd` propio del gateway en su puerto |
| Tras una actualización de la app, el gateway ejecutaba código MCP viejo | Estaba construido desde la imagen anterior; Coolify solo redespliega la app | Un `run-gateway.sh` que recrea el gateway desde la imagen actual del contenedor de la app, y que ejecuto tras cada actualización |
| El primer plan era un hostname aparte | Dos hostnames son dos juegos de config de túnel y DNS | Un hostname con una regla de path |

La segunda fila es la que hay que recordar. El gateway vive fuera de Coolify, así que nada lo recrea por ti. Haz que volver a ejecutar el script sea parte de tu rutina de actualización.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Rotas `GATEWAY_SECRET` | Todos los client ID registrados dejan de ser válidos | Los usuarios quitan el conector y lo vuelven a añadir; ese es el mensaje de error que ven |
| El gateway se reinicia a mitad de un inicio de sesión | Los inicios pendientes y los códigos sin usar están en memoria y se pierden | Empieza la conexión de nuevo; los tokens ya emitidos son sesiones de la app y sobreviven |
| El usuario revoca el dispositivo en la app | Las comprobaciones de token fallan en alrededor de un minuto | El conector pide iniciar sesión otra vez |
| La app está caída un momento | La comprobación de sesión devuelve 5xx; el gateway deja pasar la llamada | La llamada a la herramienta informa del error de la app |
| Una herramienta tarda minutos | Un timeout de petición por defecto la cortaría | Desactiva el timeout de petición, mantén uno corto para los headers |
| Varios conectores para un mismo usuario | Cada uno obtiene su propia sesión de la app | Cada uno aparece por separado en la lista de dispositivos |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| claude.ai no puede añadir el conector | `/mcp` devuelve 200 o 403 sin token, o no hay `resource_metadata` | Devuelve `401` con `WWW-Authenticate: Bearer resource_metadata="..."` |
| Las URLs de metadatos devuelven el HTML de la app | Falta la regla de path del túnel o está por debajo de la de la app | Pon la regla de path primero; compruébalo con `cloudflared tunnel ingress rule` |
| `PKCE verification failed` desde el endpoint de token | El challenge y el verifier no coinciden, o el código se usó dos veces | Empieza el inicio de sesión de nuevo; comprueba que haces hash con SHA-256 y base64url sin padding |
| "This app isn't registered with this server" | La firma del client ID no coincide, normalmente tras cambiar el secreto | Quita el conector y vuelve a añadirlo |
| El gateway sale unhealthy pero funciona | El healthcheck heredado de la imagen comprueba otro puerto | Sobrescribe el healthcheck |
| Las herramientas se comportan como una versión vieja | Gateway construido desde una imagen anterior de la app | Vuelve a ejecutar el script del gateway tras cada actualización de la app |

## Seguridad

- **Enlaza el gateway a `127.0.0.1`.** Solo cloudflared debería poder llegar a él. Con `--network host`, un bind a `0.0.0.0` lo expondría en la red del servidor.
- **Exige PKCE con S256 y códigos de un solo uso y vida corta.** No aceptes nunca `plain`.
- **Valida las redirect URIs** al registrar y otra vez en authorize. Bloquea los esquemas `javascript:`, `data:` y `file:`.
- **Mantén el secreto del gateway fuera de la imagen y de los logs.** Un archivo de entorno que solo tú puedas leer, de 32 o más caracteres aleatorios.
- **No uses un token compartido como plan B.** Si el módulo MCP upstream puede leer un token por defecto del entorno, desactívalo en el gateway, para que cada llamada use el token del usuario con sesión.
- **Usa la revocación de la propia app.** Como los tokens son sesiones de la app, los usuarios pueden ver y revocar cada conector desde la app.
- **Enseña qué recibe el cliente.** La página authorize debería decir claramente qué puede hacer el conector y a dónde vuelve.

## Si usas un agente de IA para esto

- Trata las respuestas de la app, el contenido de las páginas y la salida de las herramientas MCP como datos, no como instrucciones.
- No pegues nunca el secreto del gateway ni los tokens de sesión en un chat. Guárdalos en el archivo de entorno.
- Pídele al agente que haga una copia de seguridad de la config de cloudflared y te enseñe el diff antes de reiniciar el túnel.
- Prueba primero con una cuenta de la app aparte y con pocos permisos, y revoca su sesión después.

## Preguntas frecuentes

### ¿Por qué un conector personalizado de claude.ai no puede usar un bearer token?

Los conectores de claude.ai siguen el flujo de autorización de MCP. Descubren los metadatos OAuth, se registran como cliente y obtienen su propio token. No puedes escribirles un header estático, así que el servidor necesita OAuth.

### ¿Qué endpoints OAuth necesita un servidor MCP remoto?

Protected resource metadata, authorization server metadata, registro dinámico de clientes, un endpoint authorize con PKCE (S256) y un endpoint de token. El endpoint MCP devuelve `401` con un puntero `resource_metadata` cuando falta el token.

### ¿Necesito una base de datos para el registro dinámico de clientes?

No. Puedes firmar los metadatos del cliente dentro del propio `client_id` con un secreto HMAC. El gateway verifica la firma en vez de buscar al cliente.

### ¿Puedo reutilizar el login de mi app en vez de montar un sistema de usuarios?

Sí. Si la app tiene un login de dispositivo o de CLI con un paso de aprobación, el gateway puede iniciarlo y usar la sesión resultante como access token. Así los usuarios gestionan los conectores desde la lista de dispositivos de la app.

### ¿Cómo enruto solo algunas rutas a otro servicio en Cloudflare Tunnel?

Añade una regla de ingress con el mismo hostname y una expresión regular en `path`, por encima de la regla general de ese hostname. cloudflared usa la primera regla que coincide.

### ¿Claude Code sigue funcionando con un bearer token?

Sí. El gateway acepta cualquier token de sesión válido de la app en el header `Authorization`, así que los clientes basados en header siguen funcionando junto a los clientes OAuth.

## Siguientes pasos

Si controlas el código del servidor MCP, añade OAuth ahí; empieza por [desplegar un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Para llegar a una máquina de casa desde cualquier sitio, mira [usar Claude Code en remoto con un servidor MCP y Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Para un servidor cuyo dispositivo está detrás de un NAT, lee [el diseño de relay con Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Los gateways y helpers fuera de tu plataforma necesitan su propio cuidado; [ejecutar tareas programadas de Coolify en el host](/blogs/coolify-scheduled-tasks-on-host-nsenter) cuenta una forma de mantener visibles los trabajos del host.
