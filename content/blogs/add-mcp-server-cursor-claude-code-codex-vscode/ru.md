---
title: Как сделать кнопку подключения в один клик для Claude Code, Codex, Cursor и VS Code
seoTitle: MCP-сервер в Cursor, Codex и VS Code в один клик
description: Где Claude Code, Codex, Cursor, VS Code и Claude Desktop хранят MCP-серверы и как сделать кнопку Connect, которая безопасно добавляет, удаляет и проверяет.
category: MCP-серверы
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: add mcp server to cursor
keywords: [add mcp server to cursor, добавить mcp сервер в cursor, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, установка mcp в один клик, где лежит конфиг mcp на mac, кнопка подключения mcp сервера, merge mcp config]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS и MCP-сервером, и именно через такую кнопку Connect его инструменты попадают в Claude Code и Cursor.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по настройке MCP в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Чтобы добавить MCP-сервер в Cursor, создай запись в `"mcpServers"` в файле `~/.cursor/mcp.json` (для всех проектов) или `.cursor/mcp.json` (для одного проекта). Удалённому серверу нужен `"url"`, а если он требует токен, ещё и `"headers"`. Claude Code, Codex, VS Code и Claude Desktop хранят то же самое, но каждый в своём файле и в своём формате. Поэтому кнопку «Connect» в твоём приложении стоит сделать: один клик, и ИИ-инструмент пользователя уже может работать с твоим сервером.

В этом гайде я разберу конфиг-файл и формат каждого инструмента (сверено с их документацией), а потом покажу, как кнопка Connect может писать в эти файлы и ничего не ломать: сливать, а не перезаписывать, делать бэкап, отказываться от файлов, которые не может разобрать, чисто удалять свою запись и проверять настоящим MCP-рукопожатием. Код взят из [Mirror Howl](https://github.com/proSamik/mirror-howl), моего open-source приложения для Mac (AGPL-3.0): в его настройках, на панели Agent, это сделано для встроенного MCP-сервера. Файлы: `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift` и `Apps/MirrorHowlMac/AgentClientsView.swift`. На [странице проекта Mirror Howl](/projects/mirror-howl) собраны скриншоты, возможности и все загрузки.

```app-card
mirror-howl
```

![Список устройств Mirror Howl на Mac: сопряжённый iPhone, который транслирует экран, подключённый iPad и два Android-телефона realme narzo N53, один не подключён, а второй транслирует и показывает экран; у каждого переключатель Webcam, кнопки Start или Stop Sharing и Open, а сверху Pair New Device и шестерёнка настроек.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Схема: подключение в один клик. Settings, Agent с кнопками Connect, Test, Remove и New Token ведёт к пяти инструментам. Claude Code: запускается claude mcp add --transport http --scope user. Codex: ~/.codex/config.toml с таблицей [mcp_servers.mirror-howl], в которой url и http_headers. Cursor: ~/.cursor/mcp.json с mcpServers, url и headers. VS Code: User/mcp.json с servers, type http, url и headers. Claude Desktop: claude_desktop_config.json с мостом npx mcp-remote через stdio. Каждая запись безопасна: другие серверы и ключи сохраняются, рядом кладётся .mirror-howl-backup, файл заменяется атомарно с правами 600, а JSON с комментариями никогда не перезаписывается. Test выполняет initialize и tools/list с сохранёнными URL и токеном.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## Если коротко

Вот как добавить удалённый (HTTP) MCP-сервер с bearer-токеном в каждый инструмент. Замени `my-server`, URL и `<token>` на свои.

**Cursor**, `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**, пользовательский `mcp.json` (Command Palette, **MCP: Open User Configuration**):

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**, `~/.codex/config.toml`:

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**, через его CLI (user scope = все проекты):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, через мост `mcp-remote`:

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

Потом перезапусти инструмент или перезагрузи конфиг (как именно, написано ниже для каждого).

## На чём я тестировал

| Что | Значение |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| Приложение | Mirror Howl 0.4.0, MCP-сервер на `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (подключён через кнопку Connect) |
| Другие инструменты | Строки Codex, Claude Desktop, Cursor и VS Code на этом Mac показаны как Not connected; их форматы взяты из кода, его юнит-тестов и документации каждого инструмента |
| Заглушки | `<token>`, `my-server`, `MY_SERVER_AUTH` |

Для Cursor, VS Code, Codex и Claude Desktop я на этом Mac Connect не нажимал, потому что это изменило бы мои собственные конфиги. Их поведение ниже описано по исходникам и юнит-тестам в `AgentClientsTests.swift`, которые запускаются на временной домашней папке.

## Где каждый инструмент хранит MCP-серверы

| Инструмент | Файл (macOS) | Ключ верхнего уровня | Запись удалённого сервера | Перезагрузка |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json` (глобально), `.cursor/mcp.json` (проект) | `mcpServers` | `url`, по желанию `headers` | Settings, MCP; включи сервер там, если он выключен |
| VS Code | пользовательский `mcp.json` (MCP: Open User Configuration), `.vscode/mcp.json` (workspace) | `servers` | `type: "http"`, `url`, по желанию `headers` | MCP: List Servers, запусти его |
| Codex | `~/.codex/config.toml` (или `$CODEX_HOME/config.toml`) | таблицы `[mcp_servers.<name>]` | `url`, плюс `http_headers` или `bearer_token_env_var` | Новая сессия; `/mcp` его покажет |
| Claude Code | `~/.claude.json` (local и user scope), `.mcp.json` (project scope) | управляется через `claude mcp` | `--transport http <name> <url> --header` | Новая сессия; `/mcp` его покажет |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | команда (stdio); удалённые серверы через мост вроде `mcp-remote` | Закрыть и открыть заново |

Заметки из документации каждого инструмента, чтобы твоя кнопка им соответствовала:

- **Cursor**: в документации сказано создать `~/.cursor/mcp.json` в домашней папке, чтобы инструменты были доступны везде, или `.cursor/mcp.json` в проекте. Удалённые серверы задаются через `url` с необязательным объектом `headers`.
- **VS Code**: формат, которым управляет редактор, использует `"servers"` с `"type": "http"`, `"url"` и необязательными `"headers"`. **MCP: Open User Configuration** открывает `mcp.json` текущего профиля; на Mac с профилем по умолчанию это `~/Library/Application Support/Code/User/mcp.json`, и именно туда пишет Mirror Howl. Документация VS Code по MCP быстро меняется: в актуальном справочнике описаны и новые конфиги Copilot (`~/.copilot/mcp-config.json` и `.mcp.json`, они используют `mcpServers`), а локальная обвязка, которая читает `.vscode/mcp.json`, для новых настроек Copilot помечена как устаревшая. Перед релизом проверь актуальный справочник.
- **Codex**: каждый сервер — это таблица `[mcp_servers.<server-name>]`. Серверам на Streamable HTTP нужен `url`; `bearer_token_env_var` задаёт имя переменной окружения с bearer-токеном для `Authorization`, а `http_headers` хранит статичные значения заголовков. `CODEX_HOME` переносит всю папку. `codex mcp add <name> --url <url>` добавляет сервер из командной строки.
- **Claude Code**: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. Local scope (по умолчанию) и user scope хранятся в `~/.claude.json`, project scope попадает в `.mcp.json` в проекте. Про scope я писал в статье [claude mcp add и его scope](/blogs/claude-mcp-add-claude-code-scopes).
- **Claude Desktop**: конфиг лежит в `~/Library/Application Support/Claude/claude_desktop_config.json` (Settings, Developer, Edit Config), а записи `mcpServers` запускают локальные команды. Для удалённого сервера пакет `mcp-remote` пробрасывает stdio в HTTP. В его README заголовок передаётся через переменную окружения без пробелов вокруг двоеточия (`"Authorization:${AUTH_HEADER}"`), потому что некоторые клиенты не экранируют пробелы внутри `args`, когда запускают `npx`.

Подробнее про Codex читай в [настройке MCP-сервера в Codex](/blogs/codex-mcp-server-setup).

## Как выглядит кнопка Connect

В настройках Mirror Howl на панели Agent перечислены пять инструментов, у каждого своё состояние и одна кнопка: **Connect**, если он не подключён, **Test** и **Remove**, если подключён, **Update**, если сохранённый токен устарел.

![Панель Settings, Agent в Mirror Howl: MCP-сервер Running на http://127.0.0.1:48300/mcp; в блоке Connect AI tools Claude Code в состоянии Connected с кнопками Test и Remove, а Codex, Claude Desktop, Cursor и VS Code в состоянии Not connected с кнопками Connect; ниже пояснение, что Connect записывает этот сервер и его токен в собственные настройки инструмента, сохраняет всё остальное и кладёт бэкап рядом с файлом (.mirror-howl-backup), а New Token обновляет все подключённые инструменты.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

Состояние строки берётся из одной проверки на каждый инструмент:

| Состояние | Что значит | Кнопка |
|---|---|---|
| Connected | Запись для этого сервера есть, и в ней текущий токен | Test, Remove |
| Connected, needs the new token | Запись есть, но со старым токеном | Update, Remove |
| Not connected | Инструмент установлен, записи нет | Connect |
| Not installed | Не найдено ни приложение, ни CLI, ни папка с конфигом | Connect (неактивна для Claude Code без его CLI) |
| Config not readable | В файле есть комментарии или это невалидный JSON | нет, вместо неё ошибка |

«Установлен» определяется для каждого инструмента по-своему: CLI `claude` для Claude Code; `codex`, `Codex.app` или `~/.codex` для Codex; `Claude.app` или его папка в Application Support для Claude Desktop; `Cursor.app` или `~/.cursor` для Cursor; `Visual Studio Code.app` или `~/Library/Application Support/Code` для VS Code.

## Правило 1: находи «свою» запись по имени или по адресу

Люди добавляют серверы руками и называют их как хотят. Если твоя кнопка ищет только `my-server`, она добавит вторую запись рядом с пользовательской `phone`, которая указывает на тот же URL. Mirror Howl считает запись своей, если её имя входит в список известных имён или её текст указывает на его локальный адрес в любом написании loopback:

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

При Connect первая подходящая запись сохраняет своё имя и получает новые URL и токен, а дубликаты удаляются. Юнит-тест `anEntryUnderAnotherNameIsUpdatedNotDuplicated` начинает с двух записей, `phone` (localhost, старый токен) и `mirror_howl`, и заканчивает одной записью `phone` с текущим токеном.

На той же проверке построено состояние «Connected, needs the new token»: запись считается актуальной, только если в её тексте есть текущий токен.

## Правило 2: сливай, сохраняй порядок и числа как есть

Конфиг принадлежит пользователю. Кнопка должна менять ровно одну запись и по возможности не трогать ни одного другого байта. Для этого в Mirror Howl есть `ConfigJSON`, небольшой JSON-тип:

- Объекты сохраняют порядок ключей (это массив пар, а не словарь).
- Числа сохраняют исходный текст, так что `1.50` остаётся `1.50`, а `1e3` остаётся `1e3`.
- Это строгий JSON: файл с комментариями (JSONC) не читается и поэтому никогда не перезаписывается.
- На выходе форматирование с отступом в два пробела и переводом строки в конце, как пишут сами инструменты.

Юнит-тест `cursorKeepsOtherServersAndSettingsInOrder` начинает с такого `~/.cursor/mcp.json`:

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

После Connect ключи верхнего уровня по-прежнему идут в порядке `theme`, `mcpServers`, `zeta`, серверы идут как `other`, потом `mirror-howl`, `"timeout": 1.50` и `"zeta": 1e3` не изменились, и файл по-прежнему разбирается эппловским `JSONSerialization`. После Remove в `mcpServers` снова только `other`.

Для Codex та же идея работает с TOML. Mirror Howl не разбирает весь файл: он находит таблицы `[mcp_servers.NAME]` (и их подтаблицы вроде `[mcp_servers.NAME.env]`) как диапазоны строк и трогает только их. Тест `codexTomlKeepsEverythingElse` использует такой файл:

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect дописывает в конец этот блок и не трогает всё, что выше (тест проверяет, что новый файл начинается с исходного текста):

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

Новый токен заменяет этот блок, а не добавляет второй, а Remove возвращает исходный файл плюс перевод строки в конце.

## Правило 3: делай бэкап, пиши атомарно, сохраняй права

Все записи идут через одну функцию:

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

От чего защищает каждая строка:

- **Конфиги-симлинки** (репозитории с dotfiles) записываются туда, куда указывает ссылка, так что ссылка остаётся.
- **Бэкап рядом с файлом** (`mcp.json.mirror-howl-backup`) позволяет пользователю откатить всё руками.
- **Атомарная замена** означает, что при падении никогда не останется половина файла.
- **Права:** существующий файл сохраняет свой режим; новый получает `0600`, то есть его читает только владелец, потому что в нём токен. Тест `vsCodeUsesServersWithTypeHTTP` проверяет, что у нового файла режим `0o600`.

## Правило 4: отказывайся от того, что не можешь прочитать

Пользователи VS Code часто держат комментарии в `mcp.json`, а настройки Cursor можно править руками. Если твой парсер выкидывает комментарии, ты только что удалил заметки пользователя. Mirror Howl вместо этого отказывается:

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

Строка показывает «Config not readable», а в разделе Set up by hand лежит точный JSON, который нужно вставить. Тест `aFileWithCommentsIsNeverWritten` проверяет, что файл после этого побайтно тот же и что бэкап не создан.

## Правило 5: пусть файлом управляет CLI самого инструмента

Claude Code хранит в `~/.claude.json` гораздо больше, чем MCP-серверы, и переписывает этот файл во время работы. Поэтому Mirror Howl никогда не пишет в него напрямую. Connect удаляет все свои записи на уровне user scope через `claude mcp remove <name> --scope user`, а затем запускает:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove запускает `claude mcp remove mirror-howl --scope user`. Для показа состояния статус всё равно читает `~/.claude.json`. CLI ищется через `PATH` login-шелла (приложения, открытые из Finder, его не получают), а также в обычных папках установки вроде `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` и `/usr/local/bin`. Если `claude` нет, строка пишет Not installed, и Connect неактивна. На моём Mac после Connect:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## Правило 6: Claude Desktop нужен мост

Claude Desktop запускает локальные серверы как команды, поэтому HTTP-серверу нужен мост в stdio. Mirror Howl пишет запись `mcp-remote` с полным путём к найденному `npx`, заголовком в переменной окружения и без пробела после двоеточия, как написано в документации `mcp-remote`:

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

Если `npx` не найден, строка предупреждает: «Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first.» После Connect пользователю нужно закрыть и снова открыть Claude Desktop.

## Правило 7: проверяй настоящим рукопожатием и сохранёнными данными

Зелёное «Connected» доказывает только то, что файл записан. **Test** читает URL и заголовок `Authorization` обратно из конфига самого инструмента (таблица TOML для Codex, args и env `mcp-remote` для Claude Desktop, `url` и `headers` для остальных) и делает то же, что сделает инструмент:

1. `initialize` с версией протокола `2025-06-18` и именем клиента `mirror-howl-connection-test`.
2. `tools/list` с подсчётом инструментов.

Сообщения, которые он может показать, конкретные:

- «Works: Claude Code can use 29 Mirror Howl tools.»
- «The saved token is old. Click Update to save the current one.» (HTTP 401 или 403)
- «Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update.»
- «Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again.»
- «Not connected yet. Click Connect first.»

Вот что Test показал на моём Mac. Строка статуса самого сервера тоже заметила тестового клиента: «mirror-howl-connection-test connected, last tool: launch_app»:

![Панель Settings, Agent в Mirror Howl после нажатия Test для Claude Code: строка сервера пишет mirror-howl-connection-test connected, last tool launch_app, а под Claude Code в состоянии Connected сообщение Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

Ту же проверку можно сделать руками через `curl`. Без токена сервер отвечает 401 с сообщением, где его найти:

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## Правило 8: меняй токен везде сразу

Когда пользователь нажимает **New Token** (или меняется порт), каждый инструмент, подключённый со старыми значениями, переподключается с новыми, а в его строке появляется «Updated with the new token.» Без этого смена утёкшего токена молча ломает всех агентов. Тест `codexTomlKeepsEverythingElse` проверяет, что новый токен заменяет блок Codex, а не добавляет второй.

## Правило 9: всегда давай вариант «Set up by hand»

Не каждый пользователь работает с одним из этих пяти инструментов, а кто-то хранит конфиги в репозитории. Под кнопками в разделе Set up by hand есть выбор (пять инструментов плюс «Other (stdio)») и точный текст для вставки. Токен на экране скрыт как `<token>`, пока не нажмёшь **Show Token**, а **Copy** всегда копирует настоящее значение. Для клиентов, которые умеют только stdio, предлагается Node-прокси без зависимостей из репозитория:

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

В README всё это описано в разделе [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Сделай свою: чеклист

1. По функции на инструмент, которая возвращает путь к конфигу с учётом переопределений вроде `CODEX_HOME`.
2. Проверка статуса: установлен, подключён (по имени или по адресу), актуален (токен совпадает), читается.
3. Connect: прочитать, строго разобрать, обновить первую подходящую запись или добавить новую, удалить дубликаты, записать с бэкапом, атомарной заменой и безопасными правами.
4. Используй CLI инструмента там, где файлом владеет он (Claude Code).
5. Remove: убрать все свои записи и больше ничего.
6. Test: прочитать сохранённое, `initialize`, `tools/list`.
7. Переподключать всё при смене токена или порта.
8. Юнит-тесты на временной домашней папке для каждого формата, включая файл с комментариями, симлинк и дублирующуюся запись.
9. Текст для ручной настройки на все остальные случаи.

## Решение проблем

| Ошибка или симптом | Причина | Что делать |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | JSONC или синтаксическая ошибка в конфиге | Вставь запись из Set up by hand или убери комментарии |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | Нет `claude` ни в login-`PATH`, ни в обычных папках | Установи Claude Code, потом Refresh |
| `Claude Code could not add the server: ...` | CLI вернул ошибку | Запусти тот же `claude mcp add` в Терминале, чтобы увидеть полное сообщение |
| `The saved token is old. Click Update to save the current one.` | Токен заменили | Нажми Update |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | Нет `npx` | Установи Node.js |
| Строка пишет Connected, но инструмент не показывает сервер | Инструмент не перезагрузил конфиг | Новая сессия Claude Code или Codex; переоткрой Claude Desktop; в Cursor Settings, MCP; в VS Code MCP: List Servers |
| `{"error":"Missing or wrong token. ..."}` от `curl` | Нет заголовка `Authorization` или он неверный | Скопируй токен из Settings, Agent |

## Безопасность

- **В конфиге лежит токен.** Новые файлы создаются с `0600`. Не коммить `mcp.json`, `.mcp.json` или `config.toml` с токеном внутри; для файлов проекта лучше переменные окружения (`bearer_token_env_var` в Codex, `${input:...}` или ссылки на env там, где инструмент это поддерживает).
- **Только loopback.** Сервер Mirror Howl слушает `127.0.0.1`. Кнопке Connect для сервера в сети нужен HTTPS и токен с ограниченными правами.
- **Делай бэкап и говори об этом пользователю.** Пояснение под списком точно говорит, что пишет Connect и где лежит бэкап.
- **Меняй токен при утечке.** New Token обновляет все подключённые инструменты одним кликом.

## Если ты делаешь это с ИИ-агентом

Агенты хорошо правят такие файлы и так же хорошо их затирают. Проси безопасный вариант:

- «Покажи diff перед записью в `~/.cursor/mcp.json`; сохрани все остальные серверы и ключи.»
- «Если в файле есть комментарии, остановись и дай мне запись, чтобы я вставил её сам.»
- «Положи токен в переменную окружения, а не в файл проекта.»
- Никогда не вставляй сам токен в чат; пусть его запишет приложение или CLI.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## Частые вопросы

### Как добавить MCP-сервер в Cursor?

Добавь запись в `"mcpServers"` в `~/.cursor/mcp.json` для всех проектов или в `.cursor/mcp.json` для одного проекта. Удалённому серверу нужен `"url"`, а для токена `"headers": {"Authorization": "Bearer <token>"}`. Потом проверь его в настройках MCP в Cursor.

### Где лежит mcp.json VS Code на Mac?

Открой его через Command Palette, MCP: Open User Configuration. С профилем по умолчанию он лежит в `~/Library/Application Support/Code/User/mcp.json`. Серверы для workspace кладутся в `.vscode/mcp.json`. VS Code использует ключ `servers` и `"type": "http"` для удалённых серверов.

### Как добавить HTTP MCP-сервер в Codex?

Добавь в `~/.codex/config.toml` таблицу `[mcp_servers.<name>]` с `url` и либо `bearer_token_env_var`, либо `http_headers` для токена. Или запусти `codex mcp add <name> --url <url>`.

### Почему бы просто не писать напрямую в ~/.claude.json?

Этим файлом владеет Claude Code, и в нём хранится гораздо больше, чем MCP-серверы. Используй `claude mcp add --scope user` и `claude mcp remove`, а сам файл читай только для показа статуса.

### Поддерживает ли Claude Desktop удалённые MCP-серверы в своём конфиге?

Конфиг запускает локальные команды. Чтобы достучаться из него до HTTP-сервера, используй мост вроде `mcp-remote`, запущенный через `npx`, а заголовок передавай через переменную окружения.

### Как не сломать пользователю конфиг?

Разбирай строго и отказывайся от файлов с комментариями, меняй только свою запись, сохраняй порядок ключей и текст чисел, делай бэкап старого файла, заменяй атомарно и сохраняй права. Потом проверяй настоящими `initialize` и `tools/list`.

## Что дальше

Весь MCP-сервер Mirror Howl описан в статье [Что такое мобильный MCP-сервер?](/blogs/what-is-mobile-mcp-server), а скачать приложение можно из [последнего релиза](https://github.com/proSamik/mirror-howl/releases/latest) или на [странице проекта](/projects/mirror-howl). Подробнее про отдельные инструменты читай в [claude mcp add и его scope](/blogs/claude-mcp-add-claude-code-scopes) и [настройке MCP-сервера в Codex](/blogs/codex-mcp-server-setup).

Если будешь записывать короткое демо своей кнопки Connect, [Subclip](subclip:inline-demo-recording) — ИИ-видеоредактор с приложением для macOS, который превратит запись экрана в клип. А если документируешь настройку своего MCP-сервера, [Rankizz](rankizz:inline-guide-tracking) покажет, ранжируется ли гайд по запросам вроде «add mcp server to cursor» и цитирует ли его ИИ-поиск.
