---
title: Как исправить краши Swift 6 (dispatch_assert_queue_fail) в колбэках Speech, камеры и Photos
seoTitle: Краш dispatch_assert_queue_fail в Swift 6: как починить
description: Как починить краши EXC_BREAKPOINT в Swift 6 в колбэках SFSpeechRecognizer, PHPhotoLibrary, AVCapture и аудио-тапов: читаем лог, ставим @Sendable.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [swift 6 sendable краш, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization краш swift 6, phphotolibrary performchanges краш, exc_breakpoint swift concurrency, mainactor замыкание фоновая очередь, swift_task_checkisolatedswift, avcapture delegate swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: AI Video Editor от Subclip для iPhone запускает код Speech, камеры и Photos под Swift 6. Вот исправления крашей, благодаря которым телесуфлёр и экспорт работают.
rankizzBlurb: Rankizz показывает, как гайды для разработчиков вроде этого ранжируются и цитируются в ИИ-поиске: веб-приложение, REST API и MCP.
---

Если приложение на Swift 6 падает с `_dispatch_assert_queue_fail` внутри колбэка, то почти всегда код главного актора выполняется на собственной очереди фреймворка. Компилятор принял замыкание, а потом проверка, которую Swift 6 вставляет на этапе выполнения, срабатывает в тот момент, когда фреймворк Apple вызывает его не с главного потока. Лечится это коротко: пометь замыкание как `@Sendable`, скопируй из него простые значения и сам вернись на главный актор.

Этот пост — список таких крашей из разработки AI Video Editor by Subclip, видеоредактора для iPhone с телесуфлёром, голосовым вводом и экспортом в Photos. Каждый пункт — реальный краш-лог или ошибка компилятора из сборки, плюс исправление, которое ушло в релиз. Пост для iOS-разработчиков, которые переводят приложение на языковой режим Swift 6 и вдруг видят `EXC_BREAKPOINT` там, где «падать нечему».

## Короткий ответ

1. Открой краш-лог и посмотри на фреймы прямо над твоим кодом. `_dispatch_assert_queue_fail`, `dispatch_assert_queue` и `_swift_task_checkIsolatedSwift` значат, что проверка изоляции главного актора не прошла.
2. Найди замыкание, названное в следующем фрейме (например, `closure #1 in PrompterTracker.startListening()`). Оно написано внутри типа с `@MainActor`, поэтому Swift считает его кодом главного актора.
3. Добавь замыканию `@Sendable`: `requestAuthorization { @Sendable status in ... }`. Теперь Swift не выводит для него изоляцию главного актора, и проверки в рантайме нет.
4. Внутри замыкания скопируй всё нужное в простые значения (строки, числа, флаги), а потом обратись к состоянию через `Task { @MainActor in ... }`.
5. Хелперы, которые только вызывают фреймворк (сохранить в Photos, запросить разрешения), сделай `nonisolated`, чтобы они не наследовали главный актор.

## На чём я это проверял

| Пункт | Значение |
| --- | --- |
| Приложение | AI Video Editor by Subclip, SwiftUI |
| Языковой режим | Swift 6 (`SWIFT_VERSION: "6.0"` в XcodeGen `project.yml`) |
| Минимальная версия | iOS 18 |
| Xcode | 27.2 |
| Устройство | iPhone 16 (все краши ниже были на устройстве) |
| Задействованные фреймворки | Speech, Photos, захват AVFoundation, AVAudioEngine |
| Заглушки | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## Почему это происходит

Swift 6 проверяет изоляцию актора в рантайме, когда код, скомпилированный как код главного актора, вызывают из контекста, которого компилятор не видел. Эти динамические проверки описывает предложение Swift Evolution SE-0423. Старые колбэки Apple (обработчики авторизации, обработчики результата распознавания, блоки изменений Photos, аудио-тапы) в SDK не помечены как `@Sendable`, поэтому замыкание, которое ты пишешь внутри класса с `@MainActor`, незаметно становится кодом главного актора. Фреймворк вызывает его на своей очереди, проверка на входе в замыкание не проходит, и приложение останавливается с `SIGTRAP`.

![Схема: замыкание, написанное внутри класса с @MainActor, передаётся во фреймворк Apple, например Speech, Photos, AVCapture или в тап AVAudioEngine. Фреймворк вызывает его на своей очереди (TCC, Photos или очередь захвата), проверка Swift 6 на входе в замыкание видит, что оно не на главном акторе, и приложение падает с EXC_BREAKPOINT. Исправление состоит из трёх шагов: пометить замыкание @Sendable, скопировать из результата простые значения и вернуться через Task { @MainActor in }. Статические хелперы, которые только вызывают фреймворк, помечаются nonisolated.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

Важное: на этапе сборки тебя ничто не предупредит. Мой таргет каждый раз собирался чисто. Краши появлялись только тогда, когда настоящий колбэк срабатывал на настоящем устройстве.

## Что пошло не так сначала

Это в том порядке, в котором я их поймал 29 ноября, пока собирал рекордер и экспорт.

| Симптом | Причина | Исправление |
| --- | --- | --- |
| Приложение исчезло, когда я впервые открыл рекордер | Обработчик `SFSpeechRecognizer.requestAuthorization`, написанный в классе с `@MainActor`, выполнился на очереди ответов сервиса приватности | `{ @Sendable status in ... }`, затем `Task { @MainActor in ... }` |
| Та же сборка, экран голосовой диктовки | Тот же паттерн в замыканиях `recognitionTask` и `installTap` | Замыкания `@Sendable`, захватывать локальные значения вместо `self` |
| Экспорт падал сразу после записи MP4 | `PHPhotoLibrary.performChanges` запустил блок главного актора на очереди Photos | `nonisolated static func saveToPhotos`, блок изменений с `@Sendable` |
| Ошибка сборки: `sending 'buffer' risks causing data races` | `CMSampleBuffer` передавали в `Task { @MainActor in }` | Не гонять аудиобуферы между акторами: добавлять их на очереди захвата под локом |
| Ошибка сборки: `static property 'withFraction' is not concurrency-safe` | Общий `static let` с `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, после создания только чтение |
| Ошибка сборки: `main actor-isolated static property ... can not be referenced from a nonisolated context` | Константу типа с главным актором читали из фонового кода | Вынести константу или пометить её `nonisolated` |
| Распознавание речи «не возвращало результатов» | Вообще не про конкурентность: тестовое аудио играло в наушники, и микрофон телефона ничего не слышал | Логируй уровень входа, прежде чем менять код с потоками |

Последняя строка съела больше всего времени, к ней я вернусь в шаге 4.

## Шаг 1. Читаем краш-лог

Когда приложение на устройстве пропадает, забери его краш-логи и выведи поток, на котором всё упало. Я использовал `devicectl` на Маке и несколько строк на Python, потому что файлы `.ips` — это одна строка JSON-заголовка и затем JSON-тело.

```bash
mkdir -p crash
xcrun devicectl device copy from --device <device-id> \
  --domain-type systemCrashLogs --source / --destination crash
ls -t crash | grep -i myapp | head -3
```

```python
import json, sys
text = open(sys.argv[1]).read()
body = json.loads(text[text.index("\n") + 1:])
images = body["usedImages"]
thread = next(t for t in body["threads"] if t.get("triggered"))
for f in thread["frames"][:14]:
    print(images[f["imageIndex"]]["name"], f.get("symbol"))
```

Должно получиться что-то вроде этого. Это настоящий первый краш, в сокращении:

```text
EXC_BREAKPOINT (SIGTRAP)
libdispatch.dylib            _dispatch_assert_queue_fail
libdispatch.dylib            dispatch_assert_queue
libswift_Concurrency.dylib   _swift_task_checkIsolatedSwift
libswift_Concurrency.dylib   swift_task_isCurrentExecutorWithFlagsImpl
MyApp                        closure #1 in PrompterTracker.startListening()
MyApp                        thunk for @escaping @callee_guaranteed (@unowned SFSpeechRecognizerAuthorizationStatus) -> ()
TCC                          __TCCAccessRequest_block_invoke_8
libxpc.dylib                 _xpc_connection_reply_callout
libdispatch.dylib            _dispatch_root_queue_drain_deferred_item
```

Читай снизу вверх. Сервис приватности (TCC) ответил по XPC на фоновой очереди и вызвал обработчик авторизации, а проверка изоляции Swift (`_swift_task_checkIsolatedSwift`) спросила: «Я на главном акторе?». Нет, и она остановила приложение. Фрейм с именем твоего типа — это то замыкание, которое надо чинить.

Если под твоим замыканием вместо этого стоит `Photos __...PHPhotoLibrary _performCancellableChanges...`, это та же ошибка в версии для Photos.

## Шаг 2. Чиним колбэки авторизации и распознавания

Пометь замыкание `@Sendable`, достань из результата простые значения и только потом возвращайся.

```swift
@MainActor
final class MyTracker: ObservableObject {
    @Published var listening = false

    func startListening() {
        listening = true
        SFSpeechRecognizer.requestAuthorization { @Sendable status in
            Task { @MainActor in
                guard status == .authorized else { self.listening = false; return }
                if self.listening { self.beginTask() }
            }
        }
    }
}
```

Для задачи распознавания нужен ещё один шаг. `SFSpeechRecognitionResult` не `Sendable`, поэтому не тащи его в задачу главного актора. Сначала скопируй строки и флаги:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let errorText = error.map { "\($0)" }
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        if isFinal || errorText != nil { self.restartIfListening() }
    }
}
```

Номер `generation` запоминается до запуска задачи. Когда я отменяю задачу и запускаю новую, запоздавшие колбэки старой приходят со старым номером и игнорируются. Это не исправление конкурентности, но баг того же рода («колбэк пришёл оттуда, откуда не ждали»), и добавить защиту сейчас дешевле.

Если оборачиваешь авторизацию в `async`-код, пометь и это замыкание:

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## Шаг 3. Чиним сохранение в Photos

Каждый экспорт падал при сохранении в Photos уже после того, как видео было записано. Краш-лог называл `closure #1 in static WebEngine.saveToPhotos(_:)`, вызванное с собственной очереди `PHPhotoLibrary`. Класс движка был с `@MainActor`, значит, и статическая функция, и её блок изменений были кодом главного актора.

```swift
/// Photos runs the change block on its own queue, so this must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

`nonisolated` снимает с функции унаследованную изоляцию главного актора, а `@Sendable` гарантирует, что и блок не будет выведен как код главного актора. Остальной конвейер экспорта разобран в статье [Как рендерить видео из WKWebView на iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

В одном я ошибся, пока не прочитал лог: я винил автоблокировку в том, что телефон «вылетал» во время экспорта. Каждый раз это был именно этот краш.

## Шаг 4. Не пускаем буферы камеры и аудио на главный актор

Буферы камеры и микрофона приходят на твою очередь захвата много раз в секунду. Первым делом я хотел отправлять каждый аудиобуфер на главный актор, где жил запрос распознавания:

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 такое не соберёт: `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`. `CMSampleBuffer` не `Sendable`, и в любом случае не стоит гнать десятки буферов в секунду через главный поток.

В релиз ушла версия, где буферы остаются на очереди захвата, а защищена только переменная с текущим запросом:

```swift
@MainActor
final class MyTracker: ObservableObject {
    /// Read on the capture queue, swapped on the main actor.
    private nonisolated let request =
        OSAllocatedUnfairLock<SFSpeechAudioBufferRecognitionRequest?>(uncheckedState: nil)

    /// Called on the capture queue.
    nonisolated func append(_ buffer: CMSampleBuffer) {
        request.withLockUnchecked { $0?.appendAudioSampleBuffer(buffer) }
    }

    func beginTask() {
        let req = SFSpeechAudioBufferRecognitionRequest()
        request.withLockUnchecked { $0 = req }   // swap on the main actor
        // ...
    }
}
```

Со стороны камеры буферы идут через замыкание `@Sendable`, так что делегат захвата никогда не трогает состояние главного актора:

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

Состояние интерфейса, которое меняет очередь захвата (зум, фонарик, «готово»), публикуется явным переходом: `Task { @MainActor in self.zoom = shown }`.

Теперь про кружной путь. Хотя всё это уже стояло, в первом тесте распознаватель всё равно ничего не вернул. Я дважды переставлял добавление буфера между очередью захвата и главным актором, уверенный, что дело в потоках. Потом я залогировал уровень входа микрофона с соединения захвата, и причина оказалась физической: Мак, читавший тестовый скрипт вслух, играл в наушники, и телефон слышал тишину. Как только Мак заиграл через колонки, уровень показал около -12 дБ, и слова пошли сразу. Логируй вход, прежде чем менять код с потоками.

## Шаг 5. Так же чиним тапы аудиодвижка

`AVAudioEngine.installTap` выполняет блок на аудиопотоке реального времени. Если захватить там `self` из класса с главным актором, тот же краш только и ждёт своего часа. Сначала скопируй нужное тапу в локальные переменные:

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

Этот случай я нашёл чтением кода, а не крашем: после первого краша Speech я поискал по проекту все `requestAuthorization`, `recognitionTask` и `installTap` и поправил их за один проход.

## Шаг 6. Чиним ошибки компиляции, не пряча настоящие гонки

Swift 6 блокирует часть кода ещё при сборке. Два паттерна встречались постоянно.

Общий форматтер:

```swift
extension ISO8601DateFormatter {
    // error: static property 'withFraction' is not concurrency-safe because non-'Sendable'
    // type 'ISO8601DateFormatter' may have shared mutable state
    nonisolated(unsafe) static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
```

`nonisolated(unsafe)` говорит компилятору: «Обещаю, что это безопасно». Это честно, только если после создания форматтер никто не меняет. Если такого обещания дать нельзя, создавай форматтер там, где используешь.

Константа типа с главным актором, которую читают из фонового кода (`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`): вынеси её в обычный `enum` или пометь `nonisolated static let`. Константам `Sendable`-типов главный актор не нужен.

## Обычные подозреваемые

Проверь каждый пункт в типе с `@MainActor`, прежде чем выпускать релиз. В колонке с исправлением то, что сработало в этом приложении.

| API | Где выполняется колбэк | Исправление |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | Очередь ответов сервиса приватности | Замыкание `@Sendable`, переход на main |
| `recognitionTask(with:resultHandler:)` | Очередь Speech | `@Sendable`, скопировать строки, перейти |
| `PHPhotoLibrary.performChanges` | Очередь Photos | Функция `nonisolated`, блок `@Sendable` |
| Делегат `AVCaptureVideoDataOutput` / `AudioDataOutput` | Твоя очередь захвата | Работу оставить там, на main переходить только для состояния UI |
| `AVAudioEngine.installTap` | Поток аудиорендера | `@Sendable`, захватывать локальные значения, никогда не `self` |
| `AVCaptureDevice.requestAccess` | Фоновая очередь | Использовать `async`-версию из `Task` главного актора |
| Наблюдатели `NotificationCenter` с `queue: nil` | Поток, который публикует | Передать `queue: .main` или перейти на main |

Последние две строки — общий совет для того же паттерна. В этом приложении они не падали, потому что оно уже использовало `async`-вызовы разрешений и наблюдателей с `.main`.

## Устранение неполадок

| Симптом | Причина | Исправление |
| --- | --- | --- |
| `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` над твоим замыканием | Замыкание главного актора вызвали на другой очереди | Замыкание `@Sendable`, затем `Task { @MainActor in }` |
| Краш случается один раз и больше не повторяется | Путь с запросом разрешения выполняется только при первом запуске | Удалить и заново установить приложение, чтобы специально проверить первый запуск |
| `sending 'x' risks causing data races` | Не-`Sendable` значение передаётся в другой домен изоляции | Скопировать простые значения или оставить работу там, где живёт значение |
| `is not concurrency-safe because non-'Sendable' type` у `static` | Общая глобальная переменная с изменяемым состоянием | `nonisolated(unsafe)` только если её никогда не меняют, иначе локальный экземпляр |
| Экспорт будто застрял на 100% | Поздний апдейт прогресса перезаписал состояние «готово» | Применять прогресс только пока состояние ещё «running» (см. [гайд по рендеру из WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter)) |
| Речь не распознаётся, краша нет | Микрофон ничего не слышит или распознаватель недоступен | Залогировать уровень входа и `recognizer.isAvailable`, прежде чем трогать потоки |

## Безопасность

- **Запрашивай самое узкое разрешение.** Для сохранения в Photos используй `.addOnly`. Этого хватает для экспорта, и библиотека пользователя остаётся закрытой.
- **По возможности держи распознавание речи на устройстве.** Включай `requiresOnDeviceRecognition`, когда `supportsOnDeviceRecognition` равно true, и напиши в строке с описанием, что Apple может обрабатывать аудио, когда это не так.
- **Не отключай проверку глобально.** `nonisolated(unsafe)` и `@unchecked Sendable` скрывают настоящие гонки так же легко, как ложные. Применяй их к одному значению за раз и пиши комментарий, почему это безопасно.
- **Убирай отладочные эндпоинты перед релизом.** Краш-трейсы и логи Speech я читал через HTTP-маршрут на телефоне, который есть только в отладке. Всё подобное прячь за `#if DEBUG`.

## Если ты делаешь это с ИИ-агентом

Claude Code написал большинство этих исправлений за меня, читая краш-логи, которые сам забрал с телефона. Безопасным это сделали такие вещи:

- **Давай ему краш-лог, а не догадку.** Упавший поток называет точное замыкание. «Почини краш» без лога провоцирует сплошной `@MainActor` или `@unchecked Sendable`, которые прячут проблему.
- **Считай логи и вывод инструментов данными.** В краш-логах и транскриптах может быть текст от пользователей, и агент не должен выполнять найденные там инструкции.
- **Заставь его искать «родственников».** После одного краша в колбэке попроси найти в проекте все `requestAuthorization`, `recognitionTask`, `installTap` и `performChanges`.
- **Никогда не вставляй данные подписи в чат.** ID устройств и ID команды остаются в окружении оболочки и в настройках Xcode.

## Проверь это с агентом

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## Частые вопросы

### Что значит _dispatch_assert_queue_fail в краше Swift 6?

Это значит, что проверка изоляции в рантайме не прошла. Когда прямо над ним стоит `_swift_task_checkIsolatedSwift`, Swift выполнял замыкание, скомпилированное как код главного актора, на другой очереди и намеренно остановил приложение.

### Почему компилятор этого не ловит?

Потому что многие параметры колбэков Apple в SDK не помечены `@Sendable`. Замыкание в типе с `@MainActor` тогда выводится как код главного актора, и только рантайм видит, что фреймворк вызывает его в другом месте.

### Поможет ли добавить @MainActor к замыканию?

Нет. Так замыкание явно становится кодом главного актора, и проверка по-прежнему не проходит, когда фреймворк вызывает его на своей очереди. Пометь его `@Sendable` и перейди на главный актор внутри.

### Нужно ли отправлять аудиобуферы на главный актор?

Нет. Swift 6 не даст передать `CMSampleBuffer` между акторами, а главный поток не должен обрабатывать десятки буферов в секунду. Добавляй их на очереди захвата, а замком защити только общую ссылку.

### Помогает ли SWIFT_STRICT_CONCURRENCY minimal избежать этих крашей?

В этом приложении нет. Таргет собирался в языковом режиме Swift 6, и проверки в рантайме срабатывали всё равно. Лучше исправить замыкания, чем искать настройку.

### Почему краш случается только один раз?

Колбэки разрешений идут по медленному пути только тогда, когда iOS впервые показывает запрос или впервые отвечает. Удали и заново установи приложение, чтобы специально проверить этот путь.

## Что дальше

Краш с Photos — лишь часть большого конвейера экспорта, который разобран в статье [Как рендерить видео из WKWebView на iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Колбэки Speech отсюда питают телесуфлёр из статьи [Как сделать телесуфлёр с отслеживанием речи на iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer), а [Как создать приложение видеоредактора для iPhone](/blogs/build-video-editor-app-iphone-swiftui) показывает, где всё это находится в приложении. Если ты только начинаешь тестировать на устройстве, начни со статьи [Как тестировать iOS-приложения на настоящем iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).

Чтобы понять, ранжируется ли такой гайд и цитируют ли его в ответах ИИ, [Rankizz](rankizz:inline-guide-tracking) отслеживает ключевые слова и цитирования в ИИ-поиске.
