---
title: AI 코딩 에이전트와 XcodeGen 쓰는 법 (project.yml, DEBUG 플래그, 실행 인자, 서명)
seoTitle: AI 코딩 에이전트와 XcodeGen 쓰는 법: project.yml 정리
description: Claude Code나 Codex에게 iOS 앱을 맡기려면 XcodeGen이 편해요. project.yml, 빠지기 쉬운 DEBUG 플래그, entitlements, 실행 인자, API 키 서명까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: xcodegen 사용법
keywords: [xcodegen debug 플래그, xcodegen project.yml 예제, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api 키, claude code ios 앱, codex xcode 프로젝트, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip의 iPhone용 AI Video Editor는 project.yml 하나로 생성해서, Claude Code가 Xcode 프로젝트를 손으로 건드리지 않고도 파일, 패키지, capability를 추가할 수 있었어요.
rankizzBlurb: Rankizz는 iOS와 Xcode 가이드가 Google에서 상위에 노출되는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

AI 코딩 에이전트는 텍스트 편집은 잘해도 `project.pbxproj` 편집은 잘 못해요. XcodeGen이 이 문제를 해결해 줘요. Xcode 프로젝트 전체를 짧은 `project.yml`에서 생성하니까, 에이전트는 YAML과 Swift 파일만 고치고 `xcodegen generate`를 실행한 뒤 터미널에서 빌드하면 돼요. 이 글을 끝까지 따라 하면 Swift 패키지, 폴더 리소스, entitlements, Info.plist 키를 갖춘 SwiftUI 앱용 `project.yml`, XcodeGen이 알아서 넣어 주지 않는 Debug 설정 하나, 그리고 Xcode에 로그인한 사람이 없어도 App Store Connect API 키로 알아서 서명하는 빌드가 생겨요.

Claude Code가 사흘 만에 만든 Subclip의 AI Video Editor가 바로 이 구성이에요. 아래 오류는 모두 그 빌드에서 실제로 겪은 것이고, ID와 번들 이름은 자리표시자로 바꿨어요.

![다이어그램: project.yml(targets, packages, entitlements, Info.plist, Debug의 SWIFT_ACTIVE_COMPILATION_CONDITIONS 설정)을 xcodegen generate에 넘겨요. 새 파일을 추가하거나 YAML을 바꿀 때마다 실행하고, 생성물인 .xcodeproj는 절대 손으로 편집하지 않아요. xcodebuild는 generic/platform=iOS용으로 별도의 derived data 경로, -allowProvisioningUpdates, App Store Connect API 키를 써서 빌드하고, devicectl이 설치한 뒤 더블 대시 뒤의 인자와 함께 실행해요. 에이전트는 Swift 소스와 project.yml만 편집해요. 새 파일을 만들면 다시 생성하지 않는 한 빌드에서 "cannot find X in scope"가 나요.](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## 에이전트에게 XcodeGen이 잘 맞는 이유

- **프로젝트를 읽을 수 있어요.** 실제 앱의 `project.yml`은 84줄이에요. 에이전트가 전부 읽을 수 있고, 변경 사항을 리뷰하는 여러분도 한눈에 볼 수 있어요.
- **변경이 리뷰하기 좋은 diff로 남아요.** capability 추가는 YAML 세 줄이면 돼요. `.pbxproj`에 생성된 ID 덩어리가 늘어나지 않아요.
- **프로젝트 파일 병합 충돌이 없어요.** 에이전트 둘이 동시에 파일을 추가해도 프로젝트 파일을 두고 다투지 않아요. 각자 다시 생성하면 끝이에요.
- **명령 하나로 복구돼요.** Xcode 프로젝트가 이상해지면 다시 생성하면 돼요.

대신 Xcode UI는 더 이상 기준이 되는 원본이 아니에요. Xcode 편집기에서 바꾼 설정은 다음 `xcodegen generate` 때 사라져요. 에이전트에게도, 스스로에게도 `project.yml`만 고치라고 알려 주세요.

## 빠른 답변

1. `brew install xcodegen`을 실행하고 `project.yml`을 작성한 뒤(예제는 1단계) `xcodegen generate`를 실행해요.
2. `xcodegen generate`가 `No "debug config" settings found`를 출력하지 않는지 확인해요. 출력했다면 Debug 구성 아래에 `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG`를 직접 추가해야 해요. 안 그러면 `#if DEBUG` 코드가 빌드에 들어가지 않아요.
3. entitlements와 Info.plist 키는 `project.yml`(`entitlements.properties`, `info.properties`)에 넣어요.
4. Swift 파일을 새로 만들 때마다 다시 생성한 다음 `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`로 빌드해요. Mac의 Xcode에 Apple 계정이 없다면 `-authenticationKeyPath`, `-authenticationKeyID`, `-authenticationKeyIssuerID`도 붙여요.
5. 테스트용 훅은 `#if DEBUG` 안에서 실행 인자로 읽고, `devicectl ... -- -flag 1`로 넘겨요.

## 실행 환경

| 항목 | 값 |
|---|---|
| XcodeGen | 2.44.1, `/usr/local/bin`에 둔 독립 실행 바이너리(중요한 부분이니 2단계를 보세요) |
| Xcode | 27.2, 대부분의 작업은 명령줄 빌드만 사용 |
| 앱 | SwiftUI, Swift 6, iOS 18 이상, iPhone과 iPad |
| 패키지 | 로컬 Swift 패키지 하나와 원격 패키지 네 개(인증, 분석, ZIP, 결제) |
| 에이전트 | 터미널의 Claude Code |
| 자리표시자 | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## 1단계: project.yml 작성하기

실제 파일을 줄인 버전이에요. 앱에 보통 필요한 부분을 모두 담았어요.

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

그다음 실행해요.

```bash
xcodegen generate
```

몇 초 안에 `Created project at .../MyApp.xcodeproj`가 보여야 하고, 그 뒤에 `No "... config" settings found` 줄이 없어야 해요(2단계에서 설명해요). XcodeGen은 YAML에서 `.xcodeproj`, `Info.plist`, `.entitlements` 파일을 만들어요. 이 셋은 모두 생성물로 취급하세요. 저는 편의상 생성된 프로젝트도 git에 두지만(`.gitignore`에 주석으로 적어 뒀어요) 손으로 편집하는 사람은 없어요.

몇 가지 선택은 설명이 필요해요.

- **웹 에셋은 `type: folder`.** 앱에는 폴더가 중첩된 웹 렌더러가 들어 있어요. 폴더 참조로 넣으면 경로가 유지되고, 일반 소스로 넣으면 모든 파일이 번들 루트에 납작하게 펼쳐져요.
- **iPad 방향.** `TARGETED_DEVICE_FAMILY: "1,2"`를 쓰면 iPad 빌드에는 네 방향이 모두 필요해요. 빠지면 App Store 업로드가 거절돼요. iPhone은 세로 방향만 둬도 돼요.
- **사용 목적 문구도 여기에 써요.** 카메라, 마이크, 사진, 음성 인식, 로컬 네트워크 문구가 전부 `info.properties`에 있어서, 심사자가 권한 문구를 한곳에서 읽을 수 있어요.

## 2단계: DEBUG가 제대로 동작하게 만들기

이 빌드에서 가장 헷갈렸던 버그예요. Debug 빌드에서는 내보내기 때 로그인 확인을 건너뛰게 할 생각이었어요. 코드는 이렇게 생겼어요.

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

한 번도 동작하지 않았어요. 내보내기 라우트는 계속 "내보내려면 휴대폰에서 로그인해야 해요"라고 답했어요. 이유는 생성된 Debug 구성에 `DEBUG` 컴파일 조건이 정의돼 있지 않아서, 모든 `#if DEBUG` 블록이 조용히 빌드에서 빠졌기 때문이에요.

보통 XcodeGen은 내장된 설정 프리셋에서 `DEBUG`(와 그 밖의 흔한 Debug 기본값)를 추가해요. 프리셋은 바이너리 옆의 `share/xcodegen` 폴더에 들어 있어요. 제 `xcodegen`은 그 폴더 없이 `/usr/local/bin`에 복사한 독립 실행 바이너리라서 프리셋을 찾지 못했어요. 메시지는 나오지만 그냥 지나치기 쉬운 출력이에요.

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

이 글을 쓰면서 확인했어요. 그 바이너리로 최소한의 `project.yml`을 생성하면 `SWIFT_ACTIVE_COMPILATION_CONDITIONS` 항목이 하나도 없어요. 깔끔한 해결책은 프리셋까지 설치되는 Homebrew로 XcodeGen을 다시 설치하는 거예요. 조건을 명시적으로 쓰는 방법은 어떤 설치 방식에서도 통하고, 이 앱이 그렇게 하고 있어요.

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

확인하려면 Debug를 빌드하고 `#if DEBUG` 안에만 있는 기능을 호출해 보세요. 제 앱에서는 스크린샷 라우트인데, `not found`가 돌아오면 플래그가 설정되지 않은 거예요. 이런 라우트로 만든 실기기 테스트 환경은 [디버그 API와 devicectl로 Mac에서 iPhone 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)에서 다뤄요.

## 3단계: 새 파일을 만들 때마다 다시 생성하기

XcodeGen은 생성할 때 `Sources/`를 스캔해요. 그 뒤에 만든 파일은 빌드에서 보이지 않아요.

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift`는 디스크에 있었어요. 다만 아직 프로젝트에 들어가지 않았을 뿐이에요. `xcodegen generate`를 실행하고 다시 빌드하세요. 이 오류는 코드 버그처럼 보여서 에이전트가 호출 부분을 "고치려" 들기 쉬워요. 에이전트 지침에 규칙으로 넣어 두세요.

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## 4단계: 예측 가능한 위치에 터미널로 빌드하기

아무 iOS 기기용으로 빌드하되 derived data 폴더는 직접 지정하고, 중요한 줄만 남겨요.

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** 는 특정 휴대폰을 연결하지 않아도 기기용으로 컴파일해요. 컴파일만 확인하고 싶을 때 좋아요.
- **`-derivedDataPath`** 를 쓰면 `.app`이 아는 경로(`build/dd/Build/Products/Debug-iphoneos/MyApp.app`)에 생겨서, 설치 명령이 Xcode의 해시 폴더에 의존하지 않아요. 프로젝트를 새 폴더로 옮긴 뒤에는 빌드가 새 derived data 폴더로 들어가서 예전 빌드 산출물이 섞이지 않았어요.
- **grep** 은 수백 줄의 빌드 로그가 에이전트의 컨텍스트에 들어가지 않게 막아요. 에이전트에게는 오류와 결과만 필요해요.

터미널 빌드는 성공하는데 편집기에 `No such module` 같은 오류가 보인다면, 그건 빌드가 아니라 Xcode 인덱스 문제예요. 패키지 해석이 끝나면 사라져요. `BUILD SUCCEEDED`를 믿으세요.

## 5단계: SwiftUI와 이름이 겹치지 않게 조심하기

생성된 프로젝트라고 Swift 규칙이 달라지진 않아요. 다만 에이전트는 타입을 순식간에 많이 추가해요. 제 앱에는 자체 `TimelineView`(편집기 타임라인)가 있었어요. 나중에 에이전트가 애니메이션에 SwiftUI의 `TimelineView(.animation)`를 쓰자, 컴파일러가 앱의 타입을 골랐어요.

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

해결책은 모듈 이름을 붙여서 쓰는 거였어요.

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

더 좋은 건 처음부터 자기 타입에 SwiftUI 뷰 이름(`TimelineView`, `Canvas`, `Layout`)을 붙이지 않는 거예요. 에이전트가 새 화면을 쓸 때마다 같은 충돌이 날 수 있으니까요.

## 6단계: YAML에 capability를 추가하고 API 키로 서명하기

Sign in with Apple을 추가하는 데는 `entitlements.properties` 아래 세 줄이면 충분했어요. 그런데 다음 빌드가 실패했어요.

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

이 Mac에는 **Xcode, Settings, Accounts**에 Apple 계정이 없어서 Xcode가 와일드카드 팀 프로파일로 되돌아갔고, 와일드카드 프로파일은 Sign in with Apple을 담을 수 없어요. Xcode에 로그인하는 대신, 이미 업로드에 쓰고 있던 App Store Connect API 키로 `xcodebuild`를 인증하게 했어요.

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

`BUILD SUCCEEDED`가 보이고, Xcode가 해당 capability가 들어간 앱 전용 프로파일을 만들어요. 그 뒤로 세션 내내 같은 세 가지 플래그를 썼고, 에이전트가 매번 다시 입력하지 않도록 셸 변수에 넣어 뒀어요. Sign in with Apple 쪽(App ID, 키, 서버)은 [Better Auth 서버 하나로 Sign in with Apple 설정하기](/blogs/sign-in-with-apple-better-auth-ios-web)에, API 키 만드는 법은 [API로 App Store Connect 자동화하기](/blogs/launch-ios-app-app-store-connect-api-agent)에 있어요.

`.p8` 파일은 저장소 밖에 두고(제 건 `~/.appstoreconnect/private_keys/`에 있어요) `.gitignore`에서 `*.p8`, `*.p12`, `*.mobileprovision`을 무시하세요. 에이전트에게는 키의 경로만 알려 주고, 키 내용을 채팅에 붙여 넣지 마세요.

## 7단계: 테스트 훅에는 실행 인자 쓰기

테스트 상태는 실행 인자에 두세요. 실행 인자는 한 번 실행하는 동안만 존재하고 배포되지 않아요. `#if DEBUG` 안에서 읽어요.

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

터미널에서는 `--` 뒤에 붙여서 넘겨요.

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

`--`가 없으면 devicectl이 `-skipOnboarding`을 자기 옵션으로 읽어서 실패해요. Xcode를 쓴다면 같은 인자를 스킴에 넣으면 돼요. XcodeGen으로 스킴 인자도 생성할 수 있지만, 저는 에이전트가 테스트마다 직접 설정할 수 있게 명령줄에 두었어요.

## 8단계: 반복 작업을 스크립트 하나로 묶기

에이전트는 같은 명령 네 개를 수십 번 실행했어요. 스크립트로 만들면 한 줄로 끝나고, 실패도 한눈에 보여요.

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

`ASC_KEY_FLAGS`와 `TEST_DEVICE`는 저장소가 아니라 셸 프로파일에 설정하세요.

## 처음에 막혔던 것들

| 증상 | 원인 | 해결 |
|---|---|---|
| `#if DEBUG` 훅이 동작하지 않고, Debug 내보내기에서도 로그인을 요구함 | XcodeGen이 설정 프리셋을 찾지 못해서 Debug 구성에 `DEBUG` 조건이 없었음 | `configs: Debug` 아래에 `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG`를 쓰거나, 프리셋이 있는 XcodeGen으로 재설치 |
| 파일이 있는데 `cannot find 'CanvasOverlay' in scope` | 새 파일을 만든 뒤 프로젝트를 다시 생성하지 않음 | 새 파일을 만들 때마다 `xcodegen generate` |
| `TimelineView(.animation)`에서 `missing argument label 'model:' in call` | 앱의 자체 `TimelineView`가 SwiftUI의 것을 가림 | `SwiftUI.TimelineView`로 쓰거나 자체 타입 이름을 변경 |
| `No Accounts`와 `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode에 Apple 계정이 없어서 앱 전용 프로파일이 없음 | App Store Connect API 키와 함께 `-allowProvisioningUpdates` |
| iPad용 업로드가 거절될 상황 | 유니버설 앱인데 iPad 방향이 세로만 선언됨 | `UISupportedInterfaceOrientations~ipad` 네 방향 모두 선언 |
| 편집기에는 `No such module`, 터미널 빌드는 성공 | Xcode 인덱스가 아직 패키지를 해석하지 못함 | 무시하고 빌드 결과를 믿기 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `xcodegen generate`가 `No "debug config" settings found`를 출력함 | 바이너리 옆에 설정 프리셋이 없음 | Homebrew로 재설치하거나, `SWIFT_ACTIVE_COMPILATION_CONDITIONS` 같은 Debug 값을 직접 설정 |
| Xcode에서 바꾼 설정이 사라짐 | `xcodegen generate`가 덮어씀 | `project.yml`에 작성 |
| 손으로 추가한 `Info.plist` 키가 사라짐 | XcodeGen이 `info.properties`로 `Info.plist`를 씀 | 키를 YAML에 추가 |
| YAML에 패키지를 추가했는데도 찾지 못함 | 타깃의 `dependencies`에 나열하지 않음 | `- package: Name` 추가(제품이 여러 개면 `product:`도) |
| 실행 시 리소스를 엉뚱한 경로에서 불러옴 | 소스로 추가해서 폴더가 납작해짐 | `type: folder`와 `buildPhase: resources` |
| 빌드가 느리고 로그가 에이전트 컨텍스트를 채움 | 전체 로그를 출력함 | grep으로 `error:`와 `BUILD`만 걸러내기 |

## 보안

- **서명 키는 저장소에도 채팅에도 넣지 마세요.** `.p8` 경로는 명령줄에 쓰고, 파일은 홈 폴더에 두고, `.gitignore`에서 `*.p8`, `*.p12`, `*.mobileprovision`을 제외해요.
- **테스트 훅은 컴파일 단계에서 빼세요.** 모든 훅과 디버그 라우트를 `#if DEBUG` 안에 넣고, `DEBUG`가 Debug에서만 정의되는지 확인해요. 배포 전에 Release를 한 번 빌드해서 훅이 사라졌는지 확인하세요.
- **YAML diff를 리뷰하세요.** capability나 사용 목적 문구는 앱이 할 수 있는 일을 바꿔요. YAML에서는 짧으니 꼭 읽어 보세요.
- **`info.properties`에 비밀을 넣지 마세요.** 여기 있는 내용은 전부 앱 번들에 들어가서, 앱을 내려받은 누구나 읽을 수 있어요. 자세한 내용은 [iOS 앱과 AI 코딩 세션에서 비밀 정보 지키기](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)에서 다뤄요.

## AI 에이전트로 작업한다면

- 이렇게 알려 주세요. `project.yml`과 Swift 파일만 바꾸고, 파일이 바뀌면 다시 생성하고, `.xcodeproj`는 절대 직접 편집하지 말 것.
- 빌드 스크립트를 건네 주세요. 그러면 에이전트의 컨텍스트에는 빌드 한 번에 수백 줄이 아니라 두 줄만 들어와요.
- 키의 경로는 읽게 하되 키 자체는 읽지 못하게 하세요. 서명 플래그는 환경 변수에 넣어 두면 출력하지 않고도 쓸 수 있어요.
- 빌드 오류가 실제로 있는 심볼을 언급하면, 코드를 건드리기 전에 먼저 다시 생성하게 하세요.
- capability, 패키지, 권한 문구를 추가할 때마다 보고에 YAML diff를 포함해 달라고 요청하세요.

## 에이전트로 테스트하기

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## 자주 묻는 질문

### XcodeGen은 DEBUG 플래그를 자동으로 설정해 주나요?

보통은 설정 프리셋을 통해 자동으로 설정해요. XcodeGen이 프리셋을 찾지 못하면(제 경우는 `share/xcodegen` 폴더가 없는 독립 실행 바이너리였어요) `No "debug config" settings found`를 출력하고, Debug 구성에 `DEBUG` 조건이 없어요. Homebrew로 재설치하거나 `configs: Debug` 아래에 `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG`를 직접 추가하세요.

### 파일이 있는데 왜 "cannot find X in scope"가 나오나요?

프로젝트를 생성한 뒤에 파일을 만들었기 때문이에요. `xcodegen generate`를 실행해서 새 파일을 타깃에 포함시키고 다시 빌드하세요.

### 생성된 .xcodeproj를 커밋해야 하나요?

어느 쪽이든 괜찮아요. 저는 편의상 git에 두지만 생성물로 취급해요. 기준이 되는 원본은 `project.yml`이고, 프로젝트를 손으로 편집하는 사람은 없어요.

### XcodeGen으로 entitlements는 어떻게 추가하나요?

타깃 아래에 `entitlements.path`를 지정하고 `entitlements.properties`에 키를 나열해요. 예를 들면 `com.apple.developer.applesignin: [Default]`예요. `.entitlements` 파일은 XcodeGen이 만들어요.

### Xcode에 Apple 계정이 없어도 xcodebuild로 프로비저닝 프로파일을 만들 수 있나요?

네, `-allowProvisioningUpdates`와 App Store Connect API 키(`-authenticationKeyPath`, `-authenticationKeyID`, `-authenticationKeyIssuerID`)를 함께 넘기세요. 그러면 Xcode가 필요한 앱 전용 프로파일을 만들어요.

### XcodeGen은 AI 코딩 에이전트에 잘 맞나요?

네. 에이전트가 생성된 프로젝트 파일 대신 짧은 YAML을 편집하고, 변경 사항을 리뷰하기 쉬우며, 명령 하나로 프로젝트를 처음부터 다시 만들 수 있어요.

## 다음 단계

실제 휴대폰에서 터미널로 빌드를 실행하고 확인하려면 [디버그 API와 devicectl로 Mac에서 iPhone 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)를 읽어 보세요. 이 `project.yml`이 속한 앱 전체는 [Subclip AI Video Editor의 아키텍처](/blogs/build-video-editor-app-iphone-swiftui)에서, 스크립트로 하는 업로드와 TestFlight는 [API로 App Store Connect 자동화하기](/blogs/launch-ios-app-app-store-connect-api-agent)에서 볼 수 있어요. 이 앱은 [Subclip](subclip:inline-xcodegen)의 iPhone용 AI Video Editor예요.
