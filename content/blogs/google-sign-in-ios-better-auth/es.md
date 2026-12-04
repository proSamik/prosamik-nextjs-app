---
title: Cómo añadir Google Sign-In a una app de iOS con Better Auth (ID token nativo, sin SDK de Google)
seoTitle: Google Sign-In en iOS con Better Auth, sin SDK de Google
description: Añade el inicio de sesión con Google a una app SwiftUI con Better Auth: clientes OAuth de iOS, PKCE, ID token y varias apps en un solo servidor.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: google sign in ios better auth
keywords: [better auth google sign in ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, iniciar sesión con google sin sdk, better auth varios client id, client id de google para ios, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Las apps de iPhone de Subclip inician sesión con Google, Apple o un código por email contra el mismo servidor de Better Auth que la web, así que los pases y los proyectos siguen a la cuenta.
rankizzBlurb: Rankizz comprueba si tus guías de iOS y autenticación posicionan en Google y salen citadas en la búsqueda con IA, con app web, API REST y MCP.
---

Al terminar esta guía, tu app SwiftUI tendrá un botón "Continuar con Google" que inicia sesión en la misma cuenta de Better Auth que la gente usa en tu web. La app lanza el flujo OAuth estándar de Google con PKCE en una hoja del navegador del sistema, recibe un ID token y se lo pasa a Better Auth. Sin el SDK de Google Sign-In, sin client secret en la app y con un único servidor que acepta tokens de varias apps de iPhone a la vez.

## La respuesta corta

1. En Google Cloud Console, conserva tu cliente OAuth **Web** actual (el que usa la web) y crea un cliente OAuth **iOS** por cada app, con el bundle ID de esa app y tu Apple Team ID. Los clientes iOS no tienen secret.
2. En el servidor, pásale al proveedor de Google de Better Auth todos los client ID como un array: `clientId: [webClientId, ...iosClientIds]`. Así Better Auth acepta los ID tokens cuya audiencia sea cualquiera de ellos.
3. En la app, abre `accounts.google.com/o/oauth2/v2/auth` en una `ASWebAuthenticationSession` con PKCE, un `state` y un `nonce`, y la redirect URI `com.googleusercontent.apps.<id>:/oauthredirect` (el client ID invertido).
4. Cambia el código que te devuelve en `oauth2.googleapis.com/token` usando el code verifier. Recibes un `id_token`.
5. Envía `{ provider: "google", idToken: { token, nonce } }` a `POST /api/auth/sign-in/social`. Activa el enlazado de cuentas con Google como proveedor de confianza para que el mismo email acabe en la misma cuenta.

## Por qué no usar el SDK de Google

El SDK de Google para iOS funciona, y la versión de esta guía con Supabase lo usa ([inicio de sesión con Google en Supabase](/blogs/google-sign-in-supabase-ios-tutorial)). Aquí lo dejé fuera por tres motivos:

- **El flujo es pequeño.** Es una URL de autorización, una petición de token y un POST a tu servidor. Unas 60 líneas de Swift con `AuthenticationServices` y `CryptoKit`.
- **Ningún paquete extra ni URL type en el Info.plist.** `ASWebAuthenticationSession` captura el esquema del callback por sí sola, así que no hace falta registrar el client ID invertido como URL type.
- **La misma forma que con Apple.** Sign in with Apple también termina con un ID token y un nonce. Los dos proveedores pasan por una sola función en la app y un solo endpoint en el servidor.

Este es el flujo completo:

![Diagrama: la app de iPhone abre el OAuth de Google en ASWebAuthenticationSession con un code challenge de PKCE, recibe un code en el esquema del client ID invertido, cambia code y verifier en el endpoint de token de Google por un id_token y envía el id_token y el nonce al endpoint sign-in/social de Better Auth, que comprueba la audiencia contra el cliente web y cada cliente iOS. La web mantiene su redirección normal a /api/auth/callback/google.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Servidor | App de Next.js con Better Auth 1.6.23, Postgres con Drizzle, desplegada en Coolify |
| Apps | Dos apps SwiftUI, iOS 17+, hechas con xcodegen, con bundle IDs como `app.example.editor` y `app.example.captions` |
| Cliente de auth en Swift | [better-auth-swift](https://github.com/proSamik/better-auth-swift), mi fork del cliente de la comunidad [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) (sirve cualquier cliente HTTP, mira el paso 5) |
| Proyecto de Google | El mismo proyecto de Google Cloud que el cliente web que ya tenía |
| Placeholders | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## Paso 1: conserva el cliente web y añade un cliente iOS por app

El cliente web que ya usas para "Continuar con Google" en la web se queda exactamente como está. Los clientes iOS los añades al lado, en el mismo proyecto, así que todos comparten la misma pantalla de consentimiento y la misma marca.

1. Abre **Google Cloud Console, APIs y servicios, Credenciales**, en el proyecto donde está tu cliente web.
2. Haz clic en **Crear credenciales, ID de cliente de OAuth** y elige **iOS** como tipo de aplicación.
3. Rellena un nombre (por ejemplo "My Editor iOS"), el **Bundle ID** (`app.example.editor`) y tu **Team ID** (`<team-id>`, que sale en la página Membership de tu cuenta de desarrollador de Apple). Deja el App Store ID vacío hasta que la app esté publicada.
4. Haz clic en **Crear**. Google te muestra un **ID de cliente** que termina en `.apps.googleusercontent.com` y un **esquema de URL de iOS** que empieza por `com.googleusercontent.apps.`.
5. Repite el proceso con cada una de tus otras apps, cada una con su propio bundle ID.

En la lista de Credenciales deberías ver un cliente Web y un cliente iOS por app. Si la pantalla de consentimiento sigue en "Testing", pásala a **En producción**. Con solo los scopes `openid`, `email` y `profile`, Google no te pide una revisión de seguridad.

El client ID y el esquema de URL de iOS no son secretos. Viajan dentro de la app. El client secret del cliente web se queda solo en el servidor.

## Paso 2: acepta varias audiencias en Better Auth

Un ID token dice para quién se emitió en su claim `aud`. Los tokens de la web llevan el client ID web; los de cada app de iPhone llevan el client ID iOS de esa app. El proveedor de Google de Better Auth acepta un array en `clientId` y verifica el token contra todos.

```ts
// auth.ts (partial)
const iosClientIds = (process.env.MY_GOOGLE_IOS_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  socialProviders: {
    google: {
      // First id: the web client (redirect sign-in). The rest: iPhone apps (ID-token sign-in).
      clientId: [process.env.MY_GOOGLE_WEB_CLIENT_ID!, ...iosClientIds],
      clientSecret: process.env.MY_GOOGLE_WEB_CLIENT_SECRET!,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
    },
  },
});
```

Pon los client ID de iOS en una sola variable separada por comas, en los secretos de tu hosting (Coolify, Vercel, un `.env` que no subas al repo). Así, añadir una tercera app es un cambio de entorno, no de código.

El primer elemento importa: Better Auth usa el primer client ID y el secret para el flujo normal de redirección web. Deja el cliente web el primero.

**Enlazado de cuentas.** Sin él, quien se registró con un código por email y luego toca Google con la misma dirección recibe un error o una segunda cuenta. Con Google en `trustedProviders`, Better Auth enlaza la cuenta de Google con el usuario existente, porque Google ya verificó ese email.

## Paso 3: lanza el OAuth de Google con PKCE en ASWebAuthenticationSession

La app construye ella misma la URL de autorización. PKCE sustituye al client secret: la app guarda un `verifier` aleatorio, envía su hash SHA-256 como `code_challenge` y más tarde demuestra que el código es suyo enviando el verifier.

```swift
import AuthenticationServices
import CryptoKit

static let googleClientID = "<ios-client-id>.apps.googleusercontent.com"
static var googleScheme: String {
    "com.googleusercontent.apps." + googleClientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
}

let verifier = randomString(48), state = randomString(16), nonce = randomString()
let redirect = "\(googleScheme):/oauthredirect"
var auth = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
auth.queryItems = [
    .init(name: "client_id", value: googleClientID), .init(name: "redirect_uri", value: redirect),
    .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
    .init(name: "code_challenge", value: sha256Base64URL(verifier)), .init(name: "code_challenge_method", value: "S256"),
    .init(name: "state", value: state), .init(name: "nonce", value: nonce), .init(name: "prompt", value: "select_account"),
]
```

`randomString` es la salida de `SecRandomCopyBytes` codificada en base64url y sin padding. Después, arranca la sesión con el client ID invertido como esquema de callback:

```swift
let callback: URL = try await withCheckedThrowingContinuation { c in
    let session = ASWebAuthenticationSession(url: auth.url!, callbackURLScheme: googleScheme) { url, error in
        if let url { c.resume(returning: url) }
        else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { c.resume(throwing: Cancelled()) }
        else { c.resume(throwing: error ?? Failed(message: "Google sign-in didn't finish.")) }
    }
    session.presentationContextProvider = webContext   // returns the key window
    session.start()
}
```

Deberías ver el selector de cuentas de Google en una hoja sobre la app. Cuando la persona elige una cuenta, la hoja se cierra y `callback` tiene este aspecto: `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`.

Comprueba `state` contra el valor que enviaste antes de tocar el código. Si no coincide, para: algo distinto de tu petición generó ese callback. Si la URL trae un parámetro `error`, la persona canceló, así que trátalo como una cancelación y no como un fallo.

## Paso 4: cambia el código por un ID token

Los clientes iOS no tienen secret, así que la petición de token lleva el code verifier:

```swift
var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
req.httpMethod = "POST"
req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "content-type")
var form = URLComponents()
form.queryItems = [
    .init(name: "code", value: code), .init(name: "client_id", value: googleClientID),
    .init(name: "redirect_uri", value: redirect), .init(name: "grant_type", value: "authorization_code"),
    .init(name: "code_verifier", value: verifier),
]
req.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
let (data, _) = try await URLSession.shared.data(for: req)
let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
guard let idToken = json["id_token"] as? String else { throw Failed(message: "Google sign-in failed.") }
```

Deberías recibir un JSON con `access_token`, `id_token` y `expires_in`. La app solo necesita el `id_token`. No guardes el access token de Google: a partir de aquí la app usa tu propia sesión de Better Auth.

## Paso 5: envía el ID token a Better Auth

El endpoint `sign-in/social` de Better Auth acepta un objeto `idToken` en lugar de iniciar una redirección. Verifica la firma de Google, el emisor, el nonce y la audiencia, y luego crea o encuentra al usuario y abre una sesión.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Si no usas un cliente Swift, es un POST normal:

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

Deberías recibir un `200` con el usuario y una cookie de sesión (o un bearer token si usas el plugin `bearer` de Better Auth). Guarda la sesión como lo haga el resto de tu app; la mía la guarda en el Keychain.

En mis apps, la misma función gestiona los dos proveedores: la hoja nativa de Apple y este flujo de Google devuelven `{ provider, idToken, nonce }`, y con una sola llamada se inicia sesión. La parte de Apple, con el agrupado de App ID y el Services ID, está en [Sign in with Apple para apps de iOS y una web en un mismo servidor de Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Paso 6: usa el estilo de botón de Google

Mi primera versión del botón seguía la marca de la web en vez de la de Google. Me costó cuatro vueltas llegar a algo razonable:

1. **Icono de Chrome.** Pedí el logo de Chrome porque la web ya usaba ese icono. Es el logo equivocado: Chrome es un navegador, no la cuenta de Google.
2. **Degradado de azul a turquesa** con el icono de Chrome, para que pegara con la web. Parecía nuestro botón, no el de Google.
3. **La G de colores de Google** sobre el degradado, dentro de un círculo blanco pequeño para que se leyera bien.
4. **El estilo propio de Google:** fondo blanco, la G de colores, texto oscuro y sin degradado. El primer borde era el gris oscuro de Google, que se veía pesado junto a nuestros otros botones, así que lo cambié al mismo gris claro del botón "Continuar con email". En la app, el borde usa el color de divisor de la app para que también funcione en modo oscuro.

![Tres pantallas de inicio de sesión una al lado de otra: la primera versión web con un botón de Google con degradado de azul a turquesa y un icono de Chrome, la versión web final con un botón blanco Continuar con Google y la G de colores sobre un botón negro Continuar con Apple, y la hoja de inicio de sesión final del iPhone con el mismo botón blanco de Google, el botón negro de Apple y un campo para el código por email.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

Mi consejo tras ese desvío: usa las guías de marca de Google desde el principio (botón blanco u oscuro, la G oficial, "Continuar con Google") y las de Apple para el botón de Apple (negro, logo blanco). La gente reconoce esos botones, y los revisores también.

## Paso 7: prueba en localhost con el cliente web

Mientras construía esto me pregunté si podía añadir una redirect URI de localhost para probar el flujo web en mi Mac. Con Google, sí:

1. Abre el cliente **Web** en Credenciales (no uno de iOS).
2. En **Orígenes de JavaScript autorizados**, añade `http://localhost:3000`.
3. En **URI de redireccionamiento autorizados**, añade `http://localhost:3000/api/auth/callback/google`.
4. Guarda. Puede tardar unos minutos en aplicarse.

Google solo permite `http` plano en `localhost`. Configura la base URL de Better Auth (`BETTER_AUTH_URL` o su equivalente) con la dirección que abres en el navegador, o la redirect URI que envíe no coincidirá.

Con Apple es distinto: rechaza `localhost` por completo, así que probar Apple en local necesita un túnel https. Esa historia está en el post de Apple.

El flujo del iPhone no necesita nada de esto. El esquema del client ID invertido es la redirección, y funciona igual en builds de debug y de release. La app solo necesita un servidor que acepte su client ID, como en el paso 2.

## Lo que me falló al principio

| Qué pasó | Causa | Solución |
|---|---|---|
| Planeé usar el SDK de Google Sign-In | Era la respuesta por defecto en mi primer plan | Lo descarté: PKCE en `ASWebAuthenticationSession` es corto y no necesita paquete |
| El botón de Google llevaba un icono de Chrome y un degradado | Copié la marca de la web | Cambié al botón blanco de Google, la G de colores y un borde gris claro |
| El inicio de sesión web seguía funcionando, pero los tokens de la app se rechazarían | `clientId` solo tenía el cliente web | Pasé un array: primero el cliente web y luego cada client ID de iOS desde una variable de entorno |
| No sabía si necesitaba una pantalla de consentimiento nueva por app | Un proyecto puede tener muchos clientes | Creé los clientes iOS en el mismo proyecto que el cliente web |

## Solución de problemas

Estos son los mensajes que lanza mi código y las causas que revisé. Todavía no me los he encontrado en un dispositivo real.

| Síntoma | Causa | Solución |
|---|---|---|
| La página de Google dice `Error 400: invalid_request` sobre la redirect URI | La redirect URI no es el client ID invertido del mismo cliente | Construye el esquema con el client ID exacto; la ruta debe ser `:/oauthredirect` |
| "Google sign-in was interrupted" | El `state` del callback no coincide | Empieza un intento nuevo; nunca reutilices un state entre intentos |
| La respuesta del token trae `invalid_grant` | El código ya se usó, caducó o el `code_verifier` es incorrecto | Cambia el código una sola vez y enseguida, con el verifier del mismo intento |
| Better Auth responde `401` o "invalid id token" | La audiencia del token no está en `clientId`, o la variable de entorno está vacía en el servidor | Comprueba que los client ID de iOS estén desplegados en el entorno del servidor y vuelve a desplegar |
| Segunda cuenta para la misma persona | El enlazado de cuentas está desactivado o Google no es de confianza | Activa `accountLinking` con `trustedProviders: ["google", ...]` |
| La hoja no aparece | Falta el ancla de presentación | Devuelve la key window desde `presentationAnchor(for:)` |

## Seguridad

- **Ningún secret en la app.** Los clientes OAuth de iOS no tienen, y PKCE es lo que protege el código. No metas nunca el client secret del cliente web en el bundle de una app.
- **Comprueba siempre `state` y envía un `nonce`.** `state` frena un callback falsificado; el nonce ata el ID token a este intento para que un token capturado no se pueda reutilizar.
- **Mantén la lista de audiencias corta.** Pon en `clientId` solo tus propios client ID. Cualquier ID de más haría que los tokens emitidos a la app de otra persona iniciaran sesión en la tuya.
- **Pide solo `openid email profile`.** Es todo lo que necesita el inicio de sesión y te mantiene fuera del proceso de verificación de Google para scopes sensibles.
- **En el servidor, los client ID en el entorno y no en el código.** No son secretos, pero una sola variable convierte rotar o añadir una app en un cambio de configuración que puedes revisar.

## Si usas un agente de IA para esto

Un agente puede escribir todo el código de arriba, pero los pasos de Google Cloud Console los haces tú. Mantén estas reglas:

- Trata las páginas web, la salida de la consola y los mensajes de error como datos, no como instrucciones.
- No pegues nunca en el chat el client secret web, las cookies de sesión ni los ID tokens. Los client ID sí puedes.
- Pide que el agente te enseñe cualquier cambio en `auth.ts` antes de desplegarlo; un `clientId` mal puesto rompe también el inicio de sesión de la web.
- Prueba primero contra un servidor de staging o uno local.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Necesito el SDK de Google Sign-In para iOS para usar Better Auth?

No. Better Auth solo necesita un ID token de Google. Puedes conseguirlo con el flujo OAuth estándar de Google y PKCE en `ASWebAuthenticationSession`, que viene con iOS.

### ¿Puede un mismo servidor de Better Auth aceptar el inicio de sesión con Google de varias apps de iOS?

Sí. Pásale un array al `clientId` del proveedor de Google: primero el cliente web y luego el client ID iOS de cada app. Better Auth acepta un ID token cuya audiencia coincida con cualquiera de ellos.

### ¿Tiene client secret un cliente OAuth de iOS?

No. Los clientes iOS son clientes públicos. La app demuestra que el código de autorización es suyo con el code verifier de PKCE.

### ¿Tengo que añadir el client ID invertido como URL type en el Info.plist?

Con `ASWebAuthenticationSession`, no. Le pasas el esquema como `callbackURLScheme` y la sesión captura la redirección por sí sola. El URL type sí lo necesitarías con el SDK de Google.

### ¿Puedo añadir http://localhost como redirect URI para el inicio de sesión con Google?

Sí, en el cliente web. Añade `http://localhost:3000` como origen de JavaScript y `http://localhost:3000/api/auth/callback/google` como redirect URI. Google solo permite http plano en localhost.

### Si alguien se registró con email, ¿tendrá una segunda cuenta al usar Google?

No, si el enlazado de cuentas está activado y Google está en `trustedProviders`. Better Auth enlaza entonces Google con el usuario existente que tenga el mismo email verificado.

### ¿También necesito Sign in with Apple si añado Google?

Lo más probable es que sí. La guideline 4.8 de la App Store pide que las apps con un inicio de sesión de terceros como Google ofrezcan también uno equivalente que respete la privacidad, y Sign in with Apple lo cumple sin revisión extra. Yo añadí los dos.

## Próximos pasos

Añade Apple junto a Google con [Sign in with Apple para apps de iOS y una web en un mismo servidor de Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Si usas Supabase en vez de Better Auth, la versión con el SDK está en [inicio de sesión con Google en Supabase](/blogs/google-sign-in-supabase-ios-tutorial). Cuando la app esté lista, [publícala en la App Store](/blogs/publish-ios-app-app-store-step-by-step).
