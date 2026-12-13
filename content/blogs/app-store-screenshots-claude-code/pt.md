---
title: Como fiz os screenshots, o header e o vídeo de busca da App Store com o Claude Code
seoTitle: Screenshots, header e vídeo da App Store com o Claude Code
description: Como o Claude Code fez 12 screenshots da App Store, um header e um vídeo de resultados de busca no Figma e no HyperFrames, e subiu tudo pela interface ou API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, gerador de screenshots app store, screenshots app store com ia, imagem de header app store, vídeo dos resultados de busca app store, tamanhos de screenshots app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS e ferramentas MCP, para um agente gerar as mãos, os retratos e os avatares falantes que screenshots e previews pedem.
rankizzBlurb: O Rankizz acompanha o ranking de palavras-chave na App Store e como os guias do seu app ranqueiam e são citados pela busca com IA, um bom teste depois de uma ficha nova.
---

Dei uma tarefa só para o Claude Code: montar a ficha inteira da App Store para a versão 2.0 do meu app iOS, o Viral Captions, do [Subclip](subclip:inline-viral-captions). Isso queria dizer 6 screenshots de iPhone, 6 de iPad, a nova imagem de header da página do produto e um vídeo de resultados de busca de 5 segundos, tudo enviado para o rascunho da 2.0. Ele fez tudo numa única sessão de terminal, controlando o Figma por um servidor MCP e usando telas reais do app, imagens e um avatar falante feitos com IA, ImageMagick, HyperFrames e a API do App Store Connect.

Este post é a execução inteira, na ordem, com as partes que quebraram. É para devs indie que querem um "gerador de screenshots da App Store" que use o app de verdade em vez de um template, e que não se importam de deixar um agente fazer os cliques. Você precisa de um Mac, do Figma, do Claude Code (ou outro agente com suporte a MCP) e de uma conta no App Store Connect.

![Os seis screenshots finais de iPhone do Viral Captions 2.0 na App Store, lado a lado, num degradê de branco para azul-lavanda. 1: logo do Subclip, "Add viral captions in one tap" com "in one tap" em letra cursiva azul-marinho, e uma mão segurando um iPhone que mostra um homem com a legenda "Dynamic Captions". 2: "12 caption styles that keep them watching" com a grade de Styles e o card Spotlight saltando para fora. 3: "Every word perfectly timed" com o editor, uma mulher de suéter mostarda e a timeline de legendas saltando para fora. 4: "Captions in 99 languages" com os chips de idioma saltando para fora. 5: "Export in 1080p ready for every feed" com o card de configurações de exportação (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) saltando para fora. 6: "Make it yours fonts and colors" com as linhas de cores saltando para fora.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagrama: o pipeline em oito etapas. 1 Referência, painéis de concorrentes, passa o estilo para 2 Design no Figma via Talk to Figma MCP, que passa as camadas para 3 Telas reais do app, que preenchem a camada Screen para 4 Limpeza, 9:41 e sem preços. Os recortes que saltam para fora levam a 5 Avatar e mãos de IA, cujos slides de capa levam a 6 Imagem de header 3840x1646, a mesma marca a 7 Vídeo de busca 1920x1280, 5 s, e os arquivos PNG e MP4 a 8 Upload, pela interface ou pela API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Resposta rápida

1. Junte de 5 a 10 conjuntos de screenshots de concorrentes num arquivo do Figma e escolha um estilo para seguir.
2. Conecte o Claude Code ao Figma com o servidor Talk to Figma MCP e faça ele montar cada slide em camadas separadas: fundo, tela, moldura do aparelho, card que salta para fora, título.
3. Pegue telas reais do app num dispositivo real. Eu recomendo o servidor MCP do [Mirror Howl](/projects/mirror-howl) para isso: o agente abre o app, navega e tira os screenshots sozinho. Launch arguments só de debug que abrem uma tela direto deixam tudo rápido.
4. Limpe cada captura: barra de status com 9:41 e nada de preços, planos ou créditos.
5. Gere as pessoas e as mãos com IA sobre uma tela verde pura e depois remova o verde para a sua tela real ficar ali dentro.
6. Monte a imagem de header de 3840x1646 e o vídeo de resultados de busca de 1920x1280 (HyperFrames, 5 s, loop sem emenda).
7. Suba no App Store Connect arrastando os arquivos, ou pela API do App Store Connect: screenshot sets para os screenshots e a App Asset Library para o header e o vídeo de busca.

## O setup

| Ferramenta | O que fez nesta execução |
|---|---|
| Claude Code | O agente. Comandou tudo abaixo numa única sessão de terminal |
| Talk to Figma MCP | Plugin open source do Figma mais um servidor MCP via WebSocket. Criou e editou cada slide no Figma |
| Mirror Howl MCP | Meu app de Mac e servidor MCP para telas reais de iPhone, iPad e Android: abrir, tocar, deslizar, tirar screenshot. O jeito recomendado de capturar telas reais |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` para as imagens das mãos e do tablet, um retrato de criadora e o vídeo do avatar falante |
| HyperFrames | HTML mais GSAP renderizado em MP4, para o vídeo de resultados de busca |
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

O Talk to Figma MCP deixa o Claude Code criar e editar camadas reais no Figma: frames, retângulos, texto, preenchimentos de imagem a partir de um arquivo local, clones, hierarquia, mover, redimensionar, preenchimentos, contornos, raio de canto, renomear, apagar e exportar. O Claude entrou no canal do plugin, leu o documento e montou 6 slides de iPhone em 1290x2796 e 6 slides de iPad em 2732x2048 (paisagem) numa página chamada My Apps. Expliquei o setup em [design de mockups de app no Figma com um agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp), e como rodar sem desktop em [rodar o servidor MCP do Figma num VPS Linux headless](/blogs/figma-mcp-server-linux-vps-headless).

![A página My Apps do Figma do jeito que o Claude Code deixou: os seis slides de iPhone em fila no topo, a imagem de header e uma versão antiga, parada, do design de resultados de busca no meio, e os seis slides de iPad em duas fileiras embaixo, cada um com o título e um aparelho mostrando uma tela real do Viral Captions.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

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

O MCP é poderoso, mas tem limites. Conhecer esses limites logo de cara poupa muita tentativa:

- **Não tem ferramenta de rotação.** Qualquer coisa inclinada tem que ser girada antes de ser importada.
- **O `create_text` só usa Inter.** Os pesos funcionam, outras fontes não.
- **Preenchimentos de imagem vão até 4096 px.** Reduza antes as imagens maiores.
- **As coordenadas de `move_node` e `set_parent` são relativas ao pai**, não à página.
- **O `clone_node` deixa o clone no mesmo pai do original**, e dentro de um grupo de template isso faz ele sumir no grupo. Tire cada clone de lá com `set_parent` na hora.
- **O `create_text` sem um `parentId` cai em qualquer página que estiver aberta.**
- **Não dá para colorir só um trecho do texto.** O nome em duas cores ("Sub" em azul-marinho #153591, "clip" em verde-azulado #26C9D5) são duas camadas de texto num grupo.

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

Para tirar os screenshots em si, eu recomendo o [Mirror Howl](https://github.com/proSamik/mirror-howl), meu app de Mac open source que espelha e controla um iPhone, iPad ou Android de verdade e expõe o aparelho para agentes via MCP. Com ele conectado, o agente faz o ciclo inteiro de captura sozinho:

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

## Passo 6: a imagem de header da página do produto

O header é a imagem larga no topo da página do produto no iOS 27. O meu tem 3840x1646, é um PNG sem alfa (só PNG para um app universal), com o conteúdo importante dentro da área segura que o App Store Connect descreve: 1646x661 em x 1097, y 493. O que fica fora dela pode ser cortado em alguns aparelhos, então mantenha o texto e o logo no meio.

O que tem nele:

- O logo do Subclip e o nome em duas cores.
- O título "Add viral captions in one tap".
- Uma fileira de 7 cards reais de estilos de legenda, o do meio com 560 px de largura.
- Um emoji 3D de mão apontando (Fluent Emoji, da Microsoft, licença MIT) tocando a palavra "tap", com dois anéis de onda.

![A imagem de header de 3840x1646, em tamanho reduzido: o logo e o nome do Subclip centralizados no topo, "Add viral captions in one tap" embaixo, uma mão amarela em 3D apontando e tocando a palavra "tap" com dois anéis de onda, e uma fileira de sete cards de estilos de legenda com criadores e legendas como "building with Subclip", "If your videos", "feel boring", "Dynamic Captions" no card maior do meio, "moments people REMEMBER", "right captions can" e "that already look good feel native".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## Passo 7: o vídeo de resultados de busca

O asset de resultados de busca é um vídeo curto 3:2 que toca, sem som, na busca da App Store. Os limites: mínimo de 1920x1280, máximo de 3840x2560, de 5 a 30 segundos, 30 ou 60 fps, com uma área segura de 2168x1030 em x 836, y 765 no tamanho máximo. O meu tem 1920x1280, 30 fps, exatamente 5,0 segundos e nenhuma faixa de áudio.

Ele mostra o logo e o título em cima e uma parede de 7 colunas de cards reais de estilos de legenda rolando na vertical, colunas alternadas subindo e descendo. A parede aparece aos poucos por baixo do texto com uma máscara CSS. Levou três rodadas para chegar lá: um card de destaque à direita, depois um carrossel horizontal, depois a rolagem vertical; e então "sobe o texto" e "usa o nome colorido".

![Três frames do vídeo de resultados de busca em 0 s, 1,25 s e 2,5 s: o logo do Subclip e "Add viral captions in one tap" ficam parados no topo enquanto as sete colunas de cards de estilos de legenda embaixo se movem, colunas alternadas subindo e descendo.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![Um frame inteiro do vídeo de resultados de busca de 1920x1280: o logo do Subclip e o nome colorido, "Add viral captions in one tap" em texto preto grande e, embaixo, uma parede de sete colunas de cards arredondados de criadores com legendas como "moments people REMEMBER", "Dynamic Captions", "building with Subclip", "right captions can", "normal talking video", "Ive been thinking" e "should", aparecendo aos poucos por baixo do título.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### Por que o loop não tem emenda

O loop não tem emenda porque cada coluna anda exatamente uma repetição do seu conteúdo em exatamente a duração do vídeo. Cada coluna repete um par de estilos. Um card mais o espaço dele dá 440 px, então um par dá 880 px. Em 5 s, com ease linear, toda coluna anda 880 px, e o frame de 5,0 s mostra os mesmos cards nos mesmos lugares que o frame 0. Quando a App Store repete o vídeo, não tem pulo.

![Diagrama: por que o vídeo de busca de 5 s faz um loop sem emenda. Em t = 0 s uma coluna está em y = 0. Em t = 2,5 s ela andou 440 px, um card, de forma linear. Em t = 5,0 s ela andou 880 px, um conjunto de 2 cards. Então o frame de 5,0 s fica idêntico ao frame de 0 s, e o loop recomeça em 0 s. Sete colunas, cada uma repetindo 2 estilos de legenda; passo do card 440 px, conjunto 880 px; colunas pares sobem, ímpares descem, ease "none", duração 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Esta é a parte da composição do HyperFrames que faz isso:

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

Dois detalhes fazem funcionar: `ease: "none"` (qualquer easing deixaria os cards mais lentos nas pontas e mostraria a emenda) e sete cards por coluna, para a coluna ser sempre mais alta que a área visível, mesmo depois de andar um conjunto inteiro. As colunas que descem começam um conjunto mais acima (`- SET`) pelo mesmo motivo.

Checar, olhar os frames, renderizar:

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

O check apontou o "clip" verde-azulado do nome por contraste (uns 2:1 sobre branco). Mantive de propósito, porque é a cor da marca e a palavra é grande. Esse tipo de aviso quem decide é você; não deixe o agente "consertar" a sua marca em silêncio.

## Passo 8: suba pela interface ou pela API

Você pode subir tudo isso arrastando os arquivos para o App Store Connect, ou com a API do App Store Connect. Eu usei a API para o agente fazer o trabalho, mas aqui vão os dois caminhos. Os scripts completos, com cada requisição, estão no [guia da API do App Store Connect para screenshots, header e assets de busca](/blogs/app-store-connect-api-screenshots-header-search-assets).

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

### Header e vídeo de resultados de busca pela interface web

Na mesma página da versão, no App Store Connect da era do iOS 27, tem uma seção de assets criativos, e uma Asset Library na barra lateral do app. Suba ali a imagem (ou o vídeo) do header e a imagem ou o vídeo dos resultados de busca e salve. Eles são revisados junto com a versão.

### Header e vídeo de resultados de busca pela API

Esses passam pela **App Asset Library**, não pelos screenshot sets. Achei os endpoints na especificação OpenAPI do App Store Connect (versão 4.6.1), porque as páginas de documentação são renderizadas com JavaScript e só devolviam os títulos para o agente. O fluxo:

1. `GET /v1/apps/{id}/assetLibrary` para pegar a biblioteca.
2. `POST /v1/appAssetLibraryImages` (ou `/v1/appAssetLibraryVideos`) com `category: "CREATIVE_ASSETS"`, o nome e o tamanho do arquivo.
3. `PUT` dos bytes em cada URL de `uploadOperations` e depois `PATCH` com `uploaded: true`.
4. Consulte até o estado sair de `AWAITING_UPLOAD` e `UPLOAD_COMPLETE` (o meu virou `PREPARE_FOR_SUBMISSION`).
5. `POST /v1/appAssetLibraryPlacements` para posicionar o asset na localização da versão.

A chamada de placement é a parte nova:

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

Os dois placements voltaram `ACTIVE`. Outros tipos de placement na especificação incluem `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` e os assets de eventos no app. Para enviar uma versão inteira pela API, veja [lançar um app iOS com a API do App Store Connect e um agente](/blogs/launch-ios-app-app-store-connect-api-agent).

Nada foi enviado para revisão nesta sessão. Tudo espera no rascunho da 2.0 até eu mesmo enviar.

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

Nesta execução: screenshots de iPhone em 1290x2796 (o conjunto de 6,9 polegadas), screenshots de iPad em 2732x2048 para o conjunto de 13 polegadas, um header em PNG de 3840x1646 com uma área segura central e um vídeo de resultados de busca 3:2 entre 1920x1280 e 3840x2560. Confira a lista atual no App Store Connect antes de exportar, porque a Apple muda isso.

### Pessoas e mãos geradas por IA são permitidas nos screenshots da App Store?

Eu usei pessoas e mãos geradas por IA, e as telas que elas seguram são do app real. O importante é que a interface mostrada seja real e que as legendas não prometam funções que o app não tem. Não apresente pessoas de IA como clientes reais ou depoimentos.

### Qual é a diferença entre a imagem de header e o asset de resultados de busca?

O header é a imagem (ou o vídeo) larga no topo da página do produto no iOS 27, aqui com 3840x1646. O asset de resultados de busca é uma imagem ou um vídeo 3:2 que aparece quando o seu app surge na busca da App Store. São uploads separados com placements separados, e os dois são revisados junto com a versão.

### Quanto tempo o vídeo de resultados de busca pode ter, e ele precisa de som?

De 5 a 30 segundos, a 30 ou 60 fps. Ele toca sem som na busca, então o meu não tem nenhuma faixa de áudio e tem exatamente 5 segundos, feito para repetir sem pulo.

### A API do App Store Connect consegue subir o header e o vídeo de resultados de busca?

Consegue. Eles passam pela App Asset Library: crie um asset de imagem ou vídeo na biblioteca, suba os bytes e depois crie um placement do tipo `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` na localização da versão. Os meus voltaram `ACTIVE`.

### Quantos screenshots eu devo subir?

Usei 6 por aparelho: uma capa com a promessa principal e depois uma função por slide. A Apple aceita até 10 por tamanho de tela. Suba o maior tamanho de iPhone e a Apple reduz para os iPhones menores, e é por isso que apaguei o conjunto antigo de 6,5 polegadas.

### Dá para pular o Figma e gerar os slides direto?

Dá, mas manter o Figma no processo deixa cada slide editável à mão. Com o MCP, o agente faz o layout repetitivo e você ainda corrige um título em dez segundos.

## Próximos passos

Se você quer os screenshots sem agente, comece por [criar screenshots da App Store no Figma à mão](/blogs/how-to-create-app-store-screenshots-figma). Para o caminho com agente, configure o Figma com [o guia de mockups com o MCP do Figma](/blogs/design-app-mockups-figma-ai-agent-mcp), instale o [Mirror Howl](/projects/mirror-howl) para as telas reais e use [o guia da API do App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets) para os scripts de upload. Quando estiver pronto para enviar, [lançar um app iOS com a API do App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) cobre o resto do lançamento.
