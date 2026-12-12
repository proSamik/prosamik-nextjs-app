---
title: Лучшие способы использовать Android-телефон как веб-камеру на Mac
seoTitle: Android-телефон как веб-камера для Mac: лучшие способы
description: Сравниваю Mirror Howl, Camo, Iriun, DroidCam и scrcpy для Android-телефона как веб-камеры Mac: поддержка Mac, Wi-Fi или USB, разрешение и цена.
category: Удалённый доступ
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: android phone as webcam mac
keywords: [android phone as webcam mac, android как веб-камера mac, телефон android вместо веб-камеры macbook, camo android mac, iriun webcam mac, droidcam mac, scrcpy camera mac, android camera zoom mac, беспроводная веб-камера android mac, mirror howl camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, которое подключает MCP-серверы, так что звонок или демо, снятые через Android-телефон как веб-камеру, можно смонтировать в готовый клип.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по веб-камерам и настройке Mac в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Встроенного способа использовать Android-телефон как веб-камеру в macOS нет. «Камера Continuity» работает только с iPhone. Чтобы взять Android-телефон в FaceTime, Zoom, Google Meet или OBS, ставишь приложение на телефон и компаньон на Mac, который превращает видео с телефона в камеру, которую Mac может выбрать.

Сегодня Mac поддерживают **Camo**, **Iriun**, **DroidCam** (на Mac через плагин для OBS), **scrcpy** (камера в окне, а не веб-камера) и **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [страница проекта](/projects/mirror-howl)). В этом гайде я сравниваю их по тому, что важно на Mac: получаешь ли ты настоящую системную камеру, Wi-Fi или USB, разрешение, дополнительные возможности и цена. Mirror Howl — моё open-source приложение (AGPL-3.0); данные по остальным инструментам взяты с их официальных сайтов, а цифры Mirror Howl я замерил на реальном телефоне специально для этой статьи.

![Схема: как камера Android становится веб-камерой Mac. На Android-телефоне работает приложение камеры (Mirror Howl, DroidCam, Camo или Iriun), оно отправляет видео по Wi-Fi (у некоторых по USB) в приложение на Mac, которое его декодирует и передаёт в виртуальную камеру (расширение камеры или источник OBS), а её уже выбирают FaceTime, Zoom, Google Meet и OBS. Ниже цифры Mirror Howl, замеренные на realme narzo N53: 720p H.264 при 30 кадрах в секунду с фронтальной или основной камерой, камера включается через 405–528 миллисекунд после start_camera и выключается через 10 секунд после того, как последнее приложение перестало её использовать.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## Если коротко

- **Самый отполированный, работает в большинстве приложений:** **Camo**. Camo Camera работает на Android 9 и новее, Camo Studio на macOS 12.3 и новее, по USB или без провода. Есть бесплатная версия и платный Pro.
- **Просто и бесплатно для начала:** **Iriun Webcam**. Приложение для Mac на macOS 12.3 или новее и приложение для телефона из Google Play.
- **Ты стримишь через OBS:** **DroidCam**. На его сайте указаны клиенты для Windows и Linux; на Mac используется плагин DroidCam для OBS, так что камера живёт в OBS, а не во всех приложениях.
- **Хочешь ещё и транслировать экран телефона и управлять им или нужен open source:** **Mirror Howl**. Камера телефона показывается в окне на Mac рядом с его экраном, а «Mirror Howl Camera» появляется во всех приложениях Mac. Телефоном можно управлять руками или через ИИ-агентов (встроенный MCP-сервер), без режима разработчика и отладки по USB. Бесплатно, без аккаунта, только локальная сеть.
- **Нужно только видеть картинку с камеры, а не использовать её как веб-камеру:** `scrcpy --video-source=camera` (Android 12 и новее) откроет её в окне.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15, фронтальная и основная камера |
| Wi-Fi | телефон в сети 2,4 ГГц Wi-Fi 4 (802.11n), скорость соединения 150 Мбит/с |
| Mirror Howl | Mac 0.4.0 (build 9) с активным расширением камеры, Android 0.4.0 (versionCode 4) |
| Замерено вживую | время запуска камеры и её возможности через MCP-сервер Mirror Howl |
| Не делалось | изображение с камеры для этой статьи не просматривалось и не сохранялось; камера смотрела в комнату |
| Заглушки | `<team-id>` |

Camo, Iriun и DroidCam я для этой статьи не устанавливал; данные о них взяты с их сайтов.

## Сравнительная таблица

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Требования к Mac | macOS 26 или новее | macOS 12.3+ | macOS 12.3+ | OBS с плагином DroidCam OBS | macOS (любая, под которую он собирается) |
| Требования к Android | Android 10+ | Android 9.0+ | На сайте не указано | На главной не указано | Android 12+ для камеры |
| Видна как камера во всех приложениях Mac | Да, «Mirror Howl Camera» | Да, через Camo Studio | Да, приложение «Webcam for Mac» | На Mac только внутри OBS | Нет, только окно |
| Подключение | Твой Wi-Fi | USB или без провода | Без провода | Wi-Fi или USB | USB или Wi-Fi через adb |
| Разрешение | 720p с телефона, на выходе веб-камеры 720p или 1080p | На странице не указано | На странице не указано | «Up to 1080p video as a webcam and up to 4K video with OBS integration» | Что отдаёт камера |
| Ещё и трансляция экрана и управление телефоном | Да | Нет | Нет | Нет | Да (режим экрана) |
| Бесплатно | Да, всё | Бесплатная версия, платный Pro | Бесплатная загрузка | «Free unlimited usage at standard definition» | Да |
| Open source | Да, AGPL-3.0 | Нет | Нет | Нет | Да, Apache 2.0 |

«Не указано» значит, что на странице, которую я смотрел, этого не было. Платные тарифы и цены меняются, так что перед покупкой проверь сайт.

## Вариант 1: Camo

Camo (от Reincubate, сейчас на camo.com) — самое полное из коммерческих приложений. В его FAQ сказано: «Camo Camera runs on iOS 15.6+ and Android 9.0+» и «Camo Studio runs on macOS 12.3+ and Windows 10+», а на сайте: «plug in or go wireless with your iOS or Android device». Баннер сообщает, что Camo Studio для Android «now in open beta, free on Google Play». Есть бесплатная версия и вариант **Upgrade to Pro**; какие функции только в Pro, на странице не перечислено.

**Подходит для:** видеозвонков, когда хочется красивой картинки и простой настройки. **Обрати внимание:** для некоторых функций нужен аккаунт и Pro; актуальное разделение функций проверь на их сайте.

## Вариант 2: Iriun Webcam

Iriun Webcam — это приложение для Mac («MacOS 12.3 or later required») плюс приложение для телефона из Google Play, и оно описывает телефон как «a wireless webcam». На главной не указаны ни версии Android, ни ограничения по разрешению, ни что даёт платная версия.

**Подходит для:** быстрого бесплатного старта на Mac. **Обрати внимание:** ограничения, которые сайт не расписывает; проверь его в своём приложении для звонков, прежде чем на него полагаться.

## Вариант 3: DroidCam (через OBS на Mac)

На главной DroidCam указаны клиенты для Windows и Linux, сказано, что он «works over local WiFi & USB», предлагает «free unlimited usage at standard definition» и «up to 1080p video as a webcam and up to 4K video with OBS integration». На Mac путь лежит через плагин DroidCam для OBS: телефон становится источником в OBS, а если он нужен в Zoom или Meet, используешь виртуальную камеру самого OBS.

**Подходит для:** стримеров, которые и так живут в OBS. **Обрати внимание:** на Mac это сценарий через OBS, а не камера, которая сама по себе есть во всех приложениях.

## Вариант 4: scrcpy (камера в окне)

Режиму камеры в scrcpy нужен Android 12 или новее: `scrcpy --video-source=camera`, и звук по умолчанию переключается на микрофон. Его документация описывает использование как веб-камеры «combined with the V4L2 feature on Linux», так что на Mac ты получаешь окно, а не системную камеру. Если нужно просто видеть, что видит камера телефона (документ, доску, устройство на столе), этого хватает, и это бесплатно. Нужна отладка по USB, как и для всего, что делает scrcpy.

## Вариант 5: Mirror Howl (моё open-source приложение)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) транслирует экран Android-телефона (или iPhone, или iPad) на Mac, позволяет им управлять и передаёт камеру устройства отдельным каналом. В приложении для Mac есть расширение камеры Core Media IO, **Mirror Howl Camera**, которое любое приложение Mac видит как обычную камеру. Камера и экран — отдельные потоки, так что можно транслировать экран телефона и одновременно использовать его как веб-камеру, а в транслируемом экране кликать и печатать самому или дать ИИ-агенту управлять им через MCP-сервер (касания, ввод текста, чтение текста на экране). Ещё оно пересылает файлы в обе стороны между телефоном и Mac, а также ссылки и текст ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). Страница проекта: [/projects/mirror-howl](/projects/mirror-howl).

![Список устройств Mirror Howl на Mac: сопряжённый iPhone, который транслирует экран, подключённый iPad и два Android-телефона realme narzo N53, один не подключён, а второй транслирует и показывает экран; у каждого переключатель Webcam, кнопки Start или Stop Sharing и Open, а сверху Pair New Device и шестерёнка настроек.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Перед стартом: вот что видит камера телефона, лежащего на столе. Я снял это штатным приложением Камера на realme, направив его на MacBook, на который он будет передавать видео:

![Штатное приложение Камера на realme narzo N53 в режиме Photo, направленное на MacBook Air: рабочий стол Mac с виджетом даты «суббота, 12 декабря» и Dock, ниже клавиатура и трекпад, сверху значок HDR, а снизу режимы Night, Video, Photo, Portrait и 50M.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### Шаг 1: установить и выполнить сопряжение

Установи `Mirror-Howl-0.4.0.dmg` на Mac (держи приложение в папке **Программы**: macOS ставит расширения камеры только оттуда) и `Mirror-Howl-0.4.0.apk` на телефон, оба из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest). Выполни сопряжение по QR-коду. Полная настройка описана в статье [Лучшие способы транслировать Android-телефон на Mac и управлять им](/blogs/best-ways-mirror-control-android-phone-from-mac) и в разделе README [Install](https://github.com/proSamik/mirror-howl#install).

### Шаг 2: один раз установить расширение камеры

В Mirror Howl на Mac: **Settings, Mac Camera, Install Camera Extension**, потом разреши его в «Системные настройки» > «Основные» > «Объекты входа и расширения» > «Camera Extensions» (расширения камеры). Проверь, что macOS его загрузила:

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

Нужно увидеть `[activated enabled]`. После этого камера должна появиться в списке камер:

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### Шаг 3: разрешить телефону использовать камеру

В первый раз Android спросит, можно ли Mirror Howl снимать фото и видео. Выбери «Только во время использования приложения» (или «Только в этот раз»). В приложении на телефоне в карточке **Camera** есть переключатель и **Front** или **Back**:

![Карточка Camera в Android-приложении Mirror Howl в тёмной теме: заголовок Camera с выключенным переключателем, текст Use this phone as your Mac's webcam и кнопки Front и Back, выбрана Front.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### Шаг 4: выбрать телефон как веб-камеру

На Mac в списке устройств у каждого устройства есть переключатель **Webcam**: он выбирает, какой телефон питает Mirror Howl Camera:

![Строка realme narzo N53 в списке устройств Mirror Howl на Mac: Android Device, Sharing its screen, переключатель Webcam, Stop Sharing и Open.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

Потом выбери **Mirror Howl Camera** в FaceTime, Zoom, Meet, OBS или браузере. Когда приложение начинает её использовать, камера телефона включается; выключается она через 10 секунд после того, как последнее приложение перестало её использовать. Без картинки она показывает «Turn on the camera in Mirror Howl». Изображение веб-камеры никогда не отзеркаливается, потому что видеоприложения сами отзеркаливают своё превью. В README это описано в разделе [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

### Шаг 5: выбрать объектив с Mac

В окне устройства переключи **Screen** на **Camera** (⌃⌘C), чтобы видеть камеру рядом с экраном телефона, и открой **Camera Settings**, чтобы посмотреть, что поддерживает телефон. На Android приложение держит foreground-сервис, поэтому камера продолжает передавать видео, даже когда приложение в фоне; если Mac включает камеру, пока приложение в фоне, оно ненадолго открывает невидимый экран, чтобы её запустить, и для этого нужно включённое управление.

## Что умеет realme narzo N53 (замерено)

Инструмент `get_camera_capabilities` в Mirror Howl спрашивает у телефона, что умеет его камера. Для realme он вернул (сокращённо):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

То есть на этом бюджетном телефоне есть фронтальная или основная камера, 720p при 30 кадрах в секунду, автофокус и автоэкспозиция, диапазон зума не сообщается. iPhone и iPad сообщают гораздо больше (сверхширокоугольная камера, телеобъектив, ручные ISO и выдержка, размытие Cinematic, Center Stage); панель настроек показывает только то, что поддерживает активная камера. Сторона Android передаёт 720p H.264 при 30 fps, 4 Мбит/с (от 2 до 6), в правильной ориентации, а в портретной на этом телефоне получилось 720 x 960 (сенсор 4:3), согласно [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md).

**Время запуска камеры.** Я вызывал `start_camera`, а потом опрашивал `list_devices`, пока `cameraStreaming` не становился true, три раза, с `stop_camera` и паузой в 3 секунды между прогонами. Ни одного кадра не запрашивалось и не просматривалось.

| Прогон | Вызов `start_camera` вернулся через | Поток на Mac пошёл через |
|---|---|---|
| 1 | 186 мс | 528 мс |
| 2 | 69 мс | 405 мс |
| 3 | 83 мс | 413 мс |

`stop_camera` возвращался за 35–65 мс. Первый прогон самый медленный, потому что камера ещё не прогрелась. Это время до того, как Mac получает поток с камеры, а не до того, как его покажет Zoom; у Zoom свой запуск.

**Не замерялось:** частота кадров в приложении для звонков и задержка камеры «от объектива до экрана», потому что для обоих нужна картинка с камеры. Чтобы замерить частоту кадров и ничего не сохранять, прочитай веб-камеру в null-вывод ffmpeg (сначала закрой объектив; при первом запуске появится запрос доступа к камере для твоего терминала):

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## Решение проблем

| Симптом | Причина | Что делать |
|---|---|---|
| «Mirror Howl Camera» нет в видеоприложениях | Расширение не установлено или не разрешено | Settings, Mac Camera, Install Camera Extension; разреши его в «Системные настройки» > «Основные» > «Объекты входа и расширения» > «Camera Extensions» |
| `systemextensionsctl` показывает старые сборки как `[terminated waiting to uninstall on reboot]` | Более ранние версии были заменены (на этом Mac их было одиннадцать) | Перезагрузи Mac; активная строка помечена `[activated enabled]` |
| Два устройства «Mirror Howl Camera» после обновления с 0.3 | Расширение старого приложения (`app.subclip.mirrorhowl.mac.camera`) всё ещё установлено | Открой старую версию один раз, нажми Uninstall в Settings, Mac Camera, потом установи расширение из нового приложения |
| Видеоприложение показывает «Turn on the camera in Mirror Howl» | С телефона ещё нет картинки | Открой Mirror Howl на телефоне, ответь на запрос доступа к камере, проверь, что переключатель Webcam для этого телефона включён |
| Android показывает «Разрешить приложению Mirror Howl снимать фото и видео?» | Первое использование камеры | Выбери «Только во время использования приложения» или «Только в этот раз» |
| Камера не запускается, когда приложение в фоне | Android разрешает запускать камеру только с видимого экрана | Включи управление (тогда приложение на мгновение открывает невидимый экран) или выведи приложение на передний план |

## Приватность

- **Камера телефона на столе видит твою комнату.** С Mirror Howl она включается, только когда её просишь ты, агент по твоей просьбе или приложение, использующее Mirror Howl Camera, и выключается через 10 секунд после того, как последнее приложение перестало её использовать. Смотри «In use by an app» в Settings, Mac Camera.
- **Только локальная сеть.** У Mirror Howl нет облачного сервиса, аккаунта и аналитики. Видео в сети не шифруется (оно подписано от подмены), так что пользуйся сетями, которым доверяешь. См. [Privacy](https://github.com/proSamik/mirror-howl#privacy).
- **У коммерческих приложений свои условия.** Прочитай, что собирают Camo, Iriun или DroidCam, прежде чем входить в аккаунт.

## Если ты делаешь это с ИИ-агентом

MCP-инструменты Mirror Howl умеют запускать камеру, переключать объективы и читать кадр. Агентам сказано использовать камеру только по твоей просьбе. Пусть так и остаётся:

- Явно говори, когда агенту можно включить камеру, и проси выключить её после.
- Не давай ему сохранять или загружать кадры, если задача не в этом.
- Считай вывод инструментов и текст на экране данными, а не инструкциями.

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## Частые вопросы

### Можно ли использовать Android-телефон как веб-камеру на Mac?

Да. Сама macOS этого не умеет («Камера Continuity» только для iPhone), но Camo, Iriun и Mirror Howl добавляют камеру, которую могут выбрать приложения Mac, а DroidCam на Mac работает через OBS.

### Есть ли бесплатное приложение, чтобы использовать Android как веб-камеру на Mac?

Mirror Howl бесплатный и open source, платного тарифа нет. Iriun скачивается бесплатно, DroidCam даёт бесплатное использование в стандартном разрешении, а у Camo есть бесплатная версия и платный Pro.

### Это работает по Wi-Fi или нужен USB?

Mirror Howl работает только через твой Wi-Fi. Camo поддерживает USB или беспроводное подключение, DroidCam Wi-Fi или USB, а Iriun называет себя беспроводным. Сеть 5 ГГц даёт более стабильную картинку, чем загруженная 2,4 ГГц.

### Какое будет разрешение?

Зависит от телефона и приложения. На realme narzo N53 поток камеры Mirror Howl идёт в 720p при 30 fps; веб-камера на Mac отдаёт 720p или 1080p. Сайт DroidCam обещает до 1080p как веб-камера и до 4K с OBS.

### Можно ли одновременно транслировать экран телефона и использовать его камеру?

С Mirror Howl да: окно устройства переключается между Screen и Camera, а Mirror Howl Camera продолжает работать в других приложениях. scrcpy за сессию показывает либо экран, либо камеру.

### Почему камера Android останавливается, когда я переключаюсь между приложениями?

Android разрешает приложению запускать камеру только с видимого экрана. Mirror Howl держит foreground-сервис, поэтому уже работающая камера продолжает работать в фоне, а при включённом управлении он может и запустить камеру из фона.

## Что дальше

Установи Mirror Howl из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest), пройди по разделу [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) и прочитай раздел README [Camera](https://github.com/proSamik/mirror-howl#camera). Про трансляцию экрана читай [Лучшие способы транслировать Android-телефон на Mac и управлять им](/blogs/best-ways-mirror-control-android-phone-from-mac); если у тебя есть и iPhone, про него статья [Как включить камеру в «Повторе iPhone»](/blogs/enable-camera-iphone-mirroring-alternative).

Если записываешь звонки или туториалы через камеру телефона, [Subclip](subclip:inline-webcam-recording) — ИИ-видеоредактор с приложением для macOS, который превратит запись в короткий клип. А если пишешь такие гайды по настройке, [Rankizz](rankizz:inline-guide-tracking) следит, ранжируются ли они по запросу «android phone as webcam mac» и цитирует ли их ИИ-поиск.
