---
title: Как я сделал скриншоты App Store, шапку и видео для поиска с Claude Code
seoTitle: Скриншоты App Store, шапка и видео через Claude Code
description: Как Claude Code сделал скриншоты App Store, видео для шапки и для поиска для четырёх приложений в Figma и HyperFrames и загрузил всё через API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, генератор скриншотов app store, скриншоты app store claude code, шапка страницы app store, видео в результатах поиска app store, скриншоты app store через figma mcp, загрузка скриншотов app store connect api, размеры скриншотов app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip это AI-видеоредактор с приложением для macOS и MCP-инструментами: агент сам генерирует ИИ-руки, портреты и говорящие аватары для скриншотов и превью App Store.
rankizzBlurb: Rankizz отслеживает позиции по ключевым словам в App Store, а ещё то, как твои гайды ранжируются и цитируются в ИИ-поиске. Удобно проверить после выхода новой карточки.
---

Я дал Claude Code одну задачу: сделать всю карточку App Store для версии 2.0 моего iOS-приложения Viral Captions от [Subclip](subclip:inline-viral-captions). Это 6 скриншотов для iPhone, 6 для iPad, новая шапка страницы продукта и 5-секундное видео для результатов поиска, всё загружено в черновик 2.0. Агент сделал всё это за одну сессию в терминале: управлял Figma через MCP-сервер, снимал настоящие экраны приложения, генерировал ИИ-картинки и говорящий аватар, работал с ImageMagick, HyperFrames и App Store Connect API. Потом я прогнал тот же пайплайн ещё для трёх приложений, AI Video Editor, Mirror Howl и Panda Stream, и на этот раз у каждого были видео для шапки и для результатов поиска.

Здесь весь процесс по порядку, вместе с тем, что ломалось. Пост для инди-разработчиков, которым нужен «генератор скриншотов App Store» на их настоящем приложении, а не на шаблоне, и которые не против, чтобы кликал агент. Понадобятся Mac, Figma, Claude Code (или другой агент с поддержкой MCP) и аккаунт App Store Connect.

![Шесть готовых скриншотов App Store для iPhone, Viral Captions 2.0, в ряд на градиенте от белого к барвинковому. 1: логотип Subclip, «Add viral captions in one tap», где «in one tap» написано тёмно-синим рукописным шрифтом, и рука держит iPhone с мужчиной и субтитром «Dynamic Captions». 2: «12 caption styles that keep them watching» с сеткой Styles и выдвинутой карточкой Spotlight. 3: «Every word perfectly timed» с редактором, женщиной в горчичном свитере и выдвинутым таймлайном субтитров. 4: «Captions in 99 languages» с выдвинутыми чипами языков. 5: «Export in 1080p ready for every feed» с выдвинутой карточкой настроек экспорта (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos). 6: «Make it yours fonts and colors» с выдвинутыми строками цветов.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Схема: пайплайн из восьми шагов. 1 Референс, доски конкурентов, задаёт стиль для 2 Дизайн в Figma через Talk to Figma MCP, откуда слои идут в 3 Настоящие экраны из приложения, которые заполняют слой Screen для 4 Очистка, 9:41 и без цен. Вырезки для выносных карточек ведут к 5 ИИ-аватар и руки, слайды-обложки к 6 Шапка 3840x1646, тот же бренд к 7 Видео для поиска 1920x1280, 5 с, а файлы PNG и MP4 к 8 Загрузка, через UI или API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Если коротко

1. Собери в файле Figma 5–10 наборов скриншотов конкурентов и выбери один стиль, на который будешь ориентироваться.
2. Подключи Claude Code к Figma через MCP-сервер Talk to Figma и попроси собрать каждый слайд из отдельных слоёв: фон, экран, рамка устройства, выносная карточка, заголовок.
3. Сними настоящие экраны приложения на реальном устройстве. Для этого советую MCP-сервер [Mirror Howl](/projects/mirror-howl) ([свежий релиз](https://github.com/proSamik/mirror-howl/releases/latest), [бета в TestFlight](https://testflight.apple.com/join/3zDd4t7f)): агент сам открывает приложение, ходит по экранам и делает скриншоты. С отладочными аргументами запуска, которые сразу открывают нужный экран, это быстро.
4. Почисти каждый снимок: статус-бар с 9:41, никаких цен, тарифов и кредитов.
5. Сгенерируй людей и руки с помощью ИИ на чистом зелёном экране, потом вырежи зелёный, чтобы внутрь встал твой настоящий экран.
6. Собери в HyperFrames шапку (3840x1646, около 6 с) и видео для результатов поиска (1920x1280, 5 с): показывай то, что делает приложение, а не его интерфейс, держи главный текст в безопасной зоне и зацикливай каждое движение без шва.
7. Загрузи всё в App Store Connect перетаскиванием или через App Store Connect API: скриншоты через наборы скриншотов, шапку и видео для поиска через App Asset Library.

## Что я использовал

| Инструмент | Что он делал |
|---|---|
| Claude Code | Агент. Управлял всем, что ниже, из одной сессии в терминале |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | Плагин Figma с открытым кодом плюс MCP-сервер на WebSocket. Собирал и правил каждый слайд в Figma |
| Mirror Howl MCP | Моё приложение для Mac и MCP-сервер для реальных экранов iPhone, iPad и Android: запуск, тапы, свайпы, скриншоты. Лучший способ снять настоящие экраны |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` для картинок с руками и планшетом, портрета автора и видео с говорящим аватаром |
| HyperFrames | HTML плюс GSAP, отрендеренные в MP4 кадр за кадром, для видео в шапке и в результатах поиска |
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

Talk to Figma MCP позволяет Claude Code создавать и править настоящие слои Figma: фреймы, прямоугольники, текст, заливки картинкой из локального файла, клоны, вложенность, перемещение, изменение размера, заливки, обводки, скругление углов, переименование, удаление и экспорт. Claude подключился к каналу плагина, прочитал документ и собрал 6 слайдов для iPhone в 1290x2796 и 6 слайдов для iPad в 2732x2048 (альбомная ориентация) на странице My Apps, а потом такие же ряды для трёх других приложений. Настройку я разбирал в статье [про дизайн макетов приложения в Figma с ИИ-агентом](/blogs/design-app-mockups-figma-ai-agent-mcp), а как запустить всё без рабочего стола, в статье [про MCP-сервер Figma на headless Linux VPS](/blogs/figma-mcp-server-linux-vps-headless).

![Страница My Apps в Figma со всеми четырьмя приложениями, по блоку на каждое. Сверху Viral Captions: шесть слайдов для iPhone, шапка и старый дизайн для результатов поиска, шесть слайдов для iPad. Дальше AI Video Editor («Edit videos with AI, just say what you want», Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), Mirror Howl («Your iPhone on your Mac's screen», Share your screen, Your camera, Control it, Send files, Stays on your local network) и Panda Stream (только iPad: «Your iPad is the streaming studio», Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac). Справа в каждом блоке постеры видео для шапки и для поиска со ссылкой на редактируемый проект.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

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

Пока я это собирал, у MCP нашлось несколько острых углов. Все они уже исправлены в моём форке Talk to Figma MCP, а новые инструменты есть в его [свежем релизе на GitHub](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest): `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, абсолютные координаты, клонирование сразу в родителя, `pageId` и уменьшение картинок. Вот что мешало и чем пользоваться теперь:

- **Не было инструмента поворота.** Теперь `set_rotation` с `nodeId` и `degrees` поворачивает узел вокруг его центра, так что наклонная карточка остаётся там, где ты её поставил.
- **`create_text` умел только Inter.** Теперь `create_text` принимает `fontFamily` и `fontStyle` (например, «Montserrat» и «Bold»), а `fontWeight` по-прежнему работает. `set_text_style` меняет шрифт, размер, `lineHeight`, `letterSpacing` и `textAlign` у уже существующего текста. Если шрифта нет, он берёт ближайшее начертание или Inter и пишет об этом в результате.
- **Заливка картинкой ограничена 4096 px.** В Figma этот лимит остался, но `set_image_fill` теперь сам уменьшает большие PNG и JPEG на сервере, сохраняет пропорции и сообщает исходный и отправленный размер. GIF и WEBP больше 4096 px всё ещё нужно уменьшать заранее.
- **Координаты в `move_node` и `set_parent` считались от родителя.** Добавь `absolute: true`, и x и y станут координатами страницы, даже внутри вложенных фреймов.
- **`clone_node` оставлял клон в родителе оригинала**, и внутри группы-шаблона он просто пропадал в этой группе. Теперь `clone_node` принимает `parentId` (фрейм или ID страницы) плюс x и y, и клон сразу оказывается там, где нужно.
- **`create_text` без `parentId` попадал на ту страницу, которая сейчас открыта.** Теперь `create_text`, `create_rectangle` и `create_frame` принимают `pageId`, а в результате всегда указана страница, куда попал узел.
- **Нельзя было покрасить часть текста.** Двухцветный вордмарк («Sub» тёмно-синим #153591, «clip» бирюзовым #26C9D5) был двумя текстовыми слоями в одной группе. Теперь это один текстовый слой и один вызов `set_text_range_fill` со списком `ranges`.
- **Нельзя было поставить ссылку на текст.** Теперь `set_hyperlink` вешает URL на текстовый слой (или на его часть). Так блок каждого приложения на доске ссылается на свой редактируемый видеопроект.

Для этих изменений нужны обновлённые MCP-сервер и плагин Figma из [свежего релиза](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest), так что после обновления перезапусти сервер и заново запусти плагин.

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

Для самих скриншотов советую [Mirror Howl](https://github.com/proSamik/mirror-howl), моё приложение для Mac с открытым кодом. Оно транслирует экран реального iPhone, iPad или Android-телефона, управляет им и открывает доступ агентам по MCP. Приложение для Mac бери из [свежего релиза на GitHub](https://github.com/proSamik/mirror-howl/releases/latest), а приложение для iPhone и iPad из [публичной беты в TestFlight](https://testflight.apple.com/join/3zDd4t7f). Когда он подключён, агент проходит весь цикл съёмки сам:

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

### Ещё три приложения, тот же пайплайн

После Viral Captions я прогнал те же шаги для трёх других своих приложений: тот же шаблон слоёв в Figma, настоящие снимки, чистка до 9:41 и ИИ-руки на обложках. У каждого приложения своя цветовая тема и свои заголовки, и только то, что приложение правда умеет.

| Приложение | Устройства | Заголовки (строка 1 / строка 2) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | Только iPad | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![Шесть скриншотов App Store для iPhone приложения AI Video Editor в ряд на градиенте от белого к синему: обложка с рукой, держащей iPhone, и «Edit videos with AI, just say what you want»; «Edit on a timeline, trim, layer and arrange» с выдвинутым таймлайном; «Animated captions, pick a style, see it live» с карточками стилей субтитров; «Style captions, fonts, colors and size» со списком шрифтов; «Motion graphics, add them to any video» с панелью моушн-графики; и «Motion templates, product demos, titles and more» с галереей шаблонов.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![Шесть скриншотов App Store для iPad приложения AI Video Editor в два ряда по три: обложка с двумя руками, держащими iPad с редактором и ИИ-аватаром, потом слайды про таймлайн, анимированные субтитры, стили субтитров, моушн-графику и моушн-шаблоны, у каждого двухстрочный заголовок над настоящим экраном iPad.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Шесть скриншотов App Store для iPhone приложения Mirror Howl в ряд на светло-сером градиенте: обложка с рукой, держащей iPhone, и «Your iPhone on your Mac's screen»; «Share your screen live on your Mac»; «Your camera as your Mac's webcam»; «Control it from your Mac»; «Send files to and from your Mac»; и «Stays on your local network», на каждом настоящий экран Mirror Howl и выдвинутая карточка.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Шесть скриншотов App Store для iPad приложения Mirror Howl в два ряда по три, в тёмной теме на светло-сером градиенте: обложка с двумя руками, держащими iPad, и «Your iPad on your Mac's screen», потом трансляция экрана с выдвинутым зеркальным Калькулятором, камера, управление, отправка файлов и работа в локальной сети.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Шесть скриншотов App Store для iPad приложения Panda Stream в два ряда по три на светло-сером градиенте: обложка с двумя руками, держащими iPad, и «Your iPad is the streaming studio», потом «Five scenes, one tap to switch», «Auto-zoom clicks or follow the cursor», «Magnify any detail with a lens on the cursor», «Any camera, Mac, iPhone, webcam or iPad» и «Light on your Mac, the iPad mixes the show», на каждом студия Panda Stream с экраном Mac и ИИ-аватаром в роли камеры.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl и Panda Stream с открытым кодом. Попробовать: Mirror Howl из [релизов на GitHub](https://github.com/proSamik/mirror-howl/releases/latest) и [беты в TestFlight](https://testflight.apple.com/join/3zDd4t7f), Panda Stream из [релизов на GitHub](https://github.com/proSamik/panda-stream/releases/latest) и [беты в TestFlight](https://testflight.apple.com/join/Yv1tAyzA).

## Шаг 6: продумай видео для шапки и для результатов поиска

Шапка страницы продукта и ассет для результатов поиска могут быть картинкой или коротким видео. Я сделал видео для всех четырёх приложений: 6-секундную шапку 3840x1646 и 5-секундное видео для поиска 1920x1280. Viral Captions вышел первым со статичной шапкой и видео для поиска; когда у трёх других приложений появились видео для шапки, его статичную шапку тоже заменило видео.

### Показывай результат, а не интерфейс

Правило, благодаря которому всё заработало: **показывай то, что делает приложение, а не его экраны.** Мои первые версии для AI Video Editor, Mirror Howl и Panda Stream были «карточками интерфейса», то есть скриншотами приложения в рамке на градиенте. Я забраковал все три. Интерфейс и так виден на скриншотах двумя прокрутками ниже, а шапка и плитка в поиске это место, где человек решает, нужен ли ему результат. Поэтому теперь каждое видео показывает готовый результат: клипы с субтитрами и моушн-графику для AI Video Editor, рабочий стол Mac, где агент управляет телефоном, для Mirror Howl, кадры живого стрима для Panda Stream и стили субтитров для Viral Captions.

### Размеры и формат

| | Видео для шапки | Видео для результатов поиска |
|---|---|---|
| Размер | 3840x1646 | 1920x1280 (3:2; до 3840x2560) |
| Длина | около 6 с | 5 с (можно от 5 до 30 с) |
| Частота кадров | 30 fps | 30 fps |
| Кодек | H.264, yuv420p | H.264, yuv420p |
| Звук | Без аудиодорожки (`ffmpeg -an`) | Без аудиодорожки (`ffmpeg -an`) |
| Что должно быть видно | Безопасная зона: x от 1097 до 2743, y от 493 до 1154 | Безопасная зона 2168x1030 в точке x 836, y 765 при 3840x2560 |

На узких экранах шапка обрезается, поэтому название приложения, заголовок и то главное, что должны увидеть, кладутся внутрь безопасной зоны (1646x661 по центру). Всё, что снаружи, это декор, который может пропасть. Оба видео играют без звука, так что я вообще убрал аудиодорожку, а не отправлял тишину.

### Только настоящий контент

Каждый пиксель в этих видео взят из чего-то настоящего: снимки настоящих приложений, настоящие превью шаблонов и настоящие экспорты из AI Video Editor, настоящие раскладки сцен Panda Stream и тот же ИИ-аватар из шага 5 как единственный человек. Никаких стоковых людей, никакого сгенерированного ИИ интерфейса, никаких функций, которых нет в приложении, и никаких цен.

### Что получилось у всех четырёх

У Viral Captions сначала нажимается «tap», потом прилетают стили субтитров; видео для поиска это стена из стилей субтитров:

![Анимированное видео Viral Captions для шапки: логотип Subclip и «Add viral captions in one tap» сначала стоят по центру, а жёлтая 3D-рука тапает по слову «tap» с кругом ряби; потом текст уезжает наверх, семь вертикальных видео со стилями субтитров от авторов появляются по одному слева направо («building with Subclip», «If your videos», «feel boring», «Dynamic Captions» на большой центральной карточке, «moments people REMEMBER», «right captions can», «that already look good feel native»), а в конце все карточки вместе вспыхивают бликом, чуть увеличиваясь и возвращаясь обратно.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![Анимированное видео Viral Captions для результатов поиска: логотип Subclip и «Add viral captions in one tap» стоят на месте сверху, а под ними прокручиваются семь колонок настоящих карточек стилей субтитров, соседние вверх и вниз, в бесшовном 5-секундном цикле.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor показывает, как набирается промпт и какое видео из него получается:

![Анимированное видео AI Video Editor для шапки: иконка приложения, «AI Video Editor» и слоган «Edit videos with AI, just say what you want» сверху, под ними ряд из семи вертикальных карточек (круговая диаграмма, ИИ-аватар, женщина в горчичном свитере с субтитрами, график роста, моушн-графика вроде «4 HOOK MISTAKES» с рисунком крючка и пронумерованная дорожная карта). В строке промпта набирается «Add captions and a punchy title», и на центральной карточке появляются заголовок «my little SECRET» и субтитры по словам.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![Анимированное видео AI Video Editor для результатов поиска: иконка приложения и «Edit videos with AI, just say what you want» слева; справа большая карточка с ИИ-аватаром между карточкой с графиком и карточкой «4 HOOK MISTAKES». Под ней в строке промпта набирается «Add captions and a punchy title», кнопка отправки превращается в галочку, а карточка с аватаром слегка приближается, пока появляются заголовок «my little SECRET» и субтитры «I add captions» и «in one tap».](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl показывает агента на Mac, который управляет настоящим устройством:

![Анимированное видео Mirror Howl для шапки: слева iPhone с ИИ-аватаром, посередине иконка Mirror Howl и «Your iPhone and iPad live on your Mac's screen», справа рабочий стол Mac с окном веб-камеры, панелью агента, в которой печатаются строки лога, и зеркальным Калькулятором с iPad. Агент нажимает 9, умножить, 8 и равно, на экране 72, потом курсор мыши нажимает AC, а фото перелетает с iPhone в папку Mirror Howl на Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![Анимированное видео Mirror Howl для результатов поиска: слева iPhone с ИИ-аватаром, бренд Mirror Howl и «Your iPhone and iPad live on your Mac's screen», и рабочий стол Mac, где курсор нажимает 9, умножить, 8 и равно на зеркальном Калькуляторе, получается 72, потом AC, а фото перелетает с iPhone в папку Mirror Howl на Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream показывает живые стримы, которые собирает iPad:

![Анимированное видео Panda Stream для шапки: иконка Panda Stream и «Your iPad is the streaming studio» сверху, под ними ряд из пяти кадров живого стрима: камера с ИИ-аватаром, сцена с экраном Mac и камерой рядом, большой стрим по центру, который переключается между картинкой в картинке, полным экраном, камерой и сценой «Be right back» с автозумом на кликах и лупой, и карточка «Be right back» справа с краю.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![Анимированное видео Panda Stream для результатов поиска: иконка Panda Stream, крупное «Your iPad» и «is the streaming studio» слева; справа две колонки карточек живого стрима с красными плашками LIVE бесконечно едут вверх: экраны Mac с камерой в углу, сцены рядом друг с другом, крупные планы ИИ-аватара, лупа над экраном Mac и карточки «Be right back».](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

Каждое из них есть и в виде небольшого MP4, если хочешь пройтись по кадрам: AI Video Editor [шапка](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4) и [поиск](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4), Mirror Howl [шапка](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4) и [поиск](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4), Panda Stream [шапка](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4) и [поиск](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4), а также Viral Captions [шапка](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4) и [поиск](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4).

### Открой их как редактируемые проекты

Видео для шапки и для поиска каждого приложения есть и в виде редактируемого проекта [Subclip](subclip:inline-showcase-projects), где каждая композиция HyperFrames лежит отдельным слоем. Можно открыть любой, поменять заголовок или карточку и экспортировать своё:

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## Шаг 7: собери видео в HyperFrames

HyperFrames превращает HTML-страницу с остановленной таймлайн-анимацией GSAP в видео: перематывает таймлайн на каждый кадр, делает скриншот и кодирует кадры. Каждый кадр вычисляется из времени, поэтому рендер детерминированный, а тот же файл можно открыть в браузере и быстро глянуть.

### Создай проект

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### Скелет композиции

Это сокращённый, но рабочий `index.html` для 5-секундного видео для поиска 1920x1280: один корень композиции с атрибутами тайминга, видеоклип со своим таймингом и остановленный таймлайн GSAP, зарегистрированный в `window.__timelines`. Каждая анимация к концу возвращается в начальное состояние, поэтому видео зацикливается. Для шапки поменяй размер на 3840x1646, а длительность на 6.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

На что опирается HyperFrames: `data-composition-id`, `data-start`, `data-duration`, `data-width` и `data-height` на корне; `data-start`, `data-duration` (и, если нужно, `data-media-start`) на каждом клипе `<video>`, который HyperFrames сам перематывает покадрово (у каждого `<video>` должен быть `id`, иначе он отрендерится застывшим); и таймлайн, созданный с `paused` и зарегистрированный под ID композиции. Не вызывай `tl.play()` и не используй `setTimeout` или CSS-анимации: всё, чем не управляет таймлайн, в рендер не попадёт.

### Сделай цикл бесшовным

App Store зацикливает эти видео, так что последний кадр должен перетекать в первый. Хватает трёх правил:

1. **Каждая анимация к концу возвращается в начало.** Карточка, которая уехала вниз, возвращается; зум, который приблизил, отъезжает обратно; появившийся текст исчезает (или возвращается в состояние t = 0) до `D`.
2. **Прокрутка сдвигается ровно на один период.** Колонка, контент которой повторяется каждые `P` пикселей, сдвигается ровно на `P` за `D` секунд с `ease: "none"`, и кадр на `D` совпадает с кадром на 0. На схеме ниже стена Viral Captions: набор из 2 карточек по 880 px за 5 с.
3. **Видео внутри карточки перетекает в свой первый кадр.** Сам по себе клип на 5 с не зациклится, поэтому я кладу сверху вторую копию на последние 0,5 с, которая начинается на 0,5 с раньше в исходнике, и плавно её проявляю. В момент `D` копия показывает ровно тот кадр, который основной клип показывал в 0.

![Схема: почему 5-секундное видео для поиска зацикливается без шва. В t = 0 с колонка на y = 0. В t = 2,5 с она линейно сдвинулась на 440 px, на одну карточку. В t = 5,0 с она сдвинулась на 880 px, на один набор из 2 карточек. Поэтому кадр на 5,0 с выглядит точно как кадр на 0 с, и цикл начинается заново с 0 с. Семь колонок, в каждой повторяются 2 стиля субтитров; шаг карточки 440 px, набор 880 px; чётные колонки идут вверх, нечётные вниз, ease «none», длительность 5 с.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Приём с наплывом для клипа в 6-секундной шапке:

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### Паттерн 1: набирается промпт, потом появляется результат

Вся идея AI Video Editor в «скажи, что хочешь», так что видео для поиска показывает ровно это: в строке промпта набирается «Add captions and a punchy title», нажимается кнопка отправки, и карточка над строкой превращается в отредактированное видео с заголовком и субтитрами по словам. Каждый символ это отдельный span, который проявляется по таймлайну; результат идёт сразу после отправки.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

Шапка использует тот же ход на ряде из семи карточек, каждая из которых это настоящее превью шаблона или настоящий экспорт: графики, «4 HOOK MISTAKES», дорожная карта и аватар.

### Паттерн 2: субтитры и плашки никогда не закрывают лицо

Здесь субтитры и есть продукт, так что они должны выглядеть как настоящий результат приложения, а субтитр поверх чьего-то рта выглядит как баг. Я посмотрел, где в каждом исходном клипе лицо, и расставил текст вокруг него: субтитры в нижней трети, под подбородком; тег заголовка над головой; плашка промпта под карточкой, а не поверх неё.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

Если лицо двигается внутри клипа, проверь несколько кадров через `npx hyperframes snapshot` и сдвинь текст для этого клипа, а не выбирай одну позицию на всё видео.

### Паттерн 3: жёсткие склейки между строками субтитров

Строки субтитров сменяются жёсткой склейкой: уходящая строка исчезает в том же кадре, где начинается следующая, как в настоящем экспорте. Если строки плавно перетекают друг в друга, несколько кадров не читается ни одна. Слова внутри строки по-прежнему появляются в момент, когда их произносят, тайминги берутся из транскрипта клипа с аватаром.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### Паттерн 4: бесконечная вертикальная прокрутка карточек с результатом

Видео Panda Stream для поиска это две колонки кадров живого стрима, которые бесконечно едут вверх. В каждой колонке 9 карточек трёх видов (в одной колонке картинка в картинке со следящим зумом, сцена рядом и «Be right back»; в другой лупа, камера и экран с зумом на кликах), так что контент повторяется каждые 3 карточки. Каждый кадр стрима собран заново по настоящей геометрии сцен приложения, с настоящим снимком экрана Mac и аватаром в роли камеры, включая собственную пружину зума приложения и наплыв 300 мс. Композиция собрана в 3840x2560 и в конце уменьшена до 1920x1280, так мелкий текст в кадрах остаётся чётким.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

Клади в каждую колонку больше карточек, чем нужно для видимой высоты, даже после сдвига на целый период (здесь 9 карточек на 3 вида), иначе ближе к концу цикла снизу откроется дырка. CSS-маска, которая растворяет колонки сверху и снизу, прячет места, где карточки появляются и уходят.

### Паттерн 5: рабочий стол, где агент управляет устройством

Идея Mirror Howl в том, что «твои iPhone и iPad живут на экране Mac», и сильнее всего это показывает агент, который этим пользуется. В шапке iPhone и рабочий стол Mac с зеркальным Калькулятором с iPad: панель агента печатает шаги, нужные клавиши вспыхивают, на экране 9, потом 72; потом управление берёт мышь и нажимает AC; а фото перелетает с iPhone в папку Mirror Howl на Mac. Всё собрано из настоящих снимков окон приложения, придуман только тайминг.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

Нажатие AC в конце не просто красивый ход: именно оно возвращает экран калькулятора в состояние первого кадра, и цикл смыкается.

### Паттерн 6: тап, потом карточки по одной, потом блик

Шапка Viral Captions рассказывает «in one tap» как маленькую историю. Первую секунду логотип и заголовок стоят по центру, а рука тапает по слову «tap» с кругом ряби. Потом текст уезжает наверх, семь видео с субтитрами появляются по одному слева направо, а в конце все карточки вместе вспыхивают бликом, чуть увеличиваясь и возвращаясь обратно. Это история, а не бесшовный цикл: когда App Store проигрывает её снова, она начинается заново с тапа.

Сокращённый набросок таймлайна (не точный исходник слоя):

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

Я собрал его, правя слой HyperFrames внутри общего [проекта Viral Captions](https://www.subclip.app/showcase/o66Hn37) размером 3840x2160, отрендерил в 4K и вырезал полосу шапки из середины:

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### Итерации по фидбеку

Ни одно видео не получилось с первого раза. Раунды правок, каждый в одну строку:

- «Карточки интерфейса»: забракованы, только результаты (см. выше).
- Карточки покрупнее.
- В шапке слоган, а не только название приложения: «Edit videos with AI, just say what you want», «Your iPhone and iPad live on your Mac's screen», «Your iPad is the streaming studio».
- Никакой пустоты слева. Раскладки с пустой полосой перебалансированы, чтобы контент заполнял кадр.
- Для Viral Captions: сначала большая карточка справа, потом горизонтальная карусель, потом вертикальная прокрутка; а дальше «подними текст» и «возьми цветной вордмарк».

После каждого раунда смотри кадры (`npx hyperframes snapshot --at 0,1,2.5,4`), а не рендери всё целиком.

### Проверка, рендер и кодирование

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

Строка `ffprobe` должна показать один видеопоток (h264, твой размер, 30/1, yuv420p), ни одного аудиопотока и длительность ровно 5.000000 (или 6.000000 для шапки).

Проверка ругнулась на контраст бирюзового «clip» в вордмарке Subclip (около 2:1 на белом). Я оставил его специально: это цвет бренда, и слово крупное. Такие предупреждения решай сам, не давай агенту молча «чинить» твой бренд.

### Проверь цикл цифрами

Поставь первый и последний кадр рядом и измерь их. Сначала саму композицию: кадр на 0 и кадр на `D` должны быть одной и той же картинкой.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Потом отрендеренный файл, первый кадр против последнего:

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Что вышло у меня: кадры Panda Stream на 0 с и 5 с дали SSIM 0.987 и PSNR 38 dB (разница была только в клипах аватара, которые играют в плитках камеры). Для отрендеренных файлов, первый кадр против последнего: шапка Mirror Howl 0.997 и 44 dB, её видео для поиска 0.991 и 39 dB. Последний кадр стоит за один кадр до точки цикла, так что он никогда не совпадает полностью, а быстрая прокрутка в этом втором тесте даёт меньше даже при идеальном цикле; там верь тесту по кадрам композиции и смотри на пару глазами. Сломанный цикл, например карточка, которая встаёт на 40 px мимо, или текст, который так и не исчез, даёт явное падение и сразу бросается в глаза.

## Шаг 8: загрузка через UI или через API

Всё это можно загрузить, перетащив файлы в App Store Connect, или через App Store Connect API. Я выбрал API, чтобы агент сделал это для всех четырёх приложений, но покажу оба способа. Полные скрипты со всеми запросами лежат в [гайде по App Store Connect API для скриншотов, шапки и ассетов для поиска](/blogs/app-store-connect-api-screenshots-header-search-assets).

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

С тремя другими приложениями было так же. Когда я позже переделывал слайды, скрипт сначала удалял скриншоты в наборе для этого типа экрана, а потом загружал PNG из папки в порядке имён, так что имена файлов (`01-cover.png`, `02-...`) задают порядок в сторе.

### Шапка и видео для поиска через веб-интерфейс

На той же странице версии в App Store Connect эпохи iOS 27 есть раздел креативных ассетов, а в боковой панели приложения есть Asset Library. Загрузи туда шапку (картинку или видео) и картинку или видео для результатов поиска, потом сохрани. Их проверяют вместе с версией.

### Видео для шапки и для поиска через API

Они идут через **App Asset Library**, а не через наборы скриншотов. Эндпоинты я нашёл в спецификации OpenAPI для App Store Connect (версия 4.6.1), потому что страницы документации рендерятся на JavaScript и агенту отдавали только заголовки. Порядок для одного файла:

1. `GET /v1/apps/{id}/assetLibrary`, чтобы получить библиотеку приложения.
2. `POST /v1/appAssetLibraryVideos` (или `/v1/appAssetLibraryImages` для картинки) с `category: "CREATIVE_ASSETS"`, именем файла, размером и `referenceName`.
3. `PUT` каждой части на её URL из `uploadOperations`, потом `PATCH` ассета с `uploaded: true`.
4. Опрашивай, пока статус не уйдёт из `AWAITING_UPLOAD` и `UPLOAD_COMPLETE`. У меня он стал `PREPARE_FOR_SUBMISSION`; при `FAILED` приходит `stateDetails`.
5. `POST /v1/appAssetLibraryPlacements` с `placementType` `PRODUCT_PAGE_HEADER_ASSET` или `APP_STORE_SEARCH_RESULTS_ASSET` на en-US `appStoreVersionLocalization` версии.

**Замена** уже размещённого видео для шапки или поиска требует ещё одного шага. На локализации может быть только одно размещение каждого типа, поэтому сначала получи список её размещений и удали старое того же типа: `GET /v1/appStoreVersionLocalizations/{id}/placements`, потом `DELETE /v1/appAssetLibraryPlacements/{id}`. Старый ассет остаётся в библиотеке, удаляется только его размещение.

**Один подвох:** `referenceName` нельзя использовать повторно. Мою вторую загрузку с тем же именем, что и у первой, отклонили, так что давай каждой загрузке новое имя, например с версией и датой или с «v2».

Вот скрипт, который я запускал для всех четырёх приложений, в обобщённом виде. Он находит черновик iOS-версии приложения, заменяет существующее размещение того же типа на en-US локализации, загружает файл и размещает его:

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Запускай по разу на файл:

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

Все размещения вернулись `ACTIVE`, а видео стояли в `PREPARE_FOR_SUBMISSION`, пока версия не уйдёт на проверку. Среди других типов размещения в спецификации есть `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` и ассеты для in-app событий. Соседний гайд, [гайд по App Store Connect API для скриншотов, шапки и ассетов для поиска](/blogs/app-store-connect-api-screenshots-header-search-assets), копает глубже: какие статусы ты увидишь, что ещё есть в библиотеке и как читать спецификацию. Как отправить всю версию через API, смотри в статье [про запуск iOS-приложения через App Store Connect API и агента](/blogs/launch-ios-app-app-store-connect-api-agent).

В этой сессии ничего не отправлялось на проверку. Всё ждёт в черновике 2.0, пока я сам его не отправлю.

## Особенности отправки на проверку

Визуал занял один день. Ещё день мелких правок ушёл на то, чтобы подготовить четыре приложения (Viral Captions, AI Video Editor, Mirror Howl и Panda Stream) к App Review 14 декабря 2026 года. Ниже каждая проблема и то, что её решило. Вызовы API за ними, вместе со скриптами, есть в [гайде по App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets).

### Media Manager хочет ещё и набор для iPhone 6,1"

Новый Media Manager в App Store Connect показывает слот "iPhone with Dynamic Island (medium display)" пустым, если ты загрузил только набор 6,7" (`APP_IPHONE_67`). Я уменьшил те же слайды до 1179x2556 и загрузил их как `APP_IPHONE_61`:

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

После этого в библиотеке ассетов появляются группы размещений `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` и `IPAD_13_PROFILE`. Для нового типа экрана набора скриншотов ещё не было, поэтому скрипт замены должен создавать набор, если его нет, а не рассчитывать, что он уже существует. Приложение только для iPad (`TARGETED_DEVICE_FAMILY = 2`, как Panda Stream) может оставить вкладки iPhone пустыми.

### TestFlight: каждой сборке нужна своя бета-проверка

- Каждой сборке нужно своё одобрение Beta App Review. Одобрение старой сборки на новую не переносится, а сборки TestFlight в любом случае истекают через 90 дней.
- `POST /v1/betaAppReviewSubmissions` ответил `422 ENTITY_UNPROCESSABLE` с текстом "Please try again later" и без причины. Мы проверили обычные причины: у одной сборки было пустое поле "What to Test", и мы его заполнили; email для отзывов и контакт были указаны; `usesNonExemptEncryption` был false; сборки были собраны релизным Xcode. Запрос всё равно отклоняли.
- В новой веб-версии на странице группы TestFlight нет кнопки Submit. Сначала проверь, нет ли баннера с непринятым соглашением, потом отправь сборку в App Store Connect: там видна настоящая причина, а не голый 422.

### Support URL, marketing URL и What's New

- **Support URL не может быть ссылкой `mailto:`.** PATCH ответил 409. Сделай раздел Support с email поддержки на настоящей странице (мы добавили `#support` на сайт каждого приложения на GitHub Pages) и укажи Support URL туда. Marketing URL может вести на другую страницу; у нас это страницы проектов на prosamik.com.
- **What's New нельзя задать для первой версии 1.0.** `whatsNew` ответил `409 STATE_ERROR`. Оставь поле пустым до первого обновления.

### Поля, которые нужно заполнить до Add for Review

App Store Connect требует всё это до Add for Review, и каждое поле можно задать через API:

- `copyright` у версии в App Store.
- Основная и дополнительная категория в информации о приложении. Если в дополнительной уже стоит категория, которую ты хочешь сделать основной, получишь "You may not select the same category twice", так что сначала поменяй дополнительную.
- `contentRightsDeclaration` у приложения.
- Полная декларация возрастного рейтинга. В ней около 26 вопросов, и у нового приложения большинство из них не заполнено.
- Контакт для проверки и заметки для App Review. Контакт мы скопировали из данных бета-проверки приложения в TestFlight.

### App Privacy только в веб-интерфейсе

Ответы App Privacy через API не задать, так что заполняй их в App Store Connect:

- Приложение без аналитики и без сервера: "Data Not Collected".
- Приложение с PostHog: Email, User ID, Product Interaction и Diagnostics для "Analytics", плюс Coarse Location (из GeoIP) и Device ID (ID установки для аналитики). Всё связано с пользователем, ничего не используется для отслеживания.
- Каждый тип данных публикуется сам, как только ты заканчиваешь его диалог. Одной общей публикации в конце нет.
- Когда мы добавили цель к уже сохранённому типу данных, "Linked to user" снова переключилось на No. В конце открой каждый тип ещё раз и проверь.

### Заметки для проверки, если приложению нужен компаньон

Для Mirror Howl нужен Mirror Howl for Mac, а для функции управления нужен Developer Mode из iOS 27. Проверяющий, который об этом не знает, отклонит приложение, поэтому в заметках для App Review написано:

- как получить приложение для Mac (ссылка на релизы на GitHub);
- как его проверить, шаг за шагом;
- что iOS-приложение использует только публичные API, а управление идёт через сервисы macOS для устройств разработчика, те же, что использует Xcode;
- что всё остальное работает без Developer Mode.

В заметках Panda Stream объясняется, где скачать отправитель для Mac и как связать его с устройством, и что выход в эфир необязателен, потому что для него нужен ключ трансляции.

### Чек-лист рисков при проверке

Перед отправкой я прошёлся по каждому приложению и проверил то, из-за чего приложения часто отклоняют:

- **Доступ на время, который продаётся как расходуемая покупка (consumable).** Доступ, который заканчивается, должен быть подпиской или невозобновляемой подпиской.
- **Товарные знаки конкурентов в ключевых словах**, например "tiktok editor". Убери их.
- **"Beta" или TestFlight в описании в App Store.** Страница в магазине описывает выпущенное приложение.
- **Код под GPL или AGPL** в сборке для App Store. Проверь свою лицензию и лицензию каждой зависимости.
- **Sign in with Apple**, если в приложении есть вход через Google.
- **Удаление аккаунта** внутри приложения, если в нём есть аккаунты.
- **Restore Purchases**, если в нём что-то продаётся.

### Два наших собственных бага

**Видео HyperFrames замирало в экспортах Subclip.** Видео внутри слоя HyperFrames весь клип показывало свой первый кадр. Рендерер брал кадры видео только с публичных HTTPS-адресов, а медиа проекта ему передавалось как адрес `127.0.0.1`. Второй путь захвата, для экспорта сегментов и стоп-кадров `view_frame`, вообще не подставлял кадры видео. Исправление в коде AI Editor (оно выйдет со следующей сборкой приложения) связывает видео проекта с папкой рендера как локальные файлы и использует инжектор кадров видео из движка HyperFrames. Внутри слоя HyperFrames медиа проекта указывается так:

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

Общий проект Subclip показывает видео на своей странице-витрине, только если у него есть готовый полный экспорт текущей версии. После правки экспортируй ещё раз, чтобы на странице было видео текущей версии.

**Редактор на iOS округлял длину проекта вверх до целых секунд.** Клип, который заканчивался на 12,03 с, давал проект на 13 с. Теперь длина всегда равна концу последнего элемента, растёт прямо во время перетаскивания и возвращается на место, когда ты отпускаешь. Чем бы ты ни делал видео, проверь его настоящую длину перед загрузкой: её выводит строка `ffprobe` из шага 7.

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
| Вторую загрузку шапки или видео для поиска с тем же `referenceName` отклонили | В библиотеке ассетов имена нельзя использовать повторно | Давай каждой загрузке новый `referenceName` (добавь «v2» или дату) |
| Новое видео для шапки или поиска должно заменить уже размещённое | На локализации уже есть размещение этого типа | `GET /v1/appStoreVersionLocalizations/{id}/placements`, `DELETE /v1/appAssetLibraryPlacements/{id}` для того же типа, потом размести новый ассет |
| Заметный скачок, когда видео зацикливается | Анимация не возвращается в начало, или прокрутка сдвигается больше или меньше, чем на один период | Заканчивай каждую анимацию там, где она началась, сдвигай прокрутку ровно на один период с `ease: "none"` и сравнивай кадры на 0 с и в конце |
| Клип внутри карточки дёргается в точке цикла | К концу клип не стоит на своём первом кадре | Наложи вторую копию с наплывом на последние 0,5 с, чтобы она пришла к первому кадру |
| Первые версии трёх видео забраковали | Они показывали интерфейс приложения, а не то, что оно делает | Показывай результат: готовые видео, стримы, устройство, которым управляют |
| Media Manager показывает слот iPhone 6,1" пустым | Загружен только набор 6,7" (`APP_IPHONE_67`) | Загрузи копии 1179x2556 как `APP_IPHONE_61` и создай набор, если его нет |
| `POST /v1/betaAppReviewSubmissions` отвечает 422 "Please try again later" | Причина не указана; в нашем случае дело было не в пустом What to Test, не в контакте и не в шифровании | Проверь, нет ли баннера с непринятым соглашением, потом отправь в App Store Connect, чтобы увидеть настоящую причину |
| Сохранение Support URL отвечает 409 | Ссылку `mailto:` не принимают | Укажи настоящую страницу с разделом Support |
| Установка What's New отвечает `409 STATE_ERROR` | Это первая версия приложения, 1.0 | Пропусти What's New до первого обновления |
| "You may not select the same category twice" | В дополнительной категории уже стоит та, которую ты хочешь сделать основной | Сначала поменяй дополнительную, потом основную |
| В App Privacy "Linked to user" снова стоит No | Добавление цели к сохранённому типу данных сбросило его | В конце открой каждый тип данных заново и выставь снова |
| Видео в слое HyperFrames застывает на первом кадре в экспорте Subclip | Старые сборки приложения передавали медиа проекта рендереру как адрес `127.0.0.1` | Обнови приложение; указывай медиа как `subclip-media://asset/<id>` |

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

В этом прогоне: скриншоты iPhone 1290x2796 (набор 6,9 дюйма), скриншоты iPad 2732x2048 для набора 13 дюймов, шапка 3840x1646 (6-секундное видео у всех четырёх приложений; Viral Captions начинал с PNG), где главное лежит внутри безопасной зоны x от 1097 до 2743, y от 493 до 1154, и видео для результатов поиска 3:2 в 1920x1280 (до 3840x2560). Видео в H.264, yuv420p, 30 fps, без аудиодорожки. Перед экспортом сверься с актуальным списком в App Store Connect, Apple его меняет.

### Можно ли использовать на скриншотах App Store людей и руки, сгенерированные ИИ?

Я использовал сгенерированных ИИ людей и руки, а экраны у них в руках это настоящее приложение. Главное, чтобы показанный интерфейс был настоящим, а подписи не обещали функций, которых в приложении нет. Не выдавай ИИ-людей за реальных клиентов или их отзывы.

### Чем шапка отличается от ассета для результатов поиска?

Шапка это широкая картинка (или видео) вверху страницы продукта в iOS 27, здесь 3840x1646. Ассет для результатов поиска это картинка или видео 3:2, которое показывается, когда твоё приложение появляется в поиске App Store. Это отдельные загрузки с отдельными размещениями, и оба проверяются вместе с версией.

### Какой длины может быть видео для поиска и нужен ли звук?

От 5 до 30 секунд, 30 или 60 fps. В поиске оно играет без звука, поэтому у моих видео вообще нет аудиодорожки (`ffmpeg -an`). Каждое видео для поиска длится ровно 5 секунд, а каждое видео для шапки около 6 секунд, всё в 30 fps и собрано так, чтобы зацикливаться без скачка.

### Может ли App Store Connect API загрузить шапку и видео для поиска?

Да. Они идут через App Asset Library: создай в библиотеке ассет-картинку или ассет-видео с новым `referenceName`, загрузи байты, потом создай размещение типа `PRODUCT_PAGE_HEADER_ASSET` или `APP_STORE_SEARCH_RESULTS_ASSET` на локализации версии. Чтобы заменить ассет, сначала удали старое размещение того же типа. Мои вернулись `ACTIVE`.

### Сколько скриншотов загружать?

Я сделал по 6 на устройство: обложка с главным обещанием, дальше по одной функции на слайд. Apple разрешает до 10 на каждый размер экрана. Загрузи самый большой размер iPhone, и Apple уменьшит его для iPhone поменьше. Поэтому я и удалил старый набор 6,5 дюйма. Новый Media Manager всё равно показывает слот 6,1 дюйма "iPhone with Dynamic Island (medium display)" пустым, поэтому я загрузил ещё и копии 1179x2556 как `APP_IPHONE_61`.

### Что нужно App Store Connect, чтобы сработало Add for Review?

Кроме скриншотов и сборки: copyright, основная и дополнительная категория, декларация прав на контент, полная анкета возрастного рейтинга, контакт для проверки с заметками, Support URL на настоящую веб-страницу (не `mailto:`) и ответы App Privacy. Всё, кроме App Privacy, можно задать через App Store Connect API; App Privacy заполняется только в веб-интерфейсе.

### Можно обойтись без Figma и генерировать слайды напрямую?

Можно, но если Figma остаётся в процессе, каждый слайд можно поправить руками. С MCP агент берёт на себя однообразную вёрстку, а ты всё равно исправляешь заголовок за десять секунд.

## Что дальше

Если хочешь скриншоты без агента, начни со статьи [про создание скриншотов App Store в Figma вручную](/blogs/how-to-create-app-store-screenshots-figma). Если с агентом, настрой Figma по [гайду про макеты через Figma MCP](/blogs/design-app-mockups-figma-ai-agent-mcp), поставь [Mirror Howl](/projects/mirror-howl) для настоящих экранов ([свежий релиз](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), собери видео в HyperFrames или начни с одного из [редактируемых проектов-примеров](https://www.subclip.app/showcase/1QjBf6T) и возьми скрипты загрузки из [гайда по App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets). Когда будешь готов отправлять, статья [про запуск iOS-приложения через App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) расскажет про остальной релиз.
