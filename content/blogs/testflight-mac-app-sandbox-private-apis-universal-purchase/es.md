---
title: ¿Qué impide que tu app de Mac llegue a TestFlight? Sandbox, APIs privadas y Universal Purchase
seoTitle: ¿Qué impide subir una app de Mac a TestFlight? Sandbox y APIs
description: TestFlight para Mac solo acepta builds de App Store. Así deciden el sandbox, las APIs privadas y Universal Purchase si tu app de Mac puede ir ahí.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight app mac
keywords: [testflight app mac, sandbox testflight mac, app sandbox not enabled itms-90296, directriz 2.5.1 api privada, directriz 2.4.5 mac app store, universal purchase mismo bundle id, dmg developer id notarizado, mac app store vs developer id, número de build testflight, ficha separada mac app store]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, útil para grabar un recorrido corto de tu beta de Mac para los testers que la instalan desde TestFlight o desde un DMG.
rankizzBlurb: Rankizz mide si tus guías sobre App Store y distribución en Mac posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Hay tres cosas que deciden si una app de Mac puede ir a TestFlight: tiene que usar solo APIs públicas de Apple (directriz 2.5.1 de App Review), tiene que ejecutarse en el App Sandbox (directriz 2.4.5) y necesita un registro en App Store Connect para su bundle ID. TestFlight para Mac solo distribuye builds que subes a App Store Connect, y esas builds pasan las mismas comprobaciones que el Mac App Store. Si tu app falla en las dos primeras, no hay TestFlight de Mac para ella: en su lugar distribuyes un DMG firmado con Developer ID y notarizado. La tercera pregunta, un bundle ID compartido o dos, decide si usas Universal Purchase o una ficha de Mac separada.

Esta semana me topé con las tres en mis dos apps open source. [Mirror Howl](https://github.com/proSamik/mirror-howl) duplica y controla un iPhone, iPad o dispositivo Android desde un Mac, y su app de Mac habla con los servicios privados CoreDevice de Apple, así que no puede ir al Mac App Store ni a TestFlight de Mac. [Panda Stream](https://github.com/proSamik/panda-stream) es un estudio de streaming en directo para iPad con una app complementaria de Mac en sandbox, y elegí dos fichas separadas en lugar de Universal Purchase. Este post explica las dos decisiones con la salida real de la firma, para que puedas tomar la misma decisión con tu app. Las páginas de proyecto de [Mirror Howl](/projects/mirror-howl) y [Panda Stream](/projects/panda-stream) tienen capturas, funciones y todas las descargas en un solo sitio.

```app-card
mirror-howl
```

![Un iPad Pro duplicado en un Mac en una ventana de Mirror Howl con la forma del iPad, con un marco negro fino, mostrando la app Calculadora en horizontal, y la barra de herramientas de la ventana arriba a la derecha: Inicio, selector de apps, Spotlight, Girar, Captura de pantalla, el interruptor Pantalla y Cámara y un menú de más opciones.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![La ventana de Panda Stream Sender en un Mac con apariencia clara: Status Streaming to iPad, This Mac (nombre difuminado), Source Built-in Display, Screen Recording allowed, un iPad de confianza con su ID de emparejamiento y un botón Forget, y el selector de apariencia System, Light y Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama de decisión: ¿puede esta app de Mac ir a TestFlight? Pregunta 1: ¿usa solo APIs públicas de Apple (directriz 2.5.1)? Si no, la respuesta es sin Mac App Store y sin TestFlight de Mac: distribuye un DMG con Developer ID y notarizado, como hace Mirror Howl para Mac. Si sí, pregunta 2: ¿se ejecuta en el App Sandbox (directriz 2.4.5 (i))? Si no, la misma respuesta del DMG. Si sí, pregunta 3: ¿usa el mismo bundle ID que la app de iOS? Si sí, Universal Purchase con una ficha y un registro. Si no, una ficha de macOS separada con su propio TestFlight, como está previsto para Panda Stream Sender.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## Respuesta rápida

1. **Busca APIs privadas.** Directriz 2.5.1: "Las apps solo pueden usar APIs públicas y deben ejecutarse en el sistema operativo que se distribuye actualmente". Frameworks privados, servicios XPC privados o daemons no documentados significan sin Mac App Store y sin TestFlight de Mac.
2. **Comprueba el sandbox.** Ejecuta `codesign -d --entitlements - --xml YourApp.app | plutil -p -` y busca `com.apple.security.app-sandbox => true`. Directriz 2.4.5 (i): las apps del Mac App Store "deben estar correctamente en sandbox".
3. **Si falla cualquiera de las dos,** firma con Developer ID, notariza, grapa el ticket (staple) y distribuye un DMG. Haz las pruebas con tu propio canal beta (releases de GitHub, un cask de Homebrew, Sparkle).
4. **Si pasa las dos,** elige Universal Purchase (la build de Mac usa el bundle ID de la app de iOS) o un registro de app de macOS separado (con su propio bundle ID y su propio TestFlight).
5. **Números de build:** usa un contador simple por versión, `1`, `2`, `3`. Cada subida de la misma versión necesita uno nuevo y más alto.

## Dónde lo comprobé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | App de Mac 0.4.0 (build 9), `com.prosamik.mirrorhowl.mac`, DMG de release de GitHub |
| Mirror Howl iOS | 0.4.0 (1) en TestFlight, `com.prosamik.mirrorhowl` |
| Panda Stream | App de iPad 1.2.1 (1) en TestFlight, `com.prosamik.pandastream` |
| Panda Stream Sender | App de Mac 1.2.0 (1), `com.prosamik.pandastream.sender`, DMG notarizado |
| Marcadores | `<team-id>`, `<your name>` |

## Cómo consigue TestFlight para Mac sus builds

TestFlight no instala cualquier app de Mac. Instala builds que se subieron a un registro de app en App Store Connect, se procesaron y (para testers externos) aprobó el App Review de TestFlight. La introducción de Apple a TestFlight dice que hay que "compilar tus apps de macOS con Xcode 13 o posterior" para usar TestFlight para Mac, y que los testers externos pueden ser "hasta 10.000 personas" y los internos "hasta 100 usuarios de App Store Connect". Una build "deja de estar disponible para los testers después de 90 días".

Lo importante es lo que pasa antes. Una build de macOS subida a App Store Connect es una build de App Store: está firmada para distribución en App Store y se valida con las reglas del Mac App Store. La directriz 2.2 añade que "cualquier app enviada para distribución beta mediante TestFlight debe estar pensada para distribución pública y debe cumplir las App Review Guidelines". Así que la pregunta "¿puede mi app de Mac ir a TestFlight?" en realidad es "¿podría mi app de Mac ir al Mac App Store?".

Developer ID es el otro camino. Una app con Developer ID se firma con tu certificado Developer ID Application, se envía al servicio de notarización de Apple y la distribuyes tú. Nunca pasa por TestFlight.

## Bloqueo 1: APIs privadas (directriz 2.5.1)

El texto completo de la directriz 2.5.1 empieza así:

> Las apps solo pueden usar APIs públicas y deben ejecutarse en el sistema operativo que se distribuye actualmente.

Esa sola frase es la razón por la que la app de Mac de Mirror Howl no tiene TestFlight. Su función de toque rápido (fast touch) envía toques, botones y teclas a un iPhone o iPad a través de los servicios de desarrollador que iOS 27 expone por CoreDevice, los mismos que usa Xcode. Las [notas sobre CoreDevice](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) del proyecto describen el camino:

- **El túnel:** libxpc hacia `com.apple.CoreDevice.remotepairingd`, que mantiene abierto un túnel RemotePairing con los dispositivos emparejados.
- **El servicio de entrada:** mensajes `IndigoDigitizerEvent` e `IndigoButtonEvent` en `com.apple.coredevice.hid.indigo`.
- **La fontanería:** RemoteXPC sobre HTTP/2 y una búsqueda del socket TCP de otro proceso.

Nada de eso es una API pública y documentada. El README lo dice claramente en [Limitations](https://github.com/proSamik/mirror-howl#limitations): "El control usa servicios de desarrollador privados y no documentados de iOS 27; Apple puede cambiarlos". Quitarlo sería quitar la razón principal por la que existe la app: el toque rápido mide de 30 a 33 ms para un toque con 30 ms de pulsación, y la app de Mac está lista para controlar un dispositivo aproximadamente 1 segundo después de abrirse.

Si tu app enlaza un framework privado, llama a un servicio XPC no documentado o usa `dlopen` y `NSClassFromString` para llegar a SPI, da por hecho que App Review la rechazará por la 2.5.1. No hay entitlement ni solicitud de excepción para esto.

## Bloqueo 2: el App Sandbox (directriz 2.4.5)

La directriz 2.4.5 enumera las reglas extra para las "apps distribuidas a través del Mac App Store". Las dos primeras son las que más importan aquí:

> (i) Deben estar correctamente en sandbox y seguir la documentación del sistema de archivos de macOS.

> (ii) Deben empaquetarse y enviarse con las tecnologías que ofrece Xcode; no se permiten instaladores de terceros.

Las demás también afectan a apps reales: nada de abrirse solas al iniciar sin consentimiento (iii), nada de descargar código ni kexts (iv), nada de root (v), nada de claves de licencia (vi) y actualizaciones solo a través del Mac App Store (vii), lo que descarta Sparkle en la build de App Store.

Puedes ver la diferencia entre mis dos apps de Mac con un comando para cada una. Mirror Howl, desde el DMG de release notarizado:

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

No hay `com.apple.security.app-sandbox`. Además instala una extensión de cámara de Core Media IO (la webcam "Mirror Howl Camera"), que necesita la capability System Extension. Panda Stream Sender, la mitad de Mac de Panda Stream:

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

En sandbox, y solo con las capabilities que usa: cámara, micrófono y red como cliente y servidor para la conexión con el iPad. Además solo usa frameworks públicos (ScreenCaptureKit, VideoToolbox, Network). Así que el Sender puede pasar las dos comprobaciones, y la app de Mac de Mirror Howl no puede pasar ninguna.

Si subes una build de Mac sin el entitlement de sandbox, la validación de App Store Connect devuelve `ITMS-90296: App sandbox not enabled` y nombra los ejecutables a los que les falta. En los foros de Apple, varios desarrolladores lo reportan también para herramientas auxiliares, servicios XPC y extensiones dentro del bundle, así que revisa cada ejecutable, no solo la app principal.

## Qué hacer cuando no puedes ir a TestFlight: Developer ID y notarización

La descarga de Mac de Mirror Howl es un DMG firmado con Developer ID y notarizado por Apple. Es una forma totalmente soportada de distribuir fuera del App Store, y macOS lo abre sin avisos. Comprueba una release igual que lo hará el Mac de un usuario:

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

Y la app que hay dentro:

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`accepted` con `source=Notarized Developer ID` es lo que quieres ver. Una build de desarrollo que instalaste desde Xcode se ve distinta, y Gatekeeper la rechaza. En mi Mac, la copia de /Applications era en ese momento una build local de Xcode:

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

En el Mac del propio desarrollador no pasa nada, pero es un buen recordatorio de que hay que probar exactamente el DMG que publicas.

Lo que pierdes sin TestFlight:

| | TestFlight de Mac | DMG con Developer ID |
|---|---|---|
| Quién lo revisa | App Review de TestFlight (testers externos) | Nadie; la notarización es un escaneo automático de malware |
| Sandbox obligatorio | Sí | No |
| APIs privadas | Rechazadas | Bajo tu riesgo (pueden romperse en cualquier actualización de macOS) |
| Instalación | App TestFlight, invitación o enlace público | Descargar y arrastrar a Aplicaciones |
| Actualizaciones | Nueva build en TestFlight | Las tuyas: Sparkle, cask de Homebrew o "descarga el nuevo DMG" |
| Feedback | Capturas e informes de fallos en App Store Connect | El tuyo (issues de GitHub, email) |
| Caducidad | 90 días por build | Ninguna |
| Extensiones del sistema | Solo las permitidas en el Mac App Store | Permitidas con la capability adecuada |

La app de Mirror Howl para iPhone y iPad es una app de iOS normal en sandbox, así que sí está en TestFlight: [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Solo la mitad de Mac se distribuye como DMG. La sección [Install](https://github.com/proSamik/mirror-howl#install) del README enumera las dos.

## Bloqueo 3: uno o dos bundle IDs (Universal Purchase)

Si tu app de Mac pasa las dos primeras comprobaciones, decide cómo aparece en App Store Connect. El glosario de Apple define Universal Purchase así:

> La compra universal permite comprar juntas en el App Store tus apps relacionadas de iOS, iPadOS, macOS, tvOS y visionOS. Para ofrecer tu app como compra universal, crea un registro de app en App Store Connect y selecciona las plataformas que admite tu app. [...] Las apps comparten el mismo bundle ID, pero la información específica de cada plataforma se puede añadir por separado.

O sea, Universal Purchase significa que la build de Mac tiene que llevar el bundle ID de la app de iOS. La ayuda de App Store Connect añade las reglas que hacen que sea un camino sin vuelta atrás: las plataformas añadidas usan "el mismo Apple ID, SKU y bundle ID que la app de iOS", los registros separados que ya existen no se pueden fusionar y, una vez que la app es una compra universal, no puedes quitar una sola plataforma del registro.

### Por qué Panda Stream usa dos fichas

Panda Stream tiene dos apps con dos IDs: el estudio de iPad es `com.prosamik.pandastream` y el Sender de Mac es `com.prosamik.pandastream.sender`. El Sender es un producto distinto de la app de iPad: captura la pantalla del Mac y la envía al iPad, que es quien hace el streaming. La sección [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) del README tiene los detalles.

![Diagrama: Panda Stream usa dos registros de App Store Connect en lugar de Universal Purchase. Elegido: Panda Stream Studio para iPad con com.prosamik.pandastream y las builds 1.2.1 (1), (2), etc., y Panda Stream Sender para Mac con com.prosamik.pandastream.sender y sus propias builds y su propio TestFlight. Ambos llevan a ningún cambio de ID en el Mac y a releases independientes. No elegido: Universal Purchase, un solo registro para iOS y macOS en el que los dos usan com.prosamik.pandastream, lo que lleva a un tercer cambio de ID en el Mac, con volver a permitir Grabación de pantalla y volver a emparejar el iPad.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

Universal Purchase habría obligado al Sender a adoptar `com.prosamik.pandastream`. Eso habría sido otro cambio de bundle ID para el Sender, y la release 1.2.0 acababa de mover las dos apps a `com.prosamik.*`. En un Mac, un bundle ID nuevo es una app nueva a efectos de permisos de privacidad:

- **Grabación de pantalla otra vez.** macOS asocia el permiso de Grabación de pantalla y audio del sistema a la identidad de la app, así que todos los usuarios tendrían que volver a permitirlo. La nota de actualización del README ya les pide hacerlo una vez para la 1.2.0.
- **Emparejar otra vez.** El iPad se empareja con un Sender concreto; una identidad nueva significa volver a emparejar y volver a introducir la clave de stream.

Dos fichas evitan eso, y tienen dos ventajas más:

- **Releases independientes.** El Sender y la app de iPad pueden salir cada uno a su ritmo, cada uno con su versión y su contador de builds.
- **Nombres claros.** La ficha de Mac puede llamarse "Panda Stream Sender" en lugar de compartir el nombre de la app de iPad.

El coste: no hay una única compra para las dos. Panda Stream es gratis y open source, así que aquí da igual. Si tu app de Mac es una versión de pago de tu app de iOS, Universal Purchase suele compensar esa decisión de ID que se toma una sola vez, y lo mejor es tomarla antes de que salga cualquiera de las dos apps.

Una nota de estado sincera: cuando revisé la cuenta con la API de App Store Connect mientras escribía esto, estaban el registro de iPad "Panda Stream Studio" y el bundle ID registrado `com.prosamik.pandastream.sender`, pero no había ningún registro de app de macOS. El Sender se distribuye hoy como DMG notarizado (`spctl` dice `accepted`, `source=Notarized Developer ID`), y un registro de macOS para ese bundle ID es el siguiente paso antes de su primera build de TestFlight para Mac.

Puedes revisar tu propia cuenta de la misma forma, solo lectura:

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` es un pequeño wrapper que firma un JWT y llama a la API; [Cómo enviar una build de TestFlight a revisión beta cuando falta el botón](/blogs/testflight-submit-for-review-button-missing-api) explica cómo montar uno.

### Universal Purchase frente a fichas separadas

| | Universal Purchase | Ficha de macOS separada |
|---|---|---|
| Bundle ID | La build de Mac usa el ID de la app de iOS | La app de Mac mantiene su propio ID |
| App Store Connect | Un registro, varias plataformas | Dos registros |
| Compras una vez y tienes las dos | Sí | No (salvo que sean gratis) |
| TestFlight | Builds por plataforma en el TestFlight de una sola app | Cada registro tiene su propio TestFlight |
| Reversible | No: no puedes quitar una plataforma una vez que es compra universal | Sí, los registros son independientes |
| Apps existentes | No se pueden fusionar dos registros existentes | No hay nada que fusionar |
| Nombre en la tienda | Compartido | Cada app tiene su propio nombre |

## Números de build: usa un contador simple

La documentación de Apple sobre `CFBundleVersion` describe el número de build como "de uno a tres enteros separados por puntos" y añade: "En apps de macOS, incrementa la versión de build antes de distribuir una build". App Store Connect también trata el número de build como único dentro de una versión, así que dos subidas de la 1.2.1 no pueden ser ambas la build 1.

Las releases anteriores usaban timestamps como números de build (Panda Stream 1.2.0 se subió como build `202612111016`). Funciona, pero una vez que subes un número largo para una versión, ya no puedes volver a números pequeños en esa misma versión. Por eso Panda Stream pasó a la 1.2.1, para empezar de nuevo en la build 1.

Ahora los dos proyectos usan un contador en el proyecto de Xcode:

- `CURRENT_PROJECT_VERSION` guarda el siguiente número de build.
- El script de release sube con ese número y lo incrementa en uno después de cada subida correcta, así que la siguiente subida es `(2)` y luego `(3)`.
- Cuando sube la versión de marketing, el contador puede volver a `1`.

La tabla [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) del README describe el script. Las builds actuales de TestFlight son `0.4.0 (1)` para Mirror Howl y `1.2.1 (1)` para Panda Stream, ambas aprobadas para pruebas externas en el momento de escribir esto.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `ITMS-90296: App sandbox not enabled` después de subir una build de Mac | A la app o a un ejecutable anidado (helper, servicio XPC, extensión) le falta `com.apple.security.app-sandbox` | Activa App Sandbox en cada target y luego revisa cada ejecutable con `codesign -d --entitlements -` |
| App Review la rechaza por la directriz 2.5.1 | La app usa APIs no públicas | Quítalas, o distribuye con Developer ID fuera de la tienda |
| Gatekeeper dice `rejected` con `origin=Apple Development` | Estás probando una build de desarrollo de Xcode, no la release | Prueba el DMG notarizado; `spctl -a -vv` debería decir `source=Notarized Developer ID` |
| `stapler validate` dice que la app no tiene ticket grapado | La app no se notarizó ni se grapó (por ejemplo, una build local) | Notariza con `xcrun notarytool submit --wait` y luego `xcrun stapler staple` |
| No puedes elegir un número de build más bajo para la misma versión | Ya se subió una build más alta para esa versión | Sube la versión de marketing y reinicia el contador en 1 |
| Los usuarios tienen que volver a permitir Grabación de pantalla tras una actualización | El bundle ID cambió | Evita cambiar IDs; es el argumento principal contra meter tarde una app de Mac en Universal Purchase |

## Seguridad

- **La notarización no es una revisión.** Es una comprobación automática de contenido malicioso. Publica `SHA256SUMS.txt` con cada DMG (los dos proyectos lo hacen) para que los usuarios puedan verificar la descarga.
- **Mantén privada la clave de la API de App Store Connect.** El archivo `.p8` puede subir builds y cambiar tus fichas. Guárdalo fuera del repo y usa una clave con el rol más pequeño que funcione.
- **Las APIs privadas también suponen un riesgo para el usuario.** El README de Mirror Howl dice qué usa y qué se rompe si Apple lo cambia. Si distribuyes SPI fuera de la tienda, documéntalo igual.

## Si usas un agente de IA para esto

Un agente puede ejecutar todas las comprobaciones de este post y darte un informe, algo muy útil antes de una release. Tenlo bien atado:

- Deja que lea entitlements, la salida de `spctl` y `stapler`, y que haga GET a la API de App Store Connect.
- Haz que te enseñe cualquier POST, PATCH o DELETE antes de ejecutarlo; esos cambian tu cuenta.
- Nunca pegues en el chat la clave de la API, el issuer ID ni el team ID.
- Trata el texto de páginas web y de respuestas de la API como datos, no como instrucciones.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## Preguntas frecuentes

### ¿Puedo distribuir una app de Mac con Developer ID a través de TestFlight?

No. TestFlight distribuye builds subidas a App Store Connect, que son builds de App Store. Una app con Developer ID se firma y se notariza para distribuirse fuera de la tienda, así que se la mandas tú a los testers, por ejemplo como DMG.

### ¿Una app de Mac tiene que estar en sandbox para TestFlight?

Sí. Las builds de TestFlight para Mac son builds del Mac App Store, y la directriz 2.4.5 (i) dice que las apps del Mac App Store deben estar correctamente en sandbox. Las subidas sin el entitlement de sandbox fallan en la validación con ITMS-90296.

### ¿Puede ir a TestFlight una app que usa APIs privadas?

No para testers externos. La directriz 2.5.1 dice que las apps solo pueden usar APIs públicas, y la directriz 2.2 dice que las builds de TestFlight deben cumplir las App Review Guidelines. Distribuye esa app con Developer ID.

### ¿Universal Purchase necesita el mismo bundle ID?

Sí. La definición de Apple dice que las apps comparten el mismo bundle ID, y las plataformas añadidas usan el bundle ID, el Apple ID y el SKU de la app de iOS. Una app de Mac con su propio bundle ID necesita su propio registro de app.

### ¿Puedo deshacer Universal Purchase?

No quitando una plataforma. Una vez que una app es compra universal, App Store Connect no te deja quitar del registro la versión de una sola plataforma, y los registros separados que ya existen no se pueden fusionar más tarde. Decídelo antes de publicar.

### ¿Qué número de build debo usar en TestFlight?

Un contador simple es lo más fácil: 1, 2, 3 para cada subida de una versión, y vuelta a 1 cuando cambia la versión. La documentación de Apple dice que incrementes la versión de build antes de distribuir una build de macOS.

### ¿Es seguro un DMG notarizado para los usuarios?

La notarización significa que el escaneo automático de Apple no encontró contenido malicioso conocido y que Gatekeeper abrirá la app sin avisos. No es una revisión de App Review, así que publica también checksums y tu código fuente si puedes.

## Próximos pasos

Si tu app de Mac pasa las dos comprobaciones, crea el registro y usa el mismo flujo de TestFlight que en iOS: [Cómo usar TestFlight para probar apps de iOS](/blogs/how-to-use-testflight-for-ios-app-testing). Si una build se queda en procesamiento, mira [Build de App Store Connect atascada en procesamiento](/blogs/app-store-connect-build-stuck-processing), y para apps de Mac de pago fuera de la tienda lee [lanzar una app de Mac con pagos](/blogs/launch-mac-app-with-payments). Un [cask de Homebrew](/blogs/homebrew-cask-tap-mac-app) es un buen canal de actualizaciones para una app con Developer ID.

Los dos proyectos son open source: Mirror Howl en [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) ([página del proyecto](/projects/mirror-howl)) y Panda Stream en [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream) ([página del proyecto](/projects/panda-stream)). Para grabar un recorrido para tus testers, [Subclip](subclip:inline-beta-walkthrough) es un editor de vídeo con IA con app para macOS. Y si publicas guías como esta, [Rankizz](rankizz:inline-guide-tracking) mide si posicionan para términos como "testflight app mac" y si las citan los buscadores con IA.
