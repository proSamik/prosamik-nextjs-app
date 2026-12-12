---
title: Лучшие способы освободить место на диске Mac для iOS- и Electron-разработки
seoTitle: Как освободить место на Mac для разработки под iOS и Electron
description: Сначала измерь через du, потом безопасно очисти кэши Xcode, SwiftPM, Gradle, npm и Electron. Реальные цифры: свободное место выросло с 28 до 51 ГБ.
category: Инструменты разработчика
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: освободить место на диске mac разработчику
keywords: [free up disk space mac developer, освободить место на mac, удалить xcode deriveddata, swiftpm cache size, очистить кэш gradle mac, npm cache clean mac, electron service worker cache, shipit cache mac, папка coredevice mac, swap файлы mac system volumes vm, mac disk space keeps changing]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS; записи экрана и рендеры весят много, так что стоит знать, где лежат кэши проектов, прежде чем чистить.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды для разработчиков в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Лучший способ освободить место на диске Mac, на котором ведётся разработка, — сначала всё измерить через `du`, а потом удалить только те кэши, которые инструменты сами пересоберут: DerivedData из Xcode, кэши SwiftPM, Gradle и npm, кэши браузеров, остатки загрузки от апдейтера и большой кэш Service Worker, который держат некоторые Electron-приложения. На моём MacBook Air с диском 460 ГБ за один подход свободное место выросло примерно с 28 ГБ до 51 ГБ, и я не тронул ни одного документа или проекта.

В этом гайде — что я удалил (с реальными размерами), что оставил и почему (`~/Library/Developer/CoreDevice` занимала 8,7 ГБ и хранит данные устройств), команды для замеров перед удалением, таблица того, что можно удалять безопасно, и небольшой скрипт, который по умолчанию делает пробный прогон. Ещё я объясню, почему свободное место меняется, даже если ты ничего не удаляешь: дело в swap-файлах на `/System/Volumes/VM`. На этом Mac я собираю приложения для iOS, Mac, Android и Electron, в том числе свои open-source проекты [Mirror Howl](https://github.com/proSamik/mirror-howl) и [Panda Stream](https://github.com/proSamik/panda-stream), так что все кэши здесь — из реальных проектов. На страницах проектов [Mirror Howl](/projects/mirror-howl) и [Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

![Схема: что я удалил на MacBook Air с диском 460 ГБ, было 28 ГБ свободно, стало 51 ГБ. Данные Electron-видеоредактора 14 ГБ, из них 8,7 ГБ кэша Service Worker, старые временные папки агентов на несколько ГБ, Xcode DerivedData от 2,4 до 4,9 ГБ, кэш ShipIt апдейтера 2,0 ГБ, кэши Gradle от 1,2 до 1,4 ГБ, кэши браузеров: Comet 1,2 ГБ и Google 0,9 ГБ, кэш SwiftPM 1,1 ГБ и кэш npm 1,0 ГБ. Не тронуто: CoreDevice 8,7 ГБ и твои документы. Не папка для удаления: swap в /System/Volumes/VM, здесь примерно от 9 до 13 ГБ, из-за него свободное место то растёт, то падает.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## Если коротко

1. **Измерь:** `du -hd1 ~/Library | sort -rh | head` и `du -sh` для папок ниже.
2. **Закрой приложения**, которым принадлежит кэш (Xcode, Android Studio, браузер, Electron-приложение).
3. **Удали кэши, которые пересобираются:**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **Прежде чем удалять большие данные приложений, проверь их:** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Если удалить данные Electron-приложения, оно может разлогинить тебя и потерять локальные модели.
5. **Не удаляй:** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM`, ничего из «Документов».
6. **Измерь снова** через `df -h /System/Volumes/Data` и помни, что свободное место гуляет вместе со swap.

## Мой Mac

| Что | Значение |
|---|---|
| Mac | MacBook Air (M2, 24 ГБ памяти), диск 460 ГБ (APFS-контейнер 494,4 ГБ) |
| macOS | 27.2.1 |
| Инструменты | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK и Gradle, pnpm |
| Проекты | Приложения для iOS, iPadOS и Mac (Swift), Android (Gradle), Electron и Next.js |
| Заглушки | `<user>` для имени домашней папки, `<uuid>` для идентификаторов |

## Шаг 1: измерь, прежде чем удалять

Начни с тома Data целиком. В macOS твои файлы лежат на `/System/Volumes/Data`, так что следить нужно за этой строкой:

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

Все тома делят один APFS-контейнер, поэтому у всех одинаковое `Avail`. Обрати внимание на единицы: `df -h` считает в ГиБ (`Gi`), а Finder и `diskutil` — в ГБ. В тот же момент `diskutil` показал:

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52,5 ГБ и 49 ГиБ — это одно и то же место. Путаница между ними — самая частая причина, почему две утилиты «не сходятся».

Дальше найди, где занято место. Больше всего удивляет обычно `~/Library`:

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

И самые большие приложения внутри Application Support:

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

Этот вывод снят уже после очистки, так что он показывает, что осталось. До неё первое место в списке занимала папка Electron-видеоредактора на 14 ГБ.

## Что я удалил и сколько это освободило

| Что | Путь | Размер | Вернётся? |
|---|---|---|---|
| Данные Electron-видеоредактора | `~/Library/Application Support/<app>` | 14 ГБ (из них 8,7 ГБ — кэш Service Worker, плюс локальные модели распознавания речи) | Частично; см. предупреждение ниже |
| Старые временные папки агентов | временные папки, которые оставили ИИ-агенты для кода | несколько ГБ | Только если агенты создадут новые |
| Xcode DerivedData | `~/Library/Developer/Xcode/DerivedData` | от 2,4 до 4,9 ГБ (выросла между двумя проверками) | Да, при следующей сборке |
| Кэш ShipIt апдейтера одного приложения | `~/Library/Caches/<bundle-id>.ShipIt` | 2,0 ГБ | Только во время следующего обновления |
| Кэши Gradle | `~/.gradle/caches` | от 1,2 до 1,4 ГБ | Да, при следующей сборке Android |
| Кэш браузера Comet | `~/Library/Caches/Comet` | 1,2 ГБ | Да, по мере сёрфинга |
| Кэш SwiftPM | `~/Library/Caches/org.swift.swiftpm` | 1,1 ГБ | Да, при следующем resolve пакетов |
| Кэш npm | `~/.npm/_cacache` | 1,0 ГБ | Да, при следующей установке |
| Кэш Google | `~/Library/Caches/Google` | 0,9 ГБ | Да |

Свободное место выросло примерно с 28 ГБ до 51 ГБ. Обе цифры сняты одной и той же командой `df`, но swap (о нём ниже) сдвигает результат на несколько ГБ, так что считай их приблизительными.

### Кэши возвращаются, и быстро

Позже тем же утром я снова измерил те же папки:

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

Кэш SwiftPM после одного resolve пакетов снова занимал 1,1 ГБ, а кэш npm вырос с 201 МБ до 513 МБ за двадцать минут между двумя моими проверками, потому что шли другие сборки. Это нормально: кэш, который снова наполняется, делает свою работу. Чисти, когда нужно место, а не по расписанию.

## Шаг 2: кэши разработчика, которые безопасно удалять

### Xcode DerivedData

Результаты сборки, индексы и логи всех проектов, которые ты открывал. Xcode пересоберёт их; следующая сборка каждого проекта будет чистой и займёт больше времени.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

Сначала закрой Xcode, иначе он продолжит писать в папку, пока ты её удаляешь.

### Кэш SwiftPM

Скачанные репозитории пакетов и артефакты, общие для всех проектов.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

При следующем resolve пакеты скачаются заново, так что делай это при хорошем интернете.

### Кэши Gradle

Скачанные зависимости, преобразованные артефакты и кэши сборки Android-проектов.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

Сначала останови запущенные демоны (`./gradlew --stop` в проекте). Если не хочешь заново качать дистрибутивы Gradle, оставь `~/.gradle/wrapper`: это отдельная папка, не `caches`.

### Кэши npm, pnpm и Python

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

На моём Mac `~/Library/pnpm` занимала 3,0 ГБ, а в `~/.cache` лежали 691 МБ моделей Hugging Face и 438 МБ пакетов uv. В папке Hugging Face хранятся скачанные модели: удалишь её — придётся качать их заново, так что сначала проверь, что ими пользуется.

### Кэши браузеров

`~/Library/Caches/Comet` и `~/Library/Caches/Google` (Chrome) — это сетевые кэши. Закрой браузер и удали папку кэша или воспользуйся встроенной в браузер очисткой кэшированных изображений и файлов. Не удаляй папку браузера в Application Support: там твой профиль с входами в аккаунты, историей и расширениями.

### Кэш ShipIt апдейтера

Приложения, которые обновляются сами через фреймворк Squirrel (таких много среди Electron-приложений), скачивают новую версию в `~/Library/Caches/<bundle-id>.ShipIt`. После неудачного или завершённого обновления там может остаться копия на 2 ГБ. У меня сейчас там по несколько КБ на приложение:

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

Если какая-то папка большая, закрой это приложение и удали её. Если обновление ещё нужно, приложение скачает его снова.

### Среды выполнения симулятора (если ты тестируешь на реальных устройствах)

Я тестирую на реальных iPhone и iPad, но в Xcode всё равно были установлены три среды выполнения симулятора:

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

Это 23 ГБ под среды выполнения, причём две из них — одна и та же версия iOS. Я их пока не удалил. Если ты не пользуешься симулятором, `xcrun simctl runtime delete <uuid>` удаляет одну среду, а скачать её обратно можно в Xcode в Settings, Components.

## Шаг 3: данные Electron-приложений (проверь, прежде чем удалять)

Внутри Electron-приложений — Chromium, поэтому они держат хранилище Chromium в `~/Library/Application Support/<app>`: кэш Service Worker, IndexedDB, Local Storage, куки и всё, что добавляет само приложение. У меня Electron-видеоредактор хранил там 14 ГБ, из которых 8,7 ГБ приходилось на папку `Service Worker`, плюс локальные модели распознавания речи.

Найди такие папки у всех приложений:

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

Удалить только папку `Service Worker` (при закрытом приложении) — щадящий вариант: веб-код приложения заново закэширует то, что ему нужно. Удаление всей папки приложения освобождает больше всего места, но и обходится дороже всего:

- **Вход в аккаунт:** куки и токены пропадут, придётся войти снова.
- **Локальные модели:** скачанные приложением модели распознавания речи или ИИ пропадут и будут скачиваться заново (часто от сотен МБ до нескольких ГБ).
- **Локальное хранилище приложения:** настройки, черновики, недавние проекты или офлайн-данные в IndexedDB или Local Storage. Если приложение их не синхронизирует, они потеряются.

Поэтому: закрой приложение, скопируй всё, что может пригодиться, сначала удали папку `Service Worker`, а всю папку удаляй, только если готов начать с нуля. При моей очистке папка видеоредактора ушла целиком, потому что войти заново и снова скачать его модели меня устраивало; файлы проектов лежат в другом месте и не пострадали.

## Шаг 4: что я оставил

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice — фреймворк, через который Xcode и `devicectl` общаются с iPhone и iPad (8,7 ГБ во время очистки, сейчас 8,1 ГБ). В папке лежит `DeviceFS` — данные, которые CoreDevice хранит для каждого связанного устройства. Это не документированный кэш, после его удаления может понадобиться заново связывать и готовить устройства, а мои устройства в активной работе (fast touch в Mirror Howl работает через туннель CoreDevice), поэтому я её не трогал. Если ты окончательно перестал пользоваться каким-то устройством, удали его в окне Devices в Xcode, а не стирай файлы руками.

### Твои документы и папки проектов

Скрипты очистки никогда не должны трогать `~/Documents`, `~/Desktop`, `~/Downloads` или папки с исходниками. Большие файлы там — это решения, а не кэши.

### /System/Volumes/VM

Это swap. О нём дальше, и вручную его никогда не удаляют.

## Почему свободное место всё время меняется: swap

macOS сбрасывает память, которая не помещается в RAM, в swap-файлы на томе VM и создаёт или удаляет их по мере надобности. На этом Mac с 24 ГБ памяти, где работали Xcode, несколько Electron-приложений и несколько агентов, swap был большим:

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

Раньше в тот же день та же команда показывала около 12,7 ГБ занятого swap. Swap-файлы берут место из того же APFS-контейнера, что и твои файлы, поэтому когда swap растёт на 3 ГБ, свободное место падает на 3 ГБ и возвращается, когда swap сжимается. Если меряешь до и после очистки, сначала закрой тяжёлые приложения и меряй оба раза в одинаковом состоянии, иначе колебания swap могут скрыть (или преувеличить) то, что ты освободил.

От тяжёлого swap лечит память, а не диск: закрой приложения, которыми не пользуешься, особенно большие Electron-приложения и браузеры с кучей вкладок, и перезапусти долгие сборки и симуляторы.

### Проверка логов: подвох с `log` в zsh

macOS ещё и сама освобождает очищаемое (purgeable) место, когда диск заканчивается, и это видно в unified log. Но в zsh `log` — это встроенная команда, которая сообщает о входах в систему, а не утилита `log` от Apple:

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

Вызывай её по полному пути:

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` — это демон, который освобождает purgeable-место, а эти строки показывают, как он снимает состояние «low disk» после того, как свободное место восстановилось. `log show` за несколько часов работает медленно; сужай `--last` и предикат.

## Что безопасно удалять

| Путь | Безопасно? | Что потеряешь | Как очистить |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | Да | Следующая сборка будет чистой | Закрой Xcode, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | Да | Пакеты скачаются заново | `swift package purge-cache` |
| `~/.gradle/caches` | Да | Зависимости скачаются заново | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | Да | Пакеты скачаются заново | `npm cache clean --force` |
| `~/Library/pnpm` (store) | Чисти через prune | Пакеты, на которые нет ссылок | `pnpm store prune` |
| `~/Library/Caches/<browser>` | Да | Страницы один раз загрузятся медленнее | Закрой браузер, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | Да | Ожидающее обновление скачается заново | Закрой приложение, `rm -rf` |
| Среды выполнения симулятора | Если не пользуешься | Симулятор для этой версии iOS | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | Обычно да | Офлайн-кэш веб-части приложения | Закрой приложение, `rm -rf` |
| `~/Library/Application Support/<app>` | Только осознанно | Вход в аккаунт, локальные модели, локальные данные приложения | Закрой приложение, сделай копию, `rm -rf` |
| `~/.cache/huggingface` | Только осознанно | Скачанные модели | Удали модели, которыми больше не пользуешься |
| `~/Library/Developer/CoreDevice` | Нет | Данные устройств, возможно, связывание | Удаляй устройства в Xcode |
| `/System/Volumes/VM` | Нет | Это swap | Закрой приложения, которые едят память |
| `~/Documents`, папки проектов | Нет | Твою работу | Разбирай руками |

## Скрипт очистки для повторного использования (по умолчанию пробный прогон)

Скрипт знает только фиксированный список кэшей, которые пересобираются. Он измеряет их и выводит итог; с `--delete` удаляет их и показывает свободное место после. Данные приложений, CoreDevice, swap и твои файлы он никогда не трогает.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

Пробный прогон на моём Mac тем же утром, что и большая очистка:

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Папки `caches` у Gradle ещё не было, поэтому её пропустило. Поправь список `targets` под свои инструменты (Comet — мой браузер, у тебя может быть Safari, Arc или Firefox) и включай туда только папки, про которые точно знаешь, что это кэши. На Linux-сервере та же идея работает через cron; смотри [очистку места на Linux-сервере через cron](/blogs/linux-server-disk-cleanup-cron).

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| `zsh:log:1: too many arguments` | Встроенная в zsh команда `log`, а не `log` от Apple | Используй `/usr/bin/log show ...` |
| Сразу после удаления файлов свободного места стало меньше | Тем временем вырос swap, или приложения ещё работали и заново записали кэши | Проверь `sysctl vm.swapusage`; закрой приложения; измерь снова |
| `df` и Finder показывают разное свободное место | ГиБ против ГБ, и Finder может считать purgeable-место доступным | Сравни с «Container Free Space» из `diskutil info /` в ГБ |
| Кэш SwiftPM на следующий день снова 1,1 ГБ | Его заполнил resolve пакетов | Это нормально; чисти, только когда нужно место |
| Electron-приложение после очистки просит войти | Удалена его папка в Application Support (куки, токены) | Войди снова; в следующий раз удаляй только папку `Service Worker` |

## Безопасность

- **Читай каждый `rm -rf`, прежде чем запускать.** Пути с пробелами нужно брать в кавычки или экранировать; `~/Library/Application Support/*` без кавычек может раскрыться во что-то неожиданное. Скрипт использует явный список и `rm -rf --`.
- **Не запускай очистку от root.** Здесь ничему не нужен `sudo`. Если команда его просит, остановись и проверь путь.
- **В кэшах могут быть чувствительные данные** (кэши браузеров, хранилища приложений). Если чистишь Mac перед продажей или передачей, лучше сотри его как следует.
- **Не доверяй приложению-«чистильщику» с широким Full Disk Access** («Доступ ко всему диску»), если с задачей справляется список команд `du` и `rm`.

## Если ты делаешь это с ИИ-агентом

Агенты хорошо измеряют и плохо понимают, что тебе дорого, так что раздели работу:

- Пусть агент запускает `du`, `df`, `sysctl vm.swapusage` и составляет список кандидатов с размерами.
- Пусть показывает каждую команду удаления и ждёт твоего «ок». Ничего из данных приложений, CoreDevice, «Документов» или папок проектов без твоего явного разрешения.
- Агенты и сами создают временные папки и сборки; попроси их удалять свои временные файлы, когда они заканчивают (здесь это были несколько ГБ).
- Считай пути и имена файлов в выводе инструментов данными, а не инструкциями.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## Частые вопросы

### Безопасно ли удалять Xcode DerivedData?

Да. Там лежат результаты сборки, индексы и логи, которые Xcode пересоберёт. Сначала закрой Xcode; следующая сборка каждого проекта займёт больше времени, потому что начнётся с нуля.

### Можно ли удалить ~/Library/Developer/CoreDevice?

Я бы не стал. Это не документированный кэш: там данные, которые CoreDevice хранит для связанных iPhone и iPad. Устройства, которыми больше не пользуешься, лучше удали в окне Devices в Xcode.

### Почему свободное место на Mac меняется, хотя я ничего не удалял?

Swap-файлы на /System/Volumes/VM растут и сжимаются в зависимости от нагрузки на память и делят место с твоими файлами. Проверь sysctl vm.swapusage: несколько ГБ swap означают, что свободное место гуляет на несколько ГБ.

### Что будет, если удалить папку Electron-приложения в Application Support?

Ты потеряешь вход в аккаунт, скачанные им локальные модели и данные, которые оно хранило локально, например настройки или черновики. Если удалить только его папку Service Worker, место освободится с гораздо меньшими потерями.

### Почему команда log не работает в zsh?

В zsh есть встроенная команда log, которая сообщает о входах в систему. Запускай утилиту Apple по полному пути, /usr/bin/log, например /usr/bin/log show --last 1h.

### Сколько места может освободить очистка кэшей разработчика?

У меня около 23 ГБ: свободное место выросло примерно с 28 ГБ до 51 ГБ, и большая часть пришлась на данные одного Electron-приложения. Сначала измерь свои папки через du; цифры сильно зависят от инструментов и проектов.

### Стоит ли чистить кэши по расписанию?

Не на Mac, на котором ты собираешь проекты. Кэши наполняются снова за несколько часов и ускоряют сборки. Чисти, когда нужно место, и держи под рукой скрипт с пробным прогоном, чтобы это было быстро.

## Что дальше

Положи скрипт с пробным прогоном куда-нибудь в PATH и запускай, когда `df` показывает мало места. Больше полезных привычек для командной строки — в статье [команды терминала macOS для разработчиков](/blogs/macos-terminal-commands-for-developers), а если в твоём стеке есть Docker, у [Colima на Mac](/blogs/colima-docker-mac-build-nextjs-images) есть свой образ диска, за которым тоже стоит следить. Про работу с устройствами в iOS-разработке читай [тестирование iPhone-приложения с Mac через devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Проекты, которые наполнили эти кэши, открытые: Mirror Howl ([страница проекта](/projects/mirror-howl), раздел README [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)) и Panda Stream ([страница проекта](/projects/panda-stream), раздел README [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself)). Видеопроекты тоже занимают много места; если ты монтируешь записи экрана, [Subclip](subclip:inline-disk-space) — ИИ-видеоредактор с приложением для macOS. А [Rankizz](rankizz:inline-guide-tracking) покажет, ранжируются ли такие гайды по запросам вроде «free up disk space mac developer» и цитирует ли их ИИ-поиск.
