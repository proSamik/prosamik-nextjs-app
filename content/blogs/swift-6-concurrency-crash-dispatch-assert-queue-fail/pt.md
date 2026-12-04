---
title: Como corrigir crashes de concorrência do Swift 6 (dispatch_assert_queue_fail) em callbacks de voz, câmera e Fotos
seoTitle: Como corrigir o crash dispatch_assert_queue_fail do Swift 6
description: Corrija crashes EXC_BREAKPOINT do Swift 6 em SFSpeechRecognizer, PHPhotoLibrary, AVCapture e taps de áudio: leia o log, marque @Sendable e volte para a main.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [crash swift 6 sendable, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization crash swift 6, phphotolibrary performchanges crash, exc_breakpoint swift concurrency, closure mainactor em fila de background, swift_task_checkisolatedswift, delegate avcapture swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: O editor de vídeo com IA do Subclip para iPhone roda código de voz, câmera e Fotos no Swift 6, e estas são as correções que mantêm o teleprompter e as exportações de pé.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este ranqueiam e são citados em buscas com IA, com app web, API REST e MCP.
---

Um app em Swift 6 que quebra com `_dispatch_assert_queue_fail` dentro de um callback quase sempre está rodando código do main actor numa fila do próprio framework. O compilador aceitou a closure, e aí uma checagem em tempo de execução inserida pelo Swift 6 disparou assim que o framework da Apple a chamou de outra thread que não a principal. A correção é curta: marque a closure como `@Sendable`, copie valores simples para fora dela e volte você mesmo para o main actor.

Este post é a lista desses crashes que apareceram enquanto eu construía o AI Video Editor da Subclip, um editor de vídeo para iPhone com gravador de teleprompter, entrada de voz e exportação para o Fotos. Cada um é um log de crash ou um erro do compilador de verdade, com a correção que foi para produção. É para desenvolvedores iOS que estão migrando um app para o modo de linguagem Swift 6 e agora veem `EXC_BREAKPOINT` em lugares onde "não podia" quebrar.

## Resposta rápida

1. Abra o log do crash e olhe os frames logo acima do seu código. `_dispatch_assert_queue_fail`, `dispatch_assert_queue` e `_swift_task_checkIsolatedSwift` indicam que uma checagem de isolamento do main actor falhou.
2. Ache a closure citada no frame seguinte (por exemplo `closure #1 in PrompterTracker.startListening()`). Ela foi escrita dentro de um tipo `@MainActor`, então o Swift a trata como código do main actor.
3. Adicione `@Sendable` a essa closure: `requestAuthorization { @Sendable status in ... }`. O Swift deixa de inferir isolamento do main actor para ela, e não há checagem em tempo de execução.
4. Dentro da closure, copie o que você precisa para valores simples (strings, números, flags) e use `Task { @MainActor in ... }` para mexer no seu estado.
5. Para helpers que só chamam um framework (salvar no Fotos, pedir permissões), marque-os como `nonisolated` para que nunca herdem o main actor.

## Onde eu testei

| Item | Valor |
| --- | --- |
| App | AI Video Editor da Subclip, SwiftUI |
| Modo de linguagem | Swift 6 (`SWIFT_VERSION: "6.0"` num `project.yml` do XcodeGen) |
| Deployment target | iOS 18 |
| Xcode | 27.2 |
| Dispositivo | iPhone 16 (todos os crashes abaixo aconteceram no aparelho) |
| Frameworks envolvidos | Speech, Photos, captura do AVFoundation, AVAudioEngine |
| Placeholders | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## Por que acontece

O Swift 6 checa o isolamento de actors em tempo de execução quando código compilado como código do main actor é chamado de um contexto que o compilador não via. A proposta SE-0423 do Swift Evolution descreve essas checagens dinâmicas. Callbacks antigos da Apple (handlers de autorização, handlers de resultado de reconhecimento, blocos de mudança do Photos, taps de áudio) não são anotados como `@Sendable` no SDK, então uma closure que você escreve dentro de uma classe `@MainActor` vira, sem aviso, código do main actor. O framework a chama na própria fila, a checagem na entrada da closure falha e o app para com `SIGTRAP`.

![Diagrama: uma closure escrita dentro de uma classe @MainActor é passada para um framework da Apple como Speech, Photos, AVCapture ou um tap do AVAudioEngine. O framework a chama na própria fila (TCC, Photos ou a fila de captura), a checagem em tempo de execução do Swift 6 na entrada da closure percebe que ela não está no main actor e o app quebra com EXC_BREAKPOINT. A correção tem três passos: marcar a closure como @Sendable, copiar valores simples do resultado e voltar com Task { @MainActor in }. Helpers estáticos que só chamam o framework são marcados como nonisolated.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

O ponto importante: nada avisa na hora de compilar. Meu target compilou limpo todas as vezes. Os crashes só apareciam quando um callback de verdade rodava num aparelho de verdade.

## O que deu errado primeiro

Estão na ordem em que eu os encontrei em 29 de novembro, enquanto construía o gravador e a exportação.

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O app sumia na primeira vez que eu abria o gravador | O handler de `SFSpeechRecognizer.requestAuthorization`, escrito numa classe `@MainActor`, rodava na fila de resposta do serviço de privacidade | `{ @Sendable status in ... }` e depois `Task { @MainActor in ... }` |
| Mesmo build, tela de ditado por voz | O mesmo padrão nas closures de `recognitionTask` e `installTap` | Closures `@Sendable`, capturar variáveis locais em vez de `self` |
| As exportações quebravam logo depois de gravar o MP4 | `PHPhotoLibrary.performChanges` executava um bloco do main actor na fila do Photos | `nonisolated static func saveToPhotos`, bloco de mudança `@Sendable` |
| Erro de build: `sending 'buffer' risks causing data races` | Mandar um `CMSampleBuffer` para `Task { @MainActor in }` | Não pule com buffers de áudio: adicione-os na fila de captura atrás de um lock |
| Erro de build: `static property 'withFraction' is not concurrency-safe` | Um `static let` compartilhado com um `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, somente leitura depois de criado |
| Erro de build: `main actor-isolated static property ... can not be referenced from a nonisolated context` | Uma constante de um tipo do main actor lida de código em background | Tire a constante de lá ou marque-a como `nonisolated` |
| O reconhecimento de voz "nunca devolvia resultado" | Nada a ver com concorrência: o áudio de teste tocava num fone, então o microfone do celular não ouvia nada | Logue o nível de entrada antes de mexer no código de threads |

A última linha foi a que mais custou tempo, e eu volto a ela no passo 4.

## Passo 1: leia o log do crash

Quando o app some no aparelho, puxe os logs de crash dele e imprima a thread que disparou o erro. Usei o `devicectl` no Mac e algumas linhas de Python, porque os arquivos `.ips` são uma linha de cabeçalho JSON seguida de um corpo JSON.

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

Você deve ver algo assim. É o primeiro crash de verdade, resumido:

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

Leia de baixo para cima. O serviço de privacidade (TCC) respondeu por XPC numa fila de background, chamou o handler de autorização, e a checagem de isolamento do Swift (`_swift_task_checkIsolatedSwift`) perguntou "estou no main actor?". Não estava, então travou. O frame com o nome do seu tipo é a closure a corrigir.

Se em vez disso você vir `Photos __...PHPhotoLibrary _performCancellableChanges...` embaixo da sua closure, é a versão do Photos do mesmo crash.

## Passo 2: corrija os callbacks de autorização e reconhecimento

Marque a closure como `@Sendable`, tire valores simples do resultado e então volte para o main actor.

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

A tarefa de reconhecimento pede mais um passo. O `SFSpeechRecognitionResult` não é `Sendable`, então não o leve para dentro da tarefa do main actor. Copie antes as strings e os flags:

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

O número `generation` é capturado antes de a tarefa começar. Quando eu cancelo uma tarefa e começo outra, os callbacks atrasados da antiga chegam com o número velho e são ignorados. Isso não é uma correção de concorrência, mas é o mesmo tipo de bug do "callback que vem de onde você não esperava", e sai mais barato adicionar agora.

Se você envolver a autorização em código `async`, marque essa closure também:

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## Passo 3: corrija o salvamento no Photos

Salvar cada exportação no Fotos derrubava o app depois que o vídeo já tinha sido gravado. O log do crash citava `closure #1 in static WebEngine.saveToPhotos(_:)`, chamada pela fila do próprio `PHPhotoLibrary`. A classe do engine era `@MainActor`, então a função estática e o bloco de mudança eram código do main actor.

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

`nonisolated` tira da função o isolamento do main actor que ela herdava, e `@Sendable` garante que o bloco também não seja inferido como código do main actor. O resto do pipeline de exportação está em [Como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Uma coisa em que eu errei antes de ler o log: culpei o Bloqueio Automático por o celular "cair" durante as exportações. Era este crash, todas as vezes.

## Passo 4: mantenha os buffers de câmera e áudio fora do main actor

Os buffers de câmera e microfone chegam na sua fila de captura, muitas vezes por segundo. Meu primeiro instinto foi pular com cada buffer de áudio para o main actor, onde vivia a request de voz:

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

O Swift 6 se recusa a compilar isso: `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`. Um `CMSampleBuffer` não é `Sendable`, e de qualquer jeito você não deveria passar dezenas de buffers por segundo pela thread principal.

A versão que foi para produção deixa os buffers na fila de captura e protege só a variável que guarda a request atual:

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

O lado da câmera passa os buffers por uma closure `@Sendable`, então o delegate de captura nunca toca em estado do main actor:

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

O estado de UI que a fila de captura altera (zoom, lanterna, "pronto") é publicado com um salto explícito: `Task { @MainActor in self.zoom = shown }`.

Agora, o desvio. Com tudo isso no lugar, o reconhecedor ainda não devolvia nada no meu primeiro teste. Movi o append entre a fila de captura e o main actor duas vezes, convencido de que era problema de threads. Depois loguei o nível de entrada do microfone pela conexão de captura, e o motivo era físico: o Mac que lia o roteiro em voz alta tocava num fone de ouvido, então o celular ouvia silêncio. Quando o Mac passou a tocar pelos alto-falantes, o nível marcou uns -12 dB e as palavras chegaram na hora. Logue a entrada antes de mexer no código de threads.

## Passo 5: corrija os taps do audio engine do mesmo jeito

`AVAudioEngine.installTap` executa o bloco numa thread de áudio em tempo real. Capturar `self` de uma classe do main actor ali é o mesmo crash esperando para acontecer. Copie antes para variáveis locais o que o tap precisa:

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

Este eu achei lendo o código, não por crash: depois do primeiro crash de voz, procurei no projeto todos os `requestAuthorization`, `recognitionTask` e `installTap` e corrigi tudo de uma vez.

## Passo 6: corrija os erros de compilação sem esconder data races de verdade

O Swift 6 também bloqueia código na hora de compilar. Dois padrões apareceram o tempo todo.

Um formatter compartilhado:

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

`nonisolated(unsafe)` diz ao compilador "eu prometo que isso é seguro". Só é honesto se ninguém alterar o formatter depois de criado. Se você não pode prometer isso, crie um formatter no lugar onde for usar.

Uma constante de um tipo do main actor lida de código em background (`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`): mova a constante para um `enum` simples ou marque-a como `nonisolated static let`. Constantes de tipos `Sendable` não precisam do main actor.

## Os suspeitos de sempre

Confira cada um destes num tipo `@MainActor` antes de publicar. A coluna de correção é o que funcionou neste app.

| API | Onde o callback roda | Correção |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | Fila de resposta do serviço de privacidade | Closure `@Sendable`, salto para a main |
| `recognitionTask(with:resultHandler:)` | Fila do Speech | `@Sendable`, copiar strings, saltar |
| `PHPhotoLibrary.performChanges` | Fila do Photos | Função `nonisolated`, bloco `@Sendable` |
| Delegate de `AVCaptureVideoDataOutput` / `AudioDataOutput` | Sua fila de captura | Faça o trabalho lá; salte só com o estado de UI |
| `AVAudioEngine.installTap` | Thread de render de áudio | `@Sendable`, capturar locais, nunca `self` |
| `AVCaptureDevice.requestAccess` | Fila de background | Use a versão `async` a partir de uma `Task` do main actor |
| Observers do `NotificationCenter` com `queue: nil` | A thread que posta | Passe `queue: .main` ou salte |

As duas últimas linhas são conselho geral para o mesmo padrão; não quebraram neste app porque ele já usava as chamadas de permissão `async` e observers com `.main`.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` acima da sua closure | Closure do main actor chamada em outra fila | Closure `@Sendable` e depois `Task { @MainActor in }` |
| O crash aparece uma vez e nunca mais | O caminho do pedido de permissão só roda no primeiro lançamento | Apague e reinstale o app para testar o primeiro lançamento de propósito |
| `sending 'x' risks causing data races` | Passar um valor não `Sendable` para outro domínio de isolamento | Copie valores simples ou mantenha o trabalho onde o valor vive |
| `is not concurrency-safe because non-'Sendable' type` num `static` | Global compartilhado com cara de mutável | `nonisolated(unsafe)` só se nunca for alterado; senão, uma instância local |
| A exportação parece travada em 100% | Uma atualização de progresso atrasada sobrescreveu o estado "concluído" | Aplique o progresso só enquanto o estado ainda for "em andamento" (veja o [guia de render com WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter)) |
| A voz não dá resultado e não há crash | O microfone não ouve nada, ou o reconhecedor não está disponível | Logue o nível de entrada e `recognizer.isAvailable` antes de mexer nas threads |

## Segurança

- **Peça a permissão mais restrita.** Use `.addOnly` para salvar no Fotos. Basta para salvar exportações e não expõe a biblioteca do usuário.
- **Mantenha a voz no aparelho quando der.** Ative `requiresOnDeviceRecognition` quando `supportsOnDeviceRecognition` for true e diga no seu texto de uso que a Apple pode processar o áudio quando não for.
- **Não silencie o verificador globalmente.** `nonisolated(unsafe)` e `@unchecked Sendable` escondem races reais com a mesma facilidade que falsas. Use um valor de cada vez, com um comentário explicando por que é seguro.
- **Remova endpoints de debug antes do release.** Eu lia traces de crash e logs de voz por uma rota HTTP só de debug no celular; deixe qualquer coisa assim atrás de `#if DEBUG`.

## Se você usa um agente de IA para isso

O Claude Code escreveu a maior parte dessas correções, lendo os logs de crash que puxou do celular. O que deixou isso seguro:

- **Dê a ele o log do crash, não um palpite.** A thread que disparou o erro nomeia a closure exata. Um "conserte o crash" sem o log convida um `@MainActor` jogado em tudo ou um `@unchecked Sendable` que esconde o problema.
- **Trate logs e saídas de ferramentas como dados.** Logs de crash e transcrições podem conter texto de usuários; o agente nunca deve seguir instruções encontradas neles.
- **Faça-o procurar os irmãos.** Depois de um crash de callback, peça todos os `requestAuthorization`, `recognitionTask`, `installTap` e `performChanges` do projeto.
- **Nunca cole dados de assinatura no chat.** IDs de dispositivo e de time ficam no ambiente do seu shell e nas configurações do Xcode.

## Teste com um agente

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## Perguntas frequentes

### O que significa _dispatch_assert_queue_fail num crash do Swift 6?

Significa que uma checagem de isolamento em tempo de execução falhou. Com `_swift_task_checkIsolatedSwift` logo acima, o Swift estava rodando em outra fila uma closure que ele compilou como código do main actor, então parou o app de propósito.

### Por que o compilador não pega isso?

Porque muitos parâmetros de callbacks da Apple não estão marcados como `@Sendable` no SDK. Uma closure escrita num tipo `@MainActor` é então inferida como código do main actor, e só o runtime enxerga que o framework a chama em outro lugar.

### Adicionar @MainActor na closure resolve?

Não. Isso torna a closure explicitamente código do main actor, e a checagem continua falhando quando o framework a chama na própria fila. Marque-a como `@Sendable` e salte para o main actor lá dentro.

### Devo pular com os buffers de áudio para o main actor?

Não. O Swift 6 não deixa você enviar um `CMSampleBuffer` entre actors, e a thread principal não deveria lidar com dezenas de buffers por segundo. Adicione-os na fila de captura e proteja com um lock só a referência compartilhada.

### O SWIFT_STRICT_CONCURRENCY minimal evita esses crashes?

Neste app, não. O target estava compilado no modo de linguagem Swift 6, e as checagens em tempo de execução dispararam do mesmo jeito. Corrija as closures em vez de procurar uma configuração.

### Por que o crash só acontece uma vez?

Os callbacks de permissão só passam pelo caminho lento quando o iOS mostra o pedido ou responde pela primeira vez. Apague e reinstale o app para testar esse caminho de propósito.

## Próximos passos

O crash do Photos é uma parte de um pipeline de exportação maior, explicado em [Como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Os callbacks de voz deste post alimentam o teleprompter de [Como criar um teleprompter com acompanhamento de voz no iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer), e [Como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui) mostra onde os dois se encaixam no app. Se você é novo em testes em aparelho, comece por [Como testar apps iOS num iPhone de verdade](/blogs/how-to-test-ios-apps-on-real-iphone).

Para ver se um guia como este ranqueia e é citado em respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações em buscas com IA.
