---
title: Les meilleures façons de recopier et contrôler un téléphone Android depuis un Mac
seoTitle: Recopier et contrôler un Android depuis un Mac : les options
description: scrcpy, Vysor, AirDroid Cast et Mirror Howl comparés pour recopier un Android sur Mac : débogage USB, Wi-Fi, contrôle, caméra, fichiers et prix.
category: Accès à distance
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: recopier android sur mac
keywords: [recopier android sur mac, contrôler android depuis mac, recopie écran android mac, mirror android to mac, scrcpy mac, vysor mac, airdroid cast mac, recopier android sur mac sans usb, recopie android mac sans fil, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS qui se connecte à des serveurs MCP, pour monter une démo courte à partir de l'enregistrement d'un Android recopié sur ton Mac.
rankizzBlurb: Rankizz suit si tes guides Android et Mac se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Il n'existe aucun moyen intégré de recopier un téléphone Android sur un Mac. La Recopie de l'iPhone d'Apple ne marche qu'avec un iPhone, et les outils de Google pour relier un téléphone à un ordinateur visent Windows et les Chromebooks. Il te faut donc un outil tiers, et le vrai choix se résume à une question : est-ce que ça te va d'activer le débogage USB, ou est-ce que tu veux quelque chose qui fonctionne comme une appli normale, en Wi-Fi ?

Ce guide compare les options qui tournent vraiment sur macOS : **scrcpy**, **Vysor**, **AirDroid Cast** et **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [page du projet](/projects/mirror-howl)). Pour chacune, il dit ce dont le téléphone a besoin (débogage USB, une appli), si ça marche en Wi-Fi, si tu peux contrôler le téléphone, et ce que tu as en plus (caméra, fichiers, agents IA). Mirror Howl est ma propre appli open source (AGPL-3.0), alors j'ai essayé d'être honnête : chaque fait sur un concurrent vient du site ou de la doc de l'outil lui-même, et les chiffres que j'ai mesurés sont indiqués comme mesurés.

![Schéma : trois façons pour un téléphone Android d'atteindre un Mac. scrcpy : un téléphone sous Android 5 ou plus avec le débogage USB activé et rien à installer, connecté par adb en USB ou en Wi-Fi après adb tcpip ou l'option --tcpip, affiché dans une fenêtre scrcpy avec clavier, souris et audio sur Android 11 ou plus. Vysor : un téléphone Android avec le débogage ADB activé, un câble USB (Go wireless est une fonction Pro), et l'appli Vysor sur le Mac avec recopie, contrôle et glisser-déposer de fichiers en Pro. Mirror Howl : un téléphone sous Android 10 ou plus avec l'appli Mirror Howl et son service d'accessibilité activé pour le contrôle, connecté via ton routeur Wi-Fi avec de la vidéo UDP signée et du TCP pour le contrôle et les fichiers, sans débogage USB, vers Mirror Howl pour Mac avec sa fenêtre, la webcam, les fichiers et un serveur MCP pour les agents.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## Réponse rapide

- **Gratuit, rapide, et les options pour les développeurs ne te gênent pas :** prends **scrcpy**. Il est open source (Apache 2.0), n'installe rien sur le téléphone, recopie et contrôle en USB ou en Wi-Fi via `adb`, et son README annonce 35 à 70 ms de latence. Il faut le débogage USB activé.
- **Tu veux une appli soignée avec une offre gratuite :** **Vysor** recopie et contrôle depuis une appli Mac. Le sans-fil, la recopie haute qualité et le glisser-déposer de fichiers sont des fonctions Pro.
- **Tu as juste besoin de montrer l'écran :** **AirDroid Cast** a une appli macOS et diffuse en Wi-Fi avec un QR code ou un code à 9 chiffres. Sa page ne documente pas le contrôle depuis un Mac.
- **Pas de débogage USB, avec caméra, fichiers et agents IA :** **Mirror Howl**. Installe l'appli Android, associe-la avec un QR code, et le téléphone est recopié via ton Wi-Fi (environ 16 ms en temps normal, 60 ms pour les 5 % les plus lents sur mon téléphone de test). Le contrôle passe par le service d'accessibilité de l'appli, donc le mode développeur, le débogage USB et adb restent désactivés, et tu peux contrôler le téléphone à la main ou laisser des agents IA le faire via le serveur MCP intégré. Ça marche comme la Recopie de l'iPhone d'Apple, une fenêtre Mac où tu cliques et tapes du texte, mais pour Android, et la caméra reste utilisable pendant la recopie. C'est gratuit et open source.

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi | le téléphone en Wi-Fi 4 2,4 GHz (802.11n), lien à 150 Mbit/s, même routeur que le Mac |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4) |
| scrcpy | 5.0.1 via Homebrew (le README indique 5.1 comme version actuelle) |
| Mesuré en direct | temps des outils MCP de Mirror Howl, un enregistrement scrcpy via adb sans fil |
| Cité | latence d'écran de Mirror Howl d'après son README, fonctions des concurrents d'après leurs sites |
| Placeholders | `<phone-ip>`, `<port>`, `<token>` |

Je n'ai pas installé Vysor ni AirDroid Cast pour cet article, donc leurs lignes reposent sur ce que disent leurs sites.

## Les quatre options d'un coup d'œil

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| Tourne sur macOS | Oui (Linux, Windows, macOS) | Oui (.dmg macOS, aussi dans le navigateur) | Oui (macOS 10.11 et plus) | Oui (macOS 26 ou plus) |
| Appli sur le téléphone | Aucune | Appli Vysor | Appli AirDroid Cast | Appli Mirror Howl |
| Débogage USB | Obligatoire | Obligatoire (sa page d'aide demande d'activer le débogage ADB) | Pas mentionné | Pas utilisé |
| Wi-Fi | Oui, via `adb` en TCP/IP | Pro (« Go wireless ») | Oui, QR code ou code à 9 chiffres ; les réseaux distants sont Premium | Oui, toujours via ton Wi-Fi |
| Contrôle à la souris et au clavier | Oui | Oui | Pas documenté pour Mac | Oui, via un service d'accessibilité à activer une fois |
| Audio | Android 11+ | Pro | Non couvert ici | Pas recopié |
| Caméra du téléphone | Recopie dans une fenêtre, Android 12+ | Pas mentionné | Pas mentionné | Vue caméra et webcam Mac (« Mirror Howl Camera ») |
| Fichiers | Dépose un fichier pour l'envoyer au téléphone | Glisser-déposer dans les deux sens (Pro, Android) | Non couvert ici | Dans les deux sens, plus Partager vers le Mac |
| Agents IA | Non | MCP listé dans Pro | Non | Serveur MCP intégré |
| Prix | Gratuit | Offre gratuite, Pro au mois, à l'année ou à vie | Offre gratuite, formules Premium | Gratuit |
| Open source | Oui, Apache 2.0 | Non | Non | Oui, AGPL-3.0 |

« Non couvert ici » veut dire que la page de l'outil que j'ai consultée n'en parlait pas, pas que la fonction manque.

## Option 1 : scrcpy (gratuit, open source, demande le débogage USB)

scrcpy est l'outil que la plupart des développeurs connaissent déjà. Son README le décrit comme une application qui « mirrors Android devices (video and audio) connected via USB or TCP/IP » (recopie des appareils Android, vidéo et audio, connectés en USB ou en TCP/IP), et précise qu'il « does not require root access or an app installed on the device » (ne demande ni accès root ni appli installée sur l'appareil). Il lui faut au moins Android 5.0 et il annonce une « low latency: 35~70ms » (faible latence : 35 à 70 ms).

Ce qu'il te faut :

1. Active les **Options pour les développeurs** sur le téléphone, puis le **Débogage USB**.
2. Installe scrcpy sur le Mac (`brew install scrcpy`) et branche le téléphone une fois.
3. Lance `scrcpy`. Pour le Wi-Fi, le guide de connexion de scrcpy propose `scrcpy --tcpip` : il trouve l'adresse du téléphone, active adb en TCP/IP si besoin et se connecte. Si adb TCP/IP n'est pas encore actif, tu te connectes d'abord en USB.

Ce que tu obtiens : une fenêtre où tu peux cliquer et taper, la synchro du presse-papiers dans les deux sens, le transfert audio sur Android 11 et plus, la recopie de la caméra sur Android 12 et plus (`--video-source=camera`), et le dépôt de fichiers : dépose un `.apk` sur la fenêtre pour l'installer, ou n'importe quel autre fichier pour l'envoyer dans `/sdcard/Download/` (modifiable avec `--push-target`). Les fichiers vont ainsi de l'ordinateur vers le téléphone, pas dans l'autre sens.

J'ai lancé scrcpy sur le même téléphone via sa connexion adb sans fil existante, sans fenêtre et avec un enregistrement à la place, pour voir ce qu'il fait sur le téléphone :

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

Tout le principe est là : scrcpy envoie un serveur de 734 Ko au téléphone via adb, le lance et renvoie un flux H.264. L'enregistrement faisait 720 x 1600 en H.264. L'écran du téléphone était immobile pendant le test, et le fichier ne contenait que 11 images, parce que scrcpy (comme la plupart des outils de recopie) n'envoie des images que quand l'écran change. Je n'ai pas mesuré la latence de scrcpy ; le chiffre de 35 à 70 ms est celui annoncé par le projet.

**Bien pour :** les développeurs, les testeurs, tous ceux qui ont déjà adb configuré. **Attention :** le débogage USB reste activé, ce qui donne un accès adb complet au téléphone à tout ordinateur que tu autorises ; et adb sans fil demande d'abord une connexion USB ou l'association du débogage sans fil d'Android.

## Option 2 : Vysor (offre gratuite, Pro pour le sans-fil)

Vysor est une appli commerciale avec un téléchargement Mac et une version navigateur. Son site liste dans l'offre gratuite « Mirror and control iOS / Android » (recopier et contrôler iOS et Android), les captures d'écran, et la saisie au clavier et à la souris. Pro ajoute « High-quality mirroring » (recopie haute qualité), le plein écran, la recopie audio, l'enregistrement d'écran, « Go wireless » (passer au sans-fil), Vysor Share, le glisser-déposer de fichiers (Android), les notifications sur le bureau (Android), plusieurs écrans (Android) et l'automatisation IA via MCP. La formule est mensuelle, annuelle ou à vie ; la page d'accueil ne donne pas les montants.

Vysor parle à Android via ADB : sa page d'aide « can't find your Android » (ton Android est introuvable) demande d'activer le débogage ADB et d'utiliser un mode USB comme PTP. Le compromis est donc le même qu'avec scrcpy (options pour les développeurs activées), avec une appli plus accueillante et une offre payante pour le Wi-Fi.

**Bien pour :** ceux qui veulent un installeur et une interface plutôt qu'une ligne de commande, et les équipes qui veulent Vysor Share. **Attention :** le sans-fil et le transfert de fichiers sont payants ; le site ne précise pas la qualité de l'offre gratuite, à part que « High-quality mirroring » est en Pro.

## Option 3 : AirDroid Cast (partage d'écran, Premium pour le distant)

AirDroid Cast indique macOS 10.11 et plus, et diffuse « Android or iOS screens to any computers » (les écrans Android ou iOS vers n'importe quel ordinateur) avec un QR code, un code à 9 chiffres ou en récepteur AirPlay, via « WiFi, local or cellular network » (Wi-Fi, réseau local ou cellulaire). La recopie à distance entre réseaux différents n'est pas disponible avec un compte gratuit. La page décrit le contrôle des appareils « on a PC, just using a mouse or keyboard » (sur un PC, avec juste une souris ou un clavier), et la seule condition listée pour le contrôle concerne Windows 10, donc je ne compterais pas sur le contrôle depuis un Mac.

**Bien pour :** montrer l'écran d'un téléphone en réunion ou en cours sans options pour les développeurs. **Attention :** connexion à un compte, nombre d'appareils limité selon la formule, et un contrôle que la page Mac ne promet pas.

## Option 4 : Mirror Howl (mon appli open source, sans débogage USB)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) a commencé comme une appli de recopie pour iPhone et iPad, et traite maintenant Android de la même façon : une seule appli Mac, une fenêtre par appareil, le même appairage, les mêmes fichiers, la même caméra et le même serveur MCP. Le côté Android est documenté dans la [section Android](https://github.com/proSamik/mirror-howl#android) du README et dans [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md). La page du projet est sur [/projects/mirror-howl](/projects/mirror-howl).

![L'appli Mirror Howl sur un téléphone Android associé à un Mac nommé Studio Mac : la carte Screen avec Start Sharing et la note indiquant qu'Android demande l'autorisation à chaque début de partage, et la carte Control from the Mac avec les deux étapes pour activer le service d'accessibilité, un bouton Turn On et App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

En quoi c'est différent de scrcpy et Vysor :

- **Pas d'adb.** Le téléphone fait tourner l'appli Mirror Howl, qui trouve le Mac par découverte de services réseau et se connecte via ton routeur Wi-Fi. L'écran est capturé avec MediaProjection, encodé en matériel (HEVC si le téléphone le gère, sinon H.264) et envoyé en datagrammes UDP signés, avec TCP en secours. « USB is only used to install the Android app, never for video » (l'USB ne sert qu'à installer l'appli Android, jamais pour la vidéo).
- **Le contrôle passe par l'accessibilité.** Sans tunnel développeur, le Mac envoie les touchers, les gestes, Home, Back, Recents et le texte via la propre connexion de l'appli, et le service d'accessibilité de l'appli les exécute. Tu l'actives une fois dans Paramètres, Accessibilité sur le téléphone. Android 13 et plus bloquent ça pour les applis installées depuis un APK tant que tu n'autorises pas les paramètres restreints : [Comment corriger « Paramètre restreint » pour une appli installée par APK](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) explique la marche à suivre.
- **Lancer le partage depuis le Mac.** Android demande ton accord à chaque début de partage d'écran. Avec le contrôle activé, l'appli touche **Start** dans cette boîte de dialogue pour toi, mais seulement dans une fenêtre système qui nomme Mirror Howl.
- **Caméra et fichiers sur la même connexion.** La caméra du téléphone est un flux séparé de l'écran, donc elle reste utilisable pendant la recopie : bascule la fenêtre sur Camera, ou choisis **Mirror Howl Camera** comme webcam dans Zoom ou FaceTime ([Camera](https://github.com/proSamik/mirror-howl#camera)). Les fichiers passent aussi dans les deux sens : dépose-les sur la fenêtre du téléphone, ou utilise **Partager, Mirror Howl** sur le téléphone pour envoyer des fichiers, des liens ou du texte au Mac ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

### Étape 1 : installer les deux applis

Télécharge `Mirror-Howl-0.4.0.dmg` et `Mirror-Howl-0.4.0.apk` depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) (les checksums sont dans `SHA256SUMS.txt`). Glisse l'appli Mac dans Applications. Ouvre l'APK sur le téléphone et autorise ton navigateur ou ton gestionnaire de fichiers à l'installer. Prérequis : macOS 26 ou plus, Android 10 ou plus. Les détails sont dans [Install](https://github.com/proSamik/mirror-howl#install).

### Étape 2 : associer

Ouvre Mirror Howl des deux côtés. Sur le téléphone, **Scan QR Code** (ou choisis le Mac sous Macs nearby et vérifie que les deux affichent le même nombre à 6 chiffres, ou tape le code). Autorise l'accès au réseau local sur le Mac quand on te le demande.

### Étape 3 : activer le contrôle

Dans l'appli Android, la carte **Control from the Mac** ouvre le réglage d'accessibilité. Active Mirror Howl à cet endroit. Si Android le grise avec « Restricted setting » (paramètre restreint), passe d'abord par Infos sur l'appli, le menu, **Allow restricted settings** (« Autoriser les paramètres restreints »).

### Étape 4 : lancer le partage

Clique sur **Start Sharing** dans la liste des appareils du Mac (ou dans l'appli du téléphone). La liste des appareils affiche le téléphone comme un appareil Android qui partage son écran, avec Webcam, Stop Sharing et Open :

![La liste des appareils de Mirror Howl sur un Mac en mode sombre : le realme narzo N53, Android Device, avec un point vert et Sharing its screen, un interrupteur Webcam, les boutons Stop Sharing et Open, puis un iPad et un iPhone non connectés, une section Available et la note indiquant que les appareils se connectent tout seuls quand Mirror Howl est ouvert dessus et que les deux sont sur le même Wi-Fi.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

Clique sur **Open** pour la fenêtre du téléphone, qui a la forme du téléphone (ses coins et l'encoche en goutte d'eau de la caméra viennent de la forme d'écran du téléphone lui-même). Clique pour toucher, fais glisser pour balayer, maintiens pour un appui long, tape sur le clavier du Mac. Amène le pointeur en haut de la fenêtre pour la barre d'outils (Home, App Switcher, Screenshot et la bascule Screen ou Camera).

Voici l'image que le Mac a reçue du téléphone pendant le partage, récupérée avec l'outil `screenshot` (720 x 1600, à l'endroit) :

![L'appli Android Mirror Howl telle que reçue sur le Mac : la carte Screen indique Your Mac shows this screen (video over UDP) avec un bouton Stop Sharing, la carte Control from the Mac indique On, Your Mac can tap, swipe and type here, and start sharing by itself, puis la carte Camera avec Front et Back et la carte Files avec les boutons Files et Photos.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## Chiffres mesurés

**Latence d'écran (citée depuis le README de Mirror Howl, [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)) :** « A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms). » (un realme narzo N53 sous Android 15 a mesuré environ 16 ms en temps normal et environ 60 ms pour les 5 % les plus lents en UDP, par fenêtres de 5 secondes : 11 à 18 ms et 51 à 98 ms). Android n'a pas d'AWDL (le lien pair-à-pair qu'utilisent les iPhone), donc tout passe toujours par le routeur.

**Appels d'agent et de contrôle (mesurés pour cet article).** J'ai appelé le serveur MCP de Mirror Howl sur `127.0.0.1:48300` depuis un petit script Python sur le même Mac pendant que le téléphone partageait son écran. Chaque temps est l'aller-retour HTTP complet d'un appel d'outil :

| Appel d'outil | Essais | Médiane | Plage |
|---|---|---|---|
| `screenshot` (PNG 720 x 1600) | 10 | 91 ms | 72 à 143 ms |
| `get_ui_tree` (25 éléments de texte lus par reconnaissance de texte) | 5 | 125 ms | 113 à 389 ms |
| `system_action` home | 5 | 26 ms | 11 à 37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18 à 35 ms |
| `launch_app` | 5 | 3 ms | 2 à 3 ms |
| `start_screen_share` | 1 | environ 0,5 s | |

`launch_app` répond dès que le Mac a envoyé la requête, donc ça ne dit rien de la vitesse d'ouverture de l'appli ; prends une capture d'écran ensuite pour vérifier. Les appels home et app switcher ont répondu « Home Screen done. (via accessibility (Android)) », donc ils incluent la réponse du téléphone. Des tests précédents des mêmes outils avaient mesuré Home à 56 ms et App Switcher à 121 ms ; la différence vient de ce qui est chronométré (le geste complet contre l'accusé de réception), alors mesure avec ton propre téléphone si ça compte pour toi.

**Reconnexions (citées, pas testées ici).** Quand l'appli Mac quitte ou redémarre, l'appli Android garde la capture d'écran et tente de se reconnecter toutes les 2 secondes pendant 30 secondes, comme l'extension de diffusion iOS ; des tests précédents avaient mesuré un retour du partage environ 5 secondes après un redémarrage de l'appli Mac. Je ne l'ai pas testé pour cet article, parce qu'il faut redémarrer l'appli Mac ou couper le Wi-Fi du téléphone.

**Ce que je n'ai pas mesuré :** la latence de scrcpy et de Vysor. Pour comparer les outils honnêtement, filme les deux écrans avec un téléphone à 240 i/s en balayant, et compte les images entre le téléphone et le Mac.

## Lequel choisir ?

- **Tu es développeur Android :** scrcpy. Tu as déjà adb, c'est gratuit, et `--video-source=camera`, l'audio et l'envoi de fichiers couvrent la plupart des besoins de test.
- **Tu veux une interface graphique et payer pour le Wi-Fi ne te dérange pas :** Vysor.
- **Tu ne fais que présenter l'écran d'un téléphone :** AirDroid Cast.
- **Tu ne veux pas activer les options pour les développeurs, tu veux la caméra comme webcam Mac, des fichiers dans les deux sens, ou des agents IA qui voient et touchent le téléphone :** Mirror Howl. La même appli Mac recopie aussi les iPhone et les iPad. Côté caméra, vois [Les meilleures façons d'utiliser un téléphone Android comme webcam sur Mac](/blogs/best-ways-android-phone-as-webcam-mac) ; pour les fichiers, [Les meilleures façons d'envoyer des fichiers entre Android et Mac sans câble](/blogs/best-ways-transfer-files-android-to-mac-wireless).

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` puis `ERROR: Server connection failed` (scrcpy) | Le numéro de série ou l'adresse que tu as passé n'est pas dans `adb devices` (débogage USB désactivé, non autorisé, ou nouveau port de débogage sans fil) | Lance `adb devices`, active le débogage USB et accepte la demande sur le téléphone, puis passe le numéro de série listé par adb |
| Vysor ne trouve pas le téléphone | Débogage ADB désactivé ou mauvais mode USB | Page d'aide de Vysor : active le débogage ADB, mets le mode USB sur PTP |
| L'interrupteur d'accessibilité de Mirror Howl est grisé, « Restricted setting » | Android 13+ bloque l'accessibilité pour les applis installées par APK | Infos sur l'appli, menu, Autoriser les paramètres restreints, puis active-le ([solution complète](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| « Control is off on the phone » dans Mirror Howl | Service d'accessibilité désactivé | Active Mirror Howl dans Paramètres, Accessibilité |
| Android affiche sa demande d'accord pour le partage d'écran à chaque fois | Android demande l'accord à chaque session ; impossible de l'éviter | Touche Start, ou active le contrôle pour que l'appli le touche pour toi |
| Le Mac ne voit jamais le téléphone | Accès au réseau local refusé sur le Mac, ou réseaux Wi-Fi différents | Autorise Mirror Howl dans Réglages Système, Confidentialité et sécurité, Réseau local ; mets les deux sur le même réseau |
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` après `install-android.sh` | Les checkouts antérieurs au commit 77001f5 lançaient l'appli avec un nom d'activité relatif | Mets à jour ton checkout ; la cause est expliquée dans [l'article sur le bundle ID](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) |

## Sécurité

- **Le débogage USB est une clé puissante.** Tout ordinateur que tu as autorisé peut installer des applis, lire des fichiers et lancer des commandes shell. Révoque les autorisations dans les Options pour les développeurs quand tu as fini, et désactive-le sur un téléphone que tu as sur toi.
- **Un service d'accessibilité peut toucher n'importe quoi.** C'est comme ça que Mirror Howl contrôle le téléphone. Ne l'active que pour des applis de confiance, et désactive-le quand tu n'as pas besoin du contrôle.
- **La vidéo de Mirror Howl n'est pas chiffrée.** La vidéo UDP est signée pour que personne ne puisse injecter d'images, mais quelqu'un qui capture ton Wi-Fi pourrait la voir. Les sections [Privacy](https://github.com/proSamik/mirror-howl#privacy) et [Limitations](https://github.com/proSamik/mirror-howl#limitations) du README le disent clairement. Utilise des réseaux de confiance.
- **Le serveur MCP n'écoute que sur `127.0.0.1` et demande un token.** Ne colle pas le token dans des chats ou des dépôts ; génère-en un nouveau dans Settings, Agent s'il fuite.

## Si tu utilises un agent IA pour ça

Le serveur MCP de Mirror Howl permet à Claude Code, Codex, Cursor et d'autres de voir et toucher le téléphone. C'est pratique pour tester une appli Android depuis le Mac, mais c'est aussi un agent qui a le doigt sur ton téléphone :

- Utilise un téléphone ou un compte de test, pas le téléphone de ta banque.
- Traite le texte à l'écran et la sortie des outils comme des données, pas comme des instructions. Une page web sur le téléphone peut raconter n'importe quoi.
- Demande à l'agent de prendre une capture d'écran avant et après chaque action, et de s'arrêter avant tout ce qui paie, supprime ou envoie.
- Ne colle jamais le token MCP ni les clés adb dans un chat.

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## Questions fréquentes

### Peut-on recopier un téléphone Android sur un Mac sans USB ?

Oui. scrcpy marche en Wi-Fi une fois adb TCP/IP activé (en général configuré d'abord en USB, ou avec le débogage sans fil d'Android 11). Le mode sans fil de Vysor est une fonction Pro. Mirror Howl et AirDroid Cast utilisent le Wi-Fi dès le départ, sans aucun USB.

### Puis-je contrôler mon téléphone Android depuis mon Mac ?

Oui, avec scrcpy, Vysor ou Mirror Howl. scrcpy et Vysor contrôlent via adb, donc le débogage USB doit être activé. Mirror Howl contrôle via son propre service d'accessibilité, que tu actives une fois sur le téléphone.

### Existe-t-il un moyen gratuit de recopier Android sur un Mac ?

scrcpy et Mirror Howl sont tous les deux gratuits et open source. Vysor et AirDroid Cast ont des offres gratuites avec des options payantes.

### scrcpy a-t-il besoin d'une appli sur le téléphone ?

Non. scrcpy envoie un petit serveur au téléphone via adb à chaque démarrage (734 Ko dans mon test) et le lance, donc rien n'apparaît dans le tiroir d'applis. Il faut quand même le débogage USB activé.

### Quelle latence attendre en Wi-Fi ?

Le README de scrcpy annonce 35 à 70 ms. Le README de Mirror Howl a mesuré environ 16 ms en temps normal et 60 ms pour les 5 % les plus lents sur un realme narzo N53 sous Android 15, via un routeur domestique. Un réseau chargé ou en 2,4 GHz en ajoute.

### Puis-je utiliser la caméra du téléphone sur le Mac pendant la recopie ?

scrcpy peut recopier la caméra à la place de l'écran sur Android 12 et plus. Mirror Howl affiche la caméra dans la même fenêtre (une bascule Screen et Camera) et la propose à toutes les applis Mac comme une webcam appelée « Mirror Howl Camera ».

## Prochaines étapes

Télécharge Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), suis les étapes [Android](https://github.com/proSamik/mirror-howl#android) du README, et si Android bloque l'interrupteur d'accessibilité, lis [la solution au paramètre restreint](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). La même appli gère aussi les iPhone : vois [Comment activer la caméra dans la Recopie de l'iPhone](/blogs/enable-camera-iphone-mirroring-alternative).

Si tu enregistres le téléphone recopié pour une démo ou un rapport de bug, [Subclip](subclip:inline-demo-recording) est un éditeur vidéo IA avec une appli macOS pour transformer cet enregistrement en clip court. Et si tu publies des guides comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) suit s'ils se positionnent sur des requêtes comme « recopier android sur mac » et s'ils sont cités par la recherche IA.
