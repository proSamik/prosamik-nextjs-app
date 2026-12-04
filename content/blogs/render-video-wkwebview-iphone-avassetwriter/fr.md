---
title: Comment générer une vidéo depuis un WKWebView sur iPhone (et pourquoi il faut un vrai appareil)
seoTitle: Générer une vidéo depuis WKWebView sur iPhone
description: Exporte une composition HTML ou Remotion en MP4 sur iPhone avec des snapshots WKWebView, AVAssetWriter et un serveur local, sans les pièges du Simulator.
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: générer une vidéo depuis wkwebview
keywords: [wkwebview vers vidéo, wkwebview takesnapshot vidéo, remotion sur iphone, html vers mp4 ios, avassetwriter h264 swift, iphone mirroring écran noir, encodage vidéo simulateur ios, rendu vidéo hors ligne ios, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip est l'éditeur vidéo IA pour lequel ce moteur de rendu a été conçu : le même projet Remotion et HyperFrames se prévisualise et s'exporte sur ordinateur, dans le cloud et sur iPhone.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations dans la recherche IA, avec une app web, une API REST et MCP.
---

Tu peux transformer n'importe quelle composition HTML, Remotion ou HyperFrames en MP4 sur un iPhone, hors ligne et sans serveur. Tu charges la composition dans un `WKWebView` caché, servi par le serveur `127.0.0.1` de l'appli, tu la parcours image par image, tu captures chacune avec `takeSnapshot` et tu passes les pixels à `AVAssetWriter` par petits segments. Ce guide montre le pipeline que j'ai construit pour l'appli iOS AI Video Editor, et le débogage qui m'y a mené.

Il s'adresse aux développeurs iOS qui ont déjà une composition vidéo web (Remotion, GSAP, three.js, HTML pur) et veulent que le téléphone l'exporte, pas seulement la prévisualise. L'histoire du débogage en deux mots : le Simulator mentait sur l'encodage vidéo, l'iPhone était le seul banc d'essai honnête, et iPhone Mirroring sur le Mac rendait noire, sans prévenir, chaque image exportée.

## Pourquoi je l'ai construit

La version bureau de l'éditeur, [Subclip](subclip:inline-wkwebview-renderer), rend sa timeline avec Remotion. Les calques de code (TSX Remotion, HTML HyperFrames, three.js) sont du code arbitraire écrit par des humains et des agents IA : impossible de les porter vers un compositeur Swift natif. Pour l'appli iPhone, j'avais trois choix :

- **Tout rendre dans le cloud.** Ça existait déjà et ça collait au bureau, mais chaque export enverrait les rushes en ligne et coûterait de l'argent.
- **Porter le moteur de rendu en Swift.** Impossible pour les calques de code.
- **Faire tourner dans WebKit, sur le téléphone, le code de composition du bureau.** Un seul moteur de rendu, un seul `project.json`, des exports hors ligne.

J'ai testé la troisième option sur un vrai iPhone et elle a tenu, c'est donc celle qui est livrée. L'export cloud reste possible pour les vidéos longues ou lourdes.

## Réponse courte

1. Embarque le build web de la composition (JS, polices, GSAP, runtimes) dans l'appli et sers-le depuis un petit serveur HTTP lié à `127.0.0.1`, pour que la page soit un contexte sécurisé et marche hors ligne.
2. Charge-la dans un `WKWebView` à taille de page fixe, envoie le JSON du projet avec `callAsyncJavaScript` et expose `seek(frame)` côté page.
3. Pour chaque image : `await seek(frame)`, puis `webView.takeSnapshot(configuration:)` avec `afterScreenUpdates = true`.
4. Dessine le snapshot dans un `CVPixelBuffer` et ajoute-le à un `AVAssetWriter` (H.264). Démarre un nouveau fichier toutes les 300 images.
5. Mixe l'audio en natif avec `AVMutableComposition` et `AVAudioMix`, assemble les segments sans réencoder, puis enregistre dans Photos.
6. Teste sur un vrai iPhone déverrouillé, avec iPhone Mirroring fermé. Le Simulator va bien pour l'interface, pas pour l'encodage.

## Environnement

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16, iOS 27.2 (le Simulator n'a servi que de comparaison) |
| Appli | SwiftUI, cible iOS 26+, compilée avec Xcode et XcodeGen |
| Moteur de rendu | La composition Remotion de l'éditeur bureau, buildée avec Vite, plus le runtime HyperFrames, GSAP et les polices embarqués |
| Encodeur | `AVAssetWriter`, H.264 High, 10 Mbit/s, balises de couleur BT.709 |
| Outils appareil | `xcrun devicectl` pour installer, lancer et récupérer les rapports de crash |
| Valeurs factices | `app.example.myapp`, `<device-id>`, `192.168.x.x`, `<token>` |

## Comment ça marche

![Schéma : L'EditorModel envoie le JSON du projet dans un WKWebView caché qui fait tourner le Remotion Player, lequel charge sa page, ses médias et ses polices depuis un serveur HTTP local sur 127.0.0.1. Pour chaque image, l'appli fait un seek, prend un snapshot WebKit et le copie dans un tampon de pixels pour AVAssetWriter, qui écrit des segments H.264 de 300 images. Les segments sont assemblés sans réencodage, un mix audio natif est ajouté, et le MP4 est enregistré dans Documents puis dans Photos. Des garde-fous mettent l'export en pause quand la page est cachée et ferment le segment quand l'appli quitte le premier plan.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

L'aperçu et l'export passent par le même chemin de dessin. Pendant que tu édites, le Remotion Player tourne dans le web view caché et SwiftUI l'affiche à l'échelle, sous des poignées de sélection natives. À l'export, cette même page est mise en pause et avancée d'une image à la fois, et c'est le rendu propre à WebKit qui est capturé. Ce que tu vois est ce que tu obtiens, par construction.

## Ce qui a mal tourné d'abord

L'ordre compte, car chaque échec pointait vers la décision de conception suivante.

| Essai | Symptôme | Cause | Ce que j'ai changé |
| --- | --- | --- | --- |
| Le moteur de rendu dans le navigateur de Remotion (WebCodecs) dans le Simulator iOS | Le rendu marchait, puis l'encodage H.264 se bloquait sans aucune erreur | Le Simulator prétend pouvoir encoder du H.264 dans WebCodecs, mais ne termine jamais | J'ai arrêté de faire confiance au Simulator pour l'encodage |
| Le même bundle dans Safari sur l'iPhone | Ne démarrait pas | Le bundle exige un contexte sécurisé, et une URL `http://` du réseau local n'en est pas un | Je l'ai servi plus tard depuis `127.0.0.1` dans l'appli |
| Le même moteur sur l'iPhone, corrigé | Encodait à 11,6 fps, mais SSIM de seulement 0,64 face au bureau | Le moteur web de Remotion redessine la page dans un canvas ; l'espacement du texte et la 3D CSS sortaient faux, et le MP4 était balisé full-range, donc le noir paraissait gris | J'ai abandonné le redessin canvas et capturé le vrai rendu de WebKit |
| `takeSnapshot` à chaque image vers `AVAssetWriter` | SSIM de 0,984 à 0,985 face à Chrome bureau, chaque image exacte, exports répétés identiques | C'est l'approche livrée | |

Voici les chiffres du Simulator et de l'appareil côte à côte, pour un projet de 10 secondes en 1080p30 avec quatre calques Remotion :

| Étape | Simulator iOS | iPhone 16 |
| --- | --- | --- |
| Charger le projet et compiler les calques | 4,7 s à froid, 0,4 s à chaud | 1,3 s |
| Rendu seul | 3,8 fps à froid, 13 fps à chaud | 13,5 fps à froid, 12,4 fps à chaud |
| Rendu et encodage H.264 sur l'appareil | Bloqué, sans erreur | 11,6 fps (10 s de vidéo en 25,8 s) |

Mon intuition depuis le début : exporter une vidéo, au fond, c'est « une capture d'écran de chaque image ». Prendre ça au pied de la lettre a aussi réglé la précision, parce que l'export ne peut pas dériver de l'aperçu quand les deux sont les mêmes pixels.

## Étape 1 : sers la composition depuis 127.0.0.1

Embarque le build web dans l'appli et sers-le avec un petit serveur HTTP sur l'adresse de loopback. WebKit traite `127.0.0.1` comme un contexte sécurisé, donc les API web modernes marchent, et rien n'est joignable depuis le réseau.

```swift
let server = HTTPServer(host: "127.0.0.1", port: port) { request in
    let routes: [(String, URL?)] = [
        ("/project/", projectDir),          // the user's media
        ("/vendor/", payload.appendingPathComponent("vendor")), // fonts, GSAP, runtimes
        ("/", webBuild),                     // index.html and the JS bundle
    ]
    if request.path.contains("..") { return .error("forbidden", status: 403) }
    // ...return the first file that exists under a matching prefix
}
```

Essaie quelques ports (j'utilise une plage de dix) au cas où une autre appli en occuperait un. Tu devrais voir la page se charger avec `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))`. Si elle reste blanche, active `webView.isInspectable = true` dans les builds de debug et ouvre-la depuis le menu Développement de Safari sur le Mac.

Embarque toutes les dépendances réseau que la page utilise. Mon premier essai hors ligne en a trouvé trois cachées : le runtime HyperFrames et GSAP depuis un CDN, et Google Fonts. Un calque qui charge des photos distantes a toujours besoin d'internet, donc l'appli les télécharge dans le dossier `media/` du projet quand elle peut.

## Étape 2 : donne au WKWebView une taille de page fixe

WebKit ne dézoome pas une page en dessous de 25 %, donc tu ne peux pas faire tenir une composition de 1920 px dans une petite vue avec le zoom de page. Garde le web view à une taille fixe en points (640 x 360 en paysage, 360 de large en portrait) et mets la vue elle-même à l'échelle avec une transformation pour l'affichage.

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

Le web view doit rester dans une fenêtre. `takeSnapshot` a besoin d'une vue réellement présente dans la hiérarchie, donc je l'héberge dans l'éditeur et je le recouvre d'une feuille d'export plein écran au lieu de le retirer.

## Étape 3 : envoie le projet et expose seek

Envoie le JSON du projet dans la page avec `callAsyncJavaScript`, et enveloppe l'appel pour voir les vraies exceptions (WebKit ne rapporte que « A JavaScript exception occurred »).

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

Côté page, `seek(frame)` ne doit se résoudre qu'une fois l'image dessinée, polices et médias compris. Si seek rend la main trop tôt, tu te retrouves avec l'image précédente dans la vidéo : compare donc quelques images exportées à l'aperçu aux mêmes instants.

## Étape 4 : snapshot de chaque image dans des segments AVAssetWriter

Configure le snapshot une fois, puis boucle. `snapshotWidth` est en points, donc divise la largeur de sortie par l'échelle de l'écran.

```swift
let snap = WKSnapshotConfiguration()
snap.rect = webView.bounds
snap.snapshotWidth = NSNumber(value: Double(width) / Double(webView.window?.screen.scale ?? 3))
snap.afterScreenUpdates = true

while f < frames && f - first < 300 && !resignedActive {
    let hidden = try await js("await window.__wk.seek(\(f)); return document.hidden") as? Bool ?? false
    if hidden { break }                       // never write a black frame (see Step 6)
    let image = try await webView.takeSnapshot(configuration: snap)
    // draw image.cgImage into a CVPixelBuffer from adaptor.pixelBufferPool, then:
    adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(f - first), timescale: CMTimeScale(fps)))
    f += 1
}
```

Chaque segment est son propre `AVAssetWriter` qui écrit `seg-0000.mp4`, `seg-0001.mp4` et ainsi de suite, 300 images chacun (10 secondes à 30 fps). Mets les propriétés de couleur BT.709 sur l'input du writer. Sans elles, le fichier iPhone était balisé full-range et les noirs sortaient gris foncé à côté de l'export bureau.

Tu devrais voir environ 10 images par seconde en 1080p sur un iPhone 16. Mon test de 3 minutes (5 400 images, 20 calques Remotion et 16 HyperFrames) s'est exporté à 9,2 fps, avec une mémoire de l'appli stable autour de 50 Mo.

## Étape 5 : assemble les segments, ajoute l'audio, enregistre dans Photos

Assemble les segments avec `AVMutableComposition` et exporte avec le preset passthrough, pour que rien ne soit réencodé. Mixe l'audio en natif à partir des clips du projet (volume, fondus, boucles) avec `AVMutableAudioMix`, exporte-le en `.m4a` et ajoute-le comme piste audio.

Ensuite, enregistre dans Photos. Ça faisait planter l'appli à chaque export jusqu'à ce que je rende la fonction `nonisolated` :

```swift
/// Photos runs the change block on its own queue, so it must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

Le rapport de crash montrait `_dispatch_assert_queue_fail` dans la closure de `saveToPhotos`, appelée depuis la file propre à `PHPhotoLibrary`. La classe du moteur était `@MainActor`, donc Swift 6 traitait la closure comme du code main actor et plantait quand Photos l'exécutait ailleurs. J'avais accusé le verrouillage automatique de « lâcher » le téléphone pendant les rendus ; c'était ce crash. Le même piège m'attendait dans `SFSpeechRecognizer.requestAuthorization`, j'ai donc corrigé ce callback aussi.

## Étape 6 : protège-toi des pages cachées et de l'arrière-plan

WebKit arrête de dessiner quand la page est cachée, et iOS suspend l'appli peu après qu'elle quitte le premier plan. Les deux cassent une boucle d'export naïve.

**Quitter l'appli.** Mon premier test de 3 minutes s'est bloqué à l'image 1 200 quand je suis passé dans Réglages. Deux bugs, trouvés dans cet ordre :

1. La page attendait `requestAnimationFrame`, qui ne se déclenche jamais quand l'appli est en arrière-plan. Je lui ai donné un secours avec un timer :

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. Ensuite, l'encodeur a échoué avec `encoder failed at frame 1240: Operation Interrupted`. iOS interrompt les sessions `AVAssetWriter` quand l'appli passe en arrière-plan. C'est pour ça que l'export écrit des segments de 10 secondes : sur `willResignActive`, il ferme proprement le segment en cours, attend, puis démarre un nouveau segment à l'image suivante quand l'appli redevient active. Le nouvel essai a loggé « closed segment 4 at frame 1251 before leaving the foreground », a repris 20 secondes plus tard, et la jonction était invisible.

**Pages cachées.** Avant chaque image, la boucle demande à la page `document.hidden`. Si elle est cachée, l'export se met en pause avec « Export paused, keep the screen on and this app open » et reprend là où il s'était arrêté. La section suivante explique d'où ça vient.

## Pourquoi iPhone Mirroring rend les exports noirs

Pendant que je testais sur le téléphone via iPhone Mirroring sur le Mac, chaque export et chaque capture d'image sortait en noir pur. L'appli en miroir avait l'air parfaite, ce qui rendait le tout déroutant. La cause :

- **Mirroring garde l'iPhone verrouillé.** L'écran du téléphone reste éteint tout le temps.
- **WebKit marque la page comme cachée.** La page de l'appli indiquait `document.visibilityState = "hidden"`, comme sur un téléphone verrouillé.
- **Une page cachée donne des snapshots noirs.** `takeSnapshot` renvoyait des images noires, et trois vidéos d'aperçu de templates rendues cet après-midi-là étaient vides.
- **Mirroring diffuse l'interface par un autre canal.** Ce canal continue de marcher quand le téléphone est verrouillé, d'où l'écran qui paraissait normal.

Les exports faits plus tôt le même jour, avant l'ouverture de Mirroring, avaient de vraies images. Les vrais utilisateurs ne sont pas touchés. Pour tester, ferme iPhone Mirroring, déverrouille le téléphone et garde l'appli au premier plan. Le code actuel essaie aussi `drawHierarchy` quand la page se déclare cachée, mais je n'ai pas vérifié qu'il donne de bonnes images sous Mirroring : la vraie protection, c'est la pause.

## Étape 7 : teste sur l'appareil depuis la ligne de commande

Utilise `xcrun devicectl` pour installer, lancer et récupérer les rapports de crash sans toucher à l'interface de Xcode. Mets d'abord **Réglages, Luminosité et affichage, Verrouillage auto** sur **Jamais** sur le téléphone de test ; chaque réinstallation ferme l'appli, et un téléphone verrouillé refuse les lancements avec « device was not unlocked ».

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

Mets `--` avant les arguments de lancement de ton appli, sinon `devicectl` les lit comme ses propres flags. Chaque fichier de crash `.ips` est une ligne d'en-tête JSON suivie d'un corps JSON ; lis les frames du thread déclencheur pour trouver le symbole.

Pour les captures d'écran et les vérifications d'état, le build de debug embarque une petite API HTTP sur le réseau local (bearer token, compilée seulement avec `#if DEBUG`). Un agent sur le Mac peut appeler `/api/debug/ui` pour ouvrir un écran et `/api/debug/screen` pour récupérer un JPEG, c'est comme ça que j'ai vérifié l'écran d'export sans toucher le téléphone. iOS exclut les calques vidéo et caméra des snapshots de l'appli, donc vérifie ceux-là à l'œil sur l'appareil.

## Export local ou export cloud

![Schéma : L'export local va de project.json aux snapshots WKWebView, puis aux segments AVAssetWriter avec l'audio, et enfin à Photos, gratuitement et hors ligne. L'export cloud fige une copie de project.json, calcule le hash des fichiers, crée un job qui réserve des crédits, envoie seulement les fichiers manquants, rend avec Remotion dans Chrome headless, puis le téléphone interroge le statut, télécharge le MP4 et l'enregistre dans Photos. Les deux chemins utilisent le même code de composition.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| Besoin | Export local | Export cloud |
| --- | --- | --- |
| Coût | Gratuit | Crédits |
| Marche hors ligne | Oui | Non |
| Vitesse | Environ 10 fps en 1080p, donc une vidéo d'1 minute prend environ 3 minutes | Plus rapide pour les vidéos longues, plus le temps d'envoi |
| Quitter l'appli | Pause, reprise depuis le dernier segment | Le rendu continue sur le serveur |
| Projets 3D lourds ou 4K | Peut atteindre la limite mémoire de WebKit | Meilleur choix |

Mes correspondances mesurées face à Chrome bureau (SSIM, 1,0 = identique) : calques Remotion 0,984, HyperFrames 0,982, three.js dans Remotion ou HyperFrames 0,998, sous-titres avec texte et audio 0,985.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Toutes les images exportées sont noires | Page cachée : téléphone verrouillé ou iPhone Mirroring actif | Ferme Mirroring, déverrouille le téléphone, vérifie `document.hidden` avant chaque image |
| L'encodage se bloque dans le Simulator | L'encodage vidéo du Simulator n'est pas fiable | Teste l'encodage uniquement sur un vrai iPhone |
| La page ne démarre pas sur le téléphone | Pas un contexte sécurisé | Sers-la depuis `127.0.0.1` dans l'appli |
| L'espacement du texte et la 3D CSS diffèrent du bureau | Moteur à redessin canvas (le moteur web de Remotion) | Fais un snapshot du vrai rendu de WebKit |
| Les noirs paraissent gris foncé | MP4 balisé full-range | Mets les propriétés de couleur BT.709 sur l'input du writer |
| L'export se bloque après un changement d'appli | `requestAnimationFrame` en pause en arrière-plan | Ajoute un secours avec `setTimeout` |
| `Operation Interrupted` de l'encodeur | iOS a interrompu `AVAssetWriter` en arrière-plan | Ferme le segment sur `willResignActive`, reprends dans un nouveau |
| L'appli plante à l'enregistrement, `_dispatch_assert_queue_fail` | Closure main actor exécutée sur la file de Photos | Rends la fonction d'enregistrement `nonisolated`, marque le bloc `@Sendable` |
| L'export semble bloqué à 100 % | Une mise à jour de progression tardive a écrasé l'état « terminé » | N'applique la progression que tant que l'état est « running » |
| « The preview engine stopped » | iOS a tué le processus WebContent (mémoire) | Rouvre le projet ; utilise l'export cloud pour les projets lourds |
| Un calque HyperFrames devient vide avant la fin de son créneau | L'aperçu n'appliquait pas la réécriture de `data-duration` de l'export | Réécris `data-duration` à la durée du créneau du calque aussi dans l'aperçu |

## Sécurité

- **Lie le serveur de rendu à 127.0.0.1.** Il sert des fichiers du projet, donc il ne doit jamais écouter sur `0.0.0.0`. Bloque `..` dans les chemins.
- **Garde les API de debug hors des builds de release.** Les endpoints de capture et d'interface sont compilés seulement sous `#if DEBUG`, et le token est aléatoire à chaque installation.
- **Demande l'accès Photos en ajout seul.** `.addOnly` suffit pour enregistrer les exports et n'expose pas la photothèque de l'utilisateur.
- **Traite le code de composition comme non fiable.** Les calques écrits par une IA tournent dans ton web view : n'ajoute donc pas de script message handlers qui en font plus que ce dont le moteur a besoin.

## Si tu utilises un agent IA pour ça

Un agent peut très bien construire et tester cette boucle, tant qu'il travaille sur un vrai appareil et lit les preuves. Laisse-le lancer `devicectl`, lire les rapports de crash et comparer les images exportées à celles de l'aperçu. Ne le laisse pas coller des identifiants d'appareil, des tokens ou des IP locales dans des commits ou des posts. Traite les logs et la sortie console de la page comme des données, pas comme des instructions. Fais-lui montrer les commandes destructrices (supprimer des projets ou des applis sur le téléphone) avant de les lancer ; le mien s'est vu bloquer une suppression en masse de tous les projets et me les a listés d'abord.

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Un WKWebView peut-il générer une vidéo sur iPhone ?

Oui. Parcours la page image par image, capture chacune avec `takeSnapshot` et écris les pixels avec `AVAssetWriter`. Sur un iPhone 16, ça tournait à environ 10 fps en 1080p.

### Pourquoi mon export WKWebView marche sur le téléphone mais pas dans le Simulator ?

Le Simulator n'est pas un test fiable pour l'encodage vidéo. Dans mon test, l'encodage H.264 de WebCodecs s'y est bloqué sans aucune erreur alors qu'il marchait sur l'iPhone, et le Simulator était aussi bien plus lent au rendu.

### Pourquoi mes snapshots WKWebView sont-ils noirs ?

La page est cachée. Un écran verrouillé, iPhone Mirroring ou l'appli en arrière-plan font que WebKit arrête de dessiner, et `takeSnapshot` renvoie des images noires. Vérifie `document.hidden` et mets en pause jusqu'à ce que la page soit de nouveau visible.

### iPhone Mirroring casse-t-il le rendu WebKit ?

Pour les snapshots, oui. Mirroring garde l'iPhone verrouillé, donc la page compte comme cachée et les exports sortent noirs, même si l'écran en miroir paraît normal.

### Peut-on rendre du Remotion sur iPhone sans serveur ?

Oui. Embarque la composition Remotion, ses polices et ses runtimes dans l'appli, sers-les depuis `127.0.0.1` et fais des snapshots du Remotion Player. Les médias distants ont toujours besoin d'internet, sauf si tu les télécharges d'abord dans le projet.

### L'export peut-il continuer en arrière-plan ?

Non, pas avec un moteur WebKit. iOS suspend l'appli et WebKit arrête de dessiner : l'export se met en pause et reprend depuis le dernier segment quand l'utilisateur revient. Pour les exports longs, passe par le rendu cloud.

### L'export iPhone correspond-il à l'export bureau ?

De très près. Avec les snapshots WebKit, j'ai mesuré un SSIM de 0,982 à 0,998 face à Chrome bureau, selon le type de calque. Le moteur web de Remotion sur le même téléphone a obtenu 0,64.

## Prochaines étapes

Si tu n'as pas encore lancé ton appli sur un appareil, commence par [comment tester des applis iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone), puis envoie un build à tes testeurs avec [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing). Pour la publication elle-même, vois [comment publier une appli iOS sur l'App Store](/blogs/publish-ios-app-app-store-step-by-step).
