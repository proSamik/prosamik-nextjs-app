---
title: Comment mettre une fenêtre macOS au premier plan quand NSApp.activate est ignoré
seoTitle: Comment mettre une fenêtre macOS devant si NSApp.activate échoue
description: Depuis macOS 14, NSApp.activate() n'est qu'une demande. Voici comment afficher une fenêtre urgente au-dessus des autres applis, testé sur macOS 27.
category: Outils pour développeurs
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: nsapp activate ne fonctionne pas
keywords: [nsapp activate ne fonctionne pas, nsapp activate not working, nsapplication activate ignoré, activation coopérative macos 14, activate ignoringotherapps deprecated, yieldactivation, fenêtre au premier plan swiftui macos, orderfrontregardless, nswindow level floating, requestuserattention, swiftui openwindow derrière les autres applis]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS, pratique pour enregistrer un clip avant/après d'un bug d'ordre des fenêtres comme celui-ci.
rankizzBlurb: Rankizz suit si tes guides Swift et macOS se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

`NSApp.activate()` ne met pas toujours ton appli au premier plan parce que, depuis macOS 14, l'activation est coopérative : ton appel est une demande, et macOS ne l'accepte que si l'appli active a cédé la place ou si l'utilisateur est clairement en train de passer à toi. La documentation d'Apple le dit sans détour : « calling this method doesn't guarantee app activation. » Quand ton appli a besoin d'une réponse tout de suite, par exemple pour une demande d'appairage qui expire, monte la fenêtre elle-même : mets `window.level = .floating`, appelle `orderFrontRegardless()`, et remets le niveau à `.normal` dès que l'utilisateur a répondu.

Je suis tombé là-dessus dans [Mirror Howl](https://github.com/proSamik/mirror-howl), mon appli Mac open source qui recopie et contrôle des iPhone, des iPad et des appareils Android. Quand un appareil demande à s'appairer, le Mac affiche une fenêtre Allow. Si tu travaillais dans une autre appli, cette fenêtre pouvait s'ouvrir derrière, et la demande de l'appareil expirait sans que personne la voie. Cet article montre les mesures qui prouvent que la demande est ignorée, le correctif du commit `d5a4bc9`, un exemple SwiftUI autonome à coller dans un nouveau projet, et quand une fenêtre flottante est acceptable (et quand elle ne l'est pas). La [page du projet Mirror Howl](/projects/mirror-howl) regroupe les captures, les fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![La liste d'appareils de Mirror Howl sur un Mac : un iPhone appairé qui partage son écran, un iPad connecté et deux téléphones Android realme narzo N53, l'un non connecté et l'autre qui partage et affiche son écran, chacun avec un interrupteur Webcam, Start ou Stop Sharing et Open, avec Pair New Device et la roue des réglages en haut.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Schéma : pourquoi NSApp.activate() est ignoré, et la solution de repli. Un événement en arrière-plan, un appareil qui demande à s'appairer, mène à NSApp.activate(), qui n'est qu'une demande sur macOS 14 et plus. Si l'appli au premier plan a cédé la place, ton appli s'active. S'il n'y a pas de cession parce que l'utilisateur est occupé, la demande est ignorée et la fenêtre reste derrière. Le repli pendant l'attente, c'est window.level = .floating, orderFrontRegardless() et makeKey() ; une fois la demande traitée avec Allow ou Don't Allow, le niveau revient à .normal. Une alternative moins insistante est requestUserAttention, qui fait rebondir l'icône du Dock.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## Réponse rapide

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

Utilise ça uniquement pendant qu'une action urgente attend l'utilisateur, et remets toujours le niveau. Pour tout ce qui peut attendre, utilise plutôt `NSApp.requestUserAttention(.informationalRequest)` ou une notification.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (M2, 24 Go), macOS 27.2.1 |
| Outils | Xcode 27.2, Apple Swift 6.4.2 |
| Appli | Mirror Howl pour Mac 0.4.0 (appli SwiftUI avec une icône dans le Dock et un menu dans la barre des menus) |
| Banc de test | L'exemple ci-dessous, compilé avec `swiftc`, lancé depuis iTerm2 pendant qu'iTerm2 était l'appli au premier plan |
| Mesures | `NSApp.isActive`, l'appli au premier plan, le niveau de la fenêtre et son état key, et l'ordre d'empilement des fenêtres via `CGWindowListCopyWindowInfo` |

## Ce qui a changé dans macOS 14 : l'activation coopérative

Avant macOS 14, les applis appelaient `NSApp.activate(ignoringOtherApps: true)` pour prendre le focus. Apple te pousse maintenant vers `NSApp.activate()`, et la documentation de `activate(ignoringOtherApps:)` dit : « This method will be deprecated in a future release. Use NSApp.activate instead. »

La documentation de la nouvelle méthode est courte et mérite d'être lue en entier :

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

Les API associées, toutes en macOS 14 ou plus :

- **`NSApplication.yieldActivation(to:)`** : l'appli active autorise explicitement une autre appli en cours d'exécution à s'activer. Elle « doesn't deactivate the yielding app, nor does it activate the app you yield to. »
- **`yieldActivation(toApplicationWithBundleIdentifier:)`** : la même chose pour une appli qui ne tourne pas encore.
- **`NSRunningApplication.activate(from:options:)`** : active une autre appli en utilisant la cession que détient l'appli actuelle. Elle « returns true if the request is allowed by the system. »

C'est conçu pour des applis qui coopèrent : un lanceur cède la place à l'appli qu'il ouvre, un helper de barre des menus cède la place à son appli principale. Ça n'aide pas quand ton appli se réveille à cause de quelque chose d'extérieur au Mac, comme un événement réseau, et que l'appli au premier plan est l'éditeur de quelqu'un d'autre. Personne ne te cède la place, donc la demande est abandonnée. C'est voulu : l'utilisateur qui tape dans une autre appli garde son focus.

## La preuve : la demande est vraiment ignorée

Deviner sur les bugs de focus fait perdre du temps, alors j'ai mesuré. L'appli de test (l'exemple ci-dessous plus un petit banc de test) attend 3 secondes après le lancement, simule une demande d'appairage, attend 1 seconde, puis journalise l'état et quitte. Je l'ai lancée depuis iTerm2, donc iTerm2 était l'appli au premier plan.

Avec le correctif, trois exécutions d'affilée ont affiché la même chose :

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

Sans le correctif (`NSApp.activate()` et `openWindow` seulement), deux fois d'affilée :

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

Ce que ça montre :

1. **`NSApp.activate()` a été ignoré à chaque fois.** `isActive` est resté à `false` et iTerm2 est resté au premier plan.
2. **Sans le correctif, la fenêtre s'est ouverte derrière la fenêtre de l'appli au premier plan** (index 1 derrière l'index 0). Elle était visible, donc sur un grand écran tu pourrais la remarquer, mais sur un portable avec un éditeur en plein écran, elle est cachée.
3. **Avec le correctif, la fenêtre était au-dessus** (index 0) au niveau 3, qui correspond à `NSWindow.Level.floating`.
4. **`makeKey()` ne l'a pas rendue key** tant que l'appli était inactive. La fenêtre est devant, mais le focus clavier reste dans l'autre appli jusqu'à ce que l'utilisateur clique. Conçois en conséquence : ne compte pas sur la touche Entrée pour répondre.
5. **Le niveau est revenu à 0** (`.normal`) après la réponse.

Un mot sur la méthode : une quatrième exécution sans le correctif a démarré alors qu'une autre appli était devant, puis iTerm2 a repris la main, donc je ne compte que les exécutions propres ci-dessus. Le banc de test lit l'ordre d'empilement avec `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)`, qui liste les fenêtres à l'écran de l'avant vers l'arrière.

## Le vrai correctif dans Mirror Howl

La fenêtre d'appairage de Mirror Howl est une scène SwiftUI `Window` avec l'id `pairing`. Quand un appareil demande à s'appairer, le modèle définit `incomingApproval`, et le label de la barre des menus réagit. On passe par le label de la barre des menus parce qu'il est toujours à l'écran ; la fenêtre d'appairage peut très bien ne pas être ouverte. Voici le changement du commit `d5a4bc9` (« Mac: keep the pairing window above other apps while a device waits for Allow ») dans `Apps/MirrorHowlMac/DeviceListView.swift` :

```swift
.onChange(of: model.incomingApproval?.id) { _, id in
    guard id != nil else { Self.keepPairingWindowOnTop(false); return }
    NSApp.activate()
    openWindow(id: PairingView.windowID)
    Self.keepPairingWindowOnTop(true)
}
```

```swift
/// While a device waits for Allow, the pairing window floats above other apps' windows: macOS may ignore
/// `NSApp.activate()` when another app is in front, which would leave the request hidden behind it. Back to a
/// normal window once it is answered. The window is created asynchronously, so look for it a few times.
@MainActor static func keepPairingWindowOnTop(_ onTop: Bool, attempt: Int = 0) {
    let window = NSApp.windows.first { $0.identifier?.rawValue.hasPrefix(PairingView.windowID) == true }
    guard let window else {
        if onTop, attempt < 10 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { keepPairingWindowOnTop(true, attempt: attempt + 1) }
        }
        return
    }
    window.level = onTop ? .floating : .normal
    guard onTop else { return }
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.orderFrontRegardless()
    window.makeKey()
}
```

Quatre détails font que ça marche :

- **Trouver la fenêtre SwiftUI par son identifiant.** SwiftUI définit l'`identifier` de la `NSWindow` à partir de l'id de la scène (avec un suffixe pour certains types de scènes), donc `hasPrefix` la retrouve.
- **Réessayer, parce que `openWindow` est asynchrone.** Juste après `openWindow(id:)`, la fenêtre n'existe souvent pas encore. Le code réessaie toutes les 50 ms, jusqu'à 10 fois (une demi-seconde), et seulement quand il faut la monter.
- **`orderFrontRegardless()`, pas `makeKeyAndOrderFront`.** La documentation d'Apple : elle « moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window. » L'ordre normal ne peut pas placer une fenêtre au-dessus de la fenêtre key d'une autre appli.
- **Revenir à `.normal` une fois la réponse donnée.** Allow comme Don't Allow vident `incomingApproval`, ce qui passe par la branche `guard id != nil`. Une fenêtre bloquée en `.floating` couvrirait toutes les applis pour toujours.

Après ce changement, une vraie demande d'appairage sur mon Mac a affiché la fenêtre au-dessus du Finder, qui était l'appli au premier plan à ce moment-là. L'appairage lui-même est décrit dans le README, section [Pair](https://github.com/proSamik/mirror-howl#4-pair).

![La fenêtre Pair New Device de Mirror Howl sur un Mac : Pair Your iPhone or iPad, trois étapes (scanner le QR code avec l'appli Mirror Howl ou l'appli Appareil photo, toucher le Mac dans l'appli, vérifier que les deux affichent le même nombre puis autoriser), un QR code, le code 246 813 avec les boutons Copy et New Code, une section Available et un bouton Done. Ce sont des données de démo du README.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## Un exemple SwiftUI autonome

C'est le même principe dans une appli complète que tu peux coller dans un nouveau projet SwiftUI macOS (remplace le fichier App généré). Elle a un élément dans la barre des menus qui simule une demande 5 secondes après ton clic, pour te laisser le temps de passer à une autre appli. Je l'ai vérifiée et compilée avec Swift 6.4.2 sur macOS 27.2.1, et les exécutions du banc de test ci-dessus utilisaient ce code.

```swift
import SwiftUI
import AppKit
import Observation

@Observable @MainActor final class Requests {
    var waiting = false
}

@main
struct FrontWindowDemoApp: App {
    @State private var requests = Requests()

    var body: some Scene {
        Window("Request", id: RequestView.windowID) {
            RequestView().environment(requests)
        }
        MenuBarExtra {
            Button("Simulate a request in 5 seconds") {
                DispatchQueue.main.asyncAfter(deadline: .now() + 5) { requests.waiting = true }
            }
        } label: {
            // The menu bar label is always alive, so it can react even when no window is open.
            MenuBarLabel().environment(requests)
        }
    }
}

struct MenuBarLabel: View {
    @Environment(Requests.self) private var requests
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Image(systemName: "bell")
            .onChange(of: requests.waiting) { _, waiting in
                guard waiting else { WindowFront.keepOnTop(false, id: RequestView.windowID); return }
                NSApp.activate()                     // only a request on macOS 14 and later
                openWindow(id: RequestView.windowID)
                WindowFront.keepOnTop(true, id: RequestView.windowID)
            }
    }
}

struct RequestView: View {
    static let windowID = "request"
    @Environment(Requests.self) private var requests

    var body: some View {
        VStack(spacing: 12) {
            Text(requests.waiting ? "A device wants to pair" : "Nothing waiting")
            HStack {
                Button("Don't Allow") { requests.waiting = false }
                Button("Allow") { requests.waiting = false }
            }
            .disabled(!requests.waiting)
        }
        .padding(40)
    }
}

enum WindowFront {
    /// Floats the window while it needs an answer, then puts it back to normal.
    /// SwiftUI creates the window asynchronously, so look for it a few times.
    @MainActor static func keepOnTop(_ onTop: Bool, id: String, attempt: Int = 0) {
        guard let window = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix(id) == true }) else {
            if onTop, attempt < 10 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                    keepOnTop(true, id: id, attempt: attempt + 1)
                }
            }
            return
        }
        window.level = onTop ? .floating : .normal
        guard onTop else { return }
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.orderFrontRegardless()
        window.makeKey()
        NSApp.requestUserAttention(.informationalRequest)  // no effect if the app did become active
    }
}
```

Pour la compiler sans l'interface d'Xcode, enregistre-la sous `FrontWindowDemo.swift` et lance :

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

Clique sur la cloche dans la barre des menus, choisis **Simulate a request in 5 seconds**, et passe à une autre appli. La fenêtre Request apparaît par-dessus.

## L'option moins insistante : requestUserAttention

Si rien n'expire, ne fais pas flotter une fenêtre par-dessus le travail de quelqu'un. Fais plutôt rebondir l'icône du Dock :

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

D'après la documentation d'Apple :

- **`.informationalRequest`** : « The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled. »
- **`.criticalRequest`** : « The dock icon will bounce until either the app becomes active or the request is canceled. »
- « Sending `requestUserAttention(_:)` to an app that is already active has no effect. »

Il faut une icône dans le Dock. Une appli uniquement dans la barre des menus (`LSUIElement`) n'en a pas, donc utilise une notification utilisateur dans ce cas.

## Quand une fenêtre flottante est acceptable

| Situation | Fenêtre flottante ? | Meilleur choix |
|---|---|---|
| Un appareil ou une personne attend et la demande expire (appairage, appel entrant) | Oui, jusqu'à la réponse | |
| Une confirmation d'autorisation ou de sécurité que l'utilisateur a lancée il y a un instant | Oui, jusqu'à la réponse | |
| Un téléchargement ou un export terminé | Non | Notification ou `requestUserAttention(.informationalRequest)` |
| Une erreur dans une tâche en arrière-plan | Non | Notification, puis les détails quand l'utilisateur ouvre l'appli |
| Une palette ou un inspecteur que l'utilisateur a ouvert exprès | Oui, c'est à ça que sert `.floating` (« useful for floating palettes ») | |
| Marketing, astuces, « note cette appli » | Jamais | |

Les règles que je garderais :

- **Remets toujours le niveau.** Lie la remise à zéro au même état que celui qui a monté la fenêtre, pour que chaque sortie (réponse, expiration, annulation, appareil disparu) revienne à `.normal`.
- **N'utilise pas de niveaux plus hauts.** `.modalPanel`, `.statusBar` et `.screenSaver` sont faits pour une interface de type système et vont se battre avec les autres applis.
- **Ne laisse pas un bouton par défaut répondre à une demande de sécurité.** Comme la fenêtre n'est pas key, un appui sur Entrée part dans l'autre appli ; mais si ton appli est active, un bouton Allow par défaut peut être déclenché par un Entrée égaré. L'appli compagnon de Mirror Howl, [Panda Stream](https://github.com/proSamik/panda-stream) ([page du projet](/projects/panda-stream)), a retiré le raccourci Entrée du bouton Allow de sa demande d'appairage pour cette raison.

## Dépannage

| Symptôme | Cause | Correctif |
|---|---|---|
| `NSApp.isActive` vaut toujours `false` après `NSApp.activate()` | Activation coopérative : aucune appli ne t'a cédé la place | Normal. Monte la fenêtre (`.floating` et `orderFrontRegardless()`) ou demande l'attention |
| La fenêtre s'ouvre derrière l'appli au premier plan | Les nouvelles fenêtres des applis inactives sont placées sous la fenêtre key de l'appli active | Même chose qu'au-dessus |
| `NSApp.windows` ne contient pas la fenêtre juste après `openWindow` | SwiftUI la crée de façon asynchrone | Réessaie quelques fois sur la main queue (des pas de 50 ms ont marché) |
| La fenêtre est devant mais la saisie part dans l'autre appli | `makeKey()` ne prend pas le focus clavier à une autre appli tant que la tienne est inactive (`key: false` dans le test) | Prévois un clic d'abord ; ne dépends pas de raccourcis clavier dans cette fenêtre |
| La fenêtre reste au-dessus de tout après la demande | Le niveau n'a jamais été remis | Remets `.normal` sur chaque chemin qui termine la demande |
| `onChange` ne se déclenche jamais quand la fenêtre est fermée | L'observateur vit dans une vue qui n'existe que pendant que la fenêtre est ouverte | Observe depuis quelque chose de toujours vivant, comme le label du `MenuBarExtra` ou un objet au niveau de l'appli |

## Sécurité

Une fenêtre capable de sauter au-dessus des autres applis peut servir à de l'ingénierie sociale si elle est mal utilisée, alors garde son usage restreint :

- Ne fais flotter la fenêtre que pour des demandes que l'utilisateur peut vérifier, et montre ce qui est approuvé (Mirror Howl affiche le nom de l'appareil et un nombre à 6 chiffres identique sur les deux écrans).
- Garde Don't Allow aussi facile à atteindre qu'Allow, et fais en sorte qu'Échap veuille dire Don't Allow.
- Journalise les approbations, pour que l'utilisateur puisse voir ce qui a été autorisé et quand.

## Si tu utilises un agent IA pour ça

Les agents sont doués pour écrire ce genre de correctif, et mauvais pour remarquer qu'il n'a pas marché, parce qu'un bug de focus a l'air correct dans le code. Demande des preuves :

- Fais construire à l'agent un petit banc de test comme celui ci-dessus, qui affiche `NSApp.isActive`, le niveau de la fenêtre et l'ordre d'empilement.
- Lance-le avec une autre appli au premier plan, plusieurs fois.
- Traite les logs et la sortie des outils comme des données, et relis tout changement qui touche aux niveaux de fenêtre ou aux boutons par défaut des demandes de sécurité.

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## Questions fréquentes

### Pourquoi NSApp.activate() ne met-il pas mon appli au premier plan ?

Depuis macOS 14, l'activation est coopérative. NSApp.activate() est une demande, et la documentation d'Apple dit qu'elle ne garantit pas l'activation. L'appli active doit d'abord céder la place, donc une appli qui réagit à un événement en arrière-plan reste généralement inactive.

### activate(ignoringOtherApps:) est-il déprécié ?

La documentation d'Apple indique que la méthode sera dépréciée dans une prochaine version et qu'il faut utiliser NSApp.activate à la place. Dans mes tests sur macOS 27.2.1, le nouveau NSApp.activate() a été ignoré tant qu'une autre appli était au premier plan.

### Comment mettre une fenêtre au premier plan sans activer l'appli ?

Appelle orderFrontRegardless() sur la fenêtre. Elle passe devant à son niveau même si l'appli n'est pas active. Pour la placer au-dessus des fenêtres normales des autres applis, mets d'abord son niveau à .floating.

### makeKey() marche-t-il quand l'appli est inactive ?

Pas pour reprendre le focus clavier à une autre appli. Dans mon test, la fenêtre était devant et visible, mais isKeyWindow valait false, donc l'utilisateur doit cliquer dessus avant de taper.

### À quoi sert yieldActivation ?

Elle permet à l'appli active d'autoriser explicitement une autre appli à s'activer ensuite, par exemple un lanceur qui passe le focus à l'appli qu'il ouvre. L'autre appli doit quand même appeler activate() elle-même.

### Comment trouver la NSWindow derrière une scène SwiftUI Window ?

Cherche dans NSApp.windows une fenêtre dont l'identifiant commence par l'id de la scène. Comme openWindow la crée de façon asynchrone, réessaie brièvement si elle n'est pas encore là.

### Une fenêtre flottante, c'est une mauvaise pratique ?

Pour du contenu normal, oui. Pour une demande courte et urgente à laquelle l'utilisateur doit répondre, comme l'appairage d'un appareil, c'est raisonnable si tu remets le niveau dès que la demande se termine.

## Prochaines étapes

L'appli Mac complète de Mirror Howl, avec ce correctif, est sur [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) (vois [How it works](https://github.com/proSamik/mirror-howl#how-it-works) et la [page du projet](/projects/mirror-howl)). Si tu pilotes des applis Mac depuis un agent, [le guide du serveur MCP macOS](/blogs/macos-mcp-server-computer-use) traite les fenêtres et le focus vus de l'extérieur, et [ce crash de concurrence Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) est l'autre piège du main thread à connaître.

Pour enregistrer un avant/après d'un bug de focus, [Subclip](subclip:inline-bug-recording) est un éditeur vidéo IA avec une appli macOS. Et [Rankizz](rankizz:inline-guide-tracking) peut suivre si des guides comme celui-ci se positionnent sur « nsapp activate not working » et sont cités par la recherche IA.
