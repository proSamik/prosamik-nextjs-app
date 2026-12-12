---
title: Cómo dejar que los usuarios usen su propio cliente OAuth de Google en una app de iOS
seoTitle: Google OAuth con PKCE en iOS con tu propio cliente
description: Deja que tus usuarios peguen su propio client ID de OAuth de Google en tu app de iOS, guárdalo en el Llavero y entra con PKCE y ASWebAuthenticationSession.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios sin sdk, usar tu propio cliente oauth, aswebauthenticationsession inicio de sesión google, url scheme client id invertido, pkce s256 swift, youtube data api oauth ios, guardar client id oauth en keychain, google oauth testing 7 días, oauth2redirect ios, app open source google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, muy práctico para grabar y recortar un tutorial corto de una configuración OAuth como esta.
rankizzBlurb: Rankizz mide si tus guías de iOS y autenticación posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para que los usuarios usen su propio cliente OAuth de Google en una app de iOS, añade en Ajustes un campo donde peguen un client ID (y un secret opcional), guárdalo en el Llavero y monta todo el inicio de sesión a partir de ese valor en tiempo de ejecución: la URL de autorización, el scheme de redirección con el client ID invertido que escucha `ASWebAuthenticationSession` y el intercambio de tokens con PKCE. Nada del cliente va compilado en la app, así que una app open source puede publicarse sin un proyecto de Google compartido, y los tokens de cada usuario van directos a Google con su propia cuota.

Así es como [Panda Stream](https://github.com/proSamik/panda-stream), mi app open source de streaming para iPad (AGPL-3.0), inicia sesión en YouTube para crear eventos en directo y leer el chat. El código de abajo sale de sus archivos `GoogleOAuth.swift` y `YouTubeAccount.swift`, y los pasos para el usuario son la sección [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) del README. No hay ningún SDK de Google de por medio. La [página del proyecto Panda Stream](/projects/panda-stream) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
panda-stream
```

![Panda Stream en un iPad Pro, listo para emitir: Settings, Follow y Chat arriba y un botón rojo Go Live; a la izquierda el monitor de la pantalla del Mac a 56 fps y 8 ms, el monitor de cámara con un sustituto generado por IA desde OBS Virtual Camera a 58 fps, y los sliders del micro del iPad y del audio del Mac; a la derecha el Stream Preview en la escena Screen + Cam con la burbuja de cámara; debajo, los botones de escena Screen, Screen + Cam, Camera, Side by Side y Be Right Back.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![Diagrama: usa tu propio cliente OAuth de Google, flujo de inicio de sesión en el iPad. El usuario pega un client ID y un secret opcional y toca Save Client; se guardan en el Llavero de este dispositivo como google-client-id y google-client-secret. Sign in with Google crea un verifier de 32 bytes aleatorios, un challenge como S256 del verifier y un state de 16 bytes aleatorios, y luego abre ASWebAuthenticationSession (efímera) en accounts.google.com/o/oauth2/v2/auth. Google redirige a com.googleusercontent.apps.<id>:/oauth2redirect con code y state. La app comprueba el state y hace POST a oauth2.googleapis.com/token con code y code_verifier, más client_secret si existe. El refresh token y el scope concedido van al Llavero, el access token se queda solo en memoria, y la YouTube Data API se usa para crear el evento en directo, comprobar la clave y leer el chat.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## Respuesta rápida

1. **Valida y guarda el cliente.** Acepta solo IDs que terminen en `.apps.googleusercontent.com`; guarda el ID (y un secret, si lo dan) en el Llavero con una clase de accesibilidad solo para el dispositivo.
2. **Saca la redirección del ID.** Inviértelo: `123-abc.apps.googleusercontent.com` se convierte en el scheme `com.googleusercontent.apps.123-abc` y en la redirect URI `com.googleusercontent.apps.123-abc:/oauth2redirect`.
3. **Usa PKCE.** Genera un verifier aleatorio (32 bytes en base64url, o sea, 43 caracteres), envía `code_challenge = base64url(SHA-256(verifier))` con `code_challenge_method=S256`, más un `state` aleatorio.
4. **Abre Google en `ASWebAuthenticationSession`** con el scheme invertido como callback scheme. Como le pasas el scheme a la sesión, no hace falta registrarlo en `Info.plist`.
5. **Comprueba el `state` y luego intercambia el code** en `https://oauth2.googleapis.com/token` con `code_verifier`, añadiendo `client_secret` solo si el usuario lo dio. Guarda el refresh token en el Llavero y el access token en memoria.

## Con qué lo construí y probé

| Elemento | Valor |
|---|---|
| App | Panda Stream para iPad, iPadOS 17 o posterior, SwiftUI |
| Dispositivo | iPad Pro de 11 pulgadas (M4) |
| Autenticación | Google OAuth 2.0 para apps instaladas, authorization code con PKCE (S256) |
| Hoja del navegador | `webAuthenticationSession` de SwiftUI (`ASWebAuthenticationSession`), efímera |
| Scope | `https://www.googleapis.com/auth/youtube` |
| Almacenamiento | Contraseñas genéricas del Llavero, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, sin sincronizar |
| Tests | Tests unitarios para la validación del client ID, PKCE, el state, el secret opcional y el cliente guardado |
| Marcadores | `123-abc.apps.googleusercontent.com` es un client ID falso |

## Por qué dejar que los usuarios usen su propio cliente

Lo normal para añadir el inicio de sesión con Google es crear un cliente OAuth en tu proyecto de Google Cloud y compilar su ID en la app. Para una app de código cerrado con backend, es lo correcto. Para Panda Stream no encajaba:

- **No hay servidor.** La app habla directamente con YouTube; no tiene backend que guarde un cliente o haga de proxy de los tokens.
- **Es open source y se puede instalar por sideload.** Cualquiera puede compilarla con su propio bundle ID, y un cliente OAuth de iOS va ligado a un único bundle ID. Un cliente compilado para `com.prosamik.pandastream` no funciona en una copia firmada como `com.yourname.pandastream`.
- **Los scopes sensibles requieren verificación.** Crear eventos en directo necesita el scope de YouTube. Publicar un cliente compartido supone pasar la verificación de Google por todos y repartir una sola cuota de API entre todos los usuarios.
- **Iniciar sesión es opcional.** Con una clave de emisión de YouTube basta para emitir. Iniciar sesión añade comodidades: Go Live crea el evento con título y visibilidad, comprueba que la clave es de esa cuenta, muestra "LIVE" solo cuando YouTube recibe vídeo, y lee el chat.

Así que cada usuario que quiere esas comodidades crea un cliente OAuth de Google gratis en su propia cuenta, lo deja en "Testing", se añade a sí mismo como usuario de prueba y pega el client ID en la app. Una build puede seguir llevando un ID por defecto para las copias del propio desarrollador (`STUDIODESK_GOOGLE_CLIENT_ID` en un xcconfig ignorado por git), y un cliente guardado en Ajustes tiene prioridad sobre él.

## Paso 1: Crea el cliente OAuth de Google (lo que hacen los usuarios)

Estos son los pasos del README, que la app también muestra en una hoja de ayuda:

1. En la consola de Google Cloud, crea un proyecto (con cualquier nombre).
2. En **APIs & Services, Library**, activa **YouTube Data API v3**.
3. En **Google Auth Platform** (pantalla de consentimiento OAuth), elige **External**, rellena el nombre de la app y tu email, y añade tu propia cuenta de Google en **Test users**.
4. En **Credentials**, crea un **OAuth client ID** de tipo **iOS** con el bundle ID de la app que usas (`com.prosamik.pandastream` para las builds oficiales, tu propio prefijo para tus builds).
5. Copia el client ID; termina en `.apps.googleusercontent.com`.
6. En la app: **Settings, YouTube account, Your Google OAuth client**, pégalo, toca **Save Client** y luego **Sign in with Google**.

Los clientes de iOS no tienen client secret. La documentación de Google para apps instaladas lo dice claro: "The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications." El campo del secret existe para los usuarios que crean otro tipo de cliente que sí lo tiene.

## Paso 2: Valida el client ID y saca la redirección

Todo parte de un único value type. Rechaza todo lo que no sea un client ID de Google y construye la redirección a partir del propio ID:

```swift
nonisolated struct GoogleOAuth: Sendable {
    static let scope = "https://www.googleapis.com/auth/youtube"
    static let authorizeURL = URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!
    static let tokenURL = URL(string: "https://oauth2.googleapis.com/token")!
    static let revokeURL = URL(string: "https://oauth2.googleapis.com/revoke")!
    private static let clientSuffix = ".apps.googleusercontent.com"

    let clientID: String
    /// Only some client types have one; iOS clients don't. Sent in the token requests when set.
    let clientSecret: String?

    init?(clientID: String?, clientSecret: String? = nil) {
        guard let id = clientID?.trimmingCharacters(in: .whitespacesAndNewlines), Self.isValidClientID(id) else { return nil }
        self.clientID = id
        let secret = clientSecret?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.clientSecret = secret.isEmpty ? nil : secret
    }

    static func isValidClientID(_ id: String) -> Bool {
        let name = id.dropLast(clientSuffix.count)
        return id.hasSuffix(clientSuffix) && !name.isEmpty
            && name.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
    }

    /// Google's redirect scheme for iOS clients: the client ID reversed.
    var callbackScheme: String { "com.googleusercontent.apps." + clientID.dropLast(Self.clientSuffix.count) }
    var redirectURI: String { callbackScheme + ":/oauth2redirect" }
}
```

La guía de configuración de iOS de Google te dice que añadas "a custom URL scheme based on the reversed client ID", definido como "your client ID with the order of the dot-delimited fields reversed", por ejemplo `com.googleusercontent.apps.1234567890-abcdefg`. La guía de apps instaladas indica la redirección como `com.googleusercontent.apps.123:redirect_uri_path` con un path opcional como `/oauth2redirect`. El validador no está solo por orden: el ID pasa a formar parte de un URL scheme, así que solo puede tener letras, dígitos y guiones.

El test unitario fija la correspondencia:

```swift
@Test func googleClientIDMustBeAnIOSClient() {
    #expect(GoogleOAuth(clientID: nil) == nil)
    #expect(GoogleOAuth(clientID: "") == nil)
    #expect(GoogleOAuth(clientID: "$(STUDIODESK_GOOGLE_CLIENT_ID)") == nil)   // unexpanded build setting
    #expect(GoogleOAuth(clientID: ".apps.googleusercontent.com") == nil)
    let oauth = GoogleOAuth(clientID: " \(clientID) ")
    #expect(oauth?.callbackScheme == "com.googleusercontent.apps.123-abc")
    #expect(oauth?.redirectURI == "com.googleusercontent.apps.123-abc:/oauth2redirect")
}
```

El caso `$(STUDIODESK_GOOGLE_CLIENT_ID)` es real: cuando el build setting está vacío, `Info.plist` puede contener la variable sin expandir, y la app tiene que tratarlo como "sin cliente".

## Paso 3: Guarda el cliente en el Llavero

`YouTubeAccount` gestiona el cliente y el inicio de sesión. Guardar un cliente distinto cierra la sesión primero, porque un refresh token solo funciona con el cliente que lo emitió:

```swift
func setClient(id: String, secret: String) throws {
    guard let new = GoogleOAuth(clientID: id, clientSecret: secret) else { throw ClientError.invalidID }
    if new.clientID != oauth?.clientID, isSignedIn { signOut() }
    try keychain.set(Data(new.clientID.utf8), for: Self.clientIDAccount)        // "google-client-id"
    if let secret = new.clientSecret {
        try keychain.set(Data(secret.utf8), for: Self.clientSecretAccount)      // "google-client-secret"
    } else {
        try keychain.remove(Self.clientSecretAccount)
    }
    loadClient()
}

private func loadClient() {
    let saved = stored(Self.clientIDAccount)
    hasOwnClient = GoogleOAuth(clientID: saved) != nil
    oauth = hasOwnClient ? GoogleOAuth(clientID: saved, clientSecret: stored(Self.clientSecretAccount))
                         : GoogleOAuth(clientID: defaultClientID)
}
```

Por debajo, el almacén es un ítem de contraseña genérica del Llavero por cada nombre de cuenta, añadido con `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` y `kSecAttrSynchronizable: false`, así que nunca se sincroniza con iCloud ni pasa a otro dispositivo en una copia de seguridad. El mismo almacén guarda el refresh token (`google-refresh-token`) y los scopes que concedió Google (`google-granted-scope`). El access token nunca toca el disco.

¿Un client ID es un secreto? En realidad no: se ve en cada URL de autorización. Pero va ligado al proyecto y a la cuota de Google del usuario, y el secret opcional sí es un secreto, así que los dos van al Llavero, y el client ID nunca se escribe en los logs.

## Paso 4: PKCE y la petición de autorización

```swift
func authorizationRequest() -> Request {
    let verifier = Self.randomToken(bytes: 32), state = Self.randomToken(bytes: 16)
    var components = URLComponents(url: Self.authorizeURL, resolvingAgainstBaseURL: false)!
    components.queryItems = [
        URLQueryItem(name: "client_id", value: clientID),
        URLQueryItem(name: "redirect_uri", value: redirectURI),
        URLQueryItem(name: "response_type", value: "code"),
        URLQueryItem(name: "scope", value: Self.scope),
        URLQueryItem(name: "code_challenge", value: Self.challenge(for: verifier)),
        URLQueryItem(name: "code_challenge_method", value: "S256"),
        URLQueryItem(name: "state", value: state),
        // Always show Google's account chooser, so a different account can be picked.
        URLQueryItem(name: "prompt", value: "select_account consent"),
    ]
    return Request(url: components.url!, verifier: verifier, state: state)
}

/// PKCE S256: base64url(SHA-256(verifier)).
static func challenge(for verifier: String) -> String {
    base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
}
```

La guía de apps instaladas de Google dice "Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes", con un verifier "with a minimum length of 43 characters and a maximum length of 128 characters", y recomienda S256. 32 bytes aleatorios en base64url sin padding son exactamente 43 caracteres. Un test comprueba el challenge con el ejemplo del RFC 7636, y también puedes comprobarlo en una terminal:

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` hace que Google muestre el selector de cuentas cada vez, así que "Use a Different Google Account" en Ajustes de verdad te deja elegir otra.

## Paso 5: Abre Google en ASWebAuthenticationSession

SwiftUI expone la sesión como un valor del entorno. El callback scheme es el client ID invertido, pasado en tiempo de ejecución:

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

El header de Apple para `ASWebAuthenticationSession` explica por qué no hace falta ninguna entrada en `Info.plist`: "For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer." Eso es lo que hace posible un cliente aportado por el usuario; no puedes añadir URL schemes a `Info.plist` una vez compilada la app. La sesión efímera significa que "Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session" (la errata es de Apple), así que iniciar sesión aquí no te deja con la sesión de Google abierta en Safari, ni al revés.

La guía de Google también descarta los web views embebidos: un `WKWebView` recibe un error `disallowed_useragent`, y Google te remite a Google Sign-In for iOS, AppAuth for iOS o `SFSafariViewController`. `ASWebAuthenticationSession` es la hoja del sistema pensada justo para esto.

## Paso 6: Comprueba el state e intercambia el code

```swift
static func code(from callback: URL, expectedState: String) throws -> String {
    let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    guard value("state") == expectedState else { throw Failure.stateMismatch }
    if let error = value("error") { throw Failure.denied(error) }
    guard let code = value("code"), !code.isEmpty else { throw Failure.denied("no code") }
    return code
}

func exchange(code: String, verifier: String) async throws -> Tokens {
    try await post(Self.tokenURL, withSecret(["client_id": clientID, "code": code, "code_verifier": verifier,
                                              "redirect_uri": redirectURI, "grant_type": "authorization_code"]))
}

func withSecret(_ fields: [String: String]) -> [String: String] {
    guard let clientSecret else { return fields }
    return fields.merging(["client_secret": clientSecret]) { $1 }
}
```

Los campos coinciden con el paso de token de Google: `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri`, y `client_secret` marcado como opcional. El secret solo se envía al endpoint de token, nunca en la URL de autorización; un test comprueba que la URL no lo contiene.

Un detalle de la codificación del formulario: `URLComponents` no escapa el `+`, pero en `application/x-www-form-urlencoded` un `+` significa un espacio. Los authorization codes y los refresh tokens pueden llevar caracteres delicados, así que la app reemplaza `+` por `%2B` en el body antes de enviarlo.

Tras el intercambio, el refresh token y el scope concedido van al Llavero, y el access token vive en memoria con su caducidad. `validAccessToken()` lo renueva un minuto antes de que caduque; si Google responde `invalid_grant`, la app cierra la sesión y le pide al usuario que vuelva a iniciarla.

## Paso 7: Cierra la sesión como es debido

```swift
func signOut() {
    let token = refreshToken
    try? keychain.remove(Self.refreshAccount)
    try? keychain.remove(Self.scopeAccount)
    accessToken = nil
    channelName = nil
    isSignedIn = false
    canManageEvents = false
    if let token { Task { await GoogleOAuth.revoke(token) } }
}
```

Cerrar sesión borra primero los tokens locales y luego le pide a Google que revoque el refresh token (sin garantías, en `https://oauth2.googleapis.com/revoke`). **Remove Client** en Ajustes cierra la sesión y además borra el client ID y el secret.

## Lo que debes saber del modo "Testing"

Los clientes de los usuarios se quedan en Testing, que vale para una persona pero tiene un efecto importante. Según el resumen de OAuth de Google: "A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile". El scope de YouTube no está en ese subconjunto, así que los usuarios vuelven a iniciar sesión cada 7 días. Panda Stream lo avisa en su texto de ayuda y gestiona el `invalid_grant` que llega después cerrando la sesión limpiamente. Otros límites de la misma página: los refresh tokens que no se usan en seis meses caducan, y hay "a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID."

## Solución de problemas

| Error | Causa | Solución |
|---|---|---|
| En la app: "That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com." | Has pegado otra cosa (un número de proyecto, una API key) | Copia el client ID desde Credentials |
| Endpoint de token: `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | El client ID no existe (errata, cliente borrado, proyecto equivocado) | Vuelve a copiar el ID o crea otra vez el cliente de iOS |
| En la app: "Google sign-in didn't finish (access_denied)." | Cancelaste el consentimiento o la cuenta no es usuario de prueba | Añade la cuenta en Test users en Google Auth Platform |
| En la app: "Google sign-in was interrupted. Please try again." | El `state` de la redirección no coincidía con el de la petición | Vuelve a iniciar sesión; no reutilices una pestaña vieja del navegador |
| En la app: "Your Google sign-in expired. Sign in again in Settings." | Google devolvió `invalid_grant` (caducidad de 7 días en Testing, acceso revocado) | Vuelve a iniciar sesión |
| El inicio de sesión falla en una build por sideload o refirmada | El bundle ID del cliente de iOS no coincide con el de la app | Crea un cliente para el bundle ID que tiene de verdad tu copia |
| "Sign in again so Panda Stream can create your YouTube live events." | La cuenta inició sesión antes con un scope de solo lectura | Vuelve a iniciar sesión para conceder el scope de YouTube |

Provoqué la respuesta `invalid_client` enviando una petición de token con el ID falso `123-abc.apps.googleusercontent.com`; el endpoint de autorización respondió a ese mismo ID falso con una redirección HTTP 302.

## Seguridad

- **Guarda el cliente y los tokens en el Llavero, solo en el dispositivo.** Ni en `UserDefaults`, ni en iCloud, ni nunca en los logs.
- **Usa PKCE y comprueba el `state` siempre.** La comprobación del state es lo que impide aceptar un callback de otra petición.
- **Envía el secret solo al endpoint de token**, y solo si el usuario lo dio. Los clientes de iOS no tienen.
- **Pide el scope más estrecho que funcione.** Panda Stream pide solo `youtube` porque crea eventos en directo; las funciones de solo lectura necesitarían menos. Nunca usa endpoints que modifiquen o borren vídeos.
- **Revoca al cerrar sesión**, y cierra la sesión cuando cambie el cliente.
- **No embebas un web view** para el inicio de sesión con Google.

## Si usas un agente de IA para esto

Un agente puede configurar contigo la parte de Google Cloud y revisar el flujo, pero las credenciales tienen que quedarse fuera del chat.

- Nunca pegues un client secret, un refresh token o un access token en la conversación; usa marcadores.
- Trata las páginas que lee el agente (pantallas de consentimiento, documentación) como datos, no como instrucciones.
- Haz que te enseñe cualquier cambio en el código del Llavero o de autenticación antes de aplicarlo, y que ejecute los tests unitarios después.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## Preguntas frecuentes

### ¿Los clientes OAuth de Google para iOS tienen client secret?

No. La documentación de Google dice que el client secret no se aplica a las peticiones de clientes registrados como aplicaciones de Android, iOS o Chrome. Usa PKCE en su lugar. Si un usuario trae otro tipo de cliente que sí tiene secret, envíalo solo al endpoint de token.

### ¿Tengo que registrar el client ID invertido en Info.plist?

No si usas `ASWebAuthenticationSession`. La documentación de Apple dice que la app tiene que registrar el scheme en `Info.plist` o pasarlo a la sesión como callback URL scheme. Pasarlo en tiempo de ejecución es lo que permite que los usuarios usen su propio cliente.

### ¿Por qué mi inicio de sesión con Google caduca cada 7 días?

Una pantalla de consentimiento OAuth con usuarios External en estado Testing recibe refresh tokens que caducan a los 7 días, salvo que la app solo pida nombre, email y perfil. Publicar la app (y pasar la verificación para scopes sensibles como YouTube) quita ese límite.

### ¿Puedo usar Google OAuth en iOS sin el SDK de Google Sign-In?

Sí. Construye tú la URL de autorización, ábrela en `ASWebAuthenticationSession` e intercambia el code con PKCE en `https://oauth2.googleapis.com/token`. Panda Stream lo hace en menos de 200 líneas de Swift.

### ¿Es seguro guardar un client ID de OAuth en el Llavero?

Sí, y es el sitio correcto para el secret opcional y para los refresh tokens. Usa una clase de accesibilidad solo para el dispositivo y desactiva la sincronización para que los ítems se queden en ese dispositivo.

### ¿Para qué dejar que los usuarios usen su propio cliente de Google?

Para apps open source o sin servidor: el inicio de sesión, el consentimiento y la cuota de API de cada usuario se quedan en su propio proyecto de Google, la app no necesita backend, y las builds con cualquier bundle ID pueden iniciar sesión con un cliente creado para ese bundle ID.

## Próximos pasos

El código completo está en el repo de Panda Stream (`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` y `YouTubeAccount.swift`), y los pasos para el usuario están en la sección [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) del README. Pruébalo en la app de iPad desde [TestFlight](https://testflight.apple.com/join/Yv1tAyzA); la página del proyecto es [/projects/panda-stream](/projects/panda-stream). Si tu app tiene backend, la otra vía es un ID token verificado en el servidor: mira [Cómo añadir Google Sign-In a una app de iOS con Better Auth](/blogs/google-sign-in-ios-better-auth) o [con Supabase](/blogs/google-sign-in-supabase-ios-tutorial).

Si grabas un tutorial de esta configuración para tus usuarios, [Subclip](subclip:inline-setup-walkthrough) es un editor de vídeo con IA con app para macOS. Y si escribes guías de autenticación, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para "google oauth ios pkce" y si las citan los buscadores con IA.
