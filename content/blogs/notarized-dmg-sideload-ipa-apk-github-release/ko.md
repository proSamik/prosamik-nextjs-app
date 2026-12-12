---
title: 공증받은 DMG, 사이드로드 IPA, APK를 GitHub 릴리스 하나로 배포하는 법
seoTitle: 공증 DMG, IPA, APK를 GitHub 릴리스 하나로 배포하는 법
description: 스크립트 하나로 공증받은 Mac DMG, 사이드로드 IPA, 서명된 APK를 빌드하고 SHA256SUMS를 만들어 GitHub 릴리스에 올려요. 실제 명령과 확인 방법까지 담았어요.
category: 배포
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: mac 앱 공증 github 릴리스
keywords: [notarize mac app github release, mac 앱 공증, notarytool submit wait, stapler staple dmg, spctl notarized developer id, developer id dmg 공증 스크립트, 사이드로드 ipa altstore sideloadly, 사이드로드용 서명 없는 ipa, apksigner verify release apk, sha256sums github 릴리스, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 macOS 앱이 있는 AI 영상 편집기라서, 릴리스마다 짧은 설치 안내 영상을 녹화하기에 잘 맞아요.
rankizzBlurb: Rankizz는 릴리스와 배포 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Mac 앱을 App Store 밖에서 배포하려면 **Developer ID Application** 인증서와 hardened runtime으로 서명하고, `notarytool`로 Apple 공증 서비스에 보내고, `stapler`로 티켓을 붙이고(staple), `spctl`로 결과를 확인해야 해요. 이때 `spctl`은 **"source=Notarized Developer ID"**라고 말해야 해요. 같은 프로젝트에 iPhone이나 iPad 앱, Android 앱도 있다면 스크립트 하나로 세 가지 설치 파일을 모두 빌드하고, 체크섬을 만들고, 전부 GitHub 릴리스에 첨부할 수 있어요.

이 글에서는 제 오픈소스 프로젝트 두 개의 `scripts/release-assets.sh`를 하나씩 살펴봐요. **Mirror Howl**([GitHub](https://github.com/proSamik/mirror-howl), [프로젝트 페이지](/projects/mirror-howl))은 카메라 시스템 확장이 들어간 Mac DMG, iPhone과 iPad용 IPA, Android APK를 만들고, **Panda Stream**([GitHub](https://github.com/proSamik/panda-stream), [프로젝트 페이지](/projects/panda-stream))은 Mac DMG, iPad IPA에 TestFlight까지 다뤄요. 그다음 실제 v0.4.0과 v1.2.0 릴리스 파일을 `spctl`, `stapler`, `codesign`, `apksigner`, `shasum`으로 검증해서, 올바른 출력이 어떻게 생겼는지 보여 드려요. 팀 ID는 `<team-id>`로 바꿨어요.

```app-card
mirror-howl
```

![Mac에서 본 Mirror Howl의 기기 목록: 화면을 공유 중인 페어링된 iPhone, 연결된 iPad, realme narzo N53 Android 휴대폰 두 대(하나는 연결 안 됨, 하나는 화면을 공유하며 표시 중)가 있어요. 기기마다 Webcam 스위치, Start 또는 Stop Sharing, Open이 있고, 위쪽에 Pair New Device와 설정 톱니바퀴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![라이트 모드의 Mac에서 본 Panda Stream Sender 창: Status는 Streaming to iPad, This Mac(이름은 흐리게 처리), Source는 Built-in Display, Screen Recording 허용됨, 페어링 ID와 Forget 버튼이 있는 신뢰하는 iPad 하나, System, Light, Dark 모드 전환 스위치가 보여요.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![다이어그램: scripts/release-assets.sh가 태그 하나를 설치 파일 세 개로 만들어요. project.yml에서 버전을 읽은 v0.4.0 태그의 깨끗한 체크아웃이 세 줄로 나뉘어요. Mac: 서명 없이 xcodebuild Release, Developer ID와 hardened runtime과 타임스탬프로 codesign, notarytool submit을 wait로 실행한 뒤 앱에 stapler staple, 이어서 DMG에도 같은 과정, 그리고 .dmg에 대해 spctl이 Notarized Developer ID를 보고해요. iPhone과 iPad: 서명 없이 iOS용 xcodebuild, 그다음 App Group을 넣어 애드혹 서명(Mirror Howl)하거나 서명을 제거(Panda Stream)하고 Payload 폴더를 zip으로 묶어서, AltStore와 Sideloadly가 다시 서명하는 -sideload.ipa를 만들어요. Android: Gradle assembleRelease, 저장소 밖에 둔 릴리스 키로 APK Signature Scheme v2 서명을 해서 .apk를 만들어요. 세 파일 모두 SHA256SUMS.txt에 들어가고, 그다음 gh release upload를 clobber로 실행해요.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## 빠른 답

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

이 글의 나머지에서는 각 줄이 하는 일, 잘못된 릴리스를 막는 확인 단계, 내려받은 릴리스를 검증하는 방법을 설명해요.

## 이 글을 쓴 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, `notarytool`, `stapler`, `spctl`이 들어 있는 Xcode |
| 스크립트 | `proSamik/mirror-howl`의 `scripts/release-assets.sh`(218줄)와 `proSamik/panda-stream`의 것(378줄) |
| 확인한 릴리스 | Mirror Howl v0.4.0, Panda Stream v1.2.0. `gh release download`로 임시 폴더에 받고 끝난 뒤 삭제했어요 |
| Android 도구 | Android build tools 37.0.0(`apksigner`, `aapt2`) |
| 자리표시자 | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## 릴리스에 들어가는 것

| 프로젝트 | 파일 | 크기 | 설명 |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7,982,761바이트 | Mac 앱, Developer ID 서명, 공증, staple 완료 |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3,701,394바이트 | AltStore와 Sideloadly용 iPhone, iPad 앱 |
| | `Mirror-Howl-0.4.0.apk` | 25,819,664바이트 | Android 앱 |
| | `SHA256SUMS.txt` | 273바이트 | 위 세 파일의 체크섬 |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2,717,044바이트 | Mac 앱, 공증 완료 |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2,866,479바이트 | iPad 앱, 서명 없음 |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194바이트 | 체크섬 |

Panda Stream의 iPad 앱은 같은 스크립트에서 TestFlight로도 올라가요. 두 경로는 README의 [Download](https://github.com/proSamik/panda-stream#download) 섹션에 정리돼 있고, Mirror Howl은 [Install](https://github.com/proSamik/mirror-howl#install) 섹션에 있어요. [Mirror Howl](/projects/mirror-howl)과 [Panda Stream](/projects/panda-stream) 프로젝트 페이지에서 스크린샷, 기능, 모든 다운로드를 한곳에서 볼 수 있어요.

## 한 번만 준비하면 되는 것

- 로그인 키체인에 있는 **Developer ID Application 인증서**(Apple Developer Program). App Store 밖에서 Gatekeeper가 신뢰하는 게 이 인증서예요.
- `notarytool`용 **App Store Connect API 키**(`.p8`, 키 ID, 발급자 ID). Mirror Howl은 `~/.mirror-howl/release.env`에서, Panda Stream은 `~/.appstoreconnect/panda-stream.env`에서 읽고, 키 파일은 `~/.appstoreconnect/private_keys/`에 있어요. 저장소에는 아무것도 없어요.
- Mac 앱이 제한된 기능을 쓴다면 **Developer ID 프로비저닝 프로파일**. Mirror Howl의 카메라는 시스템 확장이라서 앱에 `com.apple.developer.system-extension.install`이 필요하고, 앱과 확장 모두에 프로파일이 있어야 해요.
- 저장소 밖에 둔 **Android 릴리스 키**. Mirror Howl은 `~/.mirror-howl/keystore.properties`를 읽어요. `install-android.sh --release`가 처음 실행될 때 키를 만들고 "Keep it: every update must be signed with it."(잘 보관하세요. 모든 업데이트를 이 키로 서명해야 해요)라고 경고해요.
- 저장소에 쓰기 권한이 있는 계정으로 로그인한 **`gh`**, 그리고 미리 만들어 둔 릴리스(`gh release create v0.4.0`).

스크립트의 `--help`는 파일 맨 위의 주석 블록을 그대로 출력해서 같은 목록을 보여 줘요(`sed` 줄 범위를 그 블록과 맞춰 두세요. 안 그러면 코드 줄까지 출력돼요).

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

## 0단계: 잘못된 커밋에서는 빌드하지 않기

릴리스 파일은 태그와 일치해야 해요. Mirror Howl의 스크립트는 `project.yml`에서 버전을 읽고, HEAD에 태그가 포함되어 있지 않거나 커밋하지 않은 변경이 있으면 멈춰요.

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

"HEAD와 같음"이 아니라 "HEAD에 포함됨"으로 확인하는 건 일부러예요. TestFlight 단계가 태그 다음에 올린 빌드 번호를 커밋하거든요. Panda Stream은 무엇이든 빌드하기 전에 iPad 프로젝트와 Mac 프로젝트의 `MARKETING_VERSION`이 같은지, GitHub 릴리스가 있는지도 확인해요.

## 1단계: Mac 앱을 빌드하고 안쪽부터 서명하기

Mirror Howl은 `xcodebuild`로 서명 없이 빌드하고 나중에 서명해요. 그래서 릴리스에 쓰는 서명 ID와 entitlements가 정확히 스크립트에 적힌 그대로가 돼요.

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix`를 직접 넘기는 이유는 서명을 끄면 이 값이 비는데, 카메라 확장의 Info.plist에 있는 Mach 서비스 이름에 이 값이 필요하기 때문이에요.

그다음 Developer ID 프로파일을 복사해 넣고, PlistBuddy로 entitlements를 쓰고, 안에 들어 있는 확장을 그걸 담은 앱보다 **먼저** 서명해요(바깥 번들을 서명하면 안쪽 번들이 봉인되니까, 안쪽이 먼저 최종 상태여야 해요).

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime`은 공증에 필요한 **hardened runtime**을 켜요.
- `--timestamp`는 Apple의 보안 타임스탬프를 넣어요. 이것도 필수이고, 인증서가 만료된 뒤에도 서명이 유효하게 유지돼요.
- `get-task-allow` entitlement는 넣지 않아요. Xcode가 개발 빌드에 넣는 디버깅 권한인데, 공증에서 거부돼요.

Panda Stream은 대신 Developer ID 수동 서명을 강제하는 작은 xcconfig로 아카이브하고, 다음 단계로 가기 전에 결과를 확인해요.

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets`는 개발자의 git에서 제외된 `Config/Secrets.local.xcconfig`에 있는 모든 값(스트림 키, API 키)을 빌드된 앱에서 grep으로 찾아요. 빌드할 때 명령줄에서 그 값들을 비우기도 해요. 공개 빌드에는 관리자의 개인 기본값이 절대 들어가면 안 돼요.

## 2단계: 앱을 공증하고 staple한 뒤 DMG도 똑같이

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool`은 `.app`을 그대로 받지 못해서, `ditto`로 만든 zip(번들의 메타데이터를 유지해요)으로 올려요. `--wait`는 Apple이 답할 때까지 기다려요. staple은 공증 티켓을 앱 자체에 붙여서, Gatekeeper가 Apple 서버에 묻지 않고도 확인할 수 있게 해요. 예를 들어 처음 실행할 때 오프라인인 Mac에서도요. staple하는 대상은 zip이 아니라 `.app`이에요.

그다음은 디스크 이미지예요. 사용자가 앱을 끌어다 놓을 수 있게 Applications 바로가기를 넣어요.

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

Mirror Howl은 공증을 두 번(앱, 그다음 DMG) 받아서, 안에 든 앱과 DMG 모두 staple된 티켓을 갖게 해요. Panda Stream은 서명된 DMG만 공증받는데, 그것으로 안에 든 앱까지 커버돼요. `--output-format json`을 쓰고, 상태가 `Accepted`가 아니면 공증 로그를 가져와요.

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

공증이 실패했을 때 가장 쓸모 있는 게 바로 이 로그예요. 어떤 파일에 어떤 문제가 있는지(hardened runtime 없음, 타임스탬프 없음, 서명 안 된 내부 바이너리) 알려 줘요.

## 3단계: 사이드로드 IPA

App Store 밖에서 설치하는 iPhone이나 iPad 앱은 사용자 본인의 Apple ID로 서명되어야 해요. AltStore와 Sideloadly가 그 일을 해요. `.ipa`를 받아서 사용자 계정으로 다시 서명하고 설치하죠. 그래서 릴리스 IPA에는 진짜 서명이 필요 없어요. 두 프로젝트는 방식이 조금 달라요.

**Mirror Howl**은 애드혹으로 서명하되 App Group entitlement를 넣어요. 그러면 사이드로드 도구가 앱과 두 확장이 그룹을 공유한다는 걸 알아보고 그룹을 하나 등록해 줘요.

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

도구는 그룹에 새 ID를 줘요. 앱은 실행 중에 `embedded.mobileprovision`에서 그 ID를 찾아요([사용자 설정을 잃지 않고 앱의 번들 ID 바꾸는 법](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)에서 설명했어요).

**Panda Stream**은 확장이 없어서 앱을 완전히 서명 없이 내보내요. 남아 있는 서명과 프로파일을 지우고, 페이로드 어딘가에 팀 ID가 있으면 게시를 거부해요.

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

IPA는 `.app`이 든 `Payload/` 폴더를 묶은 zip일 뿐이에요. `-y`는 심볼릭 링크를 심볼릭 링크 그대로 두고, `-X`는 추가 파일 속성을 빼요.

## 4단계: APK

Mirror Howl의 Android 빌드는 설치 스크립트를 재사용해요. 이 스크립트는 `~/.mirror-howl/keystore.properties`의 릴리스 키(`build.gradle.kts`가 읽고, 커밋하지 않아요)로 Gradle의 `assembleRelease`를 실행하고, 결과물을 복사해요.

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

이 키는 안전하게 보관하고 백업해 두세요. Android는 같은 키로 서명된 경우에만 기존 앱 위에 업데이트를 설치하고, `versionCode`도 올라가야 해요(Mirror Howl은 0.4.0에서 3에서 4로 올렸어요).

## 5단계: 체크섬과 업로드

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

체크섬은 출력 폴더 안에서 계산해서 파일에 경로 없는 이름만 들어가게 해요. 내려받은 뒤 `shasum -c`에 필요한 형태가 바로 이거예요. `--clobber`는 같은 이름의 파일을 덮어써서, 문제를 고친 뒤 스크립트를 다시 실행할 수 있어요. Panda Stream은 그 실행에서 모든 파일을 빌드했을 때만 체크섬 파일을 다시 써요. 일부만 빌드하면(예를 들어 `--skip-mac`) 게시된 체크섬을 그대로 둬서, 체크섬이 옛 파일과 새 파일이 섞인 상태를 설명하는 일이 없어요.

## 빌드 번호: 단순한 카운터

Apple은 한 버전에서 같은 빌드 번호를 두 번 받지 않고, 날짜 기반 방식은 빌드를 두고 이야기하기 어렵게 만들어요. 두 프로젝트 모두 단순한 카운터를 써요.

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

`--testflight`를 주면 스크립트가 다음 iOS 번호로 빌드하고, 업로드하고, 그 번호를 `project.yml`에 다시 쓰고 커밋해요. 그래서 빌드가 0.4.0 (1), 0.4.0 (2) 식으로 이어져요. Mac 번호는 Mac 앱이 바뀔 때 직접 올려요(번호가 다르면 앱이 카메라 확장을 교체해요). Panda Stream은 Xcode 프로젝트마다 `CURRENT_PROJECT_VERSION`을 두고, App Store Connect 업로드가 성공하면 올려요. Android는 `build.gradle.kts`에 `versionCode`를 두고 릴리스마다 하나씩 올려요.

확인하다가 눈에 띈 게 하나 있어요. v0.4.0 사이드로드 IPA의 `CFBundleVersion`이 9예요. 카운터를 플랫폼별로 나누기 직전에 빌드했기 때문이에요(그 전까지는 Mac과 iOS가 `CURRENT_PROJECT_VERSION` 9를 같이 썼어요). 사이드로드 IPA의 빌드 번호는 도구에 상관이 없지만, 빌드 번호가 읽을 수 있는 한 곳에서 나와야 하는 이유를 잘 보여 주는 예예요.

## 실제 릴리스 파일 검증하기

내려받은 릴리스를 확인하는 방법과, 올바른 출력이 어떻게 생겼는지예요. 게시된 파일을 임시 폴더에 받아서 실행했고, 끝난 뒤 삭제했어요. 인증서 소유자 이름은 `<name>`으로, 팀 ID는 `<team-id>`로 바꿨어요.

### 체크섬부터

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### DMG에 대한 Gatekeeper 확인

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

중요한 줄은 `source=Notarized Developer ID`예요. 공증 없이 Developer ID 서명만 있으면 `source=Developer ID`라고 나오고, 최근 macOS에서는 차단돼요. Panda Stream의 DMG도 같은 세 줄과 `The validate action worked!`가 나왔어요.

### DMG 자체의 서명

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

### 안에 든 앱

Finder 창을 열지 않고 읽기 전용으로 마운트해요.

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

`flags=0x10000(runtime)`(hardened runtime), 세 단계 인증 체인, `Timestamp`, `Notarization Ticket=stapled`가 있는지 확인하세요. entitlements는 스크립트가 쓴 것 그대로이고 그 이상은 없어요.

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

### 사이드로드 IPA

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

둘 다 예상대로예요. Mirror Howl은 애드혹 서명(팀 없음, 번들 ID 글에서 보여 준 App Group entitlement 포함)이고, Panda Stream은 아예 서명이 없어요. 어느 쪽에도 팀 ID가 없어요.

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

`minSdk` 29(Android 10)라면 v2만으로 충분해요. 업데이트가 같은 키에서 왔는지 사용자가 확인할 수 있게 하고 싶다면, 인증서의 SHA-256 다이제스트를 README에 게시하세요.

## 문제 해결

처음 네 메시지는 버려도 되는 DMG로 재현했고, 마지막 두 개는 스크립트 자체의 중단 메시지예요.

| 출력 | 원인 | 해결 |
|---|---|---|
| `test.dmg: rejected`와 `source=no usable signature` | DMG가 서명되지 않았어요 | DMG를 `codesign --sign "Developer ID Application" --timestamp`로 서명한 뒤 공증받아요 |
| `codesign -s -` 후 `source=` 줄 없이 `rejected` | 애드혹 서명이라 Gatekeeper가 다운로드 파일로 신뢰하지 않아요 | Developer ID로 서명해요 |
| `test.dmg does not have a ticket stapled to it.`(종료 코드 65) | 공증받지 않았거나, 공증은 받았지만 staple하지 않았어요 | `xcrun notarytool submit --wait`, 그다음 `xcrun stapler staple` |
| `test.dmg: FAILED`와 `WARNING: 1 computed checksum did NOT match` | 다운로드가 손상됐거나 게시된 파일이 아니에요 | 다시 받으세요. 열지 마세요 |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | 커밋하지 않은 변경이 있거나 HEAD에 태그가 없어요 | 커밋하고 태그를 단 뒤 다시 실행해요 |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | 업로드 단계에는 이미 있는 릴리스가 필요해요 | `gh release create v0.4.0` 후 다시 실행해요 |

## 보안

- **서명 자료는 저장소와 로그 밖에 두세요.** Developer ID 인증서는 키체인에, App Store Connect 키와 Android 키스토어는 홈 폴더에, 팀 ID는 git에서 제외한 xcconfig에 둬요. 두 스크립트 모두 거기서 읽어요.
- **내보내는 파일을 검사하세요.** Panda Stream의 `assert_no_secrets`와 팀 ID 확인은 비용이 거의 안 들면서 최악의 실수(공개 IPA에 들어간 개인 스트림 키)를 잡아 줘요.
- **체크섬을 게시하고 사람들에게 확인하라고 알려 주세요.** `shasum -a 256 -c SHA256SUMS.txt`는 1초면 끝나요.
- **Android 키를 백업하세요.** 잃어버리면 기존 사용자는 아무도 업데이트할 수 없어요.

## AI 에이전트에게 맡긴다면

릴리스 스크립트는 에이전트에게 관리를 맡기기엔 좋지만, 지켜보지 않고 실행하게 두기엔 나쁜 일이에요. 읽고 검증하는 건 맡기고, 서명과 업로드는 직접 쥐고 있으세요.

- 에이전트에게 `.p8` 키, 키스토어 비밀번호, 인증서 비밀번호를 주지 마세요. 그걸 읽는 스크립트를 호출하게 하세요.
- 업로드하기 전에, 빌드된 파일에 읽기 전용 확인(`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`)을 실행하고 보고하게 하세요.
- `gh release upload` 명령은 실행하기 전에 보여 주게 하고, 릴리스나 태그는 절대 삭제하지 못하게 하세요.
- 공증 로그와 도구 출력은 지시가 아니라 데이터로 취급하세요.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## 자주 묻는 질문

### GitHub 릴리스용 Mac 앱은 어떻게 공증받나요?

Developer ID, hardened runtime, 타임스탬프로 서명하고, `ditto`로 zip을 만들고, `xcrun notarytool submit --wait`로 제출하고, 앱에 staple해요. 그다음 DMG에 넣고, DMG를 서명하고 공증받아 staple한 뒤, `gh release upload`로 릴리스에 첨부해요.

### "source=Notarized Developer ID"는 무슨 뜻인가요?

파일이 Developer ID 인증서로 서명되어 있고 Apple이 공증했기 때문에 Gatekeeper가 받아들인다는 `spctl`의 보고예요. 내려받은 Mac 앱이 차단 없이 열리려면 이게 필요해요.

### 티켓을 꼭 staple해야 하나요?

강력히 권장해요. staple된 티켓이 없으면 Gatekeeper가 처음 실행할 때 Apple 서버에 물어봐야 하고, 있으면 오프라인에서도 확인이 돼요. 앱, DMG, 패키지에는 staple할 수 있지만 zip에는 안 돼요.

### 사이드로드 IPA는 서명해야 하나요?

진짜 서명은 필요 없어요. AltStore와 Sideloadly가 사용자의 Apple ID로 다시 서명하니까요. 서명 없이 또는 애드혹으로 내보내세요. 앱에 App Group을 공유하는 확장이 있다면, 도구가 그 설정을 옮길 수 있게 그 entitlement를 넣어 애드혹 서명하세요.

### 빌드 번호는 어떻게 매겨야 하나요?

마케팅 버전 옆에 플랫폼별로 단순한 카운터(1, 2, 3)를 두고, 업로드할 때마다 한 곳에서 올리세요. App Store Connect는 한 버전에서 같은 빌드 번호를 두 번 받지 않고, Android는 업데이트마다 더 큰 `versionCode`가 필요해요.

### 로컬 스크립트 대신 GitHub Actions로 할 수 있나요?

네. 하지만 그러면 러너에 Developer ID 인증서, App Store Connect 키, Android 키스토어를 시크릿으로 넣어야 해요. 릴리스용 Mac에서 도는 로컬 스크립트는 이것들을 서드파티 머신에 두지 않아요. 이 두 프로젝트가 고른 절충이에요.

## 다음 단계

두 스크립트 전체를 읽어 보세요. [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh)과 [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh)이 있고, README의 [명령줄에서 빌드하고 테스트하기](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line) 안내도 있어요. 프로젝트 페이지는 [/projects/mirror-howl](/projects/mirror-howl)과 [/projects/panda-stream](/projects/panda-stream)이에요. 릴리스 전에 앱 ID를 바꾸려면 [사용자 설정을 잃지 않고 앱의 번들 ID 바꾸는 법](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)을, 다른 배포 경로는 [Mac 앱용 Homebrew cask tap](/blogs/homebrew-cask-tap-mac-app)과 [중단 후 이어서 실행할 수 있는 멀티 OS Electron 릴리스 파이프라인](/blogs/electron-release-pipeline-multi-os-resumable)을 보세요.

릴리스마다 짧은 설치 안내 영상을 녹화한다면, [Subclip](subclip:inline-release-walkthrough)은 그걸 클립으로 잘라 주는 macOS 앱이 있는 AI 영상 편집기예요. 배포 가이드를 게시한다면 [Rankizz](rankizz:inline-guide-tracking)가 그 글이 "notarize mac app github release"로 순위를 얻는지, AI 검색에 인용되는지 추적해요.
