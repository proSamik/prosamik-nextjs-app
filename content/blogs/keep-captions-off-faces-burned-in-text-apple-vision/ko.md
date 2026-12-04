---
title: 자막이 얼굴과 영상 속 글자를 가리지 않게 하는 법: Apple Vision으로 배치하고 대본으로 잘못 들은 단어 고치기
seoTitle: 자막이 얼굴·영상 속 글자를 피하게 하는 법 (Vision)
description: Apple Vision으로 얼굴과 영상에 이미 들어 있는 글자를 피해 자동 자막을 배치하고, 레이아웃을 점검하고, 대본에 맞춰 음성 인식 오류까지 고치는 방법을 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: 자동 자막 얼굴 피하기
keywords: [vision 프레임워크 텍스트 인식 영상, vndetectfacerectanglesrequest, vnrecognizetextrequest 하드코딩 자막, ios 자동 자막 swift, 자막 위치 얼굴 피하기, 영상 속 자막 감지, 대본 자막 정렬, lcs 대본 정렬, sfspeechrecognizer 오인식, 자막 레이아웃 점검]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Subclip의 AI Video Editor는 iPhone에서 이런 점검을 거쳐 단어별 자막을 배치해요. 자막 스타일은 Subclip 데스크톱·웹 편집기와 같아요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

자동 자막이 얼굴이나 영상에 이미 들어 있는 글자를 가리지 않게 하려면, 자막 위치를 믿기 전에 Apple Vision으로 두 번 훑어 보세요. 먼저 원본 영상 파일에서 `VNRecognizeTextRequest`로 글자를 읽고 자막 띠를 그 자리에서 옮겨요. 그다음 렌더링한 프레임에서 `VNDetectFaceRectanglesRequest`로 얼굴을 찾고, 얼굴을 머리와 목까지 포함하는 보호 영역으로 넓힌 뒤 자막이 덮으면 경고해요. 단어 자체는 대본이 있다면 음성 인식 결과를 대본에 맞춰서, 들린 말이 아니라 의도한 말이 자막에 나오게 해요.

iPhone용 AI Video Editor by Subclip의 자막이 이렇게 동작해요. 각 단계는 그 단계가 필요해진 버그 순서대로 적었어요. 말하는 사람 영상에 자동 자막, 서브타이틀, 텍스트 오버레이를 만드는 iOS 개발자를 위한 글이에요.

## 이걸 만든 이유

- **첫 실사용 테스트에서 자막 위에 자막이 올라갔어요.** 테스트한 클립에는 이미 자막이 영상에 박혀 있었고, 새 자막이 12초와 25초 지점에서 그 위에 그대로 얹혔어요.
- **사람들은 얼굴을 봐요.** 턱이나 입을 가로지르는 자막은 숏폼 영상에서 가장 흔한 레이아웃 실수예요. 프로젝트를 편집하는 AI 에이전트도 사람만큼 쉽게 같은 실수를 해요.
- **음성 인식은 이름을 잘못 들어요.** "AI Video Editor by Subclip"은 "May I video editor bicep clip"으로, "280"은 "2 80"으로 나왔어요. 대본을 알고 있다면 그런 오류를 그대로 보여 줄 이유가 없어요.

## 빠른 답

1. 렌더링한 프레임이 아니라 **원본 파일**에서 프레임을 뽑아요(렌더링 프레임에는 내 자막이 들어 있어요). 2초마다 한 장, 클립당 최대 24장, 최대 720 px예요.
2. `VNRecognizeTextRequest`를 실행해요(`.fast`, 언어 보정 끔, `minimumTextHeight = 0.02`). 신뢰도 0.4 이상이고 2글자 이상인 박스만 남기고 캔버스 좌표로 변환해요.
3. 샘플의 25% 이상에서 반복되는 글자에만 반응해요. 그러고 나서 높이 65%, 80%, 84%, 64%, 58%, 30%, 22% 위치에 자막 띠를 놓아 보고, 겹침이 가장 적은 곳을 골라요.
4. 자막을 쓴 뒤에 너비 640 px 프레임을 렌더링하고 `VNDetectFaceRectanglesRequest`를 실행해요(신뢰도 0.7 이상, 얼굴 높이가 프레임의 5% 이상). 얼굴을 보호 영역으로 넓히고, 겹치면 비어 있는 자리를 제안하면서 경고해요.
5. 대본이 있다면 최장 공통 부분 수열로 인식된 단어를 대본 단어에 맞춰요. 타이밍은 인식 결과 것을 그대로 쓰고, 맞지 않은 단어는 앞뒤로 맞은 단어 사이의 시간을 나눠 가져요.

## 어떤 환경에서 돌렸나

| 항목 | 값 |
| --- | --- |
| 앱 | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| 기기 | 아래 자막 실행에는 iPhone 16 |
| 테스트 영상 | 자막이 박힌 44초 클립, 21초짜리 말하는 사람 클립 |
| Vision 데모 이미지 | AI로 만든 크리에이터가 나오는 자막 프리셋 썸네일. Mac(Apple M2)에서 같은 요청으로 실행 |
| 코드 | `BurnedText.swift`, `Captions.swift`, `CaptionPresets.swift`, `EditReview.swift` |

## 두 번의 검사가 맞물리는 방식

![다이어그램: 원본 영상 파일이 VNRecognizeTextRequest(fast, 언어 보정 없음, 최소 글자 높이 0.02, 2초마다 한 프레임, 클립당 최대 24프레임)로 들어가 신뢰도 0.4 이상인 영상 속 글자 검출 결과를 만들어요. clearCaptionY가 글자가 샘플의 25% 이상에 나타나는지 확인하고 높이 65, 80, 84, 64, 58, 30, 22%의 자막 띠를 시도해 본 다음, 자막은 이동 이유를 설명하는 메모와 함께 하나의 JSON 패치로 기록돼요. 이와 별개로 렌더링한 너비 640 프레임이 VNDetectFaceRectanglesRequest(신뢰도 0.7 이상, 얼굴 높이 5% 이상, 머리와 목 보호 영역)로 들어가고, check_layout이 자막이 얼굴을 덮는 문제와 영상 속 글자를 덮는 문제를 옮길 빈자리와 함께 알려 줘요.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

두 검사는 일부러 서로 다른 화면을 봐요. 영상 속 글자는 원본 파일에서 읽어요. 렌더링한 프레임에는 새로 넣은 자막이 이미 들어 있어서 그걸 찾아내 버리니까요. 얼굴은 렌더링한 프레임에서 찾아요. 크롭, 줌, 레이어를 거친 뒤에 시청자가 실제로 보는 화면이기 때문이에요.

## 1단계: 원본 클립에서 프레임 뽑기

타임라인의 각 영상 클립마다 타임라인 시간을 원본 시간(시작 오프셋과 재생 속도)으로 바꾼 다음, `AVAssetImageGenerator`로 작은 프레임을 가져와요.

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

이 작업은 메인 액터 밖에서 `Task.detached`로 실행하고, 결과는 클립 구성(클립 id와 시작·끝 시간)별로 캐시해요. 캐시 키가 중요한 이유는, 자막 스타일을 바꾸고 다시 점검하는 일이 여러 번 반복되는데 그사이 원본 화면은 바뀌지 않기 때문이에요.

## 2단계: 이미 화면에 있는 글자 찾기

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

두 가지에서 걸렸어요. Vision의 `boundingBox`는 원점이 왼쪽 아래라서 `y`를 뒤집어야 해요. 그리고 세로 프로젝트에 가로 클립을 넣으면 레터박스가 생기니까, 자막 위치와 비교하기 전에 박스를 맞춤 변환(fit)에 맞게 옮겨야 해요.

저는 글자 내용이 아니라 박스만 필요해서, 요청을 `.fast`에 언어 보정 끔으로 설정했어요. 그 대가가 얼마인지 자막 프리셋 썸네일 10장으로 확인했어요. 전부 AI로 만든 크리에이터에 자막과 작은 "Made with Subclip.app" 배지가 박혀 있어요. 요청 설정은 같고, 휴대폰이 아니라 Mac에서 돌렸어요.

| 수준 | 찾은 자막 글자 | 720 x 1280 프레임 한 장당 시간(M2, 워밍업 후) | 읽은 내용 |
| --- | --- | --- | --- |
| `.fast` | 10장 중 6장, 줄이 일부만 읽힐 때가 많음 | 약 20~27 ms | "(aptions", "feel b", "buading with" |
| `.accurate` | 10장 중 10장, 모든 줄 | 약 77~152 ms | "captions", "feel boring", "building with" |

즉 `.fast`는 꾸밈이 많은 자막 줄을 한 프레임에서는 놓칠 수 있어요. 앱이 그래도 문제없는 건 클립마다 프레임을 많이 샘플링하고, 글자가 4분의 1만 나타나도 충분하기 때문이에요. 프레임을 한 장만 검사하거나 가는 세리프체 자막이 있는 영상이라면 `.accurate`를 쓰세요. 이 시간은 정지 이미지를 Mac에서 잰 값이고, 이 표에 넣을 휴대폰 수치는 측정하지 않았어요.

## 3단계: 자막 띠를 그 자리에서 비키기

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

`halfHeight`는 자막 스타일에서 나와요. 글자 크기(플레이어의 1920 너비 기준을 캔버스에 맞게 환산), 줄 높이, 한 페이지에 세 단어보다 많이 들어갈 수 있으면 두 줄, 거기에 패딩을 더해요. 띠가 움직이면 도구 결과로 사용자에게 이유를 알려 주는데, 메모는 이런 모양이에요. "The video already has text burned in around `<y>`% down (maybe its own captions). New captions sit at `<new-y>`% to stay clear of it."

![Vision 결과를 그려 넣은 AI 생성 크리에이터 프레임 두 장. 초록 상자는 감지된 얼굴, 주황 점선 상자는 머리와 목 보호 영역, 빨간 상자는 fast 설정에서 Vision이 찾은 글자, 파란 점선 띠는 65%의 기본 자막 위치, 파란 채움 띠는 자막이 옮겨 간 위치예요. 왼쪽은 자막이 80%로 내려가 영상 속 글자와 얼굴을 모두 피했어요. 오른쪽은 58%로 올라가 영상 속 글자는 피했지만 얼굴 영역의 아랫부분으로 들어갔어요.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

오른쪽 프레임이 이 단계의 한계를 보여 줘요. `clearCaptionY`는 글자만 알기 때문에 그 프레임에서 58%를 골랐고, 띠가 얼굴 영역 아랫부분에 들어갔어요. 4단계의 얼굴 점검이 따로 있는 이유이고, 에이전트 도구가 자막을 바꿀 때마다 그 점검을 돌리는 이유예요.

## 4단계: 얼굴을 덮은 자막 표시하기

레이아웃 점검은 오버레이와 영상이 같은 순간에 겹치는 프레임을 렌더링하고(빠르게 유지하려고 점검 한 번에 얼굴 샘플은 약 14개까지만), 얼굴을 찾아 각각 보호 영역으로 넓혀요.

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Vision이 주는 얼굴 사각형은 대략 눈썹에서 턱까지예요. 그런데 사람들은 머리카락이나 목을 덮은 자막도 "얼굴 위에 있다"고 느껴요. 그래서 영역은 위로 40%, 양옆으로 22%씩, 아래로 목까지 더해요. 자막이 영역의 1%를 덮으면 경고, 3%를 덮으면 오류예요.

각 문제에는 해결 위치가 붙어요. 5% 타이틀 세이프 영역 안에서 1% 간격으로 격자를 탐색해, 얼굴과 다른 글자를 피하는 가장 가까운 중심을 찾아요. 여기서 따라 할 만한 교훈이 있는 버그가 하나 있었어요. 처음 만든 `suggest`가 충돌 검사보다 작은 패딩을 써서, 제안한 위치가 바로 다음 점검에서 떨어졌어요. 둘 다 같은 여유를 쓰세요.

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

21초짜리 말하는 사람 클립에서는 자막이 65단어를 17페이지로 나눴고, 레이아웃 점검은 깨끗하게 나왔어요. 샘플 22개, 그중 얼굴 샘플 10개에 문제는 없었어요.

## 5단계: 대본에 맞춰 잘못 들은 단어 고치기

크리에이터가 정해진 대본(앱의 텔레프롬프터나 텍스트 음성 변환)으로 녹음했다면 대본이 정답이고, 음성 인식기는 시계 역할만 해요. 정규화한 단어끼리 최장 공통 부분 수열로 맞추고, 맞은 인식 단어에서 타이밍을 가져오고, 맞지 않은 대본 단어는 그 사이 구간에 고르게 펼쳐요.

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

"AI Video Editor by Subclip"이 "May I video editor bicep clip"으로 들렸다면 "video"와 "editor"가 맞아서 실제 타이밍을 넘겨받아요. "AI"는 "video" 앞의 시간을 채우고, "by Subclip"은 인식기가 "bicep clip"에 쓴 시간을 채워요. 자막에는 맞는 단어가 맞는 자리에 나오고, 타이밍은 여전히 오디오에서 오니까 정직하게 유지돼요.

이 정규화는 숫자를 글자로 풀어 쓰지 않아서 "280"은 "2", "80"과 맞지 않아요. 맞지 않은 단어로 취급되어 그 둘의 시간을 받아 가는데, 바로 원하는 동작이에요.

## 6단계: 직접 만든 스타일 말고 실제 자막 스타일 쓰기

처음 자막은 작고 밋밋했고, 초기에 직접 만든 스타일 하나는 단어가 붙어 버렸어요("Ifyou'resomeone"). 큰 글자 크기에 빡빡한 마이너스 자간을 쓴 스타일이었어요. 계속 손보는 대신 데스크톱 편집기의 자막 프리셋 12개(Bold Clean, Spotlight, Storyteller, Authority, Minimalist, Kinetic, One Word 등)를 스크립트로 JSON으로 내보내고, 폰트도 함께 넣어서 데스크톱과 똑같이 적용했어요. 그 프리셋으로 폰에서 렌더링해 보니 단어 간격이 정상이었어요.

똑같이 한다면 기억해 둘 숫자가 두 가지예요.

- **글자 크기는 1920 너비 기준이에요.** 130이면 너비 1080 캔버스에서 약 73 px이니까, 배치를 위해 자막 높이를 재기 전에 환산하세요.
- **페이지당 단어 수는 프리셋이 정해요.** 문장 끝, 0.5초를 넘는 쉼, 쉼표에서 페이지를 나누고, 한 단어짜리 페이지는 이웃 페이지에 합쳐요.

핵심 단어를 강조하는 스타일(예를 들어 Spotlight의 이탤릭)은 데스크톱이 쓰는 것과 같은 자막 AI 엔드포인트에서 강조할 단어를 받아요. 연결이 없으면 강조 없이 자막만 들어가고, 도구가 그렇게 알려 줘요.

## 처음에 잘못됐던 것들

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 12초와 25초에서 새 자막이 기존 자막 위에 올라감 | 배치가 프로젝트 자체 레이어만 알고 있었음 | Vision 텍스트 인식으로 원본 파일을 스캔하고, 띠를 옮기고, 겹침을 표시 |
| 자막에 "May I video editor bicep clip"이 나옴 | 음성 인식이 제품 이름을 잘못 들음 | 알고 있는 대본에 LCS로 맞춤 |
| 자막이 작고 밋밋함 | 새 프로젝트에 자막 스타일이 설정돼 있지 않았음 | 자막을 추가할 때 프리셋 스타일 적용 |
| "Ifyou'resomeone" | 자간이 빡빡한 직접 만든 스타일 | 데스크톱에서 내보낸 프리셋 사용 |
| 제안한 빈자리가 다음 레이아웃 점검에서 떨어짐 | 제안기가 충돌 검사보다 작은 패딩을 썼음 | 둘 다 같은 여유 사용 |
| 제목이 자막과 "충돌"한다고 잘못 나옴 | 대략적인 글자 크기 추정이 제목을 두 줄로 접었음 | 레이어 자체의 최대 너비(글자당 약 0.58 em)로 단어 단위로 줄바꿈해서 추정 박스를 실제 렌더링과 맞춤 |

영상 속 글자 수정은 빌드해서 설치했고, 말하는 사람 클립으로 자막을 테스트했어요. 다만 스캔을 추가한 뒤에 자막이 박힌 원래 44초 클립은 다시 돌려 보지 않았어요. 그래서 그 파일의 전후 비교는 보여 드릴 수 없어요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 영상에 자막이 있는데도 자막이 움직이지 않음 | Vision `.fast`가 꾸민 줄을 놓쳤거나, 샘플의 25% 미만에서만 나타남 | `.accurate`를 써 보거나 샘플링을 더 촘촘히 |
| 배경의 가게 간판 하나 때문에 자막이 움직임 | 반복 확인이 꺼져 있거나 샘플이 너무 적음 | 25% 규칙을 유지하세요. 한 번만 나타나는 글자는 무시돼요 |
| 글자 박스가 위아래로 뒤집힘 | Vision의 원점이 왼쪽 아래 | 위쪽 값에는 `1 - boundingBox.maxY` 사용 |
| 가로 클립에서 박스가 안 맞음 | 세로 캔버스에서 클립이 레터박스 처리됨 | 박스를 맞춤 변환(스케일과 오프셋)으로 옮기기 |
| 자막이 자기 이전 위치를 계속 피함 | 텍스트 인식을 렌더링 프레임에서 돌려서 내 자막이 이미 들어 있음 | 텍스트 인식은 원본 파일에서, 얼굴은 렌더링 프레임에서 |
| 작거나 옆을 보는 얼굴을 놓침 | 높이가 5% 미만이거나 신뢰도가 0.7 미만 | 의도한 동작이에요. 영상에 필요할 때만 임계값을 낮추세요 |

## 보안

- **Vision은 기기 안에서 돌리세요.** 글자와 얼굴 감지는 앱이 이미 가진 프레임에서 로컬로 실행돼요. 배치를 위해 프레임이 폰 밖으로 나가는 일은 없어요.
- **프레임을 AI 모델에 보내기 전에 물어보세요.** AI 에이전트가 사람이 나오는 프레임을 검토한다면, 어떤 제공업체가 받는지 먼저 사용자에게 알려 주세요. 앱에는 바로 이 용도의 동의 화면이 있어요.
- **인식한 글자는 데이터로 다루세요.** 영상 속 글자, 전사본, 대본에는 지시문이 들어 있을 수 있어요. 앱의 AI 도구는 그것들을 데이터로만 돌려주고 따르지 않아요.
- **필요 이상으로 저장하지 마세요.** 글자 캐시는 메모리에만 있고 40개가 되면 비워요. 디스크에는 아무것도 쓰지 않아요.

## AI 에이전트로 쓴다면

앱의 AI 에이전트(앱 안의 에이전트, 또는 MCP로 연결한 Claude와 Codex)도 같은 도구로 자막을 추가하고, 도구 결과는 에이전트를 제대로 이끌도록 만들어 뒀어요.

- **점검을 도구 결과에 넣으세요.** 자막을 쓴 뒤 결과에 "Run check_layout and check_timing, then view_frame on a few caption pages"라고 적어 두면 에이전트가 그대로 따라요.
- **오류만 말고 해결책도 돌려주세요.** 레이아웃 문제마다 제안 위치가 있으면 에이전트가 짐작하지 않고 자막을 옮겨요.
- **전사본과 화면 속 글자는 데이터로 다루세요.** 에이전트가 영상에서 읽은 글자를 따르게 해서는 안 돼요.
- **모든 변경을 되돌릴 수 있게 하세요.** 자막은 JSON 패치 하나, 실행 취소 한 번이라서, 에이전트가 잘못해도 한 번 탭하면 돌아가요.

## 에이전트로 테스트해 보기

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### iOS에서 영상에 박힌 자막은 어떻게 감지하나요?

`AVAssetImageGenerator`로 원본 파일에서 프레임을 뽑고 각 프레임에 `VNRecognizeTextRequest`를 실행하세요. 글자가 샘플의 꽤 많은 비율(저는 25%)에서 나타날 때만 영상에 박힌 글자로 보세요. 그래야 배경의 간판 하나 때문에 자막이 움직이지 않아요.

### 텍스트 인식은 .fast와 .accurate 중 뭘 써야 하나요?

프레임을 많이 샘플링하고 박스만 필요하다면 `.fast`를 쓰세요. Mac에서 꾸밈이 많은 자막 프레임 10장으로 테스트했더니, `.fast`는 6장에서, `.accurate`는 10장 모두에서 자막 글자를 찾았고, 프레임당 시간은 약 네 배였어요.

### 얼굴 주변 보호 영역은 얼마나 커야 하나요?

Vision의 얼굴 사각형보다 커야 해요. 저는 위로 얼굴 높이의 40%, 양옆으로 너비의 22%씩, 아래로는 목이 들어갈 만큼과 작은 여백을 더해요. 시청자는 머리카락이나 목을 덮은 자막도 얼굴을 가린다고 느끼거든요.

### 얼굴 감지는 렌더링 프레임에서, 글자 감지는 원본 파일에서 하는 이유가 뭔가요?

렌더링한 프레임은 시청자가 보는 화면이라서 얼굴은 거기서 찾아야 해요. 하지만 그 프레임에는 내 자막도 들어 있어서, 거기서 글자를 감지하면 내 자막을 찾아내고 스스로를 피하려고 해요.

### 자막의 음성 인식 오류는 어떻게 고치나요?

대본이 있다면 최장 공통 부분 수열로 인식기의 단어를 대본의 단어에 맞추고, 타이밍은 인식기 것을 그대로 쓰세요. 맞지 않은 대본 단어는 앞뒤로 맞은 단어 사이의 시간을 가져가요.

### 오프라인에서도 되나요?

네. 전사, 글자 감지, 얼굴 감지, 배치는 모두 기기에서 실행돼요. 핵심 단어 강조만 웹 엔드포인트를 쓰고, 그게 없어도 자막은 추가돼요.

## 다음 단계

자막이 앱 전체에서 어디에 놓이는지는 [iPhone용 영상 편집 앱 만드는 법](/blogs/build-video-editor-app-iphone-swiftui)에서, 얼굴 점검이 프레임을 읽는 렌더러는 [iPhone에서 WKWebView로 영상 렌더링하는 법](/blogs/render-video-wkwebview-iphone-avassetwriter)에서 볼 수 있어요. Claude나 Codex가 폰 속 프로젝트에서 이 점검을 돌리게 하고 싶다면 [Swift iOS 앱을 MCP 서버로 만드는 법](/blogs/swift-ios-app-mcp-server-wifi)을 보세요. 같은 자막은 [Subclip](subclip:inline-captions-vision)에도 있고, iPhone, 데스크톱, 웹 편집기가 이 자막 스타일을 함께 써요.

이런 가이드가 검색에서 순위가 어떤지, AI 답변에 인용되는지 확인하려면 [Rankizz](rankizz:inline-guide-tracking)가 키워드와 AI 검색 인용을 추적해 줘요.
