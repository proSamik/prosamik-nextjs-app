---
title: Cómo arreglar una build de TestFlight atascada en Processing en App Store Connect (qué hacer y en qué orden)
seoTitle: Cómo arreglar una build de TestFlight atascada en Processing
description: ¿Tu build lleva días en Processing? Revisa tu app, espera 24 horas, contacta con Apple y luego haz bisect. Lo mío era una carpeta llamada payload.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: build de testflight atascada en processing
keywords: [build atascada en processing app store connect, testflight atascado en processing, testflight se queda en processing, testflight tarda mucho en procesar, cuánto tarda testflight en procesar una build, tiempo de procesamiento testflight, la build no aparece en app store connect, la build no aparece en testflight, app store connect procesando build durante días, buildUploads PROCESSING, xcode upload succeeded pero no aparece la build, altool estado de la build, app store connect processing no termina, carpeta payload ipa, bisect build ios, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: Las dos apps de esta historia son las apps de iPhone de Subclip, y la carpeta que bloqueaba el procesamiento guardaba los presets de subtítulos y las fuentes del renderizador offline de Subclip.
rankizzBlurb: Rankizz mide si tus guías de solución de problemas de iOS posicionan en Google y si las citan los buscadores con IA, para que quien tenga la misma build atascada las encuentre.
---

Durante diez días, cada build de TestFlight que subía se quedaba en "Processing" en App Store Connect y nunca salía de ahí. Dos apps, una cuenta, decenas de subidas. La subida siempre decía que había ido bien. Ni un error, ni un aviso, ni un email. Ni Apple Support, ni los Developer Forums, ni Feedback Assistant supieron decirme por qué.

La causa era una carpeta dentro de mi app llamada `payload`. Renombrarla a `bundle-data` arregló las dos apps.

**Actualización del 12 de diciembre: Apple lo confirmó.** El equipo de App Store de Apple me respondió que el procesamiento falla con un error interno cuando el bundle de la app tiene una carpeta llamada `payload`, con cualquier combinación de mayúsculas y minúsculas, junto al ejecutable, porque su procesamiento confunde esa carpeta con la estructura del propio `.ipa`. Su solución es la misma que encontré yo: renombrar la carpeta (sugirieron algo como `web-assets`), actualizar todo lo que en la app use el nombre antiguo y subir una build nueva. Los detalles, en [La respuesta de Apple](#la-respuesta-de-apple).

Este post son dos cosas. Primero, el orden que seguiría la próxima vez que una build se quede en Processing, para que no pierdas diez días como yo. Segundo, la historia del debugging: cómo una app mínima y un bisect encontraron un problema de una sola palabra que nadie más veía. Los IDs y las claves son marcadores.

![Qué hacer cuando una build de TestFlight se queda atascada en Processing, en orden: revisa tu app, espera 24 horas, contacta con Apple Developer Support, publica en los Developer Forums, abre un Feedback Assistant y luego haz bisect con una app mínima](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## Respuesta rápida

1. **Asume que puede ser tu app.** Mira qué ha cambiado desde la última build que sí se procesó: recursos nuevos, paquetes nuevos, scripts de firma nuevos. Si la causa está en tu bundle, Apple no te lo va a poder decir, y te toca encontrarla a ti.
2. **Espera 24 horas.** El procesamiento suele tardar minutos, a veces horas. La página [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) de Apple dice que una build tiene que procesarse antes de aparecer en App Store Connect, y que recibes un email cuando termina. Si después de un día entero no hay email, algo va mal.
3. **Contacta con Apple Developer Support** en la [página Contact Us](https://developer.apple.com/contact/), en Distribution y luego TestFlight. Tienes la plantilla más abajo.
4. **Publica en los Apple Developer Forums**, para que otras personas con el mismo problema lo encuentren.
5. **Abre un informe en Feedback Assistant** para App Store Connect.
6. **Haz el bisect tú mismo.** Sube una app mínima de una pantalla con el mismo bundle ID y la misma firma. Si se procesa, vuelve a añadir la mitad de tu app real, súbela y repite hasta que una build se atasque.

Lo mío: una referencia de carpeta llamada `payload` en la raíz del `.app`. Todo `.ipa` ya tiene una carpeta `Payload/` en la raíz que contiene la app. Apple ya ha confirmado que una carpeta llamada `payload` (con cualquier combinación de mayúsculas y minúsculas) junto al ejecutable de la app hace que el procesamiento falle. Renómbrala y actualiza las referencias.

## Con qué lo ejecuté

| Elemento | Valor |
|---|---|
| Apps | Dos apps de iOS en una cuenta: Viral Captions by Subclip y el editor de vídeo con IA que ahora se llama Studio App |
| Xcode | 27.2, compilando desde la terminal con `xcodebuild` |
| Proyecto | Generado con XcodeGen a partir de un `project.yml` |
| Herramientas de subida | Xcode Organizer, `xcodebuild -exportArchive`, Transporter y `altool` (todas se comportaron igual) |
| Comprobaciones | API de App Store Connect con una API key (`.p8`) |
| Marcadores | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## Qué pasó, día a día

Hacia el 30 de noviembre y el 1 de diciembre de 2026 reconstruí las dos apps sobre un renderizador web offline compartido (el montaje está en [cómo crear un renderizador web offline para una app de iOS con WKWebView](/blogs/offline-web-renderer-ios-app-wkwebview)). Eso añadió dos referencias de carpeta, copiadas al `.app` como recursos:

- `web`: el renderizador compilado, unos 47 MB y unos 2.000 archivos JS.
- `payload`: unos 1,6 MB, 35 archivos. Un proyecto en blanco, presets de subtítulos, GSAP, un runtime de HyperFrames, una hoja de estilos de fuentes y los archivos de fuentes.

El código Swift la encontraba así:

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

Desde el 1 de diciembre, todas las subidas de las dos apps se quedaron en Processing. Para siempre.

| Fecha | Qué hice | Resultado |
|---|---|---|
| Desde el 1 de dic. | Subí builds nuevas de las dos apps, con versiones y números de build nuevos | "UPLOAD SUCCEEDED", la validación de `altool` pasó, build atascada en Processing |
| 2, 4 y 6 de dic. | Tres rondas de emails con Apple Developer Support en un caso de Distribution / TestFlight | Sin solución |
| 6 de dic. | Post en el foro: "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 visitas, 0 respuestas |
| 7 de dic. | Feedback Assistant: "All App Store Connect builds stuck in Processing for 6 days" | Cerrado: "Unable to diagnose with current information" |
| 10 de dic. | Bundle ID nuevo y un registro de app totalmente nuevo en App Store Connect | Seguía atascada |
| 11 de dic. | Bisect con una app mínima | Lo encontré en una tarde |

Algunos detalles que hacían que pareciera un problema de Apple y no mío:

- La API de App Store Connect mostraba la subida en `buildUploads` con estado `PROCESSING`, y la build nunca aparecía en `/v1/builds`.
- Borrar una subida atascada devolvía `409 STATE_ERROR.INVALID_STATE`.
- La misma app, Viral Captions, había procesado builds sin problema en julio de 2026.
- Todas las herramientas de subida se comportaban igual, así que no era Xcode.

Todo eso es cierto, y nada de eso significaba "no es tu app". Las builds de julio no tenían las carpetas nuevas. Esa era la pista que tendría que haber seguido el primer día.

## Paso 0: asume que puede ser tu app

Este es el paso que me salté. Vi "atascado en todas las apps, con todas las herramientas" y decidí que App Store Connect estaba roto. No lo estaba. Las dos apps habían recibido el mismo cambio el mismo día, así que claro que se rompieron las dos.

Antes de escribir a nadie, responde a esto:

- ¿Cuándo subiste la última build que se procesó? ¿Qué ha cambiado en el proyecto desde entonces?
- ¿Añadiste recursos, referencias de carpeta, un bundle, un framework, un paquete Swift o una extensión de app?
- ¿Cambiaste la firma, un script de build phase o las opciones de exportación?
- ¿Fallan todas tus apps o solo las que comparten el cambio? Una app sana en la misma cuenta descarta problemas a nivel de cuenta.

Si las builds atascadas comparten un cambio, tenlo presente durante los siguientes pasos. Puede que acabes en el paso 5 de todas formas, pero sabrás dónde mirar.

## Paso 1: espera 24 horas

Lo normal es que el procesamiento tarde minutos. El día que lo arreglé, las builds pequeñas tardaron entre 3 y 15 minutos. Apple tiene días lentos, así que dale un día entero antes de reportarlo. La página [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) de Apple no promete ningún tiempo: dice que la build tiene que procesarse antes de aparecer en App Store Connect, y que recibes un email cuando termina el procesamiento. Si pasa un día sin email y sin build, deja de esperar.

Mientras esperas, comprueba que la subida llegó de verdad. Las versiones recientes de `altool` imprimen un delivery UUID después de subir, y pueden darte su estado:

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

Aquí `--apple-id` es el Apple ID numérico de la app en App Store Connect, no tu usuario. La API key va en `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`, donde `altool` la encuentra.

## Paso 2: contacta con Apple Developer Support

Ve a la [página Contact Us](https://developer.apple.com/contact/) de Apple (inicias sesión con el Apple ID de desarrollador), elige **Distribution**, luego **TestFlight**, y selecciona email. Dales todo desde el principio, para que la primera respuesta ya sirva de algo. Esto se parece mucho a lo que envié yo, con marcadores. Lo dejo en inglés porque Apple Developer Support responde en inglés:

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![Caso de Apple Developer Support por una build de TestFlight atascada en Processing, con tres emails de soporte el 2, 4 y 6 de diciembre de 2026 y sin solución](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

Tres rondas de emails, sin solución. No les culpo demasiado: desde fuera, mi subida parecía correcta.

## Paso 3: publica en los Developer Forums

Publica en [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) dentro de los [Apple Developer Forums](https://developer.apple.com/forums/). Cuenta qué pasa, qué has probado y qué muestra la API. El foro es público, así que no pongas IDs de app que no quieras ver indexados.

![Post en los Apple Developer Forums sobre builds de App Store Connect atascadas en Processing desde el 1 de diciembre de 2026, con 25 visitas y ninguna respuesta](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 visitas, 0 respuestas. Aun así vale la pena: si este post hubiera existido entonces, la siguiente persona lo habría encontrado.

## Paso 4: abre un informe en Feedback Assistant

Abre [Feedback Assistant](https://feedbackassistant.apple.com/) (Apple lo explica en su [página de reporte de bugs](https://developer.apple.com/bug-reporting/)), elige **App Store Connect** e **Incorrect/Unexpected Behavior**. Añade el nombre de la app, el Apple ID, los números de las builds atascadas y los delivery UUID.

![Informe de Feedback Assistant sobre builds de App Store Connect atascadas en Processing, cerrado por Apple como "Unable to diagnose with current information"](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" era la respuesta honesta. Nadie más tenía mi bug, porque mi bug estaba en mi app.

## El desvío: un bundle ID nuevo

El décimo día creé un bundle ID nuevo y un registro de app nuevo en App Store Connect, y subí la misma app ahí. Atascada.

Esa prueba solo te dice una cosa: el problema no está ligado al registro de app antiguo. Si el problema está dentro de tu binario, un bundle ID nuevo lleva el mismo binario a otro sitio. Sáltate este paso salvo que tengas motivos para sospechar del propio registro.

## Paso 5: depúralo tú mismo

Esto fue lo que lo encontró, el 11 de diciembre. Este es el orden que repetiría.

### Comprueba que la subida llegó de verdad

Primero, descarta la subida. La API de App Store Connect lista los archivos de cada subida:

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

Todos los archivos de mis subidas atascadas (el `.ipa`, un zip `DTAppAnalyzerExtractorOutput` y un XML con la descripción de los assets) mostraban `assetDeliveryState` `COMPLETE`, el mismo conjunto de archivos que una app sana. Así que los archivos llegaban a Apple. El bloqueo era después, dentro del procesamiento.

Un pequeño script de Python lo consulta por ti. Necesita `pip install pyjwt cryptography`:

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

Una build que termina pasa a `COMPLETE` y aparece en `/v1/builds` con `processingState` `VALID`. Más sobre la API, las claves y los tokens en [automatizar App Store Connect con la API](/blogs/launch-ios-app-app-store-connect-api-agent).

### Usa una app sana como control

Otras apps de la misma cuenta, sin paquetes Swift ni estas carpetas, se procesaron en unos 4 minutos ese mismo día. Eso descarta de una vez la cuenta, los acuerdos, los certificados y una caída de Apple. Si solo tienes una app, la app mínima de más abajo cumple la misma función.

### Lo que arreglé y no era la causa

**La firma de los bundles de paquetes Swift.** Descubrí que los bundles de recursos de cuatro paquetes Swift (RevenueCat, PostHog, ZIPFoundation y PLCrashReporter) estaban firmados con el certificado **Apple Development** dentro de la build para la App Store. Un script post-build los firmaba al archivar con la identidad de desarrollo, y el paso de exportación nunca los volvía a firmar. Cambié Release para que firmara con Apple Distribution desde el principio:

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

Valía la pena arreglarlo. Las builds seguían atascadas. Quitar el script del todo hizo que la subida fallara al instante con `ITMS-90035`, "Code object is not signed at all", así que esos bundles sí necesitan firma; solo necesitan la identidad correcta.

**Quitar cosas una a una.** Quité PostHog: seguía atascada. Quité la carpeta `web`: seguía atascada. Quité cuatro fuentes comerciales de `payload`: seguía atascada. Ir adivinando pieza a pieza es lento cuando cada prueba cuesta una subida y una espera. Tocaba un método de verdad.

### Haz bisect con una app mínima

El método: crea una app SwiftUI diminuta de una pantalla con **el mismo bundle ID y la misma firma**. Súbela. Si se procesa, la cuenta y el registro de la app están bien. Después vuelve a añadir la mitad de tu app real, súbela y mira qué mitad se atasca. Sigue dividiendo.

Con XcodeGen, la app mínima son unas pocas líneas. Mete y saca carpetas de `sources` y regenera:

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

Si no has usado XcodeGen, [cómo usar XcodeGen con un agente de IA](/blogs/xcodegen-ai-coding-agent-project-yml) explica `project.yml`, las referencias de carpeta y la firma desde la terminal.

Estas son todas las builds de prueba de esa tarde:

| Build de prueba | Resultado |
|---|---|
| App mínima, una pantalla | Procesada (unos 15 min esa tarde; los tiempos fueron de 3 a 15 min ese día) |
| Mínima, sin Sign in with Apple | Procesada |
| Mínima + todos los paquetes Swift + el script de firma | Procesada (unos 7 min) |
| Mínima + claves de Info.plist, privacy manifest, asset catalog | Procesada (unos 11 min) |
| Mínima + todos los recursos reales (web, payload, plist, assets) | **Atascada** |
| Mínima + solo la carpeta `web` | Procesada |
| Mínima + solo la carpeta `payload` | **Atascada** |
| Mínima + solo las fuentes de payload | **Atascada** |
| Mínima + payload sin las fuentes | **Atascada** |
| Mínima + todo el contenido de payload, con la carpeta renombrada a `bundle-data` | Procesada en unos 4 min |
| Mínima + una carpeta llamada `payload` con un archivo de texto | **Atascada** |

También subí una build mínima con la app Viral Captions. Se procesó en unos 3 minutos, así que ese registro de app también estaba sano.

![Árbol de bisect de builds de prueba de TestFlight: los paquetes, Info.plist y la carpeta web se procesaron, mientras que todas las builds con una carpeta llamada payload se quedaron atascadas en Processing](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

Las dos divisiones de "payload" son las filas interesantes. Las fuentes solas se atascaban, y todo menos las fuentes también. Cuando las dos mitades de algo fallan, el problema suele estar en lo que comparten, no en lo que contienen. Aquí compartían el nombre de la carpeta. Las dos últimas pruebas lo confirman por ambos lados: los mismos 35 archivos con otro nombre se procesaron, y un solo archivo de texto bajo el nombre `payload` se atascó.

## Por qué una carpeta llamada payload

Un `.ipa` es un zip. Dentro hay una carpeta en la raíz llamada `Payload/` que contiene tu `.app`. Mi referencia de carpeta metía una segunda carpeta con el mismo nombre (en minúsculas) justo dentro de la app:

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![Un .ipa contiene Payload/App.app, así que una carpeta llamada payload dentro de la app se queda atascada en Processing, mientras que los mismos archivos renombrados a bundle-data se procesan en minutos](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

Al principio esto era solo una deducción mía a partir del bisect. Apple ya lo ha confirmado.

### La respuesta de Apple

Unos días después del arreglo, el equipo de App Store de Apple me escribió sobre las builds atascadas. La parte técnica, tal cual:

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

Lo que significa en la práctica:

- **El problema es el nombre, no el contenido.** Encaja con el bisect: un solo archivo de texto en una carpeta llamada `payload` se atascó, y los 35 archivos con otro nombre se procesaron.
- **Da igual cómo lo escribas.** `payload`, `Payload` y `PAYLOAD` junto a tu ejecutable lo provocan, así que no basta con cambiar mayúsculas por minúsculas.
- **Falla dentro del pipeline de Apple.** La build se queda en Processing; las herramientas de subida dicen que todo fue bien y no te llega ningún email de error. Por eso nada en mi lado mostraba un problema.
- **Renombrar es toda la solución.** Elige cualquier otro nombre y actualiza el código que busca la carpeta por su nombre.

## La solución

Renombra la carpeta y actualiza las búsquedas. En `project.yml`:

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

En Swift:

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

Después `xcodegen generate`, archivar, exportar y subir como siempre. Reconstruí las dos apps reales con el cambio de nombre y las subí. El editor de vídeo, la app completa con todos los paquetes, el renderizador web y todas las fuentes, pasó de la subida a una build válida en TestFlight en unos 2 minutos, después de diez días sin nada.

Para revisar una build antes de subirla, lista lo que hay en la raíz de tu app:

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

Si ves `Payload/App.app/payload/` (o cualquier nombre que parezca una carpeta de empaquetado), renómbrala.

## Otras cosas que pueden bloquear el procesamiento

Mi causa era poco común. Estas se reportan con más frecuencia, así que revísalas también. Tómalas como cosas que mirar, no como garantías:

- **Acuerdos pendientes.** Abre Business en App Store Connect y acepta cualquier acuerdo nuevo de Paid Apps o del programa. Lo tiene que hacer el Account Holder.
- **Número de build repetido o menor** que uno ya subido para la misma versión.
- **Falta el export compliance.** Define `ITSAppUsesNonExemptEncryption` en Info.plist, o la build se queda esperando una respuesta en App Store Connect (eso aparece como "Missing Compliance", no como Processing).
- **Identidad de firma equivocada** en código anidado: frameworks, extensiones o bundles de paquetes firmados para desarrollo.
- **Cosas raras en el bundle:** symlinks, muchísimos archivos, nombres de archivo con caracteres poco habituales, o nombres de carpeta que chocan con los del empaquetado, como el mío.
- **Extensiones de app o apps de Watch** cuyos bundle IDs o versiones no coinciden con la app principal.
- **Una caída de Apple.** Mira la página System Status de Apple para App Store Connect y TestFlight.
- **Que no pase nada.** Hay días con mucha carga. Para eso es la espera de 24 horas.

## Una lección extra: TestFlight sustituye tu instalación de desarrollo

Una sorpresa del bisect: algunas builds de prueba se instalaron por TestFlight en mi móvil y sustituyeron la build de desarrollo que había instalado desde Xcode. Una build de TestFlight con un número de build mayor gana a tu instalación local del mismo bundle ID. Si subes builds de prueba con el bundle ID real, dale a tus builds locales de desarrollo un número de build al menos igual de alto que la última build de prueba, o desactiva las actualizaciones automáticas de esa app en TestFlight. Cómo configurar testers está en [cómo usar TestFlight para probar apps de iOS](/blogs/how-to-use-testflight-for-ios-app-testing).

## Lo que falló al principio

| Qué hice | Por qué no ayudó |
|---|---|
| Asumí que App Store Connect estaba roto porque fallaban dos apps | Las dos apps compartían la misma carpeta nueva |
| Esperé a Support, al foro y a Feedback Assistant | Desde fuera la subida parecía correcta; nadie más tenía el bug |
| Creé un bundle ID y un registro de app nuevos | El problema estaba dentro del binario, que viajó con ellos |
| Quité partes una a una (PostHog, la carpeta web, las fuentes) | Lento, y el nombre seguía siendo el mismo cada vez |
| Quité el script de firma de los paquetes | La subida falló con `ITMS-90035`: esos bundles tienen que ir firmados |

## Solución de problemas

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| "UPLOAD SUCCEEDED" pero ninguna build en TestFlight después de horas | Sigue procesándose, o está atascada | Revisa el estado de `buildUploads` y dale un día entero |
| `buildUploads` se queda en `PROCESSING` y los archivos están en `COMPLETE` | Entregada, pero el procesamiento se cuelga | Haz bisect con una app mínima con el mismo bundle ID |
| Borrar devuelve `409 STATE_ERROR.INVALID_STATE` | No puedes cancelar una subida a mitad del procesamiento | Déjala y sube un número de build nuevo |
| Todas las apps de la cuenta están atascadas | Acuerdos, una caída, o un cambio que comparten todas las apps | Revisa Business, System Status y luego qué ha cambiado |
| Solo se atascan las apps con un cambio reciente | Algo en el binario | Haz bisect de ese cambio |
| `ITMS-90035` "Code object is not signed at all" | Bundles anidados sin firmar | Fírmalos, con Apple Distribution para builds de la App Store |
| Un bundle ID nuevo también se atasca | El problema viaja con el binario | Deja de cambiar registros y empieza el bisect |
| Una build de TestFlight sustituyó tu instalación de desarrollo | Número de build más alto desde TestFlight | Sube el número de build local |

## Seguridad

- **Mantén la clave `.p8` fuera del repo y fuera del chat.** Pasa a los scripts la ruta; añade `*.p8` al `.gitignore`.
- **Difumina los IDs antes de publicar.** Los IDs de caso, los números de Feedback y los IDs de app no tienen por qué ser públicos. Yo difuminé los míos en las capturas de arriba.
- **Las builds de prueba son builds reales.** Una app mínima subida con tu bundle ID real se puede añadir a TestFlight. No le añadas testers y no la envíes a revisión.
- **No publiques identidades de depuración.** Comprueba qué certificado firmó cada bundle anidado de tu build para la App Store: `codesign -dvv` en cada `.bundle` y `.framework`.

## Si usas un agente de IA para esto

El bisect es un buen trabajo para un agente, porque es aburrido y exacto:

- Dale el `project.yml` mínimo, la lista de cosas que hay que volver a añadir y una regla: un cambio por subida y un número de build nuevo cada vez.
- Deja que suba con `altool` y los flags de la API key, y que luego consulte `buildUploads` con el script de arriba.
- Pídele que mantenga la tabla de resultados al día después de cada build, con la misma forma que la mía.
- Dile que pare y te avise en cuanto fallen las dos mitades, porque eso significa que hay que mirar lo que comparten.
- Guarda la ruta de la clave en una variable de entorno para que nunca imprima la clave.

## Pruébalo con un agente

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## Preguntas frecuentes

### ¿Cuánto debería tardar el procesamiento en App Store Connect?

Normalmente minutos. Mis builds de prueba pequeñas tardaron de 3 a 15 minutos el mismo día. Apple no publica un límite; su página [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) solo dice que recibes un email cuando termina el procesamiento. Después de un día entero sin email, dala por atascada.

### ¿Por qué mi build dice que la subida fue bien pero nunca aparece en TestFlight?

La subida y el procesamiento son pasos distintos. "Upload succeeded" solo significa que Apple recibió los archivos. Revisa `GET /v1/apps/{id}/buildUploads`: si el estado se queda en `PROCESSING`, los archivos llegaron y el procesamiento no ha terminado. La build solo aparece en `/v1/builds` después del procesamiento.

### ¿Puedo cancelar o borrar una build atascada en Processing?

Yo no encontré la forma. Borrar una subida atascada desde la API devolvía `409 STATE_ERROR.INVALID_STATE`. Sube en su lugar una build nueva con un número de build más alto.

### ¿Un bundle ID nuevo arregla una build atascada en Processing?

Solo si el problema es el registro de la app. Si el problema está dentro de tu binario, el bundle ID nuevo recibe la misma build atascada. A mí me pasó.

### ¿De verdad un nombre de carpeta puede bloquear el procesamiento de App Store Connect?

Sí, y Apple lo confirmó. Una carpeta llamada `payload`, con cualquier combinación de mayúsculas y minúsculas, junto al ejecutable de la app hace que el procesamiento falle, porque el procesamiento de Apple la confunde con la estructura del `.ipa`. En mi caso atascaba todas las builds incluso con un solo archivo de texto dentro, y los mismos archivos bajo `bundle-data` se procesaron en unos 4 minutos.

### ¿Apple Developer Support encontrará la causa por mí?

Al final, puede que sí. Durante esos diez días, Support no supo señalar la causa y Feedback Assistant cerró mi informe como imposible de diagnosticar. Días después de que yo lo arreglara por mi cuenta, el equipo de App Store de Apple me escribió con la causa exacta. Así que contacta con ellos, pero empieza el bisect en paralelo; tu propio bisect puede llegar antes que su respuesta.

## Siguientes pasos

Si tu build está atascada ahora mismo, haz el paso 0 hoy, no el décimo día. Para automatizar subidas y comprobaciones de estado con scripts, lee [automatizar App Store Connect con la API](/blogs/launch-ios-app-app-store-connect-api-agent); para la app mínima de prueba, [cómo usar XcodeGen con un agente de IA](/blogs/xcodegen-ai-coding-agent-project-yml); y cuando las builds vuelvan a salir, [cómo usar TestFlight para probar apps de iOS](/blogs/how-to-use-testflight-for-ios-app-testing). La carpeta que empezó todo esto pertenece al renderizador offline que hay detrás de las apps de iPhone de [Subclip](subclip:inline-asc-processing).
