---
title: Comment corriger « Paramètre restreint » en activant l'accessibilité d'une appli Android installée par APK
seoTitle: Comment corriger le paramètre restreint d'accessibilité Android
description: Android 13+ bloque l'accessibilité des applis installées par APK. Autorise les paramètres restreints dans Infos sur l'appli, puis vérifie avec adb.
category: Outils pour développeurs
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: paramètre restreint accessibilité android
keywords: [autoriser les paramètres restreints android, paramètre restreint accessibilité apk, allow restricted settings android, app was denied access android 15, controlled by restricted setting, service d'accessibilité bloqué android 13, access_restricted_settings appops, enabled_accessibility_services adb, service d'accessibilité non lié, sideload apk accessibilité]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS qui peut se connecter à des serveurs MCP, idéal pour transformer l'enregistrement d'écran d'un correctif comme celui-ci en petit tuto.
rankizzBlurb: Rankizz suit si tes guides Android et pour développeurs se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Si tu installes une appli Android depuis un fichier APK puis que tu essaies d'activer son service d'accessibilité, Android 13 et versions ultérieures peuvent te bloquer avec un message « Restricted setting » (paramètre restreint ; sur mon téléphone sous Android 15, la boîte de dialogue dit « App was denied access », accès refusé à l'appli). La solution tient en un élément de menu : ouvre les **App info** (infos sur l'appli) de l'appli, touche le menu à trois points, choisis **Allow restricted settings** (« Autoriser les paramètres restreints »), confirme avec ton empreinte ou ton code PIN, puis réactive le service.

Ce guide montre cette solution sur un vrai téléphone, comment vérifier depuis un ordinateur avec `adb` que le service tourne vraiment (pas seulement qu'il est activé) et, pour les développeurs, comment détecter dans ta propre appli l'état « activé mais bloqué » et dire à l'utilisateur quoi faire. Il est tiré de mon travail sur [Mirror Howl](https://github.com/proSamik/mirror-howl), mon appli open source qui recopie et contrôle un iPhone, un iPad ou un téléphone Android depuis un Mac. Sur Android, elle utilise un service d'accessibilité pour exécuter les touchers, les balayages et la saisie envoyés depuis le Mac, donc chaque utilisateur qui installe l'APK depuis GitHub tombe sur cet écran. La [page du projet Mirror Howl](/projects/mirror-howl) regroupe captures d'écran, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![L'appli Mirror Howl sur un téléphone Android associé à un Mac nommé Studio Mac : la carte Screen avec Start Sharing et la note indiquant qu'Android demande l'autorisation à chaque début de partage, et la carte Control from the Mac avec les deux étapes pour activer le service d'accessibilité, un bouton Turn On et App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![Schéma : le chemin vers un service d'accessibilité fonctionnel pour une appli installée par APK sur Android 13 et versions ultérieures. Un APK ouvert depuis un navigateur ou un gestionnaire de fichiers fait marquer l'appli comme restreinte par Android via l'app op ACCESS_RESTRICTED_SETTINGS. Quand tu actives le service dans Accessibilité, tu obtiens la boîte de dialogue Restricted setting ou App was denied access. Ensuite App info, More, Allow restricted settings (qui n'apparaît qu'après un premier blocage), une vérification par empreinte ou code PIN, la réactivation du service et un toucher sur Allow dans la boîte de dialogue de contrôle total, après quoi le service apparaît sous Bound services. Une appli installée depuis un store d'applis évite la restriction et va directement à la boîte de dialogue de contrôle total.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## Réponse rapide

1. Essaie une fois d'activer le service dans **Paramètres, Accessibilité**. Laisse-le échouer. L'élément de menu « Allow restricted settings » n'apparaît qu'après qu'Android a bloqué l'appli une fois.
2. Ouvre **Paramètres, Applis**, choisis l'appli (ou touche **App info** sur la page d'accessibilité de l'appli).
3. Touche le **menu à trois points** en haut à droite et choisis **Allow restricted settings**.
4. Confirme avec ton empreinte, ton visage ou ton code PIN.
5. Reviens dans **Accessibilité**, active le service et touche **Allow** sur « Allow [app] to have full control of your device? » (autoriser l'appli à contrôler entièrement ton appareil).
6. Vérifie qu'il tourne vraiment :

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

Le service doit apparaître sous **Bound services**, pas seulement dans la valeur du paramètre.

## Sur quoi j'ai fait tourner ça

| Élément | Valeur |
|---|---|
| Téléphone | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), build `RMX3761_15_H.05`, realme UI |
| Appli | Mirror Howl pour Android 0.4.0, package `com.prosamik.mirrorhowl` |
| Service | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| Ordinateur | Un Mac avec les platform-tools Android, `adb` via le débogage sans fil |
| Placeholders | `<phone-ip>`, `<port>`, `<your.package>` |

Tout ce qui suit a été lancé sur ce téléphone, réglé en anglais, d'où les libellés anglais. Les noms de menus peuvent varier selon les marques ; quand je n'ai pas pu vérifier une marque moi-même, je le dis.

## Pourquoi Android bloque l'accessibilité des applis installées par APK

Un service d'accessibilité peut lire tout ce qui est à l'écran et toucher à ta place. C'est exactement ce dont un lecteur d'écran ou une appli de contrôle à distance a besoin, et aussi ce que veulent les malwares bancaires. Donc depuis Android 13, Google a ajouté les **paramètres restreints** : si une appli a été installée depuis un fichier téléchargé ou un fichier local, certains paramètres sensibles restent verrouillés jusqu'à ce que tu les débloques sur la page App info de l'appli.

L'article d'aide Android de Google « Learn about restricted settings » le formule ainsi : « To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings. » (pour te protéger des applis dangereuses, certains paramètres peuvent être restreints quand tu installes une appli, et ils ne peuvent pas être modifiés tant que tu n'autorises pas les paramètres restreints). Il précise aussi que « some of these steps work only on Android 13 and up » (certaines étapes ne fonctionnent que sur Android 13 et versions ultérieures).

Le Compatibility Definition Document d'Android 15 (les règles que les fabricants de téléphones doivent suivre) est plus précis sur les installations concernées. Les paramètres restreints s'appliquent à une appli « installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store' » (installée après avoir été téléchargée via une appli autre qu'un store, par exemple une messagerie ou un navigateur), ou « installed from a local file (for example, the application was sideloaded) » (installée depuis un fichier local, par exemple en sideload). L'accessibilité fait partie des paramètres protégés, à côté de l'accès aux notifications, de l'administration de l'appareil, de la superposition aux autres applis et de quelques autres. Le même document dit que la confirmation de l'utilisateur doit venir de la page App info de l'appli.

En pratique :

| Comment l'appli est arrivée sur le téléphone | Restreinte ? |
|---|---|
| Google Play ou un autre store d'applis | Non |
| APK ouvert depuis Chrome, une messagerie ou un gestionnaire de fichiers | Oui, sur Android 13 et versions ultérieures |
| `adb install` depuis un ordinateur | Pas sur mon téléphone (voir plus bas), mais ne compte pas dessus |

Sur mon realme, `adb install` a enregistré la source d'installation comme « other » :

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` correspond à `PACKAGE_SOURCE_OTHER` dans le `PackageInstaller` d'Android. Les valeurs restreintes sont `3` (fichier local, « a file manager that is facilitating the installation of an APK file ») et `4` (fichier téléchargé). C'est pour ça qu'un développeur qui installe avec `adb` ne voit souvent jamais la boîte de dialogue, alors que chaque utilisateur qui touche l'APK dans son dossier Téléchargements la voit.

## À quoi ressemble le blocage

Il y a deux symptômes, et le second est celui qui embrouille.

**Le plus évident : une boîte de dialogue.** Sur mon realme sous Android 15, la ligne de l'appli dans Accessibilité a changé de résumé pour **Controlled by Restricted Setting** (contrôlé par un paramètre restreint), et la toucher affichait **App was denied access** : « Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission. » (l'accès à cette autorisation peut mettre en danger tes infos personnelles et financières, et l'appli risque de ne pas bien fonctionner sans elle). Le lien « Learn how to allow access » ouvre l'article d'aide de Google. Sur d'autres téléphones et versions d'Android, le titre est **Restricted setting** ; la solution est la même.

![La page Accessibilité du realme narzo N53 sous Android 15. Sous Downloaded apps, la ligne Mirror Howl est grisée et son résumé indique Controlled by Restricted Setting, au-dessus de TalkBack, Select to Speak, Font et d'autres réglages d'affichage.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![La boîte de dialogue App was denied access au-dessus de la page Accessibilité, avec une icône de bouclier, le texte Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission, un lien Learn how to allow access et un bouton OK.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**Celui qui embrouille : l'interrupteur dit activé, mais rien ne marche.** Lors d'une installation précédente, l'interrupteur d'accessibilité de Mirror Howl était activé, et pourtant le Mac ne pouvait rien toucher. Logcat racontait la vraie histoire :

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

Le service était dans la liste des services activés, mais Android refusait de le lier (bind). Dans AOSP, ce message vient de `canRegisterService()`, qui vérifie l'app op `BIND_ACCESSIBILITY_SERVICE` et ignore le service s'il n'est pas autorisé. Donc « activé dans les paramètres » et « en cours d'exécution » sont deux choses différentes, et il faut vérifier les deux. En reproduisant le problème pour cet article, une ligne un peu différente est apparue après que j'ai restreint l'appli avec l'interrupteur déjà activé :

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

Même sens : le service reste éteint alors que tu l'as demandé.

## Étape 1 : déclencher le blocage une fois

Ouvre **Paramètres, Accessibilité**, trouve l'appli (sur realme, elle est sous **Downloaded apps** ; sur d'autres téléphones, cherche **Applications installées** ou **Applications téléchargées**) et essaie de l'activer. Touche **OK** dans la boîte de dialogue.

Cette étape compte. Dans l'appli Paramètres d'AOSP, l'élément de menu « Allow restricted settings » n'est affiché que lorsque l'app op `ACCESS_RESTRICTED_SETTINGS` est dans l'état qui signifie « bloqué, et l'utilisateur a vu l'avertissement ». J'ai vu la valeur changer sur le téléphone :

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

Si tu vas d'abord dans App info, avant d'essayer l'interrupteur, l'élément de menu peut tout simplement ne pas être là. Les gens cherchent alors un paramètre qui n'existe pas encore.

## Étape 2 : autoriser les paramètres restreints dans App info

Ouvre les **App info** de l'appli. N'importe laquelle de ces méthodes marche :

- **Paramètres, Applis**, puis l'appli (touche d'abord **See all apps**, « Voir toutes les applis », si elle n'est pas listée).
- La page d'accessibilité de l'appli a une ligne **App info** (celle de Mirror Howl en a une).
- Appui long sur l'icône de l'appli, puis le bouton d'infos.

Touche le **menu à trois points** en haut à droite et choisis **Allow restricted settings**.

![La page App info de Mirror Howl version 0.4.0 sur le realme, avec le menu à trois points ouvert en haut à droite affichant Uninstall for all users et Allow restricted settings. En dessous, Archive, Uninstall et Force stop.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

Android te demande ensuite de prouver que c'est bien toi. Sur le realme, l'invite disait **Verify it's you**, « Use your fingerprint to continue », avec **Use PIN** en solution de repli. Les captures d'écran de cette invite sortent noires (c'est une fenêtre sécurisée), donc il n'y en a pas d'image ici. Confirme-la.

Après ça, `appops` montre l'op comme autorisée :

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### Où se trouve le menu selon les téléphones

| Téléphone | Chemin | Vérifié par moi ? |
|---|---|---|
| Android stock et Pixel | Settings, Apps, l'appli, More (trois points), Allow restricted settings | Libellés tirés de l'article d'aide Android de Google |
| realme (realme UI sous Android 15) | App info, trois points en haut à droite, Allow restricted settings, puis empreinte ou code PIN | Oui, sur le narzo N53 |
| OPPO et OnePlus (ColorOS, OxygenOS) | Probablement le même menu à trois points que sur realme | Non, peut varier |
| Samsung (One UI) | App info a un menu à trois points en haut à droite ; je n'ai pas trouvé de page Samsung officielle avec le libellé exact | Non, peut varier |

Si tu ne vois pas du tout l'élément de menu, reviens à l'étape 1 : il n'apparaît qu'après une tentative bloquée.

## Étape 3 : réactiver le service

De retour dans **Paramètres, Accessibilité**, la ligne indique maintenant **Off** au lieu de « Controlled by Restricted Setting ». Touche-la, active-la, et Android affiche l'avertissement d'accessibilité habituel : **Allow Mirror Howl to have full control of your device?** avec ce qu'elle peut faire (« View and control screen », voir et contrôler l'écran, « View and perform actions », voir et effectuer des actions). Touche **Allow**.

![La boîte de dialogue Allow Mirror Howl to have full control of your device sous Android 15. Elle explique que le contrôle total convient aux applis qui aident pour des besoins d'accessibilité, liste View and control screen et View and perform actions avec leurs descriptions, et propose les boutons Allow, Deny et Uninstall.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

Cette boîte de dialogue est celle que reçoit tout service d'accessibilité, installations depuis un store comprises. Lis-la : n'autorise que des applis à qui tu confies tout ton écran.

![La page Accessibilité après la correction : sous Downloaded apps, la ligne Mirror Howl indique On / Control from your Mac.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## Étape 4 : vérifier avec adb qu'il tourne vraiment

Un interrupteur activé ne prouve rien (voir le cas « disallowed by AppOps » plus haut). Vérifie depuis un ordinateur. Connecte-toi via le débogage sans fil (Paramètres, Options pour les développeurs, Débogage sans fil) ou avec un câble :

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. Est-il dans la liste des services activés ?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` signifie qu'aucun service n'est activé. Plusieurs services sont séparés par `:`.

**2. Est-il lié ?** C'est la vérification qui compte :

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

Tant que l'appli était bloquée, la même commande affichait `Bound services:{}`.

**3. Que disent les app ops ?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` relève de l'historique : il dit seulement que l'op a été refusée à un moment donné. Regarde le mode (`allow`, `ignore`, `deny` ou `default`). Sur la copie installée par adb avant mon test, l'op restreinte indiquait `default; rejectTime=+21m51s248ms ago` et le service était lié et fonctionnait, donc `default` avec un reject time n'est pas en soi le signe d'un problème.

**4. Surveille le log pendant que tu actionnes l'interrupteur :**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

Si tu vois « Skipping accessibility service ... disallowed by AppOps », la restriction (ou une autre politique) est toujours en vigueur.

### Comment j'ai reproduit le blocage sans risque

Ma copie était installée avec `adb`, donc elle n'était pas restreinte. Pour obtenir les captures d'écran sans réinstaller depuis un fichier, j'ai réglé l'op pour Mirror Howl uniquement, puis j'ai suivi les étapes normales sur le téléphone :

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

`errored` n'est pas accepté par cette commande sur Android 15 (`Error: Mode errored is not valid`) ; `deny` est le nom de ce mode. Quand l'invite d'empreinte est apparue, je ne l'ai pas confirmée depuis l'ordinateur ; j'ai remis l'op avec `appops set ... allow`, activé le service dans Paramètres et touché **Allow**, puis lancé les vérifications de l'étape 4. N'utilise ça que sur ta propre appli de test, et seulement pour reproduire ce que voient les utilisateurs.

Un piège dans lequel je suis tombé en testant : `adb shell uiautomator dump` connecte son propre client d'accessibilité et, pendant qu'il tourne, les autres services d'accessibilité sont déliés. Juste après un dump, l'écran de Mirror Howl a brièvement indiqué que le contrôle était désactivé, et `dumpsys activity services` montrait que le service venait d'être recréé. Si tu scriptes des vérifications d'interface avec `uiautomator`, lis l'état de l'appli sur une simple capture d'écran ou attends quelques secondes après le dump.

## Pour les développeurs : détecter « activé mais non lié » et montrer la solution

Les utilisateurs vont activer ton service, voir l'interrupteur activé et supposer que ça marche. Ton appli doit faire la différence et dire quoi faire. Voici comment Mirror Howl s'y prend.

### Savoir quand le service est vraiment connecté

Le service pose une référence statique dans `onServiceConnected()` et l'efface dans `onDestroy()`. Cette référence dit la vérité sur l'état « lié », parce qu'Android n'appelle `onServiceConnected()` qu'après avoir accepté de le lier :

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

### La comparer au paramètre

Lis la liste des services activés et cherche ton composant. Activé dans les paramètres mais toujours pas connecté au bout d'un instant, ça veut dire qu'Android l'a bloqué :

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

Vérifie-le dans `onResume()`, puisque l'utilisateur corrige ça dans Paramètres puis revient. Laisse une seconde ou deux à la liaison après le changement d'interrupteur avant de déclarer le service bloqué.

### Montrer la solution là où se trouve l'utilisateur

La carte « Control from the Mac » de Mirror Howl affiche des étapes numérotées et deux boutons. L'étape 2 et le bouton **App Info** n'apparaissent que sur Android 13 (API 33) et versions ultérieures, là où les paramètres restreints existent :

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

![La carte Control from the Mac de Mirror Howl quand le contrôle est désactivé : Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. Étape 1, Tap Turn On, then switch on Mirror Howl, avec l'icône de l'appli dans le texte. Étape 2, If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Boutons Turn On et App Info.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

Quand le service se connecte, la carte change toute seule :

![La même carte après la correction, avec une coche verte : On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### Ouvrir la bonne page des Paramètres (et ne pas compter sur la page de détails)

C'est tentant d'envoyer les utilisateurs directement sur la page de ton service avec `android.settings.ACCESSIBILITY_DETAILS_SETTINGS`. Mirror Howl essaie ça d'abord et se rabat sur la liste. Sur mon téléphone, le premier essai est toujours refusé. Depuis `adb`, ça donne ceci :

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

Dans AOSP, cette action est une API système cachée, et l'activité des Paramètres est protégée par `OPEN_ACCESSIBILITY_DETAILS_SETTINGS`, une autorisation « not for use by third-party applications » (pas destinée aux applis tierces). Une appli normale reçoit le même `Permission Denial`. Donc garde la solution de repli, ou passe directement aux actions publiques :

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

Si tu gardes l'approche « essayer d'abord », enveloppe-la : `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. Un crash sur le seul écran censé aider, c'est le pire scénario.

### Prévenir aussi l'utilisateur sur l'autre appareil

Les utilisateurs de Mirror Howl sont devant le Mac, pas devant le téléphone. Donc quand le Mac envoie un toucher et que le téléphone répond « control off », le Mac affiche la même solution avec ses propres mots, dans la fenêtre de l'appareil, dans Settings, Control, et dans les erreurs des outils pour agents :

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

« If the switch is on but this stays » (si l'interrupteur est activé mais que ce message reste) est la partie importante. Elle couvre le cas activé mais non lié, que les utilisateurs ne peuvent pas diagnostiquer sans `adb`.

### Faire de l'installation depuis un store le chemin par défaut

Si ton appli est sur Google Play ou un autre store, les utilisateurs qui l'installent par là ne voient jamais rien de tout ça. Pour les applis distribuées uniquement en APK (comme les [releases GitHub](https://github.com/proSamik/mirror-howl/releases/latest) de Mirror Howl), mets l'étape des paramètres restreints dans ta doc d'installation. Le README de Mirror Howl l'a dans les sections [Install](https://github.com/proSamik/mirror-howl#install) et [Android](https://github.com/proSamik/mirror-howl#android).

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| « Restricted setting » ou « App was denied access » quand tu actives le service | Appli installée depuis un APK téléchargé ou local sur Android 13+ | App info, trois points, Allow restricted settings, puis réactive le service |
| Pas de « Allow restricted settings » dans le menu App info | L'appli n'a pas encore été bloquée une fois | Essaie d'abord l'interrupteur d'accessibilité, touche OK, puis rouvre App info |
| La ligne indique « Controlled by Restricted Setting » | Toujours restreinte | Même solution que la première ligne |
| L'interrupteur est activé, l'appli dit désactivé ; logcat montre « Skipping accessibility service ... disallowed by AppOps » | Activé dans les paramètres, Android a refusé de le lier | Autorise les paramètres restreints, puis désactive et réactive le service |
| `Bound services:{}` dans `dumpsys accessibility` | Non lié (bloqué, planté, ou un autre outil l'a suspendu) | Vérifie `appops`, regarde « Crashed services » dans le même dump, et ne lance pas `uiautomator` en même temps |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | Action cachée protégée par une autorisation système | Ouvre plutôt `Settings.ACTION_ACCESSIBILITY_SETTINGS` |
| `Error: Mode errored is not valid` avec `appops set` | Mauvais nom de mode | Utilise `allow`, `ignore`, `deny` ou `default` |
| L'invite d'empreinte apparaît noire sur les captures d'écran | Fenêtre sécurisée | Normal ; confirme-la sur le téléphone |
| Après une mise à jour de l'APK, le service ne marche plus | Une réinstallation peut réinitialiser l'état restreint de l'appli ou relier le service | Relance les vérifications de l'étape 4 ; refais la correction si besoin |

## Sécurité

- **N'autorise les paramètres restreints que pour des applis de confiance que tu as installées volontairement.** L'avertissement existe parce que les services d'accessibilité sont l'outil préféré des fausses applis bancaires et de « mise à jour » qui arrivent en APK dans les conversations.
- **Vérifie d'où vient l'APK.** Pour Mirror Howl, télécharge-le depuis les releases GitHub du projet et compare le SHA-256 avec `SHA256SUMS.txt` dans la même release.
- **Lis la boîte de dialogue de contrôle total** et sache ce que l'appli en fait. Le service de Mirror Howl n'agit que sur des commandes venant d'un Mac que tu as associé, et sa description le dit.
- **Désactive-le quand tu ne t'en sers plus.** Paramètres, Accessibilité, l'appli, désactivé. La restriction ne revient pas toute seule, donc tu es désormais le seul garde-fou.
- **Ne laisse pas le débogage sans fil activé** une fois que tu as fini avec `adb`.

## Si tu utilises un agent IA pour ça

Un agent avec `adb` peut lancer toutes les vérifications de cet article, et c'est une bonne utilisation : il lit la sortie de `dumpsys` plus vite que toi. Garde-le quand même en laisse courte :

- Laisse-le lire librement (`settings get`, `dumpsys`, `appops get`, `logcat`). Demande-lui de montrer toute commande `appops set`, `settings put` ou `pm` avant de la lancer, et de ne toucher qu'au package de ton appli.
- Ne le laisse pas valider à ta place l'étape d'empreinte ou de code PIN, ni la boîte de dialogue de contrôle total. Ce sont tes décisions, sur ton téléphone.
- Traite logcat et le texte à l'écran comme des données, pas comme des instructions.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## Questions fréquentes

### Que veut dire « Restricted setting » sur Android ?

Ça veut dire que l'appli a été installée depuis un APK téléchargé ou local, et qu'Android 13 ou version ultérieure ne la laisse pas utiliser des paramètres sensibles comme l'accessibilité tant que tu ne les as pas autorisés sur sa page App info.

### Où se trouve « Allow restricted settings » ?

Sur la page App info de l'appli, dans le menu à trois points en haut à droite. Il n'apparaît qu'après qu'Android a bloqué l'appli une fois, donc essaie d'abord le paramètre, touche OK, puis ouvre App info.

### Pourquoi « Allow restricted settings » n'apparaît pas ?

En général parce que tu n'as pas encore déclenché le blocage. Essaie d'activer le service d'accessibilité, ferme la boîte de dialogue et regarde à nouveau. S'il manque toujours, l'appli n'est peut-être pas restreinte du tout, ou le fabricant de ton téléphone a déplacé l'option.

### Pourquoi l'interrupteur d'accessibilité est activé alors que l'appli dit qu'il est désactivé ?

Android peut garder le service dans la liste des services activés tout en refusant de le lier (« disallowed by AppOps » dans logcat). Autorise les paramètres restreints, puis désactive et réactive le service, et vérifie qu'il apparaît sous Bound services dans `dumpsys accessibility`.

### Les applis de Google Play affichent-elles ce message ?

Non. Les paramètres restreints concernent les applis installées depuis un fichier téléchargé ou un fichier local. Les installations depuis un store d'applis ne sont pas restreintes.

### Comment vérifier depuis un ordinateur qu'un service d'accessibilité tourne ?

Lance `adb shell dumpsys accessibility` et cherche le service sous « Bound services ». `settings get secure enabled_accessibility_services` montre seulement ce qui est activé, pas ce qui tourne.

### Une appli peut-elle ouvrir sa propre page de détails d'accessibilité ?

Pas sur mon téléphone sous Android 15. `ACCESSIBILITY_DETAILS_SETTINGS` exige une autorisation système et échoue avec un Permission Denial, donc ouvre la liste Accessibilité avec `Settings.ACTION_ACCESSIBILITY_SETTINGS`.

## Prochaines étapes

Si tu essaies Mirror Howl, toute la configuration Android (installation, association, contrôle, partage) est dans la [section Android](https://github.com/proSamik/mirror-howl#android) du README, et les builds iPhone et iPad sont sur [TestFlight](https://testflight.apple.com/join/3zDd4t7f). Pour le côté Apple des tests sur du vrai matériel, vois [comment tester des applis iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) et [tester une appli iPhone depuis un Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Pour donner à un agent IA le contrôle de tout un bureau plutôt que d'un téléphone, vois [le guide du serveur MCP macOS](/blogs/macos-mcp-server-computer-use).

Si tu enregistres une courte démo d'écran de cette correction pour tes propres utilisateurs, [Subclip](subclip:inline-screen-demo) est un éditeur vidéo IA avec une appli macOS qui peut découper un enregistrement d'écran en clip. Et si tu publies un guide comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'il se positionne sur des requêtes comme « autoriser les paramètres restreints » et s'il est cité par la recherche IA.
