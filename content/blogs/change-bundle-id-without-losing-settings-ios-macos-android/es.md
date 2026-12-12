---
title: Cómo cambiar el bundle ID de tu app sin perder los ajustes de tus usuarios (iOS, macOS, Android)
seoTitle: Cómo cambiar el bundle ID sin perder los ajustes
description: Cambiar el bundle ID crea otra app. Así Mirror Howl 0.4.0 conservó los ajustes del Mac, encontró su App Group y corrigió un bug de applicationId.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: cambiar bundle id ios
keywords: [cambiar bundle id ios, cambiar bundle identifier xcode, cambiar bundle id macos sin perder ajustes, migrar userdefaults a nuevo bundle id, app group sideload re-firmar, embedded.mobileprovision app group, android applicationid vs namespace, cambiar applicationid android, activity class does not exist, cambiar bundle id system extension]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip es un editor de vídeo con IA con una app para macOS que puede conectar servidores MCP, ideal para grabar un recorrido de una actualización como este para tus usuarios.
rankizzBlurb: Rankizz mide si tus guías para desarrolladores posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para el sistema operativo, un bundle ID nuevo es una app nueva. En iOS y macOS el ID nuevo tiene sus propias preferencias, su propio contenedor, su propio acceso al Llavero y sus propios permisos de privacidad; en Android un `applicationId` nuevo se instala junto a la app antigua en lugar de actualizarla, y App Store Connect y Google Play lo tratan como otro producto. No se traspasa nada a menos que lo traspases tú.

En este post te enseño lo que hice cuando saqué dos de mis apps open source de un prefijo antiguo en diciembre de 2026: **Mirror Howl** 0.4.0 (Mac, iPhone y iPad, Android) y **Panda Stream** 1.2.0 (iPad y Mac). La app de Mac conservó todos los ajustes, los dispositivos emparejados y el token que usan las herramientas de IA. Las apps de iPhone y iPad aprendieron a encontrar su App Group en tiempo de ejecución, lo que también arregló las copias instaladas por sideload. Y el cambio de Android salió con un pequeño bug que vale la pena conocer: la diferencia entre `applicationId` y `namespace`. Todo el código es real y sale de los dos repos. Las páginas de proyecto de [Mirror Howl](/projects/mirror-howl) ([GitHub](https://github.com/proSamik/mirror-howl)) y [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) tienen capturas, funciones y todas las descargas en un solo sitio.

```app-card
mirror-howl
```

![Panel Settings, Devices de Mirror Howl en un Mac: el iPhone emparejado conectado en Direct (peer-to-peer), el iPad conectado a través del router Wi-Fi y dos móviles realme narzo N53, uno sin conectar y otro conectado a través del router Wi-Fi, cada uno con Forget; debajo, Pair New Device, Appearance en Light y Connection en Direct (recommended).](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![Ventana de Panda Stream Sender en un Mac con apariencia clara: Status Streaming to iPad, This Mac (nombre difuminado), Source Built-in Display, Screen Recording permitido, un iPad de confianza con su ID de emparejamiento y un botón Forget, y el selector de apariencia System, Light y Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama: qué se movió con los nuevos bundle IDs de Mirror Howl 0.4.0. Arriba, el Mac: la app antigua app.subclip.mirrorhowl.mac, con los dispositivos emparejados, el token MCP, la identidad del Mac y los ajustes, pasa por LegacyMigration copyOldDefaults, que se ejecuta una vez antes de que nada lea y conserva las claves ya definidas, hacia la app nueva com.prosamik.mirrorhowl.mac con los mismos dispositivos y token; un segundo paso, retireOldCamera, envía una solicitud de desactivación para la extensión de cámara antigua. Abajo, iPhone y iPad encuentran el App Group en tiempo de ejecución: primero MirrorAppGroup de Info.plist, group.prefix.mirrorhowl; después los application-groups de embedded.mobileprovision para las copias re-firmadas; y por último el primer grupo que tiene contenedor, que pasa a ser la suite de UserDefaults compartida por la app y sus extensiones.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## Respuesta rápida

1. **Pon el prefijo en un solo sitio.** Mirror Howl y Panda Stream construyen todos los IDs a partir de `BUNDLE_ID_PREFIX` (un valor de xcconfig), así que el cambio es una línea más los sufijos.
2. **macOS (sin sandbox):** en el primer arranque, antes de que nada lea `UserDefaults`, copia el dominio de preferencias antiguo con `CFPreferencesCopyKeyList` y `CFPreferencesCopyMultiple`, una sola vez y sin sobrescribir claves que la app nueva ya tenga. Pide a macOS que desactive las system extensions antiguas.
3. **iOS y iPadOS:** no puedes leer los datos de la app antigua; es otro sandbox. Pide a los usuarios que vuelvan a emparejar o iniciar sesión y que luego borren la app antigua. Busca el App Group en tiempo de ejecución en lugar de dejarlo fijo en el código.
4. **Android:** cambia `applicationId`, deja `namespace` (el paquete de tu código) como está y recuerda que los nombres de clase relativos (`.ui.MainActivity`) se resuelven contra el application ID en `am start`. Los usuarios tienen que desinstalar la app antigua ellos mismos.
5. **En todas partes:** los permisos de privacidad (Grabación de pantalla, Cámara), los elementos del Llavero y los registros de las tiendas se quedan con el ID antiguo. Dilo en las notas de la versión.

## Con qué trabajé

| Elemento | Valor |
|---|---|
| Repos | `proSamik/mirror-howl` (tag v0.4.0), `proSamik/panda-stream` (tag v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, Mirror Howl 0.4.0 (build 9) instalado sobre 0.3.3 |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0 (versionCode 4) |
| Herramientas | Xcode con XcodeGen, Gradle con las Android build tools 37, adb, `systemextensionsctl` |
| Marcadores | `<team-id>`, `<prefix>` |

## Qué cambió en cada app

| Target | Antes | Después |
|---|---|---|
| Mirror Howl para Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera (system extension) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl para iPhone y iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl` (+ `.broadcast`, `.share`) |
| App Group de Mirror Howl | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl para Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream para iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender para Mac | `app.subclip.PandaStream` (compartido con la app de iPad) | `com.prosamik.pandastream.sender` |

En los dos proyectos el prefijo vive en `Config/Signing.local.xcconfig` (ignorado por git; el archivo de ejemplo sí está en el repo), así que cada colaborador compila con su propio prefijo. El `project.yml` de Mirror Howl (XcodeGen) construye todos los IDs a partir de él:

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

El cambio de Panda Stream fue literalmente una línea en el commit `e1f16d8`:

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

más los sufijos (`.PandaStream` pasa a `.pandastream`, y un `.pandastream.sender` aparte para la app de Mac) en los proyectos de Xcode.

## macOS: copia el dominio de preferencias antiguo una vez

Una app de Mac sin sandbox puede leer las preferencias de otra app con Core Foundation. La app de Mac de Mirror Howl guarda en `UserDefaults` sus dispositivos emparejados, la identidad del Mac, el token MCP y todos los ajustes, así que copiar el dominio antiguo basta para que la actualización se sienta como una actualización. Esto es `Apps/MirrorHowlMac/LegacyMigration.swift` (commit `908c0b0`), recortado:

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

Hay tres detalles importantes:

- **Ejecútalo primero.** El commit `147cde8` lo llama en el inicializador de la app, antes de la primera lectura de `UserDefaults` y antes de crear el modelo de la app. Si algo lee antes, guarda en caché el valor por defecto y lo vuelve a escribir.
- **Ejecútalo una vez.** `doneKey` registra de qué dominio copió (o una cadena vacía cuando no había nada), así que si un usuario cambia un ajuste más tarde, el valor antiguo nunca lo sobrescribe.
- **Nunca sobrescribas.** `where defaults.object(forKey: key) == nil` conserva todo lo que la app nueva ya tenga, para quien probó la build nueva antes de actualizar.

En mi Mac, después de instalar 0.4.0 sobre 0.3.3:

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

El iPhone y el iPad emparejados seguían en la lista, y la conexión MCP de Claude Code con `127.0.0.1:48300` siguió funcionando porque el token se traspasó.

**Si tu app de Mac tiene sandbox**, no puede leer así las preferencias de otra app. Publica una última actualización de la app antigua que exporte sus ajustes a un App Group compartido o a un archivo que la app nueva pueda leer, o pide a los usuarios que los exporten e importen.

### Lo que no puedes migrar: las system extensions

Una system extension de macOS se identifica por su bundle ID, y solo la app que la instaló puede quitarla. La extensión de cámara de Mirror Howl pasó de `app.subclip.mirrorhowl.mac.camera` a `com.prosamik.mirrorhowl.mac.camera`, así que después de actualizar macOS tiene dos cámaras llamadas "Mirror Howl Camera" hasta que desaparece la antigua. La app nueva lo pide una vez (commit `3edb70e`, solo cuando se ejecuta desde `/Applications`):

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

macOS puede negarse, porque la extensión pertenece a otra app, así que la sección [Install](https://github.com/proSamik/mirror-howl#install) del README pide a los usuarios que hagan clic en **Uninstall** en Settings, Mac Camera de la app antigua antes de actualizar. Así se ve la lista de extensiones en un Mac que ha pasado por muchas builds (con el team ID reemplazado):

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

Las antiguas ya están desactivadas y desaparecen en el siguiente reinicio. (La lista real tenía once líneas antiguas, incluida la del primer nombre del proyecto, "Device Mirroring".)

## iPhone y iPad: encuentra el App Group en tiempo de ejecución

Una app de iOS no puede leer el contenedor de otra app, así que no hay paso de copia: el nuevo Mirror Howl se instala como app nueva, y los usuarios lo emparejan una vez y borran el antiguo. Lo que sí cambié es cómo la app y sus extensiones encuentran su almacenamiento compartido.

Mirror Howl tiene tres targets que comparten datos: la app, la extensión de emisión de pantalla y la extensión Compartir. Comparten el token de emparejamiento a través de un App Group. El código antiguo leía el ID del grupo de Info.plist (`MirrorAppGroup`). Eso se rompe en las copias instaladas por sideload: AltStore y Sideloadly re-firman la app con tu Apple ID y dan a la app, a sus extensiones y a su App Group **IDs nuevos**, que Info.plist no conoce. Entonces compartir pantalla no puede leer el emparejamiento.

La solución (commit `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`) prueba primero Info.plist, después los grupos con los que la app se firmó de verdad, y usa el primero para el que iOS tenga contenedor:

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

Por qué funciona:

- `embedded.mobileprovision` es un blob CMS firmado con una lista de propiedades XML en texto plano dentro, así que cortar desde `<?xml` hasta `</plist>` basta para leerlo sin un parser de CMS.
- Cada copia re-firmada lleva el perfil que creó la herramienta de sideload, con el grupo que registró. Cada target (app y extensiones) lee su propio perfil y acaba en el mismo grupo.
- `containerURL(forSecurityApplicationGroupIdentifier:)` devuelve nil para un grupo al que la app no tiene derecho, así que un valor obsoleto de Info.plist se salta sin problemas.
- Las builds de App Store y TestFlight no tienen `embedded.mobileprovision`, así que usan Info.plist como antes.

El README dice que se "probó con una copia re-firmada que usaba otro App Group". Las notificaciones Darwin entre la app y la extensión usan el mismo grupo como prefijo, así que también lo siguen.

Para el IPA de la release, el script de build firma la app y las extensiones ad hoc **con** el entitlement de App Group, para que las herramientas de sideload sepan que los targets comparten grupo (consulta [Cómo publicar un DMG notarizado, un IPA para sideload y un APK en una sola release de GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release)):

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android: cambió applicationId, no namespace

![Diagrama: en Android cambió el applicationId y no el namespace. build.gradle.kts tiene namespace io.github.prosamik.mirrorhowl y applicationId com.prosamik.mirrorhowl. El applicationId pasa a ser el paquete en el móvil, el que se usa para instalar, actualizar y desinstalar; el namespace es donde viven el código y la clase R, así que la activity es io.github.prosamik.mirrorhowl.ui.MainActivity. am start con $PACKAGE/.ui.MainActivity se resuelve como com.prosamik.mirrorhowl.ui.MainActivity, una clase que no existe; am start con el nombre de clase completo io.github.prosamik.mirrorhowl.ui.MainActivity funciona, que es la corrección del commit 77001f5.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android tiene dos nombres que se parecen. La página [Configure the app module](https://developer.android.com/build/configure-app-module) de Google lo explica así: el application ID "identifica de forma única tu app en el dispositivo y en Google Play Store", mientras que el namespace "se usa como nombre de paquete de Kotlin o Java para sus clases R y BuildConfig generadas". También avisa: "Una vez que publiques tu app, nunca deberías cambiar el application ID", porque la tienda la trata como otra app.

La app de Android de Mirror Howl no está en Google Play (se distribuye como APK en GitHub), así que cambiar el ID era aceptable, a cambio de que los usuarios instalen la app nueva y desinstalen la antigua. El commit `6d6975b` cambió solo el ID y la versión:

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

Mantener `namespace` significa que no se mueve ningún archivo Kotlin ni cambia ningún import. El APK compilado confirma la separación: el paquete es el ID nuevo y la activity conserva el nombre de paquete antiguo:

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### El bug: un nombre de activity relativo

`scripts/install-android.sh` compila, instala y abre la app. El commit `4a712b8` actualizó su nombre de paquete, pero la línea de arranque seguía usando un nombre de clase relativo:

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

En `am start -n`, una clase que empieza por `.` se resuelve contra el paquete, que ahora es el application ID, así que Android busca `com.prosamik.mirrorhowl.ui.MainActivity`. Esa clase no existe. En el móvil:

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

El script mandaba la salida a `/dev/null`, así que la instalación parecía correcta y la app simplemente no se abría. El commit `77001f5` usa el nombre de clase completo:

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

Una forma aún más robusta es pedirle a Android la activity del launcher en lugar de dejarla fija en el código:

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

Dentro de `AndroidManifest.xml`, los nombres relativos como `.ui.MainActivity` se resuelven contra el **namespace**, así que el manifest estaba bien. Solo las herramientas externas que usan el paquete (adb, deep links con componentes explícitos, intents de otras apps) necesitan el nombre completo.

**Por qué los usuarios de Android tienen que desinstalar la app antigua:** un application ID distinto es una app distinta, así que el APK nuevo se instala junto al antiguo; no puede actualizarlo ni leer sus datos.

## Panda Stream: si no puedes migrar, dilo

Panda Stream 1.2.0 cambió los IDs de las dos apps y no migró nada, a propósito:

- **iPad:** las claves de emisión, la clave de identidad del dispositivo y los dispositivos de confianza viven en el Llavero (`KeychainStore` en `StudioSecurity/SecureStore.swift`). Los elementos del Llavero pertenecen al grupo de acceso de la app, que sale del equipo y del bundle ID, así que la app nueva no puede verlos.
- **Mac:** Panda Stream Sender necesita el permiso de Grabación de pantalla, que macOS concede por app. Un ID nuevo lo vuelve a pedir.
- **Inicio de sesión de YouTube:** los clientes OAuth de Google para iOS están atados a un bundle ID, así que la 1.2.0 pasó el inicio de sesión a un cliente que el usuario crea para el bundle ID que ejecuta.

Por eso la sección [Download](https://github.com/proSamik/panda-stream#download) del README lo dice claro: "desde la 1.2.0 las apps tienen bundle IDs nuevos (`com.prosamik.pandastream` en el iPad, `com.prosamik.pandastream.sender` en el Mac), así que se instalan como apps nuevas. Vuelve a permitir la Grabación de pantalla, empareja otra vez el iPad con el Mac una vez, vuelve a introducir tu clave de emisión y después borra las copias antiguas." Unos pasos de actualización claros son mejores que una migración que funciona a medias. La página del proyecto está en [/projects/panda-stream](/projects/panda-stream).

## Checklist para tu propio cambio de bundle ID

1. **Haz inventario de todo lo que depende del ID:** preferencias, contenedores, App Groups, grupos de acceso del Llavero, contenedores de iCloud, topics de push, URL schemes y universal links, system extensions, permisos de privacidad, clientes OAuth, registros de las tiendas, proyectos de crashes y analítica.
2. **Pon el prefijo en una sola variable** y deriva de ella todos los targets y grupos.
3. **Mac sin sandbox:** copia el dominio de preferencias antiguo una vez, lo primero de todo y sin sobrescribir. Registra en el log cuántas claves copiaste.
4. **System extensions del Mac:** pide que se desactiven las antiguas y di a los usuarios que las desinstalen primero desde la app antigua.
5. **iOS:** resuelve los App Groups en tiempo de ejecución; prevé que haya que volver a emparejar o a iniciar sesión; plantéate una última actualización de la app antigua que avise a los usuarios de que se muden.
6. **Android:** cambia `applicationId`, conserva `namespace`, busca con grep nombres de activity con `/.` en tus scripts y sube `versionCode`.
7. **Sube la versión** (Mirror Howl pasó de 0.3.3 a 0.4.0, Panda Stream de 1.1.1 a 1.2.0) y escribe los pasos de actualización en las notas de la versión y en el README.

## Solución de problemas

| Error o síntoma | Causa | Solución |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | Nombre de clase relativo resuelto contra el nuevo application ID | Usa el nombre de clase completo, o `cmd package resolve-activity` |
| El script de instalación de Android funciona pero la app no se abre | El error de `am start` iba a `/dev/null` | No lo silencies; revisa la salida |
| Dos dispositivos "Mirror Howl Camera" después de actualizar | La system extension de la app antigua sigue instalada | Desinstálala desde la app antigua y después instala desde la nueva |
| `[terminated waiting to uninstall on reboot]` en `systemextensionsctl list` | Versiones antiguas de la extensión ya desactivadas | Reinicia el Mac |
| Compartir pantalla en un IPA instalado por sideload no puede leer el emparejamiento | ID de App Group fijo en el código que la herramienta de re-firma cambió | Resuelve el grupo desde `embedded.mobileprovision` en tiempo de ejecución |

## Si usas un agente de IA para esto

Los agentes son buenos renombrando identificadores en todo un proyecto y malísimos notando lo que el renombrado rompió fuera del proyecto. Haz que lo compruebe:

- Pídele una lista de todos los sitios donde aparece un ID (`grep -rn "old.prefix"` en código, scripts, docs, CI), no solo el proyecto de Xcode.
- Haz que ejecute los scripts de instalación en un dispositivo real y lea la salida; no le dejes silenciar errores.
- Nunca le dejes hacer commit de archivos de firma, perfiles o valores de `Signing.local.xcconfig`. Mantén los team IDs y las claves fuera del chat.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## Preguntas frecuentes

### ¿Puedo cambiar el bundle ID de una app que ya está en el App Store?

No para el mismo registro de app. Un bundle ID distinto es una app distinta en App Store Connect, así que los usuarios la instalarían por separado. Cambiarlo tiene sentido antes de la primera publicación en la tienda, o en apps que se distribuyen fuera de ella.

### ¿Perderán los usuarios sus ajustes si cambio el bundle ID?

Sí, a menos que los migres. Una app de Mac sin sandbox puede copiar el dominio de preferencias antiguo en el primer arranque. Las apps de iOS no pueden leer los datos de la app antigua, así que cuenta con que los usuarios vuelvan a iniciar sesión o a emparejar.

### ¿Qué diferencia hay entre applicationId y namespace en Android?

El application ID identifica la app en el dispositivo y en Google Play. El namespace es el paquete de tu código y de sus clases R y BuildConfig generadas. Puedes cambiar el ID y conservar el namespace, como hizo Mirror Howl.

### ¿Por qué am start dice "Activity class does not exist" después de cambiar el applicationId?

Un nombre de clase que empieza por punto se resuelve contra el application ID. Si tu código sigue en el paquete antiguo, pasa el nombre de clase completo, o pídele a Android la activity del launcher con `cmd package resolve-activity`.

### ¿Cómo siguen funcionando las apps de iOS instaladas por sideload cuando cambia el App Group?

Lee el App Group del `embedded.mobileprovision` de la app en tiempo de ejecución y usa el primer grupo que tenga contenedor, en lugar de un ID fijo de Info.plist.

### ¿Tengo que subir la versión cuando cambio el bundle ID?

El sistema operativo no lo exige, pero tus usuarios y tus notas de la versión sí. Trátalo como un cambio incompatible y usa una versión minor o major nueva.

## Próximos pasos

Lee las notas de actualización completas en la sección [Install](https://github.com/proSamik/mirror-howl#install) de Mirror Howl y en la sección [Download](https://github.com/proSamik/panda-stream#download) de Panda Stream, y el código en [el repo de Mirror Howl](https://github.com/proSamik/mirror-howl). La parte de la release (firma, notarización, el IPA para sideload y el APK) está en [Cómo publicar un DMG notarizado, un IPA para sideload y un APK en una sola release de GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release). Si vas a publicar en el App Store, consulta [Cómo publicar una app de iOS en el App Store](/blogs/publish-ios-app-app-store-step-by-step).

Si grabas un recorrido de una actualización para tus usuarios, [Subclip](subclip:inline-update-walkthrough) es un editor de vídeo con IA con una app para macOS para convertir la grabación en un clip corto. Y si escribes guías para desarrolladores como esta, [Rankizz](rankizz:inline-guide-tracking) mide si posicionan para "change bundle id ios" y si las citan los buscadores con IA.
