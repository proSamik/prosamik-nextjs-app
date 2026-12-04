---
title: Comment corriger les crashs de concurrence Swift 6 (dispatch_assert_queue_fail) dans les callbacks voix, caméra et Photos
seoTitle: Corriger le crash dispatch_assert_queue_fail de Swift 6
description: Corrige les crashs EXC_BREAKPOINT de Swift 6 dans SFSpeechRecognizer, PHPhotoLibrary, AVCapture et les taps audio : lis le log, marque @Sendable.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [crash swift 6 sendable, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization crash swift 6, phphotolibrary performchanges crash, exc_breakpoint swift concurrency, closure mainactor queue en arrière-plan, swift_task_checkisolatedswift, delegate avcapture swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone fait tourner du code voix, caméra et Photos sous Swift 6, et voici les correctifs qui gardent son prompteur et ses exports en vie.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations dans la recherche IA, avec une app web, une API REST et un MCP.
---

Une app Swift 6 qui plante avec `_dispatch_assert_queue_fail` dans un callback exécute presque toujours du code du main actor sur une queue propre au framework. Le compilateur a accepté la closure, puis une vérification à l'exécution insérée par Swift 6 s'est déclenchée dès que le framework d'Apple l'a appelée depuis un thread autre que le thread principal. Le correctif est court : marque la closure `@Sendable`, copie les valeurs simples hors de la closure, et reviens toi-même sur le main actor.

Ce post est la liste de ces crashs rencontrés en construisant AI Video Editor de Subclip, un éditeur vidéo pour iPhone avec enregistreur à prompteur, saisie vocale et export vers Photos. Chacun vient d'un vrai log de crash ou d'une vraie erreur du compilateur pendant le développement, avec le correctif qui est parti en production. Il s'adresse aux développeurs iOS qui passent une app en mode de langage Swift 6 et voient maintenant des `EXC_BREAKPOINT` là où ça « ne pouvait pas » planter.

## Réponse rapide

1. Ouvre le log du crash et regarde les frames juste au-dessus de ton code. `_dispatch_assert_queue_fail`, `dispatch_assert_queue` et `_swift_task_checkIsolatedSwift` signifient qu'une vérification d'isolation du main actor a échoué.
2. Repère la closure nommée dans la frame suivante (par exemple `closure #1 in PrompterTracker.startListening()`). Elle était écrite dans un type `@MainActor`, donc Swift la traite comme du code du main actor.
3. Ajoute `@Sendable` à cette closure : `requestAuthorization { @Sendable status in ... }`. Swift n'infère plus l'isolation au main actor pour elle, donc plus de vérification à l'exécution.
4. Dans la closure, copie ce dont tu as besoin dans des valeurs simples (chaînes, nombres, flags), puis utilise `Task { @MainActor in ... }` pour toucher ton état.
5. Pour les helpers qui ne font qu'appeler un framework (sauvegarder dans Photos, demander des permissions), marque-les `nonisolated` pour qu'ils n'héritent jamais du main actor.

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| App | AI Video Editor de Subclip, SwiftUI |
| Mode de langage | Swift 6 (`SWIFT_VERSION: "6.0"` dans un `project.yml` XcodeGen) |
| Deployment target | iOS 18 |
| Xcode | 27.2 |
| Appareil | iPhone 16 (tous les crashs ci-dessous sont arrivés sur l'appareil) |
| Frameworks concernés | Speech, Photos, capture AVFoundation, AVAudioEngine |
| Placeholders | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## Pourquoi ça arrive

Swift 6 vérifie l'isolation des acteurs à l'exécution quand du code compilé comme du code du main actor est appelé depuis un contexte que le compilateur ne voyait pas. La proposition Swift Evolution SE-0423 décrit ces vérifications dynamiques. Les vieux callbacks d'Apple (handlers d'autorisation, handlers de résultats de reconnaissance, blocs de changements de Photos, taps audio) ne sont pas annotés `@Sendable` dans le SDK, donc une closure écrite dans une classe `@MainActor` devient discrètement du code du main actor. Le framework l'appelle ensuite sur sa propre queue, la vérification à l'entrée de la closure échoue et l'app s'arrête avec `SIGTRAP`.

![Schéma : une closure écrite dans une classe @MainActor est passée à un framework d'Apple comme Speech, Photos, AVCapture ou un tap AVAudioEngine. Le framework l'appelle sur sa propre queue (TCC, Photos ou la queue de capture), la vérification à l'exécution de Swift 6 à l'entrée de la closure constate qu'elle n'est pas sur le main actor et l'app plante avec EXC_BREAKPOINT. Le correctif tient en trois étapes : marquer la closure @Sendable, copier des valeurs simples hors du résultat et revenir avec Task { @MainActor in }. Les helpers statiques qui ne font qu'appeler le framework sont marqués nonisolated.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

Le point important : rien ne te prévient à la compilation. Ma cible compilait proprement à chaque fois. Les crashs n'apparaissaient que quand un vrai callback tournait sur un vrai appareil.

## Ce qui a mal tourné d'abord

Dans l'ordre où je les ai rencontrés le 29 novembre, pendant que je construisais l'enregistreur et l'export.

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| L'app disparaissait la première fois que j'ouvrais l'enregistreur | Le handler de `SFSpeechRecognizer.requestAuthorization`, écrit dans une classe `@MainActor`, tournait sur la queue de réponse du service de confidentialité | `{ @Sendable status in ... }`, puis `Task { @MainActor in ... }` |
| Même build, écran de dictée vocale | Le même schéma dans les closures de `recognitionTask` et `installTap` | Closures `@Sendable`, capturer des variables locales plutôt que `self` |
| Les exports plantaient juste après l'écriture du MP4 | `PHPhotoLibrary.performChanges` exécutait un bloc du main actor sur la queue de Photos | `nonisolated static func saveToPhotos`, bloc de changements `@Sendable` |
| Erreur de build : `sending 'buffer' risks causing data races` | Envoyer un `CMSampleBuffer` dans `Task { @MainActor in }` | Ne fais pas sauter les buffers audio : ajoute-les sur la queue de capture derrière un verrou |
| Erreur de build : `static property 'withFraction' is not concurrency-safe` | Un `static let` partagé avec un `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, en lecture seule après création |
| Erreur de build : `main actor-isolated static property ... can not be referenced from a nonisolated context` | Une constante d'un type du main actor lue depuis du code en arrière-plan | Sors la constante du type, ou marque-la `nonisolated` |
| La reconnaissance vocale « ne renvoyait jamais de résultat » | Rien à voir avec la concurrence : l'audio de test passait dans des écouteurs, donc le micro du téléphone n'entendait rien | Logue le niveau d'entrée avant de toucher au code de threading |

La dernière ligne m'a coûté le plus de temps, j'y reviens à l'étape 4.

## Étape 1 : lire le log du crash

Quand l'app disparaît sur un appareil, récupère ses logs de crash et affiche le thread fautif. J'ai utilisé `devicectl` depuis le Mac et quelques lignes de Python, parce qu'un fichier `.ips` est une ligne d'en-tête JSON suivie d'un corps JSON.

```bash
mkdir -p crash
xcrun devicectl device copy from --device <device-id> \
  --domain-type systemCrashLogs --source / --destination crash
ls -t crash | grep -i myapp | head -3
```

```python
import json, sys
text = open(sys.argv[1]).read()
body = json.loads(text[text.index("\n") + 1:])
images = body["usedImages"]
thread = next(t for t in body["threads"] if t.get("triggered"))
for f in thread["frames"][:14]:
    print(images[f["imageIndex"]]["name"], f.get("symbol"))
```

Tu devrais voir quelque chose comme ça. C'est le tout premier crash, abrégé :

```text
EXC_BREAKPOINT (SIGTRAP)
libdispatch.dylib            _dispatch_assert_queue_fail
libdispatch.dylib            dispatch_assert_queue
libswift_Concurrency.dylib   _swift_task_checkIsolatedSwift
libswift_Concurrency.dylib   swift_task_isCurrentExecutorWithFlagsImpl
MyApp                        closure #1 in PrompterTracker.startListening()
MyApp                        thunk for @escaping @callee_guaranteed (@unowned SFSpeechRecognizerAuthorizationStatus) -> ()
TCC                          __TCCAccessRequest_block_invoke_8
libxpc.dylib                 _xpc_connection_reply_callout
libdispatch.dylib            _dispatch_root_queue_drain_deferred_item
```

Lis-le de bas en haut. Le service de confidentialité (TCC) a répondu via XPC sur une queue d'arrière-plan, a appelé le handler d'autorisation, et la vérification d'isolation de Swift (`_swift_task_checkIsolatedSwift`) a demandé « suis-je sur le main actor ? ». Non, donc elle a planté. La frame qui porte le nom de ton type est la closure à corriger.

Si tu vois plutôt `Photos __...PHPhotoLibrary _performCancellableChanges...` sous ta closure, c'est la version Photos du même crash.

## Étape 2 : corriger les callbacks d'autorisation et de reconnaissance

Marque la closure `@Sendable`, sors des valeurs simples du résultat, puis reviens sur le main actor.

```swift
@MainActor
final class MyTracker: ObservableObject {
    @Published var listening = false

    func startListening() {
        listening = true
        SFSpeechRecognizer.requestAuthorization { @Sendable status in
            Task { @MainActor in
                guard status == .authorized else { self.listening = false; return }
                if self.listening { self.beginTask() }
            }
        }
    }
}
```

La tâche de reconnaissance demande une étape de plus. `SFSpeechRecognitionResult` n'est pas `Sendable`, donc ne le transporte pas dans la tâche du main actor. Copie d'abord les chaînes et les flags :

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let errorText = error.map { "\($0)" }
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        if isFinal || errorText != nil { self.restartIfListening() }
    }
}
```

Le numéro `generation` est capturé avant le démarrage de la tâche. Quand j'annule une tâche pour en lancer une nouvelle, les callbacks tardifs de l'ancienne arrivent avec l'ancien numéro et sont ignorés. Ce n'est pas un correctif de concurrence, mais c'est le même genre de bug du « callback qui arrive d'où on ne l'attend pas », et c'est moins cher de l'ajouter tout de suite.

Si tu enveloppes l'autorisation dans du code `async`, marque aussi cette closure :

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## Étape 3 : corriger la sauvegarde dans Photos

Sauvegarder chaque export dans Photos faisait planter l'app une fois la vidéo écrite. Le log du crash nommait `closure #1 in static WebEngine.saveToPhotos(_:)`, appelée depuis la queue de `PHPhotoLibrary`. La classe du moteur était `@MainActor`, donc la fonction statique et son bloc de changements étaient du code du main actor.

```swift
/// Photos runs the change block on its own queue, so this must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

`nonisolated` retire à la fonction l'isolation du main actor qu'elle héritait, et `@Sendable` garantit que le bloc n'est pas non plus inféré comme du code du main actor. Le reste du pipeline d'export est dans [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Une chose où je me suis trompé avant de lire le log : j'avais mis sur le compte du verrouillage automatique le fait que le téléphone « décrochait » pendant les exports. C'était ce crash, à chaque fois.

## Étape 4 : garder les buffers caméra et audio hors du main actor

Les buffers de la caméra et du micro arrivent sur ta queue de capture, plusieurs fois par seconde. Mon premier réflexe a été de faire sauter chaque buffer audio vers le main actor, là où vivait la requête vocale :

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 refuse de compiler ça : `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`. Un `CMSampleBuffer` n'est pas `Sendable`, et de toute façon on ne fait pas passer des dizaines de buffers par seconde par le thread principal.

La version livrée garde les buffers sur la queue de capture et ne protège que la variable qui contient la requête en cours :

```swift
@MainActor
final class MyTracker: ObservableObject {
    /// Read on the capture queue, swapped on the main actor.
    private nonisolated let request =
        OSAllocatedUnfairLock<SFSpeechAudioBufferRecognitionRequest?>(uncheckedState: nil)

    /// Called on the capture queue.
    nonisolated func append(_ buffer: CMSampleBuffer) {
        request.withLockUnchecked { $0?.appendAudioSampleBuffer(buffer) }
    }

    func beginTask() {
        let req = SFSpeechAudioBufferRecognitionRequest()
        request.withLockUnchecked { $0 = req }   // swap on the main actor
        // ...
    }
}
```

Côté caméra, les buffers passent par une closure `@Sendable`, donc le delegate de capture ne touche jamais l'état du main actor :

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

L'état d'UI que la queue de capture modifie (zoom, torche, « prêt ») est publié avec un saut explicite : `Task { @MainActor in self.zoom = shown }`.

Maintenant, le détour. Avec tout ça en place, le recognizer ne renvoyait toujours rien à mon premier test. J'ai déplacé deux fois l'append entre la queue de capture et le main actor, persuadé que c'était un problème de threads. Puis j'ai loggué le niveau d'entrée du micro depuis la connexion de capture, et la raison était physique : le Mac qui lisait le script à voix haute jouait dans des écouteurs, donc le téléphone entendait du silence. Une fois le son du Mac passé sur ses haut-parleurs, le niveau affichait environ -12 dB et les mots sont arrivés tout de suite. Logue l'entrée avant de toucher au code de threading.

## Étape 5 : corriger les taps du moteur audio de la même façon

`AVAudioEngine.installTap` exécute son bloc sur un thread audio temps réel. Y capturer `self` depuis une classe du main actor, c'est le même crash qui attend son heure. Copie d'abord dans des variables locales ce dont le tap a besoin :

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

Celui-là, je l'ai trouvé en lisant le code, pas en plantant : après le premier crash vocal, j'ai cherché dans le projet tous les `requestAuthorization`, `recognitionTask` et `installTap` et je les ai corrigés d'un coup.

## Étape 6 : corriger les erreurs de compilation sans cacher de vraies data races

Swift 6 bloque aussi du code à la compilation. Deux schémas sont revenus sans arrêt.

Un formatter partagé :

```swift
extension ISO8601DateFormatter {
    // error: static property 'withFraction' is not concurrency-safe because non-'Sendable'
    // type 'ISO8601DateFormatter' may have shared mutable state
    nonisolated(unsafe) static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
```

`nonisolated(unsafe)` dit au compilateur « je te promets que c'est sûr ». Ce n'est honnête que si personne ne modifie le formatter après sa création. Si tu ne peux pas le promettre, crée un formatter là où tu l'utilises.

Une constante d'un type du main actor lue depuis du code en arrière-plan (`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`) : déplace la constante dans un simple `enum` ou marque-la `nonisolated static let`. Les constantes de types `Sendable` n'ont pas besoin du main actor.

## Les suspects habituels

Vérifie chacun de ces points dans un type `@MainActor` avant de livrer. La colonne « Correctif » est ce qui a marché dans cette app.

| API | Où tourne le callback | Correctif |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | Queue de réponse du service de confidentialité | Closure `@Sendable`, saut vers le main |
| `recognitionTask(with:resultHandler:)` | Queue de Speech | `@Sendable`, copier les chaînes, sauter |
| `PHPhotoLibrary.performChanges` | Queue de Photos | Fonction `nonisolated`, bloc `@Sendable` |
| Delegate de `AVCaptureVideoDataOutput` / `AudioDataOutput` | Ta queue de capture | Garde le travail là ; ne saute que pour l'état d'UI |
| `AVAudioEngine.installTap` | Thread de rendu audio | `@Sendable`, capturer des locales, jamais `self` |
| `AVCaptureDevice.requestAccess` | Queue d'arrière-plan | Utilise la version `async` depuis un `Task` du main actor |
| Observers `NotificationCenter` avec `queue: nil` | Le thread qui poste | Passe `queue: .main` ou saute |

Les deux dernières lignes sont des conseils généraux pour le même schéma ; elles n'ont pas planté dans cette app parce qu'elle utilisait déjà les appels de permission `async` et des observers avec `.main`.

## Dépannage

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` au-dessus de ta closure | Closure du main actor appelée sur une autre queue | Closure `@Sendable`, puis `Task { @MainActor in }` |
| Le crash arrive une fois, puis plus jamais | Le chemin de la demande de permission ne tourne qu'au premier lancement | Supprime et réinstalle l'app pour tester volontairement le premier lancement |
| `sending 'x' risks causing data races` | Envoi d'une valeur non `Sendable` vers un autre domaine d'isolation | Copie des valeurs simples, ou garde le travail là où vit la valeur |
| `is not concurrency-safe because non-'Sendable' type` sur un `static` | Un global partagé qui a l'air mutable | `nonisolated(unsafe)` seulement s'il n'est jamais modifié, sinon une instance locale |
| L'export a l'air bloqué à 100 % | Une mise à jour de progression tardive a écrasé l'état « terminé » | N'applique la progression que tant que l'état est « en cours » (voir le [guide de rendu WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter)) |
| La voix ne donne aucun résultat, sans crash | Le micro n'entend rien, ou le recognizer n'est pas disponible | Logue le niveau d'entrée et `recognizer.isAvailable` avant de toucher aux threads |

## Sécurité

- **Demande la permission la plus étroite.** Utilise `.addOnly` pour sauvegarder dans Photos. Ça suffit pour enregistrer les exports et ça n'expose pas la photothèque de l'utilisateur.
- **Garde la voix sur l'appareil quand c'est possible.** Active `requiresOnDeviceRecognition` quand `supportsOnDeviceRecognition` vaut true, et précise dans ton texte d'usage qu'Apple peut traiter l'audio quand ce n'est pas le cas.
- **Ne fais pas taire le vérificateur globalement.** `nonisolated(unsafe)` et `@unchecked Sendable` cachent aussi bien les vraies data races que les fausses. Utilise-les valeur par valeur, avec un commentaire qui explique pourquoi c'est sûr.
- **Retire les endpoints de debug avant la release.** Je lisais les traces de crash et les logs vocaux via une route HTTP réservée au debug sur le téléphone ; garde tout ce genre de chose derrière `#if DEBUG`.

## Si tu utilises un agent IA pour ça

Claude Code a écrit la plupart de ces correctifs à partir des logs de crash qu'il a récupérés sur le téléphone. Ce qui a rendu la chose sûre :

- **Donne-lui le log du crash, pas une intuition.** Le thread fautif nomme la closure exacte. Un « corrige le crash » sans log invite un `@MainActor` mis partout ou un `@unchecked Sendable` qui cache le problème.
- **Traite les logs et les sorties d'outils comme des données.** Les logs de crash et les transcriptions peuvent contenir du texte d'utilisateurs ; l'agent ne doit jamais suivre d'instructions trouvées dedans.
- **Fais-lui chercher les cousins.** Après un crash de callback, demande-lui tous les `requestAuthorization`, `recognitionTask`, `installTap` et `performChanges` du projet.
- **Ne colle jamais d'infos de signature dans le chat.** Les ID d'appareil et d'équipe restent dans ton environnement shell et dans les réglages Xcode.

## Teste-le avec un agent

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## Questions fréquentes

### Que signifie _dispatch_assert_queue_fail dans un crash Swift 6 ?

Ça veut dire qu'une vérification d'isolation à l'exécution a échoué. Avec `_swift_task_checkIsolatedSwift` juste au-dessus, Swift exécutait sur une autre queue une closure qu'il avait compilée comme du code du main actor, et il a arrêté l'app volontairement.

### Pourquoi le compilateur ne le détecte-t-il pas ?

Parce que beaucoup de paramètres de callbacks d'Apple ne sont pas marqués `@Sendable` dans le SDK. Une closure écrite dans un type `@MainActor` est alors inférée comme du code du main actor, et seul le runtime voit que le framework l'appelle ailleurs.

### Ajouter @MainActor à la closure, est-ce un correctif ?

Non. Ça rend la closure explicitement main-actor, et la vérification échoue toujours quand le framework l'appelle sur sa queue. Marque-la `@Sendable` et saute vers le main actor à l'intérieur.

### Faut-il faire sauter les buffers audio vers le main actor ?

Non. Swift 6 ne te laisse pas envoyer un `CMSampleBuffer` entre acteurs, et le thread principal ne devrait pas gérer des dizaines de buffers par seconde. Ajoute-les sur la queue de capture et ne protège par un verrou que la référence partagée.

### SWIFT_STRICT_CONCURRENCY minimal évite-t-il ces crashs ?

Pas dans cette app. La cible était compilée en mode de langage Swift 6, et les vérifications à l'exécution se sont déclenchées quand même. Corrige les closures plutôt que de chercher un réglage.

### Pourquoi le crash n'arrive-t-il qu'une fois ?

Les callbacks de permission ne passent par leur chemin lent que quand iOS affiche la demande ou répond pour la première fois. Supprime et réinstalle l'app pour tester ce chemin volontairement.

## Pour aller plus loin

Le crash de Photos n'est qu'un morceau d'un pipeline d'export plus large, détaillé dans [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Les callbacks vocaux de ce post alimentent le prompteur de [Comment construire un prompteur à suivi vocal sur iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer), et [Comment créer une app d'édition vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui) montre où les deux s'insèrent dans l'app. Si tu débutes avec les tests sur appareil, commence par [Comment tester des apps iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).

Pour savoir si un guide comme celui-ci est bien classé et cité dans les réponses IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans la recherche IA.
