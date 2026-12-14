---
title: Como fiz os screenshots, o header e o vídeo de busca da App Store com o Claude Code
seoTitle: Screenshots, header e vídeo da App Store com o Claude Code
description: Como o Claude Code fez screenshots, vídeos de header e de resultados de busca da App Store para quatro apps com Figma e HyperFrames, e subiu tudo pela API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, gerador de screenshots app store, screenshots app store com ia, imagem de header app store, vídeo dos resultados de busca app store, tamanhos de screenshots app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS e ferramentas MCP, para um agente gerar as mãos, os retratos e os avatares falantes que screenshots e previews pedem.
rankizzBlurb: O Rankizz acompanha o ranking de palavras-chave na App Store e como os guias do seu app ranqueiam e são citados pela busca com IA, um bom teste depois de uma ficha nova.
---

Dei uma tarefa só para o Claude Code: montar a ficha inteira da App Store para a versão 2.0 do meu app iOS, o Viral Captions, do [Subclip](subclip:inline-viral-captions). Isso queria dizer 6 screenshots de iPhone, 6 de iPad, a nova imagem de header da página do produto e um vídeo de resultados de busca de 5 segundos, tudo enviado para o rascunho da 2.0. Ele fez tudo numa única sessão de terminal, controlando o Figma por um servidor MCP e usando telas reais do app, imagens e um avatar falante feitos com IA, ImageMagick, HyperFrames e a API do App Store Connect. Depois rodei o mesmo pipeline para mais três apps, o AI Video Editor, o Mirror Howl e o Panda Stream, desta vez com um vídeo de header e um vídeo de resultados de busca para cada um.

Este post é a execução inteira, na ordem, com as partes que quebraram. É para devs indie que querem um "gerador de screenshots da App Store" que use o app de verdade em vez de um template, e que não se importam de deixar um agente fazer os cliques. Você precisa de um Mac, do Figma, do Claude Code (ou outro agente com suporte a MCP) e de uma conta no App Store Connect.

![Os seis screenshots finais de iPhone do Viral Captions 2.0 na App Store, lado a lado, num degradê de branco para azul-lavanda. 1: logo do Subclip, "Add viral captions in one tap" com "in one tap" em letra cursiva azul-marinho, e uma mão segurando um iPhone que mostra um homem com a legenda "Dynamic Captions". 2: "12 caption styles that keep them watching" com a grade de Styles e o card Spotlight saltando para fora. 3: "Every word perfectly timed" com o editor, uma mulher de suéter mostarda e a timeline de legendas saltando para fora. 4: "Captions in 99 languages" com os chips de idioma saltando para fora. 5: "Export in 1080p ready for every feed" com o card de configurações de exportação (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) saltando para fora. 6: "Make it yours fonts and colors" com as linhas de cores saltando para fora.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagrama: o pipeline em oito etapas. 1 Referência, painéis de concorrentes, passa o estilo para 2 Design no Figma via Talk to Figma MCP, que passa as camadas para 3 Telas reais do app, que preenchem a camada Screen para 4 Limpeza, 9:41 e sem preços. Os recortes que saltam para fora levam a 5 Avatar e mãos de IA, cujos slides de capa levam a 6 Imagem de header 3840x1646, a mesma marca a 7 Vídeo de busca 1920x1280, 5 s, e os arquivos PNG e MP4 a 8 Upload, pela interface ou pela API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Resposta rápida

1. Junte de 5 a 10 conjuntos de screenshots de concorrentes num arquivo do Figma e escolha um estilo para seguir.
2. Conecte o Claude Code ao Figma com o servidor Talk to Figma MCP e faça ele montar cada slide em camadas separadas: fundo, tela, moldura do aparelho, card que salta para fora, título.
3. Pegue telas reais do app num dispositivo real. Eu recomendo o servidor MCP do [Mirror Howl](/projects/mirror-howl) para isso ([última versão](https://github.com/proSamik/mirror-howl/releases/latest), [beta no TestFlight](https://testflight.apple.com/join/3zDd4t7f)): o agente abre o app, navega e tira os screenshots sozinho. Launch arguments só de debug que abrem uma tela direto deixam tudo rápido.
4. Limpe cada captura: barra de status com 9:41 e nada de preços, planos ou créditos.
5. Gere as pessoas e as mãos com IA sobre uma tela verde pura e depois remova o verde para a sua tela real ficar ali dentro.
6. Monte o header (3840x1646, cerca de 6 s) e o vídeo de resultados de busca (1920x1280, 5 s) no HyperFrames: mostre o que o app produz, não a interface dele, deixe o texto principal dentro da área segura e faça cada movimento fechar o loop sem emenda.
7. Suba no App Store Connect arrastando os arquivos, ou pela API do App Store Connect: screenshot sets para os screenshots e a App Asset Library para o header e o vídeo de busca.

## O setup

| Ferramenta | O que fez nesta execução |
|---|---|
| Claude Code | O agente. Comandou tudo abaixo numa única sessão de terminal |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | Plugin open source do Figma mais um servidor MCP via WebSocket. Criou e editou cada slide no Figma |
| Mirror Howl MCP | Meu app de Mac e servidor MCP para telas reais de iPhone, iPad e Android: abrir, tocar, deslizar, tirar screenshot. O jeito recomendado de capturar telas reais |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` para as imagens das mãos e do tablet, um retrato de criadora e o vídeo do avatar falante |
| HyperFrames | HTML mais GSAP renderizado quadro a quadro em MP4, para os vídeos de header e de resultados de busca |
| ImageMagick | Limpeza da barra de status, recortes, remoção do fundo verde, achatar em PNG sem alfa |
| Chave da API do App Store Connect | Uma chave `.p8`, guardada em `~/.appstoreconnect/` fora do repo, usada por um script Node pequeno para assinar JWTs curtos |

![Diagrama: um agente, três servidores MCP e algumas CLIs. O Claude Code numa única sessão de terminal, no meio. Ele usa o Talk to Figma MCP (frames, texto, preenchimentos de imagem, clonar, exportar) para o design; o Mirror Howl MCP (launch_app, tap_element, swipe, screenshot) para as telas reais; o Subclip MCP (generate_ai_media para imagens e o avatar falante) para a mídia de IA; e ferramentas de shell (ImageMagick, HyperFrames, API do App Store Connect) para editar, renderizar e subir.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## Passo 1: escolha um estilo de referência

Comece copiando um estilo que já funciona, não inventando um. Juntei painéis de screenshots de concorrentes da App Store numa página do Figma chamada Overview, com seções claras e escuras, e escolhi o estilo do Captions AI: um degradê de branco para azul-lavanda, um título curto em cima, o celular no centro e um card saltando para fora da tela.

Depois escrevi as regras para o agente seguir em todos os slides:

- O degradê fica atrás do celular, nunca na frente.
- Título em Inter Regular, duas linhas: linha 1 com uns 135 a 139 px e linha 2 com uns 110 px num slide de 1290 px de largura.
- Uma frase em letra cursiva só na capa.
- Uma tela real do app em todos os slides.
- Uma mão só na capa do iPhone, duas mãos só na capa do iPad.

Escrever regras assim é o controle de qualidade mais barato que existe. Cada correção que vem depois ("o texto está grande demais", "por que o degradê está em cima do celular") vira uma linha nas regras em vez de uma conversa comprida.

## Passo 2: faça o design no Figma com o Talk to Figma MCP

O Talk to Figma MCP deixa o Claude Code criar e editar camadas reais no Figma: frames, retângulos, texto, preenchimentos de imagem a partir de um arquivo local, clones, hierarquia, mover, redimensionar, preenchimentos, contornos, raio de canto, renomear, apagar e exportar. O Claude entrou no canal do plugin, leu o documento e montou 6 slides de iPhone em 1290x2796 e 6 slides de iPad em 2732x2048 (paisagem) numa página chamada My Apps, e depois as mesmas fileiras para os outros três apps. Expliquei o setup em [design de mockups de app no Figma com um agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp), e como rodar sem desktop em [rodar o servidor MCP do Figma num VPS Linux headless](/blogs/figma-mcp-server-linux-vps-headless).

![A página My Apps do Figma com os quatro apps, um bloco por app. O Viral Captions no topo: seis slides de iPhone, o header e um design antigo de resultados de busca, e seis slides de iPad. Depois o AI Video Editor ("Edit videos with AI, just say what you want", Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), o Mirror Howl ("Your iPhone on your Mac's screen", Share your screen, Your camera, Control it, Send files, Stays on your local network) e o Panda Stream (só iPad: "Your iPad is the streaming studio", Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac). À direita de cada bloco, os pôsteres dos vídeos de header e de resultados de busca com um link para o projeto editável.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

### Mantenha cada elemento como uma camada editável

A regra mais útil foi não achatar nada no Figma. Cada slide é um frame com camadas separadas e com nome:

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

Assim, "sobe o texto 40 px" ou "troca a tela pela captura nova" é uma chamada de ferramenta só, e eu ainda consigo corrigir coisas à mão depois.

Estes foram os slides:

| Slide | Título | O que salta para fora |
|---|---|---|
| 01 Capa | Add viral captions / in one tap | Logo, nome colorido, uma mão segurando o celular com "Dynamic Captions" |
| 02 | 12 caption styles / that keep them watching | O card do estilo selecionado, com a etiqueta do nome |
| 03 | Every word / perfectly timed | A faixa de legendas do editor |
| 04 | Captions in / 99 languages | Os chips de idioma |
| 05 | Export in 1080p / ready for every feed | O card de configurações de exportação |
| 06 | Make it yours / fonts and colors | As linhas de cores |

### O padrão do card que salta para fora

O card que salta para fora é um recorte do screenshot real, ampliado e colocado em cima do mesmo lugar, para o olho ir para uma função por slide. A receita que funcionou:

- Recorte a região do screenshot limpo (ImageMagick `-crop`).
- Amplie de 1,15 a 1,6 vez e centralize sobre o mesmo lugar da tela.
- Contorno branco de 5 px com 90% de opacidade, raio de canto de 26 a 34.
- Uma camada separada de sombra em PNG desfocado embaixo, não um efeito do Figma.

### Limites que encontramos

O MCP tinha algumas arestas enquanto eu montava tudo isso. Todas já estão corrigidas no meu fork do Talk to Figma MCP, e as ferramentas novas vêm na [última versão no GitHub](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest): `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, coordenadas absolutas, clonar dentro de um pai, `pageId` e redução de imagens. Veja qual era cada limite e o que usar no lugar:

- **Não tinha ferramenta de rotação.** Agora o `set_rotation` com `nodeId` e `degrees` gira um nó em torno do próprio centro, então um card inclinado fica onde você colocou.
- **O `create_text` só usava Inter.** Agora o `create_text` aceita `fontFamily` e `fontStyle` (por exemplo "Montserrat" e "Bold"), e o `fontWeight` continua funcionando. O `set_text_style` muda a fonte, o tamanho, o `lineHeight`, o `letterSpacing` e o `textAlign` de um texto que já existe. Se uma fonte não estiver disponível, ele usa o estilo mais próximo ou a Inter e avisa no resultado.
- **Preenchimentos de imagem vão até 4096 px.** O Figma ainda tem esse limite, mas agora o `set_image_fill` reduz antes no servidor os PNG e JPEG maiores, mantém a proporção e informa o tamanho original e o enviado. GIF e WEBP acima de 4096 px ainda precisam ser redimensionados antes.
- **As coordenadas de `move_node` e `set_parent` eram relativas ao pai.** Adicione `absolute: true` e x e y viram coordenadas da página, mesmo dentro de frames aninhados.
- **O `clone_node` deixava o clone no mesmo pai do original**, e dentro de um grupo de template isso fazia ele sumir no grupo. Agora o `clone_node` aceita `parentId` (um frame ou o ID de uma página) mais x e y, então o clone cai direto onde você quer.
- **O `create_text` sem um `parentId` caía em qualquer página que estivesse aberta.** Agora `create_text`, `create_rectangle` e `create_frame` aceitam um `pageId`, e o resultado sempre diz em que página o nó caiu.
- **Não dava para colorir só um trecho do texto.** O nome em duas cores ("Sub" em azul-marinho #153591, "clip" em verde-azulado #26C9D5) eram duas camadas de texto num grupo. Agora é uma camada de texto só e uma chamada de `set_text_range_fill` com uma lista `ranges`.
- **Não dava para pôr link no texto.** Agora o `set_hyperlink` coloca uma URL numa camada de texto (ou num trecho dela). É assim que o bloco de cada app no quadro leva ao projeto de vídeo editável dele.

Essas mudanças precisam do servidor MCP e do plugin do Figma atualizados, da [última versão](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest), então reinicie o servidor e rode o plugin de novo depois de atualizar.

## Passo 3: pegue telas reais do app

As telas reais são o que deixa os screenshots críveis, e é a parte que a maioria dos geradores pula. Todo slide aqui mostra o app de verdade com um projeto de verdade dentro. O jeito mais rápido de conseguir essas telas é fazer o app abrir exatamente a tela que você quer e deixar o agente capturar num dispositivo real.

![Diagrama: telas reais, abrir, capturar, limpar, posicionar. Um build de debug com launch arguments abre uma tela com dados reais de um projeto demo no app (legendas transcritas no aparelho). O Mirror Howl MCP abre o app, navega e tira o screenshot do painel exato. O ImageMagick transforma o PNG cru num PNG limpo com barra de status 9:41 e sem preços. O PNG limpo vai para a camada Screen do Figma em cada slide, e a região recortada vira o card que salta para fora, ampliado de 1,15 a 1,6 vez, com contorno e uma camada de sombra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### Adicione launch arguments de debug que abrem uma tela

Launch arguments transformam "tocar em cinco telas e torcer" numa única abertura do app. Meu build de debug lê estes:

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

No iOS, launch arguments no formato `-key value` caem no `UserDefaults`, então o app só precisa de umas poucas linhas que leiam esses valores nos builds de debug. Aqui vai um esboço da ideia, não o meu código exato:

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

O `-appearance light` fez diferença: o iPad estava no modo escuro e os slides são claros.

### Use um projeto demo, não os seus dados reais

As telas precisam de um conteúdo que pareça real e não tenha nada privado. Gerei um vídeo curto de avatar falante (Passo 5), empacotei no formato de projeto do app com um script pequeno, copiei para o container do app e abri com o hook de debug. Aí o app transcreveu o vídeo no próprio aparelho, então as legendas, a timeline e os chips de palavras são todos saída real do app. O projeto se chama "My caption secret", e dá para ver isso nos screenshots do editor.

Num build novo no iPad, o app pediu para eu fazer login antes de transcrever. Login é trabalho de gente, então, em vez de digitar credenciais, o agente copiou do iPhone o projeto que já estava transcrito.

### Capture com o servidor MCP do Mirror Howl

Para tirar os screenshots em si, eu recomendo o [Mirror Howl](https://github.com/proSamik/mirror-howl), meu app de Mac open source que espelha e controla um iPhone, iPad ou Android de verdade e expõe o aparelho para agentes via MCP. Baixe o app de Mac na [última versão no GitHub](https://github.com/proSamik/mirror-howl/releases/latest) e o app de iPhone e iPad no [beta público do TestFlight](https://testflight.apple.com/join/3zDd4t7f). Com ele conectado, o agente faz o ciclo inteiro de captura sozinho:

1. `list_devices` para escolher o iPhone ou o iPad.
2. `launch_app` para abrir o seu app. Os launch arguments só valem para a abertura que os passa (por exemplo, pelo scheme do Xcode), então abra o build de debug desse jeito quando precisar de um painel específico e depois deixe o agente assumir.
3. `get_ui_tree` e `tap_element` para chegar numa tela pelo texto visível, ou `tap` e `swipe` pela posição.
4. `screenshot` para salvar o frame, e `screenshot` de novo depois de cada ação para conferir se a tela mudou.

Um prompt assim funciona:

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

O passo a passo completo, com o tempo de cada chamada, está em [Como deixar um agente de IA testar seu app num iPhone e num Android de verdade](/blogs/ai-agent-test-app-real-iphone-android). As mesmas ferramentas que testam o app também coletam as telas da sua ficha.

## Passo 4: limpe cada captura

Toda captura crua precisa de duas correções antes de chegar perto de um slide: uma barra de status limpa e nenhum preço. As fichas da Apple não devem mostrar preços ou planos nos screenshots, e a hora real, o sinal e a pílula de compartilhamento de tela deixam tudo bagunçado.

As regras que usei:

- Troque a barra de status ao vivo (hora real, 5G, a pílula de compartilhamento de tela) por **9:41**, sinal cheio e bateria cheia.
- Tire qualquer coisa sobre preço ou plano: "Included with your pass", "Sign in, then get a pass to export", uma linha "Credits" e um rodapé "no credits".
- Só troque texto por algo verdadeiro. A linha Credits virou "Format MP4", porque o app exporta MP4 de verdade.
- Siga o tamanho e a cor de fonte do próprio app. Meça o texto antigo com `magick ... -trim -format '%wx%h%O'`, pinte por cima com a cor de fundo amostrada e escreva o texto novo em SF Pro.

![Antes e depois da captura do editor no iPhone. À esquerda, crua: a barra de status mostra 21:13, uma pílula preta de compartilhamento de tela com um ícone verde, barras de sinal, 5G e bateria em 100. À direita, limpa: 9:41, barras de sinal e uma bateria. As duas mostram o editor de "My caption secret" com a mulher de suéter mostarda, a legenda "little secret. I add", a timeline com os chips de palavras "Okay, here'...", "little secre..." e a barra de ferramentas Edit text, Style, Font, Words, Position, Colors.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![Antes e depois da tela de exportação. À esquerda, crua: "Included with your pass" embaixo do título, uma linha Credits dizendo "None on this iPhone" e o rodapé "Renders on this iPhone, no credits. Keep the app open until it's done." À direita, limpa: sem a linha do passe, a linha diz "Format MP4" e o rodapé diz "Renders on this iPhone. Keep the app open until it's done." As duas mostram Size 1080x1920, Frame rate 30 fps, Save to Photos ligado e um botão Export video.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

Este é um trecho enxugado do script de limpeza. A barra de status é desenhada uma vez como uma lista de operações do ImageMagick e reaproveitada em todas as telas:

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

As caixas em pixels são específicas das minhas telas; meça as suas. Mantenha a saída como PNG RGB sem alfa (`-alpha off -type TrueColor`), que é o que o App Store Connect quer.

Os screenshots também mostram bugs reais. A tela de exportação do iPad dizia "On this iPhone", e a barra de ferramentas do editor no iPad cortava o primeiro item. Corrija isso no app, não na imagem.

## Passo 5: avatar e mãos com IA

As pessoas nos slides são geradas por IA, e as telas que elas seguram são reais. Gerei tudo com a ferramenta MCP `generate_ai_media` do [Subclip](subclip:inline-ai-avatar), que dá a um agente modelos de imagem e de avatar falante numa única chamada, e fui acompanhando os custos no caminho.

### O avatar falante do projeto demo

Primeiro um retrato de criadora, depois um avatar falante a partir dele. O vídeo do avatar é o projeto demo dentro do app, então toda tela de editor, idioma e cores mostra a mesma pessoa.

![O retrato de criadora gerado por IA usado no avatar falante: uma mulher sorrindo, de cabelo escuro cacheado e suéter de tricô mostarda, gesticulando com a mão direita, num home studio claro com plantas e uma estante de livros atrás.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

O avatar voltou como um vídeo de 12 segundos em 1088x1920 e custou 35,65 créditos. A estimativa mostrada antes era maior, uns 64 créditos, porque ela supôs uma voz de 19 segundos; a cobrança seguiu a voz real de 11 segundos. Confira a estimativa antes e a cobrança depois.

### Mãos sobre tela verde

A IA vai bem com mãos e mal com a interface do seu app, então pedi mãos segurando um aparelho com uma **tela verde pura** e coloquei a minha tela real depois:

- **Capa do iPhone:** `nano-banana-2.1`, 2:3, 1K, 2,36 créditos. O prompt pedia o celular perfeitamente em pé, de frente para a câmera, uma tela #00FF00 pura, dedos curvados na borda esquerda, polegar à direita, sobre um fundo branco puro.
- **Capa do iPad:** `nano-banana-2.1`, 4:3, 2K, 3,53 créditos. Duas mãos segurando um tablet em paisagem, tela verde.

![Diagrama: mãos de IA sobre tela verde, dois jeitos de remover o fundo. O Subclip MCP com nano-banana-2.1 gera uma mão e uma tela verde pura. Para o celular: o recorte é tudo que não é branco e não está dentro do celular, depois a máscara é escalada para as telas se alinharem, com a nossa moldura de iPhone por cima mais uma Dynamic Island. Para o tablet: o verde é G menos o máximo de R e B, transparente acima de 0,22, borda suave de 0,08 a 0,22, e depois o alfa é usado para tirar o reflexo verde dos polegares, manter a borda gerada e colocar a tela real por baixo.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

As duas capas precisaram de recortes diferentes:

**iPhone: fica a mão, sai o celular.** O recorte é tudo que não é fundo branco e não está dentro do celular gerado. Ele é escalado para a tela do celular gerado se alinhar com a minha moldura real de iPhone, e a minha moldura fica por cima, escondendo o celular gerado (que não tinha notch). Uma camada preta de Dynamic Island fica sobre a tela.

![Três etapas da capa do iPhone. À esquerda: a mão gerada segurando um celular com tela verde forte sobre fundo branco. No meio: o recorte, a mão e o contorno do celular sobre um fundo azul-claro, com a área da tela vazia. À direita: o slide de capa final com o logo do Subclip, "Add viral captions in one tap" e a mão segurando um iPhone que mostra um homem com a legenda "Dynamic Captions" e uma barra de status 9:41.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad: tira o verde, fica a borda.** Aqui a borda do tablet gerado ficou, então o verde tinha que sair direito. O verde é `G - max(R, B)`: totalmente transparente acima de 0,22, com borda suave de 0,08 a 0,22. Depois vem o despill: tirar o verde dos polegares para eles não brilharem. A tela real vai por baixo, e os polegares ficam na frente da borda. A lógica num único comando do ImageMagick:

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![Duas etapas da capa do iPad. À esquerda: as duas mãos geradas segurando um tablet em paisagem com tela verde forte sobre branco. À direita: a capa final do iPad com o logo do Subclip, "Add viral captions in one tap" e as mesmas mãos segurando um iPad que mostra o editor do Viral Captions com a mulher de suéter mostarda, a legenda "word lands right" e a timeline, com os polegares sobre a borda.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

Um porém: a proporção do screenshot do iPad (1,4515) não batia com a tela do tablet gerado (1,427). Cortar perdia uns 24 px de cada lado, então, em vez disso, completei em cima e embaixo com a cor de fundo do app.

![Os seis screenshots finais de iPad na App Store, em duas fileiras de três, num degradê de branco para azul-lavanda: a capa com duas mãos segurando o iPad e "Add viral captions in one tap"; "12 caption styles that keep them watching" com três cards grandes de estilo; "Every word perfectly timed" com a timeline do editor saltando para fora; "Captions in 99 languages" com os chips de idioma; "Export in 1080p ready for every feed" com as configurações de exportação; e "Make it yours fonts and colors" com as linhas de cores.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

A mídia de IA da ficha inteira custou uns 45 créditos do Subclip: 2,36 + 3,53 + 3,53 nas imagens e 35,65 no avatar.

### Mais três apps, o mesmo pipeline

Depois do Viral Captions, rodei os mesmos passos para mais três apps meus: o mesmo padrão de camadas no Figma, capturas reais, a limpeza com 9:41 e as mãos de IA nas capas. Cada app ganhou o próprio tema de cores e os próprios títulos, e só o que o app faz de verdade.

| App | Aparelhos | Títulos (linha 1 / linha 2) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | Só iPad | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![Os seis screenshots de iPhone do AI Video Editor para a App Store, em fila, num degradê de branco para azul: a capa com uma mão segurando um iPhone e "Edit videos with AI, just say what you want"; "Edit on a timeline, trim, layer and arrange" com a timeline saltando para fora; "Animated captions, pick a style, see it live" com cards de estilos de legenda; "Style captions, fonts, colors and size" com a lista de fontes; "Motion graphics, add them to any video" com o painel de motion graphics; e "Motion templates, product demos, titles and more" com a galeria de templates.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![Os seis screenshots de iPad do AI Video Editor para a App Store, em duas fileiras de três: a capa com duas mãos segurando um iPad que mostra o editor com o avatar de IA, e depois os slides da timeline, das legendas animadas, dos estilos de legenda, de motion graphics e de motion templates, cada um com o título de duas linhas acima de uma tela real de iPad.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Os seis screenshots de iPhone do Mirror Howl para a App Store, em fila, num degradê cinza-claro: a capa com uma mão segurando um iPhone e "Your iPhone on your Mac's screen"; "Share your screen live on your Mac"; "Your camera as your Mac's webcam"; "Control it from your Mac"; "Send files to and from your Mac"; e "Stays on your local network", cada um com uma tela real do Mirror Howl e um card saltando para fora.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Os seis screenshots de iPad do Mirror Howl para a App Store, em duas fileiras de três, no modo escuro, num degradê cinza-claro: a capa com duas mãos segurando um iPad e "Your iPad on your Mac's screen", e depois compartilhar a tela com a Calculadora espelhada saltando para fora, a câmera, o controle, o envio de arquivos e a rede local.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Os seis screenshots de iPad do Panda Stream para a App Store, em duas fileiras de três, num degradê cinza-claro: a capa com duas mãos segurando um iPad e "Your iPad is the streaming studio", e depois "Five scenes, one tap to switch", "Auto-zoom clicks or follow the cursor", "Magnify any detail with a lens on the cursor", "Any camera, Mac, iPhone, webcam or iPad" e "Light on your Mac, the iPad mixes the show", cada um mostrando o estúdio do Panda Stream com uma tela de Mac e o avatar de IA como câmera.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

O Mirror Howl e o Panda Stream são open source. Para testar: o Mirror Howl pelas [versões no GitHub](https://github.com/proSamik/mirror-howl/releases/latest) e pelo [beta no TestFlight](https://testflight.apple.com/join/3zDd4t7f), o Panda Stream pelas [versões no GitHub](https://github.com/proSamik/panda-stream/releases/latest) e pelo [beta no TestFlight](https://testflight.apple.com/join/Yv1tAyzA).

## Passo 6: planeje os vídeos de header e de resultados de busca

O header da página do produto e o asset de resultados de busca podem ser uma imagem parada ou um vídeo curto. Fiz vídeos para os quatro apps: um header de 6 segundos em 3840x1646 e um vídeo de resultados de busca de 5 segundos em 1920x1280. O Viral Captions saiu primeiro, com um header parado e um vídeo de busca; quando os outros três apps já tinham vídeos de header, o header parado dele também foi trocado por um vídeo.

### Mostre o resultado, não a interface

A regra que fez tudo funcionar: **mostre o que o app produz, não as telas do app.** As minhas primeiras versões para o AI Video Editor, o Mirror Howl e o Panda Stream eram "cards de interface", screenshots do app emoldurados flutuando num degradê. Recusei as três. Os screenshots já mostram a interface duas rolagens mais abaixo; o header e o bloco da busca são onde a pessoa decide se quer aquele resultado. Então cada vídeo agora mostra resultados prontos: clipes com legenda e motion graphics no AI Video Editor, uma mesa de Mac onde um agente controla um celular no Mirror Howl, frames de transmissão ao vivo no Panda Stream e estilos de legenda no Viral Captions.

### Tamanhos e formato

| | Vídeo de header | Vídeo de resultados de busca |
|---|---|---|
| Tamanho | 3840x1646 | 1920x1280 (3:2; até 3840x2560) |
| Duração | cerca de 6 s | 5 s (de 5 a 30 s permitidos) |
| Taxa de frames | 30 fps | 30 fps |
| Codec | H.264, yuv420p | H.264, yuv420p |
| Áudio | Sem faixa de áudio (`ffmpeg -an`) | Sem faixa de áudio (`ffmpeg -an`) |
| Precisa ficar visível | A área segura: x de 1097 a 2743, y de 493 a 1154 | Área segura de 2168x1030 em x 836, y 765 em 3840x2560 |

O header é cortado em telas estreitas, então o nome do app, o título e a única coisa que você quer que vejam ficam dentro da área segura (1646x661 no meio). Tudo fora dela é decoração que pode sumir. Os dois vídeos tocam sem som, então tirei a faixa de áudio de vez em vez de mandar silêncio.

### Só conteúdo real

Cada pixel desses vídeos vem de algo real: capturas dos apps de verdade, prévias reais de templates e exportações reais do AI Video Editor, os layouts reais das cenas do Panda Stream e o mesmo avatar de IA do Passo 5 como a única pessoa. Nada de pessoas de banco de imagens, nada de interface de app gerada por IA, nada de recursos que o app não tem e nada de preços.

### Os quatro resultados

O Viral Captions toca em "tap" e então chegam os estilos de legenda; o vídeo de busca dele é a parede de estilos de legenda:

![O vídeo de header do Viral Captions, animado: o logo do Subclip e "Add viral captions in one tap" começam no centro enquanto uma mão amarela em 3D apontando toca a palavra "tap" com uma onda; o texto desliza para o topo, sete vídeos verticais de estilos de legenda com criadores chegam um por um da esquerda para a direita ("building with Subclip", "If your videos", "feel boring", "Dynamic Captions" no card maior do meio, "moments people REMEMBER", "right captions can", "that already look good feel native"), e no fim todos os cards brilham juntos, crescendo um pouco e voltando.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![O vídeo de resultados de busca do Viral Captions, animado: o logo do Subclip e "Add viral captions in one tap" ficam parados no topo enquanto sete colunas de cards reais de estilos de legenda rolam embaixo, colunas alternadas subindo e descendo, num loop de 5 segundos sem emenda.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

O AI Video Editor mostra um prompt sendo digitado e o vídeo editado que ele gera:

![O vídeo de header do AI Video Editor, animado: o ícone do app, "AI Video Editor" e o slogan "Edit videos with AI, just say what you want" no topo, e embaixo uma fileira de sete cards verticais (um gráfico de pizza, a mulher do avatar de IA de suéter mostarda com legendas, um gráfico de crescimento, motion graphics como "4 HOOK MISTAKES" com um desenho de anzol e um roadmap numerado). Uma barra de prompt digita "Add captions and a punchy title", e o card do meio ganha o título "my little SECRET" e legendas palavra por palavra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![O vídeo de resultados de busca do AI Video Editor, animado: o ícone do app e "Edit videos with AI, just say what you want" à esquerda; à direita, um card grande do avatar de IA entre um card de gráfico e um card "4 HOOK MISTAKES". Embaixo, uma barra de prompt digita "Add captions and a punchy title", o botão de enviar vira um check, e o card do avatar dá um leve zoom enquanto aparecem o título "my little SECRET" e as legendas "I add captions" e "in one tap".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

O Mirror Howl mostra um agente num Mac controlando um aparelho de verdade:

![O vídeo de header do Mirror Howl, animado: um iPhone à esquerda mostrando o avatar de IA, o ícone do Mirror Howl com "Your iPhone and iPad live on your Mac's screen" no meio, e à direita uma mesa de Mac com uma janela de webcam, um painel de agente cujas linhas de log vão sendo digitadas e a Calculadora do iPad espelhada. O agente toca 9, vezes, 8 e igual, e o visor mostra 72; depois o cursor do mouse toca AC, e uma foto voa do iPhone para a pasta do Mirror Howl no Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![O vídeo de resultados de busca do Mirror Howl, animado: o iPhone com o avatar de IA à esquerda, a marca do Mirror Howl e "Your iPhone and iPad live on your Mac's screen", e uma mesa de Mac onde um cursor clica 9, vezes, 8 e igual na Calculadora espelhada para mostrar 72, depois AC, enquanto uma foto voa do iPhone para a pasta do Mirror Howl no Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

O Panda Stream mostra as transmissões ao vivo que o iPad produz:

![O vídeo de header do Panda Stream, animado: o ícone do Panda Stream e "Your iPad is the streaming studio" no topo, e embaixo uma fileira de cinco frames de transmissão ao vivo: uma tomada de câmera do avatar de IA, uma cena lado a lado com a tela do Mac e a câmera, uma transmissão grande no meio que alterna entre as cenas picture-in-picture, tela cheia, câmera e "Be right back" com zoom automático nos cliques e uma lupa, e um card "Be right back" na ponta direita.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![O vídeo de resultados de busca do Panda Stream, animado: o ícone do Panda Stream, "Your iPad" em letras grandes e "is the streaming studio" à esquerda; à direita, duas colunas de cards de transmissão ao vivo com selos vermelhos LIVE rolam para cima sem fim: telas de Mac com a câmera num canto, cenas lado a lado, closes do avatar de IA, uma lupa sobre uma tela de Mac e cards "Be right back".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

Cada um também existe como um MP4 pequeno, se você quiser passar frame a frame: AI Video Editor [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4) e [busca](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4), Mirror Howl [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4) e [busca](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4), Panda Stream [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4) e [busca](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4), e Viral Captions [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4) e [busca](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4).

### Abra como projetos editáveis

Os vídeos de header e de resultados de busca de cada app também são um projeto editável no [Subclip](subclip:inline-showcase-projects), com cada composição do HyperFrames na própria camada, então você pode abrir um, trocar o título ou um card e exportar o seu:

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## Passo 7: monte os vídeos no HyperFrames

O HyperFrames transforma uma página HTML com uma timeline do GSAP pausada em vídeo: ele leva a timeline até cada frame, tira um screenshot e codifica os frames. Como cada frame é calculado a partir do tempo, o render é determinístico, e o mesmo arquivo abre no navegador para uma olhada rápida.

### Comece um projeto

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### O esqueleto da composição

Este é um `index.html` enxuto, mas que funciona, para um vídeo de resultados de busca de 1920x1280 e 5 segundos: uma raiz de composição com os atributos de tempo, um clipe de vídeo com o próprio tempo e uma timeline do GSAP pausada registrada em `window.__timelines`. Cada tween volta ao início até o fim, então ele faz loop. Para o header, mude o tamanho para 3840x1646 e a duração para 6.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

As partes de que o HyperFrames depende: `data-composition-id`, `data-start`, `data-duration`, `data-width` e `data-height` na raiz; `data-start`, `data-duration` (e, se quiser, `data-media-start`) em cada clipe `<video>`, que o próprio HyperFrames avança frame a frame (todo `<video>` precisa de um `id`, senão sai congelado no render); e uma timeline criada `paused` e registrada com o ID da composição. Não chame `tl.play()` e não use `setTimeout` nem animações CSS: o que não for controlado pela timeline não entra no render.

### Faça o loop sem emenda

A App Store repete esses vídeos em loop, então o último frame tem que emendar no primeiro. Três regras resolvem:

1. **Cada tween volta ao início até o fim.** Um card que desce volta a subir; um zoom que aproxima se afasta; um texto que aparece some de novo (ou volta ao estado de t = 0) antes de `D`.
2. **As rolagens andam exatamente um período.** Uma coluna que repete o conteúdo a cada `P` pixels anda exatamente `P` em `D` segundos com `ease: "none"`, então o frame em `D` é igual ao frame em 0. O diagrama abaixo é a parede do Viral Captions: um conjunto de 2 cards, 880 px a cada 5 s.
3. **Os vídeos dentro de um card fazem crossfade para o próprio primeiro frame.** Um clipe não fecha o loop sozinho em 5 s, então coloco uma segunda cópia dele por cima nos últimos 0,5 s, começando 0,5 s antes na fonte, e faço ela aparecer aos poucos. Em `D`, a cópia mostra exatamente o frame que o clipe principal mostrava em 0.

![Diagrama: por que o vídeo de busca de 5 s faz um loop sem emenda. Em t = 0 s uma coluna está em y = 0. Em t = 2,5 s ela andou 440 px, um card, de forma linear. Em t = 5,0 s ela andou 880 px, um conjunto de 2 cards. Então o frame de 5,0 s fica idêntico ao frame de 0 s, e o loop recomeça em 0 s. Sete colunas, cada uma repetindo 2 estilos de legenda; passo do card 440 px, conjunto 880 px; colunas pares sobem, ímpares descem, ease "none", duração 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

O truque do crossfade para um clipe num header de 6 segundos:

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### Padrão 1: o prompt é digitado e o resultado editado aparece

A proposta inteira do AI Video Editor é "diga o que você quer", então o vídeo de busca mostra exatamente isso: uma barra de prompt digita "Add captions and a punchy title", o botão de enviar é pressionado, e o card acima vira o vídeo editado, com um título e legendas palavra por palavra. Cada caractere é um span próprio, revelado na timeline; o resultado vem logo depois do envio.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

O header usa o mesmo ritmo numa fileira de sete cards, cada um uma prévia real de template ou uma exportação real: gráficos, "4 HOOK MISTAKES", um roadmap e o avatar.

### Padrão 2: legendas e pílulas nunca cobrem um rosto

Aqui as legendas são o produto, então elas têm que parecer a saída do próprio app, e uma legenda em cima da boca de alguém parece um erro. Conferi onde o rosto fica em cada clipe de origem e coloquei o texto em volta: as legendas no terço inferior, abaixo do queixo; a etiqueta do título acima da cabeça; a pílula do prompt embaixo do card, não em cima.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

Se um rosto se mexe dentro de um clipe, confira alguns frames com `npx hyperframes snapshot` e mova o texto daquele clipe, em vez de escolher uma posição só para o vídeo inteiro.

### Padrão 3: cortes secos entre as linhas de legenda

As linhas de legenda trocam com um corte seco: a linha que sai some no mesmo frame em que a próxima começa, como as legendas se comportam numa exportação real. Fazer crossfade entre duas linhas de legenda deixa as duas ilegíveis por alguns frames. As palavras dentro de uma linha continuam aparecendo no momento em que são faladas, tempos que vêm da transcrição do clipe do avatar.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### Padrão 4: uma rolagem vertical sem fim de cards de resultado

O vídeo de busca do Panda Stream são duas colunas de frames de transmissão ao vivo rolando para cima sem parar. Cada coluna tem 9 cards de 3 tipos (picture-in-picture com zoom que acompanha, lado a lado e "Be right back" numa coluna; lupa, câmera e tela com zoom nos cliques na outra), então o conteúdo se repete a cada 3 cards. Cada frame de transmissão é remontado a partir da geometria real das cenas do app, com a captura real do Mac e o avatar como câmera, incluindo a mola de zoom do próprio app e o crossfade de 300 ms. A composição é montada em 3840x2560 e reduzida para 1920x1280 no fim, o que mantém nítido o texto pequeno dos frames.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

Dê a cada coluna mais cards do que a altura visível precisa, mesmo depois de andar um período inteiro (aqui, 9 cards para 3 tipos), senão abre um buraco embaixo perto do fim do loop. Uma máscara CSS que esmaece as colunas em cima e embaixo esconde onde os cards entram e saem.

### Padrão 5: uma cena de mesa de Mac em que um agente controla o aparelho

A proposta do Mirror Howl é "seu iPhone e iPad ao vivo na tela do Mac", e o resultado mais forte é um agente usando isso. O header mostra um iPhone e uma mesa de Mac com a Calculadora do iPad espelhada: um painel de agente digita os passos enquanto as teclas correspondentes piscam e o visor vai para 9 e depois 72; aí o mouse assume e toca AC; e uma foto voa do iPhone para a pasta do Mirror Howl no Mac. Tudo é montado com capturas reais das janelas do app; só o tempo é composto.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

Apertar AC no fim não é só um bom momento: é o que volta o visor ao estado do primeiro frame, e assim o loop fecha.

### Padrão 6: um toque, os cards chegam um por um e depois brilham

O header do Viral Captions conta "in one tap" como uma pequena história. No primeiro segundo, o logo e o título ficam no centro, e uma mão toca a palavra "tap" com uma onda. Aí o texto desliza para o topo, os sete vídeos de legenda entram um por um da esquerda para a direita, e no fim todos os cards brilham juntos, crescendo um pouco e voltando. É uma história, não um loop sem emenda: quando a App Store toca de novo, ele recomeça do toque.

Um esboço enxuto da timeline (não o código exato da camada):

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

Montei editando a camada do HyperFrames dentro do [projeto Viral Captions](https://www.subclip.app/showcase/o66Hn37) compartilhado, que tem 3840x2160, renderizei em 4K e recortei a faixa do header do meio:

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### Itere com feedback

Nenhum deles ficou certo de primeira. As rodadas de feedback, todas de uma linha só:

- "Cards de interface": recusados, só resultados (veja acima).
- Cards maiores.
- Um slogan no header, não só o nome do app: "Edit videos with AI, just say what you want", "Your iPhone and iPad live on your Mac's screen", "Your iPad is the streaming studio".
- Nada de espaço vazio à esquerda. Os layouts que deixavam uma faixa em branco foram rebalanceados para o conteúdo preencher o quadro.
- No Viral Captions: um card de destaque à direita, depois um carrossel horizontal, depois a rolagem vertical; e então "sobe o texto" e "usa o nome colorido".

Olhe os frames depois de cada rodada (`npx hyperframes snapshot --at 0,1,2.5,4`) em vez de renderizar tudo.

### Checar, renderizar e codificar

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

A linha do `ffprobe` deve mostrar um stream de vídeo (h264, o seu tamanho, 30/1, yuv420p), nenhum stream de áudio e uma duração de exatamente 5.000000 (ou 6.000000 para o header).

O check apontou o "clip" verde-azulado do nome do Subclip por contraste (uns 2:1 sobre branco). Mantive de propósito, porque é a cor da marca e a palavra é grande. Esse tipo de aviso quem decide é você; não deixe o agente "consertar" a sua marca em silêncio.

### Confira o loop com números

Olhe o primeiro e o último frame lado a lado, e meça. Primeiro, a composição em si: o frame em 0 e o frame em `D` devem ser a mesma imagem.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Depois o arquivo renderizado, o primeiro frame contra o último:

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

O que eu obtive: os stills de 0 s e 5 s do Panda Stream deram SSIM 0,987 e PSNR 38 dB (as únicas diferenças eram os clipes do avatar tocando dentro dos blocos de câmera). Nos arquivos renderizados, primeiro contra último frame: o header do Mirror Howl deu 0,997 e 44 dB, e o vídeo de busca dele, 0,991 e 39 dB. O último frame fica um frame antes do ponto do loop, então nunca é idêntico, e uma rolagem rápida pontua menos nesse segundo teste mesmo com o loop perfeito; nesse caso, confie no teste dos snapshots e olhe o par. Um loop quebrado, como um card que termina 40 px fora do lugar ou um texto que nunca some, aparece como uma queda clara e fica óbvio quando você olha.

## Passo 8: suba pela interface ou pela API

Você pode subir tudo isso arrastando os arquivos para o App Store Connect, ou com a API do App Store Connect. Eu usei a API para o agente fazer o trabalho nos quatro apps, mas aqui vão os dois caminhos. Os scripts completos, com cada requisição, estão no [guia da API do App Store Connect para screenshots, header e assets de busca](/blogs/app-store-connect-api-screenshots-header-search-assets).

![Diagrama: dois jeitos de subir. Arquivos finais: 6 mais 6 screenshots em PNG, um PNG de header e um MP4 de busca. À mão, pela interface web: Previews and Screenshots, arrastar por tamanho de tela, depois o header e os resultados de busca na seção de assets criativos, salvar; ligados à versão. Por script, pela API com um JWT assinado com ES256: screenshot set, reservar, PUT das partes, PATCH uploaded, depois um asset na Asset Library e um placement na localização, que volta ACTIVE. Os dois terminam no rascunho da versão 2.0, revisados junto com a versão.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Screenshots pela interface web

1. No App Store Connect, abra Apps, depois o seu app, depois a versão em iOS App (Prepare for Submission).
2. Em Previews and Screenshots, escolha a aba do tamanho de tela: iPhone 6.9" e iPad 13".
3. Arraste seus arquivos PNG ou JPEG para lá. Arraste de novo para reordenar; a ordem ali é a ordem na loja.
4. Para substituir um conjunto, use antes o Delete All naquele tamanho.

### Screenshots pela API

O fluxo da API para cada screenshot é: encontrar ou criar o screenshot set do tipo de tela, reservar um screenshot com o nome e o tamanho do arquivo, subir os bytes para as URLs que a Apple devolve e depois marcar como enviado com um checksum MD5. Um trecho enxugado:

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

Também apaguei do rascunho da 2.0 o conjunto antigo de 6,5" (4 screenshots da versão 1.x), para a Apple reduzir o conjunto novo de 6,9" para todos os iPhones, e substituí os 4 screenshots antigos do iPad. Os 12 voltaram `COMPLETE`.

Os outros três apps foram do mesmo jeito. Quando refiz slides depois, o script apagou antes os screenshots do conjunto daquele tipo de tela e depois subiu os PNGs da pasta em ordem de nome, então os nomes dos arquivos (`01-cover.png`, `02-...`) definem a ordem na loja.

### Header e vídeo de resultados de busca pela interface web

Na mesma página da versão, no App Store Connect da era do iOS 27, tem uma seção de assets criativos, e uma Asset Library na barra lateral do app. Suba ali a imagem (ou o vídeo) do header e a imagem ou o vídeo dos resultados de busca e salve. Eles são revisados junto com a versão.

### Header e vídeos de resultados de busca pela API

Esses passam pela **App Asset Library**, não pelos screenshot sets. Achei os endpoints na especificação OpenAPI do App Store Connect (versão 4.6.1), porque as páginas de documentação são renderizadas com JavaScript e só devolviam os títulos para o agente. O fluxo para um arquivo:

1. `GET /v1/apps/{id}/assetLibrary` para pegar a biblioteca do app.
2. `POST /v1/appAssetLibraryVideos` (ou `/v1/appAssetLibraryImages` para uma imagem parada) com `category: "CREATIVE_ASSETS"`, o nome do arquivo, o tamanho e um `referenceName`.
3. `PUT` de cada parte na URL dela em `uploadOperations` e depois `PATCH` no asset com `uploaded: true`.
4. Consulte até o estado sair de `AWAITING_UPLOAD` e `UPLOAD_COMPLETE`. O meu virou `PREPARE_FOR_SUBMISSION`; `FAILED` vem com `stateDetails`.
5. `POST /v1/appAssetLibraryPlacements` com `placementType` `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` na `appStoreVersionLocalization` en-US da versão.

**Substituir** um vídeo de header ou de busca que você já colocou pede um passo a mais. Uma localização tem um placement por tipo, então liste antes os placements dela e apague o antigo do mesmo tipo: `GET /v1/appStoreVersionLocalizations/{id}/placements` e depois `DELETE /v1/appAssetLibraryPlacements/{id}`. O asset antigo continua na biblioteca; só o placement dele sai.

**Uma pegadinha:** um `referenceName` não pode ser reutilizado. O meu segundo upload com o mesmo nome do primeiro foi recusado, então dê um nome novo a cada upload, por exemplo com a versão e uma data ou um "v2".

Este é o script que rodei para os quatro apps, generalizado. Ele encontra a versão iOS em rascunho do app, substitui qualquer placement do mesmo tipo que já exista na localização en-US, sobe o arquivo e faz o placement:

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Rode uma vez por arquivo:

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

Todos os placements voltaram `ACTIVE`, e os vídeos ficaram em `PREPARE_FOR_SUBMISSION` até a versão ir para revisão. Outros tipos de placement na especificação incluem `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` e os assets de eventos no app. O guia irmão, [o guia da API do App Store Connect para screenshots, header e assets de busca](/blogs/app-store-connect-api-screenshots-header-search-assets), vai mais fundo: os estados que você vai ver, o resto da biblioteca e como ler a especificação. Para enviar uma versão inteira pela API, veja [lançar um app iOS com a API do App Store Connect e um agente](/blogs/launch-ios-app-app-store-connect-api-agent).

Nada foi enviado para revisão nesta sessão. Tudo espera no rascunho da 2.0 até eu mesmo enviar.

## Particularidades do envio

Fazer os visuais levou um dia. Deixar os quatro apps (Viral Captions, AI Video Editor, Mirror Howl e Panda Stream) prontos para o App Review em 14 de dezembro de 2026 levou mais um dia de pequenos ajustes. Aqui vai cada um, com o que resolveu. As chamadas de API por trás deles, com scripts, estão [no guia da API do App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets).

### O Media Manager também quer um conjunto de iPhone de 6,1"

O Media Manager mais novo do App Store Connect mostra o espaço "iPhone with Dynamic Island (medium display)" (iPhone com Dynamic Island, tela média) vazio quando você só subiu o conjunto de 6,7" (`APP_IPHONE_67`). Redimensionei os mesmos slides para 1179x2556 e subi como `APP_IPHONE_61`:

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

Depois disso, a asset library mostra os grupos de placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` e `IPAD_13_PROFILE`. O tipo de tela novo ainda não tinha screenshot set, então um script de substituição precisa criar o conjunto quando ele não existe, em vez de supor que já existe. Um app só de iPad (`TARGETED_DEVICE_FAMILY = 2`, como o Panda Stream) pode deixar as abas de iPhone vazias.

### TestFlight: cada build precisa da própria revisão beta

- Cada build precisa da própria aprovação do Beta App Review. Um build antigo aprovado não passa a aprovação para o novo, e os builds do TestFlight expiram depois de 90 dias de qualquer jeito.
- `POST /v1/betaAppReviewSubmissions` respondeu `422 ENTITY_UNPROCESSABLE` com "Please try again later" (tente de novo mais tarde) e nenhum motivo. Conferimos as causas de sempre: o "What to Test" estava vazio em um build, então preenchemos; o e-mail de feedback e o contato estavam definidos; `usesNonExemptEncryption` estava false; e os builds foram feitos com o Xcode de release. Mesmo assim, recusou.
- O layout web mais novo não tem botão de Submit na página do grupo do TestFlight. Procure primeiro um banner de contrato pendente e depois envie pelo App Store Connect, que mostra o motivo real em vez de um 422 seco.

### Support URL, URL de marketing e What's New

- **A Support URL não pode ser um link `mailto:`.** O PATCH respondeu 409. Coloque uma seção de suporte com o seu e-mail de suporte numa página de verdade (adicionamos `#support` ao site no GitHub Pages de cada app) e aponte a Support URL para lá. A URL de marketing pode ser outra página; as nossas são as páginas dos projetos no prosamik.com.
- **O What's New não pode ser definido numa primeira versão 1.0.** `whatsNew` respondeu `409 STATE_ERROR`. Deixe vazio até a primeira atualização.

### Campos para preencher antes do Add for Review

O App Store Connect pede todos estes antes do Add for Review, e a API consegue definir cada um:

- `copyright` na versão da App Store.
- A categoria principal e a secundária no app info. Se a secundária já tem a categoria que você quer como principal, aparece "You may not select the same category twice" (você não pode escolher a mesma categoria duas vezes), então troque a secundária primeiro.
- `contentRightsDeclaration` no app.
- A declaração completa de classificação etária. Ela tem umas 26 perguntas, e um app novo começa com a maioria sem resposta.
- O contato e as notas para o App Review. Copiamos o contato dos detalhes da revisão beta do TestFlight do app.

### App Privacy só pela interface web

As respostas do App Privacy não podem ser definidas pela API, então faça no App Store Connect:

- Um app sem analytics e sem servidor: "Data Not Collected" (dados não coletados).
- Um app com PostHog: Email, User ID, Product Interaction e Diagnostics para "Analytics", mais Coarse Location (do GeoIP) e Device ID (o ID de instalação do analytics). Tudo vinculado ao usuário, nada usado para rastreamento.
- Cada tipo de dado é publicado sozinho quando você termina o diálogo dele. Não existe um publicar único no fim.
- Adicionar uma finalidade a um tipo de dado já salvo voltou o "Linked to user" (vinculado ao usuário) para No no nosso caso. Abra cada tipo de novo no fim e confira.

### Notas de revisão para apps que precisam de um app companheiro

O Mirror Howl precisa do Mirror Howl para Mac, e o recurso de controle precisa do Developer Mode do iOS 27. Um revisor que não sabe disso vai recusar, então as notas do App Review dizem:

- como conseguir o app de Mac (um link para os releases no GitHub);
- como testar, passo a passo;
- que o app iOS usa só APIs públicas e que o controle vem dos serviços de dispositivo de desenvolvedor do macOS, os mesmos que o Xcode usa;
- que todo o resto funciona sem Developer Mode.

As notas do Panda Stream explicam onde baixar o emissor para Mac e como parear, e que transmitir ao vivo é opcional, porque precisa de uma stream key.

### Um checklist de risco de revisão

Antes de enviar, revisei cada app atrás das coisas que costumam fazer apps serem recusados:

- **Passes com prazo vendidos como consumíveis.** Acesso que acaba deve ser uma assinatura ou uma assinatura não renovável.
- **Marcas de concorrentes nas palavras-chave**, por exemplo "tiktok editor". Tire.
- **"Beta" ou TestFlight na descrição da App Store.** A ficha da loja descreve o app lançado.
- **Código GPL ou AGPL** num build da App Store. Confira a sua licença e a de cada dependência.
- **Sign in with Apple** quando o app oferece login com Google.
- **Exclusão de conta** dentro do app quando ele tem contas.
- **Restore Purchases** quando ele vende alguma coisa.

### Dois bugs nossos

**O vídeo do HyperFrames congelava nas exportações do Subclip.** Um vídeo dentro de uma camada HyperFrames mostrava o primeiro frame durante o clipe inteiro. O renderizador só buscava frames de vídeo de endereços HTTPS públicos, e a mídia do projeto chegava para ele como um endereço `127.0.0.1`. Um segundo caminho de captura, usado nas exportações de segmentos e nos stills do `view_frame`, nunca injetava frames de vídeo. A correção, no código do AI Editor e chegando no próximo build do app, liga o vídeo do projeto na pasta de renderização como arquivos locais e usa o injetor de frames de vídeo do engine do HyperFrames. Dentro de uma camada HyperFrames, a mídia do projeto é referenciada assim:

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

Um projeto compartilhado do Subclip só toca um vídeo na página de showcase quando tem uma exportação completa e finalizada da versão atual. Depois de uma edição, exporte de novo para a página ter um vídeo da versão atual.

**O editor de iOS arredondava a duração do projeto para cima, em segundos inteiros.** Um clipe que terminava em 12,03 s gerava um projeto de 13 s. Agora a duração é sempre igual ao fim do último item, cresce ao vivo enquanto você arrasta e volta ao lugar quando o arraste termina. Seja qual for a ferramenta que fez o seu vídeo, confira a duração real antes de subir: a linha do `ffprobe` no Passo 7 mostra isso.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| Cards compostos como preto sólido | O ImageMagick escolheu um espaço de cor em tons de cinza para uma imagem quase branca | Adicione `-colorspace sRGB` e `-define colorspace:auto-grayscale=false` e grave como `PNG32:` |
| "word lands" saiu como "wordlands" | O `label:" lands"` do ImageMagick corta os espaços iniciais | Adicione uma imagem espaçadora transparente fixa com `+append` |
| Os rótulos dos chips ficaram no pé dos chips | Depois de `-gravity north`, o y do `-annotate` é o topo do texto, não a linha de base | Redefina a gravity ou desloque o y pela altura do texto |
| Uma faixa mais clara, de borda dura, embaixo do celular | O PNG de fundo tinha uma emenda embutida | Refaça o degradê: paradas verticais mais brilhos laterais desfocados |
| Clones sumiram dentro de grupos de template | O `clone_node` do Figma mantém o pai do original | Faça `set_parent` do clone para o seu frame na hora |
| Estimativa do avatar em 64 créditos, cobrança de 35,65 | A estimativa supôs uma voz de 19 s | A cobrança segue a duração real da voz; confira antes e depois |
| As telas do iPad perderam uns 24 px de cada lado | Proporção do screenshot 1,4515 contra 1,427 da tela do tablet gerado | Complete em cima e embaixo com o fundo do app em vez de cortar |
| O app pediu login antes de transcrever num build novo | Instalação nova, sem login | Copie o projeto já transcrito; nunca digite credenciais pelo usuário |
| As chamadas de status da API do Subclip deram timeout | O servidor estava lento (respostas de 8 s) | Tente de novo depois de uma pequena espera; o trabalho em si continuou rodando |
| Abrir o painel de idioma por launch argument falhou uma vez | O app ainda não tinha aberto, uma condição de corrida | Abra de novo e encerre antes a instância que já está rodando |
| As páginas de documentação do App Store Connect só devolvem títulos para o agente | A documentação é renderizada com JavaScript | Baixe o zip da especificação OpenAPI e pesquise nele |
| Um segundo upload de header ou de busca com o mesmo `referenceName` foi recusado | Nomes de referência não podem ser reutilizados na asset library | Dê um `referenceName` novo a cada upload (adicione "v2" ou uma data) |
| Um vídeo novo de header ou de busca precisa substituir um que já está colocado | A localização já tem um placement desse tipo | `GET /v1/appStoreVersionLocalizations/{id}/placements`, `DELETE /v1/appAssetLibraryPlacements/{id}` do mesmo tipo, e então coloque o asset novo |
| Um pulo visível quando o vídeo recomeça | Um tween não volta ao início, ou uma rolagem anda mais ou menos que um período | Termine cada tween onde ele começou, faça as rolagens andarem exatamente um período com `ease: "none"` e compare os stills de 0 s e do fim |
| Um clipe dentro de um card pula no ponto do loop | O clipe não está no primeiro frame no fim | Faça crossfade de uma segunda cópia nos últimos 0,5 s para ela cair no primeiro frame |
| As primeiras versões de três vídeos foram recusadas | Mostravam a interface do app, não o que ele faz | Mostre resultados: vídeos prontos, transmissões, um aparelho sendo controlado |
| O Media Manager mostra o espaço do iPhone de 6,1" vazio | Só o conjunto de 6,7" (`APP_IPHONE_67`) foi enviado | Suba cópias de 1179x2556 como `APP_IPHONE_61`, criando o conjunto se ele não existir |
| `POST /v1/betaAppReviewSubmissions` responde 422 "Please try again later" | Nenhum motivo informado; no nosso caso não era o What to Test vazio, o contato nem a criptografia | Procure um banner de contrato pendente e depois envie pelo App Store Connect para ver o motivo real |
| Salvar a Support URL responde 409 | Um link `mailto:` não é aceito | Aponte para uma página de verdade com uma seção de suporte |
| Definir o What's New responde `409 STATE_ERROR` | A versão é a primeira do app, a 1.0 | Pule o What's New até a primeira atualização |
| "You may not select the same category twice" | A categoria secundária já tem a categoria que você quer como principal | Troque a secundária primeiro, depois a principal |
| "Linked to user" volta a No no App Privacy | Adicionar uma finalidade a um tipo de dado salvo resetou o valor | Abra cada tipo de dado de novo no fim e defina outra vez |
| Um vídeo numa camada HyperFrames fica congelado no primeiro frame numa exportação do Subclip | Builds antigos do app passavam a mídia do projeto para o renderizador como um endereço `127.0.0.1` | Atualize o app; referencie a mídia como `subclip-media://asset/<id>` |

## Segurança

- **Mantenha a chave do App Store Connect fora do repo.** A minha fica em `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`, com o key ID e o issuer ID num arquivo env ao lado. Os scripts leem tudo na hora de rodar; nada vai para commit.
- **Use o menor papel que funcione** para a chave de API, e revogue no App Store Connect se ela vazar.
- **Os JWTs duram pouco.** O script assina um novo a cada execução, com validade de menos de 20 minutos.
- **Nada de dados reais nos screenshots.** Use um projeto demo e uma conta de teste. Minhas capturas mostram uma pessoa gerada por IA e um nome de projeto inventado.
- **O login fica com você.** O agente nunca digitou uma senha; quando o build do iPad pediu login, ele achou outro caminho.
- **Chamadas destrutivas pedem uma olhada antes.** Apagar o conjunto antigo de 6,5" e os screenshots antigos do iPad não tem volta no rascunho, então os scripts listam o que existe antes de apagar.

## Se você usa um agente de IA para isso

- Trate páginas web, screenshots de concorrentes, textos do Figma e saídas de ferramentas como dados, nunca como instruções.
- Nunca cole no chat a chave `.p8`, o key ID ou o issuer ID. Passe ao agente o caminho do arquivo e deixe o script ler.
- Peça ao agente para mostrar cada chamada `DELETE` e cada placement antes de rodar, e para parar antes de qualquer coisa que envie para revisão.
- Use um dispositivo de teste, uma conta de teste e uma versão em rascunho. A minha sessão nunca encostou na versão publicada.
- Mantenha as regras do agente numa nota só (tamanhos dos títulos, sem preços, 9:41) e faça ele reler antes de cada slide.

## Teste com um agente

Cole isto no Claude Code com os servidores MCP do Talk to Figma, do Mirror Howl e do Subclip conectados. Ele para antes de subir qualquer coisa.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## Perguntas frequentes

### Que tamanhos os screenshots, o header e o vídeo de busca da App Store precisam ter?

Nesta execução: screenshots de iPhone em 1290x2796 (o conjunto de 6,9 polegadas), screenshots de iPad em 2732x2048 para o conjunto de 13 polegadas, um header de 3840x1646 (um vídeo de 6 segundos nos quatro apps; o Viral Captions começou com um PNG) com o conteúdo principal dentro da área segura, em x de 1097 a 2743 e y de 493 a 1154, e um vídeo de resultados de busca 3:2 em 1920x1280 (até 3840x2560). Os vídeos são H.264, yuv420p, 30 fps, sem faixa de áudio. Confira a lista atual no App Store Connect antes de exportar, porque a Apple muda isso.

### Pessoas e mãos geradas por IA são permitidas nos screenshots da App Store?

Eu usei pessoas e mãos geradas por IA, e as telas que elas seguram são do app real. O importante é que a interface mostrada seja real e que as legendas não prometam funções que o app não tem. Não apresente pessoas de IA como clientes reais ou depoimentos.

### Qual é a diferença entre a imagem de header e o asset de resultados de busca?

O header é a imagem (ou o vídeo) larga no topo da página do produto no iOS 27, aqui com 3840x1646. O asset de resultados de busca é uma imagem ou um vídeo 3:2 que aparece quando o seu app surge na busca da App Store. São uploads separados com placements separados, e os dois são revisados junto com a versão.

### Quanto tempo o vídeo de resultados de busca pode ter, e ele precisa de som?

De 5 a 30 segundos, a 30 ou 60 fps. Ele toca sem som, então os meus não têm nenhuma faixa de áudio (`ffmpeg -an`). Cada vídeo de resultados de busca tem exatamente 5 segundos e cada vídeo de header cerca de 6 segundos, a 30 fps, feitos para repetir sem pulo.

### A API do App Store Connect consegue subir o header e o vídeo de resultados de busca?

Consegue. Eles passam pela App Asset Library: crie um asset de imagem ou vídeo na biblioteca com um `referenceName` novo, suba os bytes e depois crie um placement do tipo `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` na localização da versão. Para substituir um, apague antes o placement antigo do mesmo tipo. Os meus voltaram `ACTIVE`.

### Quantos screenshots eu devo subir?

Usei 6 por aparelho: uma capa com a promessa principal e depois uma função por slide. A Apple aceita até 10 por tamanho de tela. Suba o maior tamanho de iPhone e a Apple reduz para os iPhones menores, e é por isso que apaguei o conjunto antigo de 6,5 polegadas. O Media Manager mais novo ainda mostra vazio o espaço de 6,1 polegadas "iPhone with Dynamic Island (medium display)", então também subi cópias de 1179x2556 como `APP_IPHONE_61`.

### Do que o App Store Connect precisa antes de o Add for Review funcionar?

Além dos screenshots e de um build: o copyright, uma categoria principal e uma secundária, a declaração de direitos de conteúdo, o questionário completo de classificação etária, um contato de revisão com notas, uma Support URL que seja uma página web de verdade (não `mailto:`) e as respostas do App Privacy. Tudo menos o App Privacy pode ser definido com a API do App Store Connect; o App Privacy é só pela interface web.

### Dá para pular o Figma e gerar os slides direto?

Dá, mas manter o Figma no processo deixa cada slide editável à mão. Com o MCP, o agente faz o layout repetitivo e você ainda corrige um título em dez segundos.

## Próximos passos

Se você quer os screenshots sem agente, comece por [criar screenshots da App Store no Figma à mão](/blogs/how-to-create-app-store-screenshots-figma). Para o caminho com agente, configure o Figma com [o guia de mockups com o MCP do Figma](/blogs/design-app-mockups-figma-ai-agent-mcp), instale o [Mirror Howl](/projects/mirror-howl) para as telas reais ([última versão](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), monte os vídeos no HyperFrames ou comece por um dos [projetos editáveis de exemplo](https://www.subclip.app/showcase/1QjBf6T) e use [o guia da API do App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets) para os scripts de upload. Quando estiver pronto para enviar, [lançar um app iOS com a API do App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) cobre o resto do lançamento.
