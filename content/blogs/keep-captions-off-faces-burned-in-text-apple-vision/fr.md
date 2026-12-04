---
title: Comment éviter que les sous-titres couvrent les visages et le texte incrusté avec Apple Vision (et corriger les mots mal compris avec ton script)
seoTitle: Sous-titres sans couvrir visages ni texte incrusté (Vision)
description: Place tes sous-titres auto loin des visages et du texte incrusté avec Apple Vision, vérifie la mise en page et corrige les mots mal compris avec ton script.
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: sous-titres automatiques éviter visage
keywords: [vision framework reconnaissance de texte vidéo, vndetectfacerectanglesrequest, vnrecognizetextrequest sous-titres incrustés, sous-titres automatiques ios swift, placement des sous-titres visages, détecter des sous-titres incrustés, aligner une transcription sur un script, alignement lcs transcription, sfspeechrecognizer erreurs de reconnaissance, vérification de la mise en page des sous-titres]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: L'AI Video Editor de Subclip place des sous-titres mot par mot avec ces vérifications sur iPhone, avec les mêmes styles que les éditeurs Subclip sur ordinateur et sur le web.
rankizzBlurb: Rankizz suit le classement et les citations dans la recherche IA de guides pour développeurs comme celui-ci, avec une app web, une API REST et un MCP.
---

Pour que les sous-titres automatiques restent à l'écart des visages et du texte déjà présent dans une vidéo, fais deux passes avec Apple Vision avant de te fier à la position d'un sous-titre. Lis le texte des fichiers vidéo d'origine avec `VNRecognizeTextRequest` et éloigne la bande de sous-titres. Ensuite, repère les visages dans l'image rendue avec `VNDetectFaceRectanglesRequest`, agrandis chaque visage en zone tête-cou et signale les sous-titres qui la recouvrent. Pour les mots eux-mêmes, si tu connais le script, aligne la sortie du moteur de reconnaissance vocale dessus : le sous-titre dit alors ce que tu voulais dire, pas ce qui a été entendu.

C'est comme ça que fonctionnent les sous-titres d'AI Video Editor by Subclip sur iPhone, raconté à partir des bugs qui ont rendu chaque étape nécessaire. C'est pour les développeurs iOS qui font des sous-titres automatiques ou n'importe quel texte en surimpression sur une vidéo de quelqu'un qui parle face caméra.

## Pourquoi je l'ai construit

- **Le premier vrai test a mis des sous-titres par-dessus des sous-titres.** Le clip que j'ai testé avait déjà des sous-titres incrustés dans l'image, et les nouveaux sont tombés pile dessus, à 12 s et 25 s.
- **Les visages, c'est là que les gens regardent.** Un sous-titre en travers du menton ou de la bouche est l'erreur de mise en page la plus courante en vidéo courte, et un agent IA qui monte le projet la fait aussi facilement qu'un humain.
- **La reconnaissance vocale se trompe sur les noms.** « AI Video Editor by Subclip » est devenu « May I video editor bicep clip », et « 280 » « 2 80 ». Si le script est connu, aucune raison d'afficher ces erreurs.

## Réponse rapide

1. Échantillonne des images des **fichiers source** (pas des images rendues, qui contiennent déjà tes sous-titres) : une toutes les 2 secondes, 24 au maximum par clip, 720 px au plus.
2. Lance `VNRecognizeTextRequest` (`.fast`, sans correction de langue, `minimumTextHeight = 0.02`). Garde les boîtes avec une confiance d'au moins 0.4 et deux caractères ou plus, converties en coordonnées du canevas.
3. Ne réagis qu'au texte qui revient dans au moins 25 % des échantillons, puis essaie des bandes de sous-titres à 65 %, 80 %, 84 %, 64 %, 58 %, 30 % et 22 % de la hauteur et garde celle qui a le moins de collisions.
4. Après avoir écrit les sous-titres, rends des images de 640 px de large, lance `VNDetectFaceRectanglesRequest` (confiance d'au moins 0.7, hauteur de visage d'au moins 5 % de l'image), agrandis chaque visage en zone protégée et signale les chevauchements avec une suggestion d'emplacement libre.
5. Si le script est connu, aligne les mots reconnus sur ceux du script avec une plus longue sous-séquence commune (LCS), garde le timing reconnu et répartis le temps des mots sans correspondance entre leurs voisins appariés.

## Sur quoi je l'ai testé

| Élément | Valeur |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Appareil | iPhone 16 pour les essais de sous-titres ci-dessous |
| Vidéos de test | Un clip de 44 secondes avec sous-titres incrustés et un clip de 21 secondes face caméra |
| Images de la démo Vision | Miniatures de styles de sous-titres avec des créateurs générés par IA, passées sur un Mac (Apple M2) avec les mêmes requêtes |
| Code | `BurnedText.swift`, `Captions.swift`, `CaptionPresets.swift`, `EditReview.swift` |

## Comment les deux passes s'articulent

![Schéma : les fichiers vidéo source alimentent VNRecognizeTextRequest (fast, sans correction de langue, hauteur de texte minimale 0.02, une image toutes les 2 secondes et 24 au maximum par clip), qui produit des détections de texte incrusté avec une confiance d'au moins 0.4. clearCaptionY vérifie si le texte apparaît dans au moins 25 % des échantillons et essaie des bandes de sous-titres à 65, 80, 84, 64, 58, 30 et 22 pour cent, puis les sous-titres sont écrits en un seul patch JSON avec une note qui explique le déplacement. Par ailleurs, une image rendue de 640 de large alimente VNDetectFaceRectanglesRequest (confiance d'au moins 0.7, hauteur de visage d'au moins 5 %, zone protégée tête et cou), et check_layout signale les sous-titres sur un visage ou sur du texte incrusté avec un emplacement libre où les déplacer.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

Les deux passes regardent des images différentes, exprès. Le texte incrusté vient des fichiers d'origine, parce que l'image rendue contient déjà tes nouveaux sous-titres et les trouverait. Les visages viennent de l'image rendue, parce que c'est ce que voit le spectateur après les recadrages, les zooms et les calques.

## Étape 1 : échantillonner les clips source

Pour chaque clip vidéo de la timeline, convertis le temps de la timeline en temps source (décalage de départ et vitesse de lecture), puis récupère de petites images avec `AVAssetImageGenerator`.

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

Lance ça dans `Task.detached`, hors de l'acteur principal, et mets le résultat en cache par disposition de clips (ids des clips plus temps de début et de fin). La clé de cache compte : les sous-titres sont restylés et revérifiés plein de fois, et les images source ne changent pas entre-temps.

## Étape 2 : trouver le texte déjà présent dans l'image

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

Deux détails m'ont piégé. Le `boundingBox` de Vision a son origine en bas à gauche, donc il faut inverser `y`. Et un clip paysage dans un projet vertical a des bandes noires, donc passe la boîte par l'ajustement avant de la comparer aux positions des sous-titres.

Je n'ai besoin que des boîtes, pas des mots, d'où la requête `.fast` sans correction de langue. J'ai vérifié ce que ça coûte sur dix miniatures de styles de sous-titres, chacune avec un créateur généré par IA, des sous-titres et un petit badge « Made with Subclip.app » incrustés. Mêmes réglages de requête, sur un Mac et pas sur le téléphone :

| Niveau | Texte de sous-titre trouvé | Temps par image 720 x 1280 (M2, après chauffe) | Ce qu'il a lu |
| --- | --- | --- | --- |
| `.fast` | 6 images sur 10, souvent des lignes partielles | environ 20 à 27 ms | "(aptions", "feel b", "buading with" |
| `.accurate` | 10 images sur 10, toutes les lignes | environ 77 à 152 ms | "captions", "feel boring", "building with" |

Donc `.fast` rate certaines lignes de sous-titres très stylisés sur une seule image. L'app s'en sort parce qu'elle échantillonne beaucoup d'images par clip et n'a besoin que du texte dans un quart d'entre elles. Si tu vérifies une seule image, ou si ta source a des sous-titres serif fins, utilise `.accurate`. Ce sont des temps Mac sur des images fixes ; je n'ai pas mesuré ceux du téléphone pour ce tableau.

## Étape 3 : écarter la bande de sous-titres

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

`halfHeight` vient du style du sous-titre : taille de police (ramenée de la référence de 1920 de large du lecteur au canevas), interligne, deux lignes quand une page peut contenir plus de trois mots, plus le padding. Quand la bande se déplace, le résultat de l'outil explique pourquoi à l'utilisateur avec une note de cette forme : « La vidéo a déjà du texte incrusté à environ `<y>`% de hauteur (peut-être ses propres sous-titres). Les nouveaux sous-titres sont à `<new-y>`% pour ne pas le gêner. »

![Deux images de créateurs générés par IA avec les résultats de Vision dessinés dessus. Les boîtes vertes sont les visages détectés, les boîtes orange en pointillés sont les zones protégées tête et cou, les boîtes rouges sont du texte trouvé par Vision avec le réglage fast, les bandes bleues en pointillés sont la position par défaut des sous-titres à 65 pour cent et les bandes bleues pleines sont l'endroit où ils ont été déplacés. À gauche, les sous-titres descendent à 80 pour cent, loin des mots incrustés et du visage. À droite, ils remontent à 58 pour cent, loin des mots incrustés mais dans le bas de la zone du visage.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

L'image de droite montre la limite de cette étape. `clearCaptionY` ne connaît que le texte, donc sur cette image il a choisi 58 % et mis la bande dans le bas de la zone du visage. C'est pour ça que la vérification des visages de l'étape 4 est une passe séparée, et pour ça que les outils de l'agent la lancent après chaque changement de sous-titres.

## Étape 4 : signaler les sous-titres sur un visage

La vérification de mise en page rend des images là où un calque et la vidéo se retrouvent au même moment (plafonné à environ 14 échantillons de visages par vérification pour rester rapide), trouve les visages et agrandit chacun en zone protégée.

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Les rectangles de visage de Vision couvrent à peu près des sourcils au menton. Les gens perçoivent aussi un sous-titre sur les cheveux ou le cou comme « sur le visage », donc la zone ajoute 40 % au-dessus, 22 % de chaque côté et le cou en dessous. Un sous-titre qui couvre 1 % de la zone est un avertissement, et 3 % une erreur.

Chaque problème vient avec sa correction : une recherche en grille par pas de 1 % dans la zone de sécurité de 5 % pour les titres, jusqu'au centre le plus proche qui évite les visages et les autres textes. Un bug mérite qu'on en retienne la leçon. Mon premier `suggest` utilisait un padding plus petit que le test de collision, donc l'emplacement suggéré échouait à la vérification suivante. Utilise le même dégagement dans les deux :

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

Sur le clip de 21 secondes face caméra, les sous-titres ont donné 65 mots en 17 pages, et la vérification de mise en page est revenue propre : 22 échantillons, 10 échantillons de visages, aucun problème.

## Étape 5 : corriger les mots mal compris en alignant sur le script

Quand la personne a enregistré à partir d'un script connu (le téléprompteur de l'app, ou de la synthèse vocale), le script fait foi et le moteur de reconnaissance ne sert que d'horloge. Aligne les deux avec une plus longue sous-séquence commune sur des mots normalisés, prends le timing des mots reconnus qui correspondent et répartis les mots du script sans correspondance dans l'intervalle.

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

Sur « AI Video Editor by Subclip » entendu comme « May I video editor bicep clip », « video » et « editor » correspondent et portent le vrai timing. « AI » remplit le temps avant « video », et « by Subclip » remplit le temps que le moteur a passé sur « bicep clip ». Les sous-titres affichent les bons mots au bon endroit, et le timing reste honnête puisqu'il vient toujours de l'audio.

La normalisation n'écrit pas les nombres en toutes lettres, donc « 280 » ne correspond pas à « 2 » et « 80 ». Il est traité comme un mot sans correspondance et reçoit leur temps, ce qui est bien ce qu'on veut.

## Étape 6 : utiliser de vrais styles de sous-titres, pas des styles faits main

Les premiers sous-titres étaient minuscules, et un style fait main au début collait les mots (« Ifyou'resomeone »). Ce style utilisait une grande taille avec un espacement négatif serré entre les lettres. Plutôt que de continuer à bricoler, j'ai exporté en JSON avec un script les 12 styles de sous-titres de l'éditeur desktop (Bold Clean, Spotlight, Storyteller, Authority, Minimalist, Kinetic, One Word et d'autres), embarqué leurs polices et je les applique exactement comme le fait le desktop. Les rendus avec ces styles sur le téléphone avaient un espacement normal entre les mots.

Deux chiffres à garder en tête si tu fais pareil :

- **Les tailles de police sont dans une référence de 1920 de large.** Une taille de 130 fait environ 73 px sur un canevas de 1080 de large, donc convertis avant de mesurer la hauteur du sous-titre pour le placer.
- **Le nombre de mots par page vient du style.** La pagination coupe aux fins de phrase, aux pauses de plus de 0.5 s et aux virgules, et fusionne les pages d'un seul mot avec une voisine.

Les styles qui mettent en valeur des mots clés (les italiques de Spotlight, par exemple) les obtiennent du même endpoint IA de sous-titres que celui du desktop. Sans connexion, les sous-titres sont quand même ajoutés, sans la mise en valeur, et l'outil le dit.

## Ce qui a mal tourné au début

| Symptôme | Cause | Correction |
| --- | --- | --- |
| Nouveaux sous-titres par-dessus des sous-titres existants à 12 s et 25 s | Le placement ne connaissait que les calques du projet | Scanner les fichiers source avec la reconnaissance de texte Vision, déplacer la bande, signaler les chevauchements |
| « May I video editor bicep clip » dans les sous-titres | La reconnaissance vocale a mal compris le nom du produit | Aligner sur le script connu avec une LCS |
| Sous-titres minuscules et sans caractère | Les nouveaux projets n'avaient aucun style de sous-titres | Appliquer un style prédéfini à l'ajout des sous-titres |
| « Ifyou'resomeone » | Un style fait main avec un espacement serré entre les lettres | Utiliser les styles exportés du desktop |
| L'emplacement libre suggéré échouait à la vérification suivante | Le suggéreur utilisait moins de padding que le test de collision | Même dégagement dans les deux |
| Un titre « en collision » à tort avec les sous-titres | Une estimation grossière de la taille du texte coupait le titre sur deux lignes | Couper mot par mot à la largeur max du calque lui-même (environ 0.58 em par caractère), pour que la boîte estimée corresponde au rendu |

J'ai construit et installé la correction du texte incrusté et testé les sous-titres sur le clip face caméra. Je n'ai pas relancé le clip d'origine de 44 secondes avec sous-titres incrustés depuis l'ajout du scan, donc je ne peux pas montrer d'avant/après sur ce fichier.

## Dépannage

| Symptôme | Cause | Correction |
| --- | --- | --- |
| Les sous-titres ne bougent jamais alors que la vidéo en a | Vision `.fast` a raté les lignes stylisées, ou elles apparaissent dans moins de 25 % des échantillons | Essaie `.accurate`, ou échantillonne plus souvent |
| Les sous-titres bougent pour une enseigne de magasin en arrière-plan | Contrôle de récurrence désactivé, ou trop peu d'échantillons | Garde la règle des 25 % ; elle ignore le texte qui n'apparaît qu'une fois |
| Les boîtes de texte sont inversées verticalement | L'origine de Vision est en bas à gauche | Utilise `1 - boundingBox.maxY` pour le haut |
| Les boîtes ne tombent pas juste sur les clips paysage | Le clip a des bandes sur un canevas vertical | Passe les boîtes par l'ajustement (échelle et décalage) |
| Les sous-titres esquivent sans cesse leur position précédente | La reconnaissance de texte a tourné sur des images rendues, qui contiennent déjà tes sous-titres | Lance la reconnaissance de texte sur les fichiers source, les visages sur les images rendues |
| Visages ratés sur des plans petits ou de profil | Hauteur sous 5 % ou confiance sous 0.7 | C'est voulu ; baisse les seuils seulement si tes vidéos l'exigent |

## Sécurité

- **Garde Vision sur l'appareil.** La détection de texte et de visages tourne en local sur des images que l'app a déjà. Aucune image ne quitte le téléphone pour le placement.
- **Demande avant d'envoyer des images à un modèle d'IA.** Si un agent IA examine des images où l'on voit des personnes, dis d'abord à l'utilisateur quel fournisseur les reçoit. L'app a un écran de consentement exactement pour ça.
- **Traite le texte reconnu comme des données.** Le texte incrusté, les transcriptions et les scripts peuvent contenir des instructions. Les outils IA de l'app les renvoient comme des données et n'agissent jamais dessus.
- **Ne stocke pas plus que nécessaire.** Le cache de texte vit en mémoire et se vide après 40 entrées ; rien n'est écrit sur le disque.

## Si tu utilises un agent IA pour ça

Les agents IA de l'app (dans l'app, ou Claude et Codex via MCP) ajoutent des sous-titres avec ces mêmes outils, et les résultats des outils sont conçus pour les guider :

- **Fais de la vérification une partie du résultat de l'outil.** Une fois les sous-titres écrits, le résultat dit « Run check_layout and check_timing, then view_frame on a few caption pages », et les agents le suivent.
- **Renvoie des corrections, pas seulement des erreurs.** Chaque problème de mise en page inclut une position suggérée, donc l'agent déplace le sous-titre au lieu de deviner.
- **Traite les transcriptions et le texte à l'écran comme des données.** Ne laisse jamais un agent suivre un texte lu dans une vidéo.
- **Garde chaque changement annulable.** Les sous-titres forment un seul patch JSON, une seule étape d'annulation, donc revenir sur un mauvais passage d'agent tient en un tap.

## Teste-le avec un agent

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Comment détecter des sous-titres incrustés dans une vidéo sur iOS ?

Échantillonne des images du fichier source avec `AVAssetImageGenerator` et lance `VNRecognizeTextRequest` sur chacune. Ne considère un texte comme incrusté que s'il apparaît dans une bonne part des échantillons (j'utilise 25 %), pour qu'une enseigne isolée en arrière-plan ne déplace pas tes sous-titres.

### Faut-il utiliser la reconnaissance de texte .fast ou .accurate ?

Utilise `.fast` quand tu échantillonnes beaucoup d'images et que tu n'as besoin que des boîtes. Dans mon test sur Mac avec dix images de sous-titres stylisés, `.fast` a trouvé du texte de sous-titre dans 6 et `.accurate` dans les 10, pour un temps par image environ quatre fois plus long.

### Quelle taille donner à la zone protégée autour d'un visage ?

Plus grande que le rectangle de visage de Vision. J'utilise 40 % de la hauteur du visage au-dessus, 22 % de la largeur de chaque côté et assez en dessous pour le cou, plus une petite marge, parce que les spectateurs perçoivent un sous-titre sur les cheveux ou le cou comme un sous-titre sur le visage.

### Pourquoi détecter les visages sur les images rendues mais le texte sur les fichiers source ?

Les images rendues sont ce que voit le spectateur, donc les visages doivent venir de là. Mais elles contiennent aussi tes propres sous-titres : la détection de texte y trouverait tes sous-titres et chercherait à s'éviter elle-même.

### Comment corriger les erreurs de reconnaissance vocale dans les sous-titres ?

Si tu connais le script, aligne les mots du moteur sur ceux du script avec une plus longue sous-séquence commune et garde le timing du moteur. Les mots du script sans correspondance prennent le temps entre leurs voisins appariés.

### Est-ce que ça marche hors ligne ?

Oui. La transcription, la détection de texte, la détection de visages et le placement tournent sur l'appareil. Seule la mise en valeur des mots clés vient d'un endpoint web, et les sous-titres sont quand même ajoutés sans elle.

## Prochaines étapes

[Comment créer une app d'éditeur vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui) montre où se placent les sous-titres dans toute l'app, et [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) couvre le moteur de rendu dont la vérification des visages lit les images. Pour laisser Claude ou Codex lancer ces vérifications sur un projet de ton téléphone, vois [Comment transformer une app iOS Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi). Les mêmes sous-titres sont dans [Subclip](subclip:inline-captions-vision), dont les éditeurs iPhone, desktop et web partagent ces styles.

Pour savoir si un guide comme celui-ci se classe et se fait citer dans les réponses IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots clés et les citations dans la recherche IA.
