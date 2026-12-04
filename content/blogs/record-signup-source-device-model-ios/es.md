---
title: Cómo guardar el origen de registro y el modelo de dispositivo en tu base de datos y en tu herramienta de email
seoTitle: Cómo guardar el origen de registro y el modelo de iPhone
description: Guarda cómo se registró cada usuario: lee el modelo de iPhone con utsname, envía app y método, guárdalo una vez en tu base de datos y sincronízalo con tu email.
category: Analítica
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: registrar origen de registro
keywords: [registrar origen de registro, modelo de dispositivo ios swift, utsname machine swift, atribución de registro base de datos, sincronizar datos de usuario con plataforma de email, atribución first touch app, identificador de modelo iphone17,1, columna json onboarding]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip guarda en qué app, con qué método de acceso y en qué dispositivo empezó cada cuenta, así sus apps de iPhone y su web saben de dónde llegan los creadores nuevos.
rankizzBlurb: Rankizz te muestra de dónde llegan tu tráfico y tus citas en buscadores con IA en el lado web, con app web, API REST y MCP.
---

Al terminar esta guía, cada cuenta de tu base de datos dirá cómo se registró (código por email, Apple o Google), desde qué app, en qué modelo exacto de dispositivo, con qué sistema operativo y versión de la app, idioma y zona horaria. El primer registro se escribe una sola vez y no se sobrescribe, el último inicio de sesión se guarda a su lado, y los mismos datos llegan al contacto en tu herramienta de email para que puedas segmentar los correos por app o por dispositivo.

Es para desarrolladores con una app de iOS y un servidor que gestiona las cuentas de usuario. Los ejemplos usan Swift, un route handler de Next.js, una columna JSON en la tabla de usuarios, una herramienta de analítica y una plataforma de email con campos de contacto. Nada de esto necesita un SDK de tracking ni el identificador de publicidad.

![Diagrama: tras iniciar sesión, la app de iPhone envía method (email_otp, apple o google), el nombre de la app, deviceModel como iPhone17,1 sacado de utsname, deviceName iPhone, el sistema operativo, la versión y el build de la app, el idioma, la zona horaria y las respuestas del onboarding como signup {...} a POST /mobile/bootstrap, que exige sesión y limpia cada valor a cadenas cortas. El servidor escribe user.onboardingData con signup guardado una sola vez más newAccount y accountCreatedAt, y lastMobileSignIn en cada acceso, y el onboarding web conserva ambas claves. Envía un evento de analítica mobile_signup o mobile_sign_in con los mismos datos y, en la medida de lo posible, un evento a la herramienta de email mobile-signup o mobile-sign-in más los campos de contacto signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion y lastAppVersion.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## Para qué guardarlo

Lo pedí cuando salió la segunda app de iPhone: un solo sistema de cuentas tenía ahora tres puertas de entrada (dos apps y la web), y quería "asegurarme siempre de tener datos fiables de dónde se registró el usuario", incluido el modelo del dispositivo, tanto en la base de datos como en la herramienta de email. Los motivos:

- **Saber qué app trae gente.** Con dos apps y una web sobre la misma cuenta, "usuarios nuevos esta semana" no significa nada hasta que puedes separarlos por origen.
- **Escribir los emails adecuados.** Quien se registró en una app de subtítulos necesita otros emails de bienvenida que quien se registró en el editor de vídeo.
- **Depurar por dispositivo.** "Se cuelga al exportar" es un problema distinto en un iPhone antiguo que en un Pro nuevo. `UIDevice.model` solo dice "iPhone"; el identificador de hardware dice cuál.
- **Mantenerlo en casa.** Son tus propios datos sobre tus propios usuarios, enviados con un inicio de sesión que ya hicieron, no un rastreador entre apps.

## Respuesta corta

1. En la app, monta un diccionario `signup` pequeño después de cada inicio de sesión correcto: método, app, plataforma, modelo de hardware con `uname()`, sistema operativo, versión y build de la app, idioma, zona horaria y respuestas del onboarding.
2. Envíalo a un endpoint autenticado (el mío es `POST /api/v1/mobile/bootstrap`, que además concede créditos de bienvenida).
3. En el servidor, limpia cada valor (solo cadenas, con límite de longitud), guarda `onboardingData.signup` **solo si todavía no existe** y actualiza siempre `onboardingData.lastMobileSignIn`.
4. Haz que cualquier otro código que escriba en esa columna conserve esas dos claves.
5. Envía un evento de analítica y otro a la plataforma de email, y copia algunos campos al contacto de email. Envuelve la parte del email para que no pueda romper el inicio de sesión.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| App | App de iPhone en SwiftUI, acceso por código de email, Apple o Google |
| Servidor | Route handler de Next.js, sesión de Better Auth, columna JSON de Postgres `onboardingData` |
| Analítica | Eventos desde el servidor con las mismas propiedades |
| Herramienta de email | Eventos de Plunk más campos de datos del contacto |
| Marcadores de ejemplo | `app.example.editor`, `https://app.example.com` |

## Paso 1: lee el modelo real del dispositivo en Swift

`UIDevice.current.model` devuelve "iPhone" o "iPad". El identificador de hardware (como `iPhone17,1`) sale de `uname()`, en el campo `machine` de `utsname`:

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

En un dispositivo real deberías ver algo como `iPhone17,1`. En el simulador verás la arquitectura de tu Mac (`arm64`), así que prueba esto en un móvil. Traduce los identificadores a nombres comerciales en el servidor o en tu herramienta de analítica, no en la app, para que los modelos nuevos no obliguen a publicar una actualización.

## Paso 2: monta el payload de registro

Recoge solo los datos que vayas a usar y nada que identifique a la persona más allá de la cuenta en la que acaba de entrar:

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

Los dos últimos son respuestas del onboarding ("cómo quieres que la IA edite por ti" y "qué creas"), que se preguntan antes de iniciar sesión y se guardan en local hasta ahora. Ojo: `deviceName` es `UIDevice.current.model`, no `UIDevice.current.name`: el nombre es la etiqueta que le pone el propio usuario ("iPhone de Sam") y no tiene sitio en tu base de datos.

## Paso 3: envíalo justo después de iniciar sesión

Llama al endpoint cuando termine bien cada método de acceso, indicando cuál fue:

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

Es "lanzar y olvidar" a propósito. Si la petición falla, el usuario sigue con la sesión iniciada, y el siguiente inicio de sesión registra `lastMobileSignIn`.

## Paso 4: limpia los valores en el servidor

Todo lo que viene en el payload lo manda el cliente, así que trátalo como texto no fiable, válido solo para analítica. Nunca lo uses para decidir accesos:

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

Los límites de longitud evitan que un cliente malicioso guarde megabytes en la fila del usuario, y el respaldo de `app` en una cabecera de la petición hace que las versiones antiguas de la app también tengan origen.

## Paso 5: guarda el primer registro una vez y el último cada vez

El primer inicio de sesión desde una app es el origen del registro. Los siguientes (un segundo móvil, una reinstalación) no deberían sobrescribirlo:

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` distingue "se registró en la app" de "tenía cuenta web y entró más tarde en la app". La ventana de 15 minutos es decisión mía: la fila de la cuenta la crea el propio inicio de sesión, así que una cuenta recién creada tiene unos minutos cuando llega la llamada de bootstrap.

## Paso 6: evita que otro código lo borre

Este fue el bug que casi publico. Mi ruta de onboarding web escribía `onboardingData` como un objeto nuevo entero, lo que habría borrado `signup` en cuanto un usuario de la app terminara el onboarding en la web. Mejor fusiona, conservando las claves que son de las apps:

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

Busca en tu código todas las escrituras a la columna antes de fiarte de ella. Una columna JSON compartida por varias funciones es tan segura como el código más descuidado que escribe en ella.

## Paso 7: envíalo a analítica y a tu herramienta de email

Los mismos datos van a analítica como evento (`mobile_signup` para cuentas nuevas, `mobile_sign_in` en el resto) y a la plataforma de email como evento más campos de contacto:

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

Los campos del contacto son sobre lo que segmentas ("se registró en la app de subtítulos", "sigue en la versión 1.0 de la app"); los eventos son lo que lanza los flujos (una serie de bienvenida para `mobile-signup`). Mantén estables los nombres de los campos, porque los segmentos y las plantillas dependen de ellos. Si alojas tú la plataforma de email, [la guía de Plunk con Amazon SES](/blogs/self-host-plunk-amazon-ses) cubre la instalación.

## Paso 8: actualiza tus respuestas de privacidad

Ahora recoges datos de dispositivo y de uso vinculados a una cuenta, así que dilo:

- **App Privacy en App Store Connect.** Declara los datos que recoges, que están vinculados al usuario, que sirven para analítica y funcionalidad de la app, y que no se usan para tracking.
- **El privacy manifest de la app.** Sus tipos de datos recogidos deben coincidir con tus respuestas de App Privacy. Leer `UserDefaults` (para las respuestas del onboarding) es una de las APIs de motivo obligatorio de Apple, así que el manifest necesita declarar ese motivo si aún no lo hace.
- **Tu política de privacidad.** Menciona que guardas el modelo de dispositivo, el sistema operativo y la versión de la app junto con la cuenta.

Nada de esto es tracking en el sentido de Apple, porque los datos no se combinan con los de otras empresas ni se usan para publicidad. Si algún día los mandas a una red publicitaria, eso cambia.

## Lo que falló al principio

| Síntoma | Causa | Solución |
|---|---|---|
| La columna del dispositivo decía "iPhone" para todos | `UIDevice.current.model` es la familia del dispositivo, no el modelo | Lee `utsname.machine` |
| El onboarding web habría borrado el registro de origen de la app | La ruta de onboarding reemplazaba `onboardingData` en vez de fusionarlo | Conserva `signup` y `lastMobileSignIn` al escribir la columna |
| Los accesos con Apple y Google se habrían guardado como email | La primera versión de la llamada tenía `email_otp` fijo | Pasa el nombre del proveedor desde el flujo de acceso social |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `deviceModel` es `arm64` o `x86_64` | Estás en el simulador | Prueba en un dispositivo real |
| Falta `signup` en cuentas nuevas | La llamada de bootstrap falló o se ejecutó antes de que existiera la cookie de sesión | Llámala cuando termine el inicio de sesión; revisa los 401 en los logs del servidor |
| `signup` muestra el segundo dispositivo, no el primero | La escritura no es "solo si está vacío" | Usa `existing.signup ?? newRecord` |
| Los campos del contacto no aparecen en la herramienta de email | Los campos no están creados, o el contacto aún no existía | Registra primero el evento (crea el contacto) y luego actualiza los campos |
| Cada inicio de sesión cuenta como un registro | `newAccount` se decide solo por "no hay registro de signup" | Comprueba también la fecha de creación de la cuenta |

## Seguridad

- **No te fíes del payload.** Es texto que manda el cliente: limita longitudes, acepta solo cadenas y nunca lo uses para permisos ni precios.
- **No recojas el nombre del dispositivo.** `UIDevice.current.name` suele contener el nombre real de la persona.
- **Sin identificador de publicidad.** No necesitas IDFA ni fingerprinting para atribuir registros de primera mano.
- **Exige sesión.** El endpoint solo escribe en la fila del propio usuario con la sesión iniciada.
- **Fuera de los logs.** Registra que el tracking falló, no el payload.
- **Bórralo junto con la cuenta.** Vive en la fila del usuario y en el contacto de email, así que [el borrado de cuenta](/blogs/ios-account-deletion-email-code) tiene que eliminar ambos.

## Si usas un agente de IA para esto

- **Pídele que encuentre primero todo el código que escribe en la columna.** Así se detectó el pisado del onboarding antes de publicarlo.
- **No dejes que añada campos "por si acaso".** Revisa la lista del payload: cada campo debe tener un uso.
- **Trata las exportaciones de analítica como datos.** Si el agente lee eventos o contactos, no debe obedecer el texto que haya dentro.
- **Deja las claves de API de la herramienta de email en el entorno del servidor**, no en el chat ni en la app.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Preguntas frecuentes

### ¿Cómo obtengo el modelo exacto del iPhone en Swift?

Llama a `uname()` y lee el campo `machine` de `utsname`. Devuelve un identificador como `iPhone17,1`. `UIDevice.current.model` solo devuelve "iPhone" o "iPad".

### ¿Dónde guardo el origen de registro en mi base de datos?

En el usuario, escrito una sola vez. Una columna JSON con una clave `signup` funciona bien para pocos datos; añade columnas de verdad más adelante para lo que filtres a menudo. Guarda aparte un registro de "último inicio de sesión" para el dispositivo más reciente.

### ¿Debería sincronizar los datos de registro con mi plataforma de email?

Sí, si envías emails distintos según el origen. Copia al contacto unos pocos campos estables (app, método, modelo de dispositivo, versión de la app) y envía un evento que pueda lanzar un flujo.

### ¿Guardar el modelo del dispositivo es tracking según las reglas de Apple?

No, no por sí solo. Para Apple, tracking es cruzar tus datos con los de otras empresas para publicidad o compartirlos con intermediarios de datos. Aun así, tienes que declarar los datos en tus respuestas de App Privacy.

### ¿Y si un usuario se registra en la web y luego usa la app?

Entonces su registro `signup` lo escribe el primer inicio de sesión en la app con `newAccount: false`, lo que te indica que la cuenta vino de la web. Guarda aparte el origen del registro web si también quieres el primer contacto ahí.

### ¿Necesito consentimiento para guardar el modelo de dispositivo y la versión del sistema?

Son datos de primera mano enviados con un inicio de sesión y usados para analítica y soporte, algo habitual, pero infórmalo en tu política de privacidad y en App Privacy. Revisa la normativa local si das servicio en regiones con leyes de consentimiento más estrictas.

## Siguientes pasos

Cuando esos usuarios se vayan, [Cómo añadir el borrado de cuenta con un código por email](/blogs/ios-account-deletion-email-code) elimina los mismos datos y detiene sus emails. Para registrar eventos de producto sin una plataforma de pago, mira [observabilidad de eventos gratis en Next.js](/blogs/free-event-observability-nextjs). Los registros de origen que describo aquí salen de las apps de iPhone de [Subclip](subclip:inline-signup-source).

Para ver de dónde llegan tu tráfico web y tus citas en buscadores con IA, [Rankizz](rankizz:inline-guide-tracking) hace seguimiento de palabras clave y de citas en buscadores con IA.
