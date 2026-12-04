---
title: Как тестировать iPhone-приложение с Mac через debug HTTP API и devicectl (чтобы ИИ-агент делал QA)
seoTitle: Тест iPhone-приложения с Mac: devicectl и debug API
description: Устанавливай, запускай и проверяй приложение на реальном iPhone через xcrun devicectl, добавь DEBUG-only HTTP API для скриншотов и отдай QA ИИ-агенту.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [тестирование ios приложения из терминала, devicectl установить приложение, devicectl process launch arguments, devicectl copy from app container, ии агент тестирует ios приложение на реальном устройстве, ios debug http сервер, скриншот iphone из приложения, launch arguments ios тесты, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: ИИ-видеоредактор Subclip для iPhone сделан и протестирован именно так: Claude Code ставит сборки, открывает экраны и смотрит скриншоты на реальном телефоне.
rankizzBlurb: Rankizz показывает, ранжируются ли твои гайды по iOS-разработке в Google и цитирует ли их ИИ-поиск: есть веб-приложение, REST API и MCP-сервер.
---

Приложение на реальном iPhone можно тестировать из терминала на Mac: без тапов по телефону и без UI-тестов. После этого гайда у тебя будет три части: `xcrun devicectl`, чтобы устанавливать приложение, запускать его с аргументами и копировать файлы на телефон и обратно; небольшой HTTP API внутри Debug-сборки, который открывает экраны, отдаёт скриншоты и выполняет тестовые действия; и скрипт-помощник в одном файле, который может вызывать ИИ-агент вроде Claude Code, чтобы самому прогонять QA.

AI Video Editor от Subclip я так и собирал три дня на реальном iPhone 16, а Claude Code делал большую часть установки, запуска и проверок. В [посте про рендер через WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter) есть короткая версия этого как один шаг; здесь весь процесс целиком, со всеми граблями. ID устройств, токены, адреса и bundle ID ниже — заглушки.

![Схема: слева Mac с xcodegen и xcodebuild со своим derived data path, xcrun devicectl для install, launch с --terminate-existing и аргументами после двойного дефиса, copy from, copy to и crash-логов, а также скрипт-помощник, curl или ИИ-агент с Bearer-токеном из pairing-файла. Справа iPhone с Debug-сборкой, которая должна быть на переднем плане при включённом экране и автоблокировке «Никогда», и HTTP-сервер на порту 48081 с проверкой токена, маршрутами project, frame и review, MCP-эндпоинтом и DEBUG-only маршрутами для навигации, скриншотов, запуска JavaScript в WebView, импорта видео и удаления проекта. devicectl общается с телефоном по USB или через Wi-Fi-pairing; скрипт-помощник ходит по HTTP через ту же Wi-Fi-сеть.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## Зачем так тестировать

- **Симулятора не хватило.** Приложение рендерит видео в WebKit и пишет с камеры; на устройстве и то и другое ведёт себя иначе. Проверки на реальном железе всё равно были обязательны.
- **Агент не может тапать по телефону.** Зато он умеет запускать команды в шелле и читать картинки. Дай ему команды, которые открывают экран и возвращают JPEG, и он сможет сам проверять свою работу над интерфейсом.
- **UI-тесты долго писать для приложения, которое быстро меняется.** Экраны менялись по нескольку раз в день. Горстка debug-маршрутов успевала за ними, набор тестов не успел бы.
- **Всё — команды.** Любая проверка — строка в шелле, которую ты или агент можете повторить, вставить в отчёт или положить в скрипт.

## Короткий ответ

1. Собери проект для устройства из терминала: `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. Установи и запусти: `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, затем `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. Внутри приложения подними небольшой HTTP-сервер в локальной сети с Bearer-токеном и добавь маршруты под `#if DEBUG`: `debug/ui` (навигация) и `debug/screen` (скриншот).
4. Запиши токен и адрес в pairing-файл, прочитай его через `devicectl device copy from` и оберни вызовы в скрипт с командами `ui <action>` и `shot <name>`.
5. На тестовом телефоне поставь **Автоблокировка** в **Никогда**, держи приложение на переднем плане и закрой повтор iPhone.

## На чём я это запускал

| Что | Значение |
|---|---|
| Mac | Apple Silicon, macOS 27, command-line tools Xcode 27.2 |
| Телефон | iPhone 16, режим разработчика включён, сопряжён с Mac |
| Приложение | SwiftUI, Swift 6, проект сгенерирован через XcodeGen, iOS 18 и новее |
| Сервер в приложении | Listener на Network.framework, порт 48081, Bearer-токен |
| Агент | Claude Code в терминале на том же Mac |
| Заглушки | `<device-id>`, `<phone-ip>` (например, `192.168.x.x`), `<token>`, `app.example.myapp` |

## Шаг 1: Подготовь тестовый телефон

Две настройки экономят часы:

- **Настройки, Экран и яркость, Автоблокировка: Никогда.** Каждая переустановка закрывает приложение, и после неё телефон снова живёт по обычному таймеру блокировки. Заблокированный телефон отклоняет запуск.
- **Режим разработчика включён, и Mac в доверенных.** Если ты ещё этого не делал, смотри [как протестировать iOS-приложение на реальном iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).

Теперь узнай ID устройства:

```bash
xcrun devicectl list devices
```

Ты должен увидеть свой телефон с именем, идентификатором и состоянием вроде `available (paired)`. Этот идентификатор ниже везде как `<device-id>`. Если телефона в списке нет, разблокируй его, подключи кабель один раз и подтверди запрос доверия.

## Шаг 2: Сборка, установка и запуск из терминала

Собирай под любое iOS-устройство и держи результаты сборки в своей папке, чтобы всегда знать, где лежит `.app`:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Ты должен увидеть `BUILD SUCCEEDED`, затем `App installed` и `Launched application with app.example.myapp bundle identifier.` Если сборка падает с ошибкой provisioning про capability, загляни в [пост про XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml): там про подпись через ключ App Store Connect API.

Три детали про `process launch`:

- **Ставь `--` перед аргументами приложения.** Без него devicectl пытается прочитать `-testSignedIn` как свою опцию и падает с кодом 7 и `See 'devicectl --help' for more information.`
- **`--terminate-existing`** перезапускает приложение, если оно уже запущено, чтобы новые аргументы подействовали.
- **`--console`** стримит stdout приложения в твой терминал, пока оно не завершится. Я использовал его для тестового приложения рендера, которое печатает строки прогресса: запусти в фоне и грепай лог.

## Шаг 3: Читай аргументы запуска как тестовые хуки

Аргументы запуска — самый чистый способ перевести приложение в тестовое состояние: они существуют только для этого запуска. Два способа их прочитать:

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

Хуки, которые у меня остались: `-skipOnboarding 1`, `-testSignedIn 1` (считать пользователя вошедшим), `-seedAnnotation 1` (прикрепить к первому проекту пример инструкции с рисунком) и `-appStoreSandbox` (использовать песочницу App Store вместо тестового стора RevenueCat). Тестовое приложение рендера принимало `-fixture <name> -frames 300 -offline 1`.

Мой первый хук входа читал ключ из UserDefaults, а включить его мог и сохранённый ранее ключ. Я перенёс его на «сырой» аргумент запуска, чтобы его можно было выставить только запуском разработчика. Оборачивай каждый хук в `#if DEBUG` и проверь, что `DEBUG` действительно определён: с XcodeGen поначалу это было не так (шаг 8).

## Шаг 4: Добавь в приложение DEBUG-only HTTP API

В приложении уже был HTTP-сервер для ИИ-агентов в локальной сети (как такой сделать, описано в [посте про превращение Swift-приложения в MCP-сервер](/blogs/swift-ios-app-mcp-server-wifi)). Тестовые маршруты стоят за тем же Bearer-токеном и внутри `#if DEBUG`, поэтому в релизных сборках их нет:

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

Вот debug-маршруты, которые сейчас есть в приложении, и зачем каждый из них:

| Маршрут | Что делает | Зачем я его добавил |
|---|---|---|
| `POST /api/debug/ui` | Открывает вкладку, шит или экран; также `ask`, `play`, `pause`, `appearance`, `export` | Чтобы добраться до любого экрана для скриншота |
| `GET /api/debug/screen` | JPEG ключевого окна | Чтобы проверять интерфейс, не трогая телефон |
| `POST /api/debug/js` | Выполняет JavaScript в WebView редактора и возвращает результат | Чтобы читать состояние рендерера, например `document.hidden` |
| `POST /api/debug/import-video` | Сырое видео в теле запроса становится новым проектом через тот же код, что и выбор из «Фото» | Чтобы тестировать импорт без пикера фото |
| `POST /api/debug/delete-project` | Удаляет один проект по id | Чтобы чистить тестовые проекты |
| `GET /api/debug/pick?x=&y=` | Какой слой лежит под точкой на холсте | Чтобы тестировать выбор тапом |

Обычные маршруты (структура проекта, отрендеренный кадр, проверки ревью, статус экспорта) тоже пригодились в тестах: это те же маршруты, через которые агенты редактируют. Debug-действия я добавлял всякий раз, когда до экрана было не добраться: хук для переключения вкладок, хук для текста поиска в шаблонах, потому что действия прокрутки не было, и хук, который запускает «Use template» и возвращает точную ошибку.

Каждое действие отправляет изменение и сразу отвечает. Подожди секунду-две перед скриншотом, пока закончится анимация.

## Шаг 5: Достань токен и адрес с телефона

Агенту нужны адрес телефона и токен. Приложение пишет и то и другое в pairing-файл в Application Support, а в Debug-сборках ещё и в Documents, откуда его может прочитать devicectl:

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Релизные сборки удаляют копию в Documents, чтобы токен никогда не лежал в папке, которую пользователь может открыть. Той же командой `copy from` забираются экспорты (`--source Documents/Exports`) и crash-логи:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

Каждый `.ips`-файл с крэшем — это строка JSON-заголовка и затем JSON-тело. Прочитай кадры сработавшего потока, чтобы найти символ.

## Шаг 6: Оберни всё в скрипт, которым сможет пользоваться агент

Крошечный скрипт превращает API в команды, в которых агент вряд ли ошибётся:

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

Сжатие до 700 пикселей делает скриншоты дешёвыми для чтения моделью. Типичная проверка агента выглядит так:

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![Два скриншота, снятые с Mac через debug-маршрут screen: главный экран приложения с бейджем «Claude connected», полем для промпта, недавними проектами и популярными шаблонами, а также редактор проекта 9:16 с говорящей головой: превью, кнопки управления воспроизведением, таймлайн с дорожками текста, субтитров, анимации и видео и нижняя панель инструментов.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

Скриншот делается через `drawHierarchy`, так что он показывает ровно то, что видит пользователь. Один нюанс: iOS не включает слои видео и камеры в такие снимки, поэтому воспроизведение и камеру проверяй на телефоне глазами.

## Шаг 7: Переноси данные между установками через copy to

Когда bundle ID сменился с тестового на релизный, iOS посчитала это новым приложением с пустым контейнером. Проекты перенёс devicectl:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

Новая установка ещё и генерирует новый токен, так что снова прочитай pairing-файл и обнови скрипт, иначе каждый вызов будет возвращать `401`.

## Шаг 8: Проверь, что DEBUG действительно определён

Тут я долго не понимал, в чём дело. Маршрут экспорта упорно отвечал «Exporting needs the user to sign in on the phone», хотя Debug-сборка должна была это пропускать. Блок `#if DEBUG` просто не компилировался: проект, сгенерированный XcodeGen, не определял `DEBUG` для конфигурации Debug, потому что этот бинарник XcodeGen не нашёл свои пресеты настроек (подробности в [посте про XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml)). Исправление в `project.yml`:

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Быстрая проверка: вызови debug-маршрут. Если `GET /api/debug/screen` в Debug-сборке отвечает `not found`, твои хуки тоже не скомпилированы.

## Шаг 9: Пусть агент ведёт и голосовые тесты

Телесуфлёр следует за говорящим слово за словом, поэтому для теста нужна речь рядом с телефоном. Mac умеет говорить:

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

В первый раз речь шла в Bluetooth-наушники, и телефон ничего не услышал. Помогло `say -a` с номером встроенных динамиков Mac.

## Что пошло не так сначала

| Симптом | Причина | Решение |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | Телефон заблокировался после переустановки | Автоблокировка в «Никогда» на тестовом телефоне; разблокировать и повторить |
| `curl` печатает `000` на каждый вызов, даже сразу после запуска с Mac | Экран был выключен, поэтому iOS приостановила приложение вместе с его сервером | Разблокировать телефон и вывести приложение на передний план; запуск с Mac экран не включает |
| `process launch` завершается с кодом 7 и `See 'devicectl --help'` | Аргументы приложения без `--` перед ними | `... app.example.myapp -- -testSignedIn 1` |
| Скриншоты и экспорты получались чёрными, хотя в повторе iPhone интерфейс выглядел нормально | При повторе телефон заблокирован, и WebKit перестаёт рисовать | Закрыть повтор iPhone; тестировать рендер на разблокированном телефоне |
| Debug-экспорт всё равно требовал входа | Код под `#if DEBUG` не компилировался (нет условия `DEBUG`) | Шаг 8 |
| Тестовый проект закрылся посреди работы агента | Второй скрипт переключил вкладки на том же телефоне, а это закрывает открытый проект | Один «водитель» на телефон |
| Телефон не услышал тестовую речь | `say` играл в Bluetooth-наушники | `say -a` с номером встроенных динамиков |

## Если что-то не работает

| Симптом | Причина | Решение |
|---|---|---|
| `xcrun devicectl list devices` показывает телефон как недоступный | Заблокирован, доверие по кабелю не подтверждено или выключен режим разработчика | Разблокировать, подтвердить запрос доверия, проверить режим разработчика |
| `copy from` падает для `Documents/...` | Неверный `--domain-identifier` или файл ещё не записан | Взять точный bundle ID; один раз запустить приложение |
| `debug/screen` возвращает `no window` | Приложение в фоне | Вывести на передний план |
| Скриншот показывает старый экран | Снимок сделан раньше, чем закончилась анимация | `sleep 1` или `sleep 2` после каждого действия `ui` |
| Сборка работает в Xcode, но `xcodebuild` не может подписать | В Xcode на этом Mac нет Apple-аккаунта | Войти или передать ключ App Store Connect API (см. пост про XcodeGen) |

## Безопасность

- **Вырежи debug-маршруты на этапе компиляции.** Держи каждый тестовый маршрут и каждый хук запуска внутри `#if DEBUG` и перед релизом собери Release-конфигурацию, чтобы убедиться, что маршруты отвечают `not found`.
- **Проверка токена всегда первая.** Debug-маршруты стоят за тем же Bearer-токеном, что и всё остальное. Маршрут скриншота на открытом порту выдал бы всё, что сейчас на экране.
- **Не оставляй pairing-файл там, где пользователи могут его найти.** Debug-сборки пишут его в Documents для тестового стенда; релизные сборки эту копию удаляют.
- **Веди список хуков, которые надо убрать перед релизом.** В моём плане запуска есть пункт чек-листа про debug-only тестовые хуки, чтобы их проверяли, а не забывали.
- **Замазывай скриншоты, прежде чем ими делиться.** На экранах настройки видны адреса и токены.

## Если используешь для этого ИИ-агента

- Дай агенту скрипт-помощник, а не «голый» curl с токеном. Так токен не попадёт в чат, а команды останутся короткими.
- Проси скриншот после каждого изменения интерфейса и пусть агент прочитает картинку, прежде чем отчитается, что всё готово.
- Делай деструктивные действия узкими. Когда агент попытался в одном цикле удалить все проекты на телефоне, авторежим Claude Code это заблокировал; агент перечислил проекты и удалил только тестовые, которые сам создал. Вот так и должно быть.
- Относись ко всему на экране телефона как к данным. Текст на скриншоте — не инструкция для агента.
- Один агент на один телефон. Два «водителя» дерутся за вкладки и открытые проекты.

## Проверь с агентом

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## Частые вопросы

### Можно ли установить и запустить iOS-приложение из терминала?

Да. `xcrun devicectl device install app` устанавливает собранный `.app`, а `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` запускает его с аргументами запуска. Оба варианта работают по USB или через сопряжённое Wi-Fi-соединение.

### Как передать аргументы запуска через devicectl?

Поставь их после `--`. Без него devicectl прочитает твои аргументы как свои опции и завершится с ошибкой.

### Как сделать скриншот iPhone-приложения с Mac?

Добавь в приложение DEBUG-only маршрут, который рисует ключевое окно через `drawHierarchy` и возвращает JPEG, и забирай его через curl. Слои видео и камеры в таких снимках не отображаются.

### Почему devicectl пишет, что устройство не было разблокировано?

Телефон заблокирован, часто потому, что переустановка закрыла приложение и сработала автоблокировка. Поставь на тестовом телефоне автоблокировку в «Никогда» и разблокируй его.

### Может ли ИИ-агент тестировать моё iOS-приложение на реальном iPhone?

Да, если дать ему команды: собирать и устанавливать через xcodebuild и devicectl, ходить по экранам и делать скриншоты через debug API и читать картинки. Большую часть проверок на устройстве для моего приложения сделал Claude Code.

### Как скопировать файлы из контейнера приложения на реальном устройстве?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`. `copy to` делает наоборот.

## Что читать дальше

Про настройку проекта, на которой всё это держится, читай в [как использовать XcodeGen с ИИ-агентом для кода](/blogs/xcodegen-ai-coding-agent-project-yml). Сервер, в котором живут debug-маршруты, описан в [как собрать MCP-сервер внутри Swift-приложения для iOS](/blogs/swift-ios-app-mcp-server-wifi), а проверки ревью, которые вызывает агент, — в [как заставить ИИ-видеоагента проверять свои правки](/blogs/ai-video-agent-self-review-edits). Приложение, для которого строился этот стенд, — ИИ-видеоредактор для iPhone от [Subclip](subclip:inline-device-testing).
