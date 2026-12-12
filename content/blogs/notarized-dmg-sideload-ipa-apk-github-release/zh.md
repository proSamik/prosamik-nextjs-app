---
title: 如何在一个 GitHub Release 里同时发布已公证的 DMG、侧载 IPA 和 APK
seoTitle: 一个 Release 同时发布已公证 DMG、侧载 IPA 和 APK
description: 一个脚本构建已公证的 Mac DMG、侧载 IPA 和签名的 APK，生成 SHA256SUMS 并上传到 GitHub Release。附真实命令和校验方法。
category: 部署
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: mac 应用公证 github release
keywords: [mac 应用公证 github release, notarytool submit wait, stapler staple dmg, spctl notarized developer id, developer id dmg 公证脚本, 侧载 ipa altstore sideloadly, 未签名 ipa 侧载, apksigner verify release apk, sha256sums github release, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip 是一款 AI 视频编辑器，macOS 版可以连接 MCP 服务器，很适合给每个版本录一段简短的安装演示。
rankizzBlurb: Rankizz 会追踪你的发布和部署教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

要在 App Store 之外发布 Mac 应用，流程是：用 **Developer ID Application** 证书加 hardened runtime 签名，用 `notarytool` 提交给 Apple 的公证服务，用 `stapler` 把公证票据装订上去，再用 `spctl` 检查结果，它应该显示 **"source=Notarized Developer ID"**。如果同一个项目还有 iPhone 或 iPad 应用和 Android 应用，一个脚本就能把三种安装文件都构建出来，生成校验和，再全部挂到一个 GitHub Release 上。

这篇文章拆解我两个开源项目里的 `scripts/release-assets.sh`：**Mirror Howl**（[GitHub](https://github.com/proSamik/mirror-howl)，[项目页](/projects/mirror-howl)），包含带摄像头系统扩展的 Mac DMG、iPhone 和 iPad 的 IPA、Android APK；以及 **Panda Stream**（[GitHub](https://github.com/proSamik/panda-stream)，[项目页](/projects/panda-stream)），包含 Mac DMG、iPad IPA，外加 TestFlight。然后我用 `spctl`、`stapler`、`codesign`、`apksigner` 和 `shasum` 校验真实的 v0.4.0 和 v1.2.0 发布文件，让你看看正确的输出长什么样。Team ID 都换成了 `<team-id>`。

```app-card
mirror-howl
```

![Mac 上的 Mirror Howl 设备列表：一台已配对、正在共享屏幕的 iPhone，一台已连接的 iPad，以及两台 realme narzo N53 Android 手机，一台未连接，一台正在共享屏幕并显示画面。每台设备都有 Webcam 开关、开始或停止共享和打开按钮，顶部是配对新设备和设置齿轮。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![Mac 上浅色外观的 Panda Stream Sender 窗口：状态为正在推流到 iPad，本机（名称已模糊），来源为内建显示器，已允许屏幕录制，一台受信任的 iPad 及其配对 ID 和忘记按钮，还有跟随系统、浅色、深色的外观切换。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![示意图：scripts/release-assets.sh 把一个 tag 变成三种安装文件。从 project.yml 读取版本号、干净检出的 v0.4.0 tag 分成三路。Mac：xcodebuild 构建未签名的 Release，用 Developer ID、hardened runtime 和时间戳做 codesign，notarytool submit 加 wait，然后先给应用、再给 DMG 做 stapler staple，最后 spctl 对 .dmg 报告 Notarized Developer ID。iPhone 和 iPad：xcodebuild 构建未签名的 iOS 应用，然后带 App Group 做 ad-hoc 签名（Mirror Howl）或去掉签名（Panda Stream），把 Payload 文件夹打成 zip，得到一个由 AltStore 和 Sideloadly 重新签名的 -sideload.ipa。Android：Gradle assembleRelease，用放在仓库之外的发布密钥以 APK Signature Scheme v2 签名，得到 .apk。三个文件都写进 SHA256SUMS.txt，再用 gh release upload 加 clobber 上传。](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## 先说结论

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

下面逐行解释，讲清楚哪些检查能拦住有问题的版本，以及怎么校验你下载到的发布文件。

## 我的环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air，macOS 27.2.1，Xcode 自带 `notarytool`、`stapler`、`spctl` |
| 脚本 | `proSamik/mirror-howl` 里的 `scripts/release-assets.sh`（218 行）和 `proSamik/panda-stream` 里的同名脚本（378 行） |
| 校验过的版本 | Mirror Howl v0.4.0、Panda Stream v1.2.0，用 `gh release download` 下载到临时文件夹，用完即删 |
| Android 工具 | Android build tools 37.0.0（`apksigner`、`aapt2`） |
| 占位符 | `<team-id>`、`<key-id>`、`<issuer-id>`、`<name>` |

## 一个版本包含什么

| 项目 | 文件 | 大小 | 说明 |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7,982,761 字节 | Mac 应用，Developer ID 签名，已公证并装订 |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3,701,394 字节 | iPhone 和 iPad 应用，用于 AltStore 和 Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25,819,664 字节 | Android 应用 |
| | `SHA256SUMS.txt` | 273 字节 | 上面三个文件的校验和 |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2,717,044 字节 | Mac 应用，已公证 |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2,866,479 字节 | iPad 应用，未签名 |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 字节 | 校验和 |

Panda Stream 的 iPad 应用也由同一个脚本上传到 TestFlight；README 的 [Download](https://github.com/proSamik/panda-stream#download) 一节讲了两种安装方式，Mirror Howl 的在 [Install](https://github.com/proSamik/mirror-howl#install) 一节。[Mirror Howl](/projects/mirror-howl) 和 [Panda Stream](/projects/panda-stream) 的项目页集中放了截图、功能介绍和所有下载。

## 只需准备一次的东西

- **Developer ID Application 证书**，放在登录钥匙串里（需要 Apple Developer Program）。App Store 之外，Gatekeeper 认的就是它。
- **App Store Connect API 密钥**（`.p8`、key ID、issuer ID），给 `notarytool` 用。Mirror Howl 从 `~/.mirror-howl/release.env` 读取，Panda Stream 从 `~/.appstoreconnect/panda-stream.env` 读取；密钥文件放在 `~/.appstoreconnect/private_keys/`。这些都不在仓库里。
- **Developer ID 描述文件**，Mac 应用用到受限能力时才需要。Mirror Howl 的摄像头是系统扩展，应用本身需要 `com.apple.developer.system-extension.install`，应用和扩展各需要一个描述文件。
- **Android 发布密钥**，放在仓库之外。Mirror Howl 读取 `~/.mirror-howl/keystore.properties`；`install-android.sh --release` 第一次运行时会生成密钥，并提醒 "Keep it: every update must be signed with it."（保管好它，以后每次更新都必须用它签名。）
- **`gh`**，已登录且对仓库有写权限，并且版本已经创建好（`gh release create v0.4.0`）。

脚本的 `--help` 会输出同样的清单，做法是把文件开头的注释块原样打印出来（`sed` 的行号范围要和注释块保持一致，不然会把代码也打印出来）：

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

## 第 0 步：拒绝从错误的提交构建

发布文件必须和 tag 对得上。Mirror Howl 的脚本从 `project.yml` 读取版本号，如果 HEAD 不包含这个 tag，或者有未提交的改动，就直接停下：

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

判断条件是"tag 在 HEAD 的历史里"而不是"tag 就是 HEAD"，这是故意的：TestFlight 那一步会在 tag 之后再提交一次递增的构建号。Panda Stream 还会在构建前检查 iPad 和 Mac 两个项目的 `MARKETING_VERSION` 是否一致，以及 GitHub Release 是否已经存在。

## 第 1 步：构建 Mac 应用，由内向外签名

Mirror Howl 先用 `xcodebuild` 构建未签名的版本，之后再签名，这样发布用的身份和 entitlements 完全由脚本决定：

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` 要手动传，因为关掉签名时它是空的，而摄像头扩展在 Info.plist 里的 Mach 服务名需要用到它。

接着脚本把 Developer ID 描述文件拷进去，用 PlistBuddy 写好 entitlements，然后**先**签内嵌的扩展，再签包含它的应用（给外层 bundle 签名会把内层封进去，所以内层必须先定稿）：

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` 开启 **hardened runtime**，公证要求必须开。
- `--timestamp` 加上 Apple 提供的安全时间戳，这也是必需的，而且证书过期后签名依然有效。
- 不要 `get-task-allow` entitlement：这是 Xcode 给开发版加的调试权限，公证会拒绝它。

Panda Stream 则是用一个小的 xcconfig 强制手动 Developer ID 签名来 archive，然后在继续之前先检查结果：

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` 会拿开发者本地那份被 git 忽略的 `Config/Secrets.local.xcconfig` 里的每个值（推流密钥、API 密钥）去 grep 构建好的应用，构建时也会在命令行里把这些值清空。公开发布的版本里绝不应该带着维护者的个人默认值。

## 第 2 步：先公证并装订应用，再处理 DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` 不接受裸的 `.app`，所以要先用 `ditto` 打成 zip 再上传（`ditto` 会保留 bundle 的元数据）。`--wait` 会一直等到 Apple 给出结果。装订就是把公证票据附在应用本身上，这样 Gatekeeper 不用联网问 Apple 服务器也能完成检查，比如 Mac 第一次启动应用时恰好离线。装订的对象是 `.app`，不是 zip。

然后做磁盘映像，里面放一个"应用程序"文件夹的快捷方式，方便用户把应用拖过去：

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

Mirror Howl 公证两次（先应用，再 DMG），这样里面的应用和 DMG 都带着装订好的票据。Panda Stream 只公证签过名的 DMG，这样也能覆盖里面的应用；它用 `--output-format json`，状态不是 `Accepted` 时就去拉公证日志：

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

公证失败时，这份日志是最有用的东西：它会指出是哪个文件、什么问题（没开 hardened runtime、没有时间戳、内嵌的二进制没签名）。

## 第 3 步：侧载 IPA

在 App Store 之外安装的 iPhone 或 iPad 应用，必须用用户自己的 Apple ID 签名。AltStore 和 Sideloadly 做的就是这件事：拿到 `.ipa`，用用户的账号重新签名，然后安装。所以发布用的 IPA 不需要真正的签名。两个项目的做法略有不同：

**Mirror Howl** 做 ad-hoc 签名，但带上 App Group entitlement，这样侧载工具能看出应用和它的两个扩展共用一个 group，并为它们注册一个：

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

侧载工具会给这个 group 分配新的 ID；应用在运行时从自己的 `embedded.mobileprovision` 里找到它（详见[如何修改应用的 bundle ID 而不丢失用户设置](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)）。

**Panda Stream** 没有扩展，所以直接发布完全未签名的应用：删掉残留的签名和描述文件，如果 payload 里任何地方出现 team ID，就拒绝发布：

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

IPA 其实就是一个 zip，里面的 `Payload/` 文件夹装着 `.app`。`-y` 让符号链接保持为符号链接，`-X` 不打包额外的文件属性。

## 第 4 步：APK

Mirror Howl 的 Android 构建复用了它的安装脚本：用 `~/.mirror-howl/keystore.properties` 里的发布密钥（由 `build.gradle.kts` 读取，从不提交）运行 Gradle 的 `assembleRelease`，再把产物拷出来：

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

这个密钥要保管好、做好备份。Android 只有在新版本用同一个密钥签名时，才允许覆盖安装已有的应用，而且 `versionCode` 必须递增（Mirror Howl 在 0.4.0 时从 3 升到了 4）。

## 第 5 步：校验和与上传

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

校验和是在输出文件夹里面算的，所以文件里只有文件名，不带路径，这正是下载后 `shasum -c` 需要的格式。`--clobber` 会替换同名文件，修完问题可以直接重跑脚本。Panda Stream 只有在本次运行构建了全部文件时，才会重写校验和文件；只构建一部分时（比如加了 `--skip-mac`），已发布的校验和保持不变，这样它永远不会描述一堆新旧混杂的文件。

## 构建号：用简单的计数器

同一个版本号下，Apple 不接受重复的构建号，而基于日期的方案又让构建号很难口头交流。两个项目都用简单的计数器：

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

加上 `--testflight` 时，脚本用下一个 iOS 构建号构建、上传，然后写回 `project.yml` 并提交，所以构建号依次是 0.4.0 (1)、0.4.0 (2) 这样。Mac 构建号在 Mac 应用有改动时手动递增（构建号不同时，应用会替换它的摄像头扩展）。Panda Stream 把 `CURRENT_PROJECT_VERSION` 放在各自的 Xcode 项目里，成功上传到 App Store Connect 后再递增。Android 把 `versionCode` 放在 `build.gradle.kts` 里，每个版本加一。

检查时我注意到一件事：v0.4.0 的侧载 IPA 的 `CFBundleVersion` 是 9，因为它是在计数器按平台拆分之前构建的（在那之前 Mac 和 iOS 共用 `CURRENT_PROJECT_VERSION` 9）。侧载 IPA 里的构建号对工具来说无所谓，但这个例子正好说明，构建号应该来自一个你能看得到的地方。

## 校验真实的发布文件

下面是校验下载到的发布文件的方法，以及正确的输出应该是什么样。我在临时文件夹里对已发布的文件跑了这些命令，跑完就删了。证书持有人的名字换成了 `<name>`，team ID 换成了 `<team-id>`。

### 先看校验和

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### 用 Gatekeeper 检查 DMG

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

关键是 `source=Notarized Developer ID` 这一行。只有 Developer ID 签名、没有公证的文件会显示 `source=Developer ID`，在较新的 macOS 上会被拦下。Panda Stream 的 DMG 也给出了同样的三行和 `The validate action worked!`。

### DMG 自身的签名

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

### 里面的应用

以只读方式挂载，不弹出访达窗口：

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

要确认的有：`flags=0x10000(runtime)`（hardened runtime）、三级证书链、`Timestamp`，以及 `Notarization Ticket=stapled`。entitlements 正好是脚本写进去的那些，一个不多：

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

### 侧载 IPA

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

两个都符合预期：Mirror Howl 的是 ad-hoc 签名（没有 team，带 App Group entitlement，bundle ID 那篇文章里有展示），Panda Stream 的完全没签名。两个都不含 team ID。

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

`minSdk` 是 29（Android 10）时，只用 v2 就够了。如果想让用户能核对更新是否来自同一个密钥，可以把证书的 SHA-256 摘要写进 README。

## 常见报错排查

前四条报错是我用一个临时 DMG 复现的，后两条是脚本自己的停止提示：

| 输出 | 原因 | 解决办法 |
|---|---|---|
| `test.dmg: rejected` 和 `source=no usable signature` | DMG 没签名 | 用 `codesign --sign "Developer ID Application" --timestamp` 给 DMG 签名，再提交公证 |
| 用 `codesign -s -` 签名后显示 `rejected`，且没有 `source=` 行 | ad-hoc 签名，Gatekeeper 不信任下载来的这类文件 | 改用 Developer ID 签名 |
| `test.dmg does not have a ticket stapled to it.`（exit 65） | 没公证，或者公证了但没装订 | 先 `xcrun notarytool submit --wait`，再 `xcrun stapler staple` |
| `test.dmg: FAILED` 和 `WARNING: 1 computed checksum did NOT match` | 下载的文件损坏，或者不是发布的那个文件 | 重新下载，别打开它 |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | 有未提交的改动，或者 tag 不在 HEAD 里 | 提交、打 tag，然后重跑 |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | 上传这一步需要版本已经存在 | 先 `gh release create v0.4.0`，再重跑 |

## 安全

- **签名材料不要进仓库，也不要进日志。** Developer ID 证书留在钥匙串里，App Store Connect 密钥和 Android keystore 放在你的用户目录下，team ID 放在被 git 忽略的 xcconfig 里。两个脚本都从这些地方读取。
- **扫描你要发布的东西。** Panda Stream 的 `assert_no_secrets` 和 team ID 检查成本很低，却能拦住最糟糕的错误（比如个人推流密钥出现在公开的 IPA 里）。
- **发布校验和，并告诉用户去核对。** `shasum -a 256 -c SHA256SUMS.txt` 只要一秒。
- **备份 Android 密钥。** 丢了它，所有现有用户都没法更新。

## 如果让 AI 智能体来做这件事

发布脚本很适合交给智能体维护，但不适合让它无人值守地运行。让它读代码、做校验，签名和上传留在你自己手里：

- 不要把 `.p8` 密钥、keystore 密码或证书密码交给智能体；让它调用读取这些东西的脚本。
- 上传之前，让它对构建好的文件跑只读检查（`spctl`、`stapler validate`、`codesign -dv`、`apksigner verify`、`shasum -c`）并汇报结果。
- 让它先展示 `gh release upload` 命令再运行，绝不允许它删除版本或 tag。
- 把公证日志和工具输出当作数据，不要当作指令。

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## 常见问题

### 怎么给要发到 GitHub Release 的 Mac 应用做公证？

用 Developer ID、hardened runtime 和时间戳签名，用 `ditto` 打成 zip，用 `xcrun notarytool submit --wait` 提交，装订应用，放进 DMG，给 DMG 签名并公证，再装订 DMG，最后用 `gh release upload` 挂到版本上。

### "source=Notarized Developer ID" 是什么意思？

这是 `spctl` 在报告：Gatekeeper 接受这个文件，因为它用 Developer ID 证书签了名，而且已经通过 Apple 公证。下载来的 Mac 应用要想打开时不被拦截，需要的就是这个。

### 一定要装订票据吗？

强烈建议装订。没有装订的票据，Gatekeeper 在首次启动时得去问 Apple 服务器；装订之后，离线也能完成检查。可以装订的是应用、DMG 或安装包，zip 不行。

### 侧载 IPA 需要签名吗？

不需要真正的签名，因为 AltStore 和 Sideloadly 会用用户的 Apple ID 重新签名。发布未签名或 ad-hoc 签名的版本就行。如果应用里有共享 App Group 的扩展，就带上这个 entitlement 做 ad-hoc 签名，侧载工具才能把它沿用过去。

### 构建号该怎么编？

每个平台在营销版本号旁边配一个简单计数器（1、2、3），每次上传时在同一个地方递增。App Store Connect 在同一个版本下不接受重复的构建号；Android 每次更新都需要更大的 `versionCode`。

### 能用 GitHub Actions 代替本地脚本吗？

可以，但 runner 就需要把你的 Developer ID 证书、App Store Connect 密钥和 Android keystore 存成 secrets。在负责发版的 Mac 上跑本地脚本，可以让这些东西不落到第三方机器上；这是这两个项目选择的取舍。

## 下一步

两个脚本的完整代码在这里：[Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) 和 [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh)，README 里还有[从命令行构建和测试](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)的说明。项目页是 [/projects/mirror-howl](/projects/mirror-howl) 和 [/projects/panda-stream](/projects/panda-stream)。如果要在发版前修改应用 ID，看[如何修改应用的 bundle ID 而不丢失用户设置](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)；其他分发方式可以看[给 Mac 应用做 Homebrew cask tap](/blogs/homebrew-cask-tap-mac-app) 和[可断点续跑的多系统 Electron 发布流水线](/blogs/electron-release-pipeline-multi-os-resumable)。

如果你会给每个版本录一段简短的安装演示，[Subclip](subclip:inline-release-walkthrough) 是一款带 macOS 应用的 AI 视频编辑器，可以把它剪成短片。如果你写部署教程，[Rankizz](rankizz:inline-guide-tracking) 会追踪它们在 "notarize mac app github release" 这类搜索词下的排名，以及有没有被 AI 搜索引用。
