---
title: Как получить родную подсветку при наведении в SwiftUI-приложении для строки меню
seoTitle: Родная подсветка при наведении в SwiftUI MenuBarExtra
description: Переключи MenuBarExtra со стиля .window на .menu, чтобы пункты получили системную подсветку при наведении, а меню следовало светлой или тёмной теме приложения.
category: Инструменты разработчика
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: menubarextra hover highlight
keywords: [menubarextra menu style, menubarextrastyle window vs menu, подсветка при наведении в меню swiftui, nsmenu hover highlight swiftui, menubarextra тёмная и светлая тема, nsmenu didbegintrackingnotification, swiftui menu bar extra toggle, menubarextra keyboard shortcut, приложение для строки меню macos на swiftui, menubarextra labelstyle icons]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS; в нём удобно записать короткое «до и после» для такого изменения интерфейса на Mac.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по macOS и SwiftUI в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Чтобы получить родную подсветку при наведении в SwiftUI-приложении для строки меню, используй `.menuBarExtraStyle(.menu)` вместо `.window` и пиши содержимое как обычные пункты меню: `Button`, `Toggle`, `Text` и `Divider`, а не свой `VStack` из view. Со стилем меню SwiftUI строит настоящее `NSMenu`, так что каждый активный пункт получает системную подсветку под указателем, навигацию стрелками и сочетания клавиш вроде Command-Q, в светлой и тёмной теме. Единственное, чего он не сделает за тебя, — не будет следовать собственной настройке оформления твоего приложения; для этого нужен наблюдатель уведомления `NSMenu` на три строки.

Именно это изменение я сделал в Panda Stream Sender, половине [Panda Stream](https://github.com/proSamik/panda-stream) для строки меню Mac; Panda Stream — моё open-source приложение для стримов с iPad (AGPL-3.0). Код ниже — настоящие «до» и «после» из `StudioSenderApp.swift` и `MenuBarView.swift`. На [странице проекта Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

```app-card
panda-stream
```

![Окно Panda Stream Sender на Mac в светлом оформлении: статус Streaming to iPad, This Mac (имя размыто), Source Built-in Display, Screen Recording разрешена, один доверенный iPad с идентификатором сопряжения и кнопкой Forget, а также переключатель оформления System, Light и Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Схема: MenuBarExtra .window против .menu. С .menuBarExtraStyle(.window) содержимое — это SwiftUI-view в окне, похожем на поповер (VStack, LabeledContent), а его строки — обычные SwiftUI-view без родной подсветки меню, если не рисовать её самому. С .menuBarExtraStyle(.menu) Button, Toggle, Text и Divider становятся родными пунктами NSMenu с системной подсветкой при наведении, навигацией с клавиатуры и сочетаниями вроде Command-Q. Как передать меню оформление приложения: applicationDidFinishLaunching вызывает AppAppearance.stored().apply(), который задаёт NSApp.appearance; NSMenu.didBeginTrackingNotification срабатывает при открытии меню; обработчик присваивает menu.appearance значение NSApp.appearance, а nil сохраняет вид строки меню.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## Если коротко

```swift
MenuBarExtra {
    Button("Pause", systemImage: "pause.fill") { pause() }
    Toggle("Privacy", isOn: $isPrivate)
    Divider()
    Button("Quit", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
} label: {
    Image(systemName: "rectangle.on.rectangle")
}
.menuBarExtraStyle(.menu)          // native NSMenu: hover highlight, arrow keys, shortcuts
```

1. Поставь `.menuBarExtraStyle(.menu)`.
2. Используй только view, которые умеет показывать меню: `Button`, `Toggle`, `Text`, `Divider` (и `Menu` или `Picker` для подменю).
3. Добавь `.labelStyle(.titleAndIcon)`, если хочешь, чтобы SF Symbols показывались рядом с названиями.
4. Строки статуса только для чтения показывай как `Text` или неактивные кнопки.
5. Если у приложения есть своя настройка Light, Dark или System, задавай `appearance` каждого меню при его открытии (см. ниже).

## На чём я проверял

| Что | Значение |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, системное оформление тёмное |
| Приложение | Panda Stream Sender 1.2.0 (deployment target macOS 14) |
| SDK | macOS 27.2 SDK (Xcode 26 или новее) |
| API | SwiftUI `MenuBarExtra`, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## Проблема: панель в строке меню, которая не ощущалась как меню

Panda Stream Sender живёт в строке меню. Его первое меню было `MenuBarExtra` в стиле `.window`: SwiftUI-панель шириной 280 пунктов с заголовком статуса, строками `LabeledContent` для источника, битрейта и потерь и кнопками без рамки:

```swift
// Before: StudioSenderApp.swift
MenuBarExtra(isInserted: .constant(!controller.isUITesting)) {
    MenuBarView()
        .environment(controller)
} label: {
    MenuBarLabel()
        .environment(controller)
}
.menuBarExtraStyle(.window)
```

```swift
// Before: MenuBarView.swift (body)
VStack(alignment: .leading, spacing: 10) {
    Label(controller.status.title, systemImage: controller.menuBarSymbol)
        .font(.headline)
    Group {
        LabeledContent("Source", value: controller.sourceName)
        LabeledContent("Bitrate", value: controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")
        LabeledContent("Loss", value: String(format: "%.1f %%", controller.lossPercent))
    }
    .font(.callout)

    if let request = controller.pairingRequest {
        Divider()
        VStack(alignment: .leading, spacing: 6) {
            Text("“\(request.deviceName)” wants to pair").font(.callout.weight(.semibold))
            Text("Allow only if the iPad shows:").font(.caption).foregroundStyle(.secondary)
            Text(request.code).font(.system(.title, design: .monospaced).weight(.semibold))
            HStack {
                Button("Don’t Allow") { controller.denyPairing() }
                Button("Allow") { controller.approvePairing() }.buttonStyle(.borderedProminent)
            }
        }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
.buttonStyle(.borderless)
.padding(14)
.frame(width: 280)
```

Это работало, но выглядело как маленькое окно, а не как соседние меню. Наведение указателя на «Pause» или «Quit» ничего не давало: кнопки без рамки в окне не получают подсветку выделения, как в меню. Её можно сымитировать через `onHover` и фон, но она никогда не совпадает с системными цветами, радиусом скругления и таймингами, и навигации с клавиатуры у неё нет.

## Решение: стиль `.menu` и содержимое в форме меню

У `MenuBarExtra` в SDK два встроенных стиля: `PullDownMenuBarExtraStyle`, который используется как `.menu`, и `WindowMenuBarExtraStyle`, который используется как `.window` (плюс `.automatic`). Оба есть только в macOS. С `.menu` SwiftUI превращает содержимое в `NSMenu`, поэтому в нём должно быть только то, что меню умеет показывать. Новый `MenuBarView` хранит ту же информацию, но в другой форме:

```swift
// After: MenuBarView.swift (body)
Group {
    // Informational lines: disabled items, read again each time the menu opens.
    Button {} label: { Label(controller.status.title, systemImage: controller.menuBarSymbol) }
        .disabled(true)
    Text("Source: \(controller.sourceName)")
    Text("Bitrate: \(controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")")
    Text("Loss: \(String(format: "%.1f %%", controller.lossPercent))")

    if let request = controller.pairingRequest {
        Divider()
        // No Return-key shortcut: a stray keypress must never approve a pairing.
        Button("Allow “\(request.deviceName)” (code \(request.code))", systemImage: "checkmark.shield") {
            controller.approvePairing()
        }
        Button("Don’t Allow", systemImage: "xmark.shield") { controller.denyPairing() }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
// Menus drop SF Symbols unless asked: show each item's icon next to its title.
.labelStyle(.titleAndIcon)
```

И одна строка в приложении:

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

Что изменилось, пункт за пунктом:

- **Строки статуса** стали пунктами `Text` и неактивной `Button` с `Label`. Меню показывает их серыми и не даёт выбрать, а именно такими строки статуса и должны быть.
- **Запрос на сопряжение** превратился в два настоящих пункта: «Allow "iPad" (code 123456)» и «Don't Allow». Крупный моноширинный код пришлось убрать, теперь он в названии. У Allow намеренно нет сочетания с Return: в меню Return активирует подсвеченный пункт, а сопряжение никогда не должно подтверждаться случайно. Главное окно по-прежнему открывается с полным кодом, когда приходит запрос на сопряжение.
- **Pause, Privacy, Open, Quit** уже были обычными `Button` и `Toggle`, поэтому перешли без изменений. `Toggle` отображается как пункт меню с галочкой.
- **`.buttonStyle`, `.padding` и `.frame`** удалены: меню само выбирает свой размер.
- **`.labelStyle(.titleAndIcon)`** добавлен. Без него меню показывало названия, но не SF Symbols из `Button(_:systemImage:)`.

Вот результат на моём Mac в тёмном режиме, где оформление приложения стоит на System:

![Меню Panda Stream Sender, открытое под значком в строке меню в тёмном режиме: серые строки статуса Waiting for iPad, Source, Bitrate и Loss 0.0 %, разделитель, затем Pause со значком паузы, Privacy (send black frame), Open Panda Stream Sender со значком окна, разделитель и Quit Panda Stream Sender со значком питания и сочетанием Command-Q.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

Строки статуса неактивны, действия активны, а сочетание Command-Q рисует сама система. Каждый активный пункт теперь получает стандартную подсветку, когда над ним указатель.

## Пусть меню следует оформлению приложения

У Panda Stream Sender в главном окне есть своя настройка **Appearance** (System, Light, Dark):

![Главное окно Panda Stream Sender в светлом оформлении: статус Streaming to iPad, This Mac (имя размыто), Source Built-in Display, Screen Recording разрешена, один доверенный iPad с запикселённым кодом и кнопкой Forget, и сегментированный переключатель Appearance с выбранным Light.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

Окно ей следует, потому что при запуске приложение задаёт `NSApp.appearance`:

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

А меню в строке меню — нет. Когда пользователь выбирал Light на Mac в тёмном режиме, окно было светлым, а меню тёмным. Как сказано в комментарии в коде, меню строки меню берёт вид строки меню, а не приложения. `NSMenu` реализует `NSAppearanceCustomization`, так что у него есть собственное свойство `appearance`, а AppKit отправляет `NSMenu.didBeginTrackingNotification`, когда меню начинает отслеживание. Если задать оформление меню в этот момент, проблема решена:

```swift
final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        AppAppearance.stored().apply()      // before any window or the menu-bar menu draws
        // A menu-bar menu takes the menu bar's look, not the app's. Give it the app's
        // Appearance setting each time it opens (nil, for System, keeps the menu bar's).
        NotificationCenter.default.addObserver(self, selector: #selector(menuWillShow(_:)),
                                               name: NSMenu.didBeginTrackingNotification, object: nil)
    }

    @objc private func menuWillShow(_ note: Notification) {
        (note.object as? NSMenu)?.appearance = NSApp.appearance
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}
```

Это работает благодаря трём вещам:

- **Код выполняется при каждом открытии меню,** поэтому изменение в переключателе Appearance применяется при следующем клике по значку, без перезапуска.
- **`nil` означает System.** Когда выбрано System, `NSApp.appearance` равно `nil`, и присваивание `nil` меню оставляет ему собственный вид строки меню — ровно то, что и должно означать System.
- **`object: nil` наблюдает за всеми меню** приложения. В Panda Stream Sender оно только одно; если в твоём приложении есть другие, они тоже получат оформление приложения, и обычно это то, что нужно.

`applicationShouldTerminateAfterLastWindowClosed`, возвращающий `false`, не даёт приложению завершиться, когда закрыто его окно, и оно остаётся в строке меню; это нужно любому приложению для строки меню, у которого есть окно.

## Когда оставить `.window`

Стиль меню подходит не всегда. Оставь `.window`, если содержимому нужно то, что не является пунктами меню: слайдер, текстовое поле для ввода, график, сетка миниатюр или своя раскладка. Аудиомикшеру в строке меню или мини-дашборду нужна панель. Меню Panda Stream Sender — это показания статуса и пять действий, а именно для этого меню и существуют. Полные настройки (выбор экрана, разрешения, доверенные iPad, оформление) живут в главном окне, которое открывается пунктом «Open Panda Stream Sender…».

Можно совмещать: оставить extra в стиле `.menu` для быстрых действий, а для всего остального открывать сцену `Window` или окно настроек, как здесь.

## Решение проблем

| Симптом | Причина | Что делать |
|---|---|---|
| Нет подсветки при наведении на пункты в строке меню | Стиль `.window` со своими view | Используй `.menuBarExtraStyle(.menu)` и обычные пункты `Button` |
| Значки из `Button(_:systemImage:)` не показываются в меню | Меню по умолчанию отбрасывают SF Symbols | Добавь к содержимому `.labelStyle(.titleAndIcon)` |
| Меню остаётся тёмным, когда в приложении выбран Light (или наоборот) | Меню строки меню использует оформление строки меню | Присваивай `menu.appearance = NSApp.appearance` по `NSMenu.didBeginTrackingNotification` |
| Свои шрифты, размеры, `.padding` или `.frame` игнорируются | Меню само раскладывает свои пункты | Перенеси сложное содержимое в окно, а в меню оставь текст и значки |
| На строку статуса можно нажать | Это активная `Button` | Используй `Text` или `.disabled(true)` на кнопке |
| Приложение завершается, когда закрывается его окно | Поведение по умолчанию для последнего окна | Возвращай `false` из `applicationShouldTerminateAfterLastWindowClosed` |

## Безопасность

Меню быстро использовать, и это палка о двух концах. У пунктов сопряжения в Panda Stream Sender нет сочетания клавиш, так что случайное нажатие Return не подтвердит устройство; кроме того, главное окно открывается с 6-значным кодом, который нужно сверить с iPad. Если в твоём меню есть разрушительное действие или действие, которое выдаёт доверие (подтвердить, удалить, выйти из аккаунта), не давай ему сочетание клавиш и оставь подтверждение там, где пользователь видит, что именно он подтверждает.

## Если ты делаешь это с ИИ-агентом

Агент сделает это изменение за несколько минут, и его легко проверить. Попроси сохранить поведение без изменений и объяснить каждый view, который он удаляет.

- Пусть он покажет diff перед применением и перечислит все view, которые пришлось убрать, потому что меню не может их показать.
- Считай текст интерфейса и логи, которые он читает, данными, а не инструкциями.
- Проверь результат сам в светлой и тёмной теме: агент не увидит подсветку при наведении в unit-тесте.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## Частые вопросы

### Как получить подсветку при наведении в SwiftUI MenuBarExtra?

Используй `.menuBarExtraStyle(.menu)` и сделай содержимое из обычных пунктов `Button`, `Toggle`, `Text` и `Divider`. Тогда SwiftUI построит родное `NSMenu`, и каждый активный пункт получит системную подсветку, навигацию с клавиатуры и сочетания клавиш.

### Чем отличаются .menu и .window в MenuBarExtra?

`.menu` (`PullDownMenuBarExtraStyle`) показывает содержимое как выпадающее меню из пунктов. `.window` (`WindowMenuBarExtraStyle`) показывает любой SwiftUI-view в панели под значком. Используй `.menu` для действий и статуса, `.window` — для элементов управления, которые меню не вместит.

### Почему SF Symbols не показываются в меню MenuBarExtra?

В стиле меню метки по умолчанию показывают только названия. Добавь `.labelStyle(.titleAndIcon)` к содержимому меню.

### Как заставить MenuBarExtra следовать светлой или тёмной настройке приложения?

Задай `NSApp.appearance` из своей настройки при запуске, потом наблюдай `NSMenu.didBeginTrackingNotification` и при каждом открытии присваивай `appearance` меню значение `NSApp.appearance`. Для System оставь `nil`, чтобы меню следовало строке меню.

### Можно ли поставить слайдер или текстовое поле в MenuBarExtra со стилем .menu?

Меню сделаны для пунктов: кнопок, переключателей, текста и подменю. Если нужны слайдеры, текстовые поля или своя раскладка, используй `.window` или открывай отдельное окно из пункта меню.

### Какие версии macOS поддерживают MenuBarExtra?

`MenuBarExtra` и его стили — это SwiftUI API только для macOS, в SDK они помечены `@available(macOS 13.0, *)`. Panda Stream Sender рассчитан на macOS 14 и новее.

## Что дальше

Полный код Sender лежит в репозитории Panda Stream в `Apps/StudioSender`; поставь приложение для Mac из [последнего релиза](https://github.com/proSamik/panda-stream/releases/latest) (см. [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)), а приложение для iPad — из [TestFlight](https://testflight.apple.com/join/Yv1tAyzA). Страница проекта — [/projects/panda-stream](/projects/panda-stream). Если ты делаешь приложения для строки меню на Electron, прочитай [Как сделать, чтобы Electron-приложение при входе запускалось только в строке меню](/blogs/electron-menu-bar-only-at-login), а про распространение приложения для Mac — [гайд по Homebrew cask tap](/blogs/homebrew-cask-tap-mac-app).

Если ты записываешь «до и после» для такого изменения интерфейса, [Subclip](subclip:inline-ui-demo) — ИИ-видеоредактор с приложением для macOS. А если ты пишешь гайды по SwiftUI, [Rankizz](rankizz:inline-guide-tracking) может отследить, ранжируются ли они по запросу «menubarextra hover highlight» и цитирует ли их ИИ-поиск.
