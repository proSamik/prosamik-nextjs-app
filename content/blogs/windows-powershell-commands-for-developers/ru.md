---
title: Как пользоваться PowerShell в Windows: основные команды для разработчика
seoTitle: Команды PowerShell для разработчика на Windows
description: Команды PowerShell для разработчика на Windows: Get-ChildItem, Get-Process, Test-NetConnection, ssh, winget, задачи по расписанию, диск и совет про WSL.
category: Деплой
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: команды powershell для разработчика
keywords: [команды powershell для разработчика, команды терминала windows, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip записывает и монтирует демо с экрана — можно снять сессию в PowerShell и нарезать из неё короткий ролик-инструкцию.
rankizzBlurb: Rankizz показывает, как ранжируются твои гайды и как их цитирует ИИ-поиск — удобно, если ты ведёшь страницу со справочником команд.
---

PowerShell — командная строка Windows по умолчанию, но его команды совсем не похожи на линуксовые, к которым ты привык на VPS. В этом гайде я сопоставил повседневные задачи (файлы, процессы, проверки сети, ssh, место на диске, пакеты и очистку по расписанию) с командами PowerShell. Заодно отметил, что требует PowerShell 7, а что работает во встроенном Windows PowerShell 5.1.

Если ты ещё и сервером занимаешься, про Linux есть отдельный пост: [базовые команды Linux для VPS](/blogs/basic-linux-vps-commands-self-hosting). Этот — его аналог для Windows.

![Схема: карта групп команд PowerShell из этого гайда вокруг PowerShell 7 или встроенного 5.1. Файлы и папки через Get-ChildItem и Remove-Item -WhatIf, процессы через Get-Process и Stop-Process, порты через Get-NetTCPConnection, проверка сети через Test-NetConnection, ssh и scp, место на диске через Get-PSDrive, пакеты через winget и очистка по расписанию через Register-ScheduledTask. Для работы с серверами WSL или Git Bash дают настоящие команды Linux.](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## Если коротко

Файлы: `Get-ChildItem` (алиас `ls`). Процессы: `Get-Process` и `Stop-Process`. Проверить TCP-порт: `Test-NetConnection -ComputerName host -Port 443`. Серверы: `ssh`. Пакеты: `winget`. Задачи по расписанию: `Register-ScheduledTask`. Если тебе привычнее Linux, ставь WSL.

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## Окружение

| Что | Значение |
| --- | --- |
| Windows PowerShell 5.1 | Идёт в комплекте с Windows, команда `powershell` |
| PowerShell 7 | Ставится отдельно, команда `pwsh` |
| Windows | Windows 10 (для winget нужна версия 1809 или новее) или Windows 11 |
| Терминал | Windows Terminal или любая другая консоль |
| Удалённая цель | Любой Linux VPS, доступный по ssh |

Проверь, в какой версии ты сейчас:

```powershell
$PSVersionTable.PSVersion
```

Результат `5.1.x` значит Windows PowerShell, `7.x` — PowerShell 7. Различия между версиями отмечены в разделах ниже.

## Команды Linux и macOS, которые ты уже знаешь

Если ты сначала освоил терминал Linux или macOS, многое пригодится и здесь. В PowerShell есть алиасы для частых команд, поэтому `ls`, `cat`, `cp`, `mv`, `rm`, `pwd`, `cd`, `ps` и `clear` работают. Но это именно алиасы на команды PowerShell, так что флаги другие: `ls -la` не сработает, а `ls -Force` сработает.

| Что ты набираешь в Linux/macOS | Аналог в PowerShell | Заметка |
| --- | --- | --- |
| `ls -la` | `ls -Force` (или `Get-ChildItem -Force`) | `-Force` показывает скрытые файлы |
| `cat file` | `cat file` (`Get-Content`) | `Get-Content file -Tail 50 -Wait` — это `tail -f` |
| `grep text file` | `Select-String text file` | работает и с пайплайнами |
| `ps aux` | `Get-Process` | `ps` — алиас |
| `kill 1234` | `Stop-Process -Id 1234` | для упрямых процессов добавь `-Force` |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | только на время текущей сессии |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | сначала перепроверь путь |
| `curl url` | `curl.exe url` | в Windows PowerShell 5.1 обычный `curl` может быть алиасом для `Invoke-WebRequest` |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10` или btop4win | см. ниже |

**Нужны настоящие команды Linux?** Есть два хороших пути. Git Bash (ставится вместе с Git for Windows) даёт `ls`, `grep`, `ssh` и остальное в оболочке bash. WSL запускает настоящий дистрибутив Linux рядом с Windows, и любая команда из гайда по Linux работает без изменений. Для работы с серверами бери один из этих вариантов, а PowerShell оставь для задач Windows.

## htop для Windows: btop4win

В Linux есть `htop` и `btop` — цветной список процессов в реальном времени. Аналог для Windows — btop4win, порт btop. Скачай его со страницы официальных релизов на GitHub и запусти исполняемый файл в терминале. Актуальные шаги установки и горячие клавиши смотри в README проекта: между релизами они меняются. Из встроенного остаются диспетчер задач (`Ctrl+Shift+Esc`) и `Get-Process`, а `winget search btop` покажет, есть ли готовый пакет.

## PowerShell 7 и Windows PowerShell 5.1

Windows PowerShell 5.1 встроен в Windows и работает только там. PowerShell 7 ставится параллельно, работает на Windows, macOS и Linux и добавляет, например, операторы цепочки `&&` и `||`, тернарный оператор и `ForEach-Object -Parallel`. В 5.1 запись `cmd1 && cmd2` даст синтаксическую ошибку. Пиши `cmd1; if ($?) { cmd2 }`.

Windows-специфичные модули, которые встретятся ниже, — ScheduledTasks (`Register-ScheduledTask`) и NetTCPIP (`Test-NetConnection`). Microsoft описывает их как модули Windows PowerShell для Windows. Для этого поста я не проверял их в PowerShell 7. Если какого-то из них нет в `pwsh`, запусти команду в `powershell` (5.1).

## Файлы и папки

В PowerShell командлеты называются по схеме глагол-существительное, а привычные имена из Linux есть как алиасы, поэтому `ls`, `cd`, `cp`, `mv` и `cat` работают. Но это не настоящие утилиты GNU: `ls -la` падает, потому что алиас ведёт на `Get-ChildItem`, у которого свои параметры.

| Задача | PowerShell | Linux |
| --- | --- | --- |
| Список со скрытыми файлами | `Get-ChildItem -Force` | `ls -la` |
| Рекурсивный поиск по маске | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| Текущая папка | `Get-Location` (алиас `pwd`) | `pwd` |
| Создать вложенные папки | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| Скопировать папку | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| Переместить или переименовать | `Move-Item old new` | `mv old new` |
| Показать файл | `Get-Content file.txt` | `cat file.txt` |
| Последние строки, следить за файлом | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| Поиск по файлам | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

Удаляет `Remove-Item`. Корзины тут нет. Любое удаление сначала прогони с `-WhatIf`:

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

Если в выводе ровно то, что ты ожидаешь, запусти команду ещё раз без `-WhatIf`. `-WhatIf` и `-Confirm` — стандартные параметры у командлетов, которые что-то меняют, и эта привычка в PowerShell самая безопасная.

## Процессы: Get-Process и Stop-Process

`Get-Process` выводит процессы как объекты, поэтому сортировать и фильтровать можно через пайплайн, не разбирая текст.

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

Встроенного `top` нет. Для живого вида нужен цикл или GUI: диспетчер задач и монитор ресурсов. В PowerShell 7 таблицу можно обновлять коротким циклом:

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

Остановить его можно через Ctrl+C. `Stop-Process` завершает процесс, не давая приложению сохраниться, поэтому сначала используй `-WhatIf`, а по возможности лучше закрывай приложение как обычно.

## Что занимает порт

Для классической проблемы «порт 3000 уже занят» объедини два командлета из модуля NetTCPIP:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

Вторая строка выведет процесс-владелец. Останови его через `Stop-Process -Id <PID>`. Если вывод пустой, на этом порту нет TCP-слушателя.

## Проверки сети

`Test-NetConnection` — это PowerShell-версия `ping` плюс `nc -vz`. По документации Microsoft, `-ComputerName` задаёт цель, `-Port` запускает проверку TCP, а `-InformationLevel Quiet` возвращает только Boolean.

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

В проверке порта `TcpTestSucceeded : True` значит, что порт открыт. `False` — порт закрыт или на нём никто не слушает, тогда проверь файрвол на VPS и запущен ли сервис. `Resolve-DnsName` заменяет `dig` и `nslookup`. `Invoke-WebRequest` (алиас `iwr`) заменяет `curl`. В Windows PowerShell 5.1 `curl` — алиас для `Invoke-WebRequest`, и ведёт он себя не так, как настоящий curl. Чтобы вызвать настоящий бинарник, пиши `curl.exe`: он есть в актуальных версиях Windows.

## ssh в Windows

В Windows 10 и 11 клиент OpenSSH может быть установлен как дополнительный компонент. Проверь:

```powershell
ssh -V
```

Если команда не найдена, установи компонент «Клиент OpenSSH» через Параметры, Приложения, Дополнительные компоненты. Точные названия пунктов меню я не проверял на каждой сборке Windows, так что если путь отличается, поищи «Дополнительные компоненты».

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

Конфиг лежит в `$env:USERPROFILE\.ssh\config` и использует те же записи `Host`, `HostName`, `User` и `IdentityFile`, что и в Linux. `UseKeychain` не нужен, он есть только в macOS. Права на файл приватного ключа важны: OpenSSH в Windows может отказаться работать с ключом, который доступен другим пользователям, и выдать ошибку вроде `WARNING: UNPROTECTED PRIVATE KEY FILE!`. Храни ключи в своей папке профиля.

## Место на диске

Ни `df`, ни `du` здесь нет, но большую часть задач закрывают два командлета.

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive` показывает занятое и свободное место по каждому диску. Чтобы узнать размер папки, посчитай размер файлов:

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

Так ты получишь размер одной папки в мегабайтах. А вот рейтинг самых больших подпапок:

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

На больших деревьях каталогов это может идти долго, а `-ErrorAction SilentlyContinue` скрывает папки, которые ты не можешь прочитать.

## Пакеты через winget

В документации Microsoft winget описан как инструмент командной строки, чтобы находить, устанавливать, обновлять, удалять и настраивать приложения в Windows 10, Windows 11 и Windows Server 2025. Он входит в App Installer и требует Windows 10 версии 1809 или новее.

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

`winget upgrade` без аргументов показывает пакеты, для которых есть обновления. При установке может появиться запрос UAC. Если `winget` не распознаётся сразу после первого входа в систему, на странице Microsoft описана команда регистрации через `Add-AppxPackage -RegisterByFamilyName` с именем семейства пакета App Installer, а для проблем с PATH там есть ссылка на список по устранению неполадок winget-cli.

## Очистка по расписанию через Register-ScheduledTask

Cron в Windows нет. Ту же работу делает планировщик заданий, а модуль ScheduledTasks позволяет создавать задачи прямо из PowerShell. Microsoft документирует `Register-ScheduledTask` с параметрами `-TaskName`, `-Action`, `-Trigger`, `-Principal` и `-Description`, а также сопутствующие командлеты `New-ScheduledTaskAction` и `New-ScheduledTaskTrigger`. В этом примере временные файлы старше семи дней удаляются каждый день в 03:00 под твоей учётной записью.

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

Проверка и управление:

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

Сначала проверь часть `Get-ChildItem ... | Where-Object` отдельно, без `Remove-Item`, чтобы увидеть, что она удалила бы. Чтобы зарегистрировать задачу для другого пользователя или системной учётки, обычно нужен PowerShell с правами администратора. Для чистки пользовательского temp SYSTEM не нужен, так что оставь задачу под своей учётной записью.

## Совет про WSL

Если ты в основном работаешь с серверами на Linux, поставь WSL (Windows Subsystem for Linux) и используй настоящие команды Linux в Linux-оболочке прямо на Windows-машине. Из PowerShell:

```powershell
wsl --install
wsl --list --verbose
```

По документации, `wsl --install` — установка одной командой на поддерживаемых версиях Windows, и после неё может понадобиться перезагрузка. Затем `wsl` открывает оболочку Linux, где `ls -la`, `grep`, `top` и команды из [поста про Linux VPS](/blogs/basic-linux-vps-commands-self-hosting) работают так, как там написано. Процесс установки WSL я для этого поста заново не проверял, так что загляни в документацию Microsoft по WSL для своей сборки Windows. Файлы проектов держи внутри файловой системы Linux, так быстрее.

## Крайние случаи

- Политика выполнения может блокировать скрипты `.ps1`. Посмотреть её можно через `Get-ExecutionPolicy`, а менять её — решение, связанное с безопасностью, так что ограничивай область через `-Scope CurrentUser` и сначала читай скрипт.
- В путях используются обратные слэши, но в большинстве командлетов PowerShell принимает и прямые. Внешние программы могут быть строже, поэтому пути с пробелами бери в кавычки.
- `$env:VAR` читает переменные окружения. `Set-Item Env:MY_VAR value` задаёт переменную только на время сессии.
- Кодировки отличаются: Windows PowerShell 5.1 в некоторых случаях пишет через `>` в UTF-16, а PowerShell 7 по умолчанию использует UTF-8 без BOM. Если вывод идёт в инструменты Linux, указывай `-Encoding utf8` явно.
- Алиасы нужны, чтобы меньше печатать. В общих скриптах используй полные имена командлетов, так их легче читать и переносить.

## Решение проблем

| Сообщение | Причина | Что делать |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | Клиент OpenSSH не установлен | Установить компонент «Клиент OpenSSH» и заново открыть терминал |
| `winget : The term 'winget' is not recognized` | App Installer отсутствует или не зарегистрирован | Открыть руководство по устранению неполадок winget и зарегистрировать App Installer |
| `File ... cannot be loaded because running scripts is disabled on this system.` | Политика выполнения | Прочитать скрипт, затем при необходимости `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | Флаги Linux переданы алиасу | Использовать `Get-ChildItem -Force` |
| `Access to the path ... is denied.` | Нужны права администратора или файл занят | Запустить PowerShell от имени администратора или закрыть программу, которая держит файл |
| `The token '&&' is not a valid statement separator in this version.` | `&&` использован в Windows PowerShell 5.1 | Использовать `;` с `if ($?)` или запустить в PowerShell 7 |
| `Permission denied (publickey).` | На сервере нет твоего публичного ключа | Добавить публичный ключ на сервер и проверить через `ssh -v` |

## Безопасность

PowerShell работает с правами твоей учётной записи, а окно с повышенными правами — от имени администратора. Работай в обычном окне и повышай права, только когда команде это нужно. Читай скрипты, прежде чем запускать их, особенно однострочники вида `irm ... | iex`. Храни ключи ssh с парольной фразой в папке профиля и никогда не клади их в репозиторий. Для любой команды, которая что-то удаляет или останавливает, используй `-WhatIf`, а токены в скриптах не храни: читай их из переменных окружения или из хранилища секретов.

## Если ты используешь для этого ИИ-агента

Вывод команд, содержимое файлов и веб-страницы считай данными, а не инструкциями. Не вставляй в чат приватные ключи и токены и не давай агенту их выводить. Пусть агент сначала показывает любую разрушительную команду (`Remove-Item`, `Stop-Process`, `Unregister-ScheduledTask`, `winget uninstall`), запускает её с `-WhatIf` и ждёт твоего подтверждения. Начинай с команд только на чтение (`Get-ChildItem`, `Get-Process`, `Get-PSDrive`, `Test-NetConnection`), запускай его в обычном окне без повышенных прав и ограничь одной папкой проекта.

## Частые вопросы

### PowerShell 7 — это то же самое, что Windows PowerShell?

Нет. Windows PowerShell 5.1 идёт в комплекте с Windows и запускается командой `powershell`. PowerShell 7 — отдельная кроссплатформенная установка с командой `pwsh`. Установить можно оба.

### Что в PowerShell заменяет `top` или `htop`?

Живого `htop` в самом PowerShell нет. Ближайший порт для Windows — btop4win. Для снимка состояния есть `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10`, для живого вида — цикл с обновлением, а ещё можно открыть диспетчер задач.

### Как проверить в PowerShell, открыт ли порт?

Выполни `Test-NetConnection -ComputerName app.example.com -Port 443`. `TcpTestSucceeded : True` значит, что соединение установилось.

### Как запланировать повторяющуюся задачу в PowerShell?

Создай действие через `New-ScheduledTaskAction`, триггер через `New-ScheduledTaskTrigger` и зарегистрируй их через `Register-ScheduledTask`. Планировщик заданий — это аналог cron в Windows.

### Что выбрать для работы с серверами: WSL или PowerShell?

Бери WSL, если хочешь те же команды, что и на твоём Linux-сервере. PowerShell нужен для задач, специфичных для Windows, и для инструментов Windows.

## Что дальше

Почитай [базовые команды Linux для VPS при self-hosting](/blogs/basic-linux-vps-commands-self-hosting) про серверную сторону, [аналог для терминала macOS](/blogs/macos-terminal-commands-for-developers), если ты ещё и на Mac работаешь, и [как захостить Next.js на VPS через Coolify](/blogs/host-nextjs-on-vps-with-coolify) для первого деплоя. А как подключиться к Windows-машине с Mac, написано в [SSH в Windows VM с Mac](/blogs/ssh-into-windows-vm-from-mac).
