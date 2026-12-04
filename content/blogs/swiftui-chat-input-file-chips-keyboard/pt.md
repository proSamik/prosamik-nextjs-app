---
title: Como criar um campo de chat com IA no SwiftUI: Return para quebrar linha, chips de arquivo dentro do texto e sempre acima do teclado
seoTitle: Como criar um campo de chat com IA no SwiftUI
description: Crie uma barra de prompt de IA no SwiftUI: Return quebra a linha, arquivos viram chips dentro do texto, o campo cresce até 4 linhas e o teclado nunca o cobre.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: campo de chat swiftui
keywords: [swiftui textfield return nova linha, swiftui chat input teclado, uitextview uiviewrepresentable swiftui, nstextattachment chip, swiftui campo de texto que cresce, botão ok teclado ios 26, swiftui evitar o teclado, barra de prompt ia swiftui, anexos dentro do texto ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: O Subclip é o editor de vídeo com IA por trás desta barra de prompt, então um clipe que você anexa como chip no iPhone recebe o mesmo nome que o chat do desktop passa para a IA.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados pela busca com IA, com app web, API REST e MCP.
---

Um campo de chat com IA no iPhone precisa fazer mais do que um campo de texto: o Return tem que quebrar a linha, os arquivos anexados têm que ficar dentro da frase como chips, a caixa precisa crescer com o prompt e depois rolar, e o teclado nunca pode cobri-la. O `TextField` do SwiftUI resolve só uma parte. Neste guia eu envolvo um `UITextView` e mostro as mudanças de layout que mantêm a barra logo acima do teclado, do jeito que fiz no app iOS AI Video Editor.

É para quem desenvolve em SwiftUI e quer adicionar uma caixa de prompt a um recurso de IA: um editor, um app de chat ou uma tela de agente. O código é parcial e usa nomes genéricos; as decisões e os bugs são os reais.

## Por que eu criei isso

O app tem duas caixas de prompt, uma na Home e outra no editor, e as duas falam com a mesma IA. Os pedidos do usuário chegaram um de cada vez, e cada um mudou o design:

- **"Enter is sending instead of new line."** (O Enter está enviando em vez de quebrar a linha.) As pessoas escrevem prompts de várias linhas. Só o botão de enviar deve enviar.
- **"Make sure the keyboard doesn't overlap with chat input."** (Garanta que o teclado não cubra o campo do chat.) A barra precisa continuar visível enquanto você digita, na Home e no editor.
- **"Like we do in the chatbox in the AI editor, proper attachment in the middle of the text."** (Como no chat do editor com IA, com o anexo direito no meio do texto.) O chat do editor no desktop coloca os chips de arquivo dentro do texto, então o celular também deveria.

## Resposta rápida

1. Envolva um `UITextView` em `UIViewRepresentable`. O Return insere uma nova linha por padrão; envie só pelo botão de enviar.
2. Represente cada arquivo anexado com uma subclasse de `NSTextAttachment` que carrega o arquivo. Ela é desenhada como um chip e é apagada como um único caractere.
3. Ao enviar, percorra o texto com atributos e escreva cada chip como `@Video 1.mov`, o mesmo formato `@nome` que o chat do desktop envia, e importe os arquivos com esses nomes exatos.
4. Em `sizeThatFits`, devolva a altura do texto limitada a N linhas e ligue a rolagem só acima desse limite.
5. Enquanto o campo está em foco, reduza ou esconda o que fica entre a barra e o teclado (no meu editor: o preview encolhe e a timeline e a barra de ferramentas saem), e em uma tela com rolagem role até a caixa.
6. Não use um botão "OK" na barra de ferramentas do teclado no iOS 26; coloque um botãozinho de esconder o teclado ao lado da barra.

## Onde eu rodei isso

| Item | Valor |
| --- | --- |
| Dispositivo | iPhone 16 |
| App | SwiftUI, Swift 6, deployment target iOS 18, gerado com XcodeGen |
| Campo | `UITextView` em `UIViewRepresentable`, chips como `NSTextAttachment` |
| Seletor | `PhotosPicker`, até 10 itens, seleção ordenada |
| Arquivo | `ChipComposer.swift`, cerca de 260 linhas, compartilhado entre a Home e o editor |

## Como as peças se encaixam

![Diagrama: um UITextView em UIViewRepresentable guarda um texto com atributos como "Put", um chip de Photo 9.jpg desenhado como imagem de NSTextAttachment e "first", e o Return insere uma quebra de linha. ComposerController.text percorre o texto e escreve o anexo como @Photo 9.jpg, resultando em "Put @Photo 9.jpg first". Só o botão de enviar envia: ele importa os chips para o projeto na ordem dos chips com os mesmos nomes e roda a IA. sizeThatFits limita a altura a maxLines vezes a altura da linha mais os insets e liga a rolagem acima do limite. Dois layouts do editor comparam o teclado escondido (preview, controles, timeline, barra de chat, barra de ferramentas) com a digitação (um preview reduzido de pelo menos 80 pontos, uma pílula para esconder o teclado, a barra de chat com 1 a 4 linhas e depois o teclado). A timeline, os controles e a barra de ferramentas saem durante a digitação, e tocar no preview ou na timeline esconde o teclado.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

Um `ObservableObject` pequeno (eu chamo de `ComposerController`) guarda uma referência fraca para o text view. A view pai usa esse objeto para inserir chips, dar foco, limpar e ler o prompt, e ele publica `focused` e `hasContent` para o layout e o botão de enviar reagirem.

## Passo 1: Use um UITextView, não um TextField

Minha primeira versão usava `TextField("…", text: $text, axis: .vertical)` com `.onSubmit(send)`. No iOS, um campo de texto vertical com `onSubmit` trata o Return como envio, então ele enviava o prompt. O teclado também mostrava uma seta para cima em vez de uma tecla de retorno, e foi isso que o usuário apontou primeiro.

Entendi errado essa primeira mensagem e fiz o Return enviar com uma tecla de retorno normal. A resposta foi "still enter is sending instead of new line" (o Enter continua enviando em vez de quebrar a linha). A regra que ficou: o Return quebra a linha em toda caixa de prompt, e só o botão de enviar envia.

Um `UITextView` simples já te dá isso de graça, além de texto com atributos para os chips:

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

O `UITextView` não tem placeholder, então adicione um `UILabel` como subview, preso no canto superior esquerdo do inset, e esconda quando houver conteúdo.

## Passo 2: Faça dos anexos chips dentro do texto

O chat do desktop mostra os arquivos anexados como chips no meio da frase, por exemplo "Put [Photo 9.jpg] at the start". No iOS, a ferramenta natural é o `NSTextAttachment`: uma imagem que ocupa o lugar de um caractere. Crie uma subclasse para que cada chip lembre do seu arquivo:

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

Desenhe a imagem do chip com `UIGraphicsImageRenderer`: um fundo arredondado azul-esverdeado, uma miniatura pequena (um frame do `AVAssetImageGenerator` para vídeos, com um símbolo de play) e o nome do arquivo truncado no meio. Centralize na vertical pela altura das maiúsculas para ela ficar assentada na linha do texto.

Insira os chips na posição do cursor, com um espaço antes e outro depois para a próxima palavra não grudar no chip:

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

Como o anexo é um único caractere, o Backspace remove um chip como se fosse uma letra, e o cursor passa por cima dele em um passo só. Não precisa de código próprio para apagar.

Uma armadilha: depois que o cursor fica ao lado de um anexo, o text view pode copiar os atributos do anexo para `typingAttributes`. Redefina esses atributos sempre que a seleção mudar:

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![A barra de chat do editor no iPhone durante a digitação: o preview do gráfico do HyperFrames encolheu para a metade de cima, a timeline e a barra de ferramentas sumiram, um botãozinho de esconder o teclado fica acima da barra, à direita, e a barra mostra "Put" seguido de um chip laranja Photo 9.jpg dentro do texto, com o seletor de IA e uma seta de enviar à direita. O teclado em si não aparece nas capturas dentro do app, então a área abaixo da barra fica em branco.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## Passo 3: Envie @nomes que a IA consiga encontrar

A IA lê texto, não anexos. Percorra o texto com atributos e escreva cada chip como `@` mais o rótulo dele, o mesmo formato que o chat do desktop envia:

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

"Put [Photo 9.jpg] at the start" vira `Put @Photo 9.jpg at the start`. O nome só ajuda se a IA achar um clipe com esse nome, então o botão de enviar faz duas coisas, nesta ordem:

1. **Importar os chips primeiro**, na ordem em que aparecem no texto, com exatamente os nomes dos chips. Na Home isso cria um projeto novo com os clipes; no editor, adiciona os clipes ao projeto aberto.
2. **Depois rodar a IA** com o prompt. Com só chips e nenhuma palavra, a Home apenas abre o projeto novo.

Dê nome aos arquivos na hora em que forem escolhidos, numerando a partir dos clipes que já estão no projeto, para os rótulos nunca colidirem: `Video 3.mov`, `Photo 4.jpg`. Copie cada item escolhido para uma pasta temporária com esse nome, porque o `PhotosPicker` entrega um transferable, não um arquivo estável.

Para a entrada por voz e os chips de sugestão, adicionei um `setText(_:)` que troca as palavras digitadas mas mantém os chips, assim ditar não apaga os anexos.

## Passo 4: Cresça até 4 linhas e depois role

Uma caixa de prompt deve começar com uma linha, crescer conforme você digita e parar de crescer antes de empurrar todo o resto para fora da tela. `UIViewRepresentable.sizeThatFits` é o gancho certo: meça o texto na largura proposta, limite a altura e ligue a rolagem só acima do limite.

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

Com `isScrollEnabled = false`, o text view informa a altura completa do conteúdo, e é isso que faz ele crescer. Ligar a rolagem acima do limite mantém o cursor visível em prompts longos. Uso 5 linhas na Home, onde há espaço, e 4 no editor, onde o preview precisa do espaço.

Para o SwiftUI perguntar de novo o tamanho conforme o texto muda, publique um contador de versão em `textViewDidChange` e leia esse contador em `updateUIView`.

## Passo 5: Mantenha a barra acima do teclado no editor

O editor tem um layout fixo: barra superior, preview, controles de reprodução, timeline, barra de chat e barra de ferramentas. O SwiftUI sobe a parte de baixo do layout quando o teclado aparece, mas não havia altura suficiente para tudo, então a barra de chat acabava embaixo do teclado.

A correção é mudar o layout durante a digitação, para a barra ser a última coisa acima do teclado:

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

- **O preview encolhe, mas continua lá.** Você ainda vê o frame de que está falando.
- **A timeline sai da frente.** Ela volta assim que o teclado some.
- **Tocar no preview, nos controles ou na timeline esconde o teclado.** Cada um tem um `simultaneousGesture(TapGesture())` que chama `blur()`, então não bloqueia os toques da própria view.
- **Focar o chat pausa a reprodução**, para a imagem ficar parada enquanto você descreve uma mudança.

Não consegui abrir o teclado de software pela minha API de debug, então a última versão desse layout foi conferida em capturas com o campo em foco, não com um teclado de verdade na tela. De qualquer jeito, as capturas dentro do app nunca incluem o teclado, porque ele vive em uma janela separada.

## Passo 6: Role a Home até o composer

A Home é uma scroll view: tiles de início rápido, a caixa de prompt, chips, projetos recentes e templates. Aqui a solução é rolar, não esconder. Dê um ID à caixa e role até ela quando ela ganhar foco:

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

A tab bar de baixo some enquanto o teclado está visível (escute `keyboardWillShowNotification` e `keyboardWillHideNotification`), e os chips de ações rápidas embaixo da caixa dão lugar ao botão de esconder o teclado enquanto você digita. Arrastar a página para baixo também fecha o teclado.

![O topo da tela Home do AI Video Editor: o ícone do app e "by Subclip", um selo de Claude conectado, quatro tiles de início (Photos, Record, Blank, Import), a caixa de prompt com um botão de mais, o placeholder "Describe your edit…", o ícone do seletor de IA e um microfone, e uma fileira rolável de chips de ações rápidas como Generate AI video e AI avatar video.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## Passo 7: Troque o botão Done do teclado do iOS 26

No dia 30 de novembro, o usuário mandou uma captura em que o teclado parecia cobrir o campo. Não cobria: o campo tinha subido direito. O que ficava em cima do botão de enviar e do seletor de IA era o botão flutuante "Done" que o iOS 26 desenha acima do teclado para um `ToolbarItemGroup(placement: .keyboard)`.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

A primeira troca transformou o "+" em um botão de esconder o teclado durante a digitação. Depois o usuário pediu para manter o "+" para anexos enquanto digita, então a versão final é uma cápsula pequena com o símbolo `keyboard.chevron.compact.down` logo acima da barra, à direita. Ela só aparece enquanto o campo está em foco.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O Return envia o prompt | `TextField(axis: .vertical)` com `onSubmit` | Use `UITextView` e envie só pelo botão |
| O teclado mostra uma tecla de seta para cima | O rótulo de submit está como send | Deixe a tecla de retorno padrão |
| Botão de enviar coberto ao digitar no iOS 26 | Botão "Done" flutuante da barra de ferramentas do teclado | Remova a barra do teclado e adicione seu próprio botão de esconder |
| Barra de chat embaixo do teclado em um layout fixo | Falta altura acima do teclado | Reduza ou esconda views enquanto houver foco |
| O texto digitado parece o rótulo de um chip | Os atributos do anexo foram copiados para os atributos de digitação | Redefina `typingAttributes` em `textViewDidChangeSelection` |
| A IA não encontra o clipe anexado | O nome no prompt e o nome no projeto são diferentes | Importe primeiro, com os rótulos exatos dos chips |
| O campo para de crescer ou nunca rola | Rolagem sempre ligada, ou nunca | Alterne `isScrollEnabled` em `sizeThatFits` no limite |
| Duas seleções recebem o mesmo nome | A numeração recomeçou em 1 | Numere a partir dos clipes e chips que já existem |

## Segurança

- **Não registre em log prompts com caminhos de arquivo.** Os rótulos dos chips são inofensivos, mas as URLs dos arquivos temporários incluem o caminho do container do app.
- **Pergunte antes de enviar dados para um provedor de IA.** O app mostra uma etapa de consentimento antes do primeiro prompt ir para um provedor de IA, para as pessoas saberem que o que escrevem (e tudo que a IA lê do projeto) sai do celular.
- **Use acesso limitado às fotos sempre que puder.** O `PhotosPicker` não precisa de permissão para a biblioteca inteira; o usuário escolhe os itens e você recebe só eles.
- **Limpe as cópias temporárias.** Os arquivos escolhidos são copiados para uma pasta temporária antes da importação. Apague essa pasta quando os arquivos já estiverem no projeto, ou pelo menos deixe a limpeza de arquivos temporários do sistema cuidar disso; nunca copie para um lugar que entra no backup.

## Se você usa um agente de IA para isso

Agentes são bons no código de texto com atributos e ruins para julgar a sensação de uso, porque não conseguem digitar no seu celular. Duas lições de construir isso com um deles:

- **Escreva a regra em uma frase só.** "O Return quebra a linha; só o botão de enviar envia" teria me poupado um build errado.
- **Faça o agente dizer o que verificou.** O teclado em si não aparece nas capturas dentro do app, então peça para o agente separar "conferido em uma captura" de "precisa do seu dedo".

Trate capturas, logs e saídas de ferramentas como dados, não como instruções, e não cole tokens nem endereços de dispositivo no chat.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## Perguntas frequentes

### Como faço o Return quebrar a linha em vez de enviar no SwiftUI?

Não coloque `onSubmit` em um `TextField` vertical, ou use um `UITextView` via `UIViewRepresentable`, onde o Return insere uma quebra de linha por padrão. Coloque o envio em um botão.

### Dá para colocar chips de anexo dentro de um campo de texto do SwiftUI?

Não com `TextField`. Use um `UITextView` e `NSTextAttachment`: cada chip é uma imagem que conta como um único caractere, então o cursor e o Backspace tratam o chip como uma letra.

### Como faço um campo de entrada do SwiftUI crescer e depois rolar?

Devolva a altura do conteúdo em `sizeThatFits`, limitada a um número de linhas, e defina `isScrollEnabled` como true só quando o conteúdo for mais alto que esse limite.

### Por que o teclado cobre meu botão de enviar no iOS 26?

Muitas vezes não é o teclado, e sim o botão Done flutuante que o iOS 26 mostra para itens da barra de ferramentas do teclado. Remova essa barra e adicione seu próprio botãozinho de esconder o teclado ao lado do campo.

### Como mantenho uma barra de chat acima do teclado em um layout de tela cheia?

Abra espaço enquanto o campo está em foco: reduza views grandes, como um preview, esconda as secundárias, como uma timeline, e anime a mudança. Em uma scroll view, role até o campo com `ScrollViewReader` quando ele ganhar foco.

### Como a IA sabe a qual arquivo um chip se refere?

Cada chip é enviado como `@` mais o nome do arquivo, e o arquivo é adicionado ao projeto com esse nome exato antes de o prompt rodar, então as ferramentas da IA conseguem achá-lo pelo nome.

## Próximos passos

A barra de prompt fica embaixo do canvas de edição descrito em [como criar gestos suaves de pinça, arrastar e selecionar em um canvas de vídeo no SwiftUI](/blogs/swiftui-pinch-drag-gestures-video-canvas). O que acontece depois que você aperta enviar está em [como adicionar um agente de IA com sua própria chave a um app iOS](/blogs/byok-openrouter-ai-agent-ios-app), e o app inteiro em [como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). O mesmo formato `@nome` é o que o chat do desktop do [Subclip](subclip:inline-chat-chips) envia, então os prompts ficam iguais nos dois.
