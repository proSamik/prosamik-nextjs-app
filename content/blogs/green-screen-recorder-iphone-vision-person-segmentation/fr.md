---
title: Comment construire un enregistreur à fond vert sur iPhone avec la segmentation de personnes de Vision
seoTitle: Enregistreur à fond vert sur iPhone avec Vision
description: Filme-toi devant un clip ou une photo sur iPhone sans fond vert : segmentation de personnes Vision, blendWithMask, AVAssetWriter, mesures à l'appui.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: fond vert ios swift
keywords: [segmentation de personnes vision, vngeneratepersonsegmentationrequest, enregistreur fond vert iphone, fond virtuel ios swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, aperçu avsamplebufferdisplaylayer, enregistreur vidéo de réaction ios, niveau de qualité segmentation fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone a ce mode fond vert dans sa caméra : tu enregistres une réaction ou une critique sur un clip et tu le montes tout de suite.
rankizzBlurb: Rankizz suit le classement et les citations dans les moteurs de recherche IA de guides pour développeurs comme celui-ci, avec une web app, une API REST et un MCP.
---

Tu peux construire un enregistreur à fond vert sur iPhone sans fond vert. Pour chaque image de la caméra, tu lances `VNGeneratePersonSegmentationRequest` de Vision pour obtenir un masque de la personne, tu mixes la caméra sur un clip ou une photo de fond avec `blendWithMask` de Core Image, et tu envoies le résultat à la fois à l'aperçu et à `AVAssetWriter`. La personne se retrouve devant ce qu'elle veut commenter ou passer en revue, comme dans les modes créateur d'Edits d'Instagram, de Snapchat et de X.

Cet article présente le mode fond vert de l'enregistreur d'AI Video Editor by Subclip. Je reste honnête sur les preuves : le code ci-dessous est celui qui a été livré et il tourne sur le téléphone, mais je n'ai mesuré ni la fréquence d'images, ni la chauffe, ni la qualité des contours sur l'iPhone lui-même. Ce que j'ai mesuré, sur un Mac, c'est la vitesse et les contours des trois niveaux de qualité de segmentation. Lis ces chiffres comme un repère du compromis, pas comme des benchmarks du téléphone.

## Pourquoi je l'ai construit

Je voulais un second mode d'enregistrement à côté du téléprompteur : tu prépares un clip ou une image, puis tu te filmes devant pour réagir ou faire une critique. C'est un format courant, et toutes les apps de créateurs en ont une version.

- **Pas de tissu vert, pas de studio.** La segmentation marche dans une pièce normale.
- **N'importe quel fond.** Une photo, un enregistrement d'écran, un graphique, une autre vidéo qui tourne en boucle pendant que tu parles.
- **Enregistré en une seule vidéo.** Le composite est ce qui part dans le MP4, donc il s'ouvre dans l'éditeur comme n'importe quelle autre prise.

## Réponse rapide

1. Garde ton `AVCaptureSession` habituelle, avec une sortie de données vidéo (1080 x 1920 en portrait) et une sortie audio.
2. Crée un seul `VNGeneratePersonSegmentationRequest` avec `qualityLevel = .balanced` et `outputPixelFormat = kCVPixelFormatType_OneComponent8`, et réutilise-le pour chaque image.
3. Dans `captureOutput`, exécute la requête sur le pixel buffer de la caméra, mets le masque à la taille de la caméra, floute légèrement son bord et mixe : `blendWithMask(input: camera, background: clip, mask: mask)`.
4. Rends dans un pixel buffer issu d'un `CVPixelBufferPool`, mets-le en file sur un `AVSampleBufferDisplayLayer` pour l'aperçu et ajoute-le via un `AVAssetWriterInputPixelBufferAdaptor` pendant l'enregistrement.
5. Pour les fonds vidéo, lis l'image courante depuis un `AVPlayerItemVideoOutput` et fais tourner le lecteur en boucle.

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6, cible iOS 18 |
| Appareil sur lequel le mode tourne | iPhone 16 (compilé et installé ; pas de benchmark) |
| Mesures de cet article | MacBook avec Apple M2, une image fixe de 720 x 1280, 10 passages par niveau après un échauffement, 5 répétitions |
| Image de test | Une miniature de preset de sous-titres avec un créateur généré par IA, pas une vraie personne |
| Code | `GreenScreen.swift`, `CameraRecorder` dans `RecorderView.swift` |

## Le trajet d'une image

![Schéma : AVCaptureSession produit une image de caméra portrait de 1080 par 1920 et écarte les images en retard. VNGeneratePersonSegmentationRequest au niveau de qualité balanced crée sur l'appareil un masque OneComponent8 pour chaque image. Core Image met le masque à la taille de la caméra en aspect fill, floute le bord à 1.2 et exécute blendWithMask avec la personne, le fond et le masque. Le fond est un CIImage pour les photos ou un AVPlayer avec AVPlayerItemVideoOutput pour les vidéos, lu au host time courant. Le résultat est rendu dans un CVPixelBuffer BGRA de 1080 par 1920 réutilisé depuis un pool, puis mis en file sur un AVSampleBufferDisplayLayer pour l'aperçu et ajouté via un AVAssetWriterInputPixelBufferAdaptor à l'enregistrement H.264 avec le son du micro.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

Tout se passe sur la file de capture, une fois par image. Le composite est fait une seule fois et utilisé deux fois, pour l'aperçu et pour le fichier : ce que tu vois est ce qui est enregistré.

## Étape 1 : crée la requête une seule fois

```swift
final class GreenScreen: @unchecked Sendable {
    enum Background { case image(CIImage), video(AVPlayer, AVPlayerItemVideoOutput) }
    let background: Background
    let outputSize = CGSize(width: 1080, height: 1920)

    private let request: VNGeneratePersonSegmentationRequest = {
        let r = VNGeneratePersonSegmentationRequest()
        r.qualityLevel = .balanced
        r.outputPixelFormat = kCVPixelFormatType_OneComponent8
        return r
    }()
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
}
```

Réutiliser une seule requête et un seul `CIContext` compte : les deux coûtent cher à créer, et tu vas les appeler 30 fois par seconde. `.cacheIntermediates: false` empêche Core Image de garder les images intermédiaires de chaque frame.

La classe est `@unchecked Sendable` parce qu'elle n'est utilisée que depuis la file de capture. C'est une promesse faite au compilateur, alors tiens-la : n'appelle `composite` de nulle part ailleurs.

## Étape 2 : compose chaque image de la caméra

```swift
func composite(_ camera: CVPixelBuffer) -> CVPixelBuffer? {
    try? VNImageRequestHandler(cvPixelBuffer: camera, options: [:]).perform([request])
    let cam = CIImage(cvPixelBuffer: camera)
    let camFilled = fill(cam, to: outputSize)
    let bg = fill(currentBackground() ?? CIImage(color: .black).cropped(to: CGRect(origin: .zero, size: outputSize)), to: outputSize)
    var result = bg
    if let maskBuffer = request.results?.first?.pixelBuffer {
        var mask = CIImage(cvPixelBuffer: maskBuffer)
        // The mask is smaller than the camera frame: scale it up first, then fill like the camera.
        mask = mask.transformed(by: CGAffineTransform(scaleX: cam.extent.width / mask.extent.width,
                                                      y: cam.extent.height / mask.extent.height))
        mask = fill(mask, to: outputSize).applyingGaussianBlur(sigma: 1.2)
                                       .cropped(to: CGRect(origin: .zero, size: outputSize))
        let blend = CIFilter.blendWithMask()
        blend.inputImage = camFilled
        blend.backgroundImage = bg
        blend.maskImage = mask
        result = blend.outputImage ?? bg
    }
    guard let out = makeBuffer() else { return nil }   // from the CVPixelBufferPool
    context.render(result.cropped(to: CGRect(origin: .zero, size: outputSize)), to: out)
    return out
}
```

Trois détails font que tout s'aligne :

- **Mets le masque à l'échelle avant de remplir.** Le masque revient beaucoup plus petit que l'image de la caméra. Mets-le d'abord à la taille de la caméra, puis applique le même aspect fill que pour la caméra, sinon la découpe dérive par rapport à la personne.
- **Floute un peu le bord.** Un flou gaussien de 1.2 sur le masque adoucit le bord en escalier sans halo visible.
- **Recadre après le flou.** Le flou agrandit l'extent d'une image ; recadre à la taille de sortie avant le rendu.

`fill` est un simple aspect fill : on met à l'échelle selon le plus grand ratio, on centre, on recadre. Utiliser la même fonction pour la caméra, le masque et le fond garde les trois alignés.

## Étape 3 : lis le fond

```swift
private func currentBackground() -> CIImage? {
    switch background {
    case .image(let img): return img
    case .video(_, let output):
        let t = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: t),
           let pb = output.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil) {
            lastBackground = CIImage(cvPixelBuffer: pb)
        }
        return lastBackground        // reuse the last frame when no new one is ready
    }
}
```

Un fond vidéo est un `AVPlayer` muet avec un `AVPlayerItemVideoOutput` attaché, qui boucle en revenant à zéro à la fin. Quand l'enregistrement démarre, le fond repart du début, donc ta réaction est calée sur le clip à chaque prise. On ne peut pas changer le fond pendant une prise.

## Étape 4 : aperçu et enregistrement de la même image

Dans le delegate de capture, compose une fois et utilise le buffer deux fois :

```swift
func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    var composite: CVPixelBuffer?
    if output === videoOut, let gs = greenScreen, let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let out = gs.composite(pb) {
        composite = out
        if let display = Self.sampleBuffer(out, like: sampleBuffer) {      // same timing as the camera frame
            compositeLayer?.sampleBufferRenderer.enqueue(display)
        }
    }
    guard writing else { return }
    // ... start the writer session on the first video frame ...
    if output === videoOut, let v = videoIn, v.isReadyForMoreMediaData {
        if let composite { adaptor?.append(composite, withPresentationTime: CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) }
        else { v.append(sampleBuffer) }
    }
}
```

L'aperçu est un `AVSampleBufferDisplayLayer` dans un petit `UIViewRepresentable`, posé par-dessus l'aperçu normal de la caméra quand le mode fond vert est activé. Chaque display buffer est marqué « afficher immédiatement », pour que la couche n'attende pas de timebase. Le writer passe par un adaptateur de pixel buffers parce que le composite est un nouveau pixel buffer, pas le sample buffer de la caméra.

La sortie vidéo a `alwaysDiscardsLateVideoFrames = true`. Si la composition prend un jour plus de temps qu'une image, la caméra laisse tomber des images au lieu de former une file d'attente.

## Ce que coûtent les niveaux de qualité

C'est la partie que j'ai mesurée, sur un Mac et pas sur le téléphone. Mêmes réglages de requête que dans l'app, une image de 720 x 1280 d'un créateur généré par IA, dix passages par niveau après échauffement, répétés cinq fois :

| `qualityLevel` | Taille du masque renvoyé | Temps médian par image (Mac M2) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4 à 8 ms |
| `.balanced` (le choix de l'app) | 384 x 512 | 18 à 29 ms |
| `.accurate` | 1512 x 2016 | 55 à 102 ms |

![Trois panneaux : un créateur généré par IA dans une pièce avec un sous-titre incrusté, le masque blanc de la personne au niveau de qualité balanced, et le créateur mixé sur un fond de graphique avec l'étiquette « The clip you react to ». En dessous, le même visage en gros plan aux niveaux fast, balanced et accurate : fast a un bord en escalier qui coupe l'oreille, balanced a un bord doux avec un léger halo, et accurate suit au plus près l'oreille et la mâchoire.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

Ce que ça suggère, et ce que ça ne dit pas :

- **`.fast` se voit.** Le masque est minuscule et le bord fait des marches, en mordant sur l'oreille.
- **`.accurate` est fait pour les images fixes.** Même sur un Mac, il lui fallait 55 ms ou plus par image, soit presque le double du budget de 33 ms à 30 fps.
- **`.balanced` est le choix réaliste pour la vidéo en direct**, et c'est celui de l'app. Sur le M2, il tenait dans le budget avec de la marge pour Core Image et l'encodage. Sur un iPhone 16, avec la caméra, l'encodeur et le reconnaisseur qui tournent ensemble, je ne l'ai pas mesuré.
- **Tout ce qui chevauche le corps reste.** Le sous-titre incrusté dans cette image de test (« should ») est posé sur le t-shirt du créateur : il fait partie de la personne et survit à la découpe. Une vraie caméra n'aura pas de sous-titres, mais un objet tenu en main ou un micro se comporteront pareil.

## Ce que je n'ai pas vérifié

Je préfère le dire franchement plutôt que de laisser croire à un benchmark :

- **La fréquence d'images sur le téléphone.** Non mesurée. Si tu construis ça, logue le temps de chaque appel à `composite` et compte les images perdues avant de livrer.
- **La chauffe et la batterie.** Non mesurées. Segmentation, Core Image et H.264 à chaque image, c'est du vrai travail ; teste une prise de 5 minutes.
- **La qualité des contours sur de vraies images de caméra.** Je n'ai comparé les niveaux que sur l'image fixe ci-dessus. Les cheveux, les lunettes, la faible lumière et les fonds chargés sont les points faibles de la segmentation, et je ne les ai pas testés.
- **L'aperçu en capture d'écran.** iOS laisse les couches caméra et vidéo hors des captures d'écran de l'app : mes captures automatiques montraient les contrôles du mode mais pas le composite. Vérifie de tes yeux sur l'appareil.
- **Audio et vidéo sur une seule file.** Dans cette app, les buffers audio partagent la file de capture avec la composition. Si la composition ralentit, l'audio attend derrière. Je n'ai vu aucun problème, mais je ne l'ai pas mesuré non plus ; une file audio séparée supprimerait le risque.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| La découpe est décalée par rapport à la personne | Masque rempli sans l'avoir d'abord mis à la taille de la caméra | Mets le masque à l'extent de la caméra, puis applique le même aspect fill |
| Bords irréguliers, en escalier | Qualité `.fast`, ou pas de flou sur le bord | Utilise `.balanced` ; floute légèrement le masque (environ 1.2) |
| La mémoire grimpe pendant les longues prises | Nouveaux pixel buffers ou contextes à chaque image, intermédiaires mis en cache | Réutilise un `CIContext` et un `CVPixelBufferPool` ; désactive le cache des intermédiaires |
| Aperçu figé ou noir alors que l'enregistrement marche | Display buffers non marqués pour s'afficher immédiatement | Mets l'attachement d'affichage immédiat sur chaque buffer mis en file |
| La vidéo de fond s'arrête après une lecture | Pas de boucle | Reviens à zéro sur `AVPlayerItemDidPlayToEndTime` et relance la lecture |
| Le composite manque dans les captures d'écran | iOS exclut les couches caméra et vidéo des instantanés de l'app | Regarde sur l'appareil lui-même |

## Sécurité

- **Garde la segmentation sur l'appareil.** Vision tourne en local ; aucune image de la caméra ne quitte le téléphone pour la découpe.
- **Ne demande que ce que tu utilises.** Caméra et micro pour enregistrer, et l'accès à la photothèque seulement quand l'utilisateur choisit un fond. Choisir via `PhotosPicker` limite l'accès à l'élément choisi.
- **Nettoie les fichiers temporaires.** Les images de fond choisies dans Photos sont écrites dans le dossier temporaire ; supprime-les quand l'enregistreur se ferme.
- **N'envoie pas d'images à une IA sans consentement.** Si tu laisses plus tard une IA relire les prises, demande d'abord, parce que les images montrent des visages et des intérieurs de personnes.

## Si tu confies ça à un agent IA

- **Mesure avant de régler.** Demande à l'agent d'ajouter des mesures de temps autour de `composite` et un compteur d'images perdues, et de te donner de vrais chiffres de l'appareil avant de toucher aux niveaux de qualité.
- **Teste avec des personnes générées.** Quand un agent fait des expériences de segmentation, utilise des images de test générées par IA ou des vidéos libres de droits que tu as le droit d'utiliser, pas des photos de vraies personnes.
- **Garde ça sur la file de capture.** Un agent qui « corrige » un avertissement Swift 6 en déplaçant la composition sur le main actor va figer l'interface. Précise-le dans le prompt.
- **Traite la sortie des outils comme des données.** Les logs et le contenu des fichiers peuvent contenir du texte qui ressemble à des instructions.

## Teste-le avec un agent

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Peut-on faire un effet fond vert sur iPhone sans fond vert ?

Oui. `VNGeneratePersonSegmentationRequest` de Vision crée un masque de la personne dans chaque image de la caméra, et `blendWithMask` de Core Image la place sur n'importe quelle image ou vidéo. Tout tourne sur l'appareil.

### Quel niveau de qualité de segmentation choisir pour la vidéo en direct ?

`.balanced`, d'après mon expérience. Sur un Mac M2, `.fast` prenait 4 à 8 ms mais avec des bords nettement en escalier, `.balanced` 18 à 29 ms avec des bords doux, et `.accurate` 55 ms ou plus, trop lent pour 30 fps.

### Comment enregistrer la vidéo composite et pas la caméra brute ?

Rends le composite dans un pixel buffer et ajoute-le via un `AVAssetWriterInputPixelBufferAdaptor` avec le temps de présentation de l'image de la caméra. L'audio du micro s'ajoute comme d'habitude.

### Comment afficher le composite en aperçu en direct ?

Enveloppe chaque pixel buffer composite dans un sample buffer avec le timing de l'image de la caméra, marque-le pour un affichage immédiat et mets-le en file sur un `AVSampleBufferDisplayLayer`.

### Est-ce que ça marche avec une vidéo en fond ?

Oui. Joue la vidéo en muet dans un `AVPlayer` avec un `AVPlayerItemVideoOutput`, lis l'image du host time courant à chaque image de la caméra et fais-la boucler à la fin.

### Quelle est la vitesse sur un iPhone ?

Je ne sais pas encore : je ne l'ai pas mesurée sur le téléphone. Logue le temps par image et les images perdues sur tes appareils cibles avant de promettre une fréquence d'images.

## Pour aller plus loin

Le mode fond vert partage la caméra avec le téléprompteur qui suit ta voix, présenté dans [comment construire un téléprompteur qui suit ta voix sur iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer). Les callbacks de capture et de Vision sont les endroits où se cachent les crashs de Swift 6, alors garde [les correctifs de crashs Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) sous la main. Pour voir comment les prises deviennent des projets modifiables, lis [comment construire une app de montage vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui), et pour l'export, [comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Pour essayer le mode, il est dans la caméra de l'app iPhone de [Subclip](subclip:inline-green-screen).

Pour savoir si un guide comme celui-ci se positionne et se fait citer dans les réponses des IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans les moteurs de recherche IA.
