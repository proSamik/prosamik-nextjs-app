---
title: Como trazer uma janela do macOS para a frente quando o NSApp.activate é ignorado
seoTitle: Como trazer uma janela para a frente se o NSApp.activate falha
description: Desde o macOS 14, o NSApp.activate() é só um pedido. Veja como mostrar uma janela urgente acima de outros apps com nível flutuante, testado no macOS 27.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: nsapp activate não funciona
keywords: [nsapp activate não funciona, nsapplication activate ignorado, ativação cooperativa macos 14, activate ignoringotherapps deprecated, yieldactivation, trazer janela para a frente swiftui macos, orderfrontregardless, nswindow level floating, requestuserattention, swiftui openwindow atrás de outros apps]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: O Subclip é um editor de vídeo com IA que tem app para macOS, prático para gravar um antes e depois de um bug de ordem de janelas como este.
rankizzBlurb: O Rankizz acompanha se seus guias de Swift e macOS para desenvolvedores rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

O `NSApp.activate()` nem sempre traz o seu app para a frente porque, desde o macOS 14, a ativação é cooperativa: a sua chamada é um pedido, e o macOS só atende quando o app ativo cedeu a vez ou quando o usuário claramente está trocando para você. A documentação da Apple diz isso com todas as letras: "calling this method doesn't guarantee app activation." Quando o seu app precisa de uma resposta agora, por exemplo um pedido de pareamento que expira, levante a própria janela: defina `window.level = .floating`, chame `orderFrontRegardless()` e volte o nível para `.normal` assim que o usuário responder.

Eu esbarrei nisso no [Mirror Howl](https://github.com/proSamik/mirror-howl), meu app open source para Mac que espelha e controla iPhones, iPads e dispositivos Android. Quando um dispositivo pede para parear, o Mac mostra uma janela de Allow. Se você estava trabalhando em outro app, essa janela podia abrir atrás dele, e o pedido do dispositivo expirava sem ninguém ver. Este post mostra as medições que provam que o pedido é ignorado, a correção do commit `d5a4bc9`, um exemplo SwiftUI independente que você pode colar num projeto novo, e quando uma janela flutuante é (e não é) aceitável. A [página do projeto Mirror Howl](/projects/mirror-howl) reúne capturas de tela, recursos e todos os downloads num só lugar.

```app-card
mirror-howl
```

![A lista de dispositivos do Mirror Howl num Mac: um iPhone pareado compartilhando a tela, um iPad conectado e dois celulares Android realme narzo N53, um não conectado e outro compartilhando e mostrando a tela, cada um com uma chave Webcam, Start ou Stop Sharing e Open, com Pair New Device e a engrenagem de ajustes no topo.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Diagrama: por que o NSApp.activate() é ignorado, e a alternativa. Um evento em segundo plano, um dispositivo pedindo para parear, leva ao NSApp.activate(), que é um pedido no macOS 14 e mais novos. Se o app da frente cedeu a vez, o seu app é ativado. Se não houve cessão porque o usuário está ocupado, o pedido é ignorado e a janela fica atrás. A alternativa enquanto espera é window.level = .floating, orderFrontRegardless() e makeKey(); quando o pedido é respondido com Allow ou Don't Allow, o nível volta para .normal. Uma alternativa menos insistente é requestUserAttention, que faz o ícone do Dock pular.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## Resposta rápida

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

Use isso só enquanto algo urgente espera pelo usuário, e sempre volte o nível. Para qualquer coisa que pode esperar, use `NSApp.requestUserAttention(.informationalRequest)` ou uma notificação.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Toolchain | Xcode 27.2, Apple Swift 6.4.2 |
| App | Mirror Howl para Mac 0.4.0 (app SwiftUI com ícone no Dock e um extra na barra de menus) |
| Harness de teste | O exemplo abaixo, compilado com `swiftc`, rodado a partir do iTerm2 com o iTerm2 como app da frente |
| Medido | `NSApp.isActive`, o app da frente, o nível da janela e o estado de janela principal (key), e a ordem de empilhamento das janelas pelo `CGWindowListCopyWindowInfo` |

## O que mudou no macOS 14: ativação cooperativa

Antes do macOS 14, os apps chamavam `NSApp.activate(ignoringOtherApps: true)` para tomar o foco. Agora a Apple orienta a usar `NSApp.activate()`, e a documentação de `activate(ignoringOtherApps:)` diz: "This method will be deprecated in a future release. Use NSApp.activate instead."

A documentação do método novo é curta e vale ler inteira:

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

As APIs correspondentes, todas do macOS 14 ou mais novo:

- **`NSApplication.yieldActivation(to:)`**: o app ativo permite explicitamente que outro app em execução seja ativado. Ele "doesn't deactivate the yielding app, nor does it activate the app you yield to."
- **`yieldActivation(toApplicationWithBundleIdentifier:)`**: o mesmo para um app que ainda não está rodando.
- **`NSRunningApplication.activate(from:options:)`**: ativa outro app usando a cessão que o app atual tem. Ele "returns true if the request is allowed by the system."

Isso foi feito para apps que cooperam: um launcher cede a vez para o app que ele abre, um helper da barra de menus cede para o app principal. Não ajuda quando o seu app acorda por causa de algo de fora do Mac, como um evento de rede, e o app da frente é o editor de outra pessoa. Ninguém cede a vez para você, então o pedido é descartado. É de propósito: o usuário que está digitando em outro app mantém o foco.

## Provando: o pedido é mesmo ignorado

Chutar sobre bugs de foco é perda de tempo, então eu medi. O app de teste (o exemplo abaixo mais um harness pequeno) espera 3 segundos depois de abrir, simula um pedido de pareamento, espera 1 segundo, registra o estado e fecha. Rodei a partir do iTerm2, então o iTerm2 era o app da frente.

Com a correção, três rodadas seguidas imprimiram a mesma coisa:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

Sem a correção (só `NSApp.activate()` e `openWindow`), duas vezes seguidas:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

O que isso mostra:

1. **O `NSApp.activate()` foi ignorado todas as vezes.** O `isActive` ficou `false` e o iTerm2 continuou na frente.
2. **Sem a correção, a janela abriu atrás da janela do app da frente** (índice 1 atrás do índice 0). Ela estava visível, então quem tem uma tela grande talvez notasse, mas num notebook com um editor em tela cheia ela fica escondida.
3. **Com a correção, a janela ficou por cima** (índice 0) no nível 3, que é `NSWindow.Level.floating`.
4. **O `makeKey()` não tornou a janela key** enquanto o app estava inativo. A janela está na frente, mas o foco do teclado continua no outro app até o usuário clicar. Projete pensando nisso: não dependa da tecla Return para responder.
5. **O nível voltou para 0** (`.normal`) depois da resposta.

Uma nota sobre o método: uma quarta rodada sem a correção começou com outro app na frente e depois o iTerm2 assumiu, então só conto as rodadas limpas acima. O harness lê a ordem de empilhamento com `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)`, que lista as janelas na tela da frente para trás.

## A correção real no Mirror Howl

A janela de pareamento do Mirror Howl é uma cena `Window` do SwiftUI com o id `pairing`. Quando um dispositivo pede para parear, o model define `incomingApproval`, e o label da barra de menus reage. O label da barra de menus é usado porque está sempre na tela; a janela de pareamento pode nem estar aberta. Esta é a mudança do commit `d5a4bc9` ("Mac: keep the pairing window above other apps while a device waits for Allow") em `Apps/MirrorHowlMac/DeviceListView.swift`:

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

Quatro detalhes fazem isso funcionar:

- **Encontre a janela do SwiftUI pelo identifier.** O SwiftUI define o `identifier` da `NSWindow` a partir do id da cena (com um sufixo em alguns tipos de cena), então o `hasPrefix` encontra.
- **Tente de novo, porque o `openWindow` é assíncrono.** Logo depois de `openWindow(id:)`, muitas vezes a janela ainda não existe. O código tenta a cada 50 ms, até 10 vezes (meio segundo), e só quando está levantando a janela.
- **`orderFrontRegardless()`, não `makeKeyAndOrderFront`.** Na documentação da Apple: ele "moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window." A ordenação normal não consegue colocar uma janela acima da janela key de outro app.
- **Volte para `.normal` quando houver resposta.** Tanto Allow quanto Don't Allow limpam `incomingApproval`, o que roda o ramo `guard id != nil`. Uma janela presa em `.floating` cobriria todos os apps para sempre.

Depois dessa mudança, um pedido de pareamento real no meu Mac mostrou a janela acima do Finder, que era o app da frente naquele momento. O pareamento em si está descrito no README em [Pair](https://github.com/proSamik/mirror-howl#4-pair).

![A janela Pair New Device do Mirror Howl num Mac: Pair Your iPhone or iPad, três passos (escanear o QR code com o app Mirror Howl ou o app Câmera, tocar no Mac no app, conferir se os dois mostram o mesmo número e então permitir), um QR code, o código 246 813 com os botões Copy e New Code, uma seção Available e um botão Done. São dados de demonstração do README.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## Um exemplo SwiftUI independente

Este é o mesmo padrão num app completo que você pode colar num projeto SwiftUI novo para macOS (substitua o arquivo App gerado). Ele tem um item na barra de menus que simula um pedido 5 segundos depois do clique, para dar tempo de trocar para outro app. Eu conferi os tipos e compilei com Swift 6.4.2 no macOS 27.2.1, e as rodadas do harness acima usaram este código.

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

Para compilar sem a interface do Xcode, salve como `FrontWindowDemo.swift` e rode:

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

Clique no sino na barra de menus, escolha **Simulate a request in 5 seconds** e troque para outro app. A janela Request aparece por cima dele.

## A opção menos insistente: requestUserAttention

Se nada expira, não faça uma janela flutuar por cima do trabalho de alguém. Em vez disso, faça o ícone do Dock pular:

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

Da documentação da Apple:

- **`.informationalRequest`**: "The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled."
- **`.criticalRequest`**: "The dock icon will bounce until either the app becomes active or the request is canceled."
- "Sending `requestUserAttention(_:)` to an app that is already active has no effect."

Isso precisa de um ícone no Dock. Um app só de barra de menus (`LSUIElement`) não tem, então use uma notificação nesse caso.

## Quando uma janela flutuante é aceitável

| Situação | Janela flutuante? | Escolha melhor |
|---|---|---|
| Um dispositivo ou uma pessoa está esperando e o pedido expira (pareamento, uma chamada recebida) | Sim, até ser respondido | |
| Uma confirmação de permissão ou segurança que o usuário iniciou há pouco | Sim, até ser respondida | |
| Um download ou exportação terminou | Não | Notificação ou `requestUserAttention(.informationalRequest)` |
| Um erro numa tarefa em segundo plano | Não | Notificação, depois mostrar os detalhes quando o usuário abrir o app |
| Uma paleta ou inspetor que o usuário abriu de propósito | Sim, é para isso que existe o `.floating` ("useful for floating palettes") | |
| Marketing, dicas, "avalie este app" | Nunca | |

Regras que eu manteria:

- **Sempre volte o nível.** Amarre o retorno ao mesmo estado que levantou a janela, assim todo caminho de saída (resposta, tempo esgotado, cancelamento, dispositivo sumiu) volta para `.normal`.
- **Não use níveis mais altos.** `.modalPanel`, `.statusBar` e `.screenSaver` são para interfaces com cara de sistema e vão brigar com outros apps.
- **Não deixe um botão padrão responder a um pedido de segurança.** Como a janela não é key, um Return vai para o outro app; mas, se o seu app estiver ativo, um botão Allow com ação padrão pode ser acionado por um Return sem querer. O app irmão do Mirror Howl, o [Panda Stream](https://github.com/proSamik/panda-stream) ([página do projeto](/projects/panda-stream)), tirou o atalho de Return do Allow no pedido de pareamento por esse motivo.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `NSApp.isActive` continua `false` depois de `NSApp.activate()` | Ativação cooperativa: nenhum app cedeu a vez para você | Esperado. Levante a janela (`.floating` e `orderFrontRegardless()`) ou peça atenção |
| A janela abre atrás do app da frente | Novas janelas de apps inativos ficam abaixo da janela key do app ativo | O mesmo de cima |
| `NSApp.windows` não contém a janela logo depois do `openWindow` | O SwiftUI cria a janela de forma assíncrona | Tente de novo algumas vezes na main queue (passos de 50 ms funcionaram) |
| A janela está na frente, mas o que você digita vai para o outro app | `makeKey()` não tira o foco do teclado de outro app enquanto o seu está inativo (`key: false` no teste) | Conte com um clique antes; não dependa de atalhos de teclado nessa janela |
| A janela fica acima de tudo depois do pedido | O nível nunca foi resetado | Volte para `.normal` em todo caminho que encerra o pedido |
| O `onChange` nunca dispara com a janela fechada | O observer vive numa view que só existe enquanto a janela está aberta | Observe a partir de algo sempre vivo, como o label do `MenuBarExtra` ou um objeto no nível do app |

## Segurança

Uma janela que consegue pular acima de outros apps vira ferramenta de engenharia social se for mal usada, então mantenha o uso restrito:

- Só faça flutuar pedidos que o usuário consegue verificar, e mostre o que está sendo aprovado (o Mirror Howl mostra o nome do dispositivo e um número de 6 dígitos igual nas duas telas).
- Deixe o Don't Allow tão fácil de alcançar quanto o Allow, e faça o Escape significar Don't Allow.
- Registre as aprovações, para o usuário ver o que foi permitido e quando.

## Se você usa um agente de IA para isso

Agentes são bons em escrever esse tipo de correção e ruins em perceber que ela não funcionou, porque um bug de foco parece certo no código. Peça evidências:

- Faça o agente montar um harness pequeno como o de cima e imprimir `NSApp.isActive`, o nível da janela e a ordem de empilhamento.
- Rode com outro app na frente, mais de uma vez.
- Trate logs e saídas de ferramentas como dados, e revise qualquer mudança que mexa em níveis de janela ou em botões padrão de pedidos de segurança.

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## Perguntas frequentes

### Por que o NSApp.activate() não traz meu app para a frente?

Desde o macOS 14, a ativação é cooperativa. O NSApp.activate() é um pedido, e a documentação da Apple diz que ele não garante a ativação. O app ativo precisa ceder a vez antes, então um app reagindo a um evento em segundo plano normalmente continua inativo.

### O activate(ignoringOtherApps:) está deprecated?

A documentação da Apple diz que o método será deprecated numa versão futura e que é para usar NSApp.activate no lugar. Nos meus testes no macOS 27.2.1, o NSApp.activate() novo foi ignorado enquanto outro app estava na frente.

### Como trago uma janela para a frente sem ativar o app?

Chame orderFrontRegardless() na janela. Ele leva a janela para a frente do nível dela mesmo que o app não esteja ativo. Para colocá-la acima das janelas normais de outros apps, defina o nível como .floating antes.

### O makeKey() funciona com o app inativo?

Não para tirar o foco do teclado de outro app. No meu teste a janela estava na frente e visível, mas isKeyWindow era false, então o usuário precisa clicar nela antes de digitar.

### Para que serve o yieldActivation?

Ele deixa o app ativo permitir explicitamente que outro app seja ativado em seguida, por exemplo um launcher passando o foco para o app que ele abre. O outro app ainda precisa chamar activate() por conta própria.

### Como encontro a NSWindow por trás de uma cena Window do SwiftUI?

Procure em NSApp.windows uma janela cujo identifier comece com o id da cena. Como o openWindow cria a janela de forma assíncrona, tente de novo por um instante se ela ainda não estiver lá.

### Janela flutuante é má prática?

Para conteúdo normal, sim. Para um pedido curto e urgente que o usuário precisa responder, como parear um dispositivo, é razoável se você voltar o nível assim que o pedido terminar.

## Próximos passos

O app Mirror Howl completo para Mac, incluindo esta correção, está em [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) (veja [How it works](https://github.com/proSamik/mirror-howl#how-it-works) e a [página do projeto](/projects/mirror-howl)). Se você controla apps do Mac a partir de um agente, [o guia do servidor MCP para macOS](/blogs/macos-mcp-server-computer-use) cobre o lado de janelas e foco por fora, e [este crash de concorrência do Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) é a outra armadilha da main thread que vale conhecer.

Para gravar um antes e depois de um bug de foco, o [Subclip](subclip:inline-bug-recording) é um editor de vídeo com IA que tem app para macOS. E o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se guias como este rankeiam para "nsapp activate not working" e são citados por buscas com IA.
