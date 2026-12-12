---
title: Как сменить bundle ID приложения и не потерять настройки пользователей (iOS, macOS, Android)
seoTitle: Как сменить bundle ID и не потерять настройки пользователей
description: Новый bundle ID — это новое приложение. Как Mirror Howl 0.4.0 сохранил настройки на Mac, ищет App Group на лету и починил баг с applicationId на Android.
category: Инструменты разработчика
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: сменить bundle id ios
keywords: [change bundle id ios, change bundle identifier xcode, сменить bundle id macos с сохранением настроек, перенос userdefaults на новый bundle id, app group sideload resign, embedded.mobileprovision app group, android applicationid vs namespace, сменить applicationid android, activity class does not exist, system extension bundle id change]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, которое умеет подключать MCP-серверы. Как раз чтобы записать для пользователей видео про обновление вроде этого.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды для разработчиков в Google и цитирует ли их ИИ-поиск. Есть веб-приложение, REST API и MCP-сервер.
---

Для операционной системы новый bundle ID — это новое приложение. На iOS и macOS у нового ID свои настройки, свой контейнер, свой доступ к Keychain и свои разрешения на приватность; на Android новый `applicationId` ставится рядом со старым приложением, а не обновляет его, и App Store Connect и Google Play считают его другим продуктом. Ничего не переедет само, если ты это не перенесёшь.

В этом посте я показываю, что сделал, когда в декабре 2026 года перевёл два своих open-source приложения со старого префикса: **Mirror Howl** 0.4.0 (Mac, iPhone и iPad, Android) и **Panda Stream** 1.2.0 (iPad и Mac). Приложение для Mac сохранило все настройки, сопряжённые устройства и токен, которым пользуются ИИ-инструменты. Приложения для iPhone и iPad научились находить свою App Group во время работы, и заодно это починило копии, установленные через сайдлоад. А изменение на Android вышло с небольшим багом, о котором стоит знать: разница между `applicationId` и `namespace`. Весь код настоящий и взят из двух репозиториев. На страницах проектов [Mirror Howl](/projects/mirror-howl) ([GitHub](https://github.com/proSamik/mirror-howl)) и [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![Раздел Settings, Devices в Mirror Howl на Mac: сопряжённый iPhone подключён Direct (peer-to-peer), iPad подключён через Wi-Fi-роутер и два телефона realme narzo N53, один не подключён, а другой подключён через Wi-Fi-роутер, у каждого кнопка Forget, ниже Pair New Device, Appearance в режиме Light и Connection в режиме Direct (recommended).](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![Окно Panda Stream Sender на Mac в светлом оформлении: Status Streaming to iPad, This Mac (имя размыто), Source Built-in Display, Screen Recording разрешена, один доверенный iPad с его ID сопряжения и кнопкой Forget и переключатель оформления System, Light и Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Схема: что переехало вместе с новыми bundle ID в Mirror Howl 0.4.0. Сверху Mac: старое приложение app.subclip.mirrorhowl.mac с сопряжёнными устройствами, MCP-токеном, идентичностью Mac и настройками проходит через LegacyMigration copyOldDefaults, который запускается один раз, раньше любых чтений, и не трогает уже заданные ключи, в новое приложение com.prosamik.mirrorhowl.mac с теми же устройствами и токеном; второй шаг, retireOldCamera, отправляет запрос на деактивацию старого расширения камеры. Снизу iPhone и iPad находят App Group во время работы: сначала MirrorAppGroup из Info.plist group.prefix.mirrorhowl, потом application-groups в embedded.mobileprovision для переподписанных копий, потом первая группа, у которой есть контейнер; она становится набором UserDefaults, общим для приложения и его расширений.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## Если коротко

1. **Держи префикс в одном месте.** Mirror Howl и Panda Stream собирают все ID из `BUNDLE_ID_PREFIX` (значение в xcconfig), так что смена — это одна строка плюс суффиксы.
2. **macOS (без песочницы):** при первом запуске, раньше, чем что-либо прочитает `UserDefaults`, скопируй старый домен настроек через `CFPreferencesCopyKeyList` и `CFPreferencesCopyMultiple`, один раз и не перезаписывая ключи, которые у нового приложения уже есть. Попроси macOS деактивировать старые системные расширения.
3. **iOS и iPadOS:** данные старого приложения прочитать нельзя, это другая песочница. Скажи пользователям заново сопрячь устройство или войти, а потом удалить старое приложение. Ищи App Group во время работы, а не зашивай её в код.
4. **Android:** меняй `applicationId`, а `namespace` (пакет твоего кода) оставь как есть и помни, что относительные имена классов (`.ui.MainActivity`) в `am start` разрешаются относительно application ID. Старое приложение пользователи должны удалить сами.
5. **Везде:** разрешения на приватность («Запись экрана», «Камера»), элементы Keychain и записи в сторах остаются за старым ID. Напиши об этом в заметках к релизу.

## С чем я работал

| Что | Значение |
|---|---|
| Репозитории | `proSamik/mirror-howl` (тег v0.4.0), `proSamik/panda-stream` (тег v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, Mirror Howl 0.4.0 (build 9) поверх 0.3.3 |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0 (versionCode 4) |
| Инструменты | Xcode с XcodeGen, Gradle с Android build tools 37, adb, `systemextensionsctl` |
| Заглушки | `<team-id>`, `<prefix>` |

## Что поменялось в каждом приложении

| Таргет | Было | Стало |
|---|---|---|
| Mirror Howl для Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera (системное расширение) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl для iPhone и iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl` (+ `.broadcast`, `.share`) |
| App Group в Mirror Howl | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl для Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream для iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender для Mac | `app.subclip.PandaStream` (общий с приложением для iPad) | `com.prosamik.pandastream.sender` |

В обоих проектах префикс лежит в `Config/Signing.local.xcconfig` (в git-ignore; пример файла закоммичен), так что контрибьюторы собирают под своим префиксом. `project.yml` в Mirror Howl (XcodeGen) собирает из него все ID:

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

В Panda Stream смена буквально заняла одну строку в коммите `e1f16d8`:

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

плюс суффиксы (`.PandaStream` на `.pandastream` и отдельный `.pandastream.sender` для приложения на Mac) в проектах Xcode.

## macOS: один раз скопировать старый домен настроек

Приложение для Mac без песочницы может читать настройки другого приложения через Core Foundation. Приложение Mirror Howl для Mac хранит сопряжённые устройства, идентичность Mac, MCP-токен и все настройки в `UserDefaults`, так что копирования старого домена хватает, чтобы обновление ощущалось как обновление. Вот `Apps/MirrorHowlMac/LegacyMigration.swift` (коммит `908c0b0`), в сокращении:

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

Важны три детали:

- **Запускай это первым.** Коммит `147cde8` вызывает функцию в инициализаторе приложения, до первого чтения `UserDefaults` и до создания модели приложения. Если что-то прочитает раньше, оно закэширует значение по умолчанию и запишет его обратно.
- **Запускай один раз.** `doneKey` запоминает, из какого домена шло копирование (или пустую строку, если копировать было нечего), так что настройку, которую пользователь поменяет позже, старое значение уже никогда не перезапишет.
- **Никогда не перезаписывай.** `where defaults.object(forKey: key) == nil` сохраняет всё, что у нового приложения уже есть, для тех, кто попробовал новую сборку до обновления.

На моём Mac после установки 0.4.0 поверх 0.3.3:

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

Сопряжённые iPhone и iPad остались в списке, а MCP-подключение Claude Code к `127.0.0.1:48300` продолжило работать, потому что токен переехал.

**Если твоё приложение для Mac в песочнице**, так прочитать настройки другого приложения оно не сможет. Выпусти последнее обновление старого приложения, которое экспортирует настройки в общую App Group или в файл, доступный новому приложению, или попроси пользователей сделать экспорт и импорт.

### То, что перенести нельзя: системные расширения

Системное расширение macOS определяется своим bundle ID, и удалить его может только то приложение, которое его установило. Расширение камеры Mirror Howl переехало с `app.subclip.mirrorhowl.mac.camera` на `com.prosamik.mirrorhowl.mac.camera`, так что после обновления в macOS две камеры с именем «Mirror Howl Camera», пока старая не исчезнет. Новое приложение один раз просит её убрать (коммит `3edb70e`, только когда оно запущено из `/Applications`):

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

macOS может отказать, потому что расширение принадлежит другому приложению, поэтому раздел README [Install](https://github.com/proSamik/mirror-howl#install) просит пользователей нажать **Uninstall** в Settings, Mac Camera старого приложения до обновления. Вот как выглядит список расширений на Mac, через который прошло много сборок (team ID заменён):

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

Старые уже деактивированы и исчезнут после следующей перезагрузки. (В настоящем списке было одиннадцать старых строк, включая первое название проекта, «Device Mirroring».)

## iPhone и iPad: искать App Group во время работы

Приложение на iOS не может читать контейнер другого приложения, так что шага копирования нет: новый Mirror Howl ставится как новое приложение, пользователи один раз сопрягают его и удаляют старое. Зато я поменял то, как приложение и его расширения находят общее хранилище.

У Mirror Howl три таргета с общими данными: само приложение, расширение трансляции экрана и расширение «Поделиться». Токен сопряжения они делят через App Group. Старый код брал ID группы из Info.plist (`MirrorAppGroup`). В копиях, установленных через сайдлоад, это ломается: AltStore и Sideloadly переподписывают приложение твоим Apple ID и выдают приложению, его расширениям и его App Group **новые ID**, о которых Info.plist не знает. Тогда трансляция экрана не может прочитать данные сопряжения.

Исправление (коммит `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`) сначала пробует Info.plist, потом группы, с которыми приложение на самом деле подписано, и берёт первую, для которой у iOS есть контейнер:

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

Почему это работает:

- `embedded.mobileprovision` — подписанный CMS-блоб с обычным XML property list внутри, так что достаточно вырезать кусок от `<?xml` до `</plist>`, чтобы прочитать его без CMS-парсера.
- Каждая переподписанная копия несёт профиль, который создал инструмент для сайдлоада, с зарегистрированной им группой. Каждый таргет (приложение и расширения) читает свой профиль и приходит к одной и той же группе.
- `containerURL(forSecurityApplicationGroupIdentifier:)` возвращает nil для группы, на которую у приложения нет entitlement, так что устаревшее значение из Info.plist безопасно пропускается.
- В сборках из App Store и TestFlight нет `embedded.mobileprovision`, поэтому они, как и раньше, берут Info.plist.

В README сказано, что это «tested with a re-signed copy using a different App Group». Darwin-уведомления между приложением и расширением используют ту же группу как префикс, так что они тоже следуют за ней.

Для релизного IPA скрипт сборки подписывает приложение и расширения ad hoc **с** entitlement на App Group, чтобы инструменты сайдлоада знали, что у таргетов общая группа (см. [Как выпустить нотаризованный DMG, IPA для сайдлоада и APK в одном релизе GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release)):

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android: applicationId поменялся, namespace — нет

![Схема: на Android applicationId поменялся, а namespace нет. В build.gradle.kts namespace io.github.prosamik.mirrorhowl и applicationId com.prosamik.mirrorhowl. applicationId становится пакетом на телефоне и используется для установки, обновления и удаления; namespace — это место, где живут код и класс R, поэтому activity называется io.github.prosamik.mirrorhowl.ui.MainActivity. am start с $PACKAGE/.ui.MainActivity разрешается в com.prosamik.mirrorhowl.ui.MainActivity, класс, которого не существует; am start с полным именем класса io.github.prosamik.mirrorhowl.ui.MainActivity работает, это исправление в коммите 77001f5.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

На Android есть два похожих имени. Страница Google [Configure the app module](https://developer.android.com/build/configure-app-module) объясняет так: application ID «uniquely identifies your app on the device and in the Google Play Store», а namespace «is used as the Kotlin or Java package name for its generated R and BuildConfig classes». Там же предупреждение: «Once you publish your app, you should never change the application ID», потому что стор считает это другим приложением.

Android-приложения Mirror Howl нет в Google Play (оно распространяется как APK на GitHub), так что сменить ID было допустимо, ценой того, что пользователи ставят новое приложение и удаляют старое. Коммит `6d6975b` поменял только ID и версию:

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

Раз `namespace` остался прежним, ни один Kotlin-файл не переезжает и импорты не меняются. Собранный APK подтверждает разделение: пакет — новый ID, а activity сохраняет старое имя пакета:

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### Баг: относительное имя activity

`scripts/install-android.sh` собирает, устанавливает и открывает приложение. Коммит `4a712b8` обновил в нём имя пакета, но строка запуска всё ещё использовала относительное имя класса:

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

В `am start -n` класс, начинающийся с `.`, разрешается относительно пакета, а пакет теперь — это application ID, так что Android ищет `com.prosamik.mirrorhowl.ui.MainActivity`. Такого класса нет. На телефоне:

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

Скрипт отправлял вывод в `/dev/null`, так что установка выглядела нормально, а приложение просто не открывалось. Коммит `77001f5` использует полное имя класса:

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

Ещё надёжнее — спросить у Android activity для лаунчера, а не зашивать её в код:

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

Внутри `AndroidManifest.xml` относительные имена вроде `.ui.MainActivity` разрешаются относительно **namespace**, так что с манифестом всё было в порядке. Полное имя нужно только внешним инструментам, которые работают с пакетом (adb, диплинки с явными компонентами, интенты из других приложений).

**Почему пользователям Android нужно удалить старое приложение:** другой application ID — это другое приложение, поэтому новый APK ставится рядом со старым; обновить его или прочитать его данные он не может.

## Panda Stream: если перенести нельзя, так и скажи

Panda Stream 1.2.0 поменял ID обоих приложений и ничего не переносил, намеренно:

- **iPad:** ключи трансляции, ключ идентичности устройства и доверенные устройства хранятся в Keychain (`KeychainStore` в `StudioSecurity/SecureStore.swift`). Элементы Keychain принадлежат группе доступа приложения, которая получается из команды и bundle ID, так что новое приложение их не видит.
- **Mac:** Panda Stream Sender нужно разрешение «Запись экрана», а macOS выдаёт его каждому приложению отдельно. Новый ID спросит заново.
- **Вход в YouTube:** OAuth-клиенты Google для iOS привязаны к bundle ID, поэтому в 1.2.0 вход перешёл на клиент, который пользователь создаёт под тот bundle ID, который запускает.

Поэтому раздел README [Download](https://github.com/proSamik/panda-stream#download) говорит прямо: «from 1.2.0 the apps have new bundle IDs (`com.prosamik.pandastream` on the iPad, `com.prosamik.pandastream.sender` on the Mac), so they install as new apps. Allow Screen Recording again, pair the iPad with the Mac again once, enter your stream key again, and then delete the old copies.» Понятные шаги обновления лучше, чем миграция, которая работает наполовину. Страница проекта: [/projects/panda-stream](/projects/panda-stream).

## Чек-лист для своей смены bundle ID

1. **Составь список всего, что привязано к ID:** настройки, контейнеры, App Groups, группы доступа Keychain, контейнеры iCloud, push-топики, URL-схемы и universal links, системные расширения, разрешения на приватность, OAuth-клиенты, записи в сторах, проекты для крашей и аналитики.
2. **Держи префикс в одной переменной** и выводи из неё все таргеты и группы.
3. **Mac без песочницы:** скопируй старый домен настроек один раз, в самом начале, без перезаписи. Логируй, сколько ключей скопировано.
4. **Системные расширения на Mac:** попроси деактивировать старые и скажи пользователям сначала удалить их из старого приложения.
5. **iOS:** определяй App Groups во время работы; заложи повторное сопряжение или повторный вход; подумай о последнем обновлении старого приложения, которое скажет пользователям переехать.
6. **Android:** меняй `applicationId`, оставь `namespace`, поищи grep'ом в скриптах имена activity с `/.` и подними `versionCode`.
7. **Подними версию** (Mirror Howl перешёл с 0.3.3 на 0.4.0, Panda Stream с 1.1.1 на 1.2.0) и опиши шаги обновления в заметках к релизу и в README.

## Если что-то не работает

| Ошибка или симптом | Причина | Что делать |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | Относительное имя класса разрешилось относительно нового application ID | Используй полное имя класса или `cmd package resolve-activity` |
| Скрипт установки на Android отрабатывает, но приложение не открывается | Ошибка `am start` ушла в `/dev/null` | Не глуши её; смотри, что выводится на выходе |
| После обновления два устройства «Mirror Howl Camera» | Системное расширение старого приложения всё ещё установлено | Удали его из старого приложения, потом установи из нового |
| `[terminated waiting to uninstall on reboot]` в `systemextensionsctl list` | Старые версии расширения уже деактивированы | Перезагрузи Mac |
| Трансляция экрана в IPA из сайдлоада не может прочитать данные сопряжения | ID App Group зашит в код, а инструмент переподписи его поменял | Определяй группу из `embedded.mobileprovision` во время работы |

## Если ты поручаешь это ИИ-агенту

Агенты отлично переименовывают идентификаторы по всему проекту и ужасно замечают, что переименование сломало за его пределами. Заставь их проверять:

- Попроси список всех мест, где встречается ID (`grep -rn "old.prefix"` по коду, скриптам, документации, CI), а не только в проекте Xcode.
- Пусть запустит скрипты установки на реальном устройстве и прочитает вывод; не давай ему глушить ошибки.
- Никогда не давай ему коммитить файлы подписи, профили или значения из `Signing.local.xcconfig`. Не вставляй team ID и ключи в чат.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## Частые вопросы

### Можно ли сменить bundle ID приложения, которое уже есть в App Store?

Для той же записи приложения — нет. Другой bundle ID в App Store Connect — это другое приложение, так что пользователи ставили бы его отдельно. Менять его имеет смысл до первого релиза в сторе или для приложений, которые распространяются вне стора.

### Потеряют ли пользователи настройки, если я сменю bundle ID?

Да, если ты их не перенесёшь. Приложение для Mac без песочницы может скопировать старый домен настроек при первом запуске. Приложения на iOS не могут читать данные старого приложения, так что заложи, что пользователям придётся заново войти или сопрячь устройство.

### Чем applicationId отличается от namespace на Android?

Application ID определяет приложение на устройстве и в Google Play. Namespace — это пакет твоего кода и сгенерированных классов R и BuildConfig. Можно поменять ID и оставить namespace, как сделал Mirror Howl.

### Почему am start пишет «Activity class does not exist» после смены applicationId?

Имя класса, которое начинается с точки, разрешается относительно application ID. Если твой код всё ещё в старом пакете, передавай полное имя класса или спроси у Android activity для лаунчера через `cmd package resolve-activity`.

### Как iOS-приложения из сайдлоада продолжают работать, когда App Group меняется?

Читай App Group из `embedded.mobileprovision` приложения во время работы и бери первую группу с контейнером, а не фиксированный ID из Info.plist.

### Нужно ли поднимать версию при смене bundle ID?

ОС этого не требует, но этого требуют пользователи и твои заметки к релизу. Считай это ломающим изменением и выпускай новую минорную или мажорную версию.

## Что дальше

Полные заметки по обновлению — в разделе [Install](https://github.com/proSamik/mirror-howl#install) у Mirror Howl и в разделе [Download](https://github.com/proSamik/panda-stream#download) у Panda Stream, а код — в [репозитории Mirror Howl](https://github.com/proSamik/mirror-howl). Релизная часть (подпись, нотаризация, IPA для сайдлоада и APK) описана в статье [Как выпустить нотаризованный DMG, IPA для сайдлоада и APK в одном релизе GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release). Если ты выпускаешь приложение в App Store, смотри [Как опубликовать iOS-приложение в App Store](/blogs/publish-ios-app-app-store-step-by-step).

Если ты записываешь для пользователей видео про обновление, [Subclip](subclip:inline-update-walkthrough) — ИИ-видеоредактор с приложением для macOS, которое превратит запись в короткий ролик. А если ты пишешь такие гайды для разработчиков, [Rankizz](rankizz:inline-guide-tracking) следит, ранжируются ли они по запросу «change bundle id ios» и цитирует ли их ИИ-поиск.
