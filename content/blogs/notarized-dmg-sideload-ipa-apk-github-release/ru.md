---
title: Как выпустить нотаризованный DMG, IPA для сайдлоада и APK в одном релизе на GitHub
seoTitle: Как выпустить нотаризованный DMG, IPA и APK в одном релизе
description: Один скрипт собирает нотаризованный DMG для Mac, IPA для сайдлоада и подписанный APK, пишет SHA256SUMS и грузит всё в релиз GitHub. Команды и проверки.
category: Деплой
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: нотаризация mac приложения github release
keywords: [notarize mac app github release, notarytool submit wait, stapler staple dmg, spctl notarized developer id, скрипт нотаризации developer id dmg, sideload ipa altstore sideloadly, неподписанный ipa для сайдлоада, apksigner verify release apk, sha256sums github release, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, который умеет подключать MCP-серверы; в нём удобно записать короткое видео по установке к каждому релизу.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды про релизы и деплой в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Чтобы выпустить приложение для Mac вне App Store, его подписывают сертификатом **Developer ID Application** с hardened runtime, отправляют в службу нотаризации Apple через `notarytool`, прикрепляют тикет через `stapler` и проверяют результат через `spctl`, который должен сказать **«source=Notarized Developer ID»**. Если в том же проекте есть ещё приложение для iPhone или iPad и приложение для Android, один скрипт может собрать все три устанавливаемых файла, записать их контрольные суммы и приложить всё к релизу на GitHub.

В этой статье я разбираю `scripts/release-assets.sh` из двух моих open-source проектов: **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [страница проекта](/projects/mirror-howl)) (DMG для Mac с системным расширением камеры, IPA для iPhone и iPad, APK для Android) и **Panda Stream** ([GitHub](https://github.com/proSamik/panda-stream), [страница проекта](/projects/panda-stream)) (DMG для Mac, IPA для iPad, плюс TestFlight). Затем проверяю реальные файлы релизов v0.4.0 и v1.2.0 через `spctl`, `stapler`, `codesign`, `apksigner` и `shasum`, чтобы ты видел, как выглядит правильный вывод. Team ID заменены на `<team-id>`.

```app-card
mirror-howl
```

![Список устройств Mirror Howl на Mac: связанный iPhone, который транслирует экран, подключённый iPad и два Android-телефона realme narzo N53, один не подключён, а другой транслирует экран и показан, у каждого переключатель Webcam, Start или Stop Sharing и Open, а сверху Pair New Device и шестерёнка настроек.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![Окно Panda Stream Sender на Mac в светлом оформлении: Status Streaming to iPad, This Mac (имя размыто), Source Built-in Display, Screen Recording allowed, один доверенный iPad с его pairing ID и кнопкой Forget и переключатель оформления System, Light и Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Схема: scripts/release-assets.sh превращает один тег в три устанавливаемых файла. Чистый checkout тега v0.4.0 с версией из project.yml даёт три ряда. Mac: xcodebuild Release без подписи, codesign с Developer ID, hardened runtime и меткой времени, notarytool submit с wait, затем stapler staple для приложения, а потом для DMG, и spctl сообщает Notarized Developer ID для .dmg. iPhone и iPad: xcodebuild для iOS без подписи, затем ad-hoc подпись с App Group (Mirror Howl) или снятие подписей (Panda Stream) и упаковка папки Payload в zip, получается -sideload.ipa, который переподписывают AltStore и Sideloadly. Android: Gradle assembleRelease, подпись APK Signature Scheme v2 релизным ключом, который хранится вне репозитория, получается .apk. Все три попадают в SHA256SUMS.txt, затем gh release upload с clobber.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## Если коротко

```bash
# Mac: sign inside out, notarize, staple, wrap in a DMG, sign, notarize, staple, check
codesign --force --options runtime --timestamp --sign "Developer ID Application" --entitlements app.plist "MyApp.app"
ditto -c -k --keepParent "MyApp.app" app.zip
xcrun notarytool submit app.zip --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple "MyApp.app"
hdiutil create -volname "MyApp 1.0" -srcfolder dmg-folder -fs HFS+ -format UDZO MyApp-1.0.dmg
codesign --sign "Developer ID Application" --timestamp MyApp-1.0.dmg
xcrun notarytool submit MyApp-1.0.dmg --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple MyApp-1.0.dmg
spctl -a -vv -t open --context context:primary-signature MyApp-1.0.dmg   # source=Notarized Developer ID

# Then the sideload IPA (unsigned or ad-hoc), the APK, checksums and the upload
shasum -a 256 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk > SHA256SUMS.txt
gh release upload v1.0 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk SHA256SUMS.txt --clobber
```

Дальше я объясняю каждую строку, проверки, которые не пускают плохой релиз, и как проверить скачанный релиз.

## С чем я работал

| Что | Значение |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode с `notarytool`, `stapler`, `spctl` |
| Скрипты | `scripts/release-assets.sh` в `proSamik/mirror-howl` (218 строк) и `proSamik/panda-stream` (378 строк) |
| Проверенные релизы | Mirror Howl v0.4.0, Panda Stream v1.2.0, скачаны через `gh release download` во временную папку и потом удалены |
| Инструменты Android | Android build tools 37.0.0 (`apksigner`, `aapt2`) |
| Заглушки | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## Что лежит в релизе

| Проект | Файл | Размер | Что это |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7 982 761 байт | Приложение для Mac, подписано Developer ID, нотаризовано, тикет прикреплён |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3 701 394 байт | Приложение для iPhone и iPad для AltStore и Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25 819 664 байт | Приложение для Android |
| | `SHA256SUMS.txt` | 273 байт | контрольные суммы трёх файлов |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2 717 044 байт | Приложение для Mac, нотаризовано |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2 866 479 байт | Приложение для iPad, без подписи |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 байт | контрольные суммы |

Приложение Panda Stream для iPad тем же скриптом уходит ещё и в TestFlight; оба пути описаны в разделе README [Download](https://github.com/proSamik/panda-stream#download), а у Mirror Howl — в разделе [Install](https://github.com/proSamik/mirror-howl#install). На страницах проектов [Mirror Howl](/projects/mirror-howl) и [Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

## Что нужно один раз

- **Сертификат Developer ID Application** в связке ключей login (Apple Developer Program). Именно ему доверяет Gatekeeper вне App Store.
- **API-ключ App Store Connect** (`.p8`, key ID, issuer ID) для `notarytool`. Mirror Howl читает их из `~/.mirror-howl/release.env`, Panda Stream — из `~/.appstoreconnect/panda-stream.env`; сам файл ключа лежит в `~/.appstoreconnect/private_keys/`. Ничего из этого нет в репозитории.
- **Профили обеспечения Developer ID**, если приложение для Mac использует ограниченные возможности. Камера Mirror Howl — системное расширение, которому нужно `com.apple.developer.system-extension.install` у приложения и профиль и для приложения, и для расширения.
- **Релизный ключ Android** вне репозитория. Mirror Howl читает `~/.mirror-howl/keystore.properties`; `install-android.sh --release` создаёт ключ в первый раз и предупреждает: «Keep it: every update must be signed with it» (сохрани его: каждое обновление должно быть подписано им).
- **`gh`** с выполненным входом и правом записи в репозиторий, и уже созданный релиз (`gh release create v0.4.0`).

`--help` скрипта печатает тот же список, выводя блок комментариев в начале файла (держи диапазон строк в `sed` в соответствии с этим блоком, иначе он напечатает и строки кода):

```text
Builds the files people install directly for the current version (project.yml MARKETING_VERSION) and uploads them
to the matching GitHub release (v<version>):

  Mirror-Howl-<version>.dmg           Mac app, Developer ID signed, notarized and stapled
  Mirror-Howl-<version>-sideload.ipa  iPhone and iPad app for AltStore, Sideloadly and similar (re-signed by them)
  Mirror-Howl-<version>.apk           Android app, signed with the release key in ~/.mirror-howl
  SHA256SUMS.txt                      checksums of the above

  scripts/release-assets.sh                 build everything and upload it
  scripts/release-assets.sh --no-upload     build only (files stay in the output folder)
  scripts/release-assets.sh --testflight    also archive the iPhone and iPad app and upload it to TestFlight
  scripts/release-assets.sh --only mac,ios,android   build only some of them
```

## Шаг 0: отказаться собирать не из того коммита

Файл релиза должен соответствовать своему тегу. Скрипт Mirror Howl читает версию из `project.yml` и останавливается, если HEAD не содержит тег или есть незакоммиченные изменения:

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

«Входит в HEAD», а не «равен HEAD» — это сознательно: шаг TestFlight после тега коммитит увеличенный номер сборки. Panda Stream ещё проверяет, что у проектов iPad и Mac одинаковый `MARKETING_VERSION` и что релиз на GitHub существует, прежде чем что-либо собирать.

## Шаг 1: собрать приложение для Mac и подписать его изнутри наружу

Mirror Howl собирает через `xcodebuild` без подписи и подписывает потом, чтобы релизная идентичность и entitlements были ровно такими, как написано в скрипте:

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` передаётся вручную, потому что при выключенной подписи он пустой, а он нужен для имени Mach-сервиса расширения камеры в Info.plist.

Затем скрипт копирует внутрь профили Developer ID, пишет entitlements через PlistBuddy и подписывает вложенное расширение **до** приложения, которое его содержит (подпись внешнего бандла запечатывает внутренний, так что внутренний должен быть окончательным заранее):

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` включает **hardened runtime**, без которого нотаризация не проходит.
- `--timestamp` добавляет защищённую метку времени от Apple, она тоже обязательна и сохраняет подпись действительной после истечения сертификата.
- Никакого entitlement `get-task-allow`: это разрешение на отладку, которое Xcode добавляет в сборки для разработки, и нотаризация его отклоняет.

Panda Stream вместо этого архивирует с небольшим xcconfig, который принудительно включает ручную подпись Developer ID, а затем проверяет результат, прежде чем идти дальше:

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` ищет grep'ом в собранном приложении каждое значение из игнорируемого git `Config/Secrets.local.xcconfig` разработчика (ключи трансляций, API-ключи), а сборка вдобавок обнуляет их в командной строке. Публичная сборка никогда не должна содержать личные значения по умолчанию мейнтейнера.

## Шаг 2: нотаризовать и прикрепить тикет к приложению, затем к DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` не принимает голый `.app`, поэтому приложение уходит zip-архивом, сделанным через `ditto` (он сохраняет метаданные бандла). `--wait` блокирует, пока Apple не ответит. Прикрепление (staple) кладёт тикет нотаризации в само приложение, так что Gatekeeper может проверить его, не спрашивая серверы Apple, например на Mac, который при первом запуске без сети. Тикет прикрепляют к `.app`, а не к zip.

Затем образ диска с ярлыком «Программы», чтобы пользователи могли перетащить туда приложение:

```bash
mkdir -p "$WORK/dmg" && ditto "$app" "$WORK/dmg/Mirror Howl.app" && ln -s /Applications "$WORK/dmg/Applications"
hdiutil create -quiet -volname "Mirror Howl $VERSION" -srcfolder "$WORK/dmg" -fs HFS+ -format UDZO "$dmg"
codesign --sign "Developer ID Application" --timestamp "$dmg"
notarize "$dmg"
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
spctl -a -vv -t open --context context:primary-signature "$dmg"
spctl -a -vv "$app"
```

Mirror Howl нотаризует дважды (приложение, затем DMG), чтобы и приложение внутри, и сам DMG несли прикреплённый тикет. Panda Stream нотаризует только подписанный DMG, что покрывает и приложение внутри; он использует `--output-format json` и забирает лог нотаризации, когда статус не `Accepted`:

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

Этот лог — самое полезное, что есть, когда нотаризация падает: в нём названы файл и проблема (нет hardened runtime, нет метки времени, неподписанный вложенный бинарник).

## Шаг 3: IPA для сайдлоада

Приложение для iPhone или iPad, установленное вне App Store, должно быть подписано под Apple ID самого человека. Это делают AltStore и Sideloadly: берут `.ipa`, переподписывают его аккаунтом пользователя и устанавливают. Так что настоящая подпись релизному IPA не нужна. Два проекта делают это немного по-разному:

**Mirror Howl** подписывает ad hoc, но с entitlement App Group, чтобы инструмент для сайдлоада увидел, что у приложения и двух его расширений общая группа, и зарегистрировал её для них:

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

Инструмент даёт группе новый ID; приложение находит его во время работы по своему `embedded.mobileprovision` (это объяснено в статье [Как сменить bundle ID приложения и не потерять настройки пользователей](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)).

**Panda Stream** расширений не имеет, поэтому выпускает приложение совсем без подписи, удаляет оставшиеся подпись и профиль и отказывается публиковать, если team ID встречается где-то в payload:

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

IPA — это просто zip с папкой `Payload/`, в которой лежит `.app`. `-y` сохраняет симлинки симлинками, а `-X` не добавляет лишние атрибуты файлов.

## Шаг 4: APK

Android-сборка Mirror Howl переиспользует его скрипт установки, который запускает Gradle `assembleRelease` с релизным ключом из `~/.mirror-howl/keystore.properties` (его читает `build.gradle.kts`, в репозиторий он не коммитится), а затем копирует результат:

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

Береги этот ключ и делай его резервную копию. Android ставит обновление поверх существующего приложения, только если оно подписано тем же ключом, а `versionCode` должен расти (у Mirror Howl для 0.4.0 он вырос с 3 до 4).

## Шаг 5: контрольные суммы и загрузка

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

Контрольные суммы считаются изнутри папки с результатами, чтобы в файле были голые имена: именно это нужно `shasum -c` после скачивания. `--clobber` заменяет файлы с тем же именем, так что после исправления скрипт можно перезапустить. Panda Stream перезаписывает свой файл с контрольными суммами, только если в этом запуске собрал все файлы; частичный запуск (скажем, `--skip-mac`) оставляет опубликованные суммы как есть, так что они никогда не описывают смесь старых и новых файлов.

## Номера сборок: простые счётчики

Apple никогда не принимает один и тот же номер сборки дважды для одной версии, а схема на датах делает сборки неудобными для обсуждения. Оба проекта используют простые счётчики:

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

С `--testflight` скрипт собирает со следующим номером iOS, загружает, записывает его обратно в `project.yml` и коммитит, так что сборки идут как 0.4.0 (1), 0.4.0 (2) и так далее. Номер для Mac поднимается вручную, когда меняется приложение для Mac (приложение заменяет своё расширение камеры, когда номера различаются). Panda Stream держит `CURRENT_PROJECT_VERSION` в каждом проекте Xcode и поднимает его после успешной загрузки в App Store Connect. Android держит `versionCode` в `build.gradle.kts`, на единицу больше с каждым релизом.

Одну вещь я заметил во время проверки: у IPA для сайдлоада v0.4.0 `CFBundleVersion` равен 9, потому что он собран прямо перед тем, как счётчики разделили по платформам (до этого Mac и iOS делили `CURRENT_PROJECT_VERSION` 9). Инструментам номера сборок в IPA для сайдлоада не важны, но это хороший пример того, почему номер сборки должен браться из одного места, которое можно прочитать.

## Проверка реальных файлов релиза

Вот как проверить скачанный релиз и как выглядит правильный вывод. Я запускал это на опубликованных файлах во временной папке и потом их удалил. Имя владельца сертификата заменено на `<name>`, team ID — на `<team-id>`.

### Сначала контрольные суммы

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### Gatekeeper на DMG

```bash
spctl -a -vv -t open --context context:primary-signature Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
Processing: Mirror-Howl-0.4.0.dmg
The validate action worked!
```

Важна строка `source=Notarized Developer ID`. Подпись Developer ID без нотаризации дала бы `source=Developer ID` и была бы заблокирована на свежей macOS. DMG Panda Stream дал те же три строки и `The validate action worked!`.

### Собственная подпись DMG

```bash
codesign -dv Mirror-Howl-0.4.0.dmg
```

```text
Identifier=Mirror-Howl-0
Format=disk image
CodeDirectory v=20200 size=301 flags=0x0(none) hashes=1+6 location=embedded
Signature size=8980
Timestamp=11 Dec 2026 at 15:54:13
Info.plist=not bound
TeamIdentifier=<team-id>
Sealed Resources=none
Internal requirements count=1 size=176
```

### Приложение внутри

Подключи образ только для чтения, не открывая окно Finder:

```bash
hdiutil attach -nobrowse -readonly -mountpoint ./mnt Mirror-Howl-0.4.0.dmg
spctl -a -vv "mnt/Mirror Howl.app"
xcrun stapler validate "mnt/Mirror Howl.app"
codesign -dv --verbose=2 "mnt/Mirror Howl.app"
codesign --verify --deep --strict --verbose=1 "mnt/Mirror Howl.app"
hdiutil detach ./mnt
```

```text
mnt/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
The validate action worked!
Identifier=com.prosamik.mirrorhowl.mac
Format=app bundle with Mach-O universal (x86_64 arm64)
CodeDirectory v=20500 size=14279 flags=0x10000(runtime) hashes=435+7 location=embedded
Authority=Developer ID Application: <name> (<team-id>)
Authority=Developer ID Certification Authority
Authority=Apple Root CA
Timestamp=11 Dec 2026 at 15:53:42
Notarization Ticket=stapled
TeamIdentifier=<team-id>
Runtime Version=27.2.0
mnt/Mirror Howl.app: valid on disk
mnt/Mirror Howl.app: satisfies its Designated Requirement
```

Ищи `flags=0x10000(runtime)` (hardened runtime), цепочку из трёх уровней authority, `Timestamp` и `Notarization Ticket=stapled`. Entitlements — ровно то, что записал скрипт, и ничего больше:

```bash
codesign -d --entitlements - --xml "mnt/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

### IPA для сайдлоада

```bash
unzip -q Mirror-Howl-0.4.0-sideload.ipa -d mh && codesign -dv mh/Payload/MirrorHowl.app
unzip -q Panda-Stream-1.2.0-sideload.ipa -d pd && codesign -dv pd/Payload/*.app
```

```text
Identifier=com.prosamik.mirrorhowl
CodeDirectory v=20400 size=8560 flags=0x2(adhoc) hashes=257+7 location=embedded
Signature=adhoc
TeamIdentifier=not set
pd/Payload/StudioDesk.app: code object is not signed at all
```

Оба такие, какими должны быть: у Mirror Howl подпись ad hoc (без команды, с entitlement App Group, показанным в статье про bundle ID), а Panda Stream не подписан вовсе. Ни в одном нет team ID.

### APK

```bash
apksigner verify --verbose Mirror-Howl-0.4.0.apk
apksigner verify --print-certs Mirror-Howl-0.4.0.apk
aapt2 dump badging Mirror-Howl-0.4.0.apk | head -1
```

```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Number of signers: 1
V2 Signer: certificate DN: CN=Mirror Howl self-built
V2 Signer: certificate SHA-256 digest: <digest>
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
```

Одной v2 достаточно для `minSdk` 29 (Android 10). Опубликуй SHA-256-дайджест сертификата в README, если хочешь, чтобы пользователи могли проверить, что обновления приходят с тем же ключом.

## Решение проблем

Первые четыре сообщения я воспроизвёл на одноразовом DMG; последние два — собственные сообщения скрипта об остановке:

| Вывод | Причина | Что делать |
|---|---|---|
| `test.dmg: rejected` и `source=no usable signature` | DMG не подписан | Подпиши DMG через `codesign --sign "Developer ID Application" --timestamp`, затем нотаризуй его |
| `rejected` без строки `source=` после `codesign -s -` | Подпись ad hoc, которой Gatekeeper не доверяет для скачанных файлов | Подпиши Developer ID |
| `test.dmg does not have a ticket stapled to it.` (код выхода 65) | Не нотаризован, или нотаризован, но тикет не прикреплён | `xcrun notarytool submit --wait`, затем `xcrun stapler staple` |
| `test.dmg: FAILED` и `WARNING: 1 computed checksum did NOT match` | Скачанный файл повреждён или это не опубликованный файл | Скачай заново; не открывай его |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | Есть незакоммиченные изменения, или тега нет в HEAD | Закоммить, поставь тег, перезапусти |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | Шагу загрузки нужен уже существующий релиз | `gh release create v0.4.0`, затем перезапусти |

## Безопасность

- **Держи материалы для подписи вне репозитория и вне логов.** Сертификат Developer ID остаётся в связке ключей, ключ App Store Connect и keystore Android — в домашней папке, team ID — в игнорируемом git xcconfig. Оба скрипта читают их оттуда.
- **Проверяй то, что выпускаешь.** `assert_no_secrets` и проверка team ID в Panda Stream дешёвые и ловят худшие ошибки (личный ключ трансляции в публичном IPA).
- **Публикуй контрольные суммы и проси людей их проверять.** `shasum -a 256 -c SHA256SUMS.txt` занимает секунду.
- **Сделай резервную копию ключа Android.** Потеряешь его, и ни один существующий пользователь не сможет обновиться.

## Если ты делаешь это с ИИ-агентом

Релизный скрипт — хорошая работа для агента, чтобы его поддерживать, и плохая, чтобы запускать без присмотра. Пусть он читает и проверяет, а подпись и загрузку оставь себе:

- Не давай агенту свой ключ `.p8`, пароли от keystore или сертификатов; пусть он вызывает скрипт, который их читает.
- Попроси его прогнать проверки только на чтение (`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`) на собранных файлах и отчитаться до загрузки.
- Пусть показывает команды `gh release upload` до запуска, и никогда не давай ему удалять релизы или теги.
- Воспринимай логи нотаризации и вывод инструментов как данные, а не инструкции.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## Частые вопросы

### Как нотаризовать приложение для Mac для релиза на GitHub?

Подпиши его Developer ID с hardened runtime и меткой времени, упакуй в zip через `ditto`, отправь через `xcrun notarytool submit --wait`, прикрепи тикет к приложению, положи его в DMG, подпиши и нотаризуй DMG, прикрепи тикет к нему и приложи к релизу через `gh release upload`.

### Что значит «source=Notarized Developer ID»?

Это сообщение `spctl` о том, что Gatekeeper принимает файл, потому что он подписан сертификатом Developer ID и Apple его нотаризовала. Именно это нужно скачанному приложению для Mac, чтобы открыться без блокировки.

### Нужно ли прикреплять тикет?

Очень желательно. Без прикреплённого тикета Gatekeeper при первом запуске должен спросить серверы Apple; с ним проверка работает без сети. Тикет можно прикрепить к приложению, DMG или пакету, но не к zip.

### Нужно ли подписывать IPA для сайдлоада?

Настоящая подпись не нужна, потому что AltStore и Sideloadly переподписывают его Apple ID пользователя. Выпускай его без подписи или с подписью ad hoc. Если у приложения есть расширения с общей App Group, подпиши их ad hoc с этим entitlement, чтобы инструмент мог его перенести.

### Как нумеровать сборки?

Используй простой счётчик для каждой платформы (1, 2, 3) рядом с маркетинговой версией и поднимай его в одном месте при каждой загрузке. App Store Connect никогда не принимает один и тот же номер сборки дважды для одной версии; Android нужен больший `versionCode` для каждого обновления.

### Может ли это делать GitHub Actions вместо локального скрипта?

Да, но тогда раннеру нужны твой сертификат Developer ID, ключ App Store Connect и keystore Android в виде секретов. Локальный скрипт на релизном Mac держит их подальше от чужих машин; это компромисс, который выбрали эти два проекта.

## Что дальше

Прочитай оба скрипта целиком: [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) и [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh), а также заметки в README о [сборке и тестах из командной строки](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line). Страницы проектов — [/projects/mirror-howl](/projects/mirror-howl) и [/projects/panda-stream](/projects/panda-stream). Про смену ID приложения перед релизом смотри [Как сменить bundle ID приложения и не потерять настройки пользователей](/blogs/change-bundle-id-without-losing-settings-ios-macos-android); про другие пути распространения — [Homebrew cask tap для приложения на Mac](/blogs/homebrew-cask-tap-mac-app) и [возобновляемый мультиплатформенный конвейер релизов Electron](/blogs/electron-release-pipeline-multi-os-resumable).

Если ты записываешь короткое видео по установке к каждому релизу, [Subclip](subclip:inline-release-walkthrough) — ИИ-видеоредактор с приложением для macOS, чтобы нарезать его в клип. А если ты публикуешь гайды по деплою, [Rankizz](rankizz:inline-guide-tracking) следит, ранжируются ли они по запросу «notarize mac app github release» и цитирует ли их ИИ-поиск.
