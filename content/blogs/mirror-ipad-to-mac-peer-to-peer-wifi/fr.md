---
title: Comment recopier un iPad ou un iPhone sur un Mac en Wi-Fi peer-to-peer, comme la recopie de l'iPhone et AirDrop
seoTitle: Comment recopier un iPad ou un iPhone sur Mac en Wi-Fi direct
description: Recopie un iPad ou un iPhone sur un Mac via AWDL, le Wi-Fi peer-to-peer d'AirDrop : le chemin vidéo ReplayKit, la vraie sortie awdl0 et la latence mesurée.
category: Accès à distance
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: recopier ipad sur mac
keywords: [recopier ipad sur mac, recopier iphone sur mac, awdl wi-fi peer to peer, recopier ipad sur mac sans routeur wi-fi, appli recopie d'écran ipad mac, replaykit broadcast extension mac, recopie d'écran ipad faible latence, alternative à airplay ipad vers mac, sidecar vs recopie, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS : l'écran d'un iPad ou d'un iPhone recopié sur le Mac peut être enregistré et monté en démo d'appli.
rankizzBlurb: Rankizz suit si tes tutos Apple se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour recopier un iPad sur un Mac, tu peux utiliser AirPlay vers Mac (Centre de contrôle, Recopie de l'écran, choisis le Mac), ou une appli qui envoie l'écran en vidéo. Le chemin le plus rapide pour une telle appli est celui qu'utilisent AirDrop et Continuité : AWDL, le lien Wi-Fi peer-to-peer d'Apple, directement de l'iPad au Mac sans passer par ton routeur. Sur les mêmes appareils, ça a divisé par environ 4 le pire délai d'une image recopiée par rapport au routeur.

Ce guide montre comment ça marche dans [Mirror Howl](https://github.com/proSamik/mirror-howl), ma propre appli Mac open source (AGPL-3.0), qui fonctionne comme la recopie de l'iPhone d'Apple (une fenêtre Mac dans laquelle tu cliques et tapes) mais aussi pour l'iPad et Android, laisse les agents IA utiliser l'appareil grâce à un serveur MCP intégré, et garde la caméra fonctionnelle pendant la recopie. Il couvre la broadcast extension ReplayKit sur l'iPad, le lien AWDL et comment le voir sur ton Mac avec `ifconfig`, la latence mesurée tirée du README du projet, et ce que j'ai vu sur un vrai iPad Pro, y compris le moment où il est resté discrètement sur le routeur. La [page du projet Mirror Howl](/projects/mirror-howl) regroupe captures d'écran, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![Un iPhone recopié sur un Mac dans une fenêtre Mirror Howl qui a la forme de l'iPhone, avec la Dynamic Island et une fine bordure noire, montrant la page General de l'app Settings avec About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture et Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Schéma : trois chemins réseau. Direct, par défaut : un seul saut en Wi-Fi peer-to-peer, de la broadcast extension de l'iPhone ou de l'iPad via AWDL, le lien d'AirDrop, directement vers Mirror Howl sur le Mac ; iPad 18 ms en typique, 24 ms pour les 5 % les pires ; iPhone 21 ms en typique, 29 ms pour les 5 % les pires. Routeur : deux sauts, par les airs jusqu'au routeur Wi-Fi, qui met en file d'attente, renvoie et est partagé avec tous les autres appareils, puis de nouveau par les airs jusqu'au Mac ; iPad 24 ms en typique, 98 ms pour les 5 % les pires ; iPhone 34 ms en typique, 110 ms pour les 5 % les pires. Android : toujours deux sauts via le routeur, car Android n'a pas d'AWDL ; realme narzo N53, Android 15, UDP : environ 16 ms en typique, environ 60 ms pour les 5 % les pires. Une note indique que chaque image traverse deux fois les airs via le routeur et attend dans sa file, donc les pires images arrivent environ 4 fois plus tard ; le routeur sert de repli quand le lien direct n'est pas prêt en 3 secondes, et le lien direct est retenté chaque minute.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## Réponse rapide

1. **Sans rien installer :** sur l'iPad, ouvre le Centre de contrôle, touche Recopie de l'écran et choisis ton Mac (AirPlay vers Mac). Bien pour montrer ; aucun contrôle depuis le Mac.
2. **Avec contrôle, iPhone seulement :** la recopie de l'iPhone d'Apple (macOS 15 ou plus récent, iOS 18 ou plus récent, iPhone verrouillé). Elle ne gère pas les iPad.
3. **iPad ou iPhone, en peer-to-peer, avec contrôle :** Mirror Howl. Installe l'appli Mac depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) et l'appli de l'appareil depuis [TestFlight](https://testflight.apple.com/join/3zDd4t7f), appaire, touche **Start Sharing**. Laisse Settings, Connection sur **Direct** (le réglage par défaut) et garde le Wi-Fi activé des deux côtés ; ils n'ont pas besoin d'être sur le même réseau pour la vidéo, mais l'appairage et le contrôle l'utilisent.

Mesuré sur un iPad Pro 11 pouces (M4) via le lien direct : 18 ms en typique, 24 ms pour les 5 % les pires, de bout en bout pendant des balayages.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 pouces (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (chemin de connexion seulement) |
| Appli | Mirror Howl 0.4.0 |
| Réseau | routeur Wi-Fi domestique, 2,4/5 GHz, avec d'autres appareils connectés |
| Chiffres de latence | tirés du README de Mirror Howl ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)) ; lignes de log et sortie `ifconfig` tirées de ma session |

## Ce qu'est AWDL, honnêtement

AWDL (Apple Wireless Direct Link) est le Wi-Fi peer-to-peer maison d'Apple. Deux appareils Apple se parlent directement via leurs radios Wi-Fi, sans point d'accès, pendant que chacun reste sur son réseau Wi-Fi habituel. Le guide de sécurité des plateformes d'Apple décrit AirDrop comme utilisant le Bluetooth Low Energy et une « technologie Wi-Fi peer-to-peer créée par Apple » ; AirPlay en peer-to-peer et les fonctions Continuité utilisent le même genre de lien.

Quelques points vrais et souvent mal compris :

- **Ce n'est pas un protocole documenté.** Apple ne publie pas la spécification d'AWDL. Des chercheurs l'ont rétro-conçu (le projet Open Wireless Link), mais les applis ne parlent jamais AWDL elles-mêmes.
- **Les applis y accèdent via le framework Network.** Une appli met `includePeerToPeer = true` sur son browser Bonjour, son listener ou sa connexion, et le système peut alors utiliser AWDL. Le listener Mac de Mirror Howl fait exactement ça (« Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity »), et sur l'iPad le réglage Direct interdit toute interface non peer-to-peer pour la connexion vidéo, pour qu'iOS ne puisse pas choisir le routeur à la place.
- **La radio est partagée.** La même radio Wi-Fi porte AWDL et ta connexion Wi-Fi normale, donc les deux se partagent le temps d'antenne pendant qu'AWDL est actif (les chercheurs qui l'ont étudié le décrivent comme changeant de canal selon un planning). C'est aussi pour ça que les deux appareils doivent avoir le Wi-Fi activé, même sans être connectés à un réseau.
- **C'est réservé à Apple.** Android n'a rien de comparable, c'est pourquoi Android passe toujours par le routeur.

### Voir AWDL sur ton Mac

Sur un Mac, AWDL est l'interface réseau `awdl0`. La mienne, avec l'adresse MAC et l'adresse IP masquées :

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` veut dire que le lien est actif. Il n'a qu'une adresse IPv6 link-local (`fe80::`), c'est pourquoi les pairs se trouvent avec Bonjour plutôt que par IP. Les versions récentes de macOS affichent aussi une interface `llw0` à côté.

Les compteurs d'octets de l'interface montrent si quelque chose l'a utilisée :

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

Environ 7,5 Go étaient arrivés via `awdl0` sur mon Mac depuis son dernier démarrage, essentiellement de la vidéo recopiée.

Et le log de Mirror Howl nomme l'interface de chaque connexion. Quand j'ai ouvert l'appli sur l'iPad et lancé le partage :

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(Utilise `/usr/bin/log` dans zsh : `log` tout seul est une commande intégrée du shell.)

## Comment la vidéo va de l'iPad au Mac

![Schéma : le chemin vidéo. Sur l'iPhone ou l'iPad, la broadcast extension prend une image d'écran ReplayKit, l'encode avec l'encodeur matériel (HEVC avec repli H.264, temps réel, sans B-frames), la découpe en datagrammes et signe chacun avec HMAC-SHA256, puis envoie de l'UDP via AWDL. Sur le Mac, le récepteur UDP vérifie chaque signature et réassemble l'image, VideoToolbox la décode en matériel, et l'image la plus récente est affichée immédiatement tandis que les images en retard sont abandonnées. Des données perdues déclenchent une demande d'image clé, et chaque seconde le Mac signale les pertes pour que le débit s'adapte, via une connexion de contrôle TCP toujours ouverte pour l'appairage, les infos de l'appareil et la synchro d'horloge. Android suit le même trajet depuis MediaProjection, un moteur de rendu OpenGL qui redessine la dernière image 4 fois par seconde sur un écran immobile, et MediaCodec, via le routeur Wi-Fi. Replis : pas d'UDP veut dire vidéo en TCP ; pas de lien direct en 3 secondes veut dire le routeur, avec le lien direct retenté chaque minute ; plus de 3 Mo en attente fait abandonner des images jusqu'à la prochaine image clé.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

La section [video path](https://github.com/proSamik/mirror-howl#the-video-path) du README, en bref :

1. **Broadcast extension ReplayKit.** Toucher Start Sharing ouvre la feuille de partage d'iOS (« Everything on your screen, including notifications, will be recorded », c'est-à-dire que tout ce qui est à l'écran, notifications comprises, sera enregistré) et lance la broadcast extension de Mirror Howl, un petit processus qu'iOS fait tourner pendant le partage d'écran, même quand tu changes d'appli. Elle reçoit chaque image de l'écran à la taille choisie par iOS. Sur l'iPad de test, c'est 1918 x 1322, pas les 2420 x 1668 de la dalle, et les images n'arrivent que quand l'écran change.
2. **Encodeur matériel.** HEVC en temps réel sans B-frames (H.264 quand HEVC ne démarre pas), faible latence, débit adaptatif. Quand l'écran cesse de changer, il renvoie une dernière fois l'image sous forme d'image clé nette, pour qu'un écran immobile ne reste jamais flou.
3. **Datagrammes UDP signés.** Chaque image est découpée en datagrammes et chacun est signé (HMAC-SHA256), pour que personne d'autre sur le réseau ne puisse injecter d'images. La vidéo n'est pas chiffrée.
4. **Mac.** Vérifier les signatures, réassembler, décoder en matériel avec VideoToolbox, afficher immédiatement l'image la plus récente et abandonner celles en retard. Les données perdues reçoivent en réponse une nouvelle image clé, et le débit suit les pertes que le Mac signale chaque seconde.
5. **TCP à côté.** Une connexion TCP reste ouverte pour l'appairage, les infos de l'appareil et les messages de contrôle, et transporte la vidéo quand l'UDP ne passe pas.

La broadcast extension est légère : le log de Mirror Howl indiquait « broadcast extension memory 10 MB, peak 10 MB » juste après son démarrage sur l'iPad, puis 11 Mo avec un pic à 15 Mo plus tard.

![Le panneau Screen Sharing de l'iPad pendant que Mirror Howl partage l'écran : la note indiquant que tout ce qui est à l'écran, notifications comprises, sera enregistré, une icône d'enregistrement rouge, Screen Sharing, Mirror Howl avec un chrono à 00:39, et Stop Sharing.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## Latence mesurée : lien direct contre routeur

Tiré du README, mesuré sur les mêmes appareils et le même réseau, 40 secondes de balayages sans interruption, de bout en bout (le direct a été remesuré pour la version 0.4 ; le routeur vient de la mesure précédente) :

| Appareil | Direct, typique (p50) | Direct, 5 % les pires (p95) | Routeur, typique (p50) | Routeur, 5 % les pires (p95) |
|---|---|---|---|---|
| iPad Pro 11 pouces (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

Pour reprendre le README : « Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready. » Autrement dit, via le routeur, le délai typique est environ 1,5 fois plus élevé et les pires images arrivent environ 4 fois plus tard, ce qui se voit en saccades pendant le défilement ; le routeur reste le repli quand le lien direct n'est pas prêt.

Pour comparaison, un realme narzo N53 sous Android 15 a mesuré environ 16 ms en typique et environ 60 ms pour les 5 % les pires en UDP (fenêtres de 5 secondes : 11 à 18 ms et 51 à 98 ms). Ce téléphone passe toujours par le routeur, car Android n'a pas d'AWDL.

Le chiffre à regarder, ce sont les 5 % les pires. Une image typique est rapide dans les deux cas ; ce sont les images bloquées dans la file du routeur derrière le reste du trafic qui font saccader le défilement.

### Ce que j'ai vu pendant ma session

Ce n'est pas un benchmark (l'écran était surtout immobile, pas le test de balayage de 40 secondes), mais ça montre les deux chemins sur un vrai réseau :

- **Direct (awdl0), iPad, activité légère :** les fenêtres de log de 5 secondes affichaient un p50 de 11 à 13 ms et un p95 de 13 à 18 ms, avec des pics occasionnels à un p95 de 155 à 179 ms.
- **Routeur (en0), iPad, après le redémarrage de l'appli Mac :** p50 de 13 à 15 ms et p95 de 22 à 34 ms pendant plusieurs minutes.

C'est la deuxième ligne qui vaut la peine d'être connue. Quand l'appli Mac a été mise à jour et relancée pendant ma session, le broadcast de l'iPad s'est reconnecté via le routeur et y était encore environ 15 minutes plus tard, alors que l'iPhone s'était connecté via le lien direct. Settings, Devices le montrait clairement :

![Le panneau Settings, Devices de Mirror Howl : realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), un bouton Pair New Device, Appearance System, Connection Direct (recommended) avec une note expliquant que Direct connecte l'appareil à ce Mac en Wi-Fi peer-to-peer, comme AirDrop, et que Router passe par ton réseau Wi-Fi, et l'option de lancer le partage à la première connexion d'un appareil activée.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

Le README précise que l'appareil se replie sur le routeur quand le lien direct n'est pas prêt en 3 secondes, et retente le lien direct chaque minute. Si ton appareil affiche « Wi-Fi router » pendant longtemps, arrête puis relance le partage : ça crée une nouvelle connexion qui essaie d'abord le lien direct.

## Pas à pas : recopier un iPad sur un Mac avec Mirror Howl

### 1. Installer

- **Mac :** `Mirror-Howl-<version>.dmg` depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), dans Applications. Il est signé avec un Developer ID et notarisé. Autorise l'accès au réseau local.
- **iPad ou iPhone :** rejoins la [bêta TestFlight](https://testflight.apple.com/join/3zDd4t7f), ou sideloade `Mirror-Howl-<version>-sideload.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)). Autorise l'accès au réseau local quand c'est demandé.

Configuration requise : macOS 26 ou plus récent, iOS ou iPadOS 26 ou plus récent pour la recopie, Wi-Fi activé des deux côtés.

### 2. Appairer

Le Mac affiche **Pair New Device** avec un QR code. Scanne-le avec l'appareil photo de l'iPad, ou choisis le Mac dans l'appli et vérifie que les deux affichent le même nombre à 6 chiffres, ou tape le code. Les détails sont dans [Pair](https://github.com/proSamik/mirror-howl#4-pair). Pas besoin du même compte Apple.

### 3. Lancer le partage

Touche **Start Sharing** dans l'appli iPad, ou clique dessus dans la liste des appareils sur le Mac. iOS affiche toujours sa feuille de partage ; avec le fast touch (iPadOS 27 avec le mode développeur), le Mac touche pour toi le bouton de démarrage de la feuille. Le Mac lance aussi le partage tout seul une fois, à la première connexion d'un appareil, sauf si tu as désactivé cette option ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. Utiliser la fenêtre

L'iPad a une fenêtre à sa forme, avec ses vrais coins et une fine bordure noire, en taille réelle (1 point Mac par point de l'appareil) ou la plus grande qui tient. Elle pivote avec l'appareil.

![Un iPad Pro recopié sur un Mac dans une fenêtre Mirror Howl qui a la forme de l'iPad, montrant l'app Calculator en mode paysage.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

Amène le pointeur en haut pour la barre d'outils : Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R), Screenshot (⌃⌘S) et le basculement Screen ou Camera (⌃⌘C). Contrôler l'iPad depuis le Mac est un autre sujet : [Comment contrôler un vrai iPhone depuis ton Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

### 5. Vérifier le chemin

Settings, Devices affiche « Direct (peer-to-peer) » ou « Wi-Fi router » pour chaque appareil. Les builds de debug ont aussi un overlay (⌥⌘D) avec le codec, la taille, la fréquence d'images, le débit, le temps de décodage, la latence p50 et p95, le chemin et le transport. Dans les builds de release, les lignes de log ci-dessus donnent les mêmes chiffres toutes les 5 secondes.

## Les autres façons d'afficher un iPad sur un Mac

| | AirPlay vers Mac | Sidecar | Recopie de l'iPhone | Mirror Howl |
|---|---|---|---|---|
| Sens | iPad ou iPhone vers Mac | Mac vers iPad (l'iPad comme second écran) | iPhone vers Mac | iPad, iPhone ou Android vers Mac |
| iPad | Oui | C'est la cible, pas la source | Non | Oui |
| Contrôle depuis le Mac | Non | Sans objet | Oui | Oui (iOS/iPadOS 27, mode développeur) |
| Installation | Aucune | Aucune | Aucune | Appli Mac et appli sur l'appareil |
| Réseau | AirPlay, peer-to-peer ou réseau | Sans fil ou USB | Sans fil | AWDL en direct, repli sur le routeur |
| Automatisation | Non | Non | Non | Serveur MCP intégré |

Sidecar est souvent proposé dans les résultats de recherche pour ça, mais il fait l'inverse : il étend l'écran du Mac sur l'iPad. Si tu veux l'écran de l'iPad lui-même sur le Mac, c'est AirPlay vers Mac, une appli comme Mirror Howl, ou un câble avec l'enregistrement vidéo de QuickTime (qui affiche l'écran d'un iPhone ou d'un iPad comme source caméra).

Mirror Howl va aussi au-delà de l'écran. La caméra de l'iPad est envoyée comme un flux à part à côté de l'écran, donc pendant la recopie tu peux basculer la fenêtre sur Camera ou choisir **Mirror Howl Camera** comme webcam dans FaceTime ou Zoom ([Camera](https://github.com/proSamik/mirror-howl#camera)). Fichiers, liens et texte passent dans les deux sens via le même appairage, et un iPhone et un iPad peuvent même s'envoyer des choses en Wi-Fi peer-to-peer quand le Mac n'est pas là ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)) ; avec le mode développeur activé, toi ou un agent IA pouvez toucher, taper et lire l'écran de l'iPad depuis le Mac.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Settings, Devices affiche « Wi-Fi router » au lieu de « Direct (peer-to-peer) » | Le lien direct n'était pas prêt en 3 s, ou l'appareil s'est reconnecté via le routeur | Attends une minute pour la nouvelle tentative, ou arrête puis relance le partage |
| `ifconfig awdl0` affiche `status: inactive` | Wi-Fi désactivé, ou AWDL inutilisé | Active le Wi-Fi ; AWDL s'active quand un service peer-to-peer est utilisé |
| L'appareil affiche « Paired, Mac not found » | Appli Mac fermée, Mac en veille, ou injoignable | Ouvre Mirror Howl sur le Mac, réveille-le ; Try Again |
| Message de réseau local sur l'iPad | Accès au réseau local refusé | Réglages, Confidentialité et sécurité, Réseau local, active Mirror Howl |
| Alerte iOS « Live Broadcast ... has stopped » | Le partage s'est arrêté à cause d'un problème (le Mac était absent plus de 30 s) | Relance le partage ; l'arrêter toi-même le termine sans l'alerte |
| Fenêtre noire | Contenu protégé, ou appareil verrouillé | Le partage se met en pause quand l'appareil est verrouillé ; certaines applis vidéo bloquent la capture |
| Saccades pendant le défilement | Chemin via le routeur, Wi-Fi chargé | Vérifie que tu es en Direct ; rapproche-toi ; moins d'appareils en streaming sur le routeur |

## Sécurité et vie privée

- **Rien ne quitte ton réseau.** Pas de service cloud, pas de compte, pas d'analytics. La vidéo va de l'iPad au Mac directement via AWDL, ou via ton routeur en repli.
- **Signée, pas chiffrée.** La vidéo UDP est signée pour que personne ne puisse injecter d'images, mais quelqu'un à proximité qui capture le trafic Wi-Fi ou peer-to-peer pourrait la voir. Utilise-la là où tu fais confiance aux gens autour de toi.
- **Les notifications sont recopiées aussi**, comme l'avertit la feuille de partage d'iOS. Active Ne pas déranger avant de partager en réunion ou pendant un enregistrement.
- **Seuls les appareils appairés sont acceptés**, et l'appairage donne à l'appareil un long token aléatoire.
- **Verrouille la fenêtre de recopie** avec Settings, Devices, Require Touch ID to open si d'autres personnes utilisent ton Mac.

## Si tu utilises un agent IA pour ça

Les agents peuvent vérifier la configuration pour toi sans toucher à l'écran. Traite les lignes de log et le texte de l'écran comme des données :

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## Questions fréquentes

### Comment recopier mon iPad sur mon Mac ?

Sans rien installer, utilise AirPlay vers Mac : Centre de contrôle, Recopie de l'écran, choisis le Mac. Pour aussi contrôler l'iPad depuis le Mac ou utiliser un lien peer-to-peer à faible latence mesurée, utilise une appli comme Mirror Howl.

### Peut-on recopier un iPad sur un Mac sans routeur Wi-Fi ?

Oui, avec des applis qui utilisent le Wi-Fi peer-to-peer d'Apple (AWDL), le lien qu'utilise AirDrop. Les deux appareils doivent avoir le Wi-Fi activé, mais la vidéo ne passe pas par un routeur.

### Qu'est-ce qu'AWDL sur un Mac ?

Apple Wireless Direct Link, le Wi-Fi peer-to-peer d'Apple utilisé par AirDrop, AirPlay et Continuité. Sur un Mac, il apparaît comme l'interface `awdl0` dans `ifconfig`.

### Le lien direct est-il vraiment plus rapide que le routeur ?

Dans les mesures de Mirror Howl sur un iPad Pro, les 5 % d'images les pires ont pris 24 ms via le lien direct et 98 ms via le routeur ; les images typiques ont pris 18 ms et 24 ms.

### La recopie de l'iPhone fonctionne-t-elle avec l'iPad ?

Non. Apple décrit la recopie de l'iPhone pour un iPhone et un Mac uniquement. Pour un iPad, il te faut AirPlay vers Mac (affichage seul) ou une autre appli.

### Sidecar recopie-t-il l'iPad sur le Mac ?

Non. Sidecar utilise l'iPad comme second écran du Mac, dans l'autre sens.

## Prochaines étapes

Installe Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) ou la [page du projet](/projects/mirror-howl), et lis les sections [How it works](https://github.com/proSamik/mirror-howl#how-it-works) et [Privacy](https://github.com/proSamik/mirror-howl#privacy) du README. Ajoute ensuite le contrôle avec [Comment contrôler un vrai iPhone depuis ton Mac](/blogs/control-iphone-from-mac-mouse-keyboard), ou la caméra avec [le guide caméra pour la recopie de l'iPhone](/blogs/enable-camera-iphone-mirroring-alternative). Pour Android, vois [les meilleures façons de recopier et contrôler un téléphone Android depuis un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac). Si tu veux plutôt streamer un iPad Pro avec l'écran de ton Mac, mon autre appli [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) fait ça.

Si tu enregistres des démos d'appli depuis un iPad recopié, [Subclip](subclip:inline-demo-recording) est un éditeur vidéo IA avec une appli macOS pour transformer l'enregistrement en courte vidéo. Et si tu écris des tutos Apple, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur des termes comme « mirror ipad to mac » et s'ils sont cités par la recherche IA.
