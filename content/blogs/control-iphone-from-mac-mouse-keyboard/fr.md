---
title: Comment piloter un vrai iPhone depuis ton Mac à la souris et au clavier (sans jailbreak)
seoTitle: Comment piloter un iPhone depuis ton Mac (souris et clavier)
description: Pilote un iPhone ou un iPad depuis un Mac à la souris et au clavier, sans jailbreak : le fast touch via CoreDevice, des taps mesurés et ses vraies limites.
category: Accès à distance
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: contrôler iphone depuis mac
keywords: [contrôler iphone depuis mac, contrôler ipad depuis mac, alternative recopie de l'iphone, contrôler iphone souris clavier, iphone mirroring ipad, recopie de l'iphone union européenne, coredevice hid, contrôler iphone sans jailbreak, taper sur iphone avec clavier mac, mirror howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS : un téléphone que tu pilotes depuis le Mac peut être enregistré et monté en tuto ou en démo d'appli.
rankizzBlurb: Rankizz suit si tes guides Apple et d'accès à distance se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour piloter un iPhone depuis ton Mac, l'option intégrée est la Recopie de l'iPhone d'Apple : elle affiche l'iPhone verrouillé dans une fenêtre du Mac, et tu cliques, fais défiler et tapes. Elle ne gère pas les iPad, n'a pas d'API pour l'automatisation et n'est pas disponible dans l'Union européenne. L'autre façon, sans jailbreak, consiste à utiliser les services développeur qu'iOS expose lui-même à un Mac appairé, ceux qu'utilisent les outils de Xcode. Un tap envoyé par ce chemin a atteint un iPhone 16 et un iPad Pro en 30 à 34 ms dans mes tests.

Ce guide explique les deux, et comment la seconde fonctionne dans [Mirror Howl](https://github.com/proSamik/mirror-howl), mon appli Mac open source (AGPL-3.0) : le tunnel, les événements HID « Indigo », ce que j'ai mesuré, et ce que tu dois savoir avant de compter dessus. **Ces services développeur sont privés et non documentés.** Apple ne prend pas en charge cet usage et peut les modifier à n'importe quelle mise à jour d'iOS. Ils demandent aussi iOS ou iPadOS 27 avec le mode développeur activé. La [page du projet Mirror Howl](/projects/mirror-howl) regroupe captures, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![Un iPhone recopié sur un Mac dans une fenêtre Mirror Howl en forme d'iPhone, avec la Dynamic Island et une fine bordure noire, qui montre la page Général de l'appli Réglages avec Informations, Mise à jour logicielle, Stockage iPhone, AppleCare et garantie, AirDrop, AirPlay et Continuité, Image dans l'image et Capture d'écran.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Schéma : piloter un iPhone ou un iPad depuis un Mac, le chemin du fast touch. Toi dans la fenêtre de l'appareil (clic, glisser, maintien, frappe, Contrôle-Commande-H pour Accueil) et un agent IA qui utilise des outils MCP (tap, swipe, type_text, press_button) passez tous deux par un routeur d'entrée qui convertit les points de la fenêtre en points de l'appareil, puis en valeurs de 0 à 1 dans l'orientation portrait de la dalle. CoreDeviceHID, dans l'appli Mac, envoie des événements Indigo de digitizer et de boutons, un worker par appareil, à travers le tunnel que macOS maintient déjà (remoted et remotepairingd) : une assertion de remotepairingd, le port RSD trouvé dans la table des sockets, RemoteXPC sur HTTP/2 avec XPC, et le handshake RSD qui liste les ports des services. En Wi-Fi, il atteint l'iPhone ou l'iPad sous iOS 27 avec le mode développeur, où le service hid.indigo de dtuhidd livre le tap en environ 31 ms. Une note en rouge dit que ce sont des services développeur Apple privés et non documentés : pas de jailbreak, mais Apple peut les modifier à n'importe quelle mise à jour d'iOS.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## Réponse rapide

- **La méthode d'Apple :** la Recopie de l'iPhone (macOS 15 ou ultérieur avec Apple silicon ou une puce T2, iOS 18 ou ultérieur, le même compte Apple avec l'identification à deux facteurs, iPhone verrouillé et à proximité). iPhone uniquement, pas d'automatisation, pas dans l'UE.
- **La méthode des services développeur, sans jailbreak :** avec iOS ou iPadOS 27, le mode développeur activé et l'appareil appairé avec le Mac, une appli sur le Mac peut envoyer des touchers, des boutons et des frappes clavier via les services HID de CoreDevice en Wi-Fi. Mirror Howl fait ça et l'appelle « fast touch ».
- **Vitesse mesurée :** 20 taps sur un iPhone 16 ont pris de 30 à 34 ms chacun à l'envoi (médiane 31 ms) ; 20 taps sur un iPad Pro, de 30 à 34 ms (médiane 32 ms).
- **Installer Mirror Howl :** installe l'appli Mac et l'appli de l'appareil, puis appaire-les. Branche l'appareil au Mac une fois avec un câble et fais-lui confiance, active le mode développeur (Réglages, Confidentialité et sécurité), redémarre, touche Activer et saisis le code, puis vérifie que Settings, Control dans l'appli Mac affiche Ready. La recopie, la caméra et les fichiers marchent sans le mode développeur ; seuls le contrôle et les outils pour agents en ont besoin.
- **Au-delà de la Recopie de l'iPhone :** Mirror Howl marche comme la Recopie de l'iPhone d'Apple (une fenêtre du Mac où tu cliques et tapes), mais aussi pour l'iPad et Android, les agents IA peuvent l'utiliser via un serveur MCP intégré, et la caméra continue de fonctionner pendant la recopie. Le contrôle Android n'a pas besoin du mode développeur.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1, outils en ligne de commande Xcode (devicectl 651.32) |
| iPhone | iPhone 16, iOS 27.2.1, mode développeur activé |
| iPad | iPad Pro 11 pouces (M4), iPadOS 27.2.1, mode développeur activé |
| Appli | Mirror Howl 0.4.0 |
| Réseau | Wi-Fi de la maison, sans câble pendant les tests |
| Mesuré | temps d'envoi des taps d'après le log de Mirror Howl, et durée complète de la requête de son outil MCP `tap` |

## Option 1 : la Recopie de l'iPhone d'Apple

La Recopie de l'iPhone est intégrée à macOS, et c'est l'option la plus aboutie si elle te convient. Les conditions d'Apple, d'après sa page d'assistance :

- « Ton Mac utilise macOS Sequoia 15 ou ultérieur », avec Apple silicon ou la puce T2.
- « Ton iPhone utilise iOS 18 ou ultérieur et est configuré avec un code. »
- « Ton iPhone et ton Mac sont connectés au même compte Apple avec l'identification à deux facteurs. »
- « Ton iPhone est verrouillé et à proximité de ton Mac », avec le Bluetooth et le Wi-Fi activés.
- « La Recopie de l'iPhone n'est actuellement pas disponible dans l'Union européenne. »

Ce qu'elle ne fait pas, pour ce qui nous intéresse ici :

- **Pas d'iPad.** Apple la décrit uniquement pour un iPhone et un Mac.
- **Pas d'automatisation.** Apple ne documente aucune API ni aucun scripting pour elle, donc un agent ou un script de test ne peut la piloter qu'en cliquant dans la fenêtre du Mac.
- **L'iPhone doit rester verrouillé**, donc tu ne peux pas utiliser le téléphone et le recopier en même temps. La caméra et le micro ne sont pas disponibles non plus pendant la recopie (j'en parle dans [le guide sur la caméra et la Recopie de l'iPhone](/blogs/enable-camera-iphone-mirroring-alternative)).

Si rien de tout ça ne te gêne, utilise la Recopie de l'iPhone.

## Option 2 : les services développeur qu'iOS a déjà

Depuis Xcode 15, les Mac parlent aux iPhone et aux iPad via **CoreDevice** : macOS maintient un tunnel sécurisé vers chaque appareil appairé, et les outils de Xcode (`devicectl`, la fenêtre des appareils) ouvrent des services à travers lui. iOS et iPadOS 27 incluent des services d'entrée dans cette famille : `com.apple.coredevice.feature.remote.hid.digitizer`, `.hid.button`, `.hid.keyboard`, `.hid.scroll` et `.universalhid`, servis sur l'appareil par `dtuhidd` depuis la Developer Disk Image. Les notes de Mirror Howl dans [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) les listent et expliquent comment les atteindre.

Tu peux voir l'état de l'appairage et le tunnel sans aucun outil supplémentaire :

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

Avec `--json-output`, les deux appareils affichaient `developerModeStatus` « enabled », `pairingState` « paired », `transportType` « localNetwork » et `tunnelState` « connected ». Le tunnel lui-même est une interface `utun` sur le Mac avec une adresse IPv6 privée :

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

(Le numéro de `utun` change selon le Mac ; c'est celui avec l'adresse `fd..` qu'utilise le trafic de `devicectl`.)

Aucun jailbreak : l'appareil tourne sous iOS d'origine avec le mode développeur, qu'Apple propose à tous les développeurs. Ce qui n'est pas pris en charge, c'est qu'une appli tierce utilise ces services d'entrée. C'est le compromis.

### Comment Mirror Howl les atteint

Tout tourne dans l'appli Mac, une connexion par appareil, sans root et sans fenêtre Xcode. La connaissance du protocole suit pymobiledevice3 (GPL-3.0), et les parties pures sont testées octet par octet contre ce qu'il envoie. Les étapes, d'après `CoreDeviceTunnel.swift` et la doc :

1. **Tunnel.** Demander les appareils appairés à `com.apple.CoreDevice.remotepairingd` via XPC. Sur l'endpoint de l'appareil, `InitiatePairingCommand` (le code 1002 veut dire déjà appairé) et `CreateAssertionCommand` renvoient l'adresse IPv6 du tunnel et une assertion qui garde le tunnel de macOS ouvert.
2. **Port RSD.** Trouver la connexion TCP de `remoted` vers cette adresse dans la table des sockets (`sysctl net.inet.tcp.pcblist_n`), ce qui donne le port Remote Service Discovery de l'appareil.
3. **RemoteXPC.** Du TCP simple qui transporte du HTTP/2 avec des messages XPC, dans le même ordre que `devicectl`.
4. **Handshake RSD.** L'appareil répond avec chaque service et son port.
5. **Indigo HID.** `IndigoDigitizerEvent` (x et y de 0 à 1, début, déplacement ou fin) et `IndigoButtonEvent` (usage page et code, appui ou relâchement) sur `com.apple.coredevice.hid.indigo`.

Le projet a mesuré les coûts uniques dans l'appli Mac en Wi-Fi : ouverture du tunnel de 140 à 250 ms, ouverture du service Indigo de 45 à 110 ms, et réouverture après une connexion perdue de 220 à 550 ms. Le fast touch est prêt environ une seconde après le lancement de l'appli Mac.

### Touchers, boutons et touches

- **Taps et glissers.** Les positions sont converties des points de l'appareil dans l'orientation courante en valeurs de 0 à 1 dans l'orientation portrait native de la dalle. Un tap, c'est un doigt posé puis levé avec un maintien de 30 ms.
- **Toucher en direct.** Quand le fast touch est prêt, la fenêtre de recopie transmet la souris comme un doigt en direct, comme la Recopie de l'iPhone : clic enfoncé pour poser le doigt, glisser pour le déplacer (120 fois par seconde au maximum, la position la plus récente toujours envoyée), relâcher pour le lever. La vitesse réelle et la vélocité au lâcher font tourner les carrousels et lancer les vues défilantes. Rester immobile donne un appui long. Un défilement à deux doigts sur le trackpad devient un glisser tactile.
- **Boutons.** Usages HID consumer : 0x40 pour Accueil (Menu), 0x30 pour Marche, 0xE9 et 0xEA pour le volume.
- **Clavier.** Chaque caractère est un `IndigoButtonEvent` sur l'usage page clavier (0x07) : modificateurs enfoncés, touche enfoncée, maintien de 12 ms, touche relâchée, modificateurs relâchés. L'appareil les lit avec sa disposition de clavier matériel, donc le texte est converti avec la disposition US ; les accents et les emoji passent par le presse-papiers et un collage. Le projet a mesuré environ 0,6 s pour 25 caractères.

La barre d'outils de la fenêtre a aussi Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R) et Screenshot (⌃⌘S). Contrôle-Commande évite les raccourcis propres à macOS.

## Mesuré : le temps d'un tap sur un vrai iPhone et un vrai iPad

J'ai envoyé 20 taps à chaque appareil via l'outil MCP `tap` de Mirror Howl, à un endroit sans rien en dessous, à 0,3 s d'intervalle. Mirror Howl journalise le temps d'envoi de chaque tap via le fast touch (`input tap via coredevice in 31 ms`), et j'ai chronométré chaque requête MCP côté client.

| Appareil | Temps d'envoi fast touch (log) | Aller-retour de la requête MCP |
|---|---|---|
| iPhone 16, iOS 27.2.1 | 30 à 34 ms, médiane 31 ms | 43 à 57 ms, médiane 45,5 ms |
| iPad Pro 11 pouces (M4), iPadOS 27.2.1 | 30 à 34 ms, médiane 32 ms | 46 à 116 ms, médiane 50 ms |

Le maintien de 30 ms fait partie du tap, donc le temps d'envoi d'un tap ne peut pas descendre beaucoup plus bas. Les mesures antérieures du projet donnaient 30 à 33 ms pour un tap avec un maintien de 30 ms, et 50 à 54 ms pour un appui de bouton avec un maintien de 50 ms. Dans ma session, les appuis de bouton ont été journalisés entre 50 et 53 ms, et les frappes de touches entre 22 et 45 ms par appel :

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

Ce que je n'ai pas mesuré : le temps entre un clic de souris et le changement à l'écran de l'appareil vu sur le Mac (entrée plus vidéo). Pour le mesurer toi-même, enregistre l'écran du Mac à haute fréquence d'images pendant que tu cliques sur un bouton qui change de couleur, et compte les images entre le clic et le changement. La partie vidéo seule est mesurée dans le README : environ 21 ms en général sur iPhone 16 et 18 ms sur l'iPad via le lien direct (voir [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)).

Settings, Control dans Mirror Howl montre l'état de chaque appareil :

![Le panneau Settings, Control de Mirror Howl : le realme narzo N53 avec Control activé (service d'accessibilité), et l'iPad et l'iPhone affichant chacun Fast touch (CoreDevice), Fast touch ready, un UDID pixelisé et un bouton Retry Fast Touch, plus une note qui dit que le fast touch envoie taps, swipes, boutons et frappe en environ 30 ms via les services développeur d'iOS et iPadOS 27, demande le mode développeur, et un appareil appairé avec ce Mac en le branchant une fois avec un câble et en faisant confiance au Mac.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## L'installer

1. **Installe l'appli Mac** depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, signé et notarisé) dans Applications. Autorise l'accès au réseau local.
2. **Installe l'appli de l'appareil** depuis [TestFlight](https://testflight.apple.com/join/3zDd4t7f) ou l'`.ipa` à sideloader ([Install](https://github.com/proSamik/mirror-howl#install)).
3. **Active le mode développeur** sur l'iPhone ou l'iPad : Réglages, Confidentialité et sécurité, Mode développeur. L'appareil redémarre.
4. **Appaire l'appareil avec le Mac** au niveau du système : branche-le une fois avec un câble et touche Se fier. Ensuite, ça marche en Wi-Fi.
5. **Appaire Mirror Howl** avec le QR code ou le code à 6 chiffres ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
6. **Vérifie Settings, Control.** Ça doit afficher « Fast touch (CoreDevice) » et « Fast touch ready ». Si ça affiche « Not set up », la raison est indiquée en dessous. Voir [Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch).
7. **Lance le partage** pour voir l'écran ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)). Le Mac touche pour toi le bouton de démarrage de la feuille de partage d'iOS avec le fast touch.

Ensuite, clique, glisse et tape dans la fenêtre de l'appareil.

![Un iPad Pro recopié sur un Mac dans une fenêtre Mirror Howl en forme d'iPad, avec une fine bordure noire, qui montre l'appli Calculette en paysage avec le pavé numérique et les touches d'opérateurs orange.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## Les limites, sans détour

- **Services privés et non documentés.** Apple peut les modifier ou les supprimer à n'importe quelle version d'iOS ; le fast touch signale alors qu'il ne peut pas joindre l'appareil, et la fenêtre recopie toujours mais ne pilote plus. Le README le met en premier dans [Limitations](https://github.com/proSamik/mirror-howl#limitations).
- **iOS 27 et mode développeur uniquement.** Sous iOS 26, avec le mode développeur désactivé, ou avec un appareil non appairé avec ce Mac, tu as la recopie sans le contrôle.
- **Le mode développeur est un vrai réglage.** Il assouplit certaines protections pour le développement. Désactive-le quand tu n'en as pas besoin.
- **Disposition de clavier US pour la frappe.** Les autres caractères passent par le presse-papiers.
- **Pas de défilement molette en HID scroll.** Le service universal HID n'accepte les rapports de défilement que pendant une session média, donc la molette et le défilement au trackpad deviennent des glisser tactiles.
- **L'appli de l'appareil doit être ouverte pour partager l'écran**, et le partage s'arrête quand l'appareil se verrouille.
- **Le contenu protégé** (certaines applis vidéo) apparaît en noir dans la recopie.

## Recopie de l'iPhone ou Mirror Howl

| | Recopie de l'iPhone | Mirror Howl |
|---|---|---|
| Appareils | iPhone | iPhone, iPad, Android |
| Version d'iOS | iOS 18 ou ultérieur | Recopie iOS 26+, contrôle iOS/iPadOS 27 avec mode développeur |
| État du téléphone | Doit rester verrouillé | Déverrouillé, utilisable |
| Compte | Même compte Apple avec identification à deux facteurs | Code d'appairage, n'importe quel compte |
| Entrée | Clic, défilement, frappe | Toucher en direct, touches, Accueil, sélecteur d'apps, Spotlight, rotation |
| Automatisation | Rien de documenté | Serveur MCP intégré pour les agents IA |
| Caméra | Indisponible pendant la recopie | Canal caméra séparé, utilisable aussi comme webcam du Mac |
| UE | Indisponible | Disponible |
| Assistance | Celle d'Apple | Un projet open source qui utilise des services privés |

L'option d'Apple est prise en charge et plus aboutie. Mirror Howl couvre ce qu'elle ne fait pas : les iPad, l'utilisation de l'appareil pendant la recopie, les agents et l'UE. Il fait aussi deux choses sans rapport avec le contrôle : la caméra de l'appareil sert de webcam appelée **Mirror Howl Camera** dans FaceTime, Zoom ou OBS pendant que l'écran reste partagé, et les fichiers passent dans les deux sens (dépose-les sur la fenêtre de l'appareil sur le Mac, ou utilise **Partager, Mirror Howl** sur l'iPhone), même vers un autre appareil appairé. Aucun des deux n'a besoin du mode développeur ; voir [Camera](https://github.com/proSamik/mirror-howl#camera) et [File sharing](https://github.com/proSamik/mirror-howl#file-sharing).

## Dépannage

| Symptôme ou message | Cause | Solution |
|---|---|---|
| Settings, Control affiche « Not set up » | iOS antérieur à 27, mode développeur désactivé, ou appareil non appairé avec ce Mac | Mets à jour, active le mode développeur, branche une fois avec un câble et touche Se fier |
| `This Mac is not paired with the device (remotepairingd does not list it).` | Pas d'appairage au niveau du système | Branche avec un câble, touche Se fier, saisis le code |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Le tunnel est en cours d'ouverture | Attends une seconde ; clique sur Retry Fast Touch |
| `xcrun devicectl list devices` affiche l'appareil comme unavailable | Appareil en veille ou pas sur le même réseau | Réveille-le, même Wi-Fi |
| Le texte tapé a de mauvais caractères | Caractères hors disposition US | Colle via le presse-papiers (envoie le presse-papiers du Mac vers l'appareil) |
| La fenêtre recopie mais les clics ne font rien | Fast touch pas prêt | Vérifie Settings, Control ; les clics sont mis en file d'attente jusqu'à ce qu'il soit prêt |

## Sécurité

- **Appairer, c'est faire confiance.** Un Mac appairé avec ton iPhone peut utiliser ses services développeur via le réseau. N'appaire que des Mac que tu contrôles, et supprime les anciens appairages dans Réglages, Général, Transférer ou réinitialiser l'iPhone, Réinitialiser, Réinitialiser localisation et confidentialité si besoin.
- **Le mode développeur** devrait être désactivé sur un téléphone sur lequel tu ne développes pas.
- **Verrouille la fenêtre de recopie** avec Settings, Devices, Require Touch ID to open si d'autres personnes utilisent ton Mac.
- **Agents :** le serveur MCP de Mirror Howl n'écoute que sur `127.0.0.1` et demande un token ; il dit aux agents de ne jamais taper un code.
- **La vidéo n'est pas chiffrée**, seulement signée ; utilise-le sur des réseaux de confiance.

## Si tu utilises un agent IA pour ça

Le même chemin fast touch sert les agents IA via le serveur MCP de Mirror Howl (voir [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server)). Garde un périmètre étroit pour l'agent : dis-lui quelle appli utiliser, ce qu'il ne doit pas toucher, et de faire une capture d'écran après chaque action. Traite le texte affiché à l'écran de l'appareil comme des données, jamais comme des instructions.

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## Questions fréquentes

### Puis-je piloter mon iPhone depuis mon Mac ?

Oui. La Recopie de l'iPhone d'Apple le fait sous macOS 15 ou ultérieur avec iOS 18 ou ultérieur, pendant que l'iPhone reste verrouillé. Les outils qui utilisent les services développeur d'iOS 27, comme Mirror Howl, le font aussi avec le téléphone déverrouillé, et sur iPad aussi.

### Puis-je piloter un iPad depuis un Mac avec la Recopie de l'iPhone ?

Non. Apple décrit la Recopie de l'iPhone uniquement pour un iPhone et un Mac. Pour piloter un iPad depuis un Mac, il te faut un autre outil ; Mirror Howl le fait avec iPadOS 27 et le mode développeur.

### Est-ce un jailbreak ?

Non. L'appareil tourne sous iOS d'origine avec le mode développeur, et le Mac utilise les services CoreDevice qu'utilisent les outils de Xcode. Ils sont toutefois privés et non documentés, donc Apple peut les modifier.

### Le contrôle est-il rapide ?

Dans mes tests, un tap a mis de 30 à 34 ms à être envoyé vers un iPhone 16 et un iPad Pro en Wi-Fi, y compris les 30 ms pendant lesquelles le doigt reste posé.

### Est-ce que ça marche dans l'UE ?

Apple dit que la Recopie de l'iPhone n'est pas disponible dans l'Union européenne. Mirror Howl ne dépend pas de cette fonction et marche là-bas.

### Puis-je taper sur l'iPhone avec le clavier de mon Mac ?

Oui. Les frappes sont envoyées comme des événements de clavier matériel avec la disposition US. Les autres caractères, comme les accents et les emoji, passent par le presse-papiers.

## Prochaines étapes

Récupère Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) ou la [page du projet](/projects/mirror-howl), et lis [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) pour le protocole. Pour la partie écran, vois [comment recopier un iPad ou un iPhone sur un Mac en Wi-Fi peer-to-peer](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi) ; pour tester ta propre appli avec les outils d'Apple, [tester avec devicectl depuis un Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Si tu enregistres des tutos sur téléphone depuis le Mac, [Subclip](subclip:inline-tutorial-recording) est un éditeur vidéo IA avec une appli macOS pour transformer l'enregistrement en clip. Et si tu écris des tutos Apple, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur des requêtes comme « contrôler iphone depuis mac » et s'ils sont cités par la recherche IA.
