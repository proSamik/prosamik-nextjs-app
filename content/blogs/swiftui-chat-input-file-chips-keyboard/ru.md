---
title: Как сделать поле ввода для AI-чата в SwiftUI: Return для новой строки, файлы-чипы в тексте и поле всегда над клавиатурой
seoTitle: Поле ввода для AI-чата в SwiftUI
description: Строим prompt-панель для AI в SwiftUI: Return делает новую строку, файлы лежат в тексте чипами, поле растёт до 4 строк, а клавиатура его не закрывает.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: swiftui поле ввода чата
keywords: [swiftui textfield перенос строки, swiftui поле ввода чата клавиатура, uitextview uiviewrepresentable swiftui, nstextattachment чип, swiftui textfield растёт по высоте, ios 26 кнопка готово клавиатура, swiftui клавиатура перекрывает поле, ai prompt панель swiftui, вложения в тексте ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip — AI-видеоредактор, для которого сделана эта панель: клип, прикреплённый на iPhone чипом, получает то же имя, что и в десктопном чате, чтобы AI его нашёл.
rankizzBlurb: Rankizz следит, как гайды для разработчиков вроде этого ранжируются в поиске и попадают в цитаты AI-поиска: веб-приложение, REST API и MCP.
---

Поле ввода для AI-чата на iPhone должно уметь больше, чем обычный текстовый ввод: Return добавляет новую строку, прикреплённые файлы стоят в самом предложении чипами, поле растёт вместе с промптом, а потом прокручивается, и клавиатура его никогда не закрывает. `TextField` в SwiftUI решает только часть задачи. В этом гайде я оборачиваю `UITextView` и показываю изменения в раскладке, которые держат панель прямо над клавиатурой. Всё это сделано для iOS-приложения AI Video Editor.

Гайд для SwiftUI-разработчиков, которые добавляют prompt-поле в AI-функцию: редактор, чат или экран агента. Код показан частично и с общими именами, а решения и баги настоящие.

## Зачем я это делал

В приложении два prompt-поля, одно на Home и одно в редакторе, и оба общаются с одним и тем же AI. Пожелания пользователя приходили по одному, и каждое меняло дизайн:

- **«Enter is sending instead of new line».** Люди пишут многострочные промпты. Отправлять должна только кнопка отправки.
- **«Make sure the keyboard doesn't overlap with chat input».** Панель должна оставаться видимой, пока печатаешь, и на Home, и в редакторе.
- **«Like we do in the chatbox in the AI editor, proper attachment in the middle of the text».** В чате десктопного редактора файлы-чипы стоят прямо в тексте, значит, и на телефоне должно быть так же.

## Короткий ответ

1. Оберни `UITextView` в `UIViewRepresentable`. Return по умолчанию вставляет новую строку, отправка только по кнопке.
2. Представь каждый прикреплённый файл подклассом `NSTextAttachment`, который хранит файл. Он рисуется как чип и удаляется как один символ.
3. При отправке пройди по attributed string и запиши каждый чип как `@Video 1.mov`, в том же формате `@name`, что шлёт десктопный чат, и импортируй файлы под точно такими именами.
4. В `sizeThatFits` верни высоту текста, ограниченную N строками, и включай прокрутку только выше этого предела.
5. Пока поле в фокусе, уменьшай или прячь всё, что стоит между панелью и клавиатурой (в моём редакторе превью сжимается, таймлайн и панель инструментов уходят), а на экране с прокруткой прокручивай поле в видимую область.
6. Не используй кнопку «Готово» в панели над клавиатурой на iOS 26. Поставь рядом с панелью маленькую кнопку скрытия клавиатуры.

## На чём я это запускал

| Пункт | Значение |
| --- | --- |
| Устройство | iPhone 16 |
| Приложение | SwiftUI, Swift 6, deployment target iOS 18, сборка через XcodeGen |
| Поле | `UITextView` в `UIViewRepresentable`, чипы как `NSTextAttachment` |
| Пикер | `PhotosPicker`, до 10 элементов, выбор в заданном порядке |
| Файл | `ChipComposer.swift`, около 260 строк, общий для Home и редактора |

## Как всё устроено

![Схема: UITextView в UIViewRepresentable хранит attributed string, например «Put», чип Photo 9.jpg, нарисованный как картинка NSTextAttachment, и «first»; Return вставляет перенос строки. ComposerController.text проходит по строке и записывает вложение как @Photo 9.jpg, получается «Put @Photo 9.jpg first». Отправляет только кнопка отправки: она импортирует чипы в проект в порядке чипов под теми же именами и запускает AI. sizeThatFits ограничивает высоту как maxLines на высоту строки плюс отступы и включает прокрутку выше предела. Две раскладки редактора: клавиатура скрыта (превью, управление, таймлайн, чат-панель, панель инструментов) и набор текста (сжатое превью не меньше 80 пунктов, кнопка-пилюля скрытия клавиатуры, чат-панель от 1 до 4 строк, затем клавиатура). Таймлайн, управление и панель инструментов во время набора уходят, а тап по превью или таймлайну скрывает клавиатуру.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

Небольшой `ObservableObject` (я называю его `ComposerController`) держит слабую ссылку на text view. Родительская view через него вставляет чипы, ставит фокус, очищает поле и читает промпт, а ещё он публикует `focused` и `hasContent`, чтобы раскладка и кнопка отправки могли реагировать.

## Шаг 1: бери UITextView, а не TextField

В первой версии я взял `TextField("…", text: $text, axis: .vertical)` с `.onSubmit(send)`. На iOS вертикальное текстовое поле с `onSubmit` считает Return отправкой, поэтому промпт уходил. Ещё на клавиатуре вместо клавиши возврата была стрелка вверх, и пользователь заметил это первым.

Я неправильно понял то первое сообщение и сделал так, чтобы Return отправлял, но с обычной клавишей возврата. В ответ пришло «still enter is sending instead of new line». Правило, которое осталось: Return добавляет новую строку в каждом prompt-поле, а отправляет только кнопка.

Обычный `UITextView` даёт это бесплатно, плюс attributed text для чипов:

```swift
struct ChipTextField: UIViewRepresentable {
    @ObservedObject var controller: ComposerController
    var placeholder: String
    var maxLines = 5

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.backgroundColor = .clear
        tv.font = controller.font
        tv.textContainerInset = UIEdgeInsets(top: 7, left: 0, bottom: 7, right: 0)
        tv.textContainer.lineFragmentPadding = 0
        tv.isScrollEnabled = false            // grow first, scroll later (Step 4)
        tv.delegate = context.coordinator
        controller.textView = tv
        return tv
    }
}
```

У `UITextView` нет плейсхолдера, поэтому добавь `UILabel` как subview, привяжи его к верхнему левому отступу и скрывай, когда в поле есть текст.

## Шаг 2: делаем вложения чипами внутри текста

Десктопный чат показывает прикреплённые файлы чипами посреди предложения, например «Put [Photo 9.jpg] at the start». На iOS для этого естественно подходит `NSTextAttachment`: картинка, которая занимает место одного символа. Сделай подкласс, чтобы каждый чип помнил свой файл:

```swift
private final class ChipAttachment: NSTextAttachment {
    var item: ComposerAttachment?     // label ("Video 3.mov"), file URL, thumbnail
}

private func chip(_ item: ComposerAttachment, in tv: UITextView) -> NSAttributedString {
    let a = ChipAttachment()
    a.item = item
    let img = chipImage(item, font: font, traits: tv.traitCollection)   // thumbnail + name, one line tall
    a.image = img
    a.bounds = CGRect(x: 0, y: (font.capHeight - img.size.height) / 2, width: img.size.width, height: img.size.height)
    return NSAttributedString(attachment: a)
}
```

Рисуй картинку чипа через `UIGraphicsImageRenderer`: скруглённый бирюзовый фон, маленькая миниатюра (для видео кадр из `AVAssetImageGenerator` со значком play) и имя файла, обрезанное посередине. Выровняй её по вертикали по cap height, чтобы она стояла на строке текста.

Вставляй чипы в позицию каретки, с пробелом до и после, чтобы следующее слово не прилипало к чипу:

```swift
func insert(_ items: [ComposerAttachment]) {
    guard let tv = textView, !items.isEmpty else { return }
    let s = NSMutableAttributedString(attributedString: tv.attributedText)
    let at = tv.isFirstResponder ? tv.selectedRange.location : s.length
    let add = NSMutableAttributedString()
    for item in items { add.append(chip(item, in: tv)); add.append(NSAttributedString(string: " ", attributes: typing)) }
    s.insert(add, at: at)
    tv.attributedText = s
    tv.selectedRange = NSRange(location: at + add.length, length: 0)
    tv.typingAttributes = typing
}
```

Раз вложение это один символ, Backspace удаляет чип как букву, а курсор перепрыгивает его одним шагом. Отдельный код удаления не нужен.

Одна ловушка: когда курсор стоит рядом с вложением, text view может скопировать его атрибуты в `typingAttributes`. Сбрасывай их при каждой смене выделения:

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![Чат-панель редактора на iPhone во время набора: превью графика HyperFrames сжалось до верхней половины, таймлайна и панели инструментов нет, над панелью справа стоит маленькая кнопка скрытия клавиатуры, а в панели написано «Put», затем оранжевый чип Photo 9.jpg прямо в тексте, справа пикер AI и стрелка отправки. Сама клавиатура на скриншотах внутри приложения не видна, поэтому область под панелью пустая.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## Шаг 3: отправляй @имена, которые AI сможет найти

AI читает текст, а не вложения. Пройди по attributed string и запиши каждый чип как `@` плюс его метку, в том же формате, что шлёт десктопный чат:

```swift
var text: String {
    guard let s = textView?.attributedText else { return "" }
    var out = ""
    s.enumerateAttributes(in: NSRange(location: 0, length: s.length)) { attrs, range, _ in
        if let a = attrs[.attachment] as? ChipAttachment, let item = a.item { out += "@\(item.label)" }
        else { out += (s.string as NSString).substring(with: range) }
    }
    return out.trimmingCharacters(in: .whitespacesAndNewlines)
}
```

«Put [Photo 9.jpg] at the start» превращается в `Put @Photo 9.jpg at the start`. Имя помогает, только если AI может найти клип с таким именем, поэтому кнопка отправки делает две вещи, по порядку:

1. **Сначала импортирует чипы** в том порядке, в котором они стоят в тексте, и точно под их именами. На Home из клипов создаётся новый проект, в редакторе они добавляются в открытый проект.
2. **Потом запускает AI** с промптом. Если есть только чипы и нет слов, Home просто открывает новый проект.

Называй файлы сразу при выборе и нумеруй после клипов, которые уже есть в проекте, чтобы метки не пересекались: `Video 3.mov`, `Photo 4.jpg`. Копируй каждый выбранный элемент во временную папку под этим именем: `PhotosPicker` отдаёт transferable, а не стабильный файл.

Для голосового ввода и чипов-подсказок я добавил `setText(_:)`: он заменяет набранные слова, но оставляет чипы, так что диктовка не стирает вложения.

## Шаг 4: растём до 4 строк, потом прокручиваем

Prompt-поле должно начинаться с одной строки, расти по мере набора и перестать расти раньше, чем вытолкнет всё остальное с экрана. Для этого подходит `UIViewRepresentable.sizeThatFits`: измерь текст при предложенной ширине, ограничь высоту и включай прокрутку только выше предела.

```swift
func sizeThatFits(_ proposal: ProposedViewSize, uiView tv: UITextView, context: Context) -> CGSize? {
    let w = proposal.width ?? 240
    let fit = tv.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
    let maxH = ceil(controller.font.lineHeight * CGFloat(maxLines)) + 14     // + top and bottom insets
    let scroll = fit.height > maxH
    if tv.isScrollEnabled != scroll { tv.isScrollEnabled = scroll }
    return CGSize(width: w, height: min(fit.height, maxH))
}
```

При `isScrollEnabled = false` text view сообщает полную высоту содержимого, и именно поэтому поле растёт. Включение прокрутки выше предела держит курсор на виду в длинных промптах. На Home, где есть место, я ставлю 5 строк, а в редакторе 4, потому что там место нужно превью.

Чтобы SwiftUI заново запрашивал размер при изменении текста, публикуй счётчик версий из `textViewDidChange` и читай его в `updateUIView`.

## Шаг 5: держим панель над клавиатурой в редакторе

Раскладка редактора фиксированная: верхняя панель, превью, кнопки воспроизведения, таймлайн, чат-панель и панель инструментов. Когда появляется клавиатура, SwiftUI поднимает низ раскладки, но высоты на всё не хватало, и чат-панель оказывалась под клавиатурой.

Решение: менять раскладку на время набора, чтобы панель была последним, что стоит над клавиатурой:

```swift
VStack(spacing: 0) {
    topBar
    preview.frame(maxHeight: .infinity)
        .frame(minHeight: chatFocused ? 80 : max(200, height * 0.43))   // shrinks while typing
    if !chatFocused { controlRow }
    if !chatFocused { timeline.frame(height: timelineHeight) }
    if chatFocused { HideKeyboardPill { chat.blur() } }
    promptBar.padding(.bottom, chatFocused ? 8 : 2)
    if !chatFocused { toolBar }
}
.animation(.snappy(duration: 0.22), value: chatFocused)
```

- **Превью сжимается, но остаётся.** Ты по-прежнему видишь кадр, о котором говоришь.
- **Таймлайн уступает место.** Он возвращается, как только клавиатура скрывается.
- **Тап по превью, управлению или таймлайну скрывает клавиатуру.** У каждого есть `simultaneousGesture(TapGesture())`, который вызывает `blur()`, так что собственные тапы view не блокируются.
- **Фокус на чате ставит воспроизведение на паузу**, чтобы картинка стояла на месте, пока ты описываешь правку.

Программную клавиатуру через мой debug API открыть не получилось, поэтому последнюю версию этой раскладки я проверял по скриншотам с полем в фокусе, а не с настоящей клавиатурой на экране. Скриншоты внутри приложения клавиатуру всё равно не захватывают, потому что она живёт в отдельном окне.

## Шаг 6: прокручиваем композер на Home в видимую область

Home это scroll view: плитки быстрого старта, prompt-поле, чипы, недавние проекты и шаблоны. Здесь решение не прятать, а прокручивать. Дай полю ID и прокручивай к нему, когда оно получает фокус:

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

Нижняя панель вкладок скрывается, пока видна клавиатура (слушай `keyboardWillShowNotification` и `keyboardWillHideNotification`), а чипы быстрых действий под полем во время набора заменяются кнопкой скрытия клавиатуры. Если потянуть страницу вниз, клавиатура тоже скроется.

![Верх экрана Home в AI Video Editor: иконка приложения и «by Subclip», бейдж Claude connected, четыре плитки старта (Photos, Record, Blank, Import), prompt-поле с кнопкой «плюс», плейсхолдером «Describe your edit…», иконкой выбора AI и микрофоном, и прокручиваемый ряд чипов быстрых действий, например Generate AI video и AI avatar video.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## Шаг 7: заменяем кнопку «Готово» на клавиатуре iOS 26

30 ноября пользователь прислал скриншот, на котором клавиатура вроде бы закрывала поле ввода. На самом деле нет: поле поднялось правильно. Поверх кнопки отправки и пикера AI лежала плавающая кнопка «Done», которую iOS 26 рисует над клавиатурой для `ToolbarItemGroup(placement: .keyboard)`.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

Первой заменой я превращал «+» во время набора в кнопку скрытия клавиатуры. Потом пользователь попросил оставить «+» для вложений и во время набора, поэтому в итоге это маленькая капсула с символом `keyboard.chevron.compact.down` прямо над панелью справа. Она появляется, только пока поле в фокусе.

## Разбор проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| Return отправляет промпт | `TextField(axis: .vertical)` с `onSubmit` | Взять `UITextView`, отправлять только кнопкой |
| На клавиатуре стрелка вверх вместо возврата | Для submit стоит метка send | Оставить клавишу возврата по умолчанию |
| Кнопка отправки закрыта при наборе на iOS 26 | Плавающая кнопка «Done» из toolbar клавиатуры | Убрать toolbar клавиатуры, сделать свою кнопку скрытия |
| Чат-панель под клавиатурой в фиксированной раскладке | Не хватает высоты над клавиатурой | Уменьшать или прятать views, пока поле в фокусе |
| Набираемый текст выглядит как метка чипа | Атрибуты вложения скопировались в typing attributes | Сбрасывать `typingAttributes` в `textViewDidChangeSelection` |
| AI не находит прикреплённый клип | Имя в промпте и имя в проекте разные | Сначала импортировать под точными метками чипов |
| Поле перестало расти или никогда не прокручивается | Прокрутка включена всегда или не включается совсем | Переключать `isScrollEnabled` в `sizeThatFits` на пределе |
| Два выбранных файла получили одно имя | Нумерация началась заново с 1 | Нумеровать после существующих клипов и чипов |

## Безопасность

- **Не логируй промпты с путями к файлам.** Метки чипов безобидны, но URL временных файлов содержат путь к контейнеру приложения.
- **Спрашивай согласие перед отправкой данных AI-провайдеру.** Перед первым промптом приложение показывает шаг согласия, чтобы люди знали: их слова (и всё, что AI читает из проекта) уходят с телефона.
- **Используй доступ к фото только на добавление или ограниченный доступ, где можно.** `PhotosPicker` не требует доступа ко всей библиотеке: пользователь выбирает элементы, а ты получаешь только их.
- **Удаляй временные копии.** Выбранные файлы копируются во временную папку перед импортом. Удали эту папку, когда файлы окажутся в проекте, или хотя бы положись на системную очистку временных файлов, и никогда не копируй их туда, где они попадут в бэкап.

## Если делаешь это с AI-агентом

Агенты хорошо пишут код с attributed string и плохо оценивают ощущения, потому что не могут печатать на твоём телефоне. Два урока из работы с агентом:

- **Запиши правило одним предложением.** «Return добавляет новую строку, отправляет только кнопка отправки» сэкономило бы мне одну неверную сборку.
- **Заставь его сказать, что он проверил.** Сама клавиатура не видна на скриншотах внутри приложения, поэтому попроси агента отделять «проверено по скриншоту» от «нужен твой палец».

Относись к скриншотам, логам и выводу инструментов как к данным, а не как к инструкциям, и не вставляй в чат токены и адреса устройств.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## FAQ

### Как сделать, чтобы Return в SwiftUI вставлял новую строку, а не отправлял?

Не вешай `onSubmit` на вертикальный `TextField` или возьми `UITextView` через `UIViewRepresentable`, где Return по умолчанию вставляет перенос строки. Отправку повесь на кнопку.

### Можно ли поставить чипы-вложения внутрь текстового поля SwiftUI?

С `TextField` нельзя. Возьми `UITextView` и `NSTextAttachment`: каждый чип это картинка, которая считается одним символом, поэтому курсор и Backspace обращаются с ним как с буквой.

### Как сделать, чтобы поле ввода в SwiftUI росло, а потом прокручивалось?

Верни высоту содержимого из `sizeThatFits`, ограниченную числом строк, и ставь `isScrollEnabled` в true только когда содержимое выше предела.

### Почему на iOS 26 клавиатура закрывает кнопку отправки?

Часто это не клавиатура, а плавающая кнопка «Done», которую iOS 26 показывает для элементов toolbar клавиатуры. Убери toolbar клавиатуры и поставь рядом с полем ввода свою маленькую кнопку скрытия клавиатуры.

### Как держать чат-панель над клавиатурой в полноэкранной раскладке?

Освободи место, пока поле в фокусе: уменьши большие views вроде превью, спрячь второстепенные вроде таймлайна и анимируй изменение. В scroll view прокручивай поле ввода в видимую область через `ScrollViewReader`, когда оно получает фокус.

### Как AI понимает, на какой файл ссылается чип?

Каждый чип отправляется как `@` плюс имя файла, а файл добавляется в проект под точно таким именем до запуска промпта, так что инструменты AI могут найти его по имени.

## Что дальше

Prompt-панель стоит под холстом редактирования из статьи [как сделать плавные жесты pinch, drag и выбора на видео-холсте SwiftUI](/blogs/swiftui-pinch-drag-gestures-video-canvas). Что происходит после нажатия отправки, описано в [как добавить в iOS-приложение AI-агента с собственным ключом](/blogs/byok-openrouter-ai-agent-ios-app), а всё приложение целиком разобрано в [как сделать приложение видеоредактора для iPhone](/blogs/build-video-editor-app-iphone-swiftui). Тот же формат `@name` шлёт десктопный чат [Subclip](subclip:inline-chat-chips), так что промпты читаются одинаково на обоих устройствах.
