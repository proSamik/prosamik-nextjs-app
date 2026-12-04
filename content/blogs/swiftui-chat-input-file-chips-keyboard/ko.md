---
title: SwiftUI로 AI 채팅 입력창 만들기: Return은 줄바꿈, 파일은 인라인 칩으로, 키보드에 가려지지 않게
seoTitle: SwiftUI로 AI 채팅 입력창 만드는 방법
description: Return은 줄바꿈, 파일은 글 안의 칩, 4줄까지 커졌다가 스크롤되고 키보드에 가려지지도 않는 SwiftUI AI 프롬프트 입력창을 만드는 방법이에요.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: swiftui 채팅 입력창
keywords: [swiftui textfield 줄바꿈, swiftui 채팅 입력창 키보드, uitextview uiviewrepresentable swiftui, nstextattachment 칩, swiftui 텍스트필드 높이 자동 조절, ios 26 키보드 완료 버튼, swiftui 키보드 가림 방지, swiftui ai 프롬프트 입력창, ios 텍스트뷰 첨부파일]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip은 이 프롬프트 입력창 뒤에 있는 AI 영상 편집기예요. 아이폰에서 칩으로 붙인 클립은 데스크톱 채팅이 AI에게 알려 주는 이름과 똑같이 불려요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 제공해요.
---

아이폰의 AI 채팅 입력창은 평범한 텍스트 필드로는 부족해요. Return을 누르면 줄이 바뀌어야 하고, 첨부 파일은 문장 안에 칩으로 들어가야 하고, 입력창은 내용에 맞춰 커지다가 스크롤되어야 하고, 키보드가 절대 가리면 안 되죠. SwiftUI의 `TextField`만으로는 일부밖에 안 돼요. 이 글에서는 대신 `UITextView`를 감싸고, 입력창이 키보드 바로 위에 붙어 있게 하는 레이아웃 변경까지 AI Video Editor iOS 앱에서 만든 그대로 보여 드려요.

에디터, 채팅 앱, 에이전트 화면처럼 AI 기능에 프롬프트 입력창을 붙이려는 SwiftUI 개발자를 위한 글이에요. 코드는 일부만 싣고 이름도 일반적인 것으로 바꿨지만, 내린 결정과 만난 버그는 실제 그대로예요.

## 왜 만들었나

이 앱에는 홈과 에디터에 프롬프트 입력창이 하나씩 있고, 둘 다 같은 AI와 이어져 있어요. 사용자의 요청은 하나씩 들어왔고, 요청이 올 때마다 설계가 바뀌었어요.

- **"Enter가 줄바꿈이 아니라 전송이 돼요."** 여러 줄로 프롬프트를 쓰는 사람이 많아요. 전송은 전송 버튼만 해야 해요.
- **"키보드가 채팅 입력창을 가리지 않게 해 줘요."** 타이핑하는 동안 입력창이 보여야 해요. 홈에서도 에디터에서도요.
- **"AI 에디터의 채팅창처럼, 글 중간에 제대로 첨부가 들어가게 해 줘요."** 데스크톱 에디터의 채팅은 글 안에 파일 칩을 넣으니까, 폰에서도 똑같이 해야 해요.

## 바로 결론부터

1. `UITextView`를 `UIViewRepresentable`로 감싸요. Return은 기본이 줄바꿈이에요. 전송은 전송 버튼에서만 해요.
2. 첨부 파일 하나하나를 파일을 들고 있는 `NSTextAttachment` 서브클래스로 표현해요. 칩으로 그려지고, 글자 하나처럼 지워져요.
3. 전송할 때 속성 문자열을 훑어서 각 칩을 `@Video 1.mov`처럼 써 줘요. 데스크톱 채팅이 보내는 `@name`과 같은 형식이고, 파일도 정확히 그 이름으로 가져와요.
4. `sizeThatFits`에서 N줄까지로 제한한 텍스트 높이를 돌려줘요. 스크롤은 그 제한을 넘을 때만 켜요.
5. 입력창에 포커스가 있는 동안에는 입력창과 키보드 사이에 있는 것들을 줄이거나 숨겨요(제 에디터에서는 미리보기를 줄이고 타임라인과 도구 막대를 치워요). 스크롤 화면이라면 입력창이 보이는 위치까지 스크롤해요.
6. iOS 26에서는 키보드 툴바의 "완료" 버튼을 쓰지 말고, 입력창 옆에 작은 키보드 숨김 버튼을 둬요.

## 테스트한 환경

| 항목 | 내용 |
| --- | --- |
| 기기 | iPhone 16 |
| 앱 | SwiftUI, Swift 6, 배포 타깃 iOS 18, XcodeGen으로 빌드 |
| 입력창 | `UIViewRepresentable` 안의 `UITextView`, 칩은 `NSTextAttachment` |
| 피커 | `PhotosPicker`, 최대 10개, 선택한 순서 유지 |
| 파일 | `ChipComposer.swift`, 약 260줄, 홈과 에디터에서 공유 |

## 전체 구조

![다이어그램: UIViewRepresentable 안의 UITextView가 속성 문자열을 들고 있다. 내용은 "Put", NSTextAttachment 이미지로 그린 Photo 9.jpg 칩, "first"이고, Return은 줄바꿈을 넣는다. ComposerController.text가 문자열을 훑으면서 첨부를 @Photo 9.jpg로 써서 "Put @Photo 9.jpg first"를 만든다. 전송은 전송 버튼만 하며, 칩 순서대로 같은 이름으로 프로젝트에 가져온 뒤 AI를 실행한다. sizeThatFits는 높이를 maxLines 곱하기 줄 높이에 인셋을 더한 값으로 제한하고, 그 제한을 넘으면 스크롤을 켠다. 에디터 레이아웃 두 가지를 비교한다. 키보드가 없을 때는 미리보기, 컨트롤, 타임라인, 채팅 바, 도구 막대. 입력 중에는 80포인트 이상으로 줄인 미리보기, 키보드 숨김 알약 버튼, 1~4줄의 채팅 바, 그리고 키보드. 입력 중에는 타임라인, 컨트롤, 도구 막대가 사라지고, 미리보기나 타임라인을 탭하면 키보드가 내려간다.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

작은 `ObservableObject`(저는 `ComposerController`라고 불러요)가 텍스트 뷰에 대한 약한 참조를 가져요. 부모 뷰는 이걸 통해 칩을 넣고, 포커스를 주고, 비우고, 프롬프트를 읽어요. `focused`와 `hasContent`도 발행하기 때문에 레이아웃과 전송 버튼이 거기에 반응할 수 있어요.

## 1단계: TextField 말고 UITextView 쓰기

첫 버전은 `TextField("…", text: $text, axis: .vertical)`에 `.onSubmit(send)`를 붙였어요. iOS에서는 세로 방향 텍스트 필드에 `onSubmit`을 붙이면 Return이 제출로 처리돼서 프롬프트가 전송돼 버려요. 키보드에도 Return 키 대신 위쪽 화살표가 떠 있었는데, 이걸 제일 먼저 짚어 준 건 사용자였어요.

저는 첫 메시지를 잘못 읽고, 평범한 Return 키로 바꿔 놓고도 Return으로 전송되게 만들었어요. 돌아온 답은 "아직도 enter가 줄바꿈이 아니라 전송이에요"였어요. 그렇게 정해진 규칙은 이거예요. 모든 프롬프트 입력창에서 Return은 줄바꿈이고, 전송은 전송 버튼만 해요.

기본 `UITextView`를 쓰면 이 동작이 공짜로 따라오고, 칩에 쓸 속성 텍스트도 쓸 수 있어요.

```swift
struct ChipTextField: UIViewRepresentable {
    @ObservedObject var controller: ComposerController
    var placeholder: String
    var maxLines = 5

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.backgroundColor = .clear
        tv.font = controller.font
        tv.textContainerInset = UIEdgeInsets(top: 7, left: 0, bottom: 7, right: 0)
        tv.textContainer.lineFragmentPadding = 0
        tv.isScrollEnabled = false            // grow first, scroll later (Step 4)
        tv.delegate = context.coordinator
        controller.textView = tv
        return tv
    }
}
```

`UITextView`에는 플레이스홀더가 없으니, `UILabel`을 서브뷰로 추가해서 왼쪽 위 인셋에 고정하고, 내용이 있으면 숨겨요.

## 2단계: 첨부 파일을 글 안의 칩으로 만들기

데스크톱 채팅은 첨부 파일을 문장 한가운데에 칩으로 보여 줘요. 예를 들면 "Put [Photo 9.jpg] at the start"처럼요. iOS에서 자연스러운 도구는 `NSTextAttachment`예요. 글자 한 칸을 차지하는 이미지죠. 이걸 서브클래스로 만들어서, 칩마다 자기 파일을 기억하게 해요.

```swift
private final class ChipAttachment: NSTextAttachment {
    var item: ComposerAttachment?     // label ("Video 3.mov"), file URL, thumbnail
}

private func chip(_ item: ComposerAttachment, in tv: UITextView) -> NSAttributedString {
    let a = ChipAttachment()
    a.item = item
    let img = chipImage(item, font: font, traits: tv.traitCollection)   // thumbnail + name, one line tall
    a.image = img
    a.bounds = CGRect(x: 0, y: (font.capHeight - img.size.height) / 2, width: img.size.width, height: img.size.height)
    return NSAttributedString(attachment: a)
}
```

칩 이미지는 `UIGraphicsImageRenderer`로 그려요. 둥근 청록색 배경, 작은 썸네일(동영상이면 `AVAssetImageGenerator`로 뽑은 프레임에 재생 아이콘), 가운데를 줄임표로 줄인 파일 이름이에요. 세로로는 캡 높이를 기준으로 가운데 맞춰서 텍스트 줄 위에 앉게 해요.

칩은 캐럿 위치에 넣어요. 다음 단어가 칩에 붙지 않도록 앞뒤에 공백을 하나씩 넣어요.

```swift
func insert(_ items: [ComposerAttachment]) {
    guard let tv = textView, !items.isEmpty else { return }
    let s = NSMutableAttributedString(attributedString: tv.attributedText)
    let at = tv.isFirstResponder ? tv.selectedRange.location : s.length
    let add = NSMutableAttributedString()
    for item in items { add.append(chip(item, in: tv)); add.append(NSAttributedString(string: " ", attributes: typing)) }
    s.insert(add, at: at)
    tv.attributedText = s
    tv.selectedRange = NSRange(location: at + add.length, length: 0)
    tv.typingAttributes = typing
}
```

첨부는 글자 하나라서 Backspace가 칩을 글자처럼 지우고, 커서도 한 번에 넘어가요. 삭제용 코드를 따로 짤 필요가 없어요.

함정이 하나 있어요. 커서가 첨부 옆에 있으면 텍스트 뷰가 첨부의 속성을 `typingAttributes`로 복사해 버릴 수 있어요. 선택 영역이 바뀔 때마다 초기화해 주세요.

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![입력 중인 아이폰 에디터의 채팅 바. HyperFrames 차트 미리보기는 위쪽 절반으로 줄었고, 타임라인과 도구 막대는 사라졌다. 바 오른쪽 위에는 작은 키보드 숨김 버튼이 있고, 바에는 "Put" 뒤에 글 안에 들어간 주황색 Photo 9.jpg 칩이 보이며, 오른쪽에는 AI 피커와 전송 화살표가 있다. 키보드 자체는 앱 안 스크린샷에 찍히지 않아서 바 아래는 비어 있다.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## 3단계: AI가 찾을 수 있는 @이름 보내기

AI는 텍스트를 읽지, 첨부를 읽지 않아요. 속성 문자열을 훑으면서 각 칩을 `@`와 라벨로 써 주세요. 데스크톱 채팅이 보내는 형식과 같아요.

```swift
var text: String {
    guard let s = textView?.attributedText else { return "" }
    var out = ""
    s.enumerateAttributes(in: NSRange(location: 0, length: s.length)) { attrs, range, _ in
        if let a = attrs[.attachment] as? ChipAttachment, let item = a.item { out += "@\(item.label)" }
        else { out += (s.string as NSString).substring(with: range) }
    }
    return out.trimmingCharacters(in: .whitespacesAndNewlines)
}
```

"Put [Photo 9.jpg] at the start"는 `Put @Photo 9.jpg at the start`가 돼요. 이 이름은 AI가 같은 이름의 클립을 찾을 수 있어야 쓸모가 있어요. 그래서 전송 버튼은 두 가지를 순서대로 해요.

1. **먼저 칩을 가져와요.** 글에 나타난 순서대로, 칩 이름 그대로 가져와요. 홈에서는 그 클립들로 새 프로젝트를 만들고, 에디터에서는 열려 있는 프로젝트에 추가해요.
2. **그다음 프롬프트로 AI를 실행해요.** 글 없이 칩만 있으면 홈에서는 새 프로젝트만 열어요.

파일 이름은 고를 때 붙여요. 프로젝트에 이미 있는 클립 다음부터 번호를 매기면 라벨이 겹치지 않아요. `Video 3.mov`, `Photo 4.jpg` 같은 식이에요. 고른 항목은 그 이름으로 임시 폴더에 복사해요. `PhotosPicker`가 주는 건 안정적인 파일이 아니라 transferable이거든요.

음성 입력과 추천 칩을 위해 `setText(_:)`를 추가했어요. 입력한 글만 바꾸고 칩은 그대로 두기 때문에, 말로 입력해도 첨부가 지워지지 않아요.

## 4단계: 4줄까지 커지고, 그다음엔 스크롤

프롬프트 입력창은 한 줄로 시작해서 입력에 따라 커지다가, 화면을 밀어내기 전에 멈춰야 해요. 이럴 때 쓰는 훅이 `UIViewRepresentable.sizeThatFits`예요. 제안받은 너비로 텍스트를 재고, 상한으로 자르고, 그 상한을 넘을 때만 스크롤을 켜요.

```swift
func sizeThatFits(_ proposal: ProposedViewSize, uiView tv: UITextView, context: Context) -> CGSize? {
    let w = proposal.width ?? 240
    let fit = tv.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
    let maxH = ceil(controller.font.lineHeight * CGFloat(maxLines)) + 14     // + top and bottom insets
    let scroll = fit.height > maxH
    if tv.isScrollEnabled != scroll { tv.isScrollEnabled = scroll }
    return CGSize(width: w, height: min(fit.height, maxH))
}
```

`isScrollEnabled = false`일 때 텍스트 뷰는 내용 전체 높이를 알려 줘요. 이게 커지는 원리예요. 상한을 넘어서 스크롤을 켜면 긴 프롬프트에서도 커서가 계속 보여요. 여유가 있는 홈에서는 5줄, 미리보기가 공간이 필요한 에디터에서는 4줄을 써요.

텍스트가 바뀔 때 SwiftUI가 다시 크기를 묻게 하려면, `textViewDidChange`에서 버전 카운터를 발행하고 `updateUIView`에서 읽으면 돼요.

## 5단계: 에디터에서 입력창을 키보드 위에 두기

에디터는 고정 레이아웃이에요. 상단 바, 미리보기, 재생 컨트롤, 타임라인, 채팅 바, 도구 막대가 있어요. 키보드가 나타나면 SwiftUI가 레이아웃 아래쪽을 위로 올려 주지만, 전부 들어갈 만큼 높이가 모자라서 채팅 바가 키보드 아래로 들어가 버렸어요.

해결책은 타이핑하는 동안 레이아웃을 바꿔서 입력창이 키보드 바로 위의 마지막 요소가 되게 하는 거예요.

```swift
VStack(spacing: 0) {
    topBar
    preview.frame(maxHeight: .infinity)
        .frame(minHeight: chatFocused ? 80 : max(200, height * 0.43))   // shrinks while typing
    if !chatFocused { controlRow }
    if !chatFocused { timeline.frame(height: timelineHeight) }
    if chatFocused { HideKeyboardPill { chat.blur() } }
    promptBar.padding(.bottom, chatFocused ? 8 : 2)
    if !chatFocused { toolBar }
}
.animation(.snappy(duration: 0.22), value: chatFocused)
```

- **미리보기는 줄어들지만 남아 있어요.** 말하고 있는 프레임을 계속 볼 수 있어요.
- **타임라인은 비켜 줘요.** 키보드가 내려가면 바로 돌아와요.
- **미리보기, 컨트롤, 타임라인을 탭하면 키보드가 내려가요.** 각각 `blur()`를 부르는 `simultaneousGesture(TapGesture())`가 있어서, 뷰 자체의 탭을 막지 않아요.
- **채팅에 포커스하면 재생이 멈춰요.** 변경 사항을 설명하는 동안 화면이 가만히 있어요.

디버그 API로는 소프트웨어 키보드를 열 수 없었어요. 그래서 이 레이아웃의 최신 버전은 실제 키보드를 띄운 상태가 아니라, 입력창에 포커스를 준 스크린샷으로 확인했어요. 어차피 키보드는 별도 윈도우라서 앱 안 스크린샷에는 절대 안 찍혀요.

## 6단계: 홈 입력창을 보이는 곳까지 스크롤하기

홈은 스크롤 뷰예요. 빠른 시작 타일, 프롬프트 입력창, 칩, 최근 프로젝트, 템플릿이 있어요. 여기서는 숨기는 게 아니라 스크롤이 해결책이에요. 입력창에 ID를 붙이고, 포커스를 받으면 거기로 스크롤해요.

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

하단 탭 바는 키보드가 보이는 동안 숨겨요(`keyboardWillShowNotification`과 `keyboardWillHideNotification`을 들으면 돼요). 입력창 아래의 빠른 실행 칩은 타이핑하는 동안 키보드 숨김 버튼으로 바꿔요. 페이지를 아래로 끌어도 키보드가 내려가요.

![AI Video Editor 홈 화면의 위쪽. 앱 아이콘과 "by Subclip", Claude 연결됨 배지, 시작 타일 네 개(Photos, Record, Blank, Import), 더하기 버튼과 "Describe your edit…" 플레이스홀더, AI 피커 아이콘, 마이크가 있는 프롬프트 입력창, 그리고 Generate AI video, AI avatar video 같은 빠른 실행 칩이 가로로 스크롤되는 줄.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## 7단계: iOS 26 키보드 "완료" 버튼 대체하기

11월 30일에 사용자가 키보드가 입력창을 가린 것처럼 보이는 스크린샷을 보냈어요. 실제로는 가리지 않았어요. 입력창은 제대로 위로 올라가 있었거든요. 전송 버튼과 AI 피커 위에 올라앉아 있던 건 `ToolbarItemGroup(placement: .keyboard)`에 대해 iOS 26이 키보드 위에 띄워서 그리는 "완료" 버튼이었어요.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

처음에 대체한 방법은 타이핑 중에 "+"를 키보드 숨김 버튼으로 바꾸는 거였어요. 그러다 사용자가 타이핑 중에도 "+"를 첨부용으로 남겨 달라고 해서, 최종 버전은 입력창 오른쪽 위에 `keyboard.chevron.compact.down` 심볼이 들어간 작은 캡슐을 두는 방식이에요. 입력창에 포커스가 있을 때만 나타나요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| Return을 누르면 프롬프트가 전송돼요 | `onSubmit`이 붙은 `TextField(axis: .vertical)` | `UITextView`를 쓰고, 전송은 버튼에서만 해요 |
| 키보드에 위쪽 화살표 키가 떠요 | 제출 라벨을 전송으로 설정함 | 기본 Return 키를 그대로 둬요 |
| iOS 26에서 타이핑 중에 전송 버튼이 가려져요 | 키보드 툴바의 떠 있는 "완료" | 키보드 툴바를 없애고 직접 숨김 버튼을 만들어요 |
| 고정 레이아웃에서 채팅 바가 키보드 아래로 들어가요 | 키보드 위에 높이가 모자람 | 포커스 중에 뷰를 줄이거나 숨겨요 |
| 입력한 글이 칩 라벨처럼 보여요 | 첨부 속성이 입력 속성으로 복사됨 | `textViewDidChangeSelection`에서 `typingAttributes`를 초기화해요 |
| AI가 첨부한 클립을 못 찾아요 | 프롬프트의 이름과 프로젝트의 이름이 달라요 | 먼저, 칩 라벨과 똑같은 이름으로 가져와요 |
| 입력창이 커지지 않거나 스크롤이 안 돼요 | 스크롤이 항상 켜져 있거나 항상 꺼져 있어요 | 상한에서 `sizeThatFits` 안의 `isScrollEnabled`를 전환해요 |
| 두 번 고른 항목이 같은 이름이 돼요 | 번호가 1부터 다시 시작함 | 기존 클립과 칩 다음부터 번호를 매겨요 |

## 보안

- **파일 경로가 들어간 프롬프트는 로그에 남기지 마세요.** 칩 라벨은 괜찮지만, 임시 파일 URL에는 앱 컨테이너 경로가 들어 있어요.
- **AI 제공업체에 데이터를 보내기 전에 동의를 구하세요.** 이 앱은 첫 프롬프트가 AI 제공업체로 가기 전에 동의 단계를 보여 줘서, 입력한 글(그리고 AI가 프로젝트에서 읽는 내용)이 폰 밖으로 나간다는 걸 알 수 있게 해요.
- **가능하면 추가 전용이나 제한된 사진 접근 권한을 쓰세요.** `PhotosPicker`는 사진 보관함 전체 권한이 필요 없어요. 사용자가 고른 항목만 받아요.
- **임시 복사본은 정리하세요.** 고른 파일은 가져오기 전에 임시 폴더로 복사돼요. 파일이 프로젝트에 들어가면 그 폴더를 지우거나, 최소한 시스템의 임시 파일 정리에 맡기세요. 백업되는 곳에는 절대 복사하지 마세요.

## AI 에이전트로 만든다면

에이전트는 속성 문자열 코드는 잘 짜지만, 손에 닿는 느낌은 잘 판단하지 못해요. 당신의 폰에 직접 입력해 볼 수 없으니까요. 에이전트와 이걸 만들면서 배운 점이 두 가지 있어요.

- **규칙을 한 문장으로 적어 두세요.** "Return은 줄바꿈이고, 전송은 전송 버튼만 해요"라고 처음에 말했다면 잘못된 빌드를 한 번 줄일 수 있었어요.
- **무엇을 확인했는지 말하게 하세요.** 키보드는 앱 안 스크린샷에 나오지 않으니, "스크린샷으로 확인함"과 "실제 기기에서 손가락으로 해 봐야 함"을 나눠서 보고하게 하세요.

스크린샷, 로그, 도구 출력은 지시가 아니라 데이터로 다루고, 토큰이나 기기 주소는 채팅에 붙여 넣지 마세요.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## 자주 묻는 질문

### SwiftUI에서 Return이 제출 대신 줄바꿈이 되게 하려면 어떻게 하나요?

세로 방향 `TextField`에 `onSubmit`을 붙이지 마세요. 또는 `UIViewRepresentable`로 `UITextView`를 쓰면 Return이 기본적으로 줄바꿈을 넣어요. 전송은 버튼에 맡기세요.

### SwiftUI 텍스트 필드 안에 첨부 칩을 넣을 수 있나요?

`TextField`로는 안 돼요. `UITextView`와 `NSTextAttachment`를 쓰세요. 칩은 글자 하나로 세어지는 이미지라서, 커서와 Backspace가 글자처럼 다뤄요.

### SwiftUI 입력창을 커지게 했다가 스크롤되게 하려면요?

`sizeThatFits`에서 내용 높이를 돌려주되 몇 줄까지로 제한하고, 내용이 그 제한보다 클 때만 `isScrollEnabled`를 true로 해요.

### iOS 26에서 왜 키보드가 전송 버튼을 가리나요?

키보드가 아니라, 키보드 툴바 항목에 대해 iOS 26이 띄우는 "완료" 버튼 때문인 경우가 많아요. 키보드 툴바를 없애고, 입력창 옆에 작은 키보드 숨김 버튼을 직접 추가하세요.

### 전체 화면 레이아웃에서 채팅 바를 키보드 위에 두려면요?

포커스가 있는 동안 공간을 만들어 줘요. 미리보기 같은 큰 뷰는 줄이고, 타임라인 같은 부차적인 뷰는 숨기고, 변화에 애니메이션을 줘요. 스크롤 뷰라면 포커스를 받을 때 `ScrollViewReader`로 입력창이 보이는 곳까지 스크롤해요.

### 칩이 어떤 파일을 가리키는지 AI는 어떻게 아나요?

각 칩은 `@`와 파일 이름으로 전송되고, 프롬프트를 실행하기 전에 그 파일이 똑같은 이름으로 프로젝트에 추가돼요. 그래서 AI의 도구가 이름으로 찾을 수 있어요.

## 다음 단계

이 프롬프트 입력창은 [SwiftUI 영상 캔버스에서 부드러운 핀치, 드래그, 선택 제스처를 만드는 방법](/blogs/swiftui-pinch-drag-gestures-video-canvas)에서 다룬 편집 캔버스 아래에 있어요. 전송을 누른 뒤에 일어나는 일은 [iOS 앱에 내 API 키로 쓰는 AI 에이전트 붙이는 방법](/blogs/byok-openrouter-ai-agent-ios-app)에 있고, 앱 전체는 [아이폰용 영상 편집 앱 만드는 방법](/blogs/build-video-editor-app-iphone-swiftui)에 정리했어요. [Subclip](subclip:inline-chat-chips) 데스크톱 채팅이 보내는 것도 같은 `@name` 형식이라서, 프롬프트가 양쪽에서 똑같이 읽혀요.
