---
title: Como evitar que as legendas cubram rostos e texto embutido no vídeo com o Apple Vision (e corrigir palavras ouvidas errado com o seu roteiro)
seoTitle: Legendas sem cobrir rostos nem texto do vídeo (Vision)
description: Posicione legendas automáticas longe de rostos e de texto embutido com o Apple Vision, confira o layout e corrija palavras ouvidas errado com seu roteiro.
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: legendas automáticas evitar rosto
keywords: [vision framework reconhecimento de texto vídeo, vndetectfacerectanglesrequest, vnrecognizetextrequest legendas embutidas, legendas automáticas ios swift, posição de legendas e rostos, detectar legendas embutidas, alinhar transcrição ao roteiro, alinhamento lcs de transcrição, sfspeechrecognizer erros de reconhecimento, conferência de layout de legendas]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: O AI Video Editor do Subclip posiciona legendas palavra por palavra com essas checagens no iPhone, usando os mesmos estilos dos editores do Subclip para desktop e web.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este ranqueiam e são citados na busca com IA, com app web, API REST e MCP.
---

Para manter as legendas automáticas longe de rostos e do texto que já está no vídeo, faça duas passadas com o Apple Vision antes de confiar na posição de uma legenda. Leia o texto dos arquivos de vídeo originais com `VNRecognizeTextRequest` e afaste a faixa de legendas dele. Depois, encontre os rostos no quadro renderizado com `VNDetectFaceRectanglesRequest`, aumente cada rosto até virar uma zona de cabeça e pescoço e marque as legendas que cobrirem essa zona. Quanto às palavras, se você tem o roteiro, alinhe a saída do reconhecedor de fala a ele, para a legenda dizer o que você quis dizer, e não o que foi ouvido.

É assim que funcionam as legendas do AI Video Editor by Subclip no iPhone, contado a partir dos bugs que tornaram cada etapa necessária. É para desenvolvedores iOS que fazem legendas automáticas ou qualquer texto sobreposto em vídeo de alguém falando para a câmera.

## Por que eu criei isso

- **O primeiro teste de verdade colocou legendas em cima de legendas.** O clipe que testei já tinha legendas embutidas na imagem, e as novas caíram bem em cima, aos 12 s e aos 25 s.
- **Rosto é onde as pessoas olham.** Uma legenda atravessando o queixo ou a boca é o erro de layout mais comum em vídeo curto, e um agente de IA editando o projeto comete o erro tão fácil quanto uma pessoa.
- **O reconhecimento de fala erra nomes.** "AI Video Editor by Subclip" voltou como "May I video editor bicep clip", e "280" como "2 80". Se o roteiro é conhecido, não há por que mostrar esses erros.

## Resposta rápida

1. Amostre quadros dos **arquivos de origem** (não dos quadros renderizados, que já incluem suas legendas): um a cada 2 segundos, no máximo 24 por clipe, com 720 px no máximo.
2. Rode `VNRecognizeTextRequest` (`.fast`, sem correção de idioma, `minimumTextHeight = 0.02`). Fique com as caixas com confiança de pelo menos 0.4 e dois ou mais caracteres, convertidas para coordenadas do canvas.
3. Só reaja a texto que se repete em pelo menos 25% das amostras, depois teste faixas de legenda a 65%, 80%, 84%, 64%, 58%, 30% e 22% da altura e escolha a que tiver menos conflitos.
4. Depois de escrever as legendas, renderize quadros com 640 px de largura, rode `VNDetectFaceRectanglesRequest` (confiança de pelo menos 0.7, altura do rosto de pelo menos 5% do quadro), aumente cada rosto até uma zona protegida e marque as sobreposições com uma sugestão de lugar livre.
5. Se o roteiro é conhecido, alinhe as palavras reconhecidas às do roteiro com a maior subsequência comum (LCS), mantenha o tempo reconhecido e divida o tempo das palavras sem par entre as vizinhas com par.

## Onde eu testei

| Item | Valor |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Dispositivo | iPhone 16 para os testes de legendas abaixo |
| Vídeos de teste | Um clipe de 44 segundos com legendas embutidas e um clipe de 21 segundos de alguém falando para a câmera |
| Imagens da demo do Vision | Miniaturas de estilos de legenda com criadores gerados por IA, rodadas em um Mac (Apple M2) com as mesmas requisições |
| Código | `BurnedText.swift`, `Captions.swift`, `CaptionPresets.swift`, `EditReview.swift` |

## Como as duas passadas se encaixam

![Diagrama: os arquivos de vídeo de origem alimentam o VNRecognizeTextRequest (fast, sem correção de idioma, altura mínima de texto 0.02, um quadro a cada 2 segundos e no máximo 24 por clipe), que produz detecções de texto embutido com confiança de pelo menos 0.4. O clearCaptionY verifica se o texto aparece em pelo menos 25% das amostras e testa faixas de legenda a 65, 80, 84, 64, 58, 30 e 22 por cento; depois as legendas são escritas como um único patch JSON com uma nota explicando o deslocamento. Separadamente, um quadro renderizado de 640 de largura alimenta o VNDetectFaceRectanglesRequest (confiança de pelo menos 0.7, altura do rosto de pelo menos 5%, zona protegida de cabeça e pescoço), e o check_layout informa legendas sobre rostos e sobre texto embutido, com um lugar livre para onde mover.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

As duas passadas olham imagens diferentes de propósito. O texto embutido vem dos arquivos originais, porque o quadro renderizado já contém suas legendas novas e as encontraria. Os rostos vêm do quadro renderizado, porque é isso que o espectador vê depois de cortes, zooms e camadas.

## Etapa 1: amostre os clipes de origem

Para cada clipe de vídeo na timeline, converta o tempo da timeline em tempo de origem (deslocamento inicial e velocidade de reprodução) e pegue quadros pequenos com `AVAssetImageGenerator`.

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

Rode isso em `Task.detached`, fora do main actor, e guarde o resultado em cache por disposição de clipes (ids dos clipes mais tempos de início e fim). A chave do cache importa: as legendas são reestilizadas e reconferidas muitas vezes, e as imagens de origem não mudam nesse meio-tempo.

## Etapa 2: encontre o texto que já está na imagem

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

Dois detalhes me pegaram. O `boundingBox` do Vision tem a origem no canto inferior esquerdo, então inverta o `y`. E um clipe horizontal em um projeto vertical fica com barras, então passe a caixa pelo ajuste antes de compará-la com as posições das legendas.

Eu só preciso das caixas, não das palavras, por isso a requisição é `.fast` com a correção de idioma desligada. Conferi quanto isso custa em dez miniaturas de estilos de legenda, cada uma com um criador gerado por IA, legendas e um pequeno selo "Made with Subclip.app" embutidos. Mesmas configurações de requisição, em um Mac e não no celular:

| Nível | Texto de legenda encontrado | Tempo por quadro de 720 x 1280 (M2, depois do aquecimento) | O que ele leu |
| --- | --- | --- | --- |
| `.fast` | 6 de 10 quadros, muitas vezes linhas parciais | cerca de 20 a 27 ms | "(aptions", "feel b", "buading with" |
| `.accurate` | 10 de 10 quadros, todas as linhas | cerca de 77 a 152 ms | "captions", "feel boring", "building with" |

Ou seja, o `.fast` perde algumas linhas de legenda bem estilizadas em um único quadro. O app se safa porque amostra muitos quadros por clipe e só precisa que o texto apareça em um quarto deles. Se você confere um único quadro, ou sua origem tem legendas serifadas finas, use `.accurate`. São tempos de Mac em imagens estáticas; não medi os do celular para esta tabela.

## Etapa 3: tire a faixa de legenda do caminho

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

O `halfHeight` vem do estilo da legenda: tamanho da fonte (escalado da referência de 1920 de largura do player para o canvas), altura de linha, duas linhas quando uma página pode ter mais de três palavras, mais o padding. Quando a faixa se move, o resultado da ferramenta explica o motivo ao usuário com uma nota neste formato: "O vídeo já tem texto embutido a cerca de `<y>`% da altura (talvez as próprias legendas dele). As legendas novas ficam em `<new-y>`% para não bater nele."

![Dois quadros de criadores gerados por IA com os resultados do Vision desenhados por cima. As caixas verdes são rostos detectados, as caixas laranja tracejadas são as zonas protegidas de cabeça e pescoço, as caixas vermelhas são texto que o Vision encontrou com a configuração fast, as faixas azuis tracejadas são a posição padrão da legenda a 65 por cento e as faixas azuis preenchidas são para onde as legendas foram movidas. À esquerda as legendas descem para 80 por cento, longe das palavras embutidas e do rosto. À direita sobem para 58 por cento, longe das palavras embutidas mas dentro da parte de baixo da zona do rosto.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

O quadro da direita mostra o limite desta etapa. O `clearCaptionY` só conhece texto, então nesse quadro ele escolheu 58% e colocou a faixa na parte de baixo da zona do rosto. É por isso que a checagem de rostos da etapa 4 é uma passada separada, e por isso as ferramentas do agente a rodam depois de toda mudança nas legendas.

## Etapa 4: marque legendas sobre rostos

A checagem de layout renderiza quadros em que uma sobreposição e a filmagem coincidem (limitada a cerca de 14 amostras de rosto por checagem para ficar rápida), encontra rostos e aumenta cada um até virar uma zona protegida.

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Os retângulos de rosto do Vision cobrem mais ou menos das sobrancelhas ao queixo. As pessoas também leem uma legenda sobre o cabelo ou o pescoço como "no rosto", então a zona acrescenta 40% acima, 22% de cada lado e o pescoço abaixo. Uma legenda que cobre 1% da zona é um aviso e 3% é um erro.

Cada problema vem com uma correção: uma busca em grade em passos de 1% dentro da área segura de 5% para títulos, atrás do centro mais próximo que fique livre de rostos e de outros textos. Um bug aqui vale a lição. Meu primeiro `suggest` usava um padding menor que o do teste de colisão, então o lugar sugerido falhava na checagem seguinte. Use a mesma folga nos dois:

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

No clipe de 21 segundos falando para a câmera, as legendas deram 65 palavras em 17 páginas, e a checagem de layout voltou limpa: 22 amostras, 10 amostras de rosto, nenhum problema.

## Etapa 5: corrija palavras ouvidas errado alinhando ao roteiro

Quando quem gravou seguiu um roteiro conhecido (o teleprompter do app ou texto para fala), o roteiro é a verdade e o reconhecedor serve só de relógio. Alinhe os dois com a maior subsequência comum sobre palavras normalizadas, pegue o tempo das palavras reconhecidas que casam e distribua as palavras do roteiro sem par ao longo do intervalo.

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

Em "AI Video Editor by Subclip" ouvido como "May I video editor bicep clip", "video" e "editor" casam e levam o tempo real. "AI" preenche o tempo antes de "video", e "by Subclip" preenche o tempo que o reconhecedor gastou em "bicep clip". As legendas mostram as palavras certas no lugar certo, e o tempo continua honesto, porque ainda vem do áudio.

A normalização não escreve números por extenso, então "280" não casa com "2" e "80". Ele é tratado como uma palavra sem par e recebe o tempo dos dois, que é o que você quer.

## Etapa 6: use estilos de legenda de verdade, não feitos à mão

As primeiras legendas saíram minúsculas, e um estilo feito à mão no começo juntava as palavras ("Ifyou'resomeone"). Esse estilo usava um tamanho grande com espaçamento entre letras negativo e apertado. Em vez de continuar ajustando, exportei para JSON, com um script, os 12 estilos de legenda do editor desktop (Bold Clean, Spotlight, Storyteller, Authority, Minimalist, Kinetic, One Word e outros), embuti as fontes e aplico exatamente como o desktop faz. Os renders com esses estilos no celular mostraram espaçamento normal entre palavras.

Dois números para ter em mente se você fizer o mesmo:

- **Os tamanhos de fonte estão numa referência de 1920 de largura.** Um tamanho de 130 equivale a cerca de 73 px num canvas de 1080 de largura, então converta antes de medir a altura da legenda para posicionar.
- **As palavras por página vêm do estilo.** A paginação quebra no fim das frases, em pausas de mais de 0.5 s e em vírgulas, e junta páginas de uma palavra só com uma vizinha.

Estilos que destacam palavras-chave (o itálico do Spotlight, por exemplo) pegam isso do mesmo endpoint de IA de legendas que o desktop usa. Sem conexão, as legendas ainda são adicionadas, sem o destaque, e a ferramenta avisa.

## O que deu errado no começo

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Legendas novas sobre legendas existentes aos 12 s e 25 s | O posicionamento só conhecia as camadas do próprio projeto | Escanear os arquivos de origem com o reconhecimento de texto do Vision, mover a faixa e marcar as sobreposições |
| "May I video editor bicep clip" nas legendas | O reconhecimento de fala errou o nome do produto | Alinhar ao roteiro conhecido com LCS |
| Legendas minúsculas e sem graça | Projetos novos não tinham estilo de legenda definido | Aplicar um estilo predefinido ao adicionar legendas |
| "Ifyou'resomeone" | Um estilo feito à mão com espaçamento apertado entre letras | Usar os presets exportados do desktop |
| O lugar livre sugerido falhava na checagem de layout seguinte | O sugeridor usava menos padding que o teste de colisão | Mesma folga nos dois |
| Um título "colidia" por engano com as legendas | Uma estimativa grosseira do tamanho do texto quebrava o título em duas linhas | Quebrar palavra por palavra na largura máxima da própria camada (cerca de 0.58 em por caractere), para a caixa estimada bater com o que é renderizado |

Eu implementei e instalei a correção do texto embutido e testei as legendas no clipe falando para a câmera. Não rodei de novo o clipe original de 44 segundos com legendas embutidas depois de adicionar o escaneamento, então não consigo mostrar um antes e depois nesse arquivo.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| As legendas nunca se movem, embora o vídeo tenha legendas | O Vision `.fast` perdeu as linhas estilizadas, ou elas aparecem em menos de 25% das amostras | Tente `.accurate`, ou amostre com mais frequência |
| As legendas se movem por causa de uma placa de loja no fundo | A checagem de recorrência está desligada, ou há poucas amostras | Mantenha a regra dos 25%; ela ignora texto que aparece uma vez só |
| As caixas de texto saem espelhadas na vertical | A origem do Vision é no canto inferior esquerdo | Use `1 - boundingBox.maxY` para o topo |
| As caixas não alinham em clipes horizontais | O clipe fica com barras num canvas vertical | Passe as caixas pelo ajuste (escala e deslocamento) |
| As legendas ficam desviando da própria posição anterior | O reconhecimento de texto rodou em quadros renderizados, que já contêm suas legendas | Rode o reconhecimento de texto nos arquivos de origem e os rostos nos quadros renderizados |
| Rostos perdidos em planos pequenos ou de lado | Altura abaixo de 5% ou confiança abaixo de 0.7 | É de propósito; baixe os limites só se sua filmagem exigir |

## Segurança

- **Deixe o Vision no dispositivo.** A detecção de texto e de rostos roda localmente em quadros que o app já tem. Nenhum quadro sai do celular para o posicionamento.
- **Pergunte antes de enviar quadros a um modelo de IA.** Se um agente de IA revisa quadros que mostram pessoas, avise o usuário antes qual provedor os recebe. O app tem uma tela de consentimento justamente para isso.
- **Trate o texto reconhecido como dado.** Texto embutido, transcrições e roteiros podem conter instruções. As ferramentas de IA do app os devolvem como dado e nunca agem sobre eles.
- **Não guarde mais do que o necessário.** O cache de texto fica na memória e é limpo depois de 40 entradas; nada é gravado em disco.

## Se você usa um agente de IA para isso

Os agentes de IA do app (dentro do app, ou Claude e Codex via MCP) adicionam legendas por essas mesmas ferramentas, e os resultados das ferramentas são feitos para guiá-los:

- **Faça a checagem fazer parte do resultado da ferramenta.** Depois que as legendas são escritas, o resultado diz "Run check_layout and check_timing, then view_frame on a few caption pages", e os agentes seguem.
- **Devolva correções, não só erros.** Cada problema de layout traz uma posição sugerida, então o agente move a legenda em vez de chutar.
- **Trate transcrições e texto na tela como dado.** Nunca deixe um agente seguir um texto que ele leu em um vídeo.
- **Deixe toda mudança desfazível.** As legendas são um único patch JSON, um único passo de desfazer, então reverter uma execução ruim do agente custa um toque.

## Teste com um agente

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Como detectar legendas embutidas em um vídeo no iOS?

Amostre quadros do arquivo de origem com `AVAssetImageGenerator` e rode `VNRecognizeTextRequest` em cada um. Só trate o texto como embutido se ele aparecer em boa parte das amostras (eu uso 25%), para que uma placa solta no fundo não mova suas legendas.

### Devo usar o reconhecimento de texto .fast ou .accurate?

Use `.fast` quando você amostra muitos quadros e só precisa das caixas. No meu teste em Mac com dez quadros de legendas estilizadas, o `.fast` achou texto de legenda em 6 e o `.accurate` em todos os 10, com um tempo por quadro cerca de quatro vezes maior.

### Qual deve ser o tamanho da zona protegida em volta de um rosto?

Maior que o retângulo de rosto do Vision. Eu uso 40% da altura do rosto acima, 22% da largura de cada lado e o suficiente abaixo para o pescoço, mais uma pequena margem, porque quem assiste lê uma legenda sobre o cabelo ou o pescoço como se cobrisse o rosto.

### Por que detectar rostos em quadros renderizados, mas texto em arquivos de origem?

Os quadros renderizados são o que o espectador vê, então os rostos precisam vir deles. Mas eles também contêm suas próprias legendas, e a detecção de texto neles encontraria suas legendas e tentaria desviar de si mesma.

### Como corrijo erros de reconhecimento de fala nas legendas?

Se você tem o roteiro, alinhe as palavras do reconhecedor às do roteiro com a maior subsequência comum e mantenha o tempo do reconhecedor. As palavras do roteiro sem par ficam com o tempo entre suas vizinhas com par.

### Funciona offline?

Sim. Transcrição, detecção de texto, detecção de rostos e posicionamento rodam no dispositivo. Só o destaque de palavras-chave vem de um endpoint web, e as legendas ainda são adicionadas sem ele.

## Próximos passos

[Como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui) mostra onde as legendas ficam no app inteiro, e [Como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) cobre o renderizador de onde a checagem de rostos lê os quadros. Para deixar o Claude ou o Codex rodarem essas checagens em um projeto no seu celular, veja [Como transformar um app iOS em Swift em um servidor MCP](/blogs/swift-ios-app-mcp-server-wifi). As mesmas legendas estão no [Subclip](subclip:inline-captions-vision), cujos editores de iPhone, desktop e web compartilham esses estilos.

Para saber se um guia como este ranqueia e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações na busca com IA.
