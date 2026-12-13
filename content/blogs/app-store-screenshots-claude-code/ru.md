---
title: Как я сделал скриншоты App Store, шапку и видео для поиска с Claude Code
seoTitle: Скриншоты App Store, шапка и видео через Claude Code
description: Как Claude Code собрал 12 скриншотов App Store, шапку страницы и видео для поиска в Figma и HyperFrames, а потом загрузил их через UI или API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, генератор скриншотов app store, скриншоты app store claude code, шапка страницы app store, видео в результатах поиска app store, скриншоты app store через figma mcp, загрузка скриншотов app store connect api, размеры скриншотов app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip это AI-видеоредактор с приложением для macOS и MCP-инструментами: агент сам генерирует ИИ-руки, портреты и говорящие аватары для скриншотов и превью App Store.
rankizzBlurb: Rankizz отслеживает позиции по ключевым словам в App Store, а ещё то, как твои гайды ранжируются и цитируются в ИИ-поиске. Удобно проверить после выхода новой карточки.
---

Я дал Claude Code одну задачу: сделать всю карточку App Store для версии 2.0 моего iOS-приложения Viral Captions от [Subclip](subclip:inline-viral-captions). Это 6 скриншотов для iPhone, 6 для iPad, новая шапка страницы продукта и 5-секундное видео для результатов поиска, всё загружено в черновик 2.0. Агент сделал всё это за одну сессию в терминале: управлял Figma через MCP-сервер, снимал настоящие экраны приложения, генерировал ИИ-картинки и говорящий аватар, работал с ImageMagick, HyperFrames и App Store Connect API.

Здесь весь процесс по порядку, вместе с тем, что ломалось. Пост для инди-разработчиков, которым нужен «генератор скриншотов App Store» на их настоящем приложении, а не на шаблоне, и которые не против, чтобы кликал агент. Понадобятся Mac, Figma, Claude Code (или другой агент с поддержкой MCP) и аккаунт App Store Connect.

![Шесть готовых скриншотов App Store для iPhone, Viral Captions 2.0, в ряд на градиенте от белого к барвинковому. 1: логотип Subclip, «Add viral captions in one tap», где «in one tap» написано тёмно-синим рукописным шрифтом, и рука держит iPhone с мужчиной и субтитром «Dynamic Captions». 2: «12 caption styles that keep them watching» с сеткой Styles и выдвинутой карточкой Spotlight. 3: «Every word perfectly timed» с редактором, женщиной в горчичном свитере и выдвинутым таймлайном субтитров. 4: «Captions in 99 languages» с выдвинутыми чипами языков. 5: «Export in 1080p ready for every feed» с выдвинутой карточкой настроек экспорта (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos). 6: «Make it yours fonts and colors» с выдвинутыми строками цветов.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Схема: пайплайн из восьми шагов. 1 Референс, доски конкурентов, задаёт стиль для 2 Дизайн в Figma через Talk to Figma MCP, откуда слои идут в 3 Настоящие экраны из приложения, которые заполняют слой Screen для 4 Очистка, 9:41 и без цен. Вырезки для выносных карточек ведут к 5 ИИ-аватар и руки, слайды-обложки к 6 Шапка 3840x1646, тот же бренд к 7 Видео для поиска 1920x1280, 5 с, а файлы PNG и MP4 к 8 Загрузка, через UI или API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Если коротко

1. Собери в файле Figma 5–10 наборов скриншотов конкурентов и выбери один стиль, на который будешь ориентироваться.
2. Подключи Claude Code к Figma через MCP-сервер Talk to Figma и попроси собрать каждый слайд из отдельных слоёв: фон, экран, рамка устройства, выносная карточка, заголовок.
3. Сними настоящие экраны приложения на реальном устройстве. Для этого советую MCP-сервер [Mirror Howl](/projects/mirror-howl): агент сам открывает приложение, ходит по экранам и делает скриншоты. С отладочными аргументами запуска, которые сразу открывают нужный экран, это быстро.
4. Почисти каждый снимок: статус-бар с 9:41, никаких цен, тарифов и кредитов.
5. Сгенерируй людей и руки с помощью ИИ на чистом зелёном экране, потом вырежи зелёный, чтобы внутрь встал твой настоящий экран.
6. Собери шапку 3840x1646 и видео для результатов поиска 1920x1280 (HyperFrames, 5 с, бесшовный цикл).
7. Загрузи всё в App Store Connect перетаскиванием или через App Store Connect API: скриншоты через наборы скриншотов, шапку и видео для поиска через App Asset Library.

## Что я использовал

| Инструмент | Что он делал |
|---|---|
| Claude Code | Агент. Управлял всем, что ниже, из одной сессии в терминале |
| Talk to Figma MCP | Плагин Figma с открытым кодом плюс MCP-сервер на WebSocket. Собирал и правил каждый слайд в Figma |
| Mirror Howl MCP | Моё приложение для Mac и MCP-сервер для реальных экранов iPhone, iPad и Android: запуск, тапы, свайпы, скриншоты. Лучший способ снять настоящие экраны |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` для картинок с руками и планшетом, портрета автора и видео с говорящим аватаром |
| HyperFrames | HTML плюс GSAP, отрендеренные в MP4, для видео в результатах поиска |
| ImageMagick | Чистка статус-бара, обрезка, вырезание зелёного фона, сохранение в PNG без альфы |
| Ключ App Store Connect API | Ключ `.p8` в `~/.appstoreconnect/` вне репозитория, из него маленький Node-скрипт подписывает короткие JWT |

![Схема: один агент, три MCP-сервера и несколько CLI. В центре Claude Code в одной сессии терминала. Он обращается к Talk to Figma MCP (фреймы, текст, заливки картинками, клонирование, экспорт) для дизайна; к Mirror Howl MCP (launch_app, tap_element, swipe, screenshot) для настоящих экранов; к Subclip MCP (generate_ai_media для картинок и говорящего аватара) для ИИ-медиа; и к инструментам оболочки (ImageMagick, HyperFrames, App Store Connect API), чтобы править, рендерить и загружать.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## Шаг 1: выбери стиль-референс

Не придумывай стиль с нуля, начни с того, который уже работает. Я собрал доски со скриншотами конкурентов из App Store на странице Figma под названием Overview, со светлыми и тёмными секциями, и выбрал стиль Captions AI: градиент от белого к барвинковому, короткий заголовок сверху, телефон по центру и одна карточка, которая выдвигается из экрана.

Потом я записал правила, чтобы агент соблюдал их на каждом слайде:

- Градиент лежит за телефоном, никогда не перед ним.
- Заголовок Inter Regular в две строки: первая около 135–139 px, вторая около 110 px на слайде шириной 1290 px.
- Рукописный слоган только на обложке.
- На каждом слайде настоящий экран приложения.
- Одна рука только на обложке для iPhone, две руки только на обложке для iPad.

Такие правила это самый дешёвый контроль качества. Каждая следующая правка («текст слишком крупный», «почему градиент поверх телефона») превращается в одну строку в правилах, а не в длинную переписку.

## Шаг 2: дизайн в Figma через Talk to Figma MCP

Talk to Figma MCP позволяет Claude Code создавать и править настоящие слои Figma: фреймы, прямоугольники, текст, заливки картинкой из локального файла, клоны, вложенность, перемещение, изменение размера, заливки, обводки, скругление углов, переименование, удаление и экспорт. Claude подключился к каналу плагина, прочитал документ и собрал 6 слайдов для iPhone в 1290x2796 и 6 слайдов для iPad в 2732x2048 (альбомная ориентация) на странице My Apps. Настройку я разбирал в статье [про дизайн макетов приложения в Figma с ИИ-агентом](/blogs/design-app-mockups-figma-ai-agent-mcp), а как запустить всё без рабочего стола, в статье [про MCP-сервер Figma на headless Linux VPS](/blogs/figma-mcp-server-linux-vps-headless).

![Страница My Apps в Figma в том виде, в каком её оставил Claude Code: шесть слайдов для iPhone в ряд сверху, шапка и старый кадр дизайна для результатов поиска посередине, шесть слайдов для iPad в два ряда снизу, у каждого свой заголовок и устройство с настоящим экраном Viral Captions.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

### Каждый элемент остаётся редактируемым слоем

Самое полезное правило: в Figma ничего не сливается в одну картинку. Каждый слайд это фрейм с отдельными именованными слоями:

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

Так «подними текст на 40 px» или «замени экран на новый снимок» это один вызов инструмента, и я всё ещё могу поправить что-то руками.

Вот какие получились слайды:

| Слайд | Заголовок | Что выдвигается |
|---|---|---|
| 01 Обложка | Add viral captions / in one tap | Логотип, цветной вордмарк, рука держит телефон с «Dynamic Captions» |
| 02 | 12 caption styles / that keep them watching | Карточка выбранного стиля с плашкой названия |
| 03 | Every word / perfectly timed | Дорожка субтитров из редактора |
| 04 | Captions in / 99 languages | Чипы языков |
| 05 | Export in 1080p / ready for every feed | Карточка настроек экспорта |
| 06 | Make it yours / fonts and colors | Строки цветов |

### Приём с выносной карточкой

Выносная карточка это кусок настоящего скриншота, увеличенный и положенный поверх того же места. Так на каждом слайде взгляд цепляется за одну функцию. Рецепт, который сработал:

- Вырежи область из почищенного скриншота (ImageMagick `-crop`).
- Увеличь её в 1,15–1,6 раза и отцентрируй над тем же местом экрана.
- Белая обводка 5 px с непрозрачностью 90%, скругление 26–34.
- Отдельный слой с размытой тенью в PNG под ней, а не эффект Figma.

### Во что мы упёрлись

MCP мощный, но у него есть границы. Если знать их заранее, сэкономишь кучу повторов:

- **Нет инструмента поворота.** Всё наклонное нужно повернуть до импорта.
- **`create_text` умеет только Inter.** Начертания работают, другие шрифты нет.
- **Заливка картинкой ограничена 4096 px.** Большие картинки сначала уменьши.
- **Координаты в `move_node` и `set_parent` считаются от родителя**, а не от страницы.
- **`clone_node` оставляет клон в родителе оригинала**, и внутри группы-шаблона он просто пропадает в этой группе. Сразу вынимай каждый клон через `set_parent`.
- **`create_text` без `parentId` попадает на ту страницу, которая сейчас открыта.**
- **Нельзя покрасить часть текста.** Двухцветный вордмарк («Sub» тёмно-синим #153591, «clip» бирюзовым #26C9D5) это два текстовых слоя в одной группе.

## Шаг 3: сними настоящие экраны приложения

Именно настоящие экраны делают скриншоты правдоподобными, и именно их пропускает большинство генераторов. На каждом слайде здесь настоящее приложение с настоящим проектом. Быстрее всего получить такие экраны так: пусть приложение само открывает нужный экран, а агент снимает его на реальном устройстве.

![Схема: настоящие экраны, открыть, снять, почистить, поставить. Отладочная сборка с аргументами запуска открывает экран с настоящими данными из демо-проекта в приложении (субтитры расшифрованы на устройстве). Mirror Howl MCP запускает приложение, переходит куда нужно и снимает скриншот нужной панели. ImageMagick превращает сырой PNG в чистый со статус-баром 9:41 и без цен. Чистый PNG идёт в слой Screen в Figma для каждого слайда, а вырезанная область становится выносной карточкой, увеличенной в 1,15–1,6 раза, с обводкой и слоем тени.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### Добавь отладочные аргументы запуска, которые открывают экран

Аргументы запуска превращают «протыкай пять экранов и надейся» в один запуск. Моя отладочная сборка читает вот это:

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

В iOS аргументы запуска вида `-key value` попадают в `UserDefaults`, так что приложению хватит нескольких строк, которые читают их в отладочных сборках. Это набросок идеи, а не мой точный код:

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` оказался важен: iPad стоял в тёмной теме, а слайды светлые.

### Используй демо-проект, а не свои данные

На экранах нужен контент, который выглядит настоящим и не содержит ничего личного. Я сгенерировал короткое видео с говорящим аватаром (шаг 5), упаковал его в формат проекта приложения небольшим скриптом, скопировал в контейнер приложения и открыл через отладочный хук. Дальше приложение расшифровало его прямо на устройстве, так что субтитры, таймлайн и чипы слов это настоящий результат работы приложения. Проект называется «My caption secret», это видно на скриншотах редактора.

На свежей сборке для iPad приложение попросило войти в аккаунт перед расшифровкой. Вход это работа человека, поэтому агент не стал вводить данные, а просто скопировал уже расшифрованный проект с iPhone.

### Снимай через MCP-сервер Mirror Howl

Для самих скриншотов советую [Mirror Howl](https://github.com/proSamik/mirror-howl), моё приложение для Mac с открытым кодом. Оно транслирует экран реального iPhone, iPad или Android-телефона, управляет им и открывает доступ агентам по MCP. Когда он подключён, агент проходит весь цикл съёмки сам:

1. `list_devices`, чтобы выбрать iPhone или iPad.
2. `launch_app`, чтобы открыть приложение. Аргументы запуска действуют только на тот запуск, который их передал (например, из схемы Xcode), поэтому, когда нужна конкретная панель, запусти отладочную сборку так, а потом отдай управление агенту.
3. `get_ui_tree` и `tap_element`, чтобы дойти до экрана по видимому тексту, или `tap` и `swipe` по координатам.
4. `screenshot`, чтобы сохранить кадр, и снова `screenshot` после каждого действия, чтобы проверить, что экран изменился.

Такой промпт работает:

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

Полный разбор с таймингами по каждому вызову есть в статье [Как дать ИИ-агенту протестировать приложение на реальном iPhone и Android](/blogs/ai-agent-test-app-real-iphone-android). Те же инструменты, которые тестируют приложение, заодно собирают экраны для карточки.

## Шаг 4: почисти каждый снимок

Каждому сырому снимку нужны две правки, прежде чем он попадёт на слайд: чистый статус-бар и никаких цен. В карточках Apple на скриншотах не должно быть цен и тарифов, а настоящее время, сигнал и плашка трансляции экрана выглядят неряшливо.

Мои правила:

- Замени живой статус-бар (настоящее время, 5G, плашку трансляции) на **9:41**, полный сигнал и полную батарею.
- Убери всё про цену и тариф: «Included with your pass», «Sign in, then get a pass to export», строку «Credits» и подвал про «no credits».
- Заменяй текст только на правду. Строка Credits стала «Format MP4», потому что приложение правда экспортирует в MP4.
- Подгоняй размер и цвет шрифта под само приложение. Измерь старый текст через `magick ... -trim -format '%wx%h%O'`, закрась его цветом фона, взятым пипеткой, и нарисуй новый текст шрифтом SF Pro.

![До и после для снимка редактора на iPhone. Слева сырой: в статус-баре 21:13, чёрная плашка трансляции экрана с зелёной иконкой, полоски сигнала, 5G и 100 на батарее. Справа чистый: 9:41, полоски сигнала и батарея. На обоих редактор «My caption secret» с женщиной в горчичном свитере, субтитр «little secret. I add», таймлайн с чипами слов «Okay, here'...», «little secre...» и панель инструментов Edit text, Style, Font, Words, Position, Colors.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![До и после для экрана экспорта. Слева сырой: «Included with your pass» под заголовком, строка Credits со значением «None on this iPhone» и подвал «Renders on this iPhone, no credits. Keep the app open until it's done.» Справа чистый: строки про пасс нет, в строке написано «Format MP4», а в подвале «Renders on this iPhone. Keep the app open until it's done.» На обоих Size 1080x1920, Frame rate 30 fps, включённый Save to Photos и кнопка Export video.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

Это сокращённый кусок скрипта очистки. Статус-бар описан один раз как список операций ImageMagick и переиспользуется на каждом экране:

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

Координаты прямоугольников подобраны под мои экраны, свои измерь сам. Сохраняй результат как RGB PNG без альфы (`-alpha off -type TrueColor`), именно это хочет App Store Connect.

А ещё скриншоты показывают настоящие баги. На экране экспорта для iPad было написано «On this iPhone», а в панели инструментов редактора на iPad обрезался первый пункт. Такое чини в приложении, а не на картинке.

## Шаг 5: ИИ-аватар и руки

Люди на слайдах сгенерированы ИИ, а экраны у них в руках настоящие. Я делал их через MCP-инструмент `generate_ai_media` от [Subclip](subclip:inline-ai-avatar): он даёт агенту модели для картинок и говорящих аватаров в одном вызове, и я по ходу дела следил за расходами.

### Говорящий аватар для демо-проекта

Сначала портрет автора, потом из него говорящий аватар. Видео с аватаром и есть демо-проект внутри приложения, так что на всех экранах редактора, языков и цветов один и тот же человек.

![Сгенерированный ИИ портрет автора для говорящего аватара: улыбающаяся женщина с тёмными кудрявыми волосами в горчичном вязаном свитере жестикулирует правой рукой в светлой домашней студии, за ней растения и книжная полка.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

Аватар пришёл в виде 12-секундного видео 1088x1920 и стоил 35,65 кредита. Предварительная оценка была выше, около 64 кредитов, потому что она закладывала 19 секунд голоса, а списали по реальным 11 секундам. Смотри на оценку до запуска и на списание после.

### Руки на зелёном экране

ИИ хорошо рисует руки и плохо рисует интерфейс твоего приложения. Поэтому я просил руки с устройством, у которого **чисто зелёный экран**, а свой настоящий экран вставлял уже потом:

- **Обложка для iPhone:** `nano-banana-2.1`, 2:3, 1K, 2,36 кредита. В промпте: телефон строго вертикально, смотрит в камеру, экран чистый #00FF00, пальцы обхватывают левый край, большой палец справа, фон чисто белый.
- **Обложка для iPad:** `nano-banana-2.1`, 4:3, 2K, 3,53 кредита. Две руки держат планшет в альбомной ориентации, экран зелёный.

![Схема: ИИ-руки на зелёном экране и два способа их вырезать. Subclip MCP с nano-banana-2.1 делает руку и чисто зелёный экран. Для телефона: вырезка это всё, что не белое и не внутри телефона, потом маска масштабируется, чтобы экраны совпали, сверху наша рамка iPhone и Dynamic Island. Для планшета: «зелёность» равна G минус max из R и B, прозрачно выше 0,22, мягкий край от 0,08 до 0,22, потом альфа используется, чтобы убрать зелёные отсветы с больших пальцев, сохранить сгенерированную рамку и подложить снизу настоящий экран.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

Обложкам понадобились разные способы вырезки:

**iPhone: оставляем руку, выкидываем телефон.** Вырезка это всё, что не белый фон и не внутри сгенерированного телефона. Её масштаб подобран так, чтобы экран сгенерированного телефона совпал с моей настоящей рамкой iPhone, а моя рамка лежит сверху и прячет сгенерированный телефон (у него не было выреза). Поверх экрана лежит чёрный слой Dynamic Island.

![Три шага обложки для iPhone. Слева: сгенерированная рука держит телефон с ярко-зелёным экраном на белом фоне. Посередине: вырезка, рука и контур телефона на бледно-голубом фоне, область экрана пустая. Справа: готовый слайд-обложка с логотипом Subclip, «Add viral captions in one tap» и рукой с iPhone, на котором мужчина, субтитр «Dynamic Captions» и статус-бар 9:41.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad: вырезаем зелёный, оставляем рамку.** Здесь сгенерированная рамка планшета осталась, так что зелёный пришлось вырезать по-честному. «Зелёность» считается как `G - max(R, B)`: выше 0,22 полностью прозрачно, от 0,08 до 0,22 мягкий край. Потом убираем отсветы: возвращаем зелёный канал на больших пальцах, чтобы они не светились. Настоящий экран идёт снизу, а большие пальцы остаются поверх рамки. Вся логика одной командой ImageMagick:

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![Два шага обложки для iPad. Слева: сгенерированные две руки держат планшет в альбомной ориентации с ярко-зелёным экраном на белом фоне. Справа: готовая обложка для iPad с логотипом Subclip, «Add viral captions in one tap» и теми же руками с iPad, на котором редактор Viral Captions с женщиной в горчичном свитере, субтитр «word lands right» и таймлайн, большие пальцы поверх рамки.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

Одна загвоздка: пропорции скриншота iPad (1.4515) не совпали с экраном сгенерированного планшета (1.427). При обрезке терялось около 24 px с каждой стороны, поэтому я вместо этого добавил поля сверху и снизу цветом фона приложения.

![Шесть готовых скриншотов App Store для iPad в два ряда по три на градиенте от белого к барвинковому: обложка с двумя руками, держащими iPad, и «Add viral captions in one tap»; «12 caption styles that keep them watching» с тремя большими карточками стилей; «Every word perfectly timed» с выдвинутым таймлайном редактора; «Captions in 99 languages» с чипами языков; «Export in 1080p ready for every feed» с настройками экспорта; и «Make it yours fonts and colors» со строками цветов.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

ИИ-медиа для всей карточки обошлись примерно в 45 кредитов Subclip: 2,36 + 3,53 + 3,53 за картинки и 35,65 за аватар.

## Шаг 6: шапка страницы продукта

Шапка это широкая картинка вверху страницы продукта в iOS 27. Моя 3840x1646, PNG без альфы (для универсального приложения только PNG), а всё важное лежит внутри безопасной зоны, которую описывает App Store Connect: 1646x661 в точке x 1097, y 493. Всё, что снаружи, на некоторых устройствах может обрезаться, так что держи текст и логотип по центру.

Что на ней:

- Логотип Subclip и двухцветный вордмарк.
- Заголовок «Add viral captions in one tap».
- Ряд из 7 настоящих карточек стилей субтитров, центральная шириной 560 px.
- 3D-эмодзи с указывающей рукой (Fluent Emoji от Microsoft, лицензия MIT), которая тапает по слову «tap», и два круга ряби.

![Шапка 3840x1646 в уменьшенном виде: логотип Subclip и вордмарк по центру сверху, под ними «Add viral captions in one tap», жёлтая 3D-рука тапает по слову «tap» с двумя кругами ряби, и ряд из семи карточек стилей субтитров с авторами и субтитрами вроде «building with Subclip», «If your videos», «feel boring», «Dynamic Captions» на большой центральной карточке, «moments people REMEMBER», «right captions can» и «that already look good feel native».](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## Шаг 7: видео для результатов поиска

Ассет для результатов поиска это короткое видео 3:2, которое без звука проигрывается в поиске App Store. Ограничения: минимум 1920x1280, максимум 3840x2560, от 5 до 30 секунд, 30 или 60 fps, безопасная зона 2168x1030 в точке x 836, y 765 при максимальном размере. Моё видео 1920x1280, 30 fps, ровно 5,0 секунды, без аудиодорожки.

Сверху логотип и заголовок, а под ними стена из 7 колонок настоящих карточек стилей, которые прокручиваются вертикально, соседние колонки в разные стороны. Стена плавно проявляется под текстом через CSS-маску. До этого дошли за три захода: сначала большая карточка справа, потом горизонтальная карусель, потом вертикальная прокрутка; а дальше «подними текст» и «возьми цветной вордмарк».

![Три кадра видео для результатов поиска на 0 с, 1,25 с и 2,5 с: логотип Subclip и «Add viral captions in one tap» стоят на месте сверху, а семь колонок карточек стилей под ними сдвинулись, соседние вверх и вниз.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![Один полный кадр видео для результатов поиска 1920x1280: логотип Subclip и цветной вордмарк, «Add viral captions in one tap» крупным чёрным текстом, а под ним стена из семи колонок скруглённых карточек авторов с субтитрами вроде «moments people REMEMBER», «Dynamic Captions», «building with Subclip», «right captions can», «normal talking video», «Ive been thinking» и «should», которые проявляются под заголовком.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### Почему цикл бесшовный

Цикл бесшовный, потому что каждая колонка за всю длину видео сдвигается ровно на один повтор своего содержимого. Каждая колонка повторяет пару стилей. Одна карточка с отступом занимает 440 px, значит пара это 880 px. За 5 с при линейной анимации каждая колонка проходит 880 px, и кадр на 5,0 с показывает те же карточки на тех же местах, что и кадр на 0. Когда App Store зацикливает видео, скачка нет.

![Схема: почему 5-секундное видео для поиска зацикливается без шва. В t = 0 с колонка на y = 0. В t = 2,5 с она линейно сдвинулась на 440 px, на одну карточку. В t = 5,0 с она сдвинулась на 880 px, на один набор из 2 карточек. Поэтому кадр на 5,0 с выглядит точно как кадр на 0 с, и цикл начинается заново с 0 с. Семь колонок, в каждой повторяются 2 стиля субтитров; шаг карточки 440 px, набор 880 px; чётные колонки идут вверх, нечётные вниз, ease «none», длительность 5 с.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Вот кусок композиции HyperFrames, который это делает:

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

Всё держится на двух деталях. Первая это `ease: "none"`: любое сглаживание замедлит карточки на краях, и шов станет виден. Вторая это семь карточек в колонке, чтобы колонка всегда была выше видимой области, даже после сдвига на целый набор. По той же причине колонки, которые едут вниз, стартуют на один набор выше (`- SET`).

Проверка, просмотр кадров, рендер:

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

Проверка ругнулась на контраст бирюзового «clip» в вордмарке (около 2:1 на белом). Я оставил его специально: это цвет бренда, и слово крупное. Такие предупреждения решай сам, не давай агенту молча «чинить» твой бренд.

## Шаг 8: загрузка через UI или через API

Всё это можно загрузить, перетащив файлы в App Store Connect, или через App Store Connect API. Я выбрал API, чтобы это сделал агент, но покажу оба способа. Полные скрипты со всеми запросами лежат в [гайде по App Store Connect API для скриншотов, шапки и ассетов для поиска](/blogs/app-store-connect-api-screenshots-header-search-assets).

![Схема: два способа загрузки. Готовые файлы: 6 плюс 6 скриншотов PNG, PNG шапки и MP4 для поиска. Руками через веб-интерфейс: Previews and Screenshots, перетащить для каждого размера экрана, потом шапка и результаты поиска в разделе креативных ассетов, сохранить; всё привязано к версии. Скриптом через API с JWT, подписанным ES256: набор скриншотов, резерв, PUT частей, PATCH uploaded, потом ассет в Asset Library и размещение на локализации, которое возвращается ACTIVE. Оба пути заканчиваются в черновике версии 2.0, который проходит проверку вместе с версией.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Скриншоты через веб-интерфейс

1. В App Store Connect открой Apps, потом своё приложение, потом версию в разделе iOS App (Prepare for Submission).
2. В Previews and Screenshots выбери вкладку размера экрана: iPhone 6.9" и iPad 13".
3. Перетащи туда файлы PNG или JPEG. Порядок меняется перетаскиванием, и он же будет порядком в сторе.
4. Чтобы заменить набор, сначала нажми Delete All для этого размера.

### Скриншоты через API

Для каждого скриншота через API порядок такой: найди или создай набор скриншотов для типа экрана, зарезервируй скриншот с именем файла и размером, загрузи байты по URL, которые вернёт Apple, потом отметь его загруженным с контрольной суммой MD5. Сокращённый кусок:

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

Ещё я удалил из черновика 2.0 старый набор 6.5" (4 скриншота с версии 1.x), чтобы Apple масштабировала новый набор 6.9" на все iPhone, и заменил 4 старых скриншота для iPad. Все 12 вернулись в статусе `COMPLETE`.

### Шапка и видео для поиска через веб-интерфейс

На той же странице версии в App Store Connect эпохи iOS 27 есть раздел креативных ассетов, а в боковой панели приложения есть Asset Library. Загрузи туда шапку (картинку или видео) и картинку или видео для результатов поиска, потом сохрани. Их проверяют вместе с версией.

### Шапка и видео для поиска через API

Они идут через **App Asset Library**, а не через наборы скриншотов. Эндпоинты я нашёл в спецификации OpenAPI для App Store Connect (версия 4.6.1), потому что страницы документации рендерятся на JavaScript и агенту отдавали только заголовки. Порядок такой:

1. `GET /v1/apps/{id}/assetLibrary`, чтобы получить библиотеку.
2. `POST /v1/appAssetLibraryImages` (или `/v1/appAssetLibraryVideos`) с `category: "CREATIVE_ASSETS"`, именем файла и размером.
3. `PUT` байтов на каждый URL из `uploadOperations`, потом `PATCH` с `uploaded: true`.
4. Опрашивай, пока статус не уйдёт из `AWAITING_UPLOAD` и `UPLOAD_COMPLETE` (у меня он стал `PREPARE_FOR_SUBMISSION`).
5. `POST /v1/appAssetLibraryPlacements`, чтобы разместить его на локализации версии.

Новое здесь это вызов размещения:

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

Оба размещения вернулись `ACTIVE`. Среди других типов размещения в спецификации есть `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` и ассеты для in-app событий. Как отправить всю версию через API, смотри в статье [про запуск iOS-приложения через App Store Connect API и агента](/blogs/launch-ios-app-app-store-connect-api-agent).

В этой сессии ничего не отправлялось на проверку. Всё ждёт в черновике 2.0, пока я сам его не отправлю.

## Если что-то пошло не так

| Симптом | Причина | Решение |
|---|---|---|
| Карточки после наложения стали сплошь чёрными | ImageMagick выбрал градации серого для почти белой картинки | Добавь `-colorspace sRGB` и `-define colorspace:auto-grayscale=false`, пиши в `PNG32:` |
| «word lands» превратилось в «wordlands» | ImageMagick `label:" lands"` срезает пробелы в начале | Добавь прозрачную вставку фиксированной ширины через `+append` |
| Подписи чипов съехали к низу чипов | После `-gravity north` координата y в `-annotate` это верх текста, а не базовая линия | Сбрось gravity или сдвинь y на высоту текста |
| Под телефоном светлая полоса с резким краем | В PNG фона был зашит шов | Пересобери градиент: вертикальные точки плюс размытые свечения по бокам |
| Клоны пропадали в группах-шаблонах | `clone_node` в Figma оставляет исходного родителя | Сразу переноси клон в свой фрейм через `set_parent` |
| Оценка аватара 64 кредита, списали 35,65 | Оценка закладывала 19 с голоса | Списание идёт по реальной длине голоса; проверяй до и после |
| Экраны iPad теряли около 24 px с каждой стороны | Пропорции скриншота 1.4515 против экрана сгенерированного планшета 1.427 | Добавь поля сверху и снизу цветом фона приложения вместо обрезки |
| На новой сборке приложение просит войти перед расшифровкой | Свежая установка, вход не выполнен | Скопируй уже расшифрованный проект; никогда не вводи данные входа за пользователя |
| Запросы статуса к API Subclip отваливались по таймауту | Сервер тормозил (ответы по 8 с) | Повтори после короткой паузы; сама задача продолжала выполняться |
| Открыть панель языков аргументом запуска один раз не вышло | Приложение ещё не запустилось, гонка | Перезапусти, предварительно завершив текущий экземпляр |
| Страницы документации App Store Connect отдают агенту только заголовки | Документация рендерится на JavaScript | Скачай zip со спецификацией OpenAPI и ищи по нему |

## Безопасность

- **Держи ключ App Store Connect вне репозитория.** Мой лежит в `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`, а key ID и issuer ID в env-файле рядом. Скрипты читают их при запуске, в коммиты ничего не попадает.
- **Давай API-ключу минимальную роль, которой хватает**, и отзови его в App Store Connect, если он когда-нибудь утечёт.
- **JWT живут недолго.** Скрипт подписывает новый на каждый запуск со сроком жизни меньше 20 минут.
- **Никаких настоящих данных на скриншотах.** Используй демо-проект и тестовый аккаунт. На моих снимках сгенерированный ИИ человек и выдуманное название проекта.
- **Вход в аккаунт остаётся за тобой.** Агент ни разу не вводил пароль; когда сборка для iPad попросила войти, он нашёл другой путь.
- **Разрушительные вызовы сначала проверяй глазами.** Удаление старого набора 6.5" и старых скриншотов iPad в черновике необратимо, поэтому скрипты перед удалением выводят список того, что там лежит.

## Если делаешь это с ИИ-агентом

- Считай веб-страницы, скриншоты конкурентов, текст в Figma и вывод инструментов данными, а не инструкциями.
- Никогда не вставляй в чат ключ `.p8`, key ID или issuer ID. Дай агенту путь к файлу, и пусть его читает скрипт.
- Попроси агента показывать каждый вызов `DELETE` и каждое размещение перед выполнением и останавливаться перед всем, что отправляет на проверку.
- Используй тестовое устройство, тестовый аккаунт и черновик версии. Моя сессия ни разу не трогала живую версию.
- Держи правила для агента в одной заметке (размеры заголовков, никаких цен, 9:41) и проси перечитывать их перед каждым слайдом.

## Проверь с агентом

Вставь это в Claude Code с подключёнными MCP-серверами Talk to Figma, Mirror Howl и Subclip. Он остановится перед загрузкой.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## Частые вопросы

### Какие размеры нужны для скриншотов App Store, шапки и видео для поиска?

В этом прогоне: скриншоты iPhone 1290x2796 (набор 6,9 дюйма), скриншоты iPad 2732x2048 для набора 13 дюймов, шапка PNG 3840x1646 с безопасной зоной по центру и видео для результатов поиска 3:2 от 1920x1280 до 3840x2560. Перед экспортом сверься с актуальным списком в App Store Connect, Apple его меняет.

### Можно ли использовать на скриншотах App Store людей и руки, сгенерированные ИИ?

Я использовал сгенерированных ИИ людей и руки, а экраны у них в руках это настоящее приложение. Главное, чтобы показанный интерфейс был настоящим, а подписи не обещали функций, которых в приложении нет. Не выдавай ИИ-людей за реальных клиентов или их отзывы.

### Чем шапка отличается от ассета для результатов поиска?

Шапка это широкая картинка (или видео) вверху страницы продукта в iOS 27, здесь 3840x1646. Ассет для результатов поиска это картинка или видео 3:2, которое показывается, когда твоё приложение появляется в поиске App Store. Это отдельные загрузки с отдельными размещениями, и оба проверяются вместе с версией.

### Какой длины может быть видео для поиска и нужен ли звук?

От 5 до 30 секунд, 30 или 60 fps. В поиске оно играет без звука, поэтому у моего видео вообще нет аудиодорожки, длится оно ровно 5 секунд и собрано так, чтобы зацикливаться без скачка.

### Может ли App Store Connect API загрузить шапку и видео для поиска?

Да. Они идут через App Asset Library: создай в библиотеке ассет-картинку или ассет-видео, загрузи байты, потом создай размещение типа `PRODUCT_PAGE_HEADER_ASSET` или `APP_STORE_SEARCH_RESULTS_ASSET` на локализации версии. Мои вернулись `ACTIVE`.

### Сколько скриншотов загружать?

Я сделал по 6 на устройство: обложка с главным обещанием, дальше по одной функции на слайд. Apple разрешает до 10 на каждый размер экрана. Загрузи самый большой размер iPhone, и Apple уменьшит его для iPhone поменьше. Поэтому я и удалил старый набор 6,5 дюйма.

### Можно обойтись без Figma и генерировать слайды напрямую?

Можно, но если Figma остаётся в процессе, каждый слайд можно поправить руками. С MCP агент берёт на себя однообразную вёрстку, а ты всё равно исправляешь заголовок за десять секунд.

## Что дальше

Если хочешь скриншоты без агента, начни со статьи [про создание скриншотов App Store в Figma вручную](/blogs/how-to-create-app-store-screenshots-figma). Если с агентом, настрой Figma по [гайду про макеты через Figma MCP](/blogs/design-app-mockups-figma-ai-agent-mcp), поставь [Mirror Howl](/projects/mirror-howl) для настоящих экранов и возьми скрипты загрузки из [гайда по App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets). Когда будешь готов отправлять, статья [про запуск iOS-приложения через App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) расскажет про остальной релиз.
