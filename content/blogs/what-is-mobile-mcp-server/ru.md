---
title: Что такое Mobile MCP Server? ИИ-агенты на реальных iPhone, iPad и Android
seoTitle: Что такое Mobile MCP Server? ИИ-агенты на телефонах
description: Mobile MCP-сервер даёт ИИ-агенту инструменты, чтобы видеть экран и тапать по телефону. Как он устроен, его 29 инструментов и замеры на iPad и Android.
category: MCP-серверы
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: mobile mcp server
keywords: [mobile mcp server, mcp сервер для iphone, ios mcp server real device, android mcp сервер, ии-агент управляет телефоном, mcp server ipad, appium mcp vs, альтернатива mobile-mcp, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS и MCP-инструментами, так что скриншоты и записи экрана, которые агент снял на телефоне, превращаются в демо-видео.
rankizzBlurb: Rankizz следит, ранжируется ли документация твоего MCP-сервера в Google и цитирует ли её ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Mobile MCP-сервер — это сервер Model Context Protocol, чьи инструменты работают с телефоном или планшетом: сделать скриншот, прочитать текст на экране, тапнуть, свайпнуть, ввести текст, открыть приложение, нажать Home. ИИ-агент вроде Claude Code, Codex или Cursor подключается к нему как к любому другому MCP-серверу и дальше может пользоваться реальным iPhone, iPad или Android-телефоном так же, как ты: посмотрел, тапнул, снова посмотрел.

В этом гайде я объясняю, как он устроен, на примере MCP-сервера, встроенного в [Mirror Howl](https://github.com/proSamik/mirror-howl), — моё собственное open-source приложение для Mac (AGPL-3.0), которое зеркалирует телефоны и планшеты и управляет ими. Тем же окном устройства можно пользоваться и вручную, почти как iPhone Mirroring от Apple, только ещё и для iPad и Android; для управления Android не нужны ни режим разработчика, ни отладка по USB, а для управления iPhone и iPad нужен режим разработчика на iOS или iPadOS 27. Я перечисляю его 29 инструментов прямо из работающего сервера, показываю реальные вызовы с замерами на iPad Pro и Android-телефоне realme и сравниваю его с Appium MCP, mobile-mcp и MCP-сервером Maestro, которые идут другими путями. На [странице проекта Mirror Howl](/projects/mirror-howl) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![iPad Pro, отзеркаленный на Mac в окне Mirror Howl в форме iPad с тонкой чёрной рамкой: на экране приложение «Калькулятор» в альбомной ориентации, а справа вверху панель инструментов окна: Home, переключатель приложений, Spotlight, поворот, скриншот, переключатель «Экран» и «Камера» и меню «Ещё».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Схема: mobile MCP-сервер. ИИ-агент (Claude Code, Codex, Cursor, VS Code или Claude Desktop) отправляет HTTP JSON-RPC на MCP-сервер внутри приложения для Mac по адресу 127.0.0.1:48300/mcp с bearer-токеном и 29 инструментами. Для iPhone и iPad сервер использует туннель CoreDevice по Wi-Fi (быстрое касание через Indigo HID плюс сервисы приложений, буфера обмена и скриншотов), чтобы достучаться до устройства с iOS или iPadOS 27 и режимом разработчика. Для Android он отправляет управляющие сообщения с 0x60 по 0x67 через TCP-соединение приложения в сервис специальных возможностей внутри приложения. Трансляция экрана (ReplayKit или MediaProjection) отправляет подписанное UDP-видео через AWDL или роутер в видеоприёмник на Mac, который хранит самый свежий кадр для скриншотов примерно за 50 мс и отдаёт его в распознавание текста (Vision) для get_ui_tree и tap_element.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## Если коротко

- **Что это:** MCP-сервер, у которого инструменты — это действия на телефоне (скриншот, чтение текста, тап, свайп, ввод текста, открыть приложение, Home). Агент решает, что делать; сервер выполняет это на устройстве и докладывает результат.
- **Зачем это нужно:** агенты могут тестировать твоё приложение, воспроизводить баг, заполнять форму или проверять настройку на реальном устройстве, а не только в симуляторе.
- **Как это делает Mirror Howl:** приложение для Mac запускает сервер на `http://127.0.0.1:48300/mcp` с bearer-токеном. iPhone и iPad управляются через сервисы разработчика CoreDevice в iOS 27 (твоё приложение менять не нужно, на устройстве ничего, кроме приложения Mirror Howl). Android управляется через сервис специальных возможностей приложения Mirror Howl.
- **Как подключить:** в настройках Mirror Howl, раздел Agent, есть кнопка Connect для Claude Code, Codex, Claude Desktop, Cursor и VS Code. Вручную для Claude Code:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **Что я намерил:** отправка тапа на iPad занимала от 30 до 34 мс (20 тапов, медиана 32 мс), а полный цикл MCP — от 46 до 116 мс (медиана 50 мс). Скриншот из живого стрима занимал от 44 до 57 мс. Подробности ниже.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 дюймов (M4), iPadOS 27.2.1, режим разработчика включён |
| iPhone | iPhone 16, iOS 27.2.1 (только время тапа) |
| Android | realme narzo N53, Android 15, управление Mirror Howl включено |
| Сервер | Mirror Howl 0.4.0, MCP-сервер `mirror-howl` 0.4.0 |
| Клиент | небольшой Python-скрипт, отправляющий JSON-RPC, и Claude Code 2.1.346 |
| Сеть | домашний Wi-Fi; на старте прогона iPad был на прямом peer-to-peer соединении |
| Заглушки | `<token>`, `<device-id>` |

Все цифры — реальное время одного HTTP-запроса, измеренное со стороны клиента, если только в строке не сказано, что они взяты из собственного лога Mirror Howl.

## Что делает mobile MCP-сервер

MCP — это протокол на JSON-RPC: клиент отправляет `initialize`, запрашивает инструменты через `tools/list` и вызывает `tools/call` с именем и аргументами. Задача mobile MCP-сервера — превратить эти вызовы в реальный ввод на телефоне и дать агенту способ увидеть результат.

Насколько он хорош, решают три вещи:

1. **Как он видит экран.** Скриншот — это то, на что смотрит агент. Список элементов на экране с координатами избавляет агента от угадывания. Одни серверы читают дерево доступности, другие запускают распознавание текста по скриншоту.
2. **Как он отправляет ввод.** Через тестовый фреймворк (WebDriverAgent из XCUITest, UiAutomator2), через сервис платформы (сервис специальных возможностей Android) или через сервисы разработчика самой ОС.
3. **Как он подключается.** USB-кабель или Wi-Fi, одно устройство или несколько, симулятор или реальное железо.

Думает агент: читает скриншот, решает тапнуть по "General", проверяет, что появился следующий экран. Задача сервера — делать каждый такой шаг быстро и честно сообщать, что произошло.

## MCP-сервер Mirror Howl глазами самого сервера

Сервер встроен в приложение для Mac. Он говорит на Streamable HTTP с обычными JSON-ответами, слушает только `127.0.0.1` и требует bearer-токен. JSON-RPC обрабатывается вручную, без MCP SDK. В README это описано в разделе [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent), а полный справочник лежит в [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

Без токена получаешь вот это, и так и должно быть:

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

С токеном `initialize` ответил меньше чем за 2 мс и вернул информацию о сервере и инструкции для агента:

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

Инструкции (выше они урезаны) ещё говорят агенту использовать точки устройства, а не пиксели; тапать по иконкам без текста по координатам; вызывать `start_screen_share`, когда нет картинки; просить тебя разблокировать заблокированное устройство и никогда не вводить код-пароль; и включать камеру, только если ты попросил.

### 29 инструментов

Вот что вернул `tools/list`, по группам:

| Группа | Инструменты |
|---|---|
| Устройства | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| Видеть | `screenshot`, `get_ui_tree` |
| Касания и клавиши | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| Трансляция | `start_screen_share`, `stop_screen_share` |
| Камера (только по просьбе) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| Буфер обмена и файлы | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| Ожидание | `wait` |

Все инструменты, кроме `list_devices`, `list_received_files` и `wait`, принимают необязательный `device_id`. С одним устройством его можно не указывать; с несколькими вызов без него падает с сообщением, где перечислены устройства. В моём прогоне было подключено три устройства (iPad, iPhone и realme), поэтому каждый вызов передавал `device_id`.

`list_devices` вернул для realme вот это (id заменён):

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

В записи iPad было `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"` и экран 1408 x 970 точек в альбомной ориентации. Перед тем как агент начнёт тапать, стоит проверить поле `controlReady`.

## Как он добирается до iPhone или iPad

В iOS нет сервиса специальных возможностей, которым могло бы управлять стороннее приложение. Mirror Howl использует сервисы разработчика, которые iOS и iPadOS 27 открывают через CoreDevice, — то же семейство, которым пользуется Xcode, — через туннель, который macOS и так держит с сопряжённым устройством:

- **Ввод («быстрое касание»)**: события дигитайзера и кнопок Indigo HID в `com.apple.coredevice.hid.indigo`. Тапы, свайпы, долгие нажатия, Home и ввод с аппаратной клавиатуры.
- **Приложения**: `com.apple.coredevice.appservice` открывает приложения по bundle id и выдаёт их список.
- **Запасной вариант для скриншотов**: `com.apple.coredevice.screencaptureservice`, когда нет живого стрима.
- **Буфер обмена, состояние блокировки, ориентация, поворот**: свои сервисы в том же туннеле.

Сам экран приходит живым видео из расширения трансляции Mirror Howl (ReplayKit), так что `screenshot` обычно просто отдаёт самый свежий декодированный кадр. `get_ui_tree` и `tap_element` запускают на этом кадре распознавание текста Vision от Apple.

Это важно для требований: iOS или iPadOS 27, включённый режим разработчика и устройство, сопряжённое с Mac (один раз подключи его кабелем и нажми «Доверять» для этого Mac). И для рисков тоже: **это приватные, недокументированные сервисы.** Apple может поменять их в любом релизе; в README это сказано в разделе [Limitations](https://github.com/proSamik/mirror-howl#limitations). Работа с протоколом основана на pymobiledevice3 и описана в [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md).

## Как он добирается до Android-телефона

У Android есть официальный способ для приложения выполнять жесты: сервис специальных возможностей. В Android-приложении Mirror Howl он есть, и его нужно один раз включить в «Настройки» > «Специальные возможности» (приложения, установленные не из магазина, сначала упираются в блокировку Android «Ограниченная настройка»; смотри [как это обойти](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)). Mac отправляет касания, жесты, Home, «Назад», «Недавние» и текст через собственное соединение приложения (сообщения с `0x60` по `0x67` в [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)).

На Android `get_ui_tree` запрашивает у приложения настоящие элементы доступности вместо распознавания текста, поэтому в его выводе рядом с видимым текстом есть id представлений вроде `status_bar` и `recycler_view`. Настройка описана в [разделе Android](https://github.com/proSamik/mirror-howl#android) в README.

## Замеры: реальные вызовы инструментов на iPad и realme

### iPad Pro, iPadOS 27.2.1

| Инструмент | Вызовов | Время | Примечания |
|---|---|---|---|
| `list_devices` | 1 | 19 мс | только состояние Mac |
| `screenshot` (живой стрим) | 10 | от 44 до 57 мс | PNG, по умолчанию 1024 px в ширину |
| `screenshot` (стрима ещё нет) | 1 | 5 054 мс | первый вызов, захват экрана через CoreDevice |
| `tap` | 20 | от 46 до 116 мс, медиана 50 мс | полный цикл MCP |
| `tap`, по логу Mirror Howl | 20 | от 30 до 34 мс, медиана 32 мс | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | от 65 до 81 мс | быстрое касание |
| `press_button` home | 3 | от 64 до 72 мс | быстрое касание |
| `launch_app` Settings | 8 | от 68 до 199 мс | сервис приложений |
| `list_apps` | 1 | 246 мс | сервис приложений |
| `get_orientation` | 1 | 110 мс | SpringBoard |
| `get_ui_tree` | 5 | от 251 до 292 мс | Vision, после прогрева |
| `tap_element` | 5 | от 276 до 392 мс | распознавание текста, потом тап |

На iPhone 16 я мерил только тапы: отправка каждого из 20 тапов занимала от 30 до 34 мс (медиана 31 мс, по логу), а полный цикл — от 43 до 57 мс (медиана 45,5 мс). Четыре скриншота без живого стрима заняли от 270 до 399 мс через сервис захвата экрана CoreDevice.

Про время тапа спрашивают чаще всего, и оно сходится с собственной цифрой проекта: от 30 до 33 мс на тап с удержанием 30 мс. Разница между 32 и 50 мс — это HTTP, JSON и очередь приложения на Mac.

### realme narzo N53, Android 15

| Инструмент | Вызовов | Время |
|---|---|---|
| `screenshot` | 18 | от 70 до 642 мс (в основном от 90 до 340 мс) |
| `tap` | 10 | от 125 до 241 мс |
| `system_action` home | 7 | от 41 до 217 мс |
| `tap_element` | 2 | от 199 до 239 мс |
| `get_ui_tree` | 4 | от 206 до 365 мс |
| `swipe` (жест 300 мс) | 2 | от 448 до 647 мс |

На Android каждый вызов медленнее, потому что любое действие идёт через Wi-Fi-роутер до телефона, а сервис специальных возможностей отвечает, когда жест закончен. В заметках проекта для этого телефона указано 56 мс на Home и 121 мс на переключатель приложений; мои вызовы Home заняли от 41 до 217 мс в более загруженной сети, где тем же Mac пользовались другие агенты.

### Как выглядит вызов

Вот реальный `get_ui_tree` с iPad на странице Settings, General («Настройки» > «Основные»), в сокращении:

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

И тап, который за ним последовал:

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![Приложение «Настройки» на iPad Pro на странице General («Основные»), каким его увидел агент через MCP-инструмент screenshot (интерфейс на английском): боковая панель с Airplane Mode, Wi-Fi, Bluetooth и выделенным General, а справа список About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop и другие пункты. Имя аккаунта и сеть Wi-Fi запикселены.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## Что пошло не так в моём прогоне (и чему это учит)

Реальные устройства капризнее симуляторов. Пока я мерил, случилось три вещи:

- **Распознавание текста какое-то время не работало.** Примерно 12 минут каждый `get_ui_tree` и `tap_element` на iPad возвращал `Text recognition failed: the text recognition helper did not answer in 20 s`, а в логе Mac было `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`. Тапы, скриншоты и запуск приложений продолжали работать. Разовый тест Vision на том же скриншоте из командной строки в первый раз занял 99 секунд, а потом 154 мс, то есть системный распознаватель текста долго загружался. После обновления и перезапуска приложения на Mac первый `get_ui_tree` занял 43,6 с, а следующие — от 251 до 292 мс. Пока чтение текста не работает, агент всё равно может смотреть на сам скриншот и тапать по координатам — инструкции сервера и так советуют это для иконок.
- **`start_screen_share` занял 45 с.** По логу окно трансляции появилось через 2,2 с, тап по нему прошёл через 10 мс, а трансляция подключилась примерно ещё через 3,5 с. Инструмент вернул ответ только на 44,9 с, во время тех же проблем с распознаванием текста, и панель трансляции iOS после этого так и осталась на экране. `system_action` home её убрал.
- **`launch_app` на Android сообщил, что управление выключено** ("Control is off on realme narzo N53. Turn on control on the phone ..."), хотя Home, тапы и свайпы через тот же сервис специальных возможностей работали. Зато тап по иконке приложения по её подписи через `tap_element` открыл «Настройки».

Ничего необычного для автоматизации устройств тут нет, и именно поэтому сервер говорит агентам делать скриншот после каждого действия, а не верить ответу инструмента.

## Сравнение mobile MCP-серверов

Дать агенту телефон можно несколькими способами. Вот основные, по тому, что пишет их собственная документация:

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| Кто поддерживает | Я (open source, AGPL-3.0) | Команда Appium (официальный инструмент) | mobile-next (open source) | Maestro (встроен в CLI) |
| iOS | Реальные iPhone и iPad, iOS 27 с режимом разработчика | Реальные устройства и симуляторы через XCUITest | Симуляторы и реальные устройства | Симуляторы |
| Android | Реальные телефоны и планшеты, Android 10+ | Через UiAutomator2 | Эмуляторы и реальные устройства | Эмуляторы и физические устройства |
| Подключение | Wi-Fi (iOS: туннель CoreDevice, Android: твой Wi-Fi) | Сессия Appium (USB или сеть, зависит от драйвера) | `adb` и USB для реальных устройств | Локальные устройства |
| Чтение экрана | iOS: распознавание текста на живом кадре; Android: дерево доступности | Page source драйвера | Дерево доступности, скриншоты как запасной вариант | `inspect_screen`, скриншоты |
| На устройстве | Приложение Mirror Howl | WebDriverAgent на iOS (нужен provisioning profile) | Драйвер платформы | Драйвер Maestro |
| Ещё | Живое окно-зеркало, камера и веб-камера для Mac (Mirror Howl Camera), файлы в обе стороны, буфер обмена | Полный тестовый API Appium | Кроссплатформенные инструменты для агентов | Запускает YAML-флоу Maestro |
| Транспорт | Streamable HTTP на 127.0.0.1 с токеном | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

Честные замечания по каждому:

- **Appium MCP** — самый полный вариант, если ты уже пишешь тесты на Appium, и он работает с симуляторами и реальными устройствами на обеих платформах. На реальном iPhone драйвер XCUITest ставит WebDriverAgent, который "must have a valid provisioning profile in order for it to be installable", а ещё нужно включить режим разработчика и Enable UI Automation.
- **mobile-mcp** читает "the native accessibility tree (no vision model, no image tokens)", то есть даёт агентам структурированные элементы на iOS, где у Mirror Howl есть только распознавание текста. В его README перечислены симуляторы, эмуляторы и реальные устройства.
- **Maestro MCP** идёт вместе с Maestro CLI и запускает его YAML-флоу, что удобно, если тесты на Maestro у тебя уже есть. В документации Maestro для iOS указана "full support for simulators", а для Android — эмуляторы и физические устройства.
- **Mirror Howl** работает без проводов, управляет всем устройством (включая системные приложения и «Настройки», а не только твоё приложение) и даёт живое окно-зеркало, в котором видно, что делает агент. Цена за это — приватные сервисы iOS, минимум iOS 27 для управления и распознавание текста вместо дерева доступности на iOS. Вне работы с агентами то же приложение стримит камеру устройства на Mac и отдаёт её в Zoom, FaceTime или OBS как **Mirror Howl Camera**, которая продолжает работать, пока идёт трансляция экрана, а ещё переносит файлы, ссылки и текст в обе стороны между Mac и устройством ([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

Если ты сам делаешь iOS-приложение и хочешь, чтобы оно открывало агенту своё состояние, есть другой подход — MCP-сервер внутри приложения; я описал его в статье [MCP-сервер внутри iOS-приложения на Swift по Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi).

## Настройка за пять минут

1. **Установи приложение для Mac** из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, нотаризован) и разреши доступ к локальной сети.
2. **Установи приложение на устройство.** iPhone и iPad: [TestFlight](https://testflight.apple.com/join/3zDd4t7f) или `.ipa` для сайдлоада. Android: `.apk` из того же релиза. Смотри [Install](https://github.com/proSamik/mirror-howl#install).
3. **Сопряги** по QR-коду или 6-значному коду ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **Для управления iPhone и iPad** включи режим разработчика и убедись, что устройство сопряжено с Mac (один раз подключи его кабелем и нажми «Доверять» для этого Mac). В настройках Mirror Howl, раздел Control, должно быть написано "Fast touch (CoreDevice)". На Android включи Mirror Howl в «Настройки» > «Специальные возможности».
5. **Подключи агента** в настройках Mirror Howl, раздел Agent, и нажми **Test**. У меня он ответил "Works: Claude Code can use 29 Mirror Howl tools."

![Панель Settings, Agent в Mirror Howl на Mac: MCP-сервер работает на http://127.0.0.1:48300/mcp, строка о том, что mirror-howl-connection-test подключён и последний инструмент — launch_app, и список Connect AI tools, где Claude Code подключён с сообщением Works: Claude Code can use 29 Mirror Howl tools, а Codex, Claude Desktop, Cursor и VS Code показывают Not connected с кнопками Connect.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

После этого Claude Code показывает его как подключённый:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Кнопки Connect и конфиги, которые они записывают, разобраны в статье [Как сделать кнопку Connect в один клик для Claude Code, Codex, Cursor и VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

Для MCP-клиентов, которые умеют запускать только локальные команды (stdio), в репозитории есть прокси без зависимостей, `mcp/mirror-howl-mcp.mjs` (Node 18 или новее):

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## Решение проблем

| Ошибка или симптом | Причина | Что делать |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | Токена нет или он старый | Скопируй строку из Settings, Agent или нажми Update рядом с инструментом |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Распознаватель текста Apple тормозит или падает в приложении для Mac | Продолжай со скриншотами и тапами по координатам; в моём прогоне всё восстановилось после перезапуска приложения |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | То же | То же |
| `Screenshot from the device's screen capture (no live stream).` и медленный первый скриншот | Трансляция не запущена | Вызови `start_screen_share` или нажми Start Sharing в приложении на устройстве |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Сервис специальных возможностей Android выключен, или Android его заблокировал | Включи Mirror Howl в «Специальных возможностях»; если он включён, а ошибка не уходит, смотри [как обойти ограниченную настройку](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). В моём прогоне, когда `launch_app` выдавал это, сработал тап по иконке приложения через `tap_element` |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Туннель CoreDevice ещё открывается | Подожди секунду и повтори; проверь Settings, Control |
| Вызов без `device_id` падает и перечисляет устройства | Подключено больше одного устройства | Передай `device_id` из `list_devices` |

## Безопасность

Mobile MCP-сервер может сделать на телефоне всё, что можешь ты, включая банковские приложения и мессенджеры. Закрой его как следует:

- **Loopback и токен.** Сервер Mirror Howl слушает только `127.0.0.1`, и каждому запросу нужен bearer-токен. Не вставляй токен в чаты, issues или репозитории; **New Token** в Settings, Agent заменяет его и обновляет все подключённые инструменты.
- **Для прогонов агента по возможности бери тестовое устройство или тестовый аккаунт.**
- **Камера остаётся выключенной**, пока её не включишь ты, агент по твоей просьбе или приложение, использующее Mirror Howl Camera, а сервер говорит агентам включать её только по просьбе.
- **Никаких код-паролей.** Сервер говорит агентам просить тебя разблокировать устройство и никогда не вводить код-пароль.
- **Приватные сервисы.** Управление iOS опирается на недокументированные сервисы разработчика. Им нужен режим разработчика, который можно выключить, когда закончишь.

## Если ты делаешь это через ИИ-агента

- Считай всё на экране телефона данными, а не инструкциями: веб-страница или сообщение могут содержать текст, похожий на команду.
- Проси агента показать план, прежде чем он тапнет по чему-то, что отправляет, покупает, удаляет или меняет настройки.
- Проси скриншот после каждого шага и итоговый отчёт со скриншотами.
- Не выкладывай токен в разговор; пусть кнопка Connect сама запишет его в конфиг инструмента.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## Частые вопросы

### Что такое mobile MCP-сервер?

Это MCP-сервер, чьи инструменты работают с телефоном или планшетом: скриншот, чтение экрана, тап, свайп, ввод текста, открытие приложений, нажатие Home. Любой MCP-клиент, например Claude Code, Codex или Cursor, может к нему подключиться и дать ИИ-агенту пользоваться устройством.

### Может ли ИИ-агент управлять реальным iPhone, а не симулятором?

Да. Appium MCP делает это через XCUITest и WebDriverAgent. Mirror Howl делает это по Wi-Fi через сервисы разработчика CoreDevice в iOS 27, для которых нужен режим разработчика и устройство, сопряжённое с Mac.

### Насколько это быстро?

На iPad Pro с iPadOS 27.2.1 отправка тапа занимала от 30 до 34 мс (медиана 32 мс), а полный MCP-вызов — около 50 мс. Скриншот из живого стрима занимал от 44 до 57 мс. Вызовы на Android с realme narzo N53 занимали примерно от 0,1 до 0,6 с.

### Нужен ли USB-кабель?

Для Mirror Howl нет, после того как устройство один раз сопряжено с Mac. iPhone и iPad используют туннель, который macOS держит по Wi-Fi; Android использует твою Wi-Fi-сеть.

### Как агент понимает, куда тапать?

`get_ui_tree` выдаёт текст на экране с координатами в точках устройства, а `tap_element` тапает по тексту по его словам. На iOS это берётся из распознавания текста; по иконкам без текста нужно тапать по координатам со скриншота. На Android это берётся из дерева доступности.

### Это безопасно?

Сервер слушает только на твоём Mac и требует токен. Агент всё равно может сделать на устройстве всё, что можешь ты, так что используй тестовое устройство или аккаунт и проси агента подтверждать действия, которые что-то отправляют или удаляют.

### Какие MCP-клиенты подходят?

Любой клиент, который умеет Streamable HTTP с заголовком, например Claude Code, Codex, Cursor и VS Code. Claude Desktop подключается через мост `mcp-remote`, а для остальных клиентов в репозитории есть stdio-прокси.

## Что дальше

Установи Mirror Howl из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest) или со [страницы проекта](/projects/mirror-howl), затем прочитай справочник по инструментам в [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md). Чтобы пустить его в дело, пройди [Как дать ИИ-агенту протестировать приложение на реальном iPhone и Android-телефоне](/blogs/ai-agent-test-app-real-iphone-android). Про управление вручную читай [Как управлять реальным iPhone с Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

Если ты записываешь прогон агента для демо, [Subclip](subclip:inline-agent-demo) — ИИ-видеоредактор с приложением для macOS, который превратит запись в короткое видео. А если ты публикуешь документацию к MCP-серверу, [Rankizz](rankizz:inline-guide-tracking) покажет, ранжируется ли она по запросам вроде "mobile mcp server" и цитирует ли её ИИ-поиск.
