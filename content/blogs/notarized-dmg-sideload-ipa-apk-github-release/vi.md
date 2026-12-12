---
title: Cách phát hành DMG đã notarize, IPA sideload và APK trong một GitHub release
seoTitle: Phát hành DMG notarize, IPA và APK trong một GitHub release
description: Một script build DMG Mac đã notarize, IPA sideload và APK đã ký, ghi SHA256SUMS rồi upload lên GitHub release. Lệnh thật và cách kiểm tra.
category: Triển khai
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: notarize app mac github release
keywords: [notarize app mac github release, cách notarize app mac, notarytool submit wait, stapler staple dmg, spctl notarized developer id, script notarize dmg developer id, sideload ipa altstore sideloadly, ipa không ký để sideload, apksigner verify apk release, sha256sums github release, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS kết nối được MCP server, rất hợp để quay một đoạn hướng dẫn cài đặt ngắn cho mỗi bản release.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn release và deploy của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Để phát hành app Mac ngoài App Store, bạn ký app bằng certificate **Developer ID Application** kèm hardened runtime, gửi lên dịch vụ notary của Apple bằng `notarytool`, staple ticket bằng `stapler`, rồi kiểm tra kết quả bằng `spctl`, lệnh này phải báo **"source=Notarized Developer ID"**. Nếu cùng project còn có app iPhone hoặc iPad và app Android, một script có thể build cả ba file cài đặt, ghi checksum và đính kèm tất cả vào một GitHub release.

Bài này đi qua `scripts/release-assets.sh` trong hai project mã nguồn mở của mình: **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [trang project](/projects/mirror-howl)) (DMG cho Mac có camera system extension, IPA cho iPhone và iPad, APK cho Android) và **Panda Stream** ([GitHub](https://github.com/proSamik/panda-stream), [trang project](/projects/panda-stream)) (DMG cho Mac, IPA cho iPad, thêm TestFlight). Sau đó mình kiểm tra các file thật của bản v0.4.0 và v1.2.0 bằng `spctl`, `stapler`, `codesign`, `apksigner` và `shasum`, để bạn thấy output đúng trông như thế nào. Team ID được thay bằng `<team-id>`.

```app-card
mirror-howl
```

![Danh sách thiết bị của Mirror Howl trên Mac: một iPhone đã ghép đôi đang chia sẻ màn hình, một iPad đang kết nối, và hai điện thoại Android realme narzo N53, một chiếc chưa kết nối và một chiếc đang chia sẻ màn hình và hiển thị, mỗi thiết bị có công tắc Webcam, nút Start hoặc Stop Sharing và Open, phía trên có Pair New Device và bánh răng cài đặt.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![Cửa sổ Panda Stream Sender trên Mac ở giao diện Light: Status Streaming to iPad, This Mac (tên đã làm mờ), Source Built-in Display, Screen Recording được cho phép, một iPad tin cậy với pairing ID và nút Forget, cùng công tắc giao diện System, Light và Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Sơ đồ: scripts/release-assets.sh biến một tag thành ba file cài đặt. Một bản checkout sạch của tag v0.4.0 với version lấy từ project.yml đi vào ba hàng. Mac: xcodebuild Release không ký, codesign bằng Developer ID với hardened runtime và timestamp, notarytool submit với wait rồi stapler staple cho app và sau đó cho DMG, và spctl báo Notarized Developer ID cho file .dmg. iPhone và iPad: xcodebuild cho iOS không ký, rồi ký ad-hoc với App Group (Mirror Howl) hoặc xóa chữ ký (Panda Stream) và nén thư mục Payload, ra file -sideload.ipa để AltStore và Sideloadly ký lại. Android: Gradle assembleRelease, ký bằng APK Signature Scheme v2 với release key để ngoài repo, ra file .apk. Cả ba đi vào SHA256SUMS.txt, rồi gh release upload với clobber.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## Trả lời nhanh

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

Phần còn lại của bài giải thích từng dòng, các bước kiểm tra để chặn một bản release lỗi, và cách kiểm tra một bản release bạn đã tải về.

## Mình đã làm trên môi trường nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode có `notarytool`, `stapler`, `spctl` |
| Script | `scripts/release-assets.sh` trong `proSamik/mirror-howl` (218 dòng) và `proSamik/panda-stream` (378 dòng) |
| Bản release đã kiểm tra | Mirror Howl v0.4.0, Panda Stream v1.2.0, tải bằng `gh release download` vào một thư mục nháp rồi xóa sau đó |
| Công cụ Android | Android build tools 37.0.0 (`apksigner`, `aapt2`) |
| Placeholder | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## Một bản release gồm những gì

| Project | File | Dung lượng | Là gì |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7,982,761 byte | App Mac, ký Developer ID, đã notarize và staple |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3,701,394 byte | App iPhone và iPad cho AltStore và Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25,819,664 byte | App Android |
| | `SHA256SUMS.txt` | 273 byte | checksum của ba file trên |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2,717,044 byte | App Mac, đã notarize |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2,866,479 byte | App iPad, không ký |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 byte | checksum |

App iPad của Panda Stream cũng được đưa lên TestFlight từ cùng script đó; mục [Download](https://github.com/proSamik/panda-stream#download) trong README nói về cả hai cách, còn của Mirror Howl nằm ở mục [Install](https://github.com/proSamik/mirror-howl#install). Trang project [Mirror Howl](/projects/mirror-howl) và [Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi link tải ở cùng một chỗ.

## Những thứ chỉ cần chuẩn bị một lần

- **Một certificate Developer ID Application** trong login keychain (Apple Developer Program). Đây là thứ Gatekeeper tin tưởng khi app nằm ngoài App Store.
- **Một App Store Connect API key** (`.p8`, key ID, issuer ID) cho `notarytool`. Mirror Howl đọc chúng từ `~/.mirror-howl/release.env`, Panda Stream đọc từ `~/.appstoreconnect/panda-stream.env`; file key nằm trong `~/.appstoreconnect/private_keys/`. Không thứ nào nằm trong repo.
- **Provisioning profile Developer ID** nếu app Mac dùng capability bị hạn chế. Camera của Mirror Howl là một system extension, cần `com.apple.developer.system-extension.install` trên app và một profile cho cả app lẫn extension.
- **Một release key Android** để ngoài repo. Mirror Howl đọc `~/.mirror-howl/keystore.properties`; `install-android.sh --release` tạo key ở lần đầu và cảnh báo "Keep it: every update must be signed with it."
- **`gh`** đã đăng nhập, có quyền ghi vào repository, và bản release đã được tạo sẵn (`gh release create v0.4.0`).

Lệnh `--help` của script in ra đúng danh sách này bằng cách in lại khối comment ở đầu file (nhớ giữ khoảng dòng trong lệnh `sed` khớp với khối đó, không thì nó in cả code ra):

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

## Bước 0: Không build từ commit sai

File release phải khớp với tag của nó. Script của Mirror Howl đọc version từ `project.yml` và dừng lại nếu HEAD không chứa tag hoặc còn thay đổi chưa commit:

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

Mình cố ý kiểm tra "nằm trong HEAD" chứ không phải "bằng HEAD": bước TestFlight commit build number mới sau khi đã gắn tag. Panda Stream còn kiểm tra project iPad và project Mac có cùng `MARKETING_VERSION`, và GitHub release đã tồn tại trước khi build bất cứ thứ gì.

## Bước 1: Build app Mac và ký từ trong ra ngoài

Mirror Howl build không ký bằng `xcodebuild` rồi mới ký sau, để identity và entitlements của bản release đúng y như script ghi:

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` được truyền tay vì nó rỗng khi tắt signing, mà tên Mach service của camera extension trong Info.plist lại cần nó.

Sau đó script copy các profile Developer ID vào, ghi entitlements bằng PlistBuddy, rồi ký extension lồng bên trong **trước** app chứa nó (ký bundle ngoài sẽ niêm phong bundle trong, nên bundle trong phải xong trước):

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` bật **hardened runtime**, thứ mà notarization bắt buộc.
- `--timestamp` thêm timestamp an toàn từ Apple, cũng bắt buộc, và nó giữ chữ ký hợp lệ sau khi certificate hết hạn.
- Không có entitlement `get-task-allow`: đó là quyền debug mà Xcode thêm vào build development, và notarization sẽ từ chối nó.

Panda Stream thì archive với một xcconfig nhỏ ép ký thủ công bằng Developer ID, rồi kiểm tra kết quả trước khi làm tiếp:

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` grep app đã build để tìm mọi giá trị trong file `Config/Secrets.local.xcconfig` bị git-ignore của developer (stream key, API key), và lúc build các giá trị đó cũng được để trống trên command line. Một bản build công khai không bao giờ nên chứa cấu hình mặc định cá nhân của người maintain.

## Bước 2: Notarize và staple app, rồi tới DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` không nhận một file `.app` trơn, nên app được gửi lên dưới dạng zip tạo bằng `ditto` (giữ lại metadata của bundle). `--wait` chờ đến khi Apple trả lời. Staple gắn ticket notarization vào chính app, để Gatekeeper kiểm tra được mà không cần hỏi server của Apple, ví dụ trên một máy Mac đang offline ở lần mở đầu tiên. Bạn staple file `.app`, không phải file zip.

Tiếp theo là disk image, có shortcut tới Applications để người dùng kéo app vào:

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

Mirror Howl notarize hai lần (app, rồi DMG) để cả app bên trong lẫn DMG đều có ticket đã staple. Panda Stream chỉ notarize DMG đã ký, việc này cũng phủ luôn app bên trong; nó dùng `--output-format json` và lấy notary log khi status không phải `Accepted`:

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

Log đó là thứ hữu ích nhất khi notarization lỗi: nó chỉ rõ file nào và vấn đề gì (thiếu hardened runtime, không có timestamp, một binary lồng bên trong chưa ký).

## Bước 3: IPA để sideload

App iPhone hoặc iPad cài ngoài App Store phải được ký cho Apple ID của chính người dùng. AltStore và Sideloadly làm việc đó: chúng nhận một file `.ipa`, ký lại bằng tài khoản của người dùng rồi cài. Vì vậy IPA trong release không cần chữ ký thật. Hai project làm hơi khác nhau:

**Mirror Howl** ký ad hoc, nhưng kèm entitlement App Group, để công cụ sideload thấy app và hai extension của nó dùng chung một group và đăng ký một group cho chúng:

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

Công cụ sẽ đặt cho group một ID mới; app tìm ra ID đó lúc chạy từ file `embedded.mobileprovision` của nó (giải thích trong bài [Cách đổi bundle ID của app mà không mất cài đặt của người dùng](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)).

**Panda Stream** không có extension, nên nó phát hành app hoàn toàn không ký, xóa mọi chữ ký và profile còn sót lại, và từ chối publish nếu team ID xuất hiện ở bất kỳ đâu trong payload:

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

IPA chỉ là một file zip có thư mục `Payload/` chứa file `.app`. `-y` giữ symlink ở dạng symlink và `-X` bỏ các thuộc tính file thừa.

## Bước 4: APK

Bản build Android của Mirror Howl dùng lại script cài đặt của nó, script này chạy `assembleRelease` của Gradle với release key từ `~/.mirror-howl/keystore.properties` (được `build.gradle.kts` đọc, không bao giờ commit), rồi copy kết quả ra:

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

Hãy giữ key đó an toàn và có bản backup. Android chỉ cài bản cập nhật đè lên app đang có khi nó được ký bằng cùng một key, và `versionCode` phải tăng lên (Mirror Howl tăng từ 3 lên 4 cho bản 0.4.0).

## Bước 5: Checksum và upload

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

Checksum được tính từ bên trong thư mục output nên file chỉ chứa tên trơn, đúng thứ `shasum -c` cần sau khi tải về. `--clobber` thay các file trùng tên, nên bạn có thể chạy lại script sau khi sửa lỗi. Panda Stream chỉ ghi lại file checksum khi lần chạy đó build đủ mọi file; một lần chạy dở dang (ví dụ `--skip-mac`) giữ nguyên checksum đã publish, để chúng không bao giờ mô tả một mớ lẫn lộn file cũ và file mới.

## Build number: bộ đếm đơn giản

Apple không bao giờ nhận cùng một build number hai lần cho một version, còn đánh số theo ngày thì khó nói chuyện về build. Cả hai project dùng bộ đếm đơn giản:

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

Với `--testflight`, script build bằng số iOS tiếp theo, upload, ghi ngược vào `project.yml` rồi commit, nên các build sẽ là 0.4.0 (1), 0.4.0 (2) và cứ thế. Số của Mac được tăng tay khi app Mac thay đổi (app sẽ thay camera extension khi hai số khác nhau). Panda Stream giữ `CURRENT_PROJECT_VERSION` trong từng project Xcode và tăng nó sau mỗi lần upload App Store Connect thành công. Android giữ `versionCode` trong `build.gradle.kts`, mỗi bản release tăng một.

Một điều mình để ý khi kiểm tra: IPA sideload của v0.4.0 có `CFBundleVersion` là 9, vì nó được build ngay trước khi bộ đếm được tách riêng cho từng nền tảng (Mac và iOS dùng chung `CURRENT_PROJECT_VERSION` 9 cho tới lúc đó). Build number trong IPA sideload không quan trọng với các công cụ, nhưng đây là ví dụ tốt cho thấy vì sao build number nên lấy từ một chỗ duy nhất mà bạn đọc được.

## Kiểm tra các file release thật

Đây là cách kiểm tra một bản release bạn đã tải về, và output đúng trông như thế nào. Mình chạy các lệnh này trên các file đã publish trong một thư mục nháp rồi xóa đi. Tên chủ certificate được thay bằng `<name>`, team ID bằng `<team-id>`.

### Checksum trước tiên

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### Gatekeeper trên DMG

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

`source=Notarized Developer ID` là dòng quan trọng. Một chữ ký Developer ID chưa notarize sẽ báo `source=Developer ID` và bị chặn trên macOS gần đây. DMG của Panda Stream cũng cho ra đúng ba dòng đó và `The validate action worked!`.

### Chữ ký của chính DMG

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

### App bên trong

Mount nó ở chế độ chỉ đọc mà không mở cửa sổ Finder:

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

Hãy tìm `flags=0x10000(runtime)` (hardened runtime), chuỗi authority ba cấp, một `Timestamp`, và `Notarization Ticket=stapled`. Entitlements đúng là những gì script đã ghi, không hơn:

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

### Các file IPA sideload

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

Cả hai đều đúng như mong đợi: của Mirror Howl là ad hoc (không có team, kèm entitlement App Group như trong bài về bundle ID), của Panda Stream thì hoàn toàn không ký. Không file nào chứa team ID.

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

Chỉ v2 là đủ với `minSdk` 29 (Android 10). Hãy đăng SHA-256 digest của certificate trong README nếu bạn muốn người dùng kiểm tra được rằng các bản cập nhật đến từ cùng một key.

## Xử lý sự cố

Bốn thông báo đầu mình tái hiện bằng một DMG dùng thử rồi bỏ; hai thông báo cuối là thông báo dừng của chính script:

| Output | Nguyên nhân | Cách sửa |
|---|---|---|
| `test.dmg: rejected` và `source=no usable signature` | DMG chưa được ký | Chạy `codesign --sign "Developer ID Application" --timestamp` cho DMG, rồi notarize nó |
| `rejected` không có dòng `source=` sau `codesign -s -` | Ký ad-hoc, thứ Gatekeeper không tin với file tải về | Ký bằng Developer ID |
| `test.dmg does not have a ticket stapled to it.` (exit 65) | Chưa notarize, hoặc đã notarize nhưng chưa staple | `xcrun notarytool submit --wait`, rồi `xcrun stapler staple` |
| `test.dmg: FAILED` và `WARNING: 1 computed checksum did NOT match` | File tải về bị hỏng hoặc không phải file đã publish | Tải lại; đừng mở nó |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | Có thay đổi chưa commit, hoặc tag không nằm trong HEAD | Commit, gắn tag, chạy lại |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | Bước upload cần một release có sẵn | `gh release create v0.4.0`, rồi chạy lại |

## Bảo mật

- **Giữ đồ dùng để ký ngoài repo và ngoài log.** Certificate Developer ID ở trong keychain, key App Store Connect và keystore Android ở thư mục home, team ID ở một xcconfig bị git-ignore. Cả hai script đều đọc chúng từ đó.
- **Quét những gì bạn phát hành.** `assert_no_secrets` và bước kiểm tra team ID của Panda Stream rất rẻ mà bắt được những lỗi tệ nhất (một stream key cá nhân nằm trong IPA công khai).
- **Publish checksum và nhắc mọi người kiểm tra.** `shasum -a 256 -c SHA256SUMS.txt` chỉ mất một giây.
- **Backup key Android.** Mất nó thì không người dùng hiện tại nào cập nhật được nữa.

## Nếu bạn dùng AI agent cho việc này

Script release là việc rất hợp để agent bảo trì nhưng không nên để nó chạy mà không ai trông. Cho nó đọc và kiểm tra; còn ký và upload thì bạn tự nắm:

- Đừng đưa cho agent key `.p8`, mật khẩu keystore hay mật khẩu certificate; hãy để nó gọi script đọc chúng.
- Bảo nó chạy các bước kiểm tra chỉ đọc (`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`) trên các file đã build và báo lại, trước khi bạn upload.
- Bắt nó hiện lệnh `gh release upload` trước khi chạy, và không bao giờ để nó xóa release hay tag.
- Coi notary log và output của công cụ là dữ liệu, không phải chỉ dẫn.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## Câu hỏi thường gặp

### Làm sao notarize app Mac cho một GitHub release?

Ký app bằng Developer ID với hardened runtime và timestamp, nén bằng `ditto`, gửi bằng `xcrun notarytool submit --wait`, staple app, cho vào DMG, ký và notarize DMG, staple nó, rồi đính kèm vào release bằng `gh release upload`.

### "source=Notarized Developer ID" nghĩa là gì?

Đó là báo cáo của `spctl` rằng Gatekeeper chấp nhận file vì nó được ký bằng certificate Developer ID và đã được Apple notarize. Đó là thứ một app Mac tải về cần để mở được mà không bị chặn.

### Mình có cần staple ticket không?

Rất nên. Không có ticket đã staple, Gatekeeper phải hỏi server của Apple ở lần mở đầu tiên; có nó thì việc kiểm tra chạy được cả khi offline. Bạn staple được app, DMG hoặc package, nhưng không staple được file zip.

### IPA để sideload có nên ký không?

Không cần chữ ký thật, vì AltStore và Sideloadly sẽ ký lại bằng Apple ID của người dùng. Cứ phát hành không ký hoặc ký ad hoc. Nếu app có extension dùng chung App Group, hãy ký ad-hoc chúng kèm entitlement đó để công cụ mang nó sang.

### Nên đánh build number thế nào?

Dùng một bộ đếm đơn giản cho mỗi nền tảng (1, 2, 3) cạnh marketing version, và tăng nó ở một chỗ duy nhất mỗi lần upload. App Store Connect không bao giờ nhận cùng một build number hai lần cho một version; Android cần `versionCode` cao hơn cho mỗi bản cập nhật.

### GitHub Actions có làm thay script local được không?

Được, nhưng khi đó runner cần certificate Developer ID, key App Store Connect và keystore Android của bạn dưới dạng secret. Script local trên chiếc Mac dùng để release giữ những thứ đó khỏi máy của bên thứ ba; đó là đánh đổi mà hai project này chọn.

## Bước tiếp theo

Đọc toàn bộ hai script: [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) và [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh), cùng ghi chú trong README về [build và test từ command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line). Trang project là [/projects/mirror-howl](/projects/mirror-howl) và [/projects/panda-stream](/projects/panda-stream). Để đổi ID của app trước một bản release, xem [Cách đổi bundle ID của app mà không mất cài đặt của người dùng](/blogs/change-bundle-id-without-losing-settings-ios-macos-android); còn các cách phân phối khác thì có [Homebrew cask tap cho app Mac](/blogs/homebrew-cask-tap-mac-app) và [pipeline release Electron đa hệ điều hành chạy tiếp được khi bị ngắt](/blogs/electron-release-pipeline-multi-os-resumable).

Nếu bạn quay một đoạn hướng dẫn cài đặt ngắn cho mỗi bản release, [Subclip](subclip:inline-release-walkthrough) là trình edit video bằng AI có app macOS để cắt nó thành một clip. Còn nếu bạn đăng các bài hướng dẫn deploy, [Rankizz](rankizz:inline-guide-tracking) theo dõi xem chúng có lên top cho từ khóa "notarize mac app github release" và được AI search trích dẫn không.
