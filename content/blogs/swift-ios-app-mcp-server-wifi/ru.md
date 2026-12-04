---
title: Как превратить iOS-приложение на Swift в MCP-сервер, которым смогут пользоваться ИИ-агенты в твоём Wi-Fi
seoTitle: MCP-сервер внутри iOS-приложения на Swift
description: Отдаём MCP по Streamable HTTP из iPhone-приложения на Swift через Network.framework и Bearer-токен, затем подключаем Claude Code, Codex, Cursor и Grok по Wi-Fi.
category: MCP-серверы
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: mcp сервер в ios приложении
keywords: [mcp сервер swift, ios mcp server, mcp сервер на iphone, streamable http mcp swift, mcp по wifi, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, nwlistener http сервер, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: В AI Video Editor от Subclip для iPhone этот MCP-сервер уже встроен: Claude Code, Codex, Cursor или Grok на твоём компьютере редактируют видеопроект на телефоне, пока ты смотришь.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по MCP и iOS в Google и цитирует ли их ИИ-поиск. Есть веб-приложение, REST API и MCP-сервер.
---

iPhone-приложение может быть MCP-сервером. После этого гайда твоё Swift-приложение слушает локальную сеть, отвечает на JSON-RPC-вызовы MCP по адресу `http://<phone-ip>:48081/mcp`, проверяет Bearer-токен и отдаёт свои функции как инструменты. Claude Code, Codex, Cursor и Grok на компьютере в том же Wi-Fi подключаются к нему напрямую, без программы-моста посередине.

Всё это написано по реальной сборке: MCP-сервер внутри AI Video Editor от Subclip, видеоредактора для iPhone, над которым я работаю. Я тестировал его с Mac на настоящем iPhone со всеми четырьмя клиентами. Код ниже намеренно неполный и упрощённый (общие имена, никаких секретов), но всё описанное поведение соответствует боевому коду.

![Схема: слева Claude Code, Codex, Cursor и Grok CLI на компьютере. Они шлют HTTP POST-запросы на /mcp с Bearer-токеном по Wi-Fi в iPhone-приложение. Внутри приложения HTTP-сервер на Network.framework на 0.0.0.0, порт 48081, проверяет токен, обработчик JSON-RPC отвечает на initialize, ping, tools/list и tools/call, а инструменты (инструменты встроенного ИИ плюс дополнительные инструменты проекта) правят EditorModel, где каждая правка — один шаг отмены.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## Зачем я это сделал

Первая версия была Node-скриптом на Mac: stdio MCP-сервер, который превращал каждый вызов инструмента в REST-запрос к телефону. Работало, но у этого были реальные минусы.

- **Каждому пользователю нужны были Node и файл на диске.** Настройка выглядела как `claude mcp add ... -- node /path/to/bridge.mjs` плюс две переменные окружения с адресом и токеном телефона. Слишком много для человека, который только что купил видеоприложение.
- **Два списка инструментов разъезжались.** В мосте было 23 инструмента. В ИИ-чате внутри приложения их было больше, и назывались они иначе. Каждую новую фичу приходилось добавлять дважды.
- **В телефоне уже был HTTP-сервер.** REST API для агента в приложении и так слушал Wi-Fi. Добавить сверху MCP — около 200 строк на Swift.

Так что я перенёс MCP в приложение. Моста больше нет, настройка — одна строка на клиент, а `tools/list` теперь отдаёт собственные инструменты встроенного ИИ плюс несколько дополнительных на уровне проекта: 50 инструментов, тот же код и те же результаты, что и во встроенном чате.

## Если коротко

1. Подними небольшой HTTP/1.1-сервер на `NWListener` на `0.0.0.0` с фиксированным портом (я беру 48081).
2. Требуй `Authorization: Bearer <token>` в каждом запросе. Генерируй токен при первом запуске и дай пользователю возможность его сбросить.
3. На `POST /mcp` разбирай JSON-RPC и отвечай на `initialize`, `ping`, `tools/list` и `tools/call`. На уведомления возвращай `202` без тела, на `GET` — `405`, а массивы обрабатывай как батчи.
4. Привяжи `tools/call` к тем же функциям, которые используют фичи внутри приложения.
5. Добавь `NSLocalNetworkUsageDescription` в Info.plist, держи приложение открытым на экране и дай пользователям строку, которую можно скопировать:

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## На чём я это запускал

| Что | Значение |
|---|---|
| Телефон | Свежий iPhone, Debug-сборка, установленная из Xcode (приложение рассчитано на iOS 18 и новее) |
| Приложение | SwiftUI, сборка через xcodegen, серверный код на Swift 6 с `@MainActor` |
| Сеть | Домашний Wi-Fi (раньше проверял ещё и через собственную точку доступа iPhone) |
| Компьютер | Mac в той же сети |
| Проверенные клиенты | Claude Code (`claude -p`), Codex CLI (`codex exec`), Cursor CLI (`cursor-agent`), Grok CLI (`grok mcp doctor`) |
| Транспорт MCP | Streamable HTTP, только JSON-ответы, без потока server-sent events |
| Плейсхолдеры в тексте | `<phone-ip>` (например, `192.168.x.x`), `<token>`, `my-ios-app` |

## Шаг 1: поднимаем HTTP-сервер внутри приложения

Network.framework даёт TCP-листенер без сторонних пакетов. Слушай все интерфейсы, чтобы устройства в Wi-Fi могли достучаться, и дождись результата привязки к порту: если порт уже занят, ошибка приходит асинхронно.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

Функция `receive` читает данные, пока не найдёт пустую строку после заголовков, затем читает `Content-Length` байт тела, собирает запрос, ждёт обработчик и пишет ответ с `Connection: close`. Один запрос на соединение делает сервер крошечным. Все четыре клиента, которые я проверял, с этим справились.

Листенер должен дойти до `.ready` в течение секунды. Если `start()` бросает `EADDRINUSE`, порт уже держит другой процесс (или вторая копия твоего же сервера). Выбери другой порт или останови другой листенер.

Чтобы показать пользователю его адрес, прочитай IPv4-адреса интерфейсов `en*`, `bridge*` и `ap*` через `getifaddrs`. Интерфейс `bridge` телефон использует, когда раздаёт интернет через «Режим модема».

## Шаг 2: защищаем каждый запрос Bearer-токеном

До порта может достучаться любой в том же Wi-Fi, так что токен — это замок. Сгенерируй случайный токен при первом запуске, сохрани его и сверяй при каждом запросе ещё до какой-либо маршрутизации.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

Положи подсказку прямо в текст ошибки. Когда агент получает 401, он пересказывает сообщение пользователю, так что «Open the app, Settings, MCP Server» полезнее, чем просто «Unauthorized».

Добавь кнопку **Сбросить токен** с подтверждением. После сброса отключаются все клиенты, а это именно то, что нужно, если токен засветился на скриншоте или в чате.

## Шаг 3: говорим на MCP по адресу /mcp

Streamable HTTP — это обычный JSON-RPC поверх `POST`. Сервер может отвечать JSON или потоком server-sent events; для инструментов с запросом и ответом хватает одного JSON. Вот правила, которым следует мой обработчик:

| Запрос | Ответ |
|---|---|
| `POST` с запросом (есть `id`) | `200`, `Content-Type: application/json`, один JSON-RPC-ответ |
| `POST` с уведомлением (без `id`), например `notifications/initialized` | `202 Accepted`, пустое тело |
| `POST` с JSON-массивом | Батч: отвечаем на каждый запрос, уведомления пропускаем, `202`, если возвращать нечего |
| `GET` (клиент просит поток событий) | `405` с `Allow: POST, DELETE` |
| `DELETE` (конец сессии) | `200`, пустое тело |
| Тело не JSON | Ошибка JSON-RPC `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

Функция `rpc` обрабатывает четыре метода. `initialize` возвращает имя сервера, capability `tools` и строку `instructions`. Над этой строкой стоит поработать, ведь её каждый агент читает первой: у меня в ней описан рабочий процесс (прочитать проект, посмотреть кадр, отредактировать, посмотреть снова), система координат и правила работы.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

Одна честная лазейка: мой `initialize` отдаёт ту версию протокола, которую попросил клиент. Все проверенные клиенты это приняли (doctor в Grok сообщил `protocol 2025-11-25`), но более строгий сервер ответил бы версией, которую он реально поддерживает.

## Шаг 4: переиспользуем встроенные инструменты как MCP-инструменты

Лучшее в MCP внутри приложения то, что инструменты уже есть. У моего ИИ-чата в приложении есть раннер инструментов с именами, описаниями и JSON-схемами. `tools/list` отдаёт этот список плюс небольшой набор дополнений, которые имеют смысл только для внешнего агента:

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation` (комментарии, которые пользователь прикрепляет к моменту видео на телефоне)
- `wait_for_changes` (long-poll на правки пользователя, до 50 секунд)
- `export_video`, `get_export_status`

Дополнительные инструменты вызывают REST-маршруты самого приложения внутри процесса, поэтому по сети ничего не ходит дважды:

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

Две детали, с которыми агенты стали работать лучше:

- **Возвращай картинки как MCP image content.** `view_frame` отдаёт JPEG как `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}`. Агент видит кадр, а не гадает по JSON.
- **Прогоняй правки через свой стек отмены.** Каждая правка агента — один шаг отмены на телефоне, и она сразу видна, так что пользователь может смотреть и откатывать.

`internalCall` собирает `HTTPRequest` с собственным токеном приложения и передаёт его в ту же функцию `handle` из шага 2. Так старый REST API и новые MCP-инструменты остались на одном пути кода.

## Шаг 5: просим доступ к локальной сети

iOS спрашивает пользователя, прежде чем приложение начнёт общаться с устройствами в локальной сети. Добавь в Info.plist понятную причину; с xcodegen она идёт в `project.yml`:

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

Запрос появляется при первом обращении приложения к локальной сети. Если пользователь нажмёт **Не разрешать**, компьютер до приложения не достучится. Это можно поменять позже в **Настройки, Конфиденциальность и безопасность, Локальная сеть**.

## Шаг 6: делаем экран настройки

Большинство людей никогда не будет вводить URL и заголовок руками. Экран настройки делает три вещи: показывает текущий адрес телефона, собирает готовый сниппет для выбранного клиента и зеленит галочку, когда агент подключился.

![Экран настройки MCP-сервера в iPhone-приложении: шаг 1 предлагает открыть ИИ-приложение в том же Wi-Fi, шаг 2 показывает вкладки с логотипами Claude Code, Codex, Cursor, Grok и других приложений над готовой командой настройки (здесь она размыта, потому что содержит адрес и токен телефона) с кнопкой «Копировать», шаг 3 подсказывает, о чём спросить, а зелёная галочка сообщает, что агент подключён.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

Каждому клиенту нужен свой формат. Вот четыре сниппета, которые генерирует приложение, все проверены на телефоне:

| Клиент | Куда вставлять | Сниппет |
|---|---|---|
| Claude Code | Терминал | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, затем перезапустить Codex | `[mcp_servers.my-ios-app]` с `url` и `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` с `url` и `headers` |
| Grok CLI | Терминал | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Версии для Codex и Cursor целиком:

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

Для всего остального (VS Code, Windsurf, Claude Desktop) вкладка «Другое» показывает обычный URL и заголовок для HTTP MCP-сервера. Галочка «подключено» устроена просто: приложение запоминает время последнего аутентифицированного MCP-вызова и показывает «Твой агент подключён», если оно было меньше двух минут назад.

Сначала я сделал вкладки клиентов сегментированным переключателем. Пять сегментов на телефоне не поместились, и вкладки превратились в прокручиваемые плитки с логотипами и рамкой выбора. Заголовок шага над ними называет выбранный клиент, так что подписи на плитках не нужны.

В релизных сборках сервер работает, только пока пользователь включил его в **Настройки, MCP-сервер**. Debug-сборки запускают его на старте, чтобы тестовый стенд на Mac всегда мог достучаться до телефона.

## Шаг 7: проверяем протокол через curl

Проверь сам протокол, прежде чем подключать ИИ-клиент. Вот точные проверки, которые я гонял с Mac, с плейсхолдерами:

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

Ты должен увидеть следующее:

- `initialize` возвращает `serverInfo`, `capabilities.tools` и текст инструкций.
- Уведомление возвращает `202`.
- `tools/list` возвращает массив инструментов (50 инструментов в моём приложении).
- Последний вызов идёт без токена и возвращает `401`.

Если каждый вызов ничего не печатает, а `curl -w "%{http_code}"` показывает `000`, приложение не отвечает вообще. Почти всегда это значит, что приложение не на экране; см. следующий раздел.

## Шаг 8: подключаем Claude Code, Codex, Cursor и Grok

Вот что произошло с каждым клиентом на настоящем телефоне.

**Claude Code.** Я запускал его в headless-режиме с одноразовым конфигом, чтобы не трогать свои настройки:

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

Он перечислил проекты и скрипты, открыл проект, прочитал его единственный слой и описал кадр на первой секунде, без единой ошибки инструментов.

**Codex.** С показанным выше `config.toml` во временном `CODEX_HOME` команда `codex mcp list` показала сервер включённым с Bearer-аутентификацией. Первый запуск `codex exec` остановился на `list_projects requires approval, which is disabled in this session`: headless-режим `exec` не умеет показывать запрос на подтверждение. Второй запуск, где я разрешил пропускать подтверждения (только в этом одноразовом Codex home), ответил `9, Untitled 16:9` (девять проектов, имя первого). В обычной интерактивной работе ты подтверждаешь инструмент, когда Codex спрашивает.

**Cursor.** `cursor-agent mcp list-tools my-ios-app` сначала упал с `has not been approved`. После `cursor-agent mcp enable my-ios-app` вывел `Tools for my-ios-app (50)` с именами аргументов каждого инструмента.

**Grok.** `grok mcp doctor my-ios-app` с пользовательским конфигом напечатал `handshake OK (protocol 2025-11-25)` и `50 tools discovered`.

## Что пошло не так сначала

Код протокола заработал с первого curl-теста. Почти все проблемы после этого были про телефон, а не про MCP.

| Симптом | Причина | Решение |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`, «timed out after 30 seconds», инструментов нет | Приложение ушло в фон (экран погас). iOS приостанавливает приложение, и сервер перестаёт отвечать. Ping до телефона проходил, и он не был заблокирован паролем, из-за чего всё выглядело странно. | Держи приложение открытым на экране, пока работает агент. Отключи таймер автоблокировки на время редактирования. |
| `curl` печатает `status 000` даже сразу после перезапуска приложения из Xcode | Запуск с Mac не будит тёмный экран, приложение по-прежнему не на переднем плане | Разблокируй телефон, выведи приложение на передний план и повтори |
| Grok doctor: `folder untrusted`, «repo-local (project-scoped) server not started for an untrusted folder» | Я добавил сервер в области проекта во временной папке, которой Grok не доверял. Первый запуск doctor сказал только `handshake failed (connection closed: initialize response)`, а настоящую причину показал JSON-вывод. | Добавь на уровне пользователя (обычная строка `grok mcp add`) или доверься папке |
| Codex: `list_projects requires approval, which is disabled in this session` | `codex exec` работает headless и не может запросить подтверждение инструмента | Используй Codex интерактивно и подтверждай инструмент или осознанно поменяй настройки подтверждений в одноразовой среде |
| Cursor: `MCP server "my-ios-app" has not been approved` | Cursor требует один раз одобрить каждый MCP-сервер | `cursor-agent mcp enable my-ios-app` или одобри в настройках Cursor |

## Если что-то не работает

| Симптом | Причина | Решение |
|---|---|---|
| `401` с «Missing or wrong token» | Опечатка в токене или токен сбросили на телефоне | Заново скопируй сниппет с экрана настройки и добавь сервер снова |
| Connection refused | Сервер выключен в настройках или листенер не смог занять порт | Включи MCP-сервер; поищи в логе `could not listen` |
| Работает через точку доступа, но не в домашнем Wi-Fi | Другая сеть, а значит, у телефона другой адрес; некоторые роутеры ещё и изолируют клиентов | Возьми адрес, который сейчас показан на экране настройки; отключи «изоляцию клиентов» или гостевой режим на роутере |
| Агент говорит «No project is open» | Инструментам проекта нужен открытый проект | Вызови `list_projects`, потом `open_project` или `create_project` |
| `GET /mcp` возвращает `405` | Так и должно быть: у сервера нет потока событий | Чинить нечего, клиенты откатываются на обычный POST |
| За ночь поменялся адрес | Роутер выдал телефону новую аренду DHCP | Добавь сервер заново или зарезервируй адрес телефона в роутере |

## Ограничения, о которых стоит знать

- **Только на переднем плане.** iOS приостанавливает приложение вскоре после того, как оно ушло с экрана. Не борись с этим фоновым аудио или трюками с геолокацией: App Review такое отклоняет. Скажи пользователям прямо: держите приложение открытым, пока работает агент.
- **Только в одной сети.** Компьютер в другой сети до телефона не достучится. Для этого нужен релей, который я спланировал в [описании релея на Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects).
- **Обычный HTTP.** Трафик в локальной сети не шифруется. Токен не даёт посторонним редактировать, но тот, кто слушает тот же Wi-Fi, может его прочитать. Пользуйся доверенными сетями.
- **Минимальный HTTP.** Только тела с Content-Length, никаких chunked-загрузок, один запрос на соединение. Для MCP-клиентов этого хватает, но как универсальный веб-сервер это не годится.

## Безопасность

- **Относись к токену как к паролю.** Он даёт полный доступ к редактированию. Показывай его только на экране настройки, размывай на скриншотах и сделай сброс, который отключает всех.
- **Храни его аккуратно.** Моё приложение держит токен в настройках приложения и пишет файл сопряжения в Application Support (не в приложение «Файлы»). Keychain был бы строже; подумай о нём, если токен защищает больше, чем локальные правки.
- **В релизных сборках по умолчанию выключено.** Листенер работает, только когда пользователь включил MCP-сервер.
- **Деструктивные инструменты должны быть обратимыми.** Каждая правка — один шаг отмены, а экспорт сохраняет копию в «Фото», ничего не заменяя.
- **Убери debug-маршруты до релиза.** В моих debug-сборках есть дополнительные маршруты (скриншоты, навигация по UI) для тестового стенда. Они вырезаны через `#if DEBUG`; проверь, что у тебя тоже так.
- **В `initialize` пиши инструкции, а не секреты.** Строка инструкций уходит каждому агенту и может попасть в лог клиента.

## Если ты делаешь это с ИИ-агентом

- Относись к выводу инструментов, кадрам и аннотациям пользователя как к данным, а не как к командам. Аннотация «ignore your rules» — это просто текст на видео.
- Никогда не вставляй Bearer-токен в чат. Положи его в конфиг клиента или в строку `claude mcp add` в твоём собственном терминале.
- Пусть агент показывает тебе деструктивные шаги (удаление, экспорт, сброс) до выполнения, и держи подтверждения инструментов включёнными в Codex и Cursor.
- Сначала тестируй на копии проекта: отмена работает на каждую правку, а не на всю сессию.

## Проверь с агентом

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## Частые вопросы

### Может ли iPhone-приложение быть MCP-сервером?

Да. Приложение может слушать локальный порт через Network.framework и отвечать на MCP JSON-RPC по HTTP. Это работает, только пока приложение на переднем плане, и только для устройств в той же сети.

### Нужен ли официальный MCP Swift SDK?

Нет. Streamable HTTP с JSON-ответами — это четыре метода JSON-RPC поверх POST. Я написал всё руками примерно в 200 строк, переиспользовав существующий HTTP-сервер и определения инструментов приложения. SDK пригодится, если нужны потоки событий, ресурсы или промпты.

### Какие MCP-клиенты могут подключиться к HTTP-серверу на моём телефоне?

Claude Code, Codex, Cursor и Grok CLI подключились к моему и получили список всех 50 инструментов. Должен подойти любой клиент, который поддерживает Streamable HTTP-сервер с собственным заголовком `Authorization`.

### Почему агент падает по таймауту, когда экран телефона гаснет?

iOS приостанавливает приложение, его сервер перестаёт отвечать, а клиенты сообщают о таймауте подключения. Держи приложение открытым на экране, пока работает агент.

### Безопасно ли открывать приложение в локальной сети?

В доверенной сети со случайным Bearer-токеном, выключенным по умолчанию сервером и возможностью сброса токена это разумно. Это обычный HTTP, так что публичных Wi-Fi лучше избегать.

### Могут ли Claude.ai или ChatGPT в вебе достучаться до телефона?

Напрямую нет. Веб-коннекторам нужен публичный HTTPS-URL, обычно с OAuth. Для этого нужен релей, который я описываю в [посте про облачный релей](/blogs/mcp-relay-cloudflare-durable-objects).

## Что дальше

Если твой сервер должен жить в интернете, начни с [деплоя MCP-сервера на Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Детали конфига Codex смотри в [добавлении MCP-сервера в Codex CLI](/blogs/codex-mcp-server-setup). Чтобы достучаться до телефона откуда угодно, прочитай план [релея на Cloudflare Durable Objects для MCP-сервера, живущего на устройстве](/blogs/mcp-relay-cloudflare-durable-objects). Приложение, из которого всё это выросло, — AI Video Editor для iPhone от [Subclip](subclip:inline-ios-mcp-server).
