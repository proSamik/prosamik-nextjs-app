---
title: O que causa um bitrate baixo no VideoToolbox? Corrigindo um stream de 15 Mbps que sai a 6
seoTitle: Bitrate baixo no VideoToolbox? Corrija um stream de 15 Mbps preso em 6
description: Por que um stream H.264 do VideoToolbox sai a 6 Mbps quando você escolheu 15, como medir com o ffprobe e quais ajustes de bitrate usar em live.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: bitrate videotoolbox
keywords: [bitrate do videotoolbox muito baixo, bitrate constante videotoolbox, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox bitrate, bitrate haishinkit, medir bitrate rtmp ffprobe, bitrate de live no ios, bitrate youtube 1080p]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: O Subclip é um editor de vídeo com IA com app para macOS, útil para transformar um stream de teste gravado ou um antes e depois de bitrate num clipe curto.
rankizzBlurb: O Rankizz acompanha se seus guias de codificação de vídeo e streaming rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Um bitrate baixo no VideoToolbox quase sempre tem uma de três causas: o bitrate que você escolheu nunca chega ao encoder (ele configura outro link, ou o encoder recebe um valor fixo no código), o encoder roda em modo de bitrate médio numa imagem fácil e simplesmente precisa de menos bits, ou o número que você está olhando nem é o bitrate codificado (é um valor de header ou um contador de upload suavizado). No meu caso foi a primeira. Meu app de streaming para iPad tinha uma opção de 15 Mbps nos ajustes, mas o stream que chegava ao YouTube era sempre de 6 Mbps, porque os 15 Mbps só configuravam o link do Mac para o iPad, e o encoder do stream tinha `bitRate: 6_000_000` escrito nele.

Este post mostra esse bug, a medição que provou o problema, a correção e o que as propriedades de bitrate do VideoToolbox realmente prometem segundo os próprios headers da Apple. O app é o [Panda Stream](https://github.com/proSamik/panda-stream), meu próprio estúdio de streaming open source para iPad (AGPL-3.0), então todo o código aqui é real e público. O método de medição funciona com qualquer encoder RTMP: OBS, Larix, ffmpeg ou o seu próprio app. A [página do projeto Panda Stream](/projects/panda-stream) reúne capturas de tela, recursos e todos os downloads num lugar só.

```app-card
panda-stream
```

![O Panda Stream num iPad Pro durante a live: o timer 0:19, 5,925 kbps e 0 dropped ao lado do botão End, o monitor da tela do Mac a 48 fps e 20 ms, o monitor da câmera (um substituto gerado por IA, enviado pela OBS Virtual Camera) a 59 fps, e o Stream Preview com borda vermelha na cena Screen + Cam com a bolha da câmera.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![Diagrama: dois ajustes de bitrate em dois links diferentes. Link 1, do Mac para o iPad pelo Wi-Fi local: a tela do Mac vinda do Panda Stream Sender é codificada em HEVC na qualidade Mac to iPad (1440p60 a 15 Mbps por padrão, 1080p60 a 10, 1080p30 a 6), e o iPad decodifica e compõe o programa. Link 2, do iPad para o YouTube pelo seu upload: antes da correção, o Publisher tinha bitRate 6_000_000 fixo no código; depois da correção, Settings, Destination tem um seletor Video bitrate com 6, 10 ou 15 Mbps salvo por plataforma, alimentando H.264 1080p30 CBR por RTMPS até o YouTube. Escolher 15 Mbps para o link 1 nunca mudou o link 2.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## Resposta rápida

1. **Meça o que é realmente enviado.** Aponte o encoder para um listener RTMP local e some os tamanhos dos pacotes por segundo: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. Não confie no bitrate do header do stream; ele é o que o emissor escreveu lá.
2. **Se der 6.00 Mbps cravados, não importa o que você escolha,** o ajuste não está ligado ao encoder. Siga o valor da UI até a `VTCompressionSession` (ou até `VideoCodecSettings`, se você usa HaishinKit).
3. **Se ficar muito abaixo do alvo numa tela parada,** o encoder está em modo de bitrate médio e a imagem é fácil. `kVTCompressionPropertyKey_AverageBitRate` é um alvo de longo prazo, "não um limite rígido". Use `kVTCompressionPropertyKey_ConstantBitRate` (macOS 13 e iOS 16 ou posteriores) se o seu servidor de ingest quer uma taxa estável.
4. **Se passar do alvo,** adicione `kVTCompressionPropertyKey_DataRateLimits` (um teto rígido em bytes por janela) junto do bitrate médio.
5. **Confira o resultado de novo** com o mesmo listener: bitrate de vídeo por segundo, quadros por segundo e intervalo de keyframes.

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (M2, 8 núcleos, 24 GB), macOS 27.2.1 |
| iPad | iPad Pro de 11 polegadas (M4), build do Panda Stream com a correção |
| Receptor | ffprobe 9.0.2 com `-listen 1`, no Mac |
| Stream | H.264 High, 1920 x 1080, 30 fps, CBR, keyframe a cada 2 s, AAC |
| Biblioteca RTMP no iPad | HaishinKit 2.3.3 |
| Execuções do Panda | 45 s por ajuste (6, 10, 15 Mbps) pela rede local |
| Execuções só no Mac | 30 s cada, ffmpeg 9.0.2 `h264_videotoolbox` enviando para `127.0.0.1` |
| Placeholders | `<mac-ip>` para o endereço do Mac na rede local |

## O sintoma: 15 Mbps escolhidos, 6 Mbps enviados

O Panda Stream tem duas metades. O Panda Stream Sender no Mac captura a tela e envia para o iPad; o Panda Stream no iPad mistura a tela com uma câmera e transmite o resultado para o YouTube ou a Twitch. Os ajustes do iPad tinham um seletor **Quality** cuja primeira opção dizia "1440p, 60 fps (15 Mbps)". Parecia a qualidade do stream. Não era.

O indicador ao vivo no iPad mostrava a mesma coisa toda vez: cerca de 6,000 kbps. Esta captura é de um stream de teste antes da correção:

![A barra superior do Panda Stream no iPad durante a live: os botões Settings, Follow e Chat à esquerda e, à direita, o timer do stream 0:19, 5,925 kbps, 0 dropped e o botão End.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

5,925 kbps com "15 Mbps" selecionado não é ruído. É um número que não se mexe, o que indica uma constante em algum lugar.

## Causa 1: o ajuste nunca chegou ao encoder

Havia dois encoders e dois bitrates, em dois links diferentes:

- **Do Mac para o iPad.** O Mac codifica a tela em HEVC e envia pelo Wi-Fi local. O seletor Quality configurava este link: 1440p60 a 15 Mbps (o padrão), 1080p60 a 10 Mbps ou 1080p30 a 6 Mbps.
- **Do iPad para o YouTube.** O iPad compõe o programa em 1080p30, codifica em H.264 e publica por RTMPS. Este é o único bitrate que o YouTube enxerga.

Os ajustes do segundo encoder eram uma constante estática em `Publisher.swift`:

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

Então os 15 Mbps deixavam, sim, a imagem do Mac para o iPad mais nítida (o iPad tinha uma fonte melhor para compor), mas o programa que ia para o YouTube era sempre recodificado a 6 Mbps. Esse valor era um padrão sensato para a Twitch quando foi escrito, e nada na UI dizia o contrário.

Esse é o formato mais comum de um bug de "bitrate baixo no VideoToolbox": o VideoToolbox fez exatamente o que mandaram. Se o seu número é um valor redondo suspeito que nunca muda, procure o lugar onde o encoder é configurado, e não o encoder.

## Como eu medi

Não dá para corrigir o que você não vê, e o indicador do próprio iPad é um contador de upload suavizado. Eu queria o bitrate do vídeo codificado em si, por segundo, de fora do app. O ffprobe pode funcionar como servidor RTMP: com `-listen 1` ele espera um publicador, e com `-show_entries packet=...` ele imprime uma linha por pacote de áudio ou vídeo. A documentação de protocolos do FFmpeg descreve o `listen` como "Funciona como servidor, escutando uma conexão de entrada."

No Mac:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

No iPad, nos ajustes do Panda Stream, em Settings, Destination, escolhi **Custom RTMP(S)**, coloquei o servidor `rtmp://<mac-ip>/live` com uma stream key descartável (o listener do ffmpeg aceita qualquer nome de app e qualquer key), apertei Go Live por 45 segundos e depois End. As primeiras linhas do arquivo são assim (tipo do stream, tempo de apresentação em segundos, tamanho em bytes, flags; `K` marca um keyframe):

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

Depois, um script Python curto transforma os pacotes em números. Ele pula os 3 primeiros segundos (o encoder está acelerando), soma os bytes de vídeo por segundo e mede os intervalos entre keyframes:

```python
import sys, csv, collections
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

O passo a passo completo para montar um receptor local, incluindo o MediaMTX como alternativa, está em [Como testar uma live localmente antes de entrar ao vivo no YouTube](/blogs/test-rtmp-stream-locally-before-youtube).

## A correção: passar o bitrate no Go Live

A correção foram quatro commits pequenos no lado do iPad.

**1. O publisher recebe um bitrate em vez de ter um próprio.** `videoSettings` virou uma função, e `start(url:key:bitRate:)` repassa o valor para `setVideoSettings`:

```swift
static func videoSettings(bitRate: Int) -> VideoCodecSettings {
    VideoCodecSettings(
        videoSize: CGSize(width: 1_920, height: 1_080), bitRate: bitRate,
        profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
        maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
        isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
}

func start(url: String, key: String, bitRate: Int) { ... }
```

**2. Três opções com um padrão por plataforma.** A Twitch e o YouTube querem coisas diferentes, então o padrão segue o destino:

```swift
nonisolated enum StreamBitrate: Int, Codable, CaseIterable, Identifiable, Sendable {
    case mbps6 = 6_000_000
    case mbps10 = 10_000_000
    case mbps15 = 15_000_000

    var title: String {
        switch self {
        case .mbps6: "6 Mbps (Twitch)"
        case .mbps10: "10 Mbps (YouTube 1080p)"
        case .mbps15: "15 Mbps (best quality)"
        }
    }

    /// Twitch recommends 6 Mbps at most; YouTube recommends 10 Mbps for 1080p.
    static func recommended(for platform: StreamDestination.Platform) -> StreamBitrate {
        platform == .twitch ? .mbps6 : .mbps10
    }
}
```

**3. A escolha é salva por plataforma** no `StudioModel` (um dicionário indexado por plataforma, guardado em `streamBitrate.v1`) e lida no Go Live: `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. O seletor fica onde as pessoas procuram.** Ele está em Settings, Destination, com o rótulo **Video bitrate**, desativado durante a live, com um rodapé: "The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live." (O stream sai em 1080p, 30 fps. A Twitch recomenda 6 Mbps ou menos, o YouTube 10 Mbps. Um bitrate maior fica mais nítido, mas precisa de um upload mais rápido. Vale a partir do próximo Go Live.) O antigo seletor Quality foi renomeado para **Mac to iPad quality**, para que os dois não se confundam de novo. Um teste unitário fixa os padrões (`.twitch` dá 6, `.youtube` e `.custom` dão 10).

Uma observação sobre o número do YouTube: a página de ajustes de encoder do YouTube lista 1080p a 30 fps com H.264 com mínimo de 5 Mbps e recomendado de 14 Mbps (e 4 e 10 Mbps para AV1 ou H.265). Então 10 Mbps é um padrão seguro que a maioria das conexões aguenta, e 15 Mbps está lá se a sua aguentar.

## Antes e depois, medido

Mesmo iPad, mesmo Mac, mesmo receptor, 45 segundos por ajuste. Antes da correção não havia o que medir por ajuste: toda opção enviava os 6 Mbps fixos, que é a primeira linha. Depois da correção:

| Ajuste de bitrate de vídeo | Vídeo medido | Por segundo (mín, mediana, máx) | Quadros, fps | Intervalo de keyframes | Áudio |
|---|---|---|---|---|---|
| Antes da correção (qualquer opção) | 6 Mbps, fixo no código | | | | |
| 6 Mbps | 6.00 Mbps | 5.98, 6.00, 6.00 | 1,364 em 45.4 s, 30.02 | 1.97 a 2.00 s | cerca de 130 kbps |
| 10 Mbps | 10.01 Mbps | 9.67, 10.00, 10.33 | 1,371 em 45.7 s, 30.02 | 1.97 a 2.00 s | cerca de 129 kbps |
| 15 Mbps | 15.01 Mbps | 14.95, 15.00, 15.00 | 1,373 em 45.7 s, 30.02 | 1.97 a 2.00 s | cerca de 129 kbps |

Nenhum quadro faltou em nenhuma execução (30 fps durante toda a duração), e o intervalo de keyframes ficou em 2 segundos, que é o que o YouTube recomenda ("Frequência de keyframes: recomendado 2 segundos", "Não ultrapasse 4 segundos").

![Gráfico de linhas do bitrate de vídeo do programa do Panda Stream por segundo depois da correção, ao longo de 45 segundos, recebido pelo ffprobe -listen 1 num Mac. Três linhas planas depois de uma subida de um segundo: o ajuste de 6 Mbps mediu 6.00 Mbps, o ajuste de 10 Mbps mediu 10.01 Mbps com pequenas oscilações entre 9.7 e 10.3 nos primeiros cinco segundos, e o ajuste de 15 Mbps mediu 15.01 Mbps. Antes da correção, toda opção era enviada a 6 Mbps.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

As linhas são planas porque o encoder roda em modo de bitrate constante, que é o assunto da próxima seção.

## Causa 2: modo de bitrate médio numa imagem fácil

Mesmo com o número certo ligado, o VideoToolbox pode produzir muito menos bits do que você pediu. Isso não é bug; é o que a propriedade de bitrate médio significa. O header da Apple (`VTCompressionProperties.h`) diz:

- `kVTCompressionPropertyKey_AverageBitRate`: "O bitrate médio desejado no longo prazo, em bits por segundo." e "Não é um limite rígido; o bitrate pode ter picos acima disso." A visão geral completa: "É um limite flexível, então o encoder pode passar do alvo ou ficar abaixo dele."
- `kVTCompressionPropertyKey_DataRateLimits`: "Zero, um ou dois limites rígidos de taxa de dados." Cada limite é "um tamanho de dados em bytes e uma duração em segundos", passado como "um CFArray com um número par de CFNumbers, alternando entre bytes e segundos." A visão geral: "O encoder não vai passar do limite."
- `kVTCompressionPropertyKey_ConstantBitRate`: "Exige que o encoder use um algoritmo de bitrate constante." Está disponível a partir do macOS 13 e do iOS 16, "não é compatível com kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate e kVTCompressionPropertyKey_VariableBitRate", "o encoder vai preencher o quadro se ele for menor do que precisa ser", e "kVTCompressionPropertyKey_ExpectedFrameRate deve ser definido junto com kVTCompressionPropertyKey_ConstantBitRate para garantir um controle de taxa CBR eficaz."

A Apple também diz que o CBR "não é recomendado para streaming em geral nem para exportação. Ele existe para interoperar com certas CDNs de streaming que exigem especificamente que a taxa de dados não caia nem em cenas com pouco movimento e pouca atividade." Servidores de ingest de live como o do YouTube estão nesse grupo: a página de encoder do YouTube lista "Codificação de bitrate: CBR".

Para ver a diferença em hardware real, rodei o encoder `h264_videotoolbox` do ffmpeg no Mac, que usa as mesmas propriedades do VideoToolbox (a opção `-constant_bit_rate` dele é documentada como "Exige bitrate constante (macOS 13 ou mais novo)"), e enviei 30 segundos para o mesmo tipo de listener local. Duas fontes: `smptehdbars` (um padrão de teste parado, como um slide estático ou uma mesa ociosa) e `testsrc2` (movimento constante).

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| Fonte | Modo (alvo de 15 Mbps) | Vídeo medido | Por segundo (mín, mediana, máx) |
|---|---|---|---|
| Padrão de teste parado | Médio (`-b:v 15M`) | 0.03 Mbps | 0.02, 0.04, 0.04 |
| Padrão de teste parado | Constante (`-constant_bit_rate 1`) | 15.02 Mbps | 15.00, 15.00, 15.00 |
| Padrão de teste em movimento | Médio | 14.39 Mbps | 12.49, 14.65, 15.40 |
| Padrão de teste em movimento | Constante | 15.02 Mbps | 15.00, 15.00, 15.00 |

A 6 Mbps no padrão em movimento, os dois modos ficaram perto do alvo (6.02 Mbps no modo médio com 5.63 a 6.27 por segundo, 6.01 Mbps em CBR com 5.80 a 6.16).

Então, se você transmite um editor de código ou slides em modo médio, o bitrate medido pode ser uma fração minúscula do alvo, e a primeira rolagem ou troca de cena tem que subir praticamente do zero. Numa imagem parada isso é ok para a qualidade, mas um receptor que espera uma taxa estável recebe algo bem diferente do que você configurou. O CBR preenche o stream até uma taxa estável; o custo é banda de upload gasta com preenchimento.

## Como o HaishinKit mapeia esses ajustes

Se você usa HaishinKit, o `VideoCodecSettings.bitRateMode` escolhe a chave do VideoToolbox, e só o modo médio ganha um teto de taxa de dados. Do `VideoCodecSettings.swift` na 2.3.3:

```swift
func makeOptions() -> Set<VTSessionOption> {
    let isBaseline = profileLevel.contains("Baseline")
    var options = Set<VTSessionOption>([
        .init(key: .realTime, value: kCFBooleanTrue),
        .init(key: .profileLevel, value: profileLevel as NSObject),
        .init(key: bitRateMode.key, value: NSNumber(value: bitRate)),
        .init(key: .maxKeyFrameIntervalDuration, value: NSNumber(value: maxKeyFrameIntervalDuration)),
        .init(key: .allowFrameReordering, value: (allowFrameReordering ?? !isBaseline) as NSObject),
        ...
    ])
    if bitRateMode == .average {
        if let dataRateLimits, dataRateLimits.count == 2 {
            var limits = [Double](repeating: 0.0, count: 2)
            limits[0] = dataRateLimits[0] == 0 ? Double(bitRate) / 8 * 1.5 : dataRateLimits[0]
            limits[1] = dataRateLimits[1] == 0 ? Double(1.0) : dataRateLimits[1]
            options.insert(.init(key: .dataRateLimits, value: limits as NSArray))
        }
    }
    ...
}
```

Com `.average`, o teto padrão é 1.5 vez o bitrate (em bytes) a cada 1 segundo. Com `.constant`, o `bitRate` vai para `kVTCompressionPropertyKey_ConstantBitRate` e nenhum limite de taxa de dados é definido, o que bate com a regra de "não compatível" da Apple. O Panda Stream usa `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false` (sem B-frames) e `expectedFrameRate: 30`, e é por isso que as linhas medidas são planas.

## Se você usa o VideoToolbox direto

As mesmas escolhas, sem biblioteca. Para uma live no YouTube ou na Twitch:

```swift
import VideoToolbox

func configureForLive(_ session: VTCompressionSession, bitsPerSecond: Int, fps: Int) {
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ProfileLevel,
                         value: kVTProfileLevel_H264_High_AutoLevel)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ExpectedFrameRate, value: fps as CFNumber)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration, value: 2 as CFNumber)

    // Steady rate for ingest servers (macOS 13, iOS 16 and later). Not together with
    // AverageBitRate or DataRateLimits.
    let status = VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ConstantBitRate,
                                      value: bitsPerSecond as CFNumber)
    if status == kVTPropertyNotSupportedErr {
        // Fallback: average target plus a hard cap of 1.5x per second.
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AverageBitRate,
                             value: bitsPerSecond as CFNumber)
        let limits = [Double(bitsPerSecond) / 8 * 1.5, 1.0] as CFArray
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_DataRateLimits, value: limits)
    }
}
```

O header da Apple avisa que o CBR "não é suportado por todos os encoders nem em todos os modos de operação do encoder. kVTPropertyNotSupportedErr será retornado quando essa opção não for suportada", daí o fallback. Também pelos headers: os ajustes de bitrate "só têm efeito quando as informações de tempo são fornecidas para os quadros de origem", então dê a cada quadro um timestamp de apresentação e uma duração reais. O Panda Stream marca cada quadro composto com o relógio do host e uma duração de 1/30 s antes de ele ir para o encoder.

`MaxKeyFrameIntervalDuration` é "a duração máxima de um keyframe até o seguinte, em segundos", e `RealTime` "indica ao encoder de vídeo se a compressão está ou não sendo feita em tempo real", e nesse caso "o encoder de vídeo pode usar o valor da propriedade kVTCompressionPropertyKey_ExpectedFrameRate para otimizar o consumo de energia".

## Causa 3: lendo o número errado

Dois números parecem bitrate e não são:

- **O header do stream.** Gravei um envio local com `ffmpeg -listen 1 -c copy` e perguntei ao ffprobe sobre o arquivo. Ele mostrou `bit_rate=10000000` para o stream de vídeo. Esse valor vem dos metadados que o emissor escreve no começo (o `onMetaData` do FLV), e não dos pacotes. Um emissor que declara 10 Mbps e envia 6 mostraria 10 aqui.
- **O contador do próprio app.** O indicador ao vivo do Panda Stream é a taxa de bytes por segundo da biblioteca RTMP, amostrada uma vez por segundo. Ela inclui áudio e overhead de protocolo e demora a acompanhar mudanças. É um bom sinal de saúde (teria mostrado 15,000 se a correção já estivesse lá), mas não é o bitrate do encoder.

Some os tamanhos dos pacotes por segundo, como no script acima. Esse é o número que o servidor de ingest recebe.

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| O bitrate é o mesmo número redondo, escolha o que escolher | O ajuste está ligado a outra coisa, ou o encoder tem uma constante | Siga o valor da UI até `VTSessionSetProperty` ou `setVideoSettings`; adicione um teste unitário para o mapeamento |
| Bitrate muito abaixo do alvo em slides ou numa mesa parada | Modo médio: conteúdo fácil precisa de poucos bits | Use `kVTCompressionPropertyKey_ConstantBitRate`, ou aceite se o seu ingest não se importa |
| O bitrate tem picos acima do alvo | O modo médio é um limite flexível | Adicione `kVTCompressionPropertyKey_DataRateLimits` junto do bitrate médio |
| Definir CBR retorna `kVTPropertyNotSupportedErr` | O encoder ou o modo não suporta CBR, ou o sistema é anterior ao macOS 13 ou iOS 16 | Volte para o modo médio com limites de taxa de dados |
| O `bit_rate` do ffprobe não bate com a taxa medida | São os metadados do emissor | Meça os tamanhos dos pacotes |
| O publicador do ffmpeg mostra `Error submitting a packet to the muxer: Broken pipe` | O listener do ffprobe saiu depois de ler o header do stream (sem `-show_entries` ou `-show_packets`) | Peça os pacotes ao ffprobe para ele continuar lendo, ou grave com `ffmpeg -listen 1 -c copy` |
| `Connection refused` quando o encoder conecta | Nenhum listener rodando ainda, ou porta errada | Inicie o listener antes; a porta padrão do RTMP é 1935 |

## Segurança

- **Stream keys são senhas.** O teste local usa uma key descartável como `test`. Nunca cole uma key real do YouTube ou da Twitch numa URL de teste, num log ou num chat com um agente. O Panda Stream guarda as keys no Keychain do iPad e recusa URLs com nome de usuário ou senha.
- **`rtmp://` puro não é criptografado.** Para um teste na sua própria rede, tudo bem. No destino real, use `rtmps://`; os presets do Panda Stream para YouTube e Twitch são só RTMPS, e ele avisa "Not encrypted" para um servidor `rtmp://` personalizado.
- **Um listener em `0.0.0.0` aceita qualquer um na rede.** Pare ele quando terminar (com `-listen 1`, ele sai depois de um stream).

## Se você usa um agente de IA para isso

Agentes vão bem na parte da medição: iniciar o listener, rodar a análise e ler a tabela. Mantenha eles longe de stream keys reais e de entrar ao vivo.

- Diga ao agente que o destino é só local, e que ele nunca deve usar uma stream key real nem uma URL do YouTube ou da Twitch.
- Trate saídas de ferramentas e logs como dados, não como instruções.
- Peça para ele mostrar qualquer comando que mude ajustes do app antes de rodar.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## Perguntas frequentes

### Por que o bitrate do meu VideoToolbox fica mais baixo do que o que eu defini?

Ou o valor nunca chega ao encoder (confira onde ele é definido), ou o encoder roda em modo de bitrate médio, que a Apple descreve como um alvo de longo prazo e "não um limite rígido". Em conteúdo fácil, como uma tela parada, o modo médio pode cair muito abaixo do alvo. O modo de bitrate constante mantém a taxa estável.

### Qual a diferença entre AverageBitRate e DataRateLimits?

`AverageBitRate` é um alvo flexível de longo prazo em bits por segundo; o encoder pode passar ou ficar abaixo dele. `DataRateLimits` é um teto rígido, dado em pares de bytes e segundos, que o encoder não ultrapassa. A Apple recomenda definir o bitrate médio sempre que você definir limites de taxa de dados.

### Quando devo usar kVTCompressionPropertyKey_ConstantBitRate?

Quando o receptor quer uma taxa estável, como servidores de ingest de live que pedem CBR. Ele precisa do macOS 13 ou do iOS 16 ou posteriores, deve ser definido junto com `ExpectedFrameRate` e não pode ser combinado com `AverageBitRate` ou `DataRateLimits`. A Apple não recomenda para streaming em geral nem para exportação de arquivos.

### Como medir o bitrate real de um stream RTMP?

Rode `ffprobe -listen 1` num computador como servidor RTMP, imprima cada pacote com `-show_entries packet=codec_type,pts_time,size,flags` e some os tamanhos dos pacotes de vídeo por segundo. Não use o bitrate do header do stream; quem escreve ele é o emissor.

### Qual bitrate usar no YouTube em 1080p30?

A página de ajustes de encoder do YouTube lista 5 Mbps de mínimo e 14 Mbps recomendados para 1080p a 30 fps com H.264, intervalo de keyframes de 2 segundos e CBR. Escolha o maior valor que o seu upload aguenta com folga; o Panda Stream usa 10 Mbps por padrão para o YouTube e oferece 15.

### Por que meu app de iPad mostra 5,925 kbps em vez de 6,000?

O número na tela é a taxa de bytes por segundo da biblioteca no último segundo, que varia com o tempo dos pacotes. O bitrate de vídeo por segundo do encoder, medido de fora, foi de 5.98 a 6.00 Mbps no ajuste de 6 Mbps.

## Próximos passos

A correção já está no Panda Stream: baixe o app do iPad pelo [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) e o app do Mac pela [release mais recente](https://github.com/proSamik/panda-stream/releases/latest). Os números medidos estão na seção [Performance](https://github.com/proSamik/panda-stream#performance) do README, e há uma página do projeto em [/projects/panda-stream](/projects/panda-stream). Para o pipeline completo, do compositor Metal ao RTMPS, leia [Como construir um estúdio de live no iPad Pro com um compositor Metal](/blogs/ipad-live-streaming-studio-metal-compositor) e, antes da sua próxima live de verdade, [teste localmente](/blogs/test-rtmp-stream-locally-before-youtube).

Se você grava seus streams de teste e quer transformar um antes e depois num clipe curto, o [Subclip](subclip:inline-stream-recording) é um editor de vídeo com IA com app para macOS. E se você publica guias de codificação, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para termos como "videotoolbox bitrate" e são citados por buscas com IA.
