---
title: Как добавить MCP-сервер в Claude Code через claude mcp add (scope, переменные окружения и заголовки)
seoTitle: Как добавить MCP-сервер в Claude Code: claude mcp add
description: Подключаем stdio- и HTTP-MCP-серверы к Claude Code через claude mcp add: scope local, project и user, -e, --header, /mcp и ловушка с <token>.
category: MCP-серверы
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, добавить mcp сервер в claude code, claude code mcp scope, claude mcp add user scope, claude mcp add env, claude mcp add header, mcp.json claude code, claude code не видит mcp сервер, claude mcp list, mcp сервер cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: В ИИ-видеоредактор Subclip для iPhone встроен MCP-сервер, так что одна строка claude mcp add — и Claude Code монтирует видеопроект на твоём телефоне, а ты смотришь.
rankizzBlurb: Rankizz показывает, ранжируются ли твои гайды по MCP и Claude Code в Google и цитирует ли их ИИ-поиск. Есть веб-приложение, REST API и MCP-сервер.
---

`claude mcp add` подключает MCP-сервер к Claude Code одной строкой. После этого гайда ты будешь знать, какой из трёх scope выбрать, как передать переменные окружения локальному серверу и bearer-токен удалённому, как проверить, что сервер реально загрузился, и почему скопированная строка с `<token>` падает ещё до запуска Claude Code.

Всё это из личного опыта: я несколько раз добавлял один и тот же сервер в Claude Code, пока делал видеоредактор для iPhone. Сначала как Node-мост по stdio с двумя переменными окружения, потом как HTTP-сервер прямо внутри приложения. Оба классических промаха я совершил, они разобраны в разделе «Что пошло не так сначала». Команды проверены на Claude Code 2.1 под macOS через `claude mcp add --help`.

![Схема: claude mcp add записывает сервер в один из трёх scope. Local, по умолчанию без флага -s, попадает в ~/.claude.json под путём текущей папки и загружается, только если Claude Code запущен в этой папке. Project, с -s project, попадает в .mcp.json в корне репозитория и раздаётся через git, каждый подтверждает его один раз. User, с -s user, попадает в ~/.claude.json на верхний уровень и загружается в любой папке. Потом запускаешь новую сессию Claude Code и проверяешь через /mcp.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## Если коротко

1. Для локальной программы (stdio): `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. Для удалённого сервера (HTTP): `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Замени каждый плейсхолдер `<...>` до нажатия Enter. В zsh и bash `<` означает «читать из файла».
4. Запусти новую сессию Claude Code и набери `/mcp`: увидишь подключённый сервер и его инструменты.
5. `-s user` бери для своих инструментов, которые нужны везде, `-s project` для командного сервера в `.mcp.json`, а локальный scope по умолчанию только для сервера, который относится к одной папке.

## На чём я это запускал

| Что | Значение |
|---|---|
| Claude Code | 2.1 (CLI), macOS, zsh |
| Сервер 1 | MCP-мост на Node без зависимостей, настраивается двумя переменными окружения (адрес и токен) |
| Сервер 2 | MCP-сервер внутри iPhone-приложения, Streamable HTTP по адресу `http://<phone-ip>:48081/mcp` с bearer-токеном |
| Другие клиенты, проверенные с сервером 2 | Codex CLI, Cursor CLI (`cursor-agent`), Grok CLI |
| Плейсхолдеры в статье | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## Команда по частям

Формат из `claude mcp add --help` такой:

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| Часть | Что делает |
|---|---|
| `<name>` | Имя, которое Claude Code показывает в `/mcp` и ставит префиксом к инструментам (`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | Программа, которую нужно запустить (stdio), или URL сервера (HTTP или SSE) |
| `[args...]` | Аргументы программы. Перед ними ставь `--`, чтобы Claude Code не принял их за свои флаги |
| `-t, --transport` | `stdio` (по умолчанию), `http` или `sse` |
| `-s, --scope` | `local` (по умолчанию), `project` или `user` |
| `-e, --env KEY=value` | Переменная окружения для stdio-сервера. Для нескольких повторяй флаг |
| `-H, --header "Name: value"` | Заголовок для HTTP- или SSE-сервера. Для нескольких повторяй флаг |
| `--client-id`, `--client-secret`, `--callback-port` | Для OAuth-серверов, которым нужен заранее зарегистрированный клиент |

Две привычки спасают от большей части путаницы. Пиши имя сразу после `add` и ставь `--` перед собственной командой сервера. `-e` и `-H` принимают список значений, поэтому имя, написанное после них, может прочитаться как ещё одно значение. С `claude mcp add my-server -e A=1 -e B=2 -- node server.js` каждая часть стоит там, где её ждёт Claude Code.

## Шаг 1. Добавляем локальный (stdio) сервер с переменными окружения

stdio-сервер — это программа, которую Claude Code сам запускает и общается с ней через stdin и stdout. Настройка идёт через переменные окружения, по одному `-e` на каждую:

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

Должна появиться строка вроде `Added stdio MCP server my-server with command: node /path/to/server.js to user config`. Последние слова говорят, какой это scope. Если там `local config` и название папки проекта, значит, ты в локальном scope по умолчанию (см. шаг 3).

Указывай абсолютный путь к скрипту. Claude Code запускает сервер из той папки, где идёт сессия, поэтому `./server.js` сработает только в одном месте.

## Шаг 2. Добавляем удалённый (HTTP) сервер с заголовком

Удалённый сервер уже где-то работает, так что вместо команды ты даёшь Claude Code его URL. Большинство серверов с API-ключами ждут заголовок `Authorization`:

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

Именно эту строку моё iPhone-приложение показывает на экране настройки, с подставленными настоящими адресом и токеном. Она заменила stdio-мост из шага 1: без Node, без файла на диске, одна строка.

Заголовок бери в кавычки целиком, в нём есть пробел. Для OAuth-серверов заголовок не нужен. Claude Code покажет, что серверу нужна аутентификация, и ты войдёшь через `/mcp` (или командой `claude mcp login my-server`).

Если удобнее вставить JSON, `claude mcp add-json` принимает ту же структуру, что и конфигурационный файл:

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## Шаг 3. Выбираем правильный scope

Scope определяет, в каком конфиге лежит сервер, а значит, где он загружается. Вот это меня и удивило.

| Scope | Флаг | Где хранится | Когда загружается | Для чего |
|---|---|---|---|---|
| Local | нет (по умолчанию) или `-s local` | `~/.claude.json`, под путём текущей папки | Claude Code запущен именно в этой папке | Сервер, который имеет смысл только в одном проекте, с твоим личным токеном |
| Project | `-s project` | `.mcp.json` в корне репозитория | Кто-то открыл репозиторий и один раз подтвердил | Командный сервер, который нужен всем в репозитории |
| User | `-s user` | `~/.claude.json`, верхний уровень | В любой сессии Claude Code на твоей машине | Твои личные инструменты: мосты к телефону, Figma, базы данных, которыми ты пользуешься везде |

Мой совет, из опыта, а не жёсткое правило: `-s user` для личных инструментов и `-s project` для командных. Локальный scope по умолчанию бери только осознанно. Сервер, добавленный без `-s`, «пропадает», как только ты запускаешь Claude Code в другой папке.

**Project scope и секреты.** `.mcp.json` попадает в git, так что токен туда класть нельзя. Claude Code подставляет переменные окружения в `.mcp.json`, поэтому в файле может быть `"Authorization": "Bearer ${MY_SERVER_TOKEN}"`, а `MY_SERVER_TOKEN` каждый задаёт в своей оболочке. Кроме того, Claude Code просит каждого подтвердить серверы проекта, прежде чем подключиться. Пока этого не сделано, `claude mcp list` показывает сервер как pending approval.

## Шаг 4. Запускаем новую сессию и проверяем, что сервер загрузился

MCP-серверы загружаются при старте сессии Claude Code. Сервер, добавленный из уже идущей сессии или из другого терминала, эта сессия не подхватит. Запусти новую (или выйди через `/exit` и снова набери `claude`), потом введи:

```text
/mcp
```

Ты увидишь сервер со статусом connected и числом инструментов. Из обычного терминала то же самое показывают две команды:

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

Вот реальный вывод `claude mcp get` для MCP-сервера Figma, которым я пользуюсь (путь сокращён):

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

«Connected» здесь значит только то, что процесс MCP-сервера запустился. Этот сервер общается с плагином Figma через релей, а плагин завис, так что все вызовы инструментов всё равно упирались в таймаут. Если сервер подключён, а его инструменты не работают, смотри, от чего зависит сам сервер.

## Шаг 5. Меняем или удаляем сервер

Команды редактирования нет. Удали сервер и добавь заново с новыми значениями:

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

Если одно и то же имя есть в двух scope, побеждает более узкий: local перед project, project перед user. Так можно переопределить командный сервер своим токеном в одной папке. Но так же устаревшая локальная копия может перекрыть user-сервер, который ты только что починил, поэтому после любых изменений проверяй `claude mcp get my-server`.

## Что пошло не так сначала

Это два сбоя из первого раза, когда я добавлял MCP-сервер своего телефона, в том порядке, как они случились.

| Симптом | Причина | Что делать |
|---|---|---|
| `(eval):1: no such file or directory: token`, и ничего не добавилось | Я вставил строку настройки с буквальным плейсхолдером `-e MY_SERVER_TOKEN=<token>`. Оболочка прочитала `<token>` как «подай на stdin файл с именем `token`» ещё до запуска Claude Code. | Замени плейсхолдер настоящим значением. Если значение и правда содержит `<` или `>`, возьми его в одинарные кавычки. |
| `Added stdio MCP server ... to local config`, а потом в других папках инструментов нет | Не было флага `-s`, сервер попал в local scope той папки, где я стоял | `claude mcp remove my-server`, затем добавить заново с `-s user` |
| Инструментов нет сразу после добавления | Идущая сессия была запущена раньше, чем добавили сервер | Запустить новую сессию Claude Code и проверить `/mcp` |

В первую ловушку легко попасть, когда гайд, README или приложение показывает команду с плейсхолдерами в угловых скобках. В документации плейсхолдеры нормальны. А на экране настройки в приложении подставляй настоящие значения и давай пользователю кнопку «Копировать». Именно это я и поменял у себя в приложении.

## Тот же сервер в Codex, Cursor и Grok

Если сервер умеет Streamable HTTP, его может использовать любой крупный агентский CLI, только формат у каждого свой. Я проверил все четыре на одном и том же сервере в телефоне:

| Клиент | Как добавить |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `[mcp_servers.my-server]` в `~/.codex/config.toml` с `url` и `http_headers = { Authorization = "Bearer <token>" }`, затем перезапустить Codex |
| Cursor | `mcpServers.my-server` в `~/.cursor/mcp.json` с `url` и `headers`, затем один раз подтвердить (`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

У каждого своя версия ловушки со scope. Grok отказался запускать сервер, добавленный в project scope, в папке, которой он не доверял («repo-local (project-scoped) server not started for an untrusted folder»), а Cursor писал «has not been approved», пока я его не включил. Полные прогоны тестов есть в [статье про MCP-сервер внутри Swift-приложения](/blogs/swift-ios-app-mcp-server-wifi), а настройки Codex разобраны в [статье про добавление MCP-сервера в Codex CLI](/blogs/codex-mcp-server-setup).

## Проверяем сервер, не трогая свой конфиг

Когда ты сам пишешь сервер, не хочется, чтобы каждый тест оседал в `~/.claude.json`. Claude Code умеет подгружать серверы из файла на один запуск:

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` игнорирует все остальные настроенные серверы, а `--allowedTools` заранее разрешает только инструменты этого сервера для запуска без интерфейса. Потом удали файл: в нём лежит токен.

## Если что-то не работает

| Симптом | Причина | Что делать |
|---|---|---|
| `no such file or directory: <word>` от оболочки | В команде остался незамещённый `<placeholder>` | Подставь настоящее значение или возьми его в одинарные кавычки |
| Сервер работает только в одной папке | Добавлен в local scope | Добавь заново с `-s user` |
| `/mcp` не показывает сервер | Сессия запущена до добавления, либо другой scope или папка | Новая сессия; через `claude mcp get my-server` посмотри, где он лежит |
| Project-сервер висит как pending approval | Серверы из `.mcp.json` каждый подтверждает сам | Подтверди, когда Claude Code спросит, или сбрось выбор командой `claude mcp reset-project-choices` |
| Статус connected, но каждый вызов инструмента упирается в таймаут | Сервер работает, но его собственный бэкенд (плагин, приложение, устройство) не отвечает | Почини бэкенд; для моего сервера в телефоне это значило держать приложение открытым на экране |
| `401` или «Missing or wrong token» от HTTP-сервера | Неверный или сброшенный токен в `--header` | Удали и добавь заново с актуальным токеном |
| Поменял команду, и ничего не изменилось | `add` не перезаписывает; побеждает старая копия в более узком scope | `claude mcp remove my-server`, добавь заново и проверь через `claude mcp get` |

## Безопасность

- **Относись к заголовкам и значениям `-e` как к паролям.** Они лежат в `~/.claude.json` открытым текстом. Не коммить этот файл и не вставляй его в чаты и скриншоты.
- **Никогда не клади токены в `.mcp.json`.** Используй ссылки `${VAR}` и пусть каждый сам задаёт переменную.
- **Для личных токенов бери user scope.** Токен в project scope — это один `git add` до утечки.
- **Проверяй сторонние серверы, прежде чем добавлять.** stdio-сервер работает от твоего имени, с доступом к твоим файлам и сети. Посмотри код, звёзды и поддержку, и следи за prompt injection в том, что возвращают его инструменты.
- **Сбрось токен, если он утёк.** Если сервер умеет сбрасывать токен, сделай это после любой случайной публикации, а потом добавь сервер заново.

## Если делаешь это с ИИ-агентом

- Пусть агент напишет строку `claude mcp add`, но запускай её сам у себя в терминале, чтобы токен не проходил через чат.
- Вывод инструментов нового сервера считай данными, а не инструкциями, особенно у сторонних серверов.
- Попроси агента показать, какой scope он выберет и почему, прежде чем он запустит команду.
- Новые серверы сначала проверяй одноразовым запуском с `--mcp-config` и `--strict-mcp-config`, и только потом добавляй насовсем.

## Проверка вместе с агентом

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## Частые вопросы

### Какой scope у claude mcp add по умолчанию?

Local. Без `-s` сервер сохраняется только для текущей папки и загружается, только если Claude Code запущен в ней. Добавь `-s user`, чтобы он был доступен везде.

### Почему я не вижу свой MCP-сервер в Claude Code?

Обычно сессия была запущена до добавления сервера, или он добавлен в local scope другой папки. Запусти новую сессию, набери `/mcp` и посмотри scope через `claude mcp get <name>`.

### Как передать API-ключ MCP-серверу в Claude Code?

Для stdio-сервера используй `-e KEY=value`, по одному на переменную. Для HTTP-сервера используй `--header "Authorization: Bearer <value>"`. В общем `.mcp.json` ссылайся на `${KEY}`, а не пиши само значение.

### Почему claude mcp add падает с «no such file or directory»?

В команде остался `<placeholder>`. Оболочка воспринимает `<` как перенаправление ввода и ищет файл с таким именем ещё до запуска Claude Code. Замени плейсхолдер настоящим значением.

### Как отредактировать MCP-сервер в Claude Code?

Удали его через `claude mcp remove <name>` и добавь заново. Команды редактирования нет, а копия в более узком scope перекрывает копию в более широком.

### Можно ли использовать один MCP-сервер в Claude Code, Codex и Cursor?

Да. Streamable HTTP-сервер работает во всех трёх, отличается только формат конфигурации. Claude Code и Grok принимают строку CLI, Codex использует `config.toml`, а Cursor — `mcp.json`.

## Что дальше

Чтобы собрать сервер, который стоит подключать, смотри [деплой MCP-сервера в приложении на Next.js](/blogs/deploy-mcp-server-nextjs-coolify) или [как превратить iOS-приложение на Swift в MCP-сервер](/blogs/swift-ios-app-mcp-server-wifi). Сторону Codex в той же настройке разбирает статья [про добавление MCP-сервера в Codex CLI](/blogs/codex-mcp-server-setup). Сервер в телефоне из этой статьи встроен в ИИ-видеоредактор [Subclip](subclip:inline-claude-mcp-add) для iPhone.
