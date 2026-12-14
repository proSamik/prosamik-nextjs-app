---
title: Как зайти по SSH на Linux-VM с Mac: пошаговая инструкция
seoTitle: SSH с Mac на Linux-VM: пошаговая инструкция
description: Ставим OpenSSH на Ubuntu, находим IP виртуалки, заходим с macOS по ключу ed25519, защищаем sshd и пробрасываем туннель к MCP-серверу на localhost.
category: Удалённый доступ
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: ssh на linux с mac
keywords: [ssh на linux vm с mac, установить openssh server ubuntu, ssh-copy-id mac, ssh туннель mcp, utm ubuntu ssh, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip — ИИ-редактор видео, к которому можно подключать MCP-серверы. Удобно, если нужно превратить запись экрана с терминалом и рабочим столом удалённой Linux-сессии в короткую инструкцию.
rankizzBlurb: Rankizz отслеживает позиции по ключевым словам и цитирование в ИИ-поиске через веб-приложение, REST API и MCP, так что ты увидишь, находят ли такую инструкцию.
---

Здесь ты пройдёшь путь от свежей Ubuntu до рабочего `ssh linux-vm` на своём Mac: по ключу, без пароля и с SSH-туннелем к MCP-серверу, который слушает только localhost. Подойдёт и гость в UTM, и любая другая виртуалка, и отдельная машина с Ubuntu.

Команды взяты из документации Ubuntu по OpenSSH и стандартных инструментов OpenSSH, проверено 2026-11-17. Сам я на Linux-VM это не гонял. По SSH я заходил в свою Windows 11 в UTM, об этом в статье [SSH на Windows-VM с Mac](/blogs/ssh-into-windows-vm-from-mac).

![Схема: на Mac MCP-клиент или curl обращается к http://127.0.0.1:5200/mcp. ssh -N -L пробрасывает порт 5200 Mac по SSH через порт 22 к ssh.service в ВМ Ubuntu, который после PasswordAuthentication no в drop-in файле принимает только ключи. Туннель выходит на loopback ВМ, 127.0.0.1:5200, где computer-use-linux слушает с bearer-токеном. Из сети доступен только порт 22.](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## Если коротко

1. На Ubuntu: `sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. Узнай IP: `ip -br addr`
3. На Mac: `ssh-keygen -t ed25519`, затем `ssh-copy-id user@IP`
4. Заходи командой `ssh user@IP`
5. Отключи вход по паролю файлом в `/etc/ssh/sshd_config.d/`
6. Пробрось туннель к MCP-серверу: `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## Шаг 1: ставим SSH-сервер на Ubuntu

В Ubuntu Desktop SSH-сервер есть не всегда. Установи его и включи автозапуск. В Ubuntu служба называется `ssh`, а не `sshd`.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

Ты должен увидеть `active (running)`. Если потом при входе появится `Connection refused`, чаще всего дело в этом шаге.

## Шаг 2: узнаём IP-адрес виртуалки

```bash
ip -br addr
```

Найди строку со статусом `UP` и адресом вроде `192.168.x.x/24`. В UTM с Shared Network гость обычно сидит в `192.168.x.x`; у моей Windows-виртуалки тоже был приватный адрес `192.168.x.x`. Ещё можно выполнить на Mac `utmctl ip-address "Ubuntu"`, эта команда есть в документации UTM, но формат вывода я проверить не смог. По странице UTM про сеть, в режиме Shared Network хост и гость видят друг друга напрямую. Host Only режет доступ в интернет, а Bridged ставит виртуалку в твою локальную сеть.

## Шаг 3: заходим по SSH с Mac

В macOS `ssh` уже есть. Используй имя пользователя, которое ты создал в Ubuntu.

```bash
ssh <user>@<vm-ip>
```

При первом подключении появится вопрос про отпечаток: `Are you sure you want to continue connecting (yes/no/[fingerprint])?`. Напиши `yes`. Потом введи пароль. Ты окажешься в командной строке Ubuntu.

## Шаг 4: переходим на вход по ключу

Ключи надёжнее паролей, и с ними инструменты подключаются без запросов. Документация Ubuntu советует ed25519.

На Mac:

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

Последняя команда должна пустить тебя без пароля от аккаунта. Если ты задал парольную фразу для ключа, она может спросить её. Если всё равно просит пароль, проверь, что `~/.ssh/authorized_keys` на виртуалке не доступен на запись другим: `chmod go-w ~/.ssh/authorized_keys`.

## Шаг 5: короткий алиас в `~/.ssh/config`

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

Теперь работает `ssh linux-vm`. Адрес гостя в UTM после перезагрузки может поменяться, так что если соединение упирается в таймаут, поправь `HostName`.

## Шаг 6: копируем файлы через scp и rsync

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync` отправляет только изменённые файлы, поэтому он лучше для тестовых данных, которые ты заливаешь снова и снова. Оба используют один и тот же SSH-ключ.

## Шаг 7: открывай файрвол, только если нужно

В Ubuntu `ufw` обычно выключен. Проверь:

```bash
sudo ufw status
```

Если там `active`, сначала разреши SSH, иначе можно запереть себя снаружи:

```bash
sudo ufw allow OpenSSH
```

С SSH-туннелем порт для MCP открывать вообще не надо.

## Шаг 8: отключаем вход по паролю, когда ключ заработал

Делай это, только когда убедился, что вход по ключу работает во втором терминале. В документации Ubuntu используют drop-in файл. Он имеет приоритет над `sshd_config`, потому что Ubuntu подключает `sshd_config.d/*.conf` в самом начале, а OpenSSH берёт первое прочитанное значение.

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

`sshd -t` ничего не печатает, если конфигурация корректна. Не закрывай текущую сессию, пока не получится зайти новой. По желанию добавь `PermitRootLogin no` и строку `AllowUsers <user>`.

## Шаг 9: туннель к MCP-серверу на localhost

MCP-сервер для управления рабочим столом должен слушать `127.0.0.1` внутри виртуалки. Локальный проброс порта даёт Mac доступ к нему, и при этом в сети ничего не открыто. Например, если `computer-use-linux` запущен с `--listen 127.0.0.1:5200` ([настройка здесь](/blogs/linux-mcp-server-ubuntu-desktop-control)), выполни на Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` значит «без удалённой команды», а `-L` пробрасывает порт 5200 на Mac на порт 5200 loopback-интерфейса виртуалки. Оставь команду работать. В другом терминале на Mac:

```bash
curl -i http://127.0.0.1:5200/mcp
```

По словам апстрима, запрос без bearer-токена возвращает `401`, и это значит, что туннель дошёл до сервера. Дальше укажи своему MCP-клиенту `http://127.0.0.1:5200/mcp` и bearer-заголовок. Чтобы не вводить длинное, добавь `LocalForward 5200 127.0.0.1:5200` в запись хоста `linux-vm` и запускай `ssh -N linux-vm`.

В принципе, можно запускать и `ssh user@host computer-use-linux mcp` как stdio. Заработает ли это для сервера управления рабочим столом, я проверить не смог: ему нужны переменные `DISPLAY` и D-Bus из сессии рабочего стола.

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `openssh-server` не установлен или остановлен | `sudo apt install openssh-server`, `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | Не тот IP, VM выключена или блокирует `ufw` | Ещё раз проверь `ip -br addr`; `sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | `openssh-server` не установлен | `sudo apt install openssh-server` (в Ubuntu юнит называется `ssh`) |
| `Permission denied (publickey)` | Ключ не установлен или неверные права | `ssh-copy-id`; `chmod 700 ~/.ssh`; `chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | VM пересобрали или IP достался другой машине | `ssh-keygen -R <vm-ip>`, потом подключись снова |
| `bind [127.0.0.1]:5200: Address already in use` | Локальный порт занят | Возьми другой локальный порт, например `-L 5201:127.0.0.1:5200` |
| Туннель есть, но `curl` висит | MCP-сервер не запущен | Запусти его в сессии рабочего стола |
| Заблокировал себя после усиления защиты | Вход по паролю выключен, рабочего ключа нет | Исправь drop-in файл через консоль виртуалки в UTM |

## Безопасность

SSH даёт полный доступ к оболочке, так что закрой его как следует. А MCP для управления рабочим столом за ним ещё и кликает, вводит текст и читает файлы.

- Заведи одноразового пользователя и снапшот или клон, к которому можно откатиться.
- Не держи в виртуалке настоящие SSH-ключи, облачные учётные данные и сессии браузера.
- Отключи вход по паролю, как только ключи заработают. Поставь на ключ парольную фразу.
- Никогда не пробрасывай порт 22 или порт MCP через роутер и тем более в интернет.
- Привязывай MCP-серверы к `127.0.0.1` и ходи к ним только через `-L`.
- Не используй `-L 0.0.0.0:...` и `-g`: из-за них проброшенный порт становится виден всей твоей сети.

## Частые вопросы

### Как зайти по SSH на Linux-VM с Mac?
Поставь в виртуалку `openssh-server`, узнай её IP командой `ip -br addr` и выполни в Терминале macOS `ssh user@IP`. Чтобы перейти на вход по ключу, используй `ssh-copy-id`.

### Как называется служба SSH в Ubuntu?
`ssh` (`ssh.service`), поэтому команда такая: `sudo systemctl enable --now ssh`, как и в документации самой Ubuntu.

### Почему у моей виртуалки в UTM адрес 192.168.x.x?
Режим Shared Network в UTM помещает гостя в сеть, которую хост маршрутизирует напрямую, и этот диапазон для неё типичен. Документация UTM описывает режим, но диапазон не называет.

### Можно ли с Mac достучаться до MCP-сервера на localhost?
Да, командой `ssh -N -L 5200:127.0.0.1:5200 user@IP`. Клиент на Mac после этого использует `http://127.0.0.1:5200/mcp`.

### Оставлять ли вход по паролю?
Отключи его, как только заработает вход по ключу. Прежде чем перезапускать `ssh`, проверь новую сессию.

## Что дальше

Настрой сервер по [руководству по Linux MCP-серверу](/blogs/linux-mcp-server-ubuntu-desktop-control) или пройди [руководство по UTM](/blogs/utm-mcp-server-linux-test-automation). А чтобы увидеть рабочий стол своими глазами, используй [RDP с Mac на Linux](/blogs/rdp-from-mac-to-linux).

Если ты сам пишешь такие инструкции, [Rankizz](rankizz:inline-guide-tracking) покажет, как они ранжируются и как часто их цитирует ИИ-поиск.
