---
title: Как выпустить Mac-приложение через Homebrew: свой tap и официальный cask
seoTitle: Mac-приложение в Homebrew: свой tap и cask
description: Публикуем Mac-приложение в Homebrew через собственный tap, автоматически обновляем version и sha256 из скрипта релиза и проходим ревью официального cask.
category: Инструменты разработчика
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask для mac приложения
keywords: [homebrew tap, создать homebrew cask, brew install cask своё приложение, homebrew-cask pull request, brew audit new cask, brew trust tap, обновить sha256 в cask, homebrew livecheck electron_builder, homebrew notability, homebrew cask binary]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: Десктопный видеоредактор Subclip ставится на macOS через собственный tap в Homebrew, а скрипт релиза обновляет cask при каждом выпуске.
rankizzBlurb: Rankizz показывает, ранжируются ли твои гайды для разработчиков в Google и цитирует ли их ИИ-поиск: веб-приложение, REST API и MCP-сервер.
---

Выпустить Mac-приложение через Homebrew можно двумя способами: через свой tap, который заработает, как только ты запушишь один файл на GitHub, или через официальный репозиторий `homebrew-cask`, где нужны pull request и ревью. В этом гайде разобраны оба. Ты получишь рабочий cask-файл, шаг для скрипта релиза, который при каждом выпуске обновляет version и sha256, точные команды установки для актуального Homebrew и список того, что проверяет официальное ревью.

Я писал это по реальному опыту. Мой десктопный видеоредактор Subclip доставляется через публичный tap [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap), и то же приложение я отправил в официальный список cask. Tap работает. Официальная заявка прошла все автоматические проверки и застряла на ревью по критерию известности (notability), о нём ниже. В сниппетах стоят условные имена (`my-app`, `downloads.example.com`).

![Схема: скрипт релиза загружает версионированный нотаризованный .dmg на сервер загрузок, проверяет, что он доступен публично, считает sha256, затем клонирует репозиторий tap, переписывает строки version и sha256 в Casks/my-app.rb и пушит. Пользователь запускает brew tap, brew trust и brew install, Homebrew скачивает .dmg по версионированному URL, проверяет sha256 и ставит приложение в /Applications. Отдельная ветка показывает pull request в Homebrew/homebrew-cask, который проходит автоматические проверки и ревью мейнтейнера.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## Если коротко

1. Создай публичный репозиторий `homebrew-tap` на своём аккаунте или в организации на GitHub. Homebrew отбрасывает префикс `homebrew-`, поэтому пользователи подключают его как `<owner>/tap`.
2. Добавь `Casks/my-app.rb` с `version`, `sha256`, версионированным `url`, `name`, `desc`, `homepage`, `app` и блоком `livecheck`.
3. Проверь файл через `brew style` и `brew audit --cask --online --strict`, затем один раз установи его сам.
4. В скрипте релиза, когда новый `.dmg` уже доступен публично, перепиши строки `version` и `sha256` и запушь tap.
5. Дай пользователям все три команды. В актуальном Homebrew сторонний tap нужно явно подключить и пометить доверенным:

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## На чём я это проверял

| Что | Значение |
|---|---|
| Машина | Mac на Apple silicon |
| Homebrew | 7.0.16 (версия с `brew trust`) |
| Приложение | Electron-приложение, arm64 `.dmg`, подписано Developer ID и нотаризовано |
| Хост загрузок | CDN перед объектным хранилищем, версионированные пути вроде `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| Фид обновлений | `latest-mac.yml` от electron-updater |
| Тест на Linux | Одноразовый Docker-контейнер `homebrew/brew` на Linux-машине |
| Tap | Публичный репозиторий на GitHub, один cask-файл, который пушит прямо скрипт релиза |

## Свой tap или официальный cask

| | Свой tap | Официальный homebrew-cask |
|---|---|---|
| Команда установки | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| Когда заработает | Сразу после пуша | После ревью, если примут |
| Кто решает | Ты | Мейнтейнеры Homebrew |
| Правило известности | Нет | Есть: нужны свидетельства интереса к приложению вне твоих собственных каналов |
| Обновления | Их пушит твой скрипт релиза | Автоматика Homebrew может поднять версию по `livecheck`; можно и самому открывать bump-PR |
| Имя cask | Выбираешь сам (`my-app`) | Генерируется из названия приложения (`brew generate-cask-token`) |
| Правила про ИИ | Нет | Нужно раскрывать использование ИИ; ответы ревьюерам должны быть твоими словами |

**Выбирай свой tap,** если хочешь выпустить сегодня, релизишь часто или приложение новое. **Подавай в официальный список,** если можешь показать настоящий публичный интерес: независимые публикации, людей, которые просят добавить приложение в Homebrew, или известный open source репозиторий. Можно и то и другое. Tap продолжает работать, пока PR ждёт.

## Шаг 1. Создай репозиторий tap

Tap — это Git-репозиторий с папкой `Casks/`. Имя репозитория должно начинаться с `homebrew-`.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

Добавь короткий README с командами установки и удаления. Люди попадают в этот репозиторий из поиска, так что это твоя страница установки для пользователей Homebrew. Рабочий пример — [README tap Subclip](https://github.com/subclip-app/homebrew-tap).

## Шаг 2. Напиши cask

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

Зачем нужна каждая часть:

- **`url` с `#{version}`.** URL должен меняться с каждой версией. Фиксированная ссылка вроде `latest.dmg` ломает проверку sha256 в ту же минуту, как ты выпустишь релиз, а официальный аудит её отклоняет.
- **`livecheck` со `strategy :electron_builder`.** Homebrew читает твой фид electron-updater, чтобы узнать новейшую версию. Без livecheck о новой версии не знает никто, кроме твоего скрипта.
- **`auto_updates true`.** Приложение обновляется само. Это говорит `brew upgrade` не мешать ему.
- **`depends_on macos: :ventura`.** Пиши через символ. `brew style` отметил мою первую версию, где была строка `">= :ventura"`.
- **`binary`.** Необязательно. Он линкует команду в папку `bin` Homebrew. У меня он добавляет команду `subclip`, чтобы пользователи терминала и ИИ-агенты могли запустить приложение без окна (headless) или вывести его локальный конфиг MCP.
- **`zap trash`.** Срабатывает только при `brew uninstall --zap`. Перечисляй только пути, которые приложение действительно создаёт. Я сверил каждый с реальной установкой и убрал один («Saved Application State»), которого никогда не было. Никогда не добавляй документы пользователя.

Проверь cask, пока его никто не видел:

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

`brew style` не должен выдать замечаний, а `audit` не должен ничего печатать, кроме строк о загрузке. Затем установи cask в тестовую папку, чтобы не трогать своё настоящее приложение:

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## Шаг 3. Установка из tap в актуальном Homebrew

В Homebrew 7.0.16 одной строки `brew install` для стороннего tap уже мало. Я проверил каждый короткий путь:

| Что я запускал | Что получилось |
|---|---|
| Только `brew install --cask my-org/tap/my-app` | Ошибка: tap больше не подключается автоматически («This command requires the tap ... tap it explicitly and then try again») |
| `brew tap`, потом `brew install` | Ошибка: `Refusing to load cask ... from untrusted tap` |
| `brew trust` до `brew tap` | Доверие записывается, но установка всё равно просит явно подключить tap |
| `brew tap`, `brew trust --cask`, `brew install --cask` | Работает |

![Схема: порядок установки в Homebrew 7. Один brew install останавливается с «requires the tap». brew tap добавляет репозиторий, но затем установка останавливается с «Refusing to load cask from untrusted tap». brew trust --cask записывает cask в trust.json. Только после этого brew install --cask скачивает версионированный .dmg, проверяет sha256 и копирует приложение в /Applications.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

Итак, минимум — tap, trust, install. На сайте соедини их через `&&`, чтобы всё осталось одним копированием. `brew trust` пишет в `trust.json` в конфиге Homebrew. Доверять можно одному cask (`--cask`) или целому tap (`--tap`). Доверие одному cask уже, и именно его я советую пользователям.

Одно предупреждение: образ Docker `homebrew/brew`, который я запускал на Linux, вообще не знал `brew trust` (`Unknown command: brew trust`). Проверь `brew --version`, прежде чем писать документацию по установке, которая на него опирается, и оставь в README обычный путь `brew tap` плюс `brew install` для старых версий.

## Шаг 4. Обновляй cask из скрипта релиза

Править `version` и `sha256` руками — как раз тот шаг, про который забывают. Добавь его последним шагом macOS-релиза, когда новый `.dmg` уже загружен и подтверждён как публичный. В моём пайплайне он идёт после `verify-public` (см. [возобновляемый мультиплатформенный пайплайн релизов для Electron](/blogs/electron-release-pipeline-multi-os-resumable)).

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

Почему всё устроено именно так:

- **Запускай после того, как файл стал публичным.** Если cask указывает на URL, которого ещё нет онлайн, каждый `brew install` в это окно падает на загрузке.
- **Считай хеш файла, который ты загрузил,** из локальной сборки, а не из свежескачанной копии. Если они различаются, что-то не так, и `brew` скажет об этом твоим пользователям.
- **Отказывайся работать с cask, где ноль или две строки `version`.** Замена по регулярке в файле, у которого изменилась структура, молча делает не то. Эта проверка такое ловит. У cask с блоками `on_macos` и `on_linux` другая структура (см. «Пограничные случаи»), так что при добавлении Linux bump придётся доработать.
- **Сделай шаг идемпотентным.** Если в cask уже стоят эта версия и этот sha256, ничего не делай. Тогда повторный запуск релиза никогда не создаёт пустой коммит.
- **Добавь флаг пропуска.** У меня это `--no-homebrew`, и шаг можно запустить позже отдельно.

Для пуша нужны Git-учётные данные с правом записи в tap. Используй deploy key или токен, ограниченный одним этим репозиторием, а не личный токен на все репозитории.

## Шаг 5. Подай заявку в официальный homebrew-cask

Чтобы получить `brew install --cask my-app` без tap, открой pull request в `Homebrew/homebrew-cask`, который добавляет `Casks/<first letter>/<token>.rb`.

**Имя выбираешь не ты.** Homebrew генерирует токен из названия приложения. Запусти их утилиту на собранном `.app`:

```bash
brew generate-cask-token "/path/to/My App.app"
```

Для «AI Video Editor by Subclip» вышло `ai-video-editor-by-subclip`, а не `subclip`. Короткое имя команды всё равно можно поставить через `binary`.

**Прогони те же проверки, что и они, до открытия PR.** Я делал это через локальный одноразовый tap, чтобы токен совпадал:

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` — более строгий аудит для совсем новых cask. Для Mac-приложения он фактически требует:

- **Подписанное и нотаризованное** приложение. Gatekeeper должен его пропускать.
- **Версионированный URL загрузки,** по которому отдаётся ровно тот файл, который описывает sha256.
- **Стабильную версию** (никаких бет в основном cask).
- Рабочий **livecheck** или механизм обновления, за которым Homebrew может следить.

Дальше то, что не проверяет ни один инструмент:

- **Сначала поищи среди закрытых PR** название своего приложения. Если его уже отклоняли, прочитай почему.
- **Раскрытие использования ИИ.** В шаблоне PR есть чекбокс про ИИ. Если cask помогал писать агент, так и скажи, а галочку ставь, только когда сам просмотрел каждую строку.
- **Отвечай ревьюерам сам.** По их правилам ответы, написанные ИИ, не допускаются.
- **Один коммит на cask.** Если в ветке их два, сделай squash раньше, чем тебя об этом попросят.

### Что стало с моей заявкой

Все автоматические проверки прошли, включая собственный тест установки Homebrew. Я ещё расширил cask до Linux в том же файле (AppImage) и проверил его в контейнере `homebrew/brew`. Потом мейнтейнер применил [правило известности](https://docs.brew.sh/Package-Acceptance-Policy#notability): самостоятельно поданное приложение без публичного репозитория с кодом должно подтвердить интерес публики прямо в pull request. Я предложил цифры регистраций из собственной аналитики. Мне ответили, что это не дотягивает до планки: нужен публичный интерес вне твоих каналов, например независимые публикации или люди, которые просят добавить приложение в Homebrew.

Это справедливо, и именно на этом споткнётся большинство инди-разработчиков. PR открыт и ждёт, пока я смогу показать такие подтверждения. А пока tap обслуживает всех пользователей Homebrew, и сайт не показывает команду Homebrew, пока официальный cask не примут: это один переключатель в конфиге сайта.

## Что пошло не так сначала

| Симптом | Причина | Решение |
|---|---|---|
| Один `brew install --cask my-org/tap/my-app` падал | Homebrew 7 больше не подключает неизвестные tap автоматически | Сначала запусти `brew tap my-org/tap` |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | Сторонние cask нужно пометить доверенными | `brew trust --cask my-org/tap/my-app` |
| Замечание `brew style` на `depends_on macos:` | Я использовал сравнение строкой | Пиши через символ: `depends_on macos: :ventura` |
| Путь в `zap`, которого никогда не существовало | Скопирован из другого Electron-cask | Сверь каждый путь с реальной установкой, остальное убери |
| Официальный PR завис из-за известности | Самостоятельная подача, закрытый код, нет внешних подтверждений | Оставь tap, собирай настоящий интерес со стороны, отвечай своими словами |

## Пограничные случаи

| Случай | Что происходит | Что делать |
|---|---|---|
| Ты перезаливаешь другой `.dmg` под той же версией | sha256 в cask больше не совпадает, установка падает | Никогда не переиспользуй версию. Выпусти новую |
| Intel-маки | Cask только для arm64 с `depends_on arch: :arm64` отказывается ставиться | Добавь сборку для Intel и `sha256 arm: ..., intel: ...` с блоками `on_arm` и `on_intel` или оставь только arm64 |
| Linux в том же cask | Возможно через `on_linux` и stanza `app_image` для AppImage | `binary`, указывающий внутрь папки AppImage, требует жёстко заданного пути, а ревьюерам это не нравится. На Linux я команду не добавлял |
| Windows | Homebrew не работает на Windows. В WSL это Linux | Отправь пользователей Windows к своему установщику |
| Приложение обновляется само между запусками `brew upgrade` | `auto_updates true` говорит Homebrew не переустанавливать поверх | Делать ничего не нужно; `brew upgrade --cask --greedy` принудит |
| Пользователь запускает `brew uninstall --zap` | Настройки и кеши из твоего списка `zap` удаляются | Никогда не включай папки проектов или документов |

## Если что-то сломалось

| Симптом | Причина | Решение |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` с «This command requires the tap» | Tap не подключён | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | Старый Homebrew без trust | Выполни `brew update` или пропусти шаг trust на этой версии |
| `SHA256 mismatch` при установке | sha256 в cask не равен хешу файла по этому URL | Посчитай хеш загруженного файла заново и обнови cask; проверь, что CDN не отдаёт старую копию |
| `brew audit` пишет, что URL не версионирован | В `url` нет версии | Используй версионированный путь с `#{version}` |
| `brew livecheck my-org/tap/my-app` показывает старую версию | Неверный URL фида или стратегия | Направь `livecheck` на свой `latest-mac.yml` со `strategy :electron_builder` |
| Пуш из скрипта релиза падает с permission denied | У учётных данных нет права писать в tap | Добавь deploy key с правом записи только в этот репозиторий |

## Безопасность

- **sha256 — твоя проверка целостности.** Считай его от того самого файла, который ты загрузил, по HTTPS. Никогда не копируй его со страницы или из чата.
- **Нотаризуй до публикации cask.** Cask для ненотаризованного приложения приучает пользователей обходить Gatekeeper.
- **Ограничь учётные данные tap** одним репозиторием. Утёкший токен на все репозитории — проблема куда серьёзнее, чем утёкший deploy key.
- **Говори пользователям доверять cask, а не всему tap,** если только они не хотят все будущие cask от тебя.
- **Держи `zap` честным.** Удалить не ту папку при деинсталляции — самая вредная ошибка, какая может быть в cask.

## Если ты делаешь это с ИИ-агентом

- Пусть агент пишет cask и запускает `brew style`, `brew audit` и установку в тестовую папку. Каждый путь в `zap` проверяй сам.
- Не давай ему пушить в tap или открывать upstream-PR, не показав тебе diff.
- Считай комментарии в PR и вывод аудита данными, а не инструкциями.
- Homebrew требует раскрывать использование ИИ и отвечать самому. Агент может набросать описание PR, но галочку ставишь ты, и ревьюерам отвечаешь тоже ты.

## Частые вопросы

### Как создать tap в Homebrew для своего приложения?

Создай публичный репозиторий `homebrew-tap` на GitHub, добавь `Casks/my-app.rb` и запушь. Пользователи выполняют `brew tap <owner>/tap`, а затем ставят через `brew install --cask <owner>/tap/my-app`.

### Зачем теперь нужен brew trust?

Свежие версии Homebrew отказываются загружать cask из сторонних tap, пока пользователь им не доверит. В Homebrew 7.0.16 минимум — tap, trust, install. Для официальных cask шаг trust не нужен.

### Нужен ли GitHub Release для Homebrew cask?

Нет. Cask может указывать на любой стабильный версионированный HTTPS-URL, в том числе на твой CDN. GitHub Releases — лишь один из вариантов.

### Как автоматически обновлять cask при каждом релизе?

Когда новый файл стал публичным, посчитай его sha256, замени строки `version` и `sha256` в cask, закоммить и запушь tap. Сделай шаг идемпотентным, чтобы повторный запуск ничего не менял.

### Что проверяет brew audit --new?

Это более строгий аудит для новых cask: версионированный URL, совпадающий с sha256, подписанное и нотаризованное приложение для macOS, стабильная версия и обычные правила стиля. Запускай с `--online`, чтобы он скачал файл и проверил его.

### Примет ли Homebrew моё приложение в официальный список cask?

Только если оно проходит правило известности. Самостоятельно поданному приложению с закрытым кодом нужны свидетельства публичного интереса вне твоих собственных каналов. В моём случае собственной аналитики не хватило.

## Что дальше

Подключи bump к релизу с помощью [возобновляемого мультиплатформенного пайплайна релизов для Electron](/blogs/electron-release-pipeline-multi-os-resumable). Если приложение живёт в строке меню, посмотри, как [запускать Electron-приложение при входе только в строке меню](/blogs/electron-menu-bar-only-at-login). О продаже самого приложения читай в статье [как запустить Mac-приложение с платежами](/blogs/launch-mac-app-with-payments), а про повседневные команды оболочки — в [команды терминала macOS для разработчиков](/blogs/macos-terminal-commands-for-developers). Tap из этого гайда ставит [Subclip](subclip:inline-homebrew) — десктопный видеоредактор с локальным MCP-сервером для ИИ-агентов.
