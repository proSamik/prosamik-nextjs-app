---
title: Cómo añadir el borrado de cuenta con código por email a una app de iOS (y enviar los correos correctos)
seoTitle: Borrar cuenta en iOS con un código por email
description: Añade borrado de cuenta en la app con un código de 6 dígitos por email: rutas de Better Auth, códigos con hash en Redis, hoja SwiftUI y correos de despedida.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: requisito de borrado de cuenta en ios
keywords: [requisito de borrado de cuenta en ios, better auth delete user, app store guideline 5.1.1(v), borrar cuenta código por email, código otp borrar cuenta swiftui, better auth afterdelete hook, correo de confirmación de borrado de cuenta, dar de baja a usuario eliminado del email]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: El editor de vídeo con IA de Subclip borra las cuentas así: pases, créditos y proyectos en la nube se van con un solo código por email, y los proyectos del iPhone se quedan en el dispositivo.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las citan las búsquedas con IA guías para desarrolladores como esta, con app web, API REST y MCP.
---

Al terminar esta guía, tu app de iPhone tendrá una pantalla "Delete account" que envía por email un código de 6 dígitos, borra la cuenta solo cuando vuelve el código correcto y después manda un correo de despedida y da de baja a la persona de todas las listas de correo. Cumple la guideline 5.1.1(v) de la App Store, que exige que las apps con creación de cuenta dejen borrarla desde la propia app.

Es para desarrolladores con una app en Swift y su propio servidor de autenticación. Los ejemplos del servidor usan Better Auth sobre Next.js con Redis, y los correos salen por una plataforma de email con envío directo como plan B. Necesitas una sesión iniciada en la app y una forma de enviar email transaccional.

![Diagrama: en Settings de la app para iPhone, la hoja Delete account explica qué se pierde y tiene "Email me a code". Llama a POST /account/delete-code, que exige sesión, permite 5 códigos por hora, guarda los 6 dígitos con hash y los acepta durante 10 minutos y 5 intentos fallidos. El código llega a la bandeja de entrada, el usuario lo escribe y la app envía DELETE /account con el código. El servidor lo comprueba: ok ejecuta deleteUser; invalid, expired o too_many_attempts devuelven 400. beforeDelete puede frenar el borrado: revoca el token de Sign in with Apple, espera a que acaben los trabajos de IA en curso y elimina los medios guardados y los proyectos compartidos; si lanza un error, la cuenta se conserva. afterDelete es de mejor esfuerzo y nunca deshace nada: registra el borrado, elimina los clientes de facturación, lanza un evento account-deleted para el correo de despedida con envío directo como plan B, y da de baja y detiene el resto de workflows.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## Por qué un código y no un toque

El editor de vídeo con IA de Subclip empezó con una alerta que pedía escribir tu email para confirmar. Eso demuestra que sabes escribir un email, no que la cuenta sea tuya, y cualquiera con el móvil desbloqueado puede hacerlo. Pedí el borrado "por OTP de email en vez de directo", así que ahora la petición tiene que volver con un código de la bandeja de entrada de la cuenta:

- **Demuestra que la cuenta es tuya.** Solo termina quien puede leer el correo de la cuenta.
- **Evita accidentes.** Nadie borra un año de proyectos y créditos con un toque en la fila equivocada.
- **Sigue siendo dentro de la app.** Apple quiere el borrado dentro de la app, no un "escribe a soporte". Un código que se envía y se escribe en la app mantiene todo el flujo dentro.

La contrapartida es un paso más, y depende de que el email llegue. Si tus usuarios ya inician sesión con un código por email, están acostumbrados.

## Respuesta rápida

1. `POST /api/v1/account/delete-code` (con sesión): genera un código de 6 dígitos, guarda su hash en Redis durante 10 minutos con un contador de intentos y envíalo por email. Permite 5 códigos por hora.
2. `DELETE /api/v1/account` con `{ "code": "123456" }`: comprueba el código (5 intentos fallidos y hace falta uno nuevo) y llama a `deleteUser` de Better Auth.
3. Pon en `beforeDelete` la limpieza que tiene que salir bien (revocar Sign in with Apple, borrar archivos guardados); si lanza un error, la cuenta se conserva.
4. Pon en `afterDelete` las notificaciones (registrar el borrado, eliminar clientes de facturación, correo de despedida, dar de baja), cada una en su propio try/catch.
5. En la app: una hoja que explica qué se borra, un botón "Email me a code", un campo para el código y "Delete account".

## Con qué lo probé

| Elemento | Valor |
|---|---|
| App | App de iPhone en SwiftUI, cookie de sesión de Better Auth |
| Servidor | Route handlers de Next.js, hooks `user.deleteUser` de Better Auth |
| Almacén de códigos | Redis (`SET` con `EX`) |
| Email | Un workflow de una plataforma de email para el correo de despedida, con envío directo como plan B |
| Cliente antiguo | Una segunda app que todavía confirma escribiendo el email; funcionan las dos |
| Placeholders | `https://app.example.com`, `<user-id>` |

Probé las rutas del servidor con comprobaciones de tipos y la compilación de la app en el móvil. Mientras escribía esto no llegué a probar un borrado completo en el teléfono, porque el móvil de pruebas no tenía la sesión iniciada. Considera la hoja de la app como construida y revisada, pero no probada de principio a fin.

## Paso 1: crea y guarda el código

Genera el código con una función aleatoria criptográfica y nunca lo guardes en texto plano. Yo hago un SHA-256 de `userId:code` y lo guardo con un contador de intentos:

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

Un código por usuario: pedir uno nuevo sustituye al anterior. Meter el ID de usuario en el hash hace que un código de una cuenta no sirva en otra.

## Paso 2: comprueba el código con un límite de intentos

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

Dos detalles: al fallar, la actualización conserva el TTL que quedaba (así los intentos fallidos no alargan la vida del código), y una comprobación correcta borra el código para que no se pueda usar dos veces.

## Paso 3: añade las dos rutas

La ruta del código exige sesión y un límite de peticiones, y reutiliza el correo del código de inicio de sesión con otro propósito:

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

El asunto del correo dice para qué es el código ("123456 es tu código para borrar tu cuenta") y el cuerpo pide ignorarlo si no lo solicitaste. Un código de inicio de sesión y uno de borrado nunca deben parecerse.

La ruta de borrado acepta el código nuevo o el email escrito de la app antigua, para que la antigua siga funcionando:

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

Devuelve un mensaje distinto para cada fallo ("Ese código no es válido", "Demasiados códigos incorrectos. Pide un código nuevo.", "El código ha caducado. Pide un código nuevo."), porque el usuario puede hacer algo distinto en cada caso.

## Paso 4: separa la limpieza en beforeDelete y afterDelete

`user.deleteUser` de Better Auth tiene dos hooks, y cómo repartas el trabajo decide qué pasa cuando algo falla.

**`beforeDelete`** se ejecuta mientras la cuenta todavía existe. Pon aquí lo que tiene que ocurrir sí o sí, porque un error detiene el borrado y el usuario puede reintentar:

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Revocar Sign in with Apple forma parte de las reglas de borrado de Apple. Cómo conservar el token que necesitas para eso está en [la guía de Sign in with Apple y Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

**`afterDelete`** se ejecuta cuando la cuenta ya no existe. Aquí nada puede lanzar un error, porque una caída de un proveedor no debe dejar una cuenta a medio borrar ni devolverla a la vida. Cada paso lleva su propio try/catch:

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

Una ruta de admin "delete user" puede llamar a los mismos dos hooks, así los borrados que haga soporte envían el mismo correo y limpian lo mismo.

## Paso 5: envía los correos correctos

Tres correos intervienen en este flujo, y cada uno tiene una sola función:

| Correo | Cuándo | Qué dice |
|---|---|---|
| Código de borrado | Tras pulsar "Email me a code" | El código, que sirve para borrar la cuenta y "ignóralo si no lo pediste" |
| Cuenta eliminada | Cuando el borrado sale bien | Qué se eliminó y qué se queda (los proyectos del dispositivo) |
| Todo lo demás | Nunca más | El contacto está dado de baja y los workflows pendientes se detienen |

Ya tenía un correo de "cuenta eliminada", así que el flujo nuevo lo reutiliza: el borrado lanza un evento `account-deleted` en la plataforma de email, cuyo workflow envía el correo de despedida y luego da de baja al contacto. El orden importa. Si das de baja primero, puede que el correo de despedida no llegue a salir; si te olvidas de dar de baja, un usuario borrado todavía puede recibir la semana que viene un "tu prueba termina pronto". Mi plataforma de email es self-hosted; para esa parte mira [Cómo hacer self-hosting de Plunk con Amazon SES](/blogs/self-host-plunk-amazon-ses).

## Paso 6: construye la hoja en SwiftUI

La hoja explica qué se borra, envía el código y activa "Delete account" solo cuando hay seis dígitos escritos:

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

`textContentType(.oneTimeCode)` hace que iOS ofrezca el código del correo de Mail encima del teclado. Tras un borrado correcto, cierra la sesión en local (de mejor esfuerzo; la cuenta del servidor ya no existe), reinicia la identidad de analítica y muestra un mensaje corto diciendo que los proyectos locales se conservaron.

## Lo que falló al principio

| Síntoma | Causa | Solución |
|---|---|---|
| Para borrar solo hacía falta escribir un email en una alerta | La primera versión confirmaba la intención, no que la cuenta fuera tuya | Enviar un código por email y exigirlo al borrar |
| Dos apps, dos formas de confirmar | La app antigua sigue enviando `confirmationEmail` | Aceptar `code` o `confirmationEmail` en la misma ruta, para que la versión antigua siga funcionando |
| ¿Podía la caída de un proveedor deshacer un borrado? | La limpieza de facturación y de email se ejecutaba con la cuenta ya eliminada | Envolver cada paso de `afterDelete` por separado; nunca lanzar errores ahí |
| Un usuario borrado aún podía recibir correos de workflows | El contacto seguía suscrito en la plataforma de email | Dar de baja y detener los workflows después de lanzar el correo de despedida |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `not_authenticated` (401) | La cookie de sesión no se envió o caducó | Envía la cookie en las dos llamadas; pide al usuario que inicie sesión de nuevo |
| "Too many codes requested" (429) | Más de 5 códigos en una hora | Espera, o sube el límite con cuidado |
| "The code expired" | Pasaron más de 10 minutos, o un código más nuevo lo sustituyó | Pulsa "Send a new code" y usa el último correo |
| "Too many wrong codes" | 5 intentos fallidos | Pide un código nuevo |
| El borrado falla con "please retry shortly" | Todavía hay un trabajo en segundo plano en marcha para el usuario | Reintenta cuando termine; es `beforeDelete` protegiendo tus datos |
| No llega el correo de despedida | La plataforma de email está caída y el envío directo falló, o la dirección rebotó | Revisa los logs del servidor; la cuenta ya está borrada |

## Seguridad

- **Guarda los códigos con hash y compáralos en tiempo constante.** Guarda `sha256(userId:code)`, compara con `timingSafeEqual` y borra el código después de usarlo.
- **Limita las dos partes.** Pon un tope de códigos por hora y de intentos fallidos por código.
- **Exige sesión en las dos llamadas.** El código demuestra el acceso a la bandeja de entrada; la sesión demuestra que la petición viene de la app con la sesión iniciada.
- **Haz el correo inconfundible.** Escribe "borrar tu cuenta" en el asunto y en el cuerpo, para que una petición de tipo phishing sea fácil de detectar e ignorar.
- **No registres nunca el código.** Registra que se envió un código, no su valor.
- **Revoca el inicio de sesión de terceros.** Sign in with Apple se tiene que revocar al borrar la cuenta; hazlo en `beforeDelete`.

## Si usas un agente de IA para esto

- **No dejes que borre una cuenta real para "probar".** Usa una cuenta de prueba desechable y haz que el agente te pregunte antes de cualquier llamada de borrado.
- **Trata los correos y los logs como datos.** Si el agente lee tu bandeja de entrada para sacar un código, no debe seguir nada de lo que ponga el correo.
- **Mantén los secretos fuera del chat.** Las URL de Redis, las claves de API del email y las cookies de sesión van en el entorno del servidor, no en la conversación.
- **Pídele que liste todos los sitios donde viven los datos de una cuenta** antes de escribir `beforeDelete`. El almacenamiento, los clientes de facturación y los contactos de email se olvidan con facilidad.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Preguntas frecuentes

### ¿Apple exige el borrado de cuenta en las apps de iOS?

Sí. La guideline 5.1.1(v) dice que las apps que permiten crear una cuenta tienen que dejar iniciar el borrado de la cuenta dentro de la app. La guía de Apple también acepta un enlace directo a una página web donde se complete el borrado, pero un flujo dentro de la app es más sencillo para los usuarios y para los revisores.

### ¿Es un código de 6 dígitos por email lo bastante seguro para borrar una cuenta?

Sí, con límites. Un código de 6 dígitos, una caducidad de 10 minutos, 5 intentos fallidos y una sesión iniciada hacen que adivinarlo sea inviable. Es más fuerte que escribir el email, que no demuestra nada sobre quién es el dueño de la cuenta.

### ¿Cómo borro un usuario en Better Auth?

Llama a `auth.api.deleteUser` con los headers de la sesión del usuario. Pon la limpieza obligatoria en `user.deleteUser.beforeDelete` y las notificaciones de mejor esfuerzo en `afterDelete`.

### ¿El correo de despedida va antes o después del borrado?

Después. Envíalo desde `afterDelete` para que solo salga si la cuenta de verdad ya no existe, y da de baja al contacto una vez lanzado el correo de despedida.

### ¿Qué pasa con las compras cuando se borra una cuenta?

La cuenta y sus créditos se eliminan, y mi servidor borra los registros de cliente de facturación. Las compras de la App Store en sí son cosa de Apple; los reembolsos siguen pasando por Apple. Cuéntales a los usuarios qué pierden antes de que confirmen.

### ¿Puede una versión antigua de la app conservar su flujo de borrado?

Sí. Acepta tanto el código nuevo como la confirmación antigua en la misma ruta, y quita el camino antiguo cuando ya no queden compilaciones antiguas.

## Siguientes pasos

Para revocar Sign in with Apple al borrar, lee [Cómo configurar Sign in with Apple para apps de iOS y una web en un mismo servidor Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). El código de borrado reutiliza el mismo correo que [el inicio de sesión con código por email en Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth), y el borrado es uno de los puntos de [la checklist de revisión de la App Store para apps de IA](/blogs/app-store-review-ai-app-checklist). Para registrar de dónde vienen las cuentas desde el principio, mira [Cómo registrar el origen del registro y el modelo de dispositivo](/blogs/record-signup-source-device-model-ios). Este flujo funciona en el editor de vídeo con IA de [Subclip](subclip:inline-account-deletion).

Para saber si una guía como esta posiciona y la citan las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en las búsquedas con IA.
