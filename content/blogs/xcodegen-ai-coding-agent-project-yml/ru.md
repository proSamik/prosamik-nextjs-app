---
title: XcodeGen и ИИ-агент для кода: project.yml, флаг DEBUG, аргументы запуска и подпись
seoTitle: XcodeGen с ИИ-агентом для кода: инструкция
description: Claude Code или Codex правит iOS-приложение через XcodeGen: project.yml, пропавший флаг DEBUG, entitlements, аргументы запуска и подпись с API-ключом.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: xcodegen туториал
keywords: [xcodegen флаг debug, xcodegen project.yml пример, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api key, claude code ios приложение, codex проект xcode, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: ИИ-видеоредактор Subclip для iPhone собирается из одного project.yml, поэтому Claude Code добавлял файлы, пакеты и capabilities, не трогая проект Xcode руками.
rankizzBlurb: Rankizz показывает, попадают ли твои гайды по iOS и Xcode в топ Google и цитируют ли их ИИ-поиски. Есть веб-приложение, REST API и MCP-сервер.
---

ИИ-агент для кода хорошо правит текст и плохо правит `project.pbxproj`. XcodeGen решает это: весь проект Xcode генерируется из короткого `project.yml`, так что агент меняет только YAML и Swift-файлы, запускает `xcodegen generate` и собирает проект из терминала. После этой статьи у тебя будет рабочий `project.yml` для SwiftUI-приложения с Swift-пакетами, папками с ресурсами, entitlements и ключами Info.plist, одна настройка Debug, которую XcodeGen не добавит сам, и сборка, которая подписывает себя ключом App Store Connect API, когда в Xcode никто не залогинен.

Это настройка, на которой Claude Code за три дня собрал AI Video Editor от Subclip. Каждая ошибка ниже была в этой сборке на самом деле. ID и имена бандлов заменены плейсхолдерами.

![Схема: project.yml (таргеты, пакеты, entitlements, Info.plist и настройка Debug SWIFT_ACTIVE_COMPILATION_CONDITIONS) попадает в xcodegen generate, который запускается после каждого нового файла и каждой правки YAML и пишет .xcodeproj, то есть сгенерированный результат, который никогда не правят руками. xcodebuild собирает его для generic/platform=iOS со своим путём derived data, -allowProvisioningUpdates и ключом App Store Connect API, а devicectl устанавливает и запускает приложение с аргументами после двойного дефиса. Агент правит только исходники Swift и project.yml; после нового файла нужно перегенерировать проект, иначе сборка скажет "cannot find X in scope".](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## Почему XcodeGen подходит агенту

- **Проект читается.** `project.yml` настоящего приложения занимает 84 строки. Агент прочтёт его целиком, и ты тоже, когда будешь проверять его изменение.
- **Изменения видно в диффе.** Добавить capability значит дописать три строки YAML, а не блок сгенерированных ID в `.pbxproj`.
- **Нет конфликтов слияния в файле проекта.** Два агента, которые одновременно добавляют файлы, не дерутся за файл проекта: оба просто перегенерируют его.
- **Одна команда всё чинит.** Если проект Xcode оказался в странном состоянии, перегенерируй его.

Есть и минус: интерфейс Xcode перестаёт быть источником правды. Настройка, изменённая в редакторе Xcode, пропадёт при следующем `xcodegen generate`. Скажи агенту (и себе), что менять нужно только `project.yml`.

## Краткий ответ

1. `brew install xcodegen`, напиши `project.yml` (пример в шаге 1), запусти `xcodegen generate`.
2. Убедись, что `xcodegen generate` не печатает `No "debug config" settings found`. Если печатает, добавь `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` в конфиг Debug сам, иначе код внутри `#if DEBUG` не попадёт в сборку.
3. Entitlements и ключи Info.plist держи в `project.yml` (`entitlements.properties`, `info.properties`).
4. После каждого нового Swift-файла перегенерируй проект, затем собирай командой `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`. Если в Xcode на этом Mac нет аккаунта Apple, добавь `-authenticationKeyPath`, `-authenticationKeyID` и `-authenticationKeyIssuerID`.
5. Тестовые хуки читай из аргументов запуска внутри `#if DEBUG`, а передавай их через `devicectl ... -- -flag 1`.

## На чём я это запускал

| Пункт | Значение |
|---|---|
| XcodeGen | 2.44.1, отдельный бинарник в `/usr/local/bin` (это важно, см. шаг 2) |
| Xcode | 27.2, большую часть работы только сборки из командной строки |
| Приложение | SwiftUI, Swift 6, iOS 18 и новее, iPhone и iPad |
| Пакеты | Один локальный Swift-пакет и четыре внешних (авторизация, аналитика, ZIP, покупки) |
| Агент | Claude Code в терминале |
| Плейсхолдеры | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## Шаг 1: напиши project.yml

Это сокращённая версия настоящего файла. В ней есть всё, что обычно нужно приложению:

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Потом:

```bash
xcodegen generate
```

Через пару секунд ты увидишь `Created project at .../MyApp.xcodeproj` и после него ни одной строки `No "... config" settings found` (шаг 2). XcodeGen пишет `.xcodeproj`, `Info.plist` и файл `.entitlements` из YAML, так что считай все три сгенерированными. Я всё равно держу сгенерированный проект в git для удобства (в `.gitignore` об этом есть комментарий), но руками его никто не правит.

Несколько решений, которые стоит объяснить:

- **`type: folder` для веб-ресурсов.** Приложение везёт веб-рендерер с вложенными папками. Как ссылка на папку он сохраняет пути, а как обычные исходники каждый файл свалился бы в бандл плоским списком.
- **Ориентации iPad.** При `TARGETED_DEVICE_FAMILY: "1,2"` сборке для iPad нужны все четыре ориентации, иначе загрузку в App Store отклонят. На iPhone можно оставить только портрет.
- **Usage descriptions живут здесь.** Тексты про камеру, микрофон, фото, речь и локальную сеть лежат в `info.properties`, и ревьюер видит все строки разрешений в одном месте.

## Шаг 2: сделай так, чтобы DEBUG что-то значил

Это был самый запутанный баг всей сборки. Моя Debug-сборка должна была пропускать проверку входа при экспорте, с таким кодом:

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

Это не работало ни разу. Маршрут экспорта упорно отвечал "Exporting needs the user to sign in on the phone". Причина: в сгенерированной конфигурации Debug не было условия компиляции `DEBUG`, поэтому каждый блок `#if DEBUG` молча выпадал из сборки.

Обычно XcodeGen добавляет `DEBUG` (и остальные стандартные настройки Debug) из встроенных пресетов, которые лежат в папке `share/xcodegen` рядом с бинарником. Мой `xcodegen` был отдельным бинарником, скопированным в `/usr/local/bin` без этой папки, и пресеты он найти не мог. Он об этом говорит, но в выводе, который легко пролистать:

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

Я проверил это, пока писал статью: минимальный `project.yml`, сгенерированный этим бинарником, не содержит ни одной записи `SWIFT_ACTIVE_COMPILATION_CONDITIONS`. Чистое решение: переустановить XcodeGen через Homebrew, который ставит и пресеты. Явная запись условия работает при любой установке, так и сделано в приложении:

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Чтобы проверить, собери Debug и вызови то, что существует только внутри `#if DEBUG`. В моём приложении это маршрут для скриншотов; если он отвечает `not found`, флаг не установлен. Стенд для тестов на устройстве, построенный на таких маршрутах, описан в статье [тестируем iPhone-приложение с Mac через debug API и devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

## Шаг 3: перегенерируй проект после каждого нового файла

XcodeGen сканирует `Sources/` в момент генерации. Файл, созданный позже, для сборки невидим:

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

Файл `CanvasOverlay.swift` лежал на диске. Просто его ещё не было в проекте. Запусти `xcodegen generate` и собери снова. Запиши это правилом в инструкции агента: ошибка выглядит как баг в коде, и иначе агент начнёт "чинить" место вызова:

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Шаг 4: собирай из терминала в предсказуемое место

Собирай под любое iOS-устройство, со своей папкой derived data, и оставляй только важные строки:

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** компилирует под устройства, и подключать конкретный телефон не нужно, поэтому это удобная проверка одной компиляции.
- **`-derivedDataPath`** кладёт `.app` по известному пути (`build/dd/Build/Products/Debug-iphoneos/MyApp.app`), и команды установки не зависят от хешированных папок Xcode. После переезда проекта в новую папку сборки шли в свежую папку derived data, так что старые продукты сборки не могли примешаться.
- **grep** не пускает в контекст агента сотни строк лога сборки. Агенту нужны только ошибки и вердикт.

Если редактор показывает ошибки вроде `No such module`, а сборка в терминале проходит, виноват индекс Xcode, а не сборка. Это проходит, когда пакеты разрешатся. Верь `BUILD SUCCEEDED`.

## Шаг 5: конфликты имён со SwiftUI

Сгенерированные проекты не меняют правила Swift, но агенты быстро добавляют много типов. В моём приложении был свой `TimelineView` (таймлайн редактора). Когда агент позже взял для анимации `TimelineView(.animation)` из SwiftUI, компилятор выбрал тип приложения:

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

Решение — указать модуль явно:

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

Ещё лучше не называть свои типы как view из SwiftUI (`TimelineView`, `Canvas`, `Layout`), потому что каждый новый экран, который напишет агент, может упереться в тот же конфликт.

## Шаг 6: добавь capabilities в YAML, потом подпиши ключом API

Sign in with Apple добавился тремя строками в `entitlements.properties`. Следующая сборка упала:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

На Mac не было аккаунта Apple в **Xcode, Settings, Accounts**, поэтому Xcode откатился на wildcard-профиль команды, а wildcard-профили не могут нести Sign in with Apple. Вместо входа в Xcode я дал `xcodebuild` авторизоваться ключом App Store Connect API, который уже использую для загрузок:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Ты должен увидеть `BUILD SUCCEEDED`, и Xcode создаст профиль под это приложение с нужной capability. После этого каждая сборка в сессии шла с теми же тремя флагами, которые лежали в переменной оболочки, чтобы агенту не приходилось набирать их заново. Про часть с Sign in with Apple (App ID, ключ, сервер) читай в статье [настройка Sign in with Apple на одном сервере Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web), а про создание ключа API — в статье [автоматизируем App Store Connect через API](/blogs/launch-ios-app-app-store-connect-api-agent).

Держи файл `.p8` вне репозитория (у меня он в `~/.appstoreconnect/private_keys/`) и добавь `*.p8`, `*.p12` и `*.mobileprovision` в `.gitignore`. Агенту передавай путь к ключу и никогда не вставляй содержимое ключа в чат.

## Шаг 7: аргументы запуска для тестовых хуков

Тестовые состояния должны жить в аргументах запуска: они существуют только на один запуск и никогда не попадают в релиз. Читай их внутри `#if DEBUG`:

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

Передавай их из терминала, после `--`:

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Без `--` devicectl прочитает `-skipOnboarding` как собственную опцию и упадёт. Если ты работаешь в Xcode, те же аргументы задаются в схеме. XcodeGen умеет генерировать и аргументы схемы, но я оставил их в командной строке, где агент задаёт их для каждого теста.

## Шаг 8: собери цикл в один скрипт

Агент выполнял одни и те же четыре команды десятки раз. Скрипт превращает цикл в одну строку, а сбои становятся очевидными:

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

Задай `ASC_KEY_FLAGS` и `TEST_DEVICE` в профиле оболочки, а не в репозитории.

## Что пошло не так сначала

| Симптом | Причина | Решение |
|---|---|---|
| Хуки `#if DEBUG` ничего не делали, Debug-экспорт всё равно требовал вход | XcodeGen не нашёл свои пресеты настроек, и в конфигурации Debug не было условия `DEBUG` | `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` в `configs: Debug` или переустановка XcodeGen вместе с пресетами |
| `cannot find 'CanvasOverlay' in scope` для существующего файла | Новый файл, проект не перегенерирован | `xcodegen generate` после каждого нового файла |
| `missing argument label 'model:' in call` у `TimelineView(.animation)` | Собственный `TimelineView` приложения перекрыл тип из SwiftUI | `SwiftUI.TimelineView` или переименование своего типа |
| `No Accounts` и `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | В Xcode нет аккаунта Apple, значит нет профиля под приложение | `-allowProvisioningUpdates` с ключом App Store Connect API |
| Загрузку отклонили бы из-за iPad | Универсальное приложение, а у iPad только портретные ориентации | Все четыре значения `UISupportedInterfaceOrientations~ipad` |
| Редактор показывает `No such module`, сборка в терминале проходит | Индекс Xcode ещё не разрешил пакеты | Игнорировать и верить результату сборки |

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| `xcodegen generate` печатает `No "debug config" settings found` | Пресеты настроек не лежат рядом с бинарником | Переустановить через Homebrew или самому задать значения Debug, например `SWIFT_ACTIVE_COMPILATION_CONDITIONS` |
| Настройка, изменённая в Xcode, пропала | Её перезаписал `xcodegen generate` | Внести её в `project.yml` |
| Ключи `Info.plist`, добавленные руками, исчезли | XcodeGen пишет `Info.plist` из `info.properties` | Добавлять ключи в YAML |
| Пакет не найден после добавления в YAML | Таргет не перечисляет его в `dependencies` | Добавить `- package: Name` (и `product:`, если их несколько) |
| Ресурсы грузятся не по тому пути во время работы | Добавлены как исходники, и папка расплющилась | `type: folder` с `buildPhase: resources` |
| Сборка медленная, логи заливают агента | Печатается весь лог | Отфильтровать grep по `error:` и `BUILD` |

## Безопасность

- **Не держи ключи подписи в репозитории и в чате.** Путь к `.p8` идёт в командной строке, сам файл остаётся в домашней папке, а `.gitignore` закрывает `*.p8`, `*.p12` и `*.mobileprovision`.
- **Вырезай тестовые хуки из сборки.** Каждый хук и каждый debug-маршрут пусть будет внутри `#if DEBUG`, и убедись, что `DEBUG` определён только для Debug. Перед релизом один раз собери Release и проверь, что хуков в нём нет.
- **Смотри диффы YAML.** Capability или usage-строка меняют то, что умеет приложение. В YAML они короткие, так что читай их.
- **Не клади секреты в `info.properties`.** Всё оттуда попадает в бандл приложения, и любой, кто его скачает, это прочитает. Подробнее в статье [как не пускать секреты в iOS-приложение и сессии с ИИ-агентами](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).

## Если для этого ты используешь ИИ-агента

- Скажи ему: менять только `project.yml` и Swift-файлы, после изменения файлов перегенерировать проект, `.xcodeproj` никогда не править.
- Дай ему скрипт сборки, чтобы в контексте на каждую сборку было две строки вывода, а не сотни.
- Пусть читает путь к ключу и никогда сам ключ. Флаги подписи могут лежать в переменной окружения, которую агент использует, не печатая.
- Когда ошибка сборки называет символ, который существует, пусть сначала перегенерирует проект и только потом трогает код.
- Каждый раз, когда он добавляет capability, пакет или строку разрешения, проси показать дифф YAML в отчёте.

## Проверь вместе с агентом

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## Частые вопросы

### XcodeGen сам ставит флаг DEBUG?

Обычно да, через свои пресеты настроек. Если XcodeGen их не находит (у меня это был отдельный бинарник без папки `share/xcodegen`), он печатает `No "debug config" settings found`, и в конфигурации Debug нет условия `DEBUG`. Переустанови через Homebrew или добавь `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` в `configs: Debug` сам.

### Почему сборка пишет "cannot find X in scope", хотя файл существует?

Файл создан уже после генерации проекта. Запусти `xcodegen generate`, чтобы новый файл попал в таргет, и собери снова.

### Нужно ли коммитить сгенерированный .xcodeproj?

Подходит и так, и так. Я держу его в git для удобства, но считаю сгенерированным результатом: источник правды — `project.yml`, и руками проект никто не правит.

### Как добавить entitlements через XcodeGen?

В таргете задай `entitlements.path` и перечисли ключи в `entitlements.properties`, например `com.apple.developer.applesignin: [Default]`. XcodeGen сам запишет файл `.entitlements`.

### Как xcodebuild создаёт профили provisioning без аккаунта Apple в Xcode?

Передай `-allowProvisioningUpdates` вместе с ключом App Store Connect API: `-authenticationKeyPath`, `-authenticationKeyID` и `-authenticationKeyIssuerID`. Тогда Xcode создаст нужный профиль под приложение.

### XcodeGen хорош для ИИ-агентов?

Да. Агент правит короткий YAML-файл вместо сгенерированного файла проекта, изменения легко проверять, а одна команда пересобирает проект с нуля.

## Что дальше

Как запустить и проверить сборку на настоящем телефоне из терминала, читай в статье [тестируем iPhone-приложение с Mac через debug API и devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Целиком приложение, к которому относится этот `project.yml`, описано в статье [архитектура AI Video Editor от Subclip](/blogs/build-video-editor-app-iphone-swiftui), а про загрузки и TestFlight из скриптов — в статье [автоматизируем App Store Connect через API](/blogs/launch-ios-app-app-store-connect-api-agent). Само приложение — это ИИ-видеоредактор для iPhone от [Subclip](subclip:inline-xcodegen).
