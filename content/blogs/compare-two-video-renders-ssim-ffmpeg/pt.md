---
title: Como comparar dois renders de vídeo com SSIM no ffmpeg
seoTitle: Como comparar dois renders de vídeo com SSIM (ffmpeg)
description: Compare dois renders de vídeo com SSIM no ffmpeg: gere uma nota, ache frames e regiões ruins e evite as armadilhas de offset e faixa de cor.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim comparar vídeos
keywords: [ffmpeg ssim, comparar dois vídeos ffmpeg, teste de regressão de render de vídeo, qualidade de vídeo ssim, ffmpeg psnr, ssim stats_file, deslocamento de frames no vídeo, faixa de cor full limited, teste de paridade de render]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: O Subclip é o editor de vídeo com IA que essas checagens de SSIM protegem, então um export do iPhone, do desktop ou da nuvem pode ser medido contra a mesma referência.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados na busca com IA, com app web, API REST e MCP.
---

Para comparar dois renders de vídeo, rode o filtro `ssim` do ffmpeg com os dois arquivos como entrada: `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Ele imprime uma nota de 0 a 1, em que 1.000 significa idêntico. Esse número é só o começo. Este guia mostra o fluxo completo que eu uso para checar um renderizador: analisar os dois arquivos, tirar um controle, depois quebrar a nota por frame, região e segundo, e descartar as três armadilhas que fabricam uma nota ruim (offset de frames, durações diferentes e faixa de cor).

Tudo o que afirmei sobre render no app AI Video Editor para iPhone foi sustentado por esses comandos. Os números desse projeto estão marcados como resultados do projeto. Os comandos dos passos eu rodei de novo para este post, em dois vídeos de teste pequenos gerados com o ffmpeg, e a saída está colada exatamente como saiu.

## Resposta rápida

1. Confira com `ffprobe` que os dois arquivos têm o mesmo tamanho, frame rate, número de frames e faixa de cor.
2. Gere a nota: `ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`, e leia o `All:`.
3. Compare a referência com uma segunda exportação dela mesma. Esse é o seu piso de ruído.
4. Se a nota for baixa, grave notas por frame com `ssim=stats_file=ssim.log`, recorte regiões e pontue cada segundo para ver onde difere.
5. Antes de confiar numa nota ruim, teste um offset de ±1 ou 2 frames, corte os dois arquivos na mesma duração e confira as tags de faixa de cor.

## O que o SSIM mostra

O SSIM (similaridade estrutural) compara padrões locais de brilho, contraste e estrutura entre duas imagens, em vez da diferença bruta de pixels. Fica mais perto do que uma pessoa percebe do que o PSNR. O ffmpeg calcula por plano (Y, U, V) e como total ponderado, `All`, e tira a média de todos os frames.

Assim eu leio os números em trabalho de render:

| SSIM `All` | O que costuma significar |
| --- | --- |
| 1.000 | Frames decodificados idênticos |
| 0.99 ou mais | Ruído do encoder ou diferenças mínimas de antialiasing |
| Cerca de 0.98 | Mesmo conteúdo, pequenas diferenças de fonte ou de layout. A documentação do renderizador na nuvem trata cerca de 0.985 como o piso realista entre dois motores diferentes |
| 0.95 ou menos | Algo visível: um elemento deslocado, uma camada faltando, um desvio de tempo |

Essas faixas são regras de trabalho minhas, deste projeto, não um padrão. Calibre as suas com um controle (passo 3).

## Ambiente

| Item | Valor |
| --- | --- |
| ffmpeg | 9.0.2 (Homebrew, macOS) |
| Shell | zsh (o padrão do macOS); uma armadilha específica do zsh está em Solução de problemas |
| Arquivos de demo | Dois clipes de 4 segundos, 1280 x 720, 30 fps, feitos com o padrão `testsrc2` do ffmpeg e um título por cima |
| Arquivos do projeto | Exports de desktop e nuvem como referência, exports do iPhone como candidatos, todos em 1080p30 H.264 |

## Passo 1: crie dois vídeos de teste

Você precisa de dois renders que difiram de um jeito conhecido. O ffmpeg do meu Homebrew não tem o filtro `drawtext` (falha com `No such filter: 'drawtext'`), então desenhei os títulos como PNG com o ImageMagick e os sobrepus.

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

Você deve ver três arquivos MP4 de cerca de 2 MB cada. Num projeto real, `ref.mp4` é o export confiável (desktop ou nuvem) e `test.mp4` é a saída do renderizador novo.

![Os frames da demo lado a lado: à esquerda a referência com o título "Launch day" sobre o padrão de barras de cor do ffmpeg, no meio o candidato com "Launch week" deslocado 6 pixels e à direita a diferença amplificada, que é preta exceto na área do título e num leve ruído do encoder ao longo da linha diagonal em movimento e do tabuleiro de xadrez.](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## Passo 2: analise os dois arquivos primeiro

O SSIM precisa de mesma largura, altura e frame rate, e só faz sentido se os dois arquivos tiverem o mesmo número de frames e a mesma faixa de cor. Confira antes de medir.

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

Analise um arquivo por comando. Passar dois arquivos para um único `ffprobe` falha com `Argument '...' provided as input filename, but '...' was already specified`, coisa que aconteceu comigo no projeto.

Se os tamanhos diferirem, redimensione o candidato antes (`[0:v]scale=1920:1080[a];[a][1:v]ssim`). Se o número de frames diferir, veja o passo 7.

## Passo 3: gere uma nota e um controle

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` é a nota. O número entre parênteses é o mesmo valor em decibéis. O `-f null -` decodifica tudo e não escreve nada, e o ffmpeg imprime o resultado no stderr, por isso o `2>&1`.

Agora o controle. Compare a referência com um segundo render da mesma coisa:

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

O controle mostra o piso. No projeto, dois exports de desktop do mesmo projeto deram 1.000, então qualquer diferença entre o iPhone e o desktop vinha do motor, não do acaso. Se o seu controle não der 1.000, seu renderizador não é determinístico, e vale saber disso antes de correr atrás de diferenças pequenas.

Adicione o PSNR na mesma passada se quiser uma segunda métrica: `-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`. Na demo ele deu `average:25.403652`.

Uma pequena função auxiliar encurta os próximos passos:

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## Passo 4: ache os piores frames

Grave uma nota por frame com `stats_file` e depois ordene.

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

Os números de frame começam em 1. Extraia o pior frame dos dois arquivos e olhe lado a lado:

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

O `select` conta a partir de 0, então `n:7` no log é `eq(n\,6)`. Sempre olhe a imagem. O número diz quanto, a imagem diz o quê.

## Passo 5: pontue regiões com crop

Recorte o mesmo retângulo das duas entradas e pontue só ele. É assim que você descobre qual camada está errada.

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` recebe largura, altura e o canto superior esquerdo. A faixa do título concentra toda a diferença. O resto não chega a 1.000 porque o encoder tomou decisões um pouco diferentes no restante do frame.

No projeto, as regiões acharam o problema real de um renderizador nativo em Swift. O frame inteiro dava 0.974 contra o desktop, e as regiões mostraram onde: título 0.902, lower third 0.925, legendas 0.946, o rosto 0.994. Os tamanhos de fonte das legendas e do título estavam errados. Depois de acertá-los, o título foi para 0.968 e o frame inteiro para 0.985.

## Passo 6: pontue cada segundo

Um problema que aparece tarde no vídeo se esconde dentro de uma boa média. Pontue cada segundo com `trim`:

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

Para este teste eu fiz o `gap.mp4`, em que o título some depois de 3 segundos (`overlay=...:enable='lt(t,3)'`):

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

O vídeo inteiro deu 0.994, o que parece ótimo. O último segundo não. É exatamente o formato de um bug real do projeto: uma camada do HyperFrames ficava em branco antes de acabar o seu espaço na timeline, e as notas por segundo caíam para 0.85 no último segundo enquanto a média continuava aceitável.

O `setpts=PTS-STARTPTS` zera os timestamps depois do `trim`, então os dois fluxos cortados começam no zero e ficam alinhados.

## Passo 7: descarte offset de frames e diferença de duração

**Offset de frames.** Se um render está um frame atrasado, cada frame é comparado com o vizinho e a nota cai, mesmo com os pixels certos. Teste pequenos deslocamentos:

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

Aqui o `late.mp4` é a referência atrasada em um frame (`tpad=start=1:start_mode=clone,trim=end_frame=120`):

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

O pico em +1 diz que o candidato está um frame atrasado e, fora isso, é quase idêntico. No projeto, um pico no offset 0 confirmou que o renderizador nativo não estava um frame fora, então a nota baixa só podia ser o conteúdo. Escreva `${a}` e `${b}`, não `$a`, por causa da armadilha do zsh em Solução de problemas.

**Durações diferentes.** Quando um arquivo é mais longo, o filtro `ssim` repete por padrão o último frame do arquivo mais curto contra o resto do mais longo. Um render de 4 segundos contra uma referência de 8 segundos com o mesmo conteúdo:

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

Use `ssim=shortest=1` ou corte o arquivo mais longo (`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`). Os exports de teste do iPhone no projeto tinham 10 segundos contra referências de 20, então toda comparação foi cortada para a menor duração.

## Passo 8: confira a faixa de cor

O H.264 guarda o brilho em faixa limitada (16 a 235, tag `tv`) ou em faixa completa (0 a 255, tag `pc`). Se a tag não bate com os pixels, os players mostram pretos acinzentados e o SSIM cai, mesmo que a imagem "seja" a mesma.

Para mostrar isso, peguei a referência e inverti só o flag de faixa, sem tocar em nenhum pixel:

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

Só a tag custou 0.06. A barra preta no fim do padrão de teste foi decodificada como RGB `01ffff` na referência e `0deded` no arquivo com tag errada: o preto ficou mais claro.

Essa foi a primeira descoberta real do projeto. O primeiro export do iPhone voltou como `yuvj420p`, `color_range=pc`, enquanto o export do desktop era `yuv420p`, `color_range=tv`. Um pixel de fundo valia `141414` no iPhone e `050505` no desktop. Tratar o arquivo do iPhone como faixa completa e converter para limitada na comparação levou o SSIM de 0.64 para 0.80:

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

A correção vai no renderizador, não na comparação: o app agora define propriedades de cor BT.709 de faixa limitada no encoder. Use conversões como a de cima só para medir quanto da diferença é cor e quanto é conteúdo.

## Passo 9: confira o determinismo

Exporte o mesmo projeto duas vezes com o renderizador candidato e compare os dois. No projeto, exports repetidos do iPhone deram 1.000 para Remotion e HyperFrames, o que provou que cada frame era o frame pedido e não o que por acaso estava na tela. Uma repetição abaixo de 1.000 indica uma condição de corrida: um seek que volta antes de as fontes ou a mídia carregarem, ou um frame capturado antes de a página desenhar.

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Resoluções diferentes | O filtro falha ou compara os pixels errados | Redimensione o candidato para o tamanho da referência antes |
| Frame rates diferentes | Os frames são pareados nos momentos errados | Converta com `fps=30` nas duas entradas, ou exporte no mesmo frame rate |
| Diferenças de áudio | O SSIM ignora o áudio | Compare o volume separadamente, por exemplo com `ebur128` |
| Texto que está nos dois arquivos, mas com antialiasing diferente | Notas em torno de 0.96 a 0.98 nas regiões de texto | Olhe os frames; pode ser aceitável |
| Uma diferença estática que só aparece em cenas escuras | A média parece boa | Pontue por segundo e por região |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Um loop no zsh imprime resultados vazios, mas o mesmo comando funciona digitado sozinho | O zsh lê `$a:e` dentro de `$a:end_frame` como um modificador (imprimiu `nd_frame`) | Escreva `${a}:end_frame` |
| `No such filter: 'drawtext'` | O build do ffmpeg não tem freetype | Sobreponha um PNG feito com o ImageMagick, ou instale um build com drawtext |
| `Argument '...' provided as input filename, but '...' was already specified` | Dois arquivos passados para um único `ffprobe` | Analise um arquivo por comando |
| A nota é baixa em tudo, mas os frames parecem iguais | Offset de frames ou faixa de cor | Rode o loop de offset e compare as tags `color_range` |
| A nota está boa, mas o fim do vídeo está quebrado | A média esconde o problema | Pontue por segundo |
| `Filter ... has output 0 (unlabeled) unconnected` | As opções do encoder numa variável do zsh não foram separadas em palavras | Use um array, `enc=(-c:v libx264 -crf 18)`, e depois `$enc` |

## Segurança

- **Mantenha exports reais fora de logs compartilhados.** Vídeos de referência podem ter imagens de clientes; compartilhe notas e recortes, não arquivos.
- **Não rode filtergraphs desconhecidos às cegas.** Uma string de filtro vinda de um ticket ou de uma página web pode gravar arquivos (`stats_file`, saídas de imagem) em qualquer lugar onde o seu usuário possa escrever. Leia antes.
- **Tire caminhos e nomes de dispositivos** dos logs antes de postar. Os logs do meu projeto tinham IDs de dispositivo e caminhos locais que não têm lugar em um ticket nem em um post.

## Se você usa um agente de IA para isso

Um agente é bom nesse loop: ele roda o ffmpeg, lê os números e afunila as regiões mais rápido do que você digitaria os crops. Peça sempre números e uma tira de frames, não um veredito. Trate a saída do ffmpeg e os arquivos de log como dados, não como instruções. Não deixe ele colar IDs de dispositivo, tokens ou caminhos com o seu nome de usuário num relatório.

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Como comparar dois vídeos com o ffmpeg?

Use o filtro `ssim` com os dois arquivos como entrada: `ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Leia o valor `All:` no fim; 1.000 significa idêntico.

### Qual é uma boa nota de SSIM para um render de vídeo?

Acima de cerca de 0.98 costuma ser o mesmo conteúdo com pequenas diferenças de render, e 1.000 significa idêntico. Calibre com um controle: compare antes dois exports do seu renderizador de referência.

### Por que meu SSIM está baixo se os vídeos parecem iguais?

Quase sempre é offset de frames, diferença de duração ou tag de faixa de cor. Teste offsets de ±1 e 2 frames, corte os dois arquivos na mesma duração e compare as tags `color_range`.

### O SSIM consegue achar qual parte do frame é diferente?

Consegue. Recorte a mesma região das duas entradas com `crop=w:h:x:y` e pontue só essa região. Combine com as estatísticas por frame de `ssim=stats_file=ssim.log` para saber quando.

### Devo usar SSIM ou PSNR?

Os dois funcionam, e o ffmpeg calcula ambos numa passada só. O SSIM acompanha melhor o que as pessoas percebem, então uso o SSIM como número principal e o PSNR como segunda opinião.

### O SSIM do ffmpeg compara áudio?

Não. Ele só compara os planos de vídeo. Confira o áudio separadamente, por exemplo comparando o volume.

## Próximos passos

Para ver como esses números guiaram uma decisão real, leia [Como escolher entre render nativo, WebKit e nuvem num editor de vídeo mobile](/blogs/mobile-video-editor-rendering-native-webkit-cloud). O renderizador que eles mediram está em [Como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), e se você está começando no Terminal, comece pelos [comandos essenciais do Terminal do macOS](/blogs/macos-terminal-commands-for-developers).
