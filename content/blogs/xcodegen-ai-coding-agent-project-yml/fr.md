---
title: Utiliser XcodeGen avec un agent IA de code (project.yml, flag DEBUG, arguments de lancement et signature)
seoTitle: Utiliser XcodeGen avec un agent IA de code
description: Laisse Claude Code ou Codex éditer une app iOS avec XcodeGen : project.yml, flag DEBUG manquant, entitlements, arguments de lancement et signature par clé API.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: tutoriel xcodegen
keywords: [xcodegen flag debug, exemple xcodegen project.yml, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates clé api, claude code app ios, codex projet xcode ios, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone est généré à partir d'un seul project.yml, donc Claude Code a pu ajouter fichiers, packages et capacités sans toucher au projet Xcode à la main.
rankizzBlurb: Rankizz suit si tes guides iOS et Xcode se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Un agent IA de code édite bien le texte et très mal le `project.pbxproj`. XcodeGen règle le problème : tout le projet Xcode est généré à partir d'un court `project.yml`, donc l'agent modifie du YAML et des fichiers Swift, lance `xcodegen generate` et compile depuis le terminal. À la fin de ce guide, tu as un `project.yml` qui marche pour une app SwiftUI avec des packages Swift, des ressources en dossier, des entitlements et des clés Info.plist, le seul réglage Debug que XcodeGen n'ajoute pas pour toi, et un build qui se signe tout seul avec une clé API App Store Connect quand personne n'est connecté dans Xcode.

C'est la config derrière AI Video Editor de Subclip, que Claude Code a construit en trois jours. Toutes les erreurs ci-dessous sont arrivées pendant ce build. Les IDs et les noms de bundle sont des placeholders.

![Schéma : project.yml (targets, packages, entitlements, Info.plist et le réglage SWIFT_ACTIVE_COMPILATION_CONDITIONS de Debug) entre dans xcodegen generate, lancé après chaque nouveau fichier ou changement de YAML, qui écrit le .xcodeproj, une sortie générée qu'on n'édite jamais à la main. xcodebuild le compile pour generic/platform=iOS avec son propre dossier derived data, -allowProvisioningUpdates et une clé API App Store Connect, et devicectl l'installe et le lance avec des arguments après un double tiret. L'agent ne modifie que les sources Swift et project.yml ; un nouveau fichier impose de regénérer, sinon le build répond "cannot find X in scope".](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## Pourquoi XcodeGen convient à un agent

- **Le projet se lit en entier.** Le `project.yml` de l'app réelle fait 84 lignes. Un agent peut tout lire, et toi aussi quand tu relis son changement.
- **Les changements sont des diffs lisibles.** Ajouter une capacité, c'est trois lignes de YAML, pas un bloc d'IDs générés dans un `.pbxproj`.
- **Pas de bruit de merge sur le fichier projet.** Deux agents qui ajoutent des fichiers en même temps ne se marchent pas dessus : les deux regénèrent, c'est tout.
- **Une commande remet tout d'équerre.** Si le projet Xcode part dans un état bizarre, tu le regénères.

La contrepartie : l'interface de Xcode n'est plus la source de vérité. Un réglage modifié dans l'éditeur de Xcode est perdu au prochain `xcodegen generate`. Dis à l'agent, et rappelle-toi à toi-même, de ne modifier que `project.yml`.

## Réponse rapide

1. `brew install xcodegen`, écris `project.yml` (exemple à l'étape 1), lance `xcodegen generate`.
2. Vérifie que `xcodegen generate` n'affiche pas `No "debug config" settings found` ; s'il l'affiche, ajoute toi-même `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` dans la config Debug, sinon le code sous `#if DEBUG` n'est pas compilé.
3. Mets les entitlements et les clés Info.plist dans `project.yml` (`entitlements.properties`, `info.properties`).
4. Regénère après chaque nouveau fichier Swift, puis compile avec `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`, en ajoutant `-authenticationKeyPath`, `-authenticationKeyID` et `-authenticationKeyIssuerID` si le Mac n'a aucun compte Apple dans Xcode.
5. Lis les hooks de test depuis les arguments de lancement dans `#if DEBUG`, et passe-les avec `devicectl ... -- -flag 1`.

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
|---|---|
| XcodeGen | 2.44.1, un binaire autonome dans `/usr/local/bin` (ça compte, voir l'étape 2) |
| Xcode | 27.2, builds en ligne de commande pour l'essentiel du travail |
| App | SwiftUI, Swift 6, iOS 18 et plus, iPhone et iPad |
| Packages | Un package Swift local plus quatre distants (auth, analytics, ZIP, achats) |
| Agent | Claude Code dans le terminal |
| Placeholders | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## Étape 1 : écrire le project.yml

Voici une version allégée du vrai fichier. Elle couvre ce dont une app a en général besoin :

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

Ensuite :

```bash
xcodegen generate
```

Tu dois voir `Created project at .../MyApp.xcodeproj` en quelques secondes, et aucune ligne `No "... config" settings found` derrière (étape 2). XcodeGen écrit le `.xcodeproj`, l'`Info.plist` et le fichier `.entitlements` à partir du YAML : considère donc les trois comme générés. Je garde quand même le projet généré dans git par commodité (le `.gitignore` le dit dans un commentaire), mais personne ne le modifie à la main.

Quelques choix qui méritent une explication :

- **`type: folder` pour les assets web.** L'app embarque un moteur de rendu web avec des dossiers imbriqués. En référence de dossier, il garde ses chemins ; en sources simples, chaque fichier serait aplati dans le bundle.
- **Orientations iPad.** Avec `TARGETED_DEVICE_FAMILY: "1,2"`, le build iPad exige les quatre orientations, sinon l'envoi vers l'App Store est refusé. L'iPhone peut rester en portrait seulement.
- **Les textes d'autorisation vivent ici.** Caméra, micro, photos, reconnaissance vocale et réseau local sont tous dans `info.properties`, donc un relecteur lit chaque texte d'autorisation au même endroit.

## Étape 2 : faire en sorte que DEBUG serve à quelque chose

C'est le bug le plus déroutant de ce build. Mon build Debug devait sauter l'écran de connexion pour les exports, avec un code comme celui-ci :

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

Ça n'a jamais marché. La route d'export répondait toujours "Exporting needs the user to sign in on the phone". La raison : la configuration Debug générée ne définissait pas la condition de compilation `DEBUG`, donc tous les blocs `#if DEBUG` étaient écartés du build sans un mot.

XcodeGen ajoute normalement `DEBUG` (et les autres valeurs Debug habituelles) depuis ses presets de réglages intégrés, qui vivent dans un dossier `share/xcodegen` à côté du binaire. Mon `xcodegen` était un binaire autonome copié dans `/usr/local/bin` sans ce dossier, il ne les trouvait donc pas. Il le dit pourtant, dans une sortie facile à survoler :

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

Je l'ai confirmé en écrivant ce guide : un `project.yml` minimal généré avec ce binaire ne contient aucune entrée `SWIFT_ACTIVE_COMPILATION_CONDITIONS`. La solution propre, c'est de réinstaller XcodeGen avec Homebrew, qui installe les presets. Définir la condition explicitement marche avec n'importe quelle installation, et c'est ce que fait l'app :

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Pour vérifier, compile en Debug et appelle quelque chose qui n'existe que sous `#if DEBUG`. Dans mon app, c'est une route de capture d'écran ; si elle renvoie `not found`, le flag n'est pas défini. Le banc de test sur appareil construit sur ces routes est décrit dans [tester une app iPhone depuis le Mac avec une API de debug et devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

## Étape 3 : regénérer après chaque nouveau fichier

XcodeGen scanne `Sources/` au moment de la génération. Un fichier créé après coup est invisible pour le build :

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift` existait bien sur le disque. Il n'était simplement pas encore dans le projet. Lance `xcodegen generate` et recompile. Mets-en une règle dans les instructions de l'agent : l'erreur ressemble à un bug de code, et sinon l'agent va se mettre à "corriger" l'appel :

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Étape 4 : compiler depuis le terminal à un endroit prévisible

Compile pour n'importe quel appareil iOS, avec ton propre dossier derived data, et ne garde que les lignes utiles :

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** compile pour des appareils sans avoir besoin d'un téléphone précis branché, ce qui en fait une bonne vérification de compilation seule.
- **`-derivedDataPath`** place le `.app` à un chemin que tu connais (`build/dd/Build/Products/Debug-iphoneos/MyApp.app`), donc les commandes d'installation ne dépendent pas des dossiers à hash de Xcode. Après le déplacement du projet dans un nouveau dossier, les builds sont partis dans un dossier derived data neuf, sans mélange avec d'anciens produits de build.
- **Le grep** garde des centaines de lignes de log hors du contexte de l'agent. L'agent n'a besoin que des erreurs et du verdict.

Si l'éditeur affiche des erreurs comme `No such module` alors que le build au terminal réussit, c'est l'index de Xcode, pas le build. Ça se règle quand les packages sont résolus. Fie-toi à `BUILD SUCCEEDED`.

## Étape 5 : attention aux collisions de noms avec SwiftUI

Les projets générés ne changent pas les règles de Swift, mais les agents ajoutent beaucoup de types très vite. Mon app avait son propre `TimelineView` (la timeline de l'éditeur). Quand l'agent a ensuite utilisé le `TimelineView(.animation)` de SwiftUI pour une animation, le compilateur a choisi le type de l'app :

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

La correction a été de qualifier le nom :

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

Mieux encore, évite de nommer tes propres types comme des vues SwiftUI (`TimelineView`, `Canvas`, `Layout`), car chaque nouvel écran écrit par un agent peut provoquer la même collision.

## Étape 6 : ajouter des capacités en YAML, puis signer avec une clé API

Ajouter Sign in with Apple a pris trois lignes sous `entitlements.properties`. Le build suivant a échoué :

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

Le Mac n'avait aucun compte Apple dans **Xcode, Settings, Accounts**, donc Xcode est retombé sur le profil joker de l'équipe, et les profils joker ne peuvent pas porter Sign in with Apple. Plutôt que de me connecter à Xcode, j'ai laissé `xcodebuild` s'authentifier avec la clé API App Store Connect que j'utilise déjà pour les envois :

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Tu dois voir `BUILD SUCCEEDED`, et Xcode crée un profil propre à l'app avec la capacité. Ensuite, tous les builds de la session ont utilisé les trois mêmes flags, rangés dans une variable de shell pour que l'agent n'ait pas à les retaper. La partie Sign in with Apple (App IDs, la clé, le serveur) est dans [configurer Sign in with Apple sur un seul serveur Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web), et la création de la clé API dans [automatiser App Store Connect avec l'API](/blogs/launch-ios-app-app-store-connect-api-agent).

Garde le fichier `.p8` hors du dépôt (le mien est dans `~/.appstoreconnect/private_keys/`) et ignore `*.p8`, `*.p12` et `*.mobileprovision` dans `.gitignore`. Donne à l'agent le chemin de la clé ; ne colle jamais le contenu de la clé dans le chat.

## Étape 7 : utiliser des arguments de lancement pour les hooks de test

Les états de test vont dans des arguments de lancement, qui n'existent que le temps d'un lancement et ne sont jamais livrés. Lis-les dans `#if DEBUG` :

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

Passe-les depuis le terminal, après `--` :

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Sans le `--`, devicectl lit `-skipOnboarding` comme une de ses propres options et échoue. Si tu utilises Xcode, les mêmes arguments vont dans le scheme. XcodeGen sait aussi générer les arguments de scheme, mais je les ai gardés en ligne de commande, où l'agent les définit à chaque test.

## Étape 8 : mettre la boucle dans un script

L'agent a lancé les quatre mêmes commandes des dizaines de fois. Un script réduit la boucle à une ligne et rend les échecs évidents :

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

Définis `ASC_KEY_FLAGS` et `TEST_DEVICE` dans le profil de ton shell, pas dans le dépôt.

## Ce qui a d'abord cassé

| Symptôme | Cause | Correctif |
|---|---|---|
| Les hooks `#if DEBUG` ne faisaient rien ; l'export Debug exigeait toujours une connexion | XcodeGen n'a pas trouvé ses presets de réglages, donc la config Debug n'avait pas la condition `DEBUG` | `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` sous `configs: Debug`, ou réinstalle XcodeGen avec ses presets |
| `cannot find 'CanvasOverlay' in scope` pour un fichier qui existe | Nouveau fichier, projet non regénéré | `xcodegen generate` après chaque nouveau fichier |
| `missing argument label 'model:' in call` sur `TimelineView(.animation)` | Le `TimelineView` de l'app masquait celui de SwiftUI | `SwiftUI.TimelineView`, ou renomme ton type |
| `No Accounts` et `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Pas de compte Apple dans Xcode, donc pas de profil propre à l'app | `-allowProvisioningUpdates` avec une clé API App Store Connect |
| L'envoi serait refusé pour iPad | App universelle avec des orientations iPad en portrait seulement | Les quatre valeurs de `UISupportedInterfaceOrientations~ipad` |
| L'éditeur affiche `No such module`, le build au terminal réussit | L'index de Xcode n'avait pas résolu les packages | Ignore ; fie-toi au résultat du build |

## Dépannage

| Symptôme | Cause | Correctif |
|---|---|---|
| `xcodegen generate` affiche `No "debug config" settings found` | Les presets de réglages ne sont pas installés à côté du binaire | Réinstalle avec Homebrew, ou définis toi-même les valeurs Debug comme `SWIFT_ACTIVE_COMPILATION_CONDITIONS` |
| Un réglage modifié dans Xcode a disparu | `xcodegen generate` l'a écrasé | Mets-le dans `project.yml` |
| Les clés `Info.plist` ajoutées à la main ont disparu | XcodeGen écrit l'`Info.plist` depuis `info.properties` | Ajoute les clés dans le YAML |
| Package introuvable après l'avoir ajouté au YAML | La target ne le liste pas sous `dependencies` | Ajoute `- package: Name` (et `product:` s'il y en a plusieurs) |
| Les ressources se chargent depuis le mauvais chemin à l'exécution | Ajoutées comme sources, donc le dossier a été aplati | `type: folder` avec `buildPhase: resources` |
| Le build est lent et les logs inondent l'agent | Le log complet est affiché | Filtre avec grep sur `error:` et `BUILD` |

## Sécurité

- **Garde les clés de signature hors du dépôt et du chat.** Le chemin du `.p8` va sur la ligne de commande ; le fichier reste dans ton dossier personnel ; le `.gitignore` couvre `*.p8`, `*.p12` et `*.mobileprovision`.
- **Exclus les hooks de test de la compilation.** Tous les hooks et routes de debug dans `#if DEBUG`, et vérifie que `DEBUG` n'est défini que pour Debug. Compile une fois en Release avant de livrer et vérifie que les hooks ont disparu.
- **Relis les diffs de YAML.** Une capacité ou un texte d'autorisation change ce que l'app peut faire. En YAML, ils sont courts : lis-les.
- **Ne mets pas de secrets dans `info.properties`.** Tout ce qui s'y trouve finit dans le bundle de l'app, lisible par quiconque la télécharge. Plus de détails dans [garder les secrets hors d'une app iOS et des sessions avec un agent IA](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).

## Si tu utilises un agent IA pour ça

- Dis-lui : ne modifie que `project.yml` et les fichiers Swift, regénère après chaque changement de fichiers, ne touche jamais au `.xcodeproj`.
- Donne-lui le script de build, pour que son contexte voie deux lignes de sortie par build au lieu de centaines.
- Laisse-le lire le chemin de la clé, jamais la clé. Les flags de signature peuvent vivre dans une variable d'environnement qu'il utilise sans l'afficher.
- Quand une erreur de build mentionne un symbole qui existe, fais-le regénérer avant de toucher au code.
- Demande le diff du YAML dans son rapport dès qu'il ajoute une capacité, un package ou un texte d'autorisation.

## Teste avec un agent

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## Questions fréquentes

### XcodeGen définit-il le flag DEBUG automatiquement ?

Normalement oui, grâce à ses presets de réglages. Si XcodeGen ne les trouve pas (le mien était un binaire autonome sans son dossier `share/xcodegen`), il affiche `No "debug config" settings found` et la configuration Debug n'a pas la condition `DEBUG`. Réinstalle avec Homebrew, ou ajoute toi-même `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` sous `configs: Debug`.

### Pourquoi mon build dit "cannot find X in scope" alors que le fichier existe ?

Le fichier a été créé après la génération du projet. Lance `xcodegen generate` pour que le nouveau fichier rejoigne la target, puis recompile.

### Faut-il versionner le .xcodeproj généré ?

Les deux marchent. Je le garde dans git par commodité mais je le traite comme une sortie générée ; `project.yml` est la source de vérité et personne ne modifie le projet à la main.

### Comment ajouter des entitlements avec XcodeGen ?

Sous la target, renseigne `entitlements.path` et liste les clés dans `entitlements.properties`, par exemple `com.apple.developer.applesignin: [Default]`. XcodeGen écrit le fichier `.entitlements`.

### Comment xcodebuild peut-il créer des profils de provisioning sans compte Apple dans Xcode ?

Passe `-allowProvisioningUpdates` avec une clé API App Store Connect : `-authenticationKeyPath`, `-authenticationKeyID` et `-authenticationKeyIssuerID`. Xcode crée alors le profil propre à l'app dont il a besoin.

### XcodeGen est-il adapté aux agents IA de code ?

Oui. L'agent modifie un court fichier YAML plutôt qu'un fichier projet généré, les changements sont faciles à relire, et une seule commande reconstruit le projet de zéro.

## Pour aller plus loin

Pour lancer et vérifier le build sur un vrai téléphone depuis le terminal, lis [tester une app iPhone depuis le Mac avec une API de debug et devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Pour l'app complète à laquelle appartient ce `project.yml`, vois [l'architecture d'AI Video Editor de Subclip](/blogs/build-video-editor-app-iphone-swiftui), et pour les envois et TestFlight par script, [automatiser App Store Connect avec l'API](/blogs/launch-ios-app-app-store-connect-api-agent). L'app, c'est l'éditeur vidéo IA pour iPhone de [Subclip](subclip:inline-xcodegen).
