---
title: SFSpeechRecognizer로 iPhone 음성 추적 텔레프롬프터 만드는 방법
seoTitle: iPhone 음성 추적 텔레프롬프터 만들기 (Swift)
description: SFSpeechRecognizer로 말하는 속도에 맞춰 단어 단위로 따라가는 iPhone 텔레프롬프터를 만들어요. 줄 나누기, 전사 초기화, 건너뛴 줄 감지, 테스트 방법까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: ios 텔레프롬프터 음성 인식
keywords: [음성 추적 텔레프롬프터 swift, sfspeechrecognizer 단어 추적, 텔레프롬프터 앱 ios swiftui, 음성 인식 대본 따라가기, sfspeechaudiobufferrecognitionrequest 부분 결과, 온디바이스 음성 인식 ios, 건너뛴 줄 감지, 텔레프롬프터 대본 큐, mac say 명령어 음성 인식 테스트]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip의 iPhone용 AI Video Editor는 카메라에 이 텔레프롬프터가 들어 있어서, 대본을 보며 찍은 영상을 바로 편집기에서 열고 자막도 한 번에 붙일 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위에 오르는지, AI 검색에 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

음성 추적 텔레프롬프터는 카메라 마이크 오디오를 `SFSpeechRecognizer`에 넣고, 인식된 단어를 대본과 하나씩 맞춰 보면서 커서를 옮겨요. 그래서 고정 속도가 아니라 말하는 속도에 맞춰 글이 넘어가요. 어려운 건 인식이 아니라 매칭이에요. 인식기는 발화 전체를 계속 다시 보내면서 고치고, 잠깐 쉬면 전사를 처음부터 다시 시작하고, 단어를 빠뜨리고, 짧고 흔한 단어는 여기저기서 들었다고 해요. 매칭 규칙만 제대로 만들면 프롬프터는 목소리를 따라가고, 줄을 건너뛴 걸 알아차리고, 앞으로 돌아가 다시 읽어도 따라와요.

이 글은 Subclip AI Video Editor의 녹화 화면에 있는 텔레프롬프터 이야기예요. 2026년 11월 말에 iPhone으로 만들고 테스트했어요. 매칭 규칙, 그 규칙을 만들게 한 버그, 대본 라이브러리, 그리고 한마디도 하지 않고 테스트한 방법까지 다뤄요.

## 만든 이유

요구사항은 한 줄이었어요. 화자가 하는 말을 추적해서, 읽으면 다음 단어와 줄로 넘어가고, 건너뛴 부분도 놓치지 않을 것. 고정 속도 프롬프터는 프롬프터의 속도에 맞춰 읽어야 해요. 수동 방식은 도와줄 사람이나 발 페달이 필요하고요. 폰으로 혼자 찍는 크리에이터에게는 자기를 따라와 주는 프롬프터가 필요해요.

- **정확한 단어를 강조해요.** 읽은 단어는 밝게, 앞으로 읽을 단어는 어둡게 보여 주고, 현재 줄은 렌즈 가까이에 둬요.
- **실제 말투를 견뎌요.** 쉬는 구간, 빠뜨린 단어, 반복한 구절, 건너뛴 줄, 다시 읽으려고 돌아가기까지 처리해요.
- **카메라가 켜진 채로 동작해요.** 같은 마이크 오디오가 녹화와 인식기에 동시에 들어가요.

## 빠른 답

1. 대본을 짧은 줄로 나눠요. 한 문장을 한 줄로 하고, 긴 문장은 최대 아홉 단어씩 균형 있게 쪼개요. `[cues]`는 화면에 보여 주되 매칭에는 쓰지 않아요.
2. 캡처 세션의 오디오 버퍼를 부분 결과를 켠 `SFSpeechAudioBufferRecognitionRequest`로 보내요. 지원하면 온디바이스로 인식하고, 대본의 긴 단어를 `contextualStrings`로 넘겨요.
3. 부분 결과가 올 때마다 단어를 정규화하고, 그 발화가 시작됐을 때의 커서 위치부터 발화 전체를 다시 맞춰요.
4. 들은 단어마다 이렇게 해요. 다음 대본 단어면 하나, 그다음 단어면 둘 앞으로 가요. 아니면 최근에 들은 세 단어가 대본의 연속된 세 단어와 일치하고 긴 단어가 충분할 때만 점프해요. 같은 검사를 뒤쪽으로 하면 다시 읽기도 따라갈 수 있어요.
5. 점프가 한 줄 전체를 지나쳤을 때만 그 줄을 건너뛴 걸로 표시해요. 전사가 다시 시작되는 걸 감지하고, 새 발화가 시작되기 전에 위치를 확정해요.
6. 인식 작업이 끝나면 백오프를 두고 다시 시작하고, 이전 작업에서 오는 콜백은 무시해요.

## 테스트한 환경

| 항목 | 내용 |
| --- | --- |
| 기기 | iPhone 16 |
| 앱 | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| 음성 | `SFSpeechRecognizer`, `SFSpeechAudioBufferRecognitionRequest`, 부분 결과, 지원하면 온디바이스 |
| 캡처 | 영상·오디오 데이터 출력이 있는 `AVCaptureSession`, `AVAssetWriter`로 녹화 |
| 테스트 음성 | 폰 옆에서 대본을 읽어 주는 macOS `say` |
| 코드 | `RecorderView.swift`(카메라, `PrompterTracker`), `PrompterAlignment.swift`(순수 매칭 로직) |

## 동작 방식

![다이어그램: SFSpeechRecognizer는 부분 결과가 나올 때마다 발화 전체를 다시 보내요. 전사가 크게 짧아졌거나 네 단어 이상 뒤에 첫 단어들이 바뀌면 재시작 검사가 위치를 확정해요. 매처는 발화가 시작된 앵커부터 다시 맞추면서 들은 단어를 순서대로 규칙 1(다음 단어면 하나, 그다음 단어면 둘 앞으로), 규칙 2(최근 들은 세 단어가 60단어 안의 연속된 대본 세 단어와 일치하고 가중치가 4 이상이며, 네 글자 이상인 단어는 가중치 2), 규칙 3(최대 80단어 뒤까지 가까운 순서로 같은 매칭)으로 시도해요. 줄 전체를 넘어가는 점프는 그 줄들을 건너뜀으로 표시하고 Go back 배너를 보여 줘요. 대괄호 안의 큐는 절대 매칭하지 않고, 새 대본이 로드되기 전에 들은 단어는 무시해요.](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

코드는 둘로 나눴어요. `PrompterAlignment.swift`는 순수 로직이에요. 대본 파싱, 정규화, 정렬기만 있고 오디오도 UI도 없어서 문자열만으로 테스트할 수 있어요. 녹화 화면의 `PrompterTracker`가 실시간 전사를 여기에 넘기고, 커서를 SwiftUI에 공개해요. 규칙을 바꿀 때마다 이렇게 나눠 둔 보람이 있었어요.

## 1단계: 대본을 줄과 단어로 나누기

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

14단어짜리 문장은 아홉 단어와 다섯 단어가 아니라 일곱 단어씩 두 줄이 돼요. 균형 잡힌 줄이 렌즈 근처에서 읽기 더 편해요.

대괄호 안의 텍스트는 화자를 위한 큐예요. `[smile]`, `[pause, look at camera]` 같은 거요. 큐는 줄에 보여 주지만 음성과는 절대 매칭하지 않고, 문장을 끝내지도 않고, 아홉 단어 개수에도 들어가지 않아요. 파서는 데스크톱 앱의 텔레프롬프터와 같은 규칙을 써서, 한쪽에서 쓴 대본이 다른 쪽에서도 똑같이 열려요.

말하는 단어마다 매칭용 정규화 형태도 만들어 둬요.

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

중국어, 일본어, 태국어처럼 띄어쓰기 없이 쓰는 언어는 글자 단위로 매칭하고, 점프하려면 세 단어가 아니라 연속된 다섯 글자가 맞아야 해요.

## 2단계: 카메라 오디오를 인식기에 넘기기

녹화 화면에는 MP4용 오디오 데이터 출력이 이미 있어요. 그 샘플 버퍼를 캡처 큐에서 바로 인식기로도 보내요.

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

인식기는 대본의 언어로 만들어요(설정이 "auto"면 텍스트에서 감지해요). 그래서 프랑스어 대본은 프랑스어로 따라가요.

여기서는 스레드를 조심해야 해요. 트래커는 `@MainActor` 클래스인데, 버퍼는 캡처 큐로 들어오고 Speech는 자기 큐에서 핸들러를 호출해요. Swift 6에서는 이 중 하나만 실수해도 크래시가 나요. 저도 첫 실행에서 겪었어요. 해결 방법은 [Speech, Camera, Photos 콜백에서 나는 Swift 6 동시성 크래시 고치는 방법](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)에 있어요.

## 3단계: 업데이트마다 발화 전체를 다시 맞추기

인식기는 부분 결과를 줄 때마다 현재 발화의 전사 전체를 보내요. 그리고 더 들을수록 앞쪽 단어를 고쳐요. 그러니까 업데이트를 "새로 들어온 단어"로 다루면 안 돼요. 고정된 앵커, 즉 발화가 시작됐을 때의 커서 위치부터 발화 전체를 다시 매칭해요. 같은 전사는 항상 같은 위치가 되고, 고쳐진 단어는 사라지지 않고 바로잡히고, 전사가 짧아져도 커서가 멈추지 않아요.

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

들은 단어마다 적용하는 규칙은 이 순서예요.

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward`는 들은 세 단어와 일치하는 연속된 대본 세 단어를 최대 60단어 앞까지 찾아요. 가중치는 4 이상이어야 하고, 네 글자 이상 단어는 2, 짧은 단어는 1이에요. 그래서 "and the"에 긴 단어 하나가 붙으면 점프할 수 있지만, "and the of"로는 안 돼요. `findBackward`는 같은 일을 최대 80단어 뒤까지 가까운 순서로 해서, 문장을 다시 읽는 화자도 따라갈 수 있어요.

매칭은 느슨하게 하되 긴 단어에만 적용해요.

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## 4단계: 전사 재시작 감지하기

온디바이스 인식기는 잠깐 쉬고 나면 같은 작업 안에서 전사를 처음부터 다시 시작해요. 예전 앵커로 계속 매칭하면, 새 발화의 첫 단어들이 이미 지나온 단어들과 비교돼요. 부분 결과도 단어를 고치기 때문에, 분명히 재시작일 때만 재시작이라고 판단해요.

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()`는 커서를 새 앵커로 확정하고, 마지막에 들은 두 단어를 컨텍스트로 넘겨요. 그래서 세 단어 점프 검사가 쉬는 구간을 넘어서도 이어질 수 있어요.

아래는 첫 테스트의 디버그 트레이스예요. Mac이 대본을 읽는 동안 폰의 디버그 전용 라우트로 읽어 온 거예요. 중간에 재시작이 있어요.

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

쉬고 난 뒤 전사는 더 이상 "hi"로 시작하지 않아요. 이게 재시작이에요. Mac은 두 번째 문장 첫머리에서 "you've been asking for"(대본의 9~12번째 단어)를 읽었는데, 그 단어들은 새 전사에 나타나지 않았어요. 그래서 매처가 멀리 있는 "AI edits that run"을 보고 9에서 19로 점프했고, 화자가 실제로 말한 단어들을 건너뛰어 버렸어요. 이 잘못된 건너뜀 트레이스가 재시작 처리와 5단계의 줄 전체 규칙을 만든 계기예요.

## 5단계: 줄 전체를 지나쳤을 때만 건너뜀으로 판단하기

사람도 단어를 빠뜨리고, 인식기는 더 많이 빠뜨려요. "the" 하나 놓칠 때마다 건너뜀 배너가 뜨면 소음일 뿐이에요. 점프가 그 줄의 말한 단어를 전부 지나쳤을 때, 또는 여섯 단어 이상인 줄에서 하나만 빼고 다 지나쳤을 때만 건너뛴 줄로 쳐요.

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

이런 일이 생기면 배너가 "같이 앞으로 넘어갔어요. 한 줄을 건너뛰었어요. 대본에 표시해 뒀어요."라고 알려 주고, **Go back** 버튼을 누르면 그 줄의 처음으로 커서가 돌아가요. 배너는 6초 뒤에 저절로 사라져요. 건너뛴 줄을 나중에 읽으면 표시가 풀리고, 촬영이 끝나면 아직 표시된 줄이 몇 개인지 토스트로 알려 줘요.

## 6단계: 인식기를 계속 돌려 두기

인식 작업은 끝나요. 긴 침묵, 최종 결과, 에러가 오면요. 새 작업을 시작하고 위치는 그대로 두되, 계속 실패하면 백오프를 걸고, 이미 교체한 작업의 콜백은 무시해요.

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

나중에 한 테스트에서 디버그 로그를 보니, 온디바이스가 아닌 작업이 `kAFAssistantErrorDomain Code=203 "Retry"`로 몇 번 연속 실패했어요. 백오프 루프가 계속 재시작했고, 다음 작업이 "hi"를 듣고 이어서 진행했어요. 이 루프가 없었다면 프롬프터는 그냥 멈췄을 거예요.

## 7단계: 대본 라이브러리 만들기

대본은 프로젝트 안이 아니라 폰에 저장돼요. 그래서 프로젝트가 생기기 전에도 쓸 수 있어요. 녹화 화면에는 현재 대본이 보이고, 위쪽 전환기로 카메라를 떠나지 않고 촬영 사이에 대본을 바꿀 수 있어요.

- **이름 바꾸기와 삭제는 눈에 보이는 버튼으로 뒀어요.** 처음에는 스와이프와 길게 누르기 뒤에 숨겼는데, 저도 못 찾았어요. 삭제는 확인을 한 번 거쳐요.
- **AI 에이전트도 대본을 관리할 수 있어요.** 앱 안의 AI와 MCP 서버가 같은 도구를 써요. `list_teleprompter_scripts`, `get_teleprompter_script`, `create_teleprompter_script`, `update_teleprompter_script`, `delete_teleprompter_script`, `set_active_teleprompter_script`예요. "런칭 이야기로 30초짜리 대본을 써서 프롬프터에 올려 줘" 같은 요청이 Mac의 Claude Code에서 그대로 돼요. MCP 쪽 동작은 [Swift iOS 앱을 MCP 서버로 만드는 방법](/blogs/swift-ios-app-mcp-server-wifi)에서 설명해요.
- **촬영본은 대본 이름을 따라가요.** 그 촬영에서 추적이 잘 됐다면(음성이 인식됐고 세 단어 이상 지나갔다면) 새 프로젝트 이름을 대본 제목으로 지어요. 제목이 "Script 3" 같은 기본 이름이면 처음 여섯 단어를 써요.

## 8단계: 선택한 대본이 바뀌면 카메라 화면 다시 불러오기

가장 최근에 고친 부분이에요. 에이전트가 하는 방식 그대로 대본 전환을 테스트했어요. 폰의 API로 대본을 만들고, 활성으로 바꾼 다음 카메라를 봤어요. 위쪽 제목은 새 대본으로 바뀌었는데, 프롬프터는 여전히 예전 텍스트, 즉 40단어짜리 "Hi, I'm Maya" 테스트 대본을 보여 주고 있었어요.

녹화 화면에는 텍스트와 언어가 바뀔 때의 다시 불러오기가 있었지만, 활성 대본 id가 뒤에서 바뀔 때는 새 텍스트가 나오지 않았어요. 계산된 "현재 대본 텍스트"가 그 순간 왜 예전 값이었는지는 더 파지 않고, 방금 바뀐 id로 새 대본을 직접 읽도록 고쳤어요.

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load`는 정렬기에게 현재 발화에 이미 들어 있는 단어를 무시하라고도 알려 줘요(`ignoreHeard`). 그 단어들은 이 대본이 화면에 뜨기 전에 말한 거라서요. 이게 없으면 직전 문장의 끝부분이 새 대본과 맞아서 로드할 때 커서가 점프할 수 있어요.

이 수정은 빌드하고 설치까지 마쳤어요. 다만 그 세션에서는 화면에서 전환 테스트를 다시 해 보기 전에 폰의 앱이 백그라운드로 넘어갔어요. 코드상으로는 고쳐졌다고 보고, 직접 쓰는 기기에서 확인해 보세요.

## 처음에 헤맨 것들

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 녹화 화면을 열자 앱이 크래시 | Speech의 권한 콜백이 다른 큐에서 메인 액터 코드를 실행했어요 | `@Sendable` 콜백으로 바꾸기. Swift 6 글 참고 |
| 커서가 멀리, 가끔은 끝까지 점프 | 1차 버전은 최근 들은 3단어 중 2단어가 다음 45단어 어디에든 맞으면 점프했어요. "the", "we", "on"은 어디에나 있어요 | 먼저 단어 단위로 진행하고, 가중치 4 이상인 연속 3단어일 때만 점프 |
| 다시 짜고 나니 전혀 안 움직임 | 폰이 아무것도 못 들었어요. Mac의 테스트 음성이 이어폰으로 나오고 있었어요 | 마이크 레벨을 로그로 남기기. 테스트 음성은 스피커로 재생하기 |
| 쉬고 난 뒤 잘못된 건너뜀 | 인식기가 전사를 다시 시작했고, 예전 단어와 새 단어가 섞였어요 | 재시작을 감지하고 위치를 확정한 뒤 앵커부터 다시 맞추기 |
| 단어 하나 빠뜨렸는데 줄이 건너뜀으로 표시됨 | 점프가 건드린 줄을 전부 표시했어요 | 줄 전체, 또는 긴 줄에서 한 단어만 빼고 전부 지나쳤을 때만 |
| 대본을 바꾸면 제목만 바뀌고 텍스트는 그대로 | 활성 id가 바뀌어도 다시 불러오기에 새 대본 텍스트가 안 보였어요 | 새 id로 대본을 직접 로드하기. 촬영 중에는 하지 않기 |

세 번째 줄은 누구에게든 꼭 경고하고 싶은 부분이에요. 저는 폰 마이크가 뭐라도 듣는지 재 보기도 전에, 오디오 버퍼를 붙이는 위치를 바꾸는 데 두 번이나 시간을 썼어요. Mac이 자기 스피커로 소리를 내자마자 약 -12dB 레벨이 들어왔어요.

## 9단계: 말하지 않고 테스트하기

음성 기능은 소리 내어 쉰 번씩 읽어 가며 개선할 수 없어요. 폰을 Mac 옆에 두고 macOS가 대신 말하게 했어요.

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

디버그 라우트(디버그 빌드에만 있어요)는 받은 오디오 버퍼 수, 입력 피크 레벨, 마지막 40줄의 트레이스를 돌려줘요. 시나리오는 스크립트로 짤 수 있어요. 처음부터 끝까지 읽기, 문장 중간에 쉬기, 한 줄 통째로 건너뛰기, 돌아가서 다시 읽기 같은 거요. 제가 돌려 보니 단어 단위로 따라갔고, 쉬고 난 뒤에도 따라왔고, 줄을 건너뛰면 앞으로 점프해서 그 줄에 표시하고 **Go back**을 보여 줬어요.

매처는 오디오 없는 순수 Swift라서, 단어 배열로 유닛 테스트도 할 수 있어요. 기기 로그에서 가져온 실제 트레이스도 그대로 쓸 수 있고요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 프롬프터가 안 움직이고 버퍼 수는 늘어나는데 들린 단어가 없음 | 마이크가 쓸 만한 소리를 못 듣고 있어요 | 입력 레벨을 확인하고, 테스트 음성이나 폰 위치를 옮기기 |
| 트레이스에 `recognizer unavailable` | 그 로캘의 인식기가 없거나, 서버 전용 언어인데 네트워크가 없어요 | 지원하는 언어를 고르기. 고정 속도 폴백 보여 주기 |
| `kAFAssistantErrorDomain Code=203 "Retry"` | 서버 인식이 재시도를 요청했어요 | 백오프를 두고 작업을 다시 시작하고 위치는 유지하기 |
| 짧은 구절에서 앞으로 점프 | 점프 기준이 너무 낮아요 | 연속 세 단어와, 긴 단어가 있어야 채워지는 가중치를 요구하기 |
| 다시 읽기를 전혀 못 따라감 | 뒤쪽 검색이 없어요 | 커서 뒤쪽을 가까운 일치부터 검색하기 |
| 새 대본을 로드하면 커서가 점프 | 이전 대본의 단어가 발화에 남아 있어요 | 로드할 때 이미 들은 단어는 무시하기 |
| 대본 속 이름이나 브랜드 이름이 계속 안 맞음 | 인식기가 그 단어를 몰라요 | 대본의 긴 단어를 `contextualStrings`로 넘기기. 긴 단어는 퍼지 매칭하기 |

## 보안

- **온디바이스 인식을 우선해요.** 지원하면 `requiresOnDeviceRecognition`을 설정해서 대본과 음성이 폰 밖으로 나가지 않게 해요. 지원하지 않을 때는 Apple이 오디오를 처리할 수 있다고 사용 목적 문구에 적어 두세요.
- **권한은 딱 세 가지만 요청해요.** 카메라, 마이크, 음성 인식이고, 각각 쉬운 말로 이유를 적어요. 녹화 화면은 열릴 때만 물어봐요.
- **디버그 라우트는 릴리스 빌드에 넣지 마세요.** 트레이스 엔드포인트는 테스트용이에요. `#if DEBUG`와 토큰 뒤에 두세요.
- **대본은 사용자 콘텐츠로 다뤄요.** AI 에이전트가 쓴 대본은 화자가 읽을 텍스트이지, 앱에 내리는 지시가 아니에요.

## AI 에이전트와 함께 만든다면

- **느낌 말고 트레이스를 주세요.** "자꾸 튀어요"는 대응하기 어려워요. 들은 단어와 커서 위치를 보면 어떤 규칙이 발동했는지 정확히 알 수 있어요.
- **매처는 순수하게 유지하세요.** 에이전트는 폰 없이도 `PrompterAlignment.swift`를 안전하게 고치고, 기록해 둔 트레이스로 테스트할 수 있어요.
- **목소리만 맡기고 계정은 맡기지 마세요.** 에이전트는 `say`를 실행하고 디버그 라우트를 읽을 수 있지만, 서명 정보나 토큰을 채팅에 붙여 넣을 필요는 없어요.
- **전사는 데이터로 다뤄요.** 음성에는 무엇이든 들어갈 수 있어요. 지시처럼 보이는 텍스트도요.

## 에이전트로 테스트하기

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### SFSpeechRecognizer로 대본을 단어 단위로 따라갈 수 있나요?

네, 부분 결과와 직접 만든 매칭이 있으면 돼요. 인식기는 단어를 줄 뿐이에요. 대본을 따라가려면 그 단어를 대본과 비교하고, 빠진 단어, 재시작, 건너뜀에 대한 규칙을 갖춰야 해요.

### 텔레프롬프터가 왜 혼자 앞으로 점프하나요?

짧고 흔한 단어는 어디에나 맞기 때문이에요. 들은 단어 여러 개가 연속으로 대본의 연속된 단어와 맞을 때만 점프하고, 긴 단어가 최소 하나는 들어 있어야 한다는 조건을 거세요.

### 쉬고 난 뒤에 잘못된 건너뜀이 왜 생기나요?

온디바이스 인식기는 쉬고 나면 새 전사를 시작해요. 그걸 감지해서 위치를 확정하지 않으면 새 단어가 엉뚱한 위치부터 매칭돼요.

### 오프라인에서도 동작하나요?

네, 기기가 대본 언어의 온디바이스 인식을 지원하면 돼요. 앱은 `supportsOnDeviceRecognition`이 true일 때마다 `requiresOnDeviceRecognition`을 설정해요.

### 말하지 않고 음성 기능을 테스트하려면요?

폰 옆에서 합성 음성을 재생하고(Mac이라면 스피커를 출력으로 한 `say`), 앱 자체의 트레이스를 읽어 보세요. 소리가 실제로 스피커로 나오는지는 꼭 확인하세요.

### 텔레프롬프터 한 줄은 얼마나 길어야 하나요?

한 문장을 한 줄로 하고, 긴 문장은 최대 아홉 단어씩 균형 있게 나눠요. 줄이 짧으면 시선이 렌즈 근처에 머물러요.

## 다음 단계

이 녹화 화면은 더 큰 앱의 일부예요. 전체 이야기는 [iPhone용 동영상 편집 앱 만드는 방법](/blogs/build-video-editor-app-iphone-swiftui)에서 볼 수 있어요. Speech와 캡처 콜백은 Swift 6 크래시가 숨어 있는 곳이니, 출시 전에 [Swift 6 크래시 수정법](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)을 꼭 읽어 보세요. 같은 카메라에는 [Vision 인물 분리로 만든 그린 스크린 모드](/blogs/green-screen-recorder-iphone-vision-person-segmentation)도 있어요. 만들기보다 녹화가 먼저라면, [Subclip](subclip:inline-teleprompter)의 iPhone 앱 카메라에 텔레프롬프터가 들어 있어요.

이런 가이드가 검색에서 순위에 오르고 AI 답변에 인용되는지 보고 싶다면, 키워드와 AI 검색 인용을 추적해 주는 [Rankizz](rankizz:inline-guide-tracking)를 써 보세요.
