---
title: 사용자 설정을 잃지 않고 앱의 번들 ID 바꾸는 법 (iOS, macOS, Android)
seoTitle: 사용자 설정을 잃지 않고 번들 ID 바꾸는 법
description: 번들 ID를 바꾸면 새 앱이 돼요. Mirror Howl 0.4.0이 Mac 설정을 지키고, 실행 중에 App Group을 찾고, Android applicationId 버그를 고친 과정이에요.
category: 개발자 도구
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: ios 번들 id 변경
keywords: [change bundle id ios, xcode 번들 identifier 변경, macos 번들 id 변경 설정 유지, userdefaults 새 번들 id 마이그레이션, app group 사이드로드 재서명, embedded.mobileprovision app group, android applicationid vs namespace, android applicationid 변경, activity class does not exist, 시스템 확장 번들 id 변경]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 macOS 앱을 갖춘 AI 영상 편집기라서, 이런 업데이트 안내 영상을 녹화해 사용자에게 보여 주기 좋아요.
rankizzBlurb: Rankizz는 개발자 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

운영체제 입장에서 새 번들 ID는 새 앱이에요. iOS와 macOS에서는 새 ID가 자기만의 환경설정, 자기만의 컨테이너, 자기만의 키체인 접근 권한, 자기만의 개인정보 보호 권한을 가져요. Android에서는 `applicationId`를 바꾸면 기존 앱을 업데이트하는 대신 옆에 따로 설치되고, App Store Connect와 Google Play도 다른 제품으로 취급해요. 직접 옮겨 주지 않으면 아무것도 넘어가지 않아요.

이 글은 2026년 12월에 제 오픈소스 앱 두 개를 예전 접두사에서 옮길 때 한 작업을 정리한 거예요. **Mirror Howl** 0.4.0(Mac, iPhone과 iPad, Android)과 **Panda Stream** 1.2.0(iPad와 Mac)이에요. Mac 앱은 모든 설정, 페어링한 기기, AI 도구가 쓰는 토큰을 그대로 지켰어요. iPhone과 iPad 앱은 실행 중에 App Group을 찾도록 바꿨는데, 덕분에 사이드로드한 사본도 고쳐졌어요. 그리고 Android 변경에는 작은 버그가 같이 나갔는데, 알아 두면 좋은 내용이에요. 바로 `applicationId`와 `namespace`의 차이예요. 모든 코드는 실제 코드이고 두 저장소에서 가져왔어요. [Mirror Howl](/projects/mirror-howl)([GitHub](https://github.com/proSamik/mirror-howl))과 [Panda Stream](/projects/panda-stream)([GitHub](https://github.com/proSamik/panda-stream)) 프로젝트 페이지에 스크린샷, 기능, 모든 다운로드가 한곳에 모여 있어요.

```app-card
mirror-howl
```

![Mac에서 본 Mirror Howl의 Settings, Devices 화면: 페어링한 iPhone은 Direct(P2P)로 연결돼 있고, iPad는 Wi-Fi 공유기를 통해 연결돼 있고, realme narzo N53 휴대폰 두 대 중 한 대는 연결되지 않았고 한 대는 Wi-Fi 공유기를 통해 연결돼 있어요. 기기마다 Forget 버튼이 있고, 그 아래에 Pair New Device, Light로 설정된 Appearance, Direct (recommended)로 설정된 Connection이 있어요.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![Light 모드로 Mac에 띄운 Panda Stream Sender 창: Status는 Streaming to iPad, This Mac(이름은 흐리게 처리), Source는 Built-in Display, Screen Recording 허용됨, 페어링 ID와 Forget 버튼이 있는 신뢰하는 iPad 한 대, System, Light, Dark 모드 전환 스위치가 보여요.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![다이어그램: Mirror Howl 0.4.0의 새 번들 ID로 옮겨 간 것들. 위쪽은 Mac이에요. 페어링한 기기, MCP 토큰, Mac 식별 정보, 설정을 가진 예전 앱 app.subclip.mirrorhowl.mac이, 무엇보다 먼저 한 번만 실행되고 이미 있는 키는 유지하는 LegacyMigration copyOldDefaults를 거쳐, 같은 기기와 토큰을 가진 새 앱 com.prosamik.mirrorhowl.mac으로 넘어가요. 두 번째 단계 retireOldCamera는 예전 카메라 확장에 비활성화 요청을 보내요. 아래쪽은 실행 중에 App Group을 찾는 iPhone과 iPad예요. 먼저 Info.plist의 MirrorAppGroup group.prefix.mirrorhowl, 다음은 재서명한 사본을 위한 embedded.mobileprovision의 application-groups, 마지막으로 컨테이너가 있는 첫 번째 그룹을 쓰고, 이것이 앱과 확장이 함께 쓰는 UserDefaults suite가 돼요.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## 빠른 답

1. **접두사는 한곳에 두세요.** Mirror Howl과 Panda Stream은 모든 ID를 `BUNDLE_ID_PREFIX`(xcconfig 값)로 만들어요. 그래서 변경은 한 줄과 접미사뿐이에요.
2. **macOS(샌드박스 아님):** 첫 실행 때, `UserDefaults`를 읽는 코드보다 먼저 `CFPreferencesCopyKeyList`와 `CFPreferencesCopyMultiple`로 예전 환경설정 도메인을 복사해요. 한 번만, 새 앱에 이미 있는 키는 덮어쓰지 않고요. 예전 시스템 확장은 macOS에 비활성화를 요청해요.
3. **iOS와 iPadOS:** 예전 앱의 데이터는 읽을 수 없어요. 다른 샌드박스니까요. 사용자에게 다시 페어링하거나 로그인한 뒤 예전 앱을 지우라고 안내하세요. App Group은 하드코딩하지 말고 실행 중에 찾으세요.
4. **Android:** `applicationId`는 바꾸고 `namespace`(코드의 패키지)는 그대로 두세요. 그리고 `am start`에서 상대 클래스 이름(`.ui.MainActivity`)은 application ID를 기준으로 해석된다는 걸 기억하세요. 예전 앱은 사용자가 직접 삭제해야 해요.
5. **모든 플랫폼:** 개인정보 보호 권한(화면 기록, 카메라), 키체인 항목, 스토어 기록은 예전 ID에 남아요. 릴리스 노트에 그렇게 적어 두세요.

## 이 글을 쓴 환경

| 항목 | 내용 |
|---|---|
| 저장소 | `proSamik/mirror-howl`(태그 v0.4.0), `proSamik/panda-stream`(태그 v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, 0.3.3 위에 설치한 Mirror Howl 0.4.0(빌드 9) |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0(versionCode 4) |
| 도구 | XcodeGen을 쓰는 Xcode, Android build tools 37을 쓰는 Gradle, adb, `systemextensionsctl` |
| 자리표시자 | `<team-id>`, `<prefix>` |

## 앱별로 바뀐 것

| 타깃 | 이전 | 이후 |
|---|---|---|
| Mac용 Mirror Howl | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera(시스템 확장) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| iPhone과 iPad용 Mirror Howl | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl`(+ `.broadcast`, `.share`) |
| Mirror Howl App Group | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Android용 Mirror Howl | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| iPad용 Panda Stream | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Mac용 Panda Stream Sender | `app.subclip.PandaStream`(iPad 앱과 공유) | `com.prosamik.pandastream.sender` |

두 프로젝트 모두 접두사는 `Config/Signing.local.xcconfig`에 있어요(git에서 제외하고, 예시 파일만 커밋해요). 그래서 기여자는 자기 접두사로 빌드해요. Mirror Howl의 `project.yml`(XcodeGen)은 모든 ID를 여기서 만들어요.

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

Panda Stream의 변경은 말 그대로 커밋 `e1f16d8`의 한 줄이었어요.

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

여기에 Xcode 프로젝트의 접미사 변경(`.PandaStream`에서 `.pandastream`으로, 그리고 Mac 앱용으로 따로 `.pandastream.sender`)이 더해졌어요.

## macOS: 예전 환경설정 도메인을 한 번 복사하기

샌드박스가 아닌 Mac 앱은 Core Foundation으로 다른 앱의 환경설정을 읽을 수 있어요. Mirror Howl의 Mac 앱은 페어링한 기기, Mac 식별 정보, MCP 토큰, 모든 설정을 `UserDefaults`에 저장해요. 그래서 예전 도메인만 복사하면 업데이트가 진짜 업데이트처럼 느껴져요. 아래는 `Apps/MirrorHowlMac/LegacyMigration.swift`(커밋 `908c0b0`)를 줄인 코드예요.

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

중요한 점이 세 가지 있어요.

- **가장 먼저 실행하세요.** 커밋 `147cde8`은 앱의 이니셜라이저에서, 처음 `UserDefaults`를 읽기 전에, 그리고 앱의 모델을 만들기 전에 이 함수를 호출해요. 다른 코드가 먼저 읽으면 기본값을 캐시했다가 그대로 다시 써 버려요.
- **한 번만 실행하세요.** `doneKey`에는 어느 도메인에서 복사했는지(아무것도 없었으면 빈 문자열)를 기록해요. 그래서 나중에 사용자가 설정을 바꿔도 예전 값으로 덮어써지는 일이 없어요.
- **절대 덮어쓰지 마세요.** `where defaults.object(forKey: key) == nil` 덕분에, 업데이트 전에 새 빌드를 먼저 써 본 사람도 새 앱에 이미 있는 값을 그대로 지켜요.

제 Mac에서 0.3.3 위에 0.4.0을 설치한 뒤 확인한 결과예요.

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

페어링한 iPhone과 iPad는 여전히 목록에 있었고, 토큰이 같이 넘어와서 `127.0.0.1:48300`으로 가는 Claude Code의 MCP 연결도 계속 동작했어요.

**Mac 앱이 샌드박스 안에 있다면** 이런 식으로 다른 앱의 환경설정을 읽을 수 없어요. 예전 앱의 마지막 업데이트로 설정을 공유 App Group이나 새 앱이 읽을 수 있는 파일로 내보내게 하거나, 사용자에게 내보내기와 가져오기를 부탁하세요.

### 마이그레이션할 수 없는 부분: 시스템 확장

macOS 시스템 확장은 번들 ID로 식별되고, 설치한 앱만 그 확장을 제거할 수 있어요. Mirror Howl의 카메라 확장은 `app.subclip.mirrorhowl.mac.camera`에서 `com.prosamik.mirrorhowl.mac.camera`로 옮겨 갔어요. 그래서 업데이트 후에는 예전 카메라가 사라질 때까지 macOS에 "Mirror Howl Camera"라는 카메라가 두 개 생겨요. 새 앱은 한 번만 요청해요(커밋 `3edb70e`, `/Applications`에서 실행될 때만).

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

확장이 다른 앱 소유라서 macOS가 거부할 수도 있어요. 그래서 README의 [Install](https://github.com/proSamik/mirror-howl#install) 섹션에서는 업데이트 전에 예전 앱의 Settings, Mac Camera에서 **Uninstall**을 누르라고 안내해요. 여러 빌드를 거친 Mac에서 확장 목록은 이렇게 보여요(팀 ID는 바꿨어요).

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

예전 것들은 이미 비활성화됐고, 다음에 재시동하면 사라져요. (실제 목록에는 프로젝트의 첫 이름인 "Device Mirroring"을 포함해 예전 줄이 열한 개 있었어요.)

## iPhone과 iPad: 실행 중에 App Group 찾기

iOS 앱은 다른 앱의 컨테이너를 읽을 수 없어서 복사 단계가 없어요. 새 Mirror Howl은 새 앱으로 설치되고, 사용자는 한 번 페어링한 다음 예전 앱을 지워요. 제가 바꾼 건 앱과 확장이 공유 저장소를 찾는 방식이에요.

Mirror Howl에는 데이터를 공유하는 타깃이 세 개 있어요. 앱, 화면 브로드캐스트 확장, 공유 확장이에요. 이들은 App Group으로 페어링 토큰을 공유해요. 예전 코드는 그룹 ID를 Info.plist(`MirrorAppGroup`)에서 읽었어요. 그런데 사이드로드한 사본에서는 이게 깨져요. AltStore와 Sideloadly는 사용자의 Apple ID로 앱을 재서명하면서 앱, 확장, App Group에 **새 ID**를 주는데, Info.plist는 그 ID를 모르거든요. 그러면 화면 공유가 페어링 정보를 읽지 못해요.

해결 방법(커밋 `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`)은 먼저 Info.plist를 시도하고, 다음으로 앱이 실제로 서명된 그룹들을 시도해서, iOS가 컨테이너를 내주는 첫 번째 그룹을 쓰는 거예요.

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

이게 동작하는 이유는 이래요.

- `embedded.mobileprovision`은 서명된 CMS 데이터인데 안에 평범한 XML 속성 목록이 들어 있어요. 그래서 `<?xml`부터 `</plist>`까지 잘라 내면 CMS 파서 없이도 읽을 수 있어요.
- 재서명한 사본은 모두 사이드로드 도구가 만든 프로비저닝 프로필을 갖고 있고, 거기에 도구가 등록한 그룹이 들어 있어요. 각 타깃(앱과 확장)이 자기 프로필을 읽어서 같은 그룹에 도착해요.
- `containerURL(forSecurityApplicationGroupIdentifier:)`는 앱에 권한이 없는 그룹이면 nil을 반환해요. 그래서 낡은 Info.plist 값은 안전하게 건너뛰어요.
- App Store와 TestFlight 빌드에는 `embedded.mobileprovision`이 없어서, 예전처럼 Info.plist를 써요.

README에는 "다른 App Group을 쓰는 재서명 사본으로 테스트했다"고 적혀 있어요. 앱과 확장 사이의 Darwin 알림도 같은 그룹을 접두사로 쓰기 때문에 함께 따라와요.

릴리스 IPA는 빌드 스크립트가 앱과 확장을 App Group entitlement와 **함께** ad hoc 서명해요. 그래서 사이드로드 도구가 타깃들이 그룹을 공유한다는 걸 알아요([공증된 DMG, 사이드로드용 IPA와 APK를 GitHub 릴리스 하나로 배포하는 법](/blogs/notarized-dmg-sideload-ipa-apk-github-release) 참고).

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android: applicationId는 바뀌고 namespace는 그대로

![다이어그램: Android의 applicationId는 바뀌고 namespace는 그대로예요. build.gradle.kts에는 namespace io.github.prosamik.mirrorhowl과 applicationId com.prosamik.mirrorhowl이 있어요. applicationId는 휴대폰에서 패키지가 되어 설치, 업데이트, 삭제에 쓰여요. namespace는 코드와 R 클래스가 있는 곳이라서 액티비티는 io.github.prosamik.mirrorhowl.ui.MainActivity예요. $PACKAGE/.ui.MainActivity로 am start를 하면 존재하지 않는 클래스인 com.prosamik.mirrorhowl.ui.MainActivity로 해석되고, 전체 클래스 이름 io.github.prosamik.mirrorhowl.ui.MainActivity로 am start를 하면 동작해요. 이게 커밋 77001f5의 수정이에요.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android에는 비슷해 보이는 이름이 두 개 있어요. Google의 [앱 모듈 구성](https://developer.android.com/build/configure-app-module) 페이지는 이렇게 설명해요. application ID는 "기기와 Google Play 스토어에서 앱을 고유하게 식별"하고, namespace는 "생성되는 R 및 BuildConfig 클래스의 Kotlin 또는 Java 패키지 이름으로 사용"돼요. 그리고 이렇게 경고도 해요. "앱을 게시한 후에는 application ID를 절대 변경하지 않아야 합니다." 스토어가 다른 앱으로 취급하기 때문이에요.

Mirror Howl의 Android 앱은 Google Play에 없어요(GitHub에서 APK로 배포해요). 그래서 사용자가 새 앱을 설치하고 예전 앱을 삭제해야 한다는 비용을 감수하고 ID를 바꿔도 괜찮았어요. 커밋 `6d6975b`은 ID와 버전만 바꿨어요.

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

`namespace`를 유지하면 Kotlin 파일을 옮길 필요도, import를 바꿀 필요도 없어요. 빌드된 APK를 보면 둘이 나뉜 게 확인돼요. 패키지는 새 ID이고, 액티비티는 예전 패키지 이름을 그대로 써요.

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### 버그: 상대 액티비티 이름

`scripts/install-android.sh`는 앱을 빌드하고, 설치하고, 열어요. 커밋 `4a712b8`에서 패키지 이름은 바꿨는데, 실행하는 줄은 여전히 상대 클래스 이름을 쓰고 있었어요.

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

`am start -n`에서 `.`으로 시작하는 클래스는 패키지를 기준으로 해석되는데, 이제 패키지는 application ID예요. 그래서 Android는 `com.prosamik.mirrorhowl.ui.MainActivity`를 찾아요. 그런 클래스는 없어요. 휴대폰에서 실행해 보면 이래요.

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

스크립트가 출력을 `/dev/null`로 보내서, 설치는 멀쩡해 보이는데 앱만 안 열렸어요. 커밋 `77001f5`은 전체 클래스 이름을 써요.

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

더 튼튼한 방법은 하드코딩하지 말고 Android에 런처 액티비티를 물어보는 거예요.

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

`AndroidManifest.xml` 안에서는 `.ui.MainActivity` 같은 상대 이름이 **namespace**를 기준으로 해석돼서 매니페스트는 문제없었어요. 패키지를 쓰는 외부 도구(adb, 명시적 컴포넌트를 쓰는 딥 링크, 다른 앱의 인텐트)만 전체 이름이 필요해요.

**Android 사용자가 예전 앱을 삭제해야 하는 이유:** application ID가 다르면 다른 앱이라서, 새 APK는 예전 앱 옆에 따로 설치돼요. 예전 앱을 업데이트할 수도, 그 데이터를 읽을 수도 없어요.

## Panda Stream: 마이그레이션할 수 없으면 솔직하게 말하기

Panda Stream 1.2.0은 두 앱의 ID를 모두 바꿨고, 일부러 아무것도 마이그레이션하지 않았어요.

- **iPad:** 스트림 키, 기기 식별 키, 신뢰하는 기기는 키체인에 있어요(`StudioSecurity/SecureStore.swift`의 `KeychainStore`). 키체인 항목은 앱의 접근 그룹에 속하고, 접근 그룹은 팀과 번들 ID로 정해져요. 그래서 새 앱은 그 항목을 볼 수 없어요.
- **Mac:** Panda Stream Sender에는 화면 기록 권한이 필요한데, macOS는 이 권한을 앱별로 줘요. ID가 바뀌면 다시 물어봐요.
- **YouTube 로그인:** iOS용 Google OAuth 클라이언트는 번들 ID에 묶여 있어요. 그래서 1.2.0에서는 로그인을, 사용자가 자기가 실행하는 번들 ID에 맞게 직접 만든 클라이언트로 옮겼어요.

그래서 README의 [Download](https://github.com/proSamik/panda-stream#download) 섹션에는 이렇게 분명하게 적었어요. "1.2.0부터 앱의 번들 ID가 바뀌어서(iPad는 `com.prosamik.pandastream`, Mac은 `com.prosamik.pandastream.sender`) 새 앱으로 설치돼요. 화면 기록을 다시 허용하고, iPad와 Mac을 한 번 다시 페어링하고, 스트림 키를 다시 입력한 다음, 예전 사본을 지우세요." 반쯤 동작하는 마이그레이션보다 명확한 업그레이드 절차가 나아요. 프로젝트 페이지는 [/projects/panda-stream](/projects/panda-stream)에 있어요.

## 번들 ID를 바꿀 때 쓸 체크리스트

1. **ID에 묶인 것을 모두 목록으로 만드세요:** 환경설정, 컨테이너, App Group, 키체인 접근 그룹, iCloud 컨테이너, 푸시 토픽, URL 스킴과 유니버설 링크, 시스템 확장, 개인정보 보호 권한, OAuth 클라이언트, 스토어 기록, 크래시와 분석 프로젝트.
2. **접두사는 변수 하나에 두고** 모든 타깃과 그룹을 거기서 만드세요.
3. **샌드박스가 아닌 Mac:** 예전 환경설정 도메인을 가장 먼저, 한 번만, 덮어쓰지 않고 복사하세요. 몇 개의 키를 복사했는지 로그로 남기세요.
4. **Mac 시스템 확장:** 예전 확장의 비활성화를 요청하고, 사용자에게 먼저 예전 앱에서 제거하라고 안내하세요.
5. **iOS:** App Group은 실행 중에 찾으세요. 다시 페어링하거나 다시 로그인하는 과정을 계획하고, 사용자에게 옮기라고 알려 주는 예전 앱의 마지막 업데이트도 고려하세요.
6. **Android:** `applicationId`는 바꾸고 `namespace`는 유지하고, 스크립트에서 `/.` 형태의 액티비티 이름을 grep으로 찾고, `versionCode`를 올리세요.
7. **버전을 올리고**(Mirror Howl은 0.3.3에서 0.4.0으로, Panda Stream은 1.1.1에서 1.2.0으로) 릴리스 노트와 README에 업그레이드 절차를 적으세요.

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | 상대 클래스 이름이 새 application ID 기준으로 해석됨 | 전체 클래스 이름이나 `cmd package resolve-activity`를 쓰세요 |
| Android 설치 스크립트는 성공하는데 앱이 안 열려요 | `am start` 오류가 `/dev/null`로 감 | 출력을 숨기지 말고 종료 출력을 확인하세요 |
| 업데이트 후 "Mirror Howl Camera" 기기가 두 개 보여요 | 예전 앱의 시스템 확장이 아직 설치돼 있음 | 예전 앱에서 제거한 다음 새 앱에서 설치하세요 |
| `systemextensionsctl list`에 `[terminated waiting to uninstall on reboot]`가 보여요 | 예전 확장 버전이 이미 비활성화됨 | Mac을 재시동하세요 |
| 사이드로드한 IPA에서 화면 공유가 페어링 정보를 읽지 못해요 | 재서명 도구가 바꾼 App Group ID를 하드코딩함 | 실행 중에 `embedded.mobileprovision`에서 그룹을 찾으세요 |

## AI 에이전트에게 맡긴다면

에이전트는 프로젝트 전체에서 식별자 이름을 바꾸는 데는 능숙하지만, 그 변경이 프로젝트 밖에서 무엇을 망가뜨렸는지 알아채는 데는 정말 약해요. 다음을 확인하게 하세요.

- Xcode 프로젝트만이 아니라 ID가 나오는 모든 곳의 목록(코드, 스크립트, 문서, CI 전체에 대한 `grep -rn "old.prefix"`)을 요청하세요.
- 실제 기기에서 설치 스크립트를 실행하고 출력을 읽게 하세요. 오류를 숨기게 두지 마세요.
- 서명 파일, 프로필, `Signing.local.xcconfig` 값은 절대 커밋하지 못하게 하세요. 팀 ID와 키는 대화에 넣지 마세요.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## 자주 묻는 질문

### 이미 App Store에 있는 앱의 번들 ID를 바꿀 수 있나요?

같은 앱 레코드로는 안 돼요. App Store Connect에서 번들 ID가 다르면 다른 앱이라서, 사용자는 따로 설치하게 돼요. 첫 스토어 출시 전이거나, 스토어 밖에서 배포하는 앱이라면 바꾸는 게 의미가 있어요.

### 번들 ID를 바꾸면 사용자 설정이 사라지나요?

네, 마이그레이션하지 않으면요. 샌드박스가 아닌 Mac 앱은 첫 실행 때 예전 환경설정 도메인을 복사할 수 있어요. iOS 앱은 예전 앱의 데이터를 읽을 수 없으니, 사용자가 다시 로그인하거나 페어링하도록 계획하세요.

### Android에서 applicationId와 namespace는 뭐가 다른가요?

application ID는 기기와 Google Play에서 앱을 식별해요. namespace는 코드와, 생성되는 R 및 BuildConfig 클래스의 패키지예요. Mirror Howl처럼 ID는 바꾸고 namespace는 유지할 수 있어요.

### applicationId를 바꾼 뒤 am start가 "Activity class does not exist"라고 하는 이유가 뭔가요?

점으로 시작하는 클래스 이름은 application ID 기준으로 해석돼요. 코드가 아직 예전 패키지에 있다면 전체 클래스 이름을 넘기거나, `cmd package resolve-activity`로 Android에 런처 액티비티를 물어보세요.

### App Group이 바뀌어도 사이드로드한 iOS 앱이 계속 동작하게 하려면 어떻게 하나요?

Info.plist의 고정 ID 대신, 실행 중에 앱의 `embedded.mobileprovision`에서 App Group을 읽고 컨테이너가 있는 첫 번째 그룹을 쓰세요.

### 번들 ID를 바꿀 때 버전도 올려야 하나요?

운영체제가 요구하지는 않지만, 사용자와 릴리스 노트에는 필요해요. 호환성이 깨지는 변경으로 보고 새 마이너 또는 메이저 버전을 쓰세요.

## 다음 단계

전체 업그레이드 안내는 Mirror Howl의 [Install](https://github.com/proSamik/mirror-howl#install) 섹션과 Panda Stream의 [Download](https://github.com/proSamik/panda-stream#download) 섹션에서, 코드는 [Mirror Howl 저장소](https://github.com/proSamik/mirror-howl)에서 볼 수 있어요. 릴리스 쪽(서명, 공증, 사이드로드용 IPA와 APK)은 [공증된 DMG, 사이드로드용 IPA와 APK를 GitHub 릴리스 하나로 배포하는 법](/blogs/notarized-dmg-sideload-ipa-apk-github-release)에 있어요. App Store에 출시한다면 [iOS 앱을 App Store에 출시하는 법](/blogs/publish-ios-app-app-store-step-by-step)을 보세요.

사용자를 위한 업데이트 안내 영상을 녹화한다면, [Subclip](subclip:inline-update-walkthrough)은 녹화본을 짧은 클립으로 만들어 주는 macOS 앱을 갖춘 AI 영상 편집기예요. 그리고 이런 개발자 가이드를 쓴다면, [Rankizz](rankizz:inline-guide-tracking)가 글이 "change bundle id ios"로 순위를 얻는지, AI 검색에 인용되는지 추적해 줘요.
