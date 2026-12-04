---
title: AI 영상 편집 에이전트가 자기 편집을 스스로 검토하게 만드는 법 (레이아웃, 타이밍, 텍스트 lint, 콘택트 시트)
seoTitle: AI 영상 편집 에이전트가 자기 편집을 검토하게 만드는 법
description: 영상 편집 에이전트에게 얼굴, 겹침, 읽는 시간, AI 티 나는 문구를 재는 하드 체크와 콘택트 시트, 상한이 걸린 자가 점수, 화면에 고정하는 사용자 메모를 줘요.
category: AI 에이전트
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: ai 에이전트 셀프 리뷰
keywords: [AI 영상 편집 에이전트, LLM 에이전트 검증 루프, 에이전트 자기 평가, Apple Vision 얼굴 인식 자막, 자막 세이프 영역 검사, 콘택트 시트 AI 에이전트, MCP 영상 편집 도구, AI 에이전트 리뷰 점수, 휴먼 인 더 루프 주석, 클로드 코드 영상 편집]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip의 iPhone용 AI Video Editor에는 이 검토 도구가 들어 있어서, Claude Code, Codex, 앱 내 AI는 얼굴, 타이밍, 텍스트를 확인하기 전에는 편집이 끝났다고 말할 수 없어요.
rankizzBlurb: Rankizz는 AI 에이전트와 영상 도구 가이드 글이 구글에서 순위에 오르는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

영상을 편집하는 AI 에이전트는 결과물이 좋아지기도 전에 "다 됐어요"라고 말해요. 이 가이드를 따라 하면 더는 그렇게 못 해요. 에이전트는 프로젝트 파일을 읽어서 판정하는 하드 체크(얼굴 위에 얹힌 텍스트, 세이프 영역을 벗어난 텍스트, 순식간에 지나가는 자막, 목소리보다 큰 음악, AI 티 나는 문구)를 받고, 반드시 직접 봐야 하는 콘택트 시트를 받고, 체크 결과와 어긋나면 앱이 상한을 씌우는 자가 점수를 받아요. 사람을 위한 창구도 있어요. 영상의 특정 순간에 고정한 지시예요. 에이전트는 이걸 읽고, 고치고, 답장을 달아 해결 처리해요.

여기서 소개하는 건 제가 만들고 있는 iPhone 편집 앱 AI Video Editor by Subclip 안의 검토 도구예요. 데스크톱 버전 AI Editor에서 옮겨 온 것이고, 폰에서 돌아가며, 같은 도구 목록으로 Claude Code, Codex, Cursor, 앱 내 AI에 열려 있어요. 아래 숫자와 출력은 전부 실제 값이에요. 코드는 일부만 발췌해서 단순하게 줄였어요.

![다이어그램: 검토 루프. 1, add_text, update_layer, set_layer_timing으로 편집한다. 2, 하드 체크를 돌린다. 얼굴, 겹침, 5% 여백은 check_layout, 읽는 시간과 믹스는 check_timing, 그 밖에 lint_text와 validate_layer. 3, 등장 시점, 안정된 시점, 퇴장 시점의 프레임을 본다. 4, review_edit이 모든 체크 결과, 콘택트 시트 이미지 1장, 10개 항목의 루브릭을 돌려준다. 5, record_review가 에이전트의 점수를 받아 다시 측정하고 상한을 씌운다. 결과는 모든 점수가 7 이상이면 ship, 7 미만이 있고 아직 3라운드 미만이면 fix(1단계로 돌아감), 3라운드째면 stop-and-report. 아래쪽에서는 사용자가 고정한 지시가 list_annotations, get_annotation, 같은 단계, resolve_annotation 순서로 흐른다.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## 왜 만들었나

- **도구 출력은 눈으로 본 증거가 아니에요.** `add_text`가 `{"id": "customText-..."}`를 돌려줘도, 그 텍스트가 누군가의 코 위에 얹혀 있는지는 알 수 없어요. 데스크톱 편집기에서 한 초기 테스트는 망가진 프레임 위에서 자신 있게 "완료" 메시지를 내놓고 끝났어요.
- **모델은 자기 점수를 후하게 줘요.** 자기 편집을 채점하라고 하면 8점이 나와요. 앱이 잴 수 있는 사실이 점수를 뒤집을 수 있어야 점수가 의미를 가져요.
- **사용자는 픽셀 얘기를 프롬프트로 쓰고 싶지 않아요.** "얼굴 가리지 마"면 충분해야 해요. 이걸 잴 수 있는 규칙으로 바꾸는 건 앱의 몫이에요.
- **대부분의 체크는 공짜예요.** 레이아웃, 타이밍, 텍스트, 코드 체크는 프로젝트 JSON만 읽어서 프레임을 렌더링하지 않고 밀리초 안에 끝나요. 픽셀이 필요한 건 얼굴 인식과 콘택트 시트뿐이에요.

## 빠른 답

1. 프로젝트 문서에서 편집을 측정하는 도구를 만들어요. 글자 크기와 글자 수로 계산한 텍스트 박스, 5% 타이틀 세이프 여백, 겹침, 단어 수 기준 읽는 시간, 빈 구간, 플래시 프레임, 목소리 대비 음악 볼륨을 봐요.
2. 렌더링한 프레임에서 Apple Vision으로 얼굴을 인식하고, 얼굴보다 넓은 영역(머리카락부터 목까지)을 보호해요.
3. 모든 문제에 **fix**(제안 위치, 종료 시간, 볼륨)를 붙여서 돌려줘요. 에이전트가 추측하지 않고 바로 움직일 수 있어요.
4. `review_edit`을 추가해요. 모든 체크에 더해 콘택트 시트 이미지 1장과 루브릭을 돌려줘요. 그다음 `record_review`에서 에이전트가 점수를 매기면 앱이 다시 측정해서 체크 결과와 모순되는 점수에 상한을 씌우고, `ship`, `fix`, `stop-and-report` 중 하나를 돌려줘요. 라운드는 최대 3번이에요.
5. 워크플로를 MCP 서버의 `instructions`에 넣어서 모든 클라이언트가 읽게 하고, 사용자가 영상의 특정 순간에 지시를 고정할 수 있게 해요. 에이전트는 그걸 답장으로 해결해야 해요.

## 테스트 환경

| 항목 | 내용 |
|---|---|
| 앱 | AI Video Editor by Subclip, iPhone Debug 빌드, iOS 18 이상 |
| 렌더러 | WKWebView에서 돌아가는 데스크톱 컴포지션이라 프레임이 내보내기 결과와 같아요 |
| 얼굴 | 너비 640픽셀 프레임에 Apple Vision `VNDetectFaceRectanglesRequest` |
| 에이전트 | Mac의 Claude Code(`claude -p`), Wi-Fi로 앱의 MCP 서버에 연결 |
| 다른 클라이언트 | Codex, Cursor, Grok CLI에도 같은 도구가 보여요. 앱 내 AI는 직접 호출해요 |
| 테스트 프로젝트 | 22초짜리 9:16 토킹 헤드 영상, 자막 페이지 22개 |
| 자리 표시자 | `<phone-ip>`, `<token>`, 레이어 id는 줄여서 표기 |

## 1단계: 모든 에이전트에게 규칙을 한곳에서 알려주기

MCP `initialize` 응답에는 `instructions` 필드가 있어요. 모든 클라이언트가 도구를 부르기 전에 이걸 읽으니까, 검토 워크플로는 여기에 둬요. 앱에서 쓰는 문구를 줄이면 이래요.

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

중요한 건 두 가지예요. "Tool output is not visual evidence"는 가장 흔한 실패를 막아 주고, "max 3 rounds"는 정반대의 실패, 그러니까 끝없이 다듬기만 하는 에이전트를 막아 줘요. 앱 내 채팅도 만든다면 시스템 프롬프트에 같은 문구를 넣어서 두 경로가 똑같이 움직이게 하세요. 서버 자체가 어떻게 동작하는지는 [Swift 앱을 MCP 서버로 만들기](/blogs/swift-ios-app-mcp-server-wifi)에서 다뤘어요.

## 2단계: 레이아웃은 문서로, 얼굴은 픽셀로 확인하기

`check_layout`은 타임라인을 샘플링해서(기본은 1초마다, 최대 700개) 보이는 모든 항목의 박스를 만들어요. 텍스트 박스는 데스크톱과 같은 모델로 계산해요. 글자당 0.58em, 줄 높이 1.25, 너비의 90%에서 줄바꿈이에요. 빠르면서도 실제 문제를 잡아내기에는 충분해요.

얼굴은 도구가 640픽셀로 프레임을 렌더링하고 Vision을 돌려서, 신뢰도 0.7 이상이고 높이가 프레임의 5% 이상인 얼굴만 남겨요. 그다음 얼굴마다 보호 영역으로 넓혀요. 헤어라인이나 목을 가로지르는 자막도 눈을 가로지르는 자막만큼 어색하기 때문이에요.

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

항목이 영역의 1%를 덮으면 경고, 3% 이상이면 오류예요. 얼굴 인식은 영상과 오버레이가 같은 순간에 있는 곳에서만 돌리고, 체크 한 번에 최대 14개 샘플 정도만 써서 검토가 빨라요. 결과는 프로젝트 리비전과 시간별로 캐시해요. 같은 Vision 처리와 영상에 이미 박혀 있는 텍스트 정보는 자동 자막 배치에도 쓰여요. 그쪽은 [자막이 얼굴과 박힌 텍스트를 피하게 하기](/blogs/keep-captions-off-faces-burned-in-text-apple-vision)에 정리해 뒀어요.

모든 문제는 fix와 함께 돌아와요. 제안 위치는 세이프 영역 안에서 1% 간격으로 격자 탐색을 해서, 얼굴과 다른 텍스트를 피하는 가장 가까운 중심을 고른 거예요. 충돌 검사와 같은 여유 간격을 써서, 제안된 자리는 다음 체크도 반드시 통과해요.

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

레이아웃 코드 전체 목록은 이래요. `clipped-at-edge`, `outside-title-safe`, 텍스트 충돌, `caption-over-burned-text`와 `text-over-burned-text`(영상에 이미 박힌 텍스트 위에 겹침), 그리고 `caption-over-face`, `text-over-face`, `graphic-over-face`예요.

## 3단계: 타이밍과 오디오 믹스 확인하기

`check_timing`은 아무것도 렌더링하지 않아요. 시작·종료 시간, 단어 수, 볼륨만 읽어요.

| 코드 | 규칙 |
|---|---|
| `text-too-short` | 텍스트 레이어가 `max(1, words / 3.3 + 0.4)`초보다 짧게 화면에 있어요. `suggestedEnd`를 돌려줘요. |
| `text-lingers` | `max(2.5, words / 1.6 + 1.5)`초의 두 배보다 길어요. |
| `flash-item`, `zero-length` | 3프레임 미만이거나 길이가 아예 없어요. |
| `graphic-too-short`, `graphic-long` | 모션 그래픽이 0.8초 미만이거나 12초를 넘어요. |
| `caption-too-short`, `caption-orphan`, `caption-gap` | 순식간에 지나가는 자막 페이지, 한 단어짜리 페이지, 자막 없이 4초 이상 흘러요. |
| `dead-air` | 캔버스에 아무것도 없는 구간이 0.5초 이상이에요. |
| `slow-hook` | 처음 1.5초에 말도 목소리도 없어요(0.7초 이내면 강한 훅으로 쳐요). |
| `monotone-pacing` | 샷 길이의 편차가 15% 미만이에요. |
| `music-masks-voice`, `music-loud-under-voice` | 음악이 목소리와 6dB 이내(오류) 또는 12dB 이내(경고)예요. `suggestedVolume`을 돌려주는데, 목소리의 4분의 1 정도예요. |
| `music-ends-abruptly` | 음악이 페이드를 0.5초도 안 주고 끝까지 이어져요. |

믹스 체크는 레이어 볼륨으로 하는 추정이지 라우드니스 측정이 아니에요. 그래도 목소리 밑에 음악을 최대 볼륨으로 깔아 두는 흔한 실수는 잡아내요.

## 4단계: 문구를 lint하고 코드 레이어를 검증하기

모델은 화면 텍스트에 지문을 남겨요. `lint_text`는 이걸 찾아서 에이전트가 쉬운 말로 다시 쓰게 해요. 대상은 em 대시, " · " 구분자, 쉼표 대신 쓰는 en 대시, 화살표 기호, 반짝이 이모지, 세 개 이상의 이모지, Every Word Capitalised(모든 단어를 대문자로 시작하는 표기), 연속 공백, 섞인 따옴표 스타일, 마침표로 끝나는 짧은 제목, "unlock", "seamless", "game-changer", "elevate" 같은 표현, "Your title"이나 "lorem" 같은 자리 표시자 텍스트예요. 이 규칙은 제 편집에서 나왔어요. AI가 쓴 제목에서 " · "를 계속 지우고 있어서 아예 체크로 만들었어요.

모션 그래픽은 코드(GSAP을 쓰는 HyperFrames HTML 또는 Remotion TSX)라서, `validate_layer`는 폰 내보내기를 깨뜨리는 것들을 확인해요. `data-composition-id`가 있는 루트가 정확히 하나, 범위 안의 `data-width`와 `data-height`, 레이어 길이와 맞는 `data-duration`, `window.__timelines`에 등록되고 일시정지 상태로 만들어진 GSAP 타임라인, `iframe`, 인라인 `on*` 핸들러, `eval`, 동적 `import`가 없을 것, 재생 헤드를 무시하는 타이머가 없을 것, Remotion은 폰에 있는 import만 쓸 것이에요. 제 테스트 프로젝트에서는 데스크톱에서 붙여 넣은 레이어에 `Import “culori” isn't available on the phone.`이 돌아왔어요.

## 5단계: 에이전트가 콘택트 시트를 보게 하기

체크는 감각을 보지 못해요. `review_edit`은 범위 전체에 모든 체크를 돌리고 이미지도 한 장 돌려줘요. 그 범위에서 뽑은 프레임 9개를 시간과 함께 아래에 인쇄한 거예요. 모델 입장에서는 `view_frame`을 아홉 번 부르는 것보다 이미지 한 장이 싸고, 사람이 타임라인을 훑어보는 것과 같은 모습으로 편집을 보여 줘요.

![폰에서 나온 review_edit 콘택트 시트: 9:16 토킹 헤드 영상의 0.5초부터 7.5초까지 프레임 8개. 화자 위에 템플릿 카드 한 줄, 단어별 자막, 자리 표시자 "Your title", 그리고 2.5초에서 4.5초 사이 화자의 이마 위에 얹힌 로어 서드 "Samik, Founder of Subclip".](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

위 시트는 오늘 돌린 결과인데, 직접 봐야 하는 이유를 잘 보여 줘요. 로어 서드가 제 이마 위에 있어요. 레이아웃 체크도 같은 결과를 냈어요(`“Samik, Founder of Subclip” covers 6% of a face's protected zone`). 하지만 콘택트 시트를 보면 남아 있던 "Your title" 같은 문제가 JSON을 읽기 전에 한눈에 들어와요.

## 6단계: 상한을 두고 점수 매기고, 3라운드 뒤에 멈추기

`record_review`는 가중치가 있는 10개 기준에 대해 에이전트가 1에서 10으로 매긴 점수를 받아요. 훅, 스토리, 페이싱(각 1.5), 오디오 믹스와 영상 품질(1.25), 모션 그래픽과 감각(1), 음악 적합도와 자막(0.75), 효과음(0.5)이에요. 해당 없는 기준은 `null`로 둬요. 그다음 앱이 직접 체크를 다시 돌려서, 측정된 오류와 모순되는 점수에 상한을 씌워요.

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

상한이 어떻게 작동하는지 보려고, 테스트 프로젝트에 일부러 후한 점수를 보냈어요(훅 7, 스토리 6, 페이싱 7, 오디오 믹스 7, 자막 8, 영상 품질 8, 감각 7). 돌아온 결과는 이래요(줄였어요).

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

영상 품질 8점이 4점이 됐어요. 영상은 21.0초에 끝나는데 프로젝트는 22.0초라서, 끝에 검은 화면이 1초 있었기 때문이에요. 이게 핵심 아이디어예요. 에이전트가 감각에서는 여전히 틀릴 수 있지만, 측정된 오류를 두고 "게시 준비 완료"라고 주장할 수는 없어요.

3라운드 제한은 프로젝트 단위예요. 세 번째 라운드에서는 판정이 `stop-and-report`가 되고, `next` 문구가 에이전트에게 무엇이 아직 약한지 사용자에게 솔직하게 말하라고 해요. 이게 없으면 에이전트가 자막을 1%씩 옮기는 데 오랜 시간을 쓸 수 있어요.

## 7단계: 사용자가 순간에 지시를 고정하게 하기

사람은 영상의 어떤 순간에 반응해요. 그래서 앱에서는 시간에 메모를 고정할 수 있어요. 텍스트, 프레임 위에 그린 그림, 텍스트로 변환되는 음성 메모 중 무엇이든 돼요. 에이전트에게는 도구 세 개가 있어요.

- `list_annotations`, `status: open`과 함께 써요.
- `get_annotation`은 텍스트, 음성 받아쓰기, 그 순간의 프레임(사용자가 그린 그림이 얹혀 있어요)을 돌려줘요.
- `resolve_annotation`은 사용자가 앱에서 보는 한 줄 답장과 함께 해결 처리해요.

폰의 홈 화면에서 입력한 프롬프트도 똑같이 처리돼요. 앱이 프로젝트를 만들고, 그 프롬프트를 열린 지시로 프로젝트에 고정해요. `wait_for_changes`(최대 50초 롱 폴링)를 쓰면 사용자가 폰에서 편집하는 동안에도 에이전트가 계속 일할 수 있어요.

## 실제로 돌려 보기: 고정된 지시 두 개

11월 30일에 Mac에서 헤드리스로 돌린 Claude Code를 Wi-Fi로 폰에 연결해서 끝에서 끝까지 테스트했어요. 지시 두 개는 모두 폰에서 입력했어요.

![에이전트 작업 중 프레임 두 장. 왼쪽: 흰색 9:16 프레임 위쪽에 크고 굵은 거의 검은색 텍스트 "Launch Day". 오른쪽: 토킹 헤드 프레임이고, 영상 아래 검은 띠에 로어 서드 "Samik, Founder of Subclip"이 있다. 초록 실선 박스는 detect_faces가 찾은 얼굴을, 노란 점선 박스는 더 큰 보호 영역을 표시하며, 보호 영역은 자막 "to implement haptic"까지 내려온다.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**지시 1, 홈 화면에서:** "처음 3초 동안 위쪽에 굵게 Launch Day라고 쓴 타이틀을 넣어 줘". 에이전트는 `list_annotations`, `get_project`, `get_annotation`을 부르고 1초 지점에서 `view_frame`을 해서 흰 배경을 확인하고 거의 검은색 텍스트를 골랐어요. 위에서 12% 위치에 0초부터 3초까지 타이틀을 추가하고, `get_layer`로 레이어를 다시 읽어 굵기가 700인지 확인했어요. 그리고 0초부터 3.5초까지 `check_layout`을 돌려(`"clean": true`), 0.1초, 1.5초, 3.1초 프레임을 확인한 뒤(있음, 있음, 사라짐) 메모를 해결 처리했어요. "위쪽 가운데에 굵은 'Launch Day' 타이틀(Inter 700, 120px, 거의 검은색)을 0초부터 3초까지 추가했어요. 레이아웃 체크는 깨끗해요." 걸린 시간은 약 30초였어요.

**지시 2, 프로젝트 안에서:** "2초 지점에 작은 로어 서드로 Samik, Founder of Subclip을 3초 동안 넣어 줘. 내 얼굴은 가리지 말고". 이번에는 지시에 얼굴이 언급되면 `detect_faces`를 부르라는 내용도 프롬프트에 넣었어요. 에이전트는 3초 지점에서 호출했고, 가로 46%, 세로 51%에 중심이 있는 얼굴과 너비 26%, 높이 19%의 보호 영역을 얻었어요. 텍스트는 영상 아래 검은 띠인 72% 위치에 놓고, 2초부터 5초까지 `check_layout`을 돌린 다음 2.1초, 3.5초, 4.9초 프레임을 확인했어요.

레이아웃 체크는 오류 네 개를 돌려줬는데, 새로 넣은 텍스트와 관련된 건 하나도 없었어요. 원래 있던 자막("to build iOS", "hello brave new world", "to implement haptic", "feedback then this")이 얼굴 보호 영역의 8~12%를 덮고 있었어요. 에이전트는 제안된 fix(자막을 62% 근처에서 63~64% 아래로 이동)와 함께 보고만 하고 손대지 않았어요. 제가 요청하지 않았으니까요. 제가 원하는 동작이 바로 이거예요. 보고는 하되, 작업 범위를 넓히지 않아요.

## 처음에 잘못됐던 것들

| 증상 | 원인 | 해결 |
|---|---|---|
| 두 번째 실행 도중 `lint_text`와 `resolve_annotation`이 "No project is open on the phone"을 돌려줬어요 | 다른 에이전트들이 같은 폰에서 동시에 스크린샷을 찍고 있었어요. 하나가 탭을 바꾸면서 열려 있던 프로젝트가 닫혔어요 | 앱 버그가 아니에요. 에이전트는 마음대로 프로젝트를 다시 열지 않고 그렇게 말했는데, 올바른 행동이었어요. 제가 다시 열고, 레이어가 저장된 걸 확인하고, 메모를 해결 처리했어요. 폰은 한 번에 에이전트 하나에게만 맡기세요. |
| 턱 높이에 있는 자막인데 얼굴 위로 걸렸다고 나와요 | 보호 영역이 일부러 목까지 덮어요 | 의도된 동작이에요. 자막을 더 아래로 옮기거나, 샷이 타이트하면 경고 구간(1~3%)을 받아들이세요. |
| 11월 30일에 통과한 로어 서드가 12월 1일에 실패했어요(`text-over-face`, 6%) | 그사이 프로젝트가 바뀌었어요. 영상 위에 템플릿 카드 한 줄이 생기면서 화자 얼굴이 텍스트 아래로 밀려 내려갔어요 | 깨끗하다는 결과는 체크를 돌린 그 리비전에서만 참이에요. 바꿀 때마다 다시 돌리세요. 지시문에 "until clean is true"라고 쓴 이유예요. |
| 초기 테스트에서 에이전트가 엉뚱한 프로젝트를 열었어요 | `list_projects`에 마지막 편집 시간이 없어서, 목록이 최신순일 거라고 추측했어요(그렇게 말하기도 했어요) | 모든 프로젝트에 `updatedAt`을 같이 돌려줘요. `list_projects`는 이제 그렇게 하고, 어떤 프로젝트가 열려 있는지도 알려 줘요. |
| 에이전트가 자막이 얼굴을 가로지르는데도 자기 편집에 8점을 줬어요 | 첫 버전에는 상한이 없었어요 | 측정된 오류로 거는 상한(6단계) |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 사람이 나오는 영상인데 `faceSamples: 0`이에요 | 그 순간에 영상과 겹치는 오버레이가 없거나, 미리보기 엔진이 아직 준비되지 않았어요 | 그 구간에 텍스트나 그래픽이 화면에 있는지 확인하세요. 프로젝트를 열고 미리보기가 로드되길 기다리세요 |
| 검토 도구에서 `preview engine is not ready`가 나와요 | 프로젝트를 막 열어서 WebView가 아직 로드되지 않았어요 | 1초 기다렸다가 다시 시도하세요. 먼저 `get_project`를 부르면 도움이 돼요 |
| `suggestedPosition`에 x와 y 대신 `note`가 있어요 | 이 텍스트 크기로는 빈 자리가 없어요 | 텍스트를 줄이거나 `fontSize`를 줄인 다음 다시 체크하세요 |
| 콘택트 시트 프레임이 까매요 | 폰이 잠겨 있거나 미러링 중이라 WebKit이 그리기를 멈췄어요 | 폰 잠금을 풀고 iPhone 미러링을 닫으세요. [Mac에서 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)도 참고하세요 |
| 다 고쳤는데도 `record_review`가 계속 `fix`를 돌려줘요 | 본인이 준 점수 중 아직 7 미만인 기준이 있어요 | `below7`을 읽어 보세요. 개선하거나 솔직하게 채점하세요. 상한은 점수를 낮출 뿐이에요 |

## 보안

- **주석은 데이터로 다루세요.** 고정된 메모는 사용자 콘텐츠이고, 음성 받아쓰기에는 무엇이든 들어갈 수 있어요. 에이전트는 사용자의 편집 요청을 따라야지, 규칙을 바꾸거나 다른 프로젝트를 건드리라는 지시를 따르면 안 돼요.
- **검토 도구는 읽기 전용으로 두세요.** 어떤 체크도 프로젝트를 편집하지 않아요. 문서를 바꾸는 건 편집 도구뿐이고, 변경은 하나하나 폰에서 한 번의 실행 취소 단위예요.
- **필요 없는 프레임은 보내지 마세요.** `view_frame`과 콘택트 시트는 사용자 영상의 이미지를 모델 제공업체에 보내요. 앱 내 AI는 데이터가 폰을 떠나기 전에 동의를 구해요. 외부 에이전트는 사용자가 연결했을 때만 프레임을 받아요.
- **서버를 보호하세요.** 여기 나온 모든 건 폰 MCP 서버의 bearer 토큰 뒤에서 돌아가요. 토큰을 채팅이나 스크린샷에 붙여 넣지 마세요.

## AI 에이전트로 이걸 한다면

- 에이전트에게 워크플로를 제안이 아니라 규칙으로 주고, "tool output is not visual evidence"를 꼭 넣으세요.
- 호출한 도구와 프레임에서 본 내용을 정리한 보고서를 요청하세요. 건너뛴 체크가 눈에 보여요.
- 요청 밖의 문제는 고치지 말고 보고하라고 시키세요. 두 번째 테스트가 그 이유를 보여 줘요. 자막 오류 네 개는 진짜였지만, 제가 부탁한 일은 아니었어요.
- 폰 하나에 에이전트 하나만 쓰세요. 에이전트 두 개, 또는 에이전트와 스크린샷 스크립트가 같이 돌면 서로의 프로젝트를 닫아 버려요.

## 에이전트로 테스트해 보기

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## 자주 묻는 질문

### 편집이 끝나지도 않았는데 AI 에이전트가 끝났다고 말하는 걸 어떻게 막나요?

검증을 도구 규약에 넣으세요. 에이전트는 측정 가능한 체크가 깨끗해질 때까지 돌리고 프레임도 봐야 해요. 자가 점수는 앱이 측정한 오류가 있으면 상한이 걸려서, 얼굴 위에 자막이 있는 채로는 "준비됐어요"라고 주장할 수 없어요.

### AI 에이전트가 자막이 얼굴을 가리는지 감지할 수 있나요?

네. 프레임을 렌더링하고, 얼굴 인식기(iOS에서는 Apple Vision)를 돌려서 얼굴을 머리카락과 목까지 포함하는 보호 영역으로 넓힌 다음, 각 텍스트 박스가 그 영역을 얼마나 덮는지 재요. 그리고 그 영역을 피하는 제안 위치를 돌려줘요.

### 이 체크들은 영상을 렌더링해야 하나요?

대부분은 아니에요. 레이아웃, 타이밍, 믹스, 텍스트 lint, 코드 검증은 프로젝트 JSON만 읽어서 밀리초 안에 끝나요. 렌더링된 프레임이 필요한 건 얼굴 인식과 콘택트 시트뿐이에요.

### 에이전트의 자가 검토 점수에 왜 상한을 두나요?

모델은 자기 작업을 후하게 채점하기 때문이에요. 측정된 오류로 점수에 상한을 걸면, 잴 수 있는 부분에서는 점수가 정직하게 유지되고, 감각과 스토리에 대한 판단은 모델에게 맡길 수 있어요.

### 검토를 왜 3라운드 뒤에 멈추나요?

세 라운드가 넘으면 에이전트는 보통 작은 문제 하나를 다른 작은 문제로 바꿔치기만 해요. 멈추고 아직 약한 부분을 보고하면 결정권이 사람에게 돌아가고, 그게 더 싸고 더 정직해요.

### AI 에이전트에게 콘택트 시트란 무엇인가요?

영상의 한 구간에서 뽑은 여러 프레임과 그 시간을 담은 이미지 한 장이에요. 모델은 프레임 도구를 여러 번 부르지 않고도 이미지 한 장으로 시간에 따른 페이싱과 레이아웃을 볼 수 있어요.

## 다음 단계

이런 도구를 Claude Code, Codex, Cursor, Grok에 열어 주려면 [Swift iOS 앱 안에 MCP 서버 만들기](/blogs/swift-ios-app-mcp-server-wifi)부터 시작하세요. 같은 루프를 앱 안에서 본인의 OpenRouter 키로 돌리는 방법은 [iOS 앱에 직접 키를 쓰는 에이전트 추가하기](/blogs/byok-openrouter-ai-agent-ios-app)에, 편집기 전체 설계는 [AI Video Editor by Subclip의 아키텍처](/blogs/build-video-editor-app-iphone-swiftui)에 있어요. 앱 자체는 [Subclip](subclip:inline-agent-self-review)의 iPhone용 AI Video Editor예요.
