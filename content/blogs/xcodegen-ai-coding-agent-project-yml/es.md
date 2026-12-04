---
title: Cómo usar XcodeGen con un agente de IA (project.yml, flag DEBUG, argumentos de lanzamiento y firma)
seoTitle: Cómo usar XcodeGen con un agente de IA para programar
description: Deja que Claude Code o Codex edite una app de iOS con XcodeGen: project.yml, el flag DEBUG que falta, entitlements, argumentos de lanzamiento y firma.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: tutorial de xcodegen
keywords: [xcodegen flag debug, xcodegen project.yml ejemplo, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api key, claude code app ios, codex proyecto xcode ios, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: El editor de vídeo con IA de Subclip para iPhone se genera desde un único project.yml, así que Claude Code pudo añadir archivos, paquetes y capacidades sin tocar el proyecto de Xcode a mano.
rankizzBlurb: Rankizz mide si tus guías de iOS y Xcode posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Un agente de IA edita bien el texto y muy mal el `project.pbxproj`. XcodeGen lo arregla: todo el proyecto de Xcode se genera a partir de un `project.yml` corto, así que el agente cambia YAML y archivos Swift, ejecuta `xcodegen generate` y compila desde la terminal. Al terminar esta guía tendrás un `project.yml` que funciona para una app SwiftUI con paquetes Swift, recursos en carpeta, entitlements y claves de Info.plist, el único ajuste de Debug que XcodeGen no te añade solo, y una compilación que se firma sola con una API key de App Store Connect cuando no hay nadie con la sesión iniciada en Xcode.

Es la configuración detrás de AI Video Editor de Subclip, que Claude Code construyó en tres días. Todos los errores de abajo salieron en esa compilación. Los IDs y nombres de bundle son marcadores de posición.

![Diagrama: project.yml (targets, paquetes, entitlements, Info.plist y el ajuste SWIFT_ACTIVE_COMPILATION_CONDITIONS de Debug) entra en xcodegen generate, que se ejecuta tras cada archivo nuevo o cambio de YAML y escribe el .xcodeproj, una salida generada que nunca se edita a mano. xcodebuild lo compila para generic/platform=iOS con su propia ruta de derived data, -allowProvisioningUpdates y una API key de App Store Connect, y devicectl lo instala y lo lanza con argumentos tras un doble guion. El agente solo edita archivos Swift y project.yml; un archivo nuevo implica regenerar, o la compilación dice "cannot find X in scope".](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## Por qué XcodeGen le va bien a un agente

- **El proyecto se lee entero.** El `project.yml` de la app real tiene 84 líneas. El agente puede leerlo completo, y tú también cuando revises su cambio.
- **Los cambios son diffs revisables.** Añadir una capacidad son tres líneas de YAML, no un bloque de IDs generados en un `.pbxproj`.
- **Sin ruido de merge en el archivo de proyecto.** Si dos agentes añaden archivos a la vez, no se pisan en el archivo de proyecto; los dos regeneran y listo.
- **Un comando lo recupera todo.** Si el proyecto de Xcode queda en un estado raro, lo regeneras.

La contrapartida: la interfaz de Xcode deja de ser la fuente de verdad. Un ajuste cambiado en el editor de Xcode se pierde en el siguiente `xcodegen generate`. Dile al agente, y recuérdatelo a ti, que cambie solo `project.yml`.

## Respuesta rápida

1. `brew install xcodegen`, escribe `project.yml` (ejemplo en el paso 1) y ejecuta `xcodegen generate`.
2. Comprueba que `xcodegen generate` no imprime `No "debug config" settings found`; si lo imprime, añade tú mismo `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` en la config Debug, o el código con `#if DEBUG` no entrará en la compilación.
3. Pon los entitlements y las claves de Info.plist en `project.yml` (`entitlements.properties`, `info.properties`).
4. Regenera después de cada archivo Swift nuevo y compila con `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`, añadiendo `-authenticationKeyPath`, `-authenticationKeyID` y `-authenticationKeyIssuerID` si el Mac no tiene ninguna cuenta de Apple en Xcode.
5. Lee los hooks de pruebas desde los argumentos de lanzamiento dentro de `#if DEBUG` y pásalos con `devicectl ... -- -flag 1`.

## Con qué lo ejecuté

| Elemento | Valor |
|---|---|
| XcodeGen | 2.44.1, un binario independiente en `/usr/local/bin` (importa, mira el paso 2) |
| Xcode | 27.2, casi todo el trabajo con compilaciones por línea de comandos |
| App | SwiftUI, Swift 6, iOS 18 o superior, iPhone y iPad |
| Paquetes | Un paquete Swift local más cuatro remotos (auth, analítica, ZIP, compras) |
| Agente | Claude Code en la terminal |
| Marcadores | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## Paso 1: escribe el project.yml

Esta es una versión recortada del archivo real. Cubre lo que suele necesitar una app:

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Después:

```bash
xcodegen generate
```

En un par de segundos deberías ver `Created project at .../MyApp.xcodeproj`, y ningún `No "... config" settings found` a continuación (paso 2). XcodeGen escribe el `.xcodeproj`, el `Info.plist` y el archivo `.entitlements` a partir del YAML, así que trata los tres como generados. Yo sigo guardando el proyecto generado en git por comodidad (el `.gitignore` lo explica en un comentario), pero nadie lo edita a mano.

Un par de decisiones que merecen explicación:

- **`type: folder` para los recursos web.** La app incluye un renderizador web con carpetas anidadas. Como referencia de carpeta conserva sus rutas; como fuentes normales, cada archivo acabaría aplanado en el bundle.
- **Orientaciones del iPad.** Con `TARGETED_DEVICE_FAMILY: "1,2"`, la build para iPad necesita las cuatro orientaciones o App Store rechaza la subida. El iPhone puede quedarse solo en vertical.
- **Aquí viven los textos de permisos.** Cámara, micrófono, fotos, voz y red local están en `info.properties`, así que quien revise la app lee todos los textos de permisos en un solo sitio.

## Paso 2: haz que DEBUG signifique algo

Este fue el bug más desconcertante de la compilación. Mi build Debug debía saltarse el control de inicio de sesión al exportar, con un código como este:

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

Nunca funcionó. La ruta de exportación seguía respondiendo "Exporting needs the user to sign in on the phone". El motivo: la configuración Debug generada no definía la condición de compilación `DEBUG`, así que todos los bloques `#if DEBUG` se quedaban fuera de la build sin avisar.

XcodeGen normalmente añade `DEBUG` (y los demás valores habituales de Debug) desde sus presets de ajustes integrados, que viven en una carpeta `share/xcodegen` junto al binario. Mi `xcodegen` era un binario independiente copiado a `/usr/local/bin` sin esa carpeta, así que no los encontraba. Eso sí lo dice, en una salida por la que es fácil pasar de largo:

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

Lo confirmé mientras escribía esto: un `project.yml` mínimo generado con ese binario tiene cero entradas de `SWIFT_ACTIVE_COMPILATION_CONDITIONS`. Lo limpio es reinstalar XcodeGen con Homebrew, que instala los presets. Declarar la condición de forma explícita funciona con cualquier instalación, y es lo que hace la app:

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Para comprobarlo, compila Debug y llama a algo que solo existe dentro de `#if DEBUG`. En mi app es una ruta de capturas de pantalla; si devuelve `not found`, el flag no está puesto. El banco de pruebas en dispositivo montado sobre esas rutas está en [probar una app de iPhone desde el Mac con una API de depuración y devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

## Paso 3: regenera después de cada archivo nuevo

XcodeGen escanea `Sources/` cuando genera. Un archivo creado después es invisible para la compilación:

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift` existía en disco. Simplemente aún no estaba en el proyecto. Ejecuta `xcodegen generate` y compila otra vez. Ponlo como regla en las instrucciones del agente, porque el error parece un bug de código y, si no, el agente se pondrá a "arreglar" la llamada:

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Paso 4: compila desde la terminal en un sitio predecible

Compila para cualquier dispositivo iOS, con tu propia carpeta de derived data, y quédate solo con las líneas que importan:

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** compila para dispositivos sin necesitar un iPhone concreto conectado, así que sirve para comprobar que todo compila.
- **`-derivedDataPath`** deja el `.app` en una ruta que conoces (`build/dd/Build/Products/Debug-iphoneos/MyApp.app`), de modo que los comandos de instalación no dependen de las carpetas con hash de Xcode. Tras mover el proyecto a otra carpeta, las builds fueron a una carpeta de derived data nueva, y así no se mezclaron productos de compilaciones antiguas.
- **El grep** mantiene cientos de líneas de log fuera del contexto del agente. Al agente solo le hacen falta los errores y el veredicto.

Si el editor muestra errores como `No such module` mientras la compilación por terminal funciona, es el índice de Xcode, no la build. Se arregla cuando se resuelven los paquetes. Fíate de `BUILD SUCCEEDED`.

## Paso 5: cuidado con los choques de nombres con SwiftUI

Los proyectos generados no cambian las reglas de Swift, pero los agentes añaden muchos tipos muy rápido. Mi app tenía su propio `TimelineView` (la línea de tiempo del editor). Cuando el agente usó después el `TimelineView(.animation)` de SwiftUI para una animación, el compilador eligió el tipo de la app:

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

La solución fue cualificarlo:

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

Mejor aún, evita poner a tus tipos el nombre de vistas de SwiftUI (`TimelineView`, `Canvas`, `Layout`), porque cada pantalla nueva que escriba un agente puede chocar igual.

## Paso 6: añade capacidades en YAML y firma con una API key

Añadir Sign in with Apple fueron tres líneas bajo `entitlements.properties`. La siguiente build falló:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

El Mac no tenía ninguna cuenta de Apple en **Xcode, Settings, Accounts**, así que Xcode recurrió al perfil comodín del equipo, y los perfiles comodín no pueden llevar Sign in with Apple. En vez de iniciar sesión en Xcode, dejé que `xcodebuild` se autenticara con la API key de App Store Connect que ya uso para las subidas:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Deberías ver `BUILD SUCCEEDED`, y Xcode crea un perfil específico de la app con la capacidad. Desde entonces, todas las builds de la sesión usaron los mismos tres flags, guardados en una variable de shell para que el agente no tuviera que reescribirlos. La parte de Sign in with Apple (App IDs, la clave, el servidor) está en [configurar Sign in with Apple en un único servidor de Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web), y cómo crear la API key, en [automatizar App Store Connect con la API](/blogs/launch-ios-app-app-store-connect-api-agent).

Guarda el archivo `.p8` fuera del repositorio (el mío está en `~/.appstoreconnect/private_keys/`) e ignora `*.p8`, `*.p12` y `*.mobileprovision` en `.gitignore`. Pásale al agente la ruta de la clave; nunca pegues el contenido de la clave en el chat.

## Paso 7: usa argumentos de lanzamiento para los hooks de prueba

Los estados de prueba van en argumentos de lanzamiento, que existen solo durante un lanzamiento y nunca se publican. Léelos dentro de `#if DEBUG`:

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

Pásalos desde la terminal, después de `--`:

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Sin el `--`, devicectl interpreta `-skipOnboarding` como una opción suya y falla. Si usas Xcode, los mismos argumentos van en el scheme. XcodeGen también puede generar los argumentos del scheme, pero yo los dejé en la línea de comandos, donde el agente los define en cada prueba.

## Paso 8: mete el bucle en un script

El agente ejecutó los mismos cuatro comandos decenas de veces. Un script deja el bucle en una línea y hace que los fallos se vean:

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

Define `ASC_KEY_FLAGS` y `TEST_DEVICE` en el perfil de tu shell, no en el repositorio.

## Lo que falló al principio

| Síntoma | Causa | Solución |
|---|---|---|
| Los hooks `#if DEBUG` no hacían nada; la exportación Debug seguía pidiendo iniciar sesión | XcodeGen no encontró sus presets de ajustes, así que la config Debug no tenía la condición `DEBUG` | `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` bajo `configs: Debug`, o reinstala XcodeGen con sus presets |
| `cannot find 'CanvasOverlay' in scope` para un archivo que existe | Archivo nuevo, proyecto sin regenerar | `xcodegen generate` después de cada archivo nuevo |
| `missing argument label 'model:' in call` en `TimelineView(.animation)` | El `TimelineView` propio de la app tapaba el de SwiftUI | `SwiftUI.TimelineView`, o renombra tu tipo |
| `No Accounts` y `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Sin cuenta de Apple en Xcode, no hay perfil específico de la app | `-allowProvisioningUpdates` con una API key de App Store Connect |
| La subida sería rechazada para iPad | App universal con orientaciones de iPad solo verticales | Los cuatro valores de `UISupportedInterfaceOrientations~ipad` |
| El editor muestra `No such module`, la compilación por terminal funciona | El índice de Xcode no había resuelto los paquetes | Ignóralo; fíate del resultado de la build |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `xcodegen generate` imprime `No "debug config" settings found` | Los presets de ajustes no están instalados junto al binario | Reinstala con Homebrew, o define tú mismo los valores de Debug, como `SWIFT_ACTIVE_COMPILATION_CONDITIONS` |
| Un ajuste que cambiaste en Xcode desapareció | `xcodegen generate` lo sobrescribió | Ponlo en `project.yml` |
| Las claves de `Info.plist` que añadiste a mano han desaparecido | XcodeGen escribe el `Info.plist` desde `info.properties` | Añade las claves en el YAML |
| No se encuentra un paquete después de añadirlo al YAML | El target no lo lista en `dependencies` | Añade `- package: Name` (y `product:` si tiene varios) |
| Los recursos se cargan desde la ruta equivocada en ejecución | Se añadieron como fuentes y la carpeta se aplanó | `type: folder` con `buildPhase: resources` |
| La build es lenta y los logs inundan al agente | Se imprime el log completo | Filtra con grep por `error:` y `BUILD` |

## Seguridad

- **Mantén las claves de firma fuera del repositorio y del chat.** La ruta del `.p8` va en la línea de comandos; el archivo se queda en tu carpeta personal; el `.gitignore` cubre `*.p8`, `*.p12` y `*.mobileprovision`.
- **Saca los hooks de prueba de la compilación.** Todos los hooks y rutas de depuración dentro de `#if DEBUG`, y comprueba que `DEBUG` solo está definido en Debug. Compila Release una vez antes de publicar y verifica que los hooks ya no están.
- **Revisa los diffs del YAML.** Una capacidad o un texto de permiso cambia lo que la app puede hacer. En YAML son cortos, así que léelos.
- **No pongas secretos en `info.properties`.** Todo lo que hay ahí acaba en el bundle de la app, legible para cualquiera que la descargue. Más en [mantener los secretos fuera de una app de iOS y de las sesiones con agentes de IA](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).

## Si usas un agente de IA para esto

- Dile: cambia solo `project.yml` y los archivos Swift, regenera después de tocar archivos y nunca edites el `.xcodeproj`.
- Dale el script de build, para que su contexto vea dos líneas de salida por compilación en vez de cientos.
- Déjale leer la ruta de la clave, nunca la clave. Los flags de firma pueden vivir en una variable de entorno que use sin imprimirla.
- Cuando un error de compilación mencione un símbolo que existe, que regenere antes de tocar código.
- Pídele el diff del YAML en su informe cada vez que añada una capacidad, un paquete o un texto de permiso.

## Pruébalo con un agente

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## Preguntas frecuentes

### ¿XcodeGen pone el flag DEBUG automáticamente?

Normalmente sí, a través de sus presets de ajustes. Si XcodeGen no los encuentra (el mío era un binario independiente sin su carpeta `share/xcodegen`), imprime `No "debug config" settings found` y la configuración Debug se queda sin la condición `DEBUG`. Reinstala con Homebrew, o añade tú mismo `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` bajo `configs: Debug`.

### ¿Por qué mi build dice "cannot find X in scope" si el archivo existe?

El archivo se creó después de generar el proyecto. Ejecuta `xcodegen generate` para que el archivo nuevo entre en el target y vuelve a compilar.

### ¿Debo subir a git el .xcodeproj generado?

Valen las dos opciones. Yo lo guardo en git por comodidad, pero lo trato como salida generada; `project.yml` es la fuente de verdad y nadie edita el proyecto a mano.

### ¿Cómo añado entitlements con XcodeGen?

Dentro del target, define `entitlements.path` y lista las claves en `entitlements.properties`, por ejemplo `com.apple.developer.applesignin: [Default]`. XcodeGen escribe el archivo `.entitlements`.

### ¿Cómo puede xcodebuild crear perfiles de aprovisionamiento sin una cuenta de Apple en Xcode?

Pasa `-allowProvisioningUpdates` con una API key de App Store Connect: `-authenticationKeyPath`, `-authenticationKeyID` y `-authenticationKeyIssuerID`. Xcode crea entonces el perfil específico de la app que necesita.

### ¿XcodeGen es buena opción para agentes de programación con IA?

Sí. El agente edita un YAML corto en vez de un archivo de proyecto generado, los cambios son fáciles de revisar y un solo comando reconstruye el proyecto desde cero.

## Siguientes pasos

Para ejecutar y comprobar la build en un teléfono real desde la terminal, lee [probar una app de iPhone desde el Mac con una API de depuración y devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Para ver la app completa a la que pertenece este `project.yml`, mira [la arquitectura de AI Video Editor de Subclip](/blogs/build-video-editor-app-iphone-swiftui), y para subidas y TestFlight desde scripts, [automatizar App Store Connect con la API](/blogs/launch-ios-app-app-store-connect-api-agent). La app es el editor de vídeo con IA para iPhone de [Subclip](subclip:inline-xcodegen).
