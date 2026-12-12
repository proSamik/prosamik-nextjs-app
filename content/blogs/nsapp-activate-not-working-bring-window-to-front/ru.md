---
title: Как вывести окно macOS на передний план, если NSApp.activate игнорируется
seoTitle: NSApp.activate не работает: как вывести окно macOS вперёд
description: С macOS 14 вызов NSApp.activate() — лишь просьба. Показываю, как поднять срочное окно над другими приложениями через уровень floating, проверено на macOS 27.
category: Инструменты разработчика
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: nsapp activate не работает
keywords: [nsapp activate not working, nsapp activate не работает, nsapplication activate ignored, cooperative app activation macos 14, activate ignoringotherapps deprecated, yieldactivation, вывести окно на передний план swiftui macos, orderfrontregardless, nswindow level floating, requestuserattention, swiftui openwindow behind other apps]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, удобно записать ролик «до и после» для бага с порядком окон вроде этого.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по Swift и macOS в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

`NSApp.activate()` не всегда выводит приложение на передний план, потому что с macOS 14 активация стала кооперативной: твой вызов — это просьба, и macOS выполняет её, только если активное приложение уступило фокус или пользователь явно переключается на тебя. В документации Apple так прямо и написано: «calling this method doesn't guarantee app activation». Если приложению нужен ответ прямо сейчас, например на запрос сопряжения с таймаутом, поднимай само окно: поставь `window.level = .floating`, вызови `orderFrontRegardless()` и верни уровень `.normal`, когда пользователь ответит.

Я столкнулся с этим в [Mirror Howl](https://github.com/proSamik/mirror-howl) — моём open-source приложении для Mac, которое показывает и управляет iPhone, iPad и Android-устройствами. Когда устройство просит сопряжения, Mac показывает окно с кнопкой Allow. Если ты в этот момент работал в другом приложении, окно могло открыться под ним, и запрос устройства истекал, так никем и не замеченный. В этом посте — замеры, которые доказывают, что просьба игнорируется, исправление из коммита `d5a4bc9`, самостоятельный пример на SwiftUI, который можно вставить в новый проект, и случаи, когда плавающее окно уместно (и когда нет). На [странице проекта Mirror Howl](/projects/mirror-howl) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![Список устройств Mirror Howl на Mac: сопряжённый iPhone, который транслирует экран, подключённый iPad и два Android-телефона realme narzo N53, один не подключён, другой транслирует и показывает экран; у каждого переключатель Webcam, кнопки Start или Stop Sharing и Open, вверху Pair New Device и шестерёнка настроек.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Схема: почему NSApp.activate() игнорируется и какой есть запасной вариант. Фоновое событие, устройство просит сопряжения, ведёт к NSApp.activate(), который на macOS 14 и новее является просьбой. Если активное приложение уступило фокус, твоё приложение активируется. Если уступки нет, потому что пользователь занят, просьба игнорируется и окно остаётся позади. Запасной вариант на время ожидания: window.level = .floating, orderFrontRegardless() и makeKey(); когда на запрос ответили Allow или Don't Allow, уровень возвращается в .normal. Менее навязчивая альтернатива — requestUserAttention, которая заставляет иконку в Dock подпрыгивать.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## Если коротко

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

Используй это только пока что-то срочное ждёт пользователя, и всегда возвращай уровень обратно. Для всего, что может подождать, лучше `NSApp.requestUserAttention(.informationalRequest)` или уведомление.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air (M2, 24 ГБ), macOS 27.2.1 |
| Инструменты | Xcode 27.2, Apple Swift 6.4.2 |
| Приложение | Mirror Howl for Mac 0.4.0 (приложение на SwiftUI с иконкой в Dock и пунктом в строке меню) |
| Тестовая обвязка | Пример ниже, собран через `swiftc`, запущен из iTerm2, пока iTerm2 был активным приложением |
| Что измерял | `NSApp.isActive`, активное приложение, уровень окна и состояние key, порядок окон по `CGWindowListCopyWindowInfo` |

## Что изменилось в macOS 14: кооперативная активация

До macOS 14 приложения вызывали `NSApp.activate(ignoringOtherApps: true)`, чтобы забрать фокус. Теперь Apple направляет к `NSApp.activate()`, а в документации к `activate(ignoringOtherApps:)` сказано: «This method will be deprecated in a future release. Use NSApp.activate instead.»

Документация нового метода короткая, и её стоит прочитать целиком:

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

Связанные API, все с macOS 14:

- **`NSApplication.yieldActivation(to:)`**: активное приложение явно разрешает другому запущенному приложению активироваться. Он «doesn't deactivate the yielding app, nor does it activate the app you yield to».
- **`yieldActivation(toApplicationWithBundleIdentifier:)`**: то же самое для приложения, которое ещё не запущено.
- **`NSRunningApplication.activate(from:options:)`**: активирует другое приложение, используя уступку, которую держит текущее. Он «returns true if the request is allowed by the system».

Всё это сделано для приложений, которые сотрудничают: лаунчер уступает приложению, которое открывает, помощник в строке меню уступает своему основному приложению. Но это не помогает, когда твоё приложение просыпается из-за чего-то снаружи Mac, например сетевого события, а впереди чужой редактор. Никто тебе не уступает, поэтому просьба отбрасывается. Так задумано: пользователь, который печатает в другом приложении, сохраняет фокус.

## Доказываю: просьба правда игнорируется

Гадать о багах с фокусом — пустая трата времени, поэтому я замерил. Тестовое приложение (пример ниже плюс небольшая обвязка) ждёт 3 секунды после запуска, имитирует запрос сопряжения, ждёт 1 секунду, затем пишет состояние в лог и завершается. Я запускал его из iTerm2, так что впереди был iTerm2.

С исправлением три запуска подряд вывели одно и то же:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

Без исправления (только `NSApp.activate()` и `openWindow`), два раза подряд:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

Что это показывает:

1. **`NSApp.activate()` игнорировался каждый раз.** `isActive` оставался `false`, а iTerm2 оставался впереди.
2. **Без исправления окно открывалось под окном активного приложения** (индекс 1 за индексом 0). Оно было видимым, так что на большом экране его можно заметить, но на ноутбуке с редактором на весь экран оно спрятано.
3. **С исправлением окно было сверху** (индекс 0) на уровне 3, то есть `NSWindow.Level.floating`.
4. **`makeKey()` не делал окно key**, пока приложение неактивно. Окно впереди, но фокус клавиатуры остаётся в другом приложении, пока пользователь не кликнет. Учитывай это: не рассчитывай, что ответят клавишей Return.
5. **Уровень вернулся в 0** (`.normal`) после ответа.

Про методику: четвёртый запуск без исправления начался, когда впереди было другое приложение, а потом его место занял iTerm2, поэтому я считаю только чистые запуски выше. Обвязка читает порядок окон через `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)`, который перечисляет окна на экране от переднего к заднему.

## Настоящее исправление в Mirror Howl

Окно сопряжения в Mirror Howl — это сцена SwiftUI `Window` с id `pairing`. Когда устройство просит сопряжения, модель выставляет `incomingApproval`, и на это реагирует метка в строке меню. Метка в строке меню используется потому, что она всегда на экране, а окно сопряжения может быть вообще не открыто. Вот изменение из коммита `d5a4bc9` («Mac: keep the pairing window above other apps while a device waits for Allow») в `Apps/MirrorHowlMac/DeviceListView.swift`:

```swift
.onChange(of: model.incomingApproval?.id) { _, id in
    guard id != nil else { Self.keepPairingWindowOnTop(false); return }
    NSApp.activate()
    openWindow(id: PairingView.windowID)
    Self.keepPairingWindowOnTop(true)
}
```

```swift
/// While a device waits for Allow, the pairing window floats above other apps' windows: macOS may ignore
/// `NSApp.activate()` when another app is in front, which would leave the request hidden behind it. Back to a
/// normal window once it is answered. The window is created asynchronously, so look for it a few times.
@MainActor static func keepPairingWindowOnTop(_ onTop: Bool, attempt: Int = 0) {
    let window = NSApp.windows.first { $0.identifier?.rawValue.hasPrefix(PairingView.windowID) == true }
    guard let window else {
        if onTop, attempt < 10 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { keepPairingWindowOnTop(true, attempt: attempt + 1) }
        }
        return
    }
    window.level = onTop ? .floating : .normal
    guard onTop else { return }
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.orderFrontRegardless()
    window.makeKey()
}
```

Работает это благодаря четырём деталям:

- **Окно SwiftUI ищется по identifier.** SwiftUI задаёт `identifier` у `NSWindow` по id сцены (для некоторых типов сцен с суффиксом), поэтому `hasPrefix` его находит.
- **Повторные попытки, потому что `openWindow` асинхронный.** Сразу после `openWindow(id:)` окна часто ещё нет. Код пробует каждые 50 мс, до 10 раз (полсекунды), и только когда окно нужно поднять.
- **`orderFrontRegardless()`, а не `makeKeyAndOrderFront`.** Документация Apple: он «moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window». Обычная смена порядка не может поднять окно над key-окном другого приложения.
- **Сброс в `.normal` после ответа.** И Allow, и Don't Allow очищают `incomingApproval`, и срабатывает ветка `guard id != nil`. Окно, застрявшее на `.floating`, навсегда закрывало бы все приложения.

После этого изменения настоящий запрос сопряжения на моём Mac показал окно поверх Finder, который в тот момент был впереди. Само сопряжение описано в README в разделе [Pair](https://github.com/proSamik/mirror-howl#4-pair).

![Окно Pair New Device в Mirror Howl на Mac: Pair Your iPhone or iPad, три шага (отсканируй QR-код приложением Mirror Howl или Камерой, нажми на Mac в приложении, проверь, что на обоих экранах одинаковое число, и разреши), QR-код, код 246 813 с кнопками Copy и New Code, раздел Available и кнопка Done. Это демо-данные из README.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## Самостоятельный пример на SwiftUI

Это тот же приём в виде полного приложения, которое можно вставить в новый macOS-проект на SwiftUI (замени сгенерированный файл App). В нём есть пункт в строке меню, который имитирует запрос через 5 секунд после клика, так что успеешь переключиться на другое приложение. Я проверил типы и собрал его на Swift 6.4.2 на macOS 27.2.1, и запуски обвязки выше использовали именно этот код.

```swift
import SwiftUI
import AppKit
import Observation

@Observable @MainActor final class Requests {
    var waiting = false
}

@main
struct FrontWindowDemoApp: App {
    @State private var requests = Requests()

    var body: some Scene {
        Window("Request", id: RequestView.windowID) {
            RequestView().environment(requests)
        }
        MenuBarExtra {
            Button("Simulate a request in 5 seconds") {
                DispatchQueue.main.asyncAfter(deadline: .now() + 5) { requests.waiting = true }
            }
        } label: {
            // The menu bar label is always alive, so it can react even when no window is open.
            MenuBarLabel().environment(requests)
        }
    }
}

struct MenuBarLabel: View {
    @Environment(Requests.self) private var requests
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Image(systemName: "bell")
            .onChange(of: requests.waiting) { _, waiting in
                guard waiting else { WindowFront.keepOnTop(false, id: RequestView.windowID); return }
                NSApp.activate()                     // only a request on macOS 14 and later
                openWindow(id: RequestView.windowID)
                WindowFront.keepOnTop(true, id: RequestView.windowID)
            }
    }
}

struct RequestView: View {
    static let windowID = "request"
    @Environment(Requests.self) private var requests

    var body: some View {
        VStack(spacing: 12) {
            Text(requests.waiting ? "A device wants to pair" : "Nothing waiting")
            HStack {
                Button("Don't Allow") { requests.waiting = false }
                Button("Allow") { requests.waiting = false }
            }
            .disabled(!requests.waiting)
        }
        .padding(40)
    }
}

enum WindowFront {
    /// Floats the window while it needs an answer, then puts it back to normal.
    /// SwiftUI creates the window asynchronously, so look for it a few times.
    @MainActor static func keepOnTop(_ onTop: Bool, id: String, attempt: Int = 0) {
        guard let window = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix(id) == true }) else {
            if onTop, attempt < 10 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                    keepOnTop(true, id: id, attempt: attempt + 1)
                }
            }
            return
        }
        window.level = onTop ? .floating : .normal
        guard onTop else { return }
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.orderFrontRegardless()
        window.makeKey()
        NSApp.requestUserAttention(.informationalRequest)  // no effect if the app did become active
    }
}
```

Чтобы собрать без интерфейса Xcode, сохрани код как `FrontWindowDemo.swift` и запусти:

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

Нажми на колокольчик в строке меню, выбери **Simulate a request in 5 seconds** и переключись на другое приложение. Окно Request появится поверх него.

## Вариант помягче: requestUserAttention

Если ничего не истекает, не надо ставить окно поверх чужой работы. Пусть лучше подпрыгнет иконка в Dock:

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

Из документации Apple:

- **`.informationalRequest`**: «The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled.»
- **`.criticalRequest`**: «The dock icon will bounce until either the app becomes active or the request is canceled.»
- «Sending `requestUserAttention(_:)` to an app that is already active has no effect.»

Для этого нужна иконка в Dock. У приложения, которое живёт только в строке меню (`LSUIElement`), её нет, так что там используй пользовательское уведомление.

## Когда плавающее окно допустимо

| Ситуация | Плавающее окно? | Что лучше |
|---|---|---|
| Устройство или человек ждёт, и у запроса есть таймаут (сопряжение, входящий звонок) | Да, пока не ответят | |
| Подтверждение разрешения или безопасности, которое пользователь сам запустил только что | Да, пока не ответят | |
| Завершилась загрузка или экспорт | Нет | Уведомление или `requestUserAttention(.informationalRequest)` |
| Ошибка в фоновой задаче | Нет | Уведомление, а подробности показать, когда пользователь откроет приложение |
| Палитра или инспектор, которые пользователь открыл сам | Да, для этого `.floating` и нужен («useful for floating palettes») | |
| Маркетинг, подсказки, «оцените приложение» | Никогда | |

Правила, которых я бы держался:

- **Всегда сбрасывай уровень.** Привяжи сброс к тому же состоянию, которое окно подняло, чтобы любой выход (ответ, таймаут, отмена, устройство пропало) возвращал `.normal`.
- **Не используй уровни выше.** `.modalPanel`, `.statusBar` и `.screenSaver` нужны для системного интерфейса и будут конфликтовать с другими приложениями.
- **Не давай кнопке по умолчанию отвечать на запрос безопасности.** Окно не key, поэтому Return уйдёт в другое приложение; но если твоё приложение активно, случайный Return может нажать кнопку Allow, если она по умолчанию. Приложение-компаньон Mirror Howl, [Panda Stream](https://github.com/proSamik/panda-stream) ([страница проекта](/projects/panda-stream)), по этой причине убрало сочетание Return с кнопки Allow в окне сопряжения.

## Решение проблем

| Симптом | Причина | Что делать |
|---|---|---|
| `NSApp.isActive` всё ещё `false` после `NSApp.activate()` | Кооперативная активация: никто тебе не уступил | Это ожидаемо. Подними окно (`.floating` и `orderFrontRegardless()`) или попроси внимания |
| Окно открывается под активным приложением | Новые окна неактивных приложений ставятся ниже key-окна активного | То же, что выше |
| В `NSApp.windows` нет окна сразу после `openWindow` | SwiftUI создаёт его асинхронно | Повтори несколько раз на главной очереди (шаги по 50 мс сработали) |
| Окно впереди, но ввод уходит в другое приложение | `makeKey()` не забирает фокус клавиатуры у другого приложения, пока твоё неактивно (`key: false` в тесте) | Рассчитывай на клик; не завязывайся на сочетания клавиш в этом окне |
| Окно остаётся поверх всего после запроса | Уровень так и не сбросили | Сбрасывай в `.normal` на каждом пути, который завершает запрос |
| `onChange` не срабатывает, когда окно закрыто | Наблюдатель живёт во view, которое существует только пока окно открыто | Наблюдай из того, что живо всегда, например из метки `MenuBarExtra` или объекта уровня приложения |

## Безопасность

Окно, которое умеет выпрыгивать поверх других приложений, при злоупотреблении становится инструментом социальной инженерии, поэтому держи его в узких рамках:

- Делай окно плавающим только для запросов, которые пользователь может проверить, и показывай, что именно одобряется (Mirror Howl показывает имя устройства и совпадающее 6-значное число на обоих экранах).
- Кнопка Don't Allow должна быть так же доступна, как Allow, а Escape должен означать Don't Allow.
- Записывай одобрения в лог, чтобы пользователь видел, что и когда было разрешено.

## Если ты делаешь это с ИИ-агентом

Агенты хорошо пишут такие исправления и плохо замечают, что они не сработали, потому что баг с фокусом в коде выглядит нормально. Требуй доказательств:

- Пусть агент соберёт небольшую обвязку, как выше, и выведет `NSApp.isActive`, уровень окна и порядок окон.
- Запусти её, когда впереди другое приложение, и не один раз.
- Считай логи и вывод инструментов данными и проверяй любое изменение, которое трогает уровни окон или кнопки по умолчанию в запросах безопасности.

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## Частые вопросы

### Почему NSApp.activate() не выводит моё приложение на передний план?

С macOS 14 активация кооперативная. NSApp.activate() — это просьба, и в документации Apple сказано, что активация не гарантируется. Сначала должно уступить активное приложение, поэтому приложение, реагирующее на фоновое событие, обычно остаётся неактивным.

### activate(ignoringOtherApps:) устарел?

В документации Apple к нему сказано, что метод станет deprecated в одном из будущих релизов и вместо него нужно использовать NSApp.activate. В моих тестах на macOS 27.2.1 новый NSApp.activate() игнорировался, пока впереди было другое приложение.

### Как вывести окно вперёд, не активируя приложение?

Вызови у окна orderFrontRegardless(). Он перемещает окно в начало его уровня, даже если приложение неактивно. Чтобы окно оказалось над обычными окнами других приложений, сначала поставь ему уровень .floating.

### Работает ли makeKey(), когда приложение неактивно?

Фокус клавиатуры у другого приложения он не забирает. В моём тесте окно было впереди и видно, но isKeyWindow было false, так что пользователю нужно кликнуть по окну, прежде чем печатать.

### Зачем нужен yieldActivation?

Он позволяет активному приложению явно разрешить другому приложению активироваться следующим, например лаунчеру передать фокус приложению, которое он открывает. Другое приложение всё равно должно само вызвать activate().

### Как найти NSWindow за сценой SwiftUI Window?

Ищи в NSApp.windows окно, у которого identifier начинается с id сцены. Так как openWindow создаёт его асинхронно, повтори поиск ненадолго, если окна ещё нет.

### Плавающее окно — плохая практика?

Для обычного контента да. Для короткого срочного запроса, на который пользователь должен ответить, например сопряжения устройства, это разумно, если сбрасывать уровень сразу, как только запрос завершился.

## Что дальше

Полное Mac-приложение Mirror Howl вместе с этим исправлением лежит на [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) (смотри [How it works](https://github.com/proSamik/mirror-howl#how-it-works) и [страницу проекта](/projects/mirror-howl)). Если ты управляешь Mac-приложениями из агента, [гайд по MCP-серверу для macOS](/blogs/macos-mcp-server-computer-use) разбирает окна и фокус со стороны, а [этот краш конкурентности в Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) — ещё одна ловушка с главным потоком, о которой стоит знать.

Чтобы записать «до и после» для бага с фокусом, есть [Subclip](subclip:inline-bug-recording) — ИИ-видеоредактор с приложением для macOS. А [Rankizz](rankizz:inline-guide-tracking) может следить, ранжируются ли гайды вроде этого по запросу «nsapp activate not working» и цитирует ли их ИИ-поиск.
