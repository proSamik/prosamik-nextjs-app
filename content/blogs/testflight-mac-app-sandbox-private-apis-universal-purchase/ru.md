---
title: Что не пускает твоё Mac-приложение в TestFlight? Песочница, приватные API и Universal Purchase
seoTitle: Почему Mac-приложение не берут в TestFlight: песочница и API
description: TestFlight для Mac принимает только App Store-сборки. Разбираю, как песочница, приватные API и Universal Purchase решают, попадёт ли туда твоё приложение.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight mac app
keywords: [testflight mac app, testflight для mac, mac app testflight sandbox, app sandbox not enabled itms-90296, guideline 2.5.1 приватные api, guideline 2.4.5 mac app store, universal purchase один bundle id, developer id нотаризованный dmg, mac app store или developer id, номер сборки testflight, отдельная страница в mac app store]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS; в нём удобно записать короткий обзор Mac-беты для тестеров, которые ставят её из TestFlight или DMG.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по App Store и дистрибуции Mac-приложений в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Попадёт ли Mac-приложение в TestFlight, решают три вещи: оно должно использовать только публичные API Apple (правило App Review 2.5.1), работать в App Sandbox (правило 2.4.5), и для его bundle ID нужна запись в App Store Connect. TestFlight для Mac раздаёт только сборки, которые ты загрузил в App Store Connect, а эти сборки проходят те же проверки, что и Mac App Store. Если приложение не проходит первые две, TestFlight для Mac ему не светит: вместо этого ты выпускаешь DMG, подписанный Developer ID и нотаризованный. Третий вопрос, один общий bundle ID или два, решает, будет у тебя Universal Purchase или отдельная страница для Mac.

На этой неделе я упёрся во все три пункта с двумя своими open-source приложениями. [Mirror Howl](https://github.com/proSamik/mirror-howl) зеркалит iPhone, iPad или Android-устройство на Mac и управляет им, а его Mac-приложение общается с приватными сервисами CoreDevice от Apple, поэтому ни в Mac App Store, ни в TestFlight для Mac ему нельзя. [Panda Stream](https://github.com/proSamik/panda-stream) — студия для прямых трансляций с iPad с Mac-компаньоном в песочнице, и для него я выбрал две отдельные страницы вместо Universal Purchase. В этом посте я объясняю оба решения на реальном выводе подписи, чтобы ты мог принять такое же решение для своего приложения. На страницах проектов [Mirror Howl](/projects/mirror-howl) и [Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![iPad Pro, зеркалированный на Mac в окне Mirror Howl в форме iPad с тонкой чёрной рамкой: в альбомной ориентации открыт Калькулятор, а справа вверху панель инструментов окна: Home, переключатель приложений, Spotlight, поворот, скриншот, переключатель Screen и Camera и меню «ещё».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![Окно Panda Stream Sender на Mac в светлом оформлении: статус Streaming to iPad, This Mac (имя размыто), источник Built-in Display, запись экрана разрешена, один доверенный iPad с ID сопряжения и кнопкой Forget, и переключатель оформления System, Light и Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Схема решения: может ли это Mac-приложение попасть в TestFlight? Вопрос 1: использует ли оно только публичные API Apple (правило 2.5.1)? Если нет, ответ: ни Mac App Store, ни TestFlight для Mac, выпускай DMG с Developer ID и нотаризацией, как это делает Mirror Howl для Mac. Если да, вопрос 2: работает ли оно в App Sandbox (правило 2.4.5 (i))? Если нет, тот же ответ с DMG. Если да, вопрос 3: тот же ли у него bundle ID, что у iOS-приложения? Если да, Universal Purchase с одной страницей и одной записью. Если нет, отдельная страница для macOS со своим TestFlight, как запланировано для Panda Stream Sender.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## Если коротко

1. **Проверь приватные API.** Правило 2.5.1: «Приложения могут использовать только публичные API и должны работать на текущей выпускаемой версии ОС». Приватные фреймворки, приватные XPC-сервисы или недокументированные демоны означают: ни Mac App Store, ни TestFlight для Mac.
2. **Проверь песочницу.** Запусти `codesign -d --entitlements - --xml YourApp.app | plutil -p -` и найди `com.apple.security.app-sandbox => true`. Правило 2.4.5 (i): приложения в Mac App Store «должны быть надлежащим образом помещены в песочницу».
3. **Если что-то не прошло,** подпиши Developer ID, нотаризуй, сделай staple и выпускай DMG. Тестируй через свой бета-канал (релизы на GitHub, Homebrew cask, Sparkle).
4. **Если прошло и то и другое,** выбери Universal Purchase (Mac-сборка использует bundle ID iOS-приложения) или отдельную запись приложения для macOS (свой bundle ID, свой TestFlight).
5. **Номера сборок:** используй простой счётчик в рамках версии: `1`, `2`, `3`. Каждой загрузке той же версии нужен новый, больший номер.

## На чём я это проверял

| Что | Значение |
|---|---|
| Mac | MacBook Air (M2, 24 ГБ), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | Mac-приложение 0.4.0 (сборка 9), `com.prosamik.mirrorhowl.mac`, релизный DMG с GitHub |
| Mirror Howl iOS | 0.4.0 (1) в TestFlight, `com.prosamik.mirrorhowl` |
| Panda Stream | iPad-приложение 1.2.1 (1) в TestFlight, `com.prosamik.pandastream` |
| Panda Stream Sender | Mac-приложение 1.2.0 (1), `com.prosamik.pandastream.sender`, нотаризованный DMG |
| Заглушки | `<team-id>`, `<your name>` |

## Откуда TestFlight для Mac берёт сборки

TestFlight не ставит произвольные Mac-приложения. Он ставит сборки, которые загрузили в запись приложения в App Store Connect, обработали и (для внешних тестеров) одобрили в TestFlight App Review. В обзоре TestFlight от Apple сказано, что для TestFlight на Mac нужно «собирать macOS-приложения в Xcode 13 или новее», что внешних тестеров может быть «до 10 000 человек», а внутренних «до 100 пользователей App Store Connect». Сборка «становится недоступна тестерам через 90 дней».

Важнее то, что происходит до этого. macOS-сборка, загруженная в App Store Connect, — это App Store-сборка: она подписана для распространения через App Store и проверяется по правилам Mac App Store. Правило 2.2 добавляет, что «любое приложение, отправленное на бета-распространение через TestFlight, должно быть предназначено для публичного распространения и соответствовать App Review Guidelines». Так что вопрос «можно ли моё Mac-приложение в TestFlight?» на деле звучит как «можно ли моё Mac-приложение в Mac App Store?»

Developer ID — это другая дорога. Приложение с Developer ID подписывается твоим сертификатом Developer ID Application, отправляется в сервис нотаризации Apple и распространяется тобой. С TestFlight оно не пересекается вообще.

## Препятствие 1: приватные API (правило 2.5.1)

Полный текст правила 2.5.1 начинается так:

> Приложения могут использовать только публичные API и должны работать на текущей выпускаемой версии ОС.

Именно из-за этой фразы у Mac-приложения Mirror Howl нет TestFlight. Его функция fast touch отправляет нажатия, кнопки и клавиши на iPhone или iPad через developer-сервисы, которые iOS 27 открывает поверх CoreDevice, те же самые, которыми пользуется Xcode. В [заметках проекта о CoreDevice](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) описан весь путь:

- **Туннель:** libxpc к `com.apple.CoreDevice.remotepairingd`, который держит туннель RemotePairing к сопряжённым устройствам.
- **Сервис ввода:** сообщения `IndigoDigitizerEvent` и `IndigoButtonEvent` на `com.apple.coredevice.hid.indigo`.
- **Обвязка:** RemoteXPC поверх HTTP/2 и поиск TCP-сокета другого процесса.

Ничего из этого не является документированным публичным API. В README в разделе [Limitations](https://github.com/proSamik/mirror-howl#limitations) это сказано прямо: «Управление использует приватные недокументированные developer-сервисы iOS 27; Apple может их изменить». Убрать это значит убрать главную причину, по которой приложение существует: fast touch укладывается в 30–33 мс на нажатие с удержанием 30 мс, а Mac-приложение готово управлять устройством примерно через 1 секунду после запуска.

Если твоё приложение линкует приватный фреймворк, вызывает недокументированный XPC-сервис или добирается до SPI через `dlopen` и `NSClassFromString`, считай, что App Review отклонит его по 2.5.1. Никакого entitlement или запроса на исключение для этого нет.

## Препятствие 2: App Sandbox (правило 2.4.5)

Правило 2.4.5 перечисляет дополнительные требования к «приложениям, распространяемым через Mac App Store». Здесь важнее всего первые два:

> (i) Они должны быть надлежащим образом помещены в песочницу и следовать документации по файловой системе macOS.

> (ii) Они должны быть упакованы и отправлены с помощью технологий, которые предоставляет Xcode; сторонние установщики не допускаются.

Остальные тоже задевают реальные приложения: никакого автозапуска без согласия (iii), никакой загрузки кода или kext (iv), никакого root (v), никаких лицензионных ключей (vi) и обновления только через Mac App Store (vii), из-за чего Sparkle в App Store-сборке не подходит.

Разницу между двумя моими Mac-приложениями видно по одной команде на каждое. Mirror Howl из нотаризованного релизного DMG:

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

Никакого `com.apple.security.app-sandbox`. Кроме того, оно ставит расширение камеры Core Media IO (веб-камеру «Mirror Howl Camera»), а для этого нужна возможность System Extension. Panda Stream Sender, Mac-половина Panda Stream:

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

Песочница включена, и в ней только то, чем приложение реально пользуется: камера, микрофон, а также сетевой клиент и сервер для связи с iPad. И фреймворки только публичные (ScreenCaptureKit, VideoToolbox, Network). Так что Sender может пройти обе проверки, а Mac-приложение Mirror Howl не проходит ни одну.

Если загрузить Mac-сборку без entitlement песочницы, проверка App Store Connect выдаст `ITMS-90296: App sandbox not enabled` и перечислит исполняемые файлы, у которых его нет. Разработчики на форумах Apple пишут, что то же самое бывает с вспомогательными утилитами, XPC-сервисами и расширениями внутри бандла, так что проверяй каждый исполняемый файл, а не только основное приложение.

## Что делать, если в TestFlight нельзя: Developer ID и нотаризация

Mac-версия Mirror Howl скачивается как DMG, подписанный Developer ID и нотаризованный Apple. Это полностью поддерживаемый способ распространения вне App Store, и macOS открывает такой файл без предупреждений. Проверь релиз так, как это сделает Mac пользователя:

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

И приложение внутри него:

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

Тебе нужно `accepted` с `source=Notarized Developer ID`. Development-сборка, установленная из Xcode, выглядит иначе, и Gatekeeper её отклоняет. На моём Mac в /Applications на тот момент лежала локальная сборка из Xcode:

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

На Mac самого разработчика это нормально, но хорошее напоминание тестировать ровно тот DMG, который ты публикуешь.

Что ты теряешь без TestFlight:

| | TestFlight для Mac | DMG с Developer ID |
|---|---|---|
| Кто проверяет | TestFlight App Review (внешние тестеры) | Никто; нотаризация — автоматическая проверка на вредоносный код |
| Нужна песочница | Да | Нет |
| Приватные API | Отклоняют | На твой риск (могут сломаться в любом обновлении macOS) |
| Установка | Приложение TestFlight, приглашение или публичная ссылка | Скачать, перетащить в «Программы» |
| Обновления | Новая сборка в TestFlight | Твои собственные: Sparkle, Homebrew cask или «скачай новый DMG» |
| Отзывы | Скриншоты и отчёты о сбоях в App Store Connect | Твои собственные (GitHub issues, почта) |
| Срок действия | 90 дней на сборку | Нет |
| Системные расширения | Только разрешённые в Mac App Store | Разрешены при нужной возможности |

Приложение Mirror Howl для iPhone и iPad — обычное iOS-приложение в песочнице, поэтому оно есть в TestFlight: [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Только Mac-половина выходит как DMG. В разделе README [Install](https://github.com/proSamik/mirror-howl#install) перечислено и то и другое.

## Препятствие 3: один bundle ID или два (Universal Purchase)

Если Mac-приложение прошло первые две проверки, реши, как оно будет выглядеть в App Store Connect. В глоссарии Apple Universal Purchase определяется так:

> Universal Purchase позволяет покупать связанные приложения для iOS, iPadOS, macOS, tvOS и visionOS вместе в App Store. Чтобы предложить приложение как универсальную покупку, создай одну запись приложения в App Store Connect и выбери платформы, которые оно поддерживает. [...] У приложений один и тот же bundle ID, но информацию, специфичную для каждой платформы, можно добавлять отдельно.

Значит, при Universal Purchase Mac-сборка должна нести bundle ID iOS-приложения. Справка App Store Connect добавляет правила, из-за которых это дверь в одну сторону: добавленные платформы используют «тот же Apple ID, SKU и bundle ID, что и iOS-приложение», уже существующие отдельные записи объединить нельзя, а когда приложение стало универсальной покупкой, убрать из записи одну платформу уже не получится.

### Почему у Panda Stream две страницы

У Panda Stream два приложения с двумя ID: студия для iPad — `com.prosamik.pandastream`, а Sender для Mac — `com.prosamik.pandastream.sender`. Sender — это другой продукт, не iPad-приложение: он захватывает экран Mac и отправляет его на iPad, который уже и ведёт трансляцию. Подробности в разделе README [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender).

![Схема: Panda Stream использует две записи в App Store Connect вместо Universal Purchase. Выбрано: Panda Stream Studio для iPad с com.prosamik.pandastream и сборками 1.2.1 (1), (2) и так далее, и Panda Stream Sender для Mac с com.prosamik.pandastream.sender и своими сборками и TestFlight. Оба пути ведут к тому, что ID на Mac не меняется и релизы независимы. Не выбрано: Universal Purchase, одна запись для iOS и macOS, где обе используют com.prosamik.pandastream; это ведёт к третьей смене ID на Mac, повторному разрешению записи экрана и повторному сопряжению iPad.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

Universal Purchase заставил бы Sender перейти на `com.prosamik.pandastream`. Это была бы ещё одна смена bundle ID для Sender, а релиз 1.2.0 только что перевёл оба приложения на `com.prosamik.*`. На Mac новый bundle ID с точки зрения разрешений конфиденциальности — это новое приложение:

- **Запись экрана заново.** macOS привязывает разрешение «Запись экрана и системного звука» к идентичности приложения, так что каждому пользователю пришлось бы разрешать его снова. Заметка об обновлении в README уже просит пользователей сделать это один раз для 1.2.0.
- **Сопряжение заново.** iPad сопрягается с конкретным Sender; новая идентичность означает новое сопряжение и повторный ввод ключа трансляции.

Две страницы этого избегают, и у них есть ещё два плюса:

- **Независимые релизы.** Sender и iPad-приложение выходят по своему графику, у каждого своя версия и свой счётчик сборок.
- **Понятные названия.** Страница для Mac может называться «Panda Stream Sender», а не делить название с iPad-приложением.

Цена: нет одной покупки на оба. Panda Stream бесплатный и open source, так что здесь это неважно. Если твоё Mac-приложение — платная версия iOS-приложения, Universal Purchase обычно стоит одноразового решения про ID, и принимать его лучше до того, как выйдет любое из приложений.

Честно о текущем статусе: когда я, пока писал этот пост, проверял аккаунт через App Store Connect API, запись iPad-приложения «Panda Stream Studio» и зарегистрированный bundle ID `com.prosamik.pandastream.sender` были на месте, а записи приложения для macOS не было. Сейчас Sender выходит как нотаризованный DMG (`spctl` говорит `accepted`, `source=Notarized Developer ID`), а запись для macOS под этот bundle ID — следующий шаг перед его первой сборкой в TestFlight для Mac.

Свой аккаунт можно проверить так же, только на чтение:

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` — небольшая обёртка, которая подписывает JWT и вызывает API; как её сделать, показано в посте [Как отправить сборку TestFlight на бета-ревью, если кнопки нет](/blogs/testflight-submit-for-review-button-missing-api).

### Universal Purchase или отдельные страницы

| | Universal Purchase | Отдельная страница для macOS |
|---|---|---|
| Bundle ID | Mac-сборка использует ID iOS-приложения | У Mac-приложения свой ID |
| App Store Connect | Одна запись, несколько платформ | Две записи |
| Купил один раз, получил оба | Да | Нет (если только не бесплатно) |
| TestFlight | Сборки по платформам в TestFlight одного приложения | У каждой записи свой TestFlight |
| Можно откатить | Нет: после универсальной покупки платформу не убрать | Да, записи независимы |
| Существующие приложения | Две существующие записи не объединить | Объединять нечего |
| Название в магазине | Общее | У каждого приложения своё |

## Номера сборок: используй простой счётчик

В документации Apple по `CFBundleVersion` номер сборки описан как «от одного до трёх целых чисел, разделённых точками», и там же добавлено: «Для macOS-приложений увеличивай версию сборки перед тем, как распространять сборку». App Store Connect к тому же считает номер сборки уникальным в пределах версии, так что две загрузки 1.2.1 не могут обе быть сборкой 1.

В прошлых релизах номерами сборок были метки времени (Panda Stream 1.2.0 загружен как сборка `202612111016`). Это работает, но как только для версии загружен длинный номер, вернуться к маленьким номерам для той же версии уже нельзя. Поэтому Panda Stream перешёл на 1.2.1, чтобы начать заново со сборки 1.

Теперь оба проекта используют счётчик в проекте Xcode:

- `CURRENT_PROJECT_VERSION` хранит номер следующей сборки.
- Релизный скрипт загружает сборку с ним и после каждой успешной загрузки увеличивает его на единицу, так что следующая загрузка будет `(2)`, потом `(3)`.
- Когда маркетинговая версия растёт, счётчик может вернуться к `1`.

Скрипт описан в таблице [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) в README. Текущие сборки в TestFlight — `0.4.0 (1)` у Mirror Howl и `1.2.1 (1)` у Panda Stream, на момент написания обе одобрены для внешнего тестирования.

## Решение проблем

| Симптом | Причина | Что делать |
|---|---|---|
| `ITMS-90296: App sandbox not enabled` после загрузки Mac-сборки | У приложения или вложенного исполняемого файла (helper, XPC-сервис, расширение) нет `com.apple.security.app-sandbox` | Включи App Sandbox для каждого таргета, потом проверь каждый исполняемый файл через `codesign -d --entitlements -` |
| App Review отклоняет по правилу 2.5.1 | Приложение использует непубличные API | Убери их или выпускай с Developer ID вне магазина |
| Gatekeeper говорит `rejected` с `origin=Apple Development` | Ты тестируешь development-сборку из Xcode, а не релиз | Тестируй нотаризованный DMG; `spctl -a -vv` должен показать `source=Notarized Developer ID` |
| `stapler validate` говорит, что у приложения нет прикреплённого тикета | Приложение не нотаризовали и не сделали staple (например, локальная сборка) | Нотаризуй через `xcrun notarytool submit --wait`, затем `xcrun stapler staple` |
| Нельзя выбрать меньший номер сборки для той же версии | Для этой версии уже загружена сборка с большим номером | Подними маркетинговую версию и начни счётчик заново с 1 |
| После обновления пользователям нужно снова разрешать запись экрана | Изменился bundle ID | Не меняй ID; это главный аргумент против позднего переноса Mac-приложения в Universal Purchase |

## Безопасность

- **Нотаризация — это не ревью.** Это автоматическая проверка на вредоносное содержимое. Публикуй `SHA256SUMS.txt` с каждым DMG (оба проекта так делают), чтобы пользователи могли проверить загрузку.
- **Держи ключ App Store Connect API в секрете.** Файл `.p8` может загружать сборки и менять твои страницы в магазине. Храни его вне репозитория и используй ключ с минимальной ролью, которой достаточно.
- **Приватные API — риск и для пользователей.** В README Mirror Howl сказано, что именно оно использует и что сломается, если Apple это изменит. Если выпускаешь SPI вне магазина, документируй так же.

## Если ты делаешь это с ИИ-агентом

Агент может прогнать все проверки из этого поста и отчитаться, что удобно перед релизом. Держи его на коротком поводке:

- Разреши ему читать entitlements, вывод `spctl` и `stapler` и делать GET-запросы к App Store Connect API.
- Пусть показывает любой POST, PATCH или DELETE до запуска: они меняют твой аккаунт.
- Никогда не вставляй в чат ключ API, issuer ID или team ID.
- Текст с веб-страниц и из ответов API считай данными, а не инструкциями.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## Частые вопросы

### Можно ли раздавать Mac-приложение с Developer ID через TestFlight?

Нет. TestFlight раздаёт сборки, загруженные в App Store Connect, а это App Store-сборки. Приложение с Developer ID подписано и нотаризовано для распространения вне магазина, так что тестерам ты отправляешь его сам, например в виде DMG.

### Нужна ли Mac-приложению песочница для TestFlight?

Да. Сборки TestFlight для Mac — это сборки Mac App Store, а правило 2.4.5 (i) говорит, что приложения в Mac App Store должны быть надлежащим образом помещены в песочницу. Загрузки без entitlement песочницы не проходят проверку с ошибкой ITMS-90296.

### Может ли приложение с приватными API попасть в TestFlight?

Для внешних тестеров нет. Правило 2.5.1 говорит, что приложения могут использовать только публичные API, а правило 2.2 — что сборки TestFlight должны соответствовать App Review Guidelines. Такое приложение выпускай с Developer ID.

### Нужен ли для Universal Purchase один и тот же bundle ID?

Да. По определению Apple у приложений один и тот же bundle ID, а добавленные платформы используют bundle ID, Apple ID и SKU iOS-приложения. Mac-приложению со своим bundle ID нужна своя запись приложения.

### Можно ли отменить Universal Purchase?

Удалением платформы нет. Когда приложение стало универсальной покупкой, App Store Connect не даёт убрать из записи версию для одной платформы, а существующие отдельные записи потом не объединить. Решай до выпуска.

### Какой номер сборки использовать для TestFlight?

Проще всего обычный счётчик: 1, 2, 3 для каждой загрузки версии и снова 1, когда версия меняется. Документация Apple говорит увеличивать версию сборки перед распространением macOS-сборки.

### Безопасен ли нотаризованный DMG для пользователей?

Нотаризация значит, что автоматическая проверка Apple не нашла известного вредоносного содержимого и Gatekeeper откроет приложение без предупреждений. Это не App Review, так что по возможности публикуй ещё и контрольные суммы и исходный код.

## Что дальше

Если твоё Mac-приложение проходит обе проверки, создай запись и используй тот же процесс TestFlight, что и на iOS: [Как пользоваться TestFlight для тестирования iOS-приложений](/blogs/how-to-use-testflight-for-ios-app-testing). Если сборка зависла в обработке, смотри [Сборка в App Store Connect зависла в обработке](/blogs/app-store-connect-build-stuck-processing), а про платные Mac-приложения вне магазина читай [запуск Mac-приложения с оплатой](/blogs/launch-mac-app-with-payments). [Homebrew cask](/blogs/homebrew-cask-tap-mac-app) — хороший канал обновлений для приложения с Developer ID.

Оба проекта open source: Mirror Howl на [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) ([страница проекта](/projects/mirror-howl)) и Panda Stream на [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream) ([страница проекта](/projects/panda-stream)). Чтобы записать обзор для тестеров, есть [Subclip](subclip:inline-beta-walkthrough) — ИИ-видеоредактор с приложением для macOS. А если ты публикуешь такие гайды, [Rankizz](rankizz:inline-guide-tracking) следит, ранжируются ли они по запросам вроде «testflight mac app» и цитирует ли их ИИ-поиск.
