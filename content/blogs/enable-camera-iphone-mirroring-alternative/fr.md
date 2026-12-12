---
title: Comment activer la caméra dans la Recopie de l'iPhone (et une alternative qui marche)
seoTitle: Comment activer la caméra dans la Recopie de l'iPhone sur Mac
description: La Recopie de l'iPhone ne peut pas utiliser la caméra ni la Caméra de continuité. Ce qu'Apple permet, et comment recopier et filmer en même temps.
category: Accès à distance
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: caméra recopie de l'iphone
keywords: [caméra recopie de l'iphone indisponible, utiliser la caméra de l'iphone pendant la recopie, recopie de l'iphone caméra de continuité, iphone comme webcam pendant la recopie, recopier l'iphone sur mac avec la caméra, mirror howl camera, alternative à la recopie de l'iphone, iphone mirroring camera, caméra android comme webcam mac, recopie de l'iphone ipad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS qui se connecte à des serveurs MCP, pour monter un clip fini à partir de la caméra d'un téléphone enregistrée comme webcam Mac.
rankizzBlurb: Rankizz suit si tes guides Apple et d'accès à distance se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Tu ne peux pas activer la caméra dans la Recopie de l'iPhone d'Apple. La page d'assistance d'Apple le dit clairement : « Access to the iPhone camera and mic is not available in iPhone Mirroring, including for Face ID or phone calls. » (l'accès à la caméra et au micro de l'iPhone n'est pas disponible dans la Recopie de l'iPhone, y compris pour Face ID ou les appels). Le guide d'utilisation du Mac ajoute que « some Continuity features, like Continuity Camera and AirPlay, aren't available on your Mac when using iPhone Mirroring » (certaines fonctions de Continuité, comme la Caméra de continuité et AirPlay, ne sont pas disponibles sur ton Mac pendant la Recopie de l'iPhone). Il n'y a aucun réglage à changer ; la fonction est conçue comme ça.

Ce guide explique ce que tu peux faire à la place : les deux contournements d'Apple et leurs compromis, et une alternative qui recopie et contrôle le téléphone et utilise sa caméra depuis la même fenêtre Mac, avec choix de l'objectif et réglages de la caméra, et comme webcam dans n'importe quelle appli Mac. Cette alternative, c'est [Mirror Howl](https://github.com/proSamik/mirror-howl), ma propre appli open source (AGPL-3.0), alors lis la comparaison en gardant ça en tête. Elle marche aussi avec un iPad ou un téléphone Android, ce que la Recopie de l'iPhone ne fait pas, et tu contrôles l'appareil à la main depuis le Mac ou tu laisses des agents IA le faire via son serveur MCP intégré. Sur Android, il ne faut ni mode développeur ni débogage USB. La [page du projet Mirror Howl](/projects/mirror-howl) regroupe captures d'écran, fonctions et tous les téléchargements.

![Schéma : deux façons d'atteindre l'iPhone depuis un Mac. En haut, la Recopie de l'iPhone d'Apple : l'iPhone, verrouillé, à proximité et sur le même compte Apple, envoie son écran, le toucher et l'audio à l'appli Recopie de l'iPhone, mais la caméra et le micro ne sont pas disponibles pendant la recopie, et la Caméra de continuité n'est pas disponible sur le Mac pendant la Recopie de l'iPhone. En bas, Mirror Howl, open source : un iPhone, un iPad ou un appareil Android avec l'appli Mirror Howl ouverte envoie un canal écran et un canal caméra, avec l'objectif avant ou arrière, à Mirror Howl pour Mac, dont la fenêtre bascule entre Screen et Camera et propose des réglages de caméra et un serveur MCP. De là, l'image part vers la webcam Mirror Howl Camera pour FaceTime, Zoom et OBS, et vers les agents IA via les outils MCP.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## Réponse rapide

1. **La Recopie de l'iPhone ne peut pas utiliser la caméra.** Apple indique que la caméra et le micro ne sont pas disponibles, et que la Caméra de continuité est désactivée sur le Mac pendant une session. Aucun réglage n'y change rien.
2. **Pour utiliser la caméra de l'iPhone sur le Mac, arrête d'abord la recopie.** Quitte l'appli Recopie de l'iPhone, puis choisis l'iPhone comme caméra (Caméra de continuité) dans FaceTime, Zoom ou une autre appli.
3. **Pour utiliser la caméra sur l'iPhone lui-même, déverrouille l'iPhone.** Ça met fin à la session de recopie.
4. **Pour avoir les deux à la fois,** utilise un outil qui diffuse la caméra comme un canal à part. Avec Mirror Howl : installe l'appli Mac et l'appli de l'appareil, associe-les, puis bascule la fenêtre de l'appareil entre **Screen** et **Camera** (⌃⌘C), et choisis « Mirror Howl Camera » dans n'importe quelle appli vidéo.

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 |
| Android | realme narzo N53, Android 15 |
| Appli Apple | Recopie de l'iPhone (intégrée à macOS) |
| Alternative | Mirror Howl 0.4.0 (appli Mac depuis /Applications, appli Android 0.4.0) |
| Placeholders | `<team-id>`, `<token>` |

## Ce qui se passe dans la Recopie de l'iPhone

En ouvrant l'appli Recopie de l'iPhone sur mon Mac, le téléphone ne s'est pas affiché tout de suite. La fenêtre a d'abord montré **iPhone Mirroring Is Locked** (la Recopie de l'iPhone est verrouillée) : « Touch ID or enter the Mac login for [your name] to continue » (Touch ID ou le mot de passe de session Mac de [ton nom] pour continuer), avec un bouton **Use Password...** (utiliser le mot de passe). Cette vérification, c'est ton mot de passe de session Mac, distinct du code de l'iPhone.

![La fenêtre Recopie de l'iPhone sur un Mac affichant iPhone Mirroring Is Locked, avec une icône de cadenas et de Touch ID, le texte Touch ID or enter the Mac login for (nom flouté) to continue, et un bouton Use Password.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

Une fois dedans, la documentation d'Apple décrit les règles qui comptent pour la caméra :

- **Pas de caméra, pas de micro.** « Access to the iPhone camera and mic is not available in iPhone Mirroring, including for Face ID or phone calls. » Le guide d'utilisation du Mac le formule ainsi : « some iPhone features such as the camera and microphone aren't compatible with iPhone Mirroring » (certaines fonctions de l'iPhone, comme la caméra et le micro, ne sont pas compatibles avec la Recopie de l'iPhone). Apple ne décrit pas l'écran exact qu'affiche une appli caméra pendant une session, donc attends-toi à une vue caméra indisponible plutôt qu'à un flux vers le Mac.
- **Pas de Caméra de continuité en même temps.** « Some Continuity features, like Continuity Camera and AirPlay, aren't available on your Mac when using iPhone Mirroring. » Tu ne peux donc pas recopier le téléphone et le choisir en même temps comme webcam du Mac.
- **Le téléphone doit rester verrouillé.** Les conditions incluent « Your iPhone is locked and near your Mac » (ton iPhone est verrouillé et près de ton Mac), et « to stop mirroring your iPhone, quit the iPhone Mirroring app or unlock your iPhone » (pour arrêter la recopie, quitte l'appli Recopie de l'iPhone ou déverrouille ton iPhone). Pendant la recopie, l'iPhone « says that it's in use and identifies the Mac using it » (indique qu'il est en cours d'utilisation et nomme le Mac qui l'utilise).
- **Même compte Apple, identification à deux facteurs, Bluetooth et Wi-Fi activés,** macOS 15 ou plus sur un Mac avec puce Apple ou puce T2, et iOS 18 ou plus sur l'iPhone.
- **Pas dans l'UE.** « iPhone Mirroring is currently unavailable in the European Union. » (la Recopie de l'iPhone n'est actuellement pas disponible dans l'Union européenne).

La liste des appareils confirme ce que macOS considère comme des caméras sur ce Mac. L'iPhone apparaît comme caméra de continuité, et l'extension caméra de Mirror Howl apparaît comme un appareil à part :

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## Option 1 : arrêter la recopie et utiliser la Caméra de continuité

Si tu as seulement besoin de l'iPhone comme webcam pour un appel, la fonction d'Apple est la plus simple. Quitte la Recopie de l'iPhone, puis dans FaceTime, Zoom ou un navigateur, choisis l'iPhone comme caméra. Apple liste ces conditions pour la Caméra de continuité :

- iPhone XR ou plus récent avec iOS 16 ou plus, et un Mac avec macOS Ventura 13 ou plus.
- Le même compte Apple avec identification à deux facteurs sur les deux, proches l'un de l'autre, avec Bluetooth et Wi-Fi activés.
- L'iPhone « positioned with its rear cameras facing you and unobstructed » (placé avec ses caméras arrière tournées vers toi et dégagées), en paysage (pour que les applis puissent le choisir automatiquement) ou en portrait.
- Ne pas partager la connexion cellulaire de l'iPhone, et le Mac ne doit pas utiliser AirPlay ni Sidecar.

Ce que tu n'as pas : l'écran de l'iPhone sur le Mac pendant qu'il sert de webcam, le choix de l'objectif au-delà de ce que proposent les Effets vidéo du Mac, ni de réglages manuels de la caméra depuis le Mac.

## Option 2 : déverrouiller l'iPhone et utiliser la caméra dessus

Si tu veux juste prendre une photo, déverrouille le téléphone et ouvre Appareil photo. La session de recopie s'arrête à ce moment-là. Quand tu reverrouilles le téléphone, tu peux te reconnecter depuis le Mac. Ça marche, mais c'est l'inverse de ce que veulent la plupart des gens qui cherchent ça : voir et utiliser la caméra depuis le Mac.

Voilà à quoi ça ressemble : l'appli Appareil photo de l'iPhone en mode Photo, sur l'écran du téléphone, pointée vers le MacBook. Tous les objectifs et réglages sont là (zoom .5, 1x et 2, flash, Live Photo, mode Nuit, le déclencheur), mais seulement sur le téléphone que tu as en main, pas sur le Mac.

![L'appli Appareil photo de l'iPhone en mode Photo, déverrouillé et en main, pointée vers un MacBook : le viseur montre le bureau, le Dock et le clavier du Mac avec une grille, les boutons de zoom .5, 1x et 2, les icônes de flash, Live Photo et mode Nuit en haut, et les modes Vidéo, Photo et Siri avec le déclencheur en bas. Une fenêtre du Finder, la barre des menus et la vignette de la photo sont pixellisées.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## Option 3 : recopier et utiliser la caméra en même temps avec Mirror Howl

```app-card
mirror-howl
```

Mirror Howl est une appli Mac open source avec des applis compagnons pour iPhone, iPad et Android. Elle recopie l'appareil dans une fenêtre Mac, te laisse le contrôler à la souris et au clavier, diffuse la caméra de l'appareil comme un canal séparé, et peut proposer cette caméra à toutes les applis Mac comme une webcam appelée **Mirror Howl Camera**. Un serveur MCP intégré permet aux agents IA d'utiliser les mêmes outils d'écran et de caméra : un agent peut toucher, taper et lire le texte à l'écran, et aussi changer d'objectif. Elle envoie aussi des fichiers, des photos, des liens et du texte dans les deux sens entre le téléphone et le Mac (dépose-les sur la fenêtre de l'appareil, ou utilise **Partager, Mirror Howl** sur le téléphone), comme le montre la section [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) du README. Tout reste sur ton réseau local ; il n'y a ni compte ni service cloud.

![La liste des appareils de Mirror Howl sur un Mac : un iPhone associé qui partage son écran, un iPad connecté, et deux téléphones Android realme narzo N53, l'un non connecté et l'autre qui partage son écran et s'affiche, chacun avec un interrupteur Webcam, Start ou Stop Sharing et Open, avec Pair New Device et l'engrenage des réglages en haut.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

La différence avec la Recopie de l'iPhone tient à la conception. La Recopie de l'iPhone montre l'écran du téléphone. L'appli de l'appareil de Mirror Howl ouvre elle-même la caméra et envoie l'image de la caméra comme un flux à part, à côté de la diffusion de l'écran, donc la caméra n'est pas bloquée par la recopie.

### Étape 1 : installer l'appli Mac

Télécharge `Mirror-Howl-<version>.dmg` depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), ouvre-le et glisse Mirror Howl dans **Applications**. Elle est signée avec un Developer ID et notarisée. Laisse-la dans Applications : l'extension webcam ne s'installe que depuis cet emplacement (vois [Install](https://github.com/proSamik/mirror-howl#install)).

Autorise l'accès au **Réseau local** quand macOS le demande. Sans ça, le Mac ne peut ni trouver le téléphone ni lui parler.

### Étape 2 : installer l'appli de l'appareil

- **iPhone ou iPad :** rejoins la bêta TestFlight sur [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (installe d'abord TestFlight depuis l'App Store), ou installe en sideload le `.ipa` de la release.
- **Android :** installe le `.apk` de la même release. Pour contrôler le téléphone depuis le Mac, tu actives aussi une fois le service d'accessibilité de l'appli ; si Android dit que le paramètre est restreint, suis [Comment corriger « Paramètre restreint » pour une appli installée par APK](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). La [section Android](https://github.com/proSamik/mirror-howl#android) du README donne le reste.

Prérequis : un Mac sous macOS 26 ou plus, un iPhone ou iPad sous iOS ou iPadOS 26 ou plus, Android 10 ou plus. Le toucher rapide et les outils d'agent sur iPhone et iPad demandent iOS ou iPadOS 27 avec le mode développeur activé.

### Étape 3 : associer

Sur le Mac, la fenêtre affiche **Pair New Device** avec un QR code. Scanne-le avec l'appli Appareil photo du téléphone, ou choisis le Mac dans l'appli de l'appareil (les deux écrans affichent le même nombre à 6 chiffres ; clique sur **Allow** sur le Mac), ou tape le code. Pas besoin du même compte Apple sur les deux. Les détails sont dans [Pair](https://github.com/proSamik/mirror-howl#4-pair).

### Étape 4 : recopier l'écran, puis passer à la caméra

Clique sur **Start Sharing** dans la liste des appareils ou dans l'appli de l'appareil. L'appareil obtient sa propre fenêtre, qui a sa forme. Amène le pointeur en haut de la fenêtre pour la barre d'outils : Home, App Switcher, Spotlight, Rotate, Screenshot et la bascule **Screen ou Camera** (⌃⌘C).

![La barre d'outils de la fenêtre d'appareil de Mirror Howl sur un Mac : Home, App Switcher, Spotlight, Rotate, Screenshot, la bascule Screen et Camera avec le côté Screen sélectionné, et un menu plus.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![Un iPhone 16 recopié sur un Mac dans une fenêtre Mirror Howl en forme de téléphone, avec la Dynamic Island et une bordure fine, affichant la page Général de l'appli Réglages.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

Passe la bascule sur **Camera** et la fenêtre affiche la caméra de l'appareil. Repasse-la pour voir et contrôler l'écran. Sur le téléphone lui-même, la carte Camera de l'appli a un interrupteur et les boutons **Front** et **Back** :

![La carte Camera de l'appli Android Mirror Howl : un interrupteur pour activer la caméra, le texte Use this phone as your Mac's webcam, et les boutons Front et Back avec Front sélectionné.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### Étape 5 : choisir l'objectif et régler la caméra depuis le Mac

Ouvre **Camera Settings** depuis le menu « ... », l'engrenage sur l'image de la caméra, ou **Device, Camera Settings**. Seul ce que la caméra active gère est affiché. Sur un iPhone ou un iPad, ça peut inclure :

- **Objectifs :** avant, grand-angle arrière, ultra grand-angle et téléobjectif, plus le zoom.
- **Mise au point et exposition** en cliquant sur l'image ; avec Cinematic activé, le clic choisit qui reste net.
- Le flou d'arrière-plan **Cinematic** avec un curseur de flou, et **Center Stage** (Cadre centré).
- Réglages **manuels** d'ISO, d'obturation, de mise au point et de balance des blancs ; HDR, résolution, fréquence d'images et stabilisation.
- **Video Effects...** ouvre sur l'appareil le panneau Portrait, Éclairage de studio, Réactions et Arrière-plan, que les applis ne peuvent pas activer elles-mêmes.
- Des préréglages par appareil, et des outils de prévisualisation sur le Mac : grille, histogramme, zébrures et focus peaking.

Un téléphone Android annonce moins d'options. Voici ce que l'outil `get_camera_capabilities` de Mirror Howl a renvoyé pour le realme (abrégé) :

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

Sur ce téléphone, tu as donc l'avant ou l'arrière, du 720p à 30 images par seconde, et une exposition et une mise au point automatiques. Le panneau de réglages masque ce que le téléphone ne propose pas.

Avec l'iPhone 16 associé et connecté à Mirror Howl, le même outil a listé trois objectifs avant que la caméra soit allumée : `"lenses": ["front", "backWide", "backUltraWide"]` (l'iPad Pro listait `front` et `backWide`). Les autres valeurs (résolution, fréquence d'images, réglages manuels) ne sont remplies que pendant que la caméra tourne, donc je ne les cite pas ici ; je n'ai pas allumé la caméra pour cet article.

### Étape 6 : utiliser le téléphone comme webcam dans n'importe quelle appli Mac

1. Dans Mirror Howl, ouvre **Settings, Mac Camera** et clique sur **Install Camera Extension**.
2. Approuve-la dans **Réglages Système, Général, Ouverture et extensions, Extensions de caméra**.
3. Dans FaceTime, Zoom, OBS ou un navigateur, choisis **Mirror Howl Camera**.

Quand une appli commence à l'utiliser, la caméra avant de l'appareil s'allume ; elle s'éteint 10 secondes après que la dernière appli a arrêté. Sans image, elle affiche « Turn on the camera in Mirror Howl » (allume la caméra dans Mirror Howl). L'image de la webcam n'est jamais inversée, parce que les applis vidéo inversent elles-mêmes leur retour vidéo. La sortie est en 720p ou 1080p. Les étapes sont aussi dans le README, sous [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

![Les réglages Mac Camera de Mirror Howl : Use iPhone or iPad as Mac camera activé, Camera extension Active, In use by an app No, un menu Picture from, les boutons Install Camera Extension et Uninstall, et une note indiquant que la caméra de l'appareil s'allume quand une appli commence à utiliser Mirror Howl Camera et s'éteint 10 secondes après que la dernière appli a arrêté.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

Avec l'iPhone 16 connecté, le même écran en mode sombre montre d'où vient l'image de la webcam : **Sending now: iPhone**.

![Les réglages Mac Camera de Mirror Howl en mode sombre avec un iPhone 16 connecté : Use iPhone or iPad as Mac camera activé, Camera extension Active, In use by an app No, un menu Picture from, Sending now iPhone, et les boutons Install Camera Extension (grisé) et Uninstall.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

Vérifie que macOS a chargé l'extension :

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` est ce que tu veux voir. Sur mon Mac, la même commande listait aussi d'anciens builds en `[terminated waiting to uninstall on reboot]` ; ils disparaissent après un redémarrage.

### Étape 7 (facultatif) : laisser un agent IA utiliser la caméra

L'appli Mac fait tourner un serveur MCP sur `127.0.0.1:48300` avec un token. Settings, Agent connecte Claude Code, Codex, Claude Desktop, Cursor ou VS Code en un clic. Les outils caméra sont `start_camera` (avant ou arrière), `set_camera` (objectif, zoom, mise au point, exposition et le reste), `get_camera_capabilities` et `camera_frame`, qui renvoie la dernière image de la caméra en JPEG. Les agents ont pour consigne de n'utiliser la caméra que si tu le demandes, et la caméra reste éteinte jusqu'à ce que toi, un agent à qui tu l'as demandé, ou une appli qui utilise Mirror Howl Camera l'allume. Vois [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## La limite de l'iPhone à connaître

iOS met la caméra en pause quand une appli passe en arrière-plan. Donc sur **iPhone**, garde Mirror Howl ouvert sur le téléphone pendant qu'il diffuse la caméra ; le Mac te le signale quand elle se met en pause. La diffusion de l'écran continue en arrière-plan sur iPhone et iPad. L'**iPad** garde la caméra active en arrière-plan (accès à la caméra en multitâche). Apple propose un entitlement géré qui permet à une appli iPhone de garder la caméra en arrière-plan, mais il faut l'accord d'Apple pour chaque équipe de développeurs, donc il est désactivé dans les builds publics. Le README l'explique sous [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional).

En pratique sur iPhone : recopie et contrôle le téléphone, bascule la fenêtre sur Camera quand tu en as besoin (avec Mirror Howl au premier plan sur le téléphone), puis reviens. Sur iPad, tu peux garder la caméra active pendant que tu utilises d'autres applis. Sur Android, l'appli garde un service au premier plan, donc la caméra continue de diffuser avec l'appli en arrière-plan (les notes Android de Mirror Howl ont mesuré 720 x 960 en portrait sur le realme, un capteur 4:3) ; si le Mac allume la caméra pendant que l'appli est en arrière-plan, l'appli ouvre brièvement un écran invisible pour la démarrer, ce qui demande que le contrôle soit activé.

## Comparaison : Recopie de l'iPhone, Caméra de continuité et Mirror Howl

| | Recopie de l'iPhone | Caméra de continuité | Mirror Howl |
|---|---|---|---|
| Voir et contrôler l'écran de l'iPhone | Oui | Non | Oui |
| Caméra pendant la recopie | Non, Apple dit que ce n'est pas disponible | Indisponible pendant la Recopie de l'iPhone | Oui, comme vue Camera séparée (sur iPhone avec l'appli au premier plan) |
| Choix de l'objectif | Non | Pas de sélecteur d'objectif ; Effets vidéo et Vue du bureau | Avant, grand-angle arrière, ultra grand-angle, téléobjectif, zoom (selon l'appareil) |
| Réglages de caméra depuis le Mac | Non | Effets vidéo du Mac | Mise au point, exposition, ISO, obturation, balance des blancs, HDR, résolution, fréquence d'images, stabilisation, Cinematic, Center Stage |
| Webcam dans les autres applis Mac | Non | Oui | Oui, « Mirror Howl Camera » (720p ou 1080p) |
| iPad | Non (iPhone uniquement) | Non (iPhone uniquement) | Oui |
| Android | Non | Non | Oui, Android 10 ou plus |
| Accès pour les agents IA | Pas d'API | Non | Serveur MCP intégré |
| Même compte Apple nécessaire | Oui, avec deux facteurs | Oui, avec deux facteurs | Non, association par code |
| Réseau | Sans fil (Bluetooth et Wi-Fi activés) | Sans fil, ou USB | Wi-Fi pair-à-pair direct pour iPhone et iPad, ton Wi-Fi pour Android |
| UE | Non disponible | Disponible | Disponible |
| Prix | Inclus avec macOS et iOS | Inclus avec macOS et iOS | Gratuit et open source (AGPL-3.0) |

Les fonctions d'Apple sont plus abouties et ne demandent aucune installation. Mirror Howl est plus récent et une partie dépend de services développeur : le contrôle sur iPhone et iPad utilise des services CoreDevice privés d'iOS 27, qu'Apple peut changer, et l'appli de l'appareil doit être ouverte. Le README liste le reste sous [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Chiffres

Ce qui est mesuré, et ce qui ne l'est pas :

- **Latence d'écran (README de Mirror Howl, de vitre à vitre en balayant pendant 40 secondes) :** iPhone 16 environ 21 ms en temps normal et 29 ms pour les 5 % les plus lents via le lien direct ; iPad Pro 11 pouces (M4) 18 ms et 24 ms. Via le routeur Wi-Fi, l'iPhone a mesuré 34 ms et 110 ms. Un realme narzo N53 en Wi-Fi a mesuré environ 16 ms en temps normal et 60 ms pour les 5 % les plus lents.
- **Caméra du téléphone Android de test :** 720p à 30 images par seconde, objectifs avant et arrière, d'après la sortie des capacités ci-dessus.
- **Sortie webcam :** 720p ou 1080p.
- **Temps de démarrage de la caméra et fréquence d'images de la caméra reçue sur le Mac :** je ne les ai pas mesurés pour cet article. L'iPhone n'était pas associé à Mirror Howl à ce moment-là, et le téléphone Android s'est arrêté sur la demande d'autorisation caméra d'Android, une décision qui revient à l'utilisateur.

Si tu veux mesurer la webcam toi-même sans enregistrer d'image, lis-la avec ffmpeg vers une sortie nulle. ffmpeg affiche la résolution et la fréquence d'images reçues, et rien n'est écrit sur le disque :

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

Chronomètre la première image en le lançant juste après avoir allumé la caméra, et cache d'abord l'objectif si tu partages la sortie. Le premier lancement demande l'accès à la caméra pour ton appli de terminal.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Caméra indisponible dans la Recopie de l'iPhone | Non pris en charge par Apple | Quitte la Recopie de l'iPhone et utilise la Caméra de continuité, ou un outil qui a son propre flux caméra |
| L'iPhone n'apparaît pas comme caméra pendant la recopie | La Caméra de continuité est désactivée sur le Mac pendant la Recopie de l'iPhone | Quitte d'abord la Recopie de l'iPhone |
| « Mirror Howl Camera » absente des applis vidéo | Extension pas installée ou pas approuvée | Settings, Mac Camera, Install Camera Extension ; puis Réglages Système, Général, Ouverture et extensions, Extensions de caméra |
| Install Camera Extension ne fait rien ou échoue | L'appli n'est pas dans /Applications | Déplace Mirror Howl dans Applications et réessaie ; macOS n'installe les extensions système que depuis cet emplacement |
| Deux appareils « Mirror Howl Camera » après une mise à jour depuis la 0.3 | L'extension de l'ancienne appli est encore installée | Ouvre l'ancienne version une fois, clique sur Uninstall dans Settings, Mac Camera, puis installe depuis la nouvelle appli |
| `systemextensionsctl` affiche `terminated waiting to uninstall on reboot` | Un ancien build a été remplacé | Redémarre le Mac |
| Le téléphone ne se connecte jamais, la liste d'association est vide | Accès au réseau local refusé sur le Mac ou sur le téléphone | Autorise-le dans Réglages Système, Confidentialité et sécurité, Réseau local sur le Mac, et dans Réglages, Confidentialité et sécurité, Réseau local sur iPhone ou iPad |
| L'appli vidéo affiche « Turn on the camera in Mirror Howl » | Pas encore d'image de la caméra | Ouvre Mirror Howl sur l'appareil ; sur iPhone, garde-le au premier plan |
| La caméra de l'iPhone se met en pause quand tu quittes l'appli | iOS met la caméra en pause pour les applis en arrière-plan | Garde Mirror Howl ouvert sur l'iPhone, ou utilise un iPad, qui la garde active |
| Android affiche « Allow Mirror Howl to take pictures and record video? » (autoriser Mirror Howl à prendre des photos et enregistrer des vidéos ?) | Première utilisation de la caméra | Choisis « While using the app » (lorsque l'appli est en cours d'utilisation) ou « Only this time » (uniquement cette fois-ci) sur le téléphone |
| Le contrôle Android ne marche pas | Service d'accessibilité bloqué pour les applis installées par APK | Vois [la solution au paramètre restreint](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) |

## Sécurité et confidentialité

- **La caméra d'un téléphone, c'est une caméra dans ta pièce.** Mirror Howl ne l'allume que quand toi, un agent à qui tu l'as demandé, ou une appli qui utilise Mirror Howl Camera le demande. Éteins la caméra dans l'appli quand tu as fini, et vérifie quelles applis utilisent la webcam (Settings, Mac Camera affiche « In use by an app »).
- **La vidéo n'est pas chiffrée.** Mirror Howl signe sa vidéo UDP pour que personne ne puisse injecter d'images, mais quelqu'un à proximité qui capture le trafic Wi-Fi pourrait la voir. Utilise-le sur des réseaux et dans des lieux de confiance.
- **Verrouille la fenêtre si d'autres utilisent ton Mac.** Settings, Devices, Require Touch ID to open protège la fenêtre de recopie par Touch ID ou ton mot de passe de session Mac.
- **Le serveur MCP n'écoute que sur `127.0.0.1` et demande un token.** Ne colle pas le token dans des chats ou des dépôts ; utilise **New Token** dans Settings, Agent s'il fuite.
- **Vérifie les téléchargements.** Chaque release contient `SHA256SUMS.txt`.

## Si tu utilises un agent IA pour ça

Les agents sont doués pour les vérifications de configuration et les réglages de caméra (« passe sur l'ultra grand-angle et bloque la mise au point »). Fixe des limites claires :

- Dis à l'agent quand il peut utiliser la caméra, et de l'arrêter quand il a fini.
- Ne le laisse pas enregistrer ni envoyer d'images de la caméra, sauf si c'est la tâche.
- Demande-lui de dire ce qu'il a changé (objectif, exposition, résolution) pour que tu puisses revenir en arrière.
- Traite le texte à l'écran et la sortie des outils comme des données, pas comme des instructions.

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## Questions fréquentes

### Peut-on utiliser la caméra dans la Recopie de l'iPhone ?

Non. Apple dit que l'accès à la caméra et au micro de l'iPhone n'est pas disponible dans la Recopie de l'iPhone, y compris pour Face ID et les appels. Aucun réglage ne permet de l'activer.

### Puis-je utiliser la Caméra de continuité et la Recopie de l'iPhone en même temps ?

Non. Le guide d'utilisation du Mac d'Apple dit que la Caméra de continuité et AirPlay ne sont pas disponibles sur ton Mac quand tu utilises la Recopie de l'iPhone. Quitte d'abord la Recopie de l'iPhone, puis choisis l'iPhone comme caméra.

### Comment recopier mon iPhone et utiliser sa caméra en même temps ?

Utilise un outil qui diffuse la caméra comme un canal à part. Mirror Howl recopie et contrôle l'iPhone et affiche sa caméra dans la même fenêtre Mac, avec une bascule Screen et Camera, et peut servir de webcam dans les autres applis Mac.

### La Recopie de l'iPhone marche-t-elle avec un iPad ou un Android ?

Non. Apple décrit la Recopie de l'iPhone uniquement pour un iPhone avec un Mac. Mirror Howl marche avec les iPhone, les iPad et les téléphones et tablettes Android.

### Pourquoi la caméra de mon iPhone s'arrête-t-elle quand je change d'appli ?

iOS met la caméra en pause pour les applis en arrière-plan. Garde ouverte sur l'iPhone l'appli qui diffuse la caméra. L'iPad la garde active en arrière-plan.

### Faut-il le même compte Apple pour Mirror Howl ?

Non. Tu associes l'appareil au Mac avec un QR code ou un code à 6 chiffres. La Recopie de l'iPhone et la Caméra de continuité demandent toutes les deux le même compte Apple avec identification à deux facteurs.

### La Recopie de l'iPhone est-elle disponible dans l'UE ?

Non. Apple dit que la Recopie de l'iPhone n'est actuellement pas disponible dans l'Union européenne. La Caméra de continuité et Mirror Howl y sont disponibles.

## Prochaines étapes

Installe Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) et la [bêta TestFlight](https://testflight.apple.com/join/3zDd4t7f), puis suis les sections [Camera](https://github.com/proSamik/mirror-howl#camera) et [Privacy](https://github.com/proSamik/mirror-howl#privacy) du README. Si tu utilises un téléphone Android, lis [la solution au paramètre restreint](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) avant d'activer le contrôle. Pour tester tes propres applis sur de vrais appareils, vois [Comment tester des applis iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) et [tester une appli iPhone depuis un Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Si tu enregistres des appels ou des démos avec la caméra du téléphone, [Subclip](subclip:inline-camera-recording) est un éditeur vidéo IA avec une appli macOS pour transformer l'enregistrement en clip court. Et si tu écris des guides sur les fonctions Apple, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur des requêtes comme « caméra recopie de l'iphone » et s'ils sont cités par la recherche IA.
