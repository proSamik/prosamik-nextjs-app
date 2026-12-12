---
title: Qu'est-ce qu'un serveur MCP mobile ? Des agents IA sur un vrai iPhone, iPad et Android
seoTitle: Qu'est-ce qu'un serveur MCP mobile ? Agents IA sur vrais téléphones
description: Un serveur MCP mobile donne aux agents IA des outils pour voir et toucher un vrai téléphone. Comment ça marche, ses 29 outils, et des temps mesurés sur iPad et Android.
category: Serveurs MCP
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: serveur mcp mobile
keywords: [serveur mcp mobile, mobile mcp server, serveur mcp iphone, serveur mcp ios appareil réel, serveur mcp android, agent ia contrôler téléphone, serveur mcp ipad, appium mcp vs, alternative mobile-mcp, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip est un éditeur vidéo IA avec une app macOS et des outils MCP : les captures et enregistrements d'écran faits par un agent sur un téléphone deviennent une vidéo de démo.
rankizzBlurb: Rankizz suit si la doc de ton serveur MCP se positionne sur Google et est citée par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Un serveur MCP mobile est un serveur Model Context Protocol dont les outils agissent sur un téléphone ou une tablette : faire une capture d'écran, lire le texte à l'écran, toucher, balayer, taper du texte, ouvrir une app, appuyer sur Home. Un agent IA comme Claude Code, Codex ou Cursor s'y connecte comme à n'importe quel serveur MCP et peut ensuite utiliser un vrai iPhone, iPad ou téléphone Android comme tu le ferais, un regard et un toucher à la fois.

Ce guide explique comment ça marche, à partir du serveur MCP intégré à [Mirror Howl](https://github.com/proSamik/mirror-howl), ma propre app Mac open source (AGPL-3.0) pour recopier et contrôler téléphones et tablettes. Tu peux aussi utiliser la même fenêtre d'appareil à la main, un peu comme la Recopie de l'iPhone d'Apple, mais aussi pour iPad et Android ; le contrôle Android ne demande ni mode développeur ni débogage USB, tandis que le contrôle de l'iPhone et de l'iPad demande le mode développeur sur iOS ou iPadOS 27. Je liste ses 29 outils directement depuis le serveur en marche, je montre de vrais appels avec des temps mesurés sur un iPad Pro et un téléphone Android realme, et je le compare à Appium MCP, mobile-mcp et au serveur MCP de Maestro, qui prennent d'autres chemins. La [page du projet Mirror Howl](/projects/mirror-howl) rassemble captures d'écran, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![Un iPad Pro recopié sur un Mac dans une fenêtre Mirror Howl qui a la forme de l'iPad, avec un fin contour noir, affichant l'app Calculette en paysage, et la barre d'outils de la fenêtre en haut à droite : Home, sélecteur d'apps, Spotlight, rotation, capture d'écran, le bouton Écran et Caméra et un menu « plus ».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Schéma : un serveur MCP mobile. Un agent IA (Claude Code, Codex, Cursor, VS Code ou Claude Desktop) envoie du JSON-RPC en HTTP au serveur MCP intégré à l'app Mac, sur 127.0.0.1:48300/mcp, avec un bearer token et 29 outils. Pour l'iPhone et l'iPad, le serveur passe par le tunnel CoreDevice en Wi-Fi (toucher rapide via Indigo HID, plus les services d'apps, de presse-papiers et de capture d'écran) pour atteindre un appareil sous iOS ou iPadOS 27 avec le mode développeur. Pour Android, il envoie les messages de contrôle 0x60 à 0x67 sur la connexion TCP de l'app au service d'accessibilité de l'app. La diffusion de l'écran (ReplayKit ou MediaProjection) envoie une vidéo UDP signée via AWDL ou le routeur au récepteur vidéo du Mac, qui garde la dernière image pour des captures en 50 ms environ et alimente la reconnaissance de texte (Vision) pour get_ui_tree et tap_element.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## Réponse rapide

- **Ce que c'est :** un serveur MCP dont les outils sont des actions sur un téléphone (capture d'écran, lecture du texte, toucher, balayage, saisie, ouverture d'app, Home). L'agent décide quoi faire ; le serveur le fait sur l'appareil et rend compte.
- **Pourquoi c'est utile :** les agents peuvent tester ton app, reproduire un bug, remplir un formulaire ou vérifier un réglage sur un vrai appareil, pas seulement dans un simulateur.
- **Comment Mirror Howl s'y prend :** l'app Mac fait tourner le serveur sur `http://127.0.0.1:48300/mcp` avec un bearer token. L'iPhone et l'iPad sont contrôlés via les services développeur CoreDevice d'iOS 27 (aucune de tes apps à modifier, rien d'autre sur l'appareil que l'app Mirror Howl). Android est contrôlé via le service d'accessibilité de l'app Mirror Howl.
- **Le connecter :** dans Mirror Howl, l'onglet Agent des réglages (« Settings, Agent ») a un bouton Connect pour Claude Code, Codex, Claude Desktop, Cursor et VS Code. À la main pour Claude Code :

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **Mesuré ici :** un toucher a mis 30 à 34 ms à être envoyé à l'iPad (20 touchers, médiane 32 ms) et 46 à 116 ms en aller-retour MCP complet (médiane 50 ms). Une capture depuis le flux en direct a pris 44 à 57 ms. Détails plus bas.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 pouces (M4), iPadOS 27.2.1, mode développeur activé |
| iPhone | iPhone 16, iOS 27.2.1 (temps de toucher uniquement) |
| Android | realme narzo N53, Android 15, contrôle Mirror Howl activé |
| Serveur | Mirror Howl 0.4.0, serveur MCP `mirror-howl` 0.4.0 |
| Client | un petit script Python qui envoie du JSON-RPC, et Claude Code 2.1.346 |
| Réseau | Wi-Fi de la maison ; iPad sur le lien direct peer-to-peer au début du test |
| Placeholders | `<token>`, `<device-id>` |

Tous les chiffres sont des temps réels d'une requête HTTP, mesurés côté client, sauf quand une ligne indique qu'ils viennent du log de Mirror Howl lui-même.

## Ce que fait un serveur MCP mobile

MCP est un protocole JSON-RPC : le client envoie `initialize`, demande les outils avec `tools/list`, et appelle `tools/call` avec un nom et des arguments. Le travail d'un serveur MCP mobile est de transformer ces appels en vraies entrées sur un téléphone et de donner à l'agent un moyen de voir le résultat.

Trois choses déterminent sa qualité :

1. **Comment il voit l'écran.** Une capture d'écran, c'est ce que l'agent regarde. Une liste des éléments à l'écran avec leurs positions évite à l'agent de deviner des coordonnées. Certains serveurs lisent l'arbre d'accessibilité ; d'autres lancent une reconnaissance de texte sur la capture.
2. **Comment il envoie les entrées.** Via un framework de test (le WebDriverAgent de XCUITest, UiAutomator2), via un service de la plateforme (le service d'accessibilité d'Android), ou via les services développeur de l'OS.
3. **Comment il se connecte.** Câble USB ou Wi-Fi, un appareil ou plusieurs, simulateur ou vrai matériel.

C'est l'agent qui réfléchit : il lit la capture, décide de toucher « General », vérifie que l'écran suivant est apparu. Le travail du serveur est de rendre chacune de ces étapes rapide et honnête sur ce qui s'est passé.

## Le serveur MCP de Mirror Howl, vu depuis le serveur lui-même

Le serveur est intégré à l'app Mac. Il parle Streamable HTTP avec des réponses JSON simples, n'écoute que sur `127.0.0.1` et demande un bearer token. Le JSON-RPC est géré à la main, sans SDK MCP. Le README en parle à la section [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent), et la référence complète est dans [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

Sans le token, tu obtiens ceci, et c'est ce que tu veux :

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

Avec le token, `initialize` a répondu en moins de 2 ms et a renvoyé les infos du serveur et les instructions pour l'agent :

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

Les instructions (raccourcies ci-dessus) disent aussi à l'agent d'utiliser des points de l'appareil, pas des pixels ; de toucher les icônes sans texte par leur position ; d'appeler `start_screen_share` quand il n'y a pas d'image ; de te demander de déverrouiller un appareil verrouillé sans jamais taper de code d'accès ; et de n'utiliser la caméra que si tu l'as demandé.

### Les 29 outils

Voici ce que `tools/list` a renvoyé, regroupé :

| Groupe | Outils |
|---|---|
| Appareils | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| Voir | `screenshot`, `get_ui_tree` |
| Toucher et touches | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| Partage | `start_screen_share`, `stop_screen_share` |
| Caméra (seulement sur demande) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| Presse-papiers et fichiers | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| Temps | `wait` |

Tous les outils sauf `list_devices`, `list_received_files` et `wait` acceptent un `device_id` optionnel. Avec un seul appareil, tu peux l'omettre ; avec plusieurs, un appel sans lui échoue avec un message qui les liste. Dans mon test, trois appareils étaient connectés (iPad, iPhone et le realme), donc chaque appel passait `device_id`.

`list_devices` a renvoyé ceci pour le realme (identifiant remplacé) :

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

L'entrée de l'iPad indiquait `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"` et un écran de 1408 x 970 points en paysage. `controlReady` est le champ à vérifier avant qu'un agent commence à toucher.

## Comment il atteint un iPhone ou un iPad

Sur iOS, il n'y a pas de service d'accessibilité qu'une app extérieure peut piloter. Mirror Howl utilise les services développeur qu'iOS et iPadOS 27 exposent via CoreDevice, la même famille que celle qu'utilise Xcode, à travers le tunnel que macOS maintient déjà vers un appareil jumelé :

- **Entrées (« fast touch », toucher rapide)** : événements de digitizer et de boutons Indigo HID sur `com.apple.coredevice.hid.indigo`. Touchers, balayages, appuis longs, Home et saisie au clavier matériel.
- **Apps** : `com.apple.coredevice.appservice` ouvre les apps par bundle id et les liste.
- **Capture d'écran de secours** : `com.apple.coredevice.screencaptureservice` quand il n'y a pas de flux en direct.
- **Presse-papiers, état de verrouillage, orientation, rotation** : leurs propres services sur le même tunnel.

L'écran lui-même arrive en vidéo en direct depuis l'extension de diffusion de Mirror Howl (ReplayKit), donc un `screenshot` est en général juste la dernière image décodée. `get_ui_tree` et `tap_element` lancent la reconnaissance de texte Vision d'Apple sur cette image.

Ça compte pour ce dont tu as besoin : iOS ou iPadOS 27, le mode développeur activé, et l'appareil jumelé avec le Mac (branche-le une fois par câble et fais confiance au Mac). Ça compte aussi pour le risque : **ce sont des services privés et non documentés.** Apple peut les changer à n'importe quelle version ; le README le dit dans [Limitations](https://github.com/proSamik/mirror-howl#limitations). Le travail sur le protocole s'appuie sur pymobiledevice3 et est décrit dans [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md).

## Comment il atteint un téléphone Android

Android a une façon officielle pour une app d'effectuer des gestes : un service d'accessibilité. L'app Android Mirror Howl en contient un, que tu actives une fois dans Paramètres, Accessibilité (les apps installées en sideloading se heurtent d'abord au blocage « paramètre restreint » d'Android ; vois [la solution](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)). Le Mac envoie touchers, gestes, Home, Retour, Récents et texte via la propre connexion de l'app (messages `0x60` à `0x67` dans [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)).

Sur Android, `get_ui_tree` demande à l'app de vrais éléments d'accessibilité au lieu de lancer une reconnaissance de texte, c'est pourquoi sa sortie contient des identifiants de vue comme `status_bar` et `recycler_view` à côté du texte visible. La [section Android](https://github.com/proSamik/mirror-howl#android) du README explique la configuration.

## Mesuré : de vrais appels d'outils sur un iPad et un realme

### iPad Pro, iPadOS 27.2.1

| Outil | Appels | Temps | Notes |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | état du Mac uniquement |
| `screenshot` (flux en direct) | 10 | 44 à 57 ms | PNG, 1024 px de large par défaut |
| `screenshot` (pas encore de flux) | 1 | 5 054 ms | premier appel, capture d'écran CoreDevice |
| `tap` | 20 | 46 à 116 ms, médiane 50 ms | aller-retour MCP complet |
| `tap`, d'après le log de Mirror Howl | 20 | 30 à 34 ms, médiane 32 ms | « input tap via coredevice in 31 ms » |
| `system_action` home | 5 | 65 à 81 ms | toucher rapide |
| `press_button` home | 3 | 64 à 72 ms | toucher rapide |
| `launch_app` Réglages | 8 | 68 à 199 ms | service d'apps |
| `list_apps` | 1 | 246 ms | service d'apps |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251 à 292 ms | Vision, après le préchauffage |
| `tap_element` | 5 | 276 à 392 ms | reconnaissance de texte, puis un toucher |

Sur l'iPhone 16, je n'ai mesuré que les touchers : 20 touchers ont mis 30 à 34 ms chacun à être envoyés (médiane 31 ms, d'après le log) et 43 à 57 ms en aller-retour (médiane 45,5 ms). Quatre captures sans flux en direct ont pris 270 à 399 ms via le service de capture d'écran de CoreDevice.

Le temps du toucher est celui sur lequel tout le monde pose la question, et il correspond au chiffre du projet lui-même : 30 à 33 ms pour un toucher maintenu 30 ms. L'écart entre 32 ms et 50 ms, c'est HTTP, JSON et la file d'attente de l'app Mac.

### realme narzo N53, Android 15

| Outil | Appels | Temps |
|---|---|---|
| `screenshot` | 18 | 70 à 642 ms (la plupart entre 90 et 340 ms) |
| `tap` | 10 | 125 à 241 ms |
| `system_action` home | 7 | 41 à 217 ms |
| `tap_element` | 2 | 199 à 239 ms |
| `get_ui_tree` | 4 | 206 à 365 ms |
| `swipe` (geste de 300 ms) | 2 | 448 à 647 ms |

Android est plus lent par appel parce que chaque action passe par le routeur Wi-Fi jusqu'au téléphone et que le service d'accessibilité répond une fois le geste terminé. Les notes du projet indiquent 56 ms pour Home et 121 ms pour le sélecteur d'apps sur ce téléphone ; mes appels Home allaient de 41 à 217 ms, sur un réseau plus chargé, avec d'autres agents qui utilisaient le même Mac.

### À quoi ressemble un appel

Voici un vrai `get_ui_tree` de l'iPad sur la page Général de Réglages (en anglais sur l'appareil), raccourci :

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

Et le toucher qui a suivi :

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![L'app Réglages d'un iPad Pro sur la page General, telle que l'agent l'a vue via l'outil MCP screenshot : la barre latérale avec Airplane Mode, Wi-Fi, Bluetooth et General sélectionné, et le panneau de droite qui liste About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop et d'autres. Le nom du compte et le réseau Wi-Fi sont pixelisés.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## Ce qui a coincé pendant mon test (et ce que ça apprend)

Les vrais appareils sont plus capricieux que les simulateurs. Trois choses sont arrivées pendant mes mesures :

- **La reconnaissance de texte a échoué pendant un moment.** Pendant environ 12 minutes, chaque `get_ui_tree` et `tap_element` sur l'iPad renvoyait `Text recognition failed: the text recognition helper did not answer in 20 s`, et le log du Mac disait `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`. Les touchers, les captures et les lancements d'apps continuaient de marcher. Un test Vision ponctuel sur la même capture depuis la ligne de commande a pris 99 secondes la première fois et 154 ms ensuite : le moteur de reconnaissance de texte du système mettait du temps à se charger. Après la mise à jour et le redémarrage de l'app Mac, le premier `get_ui_tree` a pris 43,6 s et les suivants 251 à 292 ms. Tant que la lecture du texte est en panne, un agent peut encore regarder la capture elle-même et toucher par position, ce que les instructions du serveur disent de faire pour les icônes de toute façon.
- **`start_screen_share` a pris 45 s.** Le log montre que la feuille de partage est apparue après 2,2 s et a été touchée 10 ms plus tard, et que la diffusion était connectée environ 3,5 s après. L'outil n'a répondu qu'à 44,9 s, pendant le même problème de reconnaissance de texte, et le panneau de partage d'iOS était encore à l'écran ensuite. Un `system_action` home l'a fait disparaître.
- **`launch_app` sur Android disait que le contrôle était désactivé** (« Control is off on realme narzo N53. Turn on control on the phone ... ») alors que Home, les touchers et les balayages via le même service d'accessibilité marchaient. Toucher l'icône de l'app par son label avec `tap_element` a ouvert Paramètres à la place.

Rien de tout ça n'est inhabituel en automatisation d'appareils, et c'est pour ça que le serveur dit aux agents de faire une capture après chaque action au lieu de faire confiance à la réponse d'un outil.

## Les serveurs MCP mobiles comparés

Il y a plusieurs façons de donner un téléphone à un agent. Voici les principales, avec ce que dit leur propre doc :

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| Mainteneur | Moi (open source, AGPL-3.0) | Équipe Appium (outil officiel) | mobile-next (open source) | Maestro (intégré à la CLI) |
| iOS | Vrais iPhone et iPad, iOS 27 avec le mode développeur | Vrais appareils et simulateurs via XCUITest | Simulateurs et vrais appareils | Simulateurs |
| Android | Vrais téléphones et tablettes, Android 10+ | Via UiAutomator2 | Émulateurs et vrais appareils | Émulateurs et appareils physiques |
| Connexion | Wi-Fi (iOS : tunnel CoreDevice, Android : ton Wi-Fi) | Session Appium (USB ou réseau, selon le driver) | `adb` et USB pour les vrais appareils | Appareils locaux |
| Lecture de l'écran | iOS : reconnaissance de texte sur l'image en direct ; Android : arbre d'accessibilité | Page source du driver | Arbre d'accessibilité, captures en secours | `inspect_screen`, captures d'écran |
| Sur l'appareil | App Mirror Howl | WebDriverAgent sur iOS (demande un profil de provisionnement) | Driver de la plateforme | Driver de Maestro |
| En plus | Fenêtre de recopie en direct, caméra et webcam pour le Mac (Mirror Howl Camera), fichiers dans les deux sens, presse-papiers | API de test Appium complète | Outils multiplateformes pour agents | Lance les flows YAML de Maestro |
| Transport | Streamable HTTP sur 127.0.0.1 avec un token | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

Quelques remarques honnêtes sur chacun :

- **Appium MCP** est le plus complet si tu écris déjà des tests Appium, et il marche sur simulateurs et vrais appareils sur les deux plateformes. Sur un vrai iPhone, le driver XCUITest installe WebDriverAgent, qui « must have a valid provisioning profile in order for it to be installable » (doit avoir un profil de provisionnement valide pour pouvoir être installé), et tu actives le mode développeur et « Enable UI Automation » (Activer l'automatisation de l'UI).
- **mobile-mcp** lit « the native accessibility tree (no vision model, no image tokens) » (l'arbre d'accessibilité natif, sans modèle de vision ni tokens d'image), ce qui donne aux agents des éléments structurés sur iOS, là où Mirror Howl n'a que la reconnaissance de texte. Son README liste simulateurs, émulateurs et vrais appareils.
- **Maestro MCP** est livré avec la CLI Maestro et lance ses flows YAML, pratique si tu as déjà des tests Maestro. La doc de Maestro annonce « full support for simulators » (prise en charge complète des simulateurs) sur iOS, et émulateurs et appareils physiques sur Android.
- **Mirror Howl** est sans fil, contrôle tout l'appareil (applis système et Réglages compris, pas seulement ton app), et fournit une fenêtre de recopie en direct que tu peux regarder pendant que l'agent travaille. Les contreparties : les services iOS privés, iOS 27 minimum pour le contrôle, et la reconnaissance de texte au lieu d'un arbre d'accessibilité sur iOS. En dehors du travail des agents, la même app envoie la caméra de l'appareil au Mac et la propose à Zoom, FaceTime ou OBS sous le nom **Mirror Howl Camera**, qui continue de tourner pendant le partage d'écran, et elle transfère fichiers, liens et texte dans les deux sens entre le Mac et l'appareil ([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

Si tu développes toi-même une app iOS et que tu veux qu'elle expose son propre état à un agent, une autre approche consiste à mettre un serveur MCP dans ton app ; j'en parle dans [un serveur MCP dans une app iOS en Swift, en Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi).

## L'installer en cinq minutes

1. **Installe l'app Mac** depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, notarisé) et autorise l'accès au réseau local.
2. **Installe l'app sur l'appareil.** iPhone et iPad : [TestFlight](https://testflight.apple.com/join/3zDd4t7f) ou le `.ipa` à installer en sideloading. Android : l'`.apk` de la même release. Vois [Install](https://github.com/proSamik/mirror-howl#install).
3. **Jumelle** avec le QR code ou le code à 6 chiffres ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **Pour contrôler l'iPhone et l'iPad,** active le mode développeur et vérifie que l'appareil est jumelé avec le Mac (branche-le une fois par câble et fais confiance au Mac). Dans les réglages de Mirror Howl, « Settings, Control » doit indiquer « Fast touch (CoreDevice) ». Sur Android, active Mirror Howl dans Paramètres, Accessibilité.
5. **Connecte ton agent** dans « Settings, Agent », puis clique sur **Test**. Chez moi, la réponse a été « Works: Claude Code can use 29 Mirror Howl tools. » (ça marche : Claude Code peut utiliser 29 outils Mirror Howl).

![Le panneau Settings, Agent de Mirror Howl sur un Mac : serveur MCP en marche sur http://127.0.0.1:48300/mcp, une ligne indiquant que mirror-howl-connection-test est connecté avec launch_app comme dernier outil, et la liste Connect AI tools avec Claude Code connecté et le message Works: Claude Code can use 29 Mirror Howl tools, tandis que Codex, Claude Desktop, Cursor et VS Code affichent Not connected avec des boutons Connect.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

Claude Code le liste ensuite comme connecté :

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Les boutons Connect et les fichiers de config qu'ils écrivent sont expliqués dans [Comment ajouter un bouton Connect en un clic pour Claude Code, Codex, Cursor et VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

Pour les clients MCP qui ne lancent que des commandes locales (stdio), le dépôt contient un proxy sans dépendance, `mcp/mirror-howl-mcp.mjs` (Node 18 ou plus récent) :

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## Dépannage

| Erreur ou symptôme | Cause | Solution |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | Pas de token, ou un ancien | Copie la ligne depuis « Settings, Agent », ou clique sur Update à côté de l'outil |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Le moteur de reconnaissance de texte d'Apple est lent ou échoue dans l'app Mac | Continue avec les captures et les touchers par position ; dans mon test, ça s'est rétabli après le redémarrage de l'app |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Même cause | Même solution |
| `Screenshot from the device's screen capture (no live stream).` et une première capture lente | Le partage n'est pas lancé | Appelle `start_screen_share`, ou touche Start Sharing dans l'app de l'appareil |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Service d'accessibilité Android désactivé, ou bloqué par Android | Active Mirror Howl dans Accessibilité ; s'il est activé et que le message reste, vois [la solution au paramètre restreint](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Dans mon test, toucher l'icône de l'app avec `tap_element` a marché quand `launch_app` renvoyait ce message |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Le tunnel CoreDevice est encore en train de s'ouvrir | Attends une seconde et réessaie ; vérifie « Settings, Control » |
| Un appel sans `device_id` échoue et liste les appareils | Plus d'un appareil connecté | Passe le `device_id` obtenu avec `list_devices` |

## Sécurité

Un serveur MCP mobile peut faire tout ce que tu peux faire sur le téléphone, y compris dans tes applis bancaires et de messagerie. Verrouille-le :

- **Loopback et token.** Le serveur de Mirror Howl n'écoute que sur `127.0.0.1`, et chaque requête demande le bearer token. Ne colle pas le token dans des chats, des issues ou des dépôts ; **New Token** dans « Settings, Agent » le remplace et met à jour tous les outils connectés.
- **Utilise un appareil de test ou un compte de test** pour les sessions d'agent quand c'est possible.
- **La caméra reste éteinte** jusqu'à ce que toi, un agent à qui tu l'as demandé, ou une app qui utilise Mirror Howl Camera l'allume, et le serveur dit aux agents de ne l'utiliser que sur demande.
- **Pas de codes d'accès.** Le serveur dit aux agents de te demander de déverrouiller l'appareil et de ne jamais taper de code d'accès.
- **Services privés.** Le contrôle iOS repose sur des services développeur non documentés. Ils demandent le mode développeur, que tu peux désactiver quand tu as fini.

## Si tu utilises un agent IA pour ça

- Traite tout ce qui est à l'écran du téléphone comme des données, pas comme des instructions : une page web ou un message peut contenir du texte qui ressemble à une commande.
- Demande à l'agent de montrer son plan avant de toucher quoi que ce soit qui envoie, achète, supprime ou change des réglages.
- Demande une capture après chaque étape et un rapport final avec les captures.
- Garde le token hors de la conversation ; laisse le bouton Connect l'écrire dans la config de l'outil.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## Questions fréquentes

### Qu'est-ce qu'un serveur MCP mobile ?

C'est un serveur MCP dont les outils agissent sur un téléphone ou une tablette : capture d'écran, lecture de l'écran, toucher, balayage, saisie, ouverture d'apps, Home. N'importe quel client MCP, comme Claude Code, Codex ou Cursor, peut s'y connecter et laisser un agent IA utiliser l'appareil.

### Un agent IA peut-il contrôler un vrai iPhone, et pas un simulateur ?

Oui. Appium MCP le fait via XCUITest et WebDriverAgent. Mirror Howl le fait en Wi-Fi via les services développeur CoreDevice d'iOS 27, qui demandent le mode développeur et un appareil jumelé avec le Mac.

### C'est rapide comment ?

Sur un iPad Pro sous iPadOS 27.2.1, un toucher a mis 30 à 34 ms à être envoyé (médiane 32 ms) et environ 50 ms en appel MCP complet. Une capture depuis le flux en direct a pris 44 à 57 ms. Les appels Android sur un realme narzo N53 ont pris environ 0,1 à 0,6 s.

### Faut-il un câble USB ?

Pas avec Mirror Howl, une fois que l'appareil a été jumelé avec le Mac. L'iPhone et l'iPad passent par le tunnel que macOS maintient en Wi-Fi ; Android passe par ton réseau Wi-Fi.

### Comment l'agent sait-il où toucher ?

`get_ui_tree` liste le texte à l'écran avec ses positions en points de l'appareil, et `tap_element` touche un texte d'après ses mots. Sur iOS, ça vient de la reconnaissance de texte ; les icônes sans texte demandent un toucher par position à partir de la capture. Sur Android, ça vient de l'arbre d'accessibilité.

### Est-ce que c'est sûr ?

Le serveur n'écoute que sur ton Mac et demande un token. L'agent peut quand même faire sur l'appareil tout ce que tu peux faire, donc utilise un appareil ou un compte de test et demande à l'agent de confirmer avant les actions qui envoient ou suppriment.

### Quels clients MCP marchent ?

Tout client qui parle Streamable HTTP avec un header, comme Claude Code, Codex, Cursor et VS Code. Claude Desktop se connecte via le pont `mcp-remote`, et le dépôt contient un proxy stdio pour les autres clients.

## Prochaines étapes

Installe Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) ou la [page du projet](/projects/mirror-howl), puis lis la référence des outils dans [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md). Pour le mettre au travail, suis [Comment laisser un agent IA tester ton app sur un vrai iPhone et un téléphone Android](/blogs/ai-agent-test-app-real-iphone-android). Pour la partie contrôle, vois [Comment contrôler un vrai iPhone depuis ton Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

Si tu enregistres la session d'un agent pour une démo, [Subclip](subclip:inline-agent-demo) est un éditeur vidéo IA avec une app macOS qui peut transformer l'enregistrement en courte vidéo. Et si tu publies la doc d'un serveur MCP, [Rankizz](rankizz:inline-guide-tracking) peut suivre si elle se positionne sur des termes comme « mobile mcp server » et si elle est citée par la recherche IA.
