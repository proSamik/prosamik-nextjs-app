---
title: Как поднять Windows MCP-сервер на Mac (виртуалка Windows 11 в UTM)
seoTitle: Windows MCP-сервер на Mac: настройка в UTM
description: Превращаем виртуалку Windows 11 ARM в UTM в Windows MCP-сервер, которым агент на Mac управляет по HTTP. Команды, ошибки сборки и их решения.
category: MCP-серверы
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp сервер
keywords: [windows mcp, windows mcp server, mcp сервер для windows, utm windows виртуальная машина, windows-mcp mac, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip — ИИ-редактор видео, который подключается к MCP-серверам: запись тестового прогона агента на твоей Windows-виртуалке можно превратить в короткий клип с упавшим шагом.
rankizzBlurb: Rankizz через веб-приложение, REST API и MCP-сервер показывает, ранжируются ли твои опубликованные гайды и цитирует ли их ИИ-поиск.
---

К концу этого гайда агент на твоём Mac (я использую Claude Code) сможет делать скриншоты виртуалки с Windows 11 в UTM, кликать, печатать и запускать там приложения, а сервер будет сам стартовать при входе в Windows. Тебе нужны Mac, UTM с уже установленной Windows 11 и минут двадцать. Ниже тот путь, который прошёл я, включая две ошибки сборки, на которые ушла почти всё время.

Windows MCP-сервер — это программа, которая работает внутри Windows и отдаёт действия на рабочем столе как MCP-инструменты. Агент никогда не трогает Windows напрямую. Он вызывает по сети инструменты вроде `Screenshot`, `Click` и `Type`, а сервер их выполняет. Я использовал [Windows-MCP](https://github.com/CursorTouch/Windows-MCP) — проект с открытым кодом.

![Схема: на Mac запись windows-vm в Claude Code отправляет HTTP на порт 8000 /mcp. Внутри ВМ Windows 11 ARM в UTM запрос проходит правило Windows Firewall для TCP 8000 и попадает в windows-mcp serve, который управляет рабочим столом Windows. Задача планировщика windows-mcp-server запускает сервер при входе в систему. Проверка curl с ответом 400 Missing session ID показывает, что Mac до него достучался.](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## Если коротко

В виртуалке с Windows, по порядку:

1. Поставь в UTM сетевой режим Shared Network и запусти Windows.
2. Установи uv: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`, затем открой новый PowerShell.
3. Запусти сервер: `uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. Открой порт 8000 в файрволе (PowerShell от имени администратора).
5. Узнай IP виртуалки через `ipconfig` и выполни на Mac `curl -v http://<ip>:8000/mcp`. Ответ `400 Bad Request: Missing session ID` значит, что всё работает.
6. Добавь `http://<ip>:8000/mcp` в агент на Mac как HTTP MCP-сервер.
7. Выполни `windows-mcp install`, чтобы сервер стартовал при входе.

Прочитай раздел «Безопасность» до шага 3. У этого сервера нет аутентификации.

## На чём я это запускал

| Что | Значение |
|---|---|
| Хост | MacBook, macOS |
| Гипервизор | UTM, сетевой режим Shared Network |
| Гость | Windows 11 ARM64 |
| IP гостя | Адрес из диапазона `192.168.x.x` (свой узнаешь через `ipconfig`) |
| uv | 0.13.9, установлен официальным установщиком для PowerShell |
| windows-mcp | 0.8.9 (зависит от fastmcp) |
| Агент на Mac | Claude Code, сервер добавлен под именем `windows-vm` |

В апстриме сказано, что Windows-MCP требует Python 3.14 или новее. У меня он работал на Python 3.12 через uv, так что считай это требование рекомендацией, а не жёстким минимумом на ARM64. На x86-Windows результат может быть другим.

## Шаг 1: переключи UTM на Shared Network

Нужен именно режим Shared Network. По документации UTM, хост маршрутизирует трафик, а гость делит сеть с Mac, поэтому они видят друг друга без лишней настройки. Открой настройки виртуалки в UTM, зайди в Network, выбери Shared Network и запусти Windows. У меня уже стояло так, я ничего не менял. Остальные режимы и когда их выбирать — в [статье про автоматизацию тестов в UTM](/blogs/utm-mcp-server-windows-test-automation).

## Шаг 2: установи uv в Windows

На моей виртуалке не было `pip`, поэтому `pip install uv` упал с ошибкой `The term 'pip' is not recognized`. Он и не нужен. Запусти официальный установщик в PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Вот что я увидел в выводе:

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

После этого открой новое окно PowerShell. Если не получается, добавь uv в PATH для текущего окна:

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## Шаг 3: запусти сервер (и обойди ошибки сборки на ARM64)

Простая команда из README, `uvx windows-mcp serve`, на моей виртуалке не сработала. uv выбрал Python 3.15, не нашёл готового пакета `pyyaml` для Windows ARM64 и попробовал собрать его сам:

```text
Microsoft Visual C++ 14.0 or greater is required
```

Фиксация Python 3.12 решила проблему с `pyyaml`, но дальше упал `cryptography` 50.0.2. Ему нужны Rust и линкер MSVC, которых в свежей Windows нет (нет `link.exe`). Я пробовал поставить Visual Studio Build Tools через winget. Поставился только лаунчер, без C++-компонента, так что линкера по-прежнему не было. На этом я остановился. Помогло другое: сказать uv вообще не собирать `cryptography`, а взять готовый пакет:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

Окно оставь открытым. `--host 0.0.0.0` заставляет сервер слушать все интерфейсы, а Mac это нужно. `--allow-insecure-remote` — флаг, без которого моя версия не давала слушать нелокальный адрес без аутентификации. В README апстрима его нет, там описан `--auth-key`. См. «Безопасность».

## Шаг 4: открой порт 8000 в файрволе Windows

Если Mac не может подключиться, открой порт. В PowerShell от имени администратора:

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## Шаг 5: проверь с Mac

Возьми IP гостя из `ipconfig` в Windows (строка IPv4). В UTM Shared Network у меня он был из диапазона `192.168.x.x`. Затем на Mac:

```bash
curl -v http://<vm-ip>:8000/mcp
```

Ожидаемый вывод (сокращённо):

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

Эта ошибка — хорошая новость. Обычный GET не является корректным MCP-запросом, поэтому сервер его отклоняет, а значит, Mac до него достучался. Если вместо этого `curl` зависает, сервер не запущен или его блокирует файрвол. См. «Если что-то не работает».

## Шаг 6: подключи агент на Mac

Добавь виртуалку как HTTP MCP-сервер. В Claude Code, по документации Claude Code:

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

Или в `.mcp.json`:

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

В других клиентах ключ для транспорта называется иначе, но важен именно URL. Выполни `/mcp` в Claude Code, чтобы увидеть, подключён ли сервер.

### Какие инструменты получает агент

В README апстрима перечислено 21 инструмент, среди них `Click`, `Type`, `Scroll`, `Shortcut`, `Screenshot`, `Snapshot`, `App`, `PowerShell`, `FileSystem`, `Clipboard`, `Process` и `Registry`. `Snapshot` возвращает описание интерфейса, с которым агент может работать. Опасные из них — `PowerShell` и `Registry`. По README список можно ограничить флагом `--exclude-tools`. Сам я этот флаг не запускал.

## Шаг 7: автозапуск при входе

Мне не хотелось держать открытое окно PowerShell вечно. В Windows-MCP есть команда `install`, которая создаёт пользовательскую запланированную задачу `windows-mcp-server`. Я выполнил:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

В первой попытке я добавил `--allow-insecure-remote`, и `install` этот флаг отклонил, так что не указывай его. Без него всё заработало, а проверка через curl вернула тот же ответ 400. Команда создала:

- запланированную задачу `windows-mcp-server`
- обёртку `C:\Users\<user>\.windows-mcp\start-server.cmd`
- логи `server.log` и `server.error.log` в той же папке

Проверка и управление:

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

Чтобы удалить, запусти то же самое `uvx ... windows-mcp uninstall`. Задача, которая стартует при входе, запускается только после того, как кто-то вошёл в систему, поэтому для тестовой виртуалки без присмотра нужно ещё и автоматический вход в Windows. Я это не настраивал.

## Если что-то не работает

| Что видишь | Причина | Решение |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Python и pip не установлены | Пропусти pip. Используй установщик uv для PowerShell. |
| `uv` не находится сразу после установки | Установщик поменял PATH, а открытая оболочка его не перечитала | Открой новый PowerShell или задай `$env:Path`, как показано выше. |
| `Microsoft Visual C++ 14.0 or greater is required` при сборке `pyyaml` | uv выбрал Python 3.15, для которого нет готового пакета под ARM64 | Добавь `--python 3.12`. |
| Сборка падает на `cryptography` 50.0.2, maturin, нет `link.exe` | В Windows нет тулчейна Rust или MSVC | Добавь `--no-build-package cryptography`. |
| `curl` с Mac зависает | Сервер не запущен или порт 8000 закрыт | Проверь окно сервера, затем добавь правило файрвола. |
| `400 Bad Request: Missing session ID` | Это не ошибка. Обычный GET не является корректным MCP-вызовом | Подключайся MCP-клиентом. |
| `install` отклоняет `--allow-insecure-remote` | В моей версии флаг работает только для `serve` | Убери его из команды `install`. |

## Безопасность

`--allow-insecure-remote` значит, что любой, кто достучится до порта 8000, управляет виртуалкой без пароля. Это клики, ввод текста, чтение экрана и, если инструмент включён, запуск PowerShell. Относись к этому так, будто оставил открытым удалённый рабочий стол.

Что делаю я и что советую:

- Держи виртуалку в UTM Shared Network. Не пробрасывай порт 8000 через роутер или туннель.
- Заведи одноразового пользователя Windows без личных аккаунтов, сессий в браузере и секретов.
- Делай снапшот UTM перед каждым запуском агента, чтобы можно было откатиться.
- В апстриме описаны `--auth-key` (bearer-токен), `--ip-allowlist`, `--tools` и `--exclude-tools`. Это сведения из README. Я их не запускал, так что проверь, прежде чем на них полагаться. Учти, что в README для `install` флага аутентификации нет.
- Чтобы остановить: `Stop-ScheduledTask -TaskName "windows-mcp-server"` или `windows-mcp uninstall`, а правило файрвола удали через `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"`.

## Проверь с агентом

Вставь это в агент на Mac, когда сервер подключён. Подставь настоящее имя приложения и используй снапшот, к которому можно откатиться.

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

Если прогон упал, запись экрана с упавшим шагом сэкономит кучу объяснений. [Subclip](subclip:inline-test-recording) — ИИ-редактор видео, который подключается к MCP-серверам, так что клип можно сократить, не выходя из рабочего процесса с агентом.

## Частые вопросы

### Что такое Windows MCP-сервер?

Это программа, которая работает в Windows и отдаёт действия на рабочем столе (скриншоты, клики, ввод текста, запуск приложений) как MCP-инструменты. Агент на другой машине вызывает их через stdio или HTTP.

### Можно ли запустить его на Mac без виртуалки?

Нет. Он управляет рабочим столом Windows, на котором запущен, поэтому ему нужна Windows. На Apple Silicon это значит виртуалка вроде UTM или отдельный компьютер с Windows.

### Нужно ли ставить Python?

Мне не пришлось. uv сам скачал Python 3.12, когда я передал `--python 3.12`. Ни Python, ни pip я не ставил.

### Почему сервер не собрался на моей ARM64-виртуалке?

Для некоторых зависимостей (у меня это `pyyaml` и `cryptography`) не было готового пакета под Windows ARM64 для версии Python, которую выбрал uv, и он пытался собрать их без C++-тулчейна. Зафиксируй Python 3.12 и используй `--no-build-package cryptography`.

### Безопасен ли `--allow-insecure-remote`?

Только в изолированной сети с одноразовой виртуалкой. Он отключает аутентификацию. Если нужна защита, используй `--auth-key` и сначала проверь, что он работает.

## Что дальше

В UTM есть сетевые режимы, снапшоты и управление из командной строки, и всё это становится важным, когда тесты идут по расписанию. Об этом — в статье [как использовать UTM MCP-сервер для автоматизации тестов в Windows](/blogs/utm-mcp-server-windows-test-automation). Чтобы перезапускать сервер и читать его логи, не открывая окно виртуалки, настрой [SSH в виртуалку с Windows](/blogs/ssh-into-windows-vm-from-mac). То же самое для других гостей: [macOS](/blogs/macos-mcp-server-computer-use) и [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
