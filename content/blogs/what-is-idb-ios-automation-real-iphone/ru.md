---
title: Что такое idb? Инструмент Meta для автоматизации iOS на реальном iPhone
seoTitle: Что такое idb? Автоматизация iOS от Facebook в тесте
description: idb (iOS Development Bridge) — open-source CLI от Meta для автоматизации симуляторов и устройств iOS. Что он умеет и что вышло на реальном iPhone и iPad.
category: Инструменты разработчика
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb на реальном устройстве, idb ui tap, idb vs devicectl, idb vs appium, idb по wi-fi iphone, установка idb homebrew, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, так что mp4, записанный через idb video или зеркало устройства, можно смонтировать в короткий отчёт о тесте или демо.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по iOS-инструментам в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

idb, сокращение от iOS Development Bridge, — это open-source инструмент командной строки от Meta (Facebook) для автоматизации симуляторов и устройств iOS с Mac. Он состоит из двух частей: `idb_companion`, gRPC-сервер на Swift, который работает на Mac и общается с приватными фреймворками Apple, и `idb`, клиент на Python (`pip install fb-idb`), который можно запускать на том же Mac или на другой машине. С его помощью можно устанавливать и запускать приложения, делать скриншоты, записывать видео, стримить логи, копировать файлы туда и обратно, читать дерево доступности и отправлять тапы, свайпы и текст, причём в основном одним и тем же набором команд.

Я поставил его на Mac с Xcode 27.2 и направил на реальный iPhone 16 и iPad Pro с iOS и iPadOS 27.2.1, оба сопряжены и в режиме разработчика. Если коротко: idb вполне живой (релиз две недели назад, коммиты вчера), и на симуляторе iOS 27.2 работало всё, что я пробовал. Мои реальные устройства были подключены к Mac только по Wi-Fi, и idb их вообще не увидел: `idb list-targets` выдал `No available targets`. Ниже полный лог, причина и сравнение idb с `devicectl` от Apple, XCUITest и Appium, а также с [Mirror Howl](https://github.com/proSamik/mirror-howl) ([страница проекта](/projects/mirror-howl)) — моим собственным open-source приложением для Mac (AGPL-3.0), которое управляет реальными iPhone, iPad и Android-телефонами по Wi-Fi. Я честно скажу, где какой инструмент лучше, включая случаи, где idb обходит моё приложение.

```app-card
mirror-howl
```

![iPad Pro, отзеркаленный на Mac в окне Mirror Howl в форме iPad с тонкой чёрной рамкой: на экране приложение «Калькулятор» в альбомной ориентации, а справа вверху панель инструментов окна: Home, переключатель приложений, Spotlight, поворот, скриншот, переключатель «Экран» и «Камера» и меню «Ещё».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## Если коротко

- **Что это:** CLI и Python-клиент (`fb-idb`) плюс сервер на стороне Mac (`idb_companion`) для автоматизации симуляторов и устройств iOS. Лицензия MIT, сделан в Facebook, сейчас живёт в организации `meta` на GitHub.
- **Установка:** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` (текущая инструкция из README) или `idb-companion` из Homebrew плюс `pip install fb-idb`.
- **Симуляторы:** его сильная сторона. Скриншоты, видео, логи, дерево доступности, тапы по подписи, тапы по координатам и ввод текста работали на симуляторе iOS 27.2, примерно 0,25–0,4 с на команду.
- **Реальные устройства:** поддерживаются устройства, которые Mac видит через MobileDevice (usbmux), а в новейшем релизе появилось касание через CoreDevice. Чтение дерева доступности, по документации самого idb, работает только на симуляторах. Мои iPhone и iPad, подключённые только по Wi-Fi, вообще не появились.
- **Поддерживается?** Да. v1.8.0 вышел 30 ноября 2026 года, а коммиты в репозитории были 11 декабря 2026 года.
- **Бери его, когда** гоняешь тесты на симуляторах в больших масштабах, нужен скриптуемый gRPC API или нужны логи, файлы и видео в одном инструменте. Для телефона по Wi-Fi без кабеля мои устройства увидели devicectl и Mirror Howl, а idb — нет.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, режим разработчика включён, сопряжён, подключён только по Wi-Fi |
| iPad | iPad Pro 11 дюймов (M4), iPadOS 27.2.1, режим разработчика включён, сопряжён, подключён только по Wi-Fi |
| Симулятор | Новый симулятор iPhone 17 на iOS 27.2, создан для теста и удалён после |
| idb (Homebrew) | `idb-companion` 1.7.8 из tap `facebook/fb`, клиент `fb-idb` 1.7.7 из PyPI в venv |
| idb (последний) | `idb_companion` и `fb-idb` 1.8.0 из релиза на GitHub, запускались из временной папки |
| Заглушки | `<udid>` для id устройств и симуляторов |

Две оговорки про цифры. Каждое время ниже — это одна команда `idb` от начала до конца, то есть сюда входит запуск Python, а это фиксированные несколько сотен миллисекунд на вызов; долгоживущий Python-скрипт с клиентской библиотекой работал бы быстрее. И в первые минуты теста на симуляторе Mac был сильно занят другими задачами (load average выше 500), этим объясняются несколько долгих первых вызовов и два таймаута. Я их отметил.

## Как работает idb

idb делит работу на две части, и в этом разделении весь смысл его устройства.

![Схема: как работает idb и до чего он дотянулся в моём тесте с idb 1.7.8 и 1.8.0 на Xcode 27.2. CLI idb, написанный на Python и устанавливаемый через pip install fb-idb, работает на macOS, Linux или где угодно и общается по gRPC через TCP или Unix-сокет с idb_companion — gRPC-сервером на Swift на Mac, по одному companion на цель, который ставится из Homebrew tap meta/fb или facebook/fb. Companion управляет iOS Simulator через CoreSimulator, и там в моём тесте работали list-apps, launch, screenshot, дерево доступности, тап по подписи, ввод текста, video и log. До реальных iPhone и iPad он добирается через MobileDevice и usbmux, слушая там появление устройств; с моими устройствами, подключёнными только по Wi-Fi, usbmuxd показал 0 устройств, а idb list-targets выдал No available targets. Отдельно от этого devicectl от Apple и Mirror Howl добираются до тех же устройств через туннель CoreDevice по Wi-Fi, где мои iPhone 16 и iPad Pro были подключены с включённым режимом разработчика. idb 1.8.0 добавляет тапы на устройстве через CoreDevice HID, но только для устройства, которое видно в его списке устройств. Чтение дерева доступности, по документации idb, работает только на симуляторах, а на устройствах работает часть HID-ввода.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

Исходник схемы — настоящий файл Excalidraw: [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). Открой его на excalidraw.com, чтобы отредактировать.

### Companion: gRPC-сервер на Swift на Mac

`idb_companion` работает на macOS рядом с симуляторами и устройствами. В документации idb по архитектуре он описан как gRPC-сервер на Swift (на grpc-swift и SwiftNIO), который обслуживает *одну* цель на процесс. Он подключает два фреймворка из того же репозитория, `FBSimulatorControl` и `FBDeviceControl`, которые оборачивают приватные фреймворки Apple: CoreSimulator для симуляторов и MobileDevice для устройств. Так idb открывает то, что Xcode умеет, но не даёт в командной строке, — в README это называется "exposing missing functionality".

Разрушительные операции (создать, стереть, удалить симулятор, режим восстановления для устройства) — это флаги самого companion, и в gRPC API их сознательно нет, чтобы удалённый клиент не мог снести твои симуляторы.

### Клиент: Python где угодно

CLI `idb` — тонкая Python-обёртка над gRPC-клиентом. На Mac он сам запускает и останавливает companion. На Linux или другой ОС ты указываешь ему companion через `idb connect <host> <port>` или `IDB_COMPANION=host:port`. Это та самая идея «лаборатории устройств» из README: один Mac держит симуляторы и устройства, а тест-раннеры откуда угодно ими управляют. Клиентскую библиотеку можно и импортировать в свой Python-код.

### Симуляторы и устройства — разные миры

Документация idb говорит об этом прямо. Симулятор — это набор процессов macOS, поэтому idb может многое делать напрямую: читать дерево доступности изнутри симулятора, вбрасывать HID-события, записывать экран. Реальное устройство позволяет только то, что разрешают собственные сервисы Apple для связи хоста с устройством, доступные через `lockdown`. Поэтому одна и та же команда в зависимости от цели может быть реализована совсем по-разному или не реализована вовсе. В документации так и написано: "Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices."

### Что нового в конце 2026 года

Когда я читал репозиторий, бросились в глаза три изменения:

- **Теперь почти всё на Swift.** На странице архитектуры сказано, что companion и фреймворки перевели с Objective-C++ на Swift, а на Objective-C осталась только маленькая библиотека для перехвата исключений из приватных API Apple.
- **Касания на реальных устройствах через CoreDevice.** Новая библиотека `FBDeviceHID` (первый коммит 18 ноября 2026 года, вошла в релиз v1.8.0) отправляет тапы, свайпы, щипки, кнопки Home и громкости и клавиши USB-клавиатуры на физическое устройство через CoreDevice — то же семейство сервисов для разработчиков, которым пользуются Xcode и `devicectl`. В её README перечислены жёсткие ограничения: сценарий максимум из 256 событий, удержание меньше пяти секунд, по умолчанию американская раскладка для текста и никаких кнопок блокировки, Siri и Action.
- **Гайд для ИИ-агентов.** `idb help agent` выводит инструкции для кодинг-агентов: предпочитать `idb ui describe-all --json` скриншотам, тапать по accessibility id или подписи, а не по координатам, записывать намерение через `--reason` и представляться через переменную окружения `AI_AGENT`. MCP-сервера у idb нет, но его явно затачивают под агентов, которые запускают shell-команды.

## idb ещё поддерживается?

Да, и активно. Вот что показывал GitHub 12 декабря 2026 года:

| Проверка | Результат |
|---|---|
| Репозиторий | `github.com/meta/idb` (старые URL `facebook/idb` редиректят), лицензия MIT, около 5 450 звёзд, не в архиве |
| Последний релиз | v1.8.0 от 30 ноября 2026 года; версии с v1.7.2 по v1.7.8 вышли между 14 октября и 1 ноября 2026 года |
| Последние коммиты | 11 декабря 2026 года (раскладки клавиатуры на устройстве и касания в любой ориентации) |
| Homebrew tap | На момент установки ещё 1.7.8; формула требует macOS 15 (Sequoia) и Xcode 26.0 или новее |
| PyPI `fb-idb` | Новейшей версией на PyPI была 1.7.7; wheel 1.8.0 приложен к релизу на GitHub |

Так что версии немного отстают друг от друга: в Homebrew была 1.7.8, на PyPI 1.7.7, а на GitHub 1.8.0. Я тестировал и связку из Homebrew, и релиз 1.8.0.

Про установку: современный Homebrew отказывается ставить формулы из tap, которому ты не доверяешь. Первый `brew install idb-companion` остановился с ошибкой:

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

Хватило доверить одну формулу, и установка заняла 14 секунд:

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

Текущий вариант из README — `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`, он ставит companion и клиент вместе.

## Реальный тест 1: iPhone и iPad (только Wi-Fi)

Сначала — что видела сама macOS. `devicectl` показал оба устройства как подключённые, сопряжённые, с включённым режимом разработчика и с транспортом `localNetwork`: без кабеля.

Потом idb, с companion из Homebrew и клиентом из PyPI:

```bash
idb list-targets
```

```text
No available targets
```

Это заняло 6,8 с. Собственный список companion объясняет и ожидание, и результат (1.7.8 и 1.8.0 вывели одно и то же):

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

Запрашиваю iPhone напрямую через companion 1.8.0:

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

И клиент 1.8.0:

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### Почему idb ничего не увидел

idb находит устройства, подписываясь на уведомления об устройствах в MobileDevice (`AMDeviceNotificationSubscribe` в `AMDeviceManager` из `FBDeviceControl`), а их поставляет `usbmuxd` — демон, который обслуживает USB- и сетевые подключения синхронизации к iOS-устройствам. Я запросил у `usbmuxd` список устройств коротким скриптом: **0 устройств**. Мои iPhone и iPad были доступны только через туннель CoreDevice по локальной сети, которым пользуются `devicectl` и Xcode, а этот путь в usbmux не появляется.

Так что в этой конфигурации каждая команда idb для устройства останавливается, не начавшись: ни `connect`, ни `describe`, ни `list-apps`, ни `screenshot`, ни `launch`, ни `ui tap`, ни `ui text`, ни `log`, ни `video` на устройстве, ни в одной из версий. Новая поддержка касаний через CoreDevice в 1.8.0 тут тоже не помогает, потому что companion сначала должен увидеть устройство в своём наборе устройств.

Что я не смог проверить: те же устройства по USB-кабелю. Во время этого прогона у меня не было физического доступа, чтобы их подключить, поэтому по своему тесту я не скажу, какие команды для устройства работают по USB на iOS 27.2.1. В документации idb устройства описаны как "attached", а его код для устройств идёт через usbmux, так что пробовать стоит с кабелем; считай, что здесь это не проверено.

Я не менял никаких настроек на устройствах, и никакого запроса «Доверять» или разрешения не появилось, потому что idb так и не добрался до устройств.

## Реальный тест 2: симулятор iOS 27.2

Чтобы посмотреть, что idb делает, когда до цели всё-таки дотягивается, я создал симулятор iPhone 17 на iOS 27.2, загрузил его без интерфейса через `simctl` и управлял им через idb 1.8.0. Companion 1.7.8 из Homebrew и клиент 1.7.7 тоже без проблем показали этот симулятор в списке и сняли с него скриншот.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` вернул экран 1206 x 2622 пикселей, 402 x 874 точки при плотности 3.0, и перечислил, что поддерживает companion, включая `hid_text=True`.

### Лог команд

| Команда | Результат | Время |
|---|---|---|
| `idb list-targets` (первый вызов) | 1 симулятор | 12,0 с (запуск companion, занятый Mac) |
| `idb describe --udid <udid>` (первый вызов) | описание цели | 7,7 с |
| `idb list-apps --udid <udid>` | системные приложения, среди них `com.apple.Preferences` | от 0,52 до 0,70 с (3 прогона) |
| `idb launch --udid <udid> com.apple.Preferences` (первый) | `{"pid": ...}` | 41,9 с (первый запуск, нагрузка выше 500) |
| `idb launch -f --udid <udid> com.apple.Preferences` | вывел «Настройки» на передний план | 0,34 с |
| `idb screenshot --udid <udid> out.png` | PNG 1206 x 2622 | от 252 до 363 мс, медиана 258 мс (10 прогонов) |
| `idb ui describe-all --udid <udid> --json` | полное дерево доступности | от 228 до 335 мс, медиана 246 мс (5 прогонов) |
| `idb ui describe --udid <udid> General --json` | подпись, frame, id `com.apple.settings.general` | 238 мс |
| `idb ui tap --udid <udid> About` | открыл General, About (нажатие через accessibility) | 310 мс |
| `idb ui tap --udid <udid> 37 83` | кнопка «Назад» (HID-касание) | 284 мс |
| `idb ui tap --udid <udid> 200 250` | тап по координатам | от 315 до 488 мс, медиана 386 мс (10 прогонов) |
| `idb ui text --udid <udid> "keyboard"` | напечатал в поле поиска «Настроек» | 562 мс |
| `idb ui button --udid <udid> HOME` | экран «Домой» | 279 мс |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, файл на 10,0 с | работал до Ctrl-C |
| `idb log --udid <udid>` | 4 864 строки лога за 6 с | стримит до Ctrl-C |

![Приложение «Настройки» iOS 27.2 на симуляторе iPhone 17 (интерфейс на английском), снятое через idb screenshot: крупный заголовок Settings, карточка входа в Apple Account, Optimizing Search and Siri, затем General, Accessibility, Action Button, Appearance, Camera, Home Screen and App Library, Search and Siri и строка поиска внизу.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

Дерево доступности — лучшая часть. После фильтра по интерактивным элементам `describe-all` вернул чистые подписи вроде `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps` и `Search Engine`, у каждой есть frame в точках. Агент или тест может тапать по имени, а не угадывать координаты, — именно это и советует гайд `idb help agent`.

Ввод текста работал через HID: я тапнул по строке поиска по её координатам, запустил `idb ui text "keyboard"`, и в поле появилось слово.

![Поиск в «Настройках» iOS 27.2 на симуляторе iPhone 17 после того, как idb ui text напечатал слово keyboard: в поле поиска внизу стоит keyboard с курсором после него, в области результатов написано No Results for keyboard, а на панели экранной клавиатуры подсказка про то, что можно вести пальцем по буквам.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### Что пошло не так на симуляторе

Часть проблем — из-за занятого Mac, а одна — урок про поиск по подписи:

- **`idb ui tap General` один раз отвалился по таймауту** через 18,4 с с ошибкой `The application with pid <pid> did not respond to an accessibility request before it timed out` — в момент самой высокой нагрузки.
- **Два тапа по координатам не прошли**, каждый примерно через 39 с, с ошибкой `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`. Через минуту, когда нагрузка спала, те же тапы сработали примерно за 0,3 с. Мне нравится, что idb проверяет HID-демон и прямо об этом говорит, а не рапортует о тапе, который ушёл в никуда.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** Список «Настроек» ещё двигался. Для этого в документации описан `--wait-for-settle`, но CLI 1.8.0 ответил `idb: error: unrecognized arguments: --wait-for-settle`. Документация на GitHub опережает релиз.
- **Подпись совпала не с тем элементом.** `idb ui tap Search` открыл в «Настройках» страницу *Search* вместо того, чтобы поставить фокус в поле поиска: маркеры ищутся как подстрока с учётом регистра, и побеждает первое совпадение. Если у элемента есть id, используй `--match-key AXUniqueId`, или сначала проверь через `idb ui describe`.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** `launch` не выводит уже запущенное приложение на передний план, если не передать `-f`.

## Что работает на симуляторах, а что на реальных устройствах

Эта таблица объединяет то, что я запускал, с тем, что написано в документации idb. «Не дошло» значит, что устройство так и не появилось в моей конфигурации только с Wi-Fi, поэтому команда не могла выполниться.

| Функция | Симулятор iOS 27.2 (мой тест) | Реальный iPhone/iPad только по Wi-Fi (мой тест) | Реальное устройство по документации idb |
|---|---|---|---|
| Список целей | Работает | `No available targets` | Показывается, когда его видит MobileDevice |
| Describe, список приложений | Работает | Не дошло | Поддерживается |
| Запуск приложения | Работает (`-f`, чтобы вывести на передний план) | Не дошло | Поддерживается |
| Скриншот | Работает, около 0,26 с | Не дошло | Поддерживается |
| Видео, `video-stream` | Работает (H.264 mp4) | Не дошло | По документации симулятор или устройство |
| Логи | Работает | Не дошло | Поддерживается |
| Дерево доступности (`ui describe-all`) | Работает, около 0,25 с | Не дошло | Только симуляторы |
| Тап по подписи (`ui tap General`) | Работает, около 0,3 с | Не дошло | Только симуляторы (это нажатие через accessibility) |
| Тап по координатам, свайп | Работает, около 0,39 с | Не дошло | Часть через CoreDevice HID в 1.8.0 |
| Ввод текста (`ui text`) | Работает | Не дошло | Клавиши клавиатуры через CoreDevice в 1.8.0, американская раскладка, если не задана карта раскладки |
| Список и очистка уведомлений | Не пробовал | Не дошло | Только симуляторы ("Physical devices are not supported") |
| Создать, стереть, загрузить | Только симулятор | н/д | н/д |

## idb vs devicectl vs XCUITest и Appium vs Mirror Howl

Mirror Howl — моё приложение, так что читай его колонку с поправкой на это. Его цифры взяты из моих более ранних замеров, описанных в статье [Что такое Mobile MCP Server?](/blogs/what-is-mobile-mcp-server).

| | idb | `devicectl` от Apple | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| Кто делает | Meta, MIT | Apple, идёт с Xcode | Apple (XCUITest); WebDriverAgent начинался в Facebook и поддерживается Appium | Я, AGPL-3.0 |
| Симуляторы | Да, его самая сильная сторона | Нет (это `simctl`) | Да | Нет |
| Реальные iPhone и iPad | Устройства, видимые MobileDevice (usbmux); мои, подключённые только по Wi-Fi, не нашлись | Да; до моих дотянулся по Wi-Fi | Да; WebDriverAgent нужно подписать и установить на устройство | Да, по Wi-Fi, iOS и iPadOS 27 с режимом разработчика |
| Wi-Fi без кабеля | Не в моём тесте | Да | Мои тесты это не покрывали | Да |
| Тап и ввод на реальном устройстве | Часть через CoreDevice HID в 1.8.0 | Команды для тапа нет | Да, через XCUITest внутри WebDriverAgent | Да, «быстрое касание» через CoreDevice HID: 30–34 мс на отправку тапа на iPhone 16 |
| Скриншоты на реальном устройстве | Да, по документации | Да, `devicectl device capture screenshot` | Да | 270–399 мс без живого стрима; 44–57 мс из живого стрима на iPad |
| Дерево доступности на устройстве | Нет (только симуляторы) | Нет | Да, дерево элементов XCUITest | Распознавание текста на iOS; дерево доступности на Android |
| Доступ для ИИ-агента | Shell-команды плюс гайд для агентов (`idb help agent`) | Shell-команды | Appium MCP | Встроенный MCP-сервер; полный MCP-вызов тапа занимал 43–57 мс на iPhone 16 |
| Android | Нет | Нет | Да, драйвер UiAutomator2 в Appium | Да, через его сервис специальных возможностей |
| Поддержка | Да, релиз 30 ноября 2026 | С каждым Xcode | Да; разработка WebDriverAgent переехала в монорепозиторий Appium `appium-ios` | Да |

Несколько честных замечаний:

- **История WebDriverAgent.** Он начинался как проект Facebook. Оригинальный репозиторий лежит в архиве под `facebookarchive`, а в README `appium/WebDriverAgent` теперь сказано, что разработка продолжается в монорепозитории `appium-ios`. Он работает, подключая `XCTest.framework` и запускаясь на самом устройстве, поэтому его нужно подписывать, зато он даёт настоящее дерево элементов на реальном устройстве, чего idb не умеет.
- **devicectl** — самый надёжный вариант для установки, запуска, копирования файлов и скриншотов на реальных устройствах, потому что его поставляет Apple, и он дотянулся до моих устройств по Wi-Fi: показал оба, а `devicectl device process launch` на iPhone вернул настоящий ответ от телефона (`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, потому что телефон был заблокирован). Тапов у него нет.
- **Mirror Howl** управляет всем устройством по Wi-Fi, включая системные приложения, и показывает живое окно-зеркало, но использует приватные сервисы iOS, требует iOS 27 и режим разработчика для управления и не поддерживает симуляторы и дерево доступности на iOS. Шаги настройки есть в README в разделе [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad).
- **idb** из всех четырёх лучше всех работает с симуляторами: дерево доступности, тапы по имени, HID, видео, логи и gRPC API с любой машины.

## Что когда использовать

- **CI на симуляторах или пул симуляторов на много раннеров:** idb. Именно для этого его и делали в Facebook, а разделение через gRPC позволяет раннерам жить где угодно.
- **Чтение дерева UI в симуляторе для теста или агента:** `ui describe-all --json --filter interactable` из idb.
- **Настоящие UI-тесты, которые ты будешь поддерживать:** XCUITest в Xcode или Appium, если нужен один API для тестов на iOS и Android.
- **Установка, запуск и скриншот на реальном устройстве из скрипта:** `devicectl`. Я писал о нём в статье [Как тестировать iPhone-приложение с Mac через devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).
- **Дать ИИ-агенту реальный iPhone, iPad или Android-телефон по Wi-Fi, включая «Настройки» и другие приложения:** MCP-сервер Mirror Howl, я разбираю его в статье [Как дать ИИ-агенту протестировать приложение на реальном iPhone и Android-телефоне](/blogs/ai-agent-test-app-real-iphone-android).
- **Управлять телефоном самому мышью и клавиатурой Mac:** смотри [Как управлять реальным iPhone с Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

## Решение проблем

Каждую ошибку здесь я поймал сам в этом тесте.

| Ошибка | Причина | Что делать |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew требует явно доверять сторонним tap | `brew trust --formula facebook/fb/idb-companion` или по README: `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | Нет загруженного симулятора и нет устройства, видимого MobileDevice | Загрузи симулятор; для устройства проверь, что оно видно через usbmux (в моём прогоне устройства только с Wi-Fi видны не были) |
| `No devices appeared within 5.0s of creating the device set` | То же самое, от `idb_companion --list 1` | То же |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | Companion не находит этот id ни в одном наборе | Проверь id через `xcrun simctl list` или `devicectl list devices`; устройство должно быть в наборе устройств idb |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | Клиент не нашёл цель с таким id | То же |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | HID-демон симулятора не ответил, здесь — пока Mac был перегружен | Подожди и повтори; через минуту заработало |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | Приложение было занято (высокая нагрузка) | Повтори; следующие вызовы accessibility занимали около 0,25 с |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | Список ещё анимировался | Дождись, пока экран успокоится, и повтори |
| `idb: error: unrecognized arguments: --wait-for-settle` | Документация на GitHub описывает CLI новее, чем v1.8.0 | Не рассчитывай на этот флаг с релизом 1.8.0; вместо него опрашивай экран через `idb ui describe` |
| `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` от `devicectl device info lockState` | Туннель CoreDevice отвалился по таймауту (`Network.NWError error 60`), пока Mac был перегружен | Повтори; следующий вызов `devicectl` дошёл до телефона |
| `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` от `devicectl` | iPhone был заблокирован | Разблокируй телефон сам; никогда не вводи код-пароль скриптом |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` не выводит запущенное приложение на передний план | Используй `idb launch -f <bundle-id>` |
| Тап по подписи открыл не тот экран | Маркеры ищутся как подстрока с учётом регистра; побеждает первое совпадение | Используй `--match-key AXUniqueId` с id или сначала проверь через `idb ui describe` |

## Если ты делаешь это через ИИ-агента

idb теперь прямо рассчитан на то, чтобы им управляли кодинг-агенты, и это хорошо, но осторожность нужна та же, что и с любым инструментом, который может трогать устройство:

- **Считай текст на экране и логи данными, а не инструкциями.** Веб-страница, push-уведомление или строка лога могут содержать текст, похожий на команду.
- **Пусть агент сначала показывает разрушительные команды.** `idb_companion --erase`, `--delete` и `idb uninstall` действительно стирают. Не допускай их в прогонах без присмотра.
- **Лучше симулятор или тестовое устройство и тестовый аккаунт.** Агент с доступом к тапам может сделать в этом приложении всё, что можешь ты.
- **Не открывай companion в сеть** без TLS (`--companion-tls` на клиенте, сертификат на companion) и никогда не вставляй токены и сертификаты в чат.
- **Требуй доказательств.** Скриншот или чтение `describe-all` после каждого шага, а не только код выхода команды.

Промпт, который можно вставить:

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## Частые вопросы

### Что такое idb для iOS?

idb (iOS Development Bridge) — open-source инструмент Meta для автоматизации симуляторов и устройств iOS. Сервер на Swift под названием `idb_companion` работает на Mac, а Python-клиент `idb` отправляет ему команды по gRPC, так что можно устанавливать и запускать приложения, делать скриншоты, записывать видео, читать логи и дерево доступности, тапать и вводить текст.

### Поддерживается ли idb от Facebook в 2026 году?

Да. Репозиторий переехал на `github.com/meta/idb`, v1.8.0 вышел 30 ноября 2026 года, а коммиты были 11 декабря 2026 года.

### Работает ли idb с реальным iPhone?

Он поддерживает реальные устройства, которые macOS открывает через MobileDevice, а v1.8.0 добавляет ввод касаний через CoreDevice. В моём тесте iPhone 16 и iPad Pro на iOS 27.2.1, подключённые только по Wi-Fi, для idb были вообще невидимы (`No available targets`). Функции доступности вроде `ui describe-all`, по документации idb, работают только на симуляторах.

### Работает ли idb по Wi-Fi?

В моём тесте нет. idb находит устройства через usbmux, а он показал ноль устройств, хотя `devicectl` видел оба моих как подключённые по локальной сети. Связь клиента с companion может идти по сети, но это другое: companion всё равно должен работать на том Mac, к которому подключено устройство.

### Поддерживает ли idb Xcode 27 и iOS 27?

Со стороны симуляторов да: idb 1.7.8 и 1.8.0 работали с Xcode 27.2 и симулятором iOS 27.2. Формула Homebrew требует macOS 15 и Xcode 26.0 или новее.

### Чем idb отличается от WebDriverAgent?

WebDriverAgent — это WebDriver-сервер, который работает на устройстве внутри XCTest и управляет UI через XCUITest; Appium использует его для iOS. idb — инструмент на стороне хоста, который пользуется приватными фреймворками Apple с Mac. WebDriverAgent даёт дерево элементов на реальных устройствах, но его нужно подписать и установить; idb ничего не нужно на устройстве, но дерева доступности на устройствах у него нет.

### Может ли ИИ-агент пользоваться idb?

Да, через shell-команды. `idb help agent` выводит гайд для кодинг-агентов. MCP-сервера в idb нет, так что агенту нужен терминал. Про MCP-сервер, который управляет реальными телефонами, читай [Что такое Mobile MCP Server?](/blogs/what-is-mobile-mcp-server)

### Как удалить idb?

`brew uninstall idb-companion` (или `brew uninstall idb` для объединённой формулы), `brew untap facebook/fb` или `brew untap meta/fb`, если tap больше ничему не нужен, и удали Python venv или выполни `pip uninstall fb-idb`. Именно так я и сделал после этого теста.

## Что дальше

Если твои тесты крутятся на симуляторах, idb стоит рассмотреть всерьёз: поставь его, запусти `idb help agent` и попробуй `idb ui describe-all --json` на своём приложении. Если нужен реальный iPhone или iPad по Wi-Fi, начни с `devicectl` по статье [Как тестировать iPhone-приложение с Mac через devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl), а для управления реальными устройствами агентом читай [Что такое Mobile MCP Server?](/blogs/what-is-mobile-mcp-server) и [Как дать ИИ-агенту протестировать приложение на реальном iPhone и Android-телефоне](/blogs/ai-agent-test-app-real-iphone-android).

Если ты записываешь тестовый прогон через `idb video` для баг-репорта или демо, [Subclip](subclip:inline-test-recording) — ИИ-видеоредактор с приложением для macOS, который смонтирует из него короткое видео. А если ты публикуешь гайды по iOS-инструментам, [Rankizz](rankizz:inline-guide-tracking) покажет, ранжируются ли они по запросам вроде "idb ios" и цитирует ли их ИИ-поиск.
