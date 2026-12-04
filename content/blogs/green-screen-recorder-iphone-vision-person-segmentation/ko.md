---
title: iPhone에서 Vision 인물 분리로 그린스크린 녹화 기능 만드는 법
seoTitle: iPhone 그린스크린 녹화 만들기: Vision 인물 분리 가이드
description: 그린스크린 없이 iPhone에서 영상이나 사진 앞에 나를 합성해 녹화하는 방법이에요. Vision 인물 분리, Core Image blendWithMask, AVAssetWriter와 실측 결과를 담았어요.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: ios 그린스크린 swift
keywords: [인물 분리 vision, VNGeneratePersonSegmentationRequest 사용법, 아이폰 그린스크린 녹화, ios 가상 배경 swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, avsamplebufferdisplaylayer 미리보기, 리액션 영상 녹화 앱, 세그멘테이션 품질 fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip의 iPhone용 AI Video Editor 카메라에는 이 그린스크린 모드가 들어 있어요. 영상 위에 리액션이나 리뷰를 녹화하고 바로 편집할 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

iPhone에서는 그린스크린 없이도 그린스크린 녹화 기능을 만들 수 있어요. 카메라 프레임마다 Vision의 `VNGeneratePersonSegmentationRequest`로 인물 마스크를 만들고, Core Image의 `blendWithMask`로 배경 영상이나 사진 위에 카메라 화면을 합성해요. 결과물은 미리보기와 `AVAssetWriter`에 동시에 보내요. 그러면 리액션이나 리뷰를 하고 싶은 콘텐츠 앞에 내가 서 있는 영상이 돼요. Instagram의 Edits, Snapchat, X의 크리에이터 모드와 같은 방식이에요.

이 글은 Subclip의 AI Video Editor 녹화기에 들어 있는 그린스크린 모드 이야기예요. 근거는 솔직하게 말할게요. 아래 코드는 실제로 출시한 것이고 폰에서 돌아가지만, iPhone에서 프레임 레이트, 발열, 가장자리 품질을 측정하지는 않았어요. 제가 측정한 건 Mac에서 세 가지 분리 품질 레벨의 속도와 가장자리를 비교한 결과예요. 숫자는 폰 벤치마크가 아니라 장단점을 가늠하는 참고용으로 봐 주세요.

## 만든 이유

텔레프롬프터 옆에 녹화 모드를 하나 더 두고 싶었어요. 영상이나 이미지를 하나 준비하고, 그 앞에서 나를 녹화하며 리액션이나 리뷰를 하는 방식이에요. 흔한 포맷이라 주요 크리에이터 앱에는 다 비슷한 기능이 있어요.

- **초록 천도 스튜디오도 필요 없어요.** 평범한 방에서도 분리가 돼요.
- **배경은 뭐든 돼요.** 사진, 화면 녹화, 차트, 다른 영상을 말하는 동안 반복 재생할 수 있어요.
- **영상 하나로 녹화돼요.** 합성한 화면이 그대로 MP4에 들어가서 편집기에서 다른 테이크처럼 열려요.

## 빠른 답

1. 평소처럼 `AVCaptureSession`에 비디오 데이터 출력(1080 x 1920 세로)과 오디오 데이터 출력을 둬요.
2. `VNGeneratePersonSegmentationRequest`를 하나 만들고 `qualityLevel = .balanced`, `outputPixelFormat = kCVPixelFormatType_OneComponent8`로 설정해서 모든 프레임에 재사용해요.
3. `captureOutput`에서 카메라 pixel buffer에 요청을 실행하고, 마스크를 카메라 크기로 키운 뒤 가장자리를 살짝 흐리게 해서 합성해요. `blendWithMask(input: camera, background: clip, mask: mask)`예요.
4. `CVPixelBufferPool`에서 가져온 pixel buffer에 렌더링하고, 미리보기용으로 `AVSampleBufferDisplayLayer`에 enqueue해요. 녹화 중에는 `AVAssetWriterInputPixelBufferAdaptor`로 추가해요.
5. 배경이 영상이면 `AVPlayerItemVideoOutput`에서 현재 프레임을 읽고 플레이어를 반복 재생해요.

## 테스트 환경

| 항목 | 값 |
| --- | --- |
| 앱 | Subclip의 AI Video Editor, SwiftUI, Swift 6, iOS 18 타깃 |
| 이 모드가 동작하는 기기 | iPhone 16(빌드와 설치까지만 했고, 벤치마크는 안 했어요) |
| 이 글의 측정 환경 | Apple M2가 들어간 MacBook, 720 x 1280 정지 이미지 한 장, 워밍업 후 레벨당 10회씩 5번 반복 |
| 테스트 이미지 | 자막 프리셋 썸네일, AI로 만든 크리에이터이고 실제 사람이 아니에요 |
| 코드 | `GreenScreen.swift`, `RecorderView.swift`의 `CameraRecorder` |

## 프레임 하나가 흐르는 과정

![다이어그램: AVCaptureSession이 1080 x 1920 세로 카메라 프레임을 만들고, 늦은 프레임은 버려요. balanced 품질의 VNGeneratePersonSegmentationRequest가 매 프레임 기기에서 OneComponent8 마스크를 만들어요. Core Image가 마스크를 aspect fill로 카메라 크기까지 키우고, 가장자리를 1.2만큼 흐리게 한 뒤 사람, 배경, 마스크로 blendWithMask를 실행해요. 배경은 사진이면 CIImage, 영상이면 현재 호스트 시간에 읽는 AVPlayerItemVideoOutput이 붙은 AVPlayer예요. 결과는 풀에서 재사용하는 1080 x 1920 BGRA CVPixelBuffer에 렌더링되고, 미리보기용으로 AVSampleBufferDisplayLayer에 enqueue되며, 마이크 오디오가 들어간 H.264 녹화용으로 AVAssetWriterInputPixelBufferAdaptor를 통해 추가돼요.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

모든 처리는 캡처 큐에서 프레임마다 한 번씩 일어나요. 합성은 한 번만 하고 결과를 미리보기와 파일에 두 번 써요. 그래서 보이는 그대로 녹화돼요.

## 1단계: 요청은 한 번만 만들기

```swift
final class GreenScreen: @unchecked Sendable {
    enum Background { case image(CIImage), video(AVPlayer, AVPlayerItemVideoOutput) }
    let background: Background
    let outputSize = CGSize(width: 1080, height: 1920)

    private let request: VNGeneratePersonSegmentationRequest = {
        let r = VNGeneratePersonSegmentationRequest()
        r.qualityLevel = .balanced
        r.outputPixelFormat = kCVPixelFormatType_OneComponent8
        return r
    }()
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
}
```

요청과 `CIContext`는 하나만 만들어서 재사용하는 게 중요해요. 둘 다 만드는 비용이 크고, 초당 30번씩 호출하게 되거든요. `.cacheIntermediates: false`는 Core Image가 프레임마다 중간 이미지를 계속 쥐고 있지 않게 해 줘요.

이 클래스는 캡처 큐에서만 쓰기 때문에 `@unchecked Sendable`이에요. 컴파일러에게 한 약속이니 꼭 지켜야 해요. `composite`를 다른 곳에서 호출하면 안 돼요.

## 2단계: 카메라 프레임마다 합성하기

```swift
func composite(_ camera: CVPixelBuffer) -> CVPixelBuffer? {
    try? VNImageRequestHandler(cvPixelBuffer: camera, options: [:]).perform([request])
    let cam = CIImage(cvPixelBuffer: camera)
    let camFilled = fill(cam, to: outputSize)
    let bg = fill(currentBackground() ?? CIImage(color: .black).cropped(to: CGRect(origin: .zero, size: outputSize)), to: outputSize)
    var result = bg
    if let maskBuffer = request.results?.first?.pixelBuffer {
        var mask = CIImage(cvPixelBuffer: maskBuffer)
        // The mask is smaller than the camera frame: scale it up first, then fill like the camera.
        mask = mask.transformed(by: CGAffineTransform(scaleX: cam.extent.width / mask.extent.width,
                                                      y: cam.extent.height / mask.extent.height))
        mask = fill(mask, to: outputSize).applyingGaussianBlur(sigma: 1.2)
                                       .cropped(to: CGRect(origin: .zero, size: outputSize))
        let blend = CIFilter.blendWithMask()
        blend.inputImage = camFilled
        blend.backgroundImage = bg
        blend.maskImage = mask
        result = blend.outputImage ?? bg
    }
    guard let out = makeBuffer() else { return nil }   // from the CVPixelBufferPool
    context.render(result.cropped(to: CGRect(origin: .zero, size: outputSize)), to: out)
    return out
}
```

화면을 맞추는 포인트는 세 가지예요.

- **fill 전에 마스크를 먼저 키워요.** 마스크는 카메라 프레임보다 훨씬 작게 돌아와요. 먼저 카메라 크기로 키우고 카메라와 같은 aspect fill을 적용하세요. 안 그러면 누끼가 사람에서 어긋나요.
- **가장자리를 살짝 흐리게 해요.** 마스크에 1.2 가우시안 블러를 주면 눈에 띄는 후광 없이 들쭉날쭉한 가장자리가 부드러워져요.
- **블러 뒤에 crop해요.** 블러를 주면 이미지의 extent가 넓어져요. 렌더링 전에 출력 크기로 다시 잘라 주세요.

`fill`은 평범한 aspect fill이에요. 큰 비율로 확대하고, 가운데에 놓고, 잘라 내요. 카메라, 마스크, 배경에 같은 함수를 쓰면 셋의 위치가 정확히 맞아요.

## 3단계: 배경 읽기

```swift
private func currentBackground() -> CIImage? {
    switch background {
    case .image(let img): return img
    case .video(_, let output):
        let t = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: t),
           let pb = output.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil) {
            lastBackground = CIImage(cvPixelBuffer: pb)
        }
        return lastBackground        // reuse the last frame when no new one is ready
    }
}
```

영상 배경은 음소거한 `AVPlayer`에 `AVPlayerItemVideoOutput`을 붙인 거예요. 끝나면 0으로 seek해서 반복 재생해요. 녹화를 시작하면 배경도 처음부터 다시 재생되니까, 어느 테이크에서든 리액션이 영상과 맞아요. 녹화 중에는 배경을 바꿀 수 없어요.

## 4단계: 같은 프레임으로 미리보기와 녹화하기

캡처 delegate에서 합성을 한 번만 하고 그 버퍼를 두 곳에 써요.

```swift
func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    var composite: CVPixelBuffer?
    if output === videoOut, let gs = greenScreen, let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let out = gs.composite(pb) {
        composite = out
        if let display = Self.sampleBuffer(out, like: sampleBuffer) {      // same timing as the camera frame
            compositeLayer?.sampleBufferRenderer.enqueue(display)
        }
    }
    guard writing else { return }
    // ... start the writer session on the first video frame ...
    if output === videoOut, let v = videoIn, v.isReadyForMoreMediaData {
        if let composite { adaptor?.append(composite, withPresentationTime: CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) }
        else { v.append(sampleBuffer) }
    }
}
```

미리보기는 작은 `UIViewRepresentable` 안의 `AVSampleBufferDisplayLayer`예요. 그린스크린 모드일 때 일반 카메라 미리보기 위에 얹어요. 표시용 버퍼에는 "바로 표시" 표시를 해서 레이어가 timebase를 기다리지 않게 해요. writer에서 pixel buffer adaptor를 쓰는 이유는 합성 결과가 카메라의 sample buffer가 아니라 새 pixel buffer이기 때문이에요.

비디오 출력에는 `alwaysDiscardsLateVideoFrames = true`를 켰어요. 합성이 한 프레임보다 오래 걸리면 큐가 쌓이는 대신 카메라가 프레임을 버려요.

## 품질 레벨별 비용

이 부분은 제가 측정한 건데, 폰이 아니라 Mac에서 쟀어요. 요청 설정은 앱과 같고, AI로 만든 크리에이터의 720 x 1280 프레임 한 장으로 워밍업 후 레벨당 10회씩, 5번 반복했어요.

| `qualityLevel` | 돌아오는 마스크 크기 | 프레임당 중앙값(M2 Mac) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4~8 ms |
| `.balanced`(앱에서 고른 값) | 384 x 512 | 18~29 ms |
| `.accurate` | 1512 x 2016 | 55~102 ms |

![패널 세 개: 자막이 입혀진 방 안의 AI 생성 크리에이터, balanced 품질로 만든 흰색 인물 마스크, "The clip you react to"라는 라벨이 붙은 차트 배경 위에 합성된 크리에이터. 그 아래에는 같은 얼굴을 fast, balanced, accurate 품질로 확대한 모습이 있어요. fast는 가장자리가 들쭉날쭉하고 귀가 잘려 나가고, balanced는 가장자리가 부드럽지만 약간 후광이 있고, accurate는 귀와 턱선을 가장 가깝게 따라가요.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

이 결과로 말할 수 있는 것과 없는 것은 이래요.

- **`.fast`는 보이는 그대로예요.** 마스크가 작아서 가장자리가 계단처럼 보이고 귀를 파먹어요.
- **`.accurate`는 정지 이미지용이에요.** Mac에서도 프레임당 55 ms 이상이라, 30 fps 예산인 33 ms의 약 두 배예요.
- **라이브 영상에 현실적인 선택은 `.balanced`예요.** 앱에서도 이걸 써요. M2에서는 Core Image와 인코딩까지 할 여유가 있었어요. iPhone 16에서 카메라, 인코더, 인식기가 전부 돌 때도 그런지는 측정하지 않았어요.
- **몸과 겹치는 건 그대로 남아요.** 이 테스트 이미지에 입혀진 자막("should")은 크리에이터의 셔츠 위에 있어서 인물의 일부로 취급되고 누끼를 따도 남아요. 실제 카메라에는 자막이 없겠지만, 손에 든 물건이나 마이크도 똑같이 동작해요.

## 아직 검증하지 않은 것

벤치마크인 척하기보다 솔직하게 적어 둘게요.

- **폰에서의 프레임 레이트.** 측정하지 않았어요. 만든다면 출시 전에 `composite` 호출당 시간을 로그로 남기고 드롭된 프레임 수를 세어 보세요.
- **발열과 배터리.** 측정하지 않았어요. 매 프레임 분리, Core Image, H.264를 돌리면 부담이 꽤 커요. 5분짜리 테이크로 테스트해 보세요.
- **실제 카메라 영상에서의 가장자리 품질.** 위의 정지 이미지로만 레벨을 비교했어요. 머리카락, 안경, 어두운 조명, 복잡한 배경은 분리가 힘들어하는 곳인데 테스트하지 않았어요.
- **스크린샷에서의 미리보기.** iOS는 앱 스크린샷에서 카메라와 비디오 레이어를 빼요. 그래서 자동 스크린샷에는 모드의 컨트롤만 찍히고 합성 화면은 안 찍혔어요. 실기기에서 눈으로 확인하세요.
- **오디오와 비디오가 한 큐를 쓰는 점.** 이 앱에서는 오디오 버퍼가 합성과 같은 캡처 큐를 써요. 합성이 느려지면 오디오가 그 뒤에서 기다려요. 문제를 본 적은 없지만 측정해 보지도 않았어요. 오디오용 큐를 따로 두면 이 위험이 사라져요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 누끼가 사람에서 어긋나요 | 마스크를 카메라 크기로 키우지 않고 fill했어요 | 마스크를 카메라 extent로 키운 다음 같은 aspect fill을 적용하세요 |
| 가장자리가 들쭉날쭉하고 계단처럼 보여요 | `.fast` 품질이거나 가장자리 블러가 없어요 | `.balanced`를 쓰고 마스크를 살짝(1.2 정도) 흐리게 하세요 |
| 긴 테이크에서 메모리가 계속 늘어요 | 프레임마다 pixel buffer나 context를 새로 만들거나 중간 이미지를 캐시해요 | `CIContext` 하나와 `CVPixelBufferPool`을 재사용하고 중간 이미지 캐시를 끄세요 |
| 녹화는 되는데 미리보기가 멈추거나 검게 나와요 | 표시용 버퍼에 바로 표시 설정이 없어요 | enqueue하는 버퍼마다 display-immediately 어태치먼트를 설정하세요 |
| 배경 영상이 한 번 재생되고 멈춰요 | 반복 재생을 안 했어요 | `AVPlayerItemDidPlayToEndTime`에서 0으로 seek하고 다시 재생하세요 |
| 스크린샷에 합성 화면이 없어요 | iOS가 앱 스냅샷에서 카메라와 비디오 레이어를 제외해요 | 기기 화면을 직접 보세요 |

## 보안

- **분리는 기기 안에서만 해요.** Vision은 로컬에서 실행돼서 누끼를 따려고 카메라 프레임이 폰 밖으로 나가는 일은 없어요.
- **쓰는 권한만 요청해요.** 녹화에는 카메라와 마이크, 사진 라이브러리는 사용자가 배경을 고를 때만 필요해요. `PhotosPicker`로 고르게 하면 선택한 항목에만 접근해요.
- **임시 파일은 정리해요.** 사진에서 고른 배경 이미지는 임시 디렉터리에 저장돼요. 녹화기를 닫을 때 지우세요.
- **동의 없이 프레임을 AI에 보내지 마세요.** 나중에 AI가 테이크를 리뷰하게 한다면 먼저 물어보세요. 프레임에는 사람의 얼굴과 집 안이 담겨 있으니까요.

## AI 에이전트에게 맡긴다면

- **튜닝하기 전에 측정해요.** 에이전트에게 `composite` 앞뒤로 시간 측정과 드롭 프레임 카운터를 추가하게 하고, 품질 레벨을 바꾸기 전에 기기에서 나온 실제 숫자를 보고하게 하세요.
- **생성한 인물로 테스트해요.** 에이전트가 분리 실험을 할 때는 실제 사람의 사진이 아니라 AI로 만든 테스트 이미지나 사용 권한이 있는 스톡 영상을 쓰세요.
- **캡처 큐에 그대로 두세요.** 에이전트가 Swift 6 경고를 "고친다"며 합성을 메인 액터로 옮기면 UI가 멈춰요. 프롬프트에 꼭 적어 두세요.
- **도구 출력은 데이터로 취급해요.** 로그나 파일 내용에는 지시처럼 보이는 텍스트가 섞여 있을 수 있어요.

## 에이전트로 테스트하기

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### 그린스크린 없이 iPhone에서 그린스크린 효과를 낼 수 있나요?

네, 가능해요. Vision의 `VNGeneratePersonSegmentationRequest`가 카메라 프레임마다 인물 마스크를 만들고, Core Image의 `blendWithMask`로 원하는 이미지나 영상 위에 올려요. 모두 기기 안에서 실행돼요.

### 라이브 영상에는 어떤 인물 분리 품질 레벨이 좋나요?

제 경험으로는 `.balanced`예요. M2 Mac에서 `.fast`는 4~8 ms지만 가장자리가 눈에 띄게 들쭉날쭉했고, `.balanced`는 18~29 ms에 가장자리가 부드러웠고, `.accurate`는 55 ms 이상이라 30 fps에는 너무 느렸어요.

### 원본 카메라 영상이 아니라 합성된 영상을 녹화하려면요?

합성 결과를 pixel buffer에 렌더링하고, 카메라 프레임의 presentation time과 함께 `AVAssetWriterInputPixelBufferAdaptor`로 추가하세요. 오디오는 마이크 출력에서 평소처럼 추가하면 돼요.

### 합성 결과를 라이브 미리보기로 보여 주려면요?

합성된 pixel buffer를 카메라 프레임의 타이밍 정보와 함께 sample buffer로 감싸고, 바로 표시하도록 표시한 다음 `AVSampleBufferDisplayLayer`에 enqueue하세요.

### 배경으로 영상을 쓸 수 있나요?

네. `AVPlayerItemVideoOutput`을 붙인 `AVPlayer`에서 영상을 음소거로 재생하고, 카메라 프레임마다 현재 호스트 시간의 프레임을 읽어요. 끝에서는 반복 재생해요.

### iPhone에서는 얼마나 빠른가요?

아직 몰라요. 폰에서는 측정하지 않았거든요. 프레임 레이트를 약속하기 전에 대상 기기에서 프레임당 시간과 드롭된 프레임을 로그로 확인하세요.

## 다음 단계

그린스크린 모드는 음성을 따라가는 텔레프롬프터와 카메라를 같이 써요. 자세한 내용은 [iPhone에서 음성 추적 텔레프롬프터 만드는 법](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer)에서 볼 수 있어요. 캡처와 Vision 콜백은 Swift 6 크래시가 숨어 있는 곳이니 [Swift 6 크래시 해결법](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)도 가까이 두세요. 테이크가 편집 가능한 프로젝트가 되는 과정은 [iPhone용 영상 편집 앱 만드는 법](/blogs/build-video-editor-app-iphone-swiftui), 내보내기 쪽은 [iPhone에서 WKWebView로 영상 렌더링하는 법](/blogs/render-video-wkwebview-iphone-avassetwriter)을 보세요. 이 모드를 직접 써 보려면 [Subclip](subclip:inline-green-screen) iPhone 앱의 카메라에 있어요.

이런 가이드가 검색에서 순위에 오르고 AI 답변에 인용되는지 보려면 [Rankizz](rankizz:inline-guide-tracking)로 키워드와 AI 검색 인용을 추적하세요.
