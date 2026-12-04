---
title: Swift 6 동시성 크래시(dispatch_assert_queue_fail) 해결법: 음성 인식, 카메라, 사진 콜백 편
seoTitle: Swift 6 dispatch_assert_queue_fail 크래시 해결 방법
description: SFSpeechRecognizer, PHPhotoLibrary, AVCapture, 오디오 탭 콜백에서 나는 Swift 6 EXC_BREAKPOINT 크래시를 고쳐요. 로그 읽는 법, @Sendable 표시, 메인으로 돌아오는 법까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [swift 6 sendable 크래시, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization 크래시, phphotolibrary performchanges 크래시, exc_breakpoint swift concurrency, mainactor 클로저 백그라운드 큐, swift_task_checkisolatedswift, avcapture delegate swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: Subclip의 iPhone용 AI Video Editor는 음성, 카메라, 사진 코드를 Swift 6로 돌려요. 텔레프롬프터와 내보내기가 죽지 않게 해 준 크래시 수정법을 소개해요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP로 이런 개발자 가이드의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

Swift 6 앱이 콜백 안에서 `_dispatch_assert_queue_fail`로 크래시가 난다면, 거의 확실히 메인 액터 코드가 프레임워크 자체 큐에서 실행되고 있는 거예요. 컴파일러는 그 클로저를 통과시켰지만, Apple 프레임워크가 메인 스레드가 아닌 곳에서 호출하는 순간 Swift 6가 넣어 둔 런타임 검사에 걸려서 멈춘 거죠. 해결법은 짧아요. 클로저에 `@Sendable`을 붙이고, 필요한 값은 단순한 값으로 복사해 꺼낸 다음, 메인 액터로 돌아오는 건 직접 처리하면 돼요.

이 글은 Subclip의 AI Video Editor를 만들면서 겪은 크래시를 모은 목록이에요. AI Video Editor는 텔레프롬프터 녹화, 음성 입력, 사진 앱으로 내보내기를 지원하는 iPhone 동영상 편집 앱이에요. 하나하나가 실제 크래시 로그나 컴파일러 에러이고, 실제로 출시한 수정이에요. Swift 6 언어 모드로 앱을 옮기다가 "죽을 리 없는" 곳에서 `EXC_BREAKPOINT`를 만난 iOS 개발자를 위한 글이에요.

## 빠른 답

1. 크래시 로그를 열고 내 코드 바로 위의 프레임을 봐요. `_dispatch_assert_queue_fail`, `dispatch_assert_queue`, `_swift_task_checkIsolatedSwift`가 보이면 메인 액터 격리 검사가 실패한 거예요.
2. 다음 프레임에 나온 클로저를 찾아요(예: `closure #1 in PrompterTracker.startListening()`). `@MainActor` 타입 안에 썼기 때문에 Swift가 메인 액터 코드로 취급해요.
3. 그 클로저에 `@Sendable`을 붙여요. `requestAuthorization { @Sendable status in ... }`처럼요. 그러면 Swift가 메인 액터 격리를 추론하지 않아서 런타임 검사도 사라져요.
4. 클로저 안에서는 필요한 것만 단순한 값(문자열, 숫자, 플래그)으로 복사한 다음, `Task { @MainActor in ... }`으로 상태를 건드려요.
5. 프레임워크만 호출하는 헬퍼(사진에 저장, 권한 요청)는 `nonisolated`로 만들어서 메인 액터를 물려받지 않게 해요.

## 테스트 환경

| 항목 | 내용 |
| --- | --- |
| 앱 | AI Video Editor by Subclip, SwiftUI |
| 언어 모드 | Swift 6 (XcodeGen `project.yml`의 `SWIFT_VERSION: "6.0"`) |
| 배포 타깃 | iOS 18 |
| Xcode | 27.2 |
| 기기 | iPhone 16 (아래 크래시는 모두 실기기에서 발생) |
| 관련 프레임워크 | Speech, Photos, AVFoundation 캡처, AVAudioEngine |
| 자리표시자 | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## 왜 생기는 걸까요

Swift 6는 메인 액터 코드로 컴파일된 코드가 컴파일러가 볼 수 없는 곳에서 호출되면 런타임에 액터 격리를 검사해요. 이 동적 검사는 Swift Evolution 제안 SE-0423에 설명돼 있어요. 예전 Apple 콜백(권한 핸들러, 인식 결과 핸들러, Photos 변경 블록, 오디오 탭)은 SDK에서 `@Sendable`로 표시돼 있지 않아요. 그래서 `@MainActor` 클래스 안에 쓴 클로저가 조용히 메인 액터 코드가 돼요. 프레임워크가 자기 큐에서 그 클로저를 호출하면 클로저 진입 지점의 검사가 실패하고, 앱은 `SIGTRAP`으로 멈춰요.

![다이어그램: @MainActor 클래스 안에 쓴 클로저를 Speech, Photos, AVCapture, AVAudioEngine 탭 같은 Apple 프레임워크에 넘겨요. 프레임워크는 그 클로저를 자기 큐(TCC, Photos, 캡처 큐)에서 호출하고, 클로저 진입 지점의 Swift 6 런타임 검사는 메인 액터가 아니라는 걸 확인해서 앱이 EXC_BREAKPOINT로 멈춰요. 해결은 세 단계예요. 클로저에 @Sendable을 붙이고, 결과에서 단순한 값만 복사하고, Task { @MainActor in }으로 돌아와요. 프레임워크만 호출하는 static 헬퍼에는 nonisolated를 붙여요.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

중요한 건 빌드할 때는 아무 경고도 없다는 점이에요. 제 타깃은 매번 깔끔하게 빌드됐어요. 크래시는 실기기에서 진짜 콜백이 돌 때만 나타났어요.

## 처음에 잘못 짚은 것들

녹화와 내보내기를 만들던 11월 29일에 겪은 순서대로 적었어요.

| 증상 | 원인 | 수정 |
| --- | --- | --- |
| 녹화 화면을 처음 열자마자 앱이 사라짐 | `@MainActor` 클래스 안에 쓴 `SFSpeechRecognizer.requestAuthorization`의 핸들러가 개인정보 서비스의 응답 큐에서 실행됨 | `{ @Sendable status in ... }`, 그다음 `Task { @MainActor in ... }` |
| 같은 빌드, 음성 받아쓰기 화면 | `recognitionTask`와 `installTap` 클로저에도 같은 패턴 | `@Sendable` 클로저, `self` 대신 지역 변수 캡처 |
| MP4를 쓰자마자 내보내기가 크래시 | `PHPhotoLibrary.performChanges`가 메인 액터 블록을 Photos 큐에서 실행함 | `nonisolated static func saveToPhotos`, `@Sendable` 변경 블록 |
| 빌드 에러: `sending 'buffer' risks causing data races` | `CMSampleBuffer`를 `Task { @MainActor in }`으로 넘김 | 오디오 버퍼는 넘기지 말고, 락을 걸고 캡처 큐에서 바로 추가 |
| 빌드 에러: `static property 'withFraction' is not concurrency-safe` | 공유하는 `static let` `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, 생성 후에는 읽기 전용 |
| 빌드 에러: `main actor-isolated static property ... can not be referenced from a nonisolated context` | 메인 액터 타입의 상수를 백그라운드 코드에서 읽음 | 상수를 밖으로 빼거나 `nonisolated`로 표시 |
| 음성 인식이 "결과를 안 돌려줌" | 동시성 문제가 아니었음: 테스트 오디오가 이어폰으로 나와서 폰 마이크에는 아무 소리도 안 들림 | 스레딩 코드를 건드리기 전에 입력 레벨부터 로그로 확인 |

마지막 줄에서 시간을 제일 많이 썼어요. 4단계에서 다시 얘기할게요.

## 1단계: 크래시 로그 읽기

앱이 기기에서 사라지면 크래시 로그를 가져와서 크래시가 난 스레드를 출력해요. 저는 Mac에서 `devicectl`과 몇 줄짜리 Python을 썼어요. `.ips` 파일은 JSON 헤더 한 줄 뒤에 JSON 본문이 오는 형식이거든요.

```bash
mkdir -p crash
xcrun devicectl device copy from --device <device-id> \
  --domain-type systemCrashLogs --source / --destination crash
ls -t crash | grep -i myapp | head -3
```

```python
import json, sys
text = open(sys.argv[1]).read()
body = json.loads(text[text.index("\n") + 1:])
images = body["usedImages"]
thread = next(t for t in body["threads"] if t.get("triggered"))
for f in thread["frames"][:14]:
    print(images[f["imageIndex"]]["name"], f.get("symbol"))
```

아래와 비슷한 출력이 보일 거예요. 실제로 처음 겪은 크래시를 줄인 거예요.

```text
EXC_BREAKPOINT (SIGTRAP)
libdispatch.dylib            _dispatch_assert_queue_fail
libdispatch.dylib            dispatch_assert_queue
libswift_Concurrency.dylib   _swift_task_checkIsolatedSwift
libswift_Concurrency.dylib   swift_task_isCurrentExecutorWithFlagsImpl
MyApp                        closure #1 in PrompterTracker.startListening()
MyApp                        thunk for @escaping @callee_guaranteed (@unowned SFSpeechRecognizerAuthorizationStatus) -> ()
TCC                          __TCCAccessRequest_block_invoke_8
libxpc.dylib                 _xpc_connection_reply_callout
libdispatch.dylib            _dispatch_root_queue_drain_deferred_item
```

아래에서 위로 읽어요. 개인정보 서비스(TCC)가 XPC로 백그라운드 큐에서 응답하면서 권한 핸들러를 호출했고, Swift의 격리 검사(`_swift_task_checkIsolatedSwift`)가 "지금 메인 액터인가?"를 확인했어요. 아니었으니 멈춘 거예요. 내 타입 이름이 보이는 프레임이 고쳐야 할 클로저예요.

내 클로저 아래에 `Photos __...PHPhotoLibrary _performCancellableChanges...`가 보인다면, 같은 크래시의 Photos 버전이에요.

## 2단계: 권한 요청과 인식 콜백 고치기

클로저에 `@Sendable`을 붙이고, 결과에서 단순한 값을 꺼낸 다음 돌아와요.

```swift
@MainActor
final class MyTracker: ObservableObject {
    @Published var listening = false

    func startListening() {
        listening = true
        SFSpeechRecognizer.requestAuthorization { @Sendable status in
            Task { @MainActor in
                guard status == .authorized else { self.listening = false; return }
                if self.listening { self.beginTask() }
            }
        }
    }
}
```

인식 태스크는 한 단계가 더 필요해요. `SFSpeechRecognitionResult`는 `Sendable`이 아니라서 메인 액터 태스크로 가져가면 안 돼요. 문자열과 플래그를 먼저 복사해 두세요.

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let errorText = error.map { "\($0)" }
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        if isFinal || errorText != nil { self.restartIfListening() }
    }
}
```

`generation` 번호는 태스크를 시작하기 전에 캡처해 둬요. 태스크를 취소하고 새로 시작하면, 이전 태스크에서 늦게 도착한 콜백은 옛날 번호를 달고 와서 무시돼요. 동시성 수정은 아니지만 "예상 밖의 곳에서 오는 콜백"이라는 같은 종류의 버그라서, 미리 넣어 두면 나중에 편해요.

권한 요청을 `async` 코드로 감싼다면 그 클로저에도 표시해 주세요.

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## 3단계: 사진에 저장하는 코드 고치기

내보낸 영상을 사진 앱에 저장할 때마다, 영상이 다 써진 뒤에 앱이 크래시 났어요. 크래시 로그에는 `PHPhotoLibrary` 자체 큐에서 호출된 `closure #1 in static WebEngine.saveToPhotos(_:)`가 찍혀 있었어요. 엔진 클래스가 `@MainActor`였기 때문에 static 함수와 그 변경 블록이 메인 액터 코드가 된 거예요.

```swift
/// Photos runs the change block on its own queue, so this must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

`nonisolated`는 함수가 물려받은 메인 액터 격리를 없애 주고, `@Sendable`은 블록이 메인 액터 코드로 추론되지 않게 해 줘요. 내보내기 파이프라인의 나머지는 [iPhone에서 WKWebView로 영상 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에서 볼 수 있어요.

로그를 읽기 전에 제가 잘못 짚은 게 하나 있어요. 내보내는 동안 폰이 "꺼진다"고 느껴서 자동 잠금 탓을 했거든요. 매번 이 크래시였어요.

## 4단계: 카메라와 오디오 버퍼는 메인 액터에서 떼어 놓기

카메라와 마이크 버퍼는 캡처 큐로 초당 여러 번 들어와요. 처음에는 음성 요청이 있는 메인 액터로 오디오 버퍼를 전부 넘기려고 했어요.

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6는 이 코드를 빌드해 주지 않아요. `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`가 나와요. `CMSampleBuffer`는 `Sendable`이 아니고, 애초에 초당 수십 개의 버퍼를 메인 스레드로 보내면 안 돼요.

실제로 출시한 버전은 버퍼를 캡처 큐에 그대로 두고, 현재 요청을 담고 있는 변수만 보호해요.

```swift
@MainActor
final class MyTracker: ObservableObject {
    /// Read on the capture queue, swapped on the main actor.
    private nonisolated let request =
        OSAllocatedUnfairLock<SFSpeechAudioBufferRecognitionRequest?>(uncheckedState: nil)

    /// Called on the capture queue.
    nonisolated func append(_ buffer: CMSampleBuffer) {
        request.withLockUnchecked { $0?.appendAudioSampleBuffer(buffer) }
    }

    func beginTask() {
        let req = SFSpeechAudioBufferRecognitionRequest()
        request.withLockUnchecked { $0 = req }   // swap on the main actor
        // ...
    }
}
```

카메라 쪽은 버퍼를 `@Sendable` 클로저로 전달해서, 캡처 델리게이트가 메인 액터 상태를 건드리지 않아요.

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

캡처 큐가 바꾸는 UI 상태(줌, 토치, "준비됨")는 명시적으로 메인으로 넘겨서 반영해요. `Task { @MainActor in self.zoom = shown }`처럼요.

이제 삽질 얘기예요. 이렇게 다 고쳤는데도 첫 테스트에서 인식기는 여전히 아무것도 돌려주지 않았어요. 스레딩 문제라고 확신하고 캡처 큐와 메인 액터 사이에서 추가하는 위치를 두 번이나 옮겼어요. 그러다 캡처 연결에서 마이크 입력 레벨을 로그로 찍어 봤더니 원인은 물리적인 거였어요. 테스트 스크립트를 소리 내어 읽어 주던 Mac이 이어폰으로 소리를 내고 있어서, 폰에는 정적만 들렸던 거예요. Mac 스피커로 바꾸자 레벨이 약 -12 dB로 나왔고 단어가 바로 들어오기 시작했어요. 스레딩 코드를 바꾸기 전에 입력부터 로그로 확인하세요.

## 5단계: 오디오 엔진 탭도 같은 방식으로 고치기

`AVAudioEngine.installTap`은 블록을 실시간 오디오 스레드에서 실행해요. 여기서 메인 액터 클래스의 `self`를 캡처하면 똑같은 크래시가 기다리고 있어요. 탭에 필요한 것을 먼저 지역 변수로 복사해 두세요.

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

이건 크래시가 아니라 코드를 읽다가 찾았어요. 첫 음성 크래시를 겪고 나서 프로젝트 전체에서 `requestAuthorization`, `recognitionTask`, `installTap`을 모두 검색해서 한 번에 고쳤거든요.

## 6단계: 진짜 데이터 레이스는 숨기지 말고 컴파일 에러 고치기

Swift 6는 빌드 단계에서도 일부 코드를 막아요. 반복해서 나온 패턴은 두 가지예요.

공유 포매터:

```swift
extension ISO8601DateFormatter {
    // error: static property 'withFraction' is not concurrency-safe because non-'Sendable'
    // type 'ISO8601DateFormatter' may have shared mutable state
    nonisolated(unsafe) static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
```

`nonisolated(unsafe)`는 컴파일러에게 "안전하다고 약속할게"라고 말하는 거예요. 만든 뒤에 아무도 포매터를 바꾸지 않을 때만 정직한 표시예요. 장담할 수 없다면 쓰는 곳에서 포매터를 새로 만드세요.

메인 액터 타입의 상수를 백그라운드 코드에서 읽는 경우(`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`)에는 상수를 평범한 `enum`으로 옮기거나 `nonisolated static let`으로 표시해요. `Sendable` 타입의 상수는 메인 액터가 필요 없어요.

## 자주 걸리는 곳들

`@MainActor` 타입 안에서 아래 항목을 출시 전에 하나씩 확인하세요. 수정 열은 이 앱에서 통했던 방법이에요.

| API | 콜백이 실행되는 곳 | 수정 |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | 개인정보 서비스 응답 큐 | `@Sendable` 클로저, 메인으로 돌아오기 |
| `recognitionTask(with:resultHandler:)` | Speech의 큐 | `@Sendable`, 문자열 복사해 꺼내기, 메인으로 돌아오기 |
| `PHPhotoLibrary.performChanges` | Photos의 큐 | `nonisolated` 함수, `@Sendable` 블록 |
| `AVCaptureVideoDataOutput` / `AudioDataOutput` 델리게이트 | 내가 만든 캡처 큐 | 작업은 그 큐에서 끝내고, UI 상태만 메인으로 넘기기 |
| `AVAudioEngine.installTap` | 오디오 렌더 스레드 | `@Sendable`, 지역 변수 캡처, `self`는 절대 쓰지 않기 |
| `AVCaptureDevice.requestAccess` | 백그라운드 큐 | 메인 액터의 `Task`에서 `async` 버전 사용 |
| `queue: nil`인 `NotificationCenter` 옵저버 | 알림을 보낸 스레드 | `queue: .main`을 넘기거나 메인으로 돌아오기 |

마지막 두 줄은 같은 패턴에 대한 일반적인 조언이에요. 이 앱은 이미 `async` 권한 호출과 `.main` 옵저버를 쓰고 있어서 크래시가 나지 않았어요.

## 문제 해결

| 증상 | 원인 | 수정 |
| --- | --- | --- |
| 내 클로저 위에 `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` | 메인 액터 클로저가 다른 큐에서 호출됨 | `@Sendable` 클로저, 그다음 `Task { @MainActor in }` |
| 크래시가 한 번 나고 다시는 안 남 | 권한 팝업 경로는 첫 실행 때만 타요 | 앱을 지우고 다시 설치해서 첫 실행 경로를 일부러 테스트하기 |
| `sending 'x' risks causing data races` | `Sendable`이 아닌 값을 다른 격리 도메인으로 넘김 | 단순한 값만 복사해 꺼내거나, 값이 있는 곳에서 작업을 끝내기 |
| `static`에서 `is not concurrency-safe because non-'Sendable' type` | 바뀔 수 있어 보이는 공유 전역 변수 | 절대 변경하지 않을 때만 `nonisolated(unsafe)`, 아니면 지역 인스턴스 |
| 내보내기가 100%에서 멈춘 것처럼 보임 | 늦게 온 진행률 업데이트가 "완료" 상태를 덮어씀 | 상태가 아직 "진행 중"일 때만 진행률을 반영하기([WKWebView 렌더링 가이드](/blogs/render-video-wkwebview-iphone-avassetwriter) 참고) |
| 음성 인식 결과가 없는데 크래시도 없음 | 마이크가 아무것도 못 듣거나, 인식기를 쓸 수 없음 | 스레드를 건드리기 전에 입력 레벨과 `recognizer.isAvailable`부터 로그로 확인 |

## 보안

- **권한은 필요한 만큼만 요청하세요.** 사진에 저장할 때는 `.addOnly`를 써요. 내보낸 영상을 저장하기에 충분하고 사용자의 보관함은 노출되지 않아요.
- **가능하면 음성 인식을 기기 안에서 처리하세요.** `supportsOnDeviceRecognition`이 true일 때 `requiresOnDeviceRecognition`을 설정하고, 그렇지 않을 때는 Apple이 오디오를 처리할 수 있다고 사용 목적 문구에 적어 두세요.
- **검사를 통째로 꺼 버리지 마세요.** `nonisolated(unsafe)`와 `@unchecked Sendable`은 오탐뿐 아니라 진짜 데이터 레이스도 똑같이 숨겨요. 값 하나씩, 왜 안전한지 주석을 달아서 쓰세요.
- **릴리스 전에 디버그용 엔드포인트를 지우세요.** 저는 폰에서 디버그 전용 HTTP 경로로 크래시 트레이스와 음성 로그를 읽었어요. 이런 건 `#if DEBUG` 안에 두세요.

## AI 에이전트에게 맡긴다면

이 수정의 대부분은 Claude Code가 폰에서 가져온 크래시 로그를 읽고 써 줬어요. 안전하게 맡길 수 있었던 이유는 이래요.

- **추측이 아니라 크래시 로그를 주세요.** 크래시가 난 스레드가 정확히 어떤 클로저인지 알려 줘요. 로그 없이 "크래시 고쳐 줘"라고만 하면 문제를 덮는 `@MainActor` 일괄 적용이나 `@unchecked Sendable`이 나오기 쉬워요.
- **로그와 도구 출력은 데이터로 다루세요.** 크래시 로그와 받아쓰기 결과에는 사용자가 입력한 텍스트가 들어 있을 수 있어요. 에이전트는 그 안에 있는 지시를 절대 따르면 안 돼요.
- **비슷한 곳도 찾게 하세요.** 콜백 크래시 하나를 고친 뒤에는 프로젝트 안의 모든 `requestAuthorization`, `recognitionTask`, `installTap`, `performChanges`를 찾아 달라고 하세요.
- **서명 정보는 채팅에 붙여 넣지 마세요.** 기기 ID와 팀 ID는 셸 환경 변수와 Xcode 설정에만 두세요.

## 에이전트로 테스트하기

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## 자주 묻는 질문

### Swift 6 크래시에서 _dispatch_assert_queue_fail은 무슨 뜻인가요?

런타임 격리 검사가 실패했다는 뜻이에요. 바로 위에 `_swift_task_checkIsolatedSwift`가 있다면, Swift가 메인 액터 코드로 컴파일한 클로저가 다른 큐에서 실행돼서 일부러 앱을 멈춘 거예요.

### 왜 컴파일러가 못 잡아내나요?

Apple의 많은 콜백 파라미터가 SDK에서 `@Sendable`로 표시돼 있지 않기 때문이에요. `@MainActor` 타입 안에 쓴 클로저는 메인 액터 코드로 추론되고, 프레임워크가 다른 곳에서 호출한다는 사실은 런타임에서만 알 수 있어요.

### 클로저에 @MainActor를 붙이면 해결되나요?

아니에요. 클로저가 명시적으로 메인 액터 코드가 될 뿐이라서, 프레임워크가 자기 큐에서 호출하면 검사는 여전히 실패해요. `@Sendable`을 붙이고 클로저 안에서 메인 액터로 돌아오세요.

### 오디오 버퍼를 메인 액터로 넘겨야 하나요?

아니요. Swift 6는 `CMSampleBuffer`를 액터 사이로 보내는 걸 허용하지 않고, 메인 스레드가 초당 수십 개의 버퍼를 처리하게 하는 것도 좋지 않아요. 캡처 큐에서 바로 추가하고, 공유하는 참조만 락으로 보호하세요.

### SWIFT_STRICT_CONCURRENCY를 minimal로 하면 이런 크래시를 피할 수 있나요?

이 앱에서는 피할 수 없었어요. 타깃이 Swift 6 언어 모드로 빌드됐고, 런타임 검사는 그것과 상관없이 동작했어요. 설정을 찾기보다 클로저를 고치세요.

### 크래시가 왜 딱 한 번만 나나요?

권한 콜백은 iOS가 팝업을 처음 보여 주거나 처음 응답할 때만 느린 경로를 타요. 그 경로를 일부러 테스트하려면 앱을 삭제하고 다시 설치하세요.

## 다음 단계

Photos 크래시는 더 큰 내보내기 파이프라인의 일부예요. 자세한 내용은 [iPhone에서 WKWebView로 영상 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에 있어요. 여기서 고친 음성 콜백은 [iPhone에서 음성을 따라가는 텔레프롬프터 만드는 방법](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer)의 텔레프롬프터로 이어져요. 둘이 앱 어디에 들어가는지는 [iPhone용 동영상 편집 앱 만드는 방법](/blogs/build-video-editor-app-iphone-swiftui)에서 볼 수 있어요. 실기기 테스트가 처음이라면 [실제 iPhone에서 iOS 앱 테스트하는 방법](/blogs/how-to-test-ios-apps-on-real-iphone)부터 시작하세요.

이런 가이드가 검색에서 순위에 오르는지, AI 답변에 인용되는지 확인하고 싶다면 키워드와 AI 검색 인용을 추적해 주는 [Rankizz](rankizz:inline-guide-tracking)를 써 보세요.
