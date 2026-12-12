---
title: Как вывести экран iPad или iPhone на Mac по прямому Wi-Fi, как iPhone Mirroring и AirDrop
seoTitle: Как вывести экран iPad или iPhone на Mac по прямому Wi-Fi
description: Трансляция экрана iPad или iPhone на Mac через AWDL, прямой Wi-Fi, как у AirDrop: путь видео через ReplayKit, реальный вывод awdl0 и замеры задержки.
category: Удалённый доступ
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: вывести экран ipad на mac
keywords: [mirror ipad to mac, трансляция экрана iphone на mac, awdl peer to peer wifi, экран ipad на mac без роутера, приложение для повтора экрана ipad на mac, replaykit broadcast extension mac, трансляция экрана ipad с низкой задержкой, альтернатива airplay с ipad на mac, sidecar или повтор экрана, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS: экран iPad или iPhone, выведенный на Mac, можно записать и смонтировать в демо приложения.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по технике Apple в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Вывести экран iPad на Mac можно через AirPlay на Mac («Пункт управления», «Повтор экрана», выбрать Mac) или через приложение, которое передаёт экран как видео. Самый быстрый путь для такого приложения — тот же, которым пользуются AirDrop и Continuity: AWDL, прямое Wi-Fi-соединение Apple между устройствами, от iPad сразу к Mac, минуя роутер. На тех же устройствах это сократило худшую задержку транслируемого кадра примерно в 4 раза по сравнению с роутером.

В этом гайде я покажу, как это работает в [Mirror Howl](https://github.com/proSamik/mirror-howl), моём open-source приложении для Mac (AGPL-3.0). Оно работает как iPhone Mirroring от Apple (окно на Mac, в котором можно кликать и печатать), но подходит ещё и для iPad и Android, даёт ИИ-агентам управлять устройством через встроенный MCP-сервер и не отключает камеру во время трансляции. Здесь разобраны broadcast extension на ReplayKit на iPad, канал AWDL и как увидеть его на Mac через `ifconfig`, замеры задержки из README проекта и то, что я увидел на настоящем iPad Pro, включая случай, когда он тихо остался на роутере. На [странице проекта Mirror Howl](/projects/mirror-howl) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![iPhone, выведенный на Mac в окне Mirror Howl в форме iPhone, с Dynamic Island и тонкой чёрной рамкой; на экране страница General приложения Settings с пунктами About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture и Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Схема: три сетевых пути. Напрямую, по умолчанию: один переход по прямому Wi-Fi, от broadcast extension на iPhone или iPad через AWDL, канал AirDrop, прямо в Mirror Howl на Mac; iPad обычно 18 мс, худшие 5% 24 мс; iPhone обычно 21 мс, худшие 5% 29 мс. Через роутер: два перехода, по воздуху до Wi-Fi-роутера, который ставит в очередь и пересылает повторно и которым пользуются все остальные устройства, потом снова по воздуху до Mac; iPad обычно 24 мс, худшие 5% 98 мс; iPhone обычно 34 мс, худшие 5% 110 мс. Android: всегда два перехода через роутер, потому что в Android нет AWDL; realme narzo N53, Android 15, UDP: обычно около 16 мс, худшие 5% около 60 мс. Примечание: через роутер каждый кадр дважды проходит по воздуху и ждёт в его очереди, поэтому худшие кадры приходят примерно в 4 раза позже; роутер — запасной путь, если прямой канал не готов за 3 секунды, а прямой канал пробуется снова каждую минуту.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## Если коротко

1. **Без установки:** на iPad открой «Пункт управления», нажми «Повтор экрана» и выбери свой Mac (AirPlay на Mac). Хорошо, чтобы показать; управлять с Mac нельзя.
2. **С управлением, только iPhone:** iPhone Mirroring от Apple (macOS 15 или новее, iOS 18 или новее, iPhone заблокирован). С iPad не работает.
3. **iPad или iPhone, напрямую, с управлением:** Mirror Howl. Поставь приложение для Mac из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest), а приложение для устройства — из [TestFlight](https://testflight.apple.com/join/3zDd4t7f), выполни сопряжение и нажми **Start Sharing**. В Settings, Connection оставь **Direct** (по умолчанию) и не выключай Wi-Fi на обоих устройствах: для видео им не нужно быть в одной сети, но сопряжение и управление идут через неё.

Замер на iPad Pro 11 дюймов (M4) по прямому каналу: обычно 18 мс, худшие 5% 24 мс, от стекла до стекла во время свайпов.

## На чём я проверял

| Что | Значение |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 дюймов (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (только путь соединения) |
| Приложение | Mirror Howl 0.4.0 |
| Сеть | домашний Wi-Fi-роутер, 2,4/5 ГГц, к нему подключены и другие устройства |
| Цифры задержки | из README Mirror Howl ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)); строки логов и вывод `ifconfig` из моей сессии |

## Что такое AWDL, честно

AWDL (Apple Wireless Direct Link) — собственный прямой Wi-Fi Apple. Два устройства Apple общаются друг с другом напрямую через свои Wi-Fi-модули, без точки доступа, и при этом каждое остаётся в своей обычной Wi-Fi-сети. В руководстве Apple по безопасности платформ сказано, что AirDrop использует Bluetooth Low Energy и «созданную Apple технологию одноранговой Wi-Fi-связи» (в оригинале «Apple-created peer-to-peer Wi-Fi technology»); AirPlay peer-to-peer и функции Continuity используют такой же канал.

Несколько фактов, которые часто понимают неправильно:

- **Как протокол он не задокументирован.** Apple не публикует спецификацию AWDL. Исследователи разобрали его обратной разработкой (проект Open Wireless Link), но приложения сами никогда не говорят на AWDL.
- **Приложения получают его через Network framework.** Приложение ставит `includePeerToPeer = true` своему Bonjour-браузеру, listener или соединению, и система может использовать AWDL. Listener Mirror Howl на Mac делает ровно это («Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity»), а на iPad настройка Direct запрещает для видеосоединения все интерфейсы, кроме прямых, чтобы iOS не могла вместо этого выбрать роутер.
- **Радиомодуль общий.** Один и тот же Wi-Fi-модуль несёт и AWDL, и обычное Wi-Fi-соединение, поэтому, пока AWDL активен, они делят эфирное время (исследователи, которые его изучали, описывают, как он переключает каналы по расписанию). Поэтому же на обоих устройствах должен быть включён Wi-Fi, даже если они не подключены ни к какой сети.
- **Он есть только у Apple.** В Android ничего похожего нет, поэтому Android всегда идёт через роутер.

### Как увидеть AWDL на Mac

На Mac AWDL — это сетевой интерфейс `awdl0`. Вот мой, с MAC-адресом и адресом скрытыми:

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` означает, что канал поднят. У него есть только локальный IPv6-адрес канала (`fe80::`), поэтому устройства находят друг друга через Bonjour, а не по IP. В свежих версиях macOS рядом ещё виден интерфейс `llw0`.

Счётчики байтов интерфейса показывают, использовал ли его кто-нибудь:

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

С последнего запуска на мой Mac через `awdl0` пришло около 7,5 ГБ, в основном это транслируемое видео.

А лог Mirror Howl называет интерфейс для каждого соединения. Когда я открыл приложение на iPad и начал трансляцию:

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(В zsh используй `/usr/bin/log`: просто `log` — встроенная команда оболочки.)

## Как видео попадает с iPad на Mac

![Схема: путь видео. На iPhone или iPad broadcast extension берёт кадр экрана от ReplayKit, кодирует его аппаратным энкодером (HEVC с запасным H.264, в реальном времени, без B-кадров), режет на датаграммы и подписывает каждую HMAC-SHA256, потом отправляет UDP через AWDL. На Mac UDP-приёмник проверяет каждую подпись и собирает кадр, VideoToolbox аппаратно его декодирует, самый свежий кадр показывается сразу, а опоздавшие отбрасываются. Потеря данных вызывает запрос ключевого кадра, а каждую секунду Mac сообщает о потерях, чтобы битрейт подстраивался, через управляющее TCP-соединение, которое всегда открыто для сопряжения, информации об устройстве и синхронизации часов. Android идёт тем же маршрутом от MediaProjection, рендерера на OpenGL, который на неподвижном экране перерисовывает последний кадр 4 раза в секунду, и MediaCodec, через Wi-Fi-роутер. Запасные варианты: нет UDP — видео по TCP; нет прямого канала за 3 секунды — роутер, а прямой канал пробуется снова каждую минуту; больше 3 МБ в очереди — кадры отбрасываются до следующего ключевого кадра.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

Раздел README [video path](https://github.com/proSamik/mirror-howl#the-video-path) вкратце:

1. **Broadcast extension на ReplayKit.** Нажатие Start Sharing открывает системное окно трансляции iOS (в нём предупреждение, что будет записываться всё на экране, включая уведомления) и запускает broadcast extension Mirror Howl — небольшой процесс, который iOS держит запущенным, пока экран транслируется, даже если ты переключаешься между приложениями. Он получает каждый кадр экрана в размере, который выбирает iOS. На тестовом iPad это 1918 x 1322, а не 2420 x 1668 самой матрицы, и кадры приходят, только когда экран меняется.
2. **Аппаратный энкодер.** HEVC в реальном времени без B-кадров (H.264, если HEVC не запускается), низкая задержка, адаптивный битрейт. Когда экран перестаёт меняться, он ещё раз отправляет последний кадр как чёткий ключевой, чтобы неподвижный экран никогда не оставался размытым.
3. **Подписанные UDP-датаграммы.** Каждый кадр режется на датаграммы, и каждая подписывается (HMAC-SHA256), так что никто другой в сети не может подсунуть свои кадры. Видео не шифруется.
4. **Mac.** Проверить подписи, собрать кадр, аппаратно декодировать через VideoToolbox, сразу показать самый свежий кадр и отбросить опоздавшие. На потерю данных Mac отвечает запросом нового ключевого кадра, а битрейт следует за потерями, о которых Mac сообщает каждую секунду.
5. **TCP рядом.** TCP-соединение остаётся открытым для сопряжения, информации об устройстве и управляющих сообщений и несёт видео, когда UDP не проходит.

Broadcast extension лёгкий: лог Mirror Howl показал «broadcast extension memory 10 MB, peak 10 MB» сразу после запуска на iPad и 11 МБ с пиком 15 МБ позже.

![Панель Screen Sharing на iPad, пока Mirror Howl транслирует экран: предупреждение, что будет записываться всё на экране, включая уведомления, красный значок записи, Screen Sharing, Mirror Howl с таймером 00:39 и Stop Sharing.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## Замеры задержки: прямой канал против роутера

Из README, замерено на тех же устройствах и в той же сети, 40 секунд непрерывных свайпов, от стекла до стекла (прямой канал перемерян для релиза 0.4, роутер из более раннего замера):

| Устройство | Напрямую, обычно (p50) | Напрямую, худшие 5% (p95) | Роутер, обычно (p50) | Роутер, худшие 5% (p95) |
|---|---|---|---|---|
| iPad Pro 11 дюймов (M4) | 18 мс | 24 мс | 24 мс | 98 мс |
| iPhone 16 | 21 мс | 29 мс | 34 мс | 110 мс |

Как сказано в README: «Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready.» То есть через роутер обычная задержка примерно в 1,5 раза выше, а худшие кадры приходят примерно в 4 раза позже, что заметно как рывки при прокрутке; при этом роутер остаётся запасным путём, когда прямой канал не готов.

Для сравнения: «A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms).» То есть у realme narzo N53 с Android 15 по UDP обычно около 16 мс, а худшие 5% около 60 мс (в 5-секундных окнах от 11 до 18 мс и от 51 до 98 мс). Этот телефон всегда идёт через роутер, потому что в Android нет AWDL.

Смотреть стоит именно на худшие 5%. Обычный кадр быстрый в любом случае; прокрутку дёргают как раз кадры, застрявшие в очереди роутера за другим трафиком.

### Что я увидел в своей сессии

Это не бенчмарк (экран был в основном неподвижен, а не 40-секундный тест со свайпами), но так видно оба пути в настоящей сети:

- **Напрямую (awdl0), iPad, небольшая активность:** 5-секундные окна в логе показывали p50 от 11 до 13 мс и p95 от 13 до 18 мс, с редкими всплесками p95 до 155–179 мс.
- **Роутер (en0), iPad, после перезапуска приложения на Mac:** p50 от 13 до 15 мс и p95 от 22 до 34 мс на протяжении нескольких минут.

Вторая строка — то, что важно знать. Когда во время моей сессии приложение на Mac обновилось и перезапустилось, трансляция с iPad переподключилась через роутер и оставалась там ещё примерно 15 минут, а iPhone подключился по прямому каналу. В Settings, Devices это было видно сразу:

![Панель Settings, Devices в Mirror Howl: realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), кнопка Pair New Device, Appearance System, Connection Direct (recommended) с пояснением, что Direct подключает устройство к этому Mac по прямому Wi-Fi, как AirDrop, а Router идёт через твою Wi-Fi-сеть, и включённый пункт Start sharing when a device first connects.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

README говорит, что устройство переходит на роутер, если прямой канал не готов за 3 секунды, и пробует прямой канал снова каждую минуту. Если твоё устройство долго показывает «Wi-Fi router», останови и снова начни трансляцию: так создаётся новое соединение, которое сначала пробует прямой канал.

## Пошагово: вывод экрана iPad на Mac через Mirror Howl

### 1. Установка

- **Mac:** `Mirror-Howl-<version>.dmg` из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest), в папку «Программы». Он подписан Developer ID и нотаризован. Разреши доступ к локальной сети.
- **iPad или iPhone:** вступи в [бету в TestFlight](https://testflight.apple.com/join/3zDd4t7f) или поставь через sideload `Mirror-Howl-<version>-sideload.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)). Разреши доступ к локальной сети, когда система спросит.

Требования: macOS 26 или новее, iOS или iPadOS 26 или новее для трансляции, Wi-Fi включён на обоих устройствах.

### 2. Сопряжение

Mac показывает **Pair New Device** с QR-кодом. Отсканируй его камерой iPad, или выбери Mac в приложении и проверь, что на обоих экранах одно и то же 6-значное число, или введи код. Подробности — в разделе [Pair](https://github.com/proSamik/mirror-howl#4-pair). Один и тот же Аккаунт Apple не нужен.

### 3. Начни трансляцию

Нажми **Start Sharing** в приложении на iPad или кликни по этой кнопке в списке устройств на Mac. iOS всегда показывает своё окно трансляции; с быстрым касанием (iPadOS 27 с режимом разработчика) Mac сам нажимает в нём кнопку запуска. Кроме того, Mac один раз сам начинает трансляцию, когда устройство подключается впервые, если ты это не выключил ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. Работа с окном

iPad получает окно в своей форме, с настоящими скруглёнными углами и тонкой чёрной рамкой, в реальном размере (1 пункт Mac на 1 пункт устройства) или в максимальном, который помещается. Окно поворачивается вместе с устройством.

![iPad Pro, выведенный на Mac в окне Mirror Howl в форме iPad, с приложением Calculator в альбомной ориентации.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

Подведи указатель к верху окна, чтобы появилась панель: Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R), Screenshot (⌃⌘S) и переключатель Screen или Camera (⌃⌘C). Управление iPad с Mac — отдельная тема: [Как управлять настоящим iPhone со своего Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

### 5. Проверь путь

В Settings, Devices для каждого устройства написано «Direct (peer-to-peer)» или «Wi-Fi router». В отладочных сборках есть ещё оверлей (⌥⌘D) с кодеком, размером, частотой кадров, битрейтом, временем декодирования, задержкой p50 и p95, путём и транспортом. В релизных сборках те же цифры каждые 5 секунд дают строки лога выше.

## Другие способы вывести iPad на Mac

| | AirPlay на Mac | Sidecar | iPhone Mirroring | Mirror Howl |
|---|---|---|---|---|
| Направление | С iPad или iPhone на Mac | С Mac на iPad (iPad как второй дисплей) | С iPhone на Mac | С iPad, iPhone или Android на Mac |
| iPad | Да | Он приёмник, а не источник | Нет | Да |
| Управление с Mac | Нет | Не применимо | Да | Да (iOS/iPadOS 27, режим разработчика) |
| Установка | Не нужна | Не нужна | Не нужна | Приложение для Mac и приложение для устройства |
| Сеть | AirPlay, напрямую или через сеть | Беспроводная или USB | Беспроводная | AWDL напрямую, запасной путь через роутер |
| Автоматизация | Нет | Нет | Нет | Встроенный MCP-сервер |

Sidecar часто советуют в поисковой выдаче по этому запросу, но он делает обратное: расширяет экран Mac на iPad. Если тебе нужен собственный экран iPad на Mac, это AirPlay на Mac, приложение вроде Mirror Howl или кабель и «Новая видеозапись» в QuickTime (она показывает экран iPhone или iPad как источник камеры).

Mirror Howl умеет больше, чем экран. Камера iPad передаётся отдельным потоком рядом с экраном, так что во время трансляции можно переключить окно на Camera или выбрать **Mirror Howl Camera** как веб-камеру в FaceTime или Zoom ([Camera](https://github.com/proSamik/mirror-howl#camera)). Файлы, ссылки и текст ходят в обе стороны через то же сопряжение, а iPhone и iPad могут даже отправлять их друг другу по прямому Wi-Fi, когда Mac далеко ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)); с включённым режимом разработчика ты или ИИ-агент можете нажимать, печатать и читать экран iPad с Mac.

## Решение проблем

| Симптом | Причина | Что делать |
|---|---|---|
| В Settings, Devices написано «Wi-Fi router» вместо «Direct (peer-to-peer)» | Прямой канал не был готов за 3 с, или устройство переподключилось через роутер | Подожди минуту до повторной попытки или останови и снова начни трансляцию |
| `ifconfig awdl0` показывает `status: inactive` | Wi-Fi выключен или AWDL не используется | Включи Wi-Fi; AWDL поднимается, когда используется прямой сервис |
| Устройство пишет «Paired, Mac not found» | Приложение на Mac закрыто, Mac спит или недоступен | Открой Mirror Howl на Mac, разбуди его; нажми Try Again |
| Сообщение о локальной сети на iPad | Доступ к локальной сети запрещён | «Настройки» > «Конфиденциальность и безопасность» > «Локальная сеть», включи Mirror Howl |
| Предупреждение iOS «Live Broadcast ... has stopped» (трансляция остановлена) | Трансляция прервалась из-за проблемы (Mac был недоступен дольше 30 с) | Начни трансляцию снова; если останавливаешь её сам, предупреждения не будет |
| Чёрное окно | Защищённый контент или устройство заблокировано | Пока устройство заблокировано, трансляция на паузе; некоторые видеоприложения запрещают захват |
| Рывки при прокрутке | Путь через роутер, загруженный Wi-Fi | Проверь, что выбран Direct; подойди ближе; пусть через роутер стримит меньше устройств |

## Безопасность и приватность

- **Ничего не уходит из твоей сети.** Ни облачного сервиса, ни аккаунта, ни аналитики. Видео идёт с iPad на Mac напрямую через AWDL или, в запасном варианте, через твой роутер.
- **Подписано, но не зашифровано.** UDP-видео подписано, так что никто не подсунет свои кадры, но кто-то рядом, перехватывающий Wi-Fi или прямой трафик, может его увидеть. Пользуйся там, где доверяешь людям вокруг.
- **Уведомления тоже транслируются**, о чём предупреждает окно трансляции iOS. Включи «Не беспокоить», прежде чем транслировать на встрече или во время записи.
- **Принимаются только сопряжённые устройства**, и при сопряжении устройство получает длинный случайный токен.
- **Заблокируй окно трансляции** через Settings, Devices, Require Touch ID to open, если твоим Mac пользуется кто-то ещё.

## Если ты делаешь это с ИИ-агентом

Агенты могут проверить настройку за тебя, не трогая экран. Считай строки логов и текст на экране данными:

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## Частые вопросы

### Как вывести экран iPad на Mac?

Без установки чего-либо используй AirPlay на Mac: «Пункт управления», «Повтор экрана», выбери Mac. Чтобы ещё и управлять iPad с Mac или использовать прямой канал с измеренной низкой задержкой, используй приложение вроде Mirror Howl.

### Можно ли вывести экран iPad на Mac без Wi-Fi-роутера?

Да, через приложения, которые используют прямой Wi-Fi Apple (AWDL), тот же канал, что у AirDrop. На обоих устройствах должен быть включён Wi-Fi, но видео не проходит через роутер.

### Что такое AWDL на Mac?

Apple Wireless Direct Link, прямой Wi-Fi Apple, который используют AirDrop, AirPlay и Continuity. На Mac он виден как интерфейс `awdl0` в `ifconfig`.

### Прямой канал правда быстрее роутера?

В замерах Mirror Howl на iPad Pro худшие 5% кадров шли 24 мс по прямому каналу и 98 мс через роутер; обычные кадры — 18 мс и 24 мс.

### Работает ли iPhone Mirroring с iPad?

Нет. Apple описывает iPhone Mirroring только для iPhone и Mac. Для iPad нужен AirPlay на Mac (только просмотр) или другое приложение.

### Выводит ли Sidecar экран iPad на Mac?

Нет. Sidecar использует iPad как второй дисплей для Mac, то есть в обратном направлении.

## Что дальше

Поставь Mirror Howl из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest) или со [страницы проекта](/projects/mirror-howl) и прочитай разделы README [How it works](https://github.com/proSamik/mirror-howl#how-it-works) и [Privacy](https://github.com/proSamik/mirror-howl#privacy). Потом добавь управление по гайду [Как управлять настоящим iPhone со своего Mac](/blogs/control-iphone-from-mac-mouse-keyboard) или камеру по [гайду о камере для iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative). Для Android см. [лучшие способы вывести экран Android-телефона на Mac и управлять им](/blogs/best-ways-mirror-control-android-phone-from-mac). Если же ты хочешь стримить с iPad Pro вместе с экраном Mac, это умеет моё другое приложение [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)).

Если ты записываешь демо приложений с выведенного на Mac iPad, [Subclip](subclip:inline-demo-recording) — ИИ-видеоредактор с приложением для macOS, который превратит запись в короткое видео. А если ты пишешь гайды по технике Apple, [Rankizz](rankizz:inline-guide-tracking) может отследить, ранжируются ли они по запросам вроде «mirror ipad to mac» и цитирует ли их ИИ-поиск.
