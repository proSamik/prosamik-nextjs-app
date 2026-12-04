---
title: Как сгенерировать варианты иконки приложения в Codex CLI и выбрать лучший в Figma
seoTitle: Иконка приложения через Codex CLI и выбор в Figma
description: Генерируем иконки iOS-приложения через codex exec и встроенный инструмент для картинок, дорабатываем по кругам, сравниваем в Figma и ставим победителя в Xcode.
category: ИИ-агенты
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: сгенерировать иконку приложения нейросетью
keywords: [иконка приложения нейросетью, codex cli генерация изображений, codex exec image, идеи для иконки приложения ии, иконка ios приложения 1024, промпт для иконки приложения, codex exec -i image, сравнить иконки в figma, appiconset один размер, размер иконки на домашнем экране]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: В AI Video Editor от Subclip для iPhone стоит иконка с сидящим пингвином из этого поста: её выбрали из нескольких кругов вариантов Codex, сравнивая их в Figma.
rankizzBlurb: Rankizz показывает, попадают ли твои гайды про приложения и ИИ-инструменты в топ Google и в цитаты ИИ-поиска. Есть веб-приложение, REST API и MCP-сервер.
---

Codex CLI умеет генерировать варианты иконки приложения по письменному брифу и референсу, а агент раскладывает все варианты в Figma, чтобы ты мог их сравнить. После этого гайда у тебя будет повторяемый цикл: бриф, генерация через `codex exec`, просмотр в Figma, правка фаворита, проверка в размере домашнего экрана, установка в Xcode.

По этому циклу я делал иконку для AI Video Editor от Subclip. За один день вышло несколько кругов вариантов с буквами от A до T: абстрактные знаки play, пингвин-маскот в разных позах, вариации логотипа "Sub" и в конце пингвин, который сидит за изогнутым видеотаймлайном. Эта иконка сейчас стоит в приложении. Codex и Figma вёл Claude Code, а я выбирал и поправлял.

![Раздел "App icon options" в Figma: ряды вариантов иконки. Абстрактные знаки play и первые пингвины в гарнитуре, пингвины с кнопкой play или треугольником "AI", шесть вариантов логотипа "Sub", пингвины в полный рост с логотипом Sub, пингвины с редактором на телефоне и сидящие пингвины T1-T3 с изогнутой таймлайн. Ещё T3W на белом фоне и три скруглённых знака из 3D-слоёв.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## Зачем генерировать варианты, а не одну иконку

- **Иконку, которую ты ещё не видел, не опишешь.** Мои первые брифы были вполне разумными, а результаты всё равно не те. Когда я увидел десять вариантов сразу, стало ясно, чего хочу ("четвёртый, но с простой кнопкой play").
- **Правки почти бесплатные.** Codex умеет редактировать прикреплённую картинку, так что "тот же пингвин, белый фон" это ещё один запуск, а не новый дизайн.
- **Figma хранит историю.** Каждый круг остаётся на доске, поэтому я мог вернуться к варианту трёхкруговой давности (из K получились K2, K3, а потом серия T).
- **Ничего не уходит в релиз вслепую.** Моё правило для агента: сначала всегда показывать варианты в Figma, и только потом что-то ставить.

## Коротко

1. Напиши бриф в файл (`BRIEF.md`): что рисовать, точные имена файлов, 1024 x 1024, квадрат без скруглений на весь холст, без прозрачности и список того, чего нельзя.
2. Запусти `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`. Промпт до `-i`, stdin закрыт.
3. Проверь каждый PNG через `sips` (ширина 1024, `hasAlpha: no`) и посмотри на него глазами.
4. Разложи все варианты в одной секции Figma как фреймы 450 x 450 с подписями через `set_image_fill` с локальным путём.
5. Выбери один, доработай его в новом запуске Codex с приложенным фаворитом и проверь в размерах от 60 до 180 px.
6. Скопируй победителя в `AppIcon.appiconset/AppIcon-1024.png` и пересобери.

## На чём я это делал

| Пункт | Значение |
|---|---|
| Генерация картинок | Codex CLI 0.172 (`codex exec`), его встроенный инструмент для картинок (для встроенного инструмента `OPENAI_API_KEY` не нужен) |
| Драйвер | Claude Code: запускает Codex в фоне и кладёт результаты в Figma |
| Figma | Talk to Figma MCP и плагин, одна секция "App icon options" |
| Приложение | iPhone-приложение на SwiftUI, каталог ресурсов с одной иконкой 1024 x 1024 |
| Бренд | Циан `#26C9D6`, тёмно-синий `#153592`, белый и пингвин-маскот со страницы 404 на сайте |

## Шаг 1: напиши бриф в файл

Длинные промпты в командной строке ломаются на кавычках и обрезаются в логах. Поэтому бриф каждого круга я писал в файл в папке с результатами и говорил Codex следовать ему. Так выглядел первый круг с пингвином (сокращённо):

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

Что сделало брифы рабочими:

- **Точные имена файлов**, чтобы агент мог их дождаться и разложить без догадок.
- **"Full-bleed square, no rounded corners, no transparency."** iOS сама скругляет углы, а в иконках для App Store не бывает альфа-канала.
- **Список "STRICT" с запретами.** Каждый пункт в нём это правка из прошлого круга.
- **"Readable at 60px".** Это подталкивает модель к крупным простым формам.
- **"Do not stop until the files exist".** Без этого запуск иногда заканчивался сразу после описания плана.

## Шаг 2: запусти codex exec и обойди две ловушки

Вот команда, которая сработала. Запускай её из папки с брифом и референсом:

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

По дороге я попал в две ловушки:

| Симптом | Причина | Решение |
|---|---|---|
| Codex сразу завершается с `Reading prompt from stdin...` и `No prompt provided via stdin.` | `-i` принимает список файлов (`-i, --image <FILE>...`). В `-i ref.png "prompt"` промпт прочитался как вторая картинка, и у Codex не осталось промпта | Поставь промпт до `-i` |
| Запуск вечно висит после `Reading additional input from stdin...`, картинок нет | При запуске в фоне `codex exec` ждал ещё ввода из stdin | Закрой stdin через `< /dev/null` |

Дальше жди файлы, а не гадай со временем:

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

Для каждого файла должно быть `pixelWidth: 1024` и `hasAlpha: no`. Если у картинки есть альфа-канал, попроси перегенерировать с "no transparency" или залей прозрачность цветом фона.

В логах ещё были MCP-ошибки при старте Codex (серверы в моём конфиге Codex, которым нужен вход в аккаунт). На генерацию картинок они не влияли, но с чистым конфигом Codex лог читать проще.

## Шаг 3: правь фаворита, а не начинай заново

Когда я выбирал вариант, следующий бриф прикреплял эту картинку и менял что-то одно. Так персонаж и стиль не уплывали от круга к кругу:

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

Ключевая фраза здесь "Keep everything the same except". Мои круги по порядку, с моими комментариями:

| Круг | Что пробовал | Мой комментарий |
|---|---|---|
| A-D | Абстрактные знаки play и первый маскот | D какое-то время стоял в приложении |
| I | Пингвин в гарнитуре | "Don't use headset" |
| K-N | Пингвин с телефоном, в очках, с облачком речи, с нейросетевой кнопкой play | "I like the 4th, but use a simple play button" |
| N2-N6 | Простая кнопка play, "AI" внутри, по центру, белый и градиентный фон | "Penguin to the center, looking at the camera"; "use white background" |
| S1-S6 | Логотип "Sub" без пингвина | "Show other options than the penguin" |
| P1-P3 | Пингвин в полный рост с логотипом Sub | Оставил как варианты |
| K2, K3 | Возврат к K, с настоящим редактором на экране телефона | "Use this image but with our editor interface" |
| T1-T3 | Пингвин сидит за изогнутым таймлайном, по понравившейся миниатюре | T3 установлен |
| T3W | T3 на белом | Оставил как вариант |

Из этого вышли два правила. Никогда не использовать звёзды и блёстки как знак "AI" (они выглядят как в любом другом ИИ-приложении). И всегда показывать картинку, прежде чем она попадёт в приложение.

## Шаг 4: разложи каждый круг в Figma

Сетка вариантов лучше папки с файлами. Я попросил Claude Code раскладывать каждый круг в одну секцию Figma через Talk to Figma MCP, по одному ряду на круг:

- Фреймы 450 x 450 с шагом 600 px, ряды с шагом 700 px.
- Каждый фрейм заливается через `set_image_fill` с локальным `imagePath`, base64 не нужен.
- Под каждым фреймом подпись ("T3 Timeline, close crop"), у ряда заголовок ("Full penguin holding Sub logo"), Inter 28.
- У абстрактных знаков скругление, чтобы заранее увидеть маску iOS, у картинок с пингвином его нет.
- После каждого ряда экспорт секции в масштабе 0.25 и просмотр.

Одно правило важнее раскладки: **агент никогда не двигает секцию**. Я поставил её руками, так что новые ряды идут под последним, а секция только растёт вниз. Это я понял после того, как агент однажды её переставил. Как вообще агент работает в Figma, написано в [дизайне мокапов приложения в Figma с ИИ-агентом](/blogs/design-app-mockups-figma-ai-agent-mcp).

## Шаг 5: проверь иконку в размере домашнего экрана

В картинке 1024 px не видно проблем, которые вылезают на 60 px. Во время работы над иконкой я этого не проверял. Сравнение ниже я сделал, пока писал этот пост, через ImageMagick и скруглённую маску в стиле iOS:

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![Финалисты в 180, 120 и 60 пикселей на светлом и тёмном фоне: K3 (пингвин с телефоном), T1, T2, T3 (установлен) и T3W. На 60 пикселях лицо пингвина и цветные полосы таймлайна у T1 и T3 ещё читаются, а экран телефона в K3 превращается в шум.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

Что видно: у дизайнов T на 60 px остаются читаемое лицо и цветные полосы, а экран телефона в K3 превращается в пятно. У T3 кадр плотнее, лицо самое крупное, поэтому он читается лучше всех. Белый фон у T3W сливается со светлым домашним экраном. Делай эту проверку до выбора, а не после.

## Шаг 6: установи победителя

Свежие версии Xcode принимают одну иконку 1024 x 1024 и сами делают остальные размеры. В моём `Contents.json` одна запись:

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

Установка сводится к копированию, со старой иконкой в бэкап:

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

Ещё я положил копию 256 px в отдельный набор изображений (`sips -Z 256`) для логотипа в шапке приложения, чтобы маскот внутри совпадал с иконкой на домашнем экране. Пересобери и установи приложение, и новая иконка появится на устройстве. Если нет, один раз удали приложение с телефона: домашний экран кеширует иконки.

## Если что-то не работает

| Симптом | Причина | Решение |
|---|---|---|
| `No prompt provided via stdin.` | Промпт стоит после `-i` и читается как картинка | Сначала промпт, потом `-i file.png` |
| Запуск висит на `Reading additional input from stdin...` | stdin остался открытым | Добавь `< /dev/null` |
| Файлов меньше, чем просил | Запуск остановился после одной-двух картинок | Добавь "Do not stop until all N files exist" и жди по числу файлов |
| `hasAlpha: yes` | Прозрачный фон | Попроси "no transparency" или залей цветом фона |
| Постоянно лезут звёзды и блёстки | Так модель по умолчанию изображает "AI" | Вписывай их в STRICT в каждом брифе |
| Персонаж меняется от круга к кругу | Новый промпт без референса | Прикрепи фаворита через `-i` и напиши "keep everything the same except" |
| На телефоне всё ещё старая иконка | Кеш иконок домашнего экрана | Удали приложение и поставь заново |

## Безопасность

- **Не прикладывай к облачной модели приватные картинки.** Референсы уходят сервису картинок. Бери фирменные материалы, которые принадлежат тебе, а не фото людей.
- **Не клади в бриф логотипы чужих компаний.** Идея с таймлайн у меня родилась из миниатюры с логотипами брендов редакторов. В брифе было сказано взять только композицию. И App Review, и закон о товарных знаках к этому внимательны.
- **Запускай Codex в узкой песочнице.** `-s workspace-write` с `-C` на папку с иконками не даст ему писать куда-то ещё. Для задач с картинками не используй флаги обхода защиты.
- **Храни прошлую иконку.** Делай бэкап перед каждой установкой, чтобы откатиться одним копированием.

## Если ты делаешь это через ИИ-агента

- Пусть он пишет бриф в файл и показывает его тебе до запуска Codex.
- Пусть кладёт каждый вариант в Figma и ждёт твоего выбора. Ставить иконку, которую ты не видел, значит зря тратить сборку.
- Каждый круг давай ему список запретов из твоих прошлых комментариев.
- Скажи ему, что позиция секции в Figma твоя: он только добавляет ряды и увеличивает высоту.
- Пусть перед отчётом проверит размер, альфа-канал и превью в 60 px.

## Проверка с агентом

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## Частые вопросы

### Умеет ли Codex CLI генерировать картинки?

Да. `codex exec` может использовать встроенный инструмент Codex для генерации изображений. В моей настройке отдельный API-ключ не понадобился, и он умеет редактировать картинку, которую ты прикрепил через `-i`.

### Почему codex exec пишет "No prompt provided via stdin"?

Промпт стоит после `-i`. Этот флаг принимает список файлов, поэтому промпт прочитался как ещё одна картинка. Поставь промпт первым.

### Почему codex exec зависает в скрипте?

Он ждёт ввода из stdin. Добавь `< /dev/null` к команде, когда запускаешь её в фоне или из другого агента.

### Какого размера должна быть иконка iOS-приложения, сгенерированная ИИ?

1024 x 1024 пикселей, квадрат без скруглённых углов и без прозрачности. Маску со скруглением накладывает iOS, а актуальный Xcode делает остальные размеры из этой одной картинки.

### Как обсудить варианты иконки с командой?

Положи все варианты с подписями в одну секцию Figma, по ряду на круг. Их удобно сравнивать рядом и комментировать, а история кругов остаётся на виду.

### Как сделать, чтобы ИИ-иконка читалась на домашнем экране?

Проси крупные простые формы, "readable at 60px", а перед выбором посмотри её в размерах от 60 до 180 px со скруглённой маской на светлом и тёмном фоне.

## Что дальше

Остальную дизайнерскую работу в том же файле разобрано в [дизайне мокапов приложения в Figma с ИИ-агентом](/blogs/design-app-mockups-figma-ai-agent-mcp). Как использовать Codex с другими инструментами, смотри в [подключении MCP-сервера к Codex CLI](/blogs/codex-mcp-server-setup), а про картинки для магазина читай в [создании скриншотов для App Store в Figma](/blogs/how-to-create-app-store-screenshots-figma). Пингвин живёт в AI Video Editor для iPhone от [Subclip](subclip:inline-app-icon).
