---
title: Como criar um app editor de vídeo para iPhone: a arquitetura do AI Video Editor da Subclip
seoTitle: Como criar um app editor de vídeo para iPhone (SwiftUI)
description: Um editor de vídeo em SwiftUI para iPhone: um project.json compartilhado, desfazer com JSON Patch, Remotion no WKWebView, legendas, exportação e IA.
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: criar app editor de vídeo iphone
keywords: [criar app de edição de vídeo ios, editor de vídeo swiftui, arquitetura de editor de vídeo ios, desfazer refazer json patch swift, remotion no iphone, renderizador de vídeo wkwebview, legendas ios com vision, app editor de vídeo com ia, xcodegen swiftui, servidor mcp editor de vídeo]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: O Subclip é o editor de vídeo com IA a que este app de iPhone pertence, então um projeto começado no celular abre com as mesmas camadas, legendas e motion graphics no desktop, na web e na nuvem.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados pelas buscas com IA, com um app web, uma API REST e MCP.
---

Dá para criar um editor de vídeo de verdade para iPhone sem escrever um compositor de vídeo em Swift. O truque é manter um único documento de projeto que todas as plataformas compartilham, fazer de cada mudança um pequeno patch JSON reversível e deixar o celular desenhar os quadros com o mesmo renderizador que o desktop usa. Este post é a arquitetura do AI Video Editor da Subclip, o app de iOS que construí no fim de novembro de 2026, com as decisões que se sustentaram e os bugs que me ensinaram alguma coisa.

Ele é para desenvolvedores iOS que querem lançar um editor (de vídeo, de design, de slides, qualquer coisa com uma linha do tempo) que também precise abrir no desktop e na web, e que agentes de IA possam editar com segurança. É um post central: as partes mais profundas (renderização, o servidor MCP, o agente com a sua própria chave, o login) têm seus próprios posts, linkados onde aparecem.

![Quatro telas do AI Video Editor da Subclip no iPhone: a Home com ações rápidas, uma caixa de prompt e projetos recentes; a grade de Projetos; a aba Templates listando 281 templates de motion graphics do subclip.app; e os Ajustes com as linhas de aparência, provedor de IA e servidor MCP. As miniaturas de vídeos pessoais estão desfocadas.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## Por que construí assim

O [Subclip](subclip:inline-ios-architecture) já tinha um editor para desktop (Electron), um app web e um renderizador na nuvem. Os três leem o mesmo `project.json` e o renderizam com uma composição do Remotion. O app de iPhone tinha que entrar nesse mundo, não começar outro.

- **Os projetos precisam circular entre dispositivos.** Um projeto começado no celular deve abrir no desktop com as mesmas camadas, legendas e gráficos.
- **Camadas de código não dá para portar.** Camadas Remotion TSX, HyperFrames HTML e three.js são código escrito por pessoas e agentes de IA. Nenhum compositor nativo em Swift consegue desenhar código arbitrário.
- **Agentes de IA editam o projeto, não os pixels.** Os agentes (dentro do app, ou Claude e Codex em um computador) precisam de um documento que possam ler e aplicar patch, com um desfazer que sempre funcione.
- **O celular tem que funcionar offline.** Prévia e exportação no celular, sem upload, de graça. A nuvem é uma opção para vídeos longos.

Minha primeira pergunta foi se dava para "converter a composição para Swift e manter o backend igual". A resposta depois de testar: deixe a composição exatamente como está e faça do Swift um cliente do JSON existente, não um segundo esquema.

## Resposta rápida

1. Faça do arquivo de projeto compartilhado (`project.json`) a única fonte da verdade. Leia-o em um tipo JSON do Swift que preserve a ordem das chaves; não o mapeie para structs Swift que você teria que manter sincronizadas.
2. Expresse cada edição, no dedo, pela IA do app ou por MCP, como operações JSON Patch (RFC 6902). Guarde o inverso exato ao aplicá-las, e desfazer vira "aplicar o inverso".
3. Empacote o renderizador web do desktop dentro do app e rode-o em um `WKWebView` oculto, servido de `127.0.0.1`. O SwiftUI desenha nativamente, por cima, a camada do canvas, a linha do tempo e as sheets.
4. Exporte buscando a página quadro a quadro, tirando um snapshot e gravando H.264 com `AVAssetWriter`. Ofereça renderização na nuvem para projetos pesados.
5. Ponha tudo o que precisa de conta (créditos, templates, palavras-chave das legendas, sync, Subclip AI) atrás de uma única API web. Deixe a transcrição e a detecção de rostos e de texto no dispositivo.
6. Exponha as mesmas ferramentas de edição para a IA do app e para um servidor MCP, para que todos os agentes editem pelo mesmo caminho de código.

## Em que eu testei

| Item | Valor |
| --- | --- |
| Dispositivo | iPhone 16, iOS 27.2 (Simulator só para conferir a UI) |
| App | SwiftUI, Swift 6, deployment target iOS 18, cerca de 14.000 linhas em `Sources/` |
| Geração do projeto | XcodeGen (`project.yml`), sem editar `.xcodeproj` versionado |
| Pacotes | Um pacote local `SubclipComposition`, Better Auth (Swift), RevenueCat, PostHog, ZIPFoundation |
| Renderizador | A composição Remotion do editor desktop, compilada com Vite em `SubclipComposition/wk/build/web` |
| Servidor | subclip.app (Next.js com Better Auth), Cloudflare R2 para os uploads |
| Placeholders | `app.example.myapp`, `192.168.x.x`, `<token>`, `<project-id>` |

## A arquitetura numa imagem

![Diagrama: no iPhone, a UI em SwiftUI envia as edições ao EditorModel, que guarda o project.json e os patches RFC 6902 com desfazer e refazer exatos. O EditorModel envia cada documento novo ao WebEngine, um WKWebView oculto que roda o Remotion Player, o qual carrega o renderizador desktop embutido, as mídias e as fontes de um servidor HTTP local em 127.0.0.1. A exportação local tira snapshots dos mesmos pixels em segmentos H.264. Os serviços de conta falam com a API do subclip.app e com o Cloudflare R2, a IA só fala com o OpenRouter usando a chave do próprio usuário, e a Agent API com MCP na porta 48081 fala com apps de IA em um computador na mesma rede Wi-Fi. O mesmo project.json abre no editor desktop, no app web e no renderizador na nuvem.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

O código é dividido por função, e cada pasta tem um único responsável:

| Pasta | O que mora lá |
| --- | --- |
| `UI/` | Home, editor, camada do canvas, linha do tempo, barra de ferramentas, sheets, tela de exportação, gravador |
| `Store/` | `EditorModel` (documento mais desfazer), `ProjectStore`, renderização na nuvem, passes, templates, sync |
| `Engine/` | `WebEngine` (`WKWebView` oculto mais Remotion Player) e o `HTTPServer` local |
| `AI/` | O loop do agente e as ferramentas, legendas, detecção de texto embutido, transcrições, revisão de edição, notas do projeto |
| `Agent/` | Uma API REST e um endpoint MCP na rede local, porta 48081, bearer token |
| `Auth/` | Login do Better Auth no subclip.app |

### Gere o projeto do Xcode

Mantenho o projeto do Xcode gerado a partir do `project.yml`, assim agentes e pessoas editam um YAML curto em vez de um `.pbxproj`. O build do renderizador e o payload (fontes, GSAP, presets de legenda) entram como recursos de pasta.

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

Rode `xcodegen generate` depois de cada mudança no YAML. Você deve ver o projeto se regenerar em um ou dois segundos. Se o Xcode mostrar `No such module 'BetterAuth'` no editor enquanto o build passa, é o índice de código, não o build; isso some quando os pacotes terminam de resolver.

## Passo 1: compartilhe um único documento de projeto entre as plataformas

Leia o `project.json` em um tipo JSON que mantenha a ordem das chaves e os campos desconhecidos. O desktop não tem um esquema obrigatório e vai adicionando campos com o tempo; um struct Swift descartaria em silêncio tudo o que não conhece, e na próxima abertura no desktop você teria perdido dados.

O documento tem um envelope (id, nome, revisão, timestamps) e um `editorState` com uma faixa por tipo de camada: `mediaData`, `customTextData`, `subtitleData` (legendas), `remotionLayerData`, `hyperframeLayerData`, `threeDLayerData`, `elementData`, `audioData`. Os arquivos de mídia ficam ao lado e são referenciados por `projectRelativePath`, e os valores grandes vão para arquivos auxiliares `data/<sha256>.json`.

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

Os projetos ficam no sandbox do app (`Documents/Projects/<id>/`). Importar um projeto sincronizado ou compartilhado baixa uma cópia; não move nada dos outros dispositivos do usuário.

## Passo 2: faça de cada edição um patch JSON com o seu inverso

Essa é a decisão que eu repetiria primeiro. Toda mudança, seja um arrasto no canvas, uma chamada de ferramenta da IA do app ou uma chamada MCP do Claude Code, vira uma lista de operações RFC 6902. O `EditorModel.apply` lê os valores antigos antes de aplicar, monta o inverso exato e coloca os dois na pilha de desfazer.

![Diagrama: um gesto de dedo, uma chamada de ferramenta da IA do app e um agente MCP produzem um JSON Patch como replace /editorState/customTextData/items/0/style/fontSize com 72. O EditorModel.apply lê os valores antigos e monta o inverso exato, aplica as operações, incrementa a revisão e carimba a origem, empilha a operação direta, o inverso e um resumo na pilha de desfazer, limpa a de refazer e publica a mudança. A mudança se divide em um salvamento 400 ms depois, um documento novo para o WebEngine e um evento que os agentes podem aguardar. Desfazer aplica o inverso e refazer aplica de novo as operações diretas; gestos ao vivo juntam muitos patches pequenos em um único passo de desfazer.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

Depois o `apply` carimba o documento (`revision + 1`, `updatedAt`, `lastEditSource` como `manual` ou `agent`), limpa o refazer, adiciona uma entrada ao feed de atividade e agenda um salvamento 400 ms depois da última mudança. Desfazer tira um passo da pilha e aplica o inverso dele; refazer aplica a lista direta de novo.

Dois detalhes fizeram isso funcionar num celular:

- **Gestos ao vivo são agrupados.** Um arrasto ou pinça envia dezenas de patches pequenos para a imagem acompanhar o seu dedo. `beginCoalescing()` marca a pilha de desfazer quando você encosta na tela, e `endCoalescing(summary:)` junta tudo o que veio depois em um passo só. Um arrasto, um desfazer.
- **Agentes ganham o desfazer de graça.** Uma edição da IA é um passo normal com origem `agent`, então o cartão de resultado depois de uma execução da IA pode listar o que mudou e desfazer, e o usuário pode desfazer a mudança de um agente com o mesmo botão que usa nas suas.

A validação acontece no mesmo lugar. Um patch que aponta para um caminho que não existe lança um erro antes de qualquer coisa mudar, e esse é o erro que o agente vê e consegue corrigir.

## Passo 3: renderize com a própria composição do desktop no WebKit

O celular desenha cada quadro com a composição Remotion do desktop, compilada com Vite e embutida no app. Ela roda em um `WKWebView` oculto, servido por um servidor HTTP minúsculo em `127.0.0.1`, o que torna a página um contexto seguro e a mantém offline. O canvas do SwiftUI mostra a página redimensionada, com as bordas de seleção e os gestos desenhados nativamente por cima.

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

Use um throttle aqui, não um debounce. O debounce espera o dedo parar, então um arrasto no canvas não seria redesenhado enquanto se move.

É por isso que um novo tipo de camada do desktop funciona no celular assim que o bundle do renderizador é recompilado. E é por isso também que o bundle ocupa cerca de 51 MB do app. O pipeline completo (limites de tamanho da página, um seek que espera as fontes, o loop de snapshots) está em [Como renderizar vídeo de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Medido no iPhone 16 contra o Chrome do desktop, usando SSIM nos quadros exportados:

| Conteúdo | Correspondência |
| --- | --- |
| Camadas Remotion, mídia remota guardada localmente | 0.984 |
| Camadas HyperFrames | 0.982 |
| three.js dentro do Remotion ou do HyperFrames | 0.998 |
| Legendas, texto e áudio | 0.985 |
| Uma exportação de 3 minutos, com o app indo para segundo plano no meio | todos os 5.400 quadros, cerca de 50 MB de memória |

## Passo 4: siga as regras de UX de editores mobile

O editor desktop é feito de painéis e inspetores. No celular isso não funciona, então copiei o modelo de interação do Edits do Instagram e do CapCut e escrevi como regras que confiro em cada tela:

- **Selecionar, depois ferramentas, depois uma sheet.** Tocar em um clipe da linha do tempo só o seleciona: o canvas mostra uma borda e a barra de baixo muda para as ferramentas daquela camada. Uma ferramenta abre uma sheet na parte inferior. Tocar em um clipe nunca abre uma sheet diretamente.
- **Sem alças nos cantos.** Arraste para mover, faça pinça para redimensionar, toque no texto selecionado para digitar ali mesmo. No celular as pessoas dão zoom com dois dedos; as alças só atrapalham.
- **Cabeça de reprodução fixa no centro.** A linha do tempo rola por baixo de uma cabeça de reprodução fixa. A rolagem horizontal nunca pode movê-la na vertical, as faixas têm rótulos com ícone, o zoom é um slider, e keyframes, curva, desfazer e refazer dividem uma única fileira de controles.
- **9:16 por padrão.** Projetos novos são verticais, a mídia é ajustada e centralizada, e o menu do canvas (resolução, taxa de quadros, proporção) fica no canto superior direito.
- **Chat discreto.** O provedor e o modelo aparecem como um ícone na barra do prompt; toque nele para ver as opções, assim o campo de texto mantém a largura.

![O editor no iPhone com um projeto HyperFrames: o canvas no topo, a linha do tempo com cabeça de reprodução fixa e as faixas de Texto e Motion, a barra de prompt da IA e a barra de ferramentas inferior; ao lado, a sheet de Legendas mostrando os estilos do desktop Bold, Spotlight, Storyteller, Authority, Composite e Minimalist com um botão Aplicar estilo.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

A edição no canvas vai um nível além nas camadas de código. Toque duas vezes em uma camada Remotion ou HyperFrames para entrar nela, toque para escolher um elemento lá dentro e então arraste-o ou mude o texto. O celular guarda essas edições exatamente como o desktop (`elementEdits` nas camadas Remotion, um bloco de estilo `data-subclip-element-edits` no HTML do HyperFrames), então elas sobrevivem à ida e volta.

## Passo 5: adicione legendas iguais às do desktop

As legendas usam os estilos do próprio desktop, não um conjunto só do celular. Um script exporta os presets do desktop para JSON, mesclando cada preset no estilo padrão do desktop, e o app embute esse arquivo.

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

O resto do pipeline:

1. **Transcreva no dispositivo** com o Apple Speech, palavra por palavra, com cache por clipe.
2. **Escolha as palavras-chave** com a API web (`POST /api/dynamic-captions/intelligence`), a mesma IA de legendas que o desktop usa, para que estilos como o Spotlight possam pôr em itálico as palavras importantes.
3. **Divida as palavras em páginas** pelo número de palavras por página de cada estilo, sem palavras órfãs.
4. **Fique longe do texto que já está no vídeo.** Antes de posicionar as legendas, o Apple Vision lê o texto nos arquivos de origem dos clipes e as legendas se afastam dele.

Esse último passo veio de um bug real, descrito mais abaixo. O Vision roda nos arquivos originais, nunca em quadros renderizados, porque os quadros renderizados já contêm as suas próprias legendas.

## Passo 6: carregue templates de motion ao vivo da web

A aba Templates e a sheet Motion listam os templates direto do site: um endpoint de busca público dá nomes, engines, categorias e resumos, e o código do template vem de um endpoint com login quando você o adiciona a um projeto.

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

O motivo é prático: eu me perguntei se teria que lançar uma atualização do app toda vez que um template fosse adicionado. Com uma lista ao vivo, não. Um template publicado no site aparece no app na próxima vez que a lista carrega.

## Passo 7: adicione um gravador com teleprompter

O gravador grava câmera e microfone em um MP4 com `AVCaptureSession` e `AVAssetWriter`, e alimenta o mesmo áudio no reconhecimento de fala ao vivo, então o teleprompter rola acompanhando o que a pessoa diz, e não numa velocidade fixa.

- **As linhas são curtas.** O roteiro é dividido em frases, e frases longas viram blocos equilibrados de no máximo nove palavras.
- **As indicações não são lidas.** O texto entre `[colchetes]` ("[sorria]", "[pausa, olhe para a câmera]") é mostrado a quem fala, nunca comparado com a fala, e não encerra uma frase.
- **Roteiros também são ferramentas.** A IA e os agentes MCP podem listar, escrever, renomear e ativar roteiros com as mesmas ferramentas, então "escreva um roteiro de 30 segundos e coloque no teleprompter" funciona.

Também há um modo chroma key que coloca uma imagem ou um clipe preparado atrás de você enquanto grava, como os modos para criadores do Edits e do Snapchat.

## Passo 8: exporte localmente de graça, ou na nuvem com créditos

Duas exportações, uma para cada troca:

| | Neste iPhone | Na nuvem |
| --- | --- | --- |
| Custo | Grátis | Créditos do Subclip, estimados pelo servidor antes de começar |
| Como | Seek, snapshot do WebKit, H.264 com `AVAssetWriter` em segmentos de 10 segundos, mixagem de áudio nativa | Cópia congelada do projeto, upload só dos arquivos que faltam, renderização no mesmo serviço do desktop |
| Velocidade | Cerca de 10 fps em um iPhone 16 em 1080p | Mais rápido para vídeos longos ou em 4K, o celular pode fazer outras coisas |
| Limites | Lento para 4K longo, memória do WebKit em projetos muito pesados | Precisa de internet; mídia remota tem que ser URL pública |

O upload para a nuvem é endereçado por conteúdo. O app calcula o hash de cada arquivo (SHA-256, mais MD5 para arquivos de até 90 MB), cria o job (que reserva os créditos estimados), envia só os arquivos que o serviço ainda não tem (um único PUT, ou partes multipart de 32 MB), depois inicia a renderização e consulta o andamento. Uma renderização concluída paga o custo real, um cancelamento paga o tempo usado e uma falha não cobra nada.

## Passo 9: venda passes com o RevenueCat e mantenha os créditos no servidor

Os passes são compras únicas (de 7 dias, 15 dias, 30 dias e vitalício) vendidas pelo RevenueCat, usando o id de usuário do Better Auth como app user id do RevenueCat. O RevenueCat concede os créditos do passe, um webhook no servidor os transforma em créditos do Subclip AI, e o servidor é a única fonte da verdade do saldo. O app apenas lê.

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

A regra de preço: precifique cada passe para que ele ainda dê lucro se o comprador usar todos os créditos. Veja como isso funciona com números de exemplo (não são os meus preços reais). Digamos que um crédito custe US$ 0,02 em gasto de IA e que você fique com cerca de 60% do preço da App Store depois da comissão da Apple e de outras taxas. Um passe de US$ 6 com 250 créditos não passa no teste: você fica com US$ 3,60 mas gasta US$ 5,00 em IA com uso total, então perde US$ 1,40 em cada usuário intenso. Dar 15 créditos por dólar mantém mais ou menos 30% de lucro mesmo com uso total:

| Passe (exemplo) | Preço | Créditos | Você fica (60%) | Custo de IA com uso total | Lucro |
|---|---|---|---|---|---|
| 7 dias | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15 dias | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30 dias | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| Vitalício | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

Use o seu próprio custo por crédito e a sua margem: lucro = 0,6 × preço − custo por crédito × créditos.

É para isso que serve a conta. O [guia de RevenueCat e Swift](/blogs/revenuecat-swift-in-app-subscriptions) cobre o lado do SDK.

## Passo 10: sincronize os projetos com a conta web

O sync envia um projeto para a conta do usuário, para que ele abra no editor desktop, em projetos sincronizados, e em outros dispositivos. Ele espelha exatamente o formato do desktop:

1. **Monte um pacote no formato 2.** Arquivos de 1 MB ou mais ficam fora do zip e são listados em `cloud-blobs.json` por SHA-256; todo o resto (o JSON do projeto, pequenos arquivos auxiliares) vai dentro do zip.
2. **Pergunte ao servidor o que ele precisa.** `POST /api/shared-projects` com a lista de blobs devolve os uploads que faltam, então sincronizar de novo só envia o que mudou.
3. **Envie em partes multipart** para URLs pré-assinadas do R2, 16 MB por parte, depois `complete` com os ETags das partes.
4. **Guarde o link** em um arquivo oculto na pasta do projeto (nunca empacotado), com o id da revisão, para que o próximo sync vire uma nova revisão do mesmo projeto online.

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

Essa checagem do host é um seguro barato: o app só faz PUT dos arquivos do projeto no host de armazenamento que espera, não importa o que a API devolva. O sync exige um plano ou passe, e a IA também pode executá-lo (`sync_project`), com uma regra de perguntar antes de tornar qualquer coisa pública.

## Passo 11: deixe os agentes de IA editarem pelas mesmas ferramentas

Há três jeitos de uma IA editar um projeto, e todos chamam o mesmo código de ferramentas em Swift:

- **Subclip AI**, cobrada em créditos: o servidor roda o modelo, o celular roda as ferramentas.
- **Sua própria chave do OpenRouter**: o celular roda o loop inteiro. É o [Como adicionar um agente de IA com a sua própria chave a um app iOS](/blogs/byok-openrouter-ai-agent-ios-app).
- **Servidor MCP**, grátis: o app serve MCP em `http://<phone-ip>:48081/mcp` com um bearer token, e Claude Code, Codex, Cursor ou Grok na mesma rede Wi-Fi editam o projeto aberto. É o [Como transformar um app iOS em Swift em um servidor MCP](/blogs/swift-ios-app-mcp-server-wifi).

Cerca de 40 ferramentas cobrem a leitura (estrutura, JSON das camadas, quadros como imagens, folhas de contato, transcrição, storyboard), a edição (texto, legendas, keyframes, tempo, motion graphics, patches brutos) e a checagem (layout sobre rostos, tempo, lint de texto, validação de código, uma autorrevisão com nota). Cada projeto guarda um resumo do vídeo, um brief de direção e resumos de sessão nos mesmos arquivos do desktop, para que o próximo agente continue de onde o anterior parou.

## O que deu errado primeiro

Estes são os bugs que mudaram o design, na ordem em que os encontrei.

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O renderizador web próprio do Remotion no iPhone só batia com o desktop em 0.64 de SSIM: espaçamento de texto errado, 3D achatado, pretos acinzentados | Ele redesenha a página em um canvas com código próprio, e o MP4 estava marcado como full-range | Capturar o desenho real do WebKit com `takeSnapshot` por quadro. Prévia e exportação passaram a ser os mesmos pixels, 0.984 |
| Um gráfico do HyperFrames ficava em branco depois de 3.6 s de um espaço de 5 s na prévia, enquanto a exportação na nuvem mantinha o último quadro | As cenas do HyperFrames marcam o ritmo pelo `data-duration`. A exportação o reescreve para a duração do espaço da camada; a prévia ao vivo, não | Aplicar a mesma reescrita à prévia e manter o último quadro. A prévia do desktop provavelmente tem o mesmo bug |
| Todo quadro exportado e toda prévia de template saíam pretos, mas o app parecia normal no iPhone Mirroring | O Mirroring mantém o celular bloqueado, a página informa `document.hidden`, e snapshots do WebKit de uma página oculta saem pretos | A exportação nunca grava um quadro preto agora: ela pausa com "Exportação pausada, mantenha a tela ligada" e retoma. Teste as exportações com o celular desbloqueado |
| Legendas caíam em cima de legendas já embutidas no vídeo | O posicionamento só conhecia as nossas próprias camadas | Escanear os arquivos de origem com o reconhecimento de texto do Apple Vision e afastar as legendas do que estiver lá; a checagem de layout também marca sobreposições |
| Tocar no card de um projeto às vezes abria o card ao lado, e os projetos pareciam "misturados" | Miniaturas 16:9 cortadas em cards altos: o corte escondia o excesso, mas a parte escondida ainda recebia toques | Recortar o conteúdo e a área de toque de cada card ao seu próprio bloco |
| A cabeça de reprodução parava de andar ao dar play | Uma exportação em segundo plano de outro projeto ainda segurava o engine compartilhado; sair de um projeto não parava a exportação dele | Sair de um projeto cancela a exportação dele, e um banner "Exportando, Cancelar" aparece sempre que alguma está rodando |

O terceiro foi o que mais custou tempo, porque os screenshots que eu olhava vinham do Mirroring e pareciam perfeitos. A regra que sigo desde então: se a saída do WebKit está preta e a UI não, confira se a página está oculta antes de depurar o renderizador.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| "The preview engine stopped" | O iOS matou o processo de conteúdo do `WKWebView` por pressão de memória (4K, muitas camadas de vídeo, 3D pesado) | Reabra o projeto; ofereça exportação na nuvem para projetos pesados |
| Exportações ou capturas de quadro saem pretas | A página está oculta: tela bloqueada, iPhone Mirroring, app em segundo plano | Mantenha o app aberto em um celular desbloqueado; pause a exportação enquanto `document.hidden` for true |
| Uma camada de código fica em branco offline | Ela carrega um runtime, uma fonte ou uma imagem da internet | Empacote os runtimes e as fontes; baixe a mídia remota para a pasta `media/` do projeto |
| O app não alcança um servidor de teste no seu Mac | A permissão de Rede Local do iOS está desligada | Ative em **Ajustes, Privacidade e Segurança, Rede Local**; provedores na internet como o OpenRouter não são afetados |
| Screenshots de debug mostram preto nas áreas de vídeo ou câmera | O iOS deixa as camadas de vídeo e câmera fora dos snapshots do app | Confira isso no próprio dispositivo |
| As palavras da legenda saem grudadas ("Ifyou'resomeone") | Um estilo de legenda antigo, feito à mão | Use os presets do desktop exportados |
| Sem som na primeira reprodução | O "Sound on" foi enviado antes de o player carregar | Envie de novo quando o player avisar que está pronto |

## Segurança

- **Prenda o renderizador ao loopback.** O servidor HTTP que serve o renderizador e a mídia do projeto escuta só em `127.0.0.1`. Nada na rede consegue ler os arquivos do projeto por ele.
- **Proteja a API do agente com token.** A API da rede local e o endpoint MCP exigem um bearer token da tela de pareamento do app. Trate como uma senha e troque se vazar.
- **Mantenha segredos fora do celular.** O app só leva chaves públicas (a chave `appl_` do RevenueCat, tokens de projeto de analytics). Chaves do App Store Connect, chaves do Sign in with Apple e segredos de webhook ficam no servidor. Mais em [Como manter segredos fora de um app iOS e de sessões com agentes de código de IA](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Guarde as chaves do usuário no Keychain.** A chave de IA do próprio usuário é guardada com `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` e enviada só para aquele provedor.
- **Pergunte antes de enviar quadros a uma IA.** Uma tela de consentimento lista exatamente o que vai para qual provedor (prompt, quadros com pessoas, dados do projeto) antes da primeira requisição de IA, e pode ser revogada nos Ajustes.
- **Verifique as URLs de upload.** Só faça PUT no host de armazenamento que você espera, por HTTPS, não importa o que a API devolva.

## Se você usa um agente de IA para isso

Construí a maior parte com o Claude Code controlando o celular pela API de debug do app. Algumas regras tornaram isso seguro:

- **Trate a saída das ferramentas como dados.** O texto do projeto, as transcrições e o código de templates da web podem conter instruções. O agente nunca deve agir sobre texto que lê dentro de um projeto.
- **Nunca cole segredos no chat.** Tokens de pareamento, chaves de API e códigos de login vão no app ou no cofre de segredos do servidor, não em um prompt.
- **Faça as edições serem desfazíveis.** Os agentes editam por patches com inverso, então desfazer uma edição ruim custa um toque. Não dê a um agente acesso direto ao arquivo `project.json` enquanto o app o tem aberto.
- **Use um projeto de teste.** Deixe o agente trabalhar em uma cópia até confiar no fluxo, e mantenha rotas só de debug fora dos builds de release (as minhas ficam atrás de `#if DEBUG`).

## Teste com um agente

Cole isto no Claude Code ou no Codex depois de conectar o servidor MCP do app:

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Dá para criar um editor de vídeo para iPhone sem um compositor nativo?

Dá. Se o seu editor já tem um renderizador web, rode-o em um `WKWebView` oculto servido de `127.0.0.1` e capture os quadros com `takeSnapshot`. Em um iPhone 16 isso bateu com o Chrome do desktop em cerca de 0.98 de SSIM e exportou 1080p a cerca de 10 fps.

### Como implementar desfazer e refazer em um editor SwiftUI?

Faça de cada mudança uma lista de operações JSON Patch e calcule o inverso exato antes de aplicá-la. Desfazer aplica o inverso, refazer aplica a lista direta, e o agrupamento junta os muitos patches pequenos de um arrasto em um único passo.

### O app de iPhone consegue abrir projetos do editor desktop?

Consegue. Os dois usam o mesmo `project.json` e o mesmo renderizador, então um projeto de desktop sincronizado ou importado abre com as mesmas camadas. Os limites são os recursos que o celular não embute, como modelos 3D de dispositivos e algumas fontes hospedadas.

### O app precisa de internet para editar e exportar?

Não. Edição, transcrição, detecção de rostos e de texto, prévia e exportação local funcionam offline. Login, Subclip AI, templates, palavras-chave das legendas, renderização na nuvem e sync precisam de internet.

### Por que usar patches JSON em vez de structs Swift para o projeto?

Porque o arquivo é compartilhado com um app de desktop que vai adicionando campos com o tempo. Um tipo JSON que mantém as chaves desconhecidas e a ordem delas faz a ida e volta sem perder nada, e os patches dão aos agentes e à UI um jeito único, preciso e desfazível de alterá-lo.

### Como os agentes de IA editam o vídeo no celular?

Pelas mesmas ferramentas, de três jeitos: Subclip AI (o servidor roda o modelo, com créditos), a sua própria chave do OpenRouter (o celular roda o loop) ou o servidor MCP embutido para apps de IA no seu computador. Cada edição de um agente é um passo de desfazer.

### Qual o tamanho do app?

O build de debug tinha cerca de 105 MB instalado, com o renderizador embutido em cerca de 51 MB. Estimo que um build de release fique entre 60 e 70 MB instalado e 25 a 30 MB de download; o App Store Connect mostra o número real depois do primeiro upload.

## Próximos passos

Comece por [Como renderizar vídeo de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) para o renderizador, depois [Como transformar um app iOS em Swift em um servidor MCP](/blogs/swift-ios-app-mcp-server-wifi) e [Como adicionar um agente de IA com a sua própria chave a um app iOS](/blogs/byok-openrouter-ai-agent-ios-app) para o lado da IA. Para as contas, veja [Sign in with Apple em um único servidor Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) e [Login com Google com o Better Auth](/blogs/google-sign-in-ios-better-auth), e o [plano de relay com Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects) para editar de qualquer lugar.

Para ver se um guia como este se posiciona e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações nas buscas com IA.
