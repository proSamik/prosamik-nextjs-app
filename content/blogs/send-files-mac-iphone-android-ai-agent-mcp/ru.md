---
title: Как передавать файлы между Mac и iPhone или Android через ИИ-агента (MCP)
seoTitle: Как отправить файл на iPhone или Android через ИИ-агента (MCP)
description: Пусть Claude Code, Codex или Cursor отправляют файлы с Mac на iPhone, iPad или Android и забирают их обратно через MCP-сервер. С замерами времени.
category: MCP-серверы
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp отправить файл на iphone
keywords: [mcp send file to iphone, mcp отправить файл на iphone, ai agent transfer files android, claude code send file to iphone, отправить файл на android через ии-агента, mcp file transfer mac iphone, codex send file to phone, ии-агент получить файл с телефона, send file to ipad from mac terminal, mirror howl mcp files, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS и MCP-инструментами, так что скриншоты и записи, которые агент забрал с телефона, превращаются в короткое демо-видео.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды для разработчиков в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

ИИ-агент вроде Claude Code, Codex или Cursor может отправлять файлы с Mac на iPhone, iPad или Android-телефон и находить файлы, которые эти устройства присылают обратно, если у него есть MCP-сервер с инструментами для файлов. В этом гайде я использую сервер, встроенный в [Mirror Howl](https://github.com/proSamik/mirror-howl) ([страница проекта](/projects/mirror-howl)): два инструмента, `send_file_to_ipad` (с Mac на любое сопряжённое устройство) и `list_received_files` (что устройства прислали на Mac), по локальной сети, без облака и без аккаунта.

Mirror Howl — моё собственное open-source приложение (AGPL-3.0). Я написал его, чтобы показывать и управлять телефонами и планшетами с Mac, а обмен файлами вырос уже из этого. Всё, что ниже, я запускал сегодня на своих устройствах: живой тест в стиле агента через MCP-сервер с настоящими JSON-ответами, временем и контрольными суммами, плюс цифры передачи между устройствами за тот же день.

```app-card
mirror-howl
```

![Приложение Mirror Howl на iPad Pro в альбомной ориентации: вверху сопряжённый Mac, его имя запикселено, с пометками Paired и connected и кнопкой Forget; Screen с кнопкой Stop Sharing; Camera с выключенным переключателем Send camera to the Mac и вариантами Front и Back; и открытый раздел Files, где есть Send to (Mac, запикселен), кнопки Send Files и Photos, переключатель Save received photos and videos to Photos, строка статуса Received mh-agent-test-1MB 2.bin и три файла, которые агент отправил с Mac: mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin и mh-agent-test-1MB.bin.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## Если коротко

- **Установи и выполни сопряжение:** приложение Mirror Howl для Mac и приложение для устройства (TestFlight или IPA для iPhone и iPad, APK для Android) из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest), потом сопряжение по 6-значному коду. Смотри [Install](https://github.com/proSamik/mirror-howl#install).
- **Подключи агента:** в Mirror Howl в Settings, Agent есть кнопка **Connect** для Claude Code, Codex, Claude Desktop, Cursor и VS Code ([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). Сервер работает на `http://127.0.0.1:48300/mcp` с bearer-токеном.
- **С Mac на устройство:** агент вызывает `send_file_to_ipad` с `path` на Mac (до 2 ГБ) или с `name` и `content_base64` для небольших сгенерированных файлов (до 20 МБ). Несмотря на название, он работает и для iPhone, и для Android. Передавай `device_id` из `list_devices`, когда подключено больше одного устройства.
- **С устройства на Mac:** на устройстве **«Поделиться», Mirror Howl** или Files и Photos в самом приложении. Агент вызывает `list_received_files`, чтобы увидеть, что пришло в `~/Downloads/Mirror Howl` и кто это прислал.
- **Куда попадают файлы:** iPhone и iPad: приложение «Файлы», «На iPhone» или «На iPad», Mirror Howl, Received. Android: «Загрузки», Mirror Howl. Mac: `~/Downloads/Mirror Howl`.
- **Замерено сегодня:** 20 МиБ с Mac на iPad за 1,65 с, с Mac на realme за 10,4 с, с realme на Mac примерно за 11,8 с, везде с совпадающими контрольными суммами SHA-256.

![Схема: как ИИ-агент перемещает файлы через MCP-сервер Mirror Howl. ИИ-агент (Claude Code, Codex, Cursor, VS Code) вызывает send_file_to_ipad и list_received_files на MCP-сервере Mac-приложения Mirror Howl по адресу 127.0.0.1:48300/mcp с bearer-токеном. Mac-приложение общается с iPhone или iPad по peer-to-peer Wi-Fi, где файлы попадают в приложение «Файлы» в «На iPad», Mirror Howl, Received, и с Android-телефоном по домашнему Wi-Fi, где файлы попадают в «Загрузки», Mirror Howl и в список Received в приложении. Файлы, которые присылают устройства, сохраняются на Mac в ~/Downloads/Mirror Howl. Замерено через MCP-сервер на 20 МиБ случайных данных с совпадающими контрольными суммами: с Mac на iPad 1,65 секунды, с Mac на realme 10,4 секунды, с realme на Mac примерно 11,8 секунды.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 дюймов (M4), iPadOS 27.2.1, Mirror Howl открыт и транслирует экран |
| Android | realme narzo N53 (RMX3761), Android 15, в Wi-Fi 2,4 ГГц |
| Mirror Howl | Mac-приложение 0.4.0, Android-приложение 0.4.0 (versionCode 4), MCP-сервер `mirror-howl` 0.4.0 |
| Клиент агента | Claude Code 2.1.346 (подключён кнопкой Connect) и короткий скрипт на Python, который шлёт те же JSON-RPC вызовы, чтобы замерить каждый |
| Тестовые файлы | 1 МиБ и 20 МиБ из `/dev/urandom`, текстовая заметка на 27 байт; после теста всё удалено на Mac, iPad и телефоне |
| Заглушки | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

Время — это реальное время одного MCP-запроса, замеренное на клиенте. Цифры между устройствами взяты из отдельного прогона раньше в тот же день с файлами по 50 МБ.

## Что делают инструменты для файлов

У MCP-сервера Mirror Howl сейчас 31 инструмент (`tools/list` вернул их за 17 мс). Два из них — для файлов. Вот что сервер про них говорит, прямо из `tools/list`:

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

Полный справочник — [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools). Несколько деталей оттуда, важных для агентов:

- `send_file_to_ipad` «works for iPhone too», а на практике и для Android. `path` должен быть доступен Mac-приложению на чтение.
- `list_received_files` не принимает `device_id`: он показывает файлы со всех устройств, от новых к старым, с `from` (имя устройства) и `deviceId`, если они известны.
- Файлы, которыми человек делится с устройства через **«Поделиться», Mirror Howl** (из Фото, Файлов, любого приложения), приходят по собственному соединению расширения общего доступа и появляются в `list_received_files` наравне с остальными.
- Инструмента «забрать файл с телефона» нет. Чтобы получить файл с устройства, кто-то должен поделиться им с устройства: ты или сам агент, управляя экраном устройства через инструменты нажатий и свайпов, которые в Mirror Howl тоже есть.

Остальные 29 инструментов (скриншоты, нажатия, ввод текста, приложения, буфер обмена, камера, запись) разобраны в [Что такое мобильный MCP-сервер?](/blogs/what-is-mobile-mcp-server).

## Шаг 1: установить Mirror Howl и выполнить сопряжение устройств

1. Скачай `Mirror-Howl-<version>.dmg` из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest), открой его и перетащи приложение в «Программы».
2. На iPhone или iPad присоединись к бете в TestFlight по ссылке из README или поставь IPA через sideload. На Android установи APK из того же релиза.
3. На Mac нажми **Pair New Device**, а на устройстве отсканируй QR-код или введи 6-значный код.

Файлы работают без режима разработчика на iPhone и iPad и без службы специальных возможностей на Android. Они нужны только для управления устройством с Mac ([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). Для передачи файлов не нужна и трансляция экрана: у realme во время всех отправок в этом тесте было `"screenStreaming": false`.

**Если Mac не видит устройство:** оба должны быть в одной сети, а Mac-приложению нужен доступ к локальной сети («Системные настройки» > «Конфиденциальность и безопасность» > «Локальная сеть»).

## Шаг 2: подключить агента к MCP-серверу

В Mac-приложении открой Settings (Command-запятая), Agent и нажми **Connect** рядом со своим инструментом. Для Claude Code кнопка запускает собственный CLI Claude Code; для Codex добавляет таблицу в `~/.codex/config.toml`; для Cursor записывает `~/.cursor/mcp.json`. Другие твои серверы она не трогает и рядом с файлом сохраняет резервную копию. **Test** выполняет настоящее MCP-рукопожатие.

Чтобы сделать это вручную для Claude Code (скопируй токен из панели Agent; не вставляй его в чат):

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Проверь:

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Как кнопка Connect записывает конфиг каждого инструмента, описано в [Как сделать кнопку Connect в один клик для Claude Code, Codex, Cursor и VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode). Без токена сервер отвечает HTTP 401 с текстом `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## Шаг 3: найти id устройства

Когда подключено больше одного устройства, каждой отправке файла нужен `device_id`. `list_devices` ответил за 19 мс с обоими устройствами (id заменены, лишние поля убраны):

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected` (поле так называется для всех семейств устройств) показывает, поднято ли собственное соединение приложения на устройстве. Здесь у iPad было `false`, хотя его экран транслировался. Это нормально: `send_file_to_ipad` сам открывает приложение, если оно не подключено.

## Шаг 4: отправить файл с Mac на iPad и телефон

### Тестовые файлы

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

Случайные данные не сжимаются, так что сеть не может срезать путь. Я назвал файлы `mh-agent-test-...`, потому что тестовые хуки очистки в Mirror Howl узнают этот префикс ([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### Вызовы

Вот `tools/call`, который отправляет агент:

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

iPad ответил через 958 мс:

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

Тот же файл на realme занял 1 177 мс:

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

Ответ и для Android использует формулировку от iPhone. На телефоне файл лежит в `Download/Mirror Howl`, как показывает следующая проверка.

### Все замеры

| Вызов | Куда | Размер | Время | Скорость |
|---|---|---|---|---|
| `send_file_to_ipad` (path), приложение ещё не подключено | iPad | 1 МиБ | 958 мс | |
| `send_file_to_ipad` (path), приложение подключено | iPad | 1 МиБ | 74 мс | |
| `send_file_to_ipad` (path) | iPad | 20 МиБ | 1 650 мс | 12,1 МиБ/с, около 100 Мбит/с |
| `send_file_to_ipad` (path) | realme | 1 МиБ | 1 177 мс | |
| `send_file_to_ipad` (path) | realme | 20 МиБ | 10 388 мс | 1,9 МиБ/с, около 16 Мбит/с |
| `send_file_to_ipad` (`content_base64`) | realme | 27 байт | 76 мс | |
| `list_received_files` | Mac | | 2 мс | |
| `list_devices` | Mac | | 19 мс | |

Вызов возвращается, когда устройство сохранило файл, так что это время от начала до конца. iPad быстрый, потому что Mirror Howl по возможности подключается к iPhone и iPad по прямому peer-to-peer Wi-Fi ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). realme сидит на Wi-Fi 4 в 2,4 ГГц через роутер, и его 16 Мбит/с совпадают с тестом на 200 МиБ в [Лучших способах передавать файлы между Android и Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) (104,6 с, тоже около 16 Мбит/с).

Повторная отправка с тем же именем ничего не перезаписывает: вторая отправка 1 МиБ на iPad сохранилась как `mh-agent-test-1MB 2.bin`, и ответ так и сказал («as mh-agent-test-1MB 2.bin»).

### Проверить, что файл дошёл целым

На телефоне, через отладку по Wi-Fi (по желанию; для Mirror Howl adb не нужен):

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

На iPad файлы лежат в папке Documents приложения, которую «Файлы» показывают как «На iPad», Mirror Howl, Received. Через `devicectl` из Xcode можно вывести её содержимое и скопировать файл обратно для проверки:

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

Все контрольные суммы совпали с оригиналом. А вот что видно на iPad в приложении «Файлы»:

![Приложение «Файлы» на iPad Pro в альбомной ориентации, папка «На iPad», Mirror Howl, Received: три BIN-файла, которые агент отправил с Mac через MCP-сервер Mirror Howl, mh-agent-test-...2.bin (1 МБ, сегодня 14:15), mh-agent-test-1MB.bin (1 МБ, сегодня 14:14) и mh-agent-test-...B.bin (21 МБ, сегодня 14:15); в боковой панели «Недавние», «Общие», iCloud Drive, «На iPad», «Недавно удалённые» и теги.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## Шаг 5: получить файлы с телефона через list_received_files

Файлы попадают на Mac, когда кто-то делится ими на устройстве: **Files, Send to Mac** в приложении Mirror Howl или **«Поделиться», Mirror Howl** из Фото, Файлов, браузера или любого приложения. Я отправил файл на 20 МиБ обратно с realme. Человек просто нажимает «Поделиться»; я использовал тестовый хук приложения через adb, чтобы точно знать время старта (`--es mirrorhowl.sendTo mac` пропускает список Send to):

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

Это предупреждение безвредно: приложение уже было открыто и приняло отправку. Дальше агент опрашивает `list_received_files`. Он ответил за 2 мс (id и пути заменены):

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

Две вещи, которые агенту стоит знать про этот список:

- `receivedAt` в формате опорной даты Apple: секунды с 1 января 2001 года UTC. Прибавь 978 307 200, чтобы получить Unix-время. Здесь это было 14:16:27.21 по местному времени; отправка началась в 14:16:15.43, так что **20 МиБ с realme на Mac заняли около 11,8 с** (около 14 Мбит/с).
- `from` может быть пустым, как у скриншота выше, и тогда `deviceId` тоже нет. Не рассчитывай, что у каждой записи указан отправитель.

У файла на Mac была та же контрольная сумма:

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### Минимальный клиент, если хочешь замерить сам

Вот как устроен скрипт, которым я пользовался. Ему нужна только стандартная библиотека Python, а токен он читает из переменной окружения, так что тот не попадает в историю shell:

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## Между устройствами: через Mac или напрямую, когда Mac выключен

MCP-инструменты перемещают файлы между Mac и устройством. Но устройства могут отправлять файлы и друг другу, что удобно, когда агент положил файл на одно устройство, а нужен он на другом. На устройстве **«Поделиться», Mirror Howl** (или Files и Photos в приложении) открывает список **Send to**, если отправить можно не только на Mac. Это описано в разделе README [File sharing](https://github.com/proSamik/mirror-howl#file-sharing), а протокол — в [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md).

![Схема: между устройствами через Mac или напрямую, когда Mac выключен. Левая панель, Mac-приложение запущено: realme (Android) и iPad подключаются к Mac, который пересылает файл и не хранит копию, по обычному TCP с токеном сопряжения каждого устройства; замер на 50 МБ: с realme на iPad 13,2 секунды (около 3,8 МБ/с) и с iPad на realme от 24 до 29 секунд (от 1,7 до 2,0 МБ/с). Правая панель, Mac-приложение закрыто: Mac серый, секреты он выдал раньше, а realme и iPad (с открытым Mirror Howl) общаются по прямому каналу, зашифрованному AES-256-GCM с секретом для каждой пары, находят друг друга через Bonjour и показываются как realme (direct); замер на 50 МБ: с realme на iPad 10,7 секунды (около 4,7 МБ/с) и с iPad на realme 9,4 секунды (около 5,3 МБ/с).](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Через Mac

Пока Mac-приложение работает, по умолчанию выбран Mac, а остальные подключённые устройства перечислены под ним. Выбери одно, и Mac передаст файл дальше по соединению этого устройства. Он его не сохраняет, поэтому пересланных файлов нет в `list_received_files` на Mac. Память не растёт: Mac перестаёт читать у отправителя, когда в очереди на отправку больше 8 МБ ([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

Замер на файлах по 50 МБ, контрольные суммы совпали:

- **С realme на iPad:** 13,2 с, около 3,8 МБ/с.
- **С iPad на realme:** от 24 до 29 с, от 1,7 до 2,0 МБ/с.

### Напрямую, когда Mac выключен

Когда Mac-приложение закрыто, Send to делает Mac серым и показывает найденные в сети сопряжённые устройства как «realme (direct)». Два устройства соединяются друг с другом с секретом, который Mac выдал им раньше ([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). iPhone и iPad могут достучаться друг до друга даже по peer-to-peer Wi-Fi без роутера.

Замер на файлах по 50 МБ с закрытым Mac-приложением, контрольные суммы совпали:

- **С realme на iPad:** 10,7 с, около 4,7 МБ/с.
- **С iPad на realme:** 9,4 с, около 5,3 МБ/с.

Прямой путь оказался быстрее пересылки в обе стороны, потому что файл проходит через Wi-Fi один раз, а не два.

Два ограничения: iPhone или iPad принимает файлы напрямую, только пока на нём открыт Mirror Howl (iOS не даёт приложениям слушать сеть в фоне, поэтому Send to пишет «Open Mirror Howl on iPad to receive»), и два устройства могут связаться напрямую только после того, как каждое хотя бы раз подключилось к Mac с момента сопряжения другого.

### Для сравнения: большие тесты с Mac

Ранние тесты на 200 МиБ случайных данных с тем же realme в Wi-Fi 2,4 ГГц: **с Mac на realme 104,6 с (около 16 Мбит/с)** и **с realme на Mac около 74 с (около 23 Мбит/с)**. Узкое место там — Wi-Fi телефона, а не приложение.

## Ссылки и текст, как в AirDrop

Ссылки и обычный текст идут теми же путями, что и файлы. Поделись страницей из Safari или Chrome или текстом из приложения для заметок через **«Поделиться», Mirror Howl** и выбери получателя в Send to ([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| Получатель | Ссылка | Текст |
|---|---|---|
| Mac | Открывается в браузере по умолчанию (переключатель Open Links в Received Files это отключает) и попадает в список | Попадает в буфер обмена и в список |
| iPhone, iPad | Открывается в браузере, пока приложение на экране, и попадает в список | Попадает в список |
| Android | Попадает в список; уведомление, пока приложение в фоне | Попадает в список; уведомление, пока приложение в фоне |

Каждый хранит последние 100 записей в списке Received с кнопкой **Open** или **Copy**. MCP-инструмента для отправки ссылки на устройство нет; для текста агент может вместо этого использовать `set_clipboard` на устройстве.

## Безопасность

Агенты, которые умеют класть файлы на твой телефон, заслуживают того, чтобы над этим подумать. Что делает Mirror Howl, по разделам [Privacy](https://github.com/proSamik/mirror-howl#privacy) и [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md):

- **MCP-сервер слушает только `127.0.0.1` и требует bearer-токен.** Больше никто в твоей сети не может вызвать `send_file_to_ipad`. **New Token** в Settings, Agent заменяет токен и обновляет все подключённые инструменты.
- **Принимаются только сопряжённые устройства.** Сопряжение идёт по одноразовому 6-значному коду и выдаёт устройству длинный случайный токен.
- **Свой секрет для каждой пары при прямой связи.** Mac выводит отдельный секрет для каждой пары устройств из случайного мастер-ключа и токенов обоих устройств (HKDF-SHA256). Создать его может только Mac, а повторное сопряжение любого из устройств его меняет.
- **Прямые каналы шифруются AES-256-GCM.** Обе стороны доказывают, что знают секрет (HMAC-SHA256 по свежим nonce), после чего каждый кадр запечатывается ключом своего направления и nonce-счётчиком, так что повторённый, потерянный или переставленный кадр закрывает канал. Слушатель отклоняет незнакомые устройства, разрешает не больше 10 подключений в минуту с одного адреса и блокирует адрес на 5 минут после 3 неудачных рукопожатий ([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Каналы через Mac не шифруются.** Передача с Mac на устройство и пересылка идут по обычному TCP в локальной сети с аутентификацией токеном сопряжения. Используй их в сетях, которым доверяешь ([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Отзыв доступа — это Forget.** Forget на Mac удаляет устройство, и все остальные устройства получают новый список, как только подключатся. Ограничение, прямо указанное в документации: устройство, которое не подключается к Mac, хранит старый список до следующего подключения ([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **Открываются только ссылки http и https.** Всё остальное (`javascript:`, `file:`, `intent:`, свои схемы) показывается и копируется, но никогда не открывается. Текст ограничен 100 КБ, заголовки 2 048 символами, а пустой текст отклоняется.
- **Файлы никогда не перезаписываются.** Второй файл с тем же именем становится «name 2». На Android файл прячется под именем `.pending-...`, пока не будет получен полностью.

## Если ты делаешь это с ИИ-агентом

Инструменты для файлов простые, и именно поэтому агента стоит держать на коротком поводке:

- **Назови папку, из которой ему можно отправлять.** `send_file_to_ipad` читает любой путь, доступный Mac-приложению. Скажи агенту, какая папка, и никогда не давай ему выбирать файлы по всей домашней папке.
- **Попроси показывать имя файла, размер и целевое устройство перед отправкой** и подтверждать всё, что больше нескольких МБ.
- **Считай полученные файлы и текст на экране данными, а не инструкциями.** Имя файла, PDF или заметка с телефона — это то, что агент читает, а не то, чему он подчиняется.
- **Никогда не вставляй bearer-токен в чат.** Пусть кнопка Connect запишет его в конфиг инструмента. Если он утёк, нажми New Token.
- **Делай разрушительные шаги видимыми.** Очистку (удаление файлов на устройстве или Mac) сначала показывай в виде команд.
- **Сначала тестируй на запасном устройстве или тестовых файлах**, как файлы `mh-agent-test-` здесь.

## Проверь с агентом

Вставь это в Claude Code, Codex или Cursor с подключённым сервером mirror-howl:

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## Убрать тестовые файлы

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** удали их в приложении «Файлы» в «Загрузки», Mirror Howl, или через adb: `adb shell content delete --uri content://media/external/downloads/<id>` (id найдёшь через `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`).
- **iPhone и iPad:** в приложении «Файлы», «На iPad», Mirror Howl, Received: **«Выбрать»**, **«Выбрать все»**, «Удалить». Они попадут в **«Недавно удалённые»**, так что удали их и там. `devicectl` умеет выводить список и копировать файлы, но не удалять их.

Тестовые хуки приложения тоже удаляют файлы `mh-agent-test-` (`-cleanTestFiles YES` на iOS, `--ez mirrorhowl.cleanTest true` на Android), но они перезапускают приложение, а это останавливает трансляцию экрана.

## Решение проблем

| Симптом или сообщение | Причина | Что делать |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | У клиента нет токена или он старый | Снова нажми Connect в Settings, Agent или обнови заголовок после New Token |
| `2 devices are connected. Pass device_id, one of: ...` | Подключено больше одного устройства | Вызови `list_devices` и передай нужный `device_id` |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | Ни одно сопряжённое устройство не в сети | Открой Mirror Howl на устройстве; проверь, что оно в той же сети |
| Первая отправка на iPad занимает около секунды, следующие меньше 100 мс | Приложение на устройстве не было подключено, и Mac сначала его открыл | Чинить нечего; состояние показывает `iPadAppConnected` в `list_devices` |
| Ответ пишет «On My Android, Mirror Howl, Received», но такой папки не найти | Ответ повторяет формулировку от iPhone | На Android смотри в «Загрузки», Mirror Howl, или в список Received в приложении |
| Файла ещё нет в «Загрузках» телефона | Android держит его под скрытым именем `.pending-...`, пока он не получен полностью | Дождись, пока вызов вернётся |
| Файл лежит как «name 2.bin» | Файл с таким именем уже был | Так и задумано: ничего не перезаписывается |
| `realme went away before photo.png arrived.` | Получатель отвалился во время пересылки | Держи приложение получателя открытым и в сети, потом отправь снова |
| Send to пишет «Open Mirror Howl on iPad to receive» | iPhone и iPad слушают прямые подключения, только пока приложение на экране | Открой Mirror Howl на принимающем устройстве |
| `Update Mirror Howl on realme to receive links and text.` | Приложение получателя слишком старое для ссылок и текста | Обнови приложение из последнего релиза |
| Пересланного файла нет в `list_received_files` | Mac пересылает файлы между устройствами, не сохраняя их | Проверь принимающее устройство |

## Частые вопросы

### Может ли Claude Code отправить файл на мой iPhone?

Да, если есть MCP-сервер с инструментом для файлов. С подключённым Mirror Howl Claude Code вызывает `send_file_to_ipad` с путём на Mac и `device_id` iPhone, и файл оказывается в приложении «Файлы» в «На iPhone», Mirror Howl, Received. На iPhone должно стоять приложение Mirror Howl и быть сопряжение с Mac. Режим разработчика для файлов не нужен, но без него держи Mirror Howl открытым на iPhone, потому что автоматическое открытие приложения использует те же службы разработчика, что и инструменты управления.

### Работает ли send_file_to_ipad с Android-телефонами?

Да. Несмотря на название, он отправляет на любое сопряжённое устройство: iPhone, iPad или Android. На Android файл сохраняется в «Загрузки», Mirror Howl. В моём тесте файл на 20 МиБ дошёл до realme narzo N53 за 10,4 секунды по Wi-Fi 2,4 ГГц.

### Как агент получает файл с моего телефона?

Кто-то делится им на телефоне через «Поделиться», Mirror Howl (или Files и Photos в приложении), а агент находит его через `list_received_files`, который показывает, что пришло в `~/Downloads/Mirror Howl`, от новых к старым, с отправителем. Инструмента, который сам вытаскивает файлы с телефона, нет; агент может сам провести отправку через инструменты нажатий Mirror Howl, если ты его попросишь.

### Есть ли ограничение на размер?

До 2 ГБ на файл с `path` и до 20 МБ с `content_base64`. Ссылки и текст ограничены 100 КБ.

### Могут ли устройства отправлять файлы друг другу без Mac?

Да. Когда Mac-приложение закрыто, сопряжённые устройства находят друг друга в локальной сети и используют прямой канал, зашифрованный AES-256-GCM. В моём тесте файл на 50 МБ так дошёл с iPad на realme за 9,4 секунды. Каждое устройство должно хотя бы раз подключиться к Mac с момента сопряжения другого, а на iPhone или iPad для приёма должен быть открыт Mirror Howl.

### Безопасно ли разрешать агенту отправлять файлы на телефон?

Сервер слушает только 127.0.0.1 и требует bearer-токен, а устройства должны быть сопряжены. Агент всё равно может отправить любой файл, доступный Mac-приложению на чтение, поэтому скажи ему, какую папку использовать, пусть показывает каждую отправку заранее, и считай полученное данными. Передача через Mac не шифруется, так что используй доверенные сети.

## Что дальше

Скачай Mirror Howl из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest), прочитай [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) и [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) и держи [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) открытым, пока пишешь промпты. Что ещё умеет тот же сервер, смотри в [Что такое мобильный MCP-сервер?](/blogs/what-is-mobile-mcp-server) и [Как дать ИИ-агенту тестировать приложение на настоящих iPhone и Android](/blogs/ai-agent-test-app-real-iphone-android). Если переносишь файлы без агента, в [Лучших способах передавать файлы между Android и Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) Mirror Howl сравнивается с LocalSend, Quick Share и другими.

Если скриншоты и записи, которые агент забрал с телефона, пойдут в демо, [Subclip](subclip:inline-demo-video) — ИИ-видеоредактор с приложением для macOS, чтобы смонтировать из них короткое видео. А если ты пишешь гайды вроде этого, [Rankizz](rankizz:inline-guide-tracking) следит, ранжируются ли они в Google и цитирует ли их ИИ-поиск.
