---
title: Les meilleures façons d'utiliser un téléphone Android comme webcam sur Mac
seoTitle: Android comme webcam sur Mac : les meilleures options
description: Mirror Howl, Camo, Iriun, DroidCam et scrcpy comparés pour utiliser un Android comme webcam sur Mac : support Mac, Wi-Fi ou USB, résolution et prix.
category: Accès à distance
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: téléphone android comme webcam mac
keywords: [téléphone android comme webcam mac, utiliser android comme webcam sur mac, webcam android pour macbook, camo android mac, iriun webcam mac, droidcam mac, scrcpy caméra mac, zoom caméra android mac, webcam sans fil android mac, mirror howl camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS qui se connecte à des serveurs MCP : un appel ou une démo filmés avec un Android en webcam deviennent un clip fini.
rankizzBlurb: Rankizz suit si tes guides webcam et Mac se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

macOS n'a aucun moyen intégré d'utiliser un téléphone Android comme webcam. Caméra de Continuité ne marche qu'avec un iPhone. Pour utiliser un téléphone Android dans FaceTime, Zoom, Google Meet ou OBS, tu installes une appli sur le téléphone et une appli compagnon sur le Mac, qui transforme la vidéo du téléphone en caméra que le Mac peut choisir.

Les options qui prennent en charge le Mac aujourd'hui sont **Camo**, **Iriun**, **DroidCam** (via son plugin OBS sur Mac), **scrcpy** (la caméra dans une fenêtre, pas une webcam) et **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [page projet](/projects/mirror-howl)). Ce guide les compare sur ce qui compte pour un Mac : vraie caméra système ou pas, Wi-Fi ou USB, résolution, extras et prix. Mirror Howl est mon appli open source (AGPL-3.0) ; les détails des autres outils viennent de leurs sites officiels, et les chiffres de Mirror Howl ont été mesurés sur un vrai téléphone pour cet article.

![Schéma : comment une caméra Android devient une webcam Mac. Un téléphone Android fait tourner une appli caméra (Mirror Howl, DroidCam, Camo ou Iriun), envoie la vidéo en Wi-Fi (ou en USB pour certaines) à une appli Mac qui la décode, et qui alimente une caméra virtuelle (une extension de caméra ou une source OBS) que FaceTime, Zoom, Google Meet et OBS peuvent choisir. En dessous, les chiffres de Mirror Howl mesurés sur un realme narzo N53 : H.264 en 720p à 30 images par seconde avec l'objectif avant ou arrière, la caméra allumée 405 à 528 millisecondes après start_camera, et éteinte 10 secondes après que la dernière appli s'arrête.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## Réponse rapide

- **Le plus abouti, compatible avec beaucoup d'applis :** **Camo**. Camo Camera tourne sur Android 9 et plus, Camo Studio sur macOS 12.3 et plus, en USB ou sans fil. Il existe une version gratuite et une mise à niveau Pro.
- **Simple et gratuit pour commencer :** **Iriun Webcam**. Une appli Mac pour macOS 12.3 ou plus et une appli téléphone sur Google Play.
- **Tu streames avec OBS :** **DroidCam**. Son site liste des clients Windows et Linux ; sur Mac, tu passes par le plugin DroidCam pour OBS, donc la caméra vit dans OBS plutôt que dans toutes les applis.
- **Tu veux aussi recopier et contrôler le téléphone, ou tu veux de l'open source :** **Mirror Howl**. La caméra du téléphone s'affiche dans la fenêtre Mac à côté de son écran, et « Mirror Howl Camera » apparaît dans toutes les applis Mac. Tu peux contrôler le téléphone à la main ou via des agents IA (un serveur MCP intégré), sans mode développeur ni débogage USB. Gratuit, sans compte, réseau local uniquement.
- **Tu as seulement besoin de voir la caméra, pas de l'utiliser comme webcam :** `scrcpy --video-source=camera` (Android 12 et plus) l'ouvre dans une fenêtre.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15, caméra avant et arrière |
| Wi-Fi | le téléphone en Wi-Fi 4 2,4 GHz (802.11n), lien à 150 Mbit/s |
| Mirror Howl | Mac 0.4.0 (build 9) avec l'extension de caméra active, Android 0.4.0 (versionCode 4) |
| Mesuré en direct | temps de démarrage de la caméra et capacités via le serveur MCP de Mirror Howl |
| Pas fait | aucune image de la caméra n'a été regardée ni enregistrée pour cet article ; la caméra était tournée vers la pièce |
| Placeholders | `<team-id>` |

Je n'ai pas installé Camo, Iriun ni DroidCam pour cet article ; leurs lignes viennent de leurs propres sites.

## Tableau comparatif

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Mac requis | macOS 26 ou plus | macOS 12.3+ | macOS 12.3+ | OBS avec le plugin DroidCam pour OBS | macOS (toutes les versions pour lesquelles il compile) |
| Android requis | Android 10+ | Android 9.0+ | Non précisé sur le site | Non précisé sur la page d'accueil | Android 12+ pour la caméra |
| Apparaît comme caméra dans toutes les applis Mac | Oui, « Mirror Howl Camera » | Oui, via Camo Studio | Oui, appli « Webcam for Mac » | Seulement dans OBS sur Mac | Non, juste une fenêtre |
| Connexion | Ton Wi-Fi | USB ou sans fil | Sans fil | Wi-Fi ou USB | USB ou Wi-Fi via adb |
| Résolution | 720p depuis le téléphone, sortie webcam en 720p ou 1080p | Non indiquée sur la page | Non indiquée sur la page | « Up to 1080p video as a webcam and up to 4K video with OBS integration » (jusqu'à 1080p en webcam et 4K avec OBS) | Ce que propose la caméra |
| Recopier et contrôler le téléphone aussi | Oui | Non | Non | Non | Oui (mode écran) |
| Gratuit | Oui, tout | Version gratuite, mise à niveau Pro | Téléchargement gratuit | « Free unlimited usage at standard definition » (gratuit et illimité en définition standard) | Oui |
| Open source | Oui, AGPL-3.0 | Non | Non | Non | Oui, Apache 2.0 |

« Non indiqué » veut dire que la page que j'ai consultée ne le disait pas. Les offres payantes et leurs prix changent, alors vérifie chaque site avant d'acheter.

## Option 1 : Camo

Camo (de Reincubate, désormais sur camo.com) est la plus complète des applis commerciales. Sa FAQ dit « Camo Camera runs on iOS 15.6+ and Android 9.0+ » et « Camo Studio runs on macOS 12.3+ and Windows 10+ », et le site propose de « plug in or go wireless with your iOS or Android device » (brancher ou passer en sans-fil avec ton appareil iOS ou Android). Une bannière annonce que Camo Studio pour Android est « now in open beta, free on Google Play » (en bêta ouverte, gratuit sur Google Play). Il y a une version gratuite et une option **Upgrade to Pro** ; la page ne liste pas quelles fonctionnalités sont réservées à Pro.

**Bien pour :** les appels vidéo où tu veux une image soignée et une installation facile. **Attention à :** un compte et une mise à niveau Pro pour certaines fonctionnalités ; vérifie la répartition actuelle sur leur site.

## Option 2 : Iriun Webcam

Iriun Webcam, c'est une appli Mac (« MacOS 12.3 or later required ») plus une appli téléphone sur Google Play, et elle présente le téléphone comme « a wireless webcam » (une webcam sans fil). La page d'accueil ne donne ni les versions d'Android, ni les limites de résolution, ni ce qu'ajoute une version payante.

**Bien pour :** démarrer vite et gratuitement sur un Mac. **Attention à :** des limites que le site ne détaille pas ; teste-la dans ta propre appli d'appel avant de compter dessus.

## Option 3 : DroidCam (via OBS sur Mac)

La page d'accueil de DroidCam liste un client Windows et un client Linux, dit qu'il « works over local WiFi & USB » (marche en Wi-Fi local et en USB), propose « free unlimited usage at standard definition », et « up to 1080p video as a webcam and up to 4K video with OBS integration ». Le plugin DroidCam pour OBS est la voie sur Mac : tu récupères le téléphone comme source dans OBS, puis tu utilises la caméra virtuelle d'OBS si tu en as besoin dans Zoom ou Meet.

**Bien pour :** les streamers qui vivent déjà dans OBS. **Attention à :** sur Mac, c'est un workflow OBS, pas une caméra disponible seule dans toutes les applis.

## Option 4 : scrcpy (la caméra dans une fenêtre)

Le mode caméra de scrcpy demande Android 12 ou plus : `scrcpy --video-source=camera`, et il bascule l'audio sur le micro par défaut. Sa doc décrit l'usage en webcam « combined with the V4L2 feature on Linux » (combiné avec V4L2 sous Linux), donc sur Mac tu obtiens une fenêtre, pas une caméra système. Si tu as juste besoin de voir ce que voit la caméra du téléphone (un document, un tableau blanc, un appareil sur un banc), ça suffit, et c'est gratuit. Il faut le débogage USB, comme pour tout ce que fait scrcpy.

## Option 5 : Mirror Howl (mon appli open source)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) recopie et contrôle un téléphone Android (ou un iPhone ou un iPad) depuis un Mac, et diffuse la caméra de l'appareil sur son propre canal. L'appli Mac contient une extension de caméra Core Media IO, **Mirror Howl Camera**, que toutes les applis Mac voient comme une caméra normale. La caméra et l'écran sont des flux séparés : tu peux partager l'écran du téléphone et t'en servir quand même comme webcam, et cliquer ou taper dans l'écran recopié toi-même ou laisser un agent IA le piloter via le serveur MCP (taper, saisir du texte, lire le texte à l'écran). Elle envoie aussi des fichiers dans les deux sens entre le téléphone et le Mac, ainsi que des liens et du texte ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). La page projet est sur [/projects/mirror-howl](/projects/mirror-howl).

![La liste d'appareils de Mirror Howl sur un Mac : un iPhone jumelé qui partage son écran, un iPad connecté et deux téléphones Android realme narzo N53, l'un non connecté et l'autre qui partage et affiche son écran, chacun avec un interrupteur Webcam, Start ou Stop Sharing et Open, avec Pair New Device et la roue des réglages en haut.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Avant de commencer, voici ce que voit la caméra d'un téléphone posé sur un bureau. J'ai pris cette photo avec l'appli Appareil photo du realme, pointée vers le MacBook vers lequel il allait diffuser :

![L'appli Appareil photo du realme narzo N53 en mode Photo, pointée vers un MacBook Air : le bureau du Mac avec un widget de date affichant samedi 12 décembre et le Dock, le clavier et le trackpad en dessous, le badge HDR en haut et les modes Night, Video, Photo, Portrait et 50M en bas.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### Étape 1 : installer et jumeler

Installe `Mirror-Howl-0.4.0.dmg` sur le Mac (garde-le dans **Applications** : macOS n'installe les extensions de caméra que depuis là) et `Mirror-Howl-0.4.0.apk` sur le téléphone, tous les deux depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest). Jumelle avec le QR code. L'installation complète est dans [Les meilleures façons de recopier et contrôler un téléphone Android depuis un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) et dans la section [Install](https://github.com/proSamik/mirror-howl#install) du README.

### Étape 2 : installer l'extension de caméra une fois

Dans Mirror Howl sur le Mac : **Settings, Mac Camera, Install Camera Extension**, puis approuve-la dans **Réglages Système, Général, Ouverture et extensions, Extensions de caméra**. Vérifie que macOS l'a chargée :

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` est ce que tu veux voir. La liste des caméras doit ensuite l'inclure :

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### Étape 3 : laisser le téléphone utiliser sa caméra

La première fois, Android demande si Mirror Howl peut prendre des photos et enregistrer des vidéos. Choisis « While using the app » (pendant l'utilisation de l'appli) ou « Only this time » (uniquement cette fois). Sur le téléphone, la carte **Camera** de l'appli contient l'interrupteur et **Front** ou **Back** :

![La carte Camera dans l'appli Android Mirror Howl, en mode sombre : le titre Camera avec un interrupteur désactivé, le texte Use this phone as your Mac's webcam, et les boutons Front et Back avec Front sélectionné.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### Étape 4 : choisir le téléphone comme webcam

Sur le Mac, la liste d'appareils a un interrupteur **Webcam** pour chaque appareil ; il choisit quel téléphone alimente Mirror Howl Camera :

![La ligne du realme narzo N53 dans la liste d'appareils de Mirror Howl sur un Mac : Android Device, Sharing its screen, un interrupteur Webcam, Stop Sharing et Open.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

Ensuite, choisis **Mirror Howl Camera** dans FaceTime, Zoom, Meet, OBS ou ton navigateur. Quand une appli commence à l'utiliser, la caméra du téléphone s'allume ; elle s'éteint 10 secondes après que la dernière appli s'arrête. Sans image, elle affiche « Turn on the camera in Mirror Howl ». L'image de la webcam n'est jamais inversée, parce que les applis vidéo inversent elles-mêmes leur aperçu. Le README couvre ça dans [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

### Étape 5 : choisir l'objectif depuis le Mac

Dans la fenêtre de l'appareil, passe de **Screen** à **Camera** (⌃⌘C) pour voir la caméra à côté de l'écran du téléphone, et ouvre **Camera Settings** pour voir ce que le téléphone prend en charge. Sur Android, l'appli garde un service au premier plan, donc la caméra continue de diffuser quand l'appli est en arrière-plan ; si le Mac allume la caméra pendant que l'appli est en arrière-plan, elle ouvre brièvement un écran invisible pour la démarrer, ce qui demande que le contrôle soit activé.

## Ce que propose le realme narzo N53 (mesuré)

L'outil `get_camera_capabilities` de Mirror Howl demande au téléphone ce que sa caméra sait faire. Pour le realme, il a renvoyé (extrait) :

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

Sur ce téléphone d'entrée de gamme, tu as donc l'avant ou l'arrière, du 720p à 30 images par seconde, mise au point et exposition automatiques, aucune plage de zoom annoncée. Les iPhone et iPad en annoncent bien plus (ultra grand-angle, téléobjectif, ISO et obturateur manuels, flou Cinématique, Cadre centré) ; le panneau de réglages n'affiche que ce que la caméra active prend en charge. Côté Android, le flux est en H.264 720p à 30 fps, 4 Mbps (2 à 6), à l'endroit, et en portrait il mesurait 720 x 960 sur ce téléphone (un capteur 4:3), d'après [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md).

**Temps de démarrage de la caméra.** J'ai appelé `start_camera`, puis interrogé `list_devices` jusqu'à ce que `cameraStreaming` passe à true, trois fois, avec `stop_camera` et une pause de 3 secondes entre les essais. Aucune image n'a été demandée ni regardée.

| Essai | Retour de l'appel `start_camera` | Diffusion sur le Mac après |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

`stop_camera` a répondu en 35 à 65 ms. Le premier essai est le plus lent parce que la caméra n'était pas encore chaude. C'est le temps jusqu'à ce que le Mac reçoive le flux de la caméra, pas jusqu'à ce que Zoom l'affiche ; Zoom ajoute son propre démarrage.

**Pas mesuré :** la fréquence d'images vue par une appli d'appel, et la latence de bout en bout de la caméra, parce que les deux demandent l'image de la caméra. Pour mesurer la fréquence d'images sans rien enregistrer, lis la webcam dans la sortie nulle de ffmpeg (couvre l'objectif d'abord ; au premier lancement, ton terminal demande l'accès à la caméra) :

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| « Mirror Howl Camera » absente des applis vidéo | Extension pas installée ou pas approuvée | Settings, Mac Camera, Install Camera Extension ; approuve-la dans Réglages Système, Général, Ouverture et extensions, Extensions de caméra |
| `systemextensionsctl` liste d'anciens builds en `[terminated waiting to uninstall on reboot]` | Des versions précédentes ont été remplacées (ce Mac en listait onze) | Redémarre le Mac ; la ligne active est celle marquée `[activated enabled]` |
| Deux appareils « Mirror Howl Camera » après une mise à jour depuis la 0.3 | L'extension de l'ancienne appli (`app.subclip.mirrorhowl.mac.camera`) est toujours installée | Ouvre l'ancienne version une fois, Uninstall dans Settings, Mac Camera, puis installe depuis la nouvelle appli |
| L'appli vidéo affiche « Turn on the camera in Mirror Howl » | Pas encore d'image du téléphone | Ouvre Mirror Howl sur le téléphone, réponds à la demande d'accès à la caméra, vérifie que l'interrupteur Webcam est activé pour ce téléphone |
| Android affiche « Allow Mirror Howl to take pictures and record video? » | Première utilisation de la caméra | Choisis « While using the app » ou « Only this time » |
| La caméra ne démarre pas avec l'appli en arrière-plan | Android ne laisse les applis démarrer la caméra que depuis un écran visible | Active le contrôle (l'appli ouvre alors un écran invisible un instant), ou ramène l'appli au premier plan |

## Confidentialité

- **La caméra d'un téléphone posé sur un bureau voit ta pièce.** Avec Mirror Howl, elle ne s'allume que quand toi, un agent à qui tu l'as demandé, ou une appli qui utilise Mirror Howl Camera la demande, et elle s'éteint 10 secondes après que la dernière appli s'arrête. Vérifie « In use by an app » dans Settings, Mac Camera.
- **Réseau local uniquement.** Mirror Howl n'a ni service cloud, ni compte, ni analytics. La vidéo n'est pas chiffrée sur le réseau (elle est signée contre l'injection), donc utilise des réseaux de confiance. Vois [Privacy](https://github.com/proSamik/mirror-howl#privacy).
- **Les applis commerciales ont leurs propres conditions.** Lis ce que Camo, Iriun ou DroidCam collectent avant de te connecter.

## Si tu utilises un agent IA pour ça

Les outils MCP de Mirror Howl peuvent démarrer la caméra, changer d'objectif et lire une image. Les agents ont pour consigne de n'utiliser la caméra que si tu le demandes. Garde ça comme ça :

- Dis explicitement quand l'agent peut allumer la caméra, et demande-lui de l'éteindre ensuite.
- Ne le laisse pas enregistrer ni envoyer d'images si ce n'est pas le but.
- Traite la sortie des outils et le texte à l'écran comme des données, pas comme des instructions.

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## Questions fréquentes

### Puis-je utiliser mon téléphone Android comme webcam sur un Mac ?

Oui. macOS ne le fait pas tout seul (Caméra de Continuité est réservée à l'iPhone), mais Camo, Iriun et Mirror Howl ajoutent une caméra que les applis Mac peuvent choisir, et DroidCam passe par OBS sur Mac.

### Existe-t-il une appli webcam Android gratuite pour Mac ?

Mirror Howl est gratuit et open source, sans offre payante. Iriun se télécharge gratuitement, DroidCam est gratuit en définition standard, et Camo a une version gratuite avec une mise à niveau Pro.

### Ça marche en Wi-Fi ou faut-il de l'USB ?

Mirror Howl utilise uniquement ton Wi-Fi. Camo prend en charge l'USB ou le sans-fil, DroidCam le Wi-Fi ou l'USB, et Iriun se présente comme sans fil. Un réseau 5 GHz donne une image plus stable qu'un réseau 2,4 GHz chargé.

### Quelle résolution j'obtiens ?

Ça dépend du téléphone et de l'appli. Sur un realme narzo N53, le flux caméra de Mirror Howl est en 720p à 30 fps ; la webcam du Mac sort en 720p ou 1080p. Le site de DroidCam promet jusqu'à 1080p en webcam et jusqu'à 4K avec OBS.

### Puis-je recopier l'écran du téléphone et utiliser sa caméra en même temps ?

Avec Mirror Howl, oui : la fenêtre de l'appareil bascule entre Screen et Camera, et Mirror Howl Camera continue de marcher dans les autres applis. scrcpy affiche soit l'écran, soit la caméra, selon la session.

### Pourquoi ma caméra Android s'arrête-t-elle quand je change d'appli ?

Android ne laisse une appli démarrer la caméra que depuis un écran visible. Mirror Howl garde un service au premier plan pour qu'une caméra déjà lancée continue en arrière-plan, et avec le contrôle activé, il peut aussi démarrer la caméra depuis l'arrière-plan.

## Prochaines étapes

Installe Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), suis [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional), et lis la section [Camera](https://github.com/proSamik/mirror-howl#camera) du README. Pour la partie recopie d'écran, vois [Les meilleures façons de recopier et contrôler un téléphone Android depuis un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) ; si tu as aussi un iPhone, [Comment activer la caméra dans Recopie de l'iPhone](/blogs/enable-camera-iphone-mirroring-alternative) traite ce cas.

Si tu enregistres des appels ou des tutos avec la caméra du téléphone, [Subclip](subclip:inline-webcam-recording) est un éditeur vidéo IA avec une appli macOS qui transforme l'enregistrement en court clip. Et si tu écris des guides d'installation comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) suit s'ils se positionnent sur « téléphone android comme webcam mac » et s'ils sont cités par la recherche IA.
