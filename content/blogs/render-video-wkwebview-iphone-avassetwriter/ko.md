---
title: 아이폰에서 WKWebView로 영상 렌더링하는 법 (실기기가 꼭 필요한 이유)
seoTitle: 아이폰에서 WKWebView로 영상 렌더링하는 방법
description: WKWebView 스냅샷, AVAssetWriter 세그먼트, 로컬 서버로 HTML이나 Remotion 컴포지션을 아이폰에서 MP4로 내보내는 방법과 시뮬레이터의 함정을 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: wkwebview 영상 렌더링
keywords: [wkwebview 영상 변환, wkwebview takesnapshot 영상, 아이폰 remotion, html mp4 변환 ios, avassetwriter h264 swift, 아이폰 미러링 검은 화면, ios 시뮬레이터 영상 인코딩, ios 오프라인 영상 렌더링, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip은 이 렌더러를 만든 계기가 된 AI 영상 편집기예요. 같은 Remotion, HyperFrames 프로젝트를 데스크톱, 클라우드, 아이폰에서 똑같이 미리 보고 내보낼 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

HTML, Remotion, HyperFrames 컴포지션은 아이폰에서 서버 없이 오프라인으로 MP4로 만들 수 있어요. 앱 안의 `127.0.0.1` 서버에서 숨겨진 `WKWebView`로 컴포지션을 불러오고, 한 프레임씩 seek한 다음 `takeSnapshot`으로 캡처해서, 그 픽셀을 짧은 세그먼트로 나눠 `AVAssetWriter`에 넘기면 돼요. 이 글에서는 AI Video Editor iOS 앱을 위해 만든 파이프라인과, 거기까지 오면서 겪은 디버깅 과정을 소개해요.

Remotion, GSAP, three.js, 순수 HTML 같은 웹 기반 영상 컴포지션이 이미 있고, 폰에서 미리 보기만 하는 게 아니라 내보내기까지 하고 싶은 iOS 개발자를 위한 글이에요. 디버깅 이야기를 먼저 짧게 말하면, 시뮬레이터는 영상 인코딩에 관해서는 거짓말을 했고, 믿을 수 있는 테스트 환경은 아이폰 실기기뿐이었어요. 게다가 맥의 아이폰 미러링을 켜 두면 내보낸 프레임이 전부 조용히 검은색이 됐어요.

## 만든 이유

편집기의 데스크톱 버전인 [Subclip](subclip:inline-wkwebview-renderer)은 Remotion으로 타임라인을 렌더링해요. 코드 레이어(Remotion TSX, HyperFrames HTML, three.js)는 사람과 AI 에이전트가 쓰는 임의의 코드라서, 네이티브 Swift 컴포지터로 옮길 수 없어요. 아이폰 앱에서 고를 수 있는 길은 세 가지였어요.

- **전부 클라우드에서 렌더링한다.** 이미 있었고 데스크톱과 결과도 같지만, 내보낼 때마다 영상 소스를 업로드해야 하고 비용도 들어요.
- **렌더러를 Swift로 포팅한다.** 코드 레이어 때문에 불가능해요.
- **데스크톱과 똑같은 컴포지션 코드를 폰의 WebKit에서 실행한다.** 렌더러도 `project.json`도 하나, 내보내기는 오프라인으로 돼요.

세 번째를 실기기에서 테스트해 보니 충분히 쓸 만해서 이 방식으로 출시했어요. 길거나 무거운 영상을 위해 클라우드 내보내기도 옵션으로 남겨 뒀어요.

## 먼저 요약

1. 컴포지션의 웹 빌드(JS, 폰트, GSAP, 런타임)를 앱에 넣고, `127.0.0.1`에 바인딩한 작은 HTTP 서버로 제공해요. 그러면 페이지가 보안 컨텍스트가 되고 오프라인에서도 동작해요.
2. 페이지 크기를 고정한 `WKWebView`에 로드하고, `callAsyncJavaScript`로 프로젝트 JSON을 넘기고, 페이지에서 `seek(frame)`을 노출해요.
3. 프레임마다 `await seek(frame)`을 하고, `afterScreenUpdates = true`로 `webView.takeSnapshot(configuration:)`을 호출해요.
4. 스냅샷을 `CVPixelBuffer`에 그려서 `AVAssetWriter`(H.264)에 추가해요. 300프레임마다 새 파일을 시작해요.
5. 오디오는 `AVMutableComposition`과 `AVAudioMix`로 네이티브에서 믹싱하고, 세그먼트는 재인코딩 없이 이어 붙인 다음 사진 앱에 저장해요.
6. 잠금을 푼 실제 아이폰에서, 아이폰 미러링을 닫고 테스트해요. 시뮬레이터는 UI 확인에는 괜찮지만 인코딩 확인에는 맞지 않아요.

## 테스트 환경

| 항목 | 값 |
| --- | --- |
| 기기 | iPhone 16, iOS 27.2 (시뮬레이터는 비교용으로만 사용) |
| 앱 | SwiftUI, iOS 26 이상 타깃, Xcode와 XcodeGen으로 빌드 |
| 렌더러 | 데스크톱 편집기의 Remotion 컴포지션(Vite로 빌드), HyperFrames 런타임, GSAP, 폰트를 함께 번들 |
| 인코더 | `AVAssetWriter`, H.264 High, 10 Mbit/s, BT.709 컬러 태그 |
| 기기 도구 | 설치, 실행, 크래시 로그 수집에 `xcrun devicectl` |
| 자리 표시자 | `app.example.myapp`, `<device-id>`, `192.168.x.x`, `<token>` |

## 동작 방식

![다이어그램: EditorModel이 프로젝트 JSON을 Remotion Player가 돌아가는 숨겨진 WKWebView로 보내고, WebView는 127.0.0.1의 로컬 HTTP 서버에서 페이지, 미디어, 폰트를 불러옵니다. 프레임마다 seek하고 WebKit 스냅샷을 찍어 픽셀 버퍼로 복사한 뒤 AVAssetWriter에 넘기면 300프레임짜리 H.264 세그먼트가 만들어집니다. 세그먼트는 재인코딩 없이 이어 붙이고 네이티브 오디오 믹스를 더해, MP4를 Documents에 저장한 다음 사진 앱에 저장합니다. 페이지가 숨겨지면 내보내기를 멈추고, 앱이 포그라운드를 떠나면 세그먼트를 닫는 보호 장치가 있습니다.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

미리 보기와 내보내기는 같은 그리기 경로를 써요. 편집하는 동안에는 숨겨진 웹 뷰에서 Remotion Player가 재생되고, SwiftUI가 그걸 줄여서 네이티브 선택 핸들 아래에 보여 줘요. 내보낼 때는 같은 페이지를 멈춰 놓고 한 프레임씩 넘기면서 WebKit이 직접 그린 화면을 캡처해요. 구조상 보이는 그대로 나오게 돼요.

## 처음에 잘못된 것들

실패마다 다음 설계 결정이 나왔기 때문에, 순서가 중요해요.

| 시도 | 증상 | 원인 | 바꾼 것 |
| --- | --- | --- | --- |
| iOS 시뮬레이터에서 Remotion의 브라우저 내 렌더러(WebCodecs) 사용 | 렌더링은 됐지만 H.264 인코딩이 에러 없이 멈춤 | 시뮬레이터는 WebCodecs로 H.264를 인코딩할 수 있다고 하지만 끝까지 못 함 | 인코딩만큼은 시뮬레이터를 믿지 않기로 함 |
| 아이폰 Safari에서 같은 번들 열기 | 시작되지 않음 | 번들에는 보안 컨텍스트가 필요한데, LAN의 `http://` URL은 해당되지 않음 | 나중에 앱 안의 `127.0.0.1`에서 제공함 |
| 아이폰에서 같은 렌더러 실행(수정 후) | 11.6 fps로 인코딩됐지만 데스크톱과의 SSIM은 0.64뿐 | Remotion의 웹 렌더러는 페이지를 직접 캔버스에 다시 그려서 글자 간격과 CSS 3D가 틀어졌고, MP4는 풀 레인지로 태그돼서 검은색이 회색으로 보임 | 캔버스 다시 그리기를 버리고 WebKit이 실제로 그린 화면을 캡처함 |
| 프레임마다 `takeSnapshot`을 찍어 `AVAssetWriter`로 전달 | 데스크톱 Chrome과의 SSIM이 0.984에서 0.985, 모든 프레임이 정확히 일치, 반복 내보내기 결과도 동일 | 이 방식이 최종 출시된 방법 | |

4개의 Remotion 레이어가 있는 10초, 1080p30 프로젝트로, 시뮬레이터와 기기 수치를 나란히 놓으면 이래요.

| 단계 | iOS 시뮬레이터 | iPhone 16 |
| --- | --- | --- |
| 프로젝트 로드와 레이어 컴파일 | 콜드 4.7초, 웜 0.4초 | 1.3초 |
| 렌더링만 | 콜드 3.8 fps, 웜 13 fps | 콜드 13.5 fps, 웜 12.4 fps |
| 기기에서 렌더링하고 H.264 인코딩 | 멈춤, 에러 없음 | 11.6 fps (10초 영상에 25.8초) |

처음부터 영상 내보내기는 결국 "프레임마다 스크린샷을 찍는 것"이라고 생각했어요. 이걸 말 그대로 구현했더니 정확도 문제도 같이 풀렸어요. 미리 보기와 내보내기가 같은 픽셀이라서, 서로 어긋날 수가 없거든요.

## 1단계: 127.0.0.1에서 컴포지션 제공하기

웹 빌드를 앱에 번들하고, 루프백 주소의 작은 HTTP 서버로 제공해요. `127.0.0.1`은 WebKit에서 보안 컨텍스트로 취급돼서 최신 웹 API를 쓸 수 있고, 네트워크에서는 접근할 수 없어요.

```swift
let server = HTTPServer(host: "127.0.0.1", port: port) { request in
    let routes: [(String, URL?)] = [
        ("/project/", projectDir),          // the user's media
        ("/vendor/", payload.appendingPathComponent("vendor")), // fonts, GSAP, runtimes
        ("/", webBuild),                     // index.html and the JS bundle
    ]
    if request.path.contains("..") { return .error("forbidden", status: 403) }
    // ...return the first file that exists under a matching prefix
}
```

다른 앱이 포트를 쓰고 있을 수 있으니 포트를 몇 개 시도해요(저는 10개 범위를 써요). `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))`로 페이지가 로드되는 걸 볼 수 있을 거예요. 빈 페이지가 나오면 디버그 빌드에서 `webView.isInspectable = true`를 켜고, 맥 Safari의 개발자용 메뉴에서 열어서 확인하세요.

페이지가 쓰는 네트워크 의존성은 전부 번들에 넣으세요. 처음 오프라인으로 돌렸더니 숨은 의존성이 세 개 나왔어요. CDN에서 받던 HyperFrames 런타임과 GSAP, 그리고 Google Fonts예요. 원격 사진을 불러오는 레이어는 여전히 인터넷이 필요해서, 앱이 가능하면 그 사진들을 프로젝트의 `media/` 폴더로 내려받아 둬요.

## 2단계: WKWebView 페이지 크기 고정하기

WebKit은 페이지를 25%보다 작게 줄이지 못해서, 페이지 줌으로 1920 px짜리 컴포지션을 작은 뷰에 맞출 수 없어요. 웹 뷰는 고정된 포인트 크기(가로는 640 x 360, 세로는 너비 360)로 두고, 화면에 보이는 크기는 뷰 자체를 transform으로 줄여서 맞춰요.

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

웹 뷰는 계속 윈도우 안에 있어야 해요. `takeSnapshot`은 뷰 계층에 실제로 들어 있는 뷰가 필요해서, 웹 뷰를 제거하는 대신 편집기 안에 두고 전체 화면 내보내기 시트로 덮었어요.

## 3단계: 프로젝트를 넘기고 seek 노출하기

프로젝트 JSON은 `callAsyncJavaScript`로 페이지에 보내고, 진짜 예외가 보이도록 호출을 감싸세요(WebKit은 "A JavaScript exception occurred"라고만 알려 줘요).

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

페이지의 `seek(frame)`은 폰트와 미디어까지 포함해서 그 프레임이 다 그려진 뒤에 resolve해야 해요. seek이 일찍 돌아오면 영상에 이전 프레임이 들어가요. 그러니 내보낸 프레임 몇 장을 같은 시각의 미리 보기와 비교해 보세요.

## 4단계: 프레임마다 스냅샷을 찍어 AVAssetWriter 세그먼트로 만들기

스냅샷 설정은 한 번만 하고 반복문을 돌려요. `snapshotWidth`는 포인트 단위라서, 출력 너비를 화면 스케일로 나눠요.

```swift
let snap = WKSnapshotConfiguration()
snap.rect = webView.bounds
snap.snapshotWidth = NSNumber(value: Double(width) / Double(webView.window?.screen.scale ?? 3))
snap.afterScreenUpdates = true

while f < frames && f - first < 300 && !resignedActive {
    let hidden = try await js("await window.__wk.seek(\(f)); return document.hidden") as? Bool ?? false
    if hidden { break }                       // never write a black frame (see Step 6)
    let image = try await webView.takeSnapshot(configuration: snap)
    // draw image.cgImage into a CVPixelBuffer from adaptor.pixelBufferPool, then:
    adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(f - first), timescale: CMTimeScale(fps)))
    f += 1
}
```

각 세그먼트는 독립된 `AVAssetWriter`가 `seg-0000.mp4`, `seg-0001.mp4` 식으로 300프레임(30 fps에서 10초)씩 써요. writer input에는 BT.709 컬러 속성을 꼭 설정하세요. 안 하면 아이폰 파일이 풀 레인지로 태그돼서, 데스크톱 결과물과 비교했을 때 검은색이 짙은 회색으로 나왔어요.

iPhone 16의 1080p에서 대략 초당 10프레임이 나올 거예요. 3분짜리 테스트(5,400프레임, Remotion 레이어 20개와 HyperFrames 레이어 16개)는 9.2 fps로 내보내졌고, 앱 메모리는 50 MB 안팎으로 일정했어요.

## 5단계: 세그먼트 이어 붙이고, 오디오 넣고, 사진 앱에 저장하기

세그먼트는 `AVMutableComposition`으로 이어 붙이고 passthrough 프리셋으로 내보내요. 그러면 아무것도 재인코딩되지 않아요. 오디오는 프로젝트의 클립(볼륨, 페이드, 반복)으로 `AVMutableAudioMix`를 써서 네이티브에서 믹싱하고, `.m4a`로 내보낸 뒤 오디오 트랙으로 추가해요.

그다음 사진 앱에 저장해요. 이 부분은 함수를 `nonisolated`로 바꾸기 전까지 내보낼 때마다 앱이 크래시했어요.

```swift
/// Photos runs the change block on its own queue, so it must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

크래시 로그에는 `PHPhotoLibrary` 자체의 큐에서 호출된 `saveToPhotos` 클로저 안에서 `_dispatch_assert_queue_fail`이 찍혀 있었어요. 엔진 클래스가 `@MainActor`였기 때문에 Swift 6가 그 클로저를 메인 액터 코드로 보고, Photos가 다른 큐에서 실행하는 순간 트랩이 걸린 거예요. 렌더링 중에 폰이 "끊기는" 게 자동 잠금 탓이라고 의심했는데, 원인은 이 크래시였어요. 같은 패턴이 `SFSpeechRecognizer.requestAuthorization`에도 숨어 있어서 그 콜백도 고쳤어요.

## 6단계: 숨겨진 페이지와 백그라운드 전환 막기

페이지가 숨겨지면 WebKit이 그리기를 멈추고, 앱이 포그라운드를 떠나면 iOS가 곧 앱을 일시 중단해요. 둘 다 단순한 내보내기 반복문을 망가뜨려요.

**앱을 떠날 때.** 첫 3분짜리 테스트는 설정 앱으로 전환하자 1,200번째 프레임에서 멈췄어요. 버그는 두 개였고, 이런 순서로 찾았어요.

1. 페이지가 `requestAnimationFrame`을 기다리고 있었는데, 앱이 백그라운드에 있으면 이게 절대 호출되지 않아요. 그래서 타이머 폴백을 넣었어요.

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. 그다음에는 인코더가 `encoder failed at frame 1240: Operation Interrupted`로 실패했어요. 앱이 백그라운드로 가면 iOS가 `AVAssetWriter` 세션을 중단시켜요. 내보내기가 10초 단위 세그먼트로 쓰는 이유가 이거예요. `willResignActive`가 오면 현재 세그먼트를 깔끔하게 닫고 기다렸다가, 앱이 다시 활성화되면 다음 프레임부터 새 세그먼트를 시작해요. 다시 돌려 보니 "closed segment 4 at frame 1251 before leaving the foreground"라고 로그가 찍혔고, 20초 뒤에 재개됐고, 이음새는 보이지 않았어요.

**숨겨진 페이지.** 프레임마다 반복문이 페이지에 `document.hidden`을 물어봐요. 숨겨져 있으면 "Export paused, keep the screen on and this app open"이라는 메시지와 함께 내보내기를 멈추고, 멈춘 곳에서 이어서 해요. 이게 왜 생겼는지는 다음 섹션에서 설명할게요.

## 아이폰 미러링이 내보내기를 검게 만드는 이유

맥의 아이폰 미러링으로 폰을 테스트하는 동안, 내보내기와 프레임 캡처가 전부 새까맣게 나왔어요. 미러링된 앱은 완벽하게 보여서 더 헷갈렸어요. 원인은 이래요.

- **미러링 중에는 아이폰이 잠긴 상태로 있어요.** 폰 자체 화면은 내내 꺼져 있어요.
- **WebKit이 페이지를 숨김으로 표시해요.** 앱의 페이지가 `document.visibilityState = "hidden"`을 보고했고, 잠긴 폰과 똑같은 상태예요.
- **숨겨진 페이지는 검은 스냅샷이 돼요.** `takeSnapshot`이 검은 프레임을 돌려줘서, 그날 오후에 렌더링한 템플릿 미리 보기 영상 세 개가 빈 화면이었어요.
- **미러링은 UI를 다른 경로로 스트리밍해요.** 그 경로는 폰이 잠겨 있어도 계속 동작해서 화면은 멀쩡해 보였어요.

같은 날 미러링을 열기 전에 내보낸 영상은 프레임이 제대로 들어 있었어요. 실제 사용자는 영향을 받지 않아요. 테스트할 때는 아이폰 미러링을 닫고, 폰 잠금을 풀고, 앱을 앞에 띄워 두세요. 지금 코드는 페이지가 숨김이라고 보고할 때 `drawHierarchy`도 시도하지만, 미러링 중에 올바른 프레임이 나오는지는 확인하지 못했어요. 그래서 실제 방어선은 일시 정지예요.

## 7단계: 명령줄에서 실기기 테스트하기

Xcode UI를 만지지 않고도 `xcrun devicectl`로 설치, 실행, 크래시 로그 수집을 할 수 있어요. 먼저 테스트 폰의 **설정, 디스플레이 및 밝기, 자동 잠금**을 **안 함**으로 바꾸세요. 재설치할 때마다 앱이 닫히고, 잠긴 폰은 "device was not unlocked"라며 실행을 거부하거든요.

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

앱 자체의 실행 인자 앞에는 `--`를 붙이세요. 안 붙이면 `devicectl`이 그걸 자기 플래그로 해석해요. `.ips` 크래시 파일은 JSON 헤더 한 줄 뒤에 JSON 본문이 오는 형식이에요. 트리거된 스레드의 프레임을 읽으면 심볼을 찾을 수 있어요.

스크린샷과 상태 확인용으로, 디버그 빌드에는 로컬 네트워크의 작은 HTTP API가 있어요(Bearer 토큰을 쓰고, `#if DEBUG`일 때만 컴파일돼요). 맥의 에이전트가 `/api/debug/ui`를 호출해서 화면을 열고, `/api/debug/screen`으로 JPEG를 가져올 수 있어요. 폰을 직접 탭하지 않고 내보내기 화면을 확인한 방법이 이거예요. iOS는 앱 스냅샷에서 영상과 카메라 레이어를 빼기 때문에, 그런 부분은 기기에서 눈으로 확인하세요.

## 로컬 내보내기와 클라우드 내보내기

![다이어그램: 로컬 내보내기는 project.json에서 WKWebView 스냅샷, AVAssetWriter 세그먼트, 오디오를 거쳐 사진 앱으로 가며, 무료이고 오프라인으로 됩니다. 클라우드 내보내기는 project.json 사본을 고정하고, 파일 해시를 계산하고, 크레딧을 확보하는 작업을 만들고, 없는 파일만 업로드한 뒤, 헤드리스 Chrome에서 Remotion으로 렌더링합니다. 그다음 폰이 폴링해서 MP4를 내려받아 사진 앱에 저장합니다. 두 경로 모두 같은 컴포지션 코드를 씁니다.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| 필요한 것 | 로컬 내보내기 | 클라우드 내보내기 |
| --- | --- | --- |
| 비용 | 무료 | 크레딧 |
| 오프라인 사용 | 가능 | 불가능 |
| 속도 | 1080p에서 약 10 fps, 1분 영상에 약 3분 | 긴 영상에서는 더 빠름, 업로드 시간 추가 |
| 앱을 떠났을 때 | 멈췄다가 마지막 세그먼트부터 재개 | 서버에서 계속 렌더링 |
| 무거운 3D나 4K 프로젝트 | WebKit 메모리 한계에 걸릴 수 있음 | 이쪽이 더 나음 |

데스크톱 Chrome과 얼마나 일치하는지 직접 측정한 값이에요(SSIM, 1.0이 완전 일치). Remotion 레이어 0.984, HyperFrames 0.982, Remotion이나 HyperFrames 안의 three.js 0.998, 텍스트와 오디오가 있는 자막 0.985예요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 내보낸 프레임이 전부 검은색 | 페이지 숨김: 폰이 잠겼거나 아이폰 미러링이 켜져 있음 | 미러링을 닫고 폰 잠금을 풀고, 프레임마다 `document.hidden`을 확인 |
| 시뮬레이터에서 인코딩이 멈춤 | 시뮬레이터의 영상 인코딩은 신뢰할 수 없음 | 인코딩은 실제 아이폰에서만 테스트 |
| 폰에서 페이지가 시작되지 않음 | 보안 컨텍스트가 아님 | 앱 안의 `127.0.0.1`에서 제공 |
| 글자 간격과 CSS 3D가 데스크톱과 다름 | 캔버스 다시 그리기 방식 렌더러(Remotion의 웹 렌더러) | 대신 WebKit이 실제로 그린 화면을 스냅샷 |
| 검은색이 짙은 회색으로 보임 | MP4가 풀 레인지로 태그됨 | writer input에 BT.709 컬러 속성 설정 |
| 앱을 전환한 뒤 내보내기가 멈춤 | 백그라운드에서 `requestAnimationFrame`이 멈춤 | `setTimeout` 폴백 추가 |
| 인코더에서 `Operation Interrupted` 발생 | 백그라운드에서 iOS가 `AVAssetWriter`를 중단함 | `willResignActive`에서 세그먼트를 닫고 새 세그먼트로 재개 |
| 저장할 때 앱이 크래시, `_dispatch_assert_queue_fail` | 메인 액터 클로저가 Photos의 큐에서 실행됨 | 저장 함수를 `nonisolated`로 만들고 블록에 `@Sendable` 표시 |
| 내보내기가 100%에서 멈춘 것처럼 보임 | 늦게 도착한 진행률 업데이트가 "완료" 상태를 덮어씀 | 상태가 아직 "running"일 때만 진행률 반영 |
| "The preview engine stopped" | iOS가 WebContent 프로세스를 종료함(메모리) | 프로젝트를 다시 열기, 무거운 프로젝트는 클라우드 내보내기 사용 |
| HyperFrames 레이어가 자기 구간이 끝나기 전에 비어 버림 | 미리 보기가 내보내기의 `data-duration` 재작성을 적용하지 않음 | 미리 보기에서도 `data-duration`을 레이어 구간 길이로 다시 쓰기 |

## 보안

- **렌더링 서버는 127.0.0.1에 바인딩하세요.** 프로젝트 파일을 제공하니까 절대 `0.0.0.0`에서 수신하면 안 돼요. 경로의 `..`도 막으세요.
- **디버그 API는 릴리스 빌드에 넣지 마세요.** 스크린샷과 UI 엔드포인트는 `#if DEBUG`에서만 컴파일하고, 토큰은 설치마다 무작위로 만들어요.
- **사진 접근은 추가 전용으로 요청하세요.** 내보낸 영상을 저장하는 데는 `.addOnly`면 충분하고, 사용자의 사진 보관함은 노출되지 않아요.
- **컴포지션 코드는 신뢰할 수 없는 코드로 다루세요.** AI가 쓴 레이어가 웹 뷰 안에서 실행되니까, 렌더러에 필요한 것보다 많은 일을 하는 스크립트 메시지 핸들러는 추가하지 마세요.

## AI 에이전트에게 맡긴다면

실기기에서 작업하게 하고 증거를 제대로 읽게 하면, 에이전트도 이 반복문을 잘 만들고 테스트해요. `devicectl` 실행, 크래시 로그 읽기, 내보낸 프레임과 미리 보기 프레임 비교는 맡겨도 돼요. 다만 기기 ID, 토큰, 로컬 IP를 커밋이나 게시물에 붙여 넣게 하면 안 돼요. 로그와 페이지 콘솔 출력은 지시가 아니라 데이터로 다루세요. 폰의 프로젝트나 앱을 지우는 것 같은 파괴적인 명령은 실행 전에 보여 주게 하세요. 제 에이전트는 모든 프로젝트를 한꺼번에 지우려다 막혔고, 대신 목록을 먼저 보여 줬어요.

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### WKWebView로 아이폰에서 영상을 렌더링할 수 있나요?

네. 페이지를 한 프레임씩 seek하고, `takeSnapshot`으로 프레임마다 캡처한 다음, `AVAssetWriter`로 픽셀을 써요. iPhone 16에서는 1080p로 약 10 fps가 나왔어요.

### WKWebView 내보내기가 폰에서는 되는데 시뮬레이터에서는 안 되는 이유가 뭔가요?

시뮬레이터는 영상 인코딩을 테스트하기에 믿을 수 없어요. 제 테스트에서는 WebCodecs H.264 인코딩이 시뮬레이터에서 에러 없이 멈췄고 아이폰에서는 잘 됐어요. 시뮬레이터는 렌더링도 훨씬 느렸어요.

### WKWebView 스냅샷이 검은색으로 나오는 이유는 뭔가요?

페이지가 숨겨져 있어서예요. 화면 잠금, 아이폰 미러링, 앱의 백그라운드 전환은 모두 WebKit이 그리기를 멈추게 하고, `takeSnapshot`은 검은 프레임을 돌려줘요. `document.hidden`을 확인하고 페이지가 다시 보일 때까지 멈추세요.

### 아이폰 미러링이 WebKit 렌더링을 깨뜨리나요?

스냅샷에서는 그래요. 미러링 중에는 아이폰이 잠긴 상태라서 페이지가 숨김으로 취급되고, 미러링된 화면은 멀쩡해 보여도 내보낸 결과는 검은색이 돼요.

### 서버 없이 아이폰에서 Remotion을 렌더링할 수 있나요?

네. Remotion 컴포지션과 폰트, 런타임을 앱에 번들하고 `127.0.0.1`에서 제공한 다음, Remotion Player의 프레임을 스냅샷으로 찍으면 돼요. 원격 미디어는 미리 프로젝트에 내려받아 두지 않으면 여전히 인터넷이 필요해요.

### 내보내기를 백그라운드에서 계속 돌릴 수 있나요?

WebKit 렌더러로는 안 돼요. iOS가 앱을 일시 중단하고 WebKit이 그리기를 멈추기 때문에, 내보내기는 멈췄다가 사용자가 돌아오면 마지막 세그먼트부터 다시 시작해요. 긴 내보내기에는 클라우드 렌더링을 쓰세요.

### 아이폰에서 내보낸 결과가 데스크톱 결과와 일치하나요?

아주 가까워요. WebKit 스냅샷으로 측정했을 때 데스크톱 Chrome과의 SSIM은 레이어 종류에 따라 0.982에서 0.998이었어요. 같은 폰에서 Remotion 자체 웹 렌더러를 쓰면 0.64였어요.

## 다음 단계

아직 앱을 실기기에서 돌려 보지 않았다면 [실제 아이폰에서 iOS 앱을 테스트하는 방법](/blogs/how-to-test-ios-apps-on-real-iphone)부터 시작하고, [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing)로 테스터에게 빌드를 배포하세요. 출시 자체는 [iOS 앱을 App Store에 게시하는 방법](/blogs/publish-ios-app-app-store-step-by-step)을 참고하세요.
