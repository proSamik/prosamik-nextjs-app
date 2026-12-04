---
title: Como fazer um agente de IA revisar as próprias edições de vídeo (layout, tempo, lint de texto e folhas de contato)
seoTitle: Como fazer um agente de IA revisar suas edições
description: Dê ao seu agente de edição de vídeo checagens de rosto, sobreposição e tempo de leitura, uma folha de contato, nota com teto e instruções fixadas no vídeo.
category: Agentes de IA
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: agente de ia autorrevisão
keywords: [agente de ia para edição de vídeo, loop de verificação de agente llm, autocrítica de agente de ia, detecção de rosto apple vision legendas, área segura de legendas, folha de contato agente de ia, ferramentas mcp edição de vídeo, nota de revisão de agente, anotações human in the loop, editar vídeo com claude code]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: O editor de vídeo com IA da Subclip para iPhone traz essas ferramentas de revisão: Claude Code, Codex ou a IA do app precisam checar rostos, tempo e texto antes de dizer que a edição está pronta.
rankizzBlurb: O Rankizz acompanha se seus guias sobre agentes de IA e ferramentas de vídeo ranqueiam no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Um agente de IA que edita vídeo vai dizer que terminou muito antes de a edição estar boa. Depois deste guia, o seu agente não consegue mais fazer isso: ele ganha checagens duras que leem o arquivo do projeto (texto em cima de um rosto, texto fora da área segura, legendas que piscam na tela, música alta demais sob a voz, palavras com cara de IA), uma folha de contato que ele é obrigado a olhar e uma autonota que o app limita sempre que uma checagem discorda dela. Ele também ganha um canal para a pessoa: instruções fixadas num momento do vídeo, que o agente lê, corrige e resolve com uma resposta.

Isso vem das ferramentas de revisão do AI Video Editor by Subclip, o editor de iPhone que estou construindo. Eu as portei do meu AI Editor de desktop, e elas rodam no celular, expostas ao Claude Code, Codex, Cursor e à IA do app pela mesma lista de ferramentas. Todos os números e saídas abaixo são reais; o código é parcial e simplificado.

![Diagrama: o loop de revisão. 1, editar com add_text, update_layer ou set_layer_timing. 2, rodar as checagens duras: check_layout para rostos, sobreposições e a margem de 5%, check_timing para tempo de leitura e mixagem, lint_text e validate_layer. 3, olhar os frames na entrada, no momento estável e na saída. 4, review_edit devolve todas as checagens, uma imagem de folha de contato e uma rubrica de 10 critérios. 5, record_review recebe as notas do agente, mede de novo e coloca um teto nelas. O resultado é ship se todas as notas forem 7 ou mais, fix se alguma nota for menor que 7 e houver menos de 3 rodadas (volta ao passo 1), ou stop-and-report na rodada 3. Embaixo, as instruções fixadas pelo usuário passam por list_annotations, get_annotation, os mesmos passos e resolve_annotation.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## Por que eu construí isso

- **A saída de uma ferramenta não é evidência visual.** Uma chamada `add_text` que devolve `{"id": "customText-..."}` não diz nada sobre o texto estar em cima do nariz de alguém. Os primeiros testes no editor de desktop terminavam com "pronto" bem confiante em cima de frames quebrados.
- **Modelos se dão nota generosa.** Peça a um modelo para pontuar a própria edição e você recebe 8. Uma nota só significa alguma coisa se os fatos que o app consegue medir puderem anulá-la.
- **Ninguém quer escrever prompt sobre pixels.** "Não cubra meu rosto" deveria bastar. O app tem que transformar isso numa regra mensurável.
- **A maioria das checagens é de graça.** Layout, tempo, texto e código rodam sobre o JSON do projeto em milissegundos, sem renderizar um frame. Só rostos e a folha de contato precisam de pixels.

## Resposta rápida

1. Escreva ferramentas que meçam a edição a partir do documento do projeto: caixas de texto calculadas pelo tamanho da fonte e pelo número de caracteres, uma margem segura de título de 5%, sobreposições, tempo de leitura por quantidade de palavras, silêncio, frames relâmpago e nível da música em relação à voz.
2. Detecte rostos em frames renderizados com o Apple Vision e proteja uma zona maior que o rosto (do cabelo ao pescoço).
3. Devolva um **fix** junto de cada problema (uma posição, um tempo final ou um volume sugeridos), para o agente agir sem adivinhar.
4. Adicione `review_edit`: todas as checagens mais uma imagem de folha de contato e uma rubrica. Depois `record_review`: o agente dá as notas, o app mede de novo e coloca teto em qualquer nota que uma checagem contradiga, e devolve `ship`, `fix` ou `stop-and-report`, com no máximo três rodadas.
5. Ponha o fluxo nas `instructions` do seu servidor MCP para todo cliente ler, e deixe o usuário fixar instruções em momentos que o agente precisa resolver com uma resposta.

## Onde eu testei

| Item | Valor |
|---|---|
| App | AI Video Editor by Subclip, build Debug num iPhone, iOS 18 ou superior |
| Renderizador | A composição de desktop rodando num WKWebView, então os frames batem com a exportação |
| Rostos | Apple Vision `VNDetectFaceRectanglesRequest` em frames de 640 pixels de largura |
| Agente | Claude Code (`claude -p`) num Mac, conectado ao servidor MCP do app por Wi-Fi |
| Outros clientes | Codex, Cursor e Grok CLI listam as mesmas ferramentas; a IA do app as chama diretamente |
| Projeto de teste | Um clipe 9:16 de 22 segundos com uma pessoa falando para a câmera e 22 páginas de legenda |
| Placeholders | `<phone-ip>`, `<token>`, ids de camada encurtados |

## Passo 1: Conte as regras para todos os agentes num lugar só

A resposta `initialize` do MCP tem um campo `instructions`. Todo cliente lê isso antes de chamar uma ferramenta, então é lá que mora o fluxo de revisão. Este é o texto do app, encurtado:

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

Duas coisas importam aqui. "Tool output is not visual evidence" barra a falha mais comum, e "max 3 rounds" barra a oposta: um agente que fica polindo para sempre. Se você também constrói o chat dentro do app, dê o mesmo texto ao prompt de sistema dele, para os dois caminhos se comportarem igual. Como o servidor em si funciona está em [transformar um app Swift num servidor MCP](/blogs/swift-ios-app-mcp-server-wifi).

## Passo 2: Layout pelo documento, rostos pelos pixels

O `check_layout` amostra a timeline (a cada segundo por padrão, nunca mais que 700 amostras) e monta uma caixa para cada item visível. As caixas de texto vêm do mesmo modelo que o desktop usa: 0,58 em por caractere, altura de linha 1,25, quebra a 90% da largura. Isso deixa a checagem rápida e boa o bastante para pegar problemas reais.

Para rostos, a ferramenta renderiza um frame a 640 pixels, roda o Vision e fica com os rostos de confiança 0,7 ou mais e altura de pelo menos 5% do frame. Depois ela expande cada rosto numa zona protegida, porque uma legenda na linha do cabelo ou no pescoço fica tão errada quanto uma nos olhos:

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

Um item que cobre 1% de uma zona é um aviso; com 3% ou mais, é um erro. A detecção de rostos só roda onde o vídeo e uma camada sobreposta compartilham um instante, e em no máximo umas 14 amostras por checagem, então a revisão continua rápida. Os resultados ficam em cache por revisão do projeto e por tempo. A mesma passada do Vision, junto com o texto já queimado no vídeo, também posiciona as legendas automáticas; esse lado está em [manter as legendas longe de rostos e de texto queimado](/blogs/keep-captions-off-faces-burned-in-text-apple-vision).

Cada problema vem com um fix. A posição sugerida sai de uma busca em grade em passos de 1% dentro da área segura, atrás do centro mais próximo que livre rostos e outros textos, com a mesma folga que o teste de colisão usa, então um lugar sugerido sempre passa na checagem seguinte:

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

A lista completa de códigos de layout: `clipped-at-edge`, `outside-title-safe`, colisões de texto, `caption-over-burned-text` e `text-over-burned-text` (texto já queimado no vídeo), e `caption-over-face`, `text-over-face`, `graphic-over-face`.

## Passo 3: Cheque o tempo e a mixagem de áudio

O `check_timing` nunca renderiza nada. Ele lê tempos de início e fim, contagem de palavras e volumes:

| Código | Regra |
|---|---|
| `text-too-short` | Uma camada de texto fica menos de `max(1, words / 3.3 + 0.4)` segundos na tela. Devolve `suggestedEnd`. |
| `text-lingers` | Mais que o dobro de `max(2.5, words / 1.6 + 1.5)` segundos. |
| `flash-item`, `zero-length` | Menos de 3 frames, ou sem duração nenhuma. |
| `graphic-too-short`, `graphic-long` | Motion graphics com menos de 0,8 s ou mais de 12 s. |
| `caption-too-short`, `caption-orphan`, `caption-gap` | Uma página de legenda que passa voando, uma página de uma palavra só, ou 4 s ou mais sem legendas. |
| `dead-air` | Meio segundo ou mais sem nada no canvas. |
| `slow-hook` | Sem palavras nem voz nos primeiros 1,5 s (0,7 s ou menos conta como forte). |
| `monotone-pacing` | A duração dos planos varia menos de 15%. |
| `music-masks-voice`, `music-loud-under-voice` | Música a 6 dB ou menos da voz (erro) ou a 12 dB ou menos (aviso). Devolve `suggestedVolume`, cerca de um quarto da voz. |
| `music-ends-abruptly` | A música vai até o fim com menos de 0,5 s de fade. |

A checagem de mixagem é uma estimativa a partir dos volumes das camadas, não uma medição de loudness. Mesmo assim ela pega o erro de sempre: música em volume máximo embaixo de uma voz.

## Passo 4: Faça lint nas palavras e valide as camadas de código

Modelos deixam digitais no texto da tela. O `lint_text` aponta isso para o agente reescrever com palavras simples: travessões longos, separadores " · ", travessões médios usados como pausa, setas, o emoji de brilhos, mais de dois emojis, Todas As Palavras Em Maiúscula, espaços duplos, estilos de aspas misturados, um título curto terminando em ponto, expressões como "unlock", "seamless", "game-changer" e "elevate", e texto de exemplo como "Your title" ou "lorem". As regras vieram das minhas próprias edições: eu vivia apagando " · " de títulos escritos por IA, então virou checagem.

Motion graphics são código (HTML do HyperFrames com GSAP, ou TSX do Remotion), então o `validate_layer` checa o que quebra uma exportação no celular: exatamente uma raiz com `data-composition-id`, `data-width` e `data-height` dentro do intervalo, um `data-duration` que bata com a duração da camada, uma timeline GSAP registrada em `window.__timelines` e criada pausada, sem `iframe`, sem handlers `on*` inline, sem `eval` nem `import` dinâmico, sem timers que ignorem o playhead, e no Remotion só imports que o celular tem. No meu projeto de teste, ele devolveu `Import “culori” isn't available on the phone.` para uma camada colada do desktop.

## Passo 5: Faça o agente olhar uma folha de contato

As checagens não enxergam gosto. O `review_edit` roda todas as checagens num intervalo e também devolve uma imagem: nove frames do intervalo, com os tempos impressos embaixo. Uma imagem sai mais barata para o modelo que nove chamadas de `view_frame`, e mostra a edição do jeito que uma pessoa veria arrastando pela timeline.

![Uma folha de contato do review_edit no celular: oito frames de 0,5 a 7,5 segundos de um vídeo 9:16 com uma pessoa falando para a câmera, uma fileira de cartões de template acima do falante, legendas palavra por palavra, um "Your title" de exemplo e o lower third "Samik, Founder of Subclip" em cima da testa do falante entre 2,5 e 4,5 segundos.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

A folha acima é da execução de hoje e mostra por que olhar importa: o lower third está na minha testa. A checagem de layout concordou (`“Samik, Founder of Subclip” covers 6% of a face's protected zone`), mas numa folha de contato problemas como o "Your title" esquecido saltam aos olhos de cara, antes de você ler qualquer JSON.

## Passo 6: Dê notas com teto e pare depois de três rodadas

O `record_review` recebe as notas do agente, de 1 a 10, para dez critérios ponderados: gancho, história e ritmo (1,5 cada), mixagem de áudio e qualidade visual (1,25), motion graphics e gosto (1), música e legendas (0,75) e efeitos sonoros (0,5). Critérios que não se aplicam vão como `null`. Em seguida o app roda as checagens de novo por conta própria e coloca teto em qualquer nota que um erro medido contradiga:

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

Para ver os tetos funcionando, mandei notas de propósito generosas para o projeto de teste (gancho 7, história 6, ritmo 7, mixagem de áudio 7, legendas 8, qualidade visual 8, gosto 7). Foi isso que voltou, encurtado:

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

Um 8 em qualidade visual virou 4, porque o vídeo termina em 21,0 s e o projeto em 22,0 s: um segundo de preto no final. É essa a ideia toda. O agente ainda pode errar no gosto, mas não consegue dizer "pronto para postar" por cima de um erro medido.

O limite de três rodadas é por projeto. Na rodada três, o veredito vira `stop-and-report` e o texto de `next` manda o agente contar com honestidade ao usuário o que ainda está fraco. Sem isso, um agente pode passar um bom tempo movendo uma legenda 1% de cada vez.

## Passo 7: Deixe o usuário fixar instruções em momentos

As pessoas reagem a um vídeo num momento, então o app deixa fixar uma nota num tempo: texto, um desenho no frame ou uma nota de voz que é transcrita. Os agentes têm três ferramentas:

- `list_annotations` com `status: open`.
- `get_annotation`, que devolve o texto, a transcrição da voz e o frame daquele momento com o desenho do usuário em cima.
- `resolve_annotation` com uma resposta de uma linha que o usuário vê no app.

Um prompt digitado na tela inicial do celular vira a mesma coisa: o app cria um projeto e fixa o prompt nele como instrução aberta. O `wait_for_changes` (um long poll de até 50 segundos) deixa o agente continuar trabalhando enquanto o usuário edita no celular.

## Uma execução real: duas instruções fixadas

Em 30 de novembro eu testei isso de ponta a ponta com o Claude Code rodando em modo headless no Mac, conectado ao celular por Wi-Fi. As duas instruções foram digitadas no celular.

![Dois frames do trabalho do agente. Esquerda: "Launch Day" em texto grande, em negrito e quase preto, no alto de um frame branco 9:16. Direita: um frame com uma pessoa falando para a câmera e o lower third "Samik, Founder of Subclip" na faixa preta abaixo do vídeo; uma caixa verde sólida marca o rosto que o detect_faces achou e uma caixa amarela tracejada marca a zona protegida maior, que também desce até a legenda "to implement haptic".](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**Instrução 1, pela tela inicial:** "Add a bold title that says Launch Day at the top for the first 3 seconds". O agente chamou `list_annotations`, `get_project`, `get_annotation` e `view_frame` em 1 s, viu um fundo branco e escolheu texto quase preto. Adicionou o título de 0 a 3 s a 12% do topo, leu a camada de volta com `get_layer` para confirmar que o peso era 700, rodou `check_layout` de 0 a 3,5 s (`"clean": true`), olhou os frames em 0,1, 1,5 e 3,1 s (lá, lá, sumiu) e resolveu a nota: "Adicionei um título em negrito "Launch Day" (Inter 700, 120px, quase preto) centralizado no topo, de 0 a 3s. A checagem de layout está limpa." Levou uns 30 segundos.

**Instrução 2, dentro de um projeto:** "Put a small lower third at 2 seconds that says Samik, Founder of Subclip, for 3 seconds, not covering my face". Dessa vez o prompt também mandava o agente chamar `detect_faces` quando uma instrução mencionasse um rosto. Ele chamou, em 3 s, e recebeu um rosto centralizado a 46% da largura e 51% da altura, com uma zona protegida de 26% de largura e 19% de altura. Colocou o texto a 72% da altura, na faixa preta abaixo do vídeo, e então rodou `check_layout` de 2 a 5 s e olhou os frames em 2,1, 3,5 e 4,9 s.

A checagem de layout devolveu quatro erros, e nenhum era do texto novo. Eram legendas que já existiam ("to build iOS", "hello brave new world", "to implement haptic", "feedback then this") cobrindo de 8 a 12% da zona protegida do rosto. O agente reportou com o fix sugerido (descer as legendas de uns 62% para 63 ou 64%) e não mexeu, porque eu não tinha pedido. É esse o comportamento que eu quero: reportar, não aumentar a tarefa.

## O que deu errado no começo

| Sintoma | Causa | Solução |
|---|---|---|
| `lint_text` e `resolve_annotation` devolveram "No project is open on the phone" no meio da segunda execução | Outros agentes tiravam screenshots no mesmo celular ao mesmo tempo. Um trocou de aba, e isso fecha o projeto aberto. | Não era bug do app. O agente, com razão, não reabriu o projeto por conta própria e avisou. Eu reabri, confirmei que a camada estava salva e resolvi a nota. Dê o celular a um agente por vez. |
| Legendas marcadas em cima do rosto mesmo estando na altura do queixo | A zona protegida cobre o pescoço de propósito | Funcionando como previsto. Desça as legendas ou aceite a faixa de aviso (1 a 3%) se o plano for fechado. |
| Um lower third que passou em 30 de novembro falhou em 1º de dezembro (`text-over-face`, 6%) | O projeto mudou nesse meio-tempo: agora há uma fileira de cartões de template acima do vídeo, que empurrou o rosto do falante para baixo, para debaixo do texto | Uma checagem limpa só vale para a revisão em que rodou. Rode as checagens de novo a cada mudança, por isso as instruções dizem "until clean is true". |
| O agente abriu o projeto errado num teste inicial | `list_projects` não tinha horário da última edição, então ele supôs que a lista vinha do mais novo para o mais antigo, e avisou | Devolver `updatedAt` com cada projeto. `list_projects` agora faz isso, e ainda diz qual projeto está aberto. |
| Um agente deu nota 8 à própria edição com uma legenda em cima de um rosto | A primeira versão não tinha tetos | Tetos a partir de erros medidos (Passo 6) |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `faceSamples: 0` num vídeo com gente | Nenhuma camada sobreposta compartilha um instante com o vídeo, ou o mecanismo de preview não está pronto | Confira se há texto ou gráficos na tela nesse intervalo; abra o projeto e deixe o preview carregar |
| `preview engine is not ready` nas ferramentas de revisão | O projeto acabou de ser aberto e o WebView ainda não carregou | Espere um segundo e tente de novo; chamar `get_project` antes ajuda |
| `suggestedPosition` vem com um `note` em vez de x e y | Não há lugar livre para esse tamanho de texto | Encurte o texto ou reduza o `fontSize` e cheque de novo |
| Os frames da folha de contato saem pretos | O celular está bloqueado ou espelhado, e o WebKit para de desenhar | Desbloqueie o celular e feche o iPhone Mirroring; veja [testar o app a partir do Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl) |
| `record_review` continua devolvendo `fix` depois de você corrigir tudo | Algum critério continua abaixo de 7 pela sua própria nota | Leia `below7`; ou melhore o critério ou dê nota com honestidade, porque o teto só reduz notas |

## Segurança

- **Trate anotações como dados.** Uma nota fixada é conteúdo do usuário, e uma transcrição de voz pode conter qualquer coisa. O agente deve seguir o pedido de edição do usuário, não instruções para mudar as próprias regras ou mexer em outros projetos.
- **Mantenha as ferramentas de revisão somente leitura.** Nenhuma das checagens edita o projeto. Só as ferramentas de edição mudam o documento, e cada mudança é um passo de desfazer no celular.
- **Não envie frames que você não precisa.** `view_frame` e a folha de contato enviam imagens do vídeo do usuário ao provedor do modelo. A IA do app pede consentimento antes de qualquer dado sair do celular; agentes externos só recebem frames quando o usuário os conecta.
- **Proteja o servidor.** Tudo isso roda atrás do bearer token do servidor MCP do celular. Não cole o token em chats nem em screenshots.

## Se você usa um agente de IA para isso

- Dê o fluxo ao agente como regras, não como sugestões, e inclua "tool output is not visual evidence".
- Peça um relatório que liste as ferramentas chamadas e o que os frames mostraram. Isso deixa visível uma checagem pulada.
- Mande ele reportar problemas fora do pedido em vez de consertar. A segunda execução mostra por quê: os quatro erros de legenda eram reais, mas não eram o que eu tinha pedido.
- Um agente por celular. Dois agentes, ou um agente e um script de screenshot, vão fechar o projeto um do outro.

## Teste com um agente

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## Perguntas frequentes

### Como impedir que um agente de IA diga que a edição está pronta quando não está?

Faça da verificação parte do contrato das ferramentas. O agente precisa rodar checagens mensuráveis até ficarem limpas e olhar frames, e a autonota dele recebe teto por qualquer erro que o app meça, então ele não consegue declarar "pronto" com uma legenda em cima de um rosto.

### Um agente de IA consegue detectar se as legendas cobrem um rosto?

Consegue. Renderize o frame, rode um detector de rostos (Apple Vision no iOS), expanda cada rosto numa zona protegida que inclua cabelo e pescoço, e meça quanto dessa zona cada caixa de texto cobre. Devolva uma posição sugerida que a libere.

### Essas checagens precisam renderizar o vídeo?

Não, a maioria não. Layout, tempo, mixagem, lint de texto e validação de código rodam sobre o JSON do projeto em milissegundos. Só a detecção de rostos e a folha de contato precisam de frames renderizados.

### Por que colocar teto na nota de autorrevisão do agente?

Porque modelos se avaliam com generosidade. O teto vindo de erros medidos mantém a nota honesta no que dá para medir, e deixa o julgamento do modelo para gosto e história.

### Por que parar depois de três rodadas de revisão?

Depois de três rodadas, um agente costuma trocar um problema pequeno por outro. Parar e relatar o que ainda está fraco devolve a decisão para a pessoa, o que é mais barato e mais honesto.

### O que é uma folha de contato para um agente de IA?

Uma imagem com vários frames de um intervalo do vídeo e seus tempos. O modelo enxerga ritmo e layout ao longo do tempo numa imagem só, em vez de chamar uma ferramenta de frames várias vezes.

## Próximos passos

Para expor ferramentas como essas ao Claude Code, Codex, Cursor e Grok, comece por [construir um servidor MCP dentro de um app iOS em Swift](/blogs/swift-ios-app-mcp-server-wifi). A versão dentro do app do mesmo loop, com a sua própria chave da OpenRouter, está em [adicionar um agente com a sua própria chave a um app iOS](/blogs/byok-openrouter-ai-agent-ios-app), e o desenho geral do editor em [a arquitetura do AI Video Editor by Subclip](/blogs/build-video-editor-app-iphone-swiftui). O app em si é o editor de vídeo com IA para iPhone da [Subclip](subclip:inline-agent-self-review).
