---
title: Comment tester une appli iPhone depuis ton Mac avec une API HTTP de debug et devicectl (pour qu'un agent IA fasse le QA)
seoTitle: Tester une appli iPhone depuis le Mac avec devicectl
description: Installe, lance et inspecte une appli sur un vrai iPhone avec xcrun devicectl, ajoute une API HTTP réservée à DEBUG et laisse un agent IA faire le QA.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [tester une appli ios depuis le terminal, devicectl installer une appli, devicectl process launch arguments, devicectl copy from app container, agent ia tester appli ios sur un vrai iphone, serveur http debug ios, capture d'écran iphone depuis l'appli, arguments de lancement ios tests, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone a été construit et testé comme ça : Claude Code installait les builds, ouvrait les écrans et vérifiait les captures sur un vrai téléphone.
rankizzBlurb: Rankizz suit si tes guides de développement iOS se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Tu peux tester une appli iPhone sur un vrai appareil depuis le terminal du Mac, sans toucher le téléphone et sans target de tests UI. À la fin de ce guide, tu auras trois briques : `xcrun devicectl` pour installer, lancer avec des arguments et copier des fichiers depuis et vers le téléphone ; une petite API HTTP dans ton build Debug qui ouvre des écrans, renvoie des captures et exécute des actions réservées aux tests ; et un script d'un seul fichier qu'un agent IA comme Claude Code peut appeler pour faire le QA de l'appli tout seul.

J'ai construit AI Video Editor de Subclip comme ça pendant trois jours, sur un vrai iPhone 16, avec Claude Code qui s'occupait de l'essentiel : installer, lancer, vérifier. Le [post sur le rendu avec WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter) en donne une version courte, comme une étape parmi d'autres ; ici, c'est le workflow complet, avec tous les pièges rencontrés. Les ID d'appareil, tokens, adresses et bundle ID ci-dessous sont des valeurs fictives.

![Schéma : à gauche, le Mac exécute xcodegen et xcodebuild avec son propre dossier de derived data, xcrun devicectl pour installer, lancer avec --terminate-existing et des arguments après un double tiret, copy from, copy to et les logs de crash, ainsi qu'un script d'aide, curl ou un agent IA qui utilise un bearer token tiré du fichier d'appairage. À droite, l'iPhone exécute le build Debug, qui doit être au premier plan, écran allumé et Verrouillage auto sur Jamais, et un serveur HTTP sur le port 48081 avec la vérification du token, des routes projet, frame et review, un endpoint MCP et des routes réservées à DEBUG pour naviguer, faire des captures, exécuter du JavaScript dans le WebView, importer une vidéo et supprimer un projet. devicectl parle au téléphone par USB ou par appairage Wi-Fi ; le script parle HTTP sur le même Wi-Fi.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## Pourquoi tester comme ça

- **Le simulateur ne suffisait pas.** L'appli rend la vidéo dans WebKit et enregistre avec la caméra ; les deux se comportent différemment sur un appareil. Il fallait de toute façon des vérifications sur un vrai téléphone.
- **Un agent ne peut pas toucher le téléphone.** Mais il sait lancer des commandes shell et lire des images. Donne-lui des commandes qui ouvrent un écran et renvoient un JPEG, et il peut vérifier lui-même son travail sur l'interface.
- **Les tests UI sont longs à écrire pour une appli qui bouge vite.** Les écrans changeaient plusieurs fois par jour. Une poignée de routes de debug a suivi le rythme ; une suite de tests, non.
- **Tout est une commande.** Chaque vérification tient en une ligne de shell que toi ou l'agent pouvez relancer, coller dans un rapport ou mettre dans un script.

## Réponse rapide

1. Compile pour l'appareil depuis le terminal : `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. Installe et lance : `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, puis `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. Dans l'appli, démarre un petit serveur HTTP sur le réseau local avec un bearer token, et ajoute des routes `#if DEBUG` pour `debug/ui` (naviguer) et `debug/screen` (capture d'écran).
4. Écris le token et l'adresse dans un fichier d'appairage, lis-le avec `devicectl device copy from`, et enveloppe les appels dans un script avec `ui <action>` et `shot <name>`.
5. Sur le téléphone de test, mets **Verrouillage auto** sur **Jamais**, garde l'appli au premier plan et ferme la recopie de l'iPhone (iPhone Mirroring).

## Sur quoi j'ai fait tourner tout ça

| Élément | Valeur |
|---|---|
| Mac | Apple Silicon, macOS 27, outils en ligne de commande de Xcode 27.2 |
| Téléphone | iPhone 16, mode développeur activé, appairé au Mac |
| Appli | SwiftUI, Swift 6, projet généré avec XcodeGen, iOS 18 et plus |
| Serveur dans l'appli | Listener Network.framework sur le port 48081, bearer token |
| Agent | Claude Code dans le terminal du même Mac |
| Valeurs fictives | `<device-id>`, `<phone-ip>` (par exemple `192.168.x.x`), `<token>`, `app.example.myapp` |

## Étape 1 : Prépare le téléphone de test

Deux réglages qui font gagner des heures :

- **Réglages, Affichage et luminosité, Verrouillage auto : Jamais.** Chaque réinstallation ferme l'appli, et le téléphone repasse alors sur son minuteur de verrouillage normal. Un téléphone verrouillé refuse les lancements.
- **Mode développeur activé, et Mac approuvé.** Si ce n'est pas encore fait, lis [comment tester une appli iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).

Ensuite, trouve l'ID de l'appareil :

```bash
xcrun devicectl list devices
```

Tu dois voir ton téléphone avec son nom, un identifiant et un état comme `available (paired)`. Utilise cet identifiant comme `<device-id>` plus bas. Si le téléphone n'apparaît pas, déverrouille-le, branche le câble une fois et accepte la demande de confiance.

## Étape 2 : Compile, installe et lance depuis le terminal

Compile pour n'importe quel appareil iOS et garde les produits du build dans ton propre dossier, pour toujours savoir où est le `.app` :

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Tu dois voir `BUILD SUCCEEDED`, puis `App installed`, puis `Launched application with app.example.myapp bundle identifier.` Si le build échoue avec une erreur de provisioning qui mentionne une capability, lis [le post sur XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml), qui explique la signature avec une clé d'API App Store Connect.

Trois détails sur `process launch` :

- **Mets `--` avant les arguments de ton appli.** Sans lui, devicectl essaie de lire `-testSignedIn` comme une de ses options et échoue avec le code de sortie 7 et `See 'devicectl --help' for more information.`
- **`--terminate-existing`** relance l'appli si elle tourne déjà, pour que les nouveaux arguments soient pris en compte.
- **`--console`** affiche le stdout de l'appli dans ton terminal jusqu'à sa fermeture. Je m'en suis servi pour l'appli de test du rendu, qui affiche des lignes de progression ; lance-la en arrière-plan et fais un grep du log.

## Étape 3 : Lis les arguments de lancement comme des hooks de test

Les arguments de lancement sont la façon la plus propre de mettre l'appli dans un état de test, parce qu'ils n'existent que pour ce lancement. Deux façons de les lire :

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

Les hooks que j'ai fini par avoir : `-skipOnboarding 1`, `-testSignedIn 1` (considérer l'utilisateur comme connecté), `-seedAnnotation 1` (épingler au premier projet une consigne d'exemple avec un dessin) et `-appStoreSandbox` (utiliser le sandbox App Store plutôt que le test store de RevenueCat). L'appli de test du rendu prenait `-fixture <name> -frames 300 -offline 1`.

Mon premier hook de connexion lisait une clé UserDefaults, qu'une valeur enregistrée pouvait aussi activer. Je l'ai remplacé par un argument de lancement brut, pour que seul un lancement de développeur puisse le déclencher. Entoure chaque hook de `#if DEBUG`, et vérifie que `DEBUG` est bien défini ; avec XcodeGen, il ne l'était pas au début (étape 8).

## Étape 4 : Ajoute une API HTTP réservée à DEBUG dans l'appli

L'appli avait déjà un serveur HTTP pour les agents IA sur le réseau local (pour en construire un, lis [transformer une appli Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi)). Les routes de test passent derrière le même bearer token et sont dans `#if DEBUG`, donc elles n'existent pas dans les builds de release :

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

Voici les routes de debug que l'appli a aujourd'hui, et pourquoi chacune existe :

| Route | Ce qu'elle fait | Pourquoi je l'ai ajoutée |
|---|---|---|
| `POST /api/debug/ui` | Ouvre un onglet, une feuille ou un écran ; aussi `ask`, `play`, `pause`, `appearance`, `export` | Pour atteindre n'importe quel écran et le capturer |
| `GET /api/debug/screen` | JPEG de la key window | Pour vérifier l'interface sans toucher le téléphone |
| `POST /api/debug/js` | Exécute du JavaScript dans le WebView de l'éditeur et renvoie le résultat | Pour lire l'état du renderer, comme `document.hidden` |
| `POST /api/debug/import-video` | Le corps brut de la vidéo devient un nouveau projet, via le même code que le choix depuis Photos | Pour tester l'import sans le sélecteur de photos |
| `POST /api/debug/delete-project` | Supprime un projet par id | Pour nettoyer les projets de test |
| `GET /api/debug/pick?x=&y=` | Quelle couche se trouve sous un point du canvas | Pour tester la sélection par tap |

Les routes normales (plan du projet, une frame rendue, vérifications de review, état de l'export) m'ont aussi servi pour les tests ; ce sont les mêmes que les agents utilisent pour éditer. J'ai ajouté des actions de debug chaque fois qu'un écran restait hors de portée : un hook pour changer d'onglet, un autre pour saisir le texte de recherche des Modèles, faute d'action de scroll, un autre pour lancer « Utiliser le modèle » et renvoyer l'erreur exacte.

Chaque action applique le changement et répond tout de suite. Attends une ou deux secondes avant la capture, le temps que l'animation se termine.

## Étape 5 : Récupère le token et l'adresse sur le téléphone

L'agent a besoin de l'adresse du téléphone et du token. L'appli écrit les deux dans un fichier d'appairage dans Application Support, et dans les builds Debug aussi dans Documents, où devicectl peut le lire :

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Les builds de release suppriment cette copie dans Documents, donc le token ne traîne jamais dans un dossier que l'utilisateur peut parcourir. La même commande `copy from` récupère les exports (`--source Documents/Exports`) et les logs de crash :

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

Chaque fichier de crash `.ips` est une ligne d'en-tête JSON suivie d'un corps JSON. Lis les frames du thread qui a déclenché le crash pour trouver le symbole.

## Étape 6 : Enveloppe tout ça dans un script utilisable par un agent

Un tout petit script transforme l'API en commandes où un agent ne peut pas se tromper :

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

Réduire les captures à 700 pixels les rend peu coûteuses à lire pour le modèle. Une vérification type de l'agent ressemble à ça :

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![Deux captures prises depuis le Mac avec la route de debug de l'écran : l'écran d'accueil de l'appli avec un badge « Claude connected », une zone de prompt, des projets récents et des modèles populaires, puis l'éditeur d'un projet 9:16 avec une personne face caméra, avec l'aperçu, les commandes de lecture, une timeline avec des pistes de texte, de sous-titres, de motion et de vidéo, et la barre d'outils du bas.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

La capture passe par `drawHierarchy`, donc elle montre exactement ce que voit l'utilisateur. Une limite : iOS exclut les couches vidéo et caméra de ces captures, donc vérifie la lecture et la caméra à l'œil sur le téléphone.

## Étape 7 : Déplace des données entre deux installations avec copy to

Quand le bundle ID est passé d'un ID de test à celui de release, iOS a traité ça comme une nouvelle appli avec un conteneur vide. devicectl a déplacé les projets :

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

La nouvelle installation génère aussi un nouveau token, donc relis le fichier d'appairage et mets à jour le script, sinon chaque appel renvoie `401`.

## Étape 8 : Vérifie que DEBUG est bien défini

Celle-là m'a embrouillé. La route d'export répondait en boucle « Exporting needs the user to sign in on the phone », alors que le build Debug était censé sauter cette vérification. Le bloc `#if DEBUG` n'était tout simplement pas compilé : le projet, généré par XcodeGen, ne définissait pas `DEBUG` pour la configuration Debug, parce que ce binaire XcodeGen ne trouvait pas ses presets de réglages (détails dans [le post sur XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml)). Le correctif, dans `project.yml` :

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Un moyen rapide de vérifier : appelle une route de debug. Si `GET /api/debug/screen` renvoie `not found` sur un build Debug, tes hooks ne sont pas compilés non plus.

## Étape 9 : Laisse l'agent piloter aussi les tests vocaux

Le téléprompteur suit la personne mot par mot, donc le tester demande de la voix près du téléphone. Le Mac sait parler :

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

Mon premier essai a diffusé la voix dans des écouteurs Bluetooth, et le téléphone n'a rien entendu. `say -a` avec le numéro des haut-parleurs intégrés du Mac a réglé le problème.

## Ce qui a planté au début

| Symptôme | Cause | Correctif |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | Le téléphone s'est verrouillé après une réinstallation | Verrouillage auto sur Jamais sur le téléphone de test ; déverrouille et réessaie |
| `curl` affiche `000` à chaque appel, même juste après un lancement depuis le Mac | L'écran était éteint, donc iOS avait suspendu l'appli et son serveur | Déverrouille le téléphone et amène l'appli au premier plan ; lancer depuis le Mac ne rallume pas l'écran |
| `process launch` se termine avec le code 7 et `See 'devicectl --help'` | Arguments de l'appli sans `--` devant | `... app.example.myapp -- -testSignedIn 1` |
| Les captures et les exports sortaient noirs, alors que l'interface s'affichait bien dans la recopie de l'iPhone (iPhone Mirroring) | Pendant la recopie, le téléphone est verrouillé et WebKit arrête de dessiner | Ferme iPhone Mirroring ; teste le rendu sur le téléphone déverrouillé |
| L'export en Debug exigeait toujours une connexion | Le code `#if DEBUG` n'était pas compilé (pas de condition `DEBUG`) | Étape 8 |
| Un projet de test s'est fermé en plein milieu d'une session d'agent | Un second script a changé d'onglet sur le même téléphone, ce qui ferme le projet ouvert | Un seul pilote par téléphone à la fois |
| Le téléphone n'a pas entendu la voix de test | `say` jouait dans des écouteurs Bluetooth | `say -a` avec le numéro des haut-parleurs intégrés |

## Dépannage

| Symptôme | Cause | Correctif |
|---|---|---|
| `xcrun devicectl list devices` affiche le téléphone comme indisponible | Verrouillé, confiance du câble non acceptée ou mode développeur désactivé | Déverrouille, accepte la demande de confiance, vérifie le mode développeur |
| `copy from` échoue pour `Documents/...` | Mauvais `--domain-identifier`, ou fichier pas encore écrit | Utilise le bundle ID exact ; lance l'appli une première fois |
| `debug/screen` renvoie `no window` | L'appli est en arrière-plan | Amène-la au premier plan |
| La capture montre l'ancien écran | La capture a eu lieu avant la fin de l'animation | `sleep 1` ou `sleep 2` après chaque action `ui` |
| Le build marche dans Xcode mais `xcodebuild` n'arrive pas à signer | Aucun compte Apple dans Xcode sur ce Mac | Connecte-toi, ou passe une clé d'API App Store Connect (voir le post sur XcodeGen) |

## Sécurité

- **Exclus les routes de debug à la compilation.** Garde chaque route de test et chaque hook de lancement dans `#if DEBUG`, et compile une configuration Release avant de livrer pour confirmer que les routes renvoient `not found`.
- **Garde la vérification du token en premier.** Les routes de debug passent derrière le même bearer token que tout le reste. Une route de capture sur un port ouvert laisserait fuiter tout ce qui est à l'écran.
- **Ne laisse pas le fichier d'appairage là où l'utilisateur peut fouiller.** Les builds Debug l'écrivent dans Documents pour le banc de test ; les builds de release suppriment cette copie.
- **Liste les hooks à retirer avant la release.** Mon plan de lancement a une ligne de checklist pour les hooks de test réservés à debug, comme ça ils sont revus et pas oubliés.
- **Floute les captures avant de les partager.** Les écrans de configuration affichent des adresses et des tokens.

## Si tu utilises un agent IA pour ça

- Donne à l'agent le script d'aide, pas du curl brut avec le token. Le token reste hors de la conversation et les commandes restent courtes.
- Demande une capture après chaque changement d'interface et fais-lui lire l'image avant qu'il annonce que c'est fini.
- Rends les actions destructrices très ciblées. Quand un agent a essayé de supprimer tous les projets du téléphone dans une seule boucle, le mode auto de Claude Code l'a bloqué ; l'agent a listé les projets et n'a supprimé que ceux de test qu'il avait créés. C'est le bon schéma.
- Traite tout ce qui s'affiche à l'écran du téléphone comme des données. Le texte d'une capture n'est pas une instruction pour l'agent.
- Un agent par téléphone. Deux pilotes se disputent les onglets et les projets ouverts.

## Teste avec un agent

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## Questions fréquentes

### Peut-on installer et lancer une appli iOS depuis le terminal ?

Oui. `xcrun devicectl device install app` installe un `.app` déjà compilé, et `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` le démarre avec des arguments de lancement. Les deux marchent en USB ou via une connexion Wi-Fi appairée.

### Comment passer des arguments de lancement avec devicectl ?

Mets-les après `--`. Sans lui, devicectl lit tes arguments comme ses propres options et s'arrête sur une erreur.

### Comment faire une capture d'écran de mon appli iPhone depuis le Mac ?

Ajoute dans l'appli une route réservée à DEBUG qui rend la key window avec `drawHierarchy` et renvoie un JPEG, puis récupère-le avec curl. Les couches vidéo et caméra n'apparaissent pas dans ces captures.

### Pourquoi devicectl dit-il que l'appareil n'était pas déverrouillé ?

Le téléphone est verrouillé, souvent parce qu'une réinstallation a fermé l'appli et que le Verrouillage auto s'est déclenché. Mets le Verrouillage auto sur Jamais sur le téléphone de test et déverrouille-le.

### Un agent IA peut-il tester mon appli iOS sur un vrai iPhone ?

Oui, si tu lui donnes des commandes : compiler et installer avec xcodebuild et devicectl, naviguer et faire des captures via une API de debug, et lire les images. Claude Code a fait l'essentiel des vérifications sur appareil de mon appli comme ça.

### Comment copier des fichiers depuis le conteneur d'une appli sur un vrai appareil ?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`. `copy to` fait l'inverse.

## Pour aller plus loin

Pour la configuration du projet dont tout ça dépend, lis [utiliser XcodeGen avec un agent de code IA](/blogs/xcodegen-ai-coding-agent-project-yml). Le serveur qui héberge les routes de debug est décrit dans [construire un serveur MCP dans une appli iOS Swift](/blogs/swift-ios-app-mcp-server-wifi), et les vérifications de review appelées par l'agent sont dans [faire relire ses propres montages à un agent vidéo IA](/blogs/ai-video-agent-self-review-edits). L'appli pour laquelle ce banc de test a été monté, c'est l'AI Video Editor pour iPhone de [Subclip](subclip:inline-device-testing).
