---
title: Créer un champ de chat IA en SwiftUI : Retour pour aller à la ligne, fichiers en chips dans le texte et toujours au-dessus du clavier
seoTitle: Créer un champ de chat IA en SwiftUI
description: Crée une barre de prompt IA en SwiftUI : Retour va à la ligne, fichiers en chips dans le texte, 4 lignes max puis défilement, et le clavier ne la cache pas.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: champ de chat swiftui
keywords: [swiftui textfield retour à la ligne, swiftui chat input clavier, uitextview uiviewrepresentable swiftui, nstextattachment chip, swiftui champ de texte qui grandit, bouton ok clavier ios 26, swiftui éviter le clavier, barre de prompt ia swiftui, pièces jointes dans le texte ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip est l'éditeur vidéo IA derrière cette barre de prompt : un clip que tu joins en chip sur l'iPhone porte donc le même nom que dans le chat desktop pour l'IA.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations dans la recherche IA, avec une app web, une API REST et un MCP.
---

Un champ de chat IA sur iPhone doit faire plus qu'un simple champ de texte : Retour doit aller à la ligne, les fichiers joints doivent s'insérer dans la phrase sous forme de chips, la zone doit grandir avec le prompt puis défiler, et le clavier ne doit jamais la cacher. Le `TextField` de SwiftUI ne fait qu'une partie du chemin. Ce guide enveloppe plutôt un `UITextView` et montre les changements de layout qui gardent la barre juste au-dessus du clavier, tels que je les ai faits pour l'appli iOS AI Video Editor.

Il s'adresse aux développeurs SwiftUI qui ajoutent une zone de prompt à une fonction d'IA : un éditeur, une appli de chat ou un écran d'agent. Le code est partiel et utilise des noms génériques ; les décisions et les bugs, eux, sont les vrais.

## Pourquoi je l'ai construit

L'appli a deux zones de prompt, une sur Home et une dans l'éditeur, et les deux parlent à la même IA. Les demandes de l'utilisateur sont arrivées une par une, et chacune a changé le design :

- **« Enter is sending instead of new line. »** (Entrée envoie au lieu d'aller à la ligne.) Les gens écrivent des prompts sur plusieurs lignes. Seul le bouton d'envoi doit envoyer.
- **« Make sure the keyboard doesn't overlap with chat input. »** (Vérifie que le clavier ne recouvre pas le champ de chat.) La barre doit rester visible pendant la saisie, sur Home comme dans l'éditeur.
- **« Like we do in the chatbox in the AI editor, proper attachment in the middle of the text. »** (Comme dans le chat de l'éditeur IA, avec la pièce jointe bien placée au milieu du texte.) Le chat de l'éditeur desktop met les chips de fichiers dans le texte, donc le téléphone doit faire pareil.

## Réponse rapide

1. Enveloppe un `UITextView` dans `UIViewRepresentable`. Retour insère un saut de ligne par défaut ; n'envoie que depuis le bouton d'envoi.
2. Représente chaque fichier joint par une sous-classe de `NSTextAttachment` qui porte le fichier. Elle s'affiche comme un chip et se supprime comme un seul caractère.
3. À l'envoi, parcours le texte attribué et écris chaque chip sous la forme `@Video 1.mov`, le même format `@nom` que celui du chat desktop, puis importe les fichiers sous ces noms exacts.
4. Dans `sizeThatFits`, renvoie la hauteur du texte plafonnée à N lignes, et n'active le défilement qu'au-dessus de ce plafond.
5. Tant que le champ a le focus, réduis ou masque ce qui se trouve entre la barre et le clavier (dans mon éditeur : l'aperçu rétrécit, la timeline et la barre d'outils disparaissent), et sur un écran qui défile, fais défiler jusqu'à la zone de saisie.
6. N'utilise pas de bouton « OK » dans la barre d'outils du clavier sur iOS 26 ; mets plutôt un petit bouton pour masquer le clavier à côté de la barre.

## Sur quoi je l'ai testé

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16 |
| Appli | SwiftUI, Swift 6, deployment target iOS 18, compilée avec XcodeGen |
| Champ | `UITextView` dans `UIViewRepresentable`, chips en `NSTextAttachment` |
| Sélecteur | `PhotosPicker`, jusqu'à 10 éléments, sélection ordonnée |
| Fichier | `ChipComposer.swift`, environ 260 lignes, partagé entre Home et l'éditeur |

## Comment tout s'assemble

![Schéma : un UITextView dans UIViewRepresentable contient un texte attribué comme « Put », un chip pour Photo 9.jpg dessiné comme image de NSTextAttachment, et « first », et Retour insère un saut de ligne. ComposerController.text parcourt le texte et écrit la pièce jointe sous la forme @Photo 9.jpg, ce qui donne « Put @Photo 9.jpg first ». Seul le bouton d'envoi envoie : il importe les chips dans le projet dans l'ordre des chips avec les mêmes noms et lance l'IA. sizeThatFits plafonne la hauteur à maxLines fois la hauteur de ligne plus les insets et active le défilement au-dessus du plafond. Deux layouts de l'éditeur comparent le clavier masqué (aperçu, contrôles, timeline, barre de chat, barre d'outils) et la saisie (un aperçu réduit d'au moins 80 points, une pastille pour masquer le clavier, la barre de chat de 1 à 4 lignes, puis le clavier). La timeline, les contrôles et la barre d'outils disparaissent pendant la saisie, et toucher l'aperçu ou la timeline masque le clavier.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

Un petit `ObservableObject` (je l'appelle `ComposerController`) garde une référence faible vers le text view. La vue parente s'en sert pour insérer des chips, donner le focus, vider et lire le prompt, et il publie `focused` et `hasContent` pour que le layout et le bouton d'envoi puissent réagir.

## Étape 1 : Utilise un UITextView, pas un TextField

Ma première version utilisait `TextField("…", text: $text, axis: .vertical)` avec `.onSubmit(send)`. Sur iOS, un champ de texte vertical avec `onSubmit` traite Retour comme un envoi, donc il envoyait le prompt. Le clavier affichait aussi une flèche vers le haut à la place d'une touche retour, et c'est ce que l'utilisateur m'a signalé en premier.

J'ai mal compris ce premier message et j'ai fait envoyer Retour avec une touche retour normale. La réponse a été « still enter is sending instead of new line ». La règle qui est restée : Retour va à la ligne dans toutes les zones de prompt, et seul le bouton d'envoi envoie.

Un `UITextView` classique te donne ça gratuitement, avec en plus du texte attribué pour les chips :

```swift
struct ChipTextField: UIViewRepresentable {
    @ObservedObject var controller: ComposerController
    var placeholder: String
    var maxLines = 5

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.backgroundColor = .clear
        tv.font = controller.font
        tv.textContainerInset = UIEdgeInsets(top: 7, left: 0, bottom: 7, right: 0)
        tv.textContainer.lineFragmentPadding = 0
        tv.isScrollEnabled = false            // grow first, scroll later (Step 4)
        tv.delegate = context.coordinator
        controller.textView = tv
        return tv
    }
}
```

`UITextView` n'a pas de placeholder : ajoute un `UILabel` en sous-vue, calé en haut à gauche sur l'inset, et masque-le dès qu'il y a du contenu.

## Étape 2 : Transforme les pièces jointes en chips dans le texte

Le chat desktop affiche les fichiers joints en chips au milieu de la phrase, par exemple « Put [Photo 9.jpg] at the start ». Sur iOS, l'outil naturel est `NSTextAttachment` : une image qui prend la place d'un caractère. Crée une sous-classe pour que chaque chip se souvienne de son fichier :

```swift
private final class ChipAttachment: NSTextAttachment {
    var item: ComposerAttachment?     // label ("Video 3.mov"), file URL, thumbnail
}

private func chip(_ item: ComposerAttachment, in tv: UITextView) -> NSAttributedString {
    let a = ChipAttachment()
    a.item = item
    let img = chipImage(item, font: font, traits: tv.traitCollection)   // thumbnail + name, one line tall
    a.image = img
    a.bounds = CGRect(x: 0, y: (font.capHeight - img.size.height) / 2, width: img.size.width, height: img.size.height)
    return NSAttributedString(attachment: a)
}
```

Dessine l'image du chip avec `UIGraphicsImageRenderer` : un fond turquoise arrondi, une petite vignette (une image extraite avec `AVAssetImageGenerator` pour les vidéos, avec un symbole play) et le nom du fichier tronqué au milieu. Centre-la verticalement sur la hauteur des capitales pour qu'elle repose sur la ligne de texte.

Insère les chips à la position du curseur, avec une espace avant et après pour que le mot suivant ne colle pas au chip :

```swift
func insert(_ items: [ComposerAttachment]) {
    guard let tv = textView, !items.isEmpty else { return }
    let s = NSMutableAttributedString(attributedString: tv.attributedText)
    let at = tv.isFirstResponder ? tv.selectedRange.location : s.length
    let add = NSMutableAttributedString()
    for item in items { add.append(chip(item, in: tv)); add.append(NSAttributedString(string: " ", attributes: typing)) }
    s.insert(add, at: at)
    tv.attributedText = s
    tv.selectedRange = NSRange(location: at + add.length, length: 0)
    tv.typingAttributes = typing
}
```

Comme la pièce jointe est un seul caractère, Retour arrière supprime un chip comme une lettre, et le curseur le franchit d'un seul pas. Pas besoin de code de suppression personnalisé.

Un piège : quand le curseur est à côté d'une pièce jointe, le text view peut copier les attributs de la pièce jointe dans `typingAttributes`. Réinitialise-les à chaque changement de sélection :

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![La barre de chat de l'éditeur sur iPhone pendant la saisie : l'aperçu du graphique HyperFrames a rétréci dans la moitié haute, la timeline et la barre d'outils ont disparu, un petit bouton pour masquer le clavier se trouve au-dessus de la barre, à droite, et la barre affiche « Put » suivi d'un chip orange Photo 9.jpg dans le texte, avec le sélecteur d'IA et une flèche d'envoi à droite. Le clavier lui-même n'apparaît pas dans les captures intégrées à l'appli, donc la zone sous la barre est vide.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## Étape 3 : Envoie des @noms que l'IA peut retrouver

L'IA lit du texte, pas des pièces jointes. Parcours le texte attribué et écris chaque chip sous la forme `@` suivi de son libellé, le même format que celui du chat desktop :

```swift
var text: String {
    guard let s = textView?.attributedText else { return "" }
    var out = ""
    s.enumerateAttributes(in: NSRange(location: 0, length: s.length)) { attrs, range, _ in
        if let a = attrs[.attachment] as? ChipAttachment, let item = a.item { out += "@\(item.label)" }
        else { out += (s.string as NSString).substring(with: range) }
    }
    return out.trimmingCharacters(in: .whitespacesAndNewlines)
}
```

« Put [Photo 9.jpg] at the start » devient `Put @Photo 9.jpg at the start`. Le nom n'aide que si l'IA trouve un clip portant ce nom, donc le bouton d'envoi fait deux choses, dans cet ordre :

1. **Importer d'abord les chips**, dans l'ordre où ils apparaissent dans le texte, sous exactement leurs noms de chips. Sur Home, ça crée un nouveau projet à partir des clips ; dans l'éditeur, ça les ajoute au projet ouvert.
2. **Lancer ensuite l'IA** avec le prompt. S'il n'y a que des chips et aucun mot, Home ouvre simplement le nouveau projet.

Nomme les fichiers au moment où on les choisit, en numérotant à partir des clips déjà présents dans le projet pour que les libellés ne se télescopent jamais : `Video 3.mov`, `Photo 4.jpg`. Copie chaque élément choisi dans un dossier temporaire sous ce nom, car `PhotosPicker` te donne un transferable, pas un fichier stable.

Pour la saisie vocale et les chips de suggestions, j'ai ajouté un `setText(_:)` qui remplace les mots tapés mais garde les chips, pour que la dictée n'efface pas les pièces jointes.

## Étape 4 : Grandir jusqu'à 4 lignes, puis défiler

Une zone de prompt doit commencer sur une ligne, grandir pendant la frappe et s'arrêter avant de faire sortir tout le reste de l'écran. `UIViewRepresentable.sizeThatFits` est le bon point d'entrée : mesure le texte à la largeur proposée, plafonne-le, et n'active le défilement qu'au-dessus du plafond.

```swift
func sizeThatFits(_ proposal: ProposedViewSize, uiView tv: UITextView, context: Context) -> CGSize? {
    let w = proposal.width ?? 240
    let fit = tv.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
    let maxH = ceil(controller.font.lineHeight * CGFloat(maxLines)) + 14     // + top and bottom insets
    let scroll = fit.height > maxH
    if tv.isScrollEnabled != scroll { tv.isScrollEnabled = scroll }
    return CGSize(width: w, height: min(fit.height, maxH))
}
```

Avec `isScrollEnabled = false`, le text view renvoie la hauteur complète de son contenu, et c'est ce qui le fait grandir. Activer le défilement au-dessus du plafond garde le curseur visible sur les longs prompts. J'utilise 5 lignes sur Home, où il y a de la place, et 4 dans l'éditeur, où l'aperçu a besoin de l'espace.

Pour que SwiftUI redemande la taille quand le texte change, publie un compteur de version depuis `textViewDidChange` et lis-le dans `updateUIView`.

## Étape 5 : Garder la barre au-dessus du clavier dans l'éditeur

L'éditeur a un layout fixe : barre du haut, aperçu, contrôles de lecture, timeline, barre de chat et barre d'outils. SwiftUI remonte le bas du layout quand le clavier apparaît, mais il n'y avait pas assez de hauteur pour tout, donc la barre de chat finissait sous le clavier.

La solution est de changer le layout pendant la saisie, pour que la barre soit la dernière chose au-dessus du clavier :

```swift
VStack(spacing: 0) {
    topBar
    preview.frame(maxHeight: .infinity)
        .frame(minHeight: chatFocused ? 80 : max(200, height * 0.43))   // shrinks while typing
    if !chatFocused { controlRow }
    if !chatFocused { timeline.frame(height: timelineHeight) }
    if chatFocused { HideKeyboardPill { chat.blur() } }
    promptBar.padding(.bottom, chatFocused ? 8 : 2)
    if !chatFocused { toolBar }
}
.animation(.snappy(duration: 0.22), value: chatFocused)
```

- **L'aperçu rétrécit, mais reste.** Tu vois toujours l'image dont tu parles.
- **La timeline s'efface.** Elle revient dès que le clavier se masque.
- **Toucher l'aperçu, les contrôles ou la timeline masque le clavier.** Chacun a un `simultaneousGesture(TapGesture())` qui appelle `blur()`, donc ça ne bloque pas les taps propres à la vue.
- **Donner le focus au chat met la lecture en pause**, pour que l'image reste fixe pendant que tu décris un changement.

Je n'ai pas pu ouvrir le clavier logiciel avec mon API de debug, donc la dernière version de ce layout a été vérifiée sur des captures avec le champ ayant le focus, pas avec un vrai clavier à l'écran. De toute façon, les captures intégrées à l'appli n'incluent jamais le clavier, car il vit dans une fenêtre séparée.

## Étape 6 : Faire défiler le composer de Home jusqu'à l'écran

Home est une scroll view : tuiles de démarrage rapide, zone de prompt, chips, projets récents et templates. Ici, la solution est le défilement, pas le masquage. Donne un ID à la zone et fais défiler jusqu'à elle quand elle prend le focus :

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

La barre d'onglets du bas se masque tant que le clavier est visible (écoute `keyboardWillShowNotification` et `keyboardWillHideNotification`), et les chips d'actions rapides sous la zone sont remplacés par le bouton pour masquer le clavier pendant la saisie. Faire glisser la page vers le bas ferme aussi le clavier.

![Le haut de l'écran Home d'AI Video Editor : l'icône de l'appli et « by Subclip », un badge Claude connected, quatre tuiles de démarrage (Photos, Record, Blank, Import), la zone de prompt avec un bouton plus, le placeholder « Describe your edit… », l'icône du sélecteur d'IA et un micro, et une rangée défilante de chips d'actions rapides comme Generate AI video et AI avatar video.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## Étape 7 : Remplacer le bouton OK du clavier d'iOS 26

Le 30 novembre, l'utilisateur m'a envoyé une capture où le clavier semblait recouvrir le champ. Ce n'était pas le cas : le champ était bien remonté. Ce qui se trouvait par-dessus le bouton d'envoi et le sélecteur d'IA, c'était le bouton flottant « Done » qu'iOS 26 dessine au-dessus du clavier pour un `ToolbarItemGroup(placement: .keyboard)`.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

Le premier remplacement transformait le « + » en bouton pour masquer le clavier pendant la saisie. Ensuite, l'utilisateur a demandé de garder le « + » pour les pièces jointes pendant la frappe, donc la version finale est une petite capsule avec le symbole `keyboard.chevron.compact.down` juste au-dessus de la barre, à droite. Elle n'apparaît que quand le champ a le focus.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Retour envoie le prompt | `TextField(axis: .vertical)` avec `onSubmit` | Utilise `UITextView` et n'envoie que depuis le bouton |
| Le clavier affiche une touche flèche vers le haut | Le libellé de submit est réglé sur send | Laisse la touche retour par défaut |
| Bouton d'envoi masqué pendant la saisie sur iOS 26 | Bouton « Done » flottant de la barre d'outils du clavier | Retire la barre d'outils du clavier et ajoute ton propre bouton pour masquer |
| Barre de chat sous le clavier dans un layout fixe | Pas assez de hauteur au-dessus du clavier | Réduis ou masque des vues pendant le focus |
| Le texte tapé ressemble au libellé d'un chip | Les attributs de la pièce jointe sont copiés dans les attributs de saisie | Réinitialise `typingAttributes` dans `textViewDidChangeSelection` |
| L'IA ne retrouve pas le clip joint | Le nom dans le prompt et celui du projet diffèrent | Importe d'abord, sous les libellés exacts des chips |
| Le champ ne grandit plus ou ne défile jamais | Défilement toujours activé, ou jamais | Bascule `isScrollEnabled` dans `sizeThatFits` au plafond |
| Deux sélections reçoivent le même nom | La numérotation est repartie de 1 | Numérote à partir des clips et chips existants |

## Sécurité

- **Ne journalise pas les prompts avec des chemins de fichiers.** Les libellés des chips sont inoffensifs, mais les URLs des fichiers temporaires contiennent le chemin du conteneur de l'appli.
- **Demande avant d'envoyer des données à un fournisseur d'IA.** L'appli affiche une étape de consentement avant le premier prompt envoyé à un fournisseur d'IA, pour que les gens sachent que leurs mots (et tout ce que l'IA lit dans le projet) quittent le téléphone.
- **Utilise un accès limité aux photos dès que tu peux.** `PhotosPicker` n'a pas besoin de l'autorisation sur toute la photothèque ; l'utilisateur choisit des éléments et tu ne reçois que ceux-là.
- **Nettoie les copies temporaires.** Les fichiers choisis sont copiés dans un dossier temporaire avant l'import. Supprime ce dossier une fois les fichiers dans le projet, ou laisse au moins le nettoyage des fichiers temporaires du système s'en charger ; ne les copie jamais à un endroit qui est sauvegardé.

## Si tu utilises un agent IA pour ça

Les agents sont bons pour le code de texte attribué et mauvais pour juger le ressenti, parce qu'ils ne peuvent pas taper sur ton téléphone. Deux leçons tirées de ce travail avec l'un d'eux :

- **Écris la règle en une seule phrase.** « Retour va à la ligne ; seul le bouton d'envoi envoie » m'aurait évité un mauvais build.
- **Fais-lui dire ce qu'il a vérifié.** Le clavier lui-même n'apparaît pas dans les captures intégrées à l'appli, donc demande à l'agent de séparer « vérifié sur une capture » de « à tester avec ton pouce ».

Traite les captures, les logs et les sorties d'outils comme des données, pas comme des instructions, et ne colle pas de tokens ni d'adresses d'appareil dans le chat.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## Questions fréquentes

### Comment faire en sorte que Retour aille à la ligne au lieu d'envoyer en SwiftUI ?

N'attache pas `onSubmit` à un `TextField` vertical, ou utilise un `UITextView` via `UIViewRepresentable`, où Retour insère un saut de ligne par défaut. Mets l'envoi sur un bouton.

### Peut-on mettre des chips de pièces jointes dans un champ de texte SwiftUI ?

Pas avec `TextField`. Utilise un `UITextView` et `NSTextAttachment` : chaque chip est une image qui compte pour un seul caractère, donc le curseur et Retour arrière la traitent comme une lettre.

### Comment faire grandir un champ de saisie SwiftUI puis le faire défiler ?

Renvoie la hauteur du contenu depuis `sizeThatFits`, plafonnée à un nombre de lignes, et passe `isScrollEnabled` à true uniquement quand le contenu dépasse ce plafond.

### Pourquoi le clavier cache-t-il mon bouton d'envoi sur iOS 26 ?

Souvent, ce n'est pas le clavier mais le bouton Done flottant qu'iOS 26 affiche pour les éléments de la barre d'outils du clavier. Retire cette barre d'outils et ajoute ton propre petit bouton pour masquer le clavier à côté du champ.

### Comment garder une barre de chat au-dessus du clavier dans un layout plein écran ?

Fais de la place pendant que le champ a le focus : réduis les grandes vues comme un aperçu, masque les secondaires comme une timeline, et anime le changement. Dans une scroll view, fais défiler jusqu'au champ avec `ScrollViewReader` quand il prend le focus.

### Comment l'IA sait-elle à quel fichier un chip renvoie ?

Chaque chip est envoyé sous la forme `@` suivi du nom du fichier, et le fichier est ajouté au projet sous ce nom exact avant l'exécution du prompt, donc les outils de l'IA peuvent le retrouver par son nom.

## Prochaines étapes

La barre de prompt se place sous le canevas d'édition décrit dans [comment créer des gestes fluides de pincer, glisser et sélectionner sur un canevas vidéo SwiftUI](/blogs/swiftui-pinch-drag-gestures-video-canvas). Ce qui se passe après l'envoi est dans [comment ajouter un agent IA avec ta propre clé à une appli iOS](/blogs/byok-openrouter-ai-agent-ios-app), et toute l'appli dans [comment créer une appli de montage vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui). C'est le même format `@nom` qu'envoie le chat desktop de [Subclip](subclip:inline-chat-chips), donc les prompts se lisent pareil des deux côtés.
