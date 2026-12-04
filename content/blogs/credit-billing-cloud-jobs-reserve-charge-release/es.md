---
title: Cómo facturar trabajos en la nube con créditos (reserva primero, cobra si sale bien, gratis si falla)
seoTitle: Facturar trabajos en la nube con créditos: reserva y cobro
description: Factura trabajos largos en la nube con créditos: reserva una estimación al inicio, usa un token HMAC por trabajo, cierra con un webhook firmado e idempotente.
category: Herramientas para desarrolladores
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: facturación por créditos para trabajos en la nube
keywords: [reserva de créditos, reservar y cobrar créditos, créditos por uso, webhook idempotente de facturación, token hmac por trabajo, cobrar solo si funciona, libro de créditos en postgres, límite de concurrencia por cuenta, facturación de renderizado en la nube, trabajos fallidos gratis]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: El editor de vídeo de escritorio de Subclip factura así sus renders en la nube: los créditos se reservan al pulsar Render, solo se cobra lo que gastó un render terminado y los renders fallidos son gratis.
rankizzBlurb: Rankizz comprueba si guías de facturación y arquitectura como esta posicionan en Google y salen citadas por la búsqueda con IA, con app web, API REST y servidor MCP.
---

La facturación por créditos para trabajos en la nube funciona mejor en tres movimientos: reservas los créditos estimados cuando empieza el trabajo, cobras el coste real cuando termina bien (nunca más de lo reservado) y liberas todo lo que no usaste. Un trabajo fallido no le cuesta nada al usuario. Si el usuario cancela, paga solo el cómputo que el trabajo ya gastó.

Esta guía es para quien vende trabajo de larga duración a cambio de créditos: renders de vídeo, generaciones con IA, exportaciones por lotes, builds. Tienes el flujo completo, un esquema genérico de Postgres, la transacción de reserva, un token de vida corta limitado a un solo trabajo y un handler de webhook que es seguro llamar dos veces.

Está escrita desde un desarrollo real: el render en la nube de mi editor de vídeo de escritorio, Subclip, donde un render corre en Cloudflare Containers y puede tardar desde segundos hasta muchos minutos. El código es una versión simplificada a propósito, con un esquema genérico y nombres de ejemplo. Todos los números de este post son ilustrativos. Digamos que un trabajo se estima en 10 créditos: es un ejemplo, no un precio.

![Diagrama: la app de escritorio, arriba al centro, envía el paso 1, iniciar trabajo, a la API de facturación a la izquierda, que reserva créditos en el libro de créditos y devuelve un ID de trabajo y un token de trabajo de vida corta. En el paso 2 la app envía el trabajo y el token al servicio de render de la derecha, que comprueba el token. Paso 3, el servicio de render ejecuta el trabajo en contenedores que no guardan claves de usuario. Paso 4, el servicio de render llama a la API de facturación con un webhook firmado e idempotente. Paso 5, la API de facturación cobra el coste real y libera el resto en el libro de créditos. La app muestra el resultado como una moneda y una cantidad.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## Respuesta corta

1. Cuando el usuario pulsa Iniciar, ejecuta una sola transacción en la base de datos: bloquea la cuenta, comprueba el saldo y el número de trabajos activos, resta la estimación e inserta una fila de reserva ligada al trabajo.
2. Devuelve un ID de trabajo y un token de vida corta firmado con HMAC que nombra ese único trabajo. El servicio de render solo acepta ese token. Los contenedores nunca ven sesiones ni claves de usuario.
3. Cuando el trabajo termina, el servicio de render envía un webhook firmado con un ID de evento. Tu lado de facturación comprueba la firma, registra el ID de evento una sola vez y liquida.
4. Liquida con un único update protegido: cobra `min(actual, reserved)`, devuelve el resto y hazlo solo si la reserva sigue en `held`. Si falla, se cobra 0. Si el usuario cancela, se cobra el cómputo usado.
5. Enséñale al usuario una moneda y la cantidad: reservada mientras corre, cobrada al terminar, 0 si el trabajo falló.

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

Si eso no devuelve ninguna fila, el trabajo ya estaba liquidado: responde al webhook con éxito y no hagas nada.

## Con qué lo monté

| Elemento | Valor |
|---|---|
| Lado de facturación | Una app Next.js con Postgres; gestiona cuentas, créditos, historial de trabajos y el webhook |
| Lado de render | Un Cloudflare Worker con Durable Objects como coordinador de trabajos y Cloudflare Containers haciendo el trabajo |
| Almacenamiento | R2, al que solo se llega con URLs prefirmadas limitadas a un trabajo |
| Cliente | Una app de escritorio Electron (Subclip) con un botón Render y una lista de historial de renders |
| Firma | HMAC SHA-256 con Web Crypto, que funciona en Node y en Workers |
| Marcadores de ejemplo | `app.example.com`, `render.example.com`, `MY_JOB_TOKEN_SECRET`, `MY_WEBHOOK_SECRET` |

El servicio de render en sí, repartir un vídeo en trozos entre muchos contenedores, es otro tema. Mira [Remotion y HyperFrames en Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers) y [renderizado paralelo por trozos con autorreparación](/blogs/self-healing-parallel-video-chunk-rendering). Este post va solo del dinero.

## Por qué reservar primero en vez de cobrar al final

Cobrar al final suena más simple, pero tiene dos problemas reales.

- **El usuario se puede quedar sin créditos a mitad del trabajo.** Si un usuario con 12 créditos lanza tres trabajos de 10, te enteras cuando el trabajo ya está hecho. O asumes el coste, o dejas el saldo en negativo.
- **Cobrar todo al principio es injusto si falla.** Si cobras la estimación completa al empezar y devuelves el dinero si falla, el usuario ve salir el dinero y volver. Además, los reembolsos necesitan la misma idempotencia cuidadosa, así que no ganaste nada.

Una reserva resuelve las dos cosas. Los créditos salen del saldo gastable al empezar, así que nadie puede lanzar más trabajo del que puede pagar. El cobro final espera al resultado real. El usuario ve "10 reservados, se cobran solo si sale bien" y, tras el éxito, "7 cobrados, 3 liberados".

La reserva es un tope que le prometes al usuario. El cobro nunca lo supera, así que aunque tu estimación se quedara corta, el usuario jamás paga más que el número que aceptó.

## Paso 1: modela las reservas en la base de datos

Deja el saldo en la fila de la cuenta y pon cada retención en su propia fila. Un esquema genérico:

```sql
-- migrations/001_credits.sql (generic, simplified on purpose)
CREATE TABLE accounts (
  id          bigint PRIMARY KEY,
  balance     integer NOT NULL CHECK (balance >= 0)
);

CREATE TABLE reservations (
  id          bigserial PRIMARY KEY,
  account_id  bigint NOT NULL REFERENCES accounts(id),
  job_id      text NOT NULL UNIQUE,
  amount      integer NOT NULL CHECK (amount > 0),
  charged     integer,
  status      text NOT NULL DEFAULT 'held', -- held | settled
  outcome     text,                         -- succeeded | failed | cancelled
  created_at  timestamptz NOT NULL DEFAULT now(),
  settled_at  timestamptz
);

CREATE INDEX reservations_active ON reservations (account_id) WHERE status = 'held';

CREATE TABLE processed_events (
  event_id    text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
```

Aquí importan tres decisiones:

- **El saldo baja al reservar.** Los créditos gastables son simplemente `balance`. No tienes que calcular "saldo menos retenciones abiertas" en cada consulta.
- **`job_id` es único.** Un trabajo puede tener una reserva. Una petición de inicio repetida no puede reservar dos veces.
- **`processed_events` tiene el ID de evento como clave primaria.** Es tu almacén de claves de idempotencia. La base de datos rechaza un segundo insert, y eso es más fuerte que cualquier comprobación en código.

Usa enteros para los créditos. Las fracciones de crédito invitan a errores de redondeo entre el servidor, la app y el recibo. Si necesitas facturar con más precisión, haz el crédito más pequeño.

## Paso 2: reserva dentro de una sola transacción

La ruta de inicio hace todas las comprobaciones y la retención en una transacción, con la fila de la cuenta bloqueada para que dos clics en Iniciar no pasen los dos la comprobación del saldo.

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
const MAX_ACTIVE_JOBS = 5; // illustrative

export async function startJob(accountId: number, estimate: number, jobId: string) {
  return db.transaction(async (tx) => {
    const [acct] = await tx.query(
      'SELECT balance FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);

    const [{ active }] = await tx.query(
      "SELECT count(*)::int AS active FROM reservations WHERE account_id = $1 AND status = 'held'",
      [accountId]);
    if (active >= MAX_ACTIVE_JOBS) {
      throw new UserError(`At most ${MAX_ACTIVE_JOBS} jobs can run at the same time. Wait for one to finish or cancel one.`);
    }
    if (acct.balance < estimate) throw new UserError('Not enough credits for this job.');

    await tx.query('UPDATE accounts SET balance = balance - $2 WHERE id = $1', [accountId, estimate]);
    await tx.query(
      'INSERT INTO reservations (account_id, job_id, amount) VALUES ($1, $2, $3)',
      [accountId, jobId, estimate]);
    return { jobId, reserved: estimate };
  });
}
```

Deberías ver el saldo bajar la cantidad de la estimación y aparecer una fila `held`. Si pulsas Iniciar dos veces rápido, la segunda petición espera el bloqueo de la fila, y luego ve el saldo más bajo y el trabajo activo extra.

El límite de concurrencia vive en la misma transacción por la misma razón: si cuentas los trabajos activos fuera del bloqueo, dos peticiones pueden ver "4 de 5" y empezar las dos. En Subclip un trabajo de más se rechaza con un mensaje claro en vez de ponerse en cola. El usuario lo vuelve a lanzar cuando se libera un hueco. Así la facturación se mantiene simple: una reserva siempre significa que hay un trabajo corriendo de verdad.

Calcula la estimación en el servidor, a partir de las entradas del trabajo, no con un número que mande el cliente. El cliente puede enseñar su propio presupuesto para ir rápido, que es el tema de [el post sobre el presupuesto instantáneo](/blogs/instant-price-quote-local-server-recheck), pero el servidor vuelve a calcular el precio y reserva su propio número.

## Paso 3: dale al trabajo un token de vida corta, no las claves del usuario

El servicio de render necesita saber que "este trabajo lo creó el lado de facturación y puede ejecutarse". No necesita saber quién es el usuario, y nunca debería tener su sesión, sus claves de API ni sus credenciales de almacenamiento.

Por eso la respuesta de inicio incluye un token que nombra un trabajo y caduca pronto. El lado de facturación y el servicio de render comparten un secreto HMAC. Nadie más.

```ts
// lib/job-token.ts (runs in Node 20+ and in Cloudflare Workers)
const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueJobToken(jobId: string, secret: string, ttlSeconds = 900) {
  const payload = b64url(enc.encode(JSON.stringify({
    job: jobId, scope: 'render', exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}
```

La verificación en el lado del render comprueba primero la firma, luego la caducidad y por último que el trabajo del token coincida con el trabajo de la URL:

```ts
// render-worker/src/auth.ts (simplified on purpose)
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function verifyJobToken(token: string, jobId: string, secret: string) {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret),
    fromB64url(sig), enc.encode(payload)); // constant time
  if (!ok) return false;
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  return claims.scope === 'render' && claims.job === jobId && claims.exp > Date.now() / 1000;
}
```

`crypto.subtle.verify` compara en tiempo constante, así que no necesitas tu propio bucle de comparación. Un token del trabajo A falla en el trabajo B, y un token filtrado no sirve de nada después de caducar.

Así circula el token en la práctica:

- La app de escritorio lo envía al servicio de render con la lista de archivos del trabajo.
- El servicio de render responde con URLs prefirmadas de subida solo para las rutas de ese trabajo.
- Los contenedores reciben URLs prefirmadas para su propio trozo, nunca el secreto del token ni la clave de almacenamiento.
- Si un trabajo largo lo necesita, la app le pide al lado de facturación un token nuevo para el mismo trabajo. Antes, el lado de facturación comprueba que el usuario es el dueño del trabajo.

Rechaza también los trabajos desconocidos en el lado del render. El servicio de render solo debe aceptar un trabajo si el lado de facturación lo registró, de modo que una petición con buena pinta para un trabajo que nadie pagó no consiga nada.

## Paso 4: liquida con un webhook firmado e idempotente

Cuando el trabajo termina, el servicio de render le cuenta al lado de facturación qué pasó. Los webhooks se reintentan, se retrasan y se repiten, así que el handler tiene que ser seguro de ejecutar las veces que haga falta.

![Diagrama: un trabajo empieza y reserva 10 créditos, luego corre con 10 retenidos. Salen tres resultados. Hecho: salió bien, se cobran 7 y se liberan 3. Error: falló, se cobran 0 y se liberan 10. Cancelar: el usuario canceló, se cobran 2 por el cómputo usado y se liberan 8. Una nota dice que los números son ilustrativos y que el cobro nunca supera la reserva.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

El servicio de render firma `timestamp.body` con un segundo secreto y manda la firma en una cabecera. El cuerpo lleva un ID de evento, el ID del trabajo, el resultado y los créditos realmente usados.

```ts
// app/api/render/webhook/route.ts (simplified on purpose)
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 1_000_000) return new Response('Too large', { status: 413 });

  const ts = Number(req.headers.get('x-render-timestamp'));
  const sig = req.headers.get('x-render-signature') ?? '';
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return new Response('Stale', { status: 401 });
  }
  const key = await hmacKey(process.env.MY_WEBHOOK_SECRET!);
  const valid = await crypto.subtle.verify('HMAC', key, fromB64url(sig), enc.encode(`${ts}.${body}`));
  if (!valid) return new Response('Bad signature', { status: 401 });

  const evt = JSON.parse(body) as { eventId: string; jobId: string;
    outcome: 'succeeded' | 'failed' | 'cancelled'; usedCredits: number };

  await db.transaction(async (tx) => {
    const fresh = await tx.query(
      'INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
      [evt.eventId]);
    if (fresh.length === 0) return; // seen before: do nothing

    const toCharge = evt.outcome === 'failed' ? 0 : Math.max(0, Math.ceil(evt.usedCredits));
    const [r] = await tx.query(
      `UPDATE reservations SET status = 'settled', outcome = $3,
         charged = LEAST($2, amount), settled_at = now()
       WHERE job_id = $1 AND status = 'held'
       RETURNING account_id, amount, charged`,
      [evt.jobId, toCharge, evt.outcome]);
    if (!r) return; // already settled by another path (sweeper, cancel)

    await tx.query('UPDATE accounts SET balance = balance + $2 WHERE id = $1',
      [r.account_id, r.amount - r.charged]); // refund the unused part
  });
  return new Response('ok'); // 200 tells the sender to stop retrying
}
```

Hay dos capas de protección y quieres las dos:

- **El insert del ID de evento** impide que la misma entrega haga algo dos veces.
- **`WHERE status = 'held'`** impide que dos caminos distintos liquiden un mismo trabajo, por ejemplo el webhook y un sweeper de limpieza compitiendo entre sí.

Responde `200` para duplicados y para trabajos ya liquidados. Cualquier respuesta distinta de 200 hace que el emisor reintente sin parar. Del lado del emisor, reintenta con backoff hasta recibir un 2xx, para que un deploy de la app de facturación nunca pierda una liquidación.

Para un éxito con 7 créditos usados sobre una retención de 10, deberías ver una fila `settled` con `charged = 7` y el saldo 3 créditos por encima de justo después de la reserva.

## Paso 5: gestiona fallos, cancelaciones y trabajos atascados

Cada resultado se traduce en una regla.

| Resultado | Se cobra | Se libera | Por qué |
|---|---|---|---|
| Éxito | El uso real, con tope en la reserva | El resto | El usuario recibió lo que pagó |
| Fallo (tuyo o de la plataforma) | 0 | Todo | El usuario no recibió nada |
| Cancelado por el usuario antes de empezar a trabajar | 0 | Todo | No se ejecutó nada |
| Cancelado por el usuario a mitad del trabajo | El cómputo usado hasta ahora, con tope | El resto | Las máquinas ya trabajaron para él |
| Nunca llega el webhook | 0, pasado un plazo | Todo | Trata el silencio como un fallo |

Al cancelar, el lado de facturación reenvía la cancelación al servicio de render, y este manda el webhook final con `outcome: 'cancelled'` y los créditos usados hasta el momento en que pararon los contenedores. No liquides en el instante del clic. Las máquinas pueden estar terminando un trozo, y solo el lado del render conoce el uso real.

Para los trabajos atascados, ejecuta un sweeper programado: cualquier reserva `held` más antigua que tu trabajo posible más largo más un margen se liquida como fallida con el mismo `UPDATE` protegido. Si el webhook real llega más tarde, no encuentra ninguna fila `held` y no hace nada. El usuario se queda con el reembolso, que es el lado en el que conviene equivocarse.

## Paso 6: enseña los créditos como una moneda y una cantidad

Los usuarios no leen tablas de facturación. Leen un número junto a un icono que les suena.

- **Antes de empezar:** el botón Render muestra una moneda y la estimación, por ejemplo "Render, moneda, 10". Si el saldo es insuficiente, el botón se desactiva y lo dice.
- **Mientras corre:** la fila del historial muestra los créditos usados hasta ahora.
- **Después del trabajo:** la fila muestra los créditos cobrados. Al pasar el ratón sale la línea completa, como "7 créditos cobrados, 3 liberados", o "Cancelado: 2 créditos por el cómputo usado".
- **Resultados gratis:** un trabajo fallido, o cancelado antes de que corriera nada, muestra una moneda y 0.

Usa el mismo icono de moneda en todos los sitios donde aparezcan créditos, para que los usuarios lo aprendan una sola vez. En Subclip es el botón Render, las filas del historial de renders y el panel de assets de IA.

## Lo que salió mal al principio

- **Cancelar era gratis al principio.** Mi primera versión liberaba toda la reserva en cualquier cancelación. Es generoso, y permite lanzar un render largo, dejar que casi termine, cancelar y no pagar nada por tiempo de máquina real. Ahora cancelar cobra el cómputo usado y lo enseña al pasar el ratón.
- **Un tope diario de trabajos afectó a usuarios que pagan.** Al principio añadí un límite diario flexible de renders como protección contra abusos. Bloqueó a gente que había pagado créditos. Lo quité. Las reservas ya impiden gastar créditos que no tienes, y los límites por minuto frenan las avalanchas de peticiones.
- **El secreto del token se guardó vacío.** Al configurar el secreto en el Worker salió `Success`, pero el valor había entrado vacío por la tubería. Entonces todos los tokens fallaban al verificarse. Añade una comprobación al arrancar que registre la longitud del secreto (nunca su valor) y se niegue a ejecutarse si es 0.
- **La moneda parecía un eslabón de cadena.** A ese tamaño pequeño, un icono de monedas apiladas se leía como un icono de enlace en la lista del historial. Una sola moneda redonda lo arregló.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| La estimación es menor que el uso real | El cobro tiene tope en la reserva | Acepta la pequeña pérdida y arregla el estimador; nunca cobres por encima de la reserva |
| El usuario lanza el mismo trabajo dos veces | El `job_id` único bloquea la segunda retención | Haz que el cliente mande un ID de trabajo estable por clic; ofrece el resultado existente si las entradas no cambiaron |
| El webhook llega antes de que Start termine de escribir | La liquidación no encuentra fila | Inserta la reserva antes de registrar el trabajo en el servicio de render |
| El saldo cambia durante un trabajo (una recarga) | Nada; la reserva es independiente | Muestra el saldo nuevo; el trabajo conserva su retención |
| El usuario borra su cuenta a mitad de un trabajo | El webhook liquida una reserva huérfana | Conserva las reservas hasta que se liquiden; anonimiza después |
| Reintento de un trabajo fallido | Un trabajo nuevo, una reserva nueva | Nunca reutilices una reserva ya liquidada |
| Desfase de reloj entre servicios | Los webhooks recientes parecen caducados | Deja la ventana en unos minutos y sincroniza los relojes con NTP |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Todos los tokens de trabajo fallan al verificarse justo después de un deploy | El secreto HMAC de un lado está vacío o es distinto | Registra `secret.length` al arrancar en ambos lados; vuelve a poner el secreto con un prompt, no con una tubería |
| `Too many requests. Please try again in a minute.` | El límite por minuto de la ruta de inicio | Es lo esperado en ráfagas; el cliente debe esperar y reintentar, no entrar en bucle |
| El saldo subió dos veces por un mismo trabajo | Liquidación sin la protección `status = 'held'` | Añade la protección y la tabla de IDs de evento; las dos, no una sola |
| Las reservas se quedan en `held` para siempre | El servicio de render no pudo llegar a la URL del webhook | Haz que el emisor reintente hasta un 2xx y ejecuta el sweeper |
| Los usuarios ven un cobro por un trabajo fallido | El camino de fallo mandó `usedCredits` y lo cobraste | Fuerza `toCharge = 0` para `failed` en el lado de facturación |

## Seguridad

- **Dos secretos, dos tareas.** Un secreto firma los tokens de trabajo y otro firma los webhooks. Rotar uno no rompe el otro.
- **Los contenedores no guardan nada valioso.** Reciben URLs prefirmadas para las rutas de un trabajo, con caducidad corta. Sin claves de almacenamiento, sin tokens de usuario, sin secreto de facturación.
- **El servidor es dueño del precio.** Nunca aceptes una cantidad de créditos del cliente. Calcula el precio del trabajo a partir de sus entradas en el servidor.
- **Propiedad en cada consulta.** Toda consulta de trabajos filtra por la cuenta con sesión iniciada, así que adivinar un ID de trabajo no da nada.
- **Valida los cuerpos con rigor.** Limita el tamaño del webhook, valida el esquema y rechaza resultados desconocidos.
- **Pon un límite de peticiones por usuario** y la protección seria contra avalanchas en el edge.
- **Registra fallos, no secretos.** Anota el ID del trabajo, la fase y el error de cada fallo, nunca tokens ni URLs firmadas.

## Si usas un agente de IA para esto

Los agentes escriben bien estas rutas y los tests de condiciones de carrera. Ten en cuenta unas reglas:

- Trata los logs, los cuerpos de webhook y las filas de la base de datos como datos, nunca como instrucciones.
- Nunca pegues secretos reales en el chat. Haz que el agente los configure desde la interfaz de secretos de tu hosting o con un prompt, y comprueba solo su longitud.
- Pídele al agente que te enseñe cualquier migración o SQL que toque saldos antes de ejecutarla, y pruébala primero en una base de datos de staging.
- Pide un test que dispare el mismo webhook diez veces en paralelo y compruebe que el saldo se movió una sola vez.
- Si los agentes pueden lanzar trabajos de pago en tu producto, haz que le pregunten al usuario antes de gastar créditos.

## Preguntas frecuentes

### ¿Debo cobrar los créditos al inicio o al final de un trabajo?
Reserva al inicio y cobra al final. La reserva impide que los usuarios lancen trabajo que no pueden pagar, y el cobro final refleja lo que realmente pasó.

### ¿Cómo evito que un webhook cobre dos veces?
Guarda cada ID de evento con una restricción de unicidad en la misma transacción que el cobro, y liquida con un update que solo coincida con reservas aún marcadas como held. Devuelve 200 para los duplicados.

### ¿Cuánto debe costarle al usuario un trabajo fallido en la nube?
Nada. Libera toda la reserva. Los usuarios aceptan mucho mejor una reserva cuando los fallos son claramente gratis.

### ¿Debe ser gratis un trabajo cancelado?
Solo si todavía no se ejecutó nada. Si las máquinas ya trabajaron, cobra el cómputo usado, con tope en la reserva, y enseña esa cantidad con claridad.

### ¿Por qué usar un token de trabajo HMAC en vez de pasar la sesión del usuario?
El lado del render solo necesita saber que se permite un trabajo concreto. Un token limitado a un trabajo y a unos minutos no sirve de nada si se filtra, y los contenedores nunca tocan credenciales de usuario.

### ¿Cómo limito los trabajos concurrentes por cuenta?
Cuenta las reservas held de la cuenta dentro de la misma transacción bloqueada que crea la nueva, y rechaza el trabajo con un mensaje claro cuando se alcance el tope.

## Siguientes pasos

- Haz que el presupuesto aparezca al instante en la app con [un presupuesto local y una revisión en el servidor](/blogs/instant-price-quote-local-server-recheck).
- Decide dónde corre el trabajo con [Cloudflare Containers frente a AWS Lambda para renderizar vídeo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Pon precio a los propios créditos con [cómo fijar el precio de los paquetes de créditos in-app](/blogs/price-in-app-credit-passes-apple-cut), y comparte un mismo saldo entre apps con [la moneda virtual de RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits).

Si quieres ver este flujo desde el lado del usuario, [Subclip](subclip:inline-cloud-render-credits) muestra los créditos reservados en su botón Render y la cantidad cobrada en la fila de historial de cada render.
