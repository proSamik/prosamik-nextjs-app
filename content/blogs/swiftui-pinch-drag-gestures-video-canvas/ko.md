---
title: SwiftUI 영상 캔버스에서 부드러운 핀치, 드래그, 선택 제스처 만드는 법
seoTitle: SwiftUI 핀치·드래그 제스처 부드럽게 만드는 법
description: SwiftUI 영상 캔버스에서 선택, 드래그, 핀치, 회전을 떨림 없이 구현해요. 시작 박스를 고정하고, 핀치 중에는 위치를 유지하고, 의도했을 때만 회전시키는 방법이에요.
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: swiftui 핀치 제스처
keywords: [swiftui magnificationgesture, swiftui 핀치 제스처 떨림, swiftui rotategesture 회전, swiftui simultaneousgesture, swiftui 드래그 스크롤 충돌, swiftui contentshape 터치 영역, 영상 편집 앱 캔버스 swiftui, swiftui longpress drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip은 이 캔버스가 들어 있는 AI 영상 편집기예요. iPhone에서 핀치하고 드래그한 레이어는 데스크톱, 웹, 클라우드 렌더링에서도 같은 위치와 크기를 유지해요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위에 오르고 AI 검색에 얼마나 인용되는지 추적해요. 웹 앱, REST API, MCP를 지원해요.
---

iPhone의 영상 편집기 캔버스는 사진을 확대할 때처럼 자연스러워야 해요. 레이어를 탭해서 선택하고, 드래그로 옮기고, 핀치로 크기를 바꾸고, 회전은 정말 돌리려고 할 때만 되어야 하죠. SwiftUI에서 이렇게 만들려면 제스처 세 개를 동시에 돌리고, 손가락이 닿아 있는 동안만 존재하는 작은 상태를 두고, 무엇보다 한 가지 규칙을 지켜야 해요. 제스처가 모델을 바꾸는 중에는 그 모델로 선택 테두리를 그리지 않는다는 거예요. 이 글에서는 AI Video Editor iOS 앱에서 캔버스를 만든 과정과 그 과정에서 만난 버그를 소개해요. 오늘 고친 것도 있는데, 핀치할 때 레이어가 기울어지던 문제예요.

미리보기 위에 움직일 수 있는 레이어를 올리는 편집기를 SwiftUI로 만드는 분들을 위한 글이에요. 영상, 사진 콜라주, 슬라이드, 디자인 툴 모두 해당돼요. `MagnifyGesture`와 `RotateGesture`를 쓰므로 iOS 17 이상이 필요하고, 모델은 1초에 여러 번 업데이트할 수 있어야 해요.

## 이렇게 만든 이유

데스크톱 편집기는 모서리 핸들과 인스펙터를 써요. 그런데 폰에서는 핸들이 작아서 누르기 어렵고 화면도 가려요. 그래서 Instagram의 Edits와 CapCut을 따라 했어요.

- **먼저 선택하고, 그다음에 조작해요.** 탭하면 레이어가 선택되고, 실제로 그려진 영역에 하얀 테두리만 나타나요. 모서리 점은 없어요.
- **손가락으로 편집해요.** 드래그로 이동, 핀치로 크기 조절, 비틀면 영상이 회전해요. 선택된 텍스트를 한 번 더 탭하면 글자를 수정할 수 있어요.
- **실시간이지만 되돌리기는 한 번이에요.** 손가락이 움직이는 동안 실제 레이어가 따라오고, 손가락을 떼면 제스처 전체가 되돌리기 한 단계가 돼요.
- **테두리는 실제 픽셀과 일치해야 해요.** 테두리와 레이어가 조금만 어긋나도 캔버스가 고장 난 것처럼 느껴져요.

아래 버그 대부분은 마지막 규칙 때문에 생겼어요.

## 바로 결론부터

1. 미리보기 위에 투명 오버레이를 올리고, 보이는 각 레이어의 박스를 캔버스 비율(0~1)로 계산해요. 맞춤, 크롭, 키프레임 스케일도 반영해요.
2. `DragGesture`, `MagnifyGesture`, `RotateGesture`를 `.simultaneously(with:)`로 연결하고, 선택된 레이어가 캔버스의 모든 드래그와 핀치를 맡게 해요.
3. 터치하는 순간 레이어의 박스(`gestureStartBox`)와 변환을 고정하고, 되돌리기 스택의 `beginCoalescing()`을 호출해요.
4. 테두리는 고정한 박스에 실시간 제스처를 더해서 그리고, 이미 업데이트된 레이어로는 그리지 않아요.
5. 핀치 중에는 드래그 이동량을 무시해요. 회전은 크기가 눈에 띄게 바뀌기 전에 약 15도 비틀었을 때만 켜요. 회전은 0에서 시작하고, 4도 이내면 0, 90, 180, 270도로 스냅해요.
6. 손가락을 뗄 때 최종 변환을 한 번만 쓰고 `endCoalescing(summary:)`를 호출해요. 그러면 제스처 전체가 되돌리기 한 단계가 돼요.

## 테스트한 환경

| 항목 | 내용 |
| --- | --- |
| 기기 | iPhone 16, 직접 손으로 테스트. 두 손가락 제스처는 디버그 API로 재현할 수 없어요 |
| 앱 | SwiftUI, Swift 6, 배포 타깃 iOS 18, XcodeGen으로 빌드 |
| 미리보기 | 편집기의 Remotion 컴포지션을 돌리는 숨겨진 `WKWebView`. 오버레이 아래에 축소해서 보여 줘요 |
| 제스처 | `SpatialTapGesture`, `DragGesture`, `MagnifyGesture`, `RotateGesture`, `LongPressGesture`(타임라인) |
| 파일 | 약 580줄짜리 오버레이 뷰 하나(`CanvasOverlay.swift`) |

미리보기 자체는 [iPhone에서 WKWebView로 영상 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에서 다뤘어요. 여기서 중요한 건 프로젝트 문서가 바뀌면 미리보기가 다시 그려진다는 점뿐이에요.

## 제스처 상태는 이렇게 연결돼요

![다이어그램: 캔버스 위의 두 손가락이 simultaneously로 결합된 DragGesture, MagnifyGesture, RotateGesture를 움직여요. 이 값들은 제스처 전용 상태로 들어가요. 터치 시점에 고정되는 gestureStartBox(테두리는 시작 박스에 제스처를 더한 값), 핀치 중 흔들림을 무시하는 dragOffset과 liveScale, 12% 크기 변화 전에 15도 비틀었을 때만 켜지는 rotationMode, 4도 이내에서 직각으로 스냅하는 liveRotation이에요. pushLive는 EditorModel에 써요. 터치 시점에 beginCoalescing, 텍스트와 미디어는 초당 최대 20번 실시간 업데이트, 모션 레이어는 페이지 안의 CSS transform, 끝날 때 endCoalescing으로 되돌리기 한 단계로 묶고, WebEngine이 실제 레이어를 다시 그려요. 빨간 메모에는 예전 버그가 이미 업데이트된 레이어에 제스처를 더해 테두리를 그려서 핀치 한 단계마다 두 번 계산되고 떨렸다고 적혀 있어요.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

상태는 두 종류가 있고, 이 둘을 분리하는 게 핵심이에요.

- **제스처 상태**는 오버레이의 `@State`에 두고, 손가락이 닿아 있는 동안만 존재해요. 터치할 때 레이어가 어디 있었는지, 손가락이 얼마나 움직였는지, 지금까지의 스케일과 회전이 여기에 들어가요.
- **모델 상태**는 프로젝트 문서예요. 제스처 도중에도 실제 레이어가 움직이도록 바뀌지만, 제스처가 끝나기 전에는 오버레이가 테두리를 그리려고 이 값을 다시 읽지 않아요.

## 1단계: 레이어 박스를 캔버스 비율로 계산하기

제스처를 다루기 전에 각 레이어가 어디에 그려지는지부터 알아야 해요. 캔버스 비율(0~1)로 계산하면 미리보기 크기가 달라져도 같은 박스를 쓸 수 있어요.

```swift
struct Box { let id: String; let lane: String; let rect: CGRect; let isText: Bool; let z: Double; var rotation: Double = 0 }

// Media: frame in canvas fractions, then the picture inside it (Fit letterboxes), then crop, then scale.
var r = CGRect(x: t.x * ref / cw, y: t.y * ref / ch, width: t.w * ref / cw, height: t.h * ref / ch)
if fitMode == "contain", mediaAspect > boxAspect {
    let nh = r.width * cw / mediaAspect / ch
    r = CGRect(x: r.minX, y: r.midY - nh / 2, width: r.width, height: nh)
}
r = CGRect(x: r.midX - r.width * t.scale / 2, y: r.midY - r.height * t.scale / 2,
           width: r.width * t.scale, height: r.height * t.scale)
```

키프레임을 포함해서 재생 헤드 위치의 변환을 쓰세요. 그렇지 않으면 테두리가 첫 번째 키프레임 때 레이어가 있던 자리에 남아요. 테두리가 영상에 딱 맞게 붙으면 정상이에요. 모서리로 쪼그라든다면 단위가 섞인 거예요. 제 첫 버전은 미디어 위치를 엉뚱한 단위로 읽어서 영상 왼쪽 위에 작은 박스가 그려졌어요.

모션 레이어(Remotion이나 HyperFrames 코드)는 한 단계가 더 필요해요. 이런 레이어는 더 큰 프레임 안에 컴포지션을 맞춰서 그리기 때문에, 테두리는 프레임이 아니라 컴포지션 자체의 가로세로 비율에 맞아야 해요. 값은 `intrinsicSize`나 `data-width`, `data-height`에서 읽어요. 이 수정 전에는 9:16 캔버스 위의 16:9 차트에 세로 전체 높이의 테두리가 생겼어요.

## 2단계: 히트 테스트는 텍스트 먼저, 그다음 작은 박스

탭은 사용자가 의도한 걸 골라야 해요. 텍스트는 작고 영상 위에 올라가 있으니 우선순위가 가장 높아요. 나머지는 z-index가 높은 쪽이 이기고, 같으면 작은 박스가 이겨요.

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

작은 음수 inset으로 2% 여유를 줘서, 얇은 한 줄짜리 텍스트도 쉽게 탭할 수 있어요. 빈 캔버스를 탭하면 선택이 해제되고, 아무것도 선택하지 않은 상태에서 탭하면 재생이 토글돼요.

"보이는 곳이 탭된다"는 규칙은 캔버스 밖에서도 똑같아요. 홈 화면에서 프로젝트 카드를 탭했는데 옆 카드가 열리는 일이 가끔 있었어요. 원인은 16:9 썸네일을 3:4 타일에 꽉 채워 넣은 거였어요. `clipShape`는 그리기만 잘라 낼 뿐이라서, 보이지 않는 넘친 부분이 그대로 탭을 받았던 거죠. 수정자 하나로 해결됐어요.

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## 3단계: 드래그, 핀치, 회전을 한 뷰에 합치기

세 제스처를 같은 투명 오버레이에 `.simultaneously(with:)`로 붙이면, 두 손가락으로 이동과 크기 조절을 한 번에 할 수 있어요. 탭은 같은 뷰에 `simultaneousGesture`로 붙여요.

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**선택된 레이어가 캔버스 전체를 맡게 하세요.** 제 첫 버전은 드래그 시작점 아래에 있는 레이어를 골랐어요. 두 손가락을 쓰면 첫 번째 손가락이 선택된 레이어의 예전 테두리 밖에 떨어지는 일이 많았고, 그러면 아래에 있는 영상을 잡아서 그걸 움직여 버렸어요. 그래서 "핀치해도 크기가 안 바뀌고 레이어가 튄다"는 증상이 나왔죠. 이제는 레이어가 선택돼 있는 동안 캔버스의 모든 드래그와 핀치가 그 레이어에 적용돼요. 다른 레이어로 바꾸려면 그 레이어를 탭하면 돼요.

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## 4단계: 시작 박스를 고정해서 테두리 떨림 막기

이게 첫 번째 큰 버그였어요. 사용자가 핀치가 "떨리고 끊겨서, 보통 이미지 확대할 때처럼 부드럽지 않다"고 했어요. 테두리를 레이어의 현재 박스에 실시간 스케일을 곱해서 그렸는데, 현재 박스는 이미 같은 제스처로 업데이트된 상태라 스케일이 두 번 적용됐고, 업데이트할 때마다 테두리가 튀었던 거예요.

해결 방법은 이래요. 터치하는 순간 박스와 변환을 저장해요. 테두리는 이렇게 고정한 박스에 제스처를 더해서 그리고, 제스처도 직전 업데이트 위가 아니라 고정한 변환에 적용해요.

```swift
private func startGesture() {
    engine.pause()
    gestureStartBox = boxes.first { $0.id == gestureId }
    gestureStartTransform = model.transform(of: gestureId, at: model.playheadSeconds)
    model.beginCoalescing()                      // one undo step for the whole gesture
}

// Border while a finger is down: start box + gesture, not current box + gesture.
let box = live ? gestureStartBox! : current
let w = r.width * (live ? liveScale : 1), h = r.height * (live ? liveScale : 1)
let center = CGPoint(x: r.midX + dragOffset.width, y: r.midY + dragOffset.height)
```

제스처 값은 애니메이션을 끈 트랜잭션 안에서 업데이트하세요. 그러지 않으면 SwiftUI가 손가락 위치 사이를 애니메이션으로 이어 붙여서 테두리가 뒤처져요.

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

모델 업데이트는 초당 약 20번으로 줄였어요. 테두리는 손가락 움직임을 전부 따라가고, 실제 레이어는 몇 밀리초 늦게 따라와요.

## 5단계: 핀치하는 동안 위치 유지하기

핀치는 손가락 두 개로 하는데, `DragGesture`는 첫 번째 손가락의 움직임을 이동량으로 보고해요. 핀치 중에는 손가락이 조금씩 흔들리기 때문에, 크기를 바꿀 때 레이어가 옆으로 밀리기도 했어요. 핀치가 시작되면 그 제스처가 끝날 때까지 드래그 이동량을 무시해요.

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

스냅 가이드도 여기서 처리해요. 드래그 중인 중심이 캔버스 중심에서 1.2% 이내로 들어오면 그 자리로 스냅하고 가는 분홍색 선을 보여 줘요. 메뉴 없이도 제목을 가운데에 놓기 쉬워져요.

## 6단계: 의도적으로 비틀었을 때만 회전하기

오늘 수정은 단순한 요청에서 나왔어요. "핀치로 크기를 바꿀 때는 회전하지 말고, 축을 고정해서 흔들리지 않게 해 줘. 내가 직접 회전할 때만 돌아가게." 예전 코드는 `RotateGesture`의 각도를 그대로 적용했어요.

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

두 손가락은 완벽하게 평행을 유지하지 못해서, 핀치할 때마다 영상도 몇 도씩 돌아갔어요. 그래서 회전을 의도 기반으로 바꿨어요. 제스처는 처음에 "미정" 상태로 시작해요. 스케일이 12% 바뀌기 전에 손가락이 15도 비틀리면 회전을 켜고, 그 시점부터 각도를 세요. 그래서 레이어가 15도씩 튀지 않아요. 스케일이 먼저 바뀌면 손가락을 뗄 때까지 회전은 꺼진 채로 있어요.

```swift
if rotationMode == 0 {   // 0 = undecided, 1 = rotating, -1 = off for this gesture
    if abs(v.rotation.degrees) >= 15, abs(liveScale - 1) < 0.12 { rotationMode = 1; rotationOffset = v.rotation }
    else if abs(liveScale - 1) >= 0.12 { rotationMode = -1 }
}
guard rotationMode == 1 else { return }
var deg = (v.rotation - rotationOffset).degrees
let total = box.rotation + deg, nearest = (total / 90).rounded() * 90
if abs(total - nearest) < 4 { deg = nearest - box.rotation }   // snap to 0, 90, 180, 270
```

되돌리기 라벨도 의도를 따라가요. 한 번도 회전하지 않은 제스처는 "Rotated"가 아니라 "Resized"로 기록돼요. 회전은 영상과 사진 레이어에서만 가능하고, 텍스트와 자막은 크기 조절만 돼요.

## 7단계: 텍스트와 자막은 페이지에서 직접 측정하기

추정값으로 만든 텍스트 테두리는 항상 조금씩 틀려요. 폰트, 줄바꿈, 패딩, 외곽선이 모두 크기를 바꾸거든요. 제 첫 테두리는 텍스트 중심에 고정 높이 박스를 둔 것이었고, 사용자는 글자에 딱 맞춰 달라고 했어요. 미리보기가 웹 페이지이니, 글자가 어디 있는지 페이지에 직접 물어보기로 했어요.

```js
// Runs in the preview's WKWebView. Returns the text box in fractions of the stage.
var stage = document.getElementById('root').getBoundingClientRect();
var norm = function (v) { return (v || '').replace(/\s+/g, '').toLowerCase(); };
var best = null;
document.querySelectorAll('div,span,p').forEach(function (el) {
  if (norm(el.textContent) !== norm(TARGET)) return;
  var r = el.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) best = r;
});
return best && JSON.stringify({ x: (best.left - stage.left) / stage.width, y: (best.top - stage.top) / stage.height,
                               w: best.width / stage.width, h: best.height / stage.height });
```

느낌을 제대로 살린 디테일이 세 가지 있어요.

- **측정 결과를 키로 관리해요.** 레이어 ID, 문서 리비전, 재생 헤드 프레임을 키로 삼아 `.task(id: key)`에서 실행하면, 편집이나 탐색 후에 다시 측정하고 옛 결과는 버려져요. 미리보기가 따라잡을 때까지 60~120ms 간격으로 몇 번 재시도해요.
- **자막은 프레임 전체 크기의 컨테이너 안에 그려져요.** 텍스트가 일치하는 가장 작은 요소를 잡고, 그 안의 단어 요소들의 합집합을 구해요. 그러면 테두리가 모든 단어를 포함하고 그 이상은 포함하지 않아요. 이 수정 전에는 사용자의 테스트 자막이 테두리 밖으로 넘쳤어요.
- **측정이 끝난 뒤에 테두리를 보여 줘요.** 처음에는 추정값 테두리를 그렸다가 측정값 크기로 튀었고, 사용자는 "비동기 같지 않다"고 했어요. 이제 텍스트 테두리는 올바른 크기로 딱 한 번만 나타나고, 영상이 재생되는 동안에는 그리지 않아요.

![iPhone의 AI Video Editor 화면. 16:9 HyperFrames 차트 프로젝트가 2.5초에서 일시정지된 상태예요. "Your title" 텍스트 레이어가 선택되어 있고, 렌더링된 글자에서 측정한 얇은 흰색 테두리가 보여요. 아래 타임라인에서는 Your title 클립이 노란색으로 강조되어 있고, 하단 바는 해당 레이어의 도구인 Split, Edit, Style, Animation, Copy로 바뀌어 있어요.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## 8단계: 모션 레이어는 페이지에서 움직이고, 손가락을 뗄 때 한 번만 쓰기

텍스트와 미디어 레이어는 업데이트가 가벼워서 초당 20번 변환을 써도 괜찮아요. 코드 레이어는 달라요. HyperFrames나 Remotion 레이어는 컴포지션 전체라서, 문서를 다시 쓸 때마다 레이어의 iframe이 다시 로드됐고, 핀치할 때마다 심하게 버벅였어요.

이런 레이어는 제스처 중에 CSS transform으로 레이어의 DOM 요소를 움직이고, 문서는 손가락을 뗄 때 한 번만 써요.

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

마지막 쓰기 뒤에는 페이지가 새 지오메트리를 다 그릴 때까지 기다렸다가 임시 transform을 지워요. 너무 일찍 지우면 레이어가 한 프레임 동안 옛 자리로 번쩍 돌아가요.

관련된 버그도 있었어요. 모션 레이어의 키프레임 스케일이 프레임 가장자리에서 잘렸어요. 키프레임 애니메이션이 레이어 프레임 안쪽에서 화면을 확대·축소했는데, 렌더러가 그 프레임 밖은 전부 잘라 냈기 때문이에요. 이제 키프레임은 프레임 자체를 이동하고 확대·축소하고, 기존 키프레임도 프로젝트를 열 때 변환해 줘요.

## 9단계: 제스처를 되돌리기 한 단계로 마무리하기

손가락을 떼면 고정해 둔 변환에서 제스처를 한 번 더 적용하고(마지막으로 간격 조절된 업데이트가 사라지지 않도록), 되돌리기 그룹을 닫고, 모든 걸 초기화해요.

```swift
private func finish(_ verb: String) {
    guard let id = gestureId else { return }
    applyGesture(to: id)                                   // final, unthrottled write
    model.endCoalescing(summary: "\(verb) \(label(of: id))")
    gestureId = nil; gestureStartBox = nil; gestureStartTransform = nil
    dragOffset = .zero; liveScale = 1; liveRotation = .zero
    rotationMode = 0; rotationOffset = .zero; pinching = false
}
```

되돌리기 설계(모든 변경은 JSON 패치와 그 역패치로 표현하고, coalescing이 한 제스처의 패치를 하나로 합쳐요)는 [영상 편집기 앱의 아키텍처](/blogs/build-video-editor-app-iphone-swiftui)에서 설명해요.

## 10단계: 타임라인에서 스크롤과 이동 구분하기

같은 "의도부터 본다"는 생각이 타임라인도 고쳤어요. 클립 하나가 보이는 타임라인을 꽉 채우고 있으면, 가로로 스와이프할 때 스크롤되지 않고 클립이 움직였어요. Edits처럼 이제 스와이프는 스크롤이고, 잠깐 누르고 있어야 클립을 집어 올려요.

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

트림 핸들은 작고 언제나 "트림"만 뜻하니까, `highPriorityGesture`를 단 평범한 `DragGesture`로 두고 터치 영역을 10pt 넓혔어요. 스크롤 영역도 타임라인 전체 높이로 채웠어요. 레인 위쪽 빈 공간에서 스와이프하면 처음에는 스크롤이 안 됐거든요.

## 처음에 있었던 문제들

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 선택 박스가 영상 모서리로 쪼그라듦 | 미디어 위치를 잘못된 단위로 읽음 | 렌더러와 같은 단위로, 캔버스 비율로 박스를 계산 |
| 핀치할 때 떨리고 끊김 | 스케일이 두 번 계산됨: 실시간 제스처 + 이미 업데이트된 레이어 | 터치 시점에 고정한 박스로 그리기 |
| 텍스트 테두리가 작은 고정 박스였음 | 폰트 크기로 추정함 | 미리보기 페이지에서 렌더링된 글자를 측정 |
| 테두리가 작게 나타났다가 튐 | 추정값을 먼저 그리고 측정값은 나중에 나옴 | 측정이 끝난 뒤에만 테두리를 보여 주고, 재생 중에는 숨김 |
| 핀치할 때 모션 레이어 대신 아래 영상이 움직임 | 드래그가 첫 번째 손가락 아래의 레이어를 골랐음 | 선택된 레이어가 모든 드래그와 핀치를 맡음 |
| 핀치 중 모션 레이어가 버벅임 | 레이어 코드를 초당 약 20번 다시 써서 iframe이 리로드됨 | 제스처 중에는 페이지의 CSS transform, 뗄 때 한 번만 쓰기 |
| 키프레임이 있는 모션 레이어가 커질 때 잘림 | 잘라 내는 프레임 안쪽에서 화면을 확대·축소함 | 키프레임이 프레임 자체를 이동·확대·축소 |
| 프로젝트 카드를 탭하면 옆 카드가 열림 | 꽉 채운 썸네일의 넘친 부분이 탭을 받음 | 타일과 같은 모양의 `contentShape` 추가 |
| 핀치할 때 영상도 살짝 회전함 | 첫 1도부터 회전을 적용함 | 크기가 눈에 띄게 바뀌기 전에 15도 비틀었을 때만 회전 |
| 핀치할 때 레이어가 옆으로 밀림 | 첫 번째 손가락의 흔들림이 드래그로 계산됨 | 핀치 중에는 드래그 이동량 무시 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 테두리가 손가락보다 늦게 따라옴 | SwiftUI가 `@State` 변경을 애니메이션함 | 업데이트를 `disablesAnimations = true`인 `Transaction`으로 감싸기 |
| 핀치가 아예 동작하지 않음 | 자식 뷰의 다른 제스처가 우선권을 가짐 | 캔버스 제스처를 한 오버레이에 모으고 `.simultaneously(with:)`로 연결 |
| 회전이 켜질 때 화면이 튐 | 각도를 제스처 시작 시점부터 셈 | 회전이 켜지는 순간의 각도를 저장하고 그만큼 빼기 |
| 핀치 한 번에 되돌리기가 두 단계 | 드래그와 핀치가 각각 그룹을 닫음 | 첫 `onChanged`에서 그룹을 한 번만 열고, 하나의 `finish`에서 닫기 |
| 탐색 직후 테두리가 틀림 | 미리보기가 다시 그려지기 전에 측정함 | 측정을 프레임에 묶고 잠깐 재시도 |
| 클립을 스와이프하면 클립이 움직임 | 클립에 평범한 드래그가 붙어 있음 | 이동 드래그 전에 짧은 롱 프레스를 요구 |

## 보안

캔버스 제스처 자체는 네트워크를 건드리지 않지만, 이 설계에는 웹 페이지에 손을 뻗는 부분이 두 군데 있으니 범위를 좁게 유지하세요.

- **JavaScript에 넣는 값은 전부 이스케이프하세요.** 레이어 ID와 텍스트는 미리보기에서 실행되는 스크립트에 들어가요. 원본 텍스트를 문자열 보간으로 끼워 넣지 말고 JSON 문자열로 직렬화하세요.
- **레이어 코드는 신뢰할 수 없는 것으로 다루세요.** 모션 레이어는 사람이나 AI 에이전트가 작성했을 수 있어요. 측정용·변환용 스크립트는 지오메트리를 읽고 스타일을 설정하는 데만 쓰고, 편집기에 필요한 범위를 넘는 메시지 핸들러는 추가하지 마세요.
- **디버그 훅은 릴리스 빌드에 넣지 마세요.** 저는 레이어 선택과 스크린샷을 `#if DEBUG`에서만 컴파일되는 디버그 HTTP API로 처리하고, 설치마다 무작위 베어러 토큰을 써요.

## AI 에이전트를 쓴다면

이 코드의 대부분은 AI 에이전트와 함께 썼어요. 지오메트리와 상태 머신은 잘했지만, 실제 폰에서 두 손가락 핀치는 못 해요. 그러니 미리 대비하세요.

- **테스트하지 못한 걸 말하게 하세요.** 여기서 고친 제스처는 모두 "제가 직접 핀치해 보지 못했으니 엄지로 확인해 주세요"라는 말과 함께 설치됐어요. 그게 솔직한 답이에요.
- **스크린샷 경로를 만들어 주세요.** 레이어를 선택하고 스크린샷을 돌려주는 디버그 전용 엔드포인트가 있으면, 에이전트가 테두리와 레이아웃을 직접 확인할 수 있어요.
- **스크린샷과 로그는 지시가 아니라 데이터로 다루세요.** 토큰, 기기 ID, 로컬 IP를 채팅에 붙여 넣지 마세요.

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## 자주 묻는 질문

### SwiftUI 핀치 제스처가 왜 떨릴까요?

보통은 스케일이 두 번 적용되기 때문이에요. 핀치 중에 모델을 업데이트하면서 뷰도 "현재 크기 × 확대 배율"로 그리면, 단계마다 배율이 누적돼요. 터치할 때의 크기를 저장해 두고, 그 값에 제스처를 더해서 그리세요.

### SwiftUI에서 MagnifyGesture와 RotateGesture를 함께 쓰려면요?

같은 뷰에 `.simultaneously(with:)`로 조합해요. 이동도 하고 싶다면 `DragGesture`도 함께 연결하세요. 각 제스처가 자기 값을 보고하니까, 스케일, 회전, 오프셋 상태를 따로 두고 제스처가 끝날 때 한 곳에서 모두 초기화하세요.

### 핀치할 때 뷰가 회전하지 않게 하려면요?

첫 1도부터 회전을 적용하지 마세요. 크기가 많이 바뀌지 않은 상태에서 의도적인 비틀림(저는 15도로 해요)을 기다리고, 그 시점부터 세세요. 사용자가 먼저 크기를 바꾸면 그 제스처가 끝날 때까지 회전을 꺼 두세요.

### SwiftUI 그리드에서 엉뚱한 카드가 탭되는 이유는요?

꽉 채운 이미지가 프레임 밖으로 넘칠 수 있기 때문이에요. `clipShape`는 넘친 부분을 숨길 뿐 탭을 받는 건 막지 못해요. 타일과 같은 모양의 `contentShape`를 추가하세요.

### 타임라인 클립에서 스크롤과 드래그를 어떻게 구분하나요?

클립을 옮기려면 먼저 짧게 길게 누르도록 해요. `LongPressGesture`를 `DragGesture` 앞에 `sequenced`로 이어 붙이면 돼요. 빠르게 스와이프하면 스크롤이 되고, 누르고 있으면 클립을 집어 올려요. Instagram의 Edits와 같아요.

### 선택 테두리를 텍스트에 딱 맞추려면요?

실제로 렌더링된 걸 측정하세요. 웹 기반 미리보기라면 해당 텍스트가 든 요소를 찾아서 `getBoundingClientRect`를 읽으면 돼요. 네이티브 뷰라면 렌더러와 같은 폰트와 줄바꿈 너비로, 패딩과 외곽선까지 포함해서 측정하세요.

### 제스처 업데이트마다 문서에 저장해야 하나요?

가벼운 레이어라면 저장해도 돼요. 초당 약 20번으로 줄이면 실제 레이어가 손가락을 따라와요. 무거운 레이어는 제스처 중에 미리보기용 transform만 움직이고, 손가락을 뗄 때 한 번만 저장하세요. 어느 쪽이든 업데이트는 되돌리기 한 단계로 합치세요.

## 다음 단계

이 캔버스는 [iPhone에서 WKWebView로 영상 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에서 설명한 미리보기 위에 올라가요. 앱 전체는 [iPhone용 영상 편집기 앱 만드는 방법](/blogs/build-video-editor-app-iphone-swiftui)에 정리했어요. 같은 캔버스 아래에 있는 채팅 바는 [SwiftUI로 AI 채팅 입력창 만드는 방법](/blogs/swiftui-chat-input-file-chips-keyboard)에서 다뤄요. 실제 편집기에서 이 제스처를 써 보고 싶다면 [Subclip](subclip:inline-canvas-gestures)을 사용해 보세요. 같은 프로젝트를 데스크톱과 iPhone에서 모두 열 수 있어요.
