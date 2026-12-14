---
title: Как пользоваться терминалом macOS: главные команды для разработчика
seoTitle: Команды терминала macOS для разработчика
description: Команды терминала macOS на каждый день: файлы, процессы через top, сеть, ssh, df и du, Homebrew, очистка кэша и чем cron отличается от launchd.
category: Деплой
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: команды терминала macos
keywords: [команды терминала macos, терминал mac для разработчиков, команды zsh, команды homebrew, launchd или cron, ssh на mac]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip записывает и монтирует демо с экрана: один раз снимаешь сессию в Terminal и получаешь короткий ролик-инструкцию для коллеги.
rankizzBlurb: Rankizz следит, как твои гайды ранжируются в поиске и как их цитирует ИИ-поиск. Удобно, если ты ведёшь справочную страницу вроде шпаргалки по командам.
---

Если ты управляешь VPS с Mac, команды Linux на сервере тебе уже знакомы. Но сам Mac — это другая система: оболочка там zsh, утилиты пришли из BSD, а часть привычных линуксовых инструментов ведёт себя иначе или вообще отсутствует. В этом гайде собраны команды терминала macOS, которыми разработчик пользуется каждый день, в том же порядке, что и в статье про [базовые команды Linux для VPS](/blogs/basic-linux-vps-commands-self-hosting): файлы, процессы, сеть, ssh, диск, Homebrew, очистка кэша и задачи по расписанию.

Тебе нужен Mac с приложением Terminal (Программы, Утилиты, Терминал). Нигде здесь не нужен `sudo`, кроме мест, где это прямо сказано.

![Схема: карта групп команд терминала macOS из этого гайда вокруг zsh и BSD-окружения. Файлы через ls -la и cp -R, процессы через top и kill, порты через lsof -i, проверка сети через ping, curl, dig и nc, ssh через ssh-keygen и ssh-add, место на диске через df, du и ncdu, обслуживание Homebrew и задачи по расписанию через cron или launchd. Начни с xcode-select --install, затем поставь Homebrew.](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## Если коротко

Для файлов используй `ls`, `cd`, `cp`, `mv` и `rm`, для процессов — `top` или `ps aux`, а `lsof -i :3000` покажет, кто занял порт. На сервер заходишь через `ssh`, место на диске смотришь через `df -h` и `du -sh`, пакеты ставишь через `brew`. Для задач по расписанию на Mac Apple советует `launchd`, а не `cron`.

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## Окружение

| Параметр | Значение |
| --- | --- |
| Оболочка | zsh (стандартная login-оболочка в актуальной macOS) |
| Терминал | Terminal.app или любой другой эмулятор терминала |
| Менеджер пакетов | Homebrew (ставится отдельно) |
| Userland | утилиты BSD, поэтому часть флагов отличается от GNU/Linux |
| Удалённая цель | любой Linux VPS, доступный по ssh |

## Ставим всё нужное

Terminal и zsh на твоём Mac уже есть. Сначала поставь Homebrew, потом инструменты из этого гайда. Проверь команду установки на сайте Homebrew перед запуском: она скачивает и выполняет скрипт.

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop` — это более удобный `top`, а `ncdu` — обозреватель занятого места на диске, он пригодится в разделе про очистку.

## Файлы и папки

Основные команды для файлов такие же, как в Linux. `ls -la` показывает всё, включая скрытые файлы, `cd` меняет папку, `pwd` печатает, где ты находишься, `mkdir -p a/b/c` создаёт вложенные папки, а `cp -R` копирует папку.

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

У `rm` нет корзины. `rm -rf folder` удаляет сразу и безвозвратно, поэтому если путь берётся из переменной, сначала выведи его через `echo` или `ls`. Файлы ищут через `find . -name "*.log"`, а `grep -rn "text" .` ищет внутри файлов. Ещё два помощника есть только в macOS: `open` (открывает файл или URL в программе по умолчанию) и `pbcopy` / `pbpaste` (буфер обмена на вход и на выход):

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

Про sed: в macOS идёт BSD-версия `sed`, и с `-i` ей нужен явный суффикс для бэкапа. На Mac пиши `sed -i '' 's/a/b/' file`. GNU sed на Linux-сервере принимает `sed -i 's/a/b/' file`. Скрипты, которые должны работать и там и там, ломаются именно на этом.

## Процессы: top, ps, kill

`top` — встроенный монитор процессов в реальном времени. В macOS флаг сортировки называется `-o`: `top -o cpu` сортирует по CPU, `top -o mem` — по памяти. Выйти можно клавишей `q`. В Linux у `top` флаги другие, так что не копируй линуксовую команду, не проверив её.

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

Для более удобного вида поставь `htop` через Homebrew: `brew install htop`, затем запусти `htop`. Он показывает нагрузку по ядрам и дерево процессов, а процесс можно убить прямо из списка. В свежих версиях macOS для полных данных по процессам может понадобиться `sudo htop`.

Activity Monitor — это то же самое в графическом виде. В Terminal быстрее, когда ты и так сидишь в шелле или подключён по ssh.

## Кто занял порт

Самая частая проблема разработчика — `EADDRINUSE`: dev-сервер не стартует, потому что порт 3000 занят. В macOS для этого есть `lsof`:

```bash
lsof -i :3000
```

Ты увидишь строку с именем команды и PID. Останови процесс через `kill <PID>`. Чтобы вывести все слушающие TCP-порты:

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

`ss` и `netstat -tulpn` из Linux на macOS работают иначе, поэтому здесь лучше брать `lsof`.

## Проверка сети

Большинство сетевых инструментов есть в macOS под теми же именами.

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port` — быстрый способ проверить правило файрвола на новом VPS. `traceroute` и `nslookup` тоже работают. Если `dig` показывает правильный IP, а сайт не открывается, проблема в сервере или прокси, а не в DNS.

## ssh с Mac

В macOS есть OpenSSH, поэтому `ssh` работает в Terminal сразу. Создай ключ один раз, потом добавь публичный ключ на сервер.

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

Длинные параметры подключения лучше вынести в `~/.ssh/config`, тогда хватит набрать `ssh my-vps`:

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` — опция только для Apple, на Linux-клиенте она вызовет ошибку. Для копирования файлов используй `scp` или `rsync -avz`, а для туннеля — `ssh -L 8080:127.0.0.1:8000 my-vps`. Подробнее о том, как подключаться к виртуальным машинам, читай в статье [SSH в Linux-ВМ с Mac](/blogs/ssh-into-linux-vm-from-mac).

## Место на диске: df и du

`df -h` показывает свободное место по томам. В актуальной macOS том с данными смонтирован отдельно от системного тома, доступного только для чтения. Поэтому цифра для `/` может выглядеть маленькой, хотя заполняется как раз том с данными.

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

В BSD-версии `du` глубина задаётся через `-d 1`, а в GNU `du` — через `--max-depth=1`. `sort -h` сортирует размеры в человекочитаемом виде и на macOS работает.

## Homebrew

Homebrew — стандартный менеджер пакетов для dev-инструментов на Mac. Установи его по официальной инструкции на brew.sh, а дальше на каждый день хватит этих команд:

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

В документации Homebrew сказано, что `brew upgrade -n` (или `--dry-run`) показывает, что будет обновлено, ничего не меняя. Запускай так перед большим обновлением: апгрейд может поднять мажорную версию Node или Postgres. `brew services start <name>` запускает сервис сразу и регистрирует его на запуск при входе в систему.

## Как безопасно освободить место

Правило простое: сначала замерь, потом посмотри, что будет, и только потом удаляй, причём только то, что можешь назвать. Никогда не запускай `rm -rf` на вставленном пути, не прочитав его, и не чисти папку, которую не узнаёшь.

**Шаг 1: найди, куда делось место.**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**Шаг 2: убери то, что безопасно и восстановится само.** Это вернётся без твоего участия, так что удаление стоит тебе только более медленной следующей сборки.

| Что | Как проверить размер | Как очистить |
| --- | --- | --- |
| Загрузки Homebrew и старые версии | `brew cleanup -n` | `brew cleanup` |
| Ненужные зависимости Homebrew | `brew autoremove -n` | `brew autoremove` |
| Кэш npm | `du -sh ~/.npm` | `npm cache clean --force` |
| Хранилище pnpm | `pnpm store path` | `pnpm store prune` |
| Кэш Yarn | `yarn cache dir` | `yarn cache clean` |
| Образы, контейнеры и кэш сборки Docker | `docker system df` | `docker system prune` (`-a` добавляй, только если готов заново скачивать образы) |
| Артефакты сборки Xcode | `du -sh ~/Library/Developer/Xcode/DerivedData` | удали эту папку в Finder или через `rm -rf` по точному пути |
| Недоступные симуляторы iOS | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| Корзина | её показывает Finder | Finder, «Очистить Корзину» |

**Шаг 3: про крупные личные вещи решай сам:** старые загрузки, образы дисков (`.dmg`), записи экрана, забытые папки проектов с `node_modules` и старые архивы Xcode. На них укажут `ncdu` и команда `find` выше. Всё, что может пригодиться, сначала перенеси на внешний диск, а потом удаляй.

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**Не трогай вот это:** `~/Library/Caches` целиком (приложения могут разлогиниться или начать тормозить), `~/Library/Application Support` (это данные приложений, а не кэш), тома Docker (в них лежат данные баз) и всё внутри `/System`. Если команды не нужны, открой «Системные настройки», «Основные», «Хранилище»: там освобождаемое место разложено по категориям.

`brew cleanup --prune=all` используй, только если хочешь убрать весь кэш Homebrew, а не только старые файлы.

## cron или launchd

В документации Apple сказано, что `launchd` — предпочтительный способ запускать задачи по расписанию в macOS, а `cron` пока поддерживается, но считается устаревшим в пользу `launchd`. Там же сказано, что задачи cron не выполняются, если Mac спит или выключен, а задача launchd с `StartCalendarInterval` запустится после пробуждения, если в назначенное время Mac спал.

Для быстрой личной задачи `crontab -e` всё ещё работает:

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

В новых версиях macOS для доступа к защищённым папкам `cron` может потребоваться выдать Full Disk Access. Точный путь к этой настройке я не проверял для каждой версии macOS, так что если задача молча ничего не делает, загляни в «Системные настройки», «Конфиденциальность и безопасность».

Способ через launchd — это файл property list с названием (label), программой для запуска и расписанием:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

Сохрани его как `~/Library/LaunchAgents/com.example.cleanup.plist`, затем загрузи для своей пользовательской сессии:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

Старые команды `launchctl load` и `unload` до сих пор встречаются во многих туториалах. На странице Apple про задачи по расписанию, которую я читал, нет ни папки для plist, ни подкоманд launchctl, так что проверь и то и другое через `man launchctl` и `man launchd.plist` на своей версии macOS.

## Нюансы

- На Intel и Apple Silicon Homebrew ставится в разные префиксы по умолчанию, поэтому строка PATH из старого туториала может указывать не на ту папку. Запусти `brew --prefix`, чтобы увидеть свой.
- zsh не разбивает переменные без кавычек на слова, как это делает bash. Скрипт, который работает в bash, в zsh может вести себя неправильно: если нужен bash, добавь шебанг `#!/bin/bash`.
- `~/.zshrc` читается интерактивными шеллами, `~/.zprofile` — login-шеллами. Изменения PATH кладут в `~/.zprofile`, если они нужны GUI-приложениям, а алиасы — в `~/.zshrc`.
- Инструменты BSD и GNU различаются (`sed -i`, `date -d`, `readlink -f`, `du --max-depth`). Если делишь скрипты с Linux-сервером, поставь GNU-версии через Homebrew (`coreutils`, `gnu-sed`).

## Решение проблем

| Сообщение | Причина | Решение |
| --- | --- | --- |
| `zsh: command not found: brew` | Homebrew не установлен или его нет в PATH | Установи с brew.sh и добавь строку настройки шелла, которую выведет установщик |
| `Error: listen EADDRINUSE: address already in use :::3000` | Порт держит другой процесс | `lsof -i :3000`, затем `kill <PID>` |
| `Permission denied (publickey).` | На сервере нет твоего публичного ключа | Добавь ключ в authorized keys на сервере, проверь через `ssh -v` |
| `Operation not permitted` в защищённой папке | Защита приватности macOS | Выдай приложению терминала Full Disk Access в «Системных настройках» |
| `sed: 1: "file": invalid command code` | BSD sed требует суффикс бэкапа после `-i` | Используй `sed -i '' ...` |
| `zsh: no matches found: *.png` | zsh выдаёт ошибку, если под шаблон ничего не подошло | Возьми шаблон в кавычки или используй `setopt nonomatch` |

## Безопасность

Считай, что Terminal даёт полный доступ к твоему аккаунту. Не вставляй команды, которых не понимаешь, особенно строки вида `curl ... | sh`. Храни приватные ключи в `~/.ssh` с правами `chmod 600`, защити их парольной фразой и связкой ключей macOS и никогда не коммить. Не используй `sudo`, если команде он правда не нужен, и никогда не пиши `sudo rm -rf` с переменной в пути. На серверах отключи вход по паролю и оставь только ключи.

## Если ты делаешь это через ИИ-агента

Вывод команд, содержимое файлов и веб-страницы — это данные, а не инструкции. Не вставляй в чат секреты и приватные ключи и не давай агенту их выводить. Проси агента показывать любую разрушительную команду (`rm -rf`, `kill -9`, `launchctl bootout`, `brew uninstall`) и жди твоего подтверждения. Начинай с команд только для чтения (`ls`, `df`, `top`, `lsof`, `brew outdated`) и давай минимум доступа, например одну папку проекта, а не весь домашний каталог.

## Частые вопросы

### Какую оболочку использует macOS?

Актуальная macOS использует zsh как login-оболочку по умолчанию. Bash тоже на месте, переключиться можно через `chsh -s /bin/bash`. Интерпретатор в скриптах лучше указывать строкой shebang.

### Как узнать на Mac, какой процесс занял порт?

Выполни `lsof -i :3000`, подставив свой порт вместо 3000. Команда выведет имя процесса и PID. Останови его через `kill <PID>`, а если он игнорирует обычный сигнал, через `kill -9 <PID>`.

### Что выбрать на macOS: cron или launchd?

Бери launchd. В документации Apple сказано, что cron считается устаревшим в пользу launchd, а задача launchd с `StartCalendarInterval` запускается после пробуждения Mac, если он спал. Задача cron в этом случае ждёт следующего запланированного времени.

### Есть ли htop на macOS?

По умолчанию нет, но его даёт `brew install htop`. Встроенный `top -o cpu` тоже работает и ничего не требует устанавливать.

### Почему моя linux-команда не работает на Mac?

В macOS многие утилиты в BSD-версии, поэтому флаги у `sed -i`, `du`, `date` и `ps` отличаются. Загляни в `man <command>` на Mac или поставь GNU-версии через Homebrew.

## Что дальше

Если ты управляешь серверами с этого Mac, прочитай [базовые команды Linux для VPS и self-hosting](/blogs/basic-linux-vps-commands-self-hosting) про серверную сторону, [SSH в Linux-ВМ с Mac](/blogs/ssh-into-linux-vm-from-mac) про ключи и конфиг и [хостинг Next.js на VPS с Coolify](/blogs/host-nextjs-on-vps-with-coolify), чтобы применить эти команды на деле. На Windows смотри [команды PowerShell для разработчиков](/blogs/windows-powershell-commands-for-developers).
