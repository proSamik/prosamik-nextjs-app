---
title: Как настроить Linux MCP-сервер и управлять рабочим столом Ubuntu
seoTitle: Linux MCP-сервер для рабочего стола Ubuntu
description: Ставим MCP-сервер для управления рабочим столом Linux на Ubuntu, сравниваем реальные варианты, берём X11 вместо Wayland и подключаемся с Mac через SSH-туннель.
category: MCP-серверы
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: linux mcp server
keywords: [linux mcp, ubuntu mcp сервер, mcp сервер для рабочего стола linux, computer use linux, linux computer use mcp, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip — ИИ-редактор видео, к которому можно подключить MCP-серверы. Так ты смонтируешь понятный ролик, где агент работает на твоём Linux-десктопе, для баг-репорта или демо.
rankizzBlurb: Rankizz отслеживает позиции по ключевым словам и цитирование в ИИ-поиске через веб-приложение, REST API и MCP. Так ты проверишь, находят ли такой гайд.
---

К концу этого гайда на твоём рабочем столе Ubuntu будет работать MCP-сервер, через который ИИ-агент делает скриншоты, читает дерево доступности, кликает, печатает и переключает окна. Ещё ты узнаешь, как безопасно подключаться к нему с Mac. Гайд для тех, кто уже управляет Windows или macOS через агента и хочет то же самое на Linux.

Скажу честно. Это гайд по результатам исследования. Команды взяты из README и документации проектов, проверены 2026-11-17. Именно этот Linux-сетап я пока сам не запускал. Версию для Windows я запускал (гостевая Windows 11 ARM64 в UTM, `windows-mcp` по HTTP на порту 8000), и схема для Linux та же: агент на Mac, MCP-сервер внутри машины, которой ты управляешь. Там, где я не смог что-то проверить в первоисточнике, я так и пишу.

![Схема: на Mac в Claude Code есть запись linux-vm для http://127.0.0.1:5200/mcp с bearer-токеном. Туннель ssh -N -L 5200 доходит до computer-use-linux mcp --listen 127.0.0.1:5200, запущенного в сессии рабочего стола Ubuntu on Xorg. Сервер читает дерево доступности AT-SPI и через xdotool, wmctrl и xprop управляет вводом и окнами, чтобы делать скриншоты, кликать и печатать в приложениях. Запрос без токена получает 401, и это доказывает, что туннель работает. Wayland требует больше настройки, поэтому начни с X11.](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## Quick answer

Самый короткий задокументированный путь: `computer-use-linux` в X11-сессии Ubuntu, который слушает localhost, и доступ к нему через SSH-туннель.

1. Войди в Ubuntu 24.04 с сессией "Ubuntu on Xorg" (или используй XFCE).
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. Создай файл с токеном и запусти `computer-use-linux mcp --listen 127.0.0.1:5200` внутри сессии рабочего стола.
5. С Mac: `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`
6. Добавь `http://127.0.0.1:5200/mcp` в свой MCP-клиент с bearer-токеном.

## Что такое MCP-сервер для управления рабочим столом Linux

MCP-сервер для управления рабочим столом даёт агенту те же средства ввода, что и человеку: экран, мышь, клавиатуру и окна. Это не то же самое, что shell- или SSH-MCP-сервер: тот выполняет команды, но не видит GUI-приложение и не может в нём кликнуть. Для тестирования GUI-приложения на Linux нужен первый тип. Чтобы ставить пакеты и читать логи, хватит второго, а ещё можно использовать оба сразу.

Большинство Linux-серверов построены на трёх слоях. AT-SPI даёт структурированное дерево кнопок и полей. X11-утилиты вроде `xdotool` и `wmctrl` отправляют ввод и управляют окнами. Отдельный путь для скриншотов снимает пиксели.

## Реальные варианты

Каждый из них я сверил со страницей проекта. Столбец Transport важен, потому что твой агент работает на другой машине.

| Сервер | Поддержка Linux | Transport | Заметки |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME, KDE, Hyprland, niri, COSMIC, i3, Sway, обычный X11 | по умолчанию stdio; HTTP через `--listen` | Rust, MIT, есть на npm и crates.io. X11 работает, но это не основная цель |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | Linux X11 через AT-SPI2, X11, XTest; также macOS и Windows | только stdio (по документации) | MIT. Linux-бинарник собираешь из исходников на Go. В README предупреждают: используй одноразовую VM |
| gui-user (Yaskawa-Global) | X11 через AT-SPI2 и xdotool | не проверял | Есть в списке Glama; мной не проверен |
| desktop-mcp | Одноимённый пакет на PyPI, похоже, только для Windows | n/a | Подтвердить Linux-сборку не смог, поэтому убрал |

Если тебе попадались `desktop-mcp` или `linux-computer-use` в других обзорах, считай их непроверенными. Страниц проектов, которые я мог бы подтвердить для Linux-десктопа, я не нашёл.

## Сначала X11, а не Wayland

X11 проще для первого запуска: `xdotool`, `wmctrl` и XTest кликают и печатают без запроса разрешения. В Wayland приложению по умолчанию нельзя отправлять ввод в чужие окна. `computer-use-linux` решает это через `/dev/uinput`, портал RemoteDesktop или расширение GNOME Shell, а это больше настройки и перелогин.

Есть подвох. В Ubuntu 25.10 и новее убрали сессию GNOME Xorg, поэтому пункта "Ubuntu on Xorg" на экране входа нет. Ubuntu 22.04 и 24.04 это не касается. Если у тебя более новый релиз, поставь Xubuntu или добавь XFCE (`sudo apt install xfce4`) и выбери эту сессию.

## Шаг 1: Получи сессию рабочего стола на X11

Нужна залогиненная графическая сессия, а не просто shell. В Ubuntu 24.04 выйди из системы, нажми на своё имя, затем на значок шестерёнки и выбери "Ubuntu on Xorg". Проверь:

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

Ты должен увидеть `x11` и что-то вроде `:0`. Если видишь `wayland`, сессия не та.

На машине без монитора сессии ещё нет. Как поднять XFCE с xrdp или виртуальный дисплей, смотри в [гайде по MCP-серверу для виртуальной машины](/blogs/virtual-machine-mcp-server-linux-test-automation).

## Шаг 2: Установи сервер и X11-утилиты

Поставь утилиты, которые README проекта называет для X11 (`xdotool` для ввода, `wmctrl` и `xprop` для окон). `xprop` идёт в пакете `x11-utils`.

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

Ты должен увидеть список подкоманд, среди них `mcp`, `doctor` и `setup`. Готовым бинарникам нужна glibc 2.28 или новее, а в Ubuntu 22.04 и 24.04 она есть. Есть ли готовый ARM64-бинарник для каждого релиза, не проверено. Если npm его не находит, `cargo install computer-use-linux` соберёт из исходников.

В одном из прежних ответов чат-бота ещё советовали `scrot`, `imagemagick` и `zenity`. В README, который я читал, они не названы обязательными, поэтому в базовую установку я их не включил.

## Шаг 3: Запусти проверку готовности

Запускай внутри сессии рабочего стола, от того же пользователя, который залогинен:

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

По документации, `can_register_mcp_tools`, `can_build_accessibility_tree`, `can_send_development_input` и `can_query_windows` должны быть `true`, а `blockers` пустым. Команда `doctor` не делает скриншот, поэтому путь для скриншотов может показываться как `unverified`, пока агент не снимет первый.

## Шаг 4: Запусти сервер так, чтобы Mac до него достучался

`computer-use-linux` по умолчанию работает через stdio. Для удалённого агента запусти его HTTP-режим на loopback с токеном:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Судя по README, эндпоинт — `/mcp`, клиенты шлют `Authorization: Bearer <token>`, а при отсутствующем или неверном токене сервер отвечает 401. Если слушать не loopback, а, например, `0.0.0.0`, нужен ещё `--allowed-host NAME` для каждого имени хоста клиента. HTTP-режим не стартует, если задана `COMPUTER_USE_LINUX_ENABLE_SHELL=1`. Порт работает по обычному HTTP, поэтому держи его на loopback и ходи через туннель.

Запускай из терминала внутри сессии рабочего стола. Серверу нужны D-Bus и AT-SPI этой сессии, а при голом SSH-логине их нет.

## Шаг 5: Подключись с Mac

Есть три маршрута. Перечисляю в порядке, в котором я бы их пробовал.

1. **SSH-туннель до HTTP-сервера (только документированные части).** Оставь привязку к `127.0.0.1` и пробрось порт. См. [SSH в Linux-VM с Mac](/blogs/ssh-into-linux-vm-from-mac).
2. **Прямой HTTP в частной сети.** Привяжись к адресу VM, добавь `--allowed-host` и токен. Так устроен мой сетап на Windows: Mac ходил на `http://<vm-ip>:8000/mcp`.
3. **stdio через SSH или мост.** Для серверов только со stdio, вроде Hybrid Computer Use, возможен запуск вида `ssh user@host computer-use-linux mcp` или мост вроде `supergateway` либо `mcp-proxy`. У `supergateway` в документации указано `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` с эндпоинтом `/mcp`. У `mcp-proxy` — `mcp-proxy --port=8080 -- <cmd>`, по умолчанию он слушает `127.0.0.1`. Проверить, что хоть один из них работает с сервером управления десктопом, я не смог. Запуск stdio через SSH тоже не проверен, и ему нужно передать ещё `DISPLAY`, `DBUS_SESSION_BUS_ADDRESS` и `XDG_RUNTIME_DIR`.

Для маршрута 1 открой туннель на Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

Затем проверь. Голый запрос без токена должен отклоняться:

```bash
curl -i http://127.0.0.1:5200/mcp
```

По README ты должен увидеть `401`. На Windows та же проверка возвращала `400 Bad Request: Missing session ID`. В обоих случаях быстрая HTTP-ошибка значит, что Mac до сервера дошёл.

## Шаг 6: Подключи агента на Mac

В Claude Code добавь сервер по HTTP с заголовком токена:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

Другие клиенты принимают те же два значения: URL и bearer-заголовок. Запись я назвал `linux-vm`, как свою запись `windows-vm`.

## Проверь с агентом

Вставь это агенту. Запускай только на снапшоте одноразовой машины.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

Ещё сервер даёт `list_windows`, `click`, `type_text`, `press_key` и `perform_action`. Учти: `get_app_state` нужно вызывать первым в каждом ходе, как сказано в инструкциях самого сервера.

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| `401` от curl | Нет bearer-токена | Так и должно быть. Отправляй `Authorization: Bearer <token>` из клиента |
| `403` от сервера | Хост не разрешён или есть заголовок `Origin` | Добавь `--allowed-host NAME`; браузерные клиенты не поддерживаются |
| `404 Session not found` | Простаивающая сессия истекла через час | Заново инициализируй MCP-сессию |
| `doctor` показывает blockers | Нет AT-SPI или D-Bus, либо не та сессия | Запусти `computer-use-linux setup`, стартуй из сессии рабочего стола |
| Сервер не стартует в HTTP-режиме | Задана `COMPUTER_USE_LINUX_ENABLE_SHELL=1` | Сними её или используй stdio |
| `can_query_windows` false в GNOME Wayland | Нет расширения Shell | Запусти `computer-use-linux setup-window-targeting`, перелогинься или перейди на Xorg |
| Клик по элементу отклонён | Устаревший `snapshot_id` | Снова вызови `get_app_state` и используй новый ID |

## Безопасность

Сервер управления десктопом умеет кликать, печатать, читать файлы, видимые на экране, и, если включено, выполнять shell-команды. Считай эту машину одноразовой.

- Заведи отдельного одноразового пользователя Ubuntu и снапшот или клон, к которому можно откатиться.
- Не держи на ней SSH-ключи, браузерные сессии и API-токены.
- Оставь `run_shell` выключенным. Он работает со всеми правами пользователя сервера.
- Слушай `127.0.0.1`, используй bearer-токен и ходи через туннель. Никогда не открывай порт в интернет или на роутере.
- В README у Hybrid Computer Use от Microsoft сказано, что недоверенные задачи нужно запускать на выделенном рабочем столе или в одноразовой VM.

Чтобы записать прогон для баг-репорта, подойдёт [Subclip](subclip:inline-agent-run-clip): это ИИ-редактор видео, к которому можно подключить MCP-серверы. Удобно превратить запись экрана с агентом в короткий ролик.

## Частые вопросы

### Есть ли MCP-сервер для Linux?
Да. `computer-use-linux` и Hybrid Computer Use от Microsoft умеют управлять рабочим столом Linux. Есть и shell- и SSH-MCP-серверы, но GUI они не видят и кликать в нём не могут.

### Работает ли Linux MCP-сервер в Wayland?
`computer-use-linux` поддерживает несколько Wayland-десктопов, но ввод идёт через `/dev/uinput`, портал или расширение GNOME Shell. В X11 настройки меньше, так что начни с него.

### Может ли агент на Mac использовать MCP-сервер, который поддерживает только stdio?
В принципе да: запустить его по SSH или обернуть мостом stdio-to-HTTP. Для сервера управления десктопом я этот путь не проверял. `computer-use-linux` обходит проблему своим HTTP-режимом через `--listen`.

### Что выбрать: computer-use-linux или Hybrid Computer Use?
Бери `computer-use-linux`, если нужны установка пакетом и удалённый HTTP-режим. Бери Hybrid Computer Use, если нужен один MCP-сервер для Linux, macOS и Windows и тебя устраивает сборка из исходников для локального stdio.

### Нужна ли VM?
Нет. Подойдёт отдельная машина с Ubuntu, лишь бы в ней была графическая сессия. VM просто упрощает снапшоты.

## Что дальше

Если твоя Linux-машина — гость в UTM, иди по [гайду для UTM](/blogs/utm-mcp-server-linux-test-automation). Для тестового сетапа, не привязанного к гипервизору, прочитай [гайд по виртуальной машине](/blogs/virtual-machine-mcp-server-linux-test-automation). Аналог для Windows — [Windows MCP server for Mac](/blogs/windows-mcp-server-for-mac-utm-vm), для macOS — [macOS MCP server computer use](/blogs/macos-mcp-server-computer-use).

Если публикуешь такой гайд сам, [Rankizz](rankizz:inline-guide-tracking) покажет, в топе ли он и цитируют ли его в ИИ-поиске.
