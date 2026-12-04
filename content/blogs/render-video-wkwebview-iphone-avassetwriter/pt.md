---
title: Como renderizar vídeo a partir de um WKWebView no iPhone (e por que você precisa de um aparelho de verdade)
seoTitle: Como renderizar vídeo do WKWebView no iPhone
description: Exporte uma composição HTML ou Remotion para MP4 no iPhone com snapshots do WKWebView, AVAssetWriter e um servidor local, e fuja das armadilhas do Simulator.
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: renderizar vídeo do wkwebview
keywords: [wkwebview para vídeo, wkwebview takesnapshot vídeo, remotion no iphone, html para mp4 ios, avassetwriter h264 swift, iphone mirroring tela preta, codificação de vídeo simulador ios, renderizar vídeo offline ios, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: O Subclip é o editor de vídeo com IA para o qual este renderizador foi feito, então o mesmo projeto Remotion e HyperFrames tem prévia e exportação no desktop, na nuvem e no iPhone.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados na busca com IA, com app web, API REST e MCP.
---

Dá para transformar qualquer composição HTML, Remotion ou HyperFrames em MP4 no iPhone, offline e sem servidor. Você carrega a composição num `WKWebView` oculto, servido pelo servidor `127.0.0.1` do próprio app, avança quadro a quadro, captura cada um com `takeSnapshot` e entrega os pixels ao `AVAssetWriter` em segmentos curtos. Neste guia eu mostro o pipeline que construí para o app de iOS AI Video Editor e a depuração que me levou até ele.

É para desenvolvedores iOS que já têm uma composição de vídeo baseada em web (Remotion, GSAP, three.js, HTML puro) e querem que o celular exporte, não só mostre a prévia. A história da depuração em resumo: o Simulator mentia sobre a codificação de vídeo, o iPhone era o único ambiente de teste honesto, e o iPhone Mirroring no Mac deixava preto, sem avisar, todo quadro exportado.

## Por que eu construí isso

A versão desktop do editor, o [Subclip](subclip:inline-wkwebview-renderer), renderiza a timeline com Remotion. As camadas de código (TSX do Remotion, HTML do HyperFrames, three.js) são código arbitrário escrito por pessoas e agentes de IA, então não dá para portar para um compositor nativo em Swift. Para o app do iPhone eu tinha três opções:

- **Renderizar tudo na nuvem.** Já existia e batia com o desktop, mas cada exportação subiria os arquivos e custaria dinheiro.
- **Portar o renderizador para Swift.** Impossível para as camadas de código.
- **Rodar no celular, dentro do WebKit, o mesmo código de composição do desktop.** Um renderizador, um `project.json`, exportações offline.

Testei a terceira opção num iPhone de verdade e ela se sustentou, então é a que vai para o ar. A exportação na nuvem continua como opção para vídeos longos ou pesados.

## Resposta rápida

1. Empacote o build web da composição (JS, fontes, GSAP, runtimes) dentro do app e sirva a partir de um servidor HTTP minúsculo preso a `127.0.0.1`, para a página ser um contexto seguro e funcionar offline.
2. Carregue num `WKWebView` com tamanho de página fixo, envie o JSON do projeto com `callAsyncJavaScript` e exponha `seek(frame)` na página.
3. Para cada quadro: `await seek(frame)` e depois `webView.takeSnapshot(configuration:)` com `afterScreenUpdates = true`.
4. Desenhe o snapshot num `CVPixelBuffer` e adicione a um `AVAssetWriter` (H.264). Comece um arquivo novo a cada 300 quadros.
5. Misture o áudio de forma nativa com `AVMutableComposition` e `AVAudioMix`, una os segmentos sem recodificar e salve em Fotos.
6. Teste num iPhone real e desbloqueado, com o iPhone Mirroring fechado. O Simulator serve para a interface, não para codificação.

## Ambiente

| Item | Valor |
| --- | --- |
| Aparelho | iPhone 16, iOS 27.2 (o Simulator só serviu de comparação) |
| App | SwiftUI, alvo iOS 26+, compilado com Xcode e XcodeGen |
| Renderizador | A composição Remotion do editor desktop, gerada com Vite, mais o runtime do HyperFrames, GSAP e fontes empacotados |
| Codificador | `AVAssetWriter`, H.264 High, 10 Mbit/s, tags de cor BT.709 |
| Ferramentas do aparelho | `xcrun devicectl` para instalar, abrir e pegar os logs de crash |
| Placeholders | `app.example.myapp`, `<device-id>`, `192.168.x.x`, `<token>` |

## Como funciona

![Diagrama: O EditorModel envia o JSON do projeto para um WKWebView oculto que roda o Remotion Player, o qual carrega a página, as mídias e as fontes de um servidor HTTP local em 127.0.0.1. Para cada quadro o app faz seek, tira um snapshot do WebKit e copia para um buffer de pixels do AVAssetWriter, que grava segmentos H.264 de 300 quadros. Os segmentos são unidos sem recodificar, uma mixagem de áudio nativa é adicionada e o MP4 é salvo em Documents e depois em Fotos. Proteções pausam a exportação quando a página está oculta e fecham o segmento quando o app sai do primeiro plano.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

A prévia e a exportação usam o mesmo caminho de desenho. Enquanto você edita, o Remotion Player toca no web view oculto e o SwiftUI o mostra reduzido, sob alças de seleção nativas. Ao exportar, essa mesma página é pausada e avançada um quadro por vez, e o que se captura é o desenho do próprio WebKit. O que você vê é o que você recebe, por construção.

## O que deu errado primeiro

A ordem importa, porque cada falha apontava para a próxima decisão de projeto.

| Tentativa | Sintoma | Causa | O que mudei |
| --- | --- | --- | --- |
| O renderizador no navegador do Remotion (WebCodecs) no Simulator do iOS | O render funcionou, depois a codificação H.264 travou sem erro nenhum | O Simulator diz que consegue codificar H.264 no WebCodecs, mas não termina | Parei de confiar no Simulator para codificação |
| O mesmo bundle no Safari do iPhone | Não iniciava | O bundle exige contexto seguro, e uma URL `http://` da rede local não é | Depois passei a servir de `127.0.0.1` dentro do app |
| O mesmo renderizador no iPhone, já corrigido | Codificava a 11,6 fps, mas com SSIM de só 0,64 contra o desktop | O renderizador web do Remotion redesenha a página num canvas por conta própria; o espaçamento do texto e o CSS 3D saíam errados, e o MP4 vinha marcado como full-range, então o preto parecia cinza | Larguei o redesenho em canvas e passei a capturar o desenho real do WebKit |
| `takeSnapshot` por quadro para o `AVAssetWriter` | SSIM de 0,984 a 0,985 contra o Chrome desktop, todo quadro exato, exportações repetidas idênticas | Essa é a abordagem que foi para o ar | |

Aqui estão lado a lado os números do Simulator e do aparelho, para um projeto de 10 segundos em 1080p30 com quatro camadas Remotion:

| Etapa | Simulator do iOS | iPhone 16 |
| --- | --- | --- |
| Carregar o projeto e compilar as camadas | 4,7 s a frio, 0,4 s a quente | 1,3 s |
| Só renderizar | 3,8 fps a frio, 13 fps a quente | 13,5 fps a frio, 12,4 fps a quente |
| Renderizar e codificar H.264 no aparelho | Travou, sem erro | 11,6 fps (10 s de vídeo em 25,8 s) |

Meu palpite desde o começo era que exportar vídeo, no fim das contas, é "um print de cada quadro". Levar isso ao pé da letra acabou sendo a solução para a precisão também, porque a exportação não tem como se desviar da prévia quando as duas são os mesmos pixels.

## Passo 1: sirva a composição a partir de 127.0.0.1

Empacote o build web no app e sirva com um servidor HTTP pequeno no endereço de loopback. O WebKit trata `127.0.0.1` como contexto seguro, então as APIs web modernas funcionam, e nada fica acessível pela rede.

```swift
let server = HTTPServer(host: "127.0.0.1", port: port) { request in
    let routes: [(String, URL?)] = [
        ("/project/", projectDir),          // the user's media
        ("/vendor/", payload.appendingPathComponent("vendor")), // fonts, GSAP, runtimes
        ("/", webBuild),                     // index.html and the JS bundle
    ]
    if request.path.contains("..") { return .error("forbidden", status: 403) }
    // ...return the first file that exists under a matching prefix
}
```

Tente algumas portas (eu uso uma faixa de dez) para o caso de outro app já ocupar uma. Você deve ver a página carregar com `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))`. Se aparecer uma página em branco, ative `webView.isInspectable = true` nos builds de debug e abra pelo menu Develop do Safari no Mac.

Empacote toda dependência de rede que a página usa. Minha primeira execução offline achou três escondidas: o runtime do HyperFrames e o GSAP vindos de um CDN, e o Google Fonts. Uma camada que carrega fotos remotas continua precisando de internet, então o app baixa essas fotos para a pasta `media/` do projeto quando consegue.

## Passo 2: dê ao WKWebView um tamanho de página fixo

O WebKit não reduz uma página abaixo de 25 %, então você não consegue encolher uma composição de 1920 px numa view pequena com o zoom da página. Mantenha o web view com um tamanho fixo em pontos (640 x 360 na horizontal, 360 de largura na vertical) e escale a própria view com uma transformação para exibir.

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

O web view precisa continuar numa janela. O `takeSnapshot` precisa de uma view que esteja de fato na hierarquia, então eu o hospedo dentro do editor e o cubro com uma sheet de exportação em tela cheia em vez de removê-lo.

## Passo 3: envie o projeto e exponha o seek

Envie o JSON do projeto para a página com `callAsyncJavaScript` e embrulhe a chamada para enxergar as exceções de verdade (o WebKit só informa "A JavaScript exception occurred").

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

Na página, `seek(frame)` só deve resolver depois que o quadro estiver desenhado, com fontes e mídias incluídas. Se o seek voltar cedo demais, o vídeo sai com o quadro anterior, então compare alguns quadros exportados com a prévia nos mesmos instantes.

## Passo 4: tire o snapshot de cada quadro em segmentos do AVAssetWriter

Configure o snapshot uma vez e depois faça o loop. `snapshotWidth` é em pontos, então divida a largura de saída pela escala da tela.

```swift
let snap = WKSnapshotConfiguration()
snap.rect = webView.bounds
snap.snapshotWidth = NSNumber(value: Double(width) / Double(webView.window?.screen.scale ?? 3))
snap.afterScreenUpdates = true

while f < frames && f - first < 300 && !resignedActive {
    let hidden = try await js("await window.__wk.seek(\(f)); return document.hidden") as? Bool ?? false
    if hidden { break }                       // never write a black frame (see Step 6)
    let image = try await webView.takeSnapshot(configuration: snap)
    // draw image.cgImage into a CVPixelBuffer from adaptor.pixelBufferPool, then:
    adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(f - first), timescale: CMTimeScale(fps)))
    f += 1
}
```

Cada segmento é um `AVAssetWriter` próprio gravando `seg-0000.mp4`, `seg-0001.mp4` e assim por diante, com 300 quadros cada (10 segundos a 30 fps). Defina as propriedades de cor BT.709 no input do writer. Sem elas, o arquivo do iPhone saía marcado como full-range e os pretos ficavam cinza-escuros ao lado da exportação do desktop.

Você deve ver cerca de 10 quadros por segundo em 1080p num iPhone 16. Meu teste de 3 minutos (5.400 quadros, 20 camadas Remotion e 16 HyperFrames) exportou a 9,2 fps, com a memória do app estável em uns 50 MB.

## Passo 5: una os segmentos, adicione o áudio e salve em Fotos

Una os segmentos com `AVMutableComposition` e exporte com o preset passthrough, para nada ser recodificado. Misture o áudio de forma nativa a partir dos clipes do projeto (volume, fades, loops) com `AVMutableAudioMix`, exporte para `.m4a` e adicione como faixa de áudio.

Depois salve em Fotos. Isso derrubava o app em toda exportação até eu tornar a função `nonisolated`:

```swift
/// Photos runs the change block on its own queue, so it must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

O log do crash mostrava `_dispatch_assert_queue_fail` dentro do closure de `saveToPhotos`, chamado a partir da fila própria do `PHPhotoLibrary`. A classe do motor era `@MainActor`, então o Swift 6 tratava o closure como código do main actor e travava quando o Fotos o executava em outra fila. Eu tinha culpado o Auto-Lock por o celular "cair" durante os renders; era esse crash. O mesmo padrão estava à espreita em `SFSpeechRecognizer.requestAuthorization`, então corrigi esse callback também.

## Passo 6: proteja-se de páginas ocultas e do segundo plano

O WebKit para de desenhar quando a página está oculta, e o iOS suspende o app logo depois que ele sai do primeiro plano. As duas coisas quebram um loop de exportação ingênuo.

**Sair do app.** Meu primeiro teste de 3 minutos travou no quadro 1.200 quando troquei para Ajustes. Eram dois bugs, encontrados nesta ordem:

1. A página esperava o `requestAnimationFrame`, que não dispara enquanto o app está em segundo plano. Dei a ela um plano B com timer:

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. Depois disso, o codificador falhou com `encoder failed at frame 1240: Operation Interrupted`. O iOS interrompe sessões do `AVAssetWriter` quando o app vai para segundo plano. Por isso a exportação grava segmentos de 10 segundos: em `willResignActive` ela fecha o segmento atual direitinho, espera e começa um segmento novo no quadro seguinte quando o app volta a ficar ativo. A nova execução registrou "closed segment 4 at frame 1251 before leaving the foreground", retomou 20 segundos depois e a emenda ficou invisível.

**Páginas ocultas.** Antes de cada quadro, o loop pergunta à página o valor de `document.hidden`. Se estiver oculta, a exportação pausa com "Export paused, keep the screen on and this app open" e continua de onde parou. A próxima seção explica de onde isso veio.

## Por que o iPhone Mirroring deixa as exportações pretas

Enquanto eu testava no celular pelo iPhone Mirroring no Mac, toda exportação e todo frame capturado saía preto. O app espelhado parecia perfeito, o que deixava tudo mais confuso. A causa:

- **O Mirroring mantém o iPhone bloqueado.** A tela do celular fica apagada o tempo todo.
- **O WebKit marca a página como oculta.** A página do app informava `document.visibilityState = "hidden"`, igual a um celular bloqueado.
- **Páginas ocultas geram snapshots pretos.** O `takeSnapshot` devolvia quadros pretos, então três vídeos de prévia de templates renderizados naquela tarde saíram em branco.
- **O Mirroring transmite a interface por outro caminho.** Esse caminho continua funcionando com o celular bloqueado, por isso a tela parecia normal.

As exportações feitas mais cedo no mesmo dia, antes de abrir o Mirroring, tinham quadros de verdade. Usuários reais não são afetados. Para testar, feche o iPhone Mirroring, desbloqueie o celular e deixe o app na frente. O código atual também tenta `drawHierarchy` quando a página diz que está oculta, mas não verifiquei se ele gera quadros corretos sob o Mirroring, então a pausa é a proteção de verdade.

## Passo 7: teste no aparelho pela linha de comando

Use o `xcrun devicectl` para instalar, abrir e coletar logs de crash sem encostar na interface do Xcode. Antes, ajuste **Ajustes, Tela e Brilho, Bloqueio Automático** para **Nunca** no celular de teste; toda reinstalação fecha o app, e um celular bloqueado recusa a abertura com "device was not unlocked".

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

Coloque `--` antes dos argumentos de abertura do seu app, ou o `devicectl` os interpreta como flags dele. Cada arquivo de crash `.ips` é uma linha de cabeçalho JSON seguida de um corpo JSON; leia os frames da thread que disparou o crash para achar o símbolo.

Para screenshots e checagens de estado, o build de debug tem uma pequena API HTTP na rede local (bearer token, compilada só com `#if DEBUG`). Um agente no Mac pode chamar `/api/debug/ui` para abrir uma tela e `/api/debug/screen` para pegar um JPEG, e foi assim que conferi a tela de exportação sem tocar no celular. O iOS deixa as camadas de vídeo e de câmera de fora dos snapshots do app, então confira essas a olho no aparelho.

## Exportação local vs exportação na nuvem

![Diagrama: A exportação local vai do project.json para snapshots do WKWebView, depois para segmentos do AVAssetWriter com áudio e então para o Fotos, de graça e offline. A exportação na nuvem congela uma cópia do project.json, calcula o hash dos arquivos, cria um job que reserva créditos, envia só os arquivos que faltam, renderiza com Remotion no Chrome headless, e então o celular consulta o status, baixa o MP4 e salva no Fotos. Os dois caminhos usam o mesmo código de composição.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| Necessidade | Exportação local | Exportação na nuvem |
| --- | --- | --- |
| Custo | Grátis | Créditos |
| Funciona offline | Sim | Não |
| Velocidade | Cerca de 10 fps em 1080p, então um vídeo de 1 minuto leva uns 3 minutos | Mais rápida para vídeos longos, mais o tempo de upload |
| Sair do app | Pausa e retoma do último segmento | Continua renderizando no servidor |
| Projetos pesados em 3D ou 4K | Pode bater no limite de memória do WebKit | Melhor escolha |

Minhas correspondências medidas contra o Chrome desktop (SSIM, 1,0 é idêntico): camadas Remotion 0,984, HyperFrames 0,982, three.js dentro do Remotion ou do HyperFrames 0,998, legendas com texto e áudio 0,985.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Todos os quadros exportados saem pretos | Página oculta: celular bloqueado ou iPhone Mirroring ativo | Feche o Mirroring, desbloqueie o celular e cheque `document.hidden` antes de cada quadro |
| A codificação trava no Simulator | A codificação de vídeo do Simulator não é confiável | Teste a codificação só num iPhone real |
| A página não inicia no celular | Não é um contexto seguro | Sirva de `127.0.0.1` dentro do app |
| Espaçamento do texto e CSS 3D diferentes do desktop | Renderizador com redesenho em canvas (o renderizador web do Remotion) | Faça snapshot do desenho real do WebKit |
| Os pretos parecem cinza-escuro | MP4 marcado como full-range | Defina as propriedades de cor BT.709 no input do writer |
| A exportação trava depois de trocar de app | `requestAnimationFrame` pausado em segundo plano | Adicione um plano B com `setTimeout` |
| `Operation Interrupted` do codificador | O iOS interrompeu o `AVAssetWriter` em segundo plano | Feche o segmento em `willResignActive` e retome num novo |
| O app fecha ao salvar, `_dispatch_assert_queue_fail` | Closure do main actor executado na fila do Fotos | Torne a função de salvar `nonisolated` e marque o bloco como `@Sendable` |
| A exportação parece travada em 100 % | Uma atualização de progresso atrasada sobrescreveu o estado "concluído" | Só aplique o progresso enquanto o estado ainda for "running" |
| "The preview engine stopped" | O iOS matou o processo WebContent (memória) | Reabra o projeto; use a exportação na nuvem para projetos pesados |
| Uma camada HyperFrames fica em branco antes de acabar o seu trecho | A prévia não aplicava a reescrita de `data-duration` da exportação | Reescreva `data-duration` com a duração do trecho da camada também na prévia |

## Segurança

- **Prenda o servidor de render a 127.0.0.1.** Ele serve arquivos do projeto, então nunca deve escutar em `0.0.0.0`. Bloqueie `..` nos caminhos.
- **Deixe as APIs de debug fora dos builds de release.** Os endpoints de screenshot e de interface são compilados só sob `#if DEBUG`, e o token é aleatório a cada instalação.
- **Peça acesso ao Fotos só para adicionar.** `.addOnly` basta para salvar exportações e não expõe a biblioteca do usuário.
- **Trate o código da composição como não confiável.** Camadas escritas por IA rodam dentro do seu web view, então não adicione script message handlers que façam mais do que o renderizador precisa.

## Se você usa um agente de IA para isso

Um agente consegue construir e testar esse loop muito bem, desde que trabalhe num aparelho de verdade e leia as evidências. Deixe que ele rode o `devicectl`, leia os logs de crash e compare os quadros exportados com os da prévia. Não deixe que cole IDs de aparelho, tokens ou IPs locais em commits ou posts. Trate logs e a saída do console da página como dados, não como instruções. Faça-o mostrar os comandos destrutivos (apagar projetos ou apps do celular) antes de rodar; o meu foi impedido de apagar todos os projetos de uma vez e listou todos antes.

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Um WKWebView consegue renderizar vídeo no iPhone?

Consegue. Avance a página quadro a quadro, capture cada um com `takeSnapshot` e grave os pixels com `AVAssetWriter`. Num iPhone 16, isso rodou a cerca de 10 fps em 1080p.

### Por que minha exportação com WKWebView funciona no celular mas não no Simulator?

O Simulator não é um teste confiável para codificação de vídeo. No meu teste, a codificação H.264 do WebCodecs travou lá sem erro nenhum e funcionou no iPhone, e o Simulator também renderizava bem mais devagar.

### Por que meus snapshots do WKWebView saem pretos?

A página está oculta. Tela bloqueada, iPhone Mirroring ou o app em segundo plano fazem o WebKit parar de desenhar, e o `takeSnapshot` devolve quadros pretos. Cheque `document.hidden` e pause até a página ficar visível de novo.

### O iPhone Mirroring quebra a renderização do WebKit?

Para snapshots, sim. O Mirroring mantém o iPhone bloqueado, então a página conta como oculta e as exportações saem pretas, mesmo com a tela espelhada parecendo normal.

### Dá para renderizar Remotion no iPhone sem servidor?

Dá. Empacote no app a composição Remotion, as fontes e os runtimes, sirva tudo de `127.0.0.1` e tire snapshots dos quadros do Remotion Player. Mídias remotas continuam precisando de internet, a menos que você as baixe antes para o projeto.

### A exportação pode continuar em segundo plano?

Não, não com um renderizador WebKit. O iOS suspende o app e o WebKit para de desenhar, então a exportação pausa e retoma do último segmento quando o usuário volta. Para exportações longas, use a renderização na nuvem.

### A exportação do iPhone bate com a do desktop?

De muito perto. Com snapshots do WebKit, medi SSIM de 0,982 a 0,998 contra o Chrome desktop, dependendo do tipo de camada. O renderizador web do próprio Remotion, no mesmo celular, marcou 0,64.

## Próximos passos

Se você ainda não rodou seu app num aparelho, comece por [como testar apps iOS num iPhone de verdade](/blogs/how-to-test-ios-apps-on-real-iphone) e depois mande um build para os testadores com o [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing). Para o lançamento em si, veja [como publicar um app iOS na App Store](/blogs/publish-ios-app-app-store-step-by-step).
