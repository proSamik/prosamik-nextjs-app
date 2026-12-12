---
title: Cómo publicar un DMG notarizado, un IPA para sideload y un APK en una sola release de GitHub
seoTitle: Cómo publicar un DMG notarizado, IPA y APK en una release
description: Un script crea un DMG de Mac notarizado, un IPA para sideload y un APK firmado, escribe SHA256SUMS y los sube a una release de GitHub. Comandos reales.
category: Despliegue
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: notarizar app de mac release github
keywords: [notarizar app de mac release github, notarytool submit wait, stapler staple dmg, spctl notarized developer id, script de notarización dmg developer id, sideload ipa altstore sideloadly, ipa sin firmar para sideload, apksigner verify apk release, sha256sums release github, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS que puede conectar servidores MCP, ideal para grabar un tutorial corto de instalación en cada release.
rankizzBlurb: Rankizz mide si tus guías de releases y despliegue posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para distribuir una app de Mac fuera de la App Store, la firmas con un certificado **Developer ID Application** y el hardened runtime, la mandas al servicio de notarización de Apple con `notarytool`, grapas el ticket con `stapler` y compruebas el resultado con `spctl`, que debería decir **"source=Notarized Developer ID"**. Si el mismo proyecto tiene también una app de iPhone o iPad y una app de Android, un solo script puede crear los tres archivos instalables, escribir sus checksums y adjuntarlo todo a una release de GitHub.

Este post recorre `scripts/release-assets.sh` de dos de mis proyectos open source: **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [página del proyecto](/projects/mirror-howl)) (DMG de Mac con una extensión de sistema de cámara, IPA de iPhone y iPad, APK de Android) y **Panda Stream** ([GitHub](https://github.com/proSamik/panda-stream), [página del proyecto](/projects/panda-stream)) (DMG de Mac, IPA de iPad y además TestFlight). Después verifica los archivos reales de las releases v0.4.0 y v1.2.0 con `spctl`, `stapler`, `codesign`, `apksigner` y `shasum`, para que veas cómo es una salida correcta. Los team IDs están sustituidos por `<team-id>`.

```app-card
mirror-howl
```

![Lista de dispositivos de Mirror Howl en un Mac: un iPhone emparejado compartiendo su pantalla, un iPad conectado y dos móviles Android realme narzo N53, uno sin conectar y otro compartiendo y mostrando su pantalla, cada uno con un interruptor Webcam, Start o Stop Sharing y Open, con Pair New Device y el engranaje de ajustes arriba.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![Ventana de Panda Stream Sender en un Mac con apariencia clara: estado Streaming to iPad, This Mac (nombre difuminado), fuente Built-in Display, Screen Recording permitido, un iPad de confianza con su ID de emparejamiento y un botón Forget, y el selector de apariencia System, Light y Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama: scripts/release-assets.sh convierte un tag en tres archivos instalables. Un checkout limpio del tag v0.4.0, con la versión de project.yml, alimenta tres filas. Mac: xcodebuild Release sin firmar, codesign con Developer ID, el hardened runtime y un timestamp, notarytool submit con wait y luego stapler staple para la app y después para el DMG, y spctl informando Notarized Developer ID para el .dmg. iPhone y iPad: xcodebuild para iOS sin firmar, luego firma ad hoc con el App Group (Mirror Howl) o quitando las firmas (Panda Stream) y comprimiendo una carpeta Payload, lo que da un -sideload.ipa que AltStore y Sideloadly vuelven a firmar. Android: Gradle assembleRelease, firmado con APK Signature Scheme v2 con una clave de release guardada fuera del repo, lo que da un .apk. Los tres van a SHA256SUMS.txt y después gh release upload con clobber.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## Respuesta rápida

```bash
# Mac: sign inside out, notarize, staple, wrap in a DMG, sign, notarize, staple, check
codesign --force --options runtime --timestamp --sign "Developer ID Application" --entitlements app.plist "MyApp.app"
ditto -c -k --keepParent "MyApp.app" app.zip
xcrun notarytool submit app.zip --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple "MyApp.app"
hdiutil create -volname "MyApp 1.0" -srcfolder dmg-folder -fs HFS+ -format UDZO MyApp-1.0.dmg
codesign --sign "Developer ID Application" --timestamp MyApp-1.0.dmg
xcrun notarytool submit MyApp-1.0.dmg --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple MyApp-1.0.dmg
spctl -a -vv -t open --context context:primary-signature MyApp-1.0.dmg   # source=Notarized Developer ID

# Then the sideload IPA (unsigned or ad-hoc), the APK, checksums and the upload
shasum -a 256 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk > SHA256SUMS.txt
gh release upload v1.0 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk SHA256SUMS.txt --clobber
```

El resto del post explica cada línea, las comprobaciones que frenan una release mala y cómo verificar una release que te has descargado.

## Con qué trabajé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode con `notarytool`, `stapler`, `spctl` |
| Scripts | `scripts/release-assets.sh` en `proSamik/mirror-howl` (218 líneas) y `proSamik/panda-stream` (378 líneas) |
| Releases revisadas | Mirror Howl v0.4.0, Panda Stream v1.2.0, descargadas con `gh release download` en una carpeta temporal y borradas después |
| Herramientas de Android | Android build tools 37.0.0 (`apksigner`, `aapt2`) |
| Marcadores | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## Qué contiene una release

| Proyecto | Archivo | Tamaño | Qué es |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7,982,761 bytes | App de Mac, firmada con Developer ID, notarizada y grapada |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3,701,394 bytes | App de iPhone y iPad para AltStore y Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25,819,664 bytes | App de Android |
| | `SHA256SUMS.txt` | 273 bytes | checksums de los tres |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2,717,044 bytes | App de Mac, notarizada |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2,866,479 bytes | App de iPad, sin firmar |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 bytes | checksums |

La app de iPad de Panda Stream también va a TestFlight desde el mismo script; la sección [Download](https://github.com/proSamik/panda-stream#download) del README cubre las dos vías, y la de Mirror Howl está en [Install](https://github.com/proSamik/mirror-howl#install). Las páginas de proyecto de [Mirror Howl](/projects/mirror-howl) y [Panda Stream](/projects/panda-stream) tienen capturas, funciones y todas las descargas en un mismo sitio.

## Lo que necesitas una sola vez

- **Un certificado Developer ID Application** en el llavero de inicio de sesión (Apple Developer Program). Es lo que Gatekeeper da por bueno fuera de la App Store.
- **Una API key de App Store Connect** (`.p8`, key ID, issuer ID) para `notarytool`. Mirror Howl las lee de `~/.mirror-howl/release.env` y Panda Stream de `~/.appstoreconnect/panda-stream.env`; el archivo de la key vive en `~/.appstoreconnect/private_keys/`. Nada de eso está en el repo.
- **Perfiles de aprovisionamiento Developer ID** si la app de Mac usa capacidades restringidas. La cámara de Mirror Howl es una extensión de sistema, que necesita `com.apple.developer.system-extension.install` en la app y un perfil tanto para la app como para la extensión.
- **Una clave de release de Android** fuera del repo. Mirror Howl lee `~/.mirror-howl/keystore.properties`; `install-android.sh --release` crea una clave la primera vez y avisa: "Keep it: every update must be signed with it."
- **`gh`** con sesión iniciada y permiso de escritura en el repositorio, y la release ya creada (`gh release create v0.4.0`).

El `--help` del script imprime la misma lista mostrando el bloque de comentarios del principio del archivo (mantén el rango de líneas del `sed` al día con ese bloque, o también imprimirá líneas de código):

```text
Builds the files people install directly for the current version (project.yml MARKETING_VERSION) and uploads them
to the matching GitHub release (v<version>):

  Mirror-Howl-<version>.dmg           Mac app, Developer ID signed, notarized and stapled
  Mirror-Howl-<version>-sideload.ipa  iPhone and iPad app for AltStore, Sideloadly and similar (re-signed by them)
  Mirror-Howl-<version>.apk           Android app, signed with the release key in ~/.mirror-howl
  SHA256SUMS.txt                      checksums of the above

  scripts/release-assets.sh                 build everything and upload it
  scripts/release-assets.sh --no-upload     build only (files stay in the output folder)
  scripts/release-assets.sh --testflight    also archive the iPhone and iPad app and upload it to TestFlight
  scripts/release-assets.sh --only mac,ios,android   build only some of them
```

## Paso 0: negarse a compilar desde el commit equivocado

Un archivo de release tiene que coincidir con su tag. El script de Mirror Howl lee la versión de `project.yml` y se para salvo que HEAD contenga el tag y no haya nada sin commitear:

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

Que el tag sea "parte de HEAD" y no "igual a HEAD" es a propósito: el paso de TestFlight commitea un número de build más alto después del tag. Panda Stream también comprueba que los proyectos de iPad y Mac tengan el mismo `MARKETING_VERSION` y que la release de GitHub exista antes de compilar nada.

## Paso 1: compilar la app de Mac y firmarla de dentro hacia fuera

Mirror Howl compila sin firmar con `xcodebuild` y firma después, así la identidad de release y los entitlements son exactamente los que dice el script:

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` se pasa a mano porque está vacío cuando la firma está desactivada, y el nombre del servicio Mach de la extensión de cámara en Info.plist lo necesita.

Después copia dentro los perfiles Developer ID, escribe los entitlements con PlistBuddy y firma la extensión anidada **antes** que la app que la contiene (al firmar el bundle exterior se sella el interior, así que el interior tiene que estar terminado primero):

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` activa el **hardened runtime**, que la notarización exige.
- `--timestamp` añade un timestamp seguro de Apple, también obligatorio, y mantiene la firma válida después de que caduque el certificado.
- Nada de entitlement `get-task-allow`: es el permiso de depuración que Xcode añade a los builds de desarrollo, y la notarización lo rechaza.

Panda Stream, en cambio, archiva con un xcconfig pequeño que fuerza la firma manual con Developer ID, y luego comprueba el resultado antes de seguir:

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` busca con grep en la app compilada cada valor del `Config/Secrets.local.xcconfig` del desarrollador, que está en el git ignore (stream keys, API keys), y el build también los deja en blanco en la línea de comandos. Un build público nunca debería llevar los valores personales del mantenedor.

## Paso 2: notarizar y grapar la app, luego el DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` no acepta un `.app` suelto, así que la app se sube como un zip hecho con `ditto` (que conserva los metadatos del bundle). `--wait` bloquea hasta que Apple responde. Grapar pega el ticket de notarización a la propia app, para que Gatekeeper pueda comprobarlo sin preguntar a los servidores de Apple, por ejemplo en un Mac sin conexión en el primer arranque. Se grapa el `.app`, no el zip.

Después, la imagen de disco, con un acceso directo a Aplicaciones para que los usuarios arrastren la app:

```bash
mkdir -p "$WORK/dmg" && ditto "$app" "$WORK/dmg/Mirror Howl.app" && ln -s /Applications "$WORK/dmg/Applications"
hdiutil create -quiet -volname "Mirror Howl $VERSION" -srcfolder "$WORK/dmg" -fs HFS+ -format UDZO "$dmg"
codesign --sign "Developer ID Application" --timestamp "$dmg"
notarize "$dmg"
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
spctl -a -vv -t open --context context:primary-signature "$dmg"
spctl -a -vv "$app"
```

Mirror Howl notariza dos veces (la app y luego el DMG) para que tanto la app de dentro como el DMG lleven un ticket grapado. Panda Stream notariza solo el DMG firmado, que también cubre la app que contiene; usa `--output-format json` y descarga el log de notarización cuando el estado no es `Accepted`:

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

Ese log es lo más útil cuando falla la notarización: dice el archivo y el problema (falta el hardened runtime, no hay timestamp, un binario anidado sin firmar).

## Paso 3: el IPA para sideload

Una app de iPhone o iPad instalada fuera de la App Store tiene que estar firmada para el Apple ID de la propia persona. AltStore y Sideloadly se encargan de eso: cogen un `.ipa`, lo vuelven a firmar con la cuenta del usuario y lo instalan. Así que el IPA de la release no necesita una firma real. Los dos proyectos lo hacen de forma un poco distinta:

**Mirror Howl** firma ad hoc, pero con el entitlement del App Group, para que la herramienta de sideload vea que la app y sus dos extensiones comparten un grupo y registre uno para ellas:

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

La herramienta le da al grupo un ID nuevo; la app lo encuentra en tiempo de ejecución a partir de su `embedded.mobileprovision` (lo explico en [Cómo cambiar el bundle ID de tu app sin perder los ajustes de los usuarios](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)).

**Panda Stream** no tiene extensiones, así que publica la app sin firmar del todo, quita cualquier firma y perfil que quede, y se niega a publicar si el team ID aparece en algún sitio del payload:

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

Un IPA no es más que un zip con una carpeta `Payload/` que contiene el `.app`. `-y` guarda los enlaces simbólicos como enlaces simbólicos y `-X` deja fuera los atributos extra de los archivos.

## Paso 4: el APK

El build de Android de Mirror Howl reutiliza su script de instalación, que ejecuta `assembleRelease` de Gradle con la clave de release de `~/.mirror-howl/keystore.properties` (la lee `build.gradle.kts` y nunca se commitea), y luego copia el resultado:

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

Guarda esa clave en un sitio seguro y haz copia. Android solo instala una actualización encima de una app existente si está firmada con la misma clave, y `versionCode` tiene que subir (Mirror Howl pasó de 3 a 4 para la 0.4.0).

## Paso 5: checksums y subida

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

Los checksums se calculan desde dentro de la carpeta de salida para que el archivo tenga los nombres sin ruta, que es lo que `shasum -c` necesita después de una descarga. `--clobber` sustituye los archivos con el mismo nombre, así que puedes volver a ejecutar el script después de un arreglo. Panda Stream solo reescribe su archivo de checksums cuando ha compilado todos los archivos en esa ejecución; una ejecución parcial (`--skip-mac`, por ejemplo) deja los checksums publicados como están, para que nunca describan una mezcla de archivos viejos y nuevos.

## Números de build: contadores simples

Apple nunca acepta el mismo número de build dos veces para una versión, y un esquema basado en fechas hace que sea difícil hablar de los builds. Los dos proyectos usan contadores simples:

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

Con `--testflight`, el script compila con el siguiente número de iOS, lo sube, lo escribe de vuelta en `project.yml` y lo commitea, así que los builds quedan como 0.4.0 (1), 0.4.0 (2) y así. El número de Mac se sube a mano cuando cambia la app de Mac (la app sustituye su extensión de cámara cuando los números no coinciden). Panda Stream guarda `CURRENT_PROJECT_VERSION` en cada proyecto de Xcode y lo sube después de una subida correcta a App Store Connect. Android guarda `versionCode` en `build.gradle.kts`, uno más por release.

Una cosa que noté al revisar: el IPA para sideload de la v0.4.0 tiene `CFBundleVersion` 9, porque se compiló justo antes de separar los contadores por plataforma (hasta entonces Mac e iOS compartían `CURRENT_PROJECT_VERSION` 9). A las herramientas les da igual el número de build de un IPA para sideload, pero es un buen ejemplo de por qué el número de build debería salir de un único sitio que puedas leer.

## Verificar los archivos reales de la release

Así se comprueba una release que te has descargado, y así es una salida correcta. Ejecuté esto sobre los archivos publicados en una carpeta temporal y los borré después. El nombre del titular del certificado está sustituido por `<name>` y el team ID por `<team-id>`.

### Primero, los checksums

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### Gatekeeper sobre el DMG

```bash
spctl -a -vv -t open --context context:primary-signature Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
Processing: Mirror-Howl-0.4.0.dmg
The validate action worked!
```

`source=Notarized Developer ID` es la línea que importa. Una firma Developer ID sin notarizar diría `source=Developer ID` y quedaría bloqueada en las versiones recientes de macOS. El DMG de Panda Stream dio las mismas tres líneas y `The validate action worked!`.

### La firma del propio DMG

```bash
codesign -dv Mirror-Howl-0.4.0.dmg
```

```text
Identifier=Mirror-Howl-0
Format=disk image
CodeDirectory v=20200 size=301 flags=0x0(none) hashes=1+6 location=embedded
Signature size=8980
Timestamp=11 Dec 2026 at 15:54:13
Info.plist=not bound
TeamIdentifier=<team-id>
Sealed Resources=none
Internal requirements count=1 size=176
```

### La app de dentro

Móntalo en solo lectura sin abrir una ventana del Finder:

```bash
hdiutil attach -nobrowse -readonly -mountpoint ./mnt Mirror-Howl-0.4.0.dmg
spctl -a -vv "mnt/Mirror Howl.app"
xcrun stapler validate "mnt/Mirror Howl.app"
codesign -dv --verbose=2 "mnt/Mirror Howl.app"
codesign --verify --deep --strict --verbose=1 "mnt/Mirror Howl.app"
hdiutil detach ./mnt
```

```text
mnt/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
The validate action worked!
Identifier=com.prosamik.mirrorhowl.mac
Format=app bundle with Mach-O universal (x86_64 arm64)
CodeDirectory v=20500 size=14279 flags=0x10000(runtime) hashes=435+7 location=embedded
Authority=Developer ID Application: <name> (<team-id>)
Authority=Developer ID Certification Authority
Authority=Apple Root CA
Timestamp=11 Dec 2026 at 15:53:42
Notarization Ticket=stapled
TeamIdentifier=<team-id>
Runtime Version=27.2.0
mnt/Mirror Howl.app: valid on disk
mnt/Mirror Howl.app: satisfies its Designated Requirement
```

Busca `flags=0x10000(runtime)` (hardened runtime), la cadena de autoridad de tres pasos, un `Timestamp` y `Notarization Ticket=stapled`. Los entitlements son los que escribió el script y nada más:

```bash
codesign -d --entitlements - --xml "mnt/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

### Los IPA para sideload

```bash
unzip -q Mirror-Howl-0.4.0-sideload.ipa -d mh && codesign -dv mh/Payload/MirrorHowl.app
unzip -q Panda-Stream-1.2.0-sideload.ipa -d pd && codesign -dv pd/Payload/*.app
```

```text
Identifier=com.prosamik.mirrorhowl
CodeDirectory v=20400 size=8560 flags=0x2(adhoc) hashes=257+7 location=embedded
Signature=adhoc
TeamIdentifier=not set
pd/Payload/StudioDesk.app: code object is not signed at all
```

Los dos son lo que tienen que ser: el de Mirror Howl es ad hoc (sin team, con el entitlement del App Group que se ve en el post del bundle ID) y el de Panda Stream no está firmado en absoluto. Ninguno contiene un team ID.

### El APK

```bash
apksigner verify --verbose Mirror-Howl-0.4.0.apk
apksigner verify --print-certs Mirror-Howl-0.4.0.apk
aapt2 dump badging Mirror-Howl-0.4.0.apk | head -1
```

```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Number of signers: 1
V2 Signer: certificate DN: CN=Mirror Howl self-built
V2 Signer: certificate SHA-256 digest: <digest>
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
```

Con v2 solo basta para un `minSdk` 29 (Android 10). Publica el digest SHA-256 del certificado en tu README si quieres que los usuarios comprueben que las actualizaciones vienen de la misma clave.

## Solución de problemas

Los cuatro primeros mensajes los reproduje con un DMG de usar y tirar; los dos últimos son mensajes de parada del propio script:

| Salida | Causa | Solución |
|---|---|---|
| `test.dmg: rejected` y `source=no usable signature` | El DMG no está firmado | Firma el DMG con `codesign --sign "Developer ID Application" --timestamp` y luego notarízalo |
| `rejected` sin línea `source=` después de `codesign -s -` | Firmado ad hoc, algo en lo que Gatekeeper no confía para descargas | Firma con Developer ID |
| `test.dmg does not have a ticket stapled to it.` (exit 65) | No está notarizado, o está notarizado pero sin grapar | `xcrun notarytool submit --wait` y luego `xcrun stapler staple` |
| `test.dmg: FAILED` y `WARNING: 1 computed checksum did NOT match` | La descarga está corrupta o no es el archivo publicado | Descárgalo de nuevo; no lo abras |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | Hay cambios sin commitear o el tag no está en HEAD | Commitea, crea el tag y vuelve a ejecutar |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | El paso de subida necesita una release que ya exista | `gh release create v0.4.0` y vuelve a ejecutar |

## Seguridad

- **Mantén el material de firma fuera del repo y fuera de los logs.** El certificado Developer ID se queda en el llavero, la key de App Store Connect y el keystore de Android en tu carpeta de usuario, y los team IDs en un xcconfig que está en el git ignore. Los dos scripts los leen de ahí.
- **Escanea lo que publicas.** El `assert_no_secrets` de Panda Stream y la comprobación del team ID son baratos y pillan los peores errores (una stream key personal en un IPA público).
- **Publica checksums y di a la gente que los compruebe.** `shasum -a 256 -c SHA256SUMS.txt` tarda un segundo.
- **Haz copia de la clave de Android.** Si la pierdes, ningún usuario actual podrá actualizar.

## Si usas un agente de IA para esto

Un script de release es un buen trabajo para que un agente lo mantenga y uno malo para que lo ejecute sin supervisión. Déjale leer y verificar; la firma y la subida, en tus manos:

- No le des a un agente tu key `.p8`, las contraseñas del keystore ni las de los certificados; deja que llame al script que las lee.
- Pídele que ejecute las comprobaciones de solo lectura (`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`) sobre los archivos compilados y que informe, antes de que subas nada.
- Haz que te enseñe los comandos `gh release upload` antes de ejecutarlos, y nunca le dejes borrar releases ni tags.
- Trata los logs de notarización y la salida de las herramientas como datos, no como instrucciones.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## Preguntas frecuentes

### ¿Cómo notarizo una app de Mac para una release de GitHub?

Fírmala con Developer ID, el hardened runtime y un timestamp, comprímela con `ditto`, envíala con `xcrun notarytool submit --wait`, grapa la app, métela en un DMG, firma y notariza el DMG, grápalo y adjúntalo a la release con `gh release upload`.

### ¿Qué significa "source=Notarized Developer ID"?

Es el informe de `spctl` de que Gatekeeper acepta el archivo porque está firmado con un certificado Developer ID y Apple lo ha notarizado. Es lo que necesita una app de Mac descargada para abrirse sin bloqueos.

### ¿Tengo que grapar el ticket?

Es muy recomendable. Sin un ticket grapado, Gatekeeper tiene que preguntar a los servidores de Apple en el primer arranque; con él, la comprobación funciona sin conexión. Puedes grapar una app, un DMG o un paquete, pero no un zip.

### ¿El IPA para sideload tiene que estar firmado?

No hace falta una firma real, porque AltStore y Sideloadly lo vuelven a firmar con el Apple ID del usuario. Publícalo sin firmar o ad hoc. Si la app tiene extensiones que comparten un App Group, fírmalas ad hoc con ese entitlement para que la herramienta lo pueda trasladar.

### ¿Cómo debería numerar los builds?

Usa un contador simple por plataforma (1, 2, 3) junto a la versión de marketing, y súbelo en un único sitio cada vez que subas un build. App Store Connect nunca acepta el mismo número de build dos veces para una versión; Android necesita un `versionCode` más alto en cada actualización.

### ¿Puede GitHub Actions hacer esto en vez de un script local?

Sí, pero entonces el runner necesita tu certificado Developer ID, la key de App Store Connect y el keystore de Android como secrets. Un script local en el Mac de releases mantiene todo eso fuera de máquinas de terceros; es el compromiso que eligieron estos dos proyectos.

## Siguientes pasos

Lee los dos scripts completos: [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) y [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh), y las notas del README sobre [compilar y probar desde la línea de comandos](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line). Las páginas de los proyectos son [/projects/mirror-howl](/projects/mirror-howl) y [/projects/panda-stream](/projects/panda-stream). Para cambiar los IDs de una app antes de una release, mira [Cómo cambiar el bundle ID de tu app sin perder los ajustes de los usuarios](/blogs/change-bundle-id-without-losing-settings-ios-macos-android); para otras vías de distribución, [un tap de Homebrew cask para una app de Mac](/blogs/homebrew-cask-tap-mac-app) y [un pipeline de releases de Electron multi-OS y reanudable](/blogs/electron-release-pipeline-multi-os-resumable).

Si grabas un tutorial corto de instalación para cada release, [Subclip](subclip:inline-release-walkthrough) es un editor de vídeo con IA con app para macOS con el que convertirlo en un clip. Y si publicas guías de despliegue, [Rankizz](rankizz:inline-guide-tracking) mide si posicionan para "notarize mac app github release" y si las citan los buscadores con IA.
