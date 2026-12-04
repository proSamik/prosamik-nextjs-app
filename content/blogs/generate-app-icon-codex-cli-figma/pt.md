---
title: Como gerar opções de ícone de app com o Codex CLI e revisar no Figma
seoTitle: Gerar ícone de app com Codex CLI e revisar no Figma
description: Gere opções de ícone de app iOS com codex exec e a ferramenta de imagem dele, edite em rodadas, revise no Figma e instale a vencedora no Xcode.
category: Agentes de IA
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: gerar ícone de app com ia
keywords: [gerar ícone de app com ia, codex cli geração de imagem, codex exec imagem, ideias de ícone de app com ia, ícone de app ios 1024, prompt de ícone de app com ia, codex exec -i imagem, revisar ícones de app no figma, appiconset tamanho único, tamanho do ícone na tela inicial]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: O editor de vídeo com IA do Subclip para iPhone usa o ícone do pinguim sentado deste post, escolhido em várias rodadas de opções geradas com o Codex e revisadas no Figma.
rankizzBlurb: O Rankizz acompanha se seus guias sobre apps e ferramentas de IA aparecem bem no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

O Codex CLI consegue gerar opções de ícone a partir de um briefing escrito e de uma imagem de referência, e um agente pode colocar todas no Figma para você comparar. Depois deste guia você terá um ciclo repetível: briefing, geração com `codex exec`, revisão no Figma, edição da favorita, teste no tamanho da tela inicial e instalação no Xcode.

Foi o ciclo que usei no AI Video Editor by Subclip. Em uma tarde saíram rodadas de opções de A a T: marcas de play abstratas, um pinguim mascote em várias poses, variações do logo "Sub" e, por fim, um pinguim sentado atrás de uma linha do tempo curva, que é o ícone que o app tem hoje. O Claude Code conduzia o Codex e o Figma; eu escolhia e corrigia.

![A seção "App icon options" no Figma: fileiras de ícones candidatos, de marcas de play abstratas e dos primeiros pinguins com headset, passando por pinguins segurando um botão de play ou um triângulo "AI", seis variações do logo "Sub", pinguins de corpo inteiro com o logo Sub, pinguins com o editor no celular, até os pinguins sentados T1 a T3 com uma linha do tempo curva, mais um T3W em fundo branco e três marcas 3D arredondadas em camadas.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## Por que gerar opções em vez de um ícone só

- **Você não consegue descrever um ícone que ainda não viu.** Meus primeiros briefings eram razoáveis e o resultado ainda assim saía errado. Ver dez opções de uma vez me mostrou o que eu queria ("o 4º, mas com um botão de play simples").
- **Editar é barato.** O Codex edita uma imagem anexada, então "o mesmo pinguim, com fundo branco" é só mais uma execução, não um design novo.
- **O Figma guarda o histórico.** Cada rodada fica no board, então pude voltar a uma opção de três rodadas atrás (a K virou K2, K3 e depois a série T).
- **Nada vai pro app sem ser visto.** Minha regra para o agente virou: sempre mostrar as opções no Figma antes de instalar uma.

## Resposta rápida

1. Escreva o briefing em um arquivo (`BRIEF.md`): o que desenhar, nomes de arquivo exatos, 1024 x 1024, quadrado de ponta a ponta, sem transparência e uma lista do que é proibido.
2. Rode `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`. O prompt antes do `-i`, e o stdin fechado.
3. Confira cada PNG com `sips` (1024 de largura, `hasAlpha: no`) e olhe a imagem.
4. Coloque todas as opções em uma única seção do Figma, como frames de imagem de 450 x 450 com legenda, usando `set_image_fill` com o caminho local.
5. Escolha uma, edite em outra execução do Codex com a favorita anexada e confira entre 60 e 180 px.
6. Copie a vencedora para `AppIcon.appiconset/AppIcon-1024.png` e recompile.

## Onde eu rodei isso

| Item | Valor |
|---|---|
| Geração de imagem | Codex CLI 0.172 (`codex exec`), a ferramenta de geração de imagem integrada (não precisa de `OPENAI_API_KEY` para a ferramenta integrada) |
| Quem conduz | Claude Code, rodando o Codex em segundo plano e colocando os resultados no Figma |
| Figma | Talk to Figma MCP e o plugin, uma seção "App icon options" |
| App | App de iPhone em SwiftUI, catálogo de assets com um único ícone de 1024 x 1024 |
| Marca | Ciano `#26C9D6`, azul-marinho `#153592`, branco e um pinguim mascote da página 404 do site |

## Passo 1: escreva o briefing em um arquivo

Prompts longos na linha de comando quebram nas aspas e saem cortados nos logs. Em cada rodada escrevi o briefing num arquivo na pasta de saída e mandei o Codex segui-lo. A primeira rodada de pinguins ficou assim (resumida):

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

O que fez os briefings funcionarem:

- **Nomes de arquivo exatos**, para o agente poder esperar por eles e colocá-los sem adivinhar.
- **"Full-bleed square, no rounded corners, no transparency".** O iOS arredonda os cantos sozinho, e ícones da App Store não podem ter canal alfa.
- **Uma lista "STRICT" de coisas proibidas.** Cada item dela é uma correção que dei em uma rodada anterior.
- **"Readable at 60px".** Empurra o modelo para formas grandes e simples.
- **"Do not stop until the files exist".** Sem isso, às vezes a execução terminava depois de descrever o plano.

## Passo 2: rode o codex exec sem cair nas duas armadilhas

Este é o comando que funcionou, rodado na pasta com o briefing e a imagem de referência:

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

Caí em duas armadilhas pelo caminho:

| Sintoma | Causa | Solução |
|---|---|---|
| O Codex sai na hora com `Reading prompt from stdin...` e `No prompt provided via stdin.` | O `-i` recebe uma lista de arquivos (`-i, --image <FILE>...`). Com `-i ref.png "prompt"`, o prompt foi lido como uma segunda imagem e o Codex ficou sem prompt | Coloque o prompt antes do `-i` |
| A execução fica parada para sempre depois de `Reading additional input from stdin...`, sem nenhuma imagem | Rodando em segundo plano, o `codex exec` esperava mais entrada no stdin | Feche o stdin com `< /dev/null` |

Depois, espere pelos arquivos em vez de chutar um tempo:

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

Você deve ver `pixelWidth: 1024` e `hasAlpha: no` em cada arquivo. Se uma imagem tiver canal alfa, peça uma nova geração com "no transparency" ou achate a imagem sobre a cor de fundo.

Os logs também mostraram erros de MCP na inicialização do Codex (servidores da minha config do Codex que pedem login). Não afetaram a geração de imagem, mas uma config enxuta deixa o log mais fácil de ler.

## Passo 3: edite a favorita em vez de recomeçar

Quando eu escolhia uma opção, o briefing seguinte anexava essa imagem e mudava uma coisa só. Isso manteve o personagem e o estilo estáveis entre as rodadas:

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

"Keep everything the same except" é a frase-chave. Minhas rodadas, em ordem, com o que eu disse:

| Rodada | O que testou | Meu feedback |
|---|---|---|
| A a D | Marcas de play abstratas e um primeiro mascote | A D ficou instalada por um tempo |
| I | Pinguim com headset | "Don't use headset" |
| K a N | Pinguim com um celular, óculos, balão de fala, botão de play neural | "I like the 4th, but use a simple play button" |
| N2 a N6 | Botão de play simples, "AI" dentro, centralizado, fundos branco e degradê | "Penguin to the center, looking at the camera"; "use white background" |
| S1 a S6 | O logo "Sub" sem pinguim | "Show other options than the penguin" |
| P1 a P3 | Pinguim de corpo inteiro segurando o logo Sub | Ficaram como opções |
| K2, K3 | Volta à K, com o editor de verdade na tela do celular | "Use this image but with our editor interface" |
| T1 a T3 | Pinguim sentado atrás de uma linha do tempo curva, a partir de uma miniatura que eu gostei | T3 instalada |
| T3W | T3 no branco | Ficou como opção |

Saíram duas regras daí. Nunca use estrelas ou brilhos para dizer "IA" (parecem todos os outros apps de IA). E sempre mostre a imagem antes de ela entrar no app.

## Passo 4: organize todas as rodadas no Figma

Uma grade de opções vence uma pasta de arquivos. Pedi ao Claude Code que colocasse cada rodada em uma única seção do Figma pelo Talk to Figma MCP, uma fileira por rodada:

- Frames de 450 x 450, a 600 px de distância, fileiras a 700 px.
- Cada frame preenchido com `set_image_fill` e um `imagePath` local, sem base64.
- Uma legenda embaixo de cada um ("T3 Timeline, close crop") e um título por fileira ("Full penguin holding Sub logo"), em Inter 28.
- Raio de canto nas marcas abstratas para prever a máscara do iOS, nenhum nas imagens do pinguim.
- Depois de cada fileira, exporte a seção em escala 0.25 e olhe o resultado.

Uma regra importa mais que o layout: **o agente nunca move a seção**. Eu a posicionei na mão, então as fileiras novas vão abaixo da última e a seção só cresce em altura. Aprendi isso depois que um agente a reposicionou uma vez. Como o agente trabalha no Figma em geral está em [criar mockups de app no Figma com um agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp).

## Passo 5: confira o ícone no tamanho da tela inicial

Uma imagem de 1024 px esconde problemas que aparecem em 60 px. Não fiz essa checagem durante a sessão; fiz a comparação abaixo enquanto escrevia este post, com ImageMagick e a máscara arredondada no estilo iOS:

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![Os candidatos finais em 180, 120 e 60 pixels sobre fundo claro e escuro: K3 (pinguim com celular), T1, T2, T3 (instalado) e T3W. Em 60 pixels, o rosto do pinguim e as barras coloridas da linha do tempo de T1 e T3 ainda leem bem, enquanto a tela do celular em K3 vira ruído.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

O que isso mostra: os designs T mantêm um rosto legível e barras coloridas em 60 px, enquanto a tela do celular na K3 vira uma mancha. O recorte mais fechado da T3 faz do rosto o maior elemento, e por isso ela é a que se lê melhor. O fundo branco da T3W some contra uma tela inicial clara. Faça essa checagem antes de escolher, não depois.

## Passo 6: instale a vencedora

As versões recentes do Xcode aceitam um único ícone de app de 1024 x 1024 e geram os tamanhos menores. Meu `Contents.json` tem uma entrada só:

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

Instalar é copiar um arquivo, com backup do ícone antigo:

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

Também coloquei uma cópia de 256 px em um image set separado (`sips -Z 256`) para o logo do cabeçalho dentro do app, para o mascote de dentro combinar com o da tela inicial. Recompile e instale, e o ícone novo aparece no aparelho. Se não aparecer, apague o app do celular uma vez; a tela inicial guarda os ícones em cache.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `No prompt provided via stdin.` | Prompt depois do `-i`, lido como imagem | Prompt primeiro, depois `-i file.png` |
| A execução trava em `Reading additional input from stdin...` | stdin ficou aberto | Adicione `< /dev/null` |
| Menos arquivos do que o pedido | A execução parou depois de uma ou duas imagens | Adicione "Do not stop until all N files exist" e espere pela contagem de arquivos |
| `hasAlpha: yes` | Fundo transparente | Peça "no transparency" ou achate sobre a cor de fundo |
| Estrelas ou brilhos continuam aparecendo | É o jeito padrão do modelo de dizer "IA" | Liste todos em STRICT em cada briefing |
| O personagem muda entre as rodadas | Prompt novo sem a referência | Anexe a favorita com `-i` e diga "keep everything the same except" |
| O ícone antigo continua no celular | Cache de ícones da tela inicial | Apague e reinstale o app |

## Segurança

- **Não anexe imagens privadas a um modelo na nuvem.** As referências vão para o serviço de imagem. Use materiais de marca que são seus, não fotos de pessoas.
- **Deixe de fora logos de outras empresas.** Minha ideia da linha do tempo veio de uma miniatura com logos de marcas de editores. O briefing dizia para aproveitar só o layout. A App Review e a lei de marcas se importam com isso.
- **Rode o Codex em um sandbox restrito.** `-s workspace-write` com `-C` apontando para a pasta de ícones impede que ele escreva em outro lugar. Não use flags de bypass em tarefas de imagem.
- **Guarde o ícone anterior.** Faça backup antes de cada instalação para poder voltar atrás com uma única cópia.

## Se você usa um agente de IA para isso

- Peça que ele escreva o briefing em um arquivo e mostre para você antes de rodar o Codex.
- Faça-o colocar cada opção no Figma e esperar sua escolha. Instalar um ícone que você não viu é desperdiçar um build.
- Passe a ele, a cada rodada, a lista de proibidos dos seus feedbacks anteriores.
- Diga que a posição da seção do Figma é sua, então ele só adiciona fileiras e aumenta a altura.
- Peça que ele confira tamanho, alfa e a prévia em 60 px antes de dar o resultado.

## Teste com um agente

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## Perguntas frequentes

### O Codex CLI consegue gerar imagens?

Sim. O `codex exec` pode usar a ferramenta de geração de imagem integrada do Codex. Na minha configuração não precisou de uma API key separada, e ela também edita uma imagem que você anexa com `-i`.

### Por que o codex exec diz "No prompt provided via stdin"?

Porque o prompt veio depois do `-i`. Essa flag recebe uma lista de arquivos, então o prompt foi lido como outra imagem. Coloque o prompt primeiro.

### Por que o codex exec trava em um script?

Ele está esperando entrada no stdin. Adicione `< /dev/null` ao comando quando rodar em segundo plano ou a partir de outro agente.

### Qual deve ser o tamanho de um ícone de app iOS gerado por IA?

1024 x 1024 pixels, quadrado, sem cantos arredondados e sem transparência. O iOS aplica a máscara arredondada, e o Xcode atual gera os tamanhos menores a partir dessa única imagem.

### Como reviso opções de ícone de app com meu time?

Coloque todas as opções em uma única seção do Figma com legendas, uma fileira por rodada. Dá para comparar lado a lado e comentar, e o histórico das rodadas continua visível.

### Como faço um ícone gerado por IA ficar legível na tela inicial?

Peça formas grandes e simples, "readable at 60px", e depois veja de verdade entre 60 e 180 px, com a máscara arredondada, em fundo claro e escuro, antes de escolher.

## Próximos passos

Para o resto do trabalho de design no mesmo arquivo, leia [criar mockups de app no Figma com um agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp). Para usar o Codex com outras ferramentas, veja [como adicionar um servidor MCP ao Codex CLI](/blogs/codex-mcp-server-setup) e, para as imagens da loja, [criar screenshots da App Store no Figma](/blogs/how-to-create-app-store-screenshots-figma). O pinguim mora no AI Video Editor para iPhone do [Subclip](subclip:inline-app-icon).
