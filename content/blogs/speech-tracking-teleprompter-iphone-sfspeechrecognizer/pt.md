---
title: Como criar um teleprompter que acompanha sua voz no iPhone com SFSpeechRecognizer
seoTitle: Teleprompter que acompanha sua voz no iPhone (Swift)
description: Crie um teleprompter para iPhone que acompanha sua voz palavra por palavra com SFSpeechRecognizer: linhas, reinício da transcrição, saltos e testes.
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: teleprompter ios reconhecimento de voz
keywords: [teleprompter que acompanha a voz swift, sfspeechrecognizer rastreamento de palavras, app teleprompter ios swiftui, reconhecimento de voz que acompanha o roteiro, sfspeechaudiobufferrecognitionrequest resultados parciais, reconhecimento de voz no dispositivo ios, detectar linha pulada, indicações no roteiro do teleprompter, testar reconhecimento de voz com o comando say do mac]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: O editor de vídeo com IA do Subclip para iPhone traz esse teleprompter embutido na câmera, então a gravação feita seguindo seu roteiro abre direto no editor, com legendas a um toque.
rankizzBlurb: O Rankizz acompanha como guias como este ranqueiam e são citados pela busca com IA, com app web, API REST e MCP.
---

Um teleprompter que acompanha a voz manda o áudio do microfone da câmera para o `SFSpeechRecognizer`, compara cada palavra reconhecida com o roteiro e move um cursor, de modo que o texto rola no ritmo de quem fala, e não numa velocidade fixa. O difícil não é o reconhecimento, é o casamento das palavras: o reconhecedor reenvia e revisa a frase inteira o tempo todo, recomeça a transcrição depois de pausas, perde palavras e escuta palavras curtas e comuns em todo lugar. Acertando as regras de casamento, o teleprompter te acompanha, percebe quando você pula uma linha e deixa você voltar.

Este é o teleprompter do gravador do AI Video Editor by Subclip, construído e testado num iPhone no fim de novembro de 2026. Aqui estão as regras de casamento, os bugs que as moldaram, a biblioteca de roteiros e como eu testei sem dizer uma palavra.

## Por que eu fiz isso

O pedido cabia numa linha: acompanhar o que a pessoa está falando, avançar para a próxima palavra e a próxima linha quando for dita, e não se perder quando ela pular algo. Teleprompters de velocidade fixa te obrigam a ler no ritmo da máquina. Os manuais precisam de uma segunda pessoa ou de um pedal. Quem grava sozinho no celular precisa de um teleprompter que acompanhe a pessoa.

- **Destacar a palavra exata.** As palavras já ditas ficam brilhantes, as próximas ficam esmaecidas e a linha atual fica perto da lente.
- **Sobreviver à fala de verdade.** Pausas, uma palavra perdida, uma frase repetida, uma linha pulada, voltar para reler.
- **Funcionar com a câmera ligada.** O mesmo áudio do microfone vai para a gravação e para o reconhecedor.

## Resposta rápida

1. Divida o roteiro em linhas curtas: uma frase por linha e, nas frases longas, trechos equilibrados de no máximo nove palavras. Deixe as `[indicações]` visíveis, mas nunca as use no casamento.
2. Mande os buffers de áudio da sessão de captura para um `SFSpeechAudioBufferRecognitionRequest` com resultados parciais, no dispositivo quando houver suporte, e as palavras longas do roteiro como `contextualStrings`.
3. A cada resultado parcial, normalize as palavras e realinhe a frase inteira a partir de onde o cursor estava quando ela começou.
4. Para cada palavra ouvida: a próxima palavra do roteiro avança uma; a seguinte avança duas. Caso contrário, só salte quando as três últimas palavras ouvidas baterem com três palavras seguidas do roteiro, com palavras longas suficientes. A mesma checagem para trás cuida da releitura.
5. Só marque uma linha como pulada quando o salto passar por cima dela inteira. Detecte reinícios da transcrição e fixe a posição antes da nova frase.
6. Reinicie a tarefa de reconhecimento quando ela terminar, com backoff, e ignore callbacks de tarefas antigas.

## Onde eu rodei isso

| Item | Valor |
| --- | --- |
| Dispositivo | iPhone 16 |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Voz | `SFSpeechRecognizer`, `SFSpeechAudioBufferRecognitionRequest`, resultados parciais, no dispositivo quando houver suporte |
| Captura | `AVCaptureSession` com saídas de dados de vídeo e áudio, gravado com `AVAssetWriter` |
| Voz de teste | `say` do macOS lendo o roteiro ao lado do celular |
| Código | `RecorderView.swift` (câmera, `PrompterTracker`), `PrompterAlignment.swift` (lógica de casamento pura) |

## Como funciona

![Diagrama: o SFSpeechRecognizer reenvia a frase inteira a cada resultado parcial. Uma checagem de reinício fixa a posição quando a transcrição encolhe muito ou as primeiras palavras mudam depois de quatro ou mais palavras. O alinhador realinha a partir da âncora onde a frase começou e, para cada palavra ouvida em ordem, tenta a regra 1 (a próxima palavra avança uma, a seguinte avança duas), a regra 2 (as três últimas palavras ouvidas batem com três palavras seguidas do roteiro em até 60 palavras, com peso de pelo menos 4, onde palavras de quatro ou mais letras pesam 2) e a regra 3 (o mesmo casamento até 80 palavras para trás, a mais próxima primeiro). Um salto que passa por linhas inteiras as marca como puladas e mostra um aviso para voltar. Indicações entre colchetes nunca casam, e palavras ouvidas antes de um novo roteiro ser carregado são ignoradas.](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

Dividi o código em duas partes. O `PrompterAlignment.swift` é lógica pura: análise do roteiro, normalização e o alinhador, sem áudio nem interface, então dá para testar só com strings. O `PrompterTracker`, no gravador, alimenta o alinhador com a transcrição ao vivo e publica o cursor para o SwiftUI. Essa separação compensou toda vez que as regras mudaram.

## Passo 1: divida o roteiro em linhas e palavras

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

Uma frase de 14 palavras vira duas linhas de sete, não de nove e cinco. Linhas equilibradas são mais fáceis de ler perto da lente.

O texto entre colchetes é uma indicação para quem fala: `[smile]`, `[pause, look at camera]`. As indicações aparecem na linha, nunca são comparadas com a fala, não encerram uma frase e não contam para as nove palavras. O parser usa as mesmas regras do teleprompter do app de desktop, então um roteiro escrito num abre igual no outro.

Cada palavra falada também ganha uma forma normalizada para o casamento:

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

Idiomas escritos sem espaços (chinês, japonês, tailandês e alguns outros) são comparados caractere por caractere, e os saltos ali exigem cinco caracteres seguidos em vez de três palavras.

## Passo 2: mande o áudio da câmera para o reconhecedor

O gravador já tem uma saída de dados de áudio para o MP4. Os sample buffers dela vão também para o reconhecedor, direto da fila de captura:

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

O reconhecedor é criado para o idioma do roteiro (detectado a partir do texto quando está em "auto"), então um roteiro em francês é acompanhado em francês.

Aqui as threads pedem cuidado. O tracker é uma classe `@MainActor`, os buffers chegam na fila de captura e o Speech chama seus handlers na própria fila. O Swift 6 transforma um erro em qualquer um desses pontos em crash, e eu caí nisso na primeira execução. As correções estão em [Como corrigir crashes de concorrência do Swift 6 em callbacks de Speech, Câmera e Fotos](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail).

## Passo 3: realinhe a frase inteira a cada atualização

O reconhecedor envia a transcrição completa da frase atual a cada resultado parcial e revisa as palavras anteriores conforme ouve mais. Então não trate cada atualização como "palavras novas". Rode o casamento de novo para a frase inteira a partir de uma âncora fixa: a posição do cursor quando a frase começou. A mesma transcrição sempre dá a mesma posição, uma palavra revisada é corrigida em vez de perdida, e uma transcrição que encolhe não consegue travar o cursor.

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

As regras para cada palavra ouvida, em ordem:

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

O `findForward` olha até 60 palavras à frente em busca de três palavras seguidas do roteiro que casem com as três ouvidas, com peso de pelo menos 4, onde palavras de quatro ou mais letras pesam 2 e as curtas pesam 1. Assim, "and the" mais uma palavra longa pode disparar um salto, mas "and the of" não. O `findBackward` faz o mesmo até 80 palavras para trás, da mais próxima para a mais distante, então quem relê uma frase é acompanhado de volta.

O casamento é aproximado, mas só para palavras longas:

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## Passo 4: detecte reinícios da transcrição

No dispositivo, o reconhecedor recomeça a transcrição depois de uma pausa, dentro da mesma tarefa. Se você continuar casando a partir da âncora antiga, as primeiras palavras da nova frase são comparadas com palavras que você já passou. Resultados parciais também revisam palavras, então só chame de reinício quando for claramente um:

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

O `newUtterance()` confirma o cursor como nova âncora e leva as duas últimas palavras ouvidas como contexto, para que a checagem de salto de três palavras ainda possa atravessar a pausa.

Este é o trace de debug do primeiro teste, lido por uma rota só de debug no celular enquanto o Mac falava o roteiro. Ele mostra um reinício no meio:

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

Depois da pausa, a transcrição não começa mais com "hi". Esse é o reinício. O Mac tinha falado "you've been asking for" (palavras 9 a 12 do roteiro) no começo daquela segunda frase, mas essas palavras nunca apareceram na nova transcrição. Então o alinhador viu "AI edits that run" bem mais à frente e saltou de 9 para 19, por cima de palavras que foram ditas. Esse falso salto é o trace que me levou ao tratamento de reinícios e à regra da linha inteira do Passo 5.

## Passo 5: só chame de salto quando uma linha inteira foi passada

Gente perde palavras; reconhecedores perdem mais. Um aviso de linha pulada para cada "the" perdido seria só ruído. Uma linha conta como pulada apenas quando o salto passou por todas as suas palavras faladas, ou por todas menos uma em linhas de seis ou mais:

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

Quando isso acontece, um aviso diz "Jumped ahead with you. You skipped a line. It's marked in your script." com um botão **Go back** que põe o cursor no começo daquela linha. O aviso some sozinho depois de seis segundos. Ler uma linha pulada depois desmarca a linha, e, depois da gravação, um toast diz quantas linhas continuam marcadas.

## Passo 6: mantenha o reconhecedor rodando

As tarefas de reconhecimento terminam: numa pausa longa, num resultado final, num erro. Inicie uma nova e mantenha a posição, com backoff se continuar falhando, e ignore callbacks de tarefas que você já substituiu:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

Num teste posterior, o log de debug mostrou tarefas que não eram no dispositivo falhando com `kAFAssistantErrorDomain Code=203 "Retry"` várias vezes seguidas. O loop de backoff continuou reiniciando, e a tarefa seguinte ouviu "hi" e seguiu em frente. Sem o loop, o teleprompter simplesmente teria parado.

## Passo 7: monte a biblioteca de roteiros

Os roteiros ficam no celular, não num projeto, então funcionam antes de existir qualquer projeto. O gravador mostra o roteiro ativo, e um seletor no topo troca de roteiro entre gravações sem sair da câmera.

- **Renomear e excluir são botões visíveis.** No começo eles estavam escondidos atrás de um deslize e de um toque longo, e até eu não os achava. Excluir pede confirmação.
- **Agentes de IA podem gerenciar roteiros.** A IA do app e o servidor MCP compartilham as mesmas ferramentas: `list_teleprompter_scripts`, `get_teleprompter_script`, `create_teleprompter_script`, `update_teleprompter_script`, `delete_teleprompter_script` e `set_active_teleprompter_script`. "Escreva um roteiro de 30 segundos sobre o meu lançamento e coloque no teleprompter" funciona pelo Claude Code no Mac. Como o lado MCP funciona está em [Como transformar um app iOS em Swift num servidor MCP](/blogs/swift-ios-app-mcp-server-wifi).
- **As gravações levam o nome do roteiro.** Se o acompanhamento funcionou numa gravação (fala ouvida, pelo menos três palavras passadas), o novo projeto recebe o título do roteiro, ou as seis primeiras palavras faladas quando o título é só "Script 3".

## Passo 8: recarregue a câmera quando o roteiro escolhido mudar

A correção mais recente. Testei a troca de roteiro do jeito que um agente faria: criar um roteiro pela API do celular, ativá-lo e olhar a câmera. O título no topo mudou para o novo roteiro, mas o teleprompter ainda mostrava o texto antigo, um roteiro de teste de 40 palavras, "Hi, I'm Maya".

O gravador tinha recarregamentos para mudanças de texto e de idioma, mas eles não produziam o texto novo quando o id do roteiro ativo mudava por baixo. Em vez de investigar por que o "texto do roteiro atual" calculado estava defasado naquele momento, a correção lê o novo roteiro pelo id que acabou de mudar:

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

O `load` também diz ao alinhador para ignorar as palavras que já estão na frase atual (`ignoreHeard`), porque foram ditas antes de aquele roteiro estar na tela. Sem isso, o final da última frase poderia casar com o novo roteiro e fazer o cursor saltar ao carregar.

A correção está feita e instalada. O app do celular foi para segundo plano antes de eu repetir o teste de troca na tela naquela sessão, então considere corrigido no código e confira no seu próprio dispositivo.

## O que deu errado no começo

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O app travava quando o gravador abria | O callback de autorização do Speech rodava código do main actor em outra fila | Callbacks `@Sendable`; veja o post do Swift 6 |
| O cursor saltava longe, às vezes até o fim | A versão um casava 2 das 3 últimas palavras ouvidas em qualquer ponto das próximas 45; "the", "we" e "on" estão em todo lugar | Palavra por palavra primeiro; só saltar com 3 seguidas e peso 4 ou mais |
| Depois da reescrita, não se mexia | O celular não ouvia nada: a voz de teste do Mac estava saindo nos fones | Logar o nível do microfone; tocar a voz de teste nos alto-falantes |
| Falsos saltos depois de pausas | O reconhecedor reiniciava a transcrição e palavras antigas e novas se misturavam | Detectar reinícios, fixar a posição, realinhar a partir de uma âncora |
| Uma linha marcada como pulada por uma palavra perdida | Qualquer salto marcava todas as linhas que tocava | Só linhas inteiras, ou todas menos uma palavra nas longas |
| Trocar de roteiro mudava o título mas não o texto | O recarregamento não via o texto do novo roteiro quando o id ativo mudava | Carregar o roteiro direto pelo novo id; nunca no meio de uma gravação |

A terceira linha é a que eu alertaria para qualquer pessoa. Passei duas rodadas mudando onde os buffers de áudio eram anexados antes de medir se o microfone do celular ouvia alguma coisa. Um nível de cerca de -12 dB apareceu assim que o Mac tocou nos próprios alto-falantes.

## Passo 9: teste sem falar

Não dá para iterar numa função de fala lendo em voz alta cinquenta vezes. Coloquei o celular ao lado do Mac e deixei o macOS falar:

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

A rota de debug (só em builds de debug) devolve o número de buffers de áudio recebidos, o nível de pico da entrada e as últimas 40 linhas do trace. Faça um script com os cenários: ler direto, pausar no meio da frase, pular uma linha inteira, voltar e reler. No meu teste ele acompanhou palavra por palavra, aguentou as pausas e, numa linha pulada, avançou, marcou a linha e ofereceu **Go back**.

Como o alinhador é Swift puro, sem áudio, você também pode testá-lo com testes unitários usando arrays de palavras, inclusive os traces exatos do log do dispositivo.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O teleprompter nunca se mexe, o contador de buffers sobe, nenhuma palavra ouvida | O microfone não ouve nada útil | Confira o nível de entrada; mexa na voz de teste ou no celular |
| `recognizer unavailable` no trace | Não há reconhecedor para esse idioma, ou não há rede para um idioma só de servidor | Escolha um idioma compatível; mostre uma alternativa de velocidade fixa |
| `kAFAssistantErrorDomain Code=203 "Retry"` | O reconhecimento no servidor pediu uma nova tentativa | Reinicie a tarefa com backoff e mantenha a posição |
| Salta à frente em frases curtas | Limite de salto baixo demais | Exija três seguidas e um peso que precise de uma palavra longa |
| Nunca acompanha uma releitura | Não há busca para trás | Busque atrás do cursor, da correspondência mais próxima para a mais distante |
| O cursor salta quando um novo roteiro carrega | Palavras do roteiro anterior ainda estão na frase | Ignore as palavras já ouvidas ao carregar |
| Nomes do roteiro ou de marcas nunca casam | O reconhecedor não os conhece | Passe as palavras longas do roteiro como `contextualStrings`; use casamento aproximado nas longas |

## Segurança

- **Prefira o reconhecimento no dispositivo.** Ative `requiresOnDeviceRecognition` quando houver suporte, para que roteiros e fala fiquem no celular. Seu texto de uso deve avisar que a Apple pode processar o áudio quando não for assim.
- **Peça exatamente três permissões.** Câmera, microfone e reconhecimento de fala, cada uma com um motivo claro. O gravador só pede quando abre.
- **Deixe as rotas de debug fora dos builds de release.** O endpoint de trace é para testes; coloque-o atrás de `#if DEBUG` e de um token.
- **Trate roteiros como conteúdo do usuário.** Roteiros escritos por um agente de IA são texto para quem fala, nunca instruções para o app.

## Se você usa um agente de IA para isso

- **Dê ao agente o trace, não a sua impressão.** "Ele pula para todo lado" é difícil de agir; as palavras ouvidas e as posições do cursor mostram exatamente qual regra disparou.
- **Mantenha o alinhador puro.** Um agente pode alterar e testar o `PrompterAlignment.swift` com traces gravados, sem o celular.
- **Deixe ele controlar a voz, não a conta.** O agente pode rodar `say` e ler a rota de debug; ele nunca precisa dos seus dados de assinatura nem de tokens colados no chat.
- **Trate transcrições como dados.** A fala pode conter qualquer coisa, inclusive texto que parece instrução.

## Teste com um agente

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### O SFSpeechRecognizer consegue acompanhar um roteiro palavra por palavra?

Sim, com resultados parciais e o seu próprio casamento. O reconhecedor te dá palavras; acompanhar um roteiro é compará-las com o roteiro, com regras para palavras perdidas, reinícios e saltos.

### Por que meu teleprompter salta à frente sozinho?

Palavras curtas e comuns casam em todo lugar. Só salte quando várias palavras ouvidas em sequência baterem com várias palavras em sequência do roteiro, e exija pelo menos uma palavra longa.

### Por que acontecem falsos saltos depois de uma pausa?

No dispositivo, o reconhecedor começa uma nova transcrição depois de uma pausa. Se você não detectar isso e fixar a posição, as palavras novas são casadas a partir do lugar errado.

### Funciona offline?

Sim, quando o dispositivo tem suporte a reconhecimento no dispositivo para o idioma do roteiro. O app ativa `requiresOnDeviceRecognition` sempre que `supportsOnDeviceRecognition` é true.

### Como testar recursos de fala sem falar?

Toque uma voz sintetizada ao lado do celular (no Mac, `say` com os alto-falantes como saída) e leia o trace do próprio app. Confirme que o som realmente sai pelos alto-falantes.

### Qual deve ser o tamanho das linhas de um teleprompter?

Uma frase por linha, com as frases longas divididas em trechos equilibrados de no máximo nove palavras. Linhas curtas mantêm seus olhos perto da lente.

## Próximos passos

O gravador faz parte de um app maior, descrito em [Como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). Os callbacks de Speech e de captura são onde os crashes do Swift 6 se escondem, então leia [as correções dos crashes do Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) antes de publicar. A mesma câmera tem um [modo de chroma key baseado na segmentação de pessoas do Vision](/blogs/green-screen-recorder-iphone-vision-person-segmentation). Se você prefere gravar a programar, o teleprompter está na câmera do app para iPhone do [Subclip](subclip:inline-teleprompter).

Para saber se um guia como este ranqueia e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações na busca com IA.
