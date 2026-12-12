---
title: Почему у VideoToolbox низкий битрейт? Чиним стрим на 15 Мбит/с, который кодируется в 6
seoTitle: Низкий битрейт VideoToolbox: 15 Мбит/с застряли на 6
description: Почему H.264-стрим через VideoToolbox выходит на 6 Мбит/с, хотя выбрано 15, как измерить это через ffprobe и какие настройки битрейта брать для стриминга.
category: Инструменты разработчика
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: битрейт videotoolbox
keywords: [слишком низкий битрейт videotoolbox, videotoolbox постоянный битрейт, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox bitrate, haishinkit bitrate, измерить битрейт rtmp ffprobe, битрейт стрима ios, битрейт youtube 1080p]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, удобно нарезать записанный тестовый стрим или сравнение битрейта «до и после» в короткий клип.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды про кодирование видео и стриминг в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

У низкого битрейта VideoToolbox почти всегда одна из трёх причин: выбранный битрейт вообще не доходит до энкодера (он настраивает другой канал, или энкодер получает значение, зашитое в код), энкодер работает в режиме среднего битрейта на простой картинке, и ему просто нужно меньше бит, или число, на которое ты смотришь, вовсе не битрейт кодирования (значение из заголовка или сглаженный счётчик отдачи). У меня была первая. В моём приложении для стриминга с iPad в настройках был вариант 15 Мбит/с, но поток, который доходил до YouTube, всегда был 6 Мбит/с: 15 Мбит/с настраивали только канал Mac → iPad, а в энкодер стрима было вписано `bitRate: 6_000_000`.

В этой статье я разберу этот баг, замер, который его доказал, исправление и то, что на самом деле обещают свойства битрейта VideoToolbox по заголовкам самой Apple. Приложение — [Panda Stream](https://github.com/proSamik/panda-stream), моя open-source студия для стриминга с iPad (AGPL-3.0), так что весь код здесь настоящий и открытый. Способ замера работает для любого RTMP-энкодера: OBS, Larix, ffmpeg или твоего собственного приложения. На [странице проекта Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

```app-card
panda-stream
```

![Panda Stream на iPad Pro во время эфира: таймер 0:19, 5,925 kbps и 0 потерянных кадров рядом с кнопкой End, монитор экрана Mac на 48 fps и 20 мс, монитор камеры (сгенерированная ИИ замена, переданная через OBS Virtual Camera) на 59 fps и Stream Preview в красной рамке со сценой Screen + Cam и пузырём камеры.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![Схема: две настройки битрейта на двух разных каналах. Канал 1, Mac → iPad по локальному Wi-Fi: экран Mac из Panda Stream Sender кодируется в HEVC с качеством Mac to iPad (по умолчанию 1440p60 на 15 Мбит/с, 1080p60 на 10, 1080p30 на 6), затем iPad декодирует его и собирает программу. Канал 2, iPad → YouTube через твой исходящий канал: до исправления у Publisher в коде было зашито bitRate 6_000_000; после исправления в Settings → Destination есть выбор Video bitrate на 6, 10 или 15 Мбит/с, сохраняемый для каждой платформы, и он задаёт H.264 1080p30 CBR по RTMPS на YouTube. Выбор 15 Мбит/с для канала 1 никогда не менял канал 2.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## Если коротко

1. **Измерь, что реально отправляется.** Направь энкодер на локальный RTMP-приёмник и суммируй размеры пакетов по секундам: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. Не верь битрейту в заголовке потока: там то, что написал отправитель.
2. **Если это ровные 6.00 Мбит/с, что бы ты ни выбрал,** настройка не связана с энкодером. Проследи значение от интерфейса до `VTCompressionSession` (или до `VideoCodecSettings`, если используешь HaishinKit).
3. **Если на статичном экране битрейт сильно ниже цели,** энкодер в режиме среднего битрейта, а картинка простая. `kVTCompressionPropertyKey_AverageBitRate` — долгосрочная цель, «не жёсткий предел». Используй `kVTCompressionPropertyKey_ConstantBitRate` (macOS 13 и iOS 16 или новее), если приёмному серверу нужен ровный поток.
4. **Если битрейт перескакивает цель,** добавь `kVTCompressionPropertyKey_DataRateLimits` (жёсткий предел в байтах на окно) рядом со средним битрейтом.
5. **Проверь результат ещё раз** тем же приёмником: битрейт видео по секундам, кадры в секунду и интервал ключевых кадров.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air (M2, 8 ядер, 24 ГБ), macOS 27.2.1 |
| iPad | iPad Pro 11 дюймов (M4), сборка Panda Stream с исправлением |
| Приёмник | ffprobe 9.0.2 с `-listen 1` на Mac |
| Поток | H.264 High, 1920 x 1080, 30 fps, CBR, ключевой кадр каждые 2 с, AAC |
| RTMP-библиотека на iPad | HaishinKit 2.3.3 |
| Прогоны Panda | по 45 с на настройку (6, 10, 15 Мбит/с) по локальной сети |
| Прогоны только на Mac | по 30 с, ffmpeg 9.0.2 `h264_videotoolbox` шлёт на `127.0.0.1` |
| Заглушки | `<mac-ip>` вместо адреса Mac в локальной сети |

## Симптом: выбрано 15 Мбит/с, отправляется 6

У Panda Stream две половины. Panda Stream Sender на Mac захватывает экран и шлёт его на iPad; Panda Stream на iPad смешивает экран с камерой и стримит результат на YouTube или Twitch. В настройках iPad был выбор **Quality**, верхний вариант которого гласил «1440p, 60 fps (15 Mbps)». Выглядело как качество стрима. Им это не было.

Живой индикатор на iPad каждый раз показывал одно и то же: около 6000 kbps. Этот скриншот — с тестового стрима до исправления:

![Верхняя панель Panda Stream на iPad во время эфира: слева кнопки Settings, Follow и Chat, справа таймер стрима 0:19, 5,925 kbps, 0 потерянных кадров и кнопка End.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

5925 kbps при выбранных «15 Mbps» — это не шум. Это число, которое не двигается, а значит, где-то сидит константа.

## Причина 1: настройка так и не дошла до энкодера

Энкодеров было два и битрейтов два, на двух разных каналах:

- **Mac → iPad.** Mac кодирует свой экран в HEVC и шлёт его по локальному Wi-Fi. Выбор Quality настраивал именно этот канал: 1440p60 на 15 Мбит/с (по умолчанию), 1080p60 на 10 Мбит/с или 1080p30 на 6 Мбит/с.
- **iPad → YouTube.** iPad собирает программу в 1080p30, кодирует её в H.264 и публикует по RTMPS. Это единственный битрейт, который вообще видит YouTube.

Настройки второго энкодера были статической константой в `Publisher.swift`:

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

То есть 15 Мбит/с действительно делали картинку Mac → iPad чётче (у iPad был исходник получше для сборки), но программа, уходящая на YouTube, всегда перекодировалась в 6 Мбит/с. Когда это писалось, такое значение было разумным дефолтом для Twitch, и ничто в интерфейсе не говорило обратного.

Это самая частая форма бага «низкий битрейт VideoToolbox»: VideoToolbox сделал ровно то, что ему сказали. Если твоё число подозрительно круглое и никогда не меняется, ищи место, где настраивается энкодер, а не сам энкодер.

## Как я это измерил

Нельзя починить то, чего не видишь, а собственный индикатор iPad — сглаженный счётчик отдачи. Мне нужен был битрейт самого закодированного видео, по секундам, снаружи приложения. ffprobe умеет работать как RTMP-сервер: с `-listen 1` он ждёт одного публикующего, а с `-show_entries packet=...` печатает по строке на каждый аудио- или видеопакет. В документации протоколов FFmpeg `listen` описан как «работать как сервер, ожидая входящее соединение».

На Mac:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

На iPad в Panda Stream в Settings → Destination я выбрал **Custom RTMP(S)**, указал сервер `rtmp://<mac-ip>/live` с одноразовым ключом трансляции (приёмник ffmpeg принимает любое имя приложения и ключ), затем нажал Go Live на 45 секунд и End. Первые строки файла выглядят так (тип потока, время показа в секундах, размер в байтах, флаги; `K` отмечает ключевой кадр):

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

Потом короткий скрипт на Python превращает пакеты в цифры. Он пропускает первые 3 секунды (энкодер разгоняется), суммирует байты видео по секундам и измеряет промежутки между ключевыми кадрами:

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

Пошаговая настройка локального приёмника, включая MediaMTX как альтернативу, — в статье [Как проверить трансляцию локально, прежде чем выходить в эфир на YouTube](/blogs/test-rtmp-stream-locally-before-youtube).

## Исправление: передавать битрейт при Go Live

Исправление уложилось в четыре небольших коммита на стороне iPad.

**1. Publisher принимает битрейт, а не держит свой.** `videoSettings` стал функцией, а `start(url:key:bitRate:)` передаёт значение дальше в `setVideoSettings`:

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

**2. Три варианта с дефолтом для каждой платформы.** Twitch и YouTube хотят разного, поэтому дефолт зависит от адреса:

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

**3. Выбор сохраняется для каждой платформы** в `StudioModel` (словарь с ключом-платформой, хранится под `streamBitrate.v1`) и читается при Go Live: `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. Выбор стоит там, где его ищут.** Он в Settings → Destination, подписан **Video bitrate**, отключён во время эфира, а под ним сноска: «The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live.» (стрим идёт в 1080p, 30 fps; Twitch рекомендует 6 Мбит/с или меньше, YouTube 10 Мбит/с; более высокий битрейт выглядит чётче, но требует более быстрой отдачи; применяется со следующего Go Live). Старый выбор Quality переименован в **Mac to iPad quality**, чтобы их больше нельзя было перепутать. Юнит-тест фиксирует дефолты (`.twitch` даёт 6, `.youtube` и `.custom` дают 10).

Пара слов о цифре для YouTube: на странице настроек энкодера YouTube для 1080p при 30 fps с H.264 указан минимум 5 Мбит/с и рекомендуемые 14 Мбит/с (и 4 и 10 Мбит/с для AV1 или H.265). Так что 10 Мбит/с — безопасный дефолт, который выдержит большинство каналов отдачи, а 15 Мбит/с есть на случай, если твой тянет.

## До и после, с замерами

Тот же iPad, тот же Mac, тот же приёмник, по 45 секунд на настройку. До исправления мерить по настройкам было нечего: любой выбор отправлял зашитые 6 Мбит/с, это первая строка. После исправления:

| Настройка Video bitrate | Измеренное видео | По секундам (мин, медиана, макс) | Кадры, fps | Интервал ключевых кадров | Звук |
|---|---|---|---|---|---|
| До исправления (любой выбор) | 6 Мбит/с, зашито в код | | | | |
| 6 Мбит/с | 6.00 Мбит/с | 5.98, 6.00, 6.00 | 1364 за 45.4 с, 30.02 | от 1.97 до 2.00 с | около 130 кбит/с |
| 10 Мбит/с | 10.01 Мбит/с | 9.67, 10.00, 10.33 | 1371 за 45.7 с, 30.02 | от 1.97 до 2.00 с | около 129 кбит/с |
| 15 Мбит/с | 15.01 Мбит/с | 14.95, 15.00, 15.00 | 1373 за 45.7 с, 30.02 | от 1.97 до 2.00 с | около 129 кбит/с |

Ни в одном прогоне не пропало ни одного кадра (30 fps на всём протяжении), а интервал ключевых кадров держался на 2 секундах, как и рекомендует YouTube («Частота ключевых кадров: рекомендуется 2 секунды», «Не более 4 секунд»).

![Линейный график битрейта видео программы Panda Stream по секундам после исправления, за 45 секунд, принятый ffprobe -listen 1 на Mac. Три ровные линии после секундного разгона: настройка 6 Мбит/с показала 6.00 Мбит/с, настройка 10 Мбит/с показала 10.01 Мбит/с с небольшими колебаниями между 9.7 и 10.3 в первые пять секунд, настройка 15 Мбит/с показала 15.01 Мбит/с. До исправления любой выбор отправлялся на 6 Мбит/с.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

Линии ровные, потому что энкодер работает в режиме постоянного битрейта, и об этом следующий раздел.

## Причина 2: режим среднего битрейта на простой картинке

Даже когда нужное число подключено правильно, VideoToolbox может выдавать гораздо меньше бит, чем ты просил. Это не баг, так устроено свойство среднего битрейта. Заголовок Apple (`VTCompressionProperties.h`) говорит:

- `kVTCompressionPropertyKey_AverageBitRate`: «Желаемый долгосрочный средний битрейт в битах в секунду» и «Это не жёсткий предел; битрейт может кратковременно превышать его». В обзоре добавлено: «Это мягкий предел, поэтому энкодер может как превысить его, так и недотянуть».
- `kVTCompressionPropertyKey_DataRateLimits`: «Ноль, один или два жёстких предела скорости данных». Каждый предел — это «размер данных в байтах и длительность в секундах», передаётся как «CFArray из чётного числа CFNumber, где чередуются байты и секунды». В обзоре: «Энкодер не превысит предел».
- `kVTCompressionPropertyKey_ConstantBitRate`: «Требует, чтобы энкодер использовал алгоритм постоянного битрейта». Доступно начиная с macOS 13 и iOS 16, «несовместимо с kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate и kVTCompressionPropertyKey_VariableBitRate», «энкодер дополнит кадры, если они меньше, чем нужно», и «kVTCompressionPropertyKey_ExpectedFrameRate стоит задавать вместе с kVTCompressionPropertyKey_ConstantBitRate, чтобы CBR-управление работало эффективно».

Ещё Apple пишет, что CBR «не рекомендуется для обычного стриминга или экспорта. Он нужен для совместимости с некоторыми стриминговыми CDN, которые требуют, чтобы скорость данных не падала даже в сценах с малым движением и активностью». Серверы приёма вроде YouTube как раз из этой группы: на странице энкодера YouTube указано «Кодирование битрейта: CBR».

Чтобы увидеть разницу на реальном железе, я запустил на Mac энкодер ffmpeg `h264_videotoolbox`, который использует те же свойства VideoToolbox (его опция `-constant_bit_rate` описана как «Require constant bit rate (macOS 13 or newer)», то есть требовать постоянный битрейт, macOS 13 или новее), и отправил по 30 секунд на такой же локальный приёмник. Два источника: `smptehdbars` (неподвижная тестовая таблица, как статичный слайд или простаивающий рабочий стол) и `testsrc2` (постоянное движение).

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| Источник | Режим (цель 15 Мбит/с) | Измеренное видео | По секундам (мин, медиана, макс) |
|---|---|---|---|
| Неподвижная таблица | Средний (`-b:v 15M`) | 0.03 Мбит/с | 0.02, 0.04, 0.04 |
| Неподвижная таблица | Постоянный (`-constant_bit_rate 1`) | 15.02 Мбит/с | 15.00, 15.00, 15.00 |
| Движущаяся таблица | Средний | 14.39 Мбит/с | 12.49, 14.65, 15.40 |
| Движущаяся таблица | Постоянный | 15.02 Мбит/с | 15.00, 15.00, 15.00 |

На 6 Мбит/с с движущейся таблицей оба режима легли близко к цели (6.02 Мбит/с в среднем режиме с разбросом от 5.63 до 6.27 по секундам, 6.01 Мбит/с в CBR с разбросом от 5.80 до 6.16).

Так что если ты стримишь редактор кода или слайды в среднем режиме, измеренный битрейт может оказаться крошечной долей цели, и первой прокрутке или смене сцены приходится разгоняться почти с нуля. На неподвижной картинке для качества это нормально, но приёмник, который ждёт ровного потока, получает совсем не то, что ты настроил. CBR дополняет поток до ровного битрейта; цена — пропускная способность отдачи, потраченная на заполнение.

## Как HaishinKit сопоставляет эти настройки

Если ты используешь HaishinKit, `VideoCodecSettings.bitRateMode` выбирает ключ VideoToolbox, и предел скорости данных получает только средний режим. Из `VideoCodecSettings.swift` в 2.3.3:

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

С `.average` предел по умолчанию — 1,5 битрейта (в байтах) за 1 секунду. С `.constant` `bitRate` уходит в `kVTCompressionPropertyKey_ConstantBitRate`, и предел скорости данных не задаётся, что соответствует правилу Apple о «несовместимости». Panda Stream использует `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false` (без B-кадров) и `expectedFrameRate: 30`, поэтому измеренные линии ровные.

## Если ты используешь VideoToolbox напрямую

Те же решения без библиотеки. Для стрима на YouTube или Twitch:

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

В заголовке Apple отмечено, что CBR «поддерживается не всеми энкодерами и не во всех режимах работы энкодера. Если опция не поддерживается, возвращается kVTPropertyNotSupportedErr», отсюда и запасной вариант. Ещё из заголовков: настройки битрейта «действуют, только если для исходных кадров передана информация о времени», так что давай каждому кадру настоящую метку времени показа и длительность. Panda Stream ставит на каждый собранный кадр время хост-часов и длительность 1/30 с, прежде чем отдать его энкодеру.

`MaxKeyFrameIntervalDuration` — это «максимальная длительность от одного ключевого кадра до следующего в секундах», а `RealTime` «подсказывает видеоэнкодеру, выполняется ли сжатие в реальном времени», и в этом случае «видеоэнкодер может использовать значение свойства kVTCompressionPropertyKey_ExpectedFrameRate для оптимизации энергопотребления».

## Причина 3: смотришь не на то число

Два числа похожи на битрейт, но им не являются:

- **Заголовок потока.** Я записал локальную отправку через `ffmpeg -listen 1 -c copy` и спросил ffprobe о файле. Он напечатал для видеопотока `bit_rate=10000000`. Это значение из метаданных, которые отправитель пишет в начале (FLV `onMetaData`), а не из пакетов. Отправитель, который заявляет 10 Мбит/с, а шлёт 6, покажет здесь 10.
- **Собственный счётчик приложения.** Живой индикатор Panda Stream — это байты в секунду из RTMP-библиотеки, которые снимаются раз в секунду. В него входят звук и накладные расходы протокола, и он отстаёт от изменений. Это хороший сигнал о состоянии (будь исправление на месте, он показал бы 15 000), но это не битрейт энкодера.

Суммируй размеры пакетов по секундам, как скрипт выше. Именно это число получает сервер приёма.

## Решение проблем

| Симптом | Причина | Что делать |
|---|---|---|
| Битрейт — одно и то же круглое число, что бы ты ни выбрал | Настройка подключена к чему-то другому, или в энкодере константа | Проследи значение от интерфейса до `VTSessionSetProperty` или `setVideoSettings`; добавь юнит-тест на это сопоставление |
| Битрейт сильно ниже цели на слайдах или статичном рабочем столе | Средний режим: простому контенту нужно мало бит | Используй `kVTCompressionPropertyKey_ConstantBitRate` или смирись, если приёмному серверу всё равно |
| Битрейт выскакивает выше цели | Средний режим — мягкий предел | Добавь `kVTCompressionPropertyKey_DataRateLimits` рядом со средним битрейтом |
| Установка CBR возвращает `kVTPropertyNotSupportedErr` | Энкодер или режим не поддерживает CBR, или ОС старше macOS 13 или iOS 16 | Откатись на средний битрейт плюс пределы скорости данных |
| `bit_rate` в ffprobe не совпадает с измеренным | Это метаданные отправителя | Измеряй размеры пакетов |
| Публикующий ffmpeg печатает `Error submitting a packet to the muxer: Broken pipe` | Приёмник ffprobe вышел после чтения заголовка потока (без `-show_entries` или `-show_packets`) | Запроси у ffprobe пакеты, чтобы он продолжал читать, или пиши в файл через `ffmpeg -listen 1 -c copy` |
| `Connection refused`, когда энкодер подключается | Приёмник ещё не запущен, или порт не тот | Сначала запусти приёмник; порт RTMP по умолчанию — 1935 |

## Безопасность

- **Ключи трансляции — это пароли.** Локальный тест использует одноразовый ключ вроде `test`. Никогда не вставляй настоящий ключ YouTube или Twitch в тестовый URL, лог или чат с агентом. Panda Stream хранит ключи в Keychain на iPad и отклоняет URL с именем пользователя или паролем внутри.
- **Обычный `rtmp://` не шифруется.** Для теста в своей сети это нормально. Для настоящего адреса используй `rtmps://`; пресеты Panda Stream для YouTube и Twitch работают только по RTMPS, а для кастомного сервера `rtmp://` приложение предупреждает «Not encrypted».
- **Приёмник на `0.0.0.0` принимает кого угодно в сети.** Останавливай его, когда закончил (с `-listen 1` он выходит после одного потока).

## Если ты делаешь это с ИИ-агентом

Агенты хорошо справляются с замером: запустить приёмник, прогнать анализ и прочитать таблицу. Держи их подальше от настоящих ключей трансляции и от выхода в эфир.

- Скажи агенту, что адрес только локальный и что нельзя использовать настоящий ключ трансляции или URL YouTube или Twitch.
- Воспринимай вывод инструментов и логи как данные, а не инструкции.
- Попроси показывать любую команду, которая меняет настройки приложения, до её запуска.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## Частые вопросы

### Почему битрейт VideoToolbox ниже, чем я задал?

Либо значение не доходит до энкодера (проверь, где оно задаётся), либо энкодер работает в режиме среднего битрейта, который Apple описывает как долгосрочную цель и «не жёсткий предел». На простом контенте вроде статичного экрана средний режим может упасть гораздо ниже цели. Режим постоянного битрейта держит его ровным.

### Чем AverageBitRate отличается от DataRateLimits?

`AverageBitRate` — мягкая долгосрочная цель в битах в секунду; энкодер может как превысить её, так и недотянуть. `DataRateLimits` — жёсткий предел, заданный парами «байты и секунды», который энкодер не превысит. Apple рекомендует задавать средний битрейт всякий раз, когда задаёшь пределы скорости данных.

### Когда использовать kVTCompressionPropertyKey_ConstantBitRate?

Когда приёмнику нужен ровный поток, как серверам приёма трансляций, у которых в требованиях указан CBR. Нужна macOS 13 или iOS 16 или новее, задавать его стоит вместе с `ExpectedFrameRate`, и его нельзя сочетать с `AverageBitRate` или `DataRateLimits`. Для обычного стриминга или экспорта в файл Apple его не рекомендует.

### Как измерить реальный битрейт RTMP-стрима?

Запусти на компьютере `ffprobe -listen 1` как RTMP-сервер, выводи каждый пакет через `-show_entries packet=codec_type,pts_time,size,flags` и суммируй размеры видеопакетов по секундам. Не бери битрейт из заголовка потока: его пишет отправитель.

### Какой битрейт ставить для YouTube в 1080p30?

На странице настроек энкодера YouTube для 1080p при 30 fps с H.264 указан минимум 5 Мбит/с и рекомендуемые 14 Мбит/с, интервал ключевых кадров 2 секунды и CBR. Выбирай самое высокое значение, которое твой канал отдачи выдерживает с запасом; Panda Stream по умолчанию ставит для YouTube 10 Мбит/с и предлагает 15.

### Почему моё приложение на iPad показывает 5925 kbps, а не 6000?

Число на экране — это байты в секунду из библиотеки за последнюю секунду, оно гуляет вместе с таймингом пакетов. Битрейт видео энкодера по секундам, измеренный снаружи, был от 5.98 до 6.00 Мбит/с на настройке 6 Мбит/с.

## Что дальше

Исправление уже в Panda Stream: приложение для iPad есть в [TestFlight](https://testflight.apple.com/join/Yv1tAyzA), а приложение для Mac — в [последнем релизе](https://github.com/proSamik/panda-stream/releases/latest). Измеренные цифры — в разделе [Performance](https://github.com/proSamik/panda-stream#performance) в README, а страница проекта — [/projects/panda-stream](/projects/panda-stream). Весь конвейер от Metal-композитора до RTMPS разобран в статье [Как построить студию для стриминга на iPad Pro с Metal-композитором](/blogs/ipad-live-streaming-studio-metal-compositor), а перед следующим настоящим стримом [проверь его локально](/blogs/test-rtmp-stream-locally-before-youtube).

Если ты записываешь тестовые стримы и хочешь сделать из «до и после» короткий клип, [Subclip](subclip:inline-stream-recording) — ИИ-видеоредактор с приложением для macOS. А если ты публикуешь гайды по кодированию, [Rankizz](rankizz:inline-guide-tracking) может следить, ранжируются ли они по запросам вроде «videotoolbox bitrate» и цитирует ли их ИИ-поиск.
