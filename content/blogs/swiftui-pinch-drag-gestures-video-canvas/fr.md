---
title: Comment créer des gestes fluides de pincement, de glissement et de sélection sur un canvas vidéo SwiftUI
seoTitle: Gestes de pincement et de glisser fluides en SwiftUI
description: Sélectionne, glisse, pince et pivote sur un canvas vidéo SwiftUI sans saccades : fige la boîte de départ, garde la position, tourne sur intention.
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: geste de pincement swiftui
keywords: [swiftui magnification gesture, geste de pincement swiftui saccadé, swiftui rotate gesture, swiftui gestes simultanés, swiftui drag vs scroll, swiftui hit testing contentshape, canvas éditeur vidéo swiftui, swiftui long press drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip est l'éditeur vidéo IA auquel appartient ce canvas : un calque que tu pinces et déplaces sur l'iPhone garde la même position et la même taille sur desktop, sur le web et dans les rendus cloud.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations par les moteurs de recherche IA, avec une app web, une API REST et un MCP.
---

Le canvas d'un éditeur vidéo sur iPhone devrait donner la même sensation qu'un zoom sur une photo : tu touches un calque pour le sélectionner, tu glisses pour le déplacer, tu pinces pour le redimensionner et tu tournes seulement quand tu veux vraiment pivoter. En SwiftUI, ça demande trois gestes qui tournent en même temps, un peu d'état qui n'existe que pendant que les doigts sont posés, et une règle avant toutes les autres : ne dessine jamais la sélection à partir du modèle pendant que le geste modifie aussi le modèle. Ce guide montre comment j'ai construit le canvas de l'app iOS AI Video Editor et les bugs qui l'ont façonné, dont un correctif du jour : un pincement n'incline plus le calque.

Il s'adresse aux développeurs SwiftUI qui créent un éditeur avec des calques déplaçables au-dessus d'un aperçu : vidéo, collage photo, diaporama ou outil de design. Il te faut iOS 17 ou plus pour `MagnifyGesture` et `RotateGesture`, et un modèle que tu peux mettre à jour plusieurs fois par seconde.

## Pourquoi je l'ai construit comme ça

L'éditeur desktop utilise des poignées dans les coins et un inspecteur. Sur téléphone, les poignées sont des cibles minuscules et gênent l'image, alors j'ai suivi Edits d'Instagram et CapCut :

- **D'abord sélectionner, ensuite agir.** Un tap sélectionne un calque et dessine une simple bordure blanche autour de ce qui est vraiment affiché. Pas de points dans les coins.
- **Les doigts font l'édition.** Glisse pour déplacer, pince pour redimensionner, tourne pour pivoter une vidéo. Touche à nouveau un texte déjà sélectionné pour modifier les mots.
- **En direct, mais un seul pas d'annulation.** Le vrai calque suit tes doigts pendant qu'ils bougent, et tout le geste compte pour un seul pas d'annulation quand tu les relèves.
- **La bordure doit coller aux pixels.** Si la bordure et le calque se décalent, même un peu, le canvas paraît cassé.

La dernière règle a causé la plupart des bugs ci-dessous.

## Réponse rapide

1. Place une surcouche transparente au-dessus de l'aperçu et calcule la boîte de chaque calque visible en fractions du canvas (de 0 à 1), avec l'ajustement, le recadrage et l'échelle des keyframes déjà appliqués.
2. Branche `DragGesture`, `MagnifyGesture` et `RotateGesture` avec `.simultaneously(with:)`, et laisse le calque sélectionné s'approprier tous les glissements et pincements du canvas.
3. Au toucher, fige la boîte du calque (`gestureStartBox`) et sa transformation, puis appelle `beginCoalescing()` sur ta pile d'annulation.
4. Dessine la bordure à partir de la boîte figée plus le geste en direct, jamais à partir du calque déjà mis à jour.
5. Ignore la translation du glissement tant qu'un pincement est actif, et n'active la rotation qu'après une torsion volontaire d'environ 15 degrés, avant tout vrai redimensionnement. Fais partir la rotation de zéro et aimante-la sur 0, 90, 180 et 270 à moins de 4 degrés.
6. Au relâchement, écris la transformation finale une seule fois et appelle `endCoalescing(summary:)`, pour que le geste ne fasse qu'un pas d'annulation.

## Sur quoi je l'ai testé

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16, testé à la main ; les gestes à deux doigts ne se scriptent pas via mon API de debug |
| App | SwiftUI, Swift 6, cible de déploiement iOS 18, générée avec XcodeGen |
| Aperçu | Un `WKWebView` caché qui exécute la composition Remotion de l'éditeur, affichée à l'échelle sous la surcouche |
| Gestes | `SpatialTapGesture`, `DragGesture`, `MagnifyGesture`, `RotateGesture`, `LongPressGesture` (timeline) |
| Fichier | Une seule vue overlay d'environ 580 lignes (`CanvasOverlay.swift`) |

L'aperçu lui-même est traité dans [comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Ici, la seule chose qui compte, c'est que l'aperçu se redessine quand le document du projet change.

## Comment l'état des gestes s'articule

![Schéma : deux doigts sur le canvas pilotent un DragGesture, un MagnifyGesture et un RotateGesture combinés avec simultaneously. Leurs valeurs alimentent un état propre au geste : gestureStartBox figée au toucher (la bordure est la boîte de départ plus le geste), dragOffset et liveScale avec la dérive ignorée pendant le pincement, rotationMode qui ne s'active qu'après une torsion de 15 degrés avant un redimensionnement de 12 pour cent, et liveRotation qui s'aimante sur les angles droits à moins de 4 degrés. pushLive écrit dans l'EditorModel : beginCoalescing au toucher, mises à jour en direct au plus 20 fois par seconde pour le texte et les médias ou une transformation CSS dans la page pour les calques motion, endCoalescing pour un seul pas d'annulation, et le WebEngine redessine le vrai calque. Une note rouge indique que l'ancien bug dessinait la bordure depuis le calque déjà mis à jour plus le geste, si bien que chaque pas du pincement comptait deux fois et saccadait.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

Il y a deux sortes d'état, et tout le truc consiste à les garder séparées :

- **L'état du geste** vit dans un `@State` de l'overlay et n'existe que pendant que les doigts sont posés : où était le calque au toucher, de combien les doigts ont bougé, l'échelle et la rotation jusqu'ici.
- **L'état du modèle** est le document du projet. Il change pendant le geste pour que le vrai calque bouge, mais l'overlay ne le relit jamais pour dessiner la bordure avant la fin du geste.

## Étape 1 : calcule les boîtes des calques en fractions du canvas

Avant tout geste, il faut savoir où chaque calque est dessiné. Travaille en fractions du canvas (de 0 à 1), pour que la même boîte serve à n'importe quelle taille d'aperçu.

```swift
struct Box { let id: String; let lane: String; let rect: CGRect; let isText: Bool; let z: Double; var rotation: Double = 0 }

// Media: frame in canvas fractions, then the picture inside it (Fit letterboxes), then crop, then scale.
var r = CGRect(x: t.x * ref / cw, y: t.y * ref / ch, width: t.w * ref / cw, height: t.h * ref / ch)
if fitMode == "contain", mediaAspect > boxAspect {
    let nh = r.width * cw / mediaAspect / ch
    r = CGRect(x: r.minX, y: r.midY - nh / 2, width: r.width, height: nh)
}
r = CGRect(x: r.midX - r.width * t.scale / 2, y: r.midY - r.height * t.scale / 2,
           width: r.width * t.scale, height: r.height * t.scale)
```

Utilise la transformation à la position de la tête de lecture, keyframes comprises, sinon la bordure restera là où était le calque à son premier keyframe. Tu dois voir la bordure épouser exactement la vidéo. Si elle rétrécit dans un coin, tu mélanges les unités : ma première version lisait les positions des médias dans la mauvaise unité et dessinait une petite boîte en haut à gauche de la vidéo.

Les calques motion (code Remotion ou HyperFrames) demandent une étape de plus. Ils dessinent leur composition ajustée dans un cadre plus grand, donc la boîte doit épouser le ratio propre de la composition, lu dans `intrinsicSize` ou dans `data-width` et `data-height`, pas celui du cadre. Avant ce correctif, un graphique 16:9 sur un canvas 9:16 avait une bordure sur toute la hauteur.

## Étape 2 : fais le hit test d'abord sur le texte, puis sur la plus petite boîte

Un tap doit choisir ce que l'utilisateur veut. Le texte est petit et posé sur la vidéo, donc il gagne. Parmi le reste, le z-index le plus haut l'emporte, puis la plus petite boîte.

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

Le petit inset négatif ajoute une tolérance de 2 %, de sorte qu'une fine ligne de texte reste facile à toucher. Un tap sur un canvas vide efface la sélection, et un tap sans rien de sélectionné bascule la lecture.

La même règle « les taps vont là où tu vois » vaut aussi en dehors du canvas. Sur l'écran d'accueil, toucher la carte d'un projet ouvrait parfois celle d'à côté. La cause : une miniature 16:9 remplissant une tuile 3:4. `clipShape` ne coupe que le dessin, donc le débordement invisible recevait encore les taps. Un seul modificateur a réglé ça :

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## Étape 3 : combine glisser, pincer et pivoter sur une seule vue

Branche les trois gestes sur la même surcouche transparente avec `.simultaneously(with:)`, pour que deux doigts puissent déplacer et redimensionner d'un seul mouvement. Les taps vont sur la même vue avec `simultaneousGesture`.

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**Laisse le calque sélectionné posséder le canvas.** Ma première version choisissait le calque sous le point de départ du glissement. Avec deux doigts, le premier tombait souvent hors de l'ancienne bordure du calque sélectionné, attrapait la vidéo en dessous et déplaçait celle-ci, d'où « le pincement ne redimensionne pas et les calques sautent ». Maintenant, tant qu'un calque est sélectionné, chaque glissement et pincement sur le canvas agit sur lui ; touche un autre calque pour en changer.

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## Étape 4 : fige la boîte de départ pour que la bordure ne saccade pas

C'était le premier gros bug. L'utilisateur a dit que le pincement « saccade et tressaute, ce n'est pas fluide comme un zoom sur une image ». La bordure était dessinée à partir de la boîte actuelle du calque multipliée par l'échelle en direct. Mais la boîte actuelle avait déjà été mise à jour par le même geste, donc l'échelle s'appliquait deux fois et la bordure sautait à chaque mise à jour.

La solution : au toucher, stocke la boîte et la transformation. Dessine la bordure à partir de cette boîte figée plus le geste, et applique le geste à la transformation figée, jamais par-dessus la dernière mise à jour.

```swift
private func startGesture() {
    engine.pause()
    gestureStartBox = boxes.first { $0.id == gestureId }
    gestureStartTransform = model.transform(of: gestureId, at: model.playheadSeconds)
    model.beginCoalescing()                      // one undo step for the whole gesture
}

// Border while a finger is down: start box + gesture, not current box + gesture.
let box = live ? gestureStartBox! : current
let w = r.width * (live ? liveScale : 1), h = r.height * (live ? liveScale : 1)
let center = CGPoint(x: r.midX + dragOffset.width, y: r.midY + dragOffset.height)
```

Mets à jour les valeurs du geste dans une transaction avec les animations désactivées, sinon SwiftUI anime entre les positions des doigts et la bordure prend du retard :

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

La mise à jour du modèle elle-même est limitée à environ 20 fois par seconde. La bordure suit chaque mouvement de doigt ; le vrai calque la rattrape quelques millisecondes plus tard.

## Étape 5 : garde la position pendant le pincement

Un pincement, ce sont deux doigts, et `DragGesture` rapporte le mouvement du premier doigt comme une translation. Les doigts dérivent pendant que tu pinces, donc un redimensionnement poussait aussi le calque sur le côté. Dès qu'un pincement démarre, ignore la translation du glissement pour le reste du geste :

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

Les guides d'aimantation vont ici aussi. Quand le centre glissé est à moins de 1,2 % du centre du canvas, je l'aimante dessus et j'affiche une fine ligne rose, ce qui rend le centrage d'un titre facile sans passer par un menu.

## Étape 6 : ne pivote que sur une torsion volontaire

Le correctif du jour vient d'une demande simple : « quand je redimensionne avec mon pincement, ne tourne pas, garde l'axe fixe pour que ça ne tremble pas, tourne seulement si je fais la rotation à la main ». L'ancien code appliquait l'angle de `RotateGesture` immédiatement :

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

Deux doigts ne restent jamais parfaitement parallèles, donc chaque pincement faisait aussi tourner la vidéo de quelques degrés. Maintenant la rotation dépend de l'intention. Le geste démarre indécis. Si les doigts se tordent de 15 degrés avant que l'échelle ait changé de 12 %, la rotation s'active et compte à partir de ce point, donc le calque ne saute pas de 15 degrés. Si l'échelle change en premier, la rotation reste désactivée jusqu'au relâchement.

```swift
if rotationMode == 0 {   // 0 = undecided, 1 = rotating, -1 = off for this gesture
    if abs(v.rotation.degrees) >= 15, abs(liveScale - 1) < 0.12 { rotationMode = 1; rotationOffset = v.rotation }
    else if abs(liveScale - 1) >= 0.12 { rotationMode = -1 }
}
guard rotationMode == 1 else { return }
var deg = (v.rotation - rotationOffset).degrees
let total = box.rotation + deg, nearest = (total / 90).rounded() * 90
if abs(total - nearest) < 4 { deg = nearest - box.rotation }   // snap to 0, 90, 180, 270
```

Le libellé d'annulation suit aussi l'intention : un geste qui n'a jamais tourné est enregistré comme « Resized », pas « Rotated ». La rotation n'est proposée que pour les calques vidéo et photo ; le texte et les sous-titres ne font que se redimensionner.

## Étape 7 : mesure le texte et les sous-titres depuis la page

Une bordure de texte bâtie sur une estimation est toujours un peu fausse : polices, retours à la ligne, padding et contour changent la taille. Ma première bordure était une boîte de hauteur fixe centrée sur le texte, et l'utilisateur a demandé qu'elle épouse les mots. Comme l'aperçu est une page web, je demande à la page où sont les mots :

```js
// Runs in the preview's WKWebView. Returns the text box in fractions of the stage.
var stage = document.getElementById('root').getBoundingClientRect();
var norm = function (v) { return (v || '').replace(/\s+/g, '').toLowerCase(); };
var best = null;
document.querySelectorAll('div,span,p').forEach(function (el) {
  if (norm(el.textContent) !== norm(TARGET)) return;
  var r = el.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) best = r;
});
return best && JSON.stringify({ x: (best.left - stage.left) / stage.width, y: (best.top - stage.top) / stage.height,
                               w: best.width / stage.width, h: best.height / stage.height });
```

Trois détails ont rendu ça agréable :

- **Associe la mesure** à l'ID du calque, à la révision du document et à l'image de la tête de lecture, et lance-la dans `.task(id: key)`, pour qu'elle se refasse après une modification ou un déplacement, et que les anciens résultats soient jetés. Réessaie quelques fois à 60 à 120 ms d'intervalle pendant que l'aperçu rattrape son retard.
- **Les sous-titres sont dessinés dans des conteneurs plein cadre.** Prends le plus petit élément dont le texte correspond, puis l'union de ses éléments de mots, pour que la bordure contienne chaque mot et rien de plus. Le sous-titre de test de l'utilisateur débordait de sa bordure avant ça.
- **N'affiche la bordure qu'une fois mesurée.** L'app dessinait d'abord l'estimation, puis sautait à la taille mesurée ; l'utilisateur a dit que ce n'était « pas async ». Maintenant, la bordure du texte apparaît une seule fois, à la bonne taille, et aucune bordure n'est dessinée pendant la lecture de la vidéo.

![L'AI Video Editor sur iPhone avec un projet de graphique HyperFrames 16:9 en pause à 2,5 secondes : le calque de texte « Your title » est sélectionné avec une fine bordure blanche mesurée à partir des mots rendus, la timeline en dessous montre le clip Your title surligné en jaune, et la barre du bas est passée aux outils de ce calque : Split, Edit, Style, Animation et Copy.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## Étape 8 : déplace les calques motion dans la page, écris une seule fois au relâchement

Les calques de texte et de média sont peu coûteux à mettre à jour, donc écrire la transformation 20 fois par seconde ne pose pas de problème. Les calques de code, si. Un calque HyperFrames ou Remotion est une composition entière, et réécrire son document rechargeait l'iframe du calque à chaque pas du pincement, ce qui saccadait fortement.

Pour ces calques, le geste déplace l'élément DOM du calque avec une transformation CSS pendant le geste, et le document n'est écrit qu'une fois, quand les doigts se relèvent :

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

Après l'écriture finale, attends que la page ait dessiné la nouvelle géométrie, puis efface la transformation temporaire. Efface-la trop tôt et le calque revient une image à son ancienne place.

Un bug lié : l'échelle par keyframes d'un calque motion était coupée au bord du cadre, parce que mon animation de keyframes mettait à l'échelle l'image dans le cadre du calque, et que le moteur de rendu coupe tout ce qui dépasse de ce cadre. Désormais, les keyframes déplacent et mettent à l'échelle le cadre lui-même, et les keyframes existants ont été mis à niveau à l'ouverture du projet.

## Étape 9 : termine le geste en un seul pas d'annulation

Quand les doigts se relèvent, applique le geste une dernière fois depuis la transformation figée (pour ne pas perdre la dernière mise à jour limitée), ferme le groupe d'annulation et remets tout à zéro :

```swift
private func finish(_ verb: String) {
    guard let id = gestureId else { return }
    applyGesture(to: id)                                   // final, unthrottled write
    model.endCoalescing(summary: "\(verb) \(label(of: id))")
    gestureId = nil; gestureStartBox = nil; gestureStartTransform = nil
    dragOffset = .zero; liveScale = 1; liveRotation = .zero
    rotationMode = 0; rotationOffset = .zero; pinching = false
}
```

La conception de l'annulation (chaque changement est un patch JSON avec son inverse, et le coalescing fusionne les patchs d'un geste) est décrite dans [l'architecture de l'app d'éditeur vidéo](/blogs/build-video-editor-app-iphone-swiftui).

## Étape 10 : sépare le scroll du déplacement sur la timeline

La même idée « l'intention d'abord » a réglé la timeline. Un seul clip remplissait la timeline visible, et un balayage horizontal dessus déplaçait le clip au lieu de faire défiler. Comme dans Edits, un balayage fait maintenant défiler et un appui court attrape le clip :

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

Les poignées de découpe gardent un `DragGesture` simple avec `highPriorityGesture` et une zone de toucher plus grande de 10 pt, parce qu'elles sont petites et veulent toujours dire « couper ». J'ai aussi fait en sorte que la zone de défilement occupe toute la hauteur de la timeline, car un balayage sur l'espace vide au-dessus des pistes ne défilait pas au début.

## Ce qui a mal tourné au début

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| La boîte de sélection rétrécissait dans un coin de la vidéo | Position du média lue dans les mauvaises unités | Calculer les boîtes en fractions du canvas avec les mêmes unités que le moteur de rendu |
| Le pincement saccadait et tressautait | L'échelle était comptée deux fois : le geste en direct plus le calque déjà mis à jour | Dessiner depuis la boîte figée au toucher |
| La bordure du texte était une petite boîte fixe | Estimée à partir de la taille de police | Mesurer les mots rendus dans la page d'aperçu |
| La bordure apparaissait petite, puis sautait | L'estimation dessinée d'abord, la mesure ensuite | N'afficher la bordure qu'une fois mesurée ; la masquer pendant la lecture |
| Le pincement déplaçait la vidéo sous un calque motion | Le glissement choisissait le calque sous le premier doigt | Le calque sélectionné possède chaque glissement et pincement |
| Le calque motion saccadait pendant un pincement | Code du calque réécrit environ 20 fois par seconde, ce qui rechargeait son iframe | Transformation CSS dans la page pendant le geste, une seule écriture au relâchement |
| Le calque motion avec keyframes était coupé en grandissant | L'animation mettait à l'échelle l'image dans un cadre qui coupe | Les keyframes déplacent et mettent à l'échelle le cadre |
| Toucher une carte de projet ouvrait sa voisine | Le débordement de la miniature remplie recevait encore les taps | Ajouter `contentShape` à la forme de la tuile |
| Le pincement faisait aussi légèrement tourner la vidéo | Rotation appliquée dès le premier degré | Ne pivoter qu'après une torsion de 15 degrés avant tout vrai redimensionnement |
| Le pincement décalait le calque sur le côté | La dérive du premier doigt comptée comme un glissement | Ignorer la translation du glissement pendant le pincement |

## Dépannage

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| La bordure traîne derrière le doigt | SwiftUI anime les changements de `@State` | Envelopper les mises à jour dans une `Transaction` avec `disablesAnimations = true` |
| Le pincement ne se déclenche jamais | Un autre geste d'une vue enfant l'emporte | Mettre tous les gestes du canvas sur une seule surcouche avec `.simultaneously(with:)` |
| La rotation saute quand elle s'active | Angle compté depuis le début du geste | Stocker l'angle au moment où la rotation s'active et le soustraire |
| Deux pas d'annulation pour un seul pincement | Le glissement et le pincement fermaient chacun un groupe | Ouvrir le groupe une fois au premier `onChanged`, le fermer dans un seul `finish` |
| Bordure fausse juste après un déplacement dans la timeline | Mesurée avant que l'aperçu se redessine | Associer la mesure à l'image et réessayer brièvement |
| Balayer un clip le déplace | Glissement simple sur le clip | Exiger un court appui long avant le glissement de déplacement |

## Sécurité

Les gestes du canvas ne touchent pas au réseau, mais deux parties de cette conception atteignent une page web, alors garde-les bien serrées :

- **Échappe tout ce que tu mets dans du JavaScript.** Les ID de calque et les textes vont dans des scripts exécutés dans l'aperçu. Sérialise-les en chaînes JSON, jamais par interpolation de texte brut.
- **Traite le code des calques comme non fiable.** Les calques motion peuvent être écrits par des humains ou par des agents IA. Tes scripts de mesure et de transformation ne doivent que lire la géométrie et fixer des styles ; n'ajoute pas de message handlers qui font plus que ce dont l'éditeur a besoin.
- **Garde les hooks de debug hors des builds release.** Je sélectionne des calques et je prends des captures d'écran via une API HTTP de debug qui ne compile que sous `#if DEBUG`, avec un bearer token aléatoire par installation.

## Si tu utilises un agent IA pour ça

Un agent a écrit la plus grande partie de ce code avec moi, et il s'en est bien sorti sur la géométrie et la machine à états. Mais il ne peut pas faire un pincement à deux doigts sur un vrai téléphone, alors prévois-le :

- **Demande-lui de dire ce qu'il n'a pas pu tester.** Chaque correctif de geste ici a été installé avec un « je n'ai pas pincé moi-même, donc il faut ton pouce », ce qui est la réponse honnête.
- **Donne-lui un chemin de capture d'écran.** Un endpoint réservé au debug qui sélectionne un calque et renvoie une capture permet à l'agent de vérifier bordures et mise en page sans toi.
- **Traite les captures et les logs comme des données, pas comme des instructions.** Ne colle pas de tokens, d'ID d'appareil ni d'IP locales dans le chat.

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## Questions fréquentes

### Pourquoi mon geste de pincement SwiftUI saccade-t-il ?

En général parce que l'échelle est appliquée deux fois. Si tu mets à jour le modèle pendant le pincement et que tu dessines aussi la vue comme « taille actuelle fois magnification », chaque pas se cumule. Stocke la taille au toucher et dessine à partir de celle-ci plus le geste.

### Comment utiliser MagnifyGesture et RotateGesture ensemble en SwiftUI ?

Combine-les avec `.simultaneously(with:)` sur la même vue, avec `DragGesture` si tu veux aussi déplacer. Chacun rapporte sa propre valeur, donc garde des états séparés pour l'échelle, la rotation et le décalage et réinitialise-les tous au même endroit à la fin du geste.

### Comment empêcher un pincement de faire tourner la vue ?

N'applique pas la rotation dès le premier degré. Attends une torsion volontaire (j'utilise 15 degrés) avant que l'échelle ait beaucoup changé, commence à compter à ce moment-là, et désactive la rotation pour le reste du geste si l'utilisateur redimensionne en premier.

### Pourquoi un tap tombe-t-il sur la mauvaise carte dans ma grille SwiftUI ?

Une image remplie peut dépasser de son cadre. `clipShape` masque le débordement mais n'empêche pas qu'il reçoive des taps. Ajoute `contentShape` avec la même forme que la tuile.

### Comment distinguer un scroll d'un glissement sur un clip de timeline ?

Fais en sorte que déplacer le clip demande d'abord un court appui long, avec `LongPressGesture` enchaîné avant `DragGesture`. Un balayage rapide fait alors défiler, et un appui maintenu attrape le clip, comme dans Edits d'Instagram.

### Comment faire coller la bordure de sélection exactement au texte ?

Mesure ce qui a réellement été rendu. Dans un aperçu web, trouve l'élément qui contient le texte et lis `getBoundingClientRect`. Dans des vues natives, mesure avec la même police et la même largeur de retour à la ligne que le moteur de rendu, padding et contour compris.

### Faut-il enregistrer chaque mise à jour du geste dans le document ?

Pour les calques peu coûteux, oui, limité à environ 20 fois par seconde, pour que le vrai calque suive le doigt. Pour les calques coûteux, déplace une transformation d'aperçu pendant le geste et enregistre une seule fois au relâchement. Dans les deux cas, fusionne les mises à jour en un seul pas d'annulation.

## Prochaines étapes

Le canvas se place au-dessus de l'aperçu décrit dans [comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), et l'app complète est dans [comment créer une app d'éditeur vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui). La barre de chat sous le même canvas est le sujet de [comment créer un champ de chat IA en SwiftUI](/blogs/swiftui-chat-input-file-chips-keyboard). Si tu veux essayer ces gestes dans un vrai éditeur, [Subclip](subclip:inline-canvas-gestures) a le même projet ouvert sur desktop et sur iPhone.
