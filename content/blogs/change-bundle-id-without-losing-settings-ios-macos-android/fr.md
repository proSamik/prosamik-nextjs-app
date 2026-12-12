---
title: Comment changer le bundle ID de ton appli sans perdre les réglages des utilisateurs (iOS, macOS, Android)
seoTitle: Comment changer un bundle ID sans perdre les réglages
description: Un nouveau bundle ID crée une nouvelle appli. Comment Mirror Howl 0.4.0 a gardé les réglages Mac, trouvé son App Group et corrigé un bug d'applicationId.
category: Outils pour développeurs
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: changer bundle id ios
keywords: [changer bundle id ios, changer bundle identifier xcode, changer bundle id macos garder réglages, migrer userdefaults nouveau bundle id, app group sideload re-signature, embedded.mobileprovision app group, android applicationid vs namespace, changer applicationid android, activity class does not exist, system extension changement bundle id]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS qui peut se connecter à des serveurs MCP, idéal pour enregistrer une démo de mise à jour comme celle-ci pour tes utilisateurs.
rankizzBlurb: Rankizz suit si tes guides pour développeurs se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour le système, un nouveau bundle ID, c'est une nouvelle appli. Sur iOS et macOS, le nouvel ID a ses propres préférences, son propre conteneur, son propre accès au trousseau et ses propres autorisations de confidentialité ; sur Android, un nouvel `applicationId` s'installe à côté de l'ancienne appli au lieu de la mettre à jour, et App Store Connect comme Google Play le considèrent comme un autre produit. Rien ne suit, sauf ce que tu fais suivre toi-même.

Cet article montre ce que j'ai fait quand j'ai sorti deux de mes applis open source d'un ancien préfixe en décembre 2026 : **Mirror Howl** 0.4.0 (Mac, iPhone et iPad, Android) et **Panda Stream** 1.2.0 (iPad et Mac). L'appli Mac a gardé tous ses réglages, les appareils appairés et le token qu'utilisent les outils IA. Les applis iPhone et iPad ont appris à trouver leur App Group à l'exécution, ce qui a aussi réparé les copies sideloadées. Et le changement Android est parti avec un petit bug qui vaut le coup d'être connu : la différence entre `applicationId` et `namespace`. Tout le code est réel et vient des deux dépôts. Les pages des projets [Mirror Howl](/projects/mirror-howl) ([GitHub](https://github.com/proSamik/mirror-howl)) et [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) regroupent captures, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![Le panneau Settings, Devices de Mirror Howl sur un Mac : l'iPhone appairé connecté en Direct (peer-to-peer), l'iPad connecté via le routeur Wi-Fi, et deux téléphones realme narzo N53, l'un non connecté et l'autre connecté via le routeur Wi-Fi, chacun avec Forget, puis Pair New Device, Appearance réglé sur Light et Connection réglé sur Direct (recommended).](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![La fenêtre de Panda Stream Sender sur un Mac en apparence claire : Status Streaming to iPad, This Mac (nom flouté), Source Built-in Display, Screen Recording autorisé, un iPad de confiance avec son ID d'appairage et un bouton Forget, et le sélecteur d'apparence System, Light et Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Schéma : ce qui a suivi avec les nouveaux bundle IDs de Mirror Howl 0.4.0. En haut, le Mac : l'ancienne appli app.subclip.mirrorhowl.mac avec les appareils appairés, le token MCP, l'identité du Mac et les réglages passe par LegacyMigration copyOldDefaults, exécuté une seule fois avant toute lecture et qui garde les clés déjà définies, vers la nouvelle appli com.prosamik.mirrorhowl.mac avec les mêmes appareils et le même token ; une deuxième étape, retireOldCamera, envoie une demande de désactivation de l'ancienne extension caméra. En bas, iPhone et iPad trouvent l'App Group à l'exécution : d'abord MirrorAppGroup dans Info.plist, group.prefix.mirrorhowl, puis les application-groups de embedded.mobileprovision pour les copies re-signées, puis le premier groupe qui a un conteneur, qui devient la suite UserDefaults partagée par l'appli et ses extensions.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## Réponse rapide

1. **Mets le préfixe à un seul endroit.** Mirror Howl et Panda Stream construisent tous leurs IDs à partir de `BUNDLE_ID_PREFIX` (une valeur xcconfig), donc le changement tient en une ligne plus les suffixes.
2. **macOS (sans sandbox) :** au premier lancement, avant que quoi que ce soit lise `UserDefaults`, copie l'ancien domaine de préférences avec `CFPreferencesCopyKeyList` et `CFPreferencesCopyMultiple`, une seule fois, sans écraser les clés que la nouvelle appli a déjà. Demande à macOS de désactiver les anciennes extensions système.
3. **iOS et iPadOS :** tu ne peux pas lire les données de l'ancienne appli ; c'est une autre sandbox. Dis aux utilisateurs de réappairer ou de se reconnecter, puis de supprimer l'ancienne appli. Cherche l'App Group à l'exécution au lieu de le coder en dur.
4. **Android :** change `applicationId`, garde `namespace` (le package de ton code) tel quel, et n'oublie pas que les noms de classe relatifs (`.ui.MainActivity`) sont résolus par rapport à l'application ID dans `am start`. Les utilisateurs doivent désinstaller l'ancienne appli eux-mêmes.
5. **Partout :** les autorisations de confidentialité (Enregistrement de l'écran, Caméra), les éléments du trousseau et les fiches des stores restent liés à l'ancien ID. Dis-le dans les notes de version.

## Sur quoi j'ai travaillé

| Élément | Valeur |
|---|---|
| Dépôts | `proSamik/mirror-howl` (tag v0.4.0), `proSamik/panda-stream` (tag v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, Mirror Howl 0.4.0 (build 9) installé par-dessus la 0.3.3 |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0 (versionCode 4) |
| Outils | Xcode avec XcodeGen, Gradle avec les Android build tools 37, adb, `systemextensionsctl` |
| Placeholders | `<team-id>`, `<prefix>` |

## Ce qui a changé dans chaque appli

| Cible | Avant | Après |
|---|---|---|
| Mirror Howl pour Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera (extension système) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl pour iPhone et iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl` (+ `.broadcast`, `.share`) |
| App Group de Mirror Howl | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl pour Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream pour iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender pour Mac | `app.subclip.PandaStream` (partagé avec l'appli iPad) | `com.prosamik.pandastream.sender` |

Dans les deux projets, le préfixe vit dans `Config/Signing.local.xcconfig` (ignoré par git ; le fichier d'exemple est commité), pour que les contributeurs compilent avec leur propre préfixe. Le `project.yml` (XcodeGen) de Mirror Howl construit tous les IDs à partir de lui :

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

Chez Panda Stream, le changement tenait littéralement en une ligne dans le commit `e1f16d8` :

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

plus les suffixes (`.PandaStream` devenu `.pandastream`, et un `.pandastream.sender` séparé pour l'appli Mac) dans les projets Xcode.

## macOS : copier l'ancien domaine de préférences une seule fois

Une appli Mac sans sandbox peut lire les préférences d'une autre appli avec Core Foundation. L'appli Mac de Mirror Howl garde ses appareils appairés, l'identité du Mac, le token MCP et tous ses réglages dans `UserDefaults`, donc copier l'ancien domaine suffit pour que la mise à jour ressemble à une mise à jour. Voici `Apps/MirrorHowlMac/LegacyMigration.swift` (commit `908c0b0`), raccourci :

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

Trois détails comptent :

- **Lance-la en premier.** Le commit `147cde8` l'appelle dans l'initialiseur de l'appli, avant la première lecture de `UserDefaults` et avant la création du modèle de l'appli. Si quelque chose lit avant, il met la valeur par défaut en cache et la réécrit.
- **Lance-la une seule fois.** `doneKey` enregistre le domaine copié (ou une chaîne vide quand il n'y avait rien), pour qu'un utilisateur qui change un réglage plus tard ne le voie jamais écrasé par l'ancienne valeur.
- **N'écrase jamais rien.** `where defaults.object(forKey: key) == nil` garde tout ce que la nouvelle appli a déjà, pour ceux qui ont essayé le nouveau build avant de mettre à jour.

Sur mon Mac, après avoir installé la 0.4.0 par-dessus la 0.3.3 :

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

L'iPhone et l'iPad appairés étaient toujours listés, et la connexion MCP de Claude Code vers `127.0.0.1:48300` a continué de marcher, parce que le token a suivi.

**Si ton appli Mac est en sandbox**, elle ne peut pas lire les préférences d'une autre appli de cette façon. Publie une dernière mise à jour de l'ancienne appli qui exporte ses réglages vers un App Group partagé ou un fichier que la nouvelle appli peut lire, ou demande aux utilisateurs d'exporter puis d'importer.

### Ce que tu ne peux pas migrer : les extensions système

Une extension système macOS est identifiée par son bundle ID, et seule l'appli qui l'a installée peut la supprimer. L'extension caméra de Mirror Howl est passée de `app.subclip.mirrorhowl.mac.camera` à `com.prosamik.mirrorhowl.mac.camera`, donc après la mise à jour macOS a deux caméras nommées « Mirror Howl Camera » jusqu'à ce que l'ancienne parte. La nouvelle appli demande une fois (commit `3edb70e`, seulement quand elle tourne depuis `/Applications`) :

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

macOS peut refuser, puisque l'extension appartient à une autre appli, donc la section [Install](https://github.com/proSamik/mirror-howl#install) du README dit aux utilisateurs de cliquer sur **Uninstall** dans Settings, Mac Camera de l'ancienne appli avant de mettre à jour. Voici à quoi ressemble la liste des extensions sur un Mac qui a vu passer beaucoup de builds (team ID remplacé) :

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

Les anciennes sont déjà désactivées et disparaissent au prochain redémarrage. (La vraie liste avait onze anciennes lignes, dont le premier nom du projet, « Device Mirroring ».)

## iPhone et iPad : trouver l'App Group à l'exécution

Une appli iOS ne peut pas lire le conteneur d'une autre appli, donc il n'y a pas d'étape de copie : le nouveau Mirror Howl s'installe comme une nouvelle appli, et les utilisateurs l'appairent une fois puis suppriment l'ancienne. Ce que j'ai changé, c'est la façon dont l'appli et ses extensions trouvent leur stockage partagé.

Mirror Howl a trois cibles qui partagent des données : l'appli, l'extension de diffusion d'écran et l'extension de partage. Elles partagent le token d'appairage via un App Group. L'ancien code lisait l'ID du groupe dans Info.plist (`MirrorAppGroup`). Ça casse dans les copies sideloadées : AltStore et Sideloadly re-signent l'appli avec ton identifiant Apple et donnent à l'appli, à ses extensions et à son App Group de **nouveaux IDs**, qu'Info.plist ne connaît pas. Le partage d'écran ne peut alors plus lire l'appairage.

Le correctif (commit `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`) essaie d'abord Info.plist, puis les groupes avec lesquels l'appli a réellement été signée, et utilise le premier pour lequel iOS a un conteneur :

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

Pourquoi ça marche :

- `embedded.mobileprovision` est un blob CMS signé qui contient une property list XML en clair, donc couper de `<?xml` à `</plist>` suffit pour la lire sans parser CMS.
- Chaque copie re-signée embarque le profil créé par l'outil de sideload, avec le groupe qu'il a enregistré. Chaque cible (appli et extensions) lit son propre profil et tombe sur le même groupe.
- `containerURL(forSecurityApplicationGroupIdentifier:)` renvoie nil pour un groupe auquel l'appli n'a pas droit, donc une valeur obsolète d'Info.plist est ignorée sans risque.
- Les builds App Store et TestFlight n'ont pas de `embedded.mobileprovision`, donc ils utilisent Info.plist comme avant.

Le README dit que c'est « testé avec une copie re-signée qui utilise un App Group différent ». Les notifications Darwin entre l'appli et l'extension utilisent le même groupe comme préfixe, donc elles suivent aussi.

Pour l'IPA de release, le script de build signe l'appli et les extensions en ad hoc **avec** l'entitlement App Group, pour que les outils de sideload sachent que les cibles partagent un groupe (voir [comment publier un DMG notarisé, une IPA à sideloader et un APK dans une seule release GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release)) :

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

## Android : applicationId a changé, namespace non

![Schéma : sur Android, l'applicationId a changé et le namespace non. build.gradle.kts a le namespace io.github.prosamik.mirrorhowl et l'applicationId com.prosamik.mirrorhowl. L'applicationId devient le package sur le téléphone, utilisé pour installer, mettre à jour et désinstaller ; le namespace est l'endroit où vivent le code et la classe R, donc l'activité est io.github.prosamik.mirrorhowl.ui.MainActivity. am start avec $PACKAGE/.ui.MainActivity se résout en com.prosamik.mirrorhowl.ui.MainActivity, une classe qui n'existe pas ; am start avec le nom de classe complet io.github.prosamik.mirrorhowl.ui.MainActivity marche, c'est le correctif du commit 77001f5.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android a deux noms qui se ressemblent. La page [Configure the app module](https://developer.android.com/build/configure-app-module) de Google le formule ainsi : l'application ID « identifie de façon unique ton appli sur l'appareil et dans le Google Play Store », tandis que le namespace « sert de nom de package Kotlin ou Java pour ses classes R et BuildConfig générées ». Elle prévient aussi : « une fois ton appli publiée, tu ne devrais jamais changer l'application ID », parce que le store la traite comme une autre appli.

L'appli Android de Mirror Howl n'est pas sur Google Play (elle est distribuée en APK sur GitHub), donc changer l'ID était acceptable, au prix d'une installation de la nouvelle appli et d'une désinstallation de l'ancienne par les utilisateurs. Le commit `6d6975b` n'a changé que l'ID et la version :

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

Garder `namespace` veut dire aucun fichier Kotlin déplacé et aucun import modifié. L'APK compilé confirme la séparation : le package est le nouvel ID, l'activité garde l'ancien nom de package :

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### Le bug : un nom d'activité relatif

`scripts/install-android.sh` compile, installe et ouvre l'appli. Le commit `4a712b8` a mis à jour son nom de package, mais la ligne de lancement utilisait toujours un nom de classe relatif :

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

Dans `am start -n`, une classe qui commence par `.` est résolue par rapport au package, qui est maintenant l'application ID, donc Android cherche `com.prosamik.mirrorhowl.ui.MainActivity`. Cette classe n'existe pas. Sur le téléphone :

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

Le script envoyait la sortie dans `/dev/null`, donc l'installation avait l'air de bien se passer et l'appli ne s'ouvrait tout simplement pas. Le commit `77001f5` utilise le nom de classe complet :

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

Une méthode encore plus solide consiste à demander l'activité de lancement à Android au lieu de la coder en dur :

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

Dans `AndroidManifest.xml`, les noms relatifs comme `.ui.MainActivity` sont résolus par rapport au **namespace**, donc le manifest était correct. Seuls les outils externes qui utilisent le package (adb, deep links avec composants explicites, intents d'autres applis) ont besoin du nom complet.

**Pourquoi les utilisateurs Android doivent désinstaller l'ancienne appli :** un application ID différent, c'est une appli différente, donc le nouvel APK s'installe à côté de l'ancien ; il ne peut ni le mettre à jour ni lire ses données.

## Panda Stream : quand tu ne peux pas migrer, dis-le

Panda Stream 1.2.0 a changé les IDs des deux applis et n'a rien migré, volontairement :

- **iPad :** les clés de stream, la clé d'identité de l'appareil et les appareils de confiance vivent dans le trousseau (`KeychainStore` dans `StudioSecurity/SecureStore.swift`). Les éléments du trousseau appartiennent au groupe d'accès de l'appli, qui dépend de l'équipe et du bundle ID, donc la nouvelle appli ne peut pas les voir.
- **Mac :** Panda Stream Sender a besoin de l'autorisation d'enregistrement de l'écran, que macOS accorde appli par appli. Un nouvel ID la redemande.
- **Connexion YouTube :** les clients Google OAuth pour iOS sont liés à un bundle ID, donc la 1.2.0 a basculé la connexion sur un client que l'utilisateur crée pour le bundle ID qu'il utilise.

La section [Download](https://github.com/proSamik/panda-stream#download) du README le dit donc clairement : « depuis la 1.2.0, les applis ont de nouveaux bundle IDs (`com.prosamik.pandastream` sur l'iPad, `com.prosamik.pandastream.sender` sur le Mac), donc elles s'installent comme de nouvelles applis. Autorise à nouveau l'enregistrement de l'écran, appaire une fois de plus l'iPad avec le Mac, ressaisis ta clé de stream, puis supprime les anciennes copies. » Des étapes de mise à jour claires valent mieux qu'une migration qui marche à moitié. La page du projet est sur [/projects/panda-stream](/projects/panda-stream).

## Une checklist pour ton propre changement de bundle ID

1. **Fais l'inventaire de ce qui dépend de l'ID :** préférences, conteneurs, App Groups, groupes d'accès au trousseau, conteneurs iCloud, topics de push, URL schemes et liens universels, extensions système, autorisations de confidentialité, clients OAuth, fiches des stores, projets de crash reporting et d'analytics.
2. **Mets le préfixe dans une seule variable** et dérive toutes les cibles et tous les groupes à partir d'elle.
3. **Mac, sans sandbox :** copie l'ancien domaine de préférences une seule fois, en tout premier, sans écraser. Journalise le nombre de clés copiées.
4. **Extensions système Mac :** demande la désactivation des anciennes, et dis aux utilisateurs de les désinstaller d'abord depuis l'ancienne appli.
5. **iOS :** résous les App Groups à l'exécution ; prévois un réappairage ou une reconnexion ; envisage une dernière mise à jour de l'ancienne appli qui dit aux utilisateurs de migrer.
6. **Android :** change `applicationId`, garde `namespace`, cherche avec grep les noms d'activité en `/.` dans tes scripts, et incrémente `versionCode`.
7. **Monte la version** (Mirror Howl est passé de 0.3.3 à 0.4.0, Panda Stream de 1.1.1 à 1.2.0) et écris les étapes de mise à jour dans les notes de version et le README.

## Dépannage

| Erreur ou symptôme | Cause | Solution |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | Nom de classe relatif résolu par rapport au nouvel application ID | Utilise le nom de classe complet, ou `cmd package resolve-activity` |
| Le script d'installation Android réussit mais l'appli ne s'ouvre pas | L'erreur de `am start` partait dans `/dev/null` | Ne la masque pas ; vérifie la sortie |
| Deux appareils « Mirror Howl Camera » après la mise à jour | L'extension système de l'ancienne appli est toujours installée | Désinstalle-la depuis l'ancienne appli, puis installe depuis la nouvelle |
| `[terminated waiting to uninstall on reboot]` dans `systemextensionsctl list` | Anciennes versions de l'extension déjà désactivées | Redémarre le Mac |
| Le partage d'écran dans une IPA sideloadée ne lit pas l'appairage | ID d'App Group codé en dur que l'outil de re-signature a changé | Résous le groupe depuis `embedded.mobileprovision` à l'exécution |

## Si tu utilises un agent IA pour ça

Les agents sont doués pour renommer des identifiants dans tout un projet, et très mauvais pour remarquer ce que le renommage a cassé en dehors du projet. Fais-lui vérifier :

- Demande la liste de tous les endroits où un ID apparaît (`grep -rn "old.prefix"` dans le code, les scripts, la doc, la CI), pas seulement le projet Xcode.
- Fais-lui lancer les scripts d'installation sur un vrai appareil et lire la sortie ; ne le laisse pas masquer les erreurs.
- Ne le laisse jamais commiter des fichiers de signature, des profils ou des valeurs de `Signing.local.xcconfig`. Garde les team IDs et les clés hors du chat.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## Questions fréquentes

### Puis-je changer le bundle ID d'une appli déjà sur l'App Store ?

Pas pour la même fiche d'appli. Un bundle ID différent, c'est une appli différente dans App Store Connect, donc les utilisateurs l'installeraient séparément. Le changer a du sens avant la première publication sur le store, ou pour les applis distribuées hors du store.

### Les utilisateurs vont-ils perdre leurs réglages si je change le bundle ID ?

Oui, sauf si tu les migres. Une appli Mac sans sandbox peut copier l'ancien domaine de préférences au premier lancement. Les applis iOS ne peuvent pas lire les données de l'ancienne appli, donc prévois que les utilisateurs se reconnectent ou réappairent.

### Quelle est la différence entre applicationId et namespace sur Android ?

L'application ID identifie l'appli sur l'appareil et dans Google Play. Le namespace est le package de ton code et de ses classes R et BuildConfig générées. Tu peux changer l'ID et garder le namespace, comme l'a fait Mirror Howl.

### Pourquoi am start dit « Activity class does not exist » après avoir changé l'applicationId ?

Un nom de classe qui commence par un point est résolu par rapport à l'application ID. Si ton code vit toujours dans l'ancien package, passe le nom de classe complet, ou demande l'activité de lancement à Android avec `cmd package resolve-activity`.

### Comment les applis iOS sideloadées continuent-elles de marcher quand l'App Group change ?

Lis l'App Group dans le `embedded.mobileprovision` de l'appli à l'exécution et utilise le premier groupe qui a un conteneur, au lieu d'un ID fixe tiré d'Info.plist.

### Faut-il monter la version quand je change le bundle ID ?

Le système ne l'exige pas, mais les utilisateurs et tes notes de version, si. Traite-le comme un changement cassant et utilise une nouvelle version mineure ou majeure.

## Prochaines étapes

Lis les notes de mise à jour complètes dans la section [Install](https://github.com/proSamik/mirror-howl#install) de Mirror Howl et la section [Download](https://github.com/proSamik/panda-stream#download) de Panda Stream, et le code dans [le dépôt Mirror Howl](https://github.com/proSamik/mirror-howl). Le côté release (signature, notarisation, IPA à sideloader et APK) est dans [comment publier un DMG notarisé, une IPA à sideloader et un APK dans une seule release GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release). Si tu publies sur l'App Store, vois [comment publier une appli iOS sur l'App Store](/blogs/publish-ios-app-app-store-step-by-step).

Si tu enregistres une démo de mise à jour pour tes utilisateurs, [Subclip](subclip:inline-update-walkthrough) est un éditeur vidéo IA avec une appli macOS pour transformer l'enregistrement en clip court. Et si tu écris des guides pour développeurs comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) suit s'ils se positionnent sur « changer bundle id ios » et s'ils sont cités par la recherche IA.
