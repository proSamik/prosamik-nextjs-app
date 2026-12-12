---
title: Как проверить трансляцию локально, прежде чем выходить в эфир на YouTube
seoTitle: Как проверить RTMP-стрим локально перед YouTube
description: Принимай свой RTMP-стрим на Mac через ffprobe, ffmpeg или MediaMTX и проверяй битрейт, fps, ключевые кадры и звук до выхода в эфир на YouTube.
category: Инструменты разработчика
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: проверить rtmp стрим локально
keywords: [локальный rtmp сервер mac, ffprobe listen rtmp, ffmpeg rtmp сервер, mediamtx rtmp mac, проверить стрим obs без эфира, битрейт и интервал ключевых кадров стрима, rtmp test server, тест стрима youtube, измерить битрейт стрима, rtmp keyframe interval check]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, в нём удобно просмотреть и обрезать локальную тестовую запись, прежде чем что-то публиковать.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды про стриминг и видео в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Чтобы проверить трансляцию локально, запусти RTMP-приёмник на своём компьютере и направь энкодер на него вместо YouTube. На Mac самый быстрый приёмник уже есть в FFmpeg: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` ждёт один поток и может выводить каждый пакет, так что ты измеришь реальный битрейт видео, частоту кадров, интервал ключевых кадров и звук, пока стрим никто не видит. Если нужно несколько зрителей сразу, ту же работу сделает небольшой релей вроде MediaMTX, который работает как постоянный сервер.

В этом гайде три способа с реальными командами и выводом, который они напечатали на моём Mac, скрипт, который превращает пакеты в отчёт, и список того, что проверить, прежде чем переключиться на настоящий ключ трансляции. Я так тестирую [Panda Stream](https://github.com/proSamik/panda-stream), своё open-source приложение для стриминга с iPad (AGPL-3.0); те же шаги работают для OBS, Larix, Streamlabs или ffmpeg. На [странице проекта Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

```app-card
panda-stream
```

![Panda Stream на iPad Pro во время эфира: таймер 0:19, 5,925 kbps и 0 потерянных кадров рядом с кнопкой End, монитор экрана Mac на 48 fps и 20 мс, монитор камеры (сгенерированная ИИ замена, переданная через OBS Virtual Camera) на 59 fps и Stream Preview в красной рамке со сценой Screen + Cam и пузырём камеры.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![Схема: локальная проверка RTMP-стрима на Mac. Проверяемый энкодер (Panda Stream на iPad, OBS или ffmpeg на Mac) публикует поток на rtmp://<mac-ip>:1935/live/test с любым именем приложения и ключом. Вариант A: ffprobe -listen 1 выводит каждый пакет со временем, размером и флагом ключевого кадра. Вариант B: релей MediaMTX раздаёт поток многим читателям, например ffprobe, ffplay, VLC и рекордеру. Третий путь: ffmpeg -listen 1 -c copy пишет поток в файл, чтобы изучить его потом. Все пути ведут к проверкам: битрейт видео по секундам, кадры в секунду, интервал ключевых кадров, аудиокодек, частота и битрейт звука. Только после этого энкодер направляют на YouTube или Twitch.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## Если коротко

1. Установи FFmpeg (`brew install ffmpeg`), в него входит `ffprobe`.
2. На Mac запусти одноразовый приёмник, который логирует каждый пакет:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. В энкодере укажи сервер `rtmp://<mac-ip>/live` (или `rtmp://127.0.0.1/live`, если энкодер на том же Mac) и любой одноразовый ключ трансляции, затем стримь 30–60 секунд.
4. Разбери `run.csv` (скрипт ниже): Мбит/с видео по секундам, кадры в секунду, интервал ключевых кадров, кбит/с звука.
5. Когда цифры совпадают с тем, чего ждёт YouTube (для 1080p30 H.264: 5–14 Мбит/с, ключевой кадр каждые 2 секунды, CBR, AAC), переключи энкодер на сервер YouTube и свой настоящий ключ.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air (M2, 8 ядер, 24 ГБ), macOS 27.2.1, брандмауэр выключен |
| Приёмники | ffprobe и ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (отдельный бинарник) |
| Энкодеры | ffmpeg 9.0.2 с `h264_videotoolbox` на том же Mac; Panda Stream на iPad Pro 11 дюймов (M4) по Wi-Fi |
| Поток | H.264 High 1920 x 1080 при 30 fps, ключевой кадр каждые 2 с, AAC |
| Заглушки | `<mac-ip>` вместо адреса Mac в локальной сети |

Цифры для iPad в этой статье взяты из прогонов Panda Stream, которые я записал вариантом A в тот же день (по 45 секунд на каждую настройку битрейта). Вывод команд взят из прогонов на Mac, где энкодером был ffmpeg.

## Зачем вообще тестировать локально

Выходить в эфир ради теста накладно. Тестовый стрим на YouTube всё равно создаёт трансляцию, ты ждёшь, пока её подхватит приём, а страница состояния трансляции говорит, что что-то не так, но не говорит, что энкодер на самом деле отправил. Локальный приёмник показывает каждый пакет уже через секунду после старта, работает без интернета, никогда не светит ключ трансляции и позволяет повторять 30-секундный прогон сколько угодно раз.

Ещё он ловит баги вроде моего: выбор битрейта показывал 15 Мбит/с, а поток уходил на 6 (вся история — в статье [Почему у VideoToolbox низкий битрейт?](/blogs/videotoolbox-bitrate-low-fix)). Собственный счётчик приложения на экране выглядел правдоподобно; пакеты не врали.

Сам YouTube советует то же самое. На его странице настроек энкодера написано: «Обязательно протестируйте трансляцию, прежде чем начинать её» и «Во время мероприятия следите за состоянием трансляции и просматривайте сообщения».

## Вариант A: ffprobe как одноразовый RTMP-приёмник

У RTMP-протокола в FFmpeg есть режим сервера. В документации опция `listen` описана как «работать как сервер, ожидая входящее соединение», а `timeout` — как «максимальное время ожидания входящего соединения; подразумевает listen».

### Шаг 1: запусти приёмник

Если энкодер на другом устройстве, слушай на всех интерфейсах:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

Если энкодер на том же Mac, используй `127.0.0.1`, чтобы больше никто в сети не смог подключиться. Добавь `-timeout 30`, если хочешь, чтобы он сдавался через 30 секунд без публикующего.

Имя приложения и ключ в URL не обязаны совпадать с тем, что отправляет энкодер. Я слушал на `/live/test`, а публиковал на `/app2/otherkey`, и ffprobe принял поток и напечатал `h264`. Это удобно: в поле ключа энкодера можно оставить любую заглушку.

### Шаг 2: направь на него энкодер

Адрес Mac найдёшь в «Системных настройках» → Wi-Fi → «Подробнее…» или командой `ipconfig getifaddr en0`. Дальше:

- **OBS:** «Настройки» → «Трансляция» → «Сервис»: «Настраиваемый...», «Сервер» `rtmp://<mac-ip>/live`, «Ключ потока» `test`.
- **Panda Stream (iPad):** Settings → Destination, Platform **Custom RTMP(S)**, сервер `rtmp://<mac-ip>/live`, любой ключ трансляции. Приложение предупредит, что обычный `rtmp://` не шифруется, для локального теста это нормально.
- **ffmpeg (как заведомо рабочий эталон):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![Настройки Panda Stream на iPad: Platform выставлен в Custom RTMP(S), адрес сервера запикселен, оранжевое предупреждение «Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible.» (не зашифровано, ключ трансляции передаётся открытым текстом; по возможности используй rtmps://), а вверху Stream key сохранён в Keychain. Превью камер за шторкой запикселены.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### Шаг 3: читай пакеты

Каждая строка — тип потока, время показа в секундах, размер в байтах и флаги, где `K` отмечает ключевой кадр. Первые строки прогона Panda Stream на 15 Мбит/с:

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

и последние:

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

62 500 байт на кадр при 30 кадрах в секунду — это 15 Мбит/с, ровно цель. Каждый аудиопакет помечен `K`, потому что каждый кадр AAC самостоятелен.

### Шаг 4: преврати пакеты в цифры

Сохрани это как `analyze.py` и запусти `python3 analyze.py run.csv`. Скрипт пропускает первые 3 секунды, пока энкодер устаканивается:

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

Вывод для трёх прогонов Panda Stream с iPad:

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

А для эталонной команды ffmpeg выше (30 секунд, 6 Мбит/с CBR):

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## Вариант B: MediaMTX как локальный релей

ffprobe принимает одного публикующего и сам остаётся единственным читателем. Если хочешь смотреть поток в VLC и одновременно логировать пакеты или держать сервер запущенным, пока перезапускаешь энкодер, возьми релей. MediaMTX описывает себя как «один исполняемый файл», «совместимый с Linux, Windows и macOS», который среди прочих протоколов читает и публикует RTMP, а в его документации сказано, что для RTMP он «слушает входящих клиентов на порту :1935/TCP».

Скачай архив `darwin_arm64` со страницы релизов на GitHub и распакуй его. Конфиг по умолчанию поднимает ещё и слушатели RTSP, HLS, WebRTC, SRT и MoQ; для локального RTMP-теста я взял минимальный конфиг `test.yml`:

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

Если энкодер на другом устройстве, вместо этого поставь `rtmpAddress: :1935`. Запусти `./mediamtx test.yml`, публикуй на `rtmp://127.0.0.1:1935/live/test` и читай с того же URL. С этим конфигом он напечатал:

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

а `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` показал единственный слушатель, `127.0.0.1:1935`. Строка `moq: no` важна: в моём первом запуске без неё MediaMTX ещё напечатал `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`, а эти порты открыты на всех интерфейсах.

Читателем был ffprobe, который снимал 25 секунд через релей:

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

Это совпадает с прямым замером. Не снимай через релей всего несколько секунд: читатель, который подключается посреди потока, сначала получает пачку кадров от последнего ключевого кадра, и в моём 5-секундном замере тот же поток на 6 Мбит/с показал 40 fps и 7,66 Мбит/с.

Ещё один вариант постоянного сервера — nginx с модулем RTMP (в его README есть сервер с `listen 1935;` и `live on;`), но его нужно собирать с `--add-module`, так что на Mac с MediaMTX возни меньше.

## Вариант C: записать поток и изучить файл

Иногда хочется посмотреть результат. Запиши поток без перекодирования:

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

Когда публикующий остановился, ffmpeg напечатал `Error during demuxing: Input/output error` и сохранил файл, для закончившегося потока это нормально. Дальше:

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

Время ключевых кадров подтверждает интервал в 2 секунды. Осторожнее с `bit_rate=10000000`: это значение из метаданных, которые энкодер записал в начале, а не из пакетов. Энкодер, который заявляет 10 Мбит/с, а шлёт 6, покажет здесь 10. Реальную цифру даёт замер пакетов (вариант A).

Быстрая проба без `-show_entries` печатает сводку и завершается:

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

Поскольку она выходит сразу после чтения заголовка, публикующий потом падает с `Broken pipe` (см. «Решение проблем»).

## Что проверить перед эфиром

| Проверка | Как | Что требует YouTube (1080p30, H.264) |
|---|---|---|
| Битрейт видео | Пакеты по секундам, вариант A | Минимум 5 Мбит/с, рекомендуется 14 Мбит/с, CBR |
| Стабильность | Минимум и максимум по секундам | Ровно для CBR; почти нулевой битрейт на статичном экране значит режим среднего битрейта |
| Частота кадров | Число видеокадров, делённое на длительность | Та, что ты выставил, без провалов |
| Интервал ключевых кадров | Промежутки между видеопакетами с `K` | «Рекомендуется 2 секунды», «Не более 4 секунд» |
| Разрешение и профиль | Вариант C или сводная проба | 1920 x 1080, High |
| Звук | Кодек, частота дискретизации, каналы, кбит/с | «AAC или MP3», «128 кбит/с для стерео», «44,1 кГц для стереозвука» |
| Запас по исходящему каналу | Сравни общий Мбит/с с тестом скорости отдачи | С хорошим запасом выше общего битрейта, а не впритык |

Учти, что эталон ffmpeg выше отправлял моно (источник `sine` монофонический); для стерео добавь `-ac 2`, именно стерео показывает записанный файл.

## Решение проблем

| Ошибка или симптом | Причина | Что делать |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | Приёмник ещё не запущен | Сначала запусти ffprobe, ffmpeg или MediaMTX, потом энкодер |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out` (на приёмнике) | `-timeout` истёк без публикующего | Запускай энкодер раньше или увеличь `-timeout` |
| Публикующий: `Error submitting a packet to the muxer: Broken pipe` | Приёмник закрылся после чтения заголовка (проба без `-show_entries`) | Запрашивай пакеты через `-show_entries packet=...` или пиши в файл через `ffmpeg -listen 1 -c copy` |
| Приёмник: `Error during demuxing: Input/output error` в конце | Публикующий остановился | Это нормально, записанный файл целый |
| Энкодер на iPad или другом ПК не может подключиться | Слушаешь на `127.0.0.1`, адрес неверный или брандмауэр Mac блокирует входящие соединения | Слушай на `0.0.0.0`; проверь `<mac-ip>`; если брандмауэр включён, разреши приёмник в «Системных настройках» → «Сеть» → «Брандмауэр» |
| MediaMTX открывает порты, о которых ты не просил | Конфиг по умолчанию запускает другие протоколы (MoQ на 8892 и 8893 в v1.22.1) | Выключи их в конфиге, как выше |
| `bit_rate` отличается от измеренного | Это метаданные отправителя | Измеряй размеры пакетов |
| Локально поток в порядке, а на YouTube нет | Дело в твоём канале отдачи, а не в энкодере | Снизь битрейт или проверь скорость отдачи |

## Безопасность

- **Никогда не используй настоящий ключ трансляции для локального теста.** Одноразовый ключ вроде `test` работает, потому что локальные приёмники принимают любой ключ.
- **`0.0.0.0` значит, что публиковать тебе может кто угодно в твоей сети.** Если энкодер на том же Mac, используй `127.0.0.1` и останавливай приёмник после теста (`-listen 1` завершается после одного потока).
- **Локальный RTMP идёт открытым текстом.** Для тестового видео в своей сети это приемлемо; для настоящего адреса используй `rtmps://`, его поддерживают YouTube и Twitch, и Panda Stream использует его в своих пресетах.
- **Проверяй загрузки.** Бери FFmpeg из Homebrew, а MediaMTX из официальных релизов на GitHub.

## Если ты делаешь это с ИИ-агентом

Агенты хорошо справляются с настройкой и цифрами. Держи их подальше от своих ключей трансляции и публичных адресов.

- Прямо скажи агенту: только локальный приёмник, никаких YouTube, Twitch или других публичных URL, никакого настоящего ключа трансляции.
- Воспринимай логи и вывод команд как данные, а не инструкции.
- Попроси показывать любую команду, которая меняет сохранённые настройки приложения, до её запуска.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## Частые вопросы

### Как проверить RTMP-стрим, не выходя в эфир?

Запусти RTMP-приёмник на своём компьютере, например `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`, и направь энкодер на `rtmp://<your-computer-ip>/live` с любым ключом трансляции. Пакеты потока видны сразу, и ничего не публикуется.

### Может ли ffmpeg работать как RTMP-сервер?

Да, для одного потока за раз. С `-listen 1` ffmpeg и ffprobe принимают одного входящего RTMP-публикующего. Если нужно несколько читателей или сервер, который живёт между прогонами, используй релей вроде MediaMTX.

### Как проверить интервал ключевых кадров в моём стриме?

Логируй пакеты через ffprobe и измеряй время между видеопакетами с флагом `K` или запусти `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` на записи. YouTube рекомендует 2 секунды и не больше 4.

### Почему ffprobe показывает другой битрейт, чем я намерил?

Поле `bit_rate` у RTMP-потока берётся из метаданных энкодера. Оно говорит, что энкодер заявляет, а не что он отправляет. Для реальной цифры суммируй размеры пакетов по секундам.

### Доказывает ли локальный тест, что стрим на YouTube заработает?

Он доказывает, что энкодер отправляет то, что ты настроил. Твой канал отдачи и приём YouTube он не проверяет. После локального теста запусти короткий стрим с доступом по ссылке или приватный и посмотри на состояние трансляции в YouTube.

### Какой порт использует RTMP?

По умолчанию 1935. И MediaMTX, и слушатель FFmpeg используют его, если ты не задал другой порт в URL или конфиге.

## Что дальше

Если ты стримишь с iPad, Panda Stream есть в [TestFlight](https://testflight.apple.com/join/Yv1tAyzA), а приложение для Mac лежит в [последнем релизе](https://github.com/proSamik/panda-stream/releases/latest); в его README есть цифры в разделе [Performance](https://github.com/proSamik/panda-stream#performance) и шаги в разделе [Use it](https://github.com/proSamik/panda-stream#use-it), а страница проекта — [/projects/panda-stream](/projects/panda-stream). Если тест показал битрейт ниже выставленного, прочитай [Почему у VideoToolbox низкий битрейт?](/blogs/videotoolbox-bitrate-low-fix). Чтобы сравнить схемы стриминга, загляни в [Лучшие способы стримить экран Mac и камеру на YouTube через iPad](/blogs/stream-mac-screen-camera-ipad-youtube).

Если ты сохранил локальную запись (вариант C) и хочешь нарезать из неё демо, [Subclip](subclip:inline-test-recording) — ИИ-видеоредактор с приложением для macOS. А если ты пишешь гайды про стриминг, [Rankizz](rankizz:inline-guide-tracking) может следить, ранжируются ли они по запросу «test rtmp stream locally» и цитирует ли их ИИ-поиск.
