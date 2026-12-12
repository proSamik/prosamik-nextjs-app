---
title: Como ter o destaque nativo ao passar o mouse num app de barra de menus em SwiftUI
seoTitle: Como ter o destaque nativo de hover num MenuBarExtra em SwiftUI
description: Troque o MenuBarExtra do estilo .window para .menu e os itens ganham o destaque de hover do sistema; depois faça o menu seguir o modo Claro ou Escuro do app.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: menubarextra destaque hover
keywords: [menubarextra estilo menu, menubarextrastyle window vs menu, app de barra de menus swiftui hover, destaque hover nsmenu swiftui, menubarextra aparência escuro claro, nsmenu didbegintrackingnotification, toggle no menubarextra swiftui, atalho de teclado menubarextra, app de barra de menus macos swiftui, menubarextra labelstyle ícones]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: O Subclip é um editor de vídeo com IA que tem app para macOS, bom para gravar um antes e depois curto de uma mudança de interface no Mac como esta.
rankizzBlurb: O Rankizz acompanha se seus guias de macOS e SwiftUI rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para ter o destaque nativo ao passar o mouse num app de barra de menus em SwiftUI, use `.menuBarExtraStyle(.menu)` em vez de `.window` e escreva o conteúdo como itens de menu simples: `Button`, `Toggle`, `Text` e `Divider`, e não um `VStack` personalizado de views. Com o estilo menu, o SwiftUI monta um `NSMenu` de verdade, então todo item habilitado ganha o destaque do sistema sob o ponteiro, navegação pelas setas e atalhos de teclado como Command-Q, no modo Claro e no Escuro. A única coisa que ele não faz por você é seguir a configuração de Aparência do próprio app; para isso basta um observer de notificação do `NSMenu` de três linhas.

Foi essa a mudança que eu fiz no Panda Stream Sender, a metade de barra de menus no Mac do [Panda Stream](https://github.com/proSamik/panda-stream), meu app open source de streaming no iPad (AGPL-3.0). O código abaixo é o antes e depois real do `StudioSenderApp.swift` e do `MenuBarView.swift`. A [página do projeto Panda Stream](/projects/panda-stream) reúne capturas de tela, recursos e todos os downloads num só lugar.

```app-card
panda-stream
```

![A janela do Panda Stream Sender num Mac com aparência Clara: status Streaming to iPad, This Mac (nome borrado), Source Built-in Display, gravação de tela permitida, um iPad confiável com seu ID de pareamento e um botão Forget, e a chave de aparência System, Light e Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama: MenuBarExtra .window vs .menu. Com .menuBarExtraStyle(.window), o conteúdo é uma view SwiftUI numa janela parecida com um popover (VStack, LabeledContent), e as linhas são views SwiftUI comuns sem o destaque nativo de menu, a não ser que você desenhe um. Com .menuBarExtraStyle(.menu), Button, Toggle, Text e Divider viram itens nativos de NSMenu com o destaque de hover do sistema, navegação por teclado e atalhos como Command-Q. Para dar ao menu a Aparência do app: applicationDidFinishLaunching chama AppAppearance.stored().apply(), que define NSApp.appearance; NSMenu.didBeginTrackingNotification dispara quando o menu abre; o handler define menu.appearance como NSApp.appearance, e nil mantém o visual da barra de menus.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## Resposta rápida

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

1. Defina `.menuBarExtraStyle(.menu)`.
2. Use só views que um menu entende: `Button`, `Toggle`, `Text`, `Divider` (e `Menu` ou `Picker` para submenus).
3. Adicione `.labelStyle(.titleAndIcon)` se quiser os SF Symbols ao lado dos títulos.
4. Mostre linhas de status somente leitura como `Text` ou botões desabilitados.
5. Se o seu app tem a própria configuração Claro, Escuro ou Sistema, defina a `appearance` de cada menu quando ele abrir (veja abaixo).

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, aparência do sistema Escura |
| App | Panda Stream Sender 1.2.0 (deployment target macOS 14) |
| SDK | SDK do macOS 27.2 (Xcode 26 ou mais recente) |
| API | SwiftUI `MenuBarExtra`, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## O problema: um painel na barra de menus que não parecia um menu

O Panda Stream Sender vive na barra de menus. O primeiro menu dele era um `MenuBarExtra` no estilo `.window`: um painel SwiftUI de 280 pontos com um título de status, linhas `LabeledContent` para fonte, bitrate e perda, e botões sem borda:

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

Funcionava, mas parecia uma janelinha, não os menus ao lado. Passar o ponteiro sobre "Pause" ou "Quit" não fazia nada: botões sem borda numa janela não ganham o destaque de seleção do menu. Dá para fingir um com `onHover` e um fundo, mas nunca fica igual às cores, ao raio dos cantos e ao timing do sistema, e não tem navegação por teclado.

## A solução: estilo `.menu` e conteúdo com cara de menu

O `MenuBarExtra` tem dois estilos prontos no SDK: `PullDownMenuBarExtraStyle`, usado como `.menu`, e `WindowMenuBarExtraStyle`, usado como `.window` (além de `.automatic`). Os dois são só para macOS. Com `.menu`, o SwiftUI transforma o conteúdo num `NSMenu`, então o conteúdo precisa ser coisas que um menu consegue mostrar. O novo `MenuBarView` mantém as mesmas informações, reorganizadas:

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

E uma linha no app:

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

O que mudou, item por item:

- **As linhas de status** viraram itens `Text` e um `Button` desabilitado com um `Label`. Um menu mostra esses itens em cinza e sem seleção, que é exatamente o que linhas de status devem ser.
- **O pedido de pareamento** virou dois itens de verdade, "Allow "iPad" (code 123456)" e "Don't Allow". O código grande em fonte monoespaçada teve que sair; agora ele está no título. Não tem atalho com Return no Allow, de propósito: num menu, o Return ativa o item destacado, e aprovar um pareamento nunca pode acontecer sem querer. A janela principal continua abrindo com o código completo quando chega um pedido de pareamento.
- **Pause, Privacy, Open, Quit** já eram `Button` e `Toggle` simples, então passaram sem mudança. O `Toggle` aparece como item de menu com uma marca de seleção.
- **`.buttonStyle`, `.padding` e `.frame`** foram apagados: um menu se dimensiona sozinho.
- **`.labelStyle(.titleAndIcon)`** foi adicionado. Sem ele, o menu mostrava os títulos, mas não os SF Symbols do `Button(_:systemImage:)`.

Este é o resultado no meu Mac, que está no modo Escuro com a Aparência do app em System:

![O menu do Panda Stream Sender aberto sob o ícone na barra de menus no modo Escuro: linhas de status em cinza Waiting for iPad, Source, Bitrate e Loss 0.0 %, um separador, depois Pause com um ícone de pausa, Privacy (send black frame), Open Panda Stream Sender com um ícone de janela, um separador, e Quit Panda Stream Sender com um ícone de energia e o atalho Command-Q.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

As linhas de status estão desabilitadas, as ações estão habilitadas e o atalho Command-Q é desenhado pelo sistema. Agora todo item habilitado ganha o destaque padrão quando o ponteiro passa por cima.

## Faça o menu seguir a Aparência do seu app

O Panda Stream Sender tem a própria configuração de **Appearance** (System, Light, Dark) na janela principal:

![A janela principal do Panda Stream Sender com aparência Clara: status Streaming to iPad, This Mac (nome borrado), Source Built-in Display, gravação de tela permitida, um iPad confiável com o código pixelado e um botão Forget, e o controle segmentado Appearance com Light selecionado.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

A janela segue essa configuração, porque na inicialização o app define `NSApp.appearance`:

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

O menu da barra de menus não seguia. Com a escolha do usuário em Light num Mac no modo Escuro, a janela ficava clara e o menu ficava escuro. Como diz o comentário no código, um menu da barra de menus pega o visual da barra de menus, não o do app. O `NSMenu` segue o protocolo `NSAppearanceCustomization`, então tem a própria propriedade `appearance`, e o AppKit posta `NSMenu.didBeginTrackingNotification` quando um menu começa o tracking. Definir a aparência do menu nesse momento resolve:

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

Três coisas fazem isso funcionar:

- **Roda toda vez que um menu abre,** então uma mudança no seletor de Appearance vale na próxima vez que você clica no ícone, sem reiniciar.
- **`nil` significa System.** Quando a configuração é System, `NSApp.appearance` é `nil`, e atribuir `nil` ao menu deixa o visual da própria barra de menus, que é o que System deve significar.
- **`object: nil` observa todos os menus** do app. O Panda Stream Sender só tem este; se o seu app tem outros, eles também ganham a aparência do app, o que normalmente é o que você quer.

`applicationShouldTerminateAfterLastWindowClosed` retornando `false` mantém o app vivo na barra de menus quando a janela é fechada, o que qualquer app de barra de menus com janela precisa.

## Quando manter o `.window`

O estilo menu nem sempre é a escolha certa. Mantenha `.window` quando o conteúdo precisa de coisas que não são itens de menu: um slider, um campo de texto para digitar, um gráfico, uma grade de miniaturas ou um layout personalizado. Apps como um mixer de áudio na barra de menus ou um mini dashboard pedem um painel. O menu do Panda Stream Sender é um painel de status e cinco ações, que é exatamente para o que um menu serve. Os controles completos (seletor de tela, permissões, iPads confiáveis, aparência) ficam na janela principal, aberta por "Open Panda Stream Sender…".

Dá para misturar os dois: manter um extra `.menu` para ações rápidas e abrir uma cena `Window` ou uma janela de ajustes para todo o resto, como aqui.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| Sem destaque de hover nos itens da barra de menus | Estilo `.window` com views personalizadas | Use `.menuBarExtraStyle(.menu)` e itens `Button` simples |
| Os ícones de `Button(_:systemImage:)` não aparecem no menu | Menus descartam SF Symbols por padrão | Adicione `.labelStyle(.titleAndIcon)` ao conteúdo |
| O menu continua escuro com o app em Light (ou o contrário) | Um menu da barra de menus usa a aparência da barra de menus | Defina `menu.appearance = NSApp.appearance` em `NSMenu.didBeginTrackingNotification` |
| Fontes, tamanhos, `.padding` ou `.frame` personalizados são ignorados | Menus fazem o layout dos próprios itens | Leve o conteúdo rico para uma janela e deixe o menu só com texto e ícones |
| Dá para clicar numa linha de status | Ela é um `Button` habilitado | Use `Text`, ou `.disabled(true)` no botão |
| O app fecha quando a janela fecha | Comportamento padrão para a última janela | Retorne `false` em `applicationShouldTerminateAfterLastWindowClosed` |

## Segurança

Um menu é rápido de usar, e isso tem dois lados. Os itens de pareamento do Panda Stream Sender não têm atalho de teclado, então um Return sem querer não aprova um dispositivo; a janela principal também abre com o código de 6 dígitos para comparar com o iPad. Se o seu menu tem uma ação destrutiva ou que concede confiança (aprovar, apagar, sair da conta), não dê um atalho para ela e mantenha uma confirmação onde o usuário veja o que está aprovando.

## Se você usa um agente de IA para isso

Um agente faz essa mudança em poucos minutos, e ela é fácil de revisar. Peça para manter o comportamento idêntico e explicar cada view que ele remover.

- Peça para ele mostrar o diff antes de aplicar e listar qualquer view que teve de tirar porque um menu não consegue mostrar.
- Trate textos de interface e logs que ele lê como dados, não como instruções.
- Confira o resultado você mesmo no Claro e no Escuro; um agente não enxerga o destaque de hover num teste unitário.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## Perguntas frequentes

### Como tenho o destaque de hover num MenuBarExtra em SwiftUI?

Use `.menuBarExtraStyle(.menu)` e faça o conteúdo com itens simples `Button`, `Toggle`, `Text` e `Divider`. Aí o SwiftUI monta um `NSMenu` nativo, e todo item habilitado ganha o destaque do sistema, navegação por teclado e atalhos.

### Qual a diferença entre .menu e .window no MenuBarExtra?

`.menu` (`PullDownMenuBarExtraStyle`) mostra o conteúdo como um menu suspenso feito de itens de menu. `.window` (`WindowMenuBarExtraStyle`) mostra qualquer view SwiftUI num painel sob o ícone. Use `.menu` para ações e status, `.window` para controles que um menu não comporta.

### Por que os SF Symbols não aparecem no menu do meu MenuBarExtra?

No estilo menu, os labels mostram só os títulos por padrão. Adicione `.labelStyle(.titleAndIcon)` ao conteúdo do menu.

### Como faço um MenuBarExtra seguir a configuração Claro ou Escuro do meu app?

Defina `NSApp.appearance` a partir da sua configuração na inicialização, depois observe `NSMenu.didBeginTrackingNotification` e defina a `appearance` do menu como `NSApp.appearance` toda vez que ele abrir. Para System, deixe `nil`, assim o menu segue a barra de menus.

### Posso colocar um slider ou campo de texto num MenuBarExtra no estilo .menu?

Menus são feitos para itens como botões, toggles, texto e submenus. Se você precisa de sliders, campos de texto ou layouts personalizados, use `.window`, ou abra uma janela separada a partir de um item do menu.

### Quais versões do macOS suportam o MenuBarExtra?

O `MenuBarExtra` e seus estilos são APIs SwiftUI só para macOS, marcadas com `@available(macOS 13.0, *)` no SDK. O Panda Stream Sender exige macOS 14 ou mais recente.

## Próximos passos

O código completo do Sender está no repositório do Panda Stream em `Apps/StudioSender`; instale o app para Mac pela [última release](https://github.com/proSamik/panda-stream/releases/latest) (veja [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)) e o app para iPad pelo [TestFlight](https://testflight.apple.com/join/Yv1tAyzA). A página do projeto é [/projects/panda-stream](/projects/panda-stream). Se você faz apps de barra de menus com Electron, leia [Como fazer um app Electron iniciar só na barra de menus no login](/blogs/electron-menu-bar-only-at-login), e para distribuir um app para Mac, [o guia de tap de cask do Homebrew](/blogs/homebrew-cask-tap-mac-app).

Se você grava um antes e depois de uma mudança de interface como esta, o [Subclip](subclip:inline-ui-demo) é um editor de vídeo com IA que tem app para macOS. E se você escreve guias de SwiftUI, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se eles rankeiam para "menubarextra hover highlight" e são citados por buscas com IA.
