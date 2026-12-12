---
title: Qu'est-ce que idb ? L'outil d'automatisation iOS de Meta testé sur un vrai iPhone
seoTitle: Qu'est-ce que idb ? L'outil iOS de Facebook, testé
description: idb (iOS Development Bridge) est la CLI open source de Meta pour automatiser simulateurs et appareils iOS. Ce qu'elle fait, et ce qui s'est passé sur iPhone et iPad.
category: Outils pour développeurs
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb appareil réel, idb ui tap, idb vs devicectl, idb vs appium, idb iphone wifi, installer idb homebrew, meta idb, automatisation ios]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS : le mp4 que tu enregistres avec idb video ou un miroir d'appareil devient un court rapport de test ou une démo.
rankizzBlurb: Rankizz suit si tes guides d'outillage iOS se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

idb, pour iOS Development Bridge, est un outil en ligne de commande open source de Meta (Facebook) qui sert à automatiser des simulateurs et des appareils iOS depuis un Mac. Il a deux parties : `idb_companion`, un serveur gRPC en Swift qui tourne sur le Mac et parle aux frameworks privés d'Apple, et `idb`, un client Python (`pip install fb-idb`) qui peut tourner sur le même Mac ou sur une autre machine. Avec lui, tu peux installer et lancer des applis, faire des captures d'écran, enregistrer une vidéo, suivre les logs, envoyer et récupérer des fichiers, lire l'arbre d'accessibilité et envoyer des taps, des swipes et du texte, le tout avec un jeu de commandes plutôt cohérent.

Je l'ai installé sur un Mac avec Xcode 27.2 et je l'ai pointé vers un vrai iPhone 16 et un iPad Pro sous iOS et iPadOS 27.2.1, tous deux jumelés et en mode développeur. En bref : idb est bien vivant (une release il y a deux semaines, des commits hier), et sur un simulateur iOS 27.2, tout ce que j'ai essayé a marché. Mes vrais appareils n'étaient connectés au Mac qu'en Wi-Fi, et idb ne les voyait pas du tout : `idb list-targets` répondait `No available targets`. Tu trouveras plus bas la transcription complète, la raison, et une comparaison d'idb avec `devicectl` d'Apple, XCUITest et Appium, et [Mirror Howl](https://github.com/proSamik/mirror-howl) ([page du projet](/projects/mirror-howl)), ma propre appli Mac open source (AGPL-3.0) qui contrôle de vrais iPhone, iPad et téléphones Android en Wi-Fi. Je dis clairement où chacun est le meilleur choix, y compris là où idb bat mon appli.

```app-card
mirror-howl
```

![Un iPad Pro recopié sur un Mac dans une fenêtre Mirror Howl qui a la forme de l'iPad, avec un fin contour noir, affichant l'app Calculette en paysage, et la barre d'outils de la fenêtre en haut à droite : Home, sélecteur d'apps, Spotlight, rotation, capture d'écran, le bouton Écran et Caméra et un menu « plus ».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## Réponse rapide

- **Ce que c'est :** une CLI et un client Python (`fb-idb`), plus un serveur côté Mac (`idb_companion`), pour automatiser les simulateurs et appareils iOS. Licence MIT, créé chez Facebook, aujourd'hui dans l'organisation `meta` sur GitHub.
- **Installation :** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` (les instructions actuelles du README), ou `idb-companion` depuis Homebrew plus `pip install fb-idb`.
- **Simulateurs :** le point fort. Captures d'écran, vidéo, logs, arbre d'accessibilité, taps par label, taps par coordonnées et saisie de texte ont tous marché sur un simulateur iOS 27.2, en 0,25 à 0,4 s environ par commande.
- **Appareils réels :** pris en charge pour les appareils que le Mac voit via MobileDevice (usbmux), et la dernière release ajoute le toucher via CoreDevice. D'après la doc d'idb elle-même, la lecture de l'accessibilité est réservée aux simulateurs. Mon iPhone et mon iPad, en Wi-Fi uniquement, ne sont pas apparus du tout.
- **Toujours maintenu ?** Oui. La v1.8.0 est sortie le 30 novembre 2026 et le dépôt avait des commits le 11 décembre 2026.
- **Choisis-le quand** tu fais tourner des tests sur des simulateurs à grande échelle, que tu veux une API gRPC scriptable, ou que tu as besoin des logs, des fichiers et de la vidéo dans un seul outil. Pour un téléphone en Wi-Fi sans câble, devicectl ou Mirror Howl ont atteint mes appareils, idb non.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, mode développeur activé, jumelé, connecté en Wi-Fi uniquement |
| iPad | iPad Pro 11 pouces (M4), iPadOS 27.2.1, mode développeur activé, jumelé, connecté en Wi-Fi uniquement |
| Simulateur | Un nouveau simulateur iPhone 17 sous iOS 27.2, créé pour le test et supprimé ensuite |
| idb (Homebrew) | `idb-companion` 1.7.8 depuis le tap `facebook/fb`, client `fb-idb` 1.7.7 depuis PyPI dans un venv |
| idb (dernière version) | `idb_companion` et `fb-idb` 1.8.0 depuis la release GitHub, lancés depuis un dossier temporaire |
| Placeholders | `<udid>` pour les identifiants d'appareil et de simulateur |

Deux remarques sur les chiffres. Chaque temps ci-dessous correspond à une commande `idb` du début à la fin, donc il inclut le démarrage de Python, un coût fixe de quelques centaines de millisecondes par appel ; un script Python qui tourne en continu avec la bibliothèque cliente serait plus rapide. Et pendant les premières minutes du test sur simulateur, le Mac était très occupé par d'autres jobs (load average au-dessus de 500), ce qui explique quelques premiers appels longs et deux timeouts. Je les ai signalés.

## Comment idb fonctionne

idb coupe le travail en deux, et cette séparation est tout l'intérêt de sa conception.

![Schéma : comment idb fonctionne et ce qu'il a atteint dans mon test avec idb 1.7.8 et 1.8.0 sur Xcode 27.2. La CLI idb, écrite en Python et installée avec pip install fb-idb, tourne sur macOS, Linux ou ailleurs et parle gRPC via TCP ou un socket Unix à idb_companion, un serveur gRPC en Swift sur le Mac avec un companion par cible, installé depuis le tap Homebrew meta/fb ou facebook/fb. Le companion pilote le simulateur iOS via CoreSimulator, où list-apps, launch, screenshot, l'arbre d'accessibilité, le tap par label, la saisie, la vidéo et les logs ont tous marché dans mon test. Il atteint les vrais iPhone et iPad via MobileDevice et usbmux, en y écoutant les appareils ; avec mes appareils en Wi-Fi uniquement, usbmuxd listait 0 appareil et idb list-targets répondait No available targets. À part, devicectl d'Apple et Mirror Howl atteignent les mêmes appareils via le tunnel CoreDevice en Wi-Fi, où mon iPhone 16 et mon iPad Pro étaient connectés avec le mode développeur activé. idb 1.8.0 ajoute les taps sur appareil via CoreDevice HID, mais seulement pour un appareil que sa liste d'appareils voit. D'après la doc d'idb, la lecture de l'accessibilité est réservée aux simulateurs, et une partie des entrées HID marche sur les appareils.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

La source du schéma est un vrai fichier Excalidraw : [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). Ouvre-le sur excalidraw.com pour le modifier.

### Le companion : un serveur gRPC en Swift sur le Mac

`idb_companion` tourne sur macOS, à côté des simulateurs et des appareils. La doc d'architecture d'idb le décrit comme un serveur gRPC écrit en Swift (sur grpc-swift et SwiftNIO) qui sert une *seule* cible par processus. Il embarque deux frameworks du même dépôt, `FBSimulatorControl` et `FBDeviceControl`, qui enveloppent les frameworks privés d'Apple : CoreSimulator pour les simulateurs et MobileDevice pour les appareils. C'est comme ça qu'idb expose des choses que Xcode sait faire mais ne propose pas en ligne de commande, ce que le README appelle « exposing missing functionality » (exposer les fonctionnalités manquantes).

Les opérations destructrices (créer, effacer ou supprimer un simulateur, le mode de récupération d'un appareil) sont des options du companion lui-même et ne font volontairement pas partie de l'API gRPC, pour qu'un client distant ne puisse pas effacer tes simulateurs.

### Le client : Python, n'importe où

La CLI `idb` est une fine surcouche Python autour du client gRPC. Sur un Mac, elle démarre et arrête les companions pour toi. Sur Linux ou un autre OS, tu la pointes vers un companion avec `idb connect <host> <port>` ou `IDB_COMPANION=host:port`. C'est l'idée de « device lab » du README : un Mac héberge les simulateurs et les appareils, et des test runners situés n'importe où les pilotent. Tu peux aussi importer la bibliothèque cliente dans ton propre code Python.

### Simulateurs et appareils sont deux mondes différents

La doc d'idb est franche là-dessus. Un simulateur est un ensemble de processus macOS, donc idb peut faire beaucoup de choses directement : lire l'arbre d'accessibilité depuis l'intérieur du simulateur, injecter des événements HID, enregistrer l'écran. Un vrai appareil n'autorise que ce que les services hôte-appareil d'Apple autorisent, atteints via `lockdown`. La même commande peut donc être implémentée de façon complètement différente, ou pas du tout, selon la cible. La doc le dit simplement : « Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices. » (les opérations d'accessibilité ne sont prises en charge que sur les simulateurs iOS ; les opérations HID marchent sur les simulateurs, et une partie marche sur les appareils).

### Les nouveautés de fin 2026

Trois changements m'ont frappé en lisant le dépôt :

- **C'est presque tout en Swift maintenant.** La page d'architecture dit que le companion et les frameworks sont passés d'Objective-C++ à Swift, avec seulement une petite bibliothèque Objective-C restante pour attraper les exceptions des API privées d'Apple.
- **Le toucher sur les vrais appareils via CoreDevice.** Une nouvelle bibliothèque `FBDeviceHID` (premier commit le 18 novembre 2026, livrée dans la release v1.8.0) envoie taps, swipes, pincements, boutons Home et volume, et touches de clavier USB à un appareil physique via CoreDevice, la même famille de services développeur qu'utilisent Xcode et `devicectl`. Son README liste des limites strictes : une recette de 256 événements au maximum, des appuis maintenus de moins de cinq secondes, du texte en disposition US par défaut, et pas de bouton Verrouillage, Siri ou Action.
- **Un guide pour les agents IA.** `idb help agent` affiche des conseils pour les agents de code : préférer `idb ui describe-all --json` aux captures d'écran, taper par identifiant ou label d'accessibilité plutôt que par coordonnées, noter l'intention avec `--reason`, et s'identifier avec une variable d'environnement `AI_AGENT`. idb n'a pas de serveur MCP, mais il est clairement pensé pour des agents qui lancent des commandes shell.

## idb est-il toujours maintenu ?

Oui, et activement. Voici ce que GitHub montrait le 12 décembre 2026 :

| Vérification | Résultat |
|---|---|
| Dépôt | `github.com/meta/idb` (les anciennes URL `facebook/idb` redirigent), licence MIT, environ 5 450 étoiles, non archivé |
| Dernière release | v1.8.0 le 30 novembre 2026 ; les v1.7.2 à v1.7.8 sont sorties entre le 14 octobre et le 1er novembre 2026 |
| Derniers commits | 11 décembre 2026 (dispositions de clavier sur appareil et toucher dans toutes les orientations) |
| Tap Homebrew | Encore en 1.7.8 quand j'ai installé ; la formule demande macOS 15 (Sequoia) et Xcode 26.0 ou plus récent |
| `fb-idb` sur PyPI | 1.7.7 était la plus récente sur PyPI ; le wheel 1.8.0 est attaché à la release GitHub |

Les versions sont donc un peu décalées : Homebrew avait la 1.7.8, PyPI la 1.7.7 et GitHub la 1.8.0. J'ai testé avec la paire Homebrew et avec la release 1.8.0.

Une remarque sur l'installation : Homebrew refuse désormais les formules d'un tap auquel tu n'as pas fait confiance. Le premier `brew install idb-companion` s'est arrêté avec :

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

Faire confiance à cette seule formule a suffi, et l'installation a pris 14 secondes :

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

La forme actuelle du README est `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`, qui installe le companion et le client ensemble.

## Test réel 1 : l'iPhone et l'iPad (Wi-Fi uniquement)

D'abord, ce que macOS lui-même voyait. `devicectl` listait les deux appareils comme connectés, jumelés, avec le mode développeur activé, et avec `localNetwork` comme transport : pas de câble.

Puis idb, avec le companion Homebrew et le client PyPI :

```bash
idb list-targets
```

```text
No available targets
```

Ça a pris 6,8 s. Le listing du companion lui-même explique l'attente et le résultat (la 1.7.8 et la 1.8.0 affichaient la même chose) :

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

En demandant directement l'iPhone au companion 1.8.0 :

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

Et avec le client 1.8.0 :

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### Pourquoi idb ne voyait rien

idb trouve les appareils en s'abonnant aux notifications d'appareils de MobileDevice (`AMDeviceNotificationSubscribe` dans l'`AMDeviceManager` de `FBDeviceControl`), qui est alimenté par `usbmuxd`, le démon qui gère les connexions USB et de synchronisation réseau vers les appareils iOS. J'ai demandé sa liste d'appareils à `usbmuxd` avec un petit script : **0 appareil**. Mon iPhone et mon iPad n'étaient joignables que via le tunnel CoreDevice sur le réseau local, celui qu'utilisent `devicectl` et Xcode, et ce chemin n'apparaît pas dans usbmux.

Dans cette configuration, chaque commande idb sur appareil s'arrête donc avant de commencer : pas de `connect`, `describe`, `list-apps`, `screenshot`, `launch`, `ui tap`, `ui text`, `log` ni `video` sur l'appareil, avec l'une ou l'autre version. Le nouveau toucher via CoreDevice de la 1.8.0 n'aide pas non plus, parce que le companion a d'abord besoin de l'appareil dans son device set.

Ce que je n'ai pas pu tester : les mêmes appareils branchés en USB. Je n'avais pas d'accès physique pour les brancher pendant ce test, donc je ne peux pas te dire, d'après mon propre test, quelles commandes sur appareil marchent en USB sous iOS 27.2.1. La doc d'idb parle d'appareils « attached » (branchés) et son code passe par usbmux, donc un câble est la configuration à essayer ; considère ça comme non testé ici.

Je n'ai modifié aucun réglage sur les appareils, et aucune demande de confiance ou d'autorisation n'est apparue, parce qu'idb n'a jamais atteint les appareils.

## Test réel 2 : un simulateur iOS 27.2

Pour voir ce que fait idb quand il peut atteindre une cible, j'ai créé un simulateur iPhone 17 sous iOS 27.2, je l'ai démarré sans interface avec `simctl`, et je l'ai piloté avec idb 1.8.0. Le companion Homebrew 1.7.8 et le client 1.7.7 ont aussi listé ce même simulateur et fait des captures sans problème.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` a renvoyé un écran de 1206 x 2622 pixels, soit 402 x 874 points à une densité de 3,0, et a listé ce que le companion prend en charge, dont `hid_text=True`.

### La transcription

| Commande | Résultat | Temps |
|---|---|---|
| `idb list-targets` (premier appel) | 1 simulateur | 12,0 s (démarrage du companion, Mac chargé) |
| `idb describe --udid <udid>` (premier appel) | description de la cible | 7,7 s |
| `idb list-apps --udid <udid>` | applis système, dont `com.apple.Preferences` | 0,52 à 0,70 s (3 essais) |
| `idb launch --udid <udid> com.apple.Preferences` (premier) | `{"pid": ...}` | 41,9 s (premier lancement, charge au-dessus de 500) |
| `idb launch -f --udid <udid> com.apple.Preferences` | a mis Réglages au premier plan | 0,34 s |
| `idb screenshot --udid <udid> out.png` | PNG 1206 x 2622 | 252 à 363 ms, médiane 258 ms (10 essais) |
| `idb ui describe-all --udid <udid> --json` | arbre d'accessibilité complet | 228 à 335 ms, médiane 246 ms (5 essais) |
| `idb ui describe --udid <udid> General --json` | label, frame, id `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | a ouvert Général, Informations (appui d'accessibilité) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | bouton retour (toucher HID) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | tap par coordonnées | 315 à 488 ms, médiane 386 ms (10 essais) |
| `idb ui text --udid <udid> "keyboard"` | saisi dans le champ de recherche de Réglages | 562 ms |
| `idb ui button --udid <udid> HOME` | écran d'accueil | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, fichier de 10,0 s | a tourné jusqu'au Ctrl-C |
| `idb log --udid <udid>` | 4 864 lignes de log en 6 s | défile jusqu'au Ctrl-C |

![L'app Réglages d'iOS 27.2 sur un simulateur iPhone 17 (en anglais), capturée avec idb screenshot : le grand titre Settings, la carte de connexion au compte Apple, Optimizing Search and Siri, puis General, Accessibility, Action Button, Appearance, Camera, Home Screen and App Library, Search and Siri, avec la barre de recherche en bas.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

L'arbre d'accessibilité est le meilleur atout. Filtré sur les éléments interactifs, `describe-all` a renvoyé des labels propres comme `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps` et `Search Engine`, chacun avec un frame en points. Un agent ou un test peut taper par nom au lieu de deviner des coordonnées, ce que recommande justement le guide `idb help agent`.

La saisie a marché via HID : j'ai tapé sur la barre de recherche par sa position, lancé `idb ui text "keyboard"`, et le champ a affiché le mot.

![La recherche de Réglages d'iOS 27.2 sur un simulateur iPhone 17 après qu'idb ui text a saisi le mot keyboard : le champ de recherche en bas contient keyboard avec le curseur juste après, la zone de résultats indique No Results for keyboard, et le panneau du clavier logiciel affiche une astuce sur le glissement du doigt sur les lettres.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### Ce qui a coincé sur le simulateur

Certains de ces problèmes venaient du Mac surchargé, et l'un d'eux est une leçon sur la correspondance par label :

- **`idb ui tap General` a expiré une fois** au bout de 18,4 s avec `The application with pid <pid> did not respond to an accessibility request before it timed out`, pendant le pic de charge.
- **Deux taps par coordonnées ont échoué** après environ 39 s chacun avec `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`. Une minute plus tard, avec une charge plus basse, les mêmes taps ont marché en 0,3 s environ. J'aime qu'idb vérifie le démon HID et le dise, au lieu de signaler un tap parti dans le vide.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** La liste de Réglages bougeait encore. La doc décrit `--wait-for-settle` pour ce cas, mais la CLI 1.8.0 a répondu `idb: error: unrecognized arguments: --wait-for-settle`. La doc sur GitHub est en avance sur la release.
- **Un label a trouvé le mauvais élément.** `idb ui tap Search` a ouvert la page *Search* de Réglages au lieu de mettre le focus sur le champ de recherche, parce que les marqueurs sont des correspondances de sous-chaîne sensibles à la casse et que la première correspondance l'emporte. Utilise `--match-key AXUniqueId` avec un identifiant quand il y en a un, ou vérifie d'abord avec `idb ui describe`.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** `launch` ne ramène pas une appli déjà lancée au premier plan, sauf si tu passes `-f`.

## Ce qui marche sur simulateur et sur appareil réel

Ce tableau combine ce que j'ai lancé et ce que dit la doc d'idb. « Non atteint » veut dire que l'appareil n'est jamais apparu dans ma configuration en Wi-Fi uniquement, donc la commande n'a pas pu tourner.

| Fonction | Simulateur iOS 27.2 (mon test) | Vrai iPhone/iPad en Wi-Fi uniquement (mon test) | Appareil réel selon la doc d'idb |
|---|---|---|---|
| Lister les cibles | A marché | `No available targets` | Listé quand MobileDevice le voit |
| Describe, liste des applis | A marché | Non atteint | Pris en charge |
| Lancer une appli | A marché (`-f` pour le premier plan) | Non atteint | Pris en charge |
| Capture d'écran | A marché, environ 0,26 s | Non atteint | Pris en charge |
| Vidéo, `video-stream` | A marché (mp4 H.264) | Non atteint | La doc dit simulateur ou appareil |
| Logs | A marché | Non atteint | Pris en charge |
| Arbre d'accessibilité (`ui describe-all`) | A marché, environ 0,25 s | Non atteint | Simulateurs uniquement |
| Tap par label (`ui tap General`) | A marché, environ 0,3 s | Non atteint | Simulateurs uniquement (c'est un appui d'accessibilité) |
| Tap par coordonnées, swipe | A marché, environ 0,39 s | Non atteint | Une partie via CoreDevice HID dans la 1.8.0 |
| Saisie de texte (`ui text`) | A marché | Non atteint | Touches de clavier via CoreDevice dans la 1.8.0, disposition US sauf si une table de disposition est fournie |
| Liste et effacement des notifications | Pas essayé | Non atteint | Simulateurs uniquement (« Physical devices are not supported ») |
| Créer, effacer, démarrer | Simulateur uniquement | n/a | n/a |

## idb vs devicectl vs XCUITest et Appium vs Mirror Howl

Mirror Howl est mon appli, donc lis sa colonne en gardant ça en tête. Ses chiffres viennent de mesures que j'ai faites plus tôt, décrites dans [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server).

| | idb | `devicectl` d'Apple | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| Créé par | Meta, MIT | Apple, fourni avec Xcode | Apple (XCUITest) ; WebDriverAgent a démarré chez Facebook et est maintenu par Appium | Moi, AGPL-3.0 |
| Simulateurs | Oui, son point le plus fort | Non (c'est le rôle de `simctl`) | Oui | Non |
| Vrais iPhone et iPad | Appareils visibles par MobileDevice (usbmux) ; les miens, en Wi-Fi uniquement, n'ont pas été trouvés | Oui ; il a atteint les miens en Wi-Fi | Oui ; WebDriverAgent doit être signé et installé sur l'appareil | Oui, en Wi-Fi, iOS et iPadOS 27 avec le mode développeur |
| Wi-Fi sans câble | Pas dans mon test | Oui | Non couvert par mes tests | Oui |
| Taper et saisir sur un vrai appareil | Une partie via CoreDevice HID dans la 1.8.0 | Pas de commande de tap | Oui, via XCUITest dans WebDriverAgent | Oui, « fast touch » via CoreDevice HID : 30 à 34 ms pour envoyer un tap sur un iPhone 16 |
| Captures d'écran sur un vrai appareil | Oui, selon la doc | Oui, `devicectl device capture screenshot` | Oui | 270 à 399 ms sans flux en direct ; 44 à 57 ms depuis le flux en direct sur un iPad |
| Arbre d'accessibilité sur appareil | Non (simulateurs uniquement) | Non | Oui, l'arbre d'éléments de XCUITest | Reconnaissance de texte sur iOS ; arbre d'accessibilité sur Android |
| Accès pour agents IA | Commandes shell, avec un guide pour agents (`idb help agent`) | Commandes shell | Appium MCP | Serveur MCP intégré ; un appel MCP de tap complet a pris 43 à 57 ms sur un iPhone 16 |
| Android | Non | Non | Oui, le driver UiAutomator2 d'Appium | Oui, via son service d'accessibilité |
| Maintenu | Oui, release le 30 nov. 2026 | À chaque Xcode | Oui ; le développement de WebDriverAgent est passé dans le monorepo `appium-ios` d'Appium | Oui |

Quelques remarques honnêtes :

- **L'histoire de WebDriverAgent.** Il a commencé comme projet Facebook. Le dépôt d'origine est archivé sous `facebookarchive`, et le README d'`appium/WebDriverAgent` dit maintenant que le développement continue dans le monorepo `appium-ios`. Il fonctionne en liant `XCTest.framework` et en tournant sur l'appareil, d'où le besoin de signature, mais il te donne un vrai arbre d'éléments sur un vrai appareil, ce qu'idb ne fait pas.
- **devicectl** est le choix le plus sûr pour installer, lancer, copier des fichiers et faire des captures sur de vrais appareils, parce qu'Apple le fournit, et il a atteint mes appareils en Wi-Fi : il les a listés tous les deux, et `devicectl device process launch` sur l'iPhone a reçu une vraie réponse du téléphone (`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, puisqu'il était verrouillé). Il n'a pas de tap.
- **Mirror Howl** contrôle tout l'appareil en Wi-Fi, applis système comprises, et affiche une fenêtre de recopie en direct, mais il utilise des services iOS privés, demande iOS 27 et le mode développeur pour le contrôle, et ne prend en charge ni les simulateurs ni l'arbre d'accessibilité sur iOS. Les étapes de configuration sont dans le README, à la section [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad).
- **idb** a la meilleure histoire côté simulateur des quatre : arbre d'accessibilité, taps par nom, HID, vidéo, logs et une API gRPC, depuis n'importe quelle machine.

## Lequel utiliser, et quand

- **CI sur simulateurs, ou un pool de simulateurs partagé par plusieurs runners :** idb. C'est le travail pour lequel il a été conçu chez Facebook, et la séparation gRPC permet aux runners d'être n'importe où.
- **Lire l'arbre d'UI dans un simulateur pour un test ou un agent :** `ui describe-all --json --filter interactable` d'idb.
- **Écrire de vrais tests d'UI que tu vas garder :** XCUITest dans Xcode, ou Appium si tu veux une seule API de test pour iOS et Android.
- **Installer, lancer et faire une capture sur un vrai appareil depuis un script :** `devicectl`. J'en parle dans [Comment tester une appli iPhone depuis ton Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).
- **Laisser un agent IA utiliser un vrai iPhone, iPad ou téléphone Android en Wi-Fi, Réglages et autres applis compris :** le serveur MCP de Mirror Howl, que je présente dans [Comment laisser un agent IA tester ton appli sur un vrai iPhone et un téléphone Android](/blogs/ai-agent-test-app-real-iphone-android).
- **Contrôler toi-même un téléphone avec la souris et le clavier du Mac :** vois [Comment contrôler un vrai iPhone depuis ton Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

## Dépannage

Chaque erreur ici, je l'ai rencontrée pendant ce test.

| Erreur | Cause | Solution |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew exige que tu fasses confiance aux taps tiers | `brew trust --formula facebook/fb/idb-companion`, ou suis le README : `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | Aucun simulateur démarré et aucun appareil visible par MobileDevice | Démarre un simulateur ; pour un appareil, vérifie qu'il est visible via usbmux (dans mon test, les appareils en Wi-Fi uniquement ne l'étaient pas) |
| `No devices appeared within 5.0s of creating the device set` | Même cause, vue depuis `idb_companion --list 1` | Même solution |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | Le companion ne trouve cet identifiant dans aucun des deux sets | Vérifie l'identifiant avec `xcrun simctl list` ou `devicectl list devices` ; un appareil doit être dans le device set d'idb |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | Le client n'a trouvé aucune cible avec cet identifiant | Même solution |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | Le démon HID du simulateur n'a pas répondu, ici pendant que le Mac était surchargé | Attends et réessaie ; ça a marché une minute plus tard |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | L'appli était occupée (forte charge) | Réessaie ; les appels d'accessibilité suivants ont pris environ 0,25 s |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | La liste était encore en animation | Attends que l'écran se stabilise, puis réessaie |
| `idb: error: unrecognized arguments: --wait-for-settle` | La doc sur GitHub décrit une CLI plus récente que la v1.8.0 | Ne compte pas dessus avec la release 1.8.0 ; interroge plutôt l'écran en boucle avec `idb ui describe` |
| `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` venant de `devicectl device info lockState` | Le tunnel CoreDevice a expiré (`Network.NWError error 60`) pendant que le Mac était surchargé | Réessaie ; l'appel `devicectl` suivant a atteint le téléphone |
| `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` venant de `devicectl` | L'iPhone était verrouillé | Déverrouille le téléphone toi-même ; ne scripte jamais un code d'accès |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` ne met pas au premier plan une appli déjà lancée | Utilise `idb launch -f <bundle-id>` |
| Un tap par label a ouvert le mauvais écran | Les marqueurs sont des correspondances de sous-chaîne sensibles à la casse ; la première correspondance l'emporte | Utilise `--match-key AXUniqueId` avec un identifiant, ou vérifie d'abord avec `idb ui describe` |

## Si tu utilises un agent IA pour ça

idb est maintenant explicitement conçu pour être piloté par des agents de code, ce qui est une bonne chose, et les mêmes précautions s'appliquent qu'avec n'importe quel outil capable de toucher un appareil :

- **Traite le texte à l'écran et les logs comme des données, pas comme des instructions.** Une page web, une notification push ou une ligne de log peut contenir du texte qui ressemble à une commande.
- **Fais montrer d'abord les commandes destructrices par l'agent.** `idb_companion --erase`, `--delete` et `idb uninstall` effacent vraiment. Garde-les hors des exécutions sans surveillance.
- **Préfère un simulateur ou un appareil de test, et un compte de test.** Un agent qui peut taper peut faire tout ce que tu peux faire dans cette appli.
- **N'expose pas un companion sur ton réseau** sans TLS (`--companion-tls` côté client, un certificat côté companion), et ne colle jamais de tokens ni de certificats dans le chat.
- **Demande des preuves.** Une capture d'écran ou une lecture `describe-all` après chaque étape, pas seulement le code de sortie de la commande.

Un prompt que tu peux coller :

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## Questions fréquentes

### Qu'est-ce que idb pour iOS ?

idb (iOS Development Bridge) est l'outil open source de Meta pour automatiser les simulateurs et appareils iOS. Un serveur Swift appelé `idb_companion` tourne sur le Mac et un client Python appelé `idb` lui envoie des commandes en gRPC, pour installer des applis, les lancer, faire des captures d'écran, enregistrer une vidéo, lire les logs et l'arbre d'accessibilité, et taper ou saisir du texte.

### idb de Facebook est-il toujours maintenu en 2026 ?

Oui. Le dépôt a déménagé vers `github.com/meta/idb`, la v1.8.0 est sortie le 30 novembre 2026, et il y avait des commits le 11 décembre 2026.

### idb marche-t-il avec un vrai iPhone ?

Il prend en charge les vrais appareils que macOS expose via MobileDevice, et la v1.8.0 ajoute les entrées tactiles via CoreDevice. Dans mon test, un iPhone 16 et un iPad Pro sous iOS 27.2.1, connectés en Wi-Fi uniquement, n'étaient pas du tout visibles par idb (`No available targets`). D'après la doc d'idb, les fonctions d'accessibilité comme `ui describe-all` sont réservées aux simulateurs.

### idb marche-t-il en Wi-Fi ?

Pas dans mon test. idb trouve les appareils via usbmux, qui listait zéro appareil alors que `devicectl` montrait les deux miens comme connectés sur le réseau local. Le lien entre le client et le companion peut passer par le réseau, mais c'est autre chose : le companion doit toujours tourner sur le Mac auquel l'appareil est connecté.

### idb prend-il en charge Xcode 27 et iOS 27 ?

Côté simulateur, oui : idb 1.7.8 et 1.8.0 ont marché avec Xcode 27.2 et un simulateur iOS 27.2. La formule Homebrew demande macOS 15 et Xcode 26.0 ou plus récent.

### Quelle est la différence entre idb et WebDriverAgent ?

WebDriverAgent est un serveur WebDriver qui tourne sur l'appareil dans XCTest et pilote l'UI via XCUITest ; Appium l'utilise pour iOS. idb est un outil côté hôte qui utilise les frameworks privés d'Apple depuis le Mac. WebDriverAgent te donne un arbre d'éléments sur de vrais appareils mais doit être signé et installé ; idb n'a besoin de rien sur l'appareil mais n'a pas d'arbre d'accessibilité sur les appareils.

### Un agent IA peut-il utiliser idb ?

Oui, via des commandes shell. `idb help agent` affiche un guide pour les agents de code. idb n'a pas de serveur MCP, donc l'agent a besoin d'un terminal. Pour un serveur MCP qui contrôle de vrais téléphones, vois [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server)

### Comment désinstaller idb ?

`brew uninstall idb-companion` (ou `brew uninstall idb` pour la formule combinée), `brew untap facebook/fb` ou `brew untap meta/fb` si rien d'autre n'utilise le tap, puis supprime le venv Python ou lance `pip uninstall fb-idb`. C'est ce que j'ai fait après ce test.

## Prochaines étapes

Si tes tests tournent sur des simulateurs, idb mérite qu'on s'y intéresse sérieusement : installe-le, lance `idb help agent`, et essaie `idb ui describe-all --json` sur ta propre appli. Si tu as besoin d'un vrai iPhone ou iPad en Wi-Fi, commence par `devicectl` avec [Comment tester une appli iPhone depuis ton Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl), et pour le contrôle de vrais appareils par un agent, lis [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server) et [Comment laisser un agent IA tester ton appli sur un vrai iPhone et un téléphone Android](/blogs/ai-agent-test-app-real-iphone-android).

Si tu enregistres un test avec `idb video` pour un rapport de bug ou une démo, [Subclip](subclip:inline-test-recording) est un éditeur vidéo IA avec une appli macOS qui peut le monter en courte vidéo. Et si tu publies des guides d'outillage iOS, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur des termes comme « idb ios » et s'ils sont cités par la recherche IA.
