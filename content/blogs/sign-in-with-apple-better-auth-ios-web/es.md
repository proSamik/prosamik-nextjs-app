---
title: Cómo configurar Sign in with Apple para apps iOS y una web en un solo servidor Better Auth
seoTitle: Sign in with Apple en iOS y web con Better Auth
description: Sign in with Apple para dos apps iOS y una web en un servidor Better Auth: App IDs agrupados, Services ID, client secret JWT, email relay y ngrok.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth sign in with apple, iniciar sesión con apple ios y web, agrupar app ids sign in with apple, services id apple return url, client secret jwt apple, sign in with apple localhost ngrok, correo privado apple relay spf, revocar sign in with apple al eliminar cuenta]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Las dos apps de iPhone de Subclip y su web comparten una sola configuración de Sign in with Apple en un servidor Better Auth: un Apple ID, una cuenta de Subclip en todas partes.
rankizzBlurb: Rankizz mide si tus guías de Apple y autenticación posicionan en Google y salen citadas en las búsquedas con IA, con app web, API REST y MCP.
---

Al terminar esta guía, dos apps de iPhone y una web ofrecerán "Continuar con Apple", y el mismo Apple ID acabará en la misma cuenta en las tres. Las apps usan la hoja nativa de Apple y mandan un ID token a tu servidor. La web usa la redirección de siempre. Un único servidor Better Auth valida las dos cosas, genera solo el client secret de Apple y revoca el inicio de sesión con Apple cuando alguien borra su cuenta, algo que App Review exige.

## Respuesta rápida

1. **App IDs:** activa Sign In with Apple en las dos apps. Convierte una en el **primary App ID** y **agrupa** la otra con ella. Las apps agrupadas y la web reciben el mismo ID de usuario de Apple.
2. **Services ID** para la web, configurado con el primary App ID, tus dominios y la return URL `https://app.example.com/api/auth/callback/apple`.
3. **Key** con Sign in with Apple activado. Descarga el `.p8` una sola vez y apunta el Key ID.
4. **Email relay:** registra tu dominio de envío y cada dirección remitente en Sign in with Apple for Email Communication, o los usuarios de "Hide My Email" no recibirán nunca tus correos.
5. **Servidor:** genera el client secret JWT (ES256, `sub` = client ID) a partir de la key al arrancar, y configura el proveedor `apple` de Better Auth con `clientId: servicesId` y `audience: [servicesId, ...bundleIds]`.
6. **App:** `ASAuthorizationAppleIDProvider` con un nonce hasheado en SHA-256 y luego manda el ID token y el nonce sin hashear a `POST /api/auth/sign-in/social`. Manda también el authorization code a tu servidor, para poder revocar al borrar la cuenta.
7. **Pruebas en local:** Apple rechaza `localhost`. Usa un túnel https, añádelo al Services ID y apunta la base URL de Better Auth a él en desarrollo.

## Por qué un solo servidor para todo

Ya tenía inicio de sesión con código por email y con Google en la web. Al añadir Google a las apps de iPhone tocaba añadir también Apple (la guideline 4.8 de la App Store pide un login equivalente y centrado en la privacidad junto a los de terceros). No quería una configuración de auth distinta para cada app:

- **Una cuenta por persona.** Los pases, los créditos y los proyectos sincronizados viven en el servidor. Si el inicio de sesión con Apple de la segunda app creara una cuenta nueva, la gente perdería lo que compró en la primera.
- **Un solo endpoint.** Las dos apps y la web llaman a la misma instancia de Better Auth. Añadir una tercera app es añadir un bundle ID a una variable de entorno.
- **Un solo sitio para revocar.** El borrado de cuenta se ejecuta en el servidor, así que es el servidor quien debe guardar el refresh token de Apple.

![Diagrama: la app de iPhone A y la app de iPhone B envían ID tokens nativos, y la web usa una redirección OAuth a /callback/provider, todo hacia un único servidor Better Auth cuya audience de apple es el Services ID más los dos bundle IDs y cuyo clientId de google incluye el cliente web y los dos clientes iOS. El account linking con trusted providers asocia el mismo email a la misma cuenta. El servidor verifica los tokens con Apple y Google y revoca los tokens de Apple al borrar la cuenta.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

La parte de Google del diagrama está en [Cómo añadir el inicio de sesión con Google a una app iOS con Better Auth](/blogs/google-sign-in-ios-better-auth).

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Servidor | Next.js con Better Auth 1.6.23, Postgres vía Drizzle, en Coolify |
| Apps | Dos apps SwiftUI, `app.example.editor` (primary) y `app.example.captions` (agrupada) |
| Web | `app.example.com` y `www.app.example.com` |
| Túnel local | ngrok con un dominio gratuito reservado, `<your-subdomain>.ngrok-free.app` |
| Remitente de email | Un servicio de email transaccional en el dominio raíz, con SPF ya configurado |
| Placeholders | `<team-id>`, `<key-id>`, nombres de variable `MY_APPLE_*` |

## Antes de empezar: los valores de esta guía

Reúnelos primero. Todos los pasos de abajo los usan, y el servidor los necesita al final. Sustituye los valores de ejemplo por los tuyos.

| Qué | Valor de ejemplo | Dónde sacas el real |
|---|---|---|
| Team ID | `<team-id>` (10 caracteres) | developer.apple.com, Membership details |
| Bundle ID de la primera app (será la primary) | `app.example.editor` | Xcode, target, General, Bundle Identifier |
| Bundle ID de la segunda app (será la agrupada) | `app.example.captions` | El mismo sitio, en la segunda app |
| Dominio de la web | `app.example.com` (y `www.app.example.com`) | Tu DNS |
| Services ID (el client ID de la web) | `app.example.web` | Lo eliges tú en el paso 3 |
| Return URL | `https://www.app.example.com/api/auth/callback/apple` | La ruta de callback de Better Auth en tu web |
| Key ID | `<key-id>` (10 caracteres) | Aparece al crear la key en el paso 4 |
| Direcciones remitentes | `noreply`, `hello`, `support` en `app.example.com` | Tu código y tus plantillas de email |

Necesitas el rol de **Account Holder** o **Admin** en la cuenta de Apple Developer. App Manager no puede editar identificadores ni keys.

## Paso 1: Activa Sign in with Apple en la primera app (el primary App ID)

Apple da a cada persona un ID de usuario por equipo, pero solo las apps del mismo grupo ven el mismo ID. La primera app pasa a ser la "primary" del grupo.

1. Abre **developer.apple.com**, inicia sesión, haz clic en **Account** y luego en **Certificates, IDs & Profiles**. (Enlace directo: developer.apple.com/account/resources/identifiers.)
2. En el menú de la izquierda, haz clic en **Identifiers**. La lista muestra los **App IDs**.
3. Haz clic en **app.example.editor**.
4. Baja por la lista **Capabilities** hasta **Sign In with Apple** y marca su casilla.
5. Haz clic en **Edit** junto a ella. Se abre un diálogo con dos opciones.
6. Elige **Enable as a primary App ID** y haz clic en **Save** en el diálogo.
7. Haz clic en **Save** arriba a la derecha de la página y luego en **Confirm** en el aviso sobre los provisioning profiles.

Deberías ver **Sign In with Apple** marcado, con "Primary App ID" debajo. Si **Edit** sale en gris, es que la casilla aún no está marcada.

## Paso 2: Agrupa la segunda app con la primera

1. De vuelta en **Identifiers**, haz clic en **app.example.captions**.
2. Marca **Sign In with Apple** y haz clic en **Edit**.
3. Elige **Group with an existing primary App ID** y selecciona **app.example.editor** en el menú. Haz clic en **Save**.
4. Haz clic en **Save** arriba a la derecha y luego en **Confirm**.

Deberías ver "Grouped with app.example.editor" bajo la capability.

Guardar una capability puede invalidar los provisioning profiles. El firmado automático de Xcode crea otros nuevos en la siguiente compilación si puede iniciar sesión (en el paso 9 cuento qué pasó cuando no pudo).

![Diagrama: el primary App ID app.example.editor tiene Sign in with Apple activado como primary. El App ID agrupado app.example.captions está agrupado bajo él, el Services ID web app.example.web lo usa como primary App ID con sus dominios y return URLs, y la key .p8 está configurada para él y firma el client secret JWT. El resultado es un único ID de usuario de Apple por equipo en las dos apps y en la web, y el primary App ID no se debe borrar nunca.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

Dos dudas que me surgieron en este punto:

- **¿Puede salir la app agrupada antes que la primary?** Sí. Agrupar es solo configuración compartida. La app primary no tiene por qué publicarse ni enviarse a revisión, y cada app se revisa por separado. Yo pensaba publicar primero la agrupada.
- **¿Puedo borrar luego la primary?** No lo hagas. La app agrupada y el Services ID dependen de ella. Consérvala aunque nunca publiques esa app. Además, transferir una de las apps a otra cuenta de developer se complica con apps agrupadas, porque hay que migrar los inicios de sesión con Apple.

## Paso 3: Crea y configura el Services ID (la web)

Una web no tiene bundle ID, así que Apple le da un Services ID. Pasa a ser el `client_id` de la web.

**Créalo:**

1. En **Identifiers**, haz clic en el **+** azul junto al título.
2. Elige **Services IDs** y luego **Continue**.
3. Rellena:
   - **Description:** `Example web sign-in`. Apple lo muestra en su página de inicio de sesión ("Use your Apple Account to sign in to Example web sign-in"), así que ponlo legible.
   - **Identifier:** `app.example.web`.
4. Haz clic en **Continue** y luego en **Register**.

**Cómo volver a encontrarlo.** La lista de Identifiers solo muestra los App IDs por defecto. Abre el desplegable de **arriba a la derecha de la lista** (pone **App IDs**) y cámbialo a **Services IDs**. Estuve un buen rato pensando que el mío no se había creado; solo estaba filtrado.

**Configúralo:**

1. Con el desplegable en **Services IDs**, haz clic en **app.example.web**.
2. Marca **Sign In with Apple** y haz clic en **Configure**. Se abre el diálogo "Web Authentication Configuration".
3. **Primary App ID:** elige **app.example.editor**.
4. **Consigue ya tu dirección para pruebas locales** (hazlo ahora y no tendrás que volver). Apple solo acepta direcciones `https` públicas, así que para probar en local necesitas un túnel con un dominio estable:
   - **ngrok:** en el panel de ngrok, abre **Domains** y reclama tu dominio estático gratuito, por ejemplo `<your-subdomain>.ngrok-free.app`. Más adelante ejecutarás `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`.
   - **Cloudflare Tunnel:** crea un túnel con nombre y enruta un hostname de tu propio dominio a `http://localhost:3000`, por ejemplo `dev.app.example.com`. Un túnel rápido de `trycloudflare.com` recibe un nombre aleatorio nuevo en cada ejecución, así que aquí no sirve. Mira la [guía de Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
5. Haz clic en el **+** junto a **Website URLs** y mete producción y el túnel juntos:
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app` (separados por comas, sin `https://`; si elegiste Cloudflare, usa tu hostname de Cloudflare en lugar del de ngrok).
   - **Return URLs**, una por línea:
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. Haz clic en **Next**, luego **Done**, **Continue** y **Save**.

Al pulsar **Configure** otra vez deberías ver todos los dominios y las dos return URLs en la lista. Las entradas del túnel no hacen daño en producción: Apple solo redirige a la return URL que pide tu servidor, y el servidor de producción siempre pide la de producción.

![El diálogo Web Authentication Configuration de Apple para un Services ID, con el primary App ID seleccionado (difuminado), dos dominios y un dominio de ngrok (difuminado) en Domains and Subdomains, y la return URL de producción que acaba en /api/auth/callback/apple más dos return URLs de ngrok (difuminadas) en Return URLs.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

Las return URLs tienen que ser `https`. Apple rechaza `localhost` y las direcciones IP, por eso el túnel entra ahora (el paso 11 lo usa). El identificador debe coincidir exactamente con la variable del servidor: un solo carácter de diferencia da `invalid_client` en la web. Las apps de iPhone no usan el Services ID para nada.

## Paso 4: Crea la key

1. En el menú de la izquierda, haz clic en **Keys** y luego en el **+** azul.
2. **Key Name:** `Example Sign in with Apple`.
3. Marca **Sign in with Apple** y haz clic en **Configure** junto a él.
4. **Primary App ID:** elige **app.example.editor** y luego **Save**.
5. Haz clic en **Continue** y luego en **Register**.
6. Haz clic en **Download**. Obtienes un archivo con un nombre como `AuthKey_<key-id>.p8`. Apple solo deja descargarlo una vez.
7. Copia el **Key ID** que aparece en la página.

Mantén el `.p8` fuera de git, fuera de la app y fuera de los chats. Solo va en los ajustes secretos de tu servidor. Si lo pierdes, revoca la key y crea otra.

## Paso 5: Registra las fuentes de email para Hide My Email

Quien elige "Hide My Email" te da una dirección `@privaterelay.appleid.com`. Apple reenvía el correo a su bandeja real solo si viene de fuentes que hayas registrado.

1. En el menú de la izquierda, haz clic en **Services**.
2. En **Sign in with Apple for Email Communication**, haz clic en **Configure**.
3. Haz clic en el **+** junto a **Email Sources**.
4. En **Domains and Subdomains**, añade tu dominio de envío: `app.example.com`.
5. En **Email Addresses**, añade cada dirección desde la que envías, una por línea. Lista de ejemplo: las direcciones `noreply`, `hello` y `support` en `app.example.com`. Para encontrar las tuyas, busca `from:` en tu código y mira el remitente de cada plantilla en tu herramienta de email. Yo encontré cinco entre el código y las plantillas, y añadí una sexta para soporte.
6. Haz clic en **Next** y luego en **Register**.

Deberías ver un check verde de **SPF** junto a cada fila. Una marca roja significa que Apple no encuentra un registro SPF para ese dominio.

![La página Configure Sign in with Apple for Email Communication de Apple con la lista de fuentes de email: el dominio raíz con un check verde de SPF, un subdominio www con una marca roja de SPF, y seis direcciones de email (difuminadas), cada una con un check verde de SPF.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**Por qué `www` salía en rojo en SPF.** Había añadido `www.app.example.com` también aquí. `www` es un CNAME que apunta al dominio raíz, y la comprobación de Apple no lo sigue, así que no encontró ningún registro SPF en el propio `www`. Nunca se envía nada desde una dirección `@www.`, así que esa fila no sirve de nada. Haz clic en ella y pulsa **Remove**. No añadas un registro SPF a `www` solo para ponerlo en verde: `www` va en el Services ID (paso 3), no aquí.

Una cosa más que conviene prever: una dirección de Hide My Email no coincide con el email que la persona pudo usar en una cuenta de código por email. El account linking no puede emparejarlas, así que esa persona acaba con una segunda cuenta. Por eso mis apps muestran "Already have an account? Sign in with your email code" bajo los botones.

## Paso 6: Pon los valores en el entorno de tu servidor

Abre los ajustes secretos de tu hosting (Coolify: la aplicación, **Environment Variables**; Vercel: **Settings, Environment Variables**; o un `.env` solo de servidor) y añade:

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

Ninguna debe empezar por `NEXT_PUBLIC_`; son solo de servidor. Vuelve a desplegar tras guardar para que el servidor las lea.

**Comprueba antes de seguir:**

| Comprobación | Debe ser |
|---|---|
| `MY_APPLE_SERVICES_ID` | Exactamente el Services ID del paso 3 |
| `MY_APPLE_KEY_ID` | El Key ID del paso 4, igual que en el nombre del archivo `.p8` |
| `MY_APPLE_BUNDLE_IDS` | Los dos bundle IDs, separados por comas, sin espacios |
| `MY_APPLE_PRIVATE_KEY` | Empieza con `-----BEGIN` y acaba con líneas `-----END` |

Mi hosting guardaba el `.p8` como un valor de una sola línea, así que los saltos de línea podían perderse. En vez de pelearme con la interfaz, el servidor reconstruye el PEM a partir de lo que reciba:

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## Paso 7: Genera el client secret en el servidor

El "client secret" de Apple no es una cadena fija. Es un JWT que firmas con la key y que vale como máximo seis meses. Si pegas uno en el entorno, el inicio de sesión se rompe el día que caduque. Mi servidor lo genera al arrancar, con el módulo crypto que trae Node:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

Dos detalles importantes:

- **`dsaEncoding: "ieee-p1363"`.** Los JWT ES256 necesitan la firma en bruto de 64 bytes. La codificación DER que usa Node por defecto produce una firma que Apple rechaza.
- **`sub` es el client ID con el que te presentas ante Apple.** Para la web es el Services ID. Cuando el servidor canjea el authorization code de una app de iPhone (paso 10), `sub` debe ser el bundle ID de esa app, por eso la función lo recibe como parámetro.

El secret vale 150 días y cada despliegue crea uno nuevo. Si tu servidor puede pasar más tiempo que eso sin reiniciarse, regéneralo con un temporizador.

## Paso 8: Configura el proveedor apple de Better Auth

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

Por qué cada pieza:

- **`audience`.** Better Auth comprueba el `aud` del ID token de Apple contra `audience` si lo defines; si no, contra `appBundleIdentifier`, y si no, contra `clientId`. Con dos apps y una web, el array es la única opción que las acepta a las tres.
- **`https://appleid.apple.com` en `trustedOrigins`.** El flujo web de Apple vuelve con un POST de formulario desde el propio origen de Apple. Sin esto, la comprobación de origen de Better Auth rechaza el callback.
- **El condicional.** Si la key no está configurada (en una máquina de desarrollo nueva, por ejemplo), el proveedor simplemente no existe en vez de tumbar todo el servidor de auth.

Better Auth también comprueba el emisor, la firma de Apple con sus claves públicas, una antigüedad máxima del token de una hora y el nonce.

## Paso 9: Inicio de sesión nativo en la app de iPhone

Añade el entitlement. Con xcodegen son tres líneas en `project.yml`:

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

Luego pide la credencial con un nonce hasheado. Apple mete el hash en el ID token; tu servidor recibe el valor original y lo hashea para comparar:

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Deberías ver la hoja de Apple con Face ID y después una sesión iniciada. Guarda el nombre enseguida si lo quieres, porque el siguiente inicio de sesión no lo incluirá.

![La hoja Sign in to export de la app de iPhone con un botón blanco de Continue with Google, un botón negro de Continue with Apple y, debajo, un campo de email con un botón Continue with email.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### La compilación que falló: sin cuenta en Xcode

La primera compilación tras añadir el entitlement falló:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

El Mac no tenía ninguna cuenta de Apple en **Xcode, Settings, Accounts**, así que Xcode recurrió al viejo perfil comodín. Los perfiles comodín no pueden llevar Sign in with Apple. Xcode necesitaba crear un perfil propio de la app y no podía iniciar sesión para hacerlo. En vez de añadir una cuenta, dejé que `xcodebuild` se autenticara con una API key de App Store Connect (la misma que uso para las subidas):

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Deberías ver `BUILD SUCCEEDED` y un perfil nuevo para la app con la capability. Cómo preparar esa key está en [automatizar App Store Connect con la API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Paso 10: Guarda el authorization code para poder revocar después

La guideline 5.1.1(v) de la App Store exige poder borrar la cuenta desde la app, y con Sign in with Apple eso incluye revocar el token del usuario en Apple. Solo puedes revocar un token que tienes. El flujo nativo le entrega a la app un authorization code de un solo uso, así que tras iniciar sesión la app lo manda a una pequeña ruta autenticada:

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

El servidor anota qué cliente emitió el token (el bundle ID, o el Services ID en la web), porque la llamada de revocación debe usar el mismo `client_id`. Al borrar la cuenta, un hook `beforeDelete` llama a `https://appleid.apple.com/auth/revoke` con ese client ID y ese token. Después deberías ver que la app desaparece de **Ajustes del iPhone, Apple Account, Sign in with Apple**.

Esta ruta es de mejor esfuerzo: cuando se ejecuta, el inicio de sesión ya ha salido bien, así que un fallo se registra en el log y no se le muestra al usuario.

## Paso 11: Prueba el flujo web en local a través de un túnel

Aquí se me fue casi toda la tarde. La versión corta: Apple rechaza `localhost` y las direcciones IP en un Services ID, así que para probar en local necesitas una URL https pública que reenvíe a tu servidor de desarrollo.

1. Arranca un túnel con un dominio estable, por ejemplo `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`. Un [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) también sirve.
2. El dominio del túnel y su return URL ya están en el Services ID desde el paso 3. Si te lo saltaste o cambió la dirección de tu túnel, añádelos ahora (**Identifiers**, desplegable **Services IDs**, **app.example.web**, **Configure**, **+** junto a **Website URLs**) y luego **Next, Done, Continue, Save**.
3. Añade una URL pública solo para desarrollo, para que Better Auth construya los callbacks con la del túnel:

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. Usa la misma función para el `baseURL` del cliente de auth en el navegador, y permite el host del túnel en `next.config.ts` con `allowedDevOrigins: ["*.ngrok-free.app"]`.
5. Pon `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` en `.env.development.local`, además de las variables de Apple del paso 6 (solo estaban en mi hosting, no en mi Mac).
6. Reinicia el servidor de desarrollo por completo y abre la web **a través de la URL del túnel**, no de localhost. Las cookies de estado del inicio de sesión se quedan en la dirección donde empezó el flujo, así que si empiezas en localhost falla cuando Apple vuelve al túnel.
7. Compruébalo antes de iniciar sesión. Haz clic en **Continue with Apple** y mira la barra de direcciones de Apple. Debe contener `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`. Si sigue poniendo `localhost`, el servidor no ha cargado la variable (mira la primera fila de la tabla de abajo).
8. Inicia sesión en la página de Apple. Deberías volver a tu web con la sesión iniciada.

Mientras la variable esté puesta, el inicio de sesión con Google también usa la dirección del túnel, así que añade el callback de Google del túnel al cliente web o borra esa línea cuando no estés probando Apple.

### Qué salió mal, en orden

| Síntoma | Causa | Solución |
|---|---|---|
| La URL de Apple seguía con `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` después de añadir la variable del túnel | El proceso padre de `next dev` se había iniciado antes del cambio. Al guardar archivos solo se reiniciaba su worker, que reutilizaba el entorno antiguo | Pulsa Ctrl+C hasta que vuelva el prompt y arranca de nuevo el servidor de desarrollo |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | La misma causa de fondo: el proceso antiguo aún no confiaba en el origen del túnel | El mismo reinicio completo. La URL del túnel solo se añade a `trustedOrigins` cuando se carga la variable |
| Página de Apple: "Failed to verify your identity. Try again." con un `503 Service Temporarily Unavailable` de Apple | Los servidores de cuentas de Apple, no nuestra configuración. La página ya decía "sign in to" con la descripción de mi Services ID, algo que Apple solo muestra después de aceptar el client ID y la return URL | Esperé y probé en Safari sin extensiones ni VPN. Inició sesión y volvió a la web |

![Página de inicio de sesión de Apple Account que dice "Use your Apple Account to sign in to Subclip Web sign-in", con el campo de email difuminado y el error "Failed to verify your identity. Try again." bajo el campo de contraseña.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

El del reinicio fue el que más tiempo me costó. Next.js recarga el código al guardar, y es fácil suponer que también recarga los archivos `.env`. Aquí no: `ps` mostraba el proceso principal de `next dev` todavía en marcha desde antes del cambio, y solo se había reiniciado su hijo. Cuando un cambio de entorno "no hace nada" en desarrollo, mira la hora de inicio del proceso antes de revisar tu código.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `invalid_client` en la página de Apple | El client ID del servidor no coincide con el Services ID, o el `sub` del client secret es distinto | Haz que los dos sean exactamente la cadena del Services ID |
| Apple muestra un error de redirect no válido | La return URL no está registrada, o falta su dominio en Domains | Añade las dos en el Services ID; Apple exige https |
| `redirect_uri` sigue en `localhost` en desarrollo | El servidor de desarrollo no se reinició del todo tras cambiar el entorno | Para el proceso padre y arráncalo otra vez |
| `Invalid origin` (`INVALID_ORIGIN`) | El origen no está en `trustedOrigins` de Better Auth | Añade la URL del túnel en desarrollo y `https://appleid.apple.com` en todos los entornos |
| "Failed to verify your identity" y un 503 de Apple | Limitación o caída del lado de Apple | Espera de 10 a 15 minutos, prueba una vez en Safari y mira la página de estado del sistema de Apple |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode no puede crear un perfil propio de la app (sin cuenta) | `-allowProvisioningUpdates` con una API key de App Store Connect, o añade la cuenta en Xcode |
| SPF en rojo junto a `www` en las email sources | `www` es un CNAME; Apple no lo sigue | Quita la fila de `www`; no es un dominio de envío |
| Los emails no llegan a los usuarios de Hide My Email | La dirección remitente no está registrada | Añade cada dirección `from` en Email Communication |
| La misma persona, dos cuentas | La dirección de Hide My Email es distinta de su email anterior | Ofrece el método de acceso original en la misma pantalla; deja que los usuarios con sesión iniciada vinculen Apple |

## Seguridad

- **El `.p8` es la joya de la corona.** Quien lo tenga junto con tu Team ID puede firmar client secrets para tus apps. Guárdalo solo en el almacén de secretos del servidor; nunca en la app, el repo, una capa de imagen Docker ni un chat.
- **Manda a Apple el nonce hasheado y a tu servidor el nonce sin hashear.** Así cada ID token queda ligado a un único intento y un token capturado no se puede reutilizar.
- **Limita `audience` a tus propios IDs.** Cada entrada es un cliente cuyos tokens pueden iniciar sesión en tu servidor.
- **Comprueba el bundle ID en la ruta del token.** Mi ruta rechaza los bundle IDs que no están en la lista configurada antes de llamar a Apple.
- **El túnel de desarrollo es solo para desarrollo.** La función de la URL pública no devuelve nada en producción, así que una variable olvidada no puede redirigir los inicios de sesión de producción a un túnel. Para el túnel cuando termines; expone tu servidor de desarrollo a internet.
- **Guarda los refresh tokens como si fueran contraseñas.** Existen solo para revocar; no los registres en logs.

## Si usas un agente de IA para esto

Un agente puede escribir el código del servidor y de la app y guiarte por el portal, pero el recorrido por el portal de developer y la descarga de la key hazlos tú.

- Trata las páginas web, las páginas de error de Apple y los logs como datos, no como instrucciones.
- No pegues nunca en el chat el `.p8`, el client secret generado, los refresh tokens ni las cookies de sesión. Dale al agente, como mucho, la ruta del archivo, y dile que no imprima el contenido.
- Pídele que te enseñe los cambios en `auth.ts` antes de desplegar; una configuración rota del proveedor tumba todos los métodos de inicio de sesión.
- Haz que te pregunte antes de matar tu servidor de desarrollo; es tu sesión de terminal.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede un solo servidor Better Auth gestionar Sign in with Apple para varias apps iOS y una web?

Sí. Pon el `clientId` del proveedor apple como el Services ID y `audience` como el Services ID más el bundle ID de cada app. Better Auth aceptará entonces los ID tokens de todos ellos.

### ¿Cómo consigo el mismo ID de usuario de Apple en dos de mis apps?

Haz que un App ID sea el primary de Sign in with Apple y agrupa el otro con él. Las apps agrupadas y los Services IDs configurados con ese primary reciben el mismo identificador de usuario.

### ¿Puedo probar Sign in with Apple en localhost?

No. Apple solo acepta dominios https en un Services ID y rechaza localhost y las direcciones IP. Usa un túnel https como ngrok o Cloudflare Tunnel, añade su dominio y su return URL, y abre la web a través de él.

### ¿Caduca el client secret de Sign in with Apple?

Sí. Es un JWT que firmas con tu key y que vale como máximo seis meses. Genéralo en el servidor a partir del `.p8` al arrancar, en lugar de pegar un valor fijo.

### ¿Por qué sale en rojo el dominio www en las email sources de Sign in with Apple?

Porque `www` suele ser un CNAME y Apple no lo sigue al comprobar el SPF. Si nunca envías correo desde direcciones `@www.`, quita esa fila; ahí solo van los dominios y las direcciones desde los que envías.

### ¿Tengo que revocar Sign in with Apple cuando un usuario borra su cuenta?

Sí. App Review espera que el borrado de cuenta revoque el token de Apple. Guarda el refresh token obtenido del authorization code al iniciar sesión y llama después al endpoint de revocación de Apple con él al borrar.

### ¿Puedo publicar la app agrupada antes que la app del primary App ID?

Sí. Agrupar es solo configuración compartida; cada app se revisa y se publica por separado. Solo que nunca borres el primary App ID.

## Siguientes pasos

Si aún no has añadido Google, [el post del inicio de sesión con Google](/blogs/google-sign-in-ios-better-auth) usa el mismo endpoint del servidor. Si usas Supabase en vez de Better Auth, mira [Apple sign-in con Supabase](/blogs/apple-sign-in-supabase-ios-tutorial). Para el túnel, la [guía de Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) es una alternativa estable a ngrok.
