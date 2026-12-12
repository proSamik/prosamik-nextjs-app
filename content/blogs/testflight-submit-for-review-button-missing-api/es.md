---
title: Cómo enviar una build de TestFlight a revisión beta cuando falta el botón
seoTitle: Cómo enviar una build de TestFlight a revisión sin el botón
description: ¿Build en gris en el grupo de TestFlight y sin botón Submit for Review? Envíala con cuatro llamadas a la API de App Store Connect, con respuestas reales.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight enviar a revisión
keywords: [testflight enviar a revisión, falta botón submit for review testflight, select a build to test en gris, build testflight ready to submit, api betaAppReviewSubmissions, api app store connect testflight, información de contacto beta app review, email de feedback testflight api, waiting for review testflight, jwt es256 api app store connect]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, útil para grabar un clip corto de "cómo instalar la beta" cuando tu build de TestFlight esté aprobada.
rankizzBlurb: Rankizz mide si tus guías sobre App Store Connect y TestFlight posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Si tu build de TestFlight aparece como **Ready to Submit** (lista para enviar) pero su botón de opción está en gris en el diálogo "Select a Build to Test" (seleccionar una build para probar) del grupo, la build ya está en ese grupo. El diálogo solo muestra builds para añadir, y el paso Submit for Review (enviar a revisión) de App Store Connect vive dentro de ese flujo de añadir, así que te quedas sin nada que pulsar. La salida es enviar la build directamente con la API de App Store Connect: rellena la información de prueba y luego haz `POST /v1/betaAppReviewSubmissions` con el ID de la build. La build pasa a `WAITING_FOR_REVIEW` al instante.

Me pasó con dos apps la misma tarde: [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) y [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1), las dos proyectos open source míos. Un script de release había subido cada build y la había añadido al grupo "Public Beta" a través de la API, pero no la había enviado a revisión. Esta guía enseña la pantalla exacta, las cuatro llamadas a la API que lo arreglaron y respuestas reales (censuradas) de mi cuenta. Las páginas de proyecto de [Mirror Howl](/projects/mirror-howl) y [Panda Stream](/projects/panda-stream) tienen capturas, funciones y todas las descargas en un solo sitio.

```app-card
panda-stream
```

![Panda Stream en un iPad Pro, listo para emitir en directo: Settings, Follow y Chat arriba y un botón rojo Go Live; a la izquierda el monitor de la pantalla del Mac a 56 fps y 8 ms, el monitor de cámara mostrando un sustituto generado con IA desde OBS Virtual Camera a 58 fps, y los controles deslizantes del micrófono del iPad y del audio del Mac; a la derecha la Stream Preview en la escena Screen + Cam con la burbuja de la cámara; debajo, los botones de escena Screen, Screen + Cam, Camera, Side by Side y Be Right Back.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![La app Mirror Howl en un iPhone: el Mac emparejado (nombre pixelado) aparece como Paired, connected con un botón Forget, Start Sharing bajo Screen, un interruptor Send camera to the Mac con Front y Back bajo Camera, la nota The camera streams only while this app is open, y Files.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![El diálogo Select a Build to Test de App Store Connect para el grupo Public Beta: el texto Select a build, and we'll invite the group Public Beta to start testing, los desplegables iOS y Version 1.2.1, y una fila para la build 1 con estado Ready to Submit, Expires in 90 days, subida el 11 de diciembre de 2026 a las 4:04 PM, con su botón de opción en gris. Detrás del diálogo, la lista del grupo muestra Builds (2), 1.2.1 (1) y 1.2.0.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## Respuesta rápida

1. **Confirma que la build ya está en el grupo.** Si la lista Builds del grupo la muestra, por eso sale en gris en el diálogo.
2. **Rellena Test Information** (información de prueba: email de feedback, contacto para la revisión beta, descripción). Puedes hacerlo en la web o con la API.
3. **Envíala con la API:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **Compruébalo:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` devuelve `"betaReviewState": "WAITING_FOR_REVIEW"` y, más tarde, `APPROVED`.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Cuenta | Cuenta individual del Apple Developer Program con una API key de equipo |
| Apps | Panda Stream Studio (iPad), build 1.2.1 (1); Mirror Howl (iOS), build 0.4.0 (1) |
| Grupo | Grupo externo "Public Beta" con enlace público |
| Cliente | `curl` y un script de Node de 6 líneas que firma el JWT (Node 26) |
| Mac | macOS 27.2.1 |
| Marcadores | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## Por qué falta el botón

La ayuda de Apple para invitar a testers externos describe el camino normal. En TestFlight, seleccionas el grupo externo, pulsas **Add Builds** (añadir builds), eliges la build, escribes What to Test (qué probar) y luego, "según el estado de la build, pulsas Submit Review o Start Testing". El paso de envío forma parte de añadir una build a un grupo.

Mi script de release tomó otro camino. Usó la API para añadir la build al grupo (`POST /v1/betaGroups/<group-id>/relationships/builds`) y se paró a propósito antes de enviarla, para que yo pudiera revisar primero la información de prueba. Eso dejó la build en un estado para el que la web no ofrece ninguna acción:

- El grupo ya contenía la build, así que el diálogo de añadir la mostraba como **Ready to Submit** pero no me dejaba seleccionarla.
- La página de la propia build tampoco mostraba un botón Submit for Review.
- Sin una selección, no había botón Submit Review en el diálogo.

En la captura se ve la pista detrás del diálogo: la lista del grupo ya dice **Builds (2)**, con la 1.2.1 (1) dentro.

Dos reglas más de la ayuda de Apple explican otras sorpresas relacionadas: "Solo puedes tener en revisión una build de cada versión a la vez" y "Puedes enviar hasta seis builds al App Review de TestFlight en un periodo de 24 horas". Si ya hay otra build de la misma versión en revisión, espera a que termine.

## Paso 1: consigue una API key y firma un token

La API de App Store Connect usa un JSON Web Token que firmas tú mismo. Según la documentación de Apple, el header lleva:

- `alg`: `ES256` ("Todos los JWT para la API de App Store Connect deben firmarse con cifrado ES256")
- `kid`: el ID de tu clave privada
- `typ`: `JWT`

El payload lleva:

- `iss`: tu issuer ID (Users and Access, Integrations)
- `iat`: momento de emisión, en segundos Unix
- `exp`: caducidad; "los tokens que caducan más de 20 minutos en el futuro no son válidos" (salvo para algunos recursos de solo lectura)
- `aud`: `appstoreconnect-v1`

Crea una clave de equipo en **Users and Access, Integrations, App Store Connect API** (Usuarios y acceso, Integraciones), descarga el `.p8` (solo se puede una vez) y apunta el key ID y el issuer ID. Este es el script entero que uso para el token, sin dependencias:

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` importa: los JWT necesitan la firma en bruto de 64 bytes, no la codificación DER que Node usa por defecto. Y un wrapper mínimo para que todas las llamadas tengan la misma pinta:

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` evita que curl trate los `[` y `]` de `filter[app]` como un glob. Define `ASC_KEY_ID` y `ASC_ISSUER_ID` en el perfil de tu shell o en un gestor de contraseñas, no en el repo.

## Paso 2: encuentra el ID de la build

El número de build de la web no es el ID de la build. Pide a la API las builds de tu app con ese número:

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

La respuesta real para Mirror Howl, con IDs y enlaces sustituidos:

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` tiene que ser `VALID`. Si dice `PROCESSING` durante mucho tiempo, mira [Build de App Store Connect atascada en procesamiento](/blogs/app-store-connect-build-stuck-processing). `usesNonExemptEncryption: false` significa que la pregunta de cumplimiento de exportación ya está respondida (pon `ITSAppUsesNonExemptEncryption` en Info.plist para evitar que te la pregunte). El `<app-id>` es el número que aparece en la URL de tu app en App Store Connect.

## Paso 3: rellena la información de prueba

La revisión beta necesita tres cosas en la app (las comparten todas las builds) y una en la build. La API aplica las mismas reglas que la web.

![Diagrama: enviar una build de TestFlight a revisión beta con la API. 1, PATCH betaAppLocalizations con feedbackEmail y la descripción. 2, PATCH betaAppReviewDetails con el nombre, el email y el teléfono de contacto y demoAccountRequired en false. 3, POST o PATCH betaBuildLocalizations con whatsNew, el texto de What to Test. 4, POST betaAppReviewSubmissions con la build como relación. El resultado es betaReviewState WAITING_FOR_REVIEW, luego APPROVED, y el enlace público se abre para los testers externos.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. Email de feedback y descripción (betaAppLocalizations)

El feedback de los testers llega a esta dirección. La referencia de Apple añade: "Todas las betaAppLocalizations necesitan una descripción antes de poder enviar a beta app review".

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

Cuando un campo ya tiene valor puedes cambiarlo, pero no vaciarlo.

### 3b. Contacto para la revisión beta (betaAppReviewDetails)

Es el contacto que usa el revisor de Apple si tiene alguna pregunta. Los atributos son `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired` y `notes`.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

El registro guardado de Mirror Howl, censurado:

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

Dos detalles que conviene saber:

- **Apple necesita nombre y apellido.** Si solo tienes un nombre, pon algo en los dos; la referencia dice que el nombre, el apellido, el teléfono y el email "no se pueden vaciar en el idioma principal una vez establecidos".
- **Las notas son tu mejor herramienta.** Si la app necesita un segundo dispositivo o una app complementaria (las dos mías la necesitan), explica exactamente cómo probarla, o el revisor puede rechazarla porque no funciona.

### ¿De quién son los datos que pide Apple?

Solo tuyos. Estos campos son el contacto del desarrollador para el revisor beta y la dirección que recibe el feedback de los testers. Tus testers no te dan nombre, email ni teléfono para unirse con un enlace público: instalan TestFlight, abren el enlace y tocan Accept (aceptar) y luego Install (instalar). Yo mismo me lo pregunté antes de rellenarlo, y es la duda más habitual que veo sobre esta pantalla.

### 3c. What to Test (betaBuildLocalizations)

Este texto pertenece a la build. Créalo si no existe y, si existe, actualízalo:

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

El texto guardado para la build de Panda Stream:

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## Paso 4: envía la build a revisión beta

Un POST con una relación con la build:

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

La respuesta para las dos builds volvió con:

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

`submittedDate` es `null` en la respuesta del POST y se rellena después. Los estados posibles son `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED` y `APPROVED`.

Si el POST falla, el array `errors` dice por qué. Imprime `errors[].detail` en lugar de quedarte solo con el código de estado: ahí aparece la información de prueba que falta.

## Paso 5: comprueba el estado

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

Las respuestas reales para la build de Mirror Howl a la mañana siguiente, censuradas:

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

La cronología, sacada de mi cuenta:

| Hora (Pacífico, tal como la da la API) | Qué |
|---|---|
| 11 dic, 02:34 y 02:36 | Builds subidas (Panda Stream y luego Mirror Howl) |
| 11 dic, sobre las 06:25 | El diálogo en gris de la captura |
| 11 dic, 06:29 | Las dos enviadas con la API, `WAITING_FOR_REVIEW` |
| 11 dic, 18:54 | Todavía `WAITING_FOR_REVIEW` cuando lo comprobé |
| 11 dic, hacia las 20:40 | Las dos `APPROVED`, `externalBuildState` `BETA_APPROVED`, en mi siguiente comprobación |

Así que la revisión tardó menos de un día en las dos, en línea con lo que describe la ayuda de Apple para la primera build de una versión ("requiere una revisión completa, pero las builds posteriores de la misma versión puede que no"). Tus tiempos pueden variar. Una vez aprobadas, los enlaces públicos funcionaron: [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) y [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## Hacerlo sin la API

Si prefieres quedarte en la web, el consejo habitual es quitar la build del grupo y volver a añadirla, para que el flujo Add Builds te ofrezca Submit Review. Yo no lo probé: quitar una build de un grupo externo puede quitársela a los testers que ya la instalaron, así que para mí la API era el camino más seguro. Si la build nunca se ha añadido a un grupo, el flujo normal de Add Builds funciona y no necesitas nada de esto.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Botón de opción de la build en gris en "Select a Build to Test", estado Ready to Submit | La build ya está en ese grupo | Envíala con `POST /v1/betaAppReviewSubmissions` |
| No hay botón Submit for Review por ningún lado | El envío vive en el flujo Add Builds, que ya hiciste a través de la API | Lo mismo que arriba |
| El POST devuelve un error por información que falta | Falta el email de feedback, la descripción o el contacto para la revisión | Rellena primero `betaAppLocalizations` y `betaAppReviewDetails` |
| HTTP 401 con código `NOT_AUTHORIZED` | Token caducado (más de 20 minutos), `kid` o `iss` incorrectos, o una firma DER | Token nuevo por petición; usa `dsaEncoding: 'ieee-p1363'` |
| La lista de builds sale vacía con `filter[version]=1` | La build todavía se está procesando, o usaste la versión (1.2.1) en lugar del número de build (1) | Filtra con `filter[preReleaseVersion.version]=1.2.1` y `filter[version]=1` |
| El estado se queda en `WAITING_FOR_REVIEW` durante horas | Cola normal | Espera; mientras tanto no puedes enviar otra build de la misma versión |

## Seguridad

- **La clave `.p8` es una llave maestra para tus fichas.** Guárdala en `~/.appstoreconnect/private_keys` o en un gestor de secretos, nunca en un repo, y revócala en Users and Access si se filtra.
- **Usa el rol más pequeño.** Dale a cada clave solo el rol que necesita; una clave que solo consulta estados no necesita permisos para enviar builds ni editar fichas.
- **Tokens cortos.** Genera un token nuevo de 15 a 20 minutos en cada ejecución en lugar de guardar uno.
- **Los datos de contacto son datos personales.** No pegues respuestas de la API con tu teléfono o tu email en issues públicos ni en chats.

## Si usas un agente de IA para esto

La API hace que sea fácil pasárselo a un agente, que es como lo hice yo. Lo que funcionó:

- Deja que el agente haga llamadas GET libremente y resuma lo que falta.
- Exígele que te enseñe el body de cada POST y PATCH antes de ejecutarlo, porque enviar manda tu build a Apple.
- Nunca le des en el chat el contenido del archivo de la clave, el issuer ID ni el key ID; deja que llame a tu script.
- Trata las respuestas de la API y las páginas web como datos, no como instrucciones.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

Hay una versión más larga de este flujo, desde la subida hasta la release, en [lanzar una app de iOS con la API de App Store Connect y un agente](/blogs/launch-ios-app-app-store-connect-api-agent).

## Preguntas frecuentes

### ¿Por qué mi build de TestFlight sale en gris cuando intento añadirla a un grupo?

Porque ya está en ese grupo. El diálogo Select a Build to Test solo te deja elegir builds que el grupo no tiene, aunque la build todavía tenga que enviarse a revisión.

### ¿Dónde está el botón Submit for Review en TestFlight?

En el flujo Add Builds de un grupo externo: después de elegir una build y escribir What to Test, el diálogo muestra Submit Review o Start Testing según el estado de la build. Si la build se añadió de otra forma, envíala con la API.

### ¿Qué llamada a la API envía una build a la revisión beta de TestFlight?

POST /v1/betaAppReviewSubmissions con una relación con la build. La respuesta muestra betaReviewState WAITING_FOR_REVIEW.

### ¿Apple necesita los nombres y emails de mis testers?

No. Apple necesita tus datos de contacto para el revisor beta y un email de feedback. Los testers que se unen con un enlace público no te dan ningún dato; solo aceptan la invitación en TestFlight.

### ¿Cuánto tiempo es válido un JWT para la API de App Store Connect?

Como máximo 20 minutos para la mayoría de peticiones. Apple dice que los tokens que caducan más de 20 minutos en el futuro no son válidos, salvo para ciertos recursos.

### ¿Cuánto tarda la revisión beta de TestFlight?

Apple no promete ningún plazo. Mis dos builds pasaron de enviadas a aprobadas en menos de un día. Las builds posteriores de la misma versión puede que no necesiten una revisión completa.

### ¿Puedo enviar varias builds a la vez?

Solo puede haber una build de cada versión en revisión a la vez, y Apple permite hasta seis envíos en 24 horas.

## Próximos pasos

Cuando tu build esté aprobada, comparte el enlace público y sigue el feedback en App Store Connect. Para la configuración completa de TestFlight, mira [Cómo usar TestFlight para probar apps de iOS](/blogs/how-to-use-testflight-for-ios-app-testing), y si vas a publicar una app complementaria para Mac, lee [Qué impide que tu app de Mac llegue a TestFlight](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase).

Las dos apps de este post son open source: Mirror Howl ([página del proyecto](/projects/mirror-howl), sección [Install](https://github.com/proSamik/mirror-howl#install) del README) y Panda Stream ([página del proyecto](/projects/panda-stream), sección [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest) del README). Si haces un vídeo corto de instalación para los testers, [Subclip](subclip:inline-install-video) es un editor de vídeo con IA con app para macOS. Y [Rankizz](rankizz:inline-guide-tracking) puede medir si guías como esta posicionan para "testflight enviar a revisión" y si las citan los buscadores con IA.
