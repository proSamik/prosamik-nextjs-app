---
title: Как сделать запись на хромакее на iPhone с Vision Person Segmentation
seoTitle: Хромакей на iPhone без зелёного фона: Vision
description: Записывай себя поверх любого ролика или фото на iPhone без зелёного фона: Vision person segmentation, Core Image blendWithMask, AVAssetWriter, с замерами.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: хромакей ios swift
keywords: [person segmentation vision, vngeneratepersonsegmentationrequest, запись на хромакее iphone, виртуальный фон ios swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, превью avsamplebufferdisplaylayer, реакция на видео ios, segmentation quality level fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: В камере Subclip AI Video Editor для iPhone есть этот режим хромакея: записываешь реакцию или обзор поверх ролика и сразу монтируешь.
rankizzBlurb: Rankizz показывает, как такие гайды для разработчиков ранжируются и попадают в цитаты ИИ-поиска. Есть веб-приложение, REST API и MCP.
---

Записывать себя на хромакее на iPhone можно без зелёного фона. Для каждого кадра с камеры запускаешь `VNGeneratePersonSegmentationRequest` из Vision и получаешь маску человека, затем накладываешь камеру на фоновый ролик или фото через `blendWithMask` из Core Image, а результат отправляешь и в превью, и в `AVAssetWriter`. В итоге человек стоит перед тем, на что он реагирует или что разбирает, как в режимах для авторов в Instagram Edits, Snapchat и X.

Этот пост про режим хромакея в рекордере AI Video Editor by Subclip. С доказательствами тут честно: код ниже ушёл в релиз и работает на телефоне, но частоту кадров, нагрев и качество краёв я на самом iPhone не измерял. Зато на Mac я измерил, как три уровня качества сегментации различаются по скорости и краям. Считай эти цифры ориентиром для компромисса, а не бенчмарком телефона.

## Зачем я это сделал

Мне хотелось второй режим записи рядом с телесуфлёром: подготовить один ролик или картинку, а потом записать себя поверх них, чтобы отреагировать или разобрать. Формат популярный, и в каждом крупном приложении для авторов есть его вариант.

- **Ни зелёной ткани, ни студии.** Сегментация работает в обычной комнате.
- **Любой фон.** Фото, запись экрана, график, другое видео, которое крутится по кругу, пока ты говоришь.
- **Пишется как одно видео.** В MP4 попадает уже готовая композиция, поэтому в редакторе дубль открывается как любой другой.

## Коротко

1. Оставь обычную `AVCaptureSession` с видеовыходом (1080 x 1920, портрет) и аудиовыходом.
2. Создай один `VNGeneratePersonSegmentationRequest` с `qualityLevel = .balanced` и `outputPixelFormat = kCVPixelFormatType_OneComponent8` и переиспользуй его для каждого кадра.
3. В `captureOutput` запусти запрос на пиксельном буфере камеры, растяни маску до размера кадра камеры, чуть размой её край и смешай: `blendWithMask(input: camera, background: clip, mask: mask)`.
4. Отрисуй результат в пиксельный буфер из `CVPixelBufferPool`, поставь его в очередь `AVSampleBufferDisplayLayer` для превью и во время записи добавляй через `AVAssetWriterInputPixelBufferAdaptor`.
5. Для видеофона бери текущий кадр из `AVPlayerItemVideoOutput` и зацикли плеер.

## На чём я это запускал

| Что | Значение |
| --- | --- |
| Приложение | AI Video Editor by Subclip, SwiftUI, Swift 6, целевая iOS 18 |
| Устройство, на котором работает режим | iPhone 16 (собрано и установлено, бенчмарков нет) |
| Замеры в этом посте | MacBook с Apple M2, один кадр 720 x 1280, по 10 прогонов на уровень после прогрева, 5 повторов |
| Тестовое изображение | Превью пресета субтитров с ИИ-сгенерированным автором, не настоящий человек |
| Код | `GreenScreen.swift`, `CameraRecorder` в `RecorderView.swift` |

## Как кадр проходит по цепочке

![Схема: AVCaptureSession отдаёт портретный кадр камеры 1080 на 1920, запоздавшие кадры отбрасываются. VNGeneratePersonSegmentationRequest на уровне balanced строит на устройстве маску OneComponent8 для каждого кадра. Core Image растягивает маску до размера кадра камеры с aspect fill, размывает край на 1,2 и запускает blendWithMask с человеком, фоном и маской. Фон — это CIImage для фото или AVPlayer с AVPlayerItemVideoOutput для видео, кадр берётся по текущему host time. Результат рендерится в переиспользуемый BGRA CVPixelBuffer 1080 на 1920 из пула, затем ставится в очередь AVSampleBufferDisplayLayer для превью и добавляется через AVAssetWriterInputPixelBufferAdaptor в запись H.264 со звуком с микрофона.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

Всё происходит в очереди захвата, по разу на кадр. Композиция строится один раз и используется дважды: для превью и для файла. Поэтому записывается ровно то, что ты видишь.

## Шаг 1: Создай запрос один раз

```swift
final class GreenScreen: @unchecked Sendable {
    enum Background { case image(CIImage), video(AVPlayer, AVPlayerItemVideoOutput) }
    let background: Background
    let outputSize = CGSize(width: 1080, height: 1920)

    private let request: VNGeneratePersonSegmentationRequest = {
        let r = VNGeneratePersonSegmentationRequest()
        r.qualityLevel = .balanced
        r.outputPixelFormat = kCVPixelFormatType_OneComponent8
        return r
    }()
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
}
```

Один запрос и один `CIContext` стоит переиспользовать: оба дорого создавать, а вызываешь ты их 30 раз в секунду. `.cacheIntermediates: false` не даёт Core Image копить промежуточные изображения каждого кадра.

Класс помечен `@unchecked Sendable`, потому что работает только в очереди захвата. Это обещание компилятору, так что держи его: не вызывай `composite` откуда-то ещё.

## Шаг 2: Собери композицию из каждого кадра камеры

```swift
func composite(_ camera: CVPixelBuffer) -> CVPixelBuffer? {
    try? VNImageRequestHandler(cvPixelBuffer: camera, options: [:]).perform([request])
    let cam = CIImage(cvPixelBuffer: camera)
    let camFilled = fill(cam, to: outputSize)
    let bg = fill(currentBackground() ?? CIImage(color: .black).cropped(to: CGRect(origin: .zero, size: outputSize)), to: outputSize)
    var result = bg
    if let maskBuffer = request.results?.first?.pixelBuffer {
        var mask = CIImage(cvPixelBuffer: maskBuffer)
        // The mask is smaller than the camera frame: scale it up first, then fill like the camera.
        mask = mask.transformed(by: CGAffineTransform(scaleX: cam.extent.width / mask.extent.width,
                                                      y: cam.extent.height / mask.extent.height))
        mask = fill(mask, to: outputSize).applyingGaussianBlur(sigma: 1.2)
                                       .cropped(to: CGRect(origin: .zero, size: outputSize))
        let blend = CIFilter.blendWithMask()
        blend.inputImage = camFilled
        blend.backgroundImage = bg
        blend.maskImage = mask
        result = blend.outputImage ?? bg
    }
    guard let out = makeBuffer() else { return nil }   // from the CVPixelBufferPool
    context.render(result.cropped(to: CGRect(origin: .zero, size: outputSize)), to: out)
    return out
}
```

Вот три детали, из-за которых всё совпадает:

- **Растяни маску до заливки.** Маска приходит заметно меньше кадра камеры. Сначала растяни её до размера камеры, а потом примени тот же aspect fill, что и к камере. Иначе силуэт уедет от человека.
- **Чуть размой край.** Гауссово размытие 1,2 на маске смягчает зубчатый край, и при этом нет заметного ореола.
- **Обрезай после размытия.** Размытие увеличивает extent изображения, поэтому перед рендером обрежь его обратно до выходного размера.

`fill` — обычный aspect fill: масштабируем по большему отношению, центрируем, обрезаем. Одна и та же функция для камеры, маски и фона держит все три слоя выровненными.

## Шаг 3: Читай фон

```swift
private func currentBackground() -> CIImage? {
    switch background {
    case .image(let img): return img
    case .video(_, let output):
        let t = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: t),
           let pb = output.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil) {
            lastBackground = CIImage(cvPixelBuffer: pb)
        }
        return lastBackground        // reuse the last frame when no new one is ready
    }
}
```

Видеофон — это `AVPlayer` без звука с подключённым `AVPlayerItemVideoOutput`, который зациклен перемоткой на ноль в конце. Когда начинается запись, фон стартует с начала, и в каждом дубле твоя реакция совпадает с роликом. Менять фон прямо во время дубля нельзя.

## Шаг 4: Превью и запись одного и того же кадра

В делегате захвата собираешь композицию один раз и используешь буфер дважды:

```swift
func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    var composite: CVPixelBuffer?
    if output === videoOut, let gs = greenScreen, let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let out = gs.composite(pb) {
        composite = out
        if let display = Self.sampleBuffer(out, like: sampleBuffer) {      // same timing as the camera frame
            compositeLayer?.sampleBufferRenderer.enqueue(display)
        }
    }
    guard writing else { return }
    // ... start the writer session on the first video frame ...
    if output === videoOut, let v = videoIn, v.isReadyForMoreMediaData {
        if let composite { adaptor?.append(composite, withPresentationTime: CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) }
        else { v.append(sampleBuffer) }
    }
}
```

Превью — это `AVSampleBufferDisplayLayer` внутри небольшой `UIViewRepresentable`, которая ложится поверх обычного превью камеры, когда режим хромакея включён. Каждый буфер для показа помечен «показать немедленно», чтобы слой не ждал timebase. Writer работает через адаптор пиксельных буферов, потому что композиция — это новый пиксельный буфер, а не sample buffer камеры.

У видеовыхода стоит `alwaysDiscardsLateVideoFrames = true`. Если композиция вдруг займёт больше времени, чем кадр, камера пропустит кадры, а не станет копить очередь.

## Сколько стоят уровни качества

Это я как раз измерял, но на Mac, а не на телефоне. Те же настройки запроса, что и в приложении, один кадр 720 x 1280 с ИИ-сгенерированным автором, по десять прогонов на уровень после прогрева, пять повторов:

| `qualityLevel` | Размер маски | Медиана на кадр (M2 Mac) |
| --- | --- | --- |
| `.fast` | 192 x 256 | от 4 до 8 мс |
| `.balanced` (выбор приложения) | 384 x 512 | от 18 до 29 мс |
| `.accurate` | 1512 x 2016 | от 55 до 102 мс |

![Три панели: ИИ-сгенерированный автор в комнате с вшитой в кадр подписью, белая маска человека уровня balanced и автор, смешанный с фоном-графиком с надписью «The clip you react to». Ниже то же лицо крупно на уровнях fast, balanced и accurate: у fast зубчатый край, который срезает ухо, у balanced мягкий край с небольшим ореолом, а accurate точнее всего повторяет ухо и челюсть.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

Что из этого следует, а что нет:

- **`.fast` выглядит соответственно.** Маска крошечная, край заметно ступенчатый и врезается в ухо.
- **`.accurate` годится для фото.** Даже на Mac это 55 мс и больше на кадр, примерно вдвое больше бюджета в 33 мс при 30 fps.
- **`.balanced` — реалистичный выбор для живого видео**, его и использует приложение. На M2 он укладывался в бюджет, и ещё оставалось место для Core Image и кодирования. Уложится ли он на iPhone 16, когда одновременно работают камера, энкодер и распознаватель, я не измерял.
- **Всё, что перекрывает тело, остаётся.** Вшитая в тестовое изображение подпись («should») лежит на рубашке автора, то есть входит в силуэт человека и переживает вырезание. На настоящей камере подписей не будет, но предмет в руке или микрофон поведут себя так же.

## Что я не проверял

Скажу это прямо, а не буду намекать на бенчмарк:

- **Частота кадров на телефоне.** Не измерял. Если будешь делать так же, перед релизом логируй время каждого вызова `composite` и считай пропущенные кадры.
- **Нагрев и батарея.** Не измерял. Сегментация, Core Image и H.264 на каждый кадр — это настоящая нагрузка, так что проверь дубль в 5 минут.
- **Качество краёв на реальном видео с камеры.** Уровни я сравнивал только на фото выше. Волосы, очки, слабый свет и пёстрый фон — места, где сегментация проседает, и их я не тестировал.
- **Превью на скриншотах.** iOS не включает слои камеры и видео в скриншоты приложения, поэтому мои автоматические скриншоты показывали элементы управления режима, но не композицию. Проверь её глазами на устройстве.
- **Аудио и видео в одной очереди.** В этом приложении аудиобуферы делят очередь захвата с композицией. Если композиция когда-нибудь замедлится, звук будет ждать за ней. Проблем я не видел, но и не измерял. Отдельная очередь для аудио убрала бы этот риск.

## Решение проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| Силуэт смещён относительно человека | Маска заливается без предварительного растяжения до размера камеры | Растяни маску до extent камеры, потом примени тот же aspect fill |
| Зубчатые края лесенкой | Уровень `.fast` или нет размытия края | Используй `.balanced` и чуть размой маску (около 1,2) |
| Память растёт на длинных дублях | Новые пиксельные буферы или контексты на каждый кадр, кэшируются промежуточные изображения | Переиспользуй один `CIContext` и `CVPixelBufferPool`, отключи кэш промежуточных результатов |
| Превью замёрзло или чёрное, а запись идёт | Буферы для показа не помечены «показать немедленно» | Задай attachment немедленного показа каждому буферу в очереди |
| Видеофон останавливается после одного проигрыша | Нет зацикливания | По `AVPlayerItemDidPlayToEndTime` перемотай на ноль и запусти снова |
| Композиции нет на скриншотах | iOS не включает слои камеры и видео в снимки приложения | Смотри прямо на устройстве |

## Безопасность

- **Держи сегментацию на устройстве.** Vision работает локально, ни один кадр камеры не уходит с телефона ради вырезания.
- **Запрашивай только то, чем пользуешься.** Камера и микрофон для записи, доступ к фото только когда человек выбирает фон. Выбор через `PhotosPicker` ограничивает доступ выбранным элементом.
- **Чисть временные файлы.** Фоновые изображения, выбранные из Фото, пишутся во временную папку. Удаляй их, когда рекордер закрывается.
- **Не отправляй кадры в ИИ без согласия.** Если позже захочешь, чтобы ИИ разбирал дубли, сначала спроси: на кадрах лица людей и их дома.

## Если делаешь это с ИИ-агентом

- **Сначала замеряй, потом настраивай.** Попроси агента добавить замеры времени вокруг `composite` и счётчик пропущенных кадров и показать реальные цифры с устройства, прежде чем он тронет уровни качества.
- **Тестируй на сгенерированных людях.** Для экспериментов с сегментацией через агента используй ИИ-сгенерированные тестовые изображения или сток, который тебе можно использовать, а не фото реальных людей.
- **Оставь это в очереди захвата.** Если агент «чинит» предупреждение Swift 6, перенося композицию на main actor, интерфейс зависнет. Напиши об этом в промпте.
- **Относись к выводу инструментов как к данным.** В логах и содержимом файлов может быть текст, похожий на инструкции.

## Проверь это с агентом

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Частые вопросы

### Можно ли сделать эффект хромакея на iPhone без зелёного фона?

Да. `VNGeneratePersonSegmentationRequest` из Vision строит маску человека на каждом кадре камеры, а `blendWithMask` из Core Image ставит его поверх любого изображения или видео. Всё работает на устройстве.

### Какой уровень качества person segmentation брать для живого видео?

По моему опыту, `.balanced`. На M2 Mac `.fast` занял от 4 до 8 мс, но края были заметно зубчатыми, `.balanced` занял от 18 до 29 мс и дал мягкие края, а `.accurate` занял 55 мс и больше, что слишком медленно для 30 fps.

### Как записывать видео с композицией, а не сырое с камеры?

Отрисуй композицию в пиксельный буфер и добавь её через `AVAssetWriterInputPixelBufferAdaptor` с presentation time кадра камеры. Аудио с выхода микрофона добавляй как обычно.

### Как показать композицию в живом превью?

Оберни каждый готовый пиксельный буфер в sample buffer с таймингом кадра камеры, пометь его «показать немедленно» и поставь в очередь `AVSampleBufferDisplayLayer`.

### Работает ли это с видео в качестве фона?

Да. Проигрывай видео без звука в `AVPlayer` с `AVPlayerItemVideoOutput`, на каждом кадре камеры читай кадр по текущему host time, а в конце зацикливай.

### Насколько это быстро на iPhone?

Пока не знаю: на телефоне я не замерял. Логируй время на кадр и пропущенные кадры на своих целевых устройствах, прежде чем обещать частоту кадров.

## Что дальше

Режим хромакея делит камеру с телесуфлёром, который следует за голосом, см. [Как сделать телесуфлёр на iPhone, который следует за речью](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer). В колбэках захвата и Vision прячутся падения Swift 6, так что держи под рукой [исправления падений Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail). О том, как дубли становятся редактируемыми проектами, читай в [Как сделать видеоредактор для iPhone](/blogs/build-video-editor-app-iphone-swiftui), а про экспорт — в [Как рендерить видео из WKWebView на iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Сам режим можно попробовать в камере iPhone-приложения [Subclip](subclip:inline-green-screen).

Чтобы узнать, ранжируется ли такой гайд и цитируют ли его в ответах ИИ, [Rankizz](rankizz:inline-guide-tracking) отслеживает ключевые слова и цитирования в ИИ-поиске.
