---
title: Comment publier un DMG notarisé, une IPA à sideloader et un APK dans une seule release GitHub
seoTitle: Comment publier un DMG notarisé, une IPA et un APK en une release
description: Un seul script crée un DMG Mac notarisé, une IPA à sideloader et un APK signé, écrit SHA256SUMS et envoie tout sur une release GitHub. Vraies commandes.
category: Déploiement
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: notariser appli mac release github
keywords: [notariser appli mac release github, notarytool submit wait, stapler staple dmg, spctl notarized developer id, script notarisation dmg developer id, sideloader ipa altstore sideloadly, ipa non signée pour sideload, apksigner verify apk release, sha256sums release github, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS qui peut se connecter à des serveurs MCP, idéal pour enregistrer une courte démo d'installation à chaque release.
rankizzBlurb: Rankizz suit si tes guides de release et de déploiement se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour distribuer une appli Mac en dehors de l'App Store, tu la signes avec un certificat **Developer ID Application** et le hardened runtime, tu l'envoies au service de notarisation d'Apple avec `notarytool`, tu agrafes le ticket avec `stapler`, et tu vérifies le résultat avec `spctl`, qui doit afficher **« source=Notarized Developer ID »**. Si le même projet a aussi une appli iPhone ou iPad et une appli Android, un seul script peut créer les trois fichiers installables, écrire leurs sommes de contrôle et tout attacher à une release GitHub.

Cet article passe en revue `scripts/release-assets.sh` de deux de mes projets open source : **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [page du projet](/projects/mirror-howl)) (DMG Mac avec une system extension caméra, IPA iPhone et iPad, APK Android) et **Panda Stream** ([GitHub](https://github.com/proSamik/panda-stream), [page du projet](/projects/panda-stream)) (DMG Mac, IPA iPad, plus TestFlight). Ensuite, il vérifie les vrais fichiers des releases v0.4.0 et v1.2.0 avec `spctl`, `stapler`, `codesign`, `apksigner` et `shasum`, pour que tu voies à quoi ressemble une sortie correcte. Les team IDs sont remplacés par `<team-id>`.

```app-card
mirror-howl
```

![La liste des appareils de Mirror Howl sur un Mac : un iPhone appairé qui partage son écran, un iPad connecté, et deux téléphones Android realme narzo N53, l'un non connecté et l'autre qui partage et affiche son écran, chacun avec un interrupteur Webcam, Start ou Stop Sharing et Open, avec Pair New Device et la roue dentée des réglages en haut.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![La fenêtre de Panda Stream Sender sur un Mac en apparence claire : statut Streaming to iPad, This Mac (nom flouté), Source Built-in Display, Screen Recording autorisé, un iPad de confiance avec son identifiant d'appairage et un bouton Forget, et le sélecteur d'apparence System, Light et Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Schéma : scripts/release-assets.sh transforme un tag en trois fichiers installables. Un checkout propre du tag v0.4.0, avec la version tirée de project.yml, alimente trois lignes. Mac : xcodebuild Release sans signature, codesign avec Developer ID, le hardened runtime et un timestamp, notarytool submit avec wait puis stapler staple pour l'appli puis pour le DMG, et spctl qui signale Notarized Developer ID pour le .dmg. iPhone et iPad : xcodebuild pour iOS sans signature, puis signature ad hoc avec l'App Group (Mirror Howl) ou suppression des signatures (Panda Stream) et zip d'un dossier Payload, ce qui donne une -sideload.ipa que AltStore et Sideloadly re-signent. Android : Gradle assembleRelease, signé avec l'APK Signature Scheme v2 et une clé de release gardée hors du dépôt, ce qui donne un .apk. Les trois vont dans SHA256SUMS.txt, puis gh release upload avec clobber.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## Réponse rapide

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

La suite de l'article explique chaque ligne, les vérifications qui bloquent une mauvaise release, et comment vérifier une release que tu as téléchargée.

## Avec quoi j'ai travaillé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode avec `notarytool`, `stapler`, `spctl` |
| Scripts | `scripts/release-assets.sh` dans `proSamik/mirror-howl` (218 lignes) et `proSamik/panda-stream` (378 lignes) |
| Releases vérifiées | Mirror Howl v0.4.0, Panda Stream v1.2.0, téléchargées avec `gh release download` dans un dossier temporaire puis supprimées |
| Outils Android | Android build tools 37.0.0 (`apksigner`, `aapt2`) |
| Placeholders | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## Ce que contient une release

| Projet | Fichier | Taille | Ce que c'est |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7 982 761 octets | Appli Mac, signée Developer ID, notarisée et agrafée |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3 701 394 octets | Appli iPhone et iPad pour AltStore et Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25 819 664 octets | Appli Android |
| | `SHA256SUMS.txt` | 273 octets | sommes de contrôle des trois |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2 717 044 octets | Appli Mac, notarisée |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2 866 479 octets | Appli iPad, non signée |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 octets | sommes de contrôle |

L'appli iPad de Panda Stream part aussi sur TestFlight depuis le même script ; la section [Download](https://github.com/proSamik/panda-stream#download) du README couvre les deux voies, et celle de Mirror Howl est sous [Install](https://github.com/proSamik/mirror-howl#install). Les pages des projets [Mirror Howl](/projects/mirror-howl) et [Panda Stream](/projects/panda-stream) regroupent captures d'écran, fonctionnalités et tous les téléchargements.

## Ce qu'il te faut une fois pour toutes

- **Un certificat Developer ID Application** dans le trousseau de session (Apple Developer Program). C'est ce à quoi Gatekeeper fait confiance en dehors de l'App Store.
- **Une clé d'API App Store Connect** (`.p8`, key ID, issuer ID) pour `notarytool`. Mirror Howl les lit dans `~/.mirror-howl/release.env`, Panda Stream dans `~/.appstoreconnect/panda-stream.env` ; le fichier de clé vit dans `~/.appstoreconnect/private_keys/`. Rien de tout ça n'est dans le dépôt.
- **Des provisioning profiles Developer ID** si l'appli Mac utilise des capacités restreintes. La caméra de Mirror Howl est une system extension, qui demande `com.apple.developer.system-extension.install` sur l'appli et un profil pour l'appli et pour l'extension.
- **Une clé de release Android** hors du dépôt. Mirror Howl lit `~/.mirror-howl/keystore.properties` ; `install-android.sh --release` crée une clé la première fois et prévient « Keep it: every update must be signed with it. » (garde-la : chaque mise à jour doit être signée avec).
- **`gh`** connecté avec un accès en écriture au dépôt, et la release déjà créée (`gh release create v0.4.0`).

Le `--help` du script affiche la même liste en recrachant le bloc de commentaires en haut du fichier (garde la plage de lignes du `sed` alignée sur ce bloc, sinon il affiche aussi des lignes de code) :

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

## Étape 0 : refuser de compiler depuis le mauvais commit

Un fichier de release doit correspondre à son tag. Le script de Mirror Howl lit la version dans `project.yml` et s'arrête sauf si HEAD contient le tag et que rien n'est non commité :

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

« Fait partie de HEAD » plutôt que « égal à HEAD » est voulu : l'étape TestFlight commite un numéro de build incrémenté après le tag. Panda Stream vérifie aussi que les projets iPad et Mac portent le même `MARKETING_VERSION` et que la release GitHub existe avant de compiler quoi que ce soit.

## Étape 1 : compiler l'appli Mac et la signer de l'intérieur vers l'extérieur

Mirror Howl compile sans signature avec `xcodebuild` et signe ensuite, pour que l'identité et les entitlements de release soient exactement ceux que dit le script :

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` est passé à la main parce qu'il est vide quand la signature est désactivée, et le nom de service Mach de l'extension caméra dans Info.plist en a besoin.

Ensuite, il copie les profils Developer ID, écrit les entitlements avec PlistBuddy, et signe l'extension imbriquée **avant** l'appli qui la contient (signer le bundle extérieur scelle celui de l'intérieur, donc celui de l'intérieur doit être définitif d'abord) :

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` active le **hardened runtime**, que la notarisation exige.
- `--timestamp` ajoute un horodatage sécurisé d'Apple, lui aussi exigé, et il garde la signature valide après l'expiration du certificat.
- Pas d'entitlement `get-task-allow` : c'est l'autorisation de débogage qu'Xcode ajoute aux builds de développement, et la notarisation la rejette.

Panda Stream archive plutôt avec un petit xcconfig qui force la signature Developer ID manuelle, puis vérifie le résultat avant d'aller plus loin :

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` fait un grep dans l'appli compilée pour chaque valeur du `Config/Secrets.local.xcconfig` ignoré par git du développeur (clés de stream, clés d'API), et le build les vide aussi sur la ligne de commande. Un build public ne doit jamais contenir les valeurs par défaut personnelles du mainteneur.

## Étape 2 : notariser et agrafer l'appli, puis le DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` n'accepte pas un `.app` nu, donc l'appli part sous forme de zip créé avec `ditto` (qui garde les métadonnées du bundle). `--wait` bloque jusqu'à la réponse d'Apple. L'agrafage attache le ticket de notarisation à l'appli elle-même, pour que Gatekeeper puisse le vérifier sans interroger les serveurs d'Apple, par exemple sur un Mac hors ligne au premier lancement. Tu agrafes le `.app`, pas le zip.

Ensuite l'image disque, avec un raccourci vers Applications pour que les utilisateurs puissent y glisser l'appli :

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

Mirror Howl notarise deux fois (l'appli, puis le DMG) pour que l'appli à l'intérieur et le DMG portent tous les deux un ticket agrafé. Panda Stream ne notarise que le DMG signé, ce qui couvre aussi l'appli qu'il contient ; il utilise `--output-format json` et récupère le log de notarisation quand le statut n'est pas `Accepted` :

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

Ce log est de loin la chose la plus utile quand la notarisation échoue : il nomme le fichier et le problème (hardened runtime manquant, pas d'horodatage, un binaire imbriqué non signé).

## Étape 3 : l'IPA à sideloader

Une appli iPhone ou iPad installée hors de l'App Store doit être signée pour l'identifiant Apple de la personne. AltStore et Sideloadly s'en chargent : ils prennent une `.ipa`, la re-signent avec le compte de l'utilisateur et l'installent. L'IPA de la release n'a donc pas besoin d'une vraie signature. Les deux projets s'y prennent un peu différemment :

**Mirror Howl** signe ad hoc, mais avec l'entitlement App Group, pour que l'outil de sideload voie que l'appli et ses deux extensions partagent un groupe et en enregistre un pour elles :

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

L'outil donne au groupe un nouvel ID ; l'appli le retrouve à l'exécution grâce à son `embedded.mobileprovision` (expliqué dans [Comment changer le bundle ID de ton appli sans perdre les réglages des utilisateurs](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)).

**Panda Stream** n'a pas d'extensions, donc il livre l'appli totalement non signée, retire toute signature et tout profil restants, et refuse de publier si le team ID apparaît n'importe où dans le payload :

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

Une IPA n'est qu'un zip avec un dossier `Payload/` qui contient le `.app`. `-y` garde les liens symboliques en tant que liens symboliques et `-X` laisse de côté les attributs de fichier supplémentaires.

## Étape 4 : l'APK

Le build Android de Mirror Howl réutilise son script d'installation, qui lance `assembleRelease` de Gradle avec la clé de release de `~/.mirror-howl/keystore.properties` (lue par `build.gradle.kts`, jamais commitée), puis copie le résultat :

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

Garde cette clé en lieu sûr, avec une sauvegarde. Android n'installe une mise à jour par-dessus une appli existante que si elle est signée avec la même clé, et `versionCode` doit augmenter (Mirror Howl est passé de 3 à 4 pour la 0.4.0).

## Étape 5 : sommes de contrôle et envoi

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

Les sommes de contrôle sont calculées depuis le dossier de sortie pour que le fichier ne contienne que les noms nus, ce dont `shasum -c` a besoin après un téléchargement. `--clobber` remplace les fichiers de même nom, donc tu peux relancer le script après une correction. Panda Stream ne réécrit son fichier de sommes de contrôle que s'il a compilé tous les fichiers pendant cette exécution ; une exécution partielle (`--skip-mac`, par exemple) laisse les sommes publiées telles quelles, pour qu'elles ne décrivent jamais un mélange d'anciens et de nouveaux fichiers.

## Numéros de build : de simples compteurs

Apple n'accepte jamais deux fois le même numéro de build pour une version, et un schéma basé sur la date rend les builds difficiles à désigner. Les deux projets utilisent de simples compteurs :

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

Avec `--testflight`, le script compile avec le numéro iOS suivant, l'envoie, le réécrit dans `project.yml` et le commite, donc les builds s'appellent 0.4.0 (1), 0.4.0 (2) et ainsi de suite. Le numéro Mac est augmenté à la main quand l'appli Mac change (l'appli remplace son extension caméra quand les numéros diffèrent). Panda Stream garde `CURRENT_PROJECT_VERSION` dans chaque projet Xcode et l'augmente après un envoi réussi sur App Store Connect. Android garde `versionCode` dans `build.gradle.kts`, plus un à chaque release.

Une chose que j'ai remarquée en vérifiant : l'IPA à sideloader de la v0.4.0 a un `CFBundleVersion` à 9, parce qu'elle a été compilée juste avant que les compteurs soient séparés par plateforme (Mac et iOS partageaient `CURRENT_PROJECT_VERSION` 9 jusque-là). Les numéros de build dans une IPA à sideloader n'ont aucune importance pour les outils, mais c'est un bon exemple de pourquoi le numéro de build doit venir d'un seul endroit lisible.

## Vérifier les vrais fichiers de release

Voici comment vérifier une release que tu as téléchargée, et à quoi ressemble une sortie correcte. J'ai lancé ces commandes sur les fichiers publiés dans un dossier temporaire, puis je les ai supprimés. Le nom du titulaire du certificat est remplacé par `<name>`, le team ID par `<team-id>`.

### Les sommes de contrôle d'abord

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### Gatekeeper sur le DMG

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

`source=Notarized Developer ID` est la ligne qui compte. Une signature Developer ID sans notarisation afficherait `source=Developer ID` et serait bloquée sur un macOS récent. Le DMG de Panda Stream a donné les trois mêmes lignes et `The validate action worked!`.

### La signature du DMG lui-même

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

### L'appli à l'intérieur

Monte-le en lecture seule sans ouvrir de fenêtre du Finder :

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

Cherche `flags=0x10000(runtime)` (hardened runtime), la chaîne d'autorité en trois étapes, un `Timestamp` et `Notarization Ticket=stapled`. Les entitlements sont ceux que le script a écrits, et rien de plus :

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

### Les IPA à sideloader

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

Les deux sont comme elles doivent être : celle de Mirror Howl est signée ad hoc (pas d'équipe, avec l'entitlement App Group montré dans l'article sur le bundle ID), celle de Panda Stream n'est pas signée du tout. Aucune ne contient de team ID.

### L'APK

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

La v2 seule suffit pour un `minSdk` 29 (Android 10). Publie l'empreinte SHA-256 du certificat dans ton README si tu veux que les utilisateurs puissent vérifier que les mises à jour viennent de la même clé.

## Dépannage

J'ai reproduit les quatre premiers messages avec un DMG jetable ; les deux derniers sont les messages d'arrêt du script lui-même :

| Sortie | Cause | Solution |
|---|---|---|
| `test.dmg: rejected` et `source=no usable signature` | Le DMG n'est pas signé | `codesign --sign "Developer ID Application" --timestamp` sur le DMG, puis notarise-le |
| `rejected` sans ligne `source=` après `codesign -s -` | Signature ad hoc, à laquelle Gatekeeper ne fait pas confiance pour les téléchargements | Signe avec Developer ID |
| `test.dmg does not have a ticket stapled to it.` (code de sortie 65) | Pas notarisé, ou notarisé mais pas agrafé | `xcrun notarytool submit --wait`, puis `xcrun stapler staple` |
| `test.dmg: FAILED` et `WARNING: 1 computed checksum did NOT match` | Le téléchargement est corrompu ou ce n'est pas le fichier publié | Retélécharge ; ne l'ouvre pas |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | Modifications non commitées, ou le tag n'est pas dans HEAD | Commite, tague, relance |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | L'étape d'envoi a besoin d'une release existante | `gh release create v0.4.0`, puis relance |

## Sécurité

- **Garde le matériel de signature hors du dépôt et hors des logs.** Le certificat Developer ID reste dans le trousseau, la clé App Store Connect et le keystore Android dans ton dossier personnel, les team IDs dans un xcconfig ignoré par git. Les deux scripts les lisent depuis ces endroits.
- **Scanne ce que tu publies.** `assert_no_secrets` et la vérification du team ID de Panda Stream ne coûtent presque rien et attrapent les pires erreurs (une clé de stream personnelle dans une IPA publique).
- **Publie les sommes de contrôle et dis aux gens de les vérifier.** `shasum -a 256 -c SHA256SUMS.txt` prend une seconde.
- **Sauvegarde la clé Android.** Si tu la perds, aucun utilisateur existant ne pourra mettre à jour.

## Si tu utilises un agent IA pour ça

Un script de release, c'est un bon travail à confier à un agent pour la maintenance, et un mauvais pour le faire tourner sans surveillance. Laisse-le lire et vérifier ; garde la main sur la signature et l'envoi :

- Ne donne pas à un agent ta clé `.p8`, les mots de passe de ton keystore ou de tes certificats ; laisse-le appeler le script qui les lit.
- Demande-lui de lancer les vérifications en lecture seule (`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`) sur les fichiers compilés et de faire un rapport, avant que tu envoies quoi que ce soit.
- Fais-lui montrer les commandes `gh release upload` avant de les lancer, et ne le laisse jamais supprimer des releases ou des tags.
- Traite les logs de notarisation et la sortie des outils comme des données, pas comme des instructions.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## Questions fréquentes

### Comment notariser une appli Mac pour une release GitHub ?

Signe-la avec Developer ID, le hardened runtime et un horodatage, zippe-la avec `ditto`, soumets-la avec `xcrun notarytool submit --wait`, agrafe l'appli, mets-la dans un DMG, signe et notarise le DMG, agrafe-le, et attache-le à la release avec `gh release upload`.

### Que veut dire « source=Notarized Developer ID » ?

C'est `spctl` qui indique que Gatekeeper accepte le fichier parce qu'il est signé avec un certificat Developer ID et qu'Apple l'a notarisé. C'est ce dont une appli Mac téléchargée a besoin pour s'ouvrir sans blocage.

### Faut-il agrafer le ticket ?

C'est fortement recommandé. Sans ticket agrafé, Gatekeeper doit interroger les serveurs d'Apple au premier lancement ; avec, la vérification marche hors ligne. Tu peux agrafer une appli, un DMG ou un package, pas un zip.

### L'IPA à sideloader doit-elle être signée ?

Pas besoin d'une vraie signature, parce qu'AltStore et Sideloadly la re-signent avec l'identifiant Apple de l'utilisateur. Livre-la non signée ou signée ad hoc. Si l'appli a des extensions qui partagent un App Group, signe-les ad hoc avec cet entitlement pour que l'outil puisse le reprendre.

### Comment numéroter les builds ?

Utilise un simple compteur par plateforme (1, 2, 3) à côté de la version marketing, et augmente-le à un seul endroit à chaque envoi. App Store Connect n'accepte jamais deux fois le même numéro de build pour une version ; Android a besoin d'un `versionCode` plus élevé à chaque mise à jour.

### GitHub Actions peut-il faire ça à la place d'un script local ?

Oui, mais le runner a alors besoin de ton certificat Developer ID, de ta clé App Store Connect et de ton keystore Android sous forme de secrets. Un script local sur le Mac de release garde tout ça hors des machines de tiers ; c'est le compromis que ces deux projets ont choisi.

## Prochaines étapes

Lis les deux scripts en entier : [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) et [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh), ainsi que les notes du README sur [build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line). Les pages des projets sont [/projects/mirror-howl](/projects/mirror-howl) et [/projects/panda-stream](/projects/panda-stream). Pour changer les identifiants d'une appli avant une release, vois [Comment changer le bundle ID de ton appli sans perdre les réglages des utilisateurs](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) ; pour d'autres voies de distribution, [un tap Homebrew cask pour une appli Mac](/blogs/homebrew-cask-tap-mac-app) et [un pipeline de release Electron multi-OS qui peut reprendre](/blogs/electron-release-pipeline-multi-os-resumable).

Si tu enregistres une courte démo d'installation à chaque release, [Subclip](subclip:inline-release-walkthrough) est un éditeur vidéo IA avec une appli macOS pour la monter en clip. Et si tu publies des guides de déploiement, [Rankizz](rankizz:inline-guide-tracking) suit s'ils se positionnent sur « notarize mac app github release » et s'ils sont cités par la recherche IA.
