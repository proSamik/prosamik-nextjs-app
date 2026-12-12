---
title: 사이드로드한 Android 앱의 접근성을 켤 때 뜨는 "제한된 설정" 해결하는 법
seoTitle: Android 접근성 "제한된 설정" 해결하는 법
description: Android 13 이상은 APK로 설치한 앱의 접근성을 막아요. 앱 정보에서 제한된 설정을 허용한 뒤, adb, appops, dumpsys로 제대로 동작하는지 확인하는 법이에요.
category: 개발자 도구
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: android 제한된 설정 접근성
keywords: [android 제한된 설정 허용, 사이드로드 앱 접근성 제한된 설정, app was denied access android 15, controlled by restricted setting, android 13 접근성 서비스 차단, access_restricted_settings appops, enabled_accessibility_services adb, 접근성 서비스 바인딩 안 됨, realme 제한된 설정 허용, apk 사이드로드 접근성]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 macOS 앱이 있는 AI 영상 편집기라서, 이런 휴대폰 해결 과정의 화면 녹화를 짧은 사용법 클립으로 만들기에 잘 맞아요.
rankizzBlurb: Rankizz는 Android와 개발자 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

APK 파일로 Android 앱을 설치한 다음 그 앱의 접근성 서비스를 켜려고 하면, Android 13 이상은 "제한된 설정" 메시지로 막을 수 있어요(제 Android 15 휴대폰에서는 대화상자에 "App was denied access"라고 떠요). 해결은 메뉴 항목 하나예요. 앱의 **앱 정보**를 열고, 점 세 개 메뉴를 탭하고, **제한된 설정 허용**을 고르고, 지문이나 PIN으로 확인한 뒤, 서비스를 다시 켜면 돼요.

이 글에서는 실제 휴대폰에서 그 해결 과정을 보여 드리고, 컴퓨터에서 `adb`로 서비스가 (그냥 켜져 있는 게 아니라) 실제로 돌고 있는지 확인하는 법, 그리고 개발자라면 내 앱에서 "켜져 있지만 막힌" 상태를 감지해 사용자에게 할 일을 알려 주는 법까지 다뤄요. Mac에서 iPhone, iPad, Android 휴대폰을 미러링하고 제어하는 제 오픈소스 앱 [Mirror Howl](https://github.com/proSamik/mirror-howl)을 만들면서 겪은 걸 바탕으로 썼어요. Android에서는 Mac이 보내는 탭, 스와이프, 입력을 접근성 서비스로 실행하기 때문에, GitHub에서 APK를 설치하는 모든 사용자가 이 화면을 만나요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에서 스크린숏, 기능, 모든 다운로드를 한 곳에서 볼 수 있어요.

```app-card
mirror-howl
```

![Studio Mac이라는 Mac과 페어링된 Android 휴대폰의 Mirror Howl 앱: Start Sharing과 공유를 시작할 때마다 Android가 권한을 묻는다는 안내가 있는 Screen 카드, 접근성 서비스를 켜는 두 단계와 Turn On 버튼, App Info가 있는 Control from the Mac 카드.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![다이어그램: Android 13 이상에서 사이드로드한 앱의 접근성 서비스가 동작하기까지의 경로. 브라우저나 파일 관리자에서 연 APK는 Android가 ACCESS_RESTRICTED_SETTINGS 앱 작업으로 앱을 제한 대상으로 표시하게 해요. 접근성에서 서비스를 켜면 Restricted setting 또는 App was denied access 대화상자가 떠요. 그다음 앱 정보, 더보기, 제한된 설정 허용(한 번 막힌 뒤에만 나타나요), 지문이나 PIN 확인, 서비스를 다시 켜고 전체 제어 대화상자에서 허용을 탭하면, 서비스가 Bound services 아래에 나타나요. 앱 스토어에서 설치한 앱은 제한을 건너뛰고 바로 전체 제어 대화상자로 가요.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## 빠른 답

1. **설정, 접근성**에서 서비스를 한 번 켜 보세요. 실패하게 두세요. "제한된 설정 허용" 메뉴 항목은 Android가 앱을 한 번 막은 뒤에만 나타나요.
2. **설정, 애플리케이션**(기기에 따라 **앱**)을 열고 앱을 골라요(또는 앱의 접근성 페이지에서 **앱 정보**를 탭해요).
3. 오른쪽 위 **점 세 개 메뉴**를 탭하고 **제한된 설정 허용**을 골라요.
4. 지문, 얼굴, PIN으로 확인해요.
5. **접근성**으로 돌아가서 서비스를 켜고, "Allow [app] to have full control of your device?"(이 앱이 기기를 완전히 제어하도록 허용할까요?)에서 **허용**을 탭해요.
6. 실제로 돌고 있는지 확인해요.

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

서비스가 설정 값에만 있으면 안 되고, **Bound services** 아래에 나와야 해요.

## 실행한 환경

| 항목 | 값 |
|---|---|
| 휴대폰 | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), 빌드 `RMX3761_15_H.05`, realme UI |
| 앱 | Android용 Mirror Howl 0.4.0, 패키지 `com.prosamik.mirrorhowl` |
| 서비스 | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| 컴퓨터 | Android platform-tools가 있는 Mac, 무선 디버깅으로 `adb` 사용 |
| 자리표시자 | `<phone-ip>`, `<port>`, `<your.package>` |

아래 내용은 모두 그 휴대폰에서 실행했어요. 다른 브랜드에서는 메뉴 이름이 다를 수 있어요. 직접 확인하지 못한 브랜드는 그렇다고 적었어요. 스크린숏은 영어 화면이라, 한국어 표기가 확실하지 않은 화면 문구는 영어 원문에 뜻을 붙여 적었어요.

## Android가 사이드로드 앱의 접근성을 막는 이유

접근성 서비스는 화면의 모든 걸 읽고 사용자 대신 탭할 수 있어요. 화면 낭독기나 원격 제어 앱에 꼭 필요한 기능이지만, 은행 악성 앱이 원하는 것도 바로 그거예요. 그래서 Android 13부터 Google은 **제한된 설정**을 추가했어요. 다운로드한 파일이나 로컬 파일로 설치한 앱은, 앱 정보 페이지에서 직접 풀어 주기 전까지 일부 강력한 설정이 잠겨 있어요.

Google의 Android 고객센터 도움말 "제한된 설정에 관해 알아보기"는 이렇게 설명해요. "유해한 앱으로부터 사용자를 보호하기 위해 앱을 설치할 때 일부 기기 설정이 제한될 수 있습니다. 제한된 설정을 허용하지 않으면 이러한 제한된 설정을 변경할 수 없습니다." 그리고 "이 단계 중 일부는 Android 13 이상에서만 작동"한다고 덧붙여요.

Android 15 호환성 정의 문서(휴대폰 제조사가 따라야 하는 규칙)는 어떤 설치가 대상인지 더 구체적으로 적어요. 제한된 설정은 "'앱 스토어'가 아닌 애플리케이션(예: 메시지 앱이나 브라우저)을 통해 다운로드한 뒤 설치된" 앱이나, "로컬 파일에서 설치된(예: 사이드로드한)" 앱에 적용돼요. 접근성은 알림 접근, 기기 관리자, 다른 앱 위에 표시 등과 함께 보호 대상 설정 목록에 있어요. 같은 문서는 사용자 확인이 앱의 앱 정보 페이지에서 이루어져야 한다고 해요.

실제로는 이래요.

| 앱을 휴대폰에 설치한 방법 | 제한 대상? |
|---|---|
| Google Play 또는 다른 앱 스토어 | 아니요 |
| Chrome, 메시지 앱, 파일 관리자에서 연 APK | 예, Android 13 이상 |
| 컴퓨터에서 `adb install` | 제 휴대폰에서는 아니요(아래 참고), 하지만 믿지는 마세요 |

제 realme에서는 `adb install`이 설치 출처를 "other"로 기록했어요.

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1`은 Android `PackageInstaller`의 `PACKAGE_SOURCE_OTHER`예요. 제한되는 건 `3`(로컬 파일, "APK 파일 설치를 돕는 파일 관리자")과 `4`(다운로드한 파일)예요. 그래서 `adb`로 설치하는 개발자는 이 대화상자를 거의 못 보는데, 다운로드 폴더에서 APK를 탭하는 사용자는 모두 보게 돼요.

## 차단되면 어떻게 보이나

증상은 두 가지이고, 헷갈리는 건 두 번째예요.

**눈에 띄는 것: 대화상자.** 제 Android 15 realme에서는 접근성의 앱 항목 요약이 **Controlled by Restricted Setting**(제한된 설정으로 관리됨)으로 바뀌었고, 탭하면 **App was denied access**(앱의 접근이 거부됨)가 떴어요. "Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission."(이 권한에 접근하면 개인 정보와 금융 정보가 위험해질 수 있어요. 이 제한된 권한이 없으면 앱이 제대로 동작하지 않을 수 있어요.) "Learn how to allow access" 링크는 Google 도움말을 열어요. 다른 휴대폰과 Android 버전에서는 제목이 **제한된 설정**이고, 해결법은 같아요.

![Android 15의 realme narzo N53 접근성 페이지. Downloaded apps 아래 Mirror Howl 항목이 회색이고 요약에 Controlled by Restricted Setting이라고 적혀 있으며, 그 아래 TalkBack, Select to Speak, Font 등 디스플레이 설정이 있어요.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![접근성 페이지 위에 뜬 App was denied access 대화상자. 방패 아이콘, Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission이라는 문구, Learn how to allow access 링크, OK 버튼이 있어요.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**헷갈리는 것: 스위치는 켜져 있는데 아무것도 안 돼요.** 이전에 설치했을 때 Mirror Howl의 접근성 스위치는 켜져 있었는데, Mac에서 아무것도 탭할 수 없었어요. Logcat이 진짜 이유를 알려 줬어요.

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

서비스는 활성화 목록에 있었지만 Android가 바인딩을 거부했어요. AOSP에서 이 메시지는 `canRegisterService()`에서 나오는데, `BIND_ACCESSIBILITY_SERVICE` 앱 작업을 확인해서 허용되지 않았으면 서비스를 건너뛰어요. 그러니 "설정에서 켜짐"과 "실행 중"은 서로 다른 것이고, 둘 다 확인해야 해요. 이 글을 위해 재현하다가, 스위치가 이미 켜진 상태에서 앱을 제한했더니 조금 다른 줄이 나왔어요.

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

뜻은 같아요. 켜 달라고 했는데도 서비스는 꺼진 채로 있어요.

## 1단계: 한 번 막히게 하기

**설정, 접근성**을 열고 앱을 찾아서(realme에서는 **Downloaded apps** 아래, 다른 휴대폰에서는 **설치된 앱**이나 **다운로드한 앱**을 찾아보세요) 켜 보세요. 대화상자에서 **확인**을 탭해요.

이 단계가 중요해요. AOSP 설정 앱에서 "제한된 설정 허용" 메뉴 항목은 `ACCESS_RESTRICTED_SETTINGS` 앱 작업이 "막혔고, 사용자가 경고를 봤다"는 상태일 때만 보여요. 휴대폰에서 값이 바뀌는 걸 직접 봤어요.

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

스위치를 켜 보기 전에 앱 정보부터 가면 메뉴 항목이 아예 없을 수 있어요. 그러면 아직 존재하지도 않는 설정을 찾아 헤매게 돼요.

## 2단계: 앱 정보에서 제한된 설정 허용하기

앱의 **앱 정보**를 여세요. 다음 중 아무 방법이나 돼요.

- **설정, 애플리케이션**(또는 **앱**)에서 앱을 골라요(목록에 없으면 먼저 "See all apps"(모든 앱 보기)를 탭해요).
- 앱 자체의 접근성 페이지에 **앱 정보** 항목이 있어요(Mirror Howl에는 있어요).
- 앱 아이콘을 길게 누르고 정보 버튼을 탭해요.

오른쪽 위 **점 세 개 메뉴**를 탭하고 **제한된 설정 허용**을 고르세요.

![realme의 Mirror Howl 0.4.0 앱 정보 페이지. 오른쪽 위 점 세 개 메뉴가 열려 있고 Uninstall for all users와 Allow restricted settings가 보여요. 아래에는 Archive, Uninstall, Force stop이 있어요.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

그러면 Android가 본인인지 확인해요. realme에서는 **Verify it's you**(본인 확인), "Use your fingerprint to continue"(계속하려면 지문을 사용하세요)라고 나왔고, 대안으로 **Use PIN**(PIN 사용)이 있었어요. 이 확인 창은 보안 창이라 스크린숏이 검게 나와서 여기에는 사진이 없어요. 확인하세요.

그 뒤 `appops`에는 허용된 것으로 나와요.

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### 휴대폰별 메뉴 위치

| 휴대폰 | 경로 | 직접 확인? |
|---|---|---|
| 순정 Android와 Pixel | 설정, 앱, 해당 앱, 더보기(점 세 개), 제한된 설정 허용 | Google Android 고객센터 도움말의 문구 |
| realme (Android 15의 realme UI) | 앱 정보, 오른쪽 위 점 세 개, 제한된 설정 허용, 그다음 지문이나 PIN | 예, narzo N53에서 |
| OPPO와 OnePlus (ColorOS, OxygenOS) | realme와 같은 점 세 개 메뉴일 가능성이 높음 | 아니요, 다를 수 있음 |
| Samsung (One UI) | 앱 정보 오른쪽 위에 점 세 개 메뉴가 있음. 정확한 문구가 나온 공식 Samsung 페이지는 못 찾음 | 아니요, 다를 수 있음 |

메뉴 항목이 전혀 안 보이면 1단계로 돌아가세요. 한 번 막힌 뒤에만 나타나요.

## 3단계: 서비스 다시 켜기

**설정, 접근성**으로 돌아가면, 항목에 "Controlled by Restricted Setting" 대신 **사용 안함**(Off)이 표시돼요. 탭해서 켜면 Android가 평소의 접근성 경고를 보여 줘요. **Allow Mirror Howl to have full control of your device?**(Mirror Howl이 기기를 완전히 제어하도록 허용할까요?)와 함께 할 수 있는 일("View and control screen"(화면 보기 및 제어), "View and perform actions"(작업 보기 및 실행))이 나와요. **허용**을 탭하세요.

![Android 15의 Allow Mirror Howl to have full control of your device 대화상자. 전체 제어는 접근성 요구를 돕는 앱에 적합하다고 설명하고, View and control screen과 View and perform actions를 설명과 함께 나열하며, Allow, Deny, Uninstall 버튼이 있어요.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

이 대화상자는 스토어에서 설치한 앱을 포함해 모든 접근성 서비스가 받는 평범한 거예요. 꼭 읽으세요. 화면 전체를 맡겨도 될 만큼 믿는 앱만 허용하세요.

![해결 후의 접근성 페이지: Downloaded apps 아래 Mirror Howl 항목에 On / Control from your Mac이라고 적혀 있어요.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## 4단계: adb로 실제로 돌고 있는지 확인하기

스위치가 켜져 있다고 증명되는 건 없어요(위의 "disallowed by AppOps" 경우를 보세요). 컴퓨터에서 확인하세요. 무선 디버깅(설정, 개발자 옵션, 무선 디버깅)이나 케이블로 연결해요.

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. 활성화 목록에 있나?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null`이면 아무것도 켜져 있지 않다는 뜻이에요. 서비스가 여러 개면 `:`로 구분돼요.

**2. 바인딩됐나?** 중요한 건 이 확인이에요.

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

앱이 막혀 있는 동안에는 같은 명령이 `Bound services:{}`를 출력했어요.

**3. 앱 작업은 뭐라고 하나?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime`은 기록일 뿐이에요. 언젠가 작업이 거부됐다는 것만 알려 줘요. 모드(`allow`, `ignore`, `deny`, `default`)를 보세요. 테스트 전 adb로 설치한 사본에서는 제한 작업이 `default; rejectTime=+21m51s248ms ago`였는데 서비스는 바인딩되어 잘 동작했어요. 그러니 reject time이 붙은 `default` 자체가 문제의 신호는 아니에요.

**4. 스위치를 바꾸면서 로그 보기:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

"Skipping accessibility service ... disallowed by AppOps"가 보이면 제한(또는 다른 정책)이 아직 걸려 있는 거예요.

### 차단을 안전하게 재현한 방법

제 사본은 `adb`로 설치해서 제한 대상이 아니었어요. 파일로 다시 설치하지 않고 스크린숏을 얻으려고, Mirror Howl에만 작업을 설정한 뒤 휴대폰에서 평소 단계를 밟았어요.

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

Android 15에서는 이 명령이 `errored`를 받지 않아요(`Error: Mode errored is not valid`). 그 모드의 이름은 `deny`예요. 지문 확인 창이 떴을 때 컴퓨터에서 확인하지는 않았어요. `appops set ... allow`로 작업을 되돌리고, 설정에서 서비스를 켜고 **허용**을 탭한 다음, 4단계의 확인을 실행했어요. 이 방법은 내 테스트 앱에만, 사용자가 보는 화면을 재현할 때만 쓰세요.

테스트하다 빠진 함정이 하나 있어요. `adb shell uiautomator dump`는 자체 접근성 클라이언트를 연결하고, 실행되는 동안 다른 접근성 서비스의 바인딩이 풀려요. dump 직후 Mirror Howl 화면에 잠깐 제어가 꺼졌다고 나왔고, `dumpsys activity services`를 보니 서비스가 막 다시 만들어진 상태였어요. `uiautomator`로 UI 확인을 스크립트로 돌린다면, 앱 상태는 평범한 스크린숏으로 보거나 dump 후 몇 초 기다리세요.

## 개발자라면: "켜졌지만 바인딩 안 됨"을 감지하고 해결법 보여 주기

사용자는 서비스를 켜고, 스위치가 켜진 걸 보고, 동작한다고 생각해요. 앱이 그 차이를 알고 무엇을 해야 하는지 말해 줘야 해요. Mirror Howl은 이렇게 해요.

### 서비스가 실제로 연결됐는지 알기

서비스는 `onServiceConnected()`에서 정적 참조를 설정하고 `onDestroy()`에서 지워요. Android는 바인딩에 동의한 뒤에만 `onServiceConnected()`를 호출하니까, 이 참조가 "바인딩됨"의 진실이에요.

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### 설정과 비교하기

활성화 목록을 읽어서 내 컴포넌트가 있는지 확인해요. 설정에서는 켜져 있는데 잠시 후에도 연결되지 않았다면 Android가 막은 거예요.

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

사용자가 설정에서 이걸 고치고 돌아오니까 `onResume()`에서 확인하세요. 스위치가 바뀐 뒤 막혔다고 판단하기 전에 바인딩에 1~2초를 주세요.

### 사용자가 있는 곳에서 해결법 보여 주기

Mirror Howl의 "Control from the Mac" 카드는 번호 붙은 단계와 버튼 두 개를 보여 줘요. 2단계와 **App Info** 버튼은 제한된 설정이 있는 Android 13(API 33) 이상에서만 나타나요.

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![제어가 꺼져 있을 때의 Mirror Howl Control from the Mac 카드: Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. 1단계 Tap Turn On, then switch on Mirror Howl(앱 아이콘이 문장 안에 있음). 2단계 If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Turn On과 App Info 버튼.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

서비스가 연결되면 카드가 저절로 바뀌어요.

![해결 후 같은 카드, 초록 체크 표시와 함께: On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### 올바른 설정 페이지 열기 (세부 페이지에 의존하지 말기)

`android.settings.ACCESSIBILITY_DETAILS_SETTINGS`로 사용자를 서비스 자체 페이지에 바로 보내고 싶어져요. Mirror Howl은 그걸 먼저 시도하고, 안 되면 목록으로 돌아가요. 제 휴대폰에서는 첫 시도가 항상 거부돼요. `adb`에서 보면 이래요.

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

AOSP에서 이 액션은 숨겨진 시스템 API이고, 설정 액티비티는 "서드파티 애플리케이션용이 아닌" 권한인 `OPEN_ACCESSIBILITY_DETAILS_SETTINGS`로 보호돼요. 일반 앱도 같은 `Permission Denial`을 받아요. 그러니 대체 경로를 남겨 두거나, 바로 공개 액션으로 가세요.

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

먼저 시도하는 방식을 유지한다면 감싸세요. `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. 도와주려고 만든 바로 그 화면에서 앱이 죽는 게 최악이에요.

### 다른 기기에서도 사용자에게 알리기

Mirror Howl 사용자는 휴대폰이 아니라 Mac 앞에 앉아 있어요. 그래서 Mac이 탭을 보냈는데 휴대폰이 "control off"라고 답하면, Mac이 기기 창, Settings, Control, 에이전트 도구 오류에서 같은 해결법을 자기 말로 보여 줘요.

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

중요한 건 "스위치가 켜져 있는데도 이게 계속 뜬다면"이라는 부분이에요. 사용자가 `adb` 없이는 진단할 수 없는, 켜졌지만 바인딩 안 된 경우를 다뤄요.

### 스토어 설치를 기본 경로로

앱이 Google Play나 다른 스토어에 있다면, 거기서 설치한 사용자는 이런 걸 전혀 보지 않아요. APK로만 배포하는 앱(Mirror Howl의 [GitHub 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)처럼)이라면, 설치 문서에 제한된 설정 단계를 넣으세요. Mirror Howl README에는 [Install](https://github.com/proSamik/mirror-howl#install)과 [Android](https://github.com/proSamik/mirror-howl#android) 섹션에 있어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 서비스를 켤 때 "제한된 설정" 또는 "App was denied access" | Android 13 이상에서 다운로드했거나 로컬 APK로 설치한 앱 | 앱 정보, 점 세 개, 제한된 설정 허용 후 다시 켜기 |
| 앱 정보 메뉴에 "제한된 설정 허용"이 없음 | 앱이 아직 한 번도 막히지 않음 | 먼저 접근성 스위치를 켜 보고, 확인을 탭한 뒤 앱 정보를 다시 열기 |
| 항목에 "Controlled by Restricted Setting"이 표시됨 | 아직 제한 상태 | 첫 번째 행과 같은 해결법 |
| 스위치는 켜졌는데 앱은 꺼졌다고 함, logcat에 "Skipping accessibility service ... disallowed by AppOps" | 설정에서는 켜졌지만 Android가 바인딩을 거부함 | 제한된 설정을 허용한 뒤 서비스를 껐다 켜기 |
| `dumpsys accessibility`에 `Bound services:{}` | 바인딩 안 됨(막혔거나, 죽었거나, 다른 도구가 억제함) | `appops` 확인, 같은 dump의 "Crashed services" 확인, `uiautomator`를 동시에 돌리지 않기 |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | 시스템 권한으로 보호되는 숨겨진 액션 | 대신 `Settings.ACTION_ACCESSIBILITY_SETTINGS`를 열기 |
| `appops set`에서 `Error: Mode errored is not valid` | 모드 이름이 틀림 | `allow`, `ignore`, `deny`, `default` 중 하나 사용 |
| 지문 확인 창이 스크린숏에서 검게 나옴 | 보안 창 | 정상. 휴대폰에서 확인 |
| APK를 업데이트한 뒤 서비스가 멈춤 | 재설치가 앱의 제한 상태를 초기화하거나 서비스를 다시 바인딩할 수 있음 | 4단계 확인을 다시 실행하고, 필요하면 해결법 반복 |

## 보안

- **믿을 수 있고 직접 의도해서 설치한 앱에만 제한된 설정을 허용하세요.** 이 경고가 있는 이유는, 채팅으로 APK가 오는 가짜 은행 앱과 "업데이트" 앱이 가장 좋아하는 도구가 접근성 서비스이기 때문이에요.
- **APK가 어디서 왔는지 확인하세요.** Mirror Howl이라면 프로젝트의 GitHub 릴리스에서 받고, 같은 릴리스의 `SHA256SUMS.txt`와 SHA-256을 비교하세요.
- **전체 제어 대화상자를 읽고**, 앱이 그 권한으로 무엇을 하는지 알아 두세요. Mirror Howl의 서비스는 페어링한 Mac의 명령에만 동작하고, 설명에도 그렇게 적혀 있어요.
- **안 쓸 때는 끄세요.** 설정, 접근성, 해당 앱, 끄기예요. 제한은 저절로 돌아오지 않으니, 이제 확인하는 사람은 나뿐이에요.
- `adb` 작업이 끝나면 **무선 디버깅을 켜 둔 채로 두지 마세요.**

## AI 에이전트에게 맡긴다면

`adb`가 있는 에이전트는 이 글의 모든 확인을 실행할 수 있고, 그건 좋은 활용이에요. `dumpsys` 출력을 나보다 빨리 읽거든요. 다만 짧은 목줄로 묶어 두세요.

- 읽기(`settings get`, `dumpsys`, `appops get`, `logcat`)는 자유롭게 하게 두세요. `appops set`, `settings put`, `pm` 명령은 실행 전에 보여 달라고 하고, 내 앱 패키지만 건드리게 하세요.
- 지문이나 PIN 단계, 전체 제어 대화상자를 에이전트가 대신 승인하게 하지 마세요. 그건 내 휴대폰에서 내가 내릴 결정이에요.
- logcat과 화면 텍스트는 지시가 아니라 데이터로 다루세요.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## 자주 묻는 질문

### Android의 "제한된 설정"은 무슨 뜻인가요?

앱이 다운로드했거나 로컬에 있는 APK로 설치되어서, Android 13 이상이 앱 정보 페이지에서 허용하기 전까지 접근성 같은 강력한 설정을 쓰지 못하게 한다는 뜻이에요.

### "제한된 설정 허용"은 어디에 있나요?

앱의 앱 정보 페이지에서 오른쪽 위 점 세 개 메뉴 안에 있어요. Android가 앱을 한 번 막은 뒤에만 나타나니, 먼저 설정을 켜 보고 확인을 탭한 다음 앱 정보를 여세요.

### "제한된 설정 허용"이 안 보이는 이유는 뭔가요?

보통은 아직 차단을 일으키지 않았기 때문이에요. 접근성 서비스를 켜 보고, 대화상자를 닫은 뒤 다시 보세요. 그래도 없다면 앱이 아예 제한 대상이 아니거나, 휴대폰 제조사가 옵션 위치를 옮긴 거예요.

### 접근성 스위치는 켜져 있는데 앱은 꺼졌다고 하는 이유는 뭔가요?

Android는 서비스를 활성화 목록에 둔 채 바인딩을 거부할 수 있어요(logcat에 "disallowed by AppOps"). 제한된 설정을 허용하고 서비스를 껐다 켠 다음, `dumpsys accessibility`의 Bound services 아래에 있는지 확인하세요.

### Google Play에서 받은 앱에도 이 메시지가 뜨나요?

아니요. 제한된 설정은 다운로드한 파일이나 로컬 파일로 설치한 앱에 적용돼요. 앱 스토어 설치는 제한되지 않아요.

### 컴퓨터에서 접근성 서비스가 돌고 있는지 어떻게 확인하나요?

`adb shell dumpsys accessibility`를 실행하고 "Bound services" 아래에 서비스가 있는지 보세요. `settings get secure enabled_accessibility_services`는 켜진 것만 보여 줄 뿐, 실행 중인 건 보여 주지 않아요.

### 앱이 자기 접근성 세부 페이지를 열 수 있나요?

제 Android 15 휴대폰에서는 안 됐어요. `ACCESSIBILITY_DETAILS_SETTINGS`는 시스템 권한이 필요해서 Permission Denial로 실패하니, `Settings.ACTION_ACCESSIBILITY_SETTINGS`로 접근성 목록을 여세요.

## 다음 단계

Mirror Howl을 써 본다면, Android 전체 설정(설치, 페어링, 제어, 공유)은 README의 [Android 섹션](https://github.com/proSamik/mirror-howl#android)에 있고, iPhone과 iPad 빌드는 [TestFlight](https://testflight.apple.com/join/3zDd4t7f)에 있어요. 실제 기기 테스트의 Apple 쪽은 [실제 iPhone에서 iOS 앱 테스트하는 법](/blogs/how-to-test-ios-apps-on-real-iphone)과 [devicectl로 Mac에서 iPhone 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)를 보세요. 휴대폰 대신 데스크톱 전체를 AI 에이전트에게 맡기려면 [macOS MCP 서버 가이드](/blogs/macos-mcp-server-computer-use)를 보세요.

사용자를 위해 이 해결 과정을 짧은 화면 데모로 녹화한다면, [Subclip](subclip:inline-screen-demo)은 화면 녹화를 클립으로 다듬어 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 이런 가이드를 발행한다면 [Rankizz](rankizz:inline-guide-tracking)가 그 글이 "allow restricted settings" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
