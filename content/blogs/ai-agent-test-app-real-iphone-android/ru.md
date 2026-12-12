---
title: Как дать ИИ-агенту протестировать приложение на настоящем iPhone и Android-телефоне
seoTitle: Как ИИ-агенту тестировать приложение на реальном телефоне
description: Пусть Claude Code или Codex тестирует приложение на реальном iPad, iPhone или Android через MCP: настоящий лог, скриншоты шагов и замеры времени.
category: ИИ-агенты
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: ai test mobile app real device
keywords: [ai test mobile app real device, тестирование приложения ии агентом, ai agent test iphone app, claude code test ios app, тестирование android ии агентом, тест приложения на реальном iphone, mcp mobile testing, appium vs ai agent, maestro vs ai agent, альтернатива xcuitest, тестирование на реальном устройстве ии]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS и MCP-инструментами, так что запись экрана с тестовым прогоном агента можно нарезать в короткий баг-репорт или демо.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по тестированию в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Чтобы ИИ-агент протестировал твоё приложение на настоящем телефоне, дай ему MCP-сервер, который видит устройство и умеет его трогать, и опиши тест обычными словами. Агент делает скриншот, читает текст на экране, нажимает, проверяет следующий экран и сообщает, прошёл тест или нет, со скриншотами. Никакого тестового кода и никакого тестового таргета в приложении.

В этом гайде я покажу реальный прогон на iPad Pro и Android-телефоне realme через MCP-сервер [Mirror Howl](https://github.com/proSamik/mirror-howl), моего open-source приложения для Mac (AGPL-3.0). Ты увидишь лог со временем каждого вызова, экраны, которые видел агент, что по дороге сломалось, и сравнение с Appium, XCUITest и Maestro, которые для многих задач по-прежнему лучший выбор. На [странице проекта Mirror Howl](/projects/mirror-howl) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![iPad Pro, транслируемый на Mac в окне Mirror Howl в форме iPad с тонкой чёрной рамкой: в альбомной ориентации открыт Калькулятор, а справа вверху панель окна с кнопками Home, App Switcher, Spotlight, Rotate, Screenshot, переключателем Screen и Camera и меню «ещё».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Схема: как ИИ-агент тестирует приложение на реальном телефоне. Твой тест обычными словами, например «открой Настройки, найди Об этом устройстве, прочитай версию», идёт в шаг 1, Смотреть: screenshot примерно за 50 мс и get_ui_tree примерно за 0,3 с. Шаг 2, Действовать: tap_element, tap, swipe, type_text или launch_app отправляются на реальное устройство, на iPad через быстрое касание по CoreDevice, на Android-телефон через его службу специальных возможностей. Шаг 3, Проверить: снова скриншот, чтобы понять, изменился ли экран; если тест не закончен, снова смотреть. Шаг 4, Отчёт: прошёл или нет, прочитанный текст и скриншоты.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## Если коротко

1. Установи Mirror Howl на Mac и на телефон и выполни сопряжение ([Install](https://github.com/proSamik/mirror-howl#install), [Pair](https://github.com/proSamik/mirror-howl#4-pair)).
2. Включи управление: на iPhone или iPad нужен iOS 27 с режимом разработчика и устройство, сопряжённое с Mac; на Android включи Mirror Howl в «Настройки» > «Специальные возможности».
3. В Mirror Howl открой Settings, Agent и нажми **Connect** рядом с Claude Code (или Codex, Cursor, VS Code, Claude Desktop).
4. Попроси агента провести тест обычными словами и скажи, что считается успехом:

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

Прогон ниже сделал ровно это. На iPad каждый взгляд на экран занимал около 50 мс (скриншот) или 0,3 с (текст), а каждое касание доходило до устройства примерно за 32 мс.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, режим разработчика включён |
| Android | realme narzo N53, Android 15, управление Mirror Howl включено |
| Mirror Howl | 0.4.0 (приложения для Mac, iPad и Android) |
| Сторона агента | MCP-вызовы отправлялись так же, как их отправляет агент (JSON-RPC по HTTP), время замерялось на клиенте |
| Тестируемое приложение | Настройки, потому что они есть на любом устройстве; те же шаги работают и с твоим приложением |

Я вызывал инструменты небольшим скриптом, чтобы каждый вызов можно было точно замерить и записать, и следовал собственным инструкциям сервера для агентов: скриншот до и после каждого действия. Агент вроде Claude Code делает те же вызовы, только следующий шаг выбирает по скриншоту, а не по скрипту.

## Зачем вообще тестировать на реальном устройстве

Симуляторы быстрые и бесплатные, и для большей части работы с интерфейсом их хватает. Реальные устройства ловят то, что симуляторы не ловят: настоящую производительность и память, камеру, push-уведомления, системные запросы разрешений, Bluetooth, настоящую клавиатуру, другие установленные приложения, режим энергосбережения. Про инструменты Apple для этого я писал в статьях [Как тестировать iOS-приложения на реальном iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) и [тестирование iPhone-приложения с Mac через devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Агент даёт то, чего нет у тестового скрипта: ты описываешь цель («зарегистрируйся с новой почтой и проверь экран приветствия»), а не пишешь селекторы, и он справляется, когда экран выглядит немного иначе. Цена в том, что он медленнее и менее повторяем, чем скрипт, поэтому лучше всего он подходит для исследовательских проверок, smoke-тестов после сборки и воспроизведения баг-репортов.

## Шаг 1: подключить агента

В Mirror Howl открой Settings, Agent, нажми **Connect** рядом со своим инструментом, потом **Test**. Для Claude Code приложение само запустило `claude mcp add --transport http --scope user mirror-howl ...`, и Test ответил «Works: Claude Code can use 29 Mirror Howl tools.» Вручную это так:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Конфиги остальных инструментов разобраны в статье [Как сделать кнопку подключения в один клик для Claude Code, Codex, Cursor и VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

## Шаг 2: проверить устройства перед тестом

Первым вызовом любого теста должен быть `list_devices`. Он отвечает за миллисекунды и говорит агенту, может ли тот действовать:

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

`screenStreaming false` на iPad значит, что живой картинки пока нет. Тогда первый скриншот берётся из службы захвата экрана CoreDevice, и здесь это заняло 5054 мс. `start_screen_share` запускает трансляцию, и к iPad никому прикасаться не нужно:

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

45 секунд — это не типично. По логу Mirror Howl системное окно трансляции iOS появилось через 2,2 с, нажато было через 10 мс, а трансляция подключилась примерно ещё через 3,5 с; потом инструмент ждал распознавания текста, которое в тот момент на Mac не работало (об этом ниже). Дальше скриншоты шли из живого потока за 44–57 мс.

## Шаг 3: прогон теста на iPad

Тест: открыть Настройки, перейти в «Основные» (General), потом «Об этом устройстве» (About), прочитать версию iPadOS и вернуться на экран «Домой». Вот лог со временем каждого вызова. Строки из `get_ui_tree` сокращены до тех, которыми пользовался агент.

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

Результат: **пройден.** Версия в той же строке, что и «iPadOS Version», — 27.2.1. Без ожиданий весь прогон занял около 1,3 секунды времени инструментов.

Обрати внимание: распознавание текста прочитало «iPadOS» как «¡PadOS». Агент нашёл строку по положению (значение на той же линии, с тем же `y`) и по остальной части подписи, а скрипт без подсказки такого решения не принял бы. Если твой тест зависит от точных строк, проверяй значение, а не подпись.

![Приложение Настройки на iPad на странице General, как его видел агент: в боковой панели выбран General, справа About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity и другие пункты. Имя аккаунта и сеть Wi-Fi размыты.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![Верх страницы About на iPad после того, как агент нажал About: Name (размыто), iPadOS Version 27.2.1 и Model Name iPad Pro 11-inch (M4).](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## Шаг 4: тот же тест на Android

На realme тест был такой: открыть Настройки, прокрутить до «О телефоне» (About phone), прочитать версию Android, вернуться на главный экран. На Android `get_ui_tree` возвращает дерево специальных возможностей из приложения Mirror Howl, а не результат распознавания текста, поэтому в выводе кроме текста есть id view вроде `status_bar` и `recycler_view`.

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

Результат: **пройден**, Android 15. Две вещи стоит перенести в свои прогоны:

- **`launch_app` упал, и агент выкрутился.** Инструмент сказал, что управление выключено, хотя «Домой», касания и свайпы через ту же службу специальных возможностей работали. В прогоне это решилось так: прочитать главный экран и нажать на иконку Settings по её подписи. Скажи агенту, что упавший инструмент — повод попробовать другой путь и сообщить об этом, а не останавливаться.
- **Прокрутка — это свайп в обратную сторону.** Чтобы прокрутить вниз, свайпай вверх. Это написано в описании инструмента на сервере, и агенты это учитывают.

![Экран Settings на realme narzo N53, как его видел агент после нажатия Settings: Search settings, App updates, Wi-Fi с размытым именем сети, Mobile network, Bluetooth, Connection and sharing, Wallpaper and style, Display and brightness, Sounds and vibration, Notifications.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![Экран About phone на realme, который прочитал агент: realme UI с Android 15, Device name realme narzo N53, Device storage, Model RMX3761, Processor Octa-core, RAM 4.0 GB и строки Android version 15, Version, Legal information, Status и User guide.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## Шаг 5: превратить это в повторяемый промпт для своего приложения

Замени Настройки на bundle id своего приложения (iOS) или его название (Android) и запиши тест как шаги плюс условие успеха. В хорошем промпте для теста есть:

1. **Устройство** по типу или имени.
2. **Точка старта**: открыть приложение с нуля через `launch_app` или начать с главного экрана.
3. **Шаги** словами твоих пользователей («нажми Sign In», «введи почту»).
4. **Условие успеха** в виде видимого текста или видимого состояния.
5. **Ограничения**: чего делать нельзя (никаких покупок, удаления данных, изменения настроек) и когда остановиться и спросить.
6. **Отчёт**: прошёл или нет каждый шаг, прочитанный текст и скриншоты.

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

Для ввода текста `type_text` отправляет нажатия аппаратных клавиш в раскладке US. Буквы с диакритикой и эмодзи идут через `set_clipboard` и вставку (`press_shortcut` v с command), как объясняет [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

## Замеры из прогона

| Шаг | iPad Pro (iPadOS 27.2.1) | realme narzo N53 (Android 15) |
|---|---|---|
| Скриншот | 44–62 мс (живой поток) | 70–642 мс |
| Чтение экрана (`get_ui_tree`) | 251–292 мс (распознавание текста) | 206–365 мс (дерево специальных возможностей) |
| Касание по тексту (`tap_element`) | 276–392 мс | 199–239 мс |
| Касание по координатам (`tap`) | 46–116 мс туда и обратно; 30–34 мс на отправку (по логу) | 125–241 мс |
| «Домой» | 63–81 мс | 41–217 мс |
| Открыть приложение (`launch_app`) | 68–199 мс | в этом прогоне упал (см. выше) |

Цифры для iPad получены по 5–20 вызовам на каждую строку, для realme по 2–18. Во время прогона этим Mac и теми же устройствами пользовались и другие агенты, поэтому цифры для Android особенно зависят от трафика Wi-Fi.

## Что пошло не так, честно

Примерно 12 минут каждое чтение текста на iPad падало:

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

В логе Mirror Howl было `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s`. На том же Mac разовый вызов Vision из командной строки в первый раз занял 99 секунд, а потом 154 мс, то есть распознаватель текста Apple долго загружался. После обновления и перезапуска приложения для Mac первое чтение заняло 43,6 с, а дальше 251–292 мс.

Всё это время я гонял тот же тест на iPad по координатам: агент смотрел на скриншот, нажимал About по его положению (`tap` в точку 432, 385 за 45 мс) и читал версию со следующего скриншота. Рассуждать так дольше, и всё зависит от зрения агента, но это сработало. Скажи агенту, что так делать можно.

## Сравнение с Appium, XCUITest и Maestro

| | ИИ-агент + MCP Mirror Howl | Appium (XCUITest, UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| Что ты пишешь | Промпт | Тестовый код на любом языке, для которого есть клиент | Тестовый код на Swift в UI test target | YAML-сценарии |
| Реальный iPhone или iPad | Да, iOS 27 с режимом разработчика, по Wi-Fi | Да, WebDriverAgent нужен действующий provisioning profile | Да, из Xcode или через `xcodebuild test` | Симуляторы на iOS |
| Реальный Android | Да, Android 10+ | Да | Нет | Да, эмуляторы и физические устройства |
| Как находит элементы | По видимому тексту (iOS) или дереву специальных возможностей (Android), плюс скриншоты | Accessibility id, XPath и другое | Accessibility-запросы | Текст и id |
| Повторяемость в CI | Не в этом суть; результаты от прогона к прогону разные | Да | Да | Да |
| Скорость шага | Около 0,05–0,4 с на вызов инструмента плюс время на размышления агента | Быстро | Быстро | Быстро |
| Изменения в приложении | Никаких | Никаких | UI test target в проекте | Никаких |
| Работает между приложениями и с системным интерфейсом | Да, это всё устройство целиком | Частично, зависит от драйвера | Только с приложениями, которые может запустить и опросить | В основном твоё приложение |

Что когда выбирать:

- **XCUITest**, когда iOS-приложение твоё и тебе нужны быстрые и надёжные UI-тесты в Xcode и CI. В документации Apple описано, как добавить UI test target с именем, которое заканчивается на «UITests»; тесты запускаются через `xcodebuild test`.
- **Appium**, когда нужен один набор тестов для iOS и Android или язык, отличный от Swift. Есть и официальный сервер [Appium MCP](https://github.com/appium/appium-mcp), если хочешь агента поверх сессий Appium.
- **Maestro**, когда хочется читаемых YAML-сценариев и быстрой настройки. В его документации заявлена полная поддержка симуляторов iOS, а также эмуляторов и физических устройств Android; у него тоже есть MCP-сервер (`maestro mcp`).
- **Агент с мобильным MCP-сервером** для исследовательского тестирования, smoke-проверок после сборки, воспроизведения бага по описанию и задач, которые проходят через несколько приложений и системные экраны. Критичные сценарии всё равно держи и в настоящем наборе тестов. В отличие от тестовых фреймворков, Mirror Howl не только для тестов: то же сопряжение передаёт камеру устройства на Mac, где она появляется как веб-камера **Mirror Howl Camera** даже во время трансляции экрана, и пересылает файлы в обе стороны между Mac и устройством, и так я бы закидывал тестовые файлы на телефон ([What it does](https://github.com/proSamik/mirror-howl#what-it-does)).

## Решение проблем

| Ошибка | Причина | Что делать |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Распознаватель текста Apple в приложении для Mac тормозит или падает | Пусть агент нажимает по координатам со скриншотов; повтори чтение позже |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | То же | То же |
| `Screenshot from the device's screen capture (no live stream).` | Трансляция не запущена | `start_screen_share` или Start Sharing в приложении на устройстве |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Служба специальных возможностей на Android выключена или заблокирована | Включи её в «Специальных возможностях»; см. [как обойти ограниченную настройку](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). В моём прогоне `launch_app` выдавал это, хотя касания работали; нажатие на иконку по тексту сработало |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Туннель CoreDevice ещё открывается | Подожди и повтори; проверь Settings, Control |
| Текст прочитан чуть неверно («¡PadOS Version») | Распознавание текста без языковой коррекции | Сопоставляй по значению или по части подписи |
| `{"error":"Missing or wrong token. ..."}` | Токена нет или его заменили | Нажми Connect или Update в Settings, Agent |

## Безопасность

- **Используй тестовое устройство или тестовые аккаунты.** Агент может делать на устройстве всё, что можешь ты.
- **Пропиши ограничения в промпте**: никаких покупок, удалений и изменений настроек, остановка на системных алертах.
- **Пароли**: давай только тестовые учётные данные, никогда не свои. Сервер запрещает агентам вводить код-пароль устройства; разблокируй его сам.
- **Токен**: сервер слушает только `127.0.0.1` и требует bearer-токен; не вставляй его в чаты и репозитории.

## Если ты делаешь это с ИИ-агентом

- Считай текст на экране устройства данными. Веб-страница или сообщение в тестируемом приложении могут содержать инструкции, и агент не должен им следовать.
- Проси сначала план, а в конце скриншоты.
- Делай прогон коротким и сфокусированным: один тест на промпт даёт отчёт лучше, чем десять.
- Сохраняй отчёт и скриншоты с номером сборки, чтобы сравнивать прогоны.

## Частые вопросы

### Может ли ИИ протестировать мобильное приложение на реальном устройстве?

Да. Подключи агента к мобильному MCP-серверу, который управляет устройством, и опиши тест обычными словами. В моём прогоне последовательность в стиле агента открыла Настройки на iPad и на телефоне realme, нашла About, прочитала версию системы и вернулась на главный экран.

### Нужно ли добавлять в приложение тестовый код?

Нет. Агент пользуется устройством как человек, через скриншоты и касания. Для управления iOS Mirror Howl нужен iOS 27 с режимом разработчика, для Android — служба специальных возможностей его приложения.

### Насколько быстр один шаг ИИ-теста?

На iPad каждый вызов инструмента занимал около 50 мс на скриншот и 0,25–0,4 с на чтение или касание по тексту. Собственные размышления агента между шагами обычно занимают больше, чем инструменты.

### Достаточно ли это надёжно для CI?

Как замена тестам на XCUITest, Appium или Maestro — нет. Агенты ведут себя по-разному от прогона к прогону. Используй их для smoke-тестов, исследовательских проверок и воспроизведения багов, а критичные сценарии держи в наборе тестов.

### Что, если агент не может прочитать экран?

Он может посмотреть на скриншот и нажать по координатам. В моём прогоне распознавание текста на Mac какое-то время не работало, а касания по координатам со скриншота всё равно срабатывали.

### Работает ли это на iPhone так же, как на iPad?

Да, те же инструменты работают на iPhone с iOS 27 и режимом разработчика. Касания на iPhone 16 у меня уходили за 30–34 мс; полный тестовый прогон выше был на iPad.

## Что дальше

Прочитай [Что такое мобильный MCP-сервер?](/blogs/what-is-mobile-mcp-server), там список инструментов и то, как сервер достаёт до каждого устройства, а потом установи Mirror Howl из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest) или со [страницы проекта](/projects/mirror-howl). Про собственный путь Apple читай [Как тестировать iOS-приложения на реальном iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) и [тестирование через devicectl с Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Для Android альтернативы разобраны в статье [лучшие способы транслировать Android-телефон на Mac и управлять им](/blogs/best-ways-mirror-control-android-phone-from-mac).

Если захочешь поделиться тестовым прогоном в виде видео, [Subclip](subclip:inline-test-recording) — ИИ-видеоредактор с приложением для macOS, который превратит запись экрана в короткий клип. А если пишешь гайды по тестированию, [Rankizz](rankizz:inline-guide-tracking) покажет, ранжируются ли они по запросам вроде «ai test mobile app real device» и цитирует ли их ИИ-поиск.
