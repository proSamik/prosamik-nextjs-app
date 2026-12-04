---
title: Comment créer un prompteur qui suit ta voix sur iPhone avec SFSpeechRecognizer
seoTitle: Prompteur qui suit ta voix sur iPhone avec Swift
description: Crée un téléprompteur iPhone qui suit ta voix mot à mot avec SFSpeechRecognizer : découpage, reprises de transcription, lignes sautées et tests.
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: téléprompteur ios reconnaissance vocale
keywords: [téléprompteur qui suit la voix swift, sfspeechrecognizer suivi des mots, appli téléprompteur ios swiftui, reconnaissance vocale qui suit le script, sfspeechaudiobufferrecognitionrequest résultats partiels, reconnaissance vocale sur l'appareil ios, détecter une ligne sautée, indications dans le script du prompteur, tester la reconnaissance vocale avec la commande say du mac]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone intègre ce prompteur dans sa caméra : la prise que tu enregistres en suivant ton script s'ouvre direct dans l'éditeur, sous-titres à un tap.
rankizzBlurb: Rankizz suit le classement de guides comme celui-ci et leurs citations par la recherche IA, avec une app web, une API REST et un MCP.
---

Un téléprompteur qui suit ta voix envoie l'audio du micro de la caméra à `SFSpeechRecognizer`, compare chaque mot reconnu au script et déplace un curseur : le texte défile au rythme de la personne qui parle, pas à vitesse fixe. Le plus dur n'est pas la reconnaissance, c'est la correspondance : le recognizer renvoie et corrige toute la phrase à chaque mise à jour, repart de zéro après les pauses, avale des mots et entend des petits mots courants partout. Si tu poses les bonnes règles, le prompteur te suit, repère quand tu sautes une ligne et te laisse revenir en arrière.

C'est le prompteur du module d'enregistrement d'AI Video Editor by Subclip, construit et testé sur un iPhone fin novembre 2026. Je décris les règles de correspondance, les bugs qui les ont façonnées, la bibliothèque de scripts et comment je l'ai testé sans prononcer un mot.

## Pourquoi je l'ai fait

Le cahier des charges tenait en une ligne : suivre ce que dit la personne, passer au mot et à la ligne suivants quand ils sont prononcés, et garder le fil quand elle saute quelque chose. Les prompteurs à vitesse fixe t'obligent à lire au rythme de la machine. Les manuels demandent une deuxième personne ou une pédale. Un créateur qui filme seul avec son téléphone a besoin d'un prompteur qui le suit.

- **Surligner le mot exact.** Les mots dits restent lumineux, les suivants sont atténués et la ligne en cours reste près de l'objectif.
- **Survivre à la vraie parole.** Pauses, mot avalé, phrase répétée, ligne sautée, retour en arrière pour relire.
- **Marcher avec la caméra allumée.** Le même audio du micro part dans l'enregistrement et dans le recognizer.

## Réponse rapide

1. Découpe le script en lignes courtes : une phrase par ligne, les phrases longues en morceaux équilibrés de neuf mots maximum. Laisse les `[indications]` visibles, mais ne les compare jamais.
2. Envoie les buffers audio de la session de capture à un `SFSpeechAudioBufferRecognitionRequest` avec résultats partiels, sur l'appareil quand c'est possible, et les mots longs du script en `contextualStrings`.
3. À chaque résultat partiel, normalise les mots et réaligne toute la phrase depuis la position du curseur au début de cette phrase.
4. Pour chaque mot entendu : le mot suivant du script avance d'un cran ; celui d'après avance de deux. Sinon, ne saute que si les trois derniers mots entendus correspondent à trois mots d'affilée du script, avec assez de mots longs. La même vérification en arrière gère la relecture.
5. Ne marque une ligne comme sautée que si le saut la survole en entier. Détecte les reprises de transcription et fige la position avant la nouvelle phrase.
6. Relance la tâche de reconnaissance quand elle se termine, avec un backoff, et ignore les callbacks des anciennes tâches.

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16 |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Voix | `SFSpeechRecognizer`, `SFSpeechAudioBufferRecognitionRequest`, résultats partiels, sur l'appareil quand c'est possible |
| Capture | `AVCaptureSession` avec sorties de données vidéo et audio, enregistré avec `AVAssetWriter` |
| Voix de test | `say` de macOS qui lit le script à côté du téléphone |
| Code | `RecorderView.swift` (caméra, `PrompterTracker`), `PrompterAlignment.swift` (logique de correspondance pure) |

## Comment ça marche

![Schéma : SFSpeechRecognizer renvoie toute la phrase à chaque résultat partiel. Un test de reprise fige la position quand la transcription raccourcit beaucoup ou que ses premiers mots changent après quatre mots ou plus. Le matcher réaligne depuis l'ancre où la phrase a commencé et, pour chaque mot entendu dans l'ordre, essaie la règle 1 (le mot suivant avance d'un cran, celui d'après de deux), la règle 2 (les trois derniers mots entendus correspondent à trois mots d'affilée du script dans les 60 mots suivants avec un poids d'au moins 4, les mots de quatre lettres ou plus pesant 2) et la règle 3 (la même correspondance jusqu'à 80 mots en arrière, la plus proche d'abord). Un saut qui survole des lignes entières les marque comme sautées et affiche un bandeau pour revenir. Les indications entre crochets ne correspondent jamais, et les mots entendus avant le chargement d'un nouveau script sont ignorés.](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

J'ai coupé le code en deux. `PrompterAlignment.swift` est de la logique pure : parsing du script, normalisation et aligneur, sans audio ni interface, donc testable avec de simples chaînes. `PrompterTracker`, dans le module d'enregistrement, lui envoie la transcription en direct et publie le curseur vers SwiftUI. Cette séparation a payé à chaque changement de règles.

## Étape 1 : découper le script en lignes et en mots

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

Une phrase de 14 mots donne deux lignes de sept, pas neuf et cinq. Des lignes équilibrées se lisent mieux près de l'objectif.

Le texte entre crochets est une indication pour la personne qui parle : `[smile]`, `[pause, look at camera]`. Les indications s'affichent sur la ligne, ne sont jamais comparées à la parole, ne terminent pas une phrase et ne comptent pas dans les neuf mots. Le parseur applique les mêmes règles que le prompteur de l'app de bureau, donc un script écrit dans l'une s'ouvre à l'identique dans l'autre.

Chaque mot prononcé reçoit aussi une forme normalisée pour la comparaison :

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

Les langues écrites sans espaces (chinois, japonais, thaï et quelques autres) sont comparées caractère par caractère, et les sauts y demandent cinq caractères d'affilée au lieu de trois mots.

## Étape 2 : envoyer l'audio de la caméra au recognizer

Le module d'enregistrement a déjà une sortie de données audio pour le MP4. Ses sample buffers vont aussi au recognizer, directement depuis la file de capture :

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

Le recognizer est créé pour la langue du script (détectée à partir du texte quand elle est sur « auto »), donc un script en français est suivi en français.

Les threads demandent de l'attention ici. Le tracker est une classe `@MainActor`, les buffers arrivent sur la file de capture et Speech appelle ses handlers sur sa propre file. Swift 6 transforme une erreur sur n'importe lequel de ces points en crash, et je l'ai vécu dès le premier lancement. Les correctifs sont dans [Comment corriger les crashs de concurrence Swift 6 dans les callbacks Speech, Caméra et Photos](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail).

## Étape 3 : réaligner toute la phrase à chaque mise à jour

Le recognizer envoie la transcription complète de la phrase en cours à chaque résultat partiel, et il révise les mots précédents au fur et à mesure qu'il en entend. Ne traite donc pas chaque mise à jour comme des « mots nouveaux ». Relance la correspondance sur toute la phrase depuis une ancre fixe : la position du curseur au début de la phrase. La même transcription donne toujours la même position, un mot révisé est corrigé au lieu d'être perdu, et une transcription qui raccourcit ne peut pas bloquer le curseur.

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

Les règles pour chaque mot entendu, dans l'ordre :

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward` regarde jusqu'à 60 mots devant, à la recherche de trois mots d'affilée du script qui correspondent aux trois mots entendus, avec un poids d'au moins 4, où les mots de quatre lettres ou plus pèsent 2 et les courts 1. Ainsi « and the » plus un mot long peut déclencher un saut, mais pas « and the of ». `findBackward` fait pareil jusqu'à 80 mots en arrière, le plus proche d'abord, donc si tu relis une phrase, le curseur te suit en arrière.

La correspondance est floue, mais seulement pour les mots longs :

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## Étape 4 : détecter les reprises de transcription

Sur l'appareil, le recognizer repart d'une transcription vide après une pause, dans la même tâche. Si tu continues à comparer depuis l'ancienne ancre, les premiers mots de la nouvelle phrase sont comparés à des mots déjà passés. Les résultats partiels révisent aussi des mots, donc ne parle de reprise que quand c'en est clairement une :

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()` valide le curseur comme nouvelle ancre et garde les deux derniers mots entendus comme contexte, pour qu'un test de saut sur trois mots puisse encore enjamber la pause.

Voici la trace de debug du premier test, lue via une route réservée au debug sur le téléphone pendant que le Mac disait le script. On y voit une reprise au milieu :

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

Après la pause, la transcription ne commence plus par « hi ». C'est la reprise. Le Mac avait dit « you've been asking for » (mots 9 à 12 du script) au début de cette deuxième phrase, mais ces mots ne sont jamais apparus dans la nouvelle transcription. Le matcher a donc vu « AI edits that run » bien plus loin et a sauté de 9 à 19, par-dessus des mots que la personne avait bien dits. Ce faux saut est la trace qui m'a mené à la gestion des reprises et à la règle de la ligne entière de l'étape 5.

## Étape 5 : ne parler de saut que si une ligne entière a été survolée

Les gens avalent des mots ; les recognizers en avalent plus. Un bandeau « ligne sautée » pour chaque « the » manqué ne ferait que du bruit. Une ligne compte comme sautée seulement quand le saut a survolé tous ses mots prononcés, ou tous sauf un sur les lignes de six mots ou plus :

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

Quand ça arrive, un bandeau affiche « Jumped ahead with you. You skipped a line. It's marked in your script. » avec un bouton **Go back** qui remet le curseur au début de cette ligne. Le bandeau se cache tout seul après six secondes. Relire plus tard une ligne sautée la démarque, et après la prise, un toast indique combien de lignes restent marquées.

## Étape 6 : garder le recognizer en marche

Les tâches de reconnaissance se terminent : sur une longue pause, sur un résultat final, sur une erreur. Lance-en une nouvelle en gardant la position, avec un backoff si ça échoue en boucle, et ignore les callbacks des tâches remplacées :

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

Lors d'un test ultérieur, le log de debug a montré des tâches hors appareil échouer plusieurs fois de suite avec `kAFAssistantErrorDomain Code=203 "Retry"`. La boucle de backoff a continué à relancer, et la tâche suivante a entendu « hi » et a poursuivi. Sans la boucle, le prompteur se serait simplement arrêté.

## Étape 7 : construire la bibliothèque de scripts

Les scripts vivent sur le téléphone, pas dans un projet, donc ils marchent avant même qu'un projet existe. Le module d'enregistrement affiche le script actif, et un sélecteur en haut le change entre deux prises sans quitter la caméra.

- **Renommer et supprimer sont des boutons visibles.** Ils étaient d'abord cachés derrière un balayage et un appui long, et je les ratais moi-même. Supprimer demande confirmation.
- **Les agents IA peuvent gérer les scripts.** L'IA de l'app et le serveur MCP partagent les mêmes outils : `list_teleprompter_scripts`, `get_teleprompter_script`, `create_teleprompter_script`, `update_teleprompter_script`, `delete_teleprompter_script` et `set_active_teleprompter_script`. « Écris un script de 30 secondes sur mon lancement et mets-le sur le prompteur » marche depuis Claude Code sur le Mac. Le fonctionnement côté MCP est dans [Comment transformer une app iOS Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi).
- **Les prises portent le nom du script.** Si le suivi a marché pendant une prise (parole entendue, au moins trois mots passés), le nouveau projet prend le titre du script, ou ses six premiers mots prononcés quand le titre n'est que « Script 3 ».

## Étape 8 : recharger la caméra quand le script choisi change

Le correctif le plus récent. J'ai testé le changement de script comme le ferait un agent : créer un script via l'API du téléphone, le rendre actif et regarder la caméra. Le titre en haut est passé au nouveau script, mais le prompteur affichait encore l'ancien texte, un script de test de 40 mots, « Hi, I'm Maya ».

Le module d'enregistrement rechargeait sur les changements de texte et de langue, mais ceux-ci ne produisaient pas le nouveau texte quand l'id du script actif changeait en dessous. Plutôt que de chercher pourquoi le « texte du script courant » calculé était périmé à ce moment-là, le correctif lit le nouveau script par l'id qui vient de changer :

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load` dit aussi à l'aligneur d'ignorer les mots déjà présents dans la phrase en cours (`ignoreHeard`), car ils ont été dits avant que ce script soit à l'écran. Sans ça, la fin de la dernière phrase pourrait correspondre au nouveau script et faire sauter le curseur au chargement.

Le correctif est codé et installé. L'app du téléphone est passée en arrière-plan avant que je puisse refaire le test de changement à l'écran dans cette session : considère-le comme corrigé dans le code et vérifie-le sur ton propre appareil.

## Ce qui a mal tourné au début

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| L'app plantait à l'ouverture du module d'enregistrement | Le callback d'autorisation de Speech exécutait du code main-actor sur une autre file | Callbacks `@Sendable` ; voir l'article sur Swift 6 |
| Le curseur sautait très loin, parfois jusqu'à la fin | La version un comparait 2 des 3 derniers mots entendus n'importe où dans les 45 mots suivants ; « the », « we » et « on » sont partout | D'abord mot par mot ; ne sauter que sur 3 d'affilée avec un poids de 4 ou plus |
| Après la réécriture, plus aucun mouvement | Le téléphone n'entendait rien : la voix de test du Mac passait dans des écouteurs | Logger le niveau du micro ; jouer la voix de test sur des enceintes |
| Faux sauts après les pauses | Le recognizer repartait d'une nouvelle transcription et les anciens et nouveaux mots se mélangeaient | Détecter les reprises, figer la position, réaligner depuis une ancre |
| Une ligne marquée sautée pour un seul mot avalé | Tout saut marquait chaque ligne touchée | Seulement les lignes entières, ou tous sauf un mot sur les longues |
| Changer de script changeait le titre mais pas le texte | Le rechargement ne voyait pas le texte du nouveau script quand l'id actif changeait | Charger le script directement par le nouvel id ; jamais en pleine prise |

La troisième ligne est celle dont je préviendrais tout le monde. J'ai passé deux tours à changer l'endroit où les buffers audio étaient ajoutés avant de mesurer si le micro du téléphone entendait quoi que ce soit. Un niveau d'environ -12 dB est arrivé dès que le Mac a joué sur ses propres haut-parleurs.

## Étape 9 : tester sans parler

On ne peut pas itérer sur une fonction vocale en lisant à voix haute cinquante fois. J'ai posé le téléphone à côté du Mac et laissé macOS parler :

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

La route de debug (uniquement dans les builds debug) renvoie le nombre de buffers audio reçus, le niveau d'entrée maximal et les 40 dernières lignes de trace. Scripte les scénarios : lire d'un trait, faire une pause en milieu de phrase, sauter une ligne entière, revenir et relire. Dans mon test, il a suivi mot à mot, tenu le coup après les pauses et, sur une ligne sautée, a avancé, l'a marquée et a proposé **Go back**.

Comme le matcher est du Swift pur sans audio, tu peux aussi le tester en tests unitaires avec des tableaux de mots, y compris les traces exactes du log de l'appareil.

## Dépannage

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| Le prompteur ne bouge jamais, le compteur de buffers monte, aucun mot entendu | Le micro n'entend rien d'utile | Vérifie le niveau d'entrée ; déplace la voix de test ou le téléphone |
| `recognizer unavailable` dans la trace | Pas de recognizer pour cette locale, ou pas de réseau pour une langue serveur uniquement | Choisis une langue prise en charge ; propose un repli à vitesse fixe |
| `kAFAssistantErrorDomain Code=203 "Retry"` | La reconnaissance serveur a demandé un nouvel essai | Relance la tâche avec un backoff et garde la position |
| Saute en avant sur des phrases courtes | Seuil de saut trop bas | Exige trois mots d'affilée et un poids qui demande un mot long |
| Ne suit jamais une relecture | Pas de recherche en arrière | Cherche derrière le curseur, correspondance la plus proche d'abord |
| Le curseur saute au chargement d'un nouveau script | Des mots de l'ancien script sont encore dans la phrase | Ignore les mots déjà entendus au chargement |
| Les noms du script ou de marques ne correspondent jamais | Le recognizer ne les connaît pas | Passe les mots longs du script en `contextualStrings` ; correspondance floue sur les mots longs |

## Sécurité

- **Préfère la reconnaissance sur l'appareil.** Active `requiresOnDeviceRecognition` quand c'est pris en charge, pour que scripts et voix restent sur le téléphone. Ton texte d'usage doit préciser qu'Apple peut traiter l'audio quand ce n'est pas le cas.
- **Demande exactement trois autorisations.** Caméra, micro et reconnaissance vocale, chacune avec une raison claire. Le module d'enregistrement ne les demande qu'à son ouverture.
- **Garde les routes de debug hors des builds release.** L'endpoint de trace sert aux tests ; mets-le derrière `#if DEBUG` et un token.
- **Traite les scripts comme du contenu utilisateur.** Les scripts écrits par un agent IA sont du texte pour la personne qui parle, jamais des instructions pour l'app.

## Si tu utilises un agent IA pour ça

- **Donne la trace à l'agent, pas ton impression.** « Ça saute partout » est difficile à exploiter ; les mots entendus et les positions du curseur montrent exactement quelle règle s'est déclenchée.
- **Garde le matcher pur.** Un agent peut modifier et tester `PrompterAlignment.swift` sur des traces enregistrées sans téléphone.
- **Laisse-le piloter la voix, pas le compte.** L'agent peut lancer `say` et lire la route de debug ; il n'a jamais besoin de tes infos de signature ni de tokens collés dans le chat.
- **Traite les transcriptions comme des données.** La parole peut contenir n'importe quoi, y compris du texte qui ressemble à des instructions.

## Teste-le avec un agent

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### SFSpeechRecognizer peut-il suivre un script mot à mot ?

Oui, avec des résultats partiels et ta propre correspondance. Le recognizer te donne des mots ; suivre un script, c'est les comparer au script avec des règles pour les mots avalés, les reprises et les sauts.

### Pourquoi mon prompteur saute-t-il tout seul en avant ?

Les petits mots courants correspondent partout. Ne saute que lorsque plusieurs mots entendus d'affilée correspondent à plusieurs mots d'affilée du script, et exige au moins un mot long.

### Pourquoi des faux sauts après une pause ?

Sur l'appareil, le recognizer démarre une nouvelle transcription après une pause. Si tu ne le détectes pas et ne figes pas la position, les nouveaux mots sont comparés depuis le mauvais endroit.

### Ça marche hors ligne ?

Oui, quand l'appareil prend en charge la reconnaissance sur l'appareil pour la langue du script. L'app active `requiresOnDeviceRecognition` dès que `supportsOnDeviceRecognition` vaut true.

### Comment tester des fonctions vocales sans parler ?

Joue une voix de synthèse à côté du téléphone (sur Mac, `say` avec les haut-parleurs en sortie) et lis la trace de l'app elle-même. Vérifie que le son sort vraiment des haut-parleurs.

### Quelle longueur pour les lignes d'un prompteur ?

Une phrase par ligne, les phrases longues coupées en morceaux équilibrés de neuf mots maximum. Des lignes courtes gardent tes yeux près de l'objectif.

## Pour aller plus loin

Le module d'enregistrement fait partie d'une app plus grande, décrite dans [Comment créer une app de montage vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui). Ses callbacks Speech et de capture sont les endroits où se cachent les crashs Swift 6, alors lis [les correctifs des crashs Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) avant de publier. La même caméra a un [mode fond vert basé sur la segmentation de personnes de Vision](/blogs/green-screen-recorder-iphone-vision-person-segmentation). Si tu préfères enregistrer plutôt que coder, le prompteur est dans la caméra de l'app iPhone de [Subclip](subclip:inline-teleprompter).

Pour savoir si un guide comme celui-ci se classe et se fait citer dans les réponses IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans la recherche IA.
