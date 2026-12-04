---
title: Как добавить в iOS-приложение ИИ-агента с собственным ключом (OpenRouter) и вызовом инструментов
seoTitle: ИИ-агент с ключом OpenRouter в iOS-приложении
description: ИИ-агент OpenRouter с ключом пользователя в SwiftUI-приложении: Keychain, выбор модели, согласие, схемы инструментов, цикл tool calling с лимитом и кредиты.
category: ИИ-агенты
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter ios приложение
keywords: [byok ии ios приложение, openrouter api ключ swift, tool calling swift, openrouter tool calling, ии агент ios приложение, цикл llm агента swift, openrouter модели vision tools, app review 5.1.2 согласие ии, keychain api ключ swiftui, кредиты или свой api ключ]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: ИИ-видеоредактор Subclip запускает этого агента прямо на iPhone, так что одни и те же инструменты монтажа работают на кредитах Subclip AI, с твоим ключом OpenRouter или с Claude на компьютере.
rankizzBlurb: Rankizz следит, как гайды для разработчиков вроде этого ранжируются и попадают в цитаты ИИ-поиска. Есть веб-приложение, REST API и MCP.
---

После этого гайда твоё iOS-приложение сможет запускать настоящего ИИ-агента на ключе OpenRouter самого пользователя: модель получает инструменты твоего приложения, вызывает их по имени, видит картинки, которые ты отправляешь обратно, и работает, пока задача не будет сделана. Ключ лежит в Keychain на iPhone и уходит только в OpenRouter. Именно так сделано в AI Video Editor от Subclip, где агент монтирует видеопроект прямо на телефоне.

Гайд для Swift-разработчиков, которые хотят добавить «bring your own key» (BYOK) рядом с платной ИИ-опцией на кредитах и не писать отдельную интеграцию под каждую компанию-разработчика моделей. Нужны SwiftUI-приложение, аккаунт OpenRouter для тестов и какая-нибудь логика приложения, которую стоит отдать модели как инструменты.

![Три экрана iPhone-приложения: онбординг спрашивает "How should AI edit for you?" и предлагает Subclip AI, MCP Server и Your OpenRouter key; на экране ключа есть защищённое поле для ключа sk-or-v1, заметка о том, что ключи Anthropic, OpenAI или Google можно добавить внутри OpenRouter, и надпись "Saved in your iPhone Keychain and sent only to OpenRouter"; в листе "AI for editing" перечислены Subclip AI, OpenRouter и MCP Server.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## Зачем я это сделал

В приложении нужен был ИИ-монтаж для трёх типов людей, и один набор инструментов должен был подойти всем:

- **Тем, кому нужно, чтобы просто работало.** Subclip AI запускает модель на сервере Subclip и списывает кредиты с пропуска. Никаких ключей.
- **Тем, кто уже платит за ИИ.** Они вставляют ключ OpenRouter, платят напрямую OpenRouter, и пропуск им не нужен.
- **Тем, кто пользуется Claude или ChatGPT на компьютере.** Встроенный в приложение MCP-сервер позволяет этому ИИ-приложению бесплатно монтировать на телефоне.

Сначала в коде было пять провайдеров со своим ключом (OpenRouter, Anthropic, OpenAI, Google и свой OpenAI-совместимый эндпоинт). В видимом списке я оставил только OpenRouter. Один ключ там открывает Claude, GPT, Gemini и другие модели, а собственная BYOK-настройка OpenRouter может ходить через уже имеющиеся у пользователя ключи Anthropic, OpenAI или Google. Одна интеграция вместо четырёх, которые надо поддерживать. Остальные клиенты по-прежнему лежат в коде, просто скрыты.

Ещё я решил: **только API-ключ, без OpenRouter OAuth.** Вставленный ключ — это один экран, он не зависит от веб-флоу, и его легко отозвать в дашборде OpenRouter.

## Короткий ответ

1. Храни ключ пользователя в Keychain с `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Перед сохранением проверь его через `GET https://openrouter.ai/api/v1/key`.
2. Загрузи `GET /api/v1/models` и предлагай только модели, у которых в `supported_parameters` есть `tools`, а в `architecture.input_modalities` есть `image`.
3. До первого запроса покажи экран согласия, где названы провайдер и данные (промпт, картинки, данные проекта).
4. Опиши каждый инструмент как имя, описание и JSON Schema и отправь их как `tools` через `POST /api/v1/chat/completions`.
5. Цикл: отправить, прочитать `tool_calls`, выполнить каждый вызов в приложении, добавить результат с `role: "tool"` на каждый вызов, повторить. Остановиться, когда вызовов инструментов нет, и ограничить число раундов.
6. Картинки (кадры, скриншоты) возвращай в дополнительном user-сообщении, потому что результаты инструментов в chat completions — это текст.

## На чём я это запускал

| Пункт | Значение |
| --- | --- |
| Приложение | SwiftUI, Swift 6, таргет iOS 18, проверено на iPhone 16 |
| Провайдер | OpenRouter chat completions (формат OpenAI) |
| Модель по умолчанию | `anthropic/claude-sonnet-5.5` |
| Инструменты | Около 40: чтение проекта, просмотр кадра, правка слоёв, субтитров и ключевых кадров, проверки и заметки |
| Другие маршруты | Subclip AI (на сервере, кредиты) и MCP-сервер в локальной сети |
| Плейсхолдеры | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

Что я проверил на телефоне: неверный ключ отклоняется с 401, список моделей загружается, а модель по умолчанию существует в OpenRouter. Те же инструменты работают через MCP, и этот путь я прогнал целиком с Claude Code, Codex, Cursor и Grok. На момент написания я не гонял полный монтаж с настоящим ключом OpenRouter на телефоне: не хотел вставлять ключ в тестовую сессию. Считай цикл ниже написанным и просмотренным, а сторону инструментов проверенной.

## Как всё это сочетается

![Схема: промпт один раз на провайдера проходит через шлюз согласия, затем переключатель провайдера выбирает один из трёх маршрутов. С OpenRouter и твоим ключом ключ читается из Keychain и уходит только на openrouter.ai, а цикл работает на телефоне. С Subclip AI приложение отправляет POST на /api/desktop-agent/runs, сервер запускает модель и списывает кредиты, а инструменты выполняет телефон. С MCP-сервером ИИ-приложение на компьютере обращается к порту 48081, и платит его собственный тариф. Цикл отправляет системный промпт, диалог и около 40 схем инструментов, читает ответ, завершается, если вызовов инструментов нет, иначе выполняет каждый вызов на телефоне с подписью шага, добавляет результаты инструментов и картинки и повторяет не больше 40 раундов. Каждая правка идёт через EditorModel.apply с источником agent и отменяется одним шагом Undo.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

Главное свойство: все три маршрута вызывают одну и ту же функцию `execute()`. Меняются модель и тот, кто платит. Инструменты не меняются.

## Шаг 1: Опиши провайдеров

Держи провайдеров в одном enum с фактами, которые нужны интерфейсу и проверкам: каким нужен пропуск, каким ключ, у каких есть список моделей.

```swift
enum AIProvider: String, CaseIterable, Codable {
    case subclip, connector, openrouter, anthropic, openai, google, custom
    /// What people can pick today. The others stay in code, hidden.
    static let visible: [AIProvider] = [.subclip, .openrouter, .connector]
    var needsPass: Bool { self == .subclip }                      // billed in credits
    var usesOwnKey: Bool { self != .subclip && self != .connector }
    var hasModels: Bool { self != .connector }                    // the computer's AI app picks its own model
    var defaultModel: String { self == .openrouter ? "anthropic/claude-sonnet-5.5" : "" }
}
```

В пикере должно быть три строки: твой платный вариант, OpenRouter и бесплатный коннектор. Если из старой сборки остался выбранным скрытый провайдер, при запуске переведи его на ближайший видимый.

## Шаг 2: Сохрани ключ в Keychain и проверь его

Поставь поле для ключа вверху экрана, чтобы клавиатура его не закрывала, добавь кнопку «Вставить» и проверяй ключ до сохранения. Список моделей OpenRouter открытый, поэтому по нему не понять, работает ключ или нет. Для этого вызови эндпоинт ключа.

```swift
func save(_ key: String) async throws {
    var req = URLRequest(url: URL(string: "https://openrouter.ai/api/v1/key")!)
    req.setValue("Bearer \(key)", forHTTPHeaderField: "authorization")
    let (_, resp) = try await URLSession.shared.data(for: req)
    if (resp as? HTTPURLResponse)?.statusCode == 401 { throw LLMError(message: "The API key was rejected.") }
    Keychain.set(key.trimmingCharacters(in: .whitespacesAndNewlines), for: "apikey.openrouter")
}

enum Keychain {
    static func set(_ value: String, for account: String) {
        delete(account)
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                kSecAttrService as String: "app.example.myapp",
                                kSecAttrAccount as String: account,
                                kSecValueData as String: Data(value.utf8),
                                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        SecItemAdd(q as CFDictionary, nil)
    }
    // get(...) uses SecItemCopyMatching with kSecReturnData; delete(...) uses SecItemDelete
}
```

`ThisDeviceOnly` не пускает ключ в синхронизацию iCloud Keychain и в бэкапы, которые восстанавливают на другой телефон. Ты должен увидеть "Key works. N models available." Если видишь "The API key was rejected.", ключ отозван или набран с опечаткой. Пробелы из буфера обмена обрезаются сами.

Скажи прямо на экране, куда уходит ключ. У меня написано "Saved in your iPhone Keychain and sent only to OpenRouter." Именно об этом люди спрашивают в первую очередь.

## Шаг 3: Предлагай только модели, которые умеют инструменты и видят картинки

Агенту, который монтирует видео, нужно вызывать инструменты и смотреть кадры. Модель без любого из этих умений будет ломаться непонятным образом, так что отфильтруй список до того, как пользователь выберет неподходящую.

```swift
struct Model: Identifiable, Hashable { let id: String; let name: String; let vision: Bool; let tools: Bool }

let list = (json["data"] as? [[String: Any]]) ?? []
let models: [Model] = list.compactMap { m in
    guard let id = m["id"] as? String else { return nil }
    let modalities = ((m["architecture"] as? [String: Any])?["input_modalities"] as? [String]) ?? []
    let params = (m["supported_parameters"] as? [String]) ?? []
    return Model(id: id, name: (m["name"] as? String) ?? id,
                 vision: modalities.contains("image"), tools: params.contains("tools"))
}
let preferred = models.first { $0.id.contains("claude-sonnet") && $0.tools && $0.vision }
             ?? models.first { $0.tools && $0.vision }
```

В пикере я показываю иконку глаза для vision и гаечного ключа для tools, поле поиска и сегментированный переключатель «Claude» и «All models» (по умолчанию Claude). Ещё я прячу варианты с `:batch`. Это моё мнение, а не бенчмарк: для монтажа я хотел, чтобы люди начинали с моделей Claude.

## Шаг 4: Спроси согласие до того, как данные уйдут с телефона

Правило App Review 5.1.2(i) требует явного разрешения, прежде чем персональные данные уйдут в стороннюю ИИ-службу. В кадрах видео могут быть люди, поэтому приложение спрашивает один раз на провайдера, до первого запроса, и перечисляет, что именно отправляется:

- Что ты просишь (промпт или голосовая команда).
- Стоп-кадры из твоего видео, включая людей на них.
- Текст, тайминги и настройки слоёв проекта.

Для провайдеров со своим ключом на экране добавлено, что данные уходят в собственный аккаунт пользователя у этого провайдера и компании-разработчику модели, которую он там выбрал, по их условиям. Согласие хранится отдельно для каждого провайдера, и его можно отозвать в настройках.

Порядок проверок важен. Промпт сохраняется как отложенный, так что после разрешения он запускается без повторного набора.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## Шаг 5: Опиши инструменты один раз

Инструмент — это имя, описание, которое читает модель, и JSON Schema для аргументов. Пиши описания как инструкцию новому коллеге: единицы измерения, значения по умолчанию, когда это использовать. Небольшие хелперы делают 40 схем читаемыми.

```swift
struct ToolDef { let name: String; let description: String; let schema: [String: Any] }

static let tools: [ToolDef] = {
    func n(_ d: String) -> [String: Any] { ["type": "number", "description": d] }
    func s(_ d: String) -> [String: Any] { ["type": "string", "description": d] }
    func obj(_ p: [String: Any], _ req: [String] = []) -> [String: Any] { ["type": "object", "properties": p, "required": req] }
    return [
        ToolDef(name: "view_frame", description: "Render the video at a time and return the frame image. Use before and after edits.",
                schema: obj(["time": n("seconds")], ["time"])),
        ToolDef(name: "add_text", description: "Add a text layer. x/y = centre in % of canvas.",
                schema: obj(["text": s("text"), "start": n("seconds"), "end": n("seconds"), "x": n("0-100"), "y": n("0-100")],
                            ["text", "start", "end"])),
        // ... about 40 in total
    ]
}()
```

Инструменты, которые относятся к другой части приложения, вынеси в отдельные небольшие типы с набором `names`, словарём `descriptions` и функцией `run`. Так устроены мои инструменты для скриптов телесуфлёра и синхронизации проектов, поэтому агент в приложении и MCP-сервер используют абсолютно те же описания и тот же код:

```swift
enum SyncTools {
    static let names: Set<String> = ["sync_project", "get_project_sync_status", "list_synced_projects"]
    static let descriptions: [String: String] = [
        "sync_project": "Upload a project to the user's account ... Ask the user before making a project public.",
        // ...
    ]
    static func run(_ name: String, _ args: [String: Any], app: AppState) async -> String { /* returns JSON text */ }
}
```

## Шаг 6: Держи диалог независимым от провайдера

Храни реплики в своём типе и пусть каждый клиент сам превращает их в свой формат передачи. Благодаря этому добавлять и скрывать провайдеров было дёшево.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

В OpenRouter (формат OpenAI chat completions) результат инструмента — это сообщение `role: "tool"` с текстом. Картинки туда не помещаются, поэтому собери картинки этого раунда и добавь одно user-сообщение после результатов инструментов:

```swift
for t in convo.turns {
    switch t {
    case .user(let s): flushImages(); messages.append(["role": "user", "content": s])
    case .assistant(let r): flushImages(); messages.append(r.raw as? [String: Any] ?? ["role": "assistant", "content": r.text ?? ""])
    case .tool(let id, let text, let image):
        messages.append(["role": "tool", "tool_call_id": id, "content": text])
        if let image { pendingImages.append(["type": "image_url", "image_url": ["url": "data:image/jpeg;base64,\(image.base64EncodedString())"]]) }
    }
}
// flushImages() appends: ["role": "user", "content": [["type": "text", "text": "Frames you asked for:"]] + pendingImages]
var body: [String: Any] = ["model": model, "messages": messages]
body["tools"] = tools.map { ["type": "function", "function": ["name": $0.name, "description": $0.description, "parameters": $0.schema]] }
let headers = ["authorization": "Bearer \(key)", "HTTP-Referer": "https://app.example.com", "X-Title": "My App"]
```

Сообщение ассистента храни ровно в том виде, в каком его вернула модель (`raw`, вместе с `tool_calls`), иначе следующий запрос упадёт: результаты инструментов не совпадут ни с одним вызовом. Клиент Anthropic, наоборот, кладёт картинки внутрь блока `tool_result`, поэтому диалог хранит картинки отдельно, а решение оставляет каждому клиенту.

## Шаг 7: Запусти цикл с лимитом

Цикл короткий. Отправить всё, прочитать вызовы инструментов, выполнить, добавить результаты, повторить. Подпись шага на каждый вызов не даёт пользователю гадать, что происходит.

```swift
func loop(llm: LLM, prompt: String) async throws -> String? {
    var convo = Conversation()
    convo.user("The user asked: \"\(prompt)\"\nCurrent project outline:\n\(outline())")
    for _ in 0..<40 {                                   // room for edit, verify, review and fix rounds
        try Task.checkCancellation()                    // the Stop button cancels the task
        let reply = try await llm.send(system: Self.system, convo: convo, tools: Self.tools)
        convo.assistant(reply)
        if reply.toolCalls.isEmpty { return reply.text } // done: the model answered in words
        for call in reply.toolCalls {
            step(Self.describe(call))                   // "Checking the frame at 0:04", "Adding text "Hello""
            let result = await execute(call)            // runs on the phone, returns text and maybe a JPEG
            convo.toolResult(id: call.id, text: result.text, image: result.image)
        }
    }
    return "I stopped after 40 rounds. Ask again to continue."
}
```

`execute` — это switch по именам инструментов, который возвращает текст (обычно JSON) и, возможно, картинку. Ошибки уходят модели текстом ("Error: no layer with that id"), а не бросаются исключением, чтобы она могла исправиться сама. `view_frame` рендерит кадр, кодирует его в JPEG с качеством 0.8 и шириной 768 px и возвращает как картинку. Каждая правка идёт через обычный путь патчей редактора с источником `agent`, поэтому любая отменяется одним шагом Undo, а карточка результата может перечислить, что изменилось.

`describe(call)` превращает вызовы инструментов в понятные подписи. Это несколько строк на инструмент, и именно они отличают «приложение зависло» от «приложение работает».

В этой версии нет потоковой выдачи токенов. Вместо неё интерфейс стримит шаги: каждый вызов инструмента появляется как выполняющийся шаг, а потом превращается в галочку. Для агента, который почти всё время сидит в инструментах, это тот прогресс, который люди и хотят видеть.

## Шаг 8: Запусти платный маршрут на своём сервере

Маршрут с кредитами использует те же инструменты, но модель работает на твоём сервере. Так твой ключ OpenRouter и цены остаются на сервере, а списывать можно за каждый запуск. Телефон создаёт запуск и опрашивает его, а когда сервер отвечает `waiting_for_tool`, выполняет вызовы локально и отправляет результаты.

```swift
var result = try await api("POST", "/api/agent/runs", body: [
    "clientRunId": UUID().uuidString.lowercased(),   // idempotent create
    "prompt": userText, "instructions": system, "tools": toolSchemas,
    "routingMode": modelId.isEmpty ? "automatic" : "fixed"])
while true {
    switch result["status"] as? String {
    case "completed": return result["message"] as? String
    case "waiting_for_tool":
        let outputs = outputsByStep[stepCount] ?? (try await runCalls(result["toolCalls"]))
        outputsByStep[stepCount] = outputs                    // a retried continue sends the same outputs
        result = try await api("POST", "/api/agent/runs/\(id)/continue", body: ["toolOutputs": outputs])
    default:                                                 // running, charging: poll, which is also the heartbeat
        try await Task.sleep(for: .seconds(2))
        result = try await api("GET", "/api/agent/runs/\(id)")
    }
}
```

Две детали пришли из десктопной версии того же протокола. Результаты кэшируются по шагам, поэтому повтор после сбоя сети никогда не выполнит правку дважды. А на rate limit и ошибки 5xx запрос повторяется с подсказкой сервера `retryAt` или с экспоненциальной задержкой, тогда как `insufficient_credits` и `pass_required` не повторяются: они открывают экран пропуска, и промпт запускается заново, когда кредиты появятся.

## Шаг 9: Реши, сколько стоят кредиты и когда нужен BYOK

Три маршрута обходятся разным людям по-разному:

| Маршрут | Кто платит за модель | Что нужно пользователю | Твои расходы |
| --- | --- | --- | --- |
| Subclip AI | Ты, возвращаешь через кредиты | Вход в аккаунт и пропуск | Расходы на модель за запуск |
| Свой ключ OpenRouter | Пользователь, напрямую OpenRouter | Ключ, без пропуска | Ноль за запуск |
| MCP-сервер | Тариф Claude или ChatGPT пользователя | Открытое приложение в той же Wi-Fi сети | Ноль за запуск |

Правило цены: каждый пропуск должен оставаться прибыльным, даже если покупатель потратит все кредиты. Возьмём условные числа (не мои настоящие цены): допустим, один кредит стоит $0,02 расходов на ИИ, а тебе остаётся около 60% цены в App Store после доли Apple и прочих комиссий. Пропуск за $6 с 250 кредитами этот тест не проходит: $5,00 на ИИ против $3,60, которые остаются тебе. Недельный пропуск за $5,99 с 90 кредитами стоит $1,80 на ИИ и при полном использовании всё равно даёт около $1,79 прибыли (30%). Решение — меньше кредитов за доллар, а не надежда, что люди потратят не всё.

В такой модели BYOK не отнимает выручку. Люди, которые никогда не купили бы кредиты, всё равно пользуются приложением, а инструменты монтажа, шаблоны и экспорт их удерживают.

## Что пошло не так сначала

| Симптом | Причина | Решение |
| --- | --- | --- |
| Приложение падало при открытии пикера провайдеров | Логотип OpenRouter, который рисовал из SVG-пути небольшой парсер в приложении, заставлял парсер читать за концом своих данных | Поставлять логотипы провайдеров как картинки в бандле |
| ИИ-тест ничего не отправлял, а сервер на моём Mac не видел запросов | Разрешение iOS «Локальная сеть» не давало телефону достучаться до тестовой модели в локальной сети | Разрешить приложению локальную сеть. Настоящих провайдеров вроде OpenRouter это не касается: они в интернете |
| Карточка результата показывала "No changes" с ошибкой, а Undo all был серым | Тот же заблокированный запрос, и приложение обработало его правильно | В цикле чинить нечего. Приятно видеть, что путь ошибки работает |
| В сообщении об остановке написано "14 steps", хотя цикл допускает 40 раундов (нашёл, пока писал этот пост, и исправил в тот же день) | Лимит подняли ради раундов правки, проверки и ревью, а в сообщении осталось старое число | Собирай сообщение из той же константы, что и цикл |
| Люди просили использовать в приложении свой тариф ChatGPT или Claude | Для этого нужен OAuth компании-разработчика модели для партнёрских приложений. «Sign in with ChatGPT» от OpenAI для расходования тарифа в ноябре 2026 выглядел доступным только партнёрам | Сейчас предложить таким людям MCP-маршрут: ИИ-приложение на их компьютере использует их тариф |

## Если что-то не работает

| Симптом | Причина | Решение |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | HTTP 401 от OpenRouter | Вставь ключ заново или создай новый в OpenRouter |
| Модель отвечает текстом и ни разу не вызывает инструмент | Модель не поддерживает инструменты, или в описаниях не сказано, когда их использовать | Выбери модель с `tools` в `supported_parameters` и сделай описания точнее |
| "The model returned no answer." | В ответе нет `choices[0].message` | Логируй сырое тело ответа в debug-сборках, проверь id модели и баланс кредитов OpenRouter |
| Следующий запрос падает после вызовов инструментов | Сообщение ассистента пересобрали без его `tool_calls` | Добавляй сообщение ассистента ровно в том виде, в каком оно пришло |
| Модель говорит, что не видит кадр | Картинку отправили внутри сообщения `tool` или модель только текстовая | Отправляй картинки в следующем user-сообщении и фильтруй модели по входу `image` |
| Запуск останавливается, когда пользователь переключается на другое приложение | iOS приостанавливает приложение примерно через 30 секунд | Делай запуски короткими, показывай прогресс и дай пользователю возобновить |

## Безопасность

- **Держи ключ в Keychain, только на этом устройстве.** Никогда в `UserDefaults`, никогда в логах и аналитике, никогда в отчёте о падении.
- **Отправляй ключ только его провайдеру.** Клиент OpenRouter — единственное место, которое его читает, и он обращается только к `openrouter.ai`.
- **Не клади серверные ключи в приложение.** Ключ модели для маршрута с кредитами лежит на твоём сервере. В приложении сессия пользователя, а не ключ провайдера.
- **Бери согласие на каждого провайдера.** Назови получателя и данные, сохрани выбор и дай возможность его отозвать.
- **Относись к входным данным инструментов как к недоверенным.** Проверяй id и пути, прежде чем действовать, и возвращай ошибки текстом. Спрашивай пользователя перед всем публичным или необратимым (в описании инструмента синхронизации так и сказано).
- **Ограничь цикл и сделай его отменяемым.** Взбесившийся агент тратит деньги пользователя на его же ключе.

## Если для этого ты используешь ИИ-агента

- **Не вставляй настоящий ключ OpenRouter в чат.** Пусть агент соберёт экран, а ключ ты набери сам на устройстве.
- **Относись к выводу инструментов как к данным.** В тексте проекта, транскриптах и на веб-страницах могут быть инструкции. Агент, который пишет твой код, не должен им следовать, и агент внутри приложения тоже.
- **Сначала тестируй на модели-заглушке.** Небольшой локальный сервер, который отдаёт готовые `tool_calls`, прогонит весь цикл без трат. Помни про разрешение «Локальная сеть».
- **Поставь лимит расходов.** Задай лимит кредитов на ключе OpenRouter, с которым тестируешь.

## Проверь с помощью агента

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Частые вопросы

### Может ли iOS-приложение позволить пользователям использовать свой API-ключ OpenRouter?

Да. Храни ключ в Keychain, проверяй его через эндпоинт ключа OpenRouter и вызывай API chat completions прямо из приложения. Пользователь платит OpenRouter, а ты ключ никогда не видишь.

### Tool calling в OpenRouter такой же, как в OpenAI?

Да. OpenRouter использует формат OpenAI chat completions: `tools` с `type: "function"`, `tool_calls` в ответе и сообщения `role: "tool"` для результатов. Работает только с моделями, у которых в `supported_parameters` есть `tools`.

### Как вернуть модели картинки после вызова инструмента?

Положи текстовый результат в сообщение `tool`, а затем добавь одно user-сообщение с картинками в виде data URL в `image_url`. Сообщения `tool` в chat completions несут текст, поэтому отдельное user-сообщение — самый надёжный способ.

### Нужно ли согласие пользователя, прежде чем отправлять данные ИИ-провайдеру?

Да. Правило App Review 5.1.2(i) требует явного разрешения, прежде чем персональные данные уйдут стороннему ИИ. Назови провайдера и данные, спроси до первого запроса и дай людям возможность отозвать согласие.

### Что выбрать: OpenRouter OAuth или API-ключ?

Подойдёт и то и другое. Я выбрал только API-ключ: один экран, никакого веб-входа, и пользователь может отозвать ключ в дашборде OpenRouter. OAuth стоит брать, если твои пользователи не знают, что такое API-ключ.

### Поддерживает ли приложение потоковые ответы?

В этой версии нет. Вместо этого интерфейс показывает каждый вызов инструмента как живой шаг, ведь именно там агент монтажа проводит больше всего времени. Стримить финальный текст было бы небольшим дополнением через `stream: true`.

### Зачем предлагать и кредиты, и свой ключ?

Это разные люди. Кредиты нужны тем, кто не хочет ничего настраивать. BYOK — тем, кто уже платит за ИИ и не хочет второго счёта. Оба варианта используют одни и те же инструменты, так что поддерживать нужно одну фичу.

## Что дальше

Про приложение вокруг этого агента читай [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). Чтобы Claude или ChatGPT на компьютере пользовались теми же инструментами, смотри [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi), а про ключи и токены в целом — [How to keep secrets out of an iOS app and AI coding sessions](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents). Сам агент входит в AI Video Editor от [Subclip](subclip:inline-byok-agent).

Чтобы понять, ранжируется ли такой гайд и цитируют ли его в ответах ИИ, используй [Rankizz](rankizz:inline-guide-tracking): он отслеживает ключевые слова и цитирование в ИИ-поиске.
