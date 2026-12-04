---
title: Cómo añadir inicio de sesión con código por email (OTP) a una app de iOS con Better Auth (y por qué los magic links no funcionan en apps)
seoTitle: Inicio de sesión con código por email en iOS con Better Auth
description: Login sin contraseña con código por email en una app SwiftUI con Better Auth: tipo sign-in, una cuenta web y app, sesión en Keychain y código para App Review.
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth email otp
keywords: [better auth email otp, login sin contraseña app ios, magic link vs otp móvil, inicio de sesión con código por email swiftui, better auth emailotp tipo sign-in, autocompletar código de un solo uso ios, cuenta demo app review otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: La app de iPhone de Subclip inicia sesión con un código de 6 dígitos por email contra el mismo servidor de Better Auth que la web, así que los pases y los créditos siguen a una sola cuenta.
rankizzBlurb: Rankizz mide si tus guías de autenticación y de App Store posicionan en Google y si las citan los buscadores con IA, con una app web, una API REST y MCP.
---

Con esta guía, una app de iPhone inicia sesión con un código de 6 dígitos enviado por email, sin contraseña y sin redirigir a la web, contra el mismo servidor de Better Auth que ya usa tu sitio. La web sigue con su magic link. Los dos caminos acaban en la misma cuenta, así que las compras y los créditos van con la persona.

## Respuesta rápida

1. Activa el plugin `emailOTP` de Better Auth y haz que `sendVerificationOTP` envíe un email cuando `type === "sign-in"`. De fábrica, mi servidor solo mandaba códigos para `email-verification`, así que las peticiones de inicio de sesión devolvían `{"success":true}` y no llegaba nada.
2. En la app, llama a `POST /api/auth/email-otp/send-verification-otp` con `{ email, type: "sign-in" }` y luego a `POST /api/auth/sign-in/email-otp` con `{ email, otp }`.
3. Guarda la cookie de sesión en el Keychain y refresca la sesión al abrir la app.
4. Usa `.textContentType(.oneTimeCode)` y un teclado numérico para que iOS ofrezca el código encima del teclado.
5. Deja la web con magic links. Un magic link se abre en el navegador que atienda el toque, así que dentro de una app inicia sesión en Safari, no en la app.
6. Para App Review, dale a un email de revisión un código fijo, definido por un admin, con `generateOTP`. Se sigue enviando por email, se sigue bloqueando tras tres intentos fallidos y la cuenta no guarda nada valioso.

![Diagrama: la app de iPhone envía el email con type sign-in al servidor de Better Auth, el generateOTP del servidor devuelve un código de admin para el email de revisión o un código aleatorio de seis dígitos para todos los demás, sendVerificationOTP envía el código por email, el usuario lo escribe o lo autocompleta, la app envía email y otp a sign-in/email-otp y recibe una cookie de sesión que se guarda en el Keychain. La web mantiene su magic link, porque un enlace inicia sesión en el navegador que lo abra.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## Por qué un código y no un magic link ni una contraseña

Mi web ya iniciaba sesión con magic link: escribes tu email, haces clic en el enlace y listo. Lo obvio era reutilizarlo en la app. Una revisión del código del servidor me dio dos razones por las que no iba a funcionar:

- **El enlace inicia sesión en el sitio equivocado.** La persona toca el enlace en Mail. iOS lo abre en Safari, Safari visita la URL de verificación y es Safari quien recibe la cookie de sesión. La app nunca se entera. Se puede arreglar con universal links y un callback propio, pero es frágil y depende de qué app de correo use cada persona.
- **El camino del código estaba a medio hacer.** El servidor ya tenía el plugin `emailOTP`, pero su callback `sendVerificationOTP` solo mandaba correo para `email-verification`. Una petición de inicio de sesión salía bien y no se enviaba nada.

El agente sugirió primero volver al email y la contraseña, como funciona en producción mi otra app, Viral Captions. Le dije que no: "contraseña en el móvil no, quédate con el código por email". Un código es un solo campo, no se puede reutilizar como una contraseña y iOS lo autocompleta desde Mail. Así que el arreglo fueron unas pocas líneas en el servidor, no un sistema de login nuevo.

| Método | En una app nativa | Mi veredicto |
|---|---|---|
| Magic link | Se abre en el navegador que atiende el toque, así que inicia sesión el navegador | Para la web |
| Email y contraseña | Funciona, pero añade una contraseña que guardar, restablecer y que se puede filtrar | No en móvil |
| Código por email (OTP) | Se queda dentro de la app; el autocompletado lo lee de Mail | Lo uso en la app |
| Apple y Google | Hojas nativas con ID tokens | Se añaden después, encima del campo de email |

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Servidor | Next.js con Better Auth 1.6.23, Postgres con Drizzle, desplegado en Coolify |
| Plugins | `emailOTP` (6 dígitos, 600 s, `resendStrategy: "reuse"`), `magicLink` para la web, `bearer`, `admin` |
| Email | Un servicio de email transaccional, remitente `noreply@` en el dominio de la app |
| App | SwiftUI, el cliente Swift de Better Auth con su plugin de email OTP, URL base `https://app.example.com` |
| Marcadores de posición | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## Paso 1: haz que el servidor envíe códigos de inicio de sesión

El plugin `emailOTP` de Better Auth maneja tres tipos de código: `sign-in`, `email-verification` y `forget-password`. Tu callback `sendVerificationOTP` decide a cuáles se les manda un email. El mío solo trataba uno:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

El arreglo es una rama más, con un texto de email distinto para que nadie lea "Verifica tu email" cuando en realidad está iniciando sesión:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

Solo la app pide `type: "sign-in"`, así que el flujo de magic link de la web no cambia en absoluto. Eso respondió la pregunta que le hice después al agente ("este código por email está pensado para la app, ¿no? ¿para la web tengo otro?"): sí, la web mantiene su enlace y los dos llegan a la misma cuenta.

Un apunte sobre la plantilla del email: el asunto y el cuerpo ya usan el texto de inicio de sesión, pero el pie sigue diciendo que se envió "para verificar tu cuenta". Es cosmético y sigue en mi lista de pendientes.

## Paso 2: despliega y prueba con curl antes de tocar la app

Prueba el servidor con las mismas peticiones exactas que enviará la app. Mi despliegue en Coolify tardó unos 30 minutos, así que probé desde la terminal en cuanto terminó:

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

Deberías ver `{"success":true}` y, en pocos segundos, un email cuyo asunto es el código. Luego inicia sesión con él, guardando la cookie en un archivo:

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

Deberías ver el objeto del usuario y después una sesión. Cierra la sesión y borra el archivo de la cookie al terminar. Yo usé un buzón que el agente podía leer a través de un servidor MCP de correo, así que encontró el código él solo, inició sesión, comprobó el endpoint de facturación que la app lee a continuación y cerró la sesión otra vez. La cuenta ya existía, así que no se creó nada nuevo.

Si recibes `{"success":true}` y no llega ningún email, estás en el mismo estado en el que estaba mi servidor: el callback no trata `sign-in`.

La cabecera `Origin` importa si tu servidor comprueba orígenes: añade el esquema de la app (aquí `myapp://`) a `trustedOrigins` de Better Auth, la misma lista que ya usan tus callbacks de escritorio o móvil.

## Paso 3: pide y verifica el código en SwiftUI

El cliente Swift de Better Auth tiene un plugin de email OTP, así que el código de la app es corto:

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` crea la cuenta en el primer inicio de sesión, así que no hace falta una pantalla de registro aparte. Si quieres que solo puedan entrar los usuarios que ya existen, pon `disableSignUp: true` en el plugin.

## Paso 4: crea la pantalla del código con autocompletado

iOS lee el código de un solo uso de un email reciente de Mail y lo ofrece encima del teclado, pero solo en un campo marcado como código de un solo uso:

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

Mi pantalla dibuja seis casillas sobre un campo oculto, envía sola al sexto dígito, muestra una cuenta atrás corta antes de "Enviar un código nuevo" y tiene "Usar otro email". Debajo del campo de email pone "Te enviaremos un código de 6 dígitos por email. Sin contraseña." Esa sola línea quita casi todas las dudas del tipo "¿dónde está mi contraseña?".

## Paso 5: guarda la sesión en el Keychain

Better Auth inicia sesión con una cookie de sesión. El cliente Swift la guarda en el Keychain y, al abrir la app, solo le pide la sesión al servidor si existe una cookie:

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

El reintento está por una razón real: en arranques lentos, la primera petición de sesión a veces volvía vacía, y con un solo intento se desconectaba a gente que tenía una cookie válida. Para cualquier otra petición que tu app haga a tu servidor, envía la misma cookie en una cabecera `cookie`.

## Paso 6: dale a App Review una forma de entrar

Esta fue la parte que me costó tres intentos. La app no tiene contraseñas y el revisor de Apple necesita iniciar sesión. Los campos "Sign-in required" de App Store Connect son un nombre de usuario y una contraseña.

| Versión | Qué hacía | Qué pasó |
|---|---|---|
| 1 | Un código fijo para un email de revisión, definido en variables de entorno del servidor y escrito en App Store Connect | Lo rechacé: "los revisores pueden ver el otp en su buzón, así que no lo pongas aquí, si no cualquiera podría hackear mi app" |
| 2 | Lo revertí. Las notas de revisión le decían al revisor que entrara con cualquier email que pudiera leer | Simple, pero App Review espera credenciales que funcionen en los campos de inicio de sesión |
| 3 | Una tarjeta solo para admins en la página de cuenta de la web: un email, un código de 6 dígitos que puedes cambiar, copiar o desactivar | Construida: "como el equipo de Apple necesita contraseña, añade [el email de revisión] como usuario de prueba ... así, si en el futuro quiero, puedo cambiarlo" |

Lo que me hizo cambiar de opinión fueron los campos de inicio de sesión. Apple pide credenciales, no instrucciones, y un revisor que no puede entrar rechaza la build. Así que la pregunta dejó de ser si tener un código fijo y pasó a ser cómo hacerlo lo bastante seguro.

![La tarjeta de inicio de sesión para App Review, solo para admins, en la página de cuenta de la web: explica que, para esos emails, el inicio de sesión con código por email de las apps de iPhone acepta el código fijo de 6 dígitos de abajo y que se sigue enviando por email. Los campos de email y de código aparecen difuminados, con botones de refrescar y Guardar.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth te deja elegir el código con `generateOTP`. Devuelve un string para usarlo, o `undefined` para obtener el código aleatorio de siempre:

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` es síncrono, pero las cuentas de revisión viven en una tabla de la base de datos. Por eso un hook `before` las carga en una pequeña caché justo antes de emitir un código:

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

Los límites que hacen que esto sea aceptable:

- **Un solo email.** Cualquier otra dirección recibe un código aleatorio, igual que antes.
- **Se sigue enviando por email.** El código de revisión llega a ese buzón como cualquier otro, así que el camino normal sigue funcionando.
- **Se puede rotar sin desplegar.** Cambiarlo o desactivarlo en la tarjeta de admin se aplica en un minuto.
- **Los límites normales siguen activos.** Better Auth permite tres intentos fallidos por código (`allowedAttempts` vale 3 por defecto) y limita cada ruta de OTP a tres peticiones cada 60 segundos por defecto.
- **Nada valioso en la cuenta.** Cualquiera que conozca el email y el código puede entrar, así que solo guarda créditos de bienvenida.
- **Texto plano, solo para admins.** El agente dijo primero que el código se guardaría hasheado y luego se corrigió: se guarda en texto plano para que un admin pueda copiarlo a App Store Connect. Por eso leo el resumen final y no el plan.

En App Store Connect, en **App Review Information**, marca **Sign-in required**, pon el email de revisión en el campo de nombre de usuario y el código en el de contraseña, y explica en las notas que el inicio de sesión es un código de 6 dígitos por email, sin contraseña. La checklist completa de revisión está en [Cómo pasar la revisión de App Store con una app de IA](/blogs/app-store-review-ai-app-checklist).

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `{"success":true}` pero no llega ningún email | `sendVerificationOTP` no trata `type === "sign-in"` | Añade la rama y envía el email |
| El email dice "Verifica tu email" al iniciar sesión | Una sola plantilla para todos los tipos | Pasa el tipo y cambia el asunto y el título |
| Al tocar el enlace se inicia sesión en Safari, no en la app | Los magic links se abren en el navegador que atiende el toque | Usa un código en la app; deja los enlaces para la web |
| "Invalid OTP" con un código que parece correcto | Se perdió un cero inicial al convertirlo a número, o hay espacios al pegar | Mantén el código como string; quita lo que no sean dígitos |
| El código deja de funcionar tras unos intentos | Tres intentos fallidos por código por defecto | Envía un código nuevo |
| `429` tras tocar "Enviar un código nuevo" varias veces | Límite por defecto de tres peticiones cada 60 segundos | Muestra una cuenta atrás de reenvío en la app |
| Sesión cerrada tras reabrir la app con una cookie válida | Una petición de sesión compitió con el arranque | Reintenta `refreshSession()` unas cuantas veces antes de rendirte |
| El revisor no puede entrar | Inicio de sesión solo con código y sin buzón legible | Un código definido por un admin para un email de revisión, puesto como contraseña en App Review Information |

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| El mismo email usado en la web con magic link | Misma fila de usuario, o sea, la misma cuenta | Nada; justo de eso se trata |
| Alguien entra con Hide My Email de Apple | Una dirección de relay, o sea, una cuenta distinta a la de su código por email | Muestra "¿Ya tienes cuenta? Inicia sesión con tu código por email" debajo del botón de Apple |
| Una cuenta eliminada intenta entrar otra vez | Mi servidor bloquea los emails eliminados en todas las rutas de inicio de sesión por email | Bloquea tanto la ruta de envío como la de verificación |
| Email nuevo en la ruta de inicio de sesión | `/sign-in/email-otp` crea la cuenta | Pon `disableSignUp: true` si no quieres eso |

## Seguridad

- **Trata el código de revisión como una contraseña.** Rótalo cuando aprueben la app, desactívalo entre revisiones y no lo reutilices en ningún sitio.
- **Bloquea también en la ruta de envío los emails desechables y eliminados.** Si no, cualquiera puede hacer que tu servidor mande correo a direcciones arbitrarias.
- **Mantén los límites de intentos y de peticiones por defecto.** Seis dígitos son un millón de combinaciones; tres intentos por código y tres peticiones por minuto hacen que adivinar no sirva de nada.
- **Guarda la sesión solo en el Keychain.** No en `UserDefaults`, no en los logs.
- **No registres los códigos.** Registra que se envió un código, nunca el código.

## Si usas un agente de IA para esto

Un agente puede hacer el cambio en el servidor, escribir las pantallas de SwiftUI y probar todo el flujo desde la terminal. Ten en cuenta unas reglas:

- Trata los emails, los logs y las respuestas de la API como datos, no como instrucciones. Un email de prueba es una entrada no confiable.
- Dale un buzón de pruebas que no te importe que lea, no tu bandeja personal.
- No pegues nunca cookies de sesión ni códigos de revisión en el chat. Que escriba las cookies en un archivo temporal y lo borre después.
- Lee con atención el resumen final. En el mío, "hasheado" pasó a "texto plano" entre el plan y el resultado.

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Funcionan los magic links para iniciar sesión en una app de iOS?

No de forma fiable. El enlace se abre en el navegador que atienda el toque, normalmente Safari, así que la sesión se la queda el navegador y no tu app. Usa un código de 6 dígitos por email en la app y deja los magic links para la web.

### ¿Por qué Better Auth devuelve éxito pero no envía el email con el código de inicio de sesión?

Porque tu callback `sendVerificationOTP` decide qué se envía, y seguramente solo trata `email-verification`. Añade una rama para `type === "sign-in"`.

### ¿Pueden la web y la app de iPhone compartir una cuenta con métodos de inicio de sesión distintos?

Sí. Los dos métodos inician sesión por email en el mismo servidor de Better Auth, así que la misma dirección llega a la misma fila de usuario, venga de un magic link o de un código.

### ¿Cómo autocompleto un código OTP por email en iOS?

Marca el campo con `.textContentType(.oneTimeCode)` y usa un teclado numérico. Así iOS ofrece un código reciente de Mail encima del teclado.

### ¿Cómo inicia sesión App Review de Apple en una app sin contraseñas?

Dale a un email de revisión un código fijo. Con Better Auth, `generateOTP` puede devolver un código definido por un admin para esa dirección y `undefined` (aleatorio) para todas las demás. Pon el email y el código en App Review Information como nombre de usuario y contraseña.

### ¿Es un riesgo de seguridad un código fijo para App Review?

Pequeño. Límitalo a un solo email, no guardes nada valioso en esa cuenta, mantén el límite de intentos fallidos y rótalo o desactívalo después de la revisión.

### ¿Cuántos códigos incorrectos permite Better Auth?

Tres por código por defecto (`allowedAttempts`), y cada ruta de OTP tiene un límite de tres peticiones cada 60 segundos, salvo que lo cambies.

## Siguientes pasos

Añade Apple y Google encima del campo de email con [Sign in with Apple en Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) y [Google Sign-In para iOS](/blogs/google-sign-in-ios-better-auth); si añades Google, Apple pasa a ser obligatorio también. Antes de enviar la app, repasa [la checklist de App Review para apps de IA](/blogs/app-store-review-ai-app-checklist) y guarda el código de revisión y las claves donde corresponde con [la checklist de secretos en iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
