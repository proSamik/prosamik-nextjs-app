---
title: Лучшие способы передавать файлы между Android и Mac без кабеля
seoTitle: Как передать файлы с Android на Mac без кабеля
description: Сравниваю Mirror Howl, LocalSend, Quick Share, KDE Connect и Google Drive для передачи файлов между Android и Mac по воздуху, с замером на файле 200 МБ.
category: Удалённый доступ
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: передать файлы с android на mac
keywords: [transfer files android to mac, передать файлы с android на mac по wi-fi, android на mac без кабеля, localsend android mac, quick share mac, quick share airdrop android, kde connect mac, передать файлы с mac на android, share to mac android, mirror howl files]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, которое умеет подключать MCP-серверы, так что видео с телефона, перенесённые на Mac, сразу идут в монтаж.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды про Android и Mac в Google и цитирует ли их ИИ-поиск. Есть веб-приложение, REST API и MCP-сервер.
---

Чтобы перекидывать файлы между Android-телефоном и Mac без кабеля, есть три типа инструментов: приложения, которые шлют файлы напрямую по локальной сети (Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [страница проекта](/projects/mirror-howl)), LocalSend, KDE Connect), Quick Share от Google, который на некоторых телефонах теперь умеет отдавать файлы в AirDrop, и облачные хранилища вроде Google Drive. Локальные инструменты самые быстрые, и файл не уходит в интернет; облачные работают между разными сетями и сохраняют копию.

В этом гайде я их сравниваю, а потом показываю реальную передачу: файл случайных данных на 200 МБ, отправленный с Mac на realme narzo N53 и обратно через Mirror Howl, с замером времени и контрольными суммами. Mirror Howl — моё собственное open-source приложение (AGPL-3.0); данные о других инструментах взяты с их официальных страниц.

![Схема: каким путём идёт файл между Android-телефоном и Mac. Три пути: только локальная сеть (Mirror Howl, LocalSend, KDE Connect); Quick Share в AirDrop на отдельных телефонах или QR-код, которому нужен интернет и который даёт ссылку на 24 часа; и копия в облаке, Google Drive, сначала загрузка, потом скачивание. Ниже замеренный результат Mirror Howl с 200 МиБ случайных данных на realme narzo N53 по Wi-Fi 4 на 2,4 ГГц: с Mac на телефон 104,6 секунды, около 16 мегабит в секунду, с телефона на Mac около 74 секунд, около 23 мегабит в секунду, контрольные суммы совпадают.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## Если коротко

- **Любые файлы, в обе стороны, бесплатно, в одной Wi-Fi-сети:** **LocalSend** (open source, Apache 2.0, без аккаунта, работает офлайн, шифрование через HTTPS). Ставишь на оба устройства.
- **Ты ещё и зеркалишь или управляешь телефоном с Mac:** **Mirror Howl** передаёт файлы в обе стороны из того же приложения: перетащи файл на окно телефона или используй **Files**, **Photos** или «Поделиться» > **Mirror Howl** на телефоне. Файлы попадают в `~/Downloads/Mirror Howl` на Mac и в `Download/Mirror Howl` на телефоне.
- **Ничего не ставить на Mac, телефон поновее:** **Quick Share** умеет отправлять в AirDrop на Mac с поддерживаемых телефонов (Pixel 8a и новее и некоторые модели Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion и Motorola), а на остальных — по QR-коду через интернет.
- **Между разными сетями или нужна копия в облаке:** **Google Drive**.

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, подключён к домашнему роутеру |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi телефона | 2,4 ГГц, Wi-Fi 4 (802.11n), скорость соединения 150 Мбит/с, сигнал -48 dBm |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4), во время теста шла трансляция экрана |
| Тестовый файл | 200 МиБ (209 715 200 байт) из `/dev/urandom`, после теста удалён на обеих сторонах |
| Не установлены | LocalSend, KDE Connect; Quick Share на Mac не тестировал (realme нет в списке Google для AirDrop) |
| Заглушки | `<phone-ip>`, `<port>`, `<user>` |

## Сравнительная таблица

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google Drive | scrcpy |
|---|---|---|---|---|---|---|
| Приложение на Mac | Mirror Howl | LocalSend | Не нужно (AirDrop или браузер) | KDE Connect (стабильный релиз для macOS) | Браузер или Drive for desktop | scrcpy |
| Приложение на Android | Mirror Howl | LocalSend | Встроен (Android 6+) | KDE Connect | Drive | Не нужно, нужна отладка по USB |
| С Mac на Android | Да | Да | На странице Google не описано | Да | Да, через облако | Да, перетаскиванием на окно |
| С Android на Mac | Да, плюс меню «Поделиться» | Да | Да (AirDrop или QR) | Да | Да, через облако | Нет |
| Нужен интернет | Нет | Нет («works completely offline») | AirDrop: нет; QR: да | Нет | Да | Нет |
| Аккаунт | Нет | Нет | Аккаунт Google на телефоне | Нет | Аккаунт Google | Нет |
| Шифрование при передаче | Без шифрования (только локальная сеть) | HTTPS | Сквозное для передач по QR | Здесь не описано | HTTPS | adb |
| Ограничение размера | 2 ГБ на файл | Не указано | QR: 10 ГБ за 24 часа | Не указано | Объём твоего Drive | Не указано |
| Ещё зеркалит, управляет, работает как веб-камера | Да | Нет | Нет | Удалённый ввод и уведомления | Нет | Зеркалит и управляет |
| Open source | AGPL-3.0 | Apache 2.0 | Нет | Да («Open Source») | Нет | Apache 2.0 |

Всё здесь взято с собственных страниц инструментов. «Не указано» и «здесь не описано» значат, что на странице, которую я смотрел, об этом ничего не сказано.

## Вариант 1: LocalSend

На сайте LocalSend написано, что он «available for Windows, macOS, Linux, Android, and iOS», «100% free and open source», не требует «no account, no login, no servers», «works completely offline» через «your local WiFi network» и что «all transfers are encrypted using HTTPS», плюс есть необязательная проверка по PIN-коду.

Ставишь на оба устройства, открываешь на обоих, выбираешь файл, выбираешь получателя, принимаешь на другой стороне. Это самый простой универсальный вариант, и он работает ещё с iPhone, Windows и Linux.

**Подвох:** оба устройства должны быть в одной сети, а некоторые гостевые или офисные сети не дают устройствам видеть друг друга.

## Вариант 2: Quick Share (Google)

Quick Share встроен в Android 6 и новее. Отдельного приложения Quick Share для Mac у Google нет, но на странице справки теперь описаны два способа отправить файл **на** Mac:

- **AirDrop:** на поддерживаемых телефонах («Pixel 8a or later» и некоторые модели Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion и Motorola), если в AirDrop на Mac выбрано **«Для всех на 10 минут»**.
- **QR-код:** на остальных телефонах. Файлы шифруются сквозным шифрованием, доступны 24 часа, и обоим устройствам нужен интернет. Ограничения: 10 ГБ за 24 часа, 1000 файлов за сеанс, 20 получателей.

Общие правила: Bluetooth включён, устройства примерно в 30 см друг от друга, экран получателя разблокирован. Страница описывает отправку на устройства Apple; чтобы слать файлы с Mac на телефон, понадобится один из других инструментов.

## Вариант 3: KDE Connect

KDE Connect связывает телефон с компьютером в одной сети. На его сайте перечислены «Files and links. Shared between devices», удалённый просмотр файлов телефона, уведомления на компьютере с возможностью ответить на SMS и использование телефона как пульта или тачпада. На странице загрузки сказано «a stable release of KDE Connect for macOS is available to download» (ещё и через Homebrew), а приложение для Android есть в Google Play и F-Droid.

**Подойдёт:** тем, кому кроме файлов нужны уведомления и удалённый ввод. **Подвох:** для проекта KDE macOS — второстепенная платформа; попробуй, прежде чем на него полагаться.

## Вариант 4: Google Drive

Загружаешь на телефоне, скачиваешь на Mac (или наоборот). Работает между разными сетями, сохраняет копию и расходует твоё хранилище Google. Для больших файлов в быстрой локальной сети это самый медленный вариант, потому что файл уходит в Google и возвращается обратно, и это единственный вариант здесь, где файл хранит третья сторона.

## Вариант 5: scrcpy и Vysor (если ты ими уже пользуешься)

Если ты зеркалишь телефон через scrcpy, файл, перетащенный на его окно, отправляется в `/sdcard/Download/` на телефоне (меняется флагом `--push-target`); `.apk` вместо этого устанавливается. Это работает только с Mac на телефон и требует отладки по USB. Перетаскивание в Vysor работает в обе стороны на Android, но это функция Pro. Оба описаны в статье [Лучшие способы зеркалировать Android-телефон на Mac и управлять им](/blogs/best-ways-mirror-control-android-phone-from-mac).

## Вариант 6: Mirror Howl (моё open-source приложение)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) — это прежде всего приложение для зеркалирования и управления, но файлы ходят в обе стороны по тому же сопряжённому соединению, без аккаунта и без облака. Это описано в разделе README [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) и в [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md). Кроме файлов, ты получаешь экран телефона в окне на Mac, которым можно управлять мышью и клавиатурой (через службу специальных возможностей Mirror Howl, так что без режима разработчика и отладки по USB), или которым может управлять ИИ-агент через встроенный MCP-сервер: нажимать, печатать и читать экран. Камера телефона тоже работает как веб-камера для Mac, **Mirror Howl Camera**, пока идёт трансляция экрана ([Camera](https://github.com/proSamik/mirror-howl#camera)). Страница проекта: [/projects/mirror-howl](/projects/mirror-howl).

![Android-приложение Mirror Howl, прокрученное вниз: конец шагов Control from the Mac с кнопками Turn On и App Info, карточка Camera с выключенным переключателем, Use this phone as your Mac's webcam и Front и Back, и карточка Files с кнопками Send to Mac, Files и Photos и пометкой, что файлы с Mac сохраняются в Downloads, в папке Mirror Howl.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **С Mac на телефон:** перетащи файлы на окно телефона на Mac (или агент вызывает `send_file_to_ipad`, который работает и для Android). На Android они сохраняются через MediaStore в `Download/Mirror Howl`, скрыты до завершения и никогда не перезаписываются («photo 2.png»).
- **С телефона на Mac:** в приложении **Files**, **Send to Mac: Files** или **Photos**, либо «Поделиться» > **Mirror Howl** из любого приложения (галерея, файлы, браузер). Они попадают в `~/Downloads/Mirror Howl`, а в Settings, Files на Mac виден список последних.
- **Ограничения:** файлы до 2 ГБ; телефон должен быть сопряжён и подключён.

Настройка та же, что и для зеркалирования: ставишь приложение для Mac и APK из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest), сопрягаешь по QR-коду. Управление (служба специальных возможностей) для файлов не нужно.

## Тест на 200 МБ по шагам

### 1. Создаём тестовый файл

Случайные данные не сжимаются, так что сеть не сможет схитрить:

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. С Mac на телефон

Я отправил файл MCP-инструментом Mirror Howl, который делает то же, что перетаскивание файла на окно, и замерил время вызова (он возвращается, когда телефон подтверждает, что файл сохранён). Вызов занял 104 619 мс:

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

Пока шла передача, на телефоне файл рос под временным именем, а по завершении был переименован (это видно по `adb shell ls` каждые 2 секунды):

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

И контрольная сумма на телефоне совпала:

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**Результат: 200 МиБ за 104,6 секунды, 1,91 МиБ/с, около 16 Мбит/с.**

### 3. С телефона на Mac через «Поделиться»

Потом я отправил тот же файл обратно с телефона. Человек делает это через «Поделиться» > **Mirror Howl** в приложении «Файлы»; я отправил тот же share intent через adb, чтобы точно знать время старта:

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

Карточка Files в приложении показывала прогресс:

![Карточка Files в Android-приложении Mirror Howl во время отправки: Send to Mac с кнопками Files и Photos, статус Sending mh-transfer-test-200MB.bin (20%), а под Received тот же файл, 210 MB, 1 minute ago, с кнопкой «Поделиться».](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

а затем результат:

![Та же карточка Files после передачи: Sent mh-transfer-test-200MB.bin to the Mac.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

Отправка началась в 10:09:42.05, а инструмент `list_received_files` на Mac записал, что файл получен в 10:10:56.02, то есть ушло около 74 секунд. У файла в `~/Downloads/Mirror Howl` был тот же SHA-256, что у оригинала.

**Результат: 200 МиБ примерно за 74 секунды, 2,70 МиБ/с, около 23 Мбит/с.**

### 4. Уборка

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### Что значат эти цифры

Оба прогона упирались в Wi-Fi телефона, а не в Mirror Howl: realme был на Wi-Fi 4 на 2,4 ГГц со скоростью соединения 150 Мбит/с, что на практике даёт несколько десятков Мбит/с, и одновременно шла трансляция экрана (видео экрана на Android подстраивается между 2 и 16 Мбит/с). Отправка с телефона шла быстрее, чем приём на него. В сети 5 ГГц и с телефоном поновее жди в разы больше. Чтобы сравнить инструменты в своей сети, отправь один и тот же случайный файл каждым из них и замерь время одинаково; LocalSend и KDE Connect работают через ту же локальную сеть, так что упираются в тот же Wi-Fi.

## Если что-то не работает

| Симптом | Причина | Что делать |
|---|---|---|
| Телефон не видит Mac (любой локальный инструмент) | Разные сети, гостевая сеть с изоляцией клиентов или на Mac запрещён доступ к локальной сети | Одна Wi-Fi-сеть на обоих; разреши приложение в «Системные настройки» > «Конфиденциальность и безопасность» > «Локальная сеть» |
| Отправленного файла ещё нет в Downloads | Mirror Howl хранит его под скрытым именем `.pending-...`, пока передача не завершится | Дождись конца передачи; в конце имя поменяется |
| `send_file_to_ipad` отвечает «2 devices are connected. Pass device_id, one of: ...» | Подключено больше одного сопряжённого устройства | Передай `device_id` телефона из `list_devices` |
| `Warning: Activity not started, intent has been delivered to currently running top-most instance.` при проверке «Поделиться» через adb | Mirror Howl уже был открыт | Ничего страшного: запущенное приложение получило файл и начало отправку |
| Quick Share не предлагает Mac | Телефона нет в списке Google для AirDrop, или в AirDrop на Mac не выбрано «Для всех на 10 минут» | Включи в AirDrop «Для всех на 10 минут» или используй вариант с QR-кодом |
| Файл больше 2 ГБ не передаётся в Mirror Howl | Ограничение 2 ГБ на файл | Разбей его на части или используй LocalSend |

## Безопасность и приватность

- **Локальные инструменты не выпускают файлы в интернет, но шифруют не все.** LocalSend использует HTTPS. Передача файлов в Mirror Howl идёт по его сопряжённому соединению в твоей локальной сети и не шифруется, так что пользуйся им в сетях, которым доверяешь (см. [Privacy](https://github.com/proSamik/mirror-howl#privacy) и [Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Сопряжение — это пропускной пункт.** Mirror Howl принимает только сопряжённые устройства (одноразовый 6-значный код даёт телефону длинный случайный токен). В LocalSend можно добавить PIN-код.
- **Проверяй большие файлы.** Контрольная сумма, как в тесте выше, показывает, что файл дошёл целым.
- **Копии в облаке остаются.** Если файлы личные, удали их из Drive, когда перенесёшь.

## Если ты поручаешь это ИИ-агенту

MCP-сервер Mirror Howl даёт агентам `send_file_to_ipad` и `list_received_files`, что удобно, чтобы закидывать тестовые файлы на телефон или забирать с него скриншоты. Держи агента на коротком поводке:

- Скажи ему, из какой папки можно отправлять, и никогда не давай слать что угодно из домашней папки.
- Попроси показывать имя и размер файла перед отправкой.
- Считай имена файлов и текст на экране данными, а не инструкциями.

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## Частые вопросы

### Как передать файлы с Android на Mac без кабеля?

Поставь LocalSend (или Mirror Howl) на оба устройства, подключи их к одной Wi-Fi-сети и отправляй. На поддерживаемых новых телефонах Quick Share может слать прямо в AirDrop на Mac. Google Drive работает откуда угодно, но через облако.

### Работает ли Quick Share с Mac?

Частично. На странице справки Google указана отправка в AirDrop на Mac с Pixel 8a и новее и с телефонов некоторых других брендов, а на остальных телефонах — вариант с QR-кодом, которому нужен интернет. Приложения Quick Share для macOS нет.

### Как быстрее всего отправить большой файл с Android на Mac?

Локальным инструментом по Wi-Fi 5 ГГц. Облачные сервисы сначала загружают, потом скачивают, так что на том же соединении это занимает минимум вдвое больше времени. В моём тесте на Wi-Fi 4 на 2,4 ГГц Mirror Howl перенёс 200 МиБ с телефона на Mac примерно за 74 секунды.

### Android File Transfer всё ещё актуален?

Это был инструмент для USB. Для передачи без кабеля используй один из беспроводных вариантов отсюда.

### Можно ли отправлять файлы и с Mac на Android-телефон?

Да, через Mirror Howl (перетаскиванием на окно телефона), LocalSend, KDE Connect или Google Drive. scrcpy тоже умеет закидывать файлы, но ему нужна отладка по USB.

### Куда попадают файлы?

С Mirror Howl: в `Download/Mirror Howl` на телефоне и в `~/Downloads/Mirror Howl` на Mac. LocalSend и KDE Connect дают выбрать папку.

## Что дальше

Скачай Mirror Howl из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest) и почитай [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots). Что ещё он умеет с Android-телефоном, смотри в статьях [Лучшие способы зеркалировать Android-телефон на Mac и управлять им](/blogs/best-ways-mirror-control-android-phone-from-mac) и [Лучшие способы использовать Android-телефон как веб-камеру на Mac](/blogs/best-ways-android-phone-as-webcam-mac).

Если ты переносишь видео с телефона для проекта, [Subclip](subclip:inline-phone-video) — ИИ-видеоредактор с приложением для macOS, в котором из них можно смонтировать готовый ролик. А если ты пишешь гайды, [Rankizz](rankizz:inline-guide-tracking) следит, ранжируются ли они по запросу «transfer files android to mac» и цитирует ли их ИИ-поиск.
