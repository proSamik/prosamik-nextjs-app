---
title: Como criar um gravador de chroma key no iPhone com a segmentação de pessoas do Vision
seoTitle: Gravador de chroma key no iPhone com Vision (Swift)
description: Grave-se sobre qualquer clipe ou foto no iPhone sem fundo verde: segmentação de pessoas do Vision, blendWithMask do Core Image e AVAssetWriter, com medições.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: chroma key ios swift
keywords: [segmentação de pessoas vision, vngeneratepersonsegmentationrequest, gravador de chroma key iphone, fundo virtual ios swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, preview avsamplebufferdisplaylayer, gravador de vídeo de reação ios, nível de qualidade de segmentação fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: O editor de vídeo com IA do Subclip para iPhone tem este modo chroma key na câmera, para você gravar uma reação ou análise sobre um clipe e já editar.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este ranqueiam e são citados em buscas com IA, com web app, API REST e MCP.
---

Dá para criar um gravador de chroma key no iPhone sem precisar de fundo verde. Para cada frame da câmera, você roda o `VNGeneratePersonSegmentationRequest` do Vision para obter uma máscara da pessoa, mistura a câmera sobre um clipe ou uma foto de fundo com o `blendWithMask` do Core Image e manda o resultado tanto para o preview quanto para o `AVAssetWriter`. A pessoa aparece na frente do que quer comentar ou analisar, como nos modos para criadores do Edits do Instagram, do Snapchat e do X.

Este post é sobre o modo chroma key do gravador do AI Video Editor by Subclip. Vou ser honesto sobre as evidências: o código abaixo é o que foi para o app e roda no celular, mas não medi taxa de frames, aquecimento nem qualidade de borda no próprio iPhone. O que eu medi, em um Mac, foi como os três níveis de qualidade da segmentação se comparam em velocidade e bordas. Leia os números como uma referência do trade-off, não como benchmark de celular.

## Por que eu criei isso

Eu queria um segundo modo de gravação ao lado do teleprompter: você prepara um clipe ou uma imagem e depois se grava na frente dele para reagir ou fazer uma análise. É um formato comum, e todo app de criador tem uma versão.

- **Sem pano verde, sem estúdio.** A segmentação funciona num cômodo normal.
- **Qualquer fundo.** Uma foto, uma gravação de tela, um gráfico, outro vídeo rodando em loop enquanto você fala.
- **Gravado como um vídeo só.** O composto é o que vai para o MP4, então ele abre no editor como qualquer outra gravação.

## Resposta rápida

1. Mantenha sua `AVCaptureSession` de sempre, com uma saída de dados de vídeo (1080 x 1920 em retrato) e uma de áudio.
2. Crie um único `VNGeneratePersonSegmentationRequest` com `qualityLevel = .balanced` e `outputPixelFormat = kCVPixelFormatType_OneComponent8`, e reaproveite em todo frame.
3. No `captureOutput`, rode a requisição no pixel buffer da câmera, escale a máscara para o tamanho da câmera, desfoque levemente a borda e misture: `blendWithMask(input: camera, background: clip, mask: mask)`.
4. Renderize em um pixel buffer de um `CVPixelBufferPool`, enfileire num `AVSampleBufferDisplayLayer` para o preview e adicione por um `AVAssetWriterInputPixelBufferAdaptor` enquanto grava.
5. Para fundos em vídeo, leia o frame atual de um `AVPlayerItemVideoOutput` e coloque o player em loop.

## Onde eu rodei

| Item | Valor |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6, alvo iOS 18 |
| Dispositivo onde o modo roda | iPhone 16 (compilado e instalado; sem benchmark) |
| Medições deste post | MacBook com Apple M2, uma imagem estática de 720 x 1280, 10 execuções por nível após um aquecimento, 5 repetições |
| Imagem de teste | Miniatura de um preset de legendas com um criador gerado por IA, não uma pessoa real |
| Código | `GreenScreen.swift`, `CameraRecorder` em `RecorderView.swift` |

## Como um frame percorre o pipeline

![Diagrama: o AVCaptureSession produz um frame de câmera em retrato de 1080 por 1920 e descarta os frames atrasados. O VNGeneratePersonSegmentationRequest no nível de qualidade balanced gera no dispositivo uma máscara OneComponent8 para cada frame. O Core Image escala a máscara para o tamanho da câmera com aspect fill, desfoca a borda em 1.2 e roda o blendWithMask com a pessoa, o fundo e a máscara. O fundo é um CIImage para fotos ou um AVPlayer com AVPlayerItemVideoOutput para vídeos, lido no host time atual. O resultado é renderizado em um CVPixelBuffer BGRA de 1080 por 1920 reaproveitado de um pool, depois enfileirado num AVSampleBufferDisplayLayer para o preview e adicionado por um AVAssetWriterInputPixelBufferAdaptor à gravação H.264 com o áudio do microfone.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

Tudo acontece na fila de captura, uma vez por frame. O composto é feito uma vez e usado duas, no preview e no arquivo, então o que você vê é o que é gravado.

## Passo 1: crie a requisição uma única vez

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

Reaproveitar uma única requisição e um único `CIContext` importa: os dois são caros de criar e você vai chamá-los 30 vezes por segundo. O `.cacheIntermediates: false` impede o Core Image de guardar as imagens intermediárias de cada frame.

A classe é `@unchecked Sendable` porque só é usada pela fila de captura. É uma promessa ao compilador, então cumpra: não chame `composite` de nenhum outro lugar.

## Passo 2: componha cada frame da câmera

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

Três detalhes fazem tudo se alinhar:

- **Escale a máscara antes de preencher.** A máscara volta bem menor que o frame da câmera. Escale primeiro para o tamanho da câmera e só depois aplique o mesmo aspect fill da câmera, ou o recorte sai do lugar em relação à pessoa.
- **Desfoque um pouco a borda.** Um desfoque gaussiano de 1.2 na máscara suaviza a borda serrilhada sem criar um halo visível.
- **Corte depois do desfoque.** O desfoque aumenta o extent da imagem; corte de volta para o tamanho de saída antes de renderizar.

O `fill` é um aspect fill simples: escala pela maior proporção, centraliza, corta. Usar a mesma função para câmera, máscara e fundo mantém os três alinhados.

## Passo 3: leia o fundo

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

Um fundo em vídeo é um `AVPlayer` mudo com um `AVPlayerItemVideoOutput` anexado, em loop voltando ao zero quando termina. Quando a gravação começa, o fundo reinicia do começo, então sua reação fica alinhada com o clipe em todas as gravações. Não dá para trocar o fundo no meio de uma gravação.

## Passo 4: preview e gravação do mesmo frame

No delegate de captura, componha uma vez e use o buffer duas vezes:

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

O preview é um `AVSampleBufferDisplayLayer` dentro de um pequeno `UIViewRepresentable`, colocado sobre o preview normal da câmera quando o modo chroma key está ligado. Cada display buffer é marcado como "exibir imediatamente", para a camada não esperar por um timebase. O writer usa um adaptador de pixel buffer porque o composto é um pixel buffer novo, não o sample buffer da câmera.

A saída de vídeo tem `alwaysDiscardsLateVideoFrames = true`. Se a composição um dia demorar mais que um frame, a câmera descarta frames em vez de formar uma fila.

## Quanto custam os níveis de qualidade

Esta é a parte que medi, em um Mac e não no celular. Mesmas configurações de requisição do app, um frame de 720 x 1280 de um criador gerado por IA, dez execuções por nível após um aquecimento, repetido cinco vezes:

| `qualityLevel` | Tamanho da máscara devolvida | Tempo mediano por frame (Mac M2) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4 a 8 ms |
| `.balanced` (a escolha do app) | 384 x 512 | 18 a 29 ms |
| `.accurate` | 1512 x 2016 | 55 a 102 ms |

![Três painéis: um criador gerado por IA em um cômodo com uma legenda embutida, a máscara branca da pessoa no nível de qualidade balanced, e o criador misturado sobre um fundo de gráfico com o rótulo "The clip you react to". Abaixo, o mesmo rosto ampliado nos níveis fast, balanced e accurate: o fast tem uma borda serrilhada que corta a orelha, o balanced tem uma borda suave com um leve halo e o accurate acompanha a orelha e o maxilar com mais precisão.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

O que isso sugere, e o que não sugere:

- **O `.fast` dá na vista.** A máscara é minúscula e a borda aparece em degraus, cortando a orelha.
- **O `.accurate` é para imagens estáticas.** Mesmo num Mac levou 55 ms ou mais por frame, quase o dobro do orçamento de 33 ms de 30 fps.
- **O `.balanced` é a escolha realista para vídeo ao vivo**, e é o que o app usa. No M2 ele coube no orçamento com folga para o Core Image e a codificação. Se cabe num iPhone 16, com câmera, encoder e reconhecedor rodando juntos, eu não medi.
- **O que sobrepõe o corpo fica.** A legenda embutida nesta imagem de teste ("should") está sobre a camiseta do criador, então faz parte da pessoa e sobrevive ao recorte. Uma câmera real não terá legendas, mas um objeto na mão ou um microfone vão se comportar igual.

## O que eu não verifiquei

Prefiro dizer isso com clareza a insinuar um benchmark:

- **Taxa de frames no celular.** Não medida. Se for construir isso, registre o tempo de cada chamada de `composite` e conte os frames descartados antes de publicar.
- **Aquecimento e bateria.** Não medidos. Segmentação mais Core Image mais H.264 em todo frame é trabalho de verdade; teste uma gravação de 5 minutos.
- **Qualidade de borda em filmagem real de câmera.** Só comparei os níveis na imagem estática acima. Cabelo, óculos, pouca luz e fundos cheios são onde a segmentação sofre, e não testei nada disso.
- **O preview nas capturas de tela.** O iOS deixa as camadas de câmera e vídeo fora das capturas de tela do app, então minhas capturas automáticas mostraram os controles do modo, mas não o composto. Confira com seus próprios olhos no dispositivo.
- **Áudio e vídeo na mesma fila.** Neste app, os buffers de áudio dividem a fila de captura com a composição. Se a composição ficar lenta, o áudio espera atrás dela. Não vi problema, mas também não medi; uma fila de áudio separada eliminaria o risco.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O recorte está deslocado em relação à pessoa | A máscara foi preenchida sem ser escalada antes para o tamanho da câmera | Escale a máscara para o extent da câmera e depois aplique o mesmo aspect fill |
| Bordas serrilhadas, em degraus | Qualidade `.fast`, ou sem desfoque na borda | Use `.balanced`; desfoque levemente a máscara (cerca de 1.2) |
| A memória sobe em gravações longas | Pixel buffers ou contextos novos a cada frame, intermediários em cache | Reaproveite um `CIContext` e um `CVPixelBufferPool`; desligue o cache de intermediários |
| Preview congelado ou preto enquanto a gravação funciona | Display buffers não marcados para exibição imediata | Defina o attachment de exibição imediata em cada buffer enfileirado |
| O vídeo de fundo para depois de uma reprodução | Sem loop | Volte ao zero em `AVPlayerItemDidPlayToEndTime` e dê play de novo |
| O composto não aparece nas capturas de tela | O iOS exclui camadas de câmera e vídeo dos snapshots do app | Olhe no próprio dispositivo |

## Segurança

- **Mantenha a segmentação no dispositivo.** O Vision roda localmente; nenhum frame da câmera sai do celular para fazer o recorte.
- **Peça só o que você usa.** Câmera e microfone para gravar, e acesso à galeria só quando o usuário escolhe um fundo. Escolher pelo `PhotosPicker` limita o acesso ao item escolhido.
- **Limpe os arquivos temporários.** As imagens de fundo escolhidas no Fotos são gravadas no diretório temporário; apague-as quando o gravador fechar.
- **Não mande frames para uma IA sem consentimento.** Se mais tarde você deixar uma IA revisar as gravações, pergunte antes, porque os frames mostram rostos e casas de pessoas.

## Se você usa um agente de IA para isso

- **Meça antes de ajustar.** Peça ao agente para adicionar medição de tempo em volta de `composite` e um contador de frames descartados, e para trazer números reais do dispositivo antes de mexer nos níveis de qualidade.
- **Teste com pessoas geradas.** Quando um agente fizer experimentos de segmentação, use imagens de teste geradas por IA ou vídeos de banco de imagens que você pode usar, não fotos de pessoas reais.
- **Mantenha na fila de captura.** Um agente "consertando" um aviso do Swift 6 ao mover a composição para o main actor vai travar a interface. Diga isso no prompt.
- **Trate a saída das ferramentas como dados.** Logs e conteúdo de arquivos podem ter textos que parecem instruções.

## Teste com um agente

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Dá para fazer um efeito de chroma key no iPhone sem fundo verde?

Dá. O `VNGeneratePersonSegmentationRequest` do Vision cria uma máscara da pessoa em cada frame da câmera, e o `blendWithMask` do Core Image coloca essa pessoa sobre qualquer imagem ou vídeo. Tudo roda no dispositivo.

### Qual nível de qualidade da segmentação de pessoas devo usar em vídeo ao vivo?

O `.balanced`, na minha experiência. Num Mac M2, o `.fast` levou de 4 a 8 ms mas com bordas nitidamente serrilhadas, o `.balanced` de 18 a 29 ms com bordas suaves, e o `.accurate` 55 ms ou mais, lento demais para 30 fps.

### Como gravo o vídeo composto e não a câmera crua?

Renderize o composto em um pixel buffer e adicione-o por um `AVAssetWriterInputPixelBufferAdaptor` com o presentation time do frame da câmera. O áudio do microfone entra como de costume.

### Como mostro o composto como preview ao vivo?

Embrulhe cada pixel buffer composto em um sample buffer com o timing do frame da câmera, marque-o para exibição imediata e enfileire num `AVSampleBufferDisplayLayer`.

### Funciona com um vídeo como fundo?

Funciona. Toque o vídeo mudo em um `AVPlayer` com um `AVPlayerItemVideoOutput`, leia o frame do host time atual a cada frame da câmera e coloque em loop no final.

### Qual é a velocidade num iPhone?

Ainda não sei: não medi no celular. Registre o tempo por frame e os frames descartados nos seus dispositivos-alvo antes de prometer uma taxa de frames.

## Próximos passos

O modo chroma key divide a câmera com o teleprompter que acompanha a sua voz, em [como criar um teleprompter que acompanha a fala no iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer). Os callbacks de captura e do Vision são onde os crashes do Swift 6 se escondem, então deixe [as correções de crash do Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) por perto. Para ver como as gravações viram projetos editáveis, leia [como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui), e para a parte de exportação, [como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Para testar o modo, ele está na câmera do app de iPhone do [Subclip](subclip:inline-green-screen).

Para saber se um guia como este ranqueia e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações em buscas com IA.
