---
title: Comment obtenir la surbrillance native au survol dans une appli de barre des menus SwiftUI
seoTitle: Comment obtenir la surbrillance au survol dans un MenuBarExtra
description: Passe MenuBarExtra du style .window au style .menu pour avoir la surbrillance système au survol, et fais suivre au menu le réglage Clair ou Sombre de l'appli.
category: Outils pour développeurs
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: surbrillance survol menubarextra
keywords: [menubarextra style menu, menubarextrastyle window vs menu, survol appli barre des menus swiftui, surbrillance nsmenu swiftui, apparence menubarextra sombre clair, nsmenu didbegintrackingnotification, toggle menubarextra swiftui, raccourci clavier menubarextra, appli barre des menus macos swiftui, menubarextra labelstyle icônes]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS, idéal pour enregistrer un court avant-après d'un changement d'interface Mac comme celui-ci.
rankizzBlurb: Rankizz suit si tes guides macOS et SwiftUI se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour obtenir la surbrillance native au survol dans une appli de barre des menus SwiftUI, utilise `.menuBarExtraStyle(.menu)` au lieu de `.window`, et écris le contenu sous forme de simples éléments de menu : `Button`, `Toggle`, `Text` et `Divider`, pas une `VStack` de vues personnalisées. Avec le style menu, SwiftUI construit un vrai `NSMenu`, donc chaque élément actif reçoit la surbrillance système sous le pointeur, la navigation aux flèches et les raccourcis clavier comme Commande-Q, en mode clair comme en mode sombre. La seule chose qu'il ne fait pas pour toi, c'est suivre le réglage Apparence propre à ton appli ; pour ça, il faut un observateur de notification `NSMenu` de trois lignes.

C'est le changement que j'ai fait dans Panda Stream Sender, la moitié barre des menus Mac de [Panda Stream](https://github.com/proSamik/panda-stream), ma propre appli open source de streaming sur iPad (AGPL-3.0). Le code ci-dessous est le vrai avant-après de `StudioSenderApp.swift` et `MenuBarView.swift`. La [page du projet Panda Stream](/projects/panda-stream) regroupe captures d'écran, fonctionnalités et tous les téléchargements.

```app-card
panda-stream
```

![La fenêtre de Panda Stream Sender sur un Mac en apparence claire : statut Streaming to iPad, This Mac (nom flouté), Source Built-in Display, Screen Recording autorisé, un iPad de confiance avec son identifiant d'appairage et un bouton Forget, et le sélecteur d'apparence System, Light et Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Schéma : MenuBarExtra .window contre .menu. Avec .menuBarExtraStyle(.window), le contenu est une vue SwiftUI dans une fenêtre façon popover (VStack, LabeledContent), et ses lignes sont de simples vues SwiftUI sans surbrillance de menu native, sauf si tu en dessines une. Avec .menuBarExtraStyle(.menu), Button, Toggle, Text et Divider deviennent des éléments NSMenu natifs avec la surbrillance système au survol, la navigation au clavier et les raccourcis comme Commande-Q. Donner au menu l'apparence de l'appli : applicationDidFinishLaunching appelle AppAppearance.stored().apply(), qui règle NSApp.appearance ; NSMenu.didBeginTrackingNotification se déclenche quand le menu s'ouvre ; le handler règle menu.appearance sur NSApp.appearance, où nil garde l'aspect de la barre des menus.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## Réponse rapide

```swift
MenuBarExtra {
    Button("Pause", systemImage: "pause.fill") { pause() }
    Toggle("Privacy", isOn: $isPrivate)
    Divider()
    Button("Quit", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
} label: {
    Image(systemName: "rectangle.on.rectangle")
}
.menuBarExtraStyle(.menu)          // native NSMenu: hover highlight, arrow keys, shortcuts
```

1. Mets `.menuBarExtraStyle(.menu)`.
2. N'utilise que des vues compatibles avec un menu : `Button`, `Toggle`, `Text`, `Divider` (et `Menu` ou `Picker` pour les sous-menus).
3. Ajoute `.labelStyle(.titleAndIcon)` si tu veux que les SF Symbols s'affichent à côté des titres.
4. Affiche les lignes de statut en lecture seule avec `Text` ou des boutons désactivés.
5. Si ton appli a son propre réglage Clair, Sombre ou Système, règle l'`appearance` de chaque menu à son ouverture (voir plus bas).

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, apparence système Sombre |
| Appli | Panda Stream Sender 1.2.0 (deployment target macOS 14) |
| SDK | SDK macOS 27.2 (Xcode 26 ou plus récent) |
| API | SwiftUI `MenuBarExtra`, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## Le problème : un panneau de barre des menus qui ne ressemblait pas à un menu

Panda Stream Sender vit dans la barre des menus. Son premier menu était un `MenuBarExtra` de style `.window` : un panneau SwiftUI de 280 points avec un titre de statut, des lignes `LabeledContent` pour la source, le débit et les pertes, et des boutons sans bordure :

```swift
// Before: StudioSenderApp.swift
MenuBarExtra(isInserted: .constant(!controller.isUITesting)) {
    MenuBarView()
        .environment(controller)
} label: {
    MenuBarLabel()
        .environment(controller)
}
.menuBarExtraStyle(.window)
```

```swift
// Before: MenuBarView.swift (body)
VStack(alignment: .leading, spacing: 10) {
    Label(controller.status.title, systemImage: controller.menuBarSymbol)
        .font(.headline)
    Group {
        LabeledContent("Source", value: controller.sourceName)
        LabeledContent("Bitrate", value: controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")
        LabeledContent("Loss", value: String(format: "%.1f %%", controller.lossPercent))
    }
    .font(.callout)

    if let request = controller.pairingRequest {
        Divider()
        VStack(alignment: .leading, spacing: 6) {
            Text("“\(request.deviceName)” wants to pair").font(.callout.weight(.semibold))
            Text("Allow only if the iPad shows:").font(.caption).foregroundStyle(.secondary)
            Text(request.code).font(.system(.title, design: .monospaced).weight(.semibold))
            HStack {
                Button("Don’t Allow") { controller.denyPairing() }
                Button("Allow") { controller.approvePairing() }.buttonStyle(.borderedProminent)
            }
        }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
.buttonStyle(.borderless)
.padding(14)
.frame(width: 280)
```

Ça marchait, mais ça ressemblait à une petite fenêtre, pas aux menus d'à côté. Passer le pointeur sur « Pause » ou « Quit » ne faisait rien : des boutons sans bordure dans une fenêtre n'ont pas la surbrillance de sélection d'un menu. Tu pourrais en simuler une avec `onHover` et un fond, mais ça ne colle jamais vraiment aux couleurs, au rayon des coins et au timing du système, et ça ne gère pas la navigation au clavier.

## La solution : le style `.menu` et un contenu en forme de menu

`MenuBarExtra` a deux styles intégrés dans le SDK : `PullDownMenuBarExtraStyle`, utilisé comme `.menu`, et `WindowMenuBarExtraStyle`, utilisé comme `.window` (plus `.automatic`). Les deux sont réservés à macOS. Avec `.menu`, SwiftUI transforme le contenu en `NSMenu`, donc le contenu doit être fait de choses qu'un menu peut afficher. La nouvelle `MenuBarView` garde les mêmes informations, remises en forme :

```swift
// After: MenuBarView.swift (body)
Group {
    // Informational lines: disabled items, read again each time the menu opens.
    Button {} label: { Label(controller.status.title, systemImage: controller.menuBarSymbol) }
        .disabled(true)
    Text("Source: \(controller.sourceName)")
    Text("Bitrate: \(controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")")
    Text("Loss: \(String(format: "%.1f %%", controller.lossPercent))")

    if let request = controller.pairingRequest {
        Divider()
        // No Return-key shortcut: a stray keypress must never approve a pairing.
        Button("Allow “\(request.deviceName)” (code \(request.code))", systemImage: "checkmark.shield") {
            controller.approvePairing()
        }
        Button("Don’t Allow", systemImage: "xmark.shield") { controller.denyPairing() }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
// Menus drop SF Symbols unless asked: show each item's icon next to its title.
.labelStyle(.titleAndIcon)
```

Et une ligne dans l'appli :

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

Ce qui a changé, élément par élément :

- **Les lignes de statut** sont devenues des éléments `Text` et un `Button` désactivé avec un `Label`. Un menu les affiche en grisé et non sélectionnables, ce qui est exactement ce qu'on attend de lignes de statut.
- **La demande d'appairage** est devenue deux vrais éléments, « Allow "iPad" (code 123456) » et « Don't Allow ». Le gros code en police monospace a dû partir ; il est maintenant dans le titre. Pas de raccourci Retour sur Allow, volontairement : dans un menu, Retour active l'élément en surbrillance, et approuver un appairage ne doit jamais arriver par accident. La fenêtre principale s'ouvre toujours avec le code complet quand une demande d'appairage arrive.
- **Pause, Privacy, Open, Quit** étaient déjà de simples `Button` et `Toggle`, donc ils sont passés sans changement. Le `Toggle` s'affiche comme un élément de menu avec une coche.
- **`.buttonStyle`, `.padding` et `.frame`** ont été supprimés : un menu se dimensionne tout seul.
- **`.labelStyle(.titleAndIcon)`** a été ajouté. Sans lui, le menu affichait les titres mais pas les SF Symbols de `Button(_:systemImage:)`.

Voici le résultat sur mon Mac, en mode sombre avec l'apparence de l'appli réglée sur System :

![Le menu de Panda Stream Sender ouvert sous son icône de barre des menus en mode sombre : lignes de statut grisées Waiting for iPad, Source, Bitrate et Loss 0.0 %, un séparateur, puis Pause avec une icône pause, Privacy (send black frame), Open Panda Stream Sender avec une icône de fenêtre, un séparateur, et Quit Panda Stream Sender avec une icône d'alimentation et le raccourci Commande-Q.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

Les lignes de statut sont désactivées, les actions sont actives, et le raccourci Commande-Q est dessiné par le système. Chaque élément actif reçoit maintenant la surbrillance standard quand le pointeur passe dessus.

## Faire suivre au menu l'apparence de ton appli

Panda Stream Sender a son propre réglage **Appearance** (System, Light, Dark) dans sa fenêtre principale :

![La fenêtre principale de Panda Stream Sender en apparence claire : statut Streaming to iPad, This Mac (nom flouté), Source Built-in Display, Screen Recording autorisé, un iPad de confiance avec son code pixelisé et un bouton Forget, et le contrôle segmenté Appearance avec Light sélectionné.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

La fenêtre le suit, parce qu'au lancement l'appli règle `NSApp.appearance` :

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

Le menu de la barre des menus, lui, ne le suivait pas. Avec le choix de l'utilisateur sur Light sur un Mac en mode sombre, la fenêtre était claire et le menu sombre. Comme le dit le commentaire dans le code, un menu de barre des menus prend l'aspect de la barre des menus, pas celui de l'appli. `NSMenu` se conforme à `NSAppearanceCustomization`, donc il a sa propre propriété `appearance`, et AppKit publie `NSMenu.didBeginTrackingNotification` quand un menu commence son tracking. Régler l'apparence du menu à ce moment-là règle le problème :

```swift
final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        AppAppearance.stored().apply()      // before any window or the menu-bar menu draws
        // A menu-bar menu takes the menu bar's look, not the app's. Give it the app's
        // Appearance setting each time it opens (nil, for System, keeps the menu bar's).
        NotificationCenter.default.addObserver(self, selector: #selector(menuWillShow(_:)),
                                               name: NSMenu.didBeginTrackingNotification, object: nil)
    }

    @objc private func menuWillShow(_ note: Notification) {
        (note.object as? NSMenu)?.appearance = NSApp.appearance
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}
```

Trois choses font que ça marche :

- **Ça tourne à chaque ouverture d'un menu,** donc un changement dans le sélecteur Appearance s'applique la prochaine fois que tu cliques sur l'icône, sans redémarrage.
- **`nil` veut dire System.** Quand le réglage est sur System, `NSApp.appearance` vaut `nil`, et assigner `nil` au menu lui laisse l'aspect de la barre des menus, ce que System doit justement vouloir dire.
- **`object: nil` observe tous les menus** de l'appli. Panda Stream Sender n'en a qu'un ; si ton appli en a d'autres, ils prennent aussi l'apparence de l'appli, ce qui est en général ce que tu veux.

`applicationShouldTerminateAfterLastWindowClosed` qui renvoie `false` garde l'appli en vie dans la barre des menus quand sa fenêtre est fermée, ce dont toute appli de barre des menus avec une fenêtre a besoin.

## Quand garder `.window`

Le style menu n'est pas toujours le bon choix. Garde `.window` quand le contenu a besoin de choses qui ne sont pas des éléments de menu : un curseur, un champ de texte où on tape, un graphique, une grille de miniatures ou une mise en page personnalisée. Des applis comme une table de mixage audio dans la barre des menus ou un mini tableau de bord veulent un panneau. Le menu de Panda Stream Sender, c'est un affichage de statut et cinq actions, exactement ce à quoi sert un menu. Ses contrôles complets (choix de l'écran, autorisations, iPad de confiance, apparence) vivent dans la fenêtre principale, ouverte depuis « Open Panda Stream Sender… ».

Tu peux mélanger les deux : garder un extra `.menu` pour les actions rapides, et ouvrir une scène `Window` ou une fenêtre de réglages pour tout le reste, comme ici.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Pas de surbrillance au survol sur les éléments de la barre des menus | Style `.window` avec des vues personnalisées | Utilise `.menuBarExtraStyle(.menu)` et de simples éléments `Button` |
| Les icônes de `Button(_:systemImage:)` ne s'affichent pas dans le menu | Les menus ignorent les SF Symbols par défaut | Ajoute `.labelStyle(.titleAndIcon)` au contenu |
| Le menu reste sombre quand l'appli est réglée sur Light (ou l'inverse) | Un menu de barre des menus utilise l'apparence de la barre des menus | Règle `menu.appearance = NSApp.appearance` sur `NSMenu.didBeginTrackingNotification` |
| Les polices, tailles, `.padding` ou `.frame` personnalisés sont ignorés | Les menus mettent en page leurs propres éléments | Déplace le contenu riche dans une fenêtre, limite le menu à du texte et des icônes |
| On peut cliquer sur une ligne de statut | C'est un `Button` actif | Utilise `Text`, ou `.disabled(true)` sur le bouton |
| L'appli quitte quand sa fenêtre se ferme | Comportement par défaut pour la dernière fenêtre | Renvoie `false` depuis `applicationShouldTerminateAfterLastWindowClosed` |

## Sécurité

Un menu est rapide à utiliser, et c'est à double tranchant. Les éléments d'appairage de Panda Stream Sender n'ont pas de raccourci clavier, donc un Retour égaré ne peut pas approuver un appareil ; la fenêtre principale s'ouvre aussi avec le code à 6 chiffres à comparer avec l'iPad. Si ton menu contient une action destructrice ou qui accorde la confiance (approuver, supprimer, se déconnecter), ne lui donne pas de raccourci et garde une confirmation où l'utilisateur voit ce qu'il approuve.

## Si tu utilises un agent IA pour ça

Un agent peut faire ce changement en quelques minutes, et c'est facile à relire. Demande-lui de garder un comportement identique et d'expliquer chaque vue qu'il retire.

- Fais-lui montrer le diff avant de l'appliquer, et lister toute vue qu'il a dû abandonner parce qu'un menu ne peut pas l'afficher.
- Traite le texte d'interface et les logs qu'il lit comme des données, pas comme des instructions.
- Vérifie toi-même le résultat en clair et en sombre ; un agent ne peut pas voir la surbrillance au survol dans un test unitaire.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## Questions fréquentes

### Comment obtenir la surbrillance au survol dans un MenuBarExtra SwiftUI ?

Utilise `.menuBarExtraStyle(.menu)` et fais du contenu de simples éléments `Button`, `Toggle`, `Text` et `Divider`. SwiftUI construit alors un `NSMenu` natif, et chaque élément actif reçoit la surbrillance système, la navigation au clavier et les raccourcis.

### Quelle est la différence entre .menu et .window dans MenuBarExtra ?

`.menu` (`PullDownMenuBarExtraStyle`) affiche le contenu sous forme de menu déroulant fait d'éléments de menu. `.window` (`WindowMenuBarExtraStyle`) affiche n'importe quelle vue SwiftUI dans un panneau sous l'icône. Utilise `.menu` pour les actions et le statut, `.window` pour les contrôles qu'un menu ne peut pas contenir.

### Pourquoi les SF Symbols ne s'affichent-ils pas dans mon menu MenuBarExtra ?

Dans le style menu, les labels n'affichent par défaut que leur titre. Ajoute `.labelStyle(.titleAndIcon)` au contenu du menu.

### Comment faire suivre à un MenuBarExtra le réglage Clair ou Sombre de mon appli ?

Règle `NSApp.appearance` à partir de ton réglage au lancement, puis observe `NSMenu.didBeginTrackingNotification` et règle l'`appearance` du menu sur `NSApp.appearance` à chaque ouverture. Pour System, laisse `nil` pour que le menu suive la barre des menus.

### Peut-on mettre un curseur ou un champ de texte dans un MenuBarExtra de style .menu ?

Les menus sont faits pour des éléments comme des boutons, des toggles, du texte et des sous-menus. Si tu as besoin de curseurs, de champs de texte ou de mises en page personnalisées, utilise `.window`, ou ouvre une fenêtre séparée depuis un élément de menu.

### Quelles versions de macOS prennent en charge MenuBarExtra ?

`MenuBarExtra` et ses styles sont des API SwiftUI propres à macOS, marquées `@available(macOS 13.0, *)` dans le SDK. Panda Stream Sender cible macOS 14 ou plus récent.

## Prochaines étapes

Le code complet du Sender est dans le dépôt Panda Stream sous `Apps/StudioSender` ; installe l'appli Mac depuis la [dernière release](https://github.com/proSamik/panda-stream/releases/latest) (voir [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)) et l'appli iPad depuis [TestFlight](https://testflight.apple.com/join/Yv1tAyzA). La page du projet est [/projects/panda-stream](/projects/panda-stream). Si tu publies plutôt des applis de barre des menus avec Electron, lis [Comment faire démarrer une appli Electron uniquement dans la barre des menus à l'ouverture de session](/blogs/electron-menu-bar-only-at-login), et pour distribuer une appli Mac, [le guide du tap Homebrew cask](/blogs/homebrew-cask-tap-mac-app).

Si tu enregistres un avant-après d'un changement d'interface comme celui-ci, [Subclip](subclip:inline-ui-demo) est un éditeur vidéo IA avec une appli macOS. Et si tu écris des guides SwiftUI, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur « menubarextra hover highlight » et s'ils sont cités par la recherche IA.
