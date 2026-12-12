---
title: Как исправить сборку TestFlight, которая зависла в Processing в App Store Connect (что делать по порядку)
seoTitle: Как исправить билд TestFlight, зависший в Processing
description: Сборка висит в Processing несколько дней? Проверь приложение, подожди 24 часа, напиши в Apple, потом делай bisect. У меня виновата была папка payload.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: билд testflight завис в processing
keywords: [app store connect сборка зависла в processing, testflight завис в processing, testflight долго processing, сколько длится processing testflight, билд не появляется в app store connect, билд не появляется в testflight, app store connect processing несколько дней, buildUploads PROCESSING, upload succeeded но билда нет, xcode загрузка прошла но сборки нет, altool build status, processing app store connect не заканчивается, ipa папка payload, bisect ios сборки, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: Оба приложения из этой истории это iPhone-приложения Subclip, а в папке, которая сломала processing, лежали пресеты субтитров и шрифты для офлайн-рендерера Subclip.
rankizzBlurb: Rankizz показывает, попадают ли твои гайды по решению проблем с iOS в Google и цитируют ли их ИИ-поиски, чтобы люди с такой же зависшей сборкой их нашли.
---

Десять дней каждая сборка TestFlight, которую я загружал, висела в "Processing" в App Store Connect и так оттуда и не вышла. Два приложения, один аккаунт, десятки загрузок. Загрузка каждый раз проходила успешно. Ни ошибки, ни предупреждения, ни письма. Ни поддержка Apple, ни Developer Forums, ни Feedback Assistant не смогли объяснить, в чём дело.

Причиной оказалась папка внутри приложения под названием `payload`. Я переименовал её в `bundle-data`, и оба приложения заработали.

**Обновление от 12 декабря: Apple это подтвердила.** Команда App Store в Apple ответила, что processing падает с внутренней ошибкой, когда в бандле приложения рядом с исполняемым файлом лежит папка `payload`, в любом регистре, потому что их обработка принимает эту папку за структуру самого архива. Их решение совпадает с моим: переименовать папку (они предложили что-то вроде `web-assets`), обновить всё в приложении, что ссылается на старое имя, и загрузить новую сборку. Подробности в разделе [Ответ Apple](#ответ-apple).

В этом посте две части. Сначала порядок действий, которому я буду следовать, когда сборка в следующий раз зависнет в Processing, чтобы ты не потерял десять дней, как я. Потом история отладки: как минимальное приложение и bisect нашли проблему в одно слово, которую больше никто не видел. ID и ключи заменены на плейсхолдеры.

![Что делать, если сборка TestFlight зависла в Processing, по порядку: проверить своё приложение, подождать 24 часа, написать в Apple Developer Support, создать пост на Developer Forums, отправить отчёт в Feedback Assistant, затем сделать bisect с минимальным приложением](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## Краткий ответ

1. **Допусти, что дело в твоём приложении.** Посмотри, что изменилось после последней сборки, которая прошла processing: новые ресурсы, новые пакеты, новые скрипты подписи. Если проблема в твоём бандле, Apple не сможет тебе её назвать, и искать её придётся самому.
2. **Подожди 24 часа.** Processing обычно длится минуты, иногда часы. На странице Apple [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) сказано, что сборка должна пройти processing, прежде чем появится в App Store Connect, и что по завершении придёт письмо. Если за сутки письма нет, что-то не так.
3. **Напиши в Apple Developer Support** через [страницу Contact Us](https://developer.apple.com/contact/), раздел Distribution, затем TestFlight. Шаблон ниже.
4. **Создай пост на Apple Developer Forums**, чтобы люди с той же проблемой могли его найти.
5. **Отправь отчёт в Feedback Assistant** по App Store Connect.
6. **Сделай bisect сам.** Загрузи минимальное приложение на один экран с тем же bundle ID и той же подписью. Если оно проходит processing, верни половину настоящего приложения, загрузи и повторяй, пока одна из сборок не зависнет.

У меня это была folder reference под названием `payload` в корне `.app`. В любом `.ipa` уже есть папка верхнего уровня `Payload/`, в которой лежит приложение. С тех пор Apple подтвердила: папка `payload` (в любом регистре) рядом с исполняемым файлом приложения ломает processing. Переименуй её и обнови ссылки на неё.

## На чём я это запускал

| Пункт | Значение |
|---|---|
| Приложения | Два iOS-приложения на одном аккаунте: Viral Captions by Subclip и ИИ-видеоредактор, который теперь называется Studio App |
| Xcode | 27.2, сборки из терминала через `xcodebuild` |
| Проект | Сгенерирован XcodeGen из `project.yml` |
| Инструменты загрузки | Xcode Organizer, `xcodebuild -exportArchive`, Transporter и `altool` (все вели себя одинаково) |
| Проверки | App Store Connect API с API-ключом (`.p8`) |
| Плейсхолдеры | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## Что происходило, день за днём

Примерно 30 ноября и 1 декабря 2026 года я перевёл оба приложения на общий офлайн веб-рендерер (как он устроен, описано в статье [офлайн веб-рендерер для iOS-приложения на WKWebView](/blogs/offline-web-renderer-ios-app-wkwebview)). Так в проекте появились две folder references, которые копируются в `.app` как ресурсы:

- `web`: собранный рендерер, около 47 МБ и примерно 2000 JS-файлов.
- `payload`: около 1,6 МБ, 35 файлов. Пустой проект, пресеты субтитров, GSAP, рантайм HyperFrames, таблица стилей для шрифтов и сами файлы шрифтов.

Код на Swift находил её так:

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

С 1 декабря каждая загрузка обоих приложений оставалась в Processing. Навсегда.

| Дата | Что я сделал | Результат |
|---|---|---|
| С 1 декабря | Загружал новые сборки обоих приложений, с новыми версиями и номерами сборок | "UPLOAD SUCCEEDED", валидация `altool` пройдена, сборка висит в Processing |
| 2, 4 и 6 декабря | Три раунда переписки с Apple Developer Support по обращению Distribution / TestFlight | Не помогло |
| 6 декабря | Пост на форуме: "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 просмотров, 0 ответов |
| 7 декабря | Feedback Assistant: "All App Store Connect builds stuck in Processing for 6 days" | Закрыт: "Unable to diagnose with current information" |
| 10 декабря | Новый bundle ID и совершенно новая запись приложения в App Store Connect | Всё равно висит |
| 11 декабря | Bisect с минимальным приложением | Нашёл за один вечер |

Несколько деталей убеждали меня, что проблема на стороне Apple, а не у меня:

- App Store Connect API показывал загрузку в `buildUploads` в состоянии `PROCESSING`, а в `/v1/builds` сборка так и не появлялась.
- Удаление зависшей загрузки возвращало `409 STATE_ERROR.INVALID_STATE`.
- То же самое приложение Viral Captions нормально проходило processing в июле 2026 года.
- Все инструменты загрузки вели себя одинаково, значит, дело не в Xcode.

Всё это правда, и ничто из этого не означало "дело не в твоём приложении". В июльских сборках не было новых папок. Именно за эту зацепку надо было браться в первый же день.

## Шаг 0: допусти, что дело в твоём приложении

Этот шаг я пропустил. Увидел "висит во всех приложениях, через любые инструменты" и решил, что сломался App Store Connect. Он не сломался. Оба приложения получили одно и то же изменение в один и тот же день, так что, конечно, сломались оба.

Прежде чем кому-то писать, ответь на вопросы:

- Когда была загружена последняя сборка, которая прошла processing? Что изменилось в проекте с тех пор?
- Ты добавлял ресурсы, folder references, бандл, фреймворк, Swift package или app extension?
- Менял подпись, скрипт build phase или параметры экспорта?
- Падают все твои приложения или только те, где есть общее изменение? Здоровое приложение на том же аккаунте исключает проблемы на уровне аккаунта.

Если у зависших сборок есть общее изменение, держи его в голове на следующих шагах. Возможно, ты всё равно дойдёшь до шага 5, но будешь знать, куда смотреть.

## Шаг 1: подожди 24 часа

Обычно processing занимает минуты. В тот день, когда я всё починил, маленькие сборки проходили за 3-15 минут. У Apple бывают медленные дни, так что дай ей целые сутки, прежде чем жаловаться. Страница Apple [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) не обещает конкретного времени: там сказано, что сборка должна пройти processing, прежде чем появится в App Store Connect, и что по завершении придёт письмо. Если прошли сутки, а нет ни письма, ни сборки, хватит ждать.

Пока ждёшь, проверь, что загрузка действительно дошла. Свежие версии `altool` после загрузки выводят delivery UUID и умеют показывать его статус:

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

`--apple-id` здесь это числовой Apple ID приложения из App Store Connect, а не твой логин. API-ключ кладётся в `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`, там его найдёт `altool`.

## Шаг 2: напиши в Apple Developer Support

Зайди на [страницу Contact Us](https://developer.apple.com/contact/) (войти нужно с Apple ID разработчика), выбери **Distribution**, затем **TestFlight**, и выбери email. Сразу дай всю информацию, чтобы первый же ответ был полезным. Поддержка Apple отвечает на английском, поэтому шаблон тоже на английском. Это почти то, что я отправил, только с плейсхолдерами:

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![Обращение в Apple Developer Support по сборке TestFlight, зависшей в Processing: три письма от поддержки 2, 4 и 6 декабря 2026 года, решения нет](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

Три раунда переписки, решения нет. Я их особо не виню: со стороны моя загрузка выглядела нормально.

## Шаг 3: создай пост на Developer Forums

Пиши в раздел [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) на [Apple Developer Forums](https://developer.apple.com/forums/). Опиши, что происходит, что ты уже пробовал и что показывает API. Форум публичный, так что не указывай ID приложений, которые не хочешь видеть в поиске.

![Пост на Apple Developer Forums о сборках App Store Connect, зависших в Processing с 1 декабря 2026 года: 25 просмотров и ни одного ответа](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 просмотров, 0 ответов. И всё же это стоит сделать: если бы этот пост тогда уже существовал, следующий человек бы его нашёл.

## Шаг 4: отправь отчёт в Feedback Assistant

Открой [Feedback Assistant](https://feedbackassistant.apple.com/) (Apple рассказывает о нём на [странице bug reporting](https://developer.apple.com/bug-reporting/)), выбери **App Store Connect** и **Incorrect/Unexpected Behavior**. Укажи название приложения, Apple ID, номера зависших сборок и delivery UUID.

![Отчёт в Feedback Assistant о сборках App Store Connect, зависших в Processing, закрытый Apple с формулировкой "Unable to diagnose with current information"](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" было честным ответом. Ни у кого больше не было моего бага, потому что мой баг сидел в моём приложении.

## Обходной путь: новый bundle ID

На десятый день я создал совершенно новый bundle ID и новую запись приложения в App Store Connect и загрузил туда то же приложение. Зависло.

Такой тест говорит только об одном: проблема не привязана к старой записи приложения. Если проблема внутри бинарника, новый bundle ID просто переносит тот же бинарник в новое место. Пропусти этот шаг, если у тебя нет причин подозревать саму запись.

## Шаг 5: отладь сам

Именно это и нашло проблему 11 декабря. Вот порядок, который я бы повторил.

### Проверь, что загрузка действительно дошла

Сначала исключи саму загрузку. App Store Connect API показывает файлы каждой загрузки:

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

Все файлы моих зависших загрузок (`.ipa`, zip `DTAppAnalyzerExtractorOutput` и XML с описанием ассетов) показывали `assetDeliveryState` `COMPLETE`, тот же набор файлов, что и у здорового приложения. Значит, файлы до Apple дошли. Зависание происходило позже, внутри processing.

Небольшой скрипт на Python будет опрашивать это за тебя. Ему нужен `pip install pyjwt cryptography`:

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

Сборка, которая прошла processing, переходит в `COMPLETE` и появляется в `/v1/builds` с `processingState` `VALID`. Подробнее про API, ключи и токены в статье [автоматизируем App Store Connect через API](/blogs/launch-ios-app-app-store-connect-api-agent).

### Возьми здоровое приложение для контроля

Другие приложения на том же аккаунте, без Swift packages и без этих папок, в тот же день проходили processing примерно за 4 минуты. Это разом исключает аккаунт, соглашения, сертификаты и сбой у Apple. Если приложение у тебя одно, ту же роль сыграет минимальное приложение, о котором ниже.

### Что я починил, хотя причина была не в этом

**Подпись бандлов Swift packages.** Я обнаружил, что resource bundles четырёх Swift packages (RevenueCat, PostHog, ZIPFoundation и PLCrashReporter) внутри сборки для App Store подписаны сертификатом **Apple Development**. Скрипт после сборки подписывал их при архивации девелоперской identity, а на этапе экспорта они так и не переподписывались. Я переключил Release на подпись Apple Distribution с самого начала:

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

Исправить это стоило. Сборки всё равно висели. Если убрать скрипт совсем, загрузка сразу падала с `ITMS-90035`, "Code object is not signed at all", так что подпись этим бандлам действительно нужна; просто с правильной identity.

**Убирал всё по одному.** Убрал PostHog: висит. Убрал папку `web`: висит. Убрал четыре коммерческих шрифта из `payload`: висит. Угадывать по одной детали медленно, когда каждый тест стоит загрузки и ожидания. Пора было взяться за нормальный метод.

### Bisect с минимальным приложением

Метод такой: сделай крошечное SwiftUI-приложение на один экран с **тем же bundle ID и той же подписью**. Загрузи его. Если оно проходит processing, с аккаунтом и записью приложения всё в порядке. Потом верни половину настоящего приложения, загрузи и посмотри, какая половина зависает. Дели дальше.

С XcodeGen минимальное приложение занимает пару строк. Добавляй и убирай папки в `sources` и перегенерируй проект:

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

Если ты ещё не работал с XcodeGen, в статье [XcodeGen и ИИ-агент для кода](/blogs/xcodegen-ai-coding-agent-project-yml) разобраны `project.yml`, folder references и подпись из терминала.

Вот все тестовые сборки того вечера:

| Тестовая сборка | Результат |
|---|---|
| Минимальное приложение, один экран | Прошла (около 15 мин в тот вечер; за день время менялось от 3 до 15 мин) |
| Минимальное, без Sign in with Apple | Прошла |
| Минимальное + все Swift packages + скрипт подписи | Прошла (около 7 мин) |
| Минимальное + ключи Info.plist, privacy manifest, asset catalog | Прошла (около 11 мин) |
| Минимальное + все настоящие ресурсы (web, payload, plist, assets) | **Зависла** |
| Минимальное + только папка `web` | Прошла |
| Минимальное + только папка `payload` | **Зависла** |
| Минимальное + только шрифты из payload | **Зависла** |
| Минимальное + payload без шрифтов | **Зависла** |
| Минимальное + всё содержимое payload, папка переименована в `bundle-data` | Прошла примерно за 4 мин |
| Минимальное + папка `payload` с одним текстовым файлом | **Зависла** |

Ещё я загрузил минимальную сборку в приложение Viral Captions. Она прошла примерно за 3 минуты, так что и эта запись приложения была в порядке.

![Дерево bisect тестовых сборок TestFlight: пакеты, Info.plist и папка web прошли processing, а каждая сборка с папкой payload зависла в Processing](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

Самое интересное здесь два разбиения "payload". Одни шрифты зависли, и всё, кроме шрифтов, тоже зависло. Когда падают обе половины, проблема обычно не в их содержимом, а в том, что у них общего. Здесь общим было имя папки. Два последних теста подтверждают это с обеих сторон: те же 35 файлов под другим именем прошли, а один текстовый файл в папке `payload` завис.

## Почему именно папка payload

`.ipa` это zip-архив. Внутри него лежит папка верхнего уровня `Payload/`, в которой находится твой `.app`. Моя folder reference клала вторую папку с тем же именем (в нижнем регистре) прямо внутрь приложения:

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![В .ipa лежит Payload/App.app, поэтому папка payload внутри приложения зависает в Processing, а те же файлы в папке bundle-data проходят за минуты](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

Сначала это был только мой вывод из bisect. Теперь Apple это подтвердила.

### Ответ Apple

Через несколько дней после исправления команда App Store в Apple написала мне про зависшие сборки. Техническая часть дословно:

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

Что это значит на практике:

- **Проблема в имени, а не в содержимом.** Это совпадает с bisect: один текстовый файл в папке `payload` зависал, а все 35 файлов под другим именем проходили.
- **Регистр не важен.** `payload`, `Payload` и `PAYLOAD` рядом с исполняемым файлом вызывают одно и то же, так что просто поменять регистр не поможет.
- **Сбой происходит внутри конвейера Apple.** Сборка остаётся в Processing; инструменты загрузки сообщают об успехе, и письма с ошибкой не приходит. Поэтому у меня ничего не указывало на проблему.
- **Переименование и есть всё исправление.** Выбери любое другое имя и обнови код, который ищет папку по имени.

## Решение

Переименуй папку и обнови места, где код её ищет. В `project.yml`:

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

В Swift:

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

Дальше `xcodegen generate`, архив, экспорт и загрузка как обычно. Я пересобрал оба настоящих приложения с новым именем и загрузил их. Видеоредактор, полное приложение со всеми пакетами, веб-рендерером и всеми шрифтами, прошёл путь от загрузки до валидной сборки в TestFlight примерно за 2 минуты, после десяти дней тишины.

Чтобы проверить сборку до загрузки, выведи содержимое корня своего приложения:

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

Если видишь `Payload/App.app/payload/` (или любое имя, похожее на служебную папку упаковки), переименуй её.

## Что ещё может подвесить processing

Моя причина была необычной. Вот что встречается чаще, проверь и это. Воспринимай как места, куда стоит заглянуть, а не как гарантию:

- **Непринятые соглашения.** Открой Business в App Store Connect и прими новые соглашения Paid Apps или программы. Сделать это должен Account Holder.
- **Номер сборки повторяется или меньше** уже загруженного для той же версии.
- **Нет export compliance.** Укажи `ITSAppUsesNonExemptEncryption` в Info.plist, иначе сборка будет ждать ответа в App Store Connect (в этом случае статус "Missing Compliance", а не Processing).
- **Неправильная identity подписи** у вложенного кода: фреймворки, extensions или бандлы пакетов, подписанные для разработки.
- **Странности в бандле:** симлинки, огромное количество файлов, имена файлов с необычными символами или имена папок, совпадающие со служебными папками упаковки, как у меня.
- **App extensions или приложения для Watch**, у которых bundle ID или версии не совпадают с основным приложением.
- **Сбой у Apple.** Проверь страницу System Status у Apple для App Store Connect и TestFlight.
- **Всё в порядке.** Бывают загруженные дни. Для этого и нужно ждать 24 часа.

## Бонусный урок: TestFlight заменяет твою dev-сборку

Один сюрприз во время bisect: часть тестовых сборок установилась через TestFlight на мой телефон и заменила dev-сборку, которую я поставил из Xcode. Сборка из TestFlight с большим номером побеждает локальную установку с тем же bundle ID. Если гоняешь тестовые сборки под настоящим bundle ID, давай локальным dev-сборкам номер не меньше, чем у последней тестовой, или отключи автообновления в TestFlight для этого приложения. Как настроить тестировщиков, рассказано в статье [как пользоваться TestFlight для тестирования iOS-приложений](/blogs/how-to-use-testflight-for-ios-app-testing).

## Что пошло не так сначала

| Что я сделал | Почему не помогло |
|---|---|
| Решил, что сломался App Store Connect, раз упали два приложения | У обоих приложений была одна и та же новая папка |
| Ждал ответа от поддержки, форума и Feedback Assistant | Снаружи загрузка выглядела нормально; ни у кого больше этого бага не было |
| Создал новый bundle ID и запись приложения | Проблема была внутри бинарника, а он переехал вместе со мной |
| Убирал части по одной (PostHog, папка web, шрифты) | Медленно, и имя папки каждый раз оставалось прежним |
| Убрал скрипт подписи пакетов | Загрузка упала с `ITMS-90035`, эти бандлы обязаны быть подписаны |

## Решение проблем

| Симптом | Вероятная причина | Что делать |
|---|---|---|
| "UPLOAD SUCCEEDED", но через несколько часов в TestFlight нет сборки | Ещё идёт processing или он завис | Проверь состояние в `buildUploads` и подожди целые сутки |
| `buildUploads` остаётся в `PROCESSING`, файлы в `COMPLETE` | Доставлено, но processing висит | Bisect с минимальным приложением под тем же bundle ID |
| Удаление возвращает `409 STATE_ERROR.INVALID_STATE` | Загрузку нельзя отменить посреди processing | Оставь её и загрузи сборку с новым номером |
| Висят все приложения на аккаунте | Соглашения, сбой или изменение, общее для всех приложений | Проверь Business, System Status, потом что изменилось |
| Висят только приложения со свежим изменением | Что-то в бинарнике | Сделай bisect этого изменения |
| `ITMS-90035` "Code object is not signed at all" | Вложенные бандлы не подписаны | Подпиши их, для сборок App Store через Apple Distribution |
| Новый bundle ID тоже висит | Проблема путешествует вместе с бинарником | Хватит менять записи, начинай bisect |
| Сборка из TestFlight заменила dev-сборку | Больший номер сборки из TestFlight | Подними локальный номер сборки |

## Безопасность

- **Не клади ключ `.p8` в репозиторий и не вставляй в чат.** Передавай скриптам путь к нему; добавь `*.p8` в `.gitignore`.
- **Замазывай ID перед публикацией.** Номерам обращений, номерам Feedback и ID приложений незачем быть публичными. На скриншотах выше я свои замазал.
- **Тестовые сборки это настоящие сборки.** Минимальное приложение, загруженное под твоим настоящим bundle ID, можно добавить в TestFlight. Не добавляй к нему тестировщиков и не отправляй на ревью.
- **Не выпускай с девелоперской identity.** Проверь, каким сертификатом подписан каждый вложенный бандл в сборке для App Store: `codesign -dvv` на каждом `.bundle` и `.framework`.

## Если для этого ты используешь ИИ-агента

Bisect хорошо подходит агенту, потому что это скучная и точная работа:

- Дай ему минимальный `project.yml`, список того, что надо возвращать, и правило: одно изменение на загрузку, каждый раз новый номер сборки.
- Пусть загружает через `altool` с флагами API-ключа, а потом опрашивает `buildUploads` скриптом выше.
- Попроси его обновлять таблицу результатов после каждой сборки, в том же формате, что у меня.
- Скажи ему остановиться и отчитаться, как только упадут обе половины, потому что тогда надо смотреть на то, что у них общего.
- Держи путь к ключу в переменной окружения, чтобы агент никогда не вывел сам ключ.

## Проверь вместе с агентом

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## Частые вопросы

### Сколько должен длиться processing в App Store Connect?

Обычно минуты. Мои маленькие тестовые сборки в тот же день проходили за 3-15 минут. Apple не публикует лимит; на странице [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) сказано только, что по завершении processing придёт письмо. Если прошли целые сутки без письма, считай, что сборка зависла.

### Почему загрузка прошла успешно, а сборка так и не появилась в TestFlight?

Загрузка и processing это разные этапы. "Upload succeeded" означает только то, что Apple получила файлы. Проверь `GET /v1/apps/{id}/buildUploads`: если состояние остаётся `PROCESSING`, файлы дошли, а processing не закончился. В `/v1/builds` сборка появляется только после processing.

### Можно ли отменить или удалить сборку, которая зависла в Processing?

Я такого способа не нашёл. Удаление зависшей загрузки через API вернуло `409 STATE_ERROR.INVALID_STATE`. Вместо этого загрузи новую сборку с большим номером.

### Поможет ли новый bundle ID, если сборка зависла в Processing?

Только если проблема в записи приложения. Если проблема внутри бинарника, новый bundle ID получит такую же зависшую сборку. Мой получил.

### Может ли имя папки правда остановить processing в App Store Connect?

Да, и Apple это подтвердила. Папка `payload` в любом регистре рядом с исполняемым файлом приложения ломает processing, потому что обработка Apple принимает её за структуру архива. У меня она вешала каждую сборку, даже с одним текстовым файлом внутри, а те же файлы в `bundle-data` проходили примерно за 4 минуты.

### Найдёт ли Apple Developer Support причину за меня?

Со временем, возможно. За те десять дней Support не смог назвать причину, а Feedback Assistant закрыл мой отчёт как недиагностируемый. Через несколько дней после того, как я сам всё исправил, команда App Store в Apple написала мне с точной причиной. Так что пиши им, но параллельно начинай bisect: твой собственный bisect может оказаться быстрее их ответа.

## Что дальше

Если твоя сборка висит прямо сейчас, сделай шаг 0 сегодня, а не на десятый день. Чтобы автоматизировать загрузки и проверку статуса, читай [автоматизируем App Store Connect через API](/blogs/launch-ios-app-app-store-connect-api-agent); для минимального тестового приложения пригодится [XcodeGen и ИИ-агент для кода](/blogs/xcodegen-ai-coding-agent-project-yml); а когда сборки снова пойдут, загляни в [как пользоваться TestFlight для тестирования iOS-приложений](/blogs/how-to-use-testflight-for-ios-app-testing). Папка, с которой всё началось, принадлежит офлайн-рендереру в iPhone-приложениях [Subclip](subclip:inline-asc-processing).
