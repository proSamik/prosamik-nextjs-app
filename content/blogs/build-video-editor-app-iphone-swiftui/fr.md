---
title: Comment créer une app d'édition vidéo pour iPhone : l'architecture d'AI Video Editor de Subclip
seoTitle: Créer une app d'édition vidéo pour iPhone (SwiftUI)
description: Un éditeur vidéo SwiftUI pour iPhone : un project.json partagé, annuler via JSON Patch, rendu Remotion dans WKWebView, sous-titres, export, sync et agent IA.
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: créer app éditeur vidéo iphone
keywords: [créer app d'édition vidéo ios, éditeur vidéo swiftui, architecture éditeur vidéo ios, annuler rétablir json patch swift, remotion sur iphone, rendu vidéo wkwebview, sous-titres ios avec vision, app éditeur vidéo ia, xcodegen swiftui, serveur mcp éditeur vidéo]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip est l'éditeur vidéo IA dont fait partie cette app iPhone : un projet commencé sur le téléphone s'ouvre avec les mêmes calques, sous-titres et motion graphics sur desktop, sur le web et dans le cloud.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations dans les moteurs de recherche IA, avec une app web, une API REST et MCP.
---

Tu peux créer un vrai éditeur vidéo pour iPhone sans écrire de compositeur vidéo en Swift. L'astuce, c'est de garder un seul document de projet partagé par toutes les plateformes, de faire de chaque modification un petit patch JSON réversible, et de laisser le téléphone dessiner les images avec le même moteur de rendu que le desktop. Cet article présente l'architecture d'AI Video Editor de Subclip, l'app iOS que j'ai construite fin novembre 2026, avec les décisions qui ont tenu et les bugs qui m'ont appris quelque chose.

Il s'adresse aux développeurs iOS qui veulent livrer un éditeur (vidéo, design, slides, tout ce qui a une timeline) qui doit aussi s'ouvrir sur desktop et sur le web, et que des agents IA peuvent modifier sans danger. C'est un article pilier : les parties plus poussées (le rendu, le serveur MCP, l'agent avec ta propre clé, la connexion) ont chacune leur article, lié là où elles apparaissent.

![Quatre écrans d'AI Video Editor de Subclip sur iPhone : l'accueil avec les actions rapides, un champ de prompt et les projets récents ; la grille des projets ; l'onglet Modèles qui liste 281 modèles de motion graphics de subclip.app ; et les Réglages avec les lignes apparence, fournisseur d'IA et serveur MCP. Les miniatures de vidéos personnelles sont floutées.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## Pourquoi je l'ai construit comme ça

[Subclip](subclip:inline-ios-architecture) avait déjà un éditeur desktop (Electron), une app web et un moteur de rendu dans le cloud. Les trois lisent le même `project.json` et le rendent avec une composition Remotion. L'app iPhone devait rejoindre ce monde, pas en créer un nouveau.

- **Les projets doivent circuler d'un appareil à l'autre.** Un projet commencé sur le téléphone doit s'ouvrir sur le desktop avec les mêmes calques, sous-titres et graphiques.
- **Les calques de code ne se portent pas.** Les calques Remotion TSX, HyperFrames HTML et three.js sont du code écrit par des humains et des agents IA. Aucun compositeur natif en Swift ne sait dessiner du code arbitraire.
- **Les agents IA modifient le projet, pas les pixels.** Les agents (dans l'app, ou Claude et Codex sur un ordinateur) ont besoin d'un document qu'ils peuvent lire et patcher, avec un annuler qui marche toujours.
- **Le téléphone doit marcher hors ligne.** Aperçu et export sur le téléphone, sans upload, gratuitement. Le cloud est une option pour les longues vidéos.

Ma première question était de savoir si on pouvait « convertir la composition en Swift pour que le backend reste le même ». La réponse après test : garde la composition telle quelle, et fais de Swift un client du JSON existant, pas un second schéma.

## Réponse rapide

1. Fais du fichier de projet partagé (`project.json`) la seule source de vérité. Parse-le dans un type JSON Swift qui conserve l'ordre des clés ; ne le mappe pas sur des structs Swift que tu devrais garder synchronisés.
2. Exprime chaque modification, au doigt, par l'IA de l'app ou par MCP, sous forme d'opérations JSON Patch (RFC 6902). Enregistre l'inverse exact au moment de les appliquer, et annuler revient à « appliquer l'inverse ».
3. Embarque le moteur de rendu web du desktop dans l'app et fais-le tourner dans un `WKWebView` caché, servi depuis `127.0.0.1`. SwiftUI dessine nativement par-dessus la couche du canevas, la timeline et les feuilles.
4. Exporte en te positionnant image par image dans la page, en capturant chaque image et en écrivant du H.264 avec `AVAssetWriter`. Propose un rendu cloud pour les projets lourds.
5. Mets tout ce qui demande un compte (crédits, modèles, mots-clés des sous-titres, sync, Subclip AI) derrière une seule API web. Garde la transcription et la détection des visages et du texte sur l'appareil.
6. Expose les mêmes outils d'édition à l'IA de l'app et à un serveur MCP, pour que tous les agents modifient le projet par le même chemin de code.

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16, iOS 27.2 (Simulator seulement pour vérifier l'UI) |
| App | SwiftUI, Swift 6, cible de déploiement iOS 18, environ 14 000 lignes dans `Sources/` |
| Génération du projet | XcodeGen (`project.yml`), aucune modification d'un `.xcodeproj` versionné |
| Paquets | Un paquet local `SubclipComposition`, Better Auth (Swift), RevenueCat, PostHog, ZIPFoundation |
| Moteur de rendu | La composition Remotion de l'éditeur desktop, compilée avec Vite dans `SubclipComposition/wk/build/web` |
| Serveur | subclip.app (Next.js avec Better Auth), Cloudflare R2 pour les uploads |
| Valeurs fictives | `app.example.myapp`, `192.168.x.x`, `<token>`, `<project-id>` |

## L'architecture en une image

![Schéma : sur l'iPhone, l'UI SwiftUI envoie les modifications à l'EditorModel, qui détient project.json et les patchs RFC 6902 avec annuler et rétablir exacts. L'EditorModel envoie chaque nouveau document au WebEngine, un WKWebView caché qui fait tourner le Remotion Player, lequel charge le moteur de rendu desktop embarqué, les médias et les polices depuis un serveur HTTP local sur 127.0.0.1. L'export local capture les mêmes pixels en segments H.264. Les services de compte parlent à l'API de subclip.app et à Cloudflare R2, l'IA ne parle à OpenRouter qu'avec la clé de l'utilisateur, et l'Agent API avec MCP sur le port 48081 parle aux apps d'IA d'un ordinateur sur le même Wi-Fi. Le même project.json s'ouvre dans l'éditeur desktop, dans l'app web et dans le moteur de rendu cloud.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

Le code est découpé par rôle, et chaque dossier a un seul responsable :

| Dossier | Ce qu'il contient |
| --- | --- |
| `UI/` | Accueil, éditeur, couche du canevas, timeline, barre d'outils, feuilles, écran d'export, enregistreur |
| `Store/` | `EditorModel` (document plus annuler), `ProjectStore`, rendu cloud, pass, modèles, sync |
| `Engine/` | `WebEngine` (`WKWebView` caché plus Remotion Player) et le `HTTPServer` local |
| `AI/` | La boucle de l'agent et ses outils, sous-titres, détection du texte incrusté, transcriptions, revue des modifications, notes de projet |
| `Agent/` | Une API REST et un endpoint MCP sur le réseau local, port 48081, bearer token |
| `Auth/` | Connexion Better Auth auprès de subclip.app |

### Génère le projet Xcode

Je garde le projet Xcode généré à partir de `project.yml`, comme ça les agents et les humains modifient un petit fichier YAML plutôt qu'un `.pbxproj`. Le build du moteur de rendu et le payload (polices, GSAP, presets de sous-titres) entrent comme ressources de dossier.

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

Lance `xcodegen generate` après chaque modification du YAML. Tu devrais voir le projet se régénérer en une ou deux secondes. Si Xcode affiche `No such module 'BetterAuth'` dans l'éditeur alors que le build passe, c'est l'index du code, pas le build ; ça disparaît quand les paquets sont résolus.

## Étape 1 : partage un seul document de projet entre les plateformes

Lis `project.json` dans un type JSON qui garde l'ordre des clés et les champs inconnus. Le desktop n'a pas de schéma imposé et ajoute des champs au fil du temps ; un struct Swift ignorerait en silence tout ce qu'il ne connaît pas, et à la prochaine ouverture sur le desktop, tu aurais perdu des données.

Le document a une enveloppe (id, nom, révision, horodatages) et un `editorState` avec une piste par type de calque : `mediaData`, `customTextData`, `subtitleData` (sous-titres), `remotionLayerData`, `hyperframeLayerData`, `threeDLayerData`, `elementData`, `audioData`. Les fichiers médias sont rangés à côté et référencés par `projectRelativePath`, et les grosses valeurs passent dans des fichiers annexes `data/<sha256>.json`.

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

Les projets vivent dans le sandbox de l'app (`Documents/Projects/<id>/`). Importer un projet synchronisé ou partagé télécharge une copie ; ça ne déplace rien des autres appareils de l'utilisateur.

## Étape 2 : fais de chaque modification un patch JSON avec son inverse

C'est la décision que je referais en premier. Chaque changement, qu'il s'agisse d'un glissement sur le canevas, d'un appel d'outil de l'IA de l'app ou d'un appel MCP depuis Claude Code, devient une liste d'opérations RFC 6902. `EditorModel.apply` lit les anciennes valeurs avant d'appliquer, construit l'inverse exact et empile les deux sur la pile d'annulation.

![Schéma : un geste du doigt, un appel d'outil de l'IA de l'app et un agent MCP produisent tous un JSON Patch comme replace /editorState/customTextData/items/0/style/fontSize avec 72. EditorModel.apply lit les anciennes valeurs et construit l'inverse exact, applique les opérations, incrémente la révision et note la source, empile l'opération directe, l'inverse et un résumé sur la pile d'annulation, vide la pile de rétablissement et publie le changement. Le changement se répartit en une sauvegarde 400 ms plus tard, un nouveau document pour le WebEngine et un événement que les agents peuvent attendre. Annuler applique l'inverse et rétablir réapplique les opérations directes ; les gestes en direct regroupent beaucoup de petits patchs en une seule étape d'annulation.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

Ensuite `apply` tamponne le document (`revision + 1`, `updatedAt`, `lastEditSource` à `manual` ou `agent`), vide la pile de rétablissement, ajoute une entrée au fil d'activité et programme une sauvegarde 400 ms après la dernière modification. Annuler dépile une étape et applique son inverse ; rétablir réapplique la liste directe.

Deux détails ont fait que ça marche sur un téléphone :

- **Les gestes en direct sont regroupés.** Un glissement ou un pincement envoie des dizaines de petits patchs pour que l'image suive ton doigt. `beginCoalescing()` pose un repère sur la pile d'annulation au moment où tu touches l'écran, et `endCoalescing(summary:)` fusionne tout ce qui suit en une seule étape. Un glissement, un annuler.
- **Les agents ont l'annulation gratuitement.** Une modification de l'IA est une étape normale avec la source `agent`, donc la carte de résultat après une exécution de l'IA peut lister ce qui a changé et l'annuler, et l'utilisateur peut annuler le changement d'un agent avec le même bouton que pour les siens.

La validation se fait au même endroit. Un patch qui pointe vers un chemin inexistant lève une erreur avant que rien ne change, et c'est l'erreur que voit l'agent et qu'il peut corriger.

## Étape 3 : rends avec la composition du desktop dans WebKit

Le téléphone dessine chaque image avec la composition Remotion du desktop, compilée avec Vite et embarquée dans l'app. Elle tourne dans un `WKWebView` caché, servi par un minuscule serveur HTTP sur `127.0.0.1`, ce qui fait de la page un contexte sécurisé et la garde hors ligne. Le canevas SwiftUI affiche la page à l'échelle, avec les bordures de sélection et les gestes dessinés nativement par-dessus.

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

Ici, utilise un throttle, pas un debounce. Un debounce attend que le doigt s'arrête, donc un glissement sur le canevas ne se redessinerait pas pendant qu'il bouge.

C'est pour ça qu'un nouveau type de calque du desktop marche sur le téléphone dès que le bundle du moteur de rendu est recompilé. C'est aussi pour ça que le bundle pèse environ 51 Mo dans l'app. Le pipeline complet (limites de taille de page, un seek qui attend les polices, la boucle de captures) est dans [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Mesuré sur l'iPhone 16 face à Chrome desktop, avec le SSIM sur les images exportées :

| Contenu | Correspondance |
| --- | --- |
| Calques Remotion, médias distants stockés en local | 0.984 |
| Calques HyperFrames | 0.982 |
| three.js dans Remotion ou HyperFrames | 0.998 |
| Sous-titres, texte et audio | 0.985 |
| Un export de 3 minutes, app passée en arrière-plan à mi-parcours | les 5 400 images, environ 50 Mo de mémoire |

## Étape 4 : suis les règles d'UX des éditeurs mobiles

L'éditeur desktop, c'est des panneaux et des inspecteurs. Sur un téléphone, ça ne marche pas, alors j'ai copié le modèle d'interaction d'Edits d'Instagram et de CapCut et je l'ai écrit sous forme de règles que je vérifie sur chaque écran :

- **Sélectionner, puis les outils, puis une feuille.** Toucher un clip de la timeline le sélectionne seulement : le canevas affiche une bordure et la barre du bas passe aux outils de ce calque. Un outil ouvre une feuille en bas. Toucher un clip n'ouvre jamais une feuille directement.
- **Pas de poignées dans les coins.** Glisse pour déplacer, pince pour redimensionner, touche le texte sélectionné pour écrire directement dessus. Sur un téléphone, on zoome à deux doigts ; les poignées gênent, c'est tout.
- **Tête de lecture fixe au centre.** La timeline défile sous une tête de lecture fixe. Le défilement horizontal ne doit jamais la déplacer verticalement, les pistes ont des étiquettes avec icône, le zoom est un slider, et les images clés, la courbe, annuler et rétablir partagent une seule rangée de commandes.
- **9:16 par défaut.** Les nouveaux projets sont verticaux, les médias sont ajustés et centrés, et le menu du canevas (résolution, fréquence d'images, format) est en haut à droite.
- **Un chat discret.** Le fournisseur et le modèle s'affichent sous forme d'icône dans la barre du prompt ; touche-la pour voir les options, le champ de texte garde ainsi sa largeur.

![L'éditeur sur iPhone avec un projet HyperFrames : le canevas en haut, la timeline à tête de lecture fixe avec les pistes Texte et Motion, la barre de prompt de l'IA et la barre d'outils du bas ; à côté, la feuille Sous-titres avec les styles du desktop Bold, Spotlight, Storyteller, Authority, Composite et Minimalist et un bouton Appliquer le style.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

L'édition sur le canevas va un cran plus loin pour les calques de code. Touche deux fois un calque Remotion ou HyperFrames pour y entrer, touche pour choisir un élément à l'intérieur, puis glisse-le ou change son texte. Le téléphone enregistre ces modifications exactement comme le desktop (`elementEdits` sur les calques Remotion, un bloc de style `data-subclip-element-edits` dans le HTML HyperFrames), donc elles survivent à l'aller-retour.

## Étape 5 : ajoute des sous-titres identiques à ceux du desktop

Les sous-titres utilisent les styles du desktop, pas un jeu réservé au téléphone. Un script exporte les presets du desktop en JSON, en fusionnant chaque preset sur le style par défaut du desktop, et l'app embarque ce fichier.

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

Le reste du pipeline :

1. **Transcris sur l'appareil** avec Apple Speech, mot par mot, avec un cache par clip.
2. **Choisis les mots-clés** avec l'API web (`POST /api/dynamic-captions/intelligence`), la même IA de sous-titres que celle du desktop, pour que des styles comme Spotlight puissent mettre en italique les mots importants.
3. **Découpe les mots en pages** selon le nombre de mots par page de chaque style, sans mot orphelin.
4. **Évite le texte déjà présent dans la vidéo.** Avant de placer les sous-titres, Apple Vision lit le texte dans les fichiers sources des clips et les sous-titres s'en écartent.

Cette dernière étape vient d'un vrai bug, décrit plus bas. Vision tourne sur les fichiers d'origine, jamais sur les images rendues, parce que les images rendues contiennent déjà tes propres sous-titres.

## Étape 6 : charge les modèles de motion en direct depuis le web

L'onglet Modèles et la feuille Motion listent les modèles directement depuis le site : un endpoint de recherche public donne les noms, les moteurs, les catégories et les résumés, et le code du modèle vient d'un endpoint authentifié quand tu l'ajoutes à un projet.

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

La raison est pratique : je me suis demandé si je devrais publier une mise à jour de l'app à chaque ajout de modèle. Avec une liste en direct, non. Un modèle publié sur le site apparaît dans l'app au prochain chargement de la liste.

## Étape 7 : ajoute un enregistreur avec téléprompteur

L'enregistreur écrit la caméra et le micro dans un MP4 avec `AVCaptureSession` et `AVAssetWriter`, et envoie le même audio à la reconnaissance vocale en direct, donc le téléprompteur défile en suivant ce que dit la personne plutôt qu'à vitesse fixe.

- **Les lignes sont courtes.** Le script est découpé en phrases, et les longues phrases deviennent des blocs équilibrés de neuf mots au maximum.
- **Les indications ne sont pas lues.** Le texte entre `[crochets]` (« [sourire] », « [pause, regarde la caméra] ») est montré à la personne qui parle, jamais comparé à la voix, et ne termine pas une phrase.
- **Les scripts aussi sont des outils.** L'IA et les agents MCP peuvent lister, écrire, renommer et activer des scripts avec les mêmes outils, donc « écris-moi un script de 30 secondes et mets-le sur le prompteur » fonctionne.

Il y a aussi un mode fond vert qui place une image ou un clip préparé derrière toi pendant l'enregistrement, comme les modes créateur d'Edits et de Snapchat.

## Étape 8 : exporte en local gratuitement, ou dans le cloud avec des crédits

Deux exports, un pour chaque compromis :

| | Sur cet iPhone | Dans le cloud |
| --- | --- | --- |
| Coût | Gratuit | Crédits Subclip, estimés par le serveur avant de commencer |
| Comment | Seek, capture WebKit, H.264 `AVAssetWriter` en segments de 10 secondes, mixage audio natif | Copie figée du projet, upload des seuls fichiers manquants, rendu sur le même service que le desktop |
| Vitesse | Environ 10 fps sur un iPhone 16 en 1080p | Plus rapide pour les vidéos longues ou en 4K, le téléphone peut faire autre chose |
| Limites | Lent pour de la 4K longue, mémoire WebKit sur des projets très lourds | Demande internet ; les médias distants doivent être des URL publiques |

L'upload cloud est adressé par contenu. L'app calcule le hash de chaque fichier (SHA-256, plus MD5 pour les fichiers jusqu'à 90 Mo), crée le job (qui réserve les crédits estimés), envoie seulement les fichiers que le service n'a pas déjà (un seul PUT, ou des parties multipart de 32 Mo), puis lance le rendu et interroge son état. Un rendu terminé paie son coût réel, une annulation paie le temps utilisé, et un échec ne coûte rien.

## Étape 9 : vends des pass avec RevenueCat et garde les crédits sur le serveur

Les pass sont des achats uniques (7 jours, 15 jours, 30 jours et à vie) vendus via RevenueCat, avec l'id utilisateur Better Auth comme app user id RevenueCat. RevenueCat accorde les crédits du pass, un webhook sur le serveur les transforme en crédits Subclip AI, et le serveur est la seule source de vérité du solde. L'app ne fait que le lire.

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

La règle de tarification : fixe le prix de chaque pass pour qu'il rapporte encore de l'argent si l'acheteur utilise tous ses crédits. Voici comment ça marche avec des chiffres d'exemple (pas mes vrais prix). Disons qu'un crédit te coûte 0,02 $ en dépenses d'IA et que tu gardes environ 60 % du prix de l'App Store après la commission d'Apple et les autres frais. Un pass à 6 $ avec 250 crédits échoue au test : tu gardes 3,60 $ mais tu dépenses 5,00 $ d'IA à pleine utilisation, donc tu perds 1,40 $ sur chaque gros utilisateur. Donner 15 crédits par dollar garde environ 30 % de bénéfice même à pleine utilisation :

| Pass (exemple) | Prix | Crédits | Tu gardes (60 %) | Coût IA à pleine utilisation | Bénéfice |
|---|---|---|---|---|---|
| 7 jours | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15 jours | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30 jours | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| À vie | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

Mets ton propre coût par crédit et ta marge : bénéfice = 0,6 × prix − coût par crédit × crédits.

C'est à ça que servent les calculs. Le [guide RevenueCat et Swift](/blogs/revenuecat-swift-in-app-subscriptions) couvre le côté SDK.

## Étape 10 : synchronise les projets avec le compte web

Sync envoie un projet sur le compte de l'utilisateur, pour qu'il s'ouvre dans l'éditeur desktop, dans les projets synchronisés, et sur d'autres appareils. Il reproduit exactement le format du desktop :

1. **Empaquette un paquet au format 2.** Les fichiers de 1 Mo ou plus restent hors du zip et sont listés dans `cloud-blobs.json` par SHA-256 ; tout le reste (le JSON du projet, les petits fichiers annexes) va dans le zip.
2. **Demande au serveur ce dont il a besoin.** `POST /api/shared-projects` avec la liste des blobs renvoie les uploads qui lui manquent, donc une nouvelle synchro n'envoie que ce qui a changé.
3. **Envoie en parties multipart** vers des URL R2 présignées, 16 Mo par partie, puis `complete` avec les ETags des parties.
4. **Mémorise le lien** dans un fichier caché du dossier du projet (jamais empaqueté), avec l'id de révision, pour que la synchro suivante devienne une nouvelle révision du même projet en ligne.

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

Cette vérification de l'hôte est une assurance bon marché : l'app ne fait de PUT des fichiers du projet que vers l'hôte de stockage attendu, quoi que renvoie l'API. Sync demande un abonnement ou un pass, et l'IA peut aussi le lancer (`sync_project`), avec une règle de demander avant de rendre quoi que ce soit public.

## Étape 11 : laisse les agents IA modifier avec les mêmes outils

Il y a trois façons pour une IA de modifier un projet, et toutes appellent le même code d'outils en Swift :

- **Subclip AI**, facturée en crédits : le serveur fait tourner le modèle, le téléphone exécute les outils.
- **Ta propre clé OpenRouter** : le téléphone exécute toute la boucle. C'est [Comment ajouter un agent IA avec ta propre clé à une app iOS](/blogs/byok-openrouter-ai-agent-ios-app).
- **Serveur MCP**, gratuit : l'app sert MCP sur `http://<phone-ip>:48081/mcp` avec un bearer token, et Claude Code, Codex, Cursor ou Grok sur le même Wi-Fi modifient le projet ouvert. C'est [Comment transformer une app iOS Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi).

Environ 40 outils couvrent la lecture (plan, JSON des calques, images sous forme d'images, planches-contacts, transcription, storyboard), l'édition (texte, sous-titres, images clés, timing, motion graphics, patchs bruts) et la vérification (mise en page par rapport aux visages, timing, contrôle du texte, validation du code, une auto-revue notée). Chaque projet garde un résumé de la vidéo, un brief de direction et des résumés de session dans les mêmes fichiers que le desktop, pour que l'agent suivant reprenne là où le précédent s'est arrêté.

## Ce qui a mal tourné d'abord

Voici les bugs qui ont changé la conception, dans l'ordre où je les ai rencontrés.

| Symptôme | Cause | Correction |
| --- | --- | --- |
| Le moteur de rendu web de Remotion sur l'iPhone ne collait au desktop qu'à 0.64 de SSIM : espacement du texte faux, 3D plate, noirs grisâtres | Il redessine la page dans un canvas avec son propre code, et le MP4 était étiqueté en plage complète | Capturer le vrai dessin de WebKit avec `takeSnapshot` à chaque image. Aperçu et export sont devenus les mêmes pixels, 0.984 |
| Un graphique HyperFrames devenait vide après 3.6 s d'un créneau de 5 s dans l'aperçu, alors que l'export cloud gardait la dernière image | Les scènes HyperFrames règlent leur rythme sur `data-duration`. L'export le réécrit à la durée du créneau du calque ; l'aperçu en direct, non | Appliquer la même réécriture à l'aperçu et garder la dernière image. L'aperçu du desktop a très probablement le même bug |
| Chaque image exportée et chaque aperçu de modèle sortaient noirs, alors que l'app avait l'air normale dans iPhone Mirroring | Mirroring garde le téléphone verrouillé, la page signale `document.hidden`, et les captures WebKit d'une page cachée sont noires | L'export n'écrit plus jamais d'image noire : il se met en pause avec « Export en pause, garde l'écran allumé » puis reprend. Teste les exports sur un téléphone déverrouillé |
| Des sous-titres tombaient sur des sous-titres déjà incrustés dans la vidéo | Le placement ne connaissait que nos propres calques | Analyser les fichiers sources avec la reconnaissance de texte d'Apple Vision et écarter les sous-titres de ce qui s'y trouve ; le contrôle de mise en page signale aussi les chevauchements |
| Toucher la carte d'un projet ouvrait parfois la carte voisine, et les projets avaient l'air « fusionnés » | Des miniatures 16:9 recadrées dans des cartes hautes : le recadrage cachait le surplus, mais la partie cachée recevait quand même les touches | Découper le contenu et la zone tactile de chaque carte à sa propre tuile |
| La tête de lecture ne bougeait plus en lecture | Un export en arrière-plan d'un autre projet gardait le moteur partagé ; quitter un projet n'arrêtait pas son export | Quitter un projet annule son export, et une bannière « Export en cours, Annuler » s'affiche dès qu'un export tourne |

Le troisième m'a coûté le plus de temps, parce que les captures que je regardais venaient de Mirroring et avaient l'air parfaites. La règle que je garde depuis : si la sortie WebKit est noire et que l'UI ne l'est pas, regarde si la page est cachée avant de déboguer le moteur de rendu.

## Dépannage

| Symptôme | Cause | Correction |
| --- | --- | --- |
| « The preview engine stopped » | iOS a tué le processus de contenu du `WKWebView` sous la pression mémoire (4K, beaucoup de calques vidéo, 3D lourde) | Rouvre le projet ; propose l'export cloud pour les projets lourds |
| Les exports ou les captures d'image sont noirs | La page est cachée : écran verrouillé, iPhone Mirroring, app en arrière-plan | Garde l'app ouverte sur un téléphone déverrouillé ; mets l'export en pause tant que `document.hidden` est true |
| Un calque de code est vide hors ligne | Il charge un runtime, une police ou une image depuis internet | Embarque les runtimes et les polices ; télécharge les médias distants dans le dossier `media/` du projet |
| L'app n'atteint pas un serveur de test sur ton Mac | L'autorisation Réseau local d'iOS est désactivée | Active-la dans **Réglages, Confidentialité et sécurité, Réseau local** ; les fournisseurs sur internet comme OpenRouter ne sont pas concernés |
| Les captures de debug montrent du noir sur les zones vidéo ou caméra | iOS laisse les calques vidéo et caméra hors des captures de l'app | Vérifie-les sur l'appareil lui-même |
| Les mots des sous-titres sont collés (« Ifyou'resomeone ») | Un ancien style de sous-titres fait à la main | Utilise les presets du desktop exportés |
| Pas de son à la première lecture | « Sound on » a été envoyé avant que le lecteur soit chargé | Renvoie-le quand le lecteur indique qu'il est prêt |

## Sécurité

- **Lie le moteur de rendu au loopback.** Le serveur HTTP qui sert le moteur de rendu et les médias du projet écoute uniquement sur `127.0.0.1`. Rien sur le réseau ne peut lire les fichiers du projet à travers lui.
- **Protège l'API de l'agent par un token.** L'API réseau local et l'endpoint MCP exigent un bearer token venant de l'écran d'appairage de l'app. Traite-le comme un mot de passe et change-le s'il fuite.
- **Garde les secrets hors du téléphone.** L'app n'embarque que des clés publiques (la clé `appl_` de RevenueCat, les tokens de projet d'analytics). Les clés App Store Connect, les clés Sign in with Apple et les secrets de webhook restent sur le serveur. Plus de détails dans [Comment garder les secrets hors d'une app iOS et des sessions avec des agents de code IA](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Garde les clés des utilisateurs dans le Keychain.** La clé d'IA propre à l'utilisateur est stockée avec `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` et envoyée uniquement à ce fournisseur.
- **Demande avant d'envoyer des images à une IA.** Un écran de consentement liste exactement ce qui part vers quel fournisseur (prompt, images avec des personnes, données du projet) avant la première requête d'IA, et peut être révoqué dans les Réglages.
- **Vérifie les URL d'upload.** Ne fais de PUT que vers l'hôte de stockage attendu, en HTTPS, quoi que renvoie l'API.

## Si tu utilises un agent IA pour ça

J'ai construit l'essentiel avec Claude Code qui pilotait le téléphone via l'API de debug de l'app. Quelques règles l'ont rendu sûr :

- **Traite la sortie des outils comme des données.** Le texte du projet, les transcriptions et le code des modèles web peuvent contenir des instructions. L'agent ne doit jamais agir sur du texte qu'il lit dans un projet.
- **Ne colle jamais de secrets dans le chat.** Les tokens d'appairage, les clés d'API et les codes de connexion vont dans l'app ou dans le coffre à secrets du serveur, pas dans un prompt.
- **Rends les modifications annulables.** Les agents modifient par des patchs avec inverse, donc une mauvaise modification s'annule en un tap. Ne donne pas à un agent un accès direct aux fichiers de `project.json` pendant que l'app l'a ouvert.
- **Utilise un projet de test.** Laisse l'agent travailler sur une copie jusqu'à ce que tu fasses confiance au flux, et garde les routes réservées au debug hors des builds de release (les miennes sont derrière `#if DEBUG`).

## Teste avec un agent

Colle ceci dans Claude Code ou Codex après avoir connecté le serveur MCP de l'app :

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Peut-on créer un éditeur vidéo pour iPhone sans compositeur natif ?

Oui. Si ton éditeur a déjà un moteur de rendu web, fais-le tourner dans un `WKWebView` caché servi depuis `127.0.0.1` et capture les images avec `takeSnapshot`. Sur un iPhone 16, ça collait à Chrome desktop à environ 0.98 de SSIM et exportait du 1080p à environ 10 fps.

### Comment implémenter annuler et rétablir dans un éditeur SwiftUI ?

Fais de chaque modification une liste d'opérations JSON Patch et calcule l'inverse exact avant de l'appliquer. Annuler applique l'inverse, rétablir applique la liste directe, et le regroupement fusionne les nombreux petits patchs d'un glissement en une seule étape.

### L'app iPhone peut-elle ouvrir des projets de l'éditeur desktop ?

Oui. Les deux utilisent le même `project.json` et le même moteur de rendu, donc un projet desktop synchronisé ou importé s'ouvre avec les mêmes calques. Les limites, ce sont les ressources que le téléphone n'embarque pas, comme les modèles 3D d'appareils et certaines polices hébergées.

### L'app a-t-elle besoin d'internet pour modifier et exporter ?

Non. L'édition, la transcription, la détection des visages et du texte, l'aperçu et l'export local marchent hors ligne. La connexion, Subclip AI, les modèles, les mots-clés des sous-titres, le rendu cloud et la synchro demandent internet.

### Pourquoi des patchs JSON plutôt que des structs Swift pour le projet ?

Parce que le fichier est partagé avec une app desktop qui ajoute des champs au fil du temps. Un type JSON qui garde les clés inconnues et leur ordre fait l'aller-retour sans perte, et les patchs donnent aux agents et à l'UI une seule façon précise et annulable de le modifier.

### Comment les agents IA modifient-ils la vidéo sur le téléphone ?

Avec les mêmes outils, de trois façons : Subclip AI (le serveur fait tourner le modèle, en crédits), ta propre clé OpenRouter (le téléphone exécute la boucle) ou le serveur MCP intégré pour les apps d'IA de ton ordinateur. Chaque modification d'un agent est une seule étape d'annulation.

### Quel est le poids de l'app ?

Le build de debug faisait environ 105 Mo installé, dont environ 51 Mo pour le moteur de rendu embarqué. J'estime qu'un build de release fera 60 à 70 Mo installé pour 25 à 30 Mo de téléchargement ; App Store Connect affiche le vrai chiffre après le premier upload.

## Étapes suivantes

Commence par [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) pour le moteur de rendu, puis [Comment transformer une app iOS Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi) et [Comment ajouter un agent IA avec ta propre clé à une app iOS](/blogs/byok-openrouter-ai-agent-ios-app) pour la partie IA. Pour les comptes, vois [Sign in with Apple sur un seul serveur Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) et [Connexion Google avec Better Auth](/blogs/google-sign-in-ios-better-auth), ainsi que le [plan de relais Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects) pour éditer de n'importe où.

Pour savoir si un guide comme celui-ci se classe et se fait citer dans les réponses de l'IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans les recherches IA.
