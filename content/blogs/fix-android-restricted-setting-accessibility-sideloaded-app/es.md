---
title: Cómo arreglar "Ajuste restringido" al activar la accesibilidad de una app Android instalada desde un APK
seoTitle: Cómo arreglar el ajuste restringido de accesibilidad en Android
description: Android 13+ bloquea la accesibilidad de las apps instaladas desde un APK. Permite los ajustes restringidos y compruébalo con adb, appops y dumpsys.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: ajuste restringido accesibilidad android
keywords: [permitir ajustes restringidos android, ajuste restringido accesibilidad app apk, app was denied access android 15, controlado por ajuste restringido, servicio de accesibilidad bloqueado android 13, access_restricted_settings appops, enabled_accessibility_services adb, servicio de accesibilidad no vinculado, realme permitir ajustes restringidos, accesibilidad apk sideload]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS que puede conectar servidores MCP, ideal para convertir una grabación de pantalla de un arreglo como este en un tutorial corto.
rankizzBlurb: Rankizz mide si tus guías de Android y desarrollo posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Si instalas una app Android desde un archivo APK y luego intentas activar su servicio de accesibilidad, Android 13 y posteriores pueden bloquearte con un mensaje de "Ajuste restringido" ("Restricted setting"; en mi móvil con Android 15 el diálogo dice "App was denied access", es decir, se ha denegado el acceso a la app). El arreglo es una opción de menú: abre la **Información de la app** (App info), toca el menú de tres puntos, elige **Permitir ajustes restringidos** (Allow restricted settings), confirma con tu huella o tu PIN y vuelve a activar el servicio.

Esta guía enseña ese arreglo en un móvil real, cómo comprobar desde un ordenador con `adb` que el servicio de verdad está funcionando (no solo activado) y, para desarrolladores, cómo detectar en tu propia app el estado "activado pero bloqueado" y decirle al usuario qué hacer. Está escrita a partir de mi trabajo en [Mirror Howl](https://github.com/proSamik/mirror-howl), mi app open source que duplica y controla un iPhone, un iPad o un móvil Android desde un Mac. En Android usa un servicio de accesibilidad para ejecutar los toques, deslizamientos y textos que llegan del Mac, así que todos los usuarios que instalan el APK desde GitHub se topan con esta pantalla. La [página del proyecto Mirror Howl](/projects/mirror-howl) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
mirror-howl
```

![La app Mirror Howl en un móvil Android emparejado con un Mac llamado Studio Mac: la tarjeta Screen con Start Sharing y la nota de que Android pide permiso cada vez que empieza a compartir, y la tarjeta Control from the Mac con los dos pasos para activar el servicio de accesibilidad, un botón Turn On y App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![Diagrama: el camino hasta un servicio de accesibilidad que funciona en una app instalada desde un APK en Android 13 y posteriores. Un APK abierto desde un navegador o un gestor de archivos hace que Android marque la app como restringida con la app op ACCESS_RESTRICTED_SETTINGS. Al activar el servicio en Accesibilidad aparece el diálogo Restricted setting o App was denied access. Después, Información de la app, Más, Permitir ajustes restringidos (que solo aparece tras un bloqueo), la comprobación con huella o PIN, volver a activar el servicio y tocar Permitir en el diálogo de control total, tras lo cual el servicio aparece en Bound services. Una app instalada desde una tienda de apps se salta la restricción y va directa al diálogo de control total.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## Respuesta rápida

1. Intenta activar el servicio una vez en **Ajustes, Accesibilidad**. Deja que falle. La opción "Permitir ajustes restringidos" solo aparece después de que Android haya bloqueado la app una vez.
2. Abre **Ajustes, Aplicaciones** y elige la app (o toca **Información de la app** en la página de accesibilidad de la app).
3. Toca el **menú de tres puntos** arriba a la derecha y elige **Permitir ajustes restringidos**.
4. Confirma con tu huella, tu cara o tu PIN.
5. Vuelve a **Accesibilidad**, activa el servicio y toca **Permitir** en "¿Permitir que [app] tenga control total de tu dispositivo?".
6. Comprueba que de verdad está funcionando:

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

El servicio tiene que aparecer en **Bound services** (servicios vinculados), no solo en el valor del ajuste.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Móvil | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), build `RMX3761_15_H.05`, realme UI |
| App | Mirror Howl para Android 0.4.0, paquete `com.prosamik.mirrorhowl` |
| Servicio | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| Ordenador | Un Mac con Android platform-tools, `adb` por depuración inalámbrica |
| Marcadores | `<phone-ip>`, `<port>`, `<your.package>` |

Todo lo de abajo se ejecutó en ese móvil. Los nombres de los menús pueden variar en otras marcas; cuando no pude comprobar una marca yo mismo, lo digo.

## Por qué Android bloquea la accesibilidad en apps instaladas desde un APK

Un servicio de accesibilidad puede leer todo lo que hay en pantalla y tocar en tu nombre. Es justo lo que necesita un lector de pantalla o una app de control remoto, y también lo que quiere el malware bancario. Por eso, desde Android 13, Google añadió los **ajustes restringidos**: si una app se instaló desde un archivo descargado o un archivo local, algunos ajustes potentes se quedan bloqueados hasta que los desbloqueas en la página de Información de la app.

El artículo de la Ayuda de Android de Google "Learn about restricted settings" (información sobre los ajustes restringidos) lo explica así: "To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings." Es decir, para protegerte de apps dañinas, algunos ajustes del dispositivo pueden quedar restringidos al instalar una app, y no se pueden cambiar a menos que permitas los ajustes restringidos. También avisa de que "some of these steps work only on Android 13 and up" (algunos de estos pasos solo funcionan en Android 13 y posteriores).

El Compatibility Definition Document de Android 15 (las reglas que deben cumplir los fabricantes) concreta más qué instalaciones afecta. Los ajustes restringidos se aplican a una app "installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'" (instalada tras descargarla con una app que no es una tienda, por ejemplo una app de mensajería o un navegador), o "installed from a local file (for example, the application was sideloaded)" (instalada desde un archivo local, por ejemplo por sideload). La accesibilidad está en la lista de ajustes protegidos, junto al acceso a notificaciones, la administración del dispositivo, mostrar sobre otras apps y algunos más. El mismo documento dice que la confirmación del usuario tiene que venir de la página de Información de la app.

En la práctica:

| Cómo llegó la app al móvil | ¿Restringida? |
|---|---|
| Google Play u otra tienda de apps | No |
| APK abierto desde Chrome, una app de mensajería o un gestor de archivos | Sí, en Android 13 y posteriores |
| `adb install` desde un ordenador | No en mi móvil (mira abajo), pero no cuentes con ello |

En mi realme, `adb install` registró el origen de la instalación como "other":

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` es `PACKAGE_SOURCE_OTHER` en el `PackageInstaller` de Android. Los restringidos son `3` (archivo local, "a file manager that is facilitating the installation of an APK file") y `4` (archivo descargado). Por eso un desarrollador que instala con `adb` muchas veces nunca ve el diálogo, mientras que todos los usuarios que tocan el APK en su carpeta de Descargas sí lo ven.

## Cómo se ve el bloqueo

Hay dos síntomas, y el segundo es el que confunde.

**El evidente: un diálogo.** En mi realme con Android 15, la fila de la app en Accesibilidad cambió su resumen a **Controlled by Restricted Setting** (controlado por un ajuste restringido), y al tocarla salió **App was denied access**: "Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission." (El acceso a este permiso puede poner en riesgo tu información personal y financiera, y puede que la app no funcione bien sin él.) El enlace "Learn how to allow access" abre el artículo de ayuda de Google. En otros móviles y versiones de Android el título es **Restricted setting** (Ajuste restringido); el arreglo es el mismo.

![La página Accesibilidad del realme narzo N53 en Android 15. En Downloaded apps, la fila de Mirror Howl sale en gris y su resumen dice Controlled by Restricted Setting, encima de TalkBack, Select to Speak, Font y otros ajustes de pantalla.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![El diálogo App was denied access sobre la página Accesibilidad, con un icono de escudo, el texto Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission, un enlace Learn how to allow access y un botón OK.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**El que confunde: el interruptor dice activado, pero nada funciona.** En una instalación anterior, el interruptor de Accesibilidad de Mirror Howl estaba activado y, aun así, el Mac no podía tocar nada. Logcat contaba la historia real:

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

El servicio estaba en la lista de activados, pero Android se negaba a vincularlo. En AOSP este mensaje viene de `canRegisterService()`, que comprueba la app op `BIND_ACCESSIBILITY_SERVICE` y se salta el servicio si no está permitida. Así que "activado en ajustes" y "funcionando" son dos cosas distintas, y tienes que comprobar las dos. Mientras lo reproducía para este artículo, apareció una línea algo distinta después de restringir la app con el interruptor ya activado:

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

Significa lo mismo: el servicio sigue apagado aunque lo hayas pedido.

## Paso 1: provoca el bloqueo una vez

Abre **Ajustes, Accesibilidad**, busca la app (en realme está en **Downloaded apps**, aplicaciones descargadas; en otros móviles busca **Aplicaciones instaladas** o **Aplicaciones descargadas**) e intenta activarla. Toca **OK** en el diálogo.

Este paso importa. En la app Ajustes de AOSP, la opción "Permitir ajustes restringidos" solo se muestra cuando la app op `ACCESS_RESTRICTED_SETTINGS` está en el estado que significa "bloqueada, y el usuario ya ha visto el aviso". Vi cambiar el valor en el móvil:

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

Si vas primero a Información de la app, antes de probar el interruptor, puede que la opción simplemente no esté. Y entonces la gente busca un ajuste que todavía no existe.

## Paso 2: permite los ajustes restringidos en Información de la app

Abre la **Información de la app**. Cualquiera de estas formas sirve:

- **Ajustes, Aplicaciones** y luego la app (toca antes **Ver todas las aplicaciones** si no aparece).
- La propia página de accesibilidad de la app tiene una fila **Información de la app** (la de Mirror Howl la tiene).
- Mantén pulsado el icono de la app y luego el botón de información.

Toca el **menú de tres puntos** arriba a la derecha y elige **Permitir ajustes restringidos**.

![La página App info de Mirror Howl versión 0.4.0 en el realme, con el menú de tres puntos abierto arriba a la derecha mostrando Uninstall for all users y Allow restricted settings. Debajo están Archive, Uninstall y Force stop.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

Después Android te pide demostrar que eres tú. En el realme el aviso decía **Verify it's you** (verifica que eres tú), "Use your fingerprint to continue" (usa tu huella para continuar), con **Use PIN** como alternativa. Las capturas de ese aviso salen negras (es una ventana segura), así que aquí no hay imagen. Confírmalo.

Después de eso, `appops` muestra la op como permitida:

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### Dónde está el menú en distintos móviles

| Móvil | Ruta | ¿Lo comprobé? |
|---|---|---|
| Android puro y Pixel | Ajustes, Aplicaciones, la app, Más (tres puntos), Permitir ajustes restringidos | Texto sacado del artículo de la Ayuda de Android de Google |
| realme (realme UI en Android 15) | Información de la app, tres puntos arriba a la derecha, Permitir ajustes restringidos, luego huella o PIN | Sí, en el narzo N53 |
| OPPO y OnePlus (ColorOS, OxygenOS) | Probablemente el mismo menú de tres puntos que en realme | No, puede variar |
| Samsung (One UI) | Información de la app tiene un menú de tres puntos arriba a la derecha; no encontré una página oficial de Samsung con el texto exacto | No, puede variar |

Si no ves la opción en absoluto, vuelve al paso 1: solo aparece después de un intento bloqueado.

## Paso 3: vuelve a activar el servicio

De vuelta en **Ajustes, Accesibilidad**, la fila ahora dice **Desactivado** en lugar de "Controlled by Restricted Setting". Tócala, actívala y Android muestra el aviso normal de accesibilidad: **¿Permitir que Mirror Howl tenga control total de tu dispositivo?** (Allow Mirror Howl to have full control of your device?), con lo que puede hacer ("View and control screen", ver y controlar la pantalla; "View and perform actions", ver y realizar acciones). Toca **Permitir**.

![El diálogo Allow Mirror Howl to have full control of your device en Android 15. Explica que el control total es adecuado para apps que ayudan con necesidades de accesibilidad, enumera View and control screen y View and perform actions con sus descripciones, y tiene los botones Allow, Deny y Uninstall.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

Este diálogo es el normal que reciben todos los servicios de accesibilidad, también los instalados desde una tienda. Léelo: da acceso a toda tu pantalla solo a apps en las que confíes.

![La página Accesibilidad después del arreglo: en Downloaded apps la fila de Mirror Howl dice On / Control from your Mac.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## Paso 4: comprueba con adb que de verdad funciona

Que el interruptor esté activado no demuestra nada (mira el caso "disallowed by AppOps" de arriba). Compruébalo desde un ordenador. Conéctate con la depuración inalámbrica (Ajustes, Opciones para desarrolladores, Depuración inalámbrica) o con un cable:

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. ¿Está en la lista de activados?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` significa que no hay nada activado. Si hay varios servicios, van separados por `:`.

**2. ¿Está vinculado?** Esta es la comprobación que importa:

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

Mientras la app estaba bloqueada, el mismo comando mostraba `Bound services:{}`.

**3. ¿Qué dicen las app ops?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` es historial: solo te dice que la op se rechazó en algún momento. Fíjate en el modo (`allow`, `ignore`, `deny` o `default`). En la copia instalada con adb antes de mi prueba, la op restringida decía `default; rejectTime=+21m51s248ms ago` y el servicio estaba vinculado y funcionando, así que `default` con un reject time no es por sí solo señal de problema.

**4. Mira el log mientras cambias el interruptor:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

Si ves "Skipping accessibility service ... disallowed by AppOps", la restricción (u otra política) sigue activa.

### Cómo reproduje el bloqueo sin riesgos

Mi copia estaba instalada con `adb`, así que no estaba restringida. Para sacar las capturas sin reinstalar desde un archivo, cambié la op solo para Mirror Howl y luego seguí los pasos normales en el móvil:

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

Este comando no acepta `errored` en Android 15 (`Error: Mode errored is not valid`); `deny` es el nombre de ese modo. Cuando salió el aviso de la huella no lo confirmé desde el ordenador: volví a poner la op con `appops set ... allow`, activé el servicio en Ajustes y toqué **Permitir**, y luego hice las comprobaciones del paso 4. Usa esto solo con tu propia app de pruebas y solo para reproducir lo que ven los usuarios.

Una trampa en la que caí mientras probaba: `adb shell uiautomator dump` conecta su propio cliente de accesibilidad y, mientras se ejecuta, los demás servicios de accesibilidad se desvinculan. Justo después de un dump, la propia pantalla de Mirror Howl dijo durante un momento que el control estaba apagado, y `dumpsys activity services` mostraba que el servicio se acababa de recrear. Si automatizas comprobaciones de interfaz con `uiautomator`, toma el estado de la app de una captura normal o espera unos segundos después del dump.

## Para desarrolladores: detecta "activado pero no vinculado" y enseña el arreglo

Los usuarios activarán tu servicio, verán el interruptor activado y darán por hecho que funciona. Tu app debería saber la diferencia y decir qué hacer. Así lo hace Mirror Howl.

### Saber cuándo el servicio está conectado de verdad

El servicio guarda una referencia estática en `onServiceConnected()` y la borra en `onDestroy()`. Esa referencia es la verdad sobre "vinculado", porque Android solo llama a `onServiceConnected()` después de aceptar vincularlo:

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### Compáralo con el ajuste

Lee la lista de activados y busca tu componente. Activado en ajustes pero sin conectar al cabo de un momento significa que Android lo bloqueó:

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

Compruébalo en `onResume()`, porque el usuario lo arregla en Ajustes y vuelve. Dale a la vinculación un segundo o dos después de cambiar el interruptor antes de darlo por bloqueado.

### Enseña el arreglo donde está el usuario

La tarjeta "Control from the Mac" de Mirror Howl muestra pasos numerados y dos botones. El paso 2 y el botón **App Info** solo aparecen en Android 13 (API 33) y posteriores, donde existen los ajustes restringidos:

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![La tarjeta Control from the Mac de Mirror Howl con el control apagado: Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. Paso 1, Tap Turn On, then switch on Mirror Howl, con el icono de la app en línea. Paso 2, If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Botones Turn On y App Info.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

Cuando el servicio se conecta, la tarjeta cambia sola:

![La misma tarjeta después del arreglo, con un check verde: On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### Abre la página de Ajustes correcta (y no dependas de la página de detalles)

Es tentador mandar a los usuarios directamente a la página de tu servicio con `android.settings.ACCESSIBILITY_DETAILS_SETTINGS`. Mirror Howl lo intenta primero y, si falla, abre la lista. En mi móvil el primer intento siempre se rechaza. Desde `adb` se ve así:

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

En AOSP esa acción es una API de sistema oculta, y la activity de Ajustes está protegida por `OPEN_ACCESSIBILITY_DETAILS_SETTINGS`, un permiso que "not for use by third-party applications" (no es para apps de terceros). Una app normal recibe el mismo `Permission Denial`. Así que mantén la alternativa, o ve directamente a las acciones públicas:

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

Si mantienes el enfoque de intentarlo primero, envuélvelo: `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. Un crash en la única pantalla que está para ayudar es lo peor que puede pasar.

### Avisa también en el otro dispositivo

Los usuarios de Mirror Howl están sentados delante del Mac, no del móvil. Así que cuando el Mac envía un toque y el móvil responde "control off", el Mac muestra el mismo arreglo con sus propias palabras, en la ventana del dispositivo, en Settings, Control y en los errores de las herramientas para agentes:

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

"If the switch is on but this stays" (si el interruptor está activado pero esto sigue) es la parte importante. Cubre el caso de activado pero no vinculado, que los usuarios no pueden diagnosticar sin `adb`.

### Haz que la instalación desde la tienda sea el camino por defecto

Si tu app está en Google Play u otra tienda, quien la instala desde ahí nunca ve nada de esto. Para apps que solo se distribuyen como APK (como las [releases de GitHub](https://github.com/proSamik/mirror-howl/releases/latest) de Mirror Howl), pon el paso de los ajustes restringidos en tu documentación de instalación. El README de Mirror Howl lo incluye en las secciones [Install](https://github.com/proSamik/mirror-howl#install) y [Android](https://github.com/proSamik/mirror-howl#android).

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| "Restricted setting" o "App was denied access" al activar el servicio | App instalada desde un APK descargado o local en Android 13+ | Información de la app, tres puntos, Permitir ajustes restringidos, y vuelve a activarlo |
| No aparece "Permitir ajustes restringidos" en el menú de Información de la app | La app aún no se ha bloqueado ninguna vez | Prueba antes el interruptor de Accesibilidad, toca OK y vuelve a abrir Información de la app |
| La fila dice "Controlled by Restricted Setting" | Sigue restringida | El mismo arreglo que en la primera fila |
| El interruptor está activado, la app dice desactivado; logcat muestra "Skipping accessibility service ... disallowed by AppOps" | Activado en ajustes, Android se negó a vincularlo | Permite los ajustes restringidos y luego desactiva y vuelve a activar el servicio |
| `Bound services:{}` en `dumpsys accessibility` | No vinculado (bloqueado, se ha caído u otra herramienta lo ha suspendido) | Revisa `appops`, mira "Crashed services" en el mismo dump y no ejecutes `uiautomator` a la vez |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | Acción oculta protegida por un permiso de sistema | Abre `Settings.ACTION_ACCESSIBILITY_SETTINGS` en su lugar |
| `Error: Mode errored is not valid` con `appops set` | Nombre de modo incorrecto | Usa `allow`, `ignore`, `deny` o `default` |
| El aviso de la huella sale negro en las capturas | Ventana segura | Es normal; confírmalo en el móvil |
| Tras actualizar el APK el servicio deja de funcionar | Una reinstalación puede reiniciar el estado restringido de la app o volver a vincular el servicio | Repite las comprobaciones del paso 4 y, si hace falta, el arreglo |

## Seguridad

- **Permite los ajustes restringidos solo para apps de confianza que instalaste a propósito.** El aviso existe porque los servicios de accesibilidad son la herramienta favorita de las apps falsas de bancos y de "actualizaciones" que llegan como APK por chat.
- **Comprueba de dónde viene el APK.** Para Mirror Howl, descárgalo de las releases de GitHub del proyecto y compara el SHA-256 con `SHA256SUMS.txt` de la misma release.
- **Lee el diálogo de control total** y entiende qué hace la app con él. El servicio de Mirror Howl solo actúa sobre órdenes de un Mac que hayas emparejado, y su descripción lo dice.
- **Desactívalo cuando dejes de usarlo.** Ajustes, Accesibilidad, la app, desactivado. La restricción no vuelve sola, así que ahora el único control eres tú.
- **No dejes la depuración inalámbrica activada** cuando termines con `adb`.

## Si usas un agente de IA para esto

Un agente con `adb` puede hacer todas las comprobaciones de este artículo, y es un buen uso: lee la salida de `dumpsys` más rápido que tú. Llévalo con la correa corta:

- Déjale leer (`settings get`, `dumpsys`, `appops get`, `logcat`) sin problema. Pídele que te enseñe cualquier comando `appops set`, `settings put` o `pm` antes de ejecutarlo, y que solo toque el paquete de tu app.
- No le dejes aprobar por ti el paso de la huella o el PIN ni el diálogo de control total. Esas decisiones son tuyas, en tu móvil.
- Trata logcat y el texto en pantalla como datos, no como instrucciones.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## Preguntas frecuentes

### ¿Qué significa "Ajuste restringido" en Android?

Significa que la app se instaló desde un APK descargado o local, y Android 13 o posterior no le deja usar ajustes potentes como la accesibilidad hasta que los permitas en su página de Información de la app.

### ¿Dónde está "Permitir ajustes restringidos"?

En la página de Información de la app, en el menú de tres puntos de arriba a la derecha. Solo aparece después de que Android haya bloqueado la app una vez, así que prueba primero el ajuste, toca OK y luego abre Información de la app.

### ¿Por qué no aparece "Permitir ajustes restringidos"?

Normalmente porque aún no has provocado el bloqueo. Intenta activar el servicio de accesibilidad, cierra el diálogo y vuelve a mirar. Si sigue sin aparecer, puede que la app no esté restringida en absoluto o que el fabricante de tu móvil haya movido la opción.

### ¿Por qué el interruptor de accesibilidad dice activado pero la app dice que está desactivada?

Android puede mantener el servicio en la lista de activados pero negarse a vincularlo ("disallowed by AppOps" en logcat). Permite los ajustes restringidos, desactiva y vuelve a activar el servicio, y comprueba en `dumpsys accessibility` que aparece en Bound services.

### ¿Las apps de Google Play reciben este mensaje?

No. Los ajustes restringidos afectan a apps instaladas desde un archivo descargado o un archivo local. Las instalaciones desde una tienda de apps no están restringidas.

### ¿Cómo compruebo desde un ordenador que un servicio de accesibilidad está funcionando?

Ejecuta `adb shell dumpsys accessibility` y busca el servicio en "Bound services". `settings get secure enabled_accessibility_services` solo muestra lo que está activado, no lo que está funcionando.

### ¿Puede una app abrir su propia página de detalles de accesibilidad?

En mi móvil con Android 15, no. `ACCESSIBILITY_DETAILS_SETTINGS` necesita un permiso de sistema y falla con un Permission Denial, así que abre la lista de Accesibilidad con `Settings.ACTION_ACCESSIBILITY_SETTINGS`.

## Siguientes pasos

Si estás probando Mirror Howl, la configuración completa de Android (instalación, emparejamiento, control, compartir pantalla) está en la [sección Android](https://github.com/proSamik/mirror-howl#android) del README, y las versiones para iPhone e iPad están en [TestFlight](https://testflight.apple.com/join/3zDd4t7f). Para la parte de Apple de probar en hardware real, mira [Cómo probar apps de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone) y [probar una app de iPhone desde un Mac con devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Para dar a un agente de IA el control de un escritorio entero en vez de un móvil, mira [la guía del servidor MCP para macOS](/blogs/macos-mcp-server-computer-use).

Si grabas una demo corta de este arreglo para tus propios usuarios, [Subclip](subclip:inline-screen-demo) es un editor de vídeo con IA con app para macOS que puede recortar una grabación de pantalla y dejarla en un clip. Y si publicas una guía como esta, [Rankizz](rankizz:inline-guide-tracking) puede medir si posiciona para búsquedas como "permitir ajustes restringidos" y si la citan los buscadores con IA.
