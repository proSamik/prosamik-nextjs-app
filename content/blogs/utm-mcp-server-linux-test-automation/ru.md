---
title: UTM MCP-сервер для автотестов Linux: проверяем GUI-приложение в Ubuntu-VM
seoTitle: UTM MCP-сервер: автотесты Linux-приложений на Mac
description: Запускаем Ubuntu ARM64 в UTM на Apple Silicon, ставим внутрь MCP-сервер для управления рабочим столом и тестируем Linux GUI-приложение агентом с Mac.
category: Автоматизация тестов в ВМ
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: utm mcp сервер
keywords: [utm mcp, ubuntu в utm, linux в utm на mac, ubuntu на apple silicon, utmctl snapshot, автотесты linux в виртуальной машине]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip — ИИ-видеоредактор, к которому можно подключать MCP-серверы. Запись экрана упавшего прогона в UTM легко превратить в короткий клип для баг-репорта.
rankizzBlurb: Rankizz отслеживает, ранжируются ли твои гайды по UTM и MCP и цитирует ли их ИИ-поиск. Есть веб-приложение, REST API и MCP.
---

После этого гайда ты сможешь загрузить Ubuntu в UTM на маке с Apple Silicon, запустить внутри MCP-сервер для управления рабочим столом и дать агенту на Mac открыть твоё Linux GUI-приложение, пройти по сценарию и сообщить, где pass, а где fail. Гайд именно про UTM. Общую установку сервера и список вариантов MCP для Linux сначала посмотри в [гайде по Linux MCP-серверу](/blogs/linux-mcp-server-ubuntu-desktop-control). Про другие гипервизоры читай в [гайде по виртуальным машинам](/blogs/virtual-machine-mcp-server-linux-test-automation).

Это изучённый гайд, а не история из боя. Команды взяты из документации UTM и README `computer-use-linux`, проверено 17.11.2026. Эту Linux-схему я пока сам не запускал. Зато запускал Windows-версию: гость Windows 11 ARM64 в UTM с Shared Network (адрес вида `192.168.x.x`) и `windows-mcp` на порту 8000. Linux-схема ниже построена по тому же шаблону.

![Схема: на Mac запись linux-vm в Claude Code с bearer-токеном идёт через туннель ssh -N -L на порту 5200. В UTM, на бэкенде QEMU с Shared Network, она попадает в computer-use-linux, который слушает 127.0.0.1:5200. Этот сервер управляет MyApp в сессии Ubuntu on Xorg, под ней гостевые утилиты и Ubuntu 24.04 ARM64. После каждого прогона utmctl восстанавливает снапшот clean-mcp-ready.](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## Коротко

1. Создай в UTM виртуалку Ubuntu 24.04 ARM64 с Shared Network.
2. Поставь `spice-vdagent`, `openssh-server`, `xdotool`, `wmctrl` и `x11-utils`.
3. Войди в сессию "Ubuntu on Xorg".
4. Поставь `@agent-sh/computer-use-linux` и запусти `computer-use-linux mcp --listen 127.0.0.1:5200` с токеном.
5. Сделай снапшот виртуалки через `utmctl`.
6. С Mac пробрось туннель командой `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` и направь клиент на `http://127.0.0.1:5200/mcp`.

## Что решить до создания виртуалки

На Apple Silicon бери образ Ubuntu для ARM64 и виртуализируй его, а не эмулируй x86. Эмуляция в UTM работает, но заметно медленнее, а GUI-тесты и так небыстрые. Если твоё приложение собрано только под x86, сначала протестируй ARM64-сборку.

В UTM два бэкенда. Сравнение по документации UTM и отзывам сообщества:

| Бэкенд | Для чего хорош | Подводные камни |
|---|---|---|
| QEMU | Настройки дисплея, SPICE-инструменты, USB, самый широкий набор функций | Чуть больше настройки |
| Apple Virtualization | Простая настройка, скорость почти как у нативной | UTM помечает как экспериментальный; настройки устройств, специфичные для QEMU, не работают |

Я бы начал с QEMU. На странице UTM про Linux-гостей сказано, что SPICE-агент включает динамическое разрешение на QEMU, а общий буфер обмена на обоих бэкендах. Бенчмарк, который я нашёл, показал похожую скорость загрузки Ubuntu и CPU на обоих бэкендах, но это данные из одной лаборатории, так что считай это лишь намёком.

ISO Ubuntu Desktop для ARM64 отличаются от релиза к релизу. Если для твоего релиза образа нет, обычно берут ISO ARM64 Server и ставят `sudo apt install xfce4`. Есть ли актуальный Desktop ARM64 ISO для каждого релиза, я не проверял.

## Шаг 1. Создаём виртуалку с Ubuntu

Создай виртуалку в UTM, подключи ISO для ARM64, выдай минимум 4 ГБ RAM и 40 ГБ диска и пройди установщик. Имя пользователя возьми одноразовое, например `testuser`. В разделе Network оставь режим Shared Network.

На странице UTM про сеть сказано, что Shared Network даёт хосту направлять трафик напрямую, поэтому гость и хост видят сервисы друг друга. Для новых виртуалок это рекомендуемый режим. Диапазон IP там не указан. На практике гость получает `192.168.x.x`, как и моя Windows-виртуалка.

## Шаг 2. Ставим гостевые инструменты

Внутри гостя поставь SPICE-агент и SSH-сервер:

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent` UTM указывает для общего буфера обмена. `qemu-guest-agent` добавляет синхронизацию времени и поддержку скриптов, а для `utmctl exec` нужен гостевой агент. После этого один раз перезагрузись. Проверь буфер: скопируй текст на Mac и вставь в госте.

## Шаг 3. Выбираем "Ubuntu on Xorg" при входе

Выйди из сессии, нажми на своё имя, затем на шестерёнку и выбери "Ubuntu on Xorg". После этого проверь:

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

В Ubuntu 25.10 и новее сессию GNOME на Xorg убрали, так что в меню шестерёнки её не будет. Бери Ubuntu 24.04 LTS или поставь XFCE и выбери эту сессию.

## Шаг 4. Находим IP виртуалки

Из гостя или с Mac через `utmctl`:

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

Должен появиться адрес вроде `192.168.x.x/24`. В документации UTM `ip-address` описан, но примера вывода нет, так что сверь результат с `ip -br addr`. После перезагрузки адрес может смениться, поэтому зарезервируй его или проверяй заново.

## Шаг 5. Ставим и запускаем MCP-сервер

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Запусти его в терминале внутри сессии рабочего стола, с файлом токена:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

По README эндпоинт называется `/mcp`, а клиент без bearer-токена получает 401. Я слушаю только loopback и пробрасываю туннель вместо `0.0.0.0`, потому что порт отдаёт обычный HTTP без шифрования. Если всё же слушаешь адрес виртуалки, README требует `--allowed-host` для каждого имени клиента.

## Шаг 6. Делаем снапшот перед тестом

В документации UTM по скриптингу описаны такие команды `utmctl`:

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

Делай снапшот, когда сервер уже работает, но агент ещё ничего не трогал. После каждого прогона откатывайся. Если в твоей версии UTM нет `utmctl snapshot`, используй функцию Snapshots в окне UTM или клонируй виртуалку. Поддержка снапшотов у бэкендов разная, этого я не проверял, поэтому один раз протестируй откат, прежде чем на него полагаться.

## Шаг 7. Подключаемся с Mac

Открой туннель с Mac. Настройка SSH описана в [статье про SSH в Linux-виртуалку с Mac](/blogs/ssh-into-linux-vm-from-mac).

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

Ты должен увидеть `401`. На моей Windows-схеме аналогичным подтверждением был ответ `400 Bad Request: Missing session ID`. Затем добавь запись клиента с именем `linux-vm`:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## Шаг 8. Гоняем тест Linux GUI-приложения

Сначала установи своё приложение в госте. Затем вставь этот промпт:

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

Запусти три раза, между прогонами откатывая снапшот. Если результаты разные, нестабилен сам тест, а не агент.

Чтобы сохранить доказательства, можно взять [Subclip](subclip:inline-test-run-clip): в его ИИ-редакторе можно подключать MCP-серверы, и упавший прогон удобно нарезать в короткий клип.

## Если что-то не работает

| Симптом | Причина | Что делать |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | Служба `ssh` не установлена или не запущена | `sudo apt install openssh-server`, затем `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | Неверный IP или виртуалка приостановлена | Снова выполни `ip -br addr` в госте |
| Буфер обмена не синхронизируется | `spice-vdagent` не установлен или не запущен | Установи и перезагрузись |
| Разрешение застряло на маленьком | Динамическому разрешению на QEMU нужен SPICE-агент | Поставь `spice-vdagent`; попробуй видеокарту с GPU-ускорением |
| Нет "Ubuntu on Xorg" в меню шестерёнки | В Ubuntu 25.10+ убрали сессию GNOME на Xorg | Бери 24.04 LTS или XFCE |
| `utmctl exec` не работает | Нет гостевого агента | Поставь `qemu-guest-agent` |
| `401` от curl | Нет bearer-токена | Так и должно быть; клиент обязан его присылать |
| Рабочий стол отображается плохо | Vulkan в UTM для Linux-десктопа не поддерживается | Используй драйвер VirGL, как советует документация UTM |

## Безопасность

Агент может кликать, печатать и читать всё на рабочем столе гостя. Виртуалка здесь песочница, так что пусть ею и остаётся.

- Сначала делай снапшот и откатывай его после каждого прогона.
- Заведи одноразового пользователя. Не храни в госте SSH-ключи, сессии браузера и токены.
- Не включай `COMPUTER_USE_LINUX_ENABLE_SHELL`. Он работает со всеми правами пользователя сервера, а в HTTP-режиме сервер с ним вообще не стартует.
- Держи сервер в госте на loopback и заходи через туннель. Никогда не пробрасывай порт на роутер или в локальную сеть.
- Общие папки и синхронизация буфера обмена размывают границу. Отключи общие каталоги, которые тебе не нужны.

## Частые вопросы

### Есть ли в UTM свой MCP-сервер?
Сам UTM его не поставляет. Ты запускаешь MCP-сервер для управления рабочим столом, например `computer-use-linux`, внутри Linux-гостя и подключаешься к нему с Mac. Запуск, остановку и снапшоты с хоста делает `utmctl`.

### Что выбрать для Ubuntu: QEMU или Apple Virtualization?
Начни с QEMU: там SPICE-инструменты и больше настроек дисплея. Apple Virtualization проще и быстрая, но UTM помечает её как экспериментальную, а настройки, специфичные для QEMU, в ней не работают.

### Какой IP будет у виртуалки с Ubuntu?
В Shared Network обычно `192.168.x.x`. Проверь командой `ip -br addr` в госте или `utmctl ip-address`.

### Можно ли запускать x86-приложения для Linux на маке с Apple Silicon?
UTM умеет эмулировать x86, но это медленнее. Лучше взять ARM64-гостя и ARM64-сборку своего приложения.

### Как сбросить виртуалку между прогонами тестов?
Создай снапшот или клон и откатывайся через `utmctl snapshot restore`. Один раз проверь откат, прежде чем на него полагаться.

## Что дальше

Прочитай [гайд по Linux MCP-серверу](/blogs/linux-mcp-server-ubuntu-desktop-control), чтобы выбрать сервер, и [гайд по виртуальным машинам](/blogs/virtual-machine-mcp-server-linux-test-automation), чтобы продумать тесты. Та же схема для Windows описана в [UTM MCP-сервер для автотестов Windows](/blogs/utm-mcp-server-windows-test-automation), а для macOS в [UTM MCP-сервер для автотестов macOS](/blogs/utm-mcp-server-macos-test-automation).

Чтобы узнать, ранжируется ли такой гайд и цитируют ли его в ответах ИИ, используй [Rankizz](rankizz:inline-guide-tracking): он отслеживает ключевые слова и цитирования в ИИ-поиске.
