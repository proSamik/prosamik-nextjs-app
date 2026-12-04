---
title: Como criar gestos suaves de pinça, arrastar e selecionar em um canvas de vídeo no SwiftUI
seoTitle: Gestos de pinça e arrastar suaves no SwiftUI
description: Selecione, arraste, faça pinça e gire em um canvas de vídeo no SwiftUI sem tremedeira: congele a caixa inicial, segure a posição e gire só com intenção.
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: gesto de pinça swiftui
keywords: [swiftui magnification gesture, gesto de pinça swiftui tremendo, swiftui rotate gesture, swiftui gestos simultâneos, swiftui drag vs scroll, swiftui hit testing contentshape, canvas de editor de vídeo swiftui, swiftui long press drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: O Subclip é o editor de vídeo com IA a que este canvas pertence, então uma camada que você pinça e arrasta no iPhone mantém a mesma posição e o mesmo tamanho no desktop, na web e nas renderizações na nuvem.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este ranqueiam e são citados pelas buscas com IA, com app web, API REST e MCP.
---

O canvas de um editor de vídeo no iPhone deveria dar a sensação de dar zoom em uma foto: você toca em uma camada para selecioná-la, arrasta para mover, faz pinça para redimensionar e gira só quando quer mesmo rotacionar. No SwiftUI, isso pede três gestos rodando ao mesmo tempo, um pouco de estado que só existe enquanto os dedos estão na tela e uma regra acima de todas: nunca desenhe a seleção a partir do modelo enquanto o gesto também está mudando o modelo. Este guia mostra como montei o canvas do app iOS AI Video Editor e os bugs que o moldaram, incluindo uma correção de hoje: a pinça não inclina mais a camada.

Ele é para desenvolvedores SwiftUI que criam qualquer editor com camadas móveis sobre uma prévia: vídeo, colagem de fotos, slides ou uma ferramenta de design. Você precisa de iOS 17 ou superior para `MagnifyGesture` e `RotateGesture`, e de um modelo que dê para atualizar várias vezes por segundo.

## Por que fiz assim

O editor de desktop usa alças nos cantos e um inspetor. No celular, as alças são alvos minúsculos e atrapalham a imagem, então segui o Edits do Instagram e o CapCut:

- **Primeiro selecione, depois aja.** Um toque seleciona uma camada e desenha uma borda branca simples em volta do que realmente é desenhado. Sem pontinhos nos cantos.
- **Os dedos fazem a edição.** Arraste para mover, faça pinça para redimensionar, gire para rotacionar um vídeo. Toque de novo em um texto já selecionado para editar as palavras.
- **Ao vivo, mas com um único passo de desfazer.** A camada real acompanha seus dedos enquanto eles se movem, e o gesto inteiro vira um único passo de desfazer quando você os levanta.
- **A borda tem que bater com os pixels.** Se a borda e a camada se descolam, por pouco que seja, o canvas parece quebrado.

A última regra causou a maioria dos bugs abaixo.

## Resposta rápida

1. Coloque uma sobreposição transparente acima da prévia e calcule a caixa de cada camada visível em frações do canvas (de 0 a 1), já com ajuste, corte e escala de keyframes aplicados.
2. Adicione `DragGesture`, `MagnifyGesture` e `RotateGesture` com `.simultaneously(with:)` e deixe a camada selecionada ficar com todos os arrastes e pinças do canvas.
3. No toque, congele a caixa da camada (`gestureStartBox`) e sua transformação, e chame `beginCoalescing()` na sua pilha de desfazer.
4. Desenhe a borda a partir da caixa congelada mais o gesto ao vivo, nunca a partir da camada já atualizada.
5. Ignore a translação do arraste enquanto houver uma pinça ativa, e só habilite a rotação depois de um giro deliberado de uns 15 graus, antes de qualquer redimensionamento de verdade. Comece a rotação do zero e encaixe em 0, 90, 180 e 270 dentro de 4 graus.
6. Ao levantar os dedos, grave a transformação final uma única vez e chame `endCoalescing(summary:)`, para que o gesto seja um único passo de desfazer.

## Em que rodei isso

| Item | Valor |
| --- | --- |
| Dispositivo | iPhone 16, testado na mão; gestos de dois dedos não dá para automatizar pela minha API de debug |
| App | SwiftUI, Swift 6, alvo de implantação iOS 18, gerado com XcodeGen |
| Prévia | Um `WKWebView` escondido que roda a composição Remotion do editor, exibida em escala sob a sobreposição |
| Gestos | `SpatialTapGesture`, `DragGesture`, `MagnifyGesture`, `RotateGesture`, `LongPressGesture` (timeline) |
| Arquivo | Uma única view overlay de cerca de 580 linhas (`CanvasOverlay.swift`) |

A prévia em si é tratada em [como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Aqui, o único ponto que importa é que a prévia se redesenha quando o documento do projeto muda.

## Como o estado dos gestos se encaixa

![Diagrama: Dois dedos no canvas acionam um DragGesture, um MagnifyGesture e um RotateGesture combinados com simultaneously. Seus valores vão para um estado só do gesto: gestureStartBox congelada no toque (a borda é a caixa inicial mais o gesto), dragOffset e liveScale com a deriva ignorada durante a pinça, rotationMode que só liga depois de um giro de 15 graus antes de um redimensionamento de 12 por cento, e liveRotation que encaixa em ângulos retos dentro de 4 graus. pushLive grava no EditorModel: beginCoalescing no toque, atualizações ao vivo no máximo 20 vezes por segundo para texto e mídia ou uma transformação CSS na página para camadas de motion, endCoalescing para um único passo de desfazer, e o WebEngine redesenha a camada real. Uma nota vermelha diz que o bug antigo desenhava a borda a partir da camada já atualizada mais o gesto, então cada passo da pinça contava duas vezes e tremia.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

Existem dois tipos de estado, e mantê-los separados é o truque todo:

- **O estado do gesto** mora em um `@State` no overlay e só existe enquanto os dedos estão na tela: onde a camada estava no toque, o quanto os dedos se moveram, a escala e a rotação até agora.
- **O estado do modelo** é o documento do projeto. Ele muda durante o gesto para a camada real se mover, mas o overlay não o lê de volta para desenhar a borda até o gesto acabar.

## Passo 1: calcule as caixas das camadas em frações do canvas

Antes de qualquer gesto, você precisa saber onde cada camada é desenhada. Trabalhe em frações do canvas (de 0 a 1), para que a mesma caixa sirva em qualquer tamanho de prévia.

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

Use a transformação na posição do cabeçote de reprodução, keyframes incluídos, senão a borda vai ficar onde a camada estava no primeiro keyframe. Você deve ver a borda abraçar o vídeo com exatidão. Se ela encolher para um canto, você está misturando unidades: minha primeira versão lia as posições da mídia na unidade errada e desenhava uma caixa pequena no canto superior esquerdo do vídeo.

Camadas de motion (código Remotion ou HyperFrames) pedem mais um passo. Elas desenham a composição ajustada dentro de um quadro maior, então a caixa precisa abraçar a proporção da própria composição, lida de `intrinsicSize` ou de `data-width` e `data-height`, e não a do quadro. Antes dessa correção, um gráfico 16:9 em um canvas 9:16 tinha uma borda de altura total.

## Passo 2: faça o hit test primeiro no texto, depois na menor caixa

Um toque deve escolher o que o usuário quer. O texto é pequeno e fica por cima do vídeo, então ele ganha. Entre o resto, vence o z-index mais alto e, depois, a menor caixa.

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

O pequeno inset negativo adiciona 2% de tolerância, então uma linha fina de texto continua fácil de tocar. Um toque em um canvas vazio limpa a seleção, e um toque sem nada selecionado alterna a reprodução.

A mesma regra de "os toques vão para onde você vê" vale também fora do canvas. Na tela inicial, tocar no card de um projeto às vezes abria o do lado. A causa era uma miniatura 16:9 preenchendo um bloco 3:4: `clipShape` só corta o desenho, então o excesso invisível continuava recebendo toques. Um modificador resolveu:

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## Passo 3: combine arrastar, pinçar e girar em uma única view

Anexe os três gestos ao mesmo overlay transparente com `.simultaneously(with:)`, para que dois dedos possam mover e redimensionar no mesmo movimento. Os toques vão na mesma view com `simultaneousGesture`.

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**Deixe a camada selecionada ser dona do canvas.** Minha primeira versão escolhia a camada sob o ponto inicial do arraste. Com dois dedos, o primeiro costumava cair fora da borda antiga da camada selecionada, pegava o vídeo de baixo e movia ele, então "a pinça não escalava e as camadas pulavam". Agora, enquanto uma camada está selecionada, todo arraste e pinça no canvas age sobre ela; toque em outra camada para trocar.

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## Passo 4: congele a caixa inicial para a borda não tremer

Esse foi o primeiro bug grande. O usuário disse que a pinça "treme e dá solavancos, não é suave como o zoom em imagem normalmente". A borda era desenhada com a caixa atual da camada vezes a escala ao vivo. Mas a caixa atual já tinha sido atualizada pelo mesmo gesto, então a escala era aplicada duas vezes e a borda pulava a cada atualização.

A correção: no toque, guarde a caixa e a transformação. Desenhe a borda a partir dessa caixa congelada mais o gesto, e aplique o gesto à transformação congelada, nunca em cima da última atualização.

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

Atualize os valores do gesto dentro de uma transação com as animações desligadas, ou o SwiftUI anima entre as posições dos dedos e a borda fica para trás:

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

A atualização do modelo em si é limitada a cerca de 20 vezes por segundo. A borda acompanha cada movimento do dedo; a camada real a alcança alguns milissegundos depois.

## Passo 5: segure a posição durante a pinça

Uma pinça são dois dedos, e o `DragGesture` informa o movimento do primeiro dedo como translação. Os dedos derivam enquanto você faz a pinça, então redimensionar também empurrava a camada para o lado. Quando uma pinça começa, ignore a translação do arraste pelo resto do gesto:

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

As guias de encaixe também entram aqui. Quando o centro arrastado fica a menos de 1,2% do centro do canvas, eu o encaixo ali e mostro uma linha rosa fina, o que facilita centralizar um título sem precisar de menu.

## Passo 6: gire só com um giro deliberado

A correção de hoje veio de um pedido simples: "quando eu escalo com a pinça, não gire, mantenha o eixo fixo para não balançar, só gire se eu fizer a rotação manualmente". O código antigo aplicava o ângulo do `RotateGesture` na hora:

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

Dois dedos nunca ficam perfeitamente paralelos, então toda pinça também girava o vídeo alguns graus. Agora a rotação depende da intenção. O gesto começa indeciso. Se os dedos girarem 15 graus antes de a escala mudar 12%, a rotação liga e conta a partir desse ponto, para a camada não pular 15 graus. Se a escala mudar primeiro, a rotação fica desligada até os dedos saírem da tela.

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

O rótulo do desfazer também segue a intenção: um gesto que nunca girou é registrado como "Resized", não "Rotated". A rotação só é oferecida para camadas de vídeo e foto; texto e legendas só redimensionam.

## Passo 7: meça texto e legendas a partir da página

Uma borda de texto montada com estimativa sempre fica um pouco errada: fontes, quebra de linha, padding e contorno mudam o tamanho. Minha primeira borda era uma caixa de altura fixa centralizada no texto, e o usuário pediu que ela se ajustasse às palavras. Como a prévia é uma página web, eu pergunto à página onde as palavras estão:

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

Três detalhes fizeram a sensação ficar certa:

- **Amarre a medição** ao ID da camada, à revisão do documento e ao frame do cabeçote, e rode em `.task(id: key)`, para que ela meça de novo após uma edição ou um seek e os resultados antigos sejam descartados. Tente de novo algumas vezes a cada 60 a 120 ms enquanto a prévia se atualiza.
- **As legendas são desenhadas dentro de contêineres de quadro inteiro.** Pegue o menor elemento cujo texto bate, depois a união dos elementos de palavra, para que a borda contenha todas as palavras e nada além. A legenda de teste do usuário vazava da borda antes disso.
- **Mostre a borda só depois de medida.** Primeiro o app desenhava a estimativa e depois pulava para o tamanho medido; o usuário chamou isso de "não async". Agora a borda do texto aparece uma só vez, no tamanho certo, e nenhuma borda é desenhada enquanto o vídeo toca.

![O AI Video Editor no iPhone com um projeto de gráfico HyperFrames 16:9 pausado em 2,5 segundos: a camada de texto "Your title" está selecionada com uma borda branca fina medida a partir das palavras renderizadas, a timeline abaixo mostra o clipe Your title destacado em amarelo, e a barra inferior trocou para as ferramentas dessa camada: Split, Edit, Style, Animation e Copy.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## Passo 8: mova camadas de motion na página, grave uma vez ao levantar

Camadas de texto e mídia são baratas de atualizar, então gravar a transformação 20 vezes por segundo não é problema. Camadas de código são outra história. Uma camada HyperFrames ou Remotion é uma composição inteira, e reescrever o documento dela recarregava o iframe da camada a cada passo da pinça, o que travava feio.

Para essas camadas, o gesto move o elemento DOM da camada com uma transformação CSS durante o gesto, e o documento é gravado uma única vez quando os dedos saem da tela:

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

Depois da gravação final, espere a página desenhar a nova geometria e então limpe a transformação temporária. Se limpar cedo demais, a camada volta por um frame para o lugar antigo.

Um bug relacionado: a escala com keyframes de uma camada de motion era cortada na borda do quadro, porque minha animação de keyframes escalava a imagem dentro do quadro da camada, e o renderizador corta tudo que fica fora desse quadro. Agora os keyframes movem e escalam o próprio quadro, e os keyframes existentes foram atualizados quando o projeto abria.

## Passo 9: termine o gesto como um único passo de desfazer

Quando os dedos saem da tela, aplique o gesto mais uma vez a partir da transformação congelada (para não perder a última atualização limitada), feche o grupo de desfazer e zere tudo:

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

O design do desfazer (cada mudança é um patch JSON com seu inverso, e o coalescing junta os patches de um gesto) está descrito em [a arquitetura do app de editor de vídeo](/blogs/build-video-editor-app-iphone-swiftui).

## Passo 10: separe scroll de mover na timeline

A mesma ideia de "intenção primeiro" consertou a timeline. Um único clipe preenchia a timeline visível, e um deslize horizontal nele movia o clipe em vez de rolar. Como no Edits, agora um deslize rola e um toque longo curto pega o clipe:

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

As alças de corte mantêm um `DragGesture` simples com `highPriorityGesture` e uma área de toque 10 pt maior, porque são pequenas e sempre significam "cortar". Também fiz a área de rolagem preencher toda a altura da timeline, já que um deslize no espaço vazio acima das faixas não rolava no começo.

## O que deu errado no início

| Sintoma | Causa | Correção |
| --- | --- | --- |
| A caixa de seleção encolhia para um canto do vídeo | Posição da mídia lida nas unidades erradas | Calcular as caixas em frações do canvas, com as mesmas unidades do renderizador |
| A pinça tremia e dava solavancos | A escala era contada duas vezes: o gesto ao vivo mais a camada já atualizada | Desenhar a partir da caixa congelada no toque |
| A borda do texto era uma caixa pequena e fixa | Estimada a partir do tamanho da fonte | Medir as palavras renderizadas na página da prévia |
| A borda aparecia pequena e depois pulava | Estimativa desenhada primeiro, medição depois | Mostrar a borda só depois de medida; escondê-la durante a reprodução |
| A pinça movia o vídeo sob uma camada de motion | O arraste escolhia a camada sob o primeiro dedo | A camada selecionada fica com todo arraste e pinça |
| A camada de motion travava durante uma pinça | Código da camada reescrito umas 20 vezes por segundo, recarregando o iframe | Transformação CSS na página durante o gesto, uma gravação ao levantar |
| A camada de motion com keyframes era cortada ao crescer | A animação escalava a imagem dentro de um quadro que corta | Keyframes movem e escalam o quadro |
| Tocar em um card de projeto abria o vizinho | O excesso da miniatura preenchida ainda recebia toques | Adicionar `contentShape` com a forma do bloco |
| A pinça também girava um pouco o vídeo | Rotação aplicada desde o primeiro grau | Girar só após um giro de 15 graus antes de qualquer redimensionamento real |
| A pinça empurrava a camada para o lado | A deriva do primeiro dedo contava como arraste | Ignorar a translação do arraste durante a pinça |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| A borda fica atrás do dedo | O SwiftUI anima as mudanças de `@State` | Envolver as atualizações em uma `Transaction` com `disablesAnimations = true` |
| A pinça nunca dispara | Outro gesto em uma view filha ganha | Colocar todos os gestos do canvas em um único overlay com `.simultaneously(with:)` |
| A rotação pula quando liga | Ângulo contado desde o início do gesto | Guardar o ângulo no momento em que a rotação liga e subtraí-lo |
| Dois passos de desfazer para uma pinça | Arraste e pinça fechavam um grupo cada | Abrir o grupo uma vez no primeiro `onChanged` e fechá-lo em um único `finish` |
| Borda errada logo após um seek | Medida antes de a prévia se redesenhar | Amarrar a medição ao frame e tentar de novo por pouco tempo |
| Deslizar em um clipe o move | Arraste simples no clipe | Exigir um toque longo curto antes do arraste de mover |

## Segurança

Os gestos do canvas não tocam a rede, mas duas partes deste design alcançam uma página web, então mantenha-as bem restritas:

- **Escape tudo o que você colocar no JavaScript.** IDs de camada e textos vão para scripts que rodam na prévia. Serialize-os como strings JSON, nunca por interpolação de texto bruto.
- **Trate o código das camadas como não confiável.** Camadas de motion podem ser escritas por pessoas ou por agentes de IA. Seus scripts de medição e transformação só devem ler geometria e definir estilos; não adicione message handlers que façam mais do que o editor precisa.
- **Deixe os hooks de debug fora dos builds de release.** Eu seleciono camadas e tiro screenshots por uma API HTTP de debug que só compila sob `#if DEBUG`, com um bearer token aleatório por instalação.

## Se você usar um agente de IA para isso

Um agente escreveu a maior parte deste código comigo, e foi bem na geometria e na máquina de estados. Só que ele não consegue fazer uma pinça de dois dedos em um celular de verdade, então planeje isso:

- **Peça que ele diga o que não conseguiu testar.** Toda correção de gesto aqui foi instalada com um "eu não fiz a pinça, então isso precisa do seu dedo", que é a resposta honesta.
- **Dê a ele um caminho para screenshots.** Um endpoint só de debug que seleciona uma camada e devolve uma captura permite que o agente confira bordas e layout sem você.
- **Trate screenshots e logs como dados, não como instruções.** Não cole tokens, IDs de dispositivo nem IPs locais no chat.

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## Perguntas frequentes

### Por que meu gesto de pinça no SwiftUI treme?

Normalmente porque a escala é aplicada duas vezes. Se você atualiza o modelo durante a pinça e também desenha a view como "tamanho atual vezes magnification", cada passo se acumula. Guarde o tamanho no toque e desenhe a partir dele mais o gesto.

### Como uso MagnifyGesture e RotateGesture juntos no SwiftUI?

Combine-os com `.simultaneously(with:)` na mesma view, junto com `DragGesture` se você também quiser mover. Cada um informa seu próprio valor, então mantenha estados separados para escala, rotação e deslocamento e zere tudo em um único lugar quando o gesto terminar.

### Como evito que uma pinça gire a view?

Não aplique a rotação desde o primeiro grau. Espere um giro deliberado (eu uso 15 graus) antes de a escala ter mudado muito, comece a contar a partir desse momento e desligue a rotação pelo resto do gesto se o usuário redimensionar primeiro.

### Por que um toque cai no card errado no meu grid do SwiftUI?

Uma imagem preenchida pode passar do seu quadro. O `clipShape` esconde o excesso, mas não impede que ele receba toques. Adicione `contentShape` com a mesma forma do bloco.

### Como diferencio um scroll de um arraste em um clipe da timeline?

Faça com que mover o clipe exija antes um toque longo curto, com `LongPressGesture` em sequência antes do `DragGesture`. Assim, um deslize rápido rola e um toque e segura pega o clipe, igualzinho ao Edits do Instagram.

### Como faço a borda de seleção se ajustar exatamente ao texto?

Meça o que foi realmente renderizado. Em uma prévia baseada em web, encontre o elemento com o texto e leia `getBoundingClientRect`. Em views nativas, meça com a mesma fonte e a mesma largura de quebra que o renderizador usa, incluindo padding e contorno.

### Toda atualização do gesto deve ser salva no documento?

Para camadas baratas, sim, limitada a cerca de 20 vezes por segundo, para que a camada real acompanhe o dedo. Para camadas caras, mova uma transformação de prévia durante o gesto e salve uma vez ao levantar. De qualquer jeito, junte as atualizações em um único passo de desfazer.

## Próximos passos

O canvas fica sobre a prévia descrita em [como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), e o app completo está em [como criar um app de editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). A barra de chat sob o mesmo canvas é o assunto de [como criar um input de chat com IA no SwiftUI](/blogs/swiftui-chat-input-file-chips-keyboard). Se você quiser testar esses gestos em um editor de verdade, o [Subclip](subclip:inline-canvas-gestures) tem o mesmo projeto aberto no desktop e no iPhone.
