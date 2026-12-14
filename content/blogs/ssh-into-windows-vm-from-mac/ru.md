---
title: Как зайти по SSH в виртуалку с Windows с Mac (OpenSSH Server на Windows 11)
seoTitle: SSH в Windows-виртуалку с Mac: OpenSSH Server
description: Ставим OpenSSH Server на Windows 11, разбираем зависшую установку и ключи для админа, а потом по SSH с Mac перезапускаем MCP-сервер и читаем логи.
category: Удалённый доступ
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: ssh в windows с mac
keywords: [ssh в windows с mac, openssh server windows 11, administrators_authorized_keys, ssh windows виртуальная машина, scp windows mac, sshd service not found]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip — это ИИ-видеоредактор, к которому можно подключать MCP-серверы. Удобно, если из записи удалённой отладки хочешь сделать короткий разбор.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды и цитирует ли их ИИ-поиск, через веб-приложение, REST API и MCP-сервер.
---

Этот гайд проведёт тебя из терминала на Mac в виртуалку с Windows 11 по SSH, с входом по ключу. Так ты сможешь перезапускать MCP-сервер на Windows и читать его логи, не открывая окно виртуалки. Нужна виртуалка с Windows 11, до которой достаёт Mac (у меня это UTM-виртуалка в стандартной Shared Network с адресом `192.168.x.x`), и PowerShell от имени администратора внутри неё. Сразу скажу честно, где я застрял: на моей виртуалке установка OpenSSH Server зависла, и по моим заметкам до конца она так и не дошла. Поэтому в разделе про установку я привожу шаги из документации, а следом идёт раздел про решение именно этой проблемы. Команды взяты из документации Microsoft по OpenSSH.

![Схема: на Mac ключ ed25519 и запись winvm в ~/.ssh/config позволяют ssh winvm подключиться к порту 22. В ВМ Windows 11 правило брандмауэра OpenSSH-Server-In-TCP пропускает соединение к службе sshd, а она открывает PowerShell как оболочку по умолчанию, чтобы перезапустить задачу windows-mcp-server и прочитать server.log. Публичный ключ для администратора кладётся в administrators_authorized_keys, для обычного пользователя в его authorized_keys.](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## Коротко

1. В PowerShell от администратора на Windows: `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`
2. `Start-Service sshd`, затем `Set-Service -Name sshd -StartupType 'Automatic'`
3. Проверь, что правило файрвола `OpenSSH-Server-In-TCP` есть (обычно его создаёт сама установка).
4. На Mac: `ssh <windows-user>@<vm-ip>`, подтверди ключ хоста, введи пароль.
5. Переходи на вход по ключу. Для учётки администратора публичный ключ кладётся в `C:\ProgramData\ssh\administrators_authorized_keys`, а права на файл нужно ужесточить через `icacls`.
6. Добавь запись в `~/.ssh/config`, чтобы хватало `ssh winvm`.

## Окружение

| Что | Значение |
|---|---|
| Хост | MacBook, macOS, встроенный клиент OpenSSH |
| Гость | Windows 11 ARM64 в UTM, Shared Network (адрес `192.168.x.x`) |
| OpenSSH в Windows | Feature on Demand `OpenSSH.Server~~~~0.0.1.0` |
| MCP-сервер | windows-mcp, запланированная задача `windows-mcp-server` |

## Шаг 1: Проверь, что уже установлено

Сначала посмотри, не стоит ли OpenSSH Server уже. В PowerShell с правами администратора:

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

На моей виртуалке вышло вот что: клиент установлен, сервера нет.

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## Шаг 2: Установи OpenSSH Server

Сервер ставится как компонент Windows (capability). В документации Microsoft дана такая команда:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

Ожидаемый вывод по документации:

```text
Path          :
Online        : True
RestartNeeded : False
```

На моей виртуалке эта команда долго висела на индикаторе прогресса. Компонент скачивается через Windows Update, так что он может и зависнуть. Через интерфейс это **Параметры, затем Система, затем Дополнительные компоненты, затем Просмотреть компоненты, затем OpenSSH Server, затем Добавить** (в документации Microsoft для Windows 11 в поиске фигурирует "Optional Features"). Если у тебя тоже зависло, переходи к разделу «Если что-то не работает». Не двигайся дальше, пока проверка из шага 1 не покажет `Installed`.

## Шаг 3: Запусти sshd и открой файрвол

Если запустить службу до установки компонента, будет ошибка. Я выполнил `Start-Service sshd` слишком рано и получил вот это, а это значит лишь то, что установка ещё не закончилась:

```text
Cannot find any service with service name 'sshd'
```

Когда установка прошла, выполни команды из документации Microsoft:

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

По документации, при установке сервера это правило для порта 22 создаётся автоматически. Блок `if` нужен на случай, если его нет.

## Шаг 4: Подключись с Mac по паролю

Сначала проверь вход по паролю, чтобы убедиться, что служба работает. Возьми имя своей учётки Windows и IP виртуалки (его покажет `ipconfig` в Windows):

```bash
ssh <windows-user>@<vm-ip>
```

Тебя спросят, доверять ли ключу хоста, а потом попросят пароль. По документации оболочка по умолчанию здесь — командная строка Windows, так что ты увидишь что-то вроде `<user>@<pc-name> C:\Users\<user>>`. Если у тебя учётная запись Microsoft, имя пользователя может отличаться от почты, поэтому проверь его через `whoami` в Windows.

## Шаг 5: Сделай PowerShell оболочкой по умолчанию

Если хочешь, чтобы команды вроде `Get-Content` работали сразу, сделай PowerShell оболочкой SSH по умолчанию. По документации для этого нужно задать строковое значение `DefaultShell` в `HKLM:\SOFTWARE\OpenSSH`, в PowerShell с правами администратора:

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

Это действует только для сервера. Новые сессии подхватят настройку.

## Шаг 6: Настрой вход по ключу

С ключами не нужно вводить пароль, и скрипты тоже смогут подключаться. На Mac создай ключ, если его ещё нет:

```bash
ssh-keygen -t ed25519
```

Куда класть публичный ключ, зависит от типа учётки. Обычному пользователю нужен `C:\Users\<user>\.ssh\authorized_keys`. Для члена группы Administrators это не так. По документации Microsoft, для администраторов используется файл `C:\ProgramData\ssh\administrators_authorized_keys`, а ключ, положенный в пользовательский файл, для них игнорируется. Именно из-за этого вход по ключу обычно молча откатывается на пароль.

Скопируй ключ с Mac:

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

Затем в PowerShell от администратора на Windows добавь его в файл и поправь права. Это команды из документации, подогнанные под локальный файл:

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

По документации, в этом файле должны быть только записи для `SYSTEM` и `Administrators`, и у `SYSTEM` полный доступ. В Windows с неанглийским языком имена групп другие, поэтому документация советует для Administrators форму через SID: `*S-1-5-32-544`. Эту настройку ключей я на своей виртуалке не проходил, потому что установка не завершилась.

## Шаг 7: Добавь запись в SSH config

Запись в конфиге всё сокращает. На Mac отредактируй `~/.ssh/config`:

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

Теперь работает `ssh winvm`, а ещё `scp file.txt winvm:C:/Users/<windows-user>/`. Если IP виртуалки меняется между запусками, поправь здесь `HostName`.

## Шаг 8: Управляй MCP-сервером через SSH

Ради этого я и хотел SSH: перезапускать MCP-сервер на Windows и читать его логи с Mac. Когда оболочка по умолчанию PowerShell, эти команды работают напрямую. Имя задачи и пути к логам — те, что создала команда `windows-mcp install` на моей виртуалке.

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

Потом проверь с Mac: `curl -v http://<vm-ip>:8000/mcp` должен вернуть `400 Bad Request: Missing session ID`. Полная настройка сервера описана в [гайде по Windows MCP-серверу](/blogs/windows-mcp-server-for-mac-utm-vm). Одно предупреждение из документации: у сессии, открытой по ключу, нет учётных данных пользователя, поэтому она не может от твоего имени авторизоваться на внешних ресурсах. Для этих команд это не страшно. Задача может вести себя не так, как интерактивная сессия, поэтому проверяй результат через `curl`.

## Если что-то не работает

| Что видишь | Причина | Что делать |
|---|---|---|
| `Add-WindowsCapability` висит на индикаторе прогресса | Feature on Demand качается через Windows Update, он зависает или тормозит | Подожди несколько минут. Попробуй вместо этого экран дополнительных компонентов. Проверь связь через `Test-NetConnection windowsupdate.microsoft.com -Port 443`. Если не получается совсем, сбрось службы обновления или возьми переносимую сборку ниже. |
| `Cannot find any service with service name 'sshd'` | Компонент сервера ещё не установлен | Повтори проверку из шага 1. Запускай службу, только когда там `Installed`. |
| `Connection refused` с Mac | `sshd` не запущен | `Start-Service sshd` в Windows. |
| `ssh` зависает и падает по таймауту | Нет правила файрвола или неверный IP | Проверь правило `OpenSSH-Server-In-TCP` и IP через `ipconfig`. |
| Просит пароль, хотя ключ настроен (учётка администратора) | Ключ лежит в пользовательском файле, либо неверные права `icacls` | Используй `C:\ProgramData\ssh\administrators_authorized_keys` и выполни команду `icacls`. |
| Команды выдают `'Get-Content' is not recognized` | Оболочка по умолчанию всё ещё `cmd.exe` | Задай `DefaultShell`, как в шаге 5. |

Последние четыре строки взяты из документации Microsoft и из общего опыта, а не из ошибок, которые я видел в своей сессии.

Если Feature on Demand так и не ставится, есть другой путь: Microsoft поддерживает переносимую сборку OpenSSH, [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases). На странице релизов лежат `OpenSSH-ARM64.zip` и `OpenSSH-Win64.zip`, а также MSI-установщики. Я её не ставил. Перед использованием загляни в вики проекта, как зарегистрировать службу.

## Безопасность

SSH даёт полный доступ к оболочке виртуалки, а это больше, чем даёт MCP-сервер. Держи порт 22 внутри UTM Shared Network и не пробрасывай его через роутер. Входи по ключу, а когда ключи заработают, подумай об отключении входа по паролю в `C:\ProgramData\ssh\sshd_config` (после правки перезапусти `sshd`). Заведи отдельного одноразового пользователя Windows, не используй рабочую учётку. Перед любыми изменениями сделай снапшот. Чтобы всё выключить, выполни `Stop-Service sshd` и `Set-Service -Name sshd -StartupType 'Disabled'`, а правило файрвола отключи через `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'`. И помни: MCP-сервер из другого гайда сидит на отдельном порту, 8000, а если ты запускал его с `--allow-insecure-remote`, то аутентификации у него нет вообще.

## Проверка через агента

Если твой агент умеет выполнять команды оболочки на Mac, можно дать ему запись из SSH config. Вставь вот это:

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## Частые вопросы

### Как включить SSH в Windows 11?

Установи необязательный компонент OpenSSH Server, затем запусти службу `sshd` и включи ей автозапуск. В PowerShell это `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`, а следом `Start-Service sshd`.

### Почему вход по ключу всё равно просит пароль в Windows?

Если твоя учётка администратор, Windows читает `C:\ProgramData\ssh\administrators_authorized_keys`, а не файл в папке пользователя. К тому же права на этот файл должны быть только у `Administrators` и `SYSTEM`, их задают через `icacls`.

### Почему я не нахожу службу sshd?

Компонент OpenSSH Server не установлен. Проверь через `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'`. У сервера должно быть `Installed`.

### Можно ли копировать файлы с Mac на Windows через scp?

Да. Когда SSH заработал, `scp file.txt winvm:C:/Users/<user>/` копирует файл. В пути Windows используй прямые слэши.

### Нужно ли открывать SSH на Windows в интернет?

Нет. Держи его в сети только для хоста или в общей сети виртуалки. Никогда не пробрасывай порт 22 на одноразовую тестовую виртуалку.

## Что дальше

Когда SSH работает, MCP-сервер можно перезапускать и отлаживать прямо с Mac. Настройка сервера описана в [как поднять Windows MCP-сервер на Mac](/blogs/windows-mcp-server-for-mac-utm-vm), а тестовый сценарий — в [гайде по автоматизации тестов в UTM](/blogs/utm-mcp-server-windows-test-automation). Для Linux-гостя смотри [SSH в виртуалку с Linux](/blogs/ssh-into-linux-vm-from-mac) и [RDP с Mac на Linux](/blogs/rdp-from-mac-to-linux).
