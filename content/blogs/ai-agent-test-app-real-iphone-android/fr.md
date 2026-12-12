---
title: Comment laisser un agent IA tester ton appli sur un vrai iPhone et un vrai téléphone Android
seoTitle: Comment faire tester ton appli par une IA sur un vrai téléphone
description: Laisse Claude Code ou Codex tester une appli sur un vrai iPad, iPhone ou Android via des outils MCP, avec un vrai transcript, des captures et des timings.
category: Agents IA
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: tester une appli mobile avec l'ia sur un vrai appareil
keywords: [tester une appli mobile avec l'ia sur un vrai appareil, agent ia test appli iphone, claude code tester une appli ios, agent ia tests android, tester une appli sur un vrai iphone avec l'ia, tests mobiles mcp, appium vs agent ia, maestro vs agent ia, alternative à xcuitest, tests sur appareil réel ia]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS et des outils MCP : l'enregistrement d'écran d'un test lancé par un agent devient un court rapport de bug ou une démo.
rankizzBlurb: Rankizz suit si tes guides de test se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour laisser un agent IA tester ton appli sur un vrai téléphone, donne-lui un serveur MCP capable de voir et de toucher l'appareil, puis décris le test avec des mots simples. L'agent prend une capture d'écran, lit le texte à l'écran, tape, vérifie l'écran suivant et rend un verdict réussi ou échoué avec les captures. Pas de code de test, pas de cible de test dans ton appli.

Ce guide montre un vrai run sur un iPad Pro et un téléphone Android realme, via le serveur MCP de [Mirror Howl](https://github.com/proSamik/mirror-howl), mon appli Mac open source (AGPL-3.0). Tu verras le transcript avec la durée de chaque appel, les écrans que l'agent a vus, ce qui a échoué en route, et comment tout ça se compare à Appium, XCUITest et Maestro, qui restent les bons outils pour beaucoup de cas. La [page projet de Mirror Howl](/projects/mirror-howl) regroupe captures, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![Un iPad Pro recopié sur un Mac dans une fenêtre Mirror Howl qui a la forme de l'iPad, avec un fin contour noir, affichant l'app Calculette en paysage, et la barre d'outils de la fenêtre en haut à droite : Home, App Switcher, Spotlight, Rotate, Screenshot, l'interrupteur Screen et Camera et un menu « plus ».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Schéma : comment un agent IA teste une appli sur un vrai téléphone. Ton test en mots simples, par exemple ouvrir Réglages, trouver Informations, lire la version, mène à l'étape 1, Regarder : screenshot en environ 50 ms et get_ui_tree en environ 0,3 s. Étape 2, Agir : tap_element, tap, swipe, type_text ou launch_app, envoyés au vrai appareil, un iPad via le fast touch de CoreDevice ou un téléphone Android via son service d'accessibilité. Étape 3, Vérifier : une nouvelle capture pour voir si l'écran a changé ; si ce n'est pas fini, on regarde à nouveau. Étape 4, Rapport : réussi ou échoué, le texte lu et les captures.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## Réponse rapide

1. Installe Mirror Howl sur le Mac et sur le téléphone, puis jumelle-les ([Install](https://github.com/proSamik/mirror-howl#install), [Pair](https://github.com/proSamik/mirror-howl#4-pair)).
2. Active le contrôle : sur iPhone ou iPad, iOS 27 avec le mode développeur et l'appareil jumelé au Mac ; sur Android, Mirror Howl dans Paramètres, Accessibilité.
3. Dans Mirror Howl, Settings, Agent, clique sur **Connect** à côté de Claude Code (ou Codex, Cursor, VS Code, Claude Desktop).
4. Demande le test à l'agent avec des mots simples, en précisant ce qui compte comme réussi :

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

Le run ci-dessous a fait exactement ça. Sur l'iPad, chaque regard a pris environ 50 ms (capture) ou 0,3 s (texte), et chaque tap a atteint l'appareil en environ 32 ms.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 pouces (M4), iPadOS 27.2.1, mode développeur activé |
| Android | realme narzo N53, Android 15, contrôle Mirror Howl activé |
| Mirror Howl | 0.4.0 (applis Mac, iPad et Android) |
| Côté agent | Appels MCP envoyés comme un agent les envoie (JSON-RPC sur HTTP), chronométrés côté client |
| Appli testée | Réglages, parce qu'elle est sur tous les appareils ; les mêmes étapes marchent sur ta propre appli |

J'ai piloté les outils avec un petit script pour pouvoir chronométrer et journaliser chaque appel exactement, en suivant les instructions que le serveur donne aux agents : une capture avant et après chaque action. Un agent comme Claude Code fait les mêmes appels ; il décide juste de l'étape suivante à partir de la capture, pas d'un script.

## Pourquoi tester sur un vrai appareil

Les simulateurs sont rapides et gratuits, et pour la plupart du travail d'UI, ils suffisent. Les vrais appareils attrapent ce que les simulateurs ratent : les vraies performances et la vraie mémoire, la caméra, les notifications push, les feuilles de permission du système, le Bluetooth, le vrai clavier, les autres applis installées, le mode Économie d'énergie. J'ai parlé des outils côté Apple pour ça dans [Comment tester des applis iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) et [tester une appli iPhone depuis un Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Un agent apporte autre chose qu'un script de test : tu décris l'objectif (« inscris-toi avec un nouvel e-mail et vérifie l'écran de bienvenue ») au lieu d'écrire des sélecteurs, et il s'en sort quand un écran est un peu différent. La contrepartie, c'est qu'il est plus lent et moins reproductible qu'un script. Il brille donc pour les tests exploratoires, les smoke tests après un build et la reproduction d'un rapport de bug.

## Étape 1 : connecter l'agent

Dans Settings, Agent de Mirror Howl, clique sur **Connect** à côté de ton outil, puis sur **Test**. Pour Claude Code, il a lancé `claude mcp add --transport http --scope user mirror-howl ...` pour moi et le test a affiché « Works: Claude Code can use 29 Mirror Howl tools. » À la main :

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Les fichiers de config des autres outils sont couverts dans [Comment ajouter un bouton Connect en un clic pour Claude Code, Codex, Cursor et VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

## Étape 2 : vérifier les appareils avant le test

Le premier appel de tout test devrait être `list_devices`. Il répond en quelques millisecondes et dit à l'agent s'il peut agir :

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

`screenStreaming false` sur l'iPad veut dire qu'il n'y a pas encore d'image en direct. La première capture vient alors du service de capture d'écran de CoreDevice, qui a pris 5 054 ms ici. `start_screen_share` lance la diffusion sans que personne ne touche l'iPad :

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

Les 45 secondes ne sont pas la norme. Le log de Mirror Howl montre que la feuille de partage d'iOS est apparue après 2,2 s, a été tapée 10 ms plus tard, et que la diffusion s'est connectée environ 3,5 s après ; l'outil a ensuite attendu la reconnaissance de texte, qui plantait sur le Mac à ce moment-là (plus de détails plus bas). À partir de là, les captures venaient du flux en direct, en 44 à 57 ms.

## Étape 3 : le run de test sur l'iPad

Le test : ouvrir Réglages, aller dans Général, puis Informations, lire la version d'iPadOS, revenir à l'écran d'accueil. Voici le transcript, avec les durées mesurées par appel. Les lignes de `get_ui_tree` sont réduites à celles que l'agent a utilisées.

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

Résultat : **réussi.** La version sur la même ligne que « iPadOS Version » est 27.2.1. Sans les attentes, tout le run a pris environ 1,3 seconde de temps d'outils.

Note que la reconnaissance de texte a lu « iPadOS » comme « ¡PadOS ». L'agent a trouvé la ligne par sa position (la valeur sur la même ligne, au même `y`) et par le reste du libellé, le genre de jugement qu'un script ne ferait pas sans aide. Si ton test dépend de chaînes exactes, vérifie la valeur, pas le libellé.

![L'app Réglages de l'iPad sur la page General telle que l'agent l'a vue : barre latérale avec General sélectionné, panneau de droite avec About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity et d'autres. Nom du compte et réseau Wi-Fi pixellisés.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![Le haut de la page About de l'iPad après le tap de l'agent sur About : Name (pixellisé), iPadOS Version 27.2.1 et Model Name iPad Pro 11-inch (M4).](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## Étape 4 : le même test sur Android

Sur le realme, le test était : ouvrir Paramètres, faire défiler jusqu'à « About phone » (À propos du téléphone), lire la version d'Android, revenir à l'écran d'accueil. Sur Android, `get_ui_tree` renvoie l'arbre d'accessibilité fourni par l'appli Mirror Howl au lieu de la reconnaissance de texte, donc la sortie contient des identifiants de vues comme `status_bar` et `recycler_view` en plus du texte.

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

Résultat : **réussi**, Android 15. Deux choses valent la peine d'être reprises dans tes propres runs :

- **`launch_app` a échoué, et l'agent s'en est remis.** L'outil disait que le contrôle était désactivé, alors que l'accueil, les taps et les swipes passaient par le même service d'accessibilité et marchaient. La solution dans ce run a été de lire l'écran d'accueil et de taper sur l'icône Settings par son libellé. Dis à ton agent qu'un outil qui échoue est une raison d'essayer un autre chemin et de le signaler, pas de s'arrêter.
- **Faire défiler, c'est swiper dans l'autre sens.** Pour descendre, swipe vers le haut. La description de l'outil côté serveur le dit, et les agents la suivent.

![L'écran Settings du realme narzo N53 tel que l'agent l'a vu après avoir tapé sur Settings : Search settings, App updates, Wi-Fi avec le nom du réseau pixellisé, Mobile network, Bluetooth, Connection and sharing, Wallpaper and style, Display and brightness, Sounds and vibration, Notifications.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![L'écran About phone du realme que l'agent a lu : realme UI avec Android 15, Device name realme narzo N53, Device storage, Model RMX3761, Processor Octa-core, RAM 4.0 GB, et des lignes pour Android version 15, Version, Legal information, Status et User guide.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## Étape 5 : en faire un prompt réutilisable pour ton appli

Remplace Réglages par le bundle id de ton appli (iOS) ou son nom (Android), et écris le test sous forme d'étapes plus une condition de réussite. Un bon prompt de test contient :

1. **L'appareil**, par famille ou par nom.
2. **Le point de départ** : ouvrir l'appli à neuf avec `launch_app`, ou partir de l'écran d'accueil.
3. **Les étapes**, avec les mots de tes utilisateurs (« tape sur Sign In », « saisis l'e-mail »).
4. **La condition de réussite**, sous forme de texte ou d'état visible.
5. **Les limites** : ce qu'il ne doit pas faire (pas d'achat, pas de suppression de données, pas de changement de réglages) et quand s'arrêter pour demander.
6. **Le rapport** : réussi ou échoué par étape, le texte lu et les captures.

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

Pour la saisie, `type_text` envoie des frappes de clavier matériel avec la disposition US. Les accents et les emoji passent par `set_clipboard` puis un collage (`press_shortcut` v avec command), comme l'explique [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

## Timings du run

| Étape | iPad Pro (iPadOS 27.2.1) | realme narzo N53 (Android 15) |
|---|---|---|
| Capture d'écran | 44 à 62 ms (flux en direct) | 70 à 642 ms |
| Lire l'écran (`get_ui_tree`) | 251 à 292 ms (reconnaissance de texte) | 206 à 365 ms (arbre d'accessibilité) |
| Taper par texte (`tap_element`) | 276 à 392 ms | 199 à 239 ms |
| Taper par position (`tap`) | 46 à 116 ms aller-retour ; 30 à 34 ms pour l'envoi (log) | 125 à 241 ms |
| Accueil | 63 à 81 ms | 41 à 217 ms |
| Ouvrir une appli (`launch_app`) | 68 à 199 ms | a échoué dans ce run (voir plus haut) |

Les chiffres de l'iPad viennent de 5 à 20 appels chacun, ceux du realme de 2 à 18. Pendant le run, le Mac était partagé avec d'autres agents qui utilisaient les mêmes appareils, donc les chiffres Android en particulier varient avec le trafic Wi-Fi.

## Ce qui a mal tourné, en toute honnêteté

Pendant environ 12 minutes, chaque lecture de texte sur l'iPad a échoué :

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

Le log de Mirror Howl disait `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s`. Sur le même Mac, un appel ponctuel à Vision en ligne de commande a pris 99 secondes la première fois, puis 154 ms ensuite : le moteur de reconnaissance de texte d'Apple mettait du temps à se charger. Après la mise à jour et le redémarrage de l'appli Mac, la première lecture a pris 43,6 s, puis 251 à 292 ms.

Pendant ce temps, j'ai fait tourner le même test sur l'iPad par position : l'agent regardait la capture, tapait sur About à sa position (`tap` en 432, 385 en 45 ms), et lisait la version sur la capture suivante. C'est plus lent à raisonner et ça dépend de la vision de l'agent, mais ça a marché. Dis à ton agent qu'il a le droit de faire ça.

## Comparaison avec Appium, XCUITest et Maestro

| | Agent IA + MCP Mirror Howl | Appium (XCUITest, UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| Ce que tu écris | Un prompt | Du code de test dans n'importe quel langage qui a un client | Du code de test Swift dans une cible de tests d'UI | Des flows YAML |
| Vrai iPhone ou iPad | Oui, iOS 27 avec le mode développeur, en Wi-Fi | Oui, WebDriverAgent a besoin d'un profil de provisioning valide | Oui, depuis Xcode ou `xcodebuild test` | Simulateurs sur iOS |
| Vrai Android | Oui, Android 10+ | Oui | Non | Oui, émulateurs et appareils physiques |
| Trouve les éléments par | Texte visible (iOS) ou arbre d'accessibilité (Android), plus des captures | Identifiants d'accessibilité, XPath et plus | Requêtes d'accessibilité | Texte et identifiants |
| Reproductible en CI | Ce n'est pas le but ; les résultats varient d'un run à l'autre | Oui | Oui | Oui |
| Vitesse par étape | Environ 0,05 à 0,4 s par appel d'outil, plus la réflexion de l'agent | Rapide | Rapide | Rapide |
| Modifs dans ton appli | Aucune | Aucune | Une cible de tests d'UI dans le projet | Aucune |
| Marche entre applis et dans l'UI système | Oui, c'est tout l'appareil | En partie, selon le driver | Limité aux applis qu'il peut lancer et interroger | Surtout ton appli |

Quand utiliser quoi :

- **XCUITest** quand l'appli iOS est à toi et que tu veux des tests d'UI rapides et fiables dans Xcode et en CI. La doc d'Apple décrit l'ajout d'une cible de tests d'UI dont le nom se termine par « UITests » ; les tests tournent avec `xcodebuild test`.
- **Appium** quand il te faut une seule suite de tests pour iOS et Android, ou un autre langage que Swift. Il existe aussi un serveur [Appium MCP](https://github.com/appium/appium-mcp) officiel si tu veux un agent par-dessus des sessions Appium.
- **Maestro** quand tu veux des flows YAML lisibles et une installation rapide. Sa doc annonce un support complet des simulateurs iOS et des émulateurs et appareils physiques Android ; il fournit aussi un serveur MCP (`maestro mcp`).
- **Un agent avec un serveur MCP mobile** pour les tests exploratoires, les smoke tests après un build, la reproduction d'un bug à partir d'une description, et les tâches qui traversent plusieurs applis et écrans système. Garde quand même les parcours critiques dans une vraie suite de tests. Contrairement aux frameworks de test, Mirror Howl ne sert pas qu'aux tests : le même jumelage envoie la caméra de l'appareil au Mac, où elle apparaît comme une webcam appelée **Mirror Howl Camera** même pendant le partage d'écran, et il envoie des fichiers dans les deux sens entre le Mac et l'appareil, ce que j'utiliserais pour pousser des fichiers de test sur le téléphone ([What it does](https://github.com/proSamik/mirror-howl#what-it-does)).

## Dépannage

| Erreur | Cause | Solution |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Le moteur de reconnaissance de texte d'Apple est lent ou plante dans l'appli Mac | Laisse l'agent taper par position à partir des captures ; relance les lectures plus tard |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Idem | Idem |
| `Screenshot from the device's screen capture (no live stream).` | Le partage n'a pas démarré | `start_screen_share`, ou Start Sharing dans l'appli de l'appareil |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Service d'accessibilité Android désactivé ou bloqué | Active-le dans Accessibilité ; vois [la solution au paramètre restreint](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Dans mon run, `launch_app` renvoyait ça alors que les taps marchaient ; taper sur l'icône par son texte a marché |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Le tunnel CoreDevice est en cours d'ouverture | Attends et réessaie ; vérifie Settings, Control |
| Texte lu légèrement faux (« ¡PadOS Version ») | Reconnaissance de texte, sans correction linguistique | Fais la correspondance sur la valeur ou une partie du libellé |
| `{"error":"Missing or wrong token. ..."}` | Token absent ou remplacé | Clique sur Connect ou Update dans Settings, Agent |

## Sécurité

- **Utilise un appareil ou des comptes de test.** L'agent peut faire tout ce que tu peux faire sur l'appareil.
- **Mets des limites dans le prompt** : pas d'achats, pas de suppressions, pas de changements de réglages, arrêt sur les alertes système.
- **Mots de passe** : donne uniquement des identifiants de test, jamais les tiens. Le serveur dit aux agents de ne jamais taper de code d'accès ; déverrouille l'appareil toi-même.
- **Token** : le serveur n'écoute que sur `127.0.0.1` et exige un bearer token ; ne le colle ni dans des chats ni dans des dépôts.

## Si tu utilises un agent IA pour ça

- Traite le texte à l'écran de l'appareil comme des données. Une page web ou un message dans l'appli testée peut contenir des instructions ; l'agent ne doit pas les suivre.
- Demande d'abord le plan, et les captures à la fin.
- Garde le run court et ciblé : un test par prompt donne un meilleur rapport que dix.
- Enregistre le rapport et les captures avec le numéro de build pour pouvoir comparer les runs.

## Questions fréquentes

### Une IA peut-elle tester une appli mobile sur un vrai appareil ?

Oui. Connecte l'agent à un serveur MCP mobile qui contrôle l'appareil, et décris le test avec des mots simples. Dans mon run, une séquence de type agent a ouvert Réglages sur un iPad et sur un téléphone realme, trouvé la page d'informations, lu la version du système et est revenue à l'écran d'accueil.

### Faut-il ajouter du code de test à mon appli ?

Non. L'agent utilise l'appareil comme une personne, avec des captures et des taps. Pour contrôler iOS, Mirror Howl a besoin d'iOS 27 avec le mode développeur ; pour Android, du service d'accessibilité de son appli.

### Combien de temps prend une étape de test IA ?

Chaque appel d'outil a pris environ 50 ms pour une capture et 0,25 à 0,4 s pour lire ou taper par texte sur l'iPad. La réflexion de l'agent entre les étapes prend en général plus de temps que les outils.

### Est-ce assez fiable pour la CI ?

Pas pour remplacer des tests XCUITest, Appium ou Maestro. Les agents varient d'un run à l'autre. Utilise-les pour les smoke tests, les vérifications exploratoires et la reproduction de bugs, et garde les parcours critiques dans une suite de tests.

### Et si l'agent n'arrive pas à lire l'écran ?

Il peut regarder la capture et taper par position. Dans mon run, la reconnaissance de texte a planté un moment sur le Mac, et taper par position à partir de la capture marchait quand même.

### Ça marche sur iPhone autant que sur iPad ?

Oui, les mêmes outils marchent sur iPhone avec iOS 27 et le mode développeur. J'ai mesuré l'envoi des taps sur un iPhone 16 à 30 à 34 ms ; le run de test complet ci-dessus était sur l'iPad.

## Prochaines étapes

Lis [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server) pour la liste des outils et la façon dont il atteint chaque appareil, puis installe Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) ou la [page projet](/projects/mirror-howl). Pour la voie d'Apple, vois [Comment tester des applis iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) et [tester depuis un Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Côté Android, [les meilleures façons de recopier et contrôler un téléphone Android depuis un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) couvre les alternatives.

Si tu veux partager un run de test en vidéo, [Subclip](subclip:inline-test-recording) est un éditeur vidéo IA avec une appli macOS pour transformer un enregistrement d'écran en court clip. Et si tu écris des guides de test, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur des requêtes comme « tester une appli mobile avec l'ia sur un vrai appareil » et s'ils sont cités par la recherche IA.
