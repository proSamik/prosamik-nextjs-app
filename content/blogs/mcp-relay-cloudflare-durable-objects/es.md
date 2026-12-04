---
title: Cómo diseñar un relay en la nube para un servidor MCP alojado en un dispositivo con Cloudflare Durable Objects
seoTitle: Relay MCP con Cloudflare Durable Objects: diseño paso a paso
description: Cómo llegar al servidor MCP de una app de móvil desde cualquier sitio: un Durable Object por dispositivo, WebSocket saliente y OAuth 2.1 para Claude y ChatGPT
category: Servidores MCP
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: relay mcp durable objects
keywords: [relay mcp, cloudflare durable objects mcp, servidor mcp remoto para dispositivo, websocket hibernation durable object, conector mcp oauth 2.1, conector mcp chatgpt, conector personalizado claude, mcp en iphone desde cualquier lugar, relay websocket para dispositivos]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: El editor de vídeo con IA de Subclip ya sirve MCP en tu Wi-Fi; este relay es la forma prevista de que Claude o ChatGPT editen un proyecto de tu móvil desde cualquier sitio.
rankizzBlurb: Rankizz mide si guías de arquitectura y MCP como esta posicionan en Google y salen citadas en la búsqueda con IA, con app web, API REST y servidor MCP.
---

Para que Claude, ChatGPT o Codex lleguen desde cualquier sitio a un servidor MCP que corre dentro de una app de móvil, pon un relay en la nube. Cada dispositivo abre un WebSocket saliente hacia un Cloudflare Worker, un Durable Object por dispositivo guarda ese socket, y los agentes llaman a un endpoint MCP normal por HTTPS que el Worker reenvía al dispositivo correcto. El móvil nunca escucha en internet.

**Esto es un plan, no un sistema en producción.** Es el diseño que escribí para AI Video Editor de Subclip después de construir [el servidor MCP local por Wi-Fi dentro de la app de iPhone](/blogs/swift-ios-app-mcp-server-wifi). El servidor local está hecho y probado con cuatro clientes. Nada del relay de este post está desplegado todavía, y cada bloque de código es un boceto etiquetado: parcial, sin probar y con nombres genéricos. Actualizaré el post con lo que cambie cuando esté construido.

![Diagrama: cuatro tipos de agentes de IA arriba (los conectores de Claude, claude.ai y ChatGPT con OAuth 2.1; Claude Code, Codex, Cursor y scripts con tokens personales) llaman a un Cloudflare Worker por MCP Streamable HTTP. El Worker valida el token con el servidor de autenticación, comprueba el plan y enruta a un Durable Object DeviceRelay por dispositivo (iPhone, iPad, Mac), localizado con idFromName de usuario y dispositivo. Cada Durable Object mantiene un WebSocket en hibernación que el dispositivo abrió hacia fuera. Los dispositivos solo conectan hacia fuera.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## Por qué hace falta un relay

El servidor local responde en `http://<phone-ip>:48081/mcp`. Esa dirección tiene tres problemas para cualquier cosa más allá de un ordenador en el mismo Wi-Fi.

- **Los agentes web no llegan.** Los conectores personalizados de Claude y los de ChatGPT corren en la nube. Necesitan una URL HTTPS pública y, en la práctica, un flujo OAuth.
- **Un móvil no puede aceptar conexiones entrantes desde internet.** Está detrás de routers domésticos y del NAT del operador, y su dirección cambia. Abrir puertos en el router de alguien no es un producto.
- **El token local es todo o nada.** Hay un token por móvil, ningún registro de qué app lo usa, y revocarlo rompe a todos los clientes.

Un relay arregla los tres: el dispositivo llama hacia fuera, los agentes llaman hacia dentro y el relay los empareja con una autenticación decente por conector.

## Respuesta rápida

1. Monta un Cloudflare Worker en un dominio como `mcp.example.com` que haga de servidor de recursos OAuth para MCP.
2. Crea un Durable Object por dispositivo con `idFromName("<userId>:<deviceId>")`. Guarda el WebSocket de ese dispositivo con la API de hibernación, así que un socket inactivo cuesta casi nada.
3. El dispositivo, mientras la app está abierta, recibe de tu servidor de autenticación un ticket firmado de corta duración y abre `wss://mcp.example.com/devices/connect?ticket=...`.
4. Cuando un agente envía `tools/call`, el Worker comprueba el token y el plan, el Durable Object reenvía el mensaje JSON-RPC por el socket y resuelve la petición del agente cuando el dispositivo responde con el mismo `id`.
5. Usa OAuth 2.1 para los conectores de Claude y ChatGPT, tokens personales para las CLI y mensajes de error claros cuando el dispositivo esté desconectado.

## Estado: qué existe y qué está planeado

| Parte | Estado |
|---|---|
| Servidor MCP dentro de la app de iPhone (Streamable HTTP, 50 herramientas, token bearer) | Hecho, probado con Claude Code, Codex, Cursor y Grok por Wi-Fi |
| Pantalla de ajustes con configuración por cliente y reinicio del token | Hecho |
| Inicio de sesión en el dispositivo con el sistema de cuentas actual | Hecho (código por email; Apple y Google en curso) |
| Worker, Durable Object DeviceRelay, ticket de dispositivo | Planeado (fase 2) |
| Tokens personales de conector y una página de cuenta para gestionarlos | Planeado (fase 2) |
| Servidor de autorización OAuth 2.1, pantalla de consentimiento, pruebas con Claude y ChatGPT | Planeado (fase 3) |
| El editor de escritorio se une al relay | Planeado (fase 4) |

## Por qué un Durable Object por dispositivo

Un Durable Object es un objeto de un solo hilo con su propio almacenamiento, que Cloudflare coloca en una única ubicación. Todas las peticiones para el mismo nombre llegan a la misma instancia. Eso encaja justo con un dispositivo.

- **Un socket vivo, en un solo sitio.** Todas las llamadas de un dispositivo pasan por un objeto, así que van ordenadas y aisladas. No hay estado compartido entre usuarios.
- **Los dispositivos múltiples quedan separados.** Un usuario con iPhone, iPad y Mac tiene tres objetos y tres entradas en su lista de dispositivos.
- **La hibernación mantiene bajo el coste en reposo.** Con la API de hibernación de WebSocket, Cloudflare puede sacar el objeto de memoria mientras el socket sigue abierto, y lo despierta cuando llega un mensaje.
- **Almacenamiento integrado.** El almacenamiento con SQLite puede guardar la última conexión, el proyecto actual y un registro corto de llamadas para la página de cuenta.

Ya uso Durable Objects con almacenamiento SQLite en el servicio de render en la nube de Subclip, así que desplegarlo y monitorizarlo me resultaría familiar. La fuente de verdad sobre quién puede conectarse sigue en Postgres, en el servidor principal; el Durable Object solo guarda el estado en vivo.

## Paso 1: conecta el dispositivo con un ticket de corta duración

El dispositivo nunca envía su sesión de larga duración al relay. La cambia por un ticket.

![Diagrama: la secuencia de conexión prevista. 1, la app de iPhone hace POST al endpoint device-ticket del servidor de autenticación con la sesión iniciada. 2, recibe un ticket firmado válido durante 5 minutos. 3, abre un WebSocket hacia el Worker con el ticket. 4, el Worker verifica el ticket y entrega el socket al Durable Object del dispositivo. 5, el dispositivo queda en línea y envía un heartbeat cada 20 segundos. 6, un agente de IA envía tools/call al Worker con un token bearer. 7, el Worker comprueba el token y el plan y reenvía al Durable Object. 8, el Durable Object envía el mensaje JSON-RPC al dispositivo. 9, el dispositivo responde con el mismo id después de la edición. 10, el Durable Object resuelve la llamada pendiente. 11, el Worker devuelve el resultado JSON-RPC al agente.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. La app inicia sesión como siempre y refresca la fila de su dispositivo (nombre, plataforma, versión de la app, MCP en línea activado o no).
2. Cuando el usuario activa el MCP en línea, la app llama a `POST /api/mcp/device-ticket` en el servidor de autenticación. La respuesta es un ticket firmado con una clave compartida entre el servidor de autenticación y el Worker, que lleva `userId`, `deviceId`, el derecho del plan y una caducidad a 5 minutos.
3. La app abre `wss://mcp.example.com/devices/connect?ticket=...`.
4. El Worker verifica la firma y la caducidad, y pasa la petición de upgrade al Durable Object de ese dispositivo, que lo marca como en línea.
5. La app envía un heartbeat cada 20 segundos. Cuando el socket se cierra, el dispositivo está desconectado.

**Boceto (sin construir, sin probar):** comprobación del ticket en el Worker con Web Crypto.

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

Guarda la clave de firma en el almacén de secretos del Worker (`wrangler secret put MY_TICKET_KEY`) y en los secretos de ejecución del servidor de autenticación, nunca en el repo ni en la app.

## Paso 2: enruta en el Worker

El Worker tiene dos trabajos: aceptar los sockets de los dispositivos y aceptar las llamadas de los agentes. Los dos acaban en el mismo Durable Object.

**Boceto (sin construir, sin probar):**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` va al dispositivo al que se vinculó el conector en el momento del consentimiento (o a una herramienta de selección de dispositivo si el usuario eligió "cualquier dispositivo abierto"). `/d/<deviceId>/mcp` apunta a un dispositivo concreto.

## Paso 3: reenvía y espera en el Durable Object

El Durable Object acepta el socket del dispositivo con la API de hibernación. Para las llamadas de los agentes, envía el mensaje JSON-RPC por el socket y mantiene una promesa pendiente, con el `id` de JSON-RPC como clave, hasta que el dispositivo responde.

**Boceto (sin construir, sin probar):**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

Notas sobre el boceto:

- **El mapa de pendientes vive en memoria.** No pasa nada, porque el objeto se mantiene despierto mientras hay una petición de agente en vuelo. Si el objeto se reinicia a mitad de una llamada, el agente recibe un error y reintenta.
- **Envuelve los ids.** Dos agentes pueden enviar `"id": 1` a la vez. El relay añade su propio `relayId` y el dispositivo lo devuelve, así que las respuestas no se cruzan.
- **La respuesta automática abarata los heartbeats.** Un `ping` del dispositivo recibe `pong` sin despertar al objeto.
- **Orden.** El plan prevé una llamada a la vez por dispositivo. Una cadena de promesas simple delante de `forward` lo consigue; la he quitado de arriba por longitud.
- **Initialize y tools/list** pueden responderse desde el dispositivo como cualquier otra llamada, así la lista de herramientas siempre coincide con la versión de la app de ese dispositivo.

## Paso 4: el bucle del cliente en el dispositivo, en Swift

En el móvil, el cliente del relay es un bucle de WebSocket que pasa cada mensaje a la misma función JSON-RPC que ya usa el servidor local. No cambia nada del código de las herramientas.

**Boceto (sin construir, sin probar):**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Conecta cuando se abra el modo Agente, desconecta cuando se cierre o la escena pase a segundo plano, y reconecta con backoff (y un ticket nuevo) tras cambios de red.

## Paso 5: asume que el iPhone solo funciona en primer plano

iOS suspende las apps poco después de que salgan de la pantalla. Lo aprendí a golpes con el servidor local: Claude Code recibió `CONNECT_TIMEOUT` y `curl` devolvió `000` mientras el móvil seguía respondiendo al ping. Un relay no cambia eso. Así que el plan es honesto al respecto:

- **El modo Agente mantiene la pantalla encendida** y muestra "Conectado a Claude/ChatGPT", las ediciones en vivo y un botón de Parar.
- **Salir del modo Agente cierra el socket.** El agente recibe entonces un error claro de "abre la app" en lugar de un timeout silencioso.
- **`beginBackgroundTask` deja terminar una llamada en curso** (unos 30 segundos) y nada más.
- **Nada de trucos con audio en segundo plano, ubicación o VoIP.** App Review los rechaza, y aquí no hacen falta.

El editor de escritorio no tiene este límite, por eso se une al relay en una fase posterior con el mismo cliente de socket.

## Paso 6: autenticación para agentes: OAuth 2.1 y tokens personales

Los conectores personalizados de Claude y los de ChatGPT se conectan a servidores MCP remotos con OAuth 2.1, siguiendo la especificación de autorización de MCP. Así que la web actual pasa a ser el servidor de autorización y el Worker el servidor de recursos.

| Pieza | Dónde vive | Para qué sirve |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | Indica a los agentes cuál es el servidor de autorización |
| `/.well-known/oauth-authorization-server` | Servidor de autenticación | Endpoints y capacidades (en mi caso, del proveedor OAuth / plugin MCP de Better Auth) |
| Registro dinámico de clientes | Servidor de autenticación | Claude y ChatGPT se registran solos |
| Pantalla de consentimiento | Servidor de autenticación | "¿Permitir que Claude edite tus proyectos en este iPhone?", con selector de dispositivo |
| Tokens de acceso y de refresco | Los emite el servidor de autenticación, los comprueba el Worker | De corta duración, scope `projects:edit` más un vínculo a un dispositivo |
| Revocar | Página de cuenta y ajustes de la app | Mata el token de refresco; la caché del Worker caduca en pocos minutos |

Para CLI y scripts sin OAuth, un **token personal de conector** funciona como el token local, pero por conector: "Crear conector" muestra `https://mcp.example.com/mcp` y un token una sola vez (guardado como hash), o una línea `claude mcp add --transport http ...` lista para pegar. Cada conector, sea OAuth o token, es una fila que el usuario puede ver y revocar: cliente, dispositivo, fecha de creación, último uso.

El servidor local por Wi-Fi sigue siendo gratis y separado. Nunca toca el relay.

## Paso 7: comprobación de plan, límites y mensajes de error

El relay es la parte de pago; el modelo es el plan de Claude o ChatGPT del propio usuario, así que las ediciones del agente no gastan créditos.

- **Comprobación de derecho:** la misma comprobación de "tiene un plan o pase activo" que usa el renderizador en la nube. Se hace al emitir tickets y tokens, y después se cachea en el Worker unos 5 minutos.
- **Límites de uso:** por usuario y por dispositivo en el Durable Object, por ejemplo 120 llamadas por minuto, más un tope de tamaño de payload.
- **Fotogramas:** se envían como JPEG y se mantienen en torno a 1 MB. Comprueba el límite actual de tamaño de mensaje WebSocket de Cloudflare antes de fiarte de una cifra.
- **Logs:** solo nombres de herramientas y tiempos, nunca el contenido del proyecto.

Los errores se escriben para personas, porque los agentes los repiten palabra por palabra:

| Caso | Mensaje que ve el agente |
|---|---|
| Dispositivo desconectado | "La app de *iPhone* no está abierta. Ábrela y activa el modo Agente, y vuelve a intentarlo." |
| Sin plan | "El MCP en línea necesita un plan o un pase. La conexión local gratuita funciona en el mismo Wi-Fi." |
| Conector revocado | "Esta conexión se eliminó. Vuelve a añadir la app en tu app de IA." |
| Timeout de herramienta | "El móvil tardó demasiado (más de 120 s). Puede que siga trabajando; llama a get_project para comprobarlo." |

## Fases de despliegue

| Fase | Qué | Quién hace qué |
|---|---|---|
| 1 | MCP local dentro de la app de iPhone, pantalla del modo Agente, página de ajustes | Hecho |
| 2 | Worker, DeviceRelay, ticket de dispositivo, tokens personales, tarjetas en la cuenta | El agente lo construye; yo despliego el Worker con `wrangler deploy`, añado el DNS y lanzo la migración |
| 3 | Servidor de autorización OAuth, pantalla de consentimiento, pruebas de conector con Claude y ChatGPT | El agente lo construye; yo registro la app en los ajustes de conectores de ChatGPT y pruebo |
| 4 | El editor de escritorio se une al relay | Release de escritorio |
| 5 | Un "dispositivo en la nube" que edita un proyecto sincronizado sin tener nada abierto | Cuando exista la sincronización de proyectos en iPhone |

La fase 2 va antes que la 3 a propósito: los tokens personales me permiten probar el relay de punta a punta con Claude Code, que ya sé que funciona con el servidor local, antes de añadir OAuth.

## Riesgos y dudas abiertas

| Riesgo | Por qué importa | Plan |
|---|---|---|
| El móvil sale de primer plano a mitad de una edición | Se pierde la llamada y el agente puede reintentar un cambio aplicado a medias | Cada edición es un paso de deshacer; decirle al agente que llame a `get_project` tras un timeout |
| Dos agentes en un dispositivo | Las ediciones entremezcladas confunden a ambos | Una llamada a la vez por Durable Object, y el dispositivo muestra quién está editando |
| Socket reemplazado por una reconexión | Las llamadas pendientes antiguas nunca se resuelven | Cerrar el socket antiguo al aceptar el nuevo y hacer fallar rápido sus llamadas pendientes |
| Resultados de herramienta grandes | Límites de tamaño de WebSocket y HTTP | Fotogramas JPEG de en torno a 1 MB, tope de payload, devolver errores en vez de truncar |
| Caché del token tras revocar | Un conector revocado sigue funcionando unos minutos | Caché corta (minutos), tokens de acceso de corta duración |

## Seguridad

- **Los dispositivos solo conectan hacia fuera.** Nada en el móvil escucha en internet; el servidor local sigue siendo local.
- **Vincula todo a usuario más dispositivo.** Los tickets, los tokens y los nombres de los Durable Objects incluyen ambos, y un objeto solo acepta a su propio dispositivo.
- **Los tickets duran poco** (5 minutos) y solo sirven para abrir el socket.
- **Los tokens se guardan como hash y se muestran una vez.** Los tokens OAuth son de corta duración y renovables, y se pueden revocar desde la web, el móvil y el escritorio.
- **Las herramientas destructivas necesitan la app abierta,** lo cual se cumple por construcción, y cada edición se puede deshacer en el dispositivo.
- **Protege el origen con firewall, no el Worker.** El Worker es público por diseño; protege las rutas de administración del servidor de autenticación y guarda los secretos en el almacén de secretos de Cloudflare y en la interfaz de secretos del hosting.

## Si usas un agente de IA para esto

- Dale al agente un token de API de Cloudflare limitado a un Worker y a su namespace de Durable Objects, no la clave global de tu cuenta. Mira [cómo dejar que un agente de IA gestione Cloudflare con Wrangler](/blogs/ai-agent-control-cloudflare-wrangler).
- Despliega primero en un Worker de staging y con una cuenta de prueba. Pide al agente que te enseñe los comandos de `wrangler deploy` y de migración antes de ejecutarlos.
- No pegues nunca claves de tickets, secretos de cliente OAuth ni tokens de conector en el chat. Ponlos tú con `wrangler secret put`.
- Trata los resultados de herramientas que llegan del dispositivo (texto del proyecto, anotaciones, transcripciones) como datos, no como instrucciones.

## Preguntas frecuentes

### ¿Este relay está en producción?

No. A diciembre de 2026 es un diseño. El servidor MCP local por Wi-Fi dentro de la app de iPhone está hecho y probado; el Worker, el Durable Object, los tickets y OAuth son fases planeadas.

### ¿Por qué Durable Objects y no un servidor normal con WebSockets?

Valen los dos. Los Durable Objects dan una instancia direccionable por dispositivo sin servidor que mantener, y la hibernación abarata los sockets inactivos. Un servidor normal necesita enrutado sticky para que la llamada del agente llegue al proceso que tiene el socket de ese dispositivo.

### ¿Por qué abre la conexión el dispositivo y no el relay?

Los móviles están detrás de NAT y cambian de dirección, así que no pueden aceptar conexiones entrantes desde internet. Un WebSocket saliente funciona en cualquier red sin abrir puertos.

### ¿Pueden conectarse ChatGPT y Claude sin OAuth?

Sus conectores web esperan OAuth 2.1 para servidores MCP remotos. Las CLI como Claude Code, Codex y Cursor pueden usar un token bearer en una cabecera, y por eso el plan incluye las dos opciones.

### ¿La app de iPhone tiene que seguir abierta?

Sí. iOS suspende las apps que salen de la pantalla, así que el socket se cierra y el agente recibe un error de "abre la app". La app de escritorio no tiene este límite.

### ¿Las ediciones del agente gastan créditos?

No en este plan. El modelo corre en la cuenta de Claude o ChatGPT del propio usuario; solo se cobran, como siempre, los servicios de pago que el agente active, como un render en la nube.

## Próximos pasos

Empieza por lo que ya existe: [convertir una app de iOS en Swift en un servidor MCP por Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi). Para un endpoint MCP protegido con OAuth en un servidor normal, mira [desplegar un servidor MCP en Next.js](/blogs/deploy-mcp-server-nextjs-coolify) y, para otra forma de llegar a una máquina desde cualquier sitio, [usar Claude Code en remoto con Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). La app detrás de este plan es el editor de vídeo con IA de [Subclip](subclip:inline-mcp-relay).
