---
title: Как исправить «Restricted setting» при включении спецвозможностей для Android-приложения из APK
seoTitle: Restricted setting на Android: как включить спецвозможности
description: Android 13+ блокирует спецвозможности для приложений из APK. Разреши настройки с ограниченным доступом в «О приложении» и проверь через adb, appops и dumpsys.
category: Инструменты разработчика
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: android restricted setting спецвозможности
keywords: [allow restricted settings android, разрешить настройки с ограниченным доступом, restricted setting accessibility sideloaded app, app was denied access android 15, controlled by restricted setting, android 13 служба спецвозможностей заблокирована, access_restricted_settings appops, enabled_accessibility_services adb, accessibility service not bound, realme allow restricted settings, спецвозможности для apk]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, которое умеет подключать MCP-серверы; удобно, чтобы превратить запись экрана с таким исправлением на телефоне в короткий ролик-инструкцию.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по Android и разработке в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Если ты ставишь Android-приложение из APK-файла и потом пытаешься включить его службу специальных возможностей, Android 13 и новее может заблокировать это сообщением «Restricted setting» («Настройка с ограниченным доступом»; на моём телефоне с Android 15 диалог называется «App was denied access», то есть «Приложению запрещён доступ»). Исправляется это одним пунктом меню: открой страницу **App info** («О приложении») этого приложения, нажми меню с тремя точками, выбери **Allow restricted settings** («Разрешить настройки с ограниченным доступом»), подтверди отпечатком пальца или PIN-кодом и включи службу ещё раз.

Здесь я покажу это исправление на реальном телефоне, расскажу, как с компьютера через `adb` проверить, что служба действительно работает (а не просто включена), а для разработчиков — как распознать в своём приложении состояние «включено, но заблокировано» и подсказать пользователю, что делать. Статья написана по работе над [Mirror Howl](https://github.com/proSamik/mirror-howl), моим open-source приложением, которое зеркалит iPhone, iPad или Android-телефон на Mac и позволяет управлять ими оттуда. На Android оно использует службу специальных возможностей, чтобы выполнять нажатия, свайпы и ввод текста, отправленные с Mac, поэтому каждый, кто ставит APK с GitHub, натыкается на этот экран. На [странице проекта Mirror Howl](/projects/mirror-howl) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![Приложение Mirror Howl на Android-телефоне, связанном с Mac по имени Studio Mac: карточка Screen с кнопкой Start Sharing и пометкой, что Android спрашивает разрешение каждый раз при начале трансляции, и карточка Control from the Mac с двумя шагами для включения службы специальных возможностей, кнопкой Turn On и App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![Схема: путь к работающей службе специальных возможностей для приложения из APK на Android 13 и новее. Когда APK открывают из браузера или файлового менеджера, Android помечает приложение как ограниченное через app op ACCESS_RESTRICTED_SETTINGS. При включении службы в разделе специальных возможностей появляется диалог Restricted setting или App was denied access. Дальше App info, меню More, Allow restricted settings (появляется только после одной блокировки), проверка отпечатком или PIN-кодом, повторное включение службы и нажатие Allow в диалоге полного контроля, после чего служба появляется в Bound services. Приложение, установленное из магазина, обходит ограничение и сразу попадает в диалог полного контроля.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## Если коротко

1. Один раз попробуй включить службу в **«Настройки» > «Специальные возможности»**. Пусть не получится. Пункт «Allow restricted settings» появляется только после того, как Android хотя бы раз заблокировал приложение.
2. Открой **«Настройки» > «Приложения»** и выбери приложение (или нажми **App info** на странице специальных возможностей этого приложения).
3. Нажми **меню с тремя точками** справа вверху и выбери **Allow restricted settings**.
4. Подтверди отпечатком пальца, лицом или PIN-кодом.
5. Вернись в **«Специальные возможности»**, включи службу и нажми **Allow** в диалоге «Allow [app] to have full control of your device?» («Разрешить приложению полный контроль над устройством?»).
6. Проверь, что служба действительно работает:

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

Служба должна быть в списке **Bound services**, а не только в значении настройки.

## На чём я проверял

| Что | Значение |
|---|---|
| Телефон | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), сборка `RMX3761_15_H.05`, realme UI |
| Приложение | Mirror Howl для Android 0.4.0, пакет `com.prosamik.mirrorhowl` |
| Служба | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| Компьютер | Mac с Android platform-tools, `adb` через отладку по Wi-Fi (Wireless debugging) |
| Заглушки | `<phone-ip>`, `<port>`, `<your.package>` |

Всё, что ниже, я запускал на этом телефоне. Названия пунктов меню у других брендов могут отличаться; где я не мог проверить бренд сам, я так и пишу.

## Почему Android блокирует спецвозможности для приложений из APK

Служба специальных возможностей видит всё на экране и может нажимать за тебя. Это ровно то, что нужно экранному диктору или приложению для удалённого управления, и ровно то, что нужно банковскому трояну. Поэтому в Android 13 Google добавил **настройки с ограниченным доступом** (restricted settings): если приложение установлено из скачанного или локального файла, часть мощных настроек остаётся заблокированной, пока ты не разблокируешь их на странице «О приложении».

В справке Android, в статье «Learn about restricted settings», Google пишет так: «To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings» (чтобы защитить тебя от вредных приложений, часть настроек устройства может быть ограничена при установке приложения, и изменить их нельзя, пока ты не разрешишь настройки с ограниченным доступом). Там же сказано, что «some of these steps work only on Android 13 and up» (часть этих шагов работает только на Android 13 и новее).

Android 15 Compatibility Definition Document (правила, которые обязаны соблюдать производители телефонов) точнее описывает, каких установок это касается. Ограничение действует для приложения, которое «installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'» (установлено после скачивания через приложение, которое не является магазином, например мессенджер или браузер), или «installed from a local file (for example, the application was sideloaded)» (установлено из локального файла, то есть в обход магазина). Специальные возможности входят в список защищённых настроек вместе с доступом к уведомлениям, администратором устройства, показом поверх других приложений и ещё несколькими. В том же документе сказано, что подтверждение пользователя должно идти со страницы «О приложении».

На практике:

| Как приложение попало на телефон | Ограничено? |
|---|---|
| Google Play или другой магазин приложений | Нет |
| APK открыт из Chrome, мессенджера или файлового менеджера | Да, на Android 13 и новее |
| `adb install` с компьютера | На моём телефоне нет (см. ниже), но не стоит на это полагаться |

На моём realme `adb install` записал источник установки как «другой»:

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` — это `PACKAGE_SOURCE_OTHER` в `PackageInstaller` Android. Ограничены значения `3` (локальный файл, «a file manager that is facilitating the installation of an APK file», то есть файловый менеджер, через который ставят APK) и `4` (скачанный файл). Поэтому разработчик, который ставит приложение через `adb`, часто вообще не видит этот диалог, а каждый пользователь, который нажимает на APK в папке «Загрузки», видит.

## Как выглядит блокировка

Симптомов два, и сбивает с толку второй.

**Очевидный: диалог.** На моём realme с Android 15 подпись строки приложения в разделе специальных возможностей сменилась на **Controlled by Restricted Setting** («Управляется настройкой с ограниченным доступом»), а при нажатии появлялся диалог **App was denied access**: «Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission» (доступ к этому разрешению может подвергнуть риску твои личные и финансовые данные; без этого разрешения приложение может работать неправильно). Ссылка «Learn how to allow access» открывает статью справки Google. На других телефонах и версиях Android диалог называется **Restricted setting**; исправление то же.

![Страница специальных возможностей на realme narzo N53 с Android 15. В разделе Downloaded apps строка Mirror Howl серая, а её подпись — Controlled by Restricted Setting; ниже TalkBack, Select to Speak, Font и другие настройки экрана.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![Диалог App was denied access поверх страницы специальных возможностей: значок щита, текст Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission, ссылка Learn how to allow access и кнопка OK.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**Сбивающий с толку: переключатель включён, но ничего не работает.** На одной из прошлых установок переключатель Mirror Howl в специальных возможностях был включён, но Mac не мог ничего нажать. Правду рассказал logcat:

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

Служба была в списке включённых, но Android отказался её привязать (bind). В AOSP это сообщение пишет `canRegisterService()`, которая проверяет app op `BIND_ACCESSIBILITY_SERVICE` и пропускает службу, если он не разрешён. Так что «включено в настройках» и «работает» — две разные вещи, и проверять нужно обе. Пока я воспроизводил это для статьи, после ограничения приложения с уже включённым переключателем появилась немного другая строка:

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

Смысл тот же: служба остаётся выключенной, хотя ты её включил.

## Шаг 1: один раз вызови блокировку

Открой **«Настройки» > «Специальные возможности»**, найди приложение (на realme оно в разделе **Downloaded apps**, «Скачанные приложения»; на других телефонах ищи **Installed apps** или **Downloaded apps**) и попробуй его включить. Нажми **OK** в диалоге.

Этот шаг важен. В приложении Settings из AOSP пункт «Allow restricted settings» показывается, только когда app op `ACCESS_RESTRICTED_SETTINGS` находится в состоянии «заблокировано, и пользователь видел предупреждение». Я следил, как меняется значение на телефоне:

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

Если сначала зайти в «О приложении», ещё до попытки включить службу, пункта меню может просто не быть. А потом люди ищут настройку, которой пока не существует.

## Шаг 2: разреши настройки с ограниченным доступом в «О приложении»

Открой страницу **App info** («О приложении») этого приложения. Подойдёт любой путь:

- **«Настройки» > «Приложения»**, затем само приложение (если его нет в списке, сначала нажми **See all apps**, «Показать все приложения»).
- На странице специальных возможностей самого приложения есть строка **App info** (у Mirror Howl есть).
- Долгое нажатие на значок приложения, затем кнопка с информацией.

Нажми **меню с тремя точками** справа вверху и выбери **Allow restricted settings**.

![Страница App info для Mirror Howl версии 0.4.0 на realme, справа вверху открыто меню с тремя точками, в нём Uninstall for all users и Allow restricted settings. Ниже Archive, Uninstall и Force stop.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

Затем Android просит подтвердить, что это ты. На realme запрос назывался **Verify it's you** («Подтвердите, что это вы»), «Use your fingerprint to continue» («Чтобы продолжить, приложите палец»), с запасным вариантом **Use PIN** («Ввести PIN-код»). Скриншоты этого окна получаются чёрными (это защищённое окно), поэтому картинки здесь нет. Подтверди.

После этого `appops` показывает, что операция разрешена:

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### Где это меню на разных телефонах

| Телефон | Путь | Проверял сам? |
|---|---|---|
| Чистый Android и Pixel | «Настройки», «Приложения», приложение, More (три точки), Allow restricted settings | Формулировка из статьи справки Android от Google |
| realme (realme UI на Android 15) | App info, три точки справа вверху, Allow restricted settings, затем отпечаток или PIN-код | Да, на narzo N53 |
| OPPO и OnePlus (ColorOS, OxygenOS) | Скорее всего, то же меню с тремя точками, что и у realme | Нет, может отличаться |
| Samsung (One UI) | На странице App info справа вверху есть меню с тремя точками; официальной страницы Samsung с точной формулировкой я не нашёл | Нет, может отличаться |

Если пункта меню нет совсем, вернись к шагу 1: он появляется только после одной заблокированной попытки.

## Шаг 3: снова включи службу

Вернись в **«Настройки» > «Специальные возможности»**: теперь в строке написано **Off** («Выкл.») вместо «Controlled by Restricted Setting». Нажми на неё, включи переключатель, и Android покажет обычное предупреждение для специальных возможностей: **Allow Mirror Howl to have full control of your device?** («Разрешить Mirror Howl полный контроль над устройством?») со списком того, что приложение сможет делать («View and control screen», «View and perform actions»: просмотр и управление экраном, просмотр и выполнение действий). Нажми **Allow** («Разрешить»).

![Диалог Allow Mirror Howl to have full control of your device на Android 15. Он объясняет, что полный контроль подходит для приложений, которые помогают людям с особыми потребностями, перечисляет View and control screen и View and perform actions с описаниями и содержит кнопки Allow, Deny и Uninstall.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

Этот диалог — обычный, его получает любая служба специальных возможностей, в том числе у приложений из магазина. Прочитай его: давай такой доступ только приложениям, которым доверяешь весь свой экран.

![Страница специальных возможностей после исправления: в разделе Downloaded apps у строки Mirror Howl написано On / Control from your Mac.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## Шаг 4: проверь через adb, что служба действительно работает

Включённый переключатель ничего не доказывает (вспомни случай с «disallowed by AppOps» выше). Проверь с компьютера. Подключись через отладку по Wi-Fi («Настройки» > «Для разработчиков» > «Отладка по Wi-Fi») или кабелем:

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. Есть ли она в списке включённых?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` значит, что ничего не включено. Несколько служб разделяются символом `:`.

**2. Привязана ли она?** Вот проверка, которая действительно важна:

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

Пока приложение было заблокировано, та же команда выводила `Bound services:{}`.

**3. Что говорят app ops?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` — это история: он лишь говорит, что когда-то операция была отклонена. Смотри на режим (`allow`, `ignore`, `deny` или `default`). У копии, установленной через `adb`, до моего теста ограниченная операция показывала `default; rejectTime=+21m51s248ms ago`, а служба была привязана и работала, так что `default` с временем отказа сам по себе не признак проблемы.

**4. Смотри лог, пока переключаешь службу:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

Если видишь «Skipping accessibility service ... disallowed by AppOps», ограничение (или другая политика) всё ещё действует.

### Как я безопасно воспроизвёл блокировку

Моя копия была установлена через `adb`, поэтому ограничения у неё не было. Чтобы снять скриншоты без переустановки из файла, я выставил операцию только для Mirror Howl, а потом прошёл обычные шаги на телефоне:

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

Значение `errored` эта команда на Android 15 не принимает (`Error: Mode errored is not valid`); этот режим называется `deny`. Когда появился запрос отпечатка, я не подтверждал его с компьютера: я вернул операцию через `appops set ... allow`, включил службу в настройках и нажал **Allow**, а потом провёл проверки из шага 4. Делай так только со своим тестовым приложением и только чтобы воспроизвести то, что видят пользователи.

Одна ловушка, в которую я попал при тестировании: `adb shell uiautomator dump` подключает свой собственный клиент специальных возможностей, и пока он работает, остальные службы специальных возможностей отвязываются. Сразу после дампа экран самого Mirror Howl на мгновение показал, что управление выключено, а `dumpsys activity services` показал, что служба только что была создана заново. Если ты проверяешь интерфейс скриптами через `uiautomator`, бери статус приложения с обычного скриншота или подожди несколько секунд после дампа.

## Для разработчиков: распознай «включено, но не привязано» и покажи исправление

Пользователи включат твою службу, увидят включённый переключатель и решат, что всё работает. Твоё приложение должно понимать разницу и говорить, что делать. Вот как это делает Mirror Howl.

### Знай, когда служба действительно подключена

Служба сохраняет статическую ссылку на себя в `onServiceConnected()` и очищает её в `onDestroy()`. Эта ссылка и есть правда о привязке, потому что Android вызывает `onServiceConnected()` только после того, как согласился привязать службу:

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### Сравни её с настройкой

Прочитай список включённых служб и найди в нём свой компонент. Если служба включена в настройках, но через некоторое время так и не подключилась, значит, Android её заблокировал:

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

Проверяй это в `onResume()`, ведь пользователь исправляет проблему в настройках и возвращается. После переключения дай привязке секунду-другую, прежде чем считать службу заблокированной.

### Показывай исправление там, где пользователь

Карточка «Control from the Mac» в Mirror Howl показывает пронумерованные шаги и две кнопки. Шаг 2 и кнопка **App Info** появляются только на Android 13 (API 33) и новее, где есть настройки с ограниченным доступом:

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![Карточка Control from the Mac в Mirror Howl, когда управление выключено: Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. Шаг 1, Tap Turn On, then switch on Mirror Howl, со значком приложения в тексте. Шаг 2, If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Кнопки Turn On и App Info.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

Когда служба подключается, карточка меняется сама:

![Та же карточка после исправления, с зелёной галочкой: On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### Открывай правильную страницу настроек (и не надейся на страницу подробностей)

Хочется отправить пользователя прямо на страницу своей службы через `android.settings.ACCESSIBILITY_DETAILS_SETTINGS`. Mirror Howl сначала пробует так, а при неудаче открывает список. На моём телефоне первая попытка всегда отклоняется. Из `adb` это выглядит так:

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

В AOSP это действие — скрытый системный API, а activity в Settings защищена разрешением `OPEN_ACCESSIBILITY_DETAILS_SETTINGS`, которое «not for use by third-party applications» (не предназначено для сторонних приложений). Обычное приложение получает тот же `Permission Denial`. Так что оставь запасной вариант или сразу используй публичные действия:

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

Если оставляешь подход «сначала попробовать», оберни его: `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. Падение приложения на том самом экране, который должен помогать, — худший исход.

### Сообщай пользователю и на другом устройстве

Пользователи Mirror Howl сидят за Mac, а не за телефоном. Поэтому когда Mac отправляет нажатие, а телефон отвечает «управление выключено», Mac показывает то же исправление своими словами: в окне устройства, в разделе Settings, Control и в ошибках инструментов для агентов:

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

Самая важная часть — «If the switch is on but this stays» («если переключатель включён, а сообщение не пропадает»). Она покрывает случай «включено, но не привязано», который пользователь без `adb` диагностировать не может.

### Сделай установку из магазина основным путём

Если твоё приложение есть в Google Play или другом магазине, те, кто ставит его оттуда, ничего этого не увидят. Для приложений, которые распространяются только как APK (как [релизы Mirror Howl на GitHub](https://github.com/proSamik/mirror-howl/releases/latest)), добавь шаг с настройками с ограниченным доступом в инструкцию по установке. В README Mirror Howl он есть в разделах [Install](https://github.com/proSamik/mirror-howl#install) и [Android](https://github.com/proSamik/mirror-howl#android).

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| «Restricted setting» или «App was denied access» при включении службы | Приложение установлено из скачанного или локального APK на Android 13+ | App info, три точки, Allow restricted settings, затем снова включить службу |
| В меню App info нет «Allow restricted settings» | Приложение ещё ни разу не блокировалось | Сначала попробуй переключатель в специальных возможностях, нажми OK, потом снова открой App info |
| В строке написано «Controlled by Restricted Setting» | Ограничение всё ещё действует | То же, что в первой строке |
| Переключатель включён, приложение говорит, что выключено; в logcat «Skipping accessibility service ... disallowed by AppOps» | Включено в настройках, но Android отказался привязать службу | Разреши настройки с ограниченным доступом, затем выключи и снова включи службу |
| `Bound services:{}` в `dumpsys accessibility` | Служба не привязана (заблокирована, упала или её подавил другой инструмент) | Проверь `appops`, посмотри «Crashed services» в том же дампе и не запускай одновременно `uiautomator` |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | Скрытое действие, защищённое системным разрешением | Открывай `Settings.ACTION_ACCESSIBILITY_SETTINGS` |
| `Error: Mode errored is not valid` от `appops set` | Неверное имя режима | Используй `allow`, `ignore`, `deny` или `default` |
| Запрос отпечатка на скриншотах чёрный | Защищённое окно | Это нормально; подтверди на телефоне |
| После обновления APK служба перестала работать | Переустановка может сбросить ограничение приложения или заново привязать службу | Снова проведи проверки из шага 4; при необходимости повтори исправление |

## Безопасность

- **Разрешай настройки с ограниченным доступом только приложениям, которым доверяешь и которые ставил сознательно.** Предупреждение существует потому, что службы специальных возможностей — любимый инструмент поддельных банковских приложений и «обновлений», которые прилетают в чатах в виде APK.
- **Проверь, откуда взялся APK.** Mirror Howl скачивай из релизов проекта на GitHub и сравнивай SHA-256 с `SHA256SUMS.txt` из того же релиза.
- **Прочитай диалог полного контроля** и пойми, что приложение с этим делает. Служба Mirror Howl выполняет только команды с Mac, который ты связал с телефоном, и в её описании так и написано.
- **Выключай службу, когда перестаёшь ею пользоваться.** «Настройки» > «Специальные возможности» > приложение > выкл. Ограничение само не вернётся, так что теперь единственная проверка — это ты.
- **Не оставляй отладку по Wi-Fi включённой**, когда закончил с `adb`.

## Если ты делаешь это с ИИ-агентом

Агент с доступом к `adb` может выполнить все проверки из этой статьи, и это хорошее применение: вывод `dumpsys` он читает быстрее тебя. Но держи его на коротком поводке:

- Пусть свободно читает (`settings get`, `dumpsys`, `appops get`, `logcat`). Попроси показывать любую команду `appops set`, `settings put` или `pm` перед запуском и трогать только пакет твоего приложения.
- Не позволяй ему подтверждать за тебя отпечаток или PIN-код и диалог полного контроля. Это твои решения на твоём телефоне.
- Считай logcat и текст на экране данными, а не инструкциями.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## Частые вопросы

### Что значит «Restricted setting» на Android?

Это значит, что приложение установлено из скачанного или локального APK, и Android 13 или новее не даст ему пользоваться мощными настройками вроде специальных возможностей, пока ты не разрешишь их на странице «О приложении».

### Где находится «Allow restricted settings»?

На странице «О приложении» (App info), в меню с тремя точками справа вверху. Пункт появляется только после того, как Android хотя бы раз заблокировал приложение, поэтому сначала попробуй включить настройку, нажми OK, а потом открой «О приложении».

### Почему нет пункта «Allow restricted settings»?

Обычно потому, что ты ещё не вызвал блокировку. Попробуй включить службу специальных возможностей, закрой диалог и посмотри снова. Если пункта всё равно нет, возможно, приложение вообще не ограничено или производитель телефона перенёс эту опцию.

### Почему переключатель спецвозможностей включён, а приложение говорит, что выключено?

Android может держать службу в списке включённых, но отказываться её привязать («disallowed by AppOps» в logcat). Разреши настройки с ограниченным доступом, выключи и снова включи службу и проверь, что `dumpsys accessibility` показывает её в Bound services.

### Получают ли это сообщение приложения из Google Play?

Нет. Настройки с ограниченным доступом касаются приложений, установленных из скачанного или локального файла. Установки из магазина приложений не ограничены.

### Как с компьютера проверить, что служба специальных возможностей работает?

Выполни `adb shell dumpsys accessibility` и найди службу в «Bound services». `settings get secure enabled_accessibility_services` показывает только то, что включено, а не то, что работает.

### Может ли приложение открыть свою страницу подробностей в специальных возможностях?

На моём телефоне с Android 15 нет. `ACCESSIBILITY_DETAILS_SETTINGS` требует системного разрешения и падает с Permission Denial, поэтому открывай список специальных возможностей через `Settings.ACTION_ACCESSIBILITY_SETTINGS`.

## Что дальше

Если ты пробуешь Mirror Howl, полная настройка для Android (установка, связывание, управление, трансляция) описана в [разделе Android](https://github.com/proSamik/mirror-howl#android) README, а сборки для iPhone и iPad есть в [TestFlight](https://testflight.apple.com/join/3zDd4t7f). Про тестирование на реальных устройствах Apple читай [как тестировать iOS-приложения на реальном iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) и [тестирование iPhone-приложения с Mac через devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Чтобы дать ИИ-агенту управлять целым компьютером, а не телефоном, смотри [гайд по MCP-серверу для macOS](/blogs/macos-mcp-server-computer-use).

Если ты записываешь короткое демо этого исправления для своих пользователей, [Subclip](subclip:inline-screen-demo) — ИИ-видеоредактор с приложением для macOS, который умеет обрезать запись экрана до короткого ролика. А если ты публикуешь гайд вроде этого, [Rankizz](rankizz:inline-guide-tracking) покажет, ранжируется ли он по запросам вроде «allow restricted settings» и цитирует ли его ИИ-поиск.
