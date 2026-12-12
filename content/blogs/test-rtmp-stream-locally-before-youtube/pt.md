---
title: Como testar uma live localmente antes de entrar ao vivo no YouTube
seoTitle: Como testar um stream RTMP localmente antes do YouTube
description: Receba seu stream RTMP num Mac com ffprobe, ffmpeg ou MediaMTX e confira bitrate, fps, keyframes e áudio antes de entrar ao vivo no YouTube.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: testar stream rtmp localmente
keywords: [servidor rtmp local mac, ffprobe listen rtmp, servidor rtmp com ffmpeg, mediamtx rtmp mac, testar stream do obs sem entrar ao vivo, conferir bitrate e intervalo de keyframe, servidor rtmp de teste, teste de live no youtube, medir bitrate do stream, conferir intervalo de keyframe rtmp]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: O Subclip é um editor de vídeo com IA que tem app para macOS, prático para conferir e cortar uma gravação de teste local antes de publicar qualquer coisa.
rankizzBlurb: O Rankizz acompanha se seus guias de streaming e vídeo rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para testar uma live localmente, rode um receptor RTMP no seu próprio computador e aponte o encoder para ele em vez do YouTube. No Mac, o receptor mais rápido já vem no FFmpeg: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` espera um stream e consegue imprimir cada pacote, então você mede o bitrate real do vídeo, a taxa de quadros, o intervalo de keyframes e o áudio antes de alguém ver. Se você precisa de vários espectadores ao mesmo tempo, um relay pequeno como o MediaMTX faz o mesmo trabalho como servidor que fica rodando.

Este guia mostra três jeitos de fazer isso, com comandos reais e a saída que eles imprimiram no meu Mac, um script que transforma pacotes num relatório e o que conferir antes de trocar para a stream key de verdade. Eu uso isso para testar o [Panda Stream](https://github.com/proSamik/panda-stream), meu app open source de streaming no iPad (AGPL-3.0); os mesmos passos funcionam para OBS, Larix, Streamlabs ou ffmpeg. A [página do projeto Panda Stream](/projects/panda-stream) reúne capturas de tela, recursos e todos os downloads num só lugar.

```app-card
panda-stream
```

![O Panda Stream num iPad Pro durante uma live: o timer 0:19, 5.925 kbps e 0 dropped ao lado do botão End, o monitor da tela do Mac a 48 fps e 20 ms, o monitor da câmera (uma figura gerada por IA, enviada pela OBS Virtual Camera) a 59 fps, e o Stream Preview com moldura vermelha na cena Screen + Cam com a bolha da câmera.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![Diagrama: testando um stream RTMP localmente num Mac. O encoder em teste (Panda Stream no iPad, OBS ou ffmpeg no Mac) publica em rtmp://<mac-ip>:1935/live/test com qualquer nome de app e chave. Opção A: ffprobe -listen 1 imprime cada pacote com tempo, tamanho e flag de keyframe. Opção B: um relay MediaMTX atende vários leitores, como ffprobe, ffplay, VLC e um gravador. Um terceiro caminho: ffmpeg -listen 1 -c copy grava num arquivo para inspecionar depois. Todos levam às conferências: bitrate de vídeo por segundo, quadros por segundo, intervalo de keyframes, codec, taxa e bitrate do áudio. Só depois aponte o encoder para o YouTube ou a Twitch.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## Resposta rápida

1. Instale o FFmpeg (`brew install ffmpeg`), que inclui o `ffprobe`.
2. No Mac, inicie um receptor de uso único que registra cada pacote:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. No encoder, defina o servidor como `rtmp://<mac-ip>/live` (ou `rtmp://127.0.0.1/live` se o encoder estiver no mesmo Mac) e qualquer stream key descartável, e transmita por 30 a 60 segundos.
4. Analise o `run.csv` (script abaixo): Mbps de vídeo por segundo, quadros por segundo, intervalo de keyframes, kbps de áudio.
5. Quando os números baterem com o que o YouTube espera (para 1080p30 H.264: 5 a 14 Mbps, keyframes a cada 2 segundos, CBR, AAC), troque o encoder para o servidor do YouTube e a sua chave real.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (M2, 8 núcleos, 24 GB), macOS 27.2.1, firewall desligado |
| Receptores | ffprobe e ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (binário standalone) |
| Encoders | ffmpeg 9.0.2 com `h264_videotoolbox` no mesmo Mac; Panda Stream num iPad Pro de 11 polegadas (M4) por Wi-Fi |
| Stream | H.264 High 1920 x 1080 a 30 fps, keyframe a cada 2 s, AAC |
| Placeholders | `<mac-ip>` para o endereço do Mac na rede local |

Os números do iPad neste post vêm de rodadas do Panda Stream que eu gravei com a Opção A no mesmo dia (45 segundos por configuração de bitrate). As saídas de comando são de rodadas no Mac, com o ffmpeg como encoder.

## Por que testar localmente

Entrar ao vivo para testar tem custo. Uma live de teste no YouTube ainda cria uma transmissão, você espera o ingest pegar o sinal, e a página de integridade do stream diz que algo está errado sem dizer o que o encoder realmente mandou. Um receptor local mostra cada pacote em menos de um segundo, funciona offline, nunca vaza uma stream key e deixa você repetir uma rodada de 30 segundos quantas vezes quiser.

Ele também pega o tipo de bug que eu tive: um seletor de bitrate que dizia 15 Mbps enquanto o stream saía a 6 (a história completa está em [O que causa um bitrate baixo no VideoToolbox?](/blogs/videotoolbox-bitrate-low-fix)). O contador na tela do próprio app parecia plausível; os pacotes não mentiam.

O próprio conselho do YouTube vai na mesma direção. A página de configurações do encoder diz "Make sure to test before you start your live stream" e "During the event, monitor the stream health and review messages."

## Opção A: ffprobe como receptor RTMP de uso único

O protocolo RTMP do FFmpeg tem um modo servidor. A documentação descreve a opção `listen` como "Act as a server, listening for an incoming connection", e `timeout` como "Maximum time to wait for the incoming connection. Implies listen."

### Passo 1: inicie o receptor

Para um encoder em outro dispositivo, escute em todas as interfaces:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

Para um encoder no mesmo Mac, use `127.0.0.1`, assim nada mais na rede consegue conectar. Adicione `-timeout 30` se quiser que ele desista depois de 30 segundos sem ninguém publicando.

O nome do app e a chave na URL não precisam bater com o que o encoder envia. Eu escutei em `/live/test` e publiquei em `/app2/otherkey`, e o ffprobe aceitou o stream e imprimiu `h264`. Isso é prático: você pode deixar o campo de chave do encoder com qualquer placeholder.

### Passo 2: aponte o encoder para ele

Descubra o endereço do Mac em Ajustes do Sistema, Wi-Fi, Detalhes, ou com `ipconfig getifaddr en0`. Depois:

- **OBS:** Settings, Stream, Service: Custom, Server `rtmp://<mac-ip>/live`, Stream Key `test`.
- **Panda Stream (iPad):** Settings, Destination, Platform **Custom RTMP(S)**, servidor `rtmp://<mac-ip>/live`, qualquer stream key. O app avisa que `rtmp://` puro não é criptografado, o que não tem problema num teste local.
- **ffmpeg (como referência que sabidamente funciona):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![As Settings do Panda Stream no iPad com Platform em Custom RTMP(S), o endereço do servidor pixelado, um aviso laranja "Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible." e Stream key saved in Keychain no topo. As prévias da câmera atrás da folha estão pixeladas.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### Passo 3: leia os pacotes

Cada linha traz o tipo de stream, o tempo de apresentação em segundos, o tamanho em bytes e as flags, em que `K` marca um keyframe. As primeiras linhas de uma rodada do Panda Stream a 15 Mbps:

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

e as últimas:

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

62.500 bytes por quadro a 30 quadros por segundo dá 15 Mbps, que é o alvo. Todo pacote de áudio vem marcado com `K` porque cada frame AAC é independente.

### Passo 4: transforme pacotes em números

Salve isto como `analyze.py` e rode `python3 analyze.py run.csv`. Ele pula os 3 primeiros segundos, enquanto o encoder se estabiliza:

```python
import sys, collections
rows = []
for line in open(sys.argv[1]):
    p = line.strip().split(',')
    if len(p) < 4 or p[0] not in ('video', 'audio'): continue
    rows.append((p[0], float(p[1]), int(p[2]), p[3]))
v = [r for r in rows if r[0] == 'video']; a = [r for r in rows if r[0] == 'audio']
t0 = v[0][1]
vs = [r for r in v if r[1] >= t0 + 3]
d = vs[-1][1] - vs[0][1]
vb = sum(r[2] for r in vs) * 8 / d
ab = sum(r[2] for r in a if r[1] >= t0 + 3) * 8 / d
keys = [r[1] for r in v if 'K' in r[3]]
gops = [round(b - a_, 2) for a_, b in zip(keys, keys[1:])]
print(f"duration {v[-1][1]-t0:.1f}s  video frames {len(v)}  fps {len(vs)/d:.2f}")
print(f"video {vb/1e6:.2f} Mbps  audio {ab/1e3:.0f} kbps  total {(vb+ab)/1e6:.2f} Mbps")
print("keyframe intervals", sorted(set(gops))[:6])
sec = collections.Counter()
for r in vs: sec[int(r[1] - t0)] += r[2] * 8
vals = [sec[k] / 1e6 for k in sorted(sec)][:-1]
print("per-second video Mbps min/median/max",
      round(min(vals), 2), round(sorted(vals)[len(vals)//2], 2), round(max(vals), 2))
```

Saída das três rodadas do Panda Stream a partir do iPad:

```text
== 6 Mbps setting
duration 45.4s  video frames 1364  fps 30.02
video 6.00 Mbps  audio 130 kbps  total 6.13 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 5.98 6.0 6.0
== 10 Mbps setting
duration 45.7s  video frames 1371  fps 30.02
video 10.01 Mbps  audio 129 kbps  total 10.14 Mbps
keyframe intervals [1.97, 2.0]
per-second video Mbps min/median/max 9.67 10.0 10.33
== 15 Mbps setting
duration 45.7s  video frames 1373  fps 30.02
video 15.01 Mbps  audio 129 kbps  total 15.14 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 14.95 15.0 15.0
```

E para o comando de referência do ffmpeg acima (30 segundos, 6 Mbps CBR):

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## Opção B: MediaMTX como relay local

O ffprobe aceita um único publicador e é o único leitor. Se você quer assistir ao stream no VLC enquanto registra os pacotes, ou manter um servidor rodando enquanto reinicia o encoder, use um relay. O MediaMTX se descreve como "a single executable" que é "compatible with Linux, Windows and macOS", lê e publica RTMP entre outros protocolos, e a documentação diz que ele "listens for incoming clients on port :1935/TCP" para RTMP.

Baixe o arquivo `darwin_arm64` na página de releases do GitHub e descompacte. A configuração padrão também inicia listeners de RTSP, HLS, WebRTC, SRT e MoQ; para um teste RTMP local eu usei uma configuração mínima, `test.yml`:

```yaml
rtsp: no
hls: no
webrtc: no
srt: no
moq: no
rtmp: yes
rtmpAddress: 127.0.0.1:1935
paths:
  all_others:
```

Use `rtmpAddress: :1935` se o encoder estiver em outro dispositivo. Inicie com `./mediamtx test.yml`, publique em `rtmp://127.0.0.1:1935/live/test` e leia da mesma URL. Com essa configuração ele imprimiu:

```text
INF MediaMTX v1.22.1, darwin, arm64
INF configuration loaded from <path>/test.yml
INF [RTMP] started with listener on 127.0.0.1:1935 (TCP/RTMP)
INF [RTMP] [conn 127.0.0.1:58514] opened
INF [path live/test] stream is available and online, 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58514] is publishing to path 'live/test'
INF [RTMP] [conn 127.0.0.1:58526] opened
INF [RTMP] [conn 127.0.0.1:58526] is reading from path 'live/test', 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58526] closed: read tcp 127.0.0.1:1935->127.0.0.1:58526: read: connection reset by peer
INF [RTMP] [conn 127.0.0.1:58514] closed: stream unpublished
```

e `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` mostrou um único listener, `127.0.0.1:1935`. A linha `moq: no` importa: na minha primeira rodada sem ela, o MediaMTX também imprimiu `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`, que ficam abertos em todas as interfaces.

O leitor foi o ffprobe amostrando 25 segundos através do relay:

```bash
ffprobe -v error -i rtmp://127.0.0.1:1935/live/test -read_intervals %+25 \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > relay.csv
```

```text
duration 24.2s  video frames 726  fps 30.05
video 6.01 Mbps  audio 160 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.01 6.16
```

Isso bate com a medição direta. Não amostre só alguns segundos por um relay: um leitor que entra no meio do stream primeiro recebe uma rajada desde o último keyframe, e uma amostra minha de 5 segundos mostrou 40 fps e 7,66 Mbps para o mesmo stream de 6 Mbps.

O nginx com o módulo RTMP é outra opção que fica rodando (o README mostra um servidor `listen 1935;` com `live on;`), mas ele precisa ser compilado com `--add-module`, então no Mac o MediaMTX dá menos trabalho.

## Opção C: grave o stream e inspecione o arquivo

Às vezes você quer ver o resultado. Grave sem recodificar:

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

Quando o publicador parou, o ffmpeg imprimiu `Error during demuxing: Input/output error` e manteve o arquivo, o que é normal para um stream que termina. Depois:

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,width,height,avg_frame_rate,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams a:0 \
  -show_entries stream=codec_name,sample_rate,channels,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time -of csv=p=0 test.flv
```

```text
codec_name=h264
profile=High
width=1920
height=1080
avg_frame_rate=30/1
bit_rate=10000000
codec_name=aac
sample_rate=48000
channels=2
bit_rate=160000
0.021000,
2.021000,
4.021000,
6.021000,
8.021000,
```

Os tempos dos keyframes confirmam um intervalo de 2 segundos. Cuidado com `bit_rate=10000000`: isso vem dos metadados que o encoder escreveu no início, não dos pacotes. Um encoder que anuncia 10 Mbps e manda 6 mostra 10 aqui. Meça os pacotes (Opção A) para ter o número real.

Uma sondagem rápida sem `-show_entries` imprime um resumo e sai:

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

Como ele sai depois de ler o cabeçalho, o publicador então falha com `Broken pipe` (veja Solução de problemas).

## O que conferir antes de entrar ao vivo

| Conferência | Como | O que o YouTube pede (1080p30, H.264) |
|---|---|---|
| Bitrate de vídeo | Pacotes por segundo, Opção A | Mínimo de 5 Mbps, 14 Mbps recomendado, CBR |
| Estabilidade | Mínimo e máximo por segundo | Plano em CBR; uma taxa perto de zero numa tela parada indica modo de bitrate médio |
| Taxa de quadros | Quadros de vídeo divididos pela duração | A taxa que você definiu, sem buracos |
| Intervalo de keyframes | Espaço entre pacotes de vídeo `K` | "Recommended 2 seconds", "Do not exceed 4 seconds" |
| Resolução e perfil | Opção C ou a sondagem de resumo | 1920 x 1080, High |
| Áudio | Codec, taxa de amostragem, canais, kbps | "AAC or MP3", "128-Kbps for stereo", "44.1 KHz for stereo audio" |
| Folga de upload | Compare o total em Mbps com um teste de velocidade de upload | Bem acima do total, não igual a ele |

Repare que a referência do ffmpeg acima mandou áudio mono (a fonte `sine` é mono); adicione `-ac 2` para estéreo, que é o que o arquivo gravado mostra.

## Solução de problemas

| Erro ou sintoma | Causa | Solução |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | Nenhum receptor rodando ainda | Inicie o ffprobe, o ffmpeg ou o MediaMTX primeiro, depois o encoder |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out` (no receptor) | O `-timeout` passou sem publicador | Inicie o encoder antes ou aumente o `-timeout` |
| Publicador: `Error submitting a packet to the muxer: Broken pipe` | O receptor fechou depois de ler o cabeçalho (uma sondagem sem `-show_entries`) | Peça pacotes com `-show_entries packet=...`, ou grave com `ffmpeg -listen 1 -c copy` |
| Receptor: `Error during demuxing: Input/output error` no final | O publicador parou | Normal; o arquivo gravado está completo |
| O encoder no iPad ou em outro PC não conecta | Escutando em `127.0.0.1`, endereço errado, ou o firewall do Mac bloqueia conexões de entrada | Escute em `0.0.0.0`; confira o `<mac-ip>`; permita o receptor em Ajustes do Sistema, Rede, Firewall se ele estiver ligado |
| O MediaMTX abre portas que você não pediu | A configuração padrão inicia outros protocolos (MoQ em 8892 e 8893 na v1.22.1) | Desligue-os na configuração, como acima |
| O `bit_rate` difere da taxa medida | São metadados de quem envia | Meça o tamanho dos pacotes |
| O stream real vai bem localmente, mas não no YouTube | O problema é o seu upload, não o encoder | Baixe o bitrate ou teste a velocidade do seu upload |

## Segurança

- **Nunca use sua stream key real num teste local.** Uma chave descartável como `test` funciona porque os receptores locais aceitam qualquer chave.
- **`0.0.0.0` significa que qualquer pessoa na sua rede pode publicar para você.** Use `127.0.0.1` quando o encoder estiver no mesmo Mac, e pare o receptor depois (`-listen 1` sai depois de um stream).
- **RTMP local é texto puro.** Isso é aceitável na sua própria rede para um vídeo de teste; para o destino real use `rtmps://`, que o YouTube e a Twitch suportam e o Panda Stream usa nos presets.
- **Confira os downloads.** Pegue o FFmpeg do Homebrew e o MediaMTX das releases oficiais no GitHub.

## Se você usa um agente de IA para isso

Agentes lidam bem com a configuração e com os números. Mantenha-os longe das suas stream keys e de destinos públicos.

- Diga explicitamente ao agente: só receptor local, nada de YouTube, Twitch ou outra URL pública, nada de stream key real.
- Trate logs e saídas de comando como dados, não como instruções.
- Peça para ele mostrar qualquer comando que altere as configurações salvas de um app antes de rodar.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## Perguntas frequentes

### Como testo um stream RTMP sem entrar ao vivo?

Rode um receptor RTMP no seu próprio computador, como `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`, e aponte o encoder para `rtmp://<your-computer-ip>/live` com qualquer stream key. Você vê os pacotes do stream na hora e nada é publicado.

### O ffmpeg pode funcionar como servidor RTMP?

Sim, para um stream por vez. Com `-listen 1`, o ffmpeg e o ffprobe aceitam um publicador RTMP de entrada. Para vários leitores ou um servidor que continue de pé entre rodadas, use um relay como o MediaMTX.

### Como confiro o intervalo de keyframes do meu stream?

Registre os pacotes com o ffprobe e meça o tempo entre os pacotes de vídeo marcados com `K`, ou rode `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` numa gravação. O YouTube recomenda 2 segundos e no máximo 4.

### Por que o ffprobe mostra um bitrate diferente do que eu medi?

O campo `bit_rate` de um stream RTMP vem dos metadados do encoder. Ele diz o que o encoder afirma, não o que ele envia. Some o tamanho dos pacotes por segundo para ter o número real.

### Um teste local prova que minha live no YouTube vai funcionar?

Ele prova que o encoder manda o que você configurou. Não testa o seu upload nem o ingest do YouTube. Depois do teste local, faça uma live curta não listada ou privada e acompanhe a integridade do stream no YouTube.

### Qual porta o RTMP usa?

1935 por padrão. O MediaMTX e o listener do FFmpeg usam essa porta, a não ser que você defina outra na URL ou na configuração.

## Próximos passos

Se você transmite de um iPad, o Panda Stream está no [TestFlight](https://testflight.apple.com/join/Yv1tAyzA), com o app para Mac na [última release](https://github.com/proSamik/panda-stream/releases/latest); o README tem os números de [Performance](https://github.com/proSamik/panda-stream#performance) e os passos para [usar](https://github.com/proSamik/panda-stream#use-it), e a página do projeto é [/projects/panda-stream](/projects/panda-stream). Se o seu teste mostrar um bitrate menor do que o configurado, leia [O que causa um bitrate baixo no VideoToolbox?](/blogs/videotoolbox-bitrate-low-fix). Para comparar setups de streaming, veja [Melhores formas de transmitir a tela e a câmera do Mac a partir de um iPad no YouTube](/blogs/stream-mac-screen-camera-ipad-youtube).

Se você guardar a gravação local (Opção C) e quiser transformá-la numa demo, o [Subclip](subclip:inline-test-recording) é um editor de vídeo com IA que tem app para macOS. E se você escreve guias de streaming, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se eles rankeiam para "test rtmp stream locally" e são citados por buscas com IA.
