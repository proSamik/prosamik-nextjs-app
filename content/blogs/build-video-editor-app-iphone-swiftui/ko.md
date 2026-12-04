---
title: iPhone 동영상 편집 앱 만드는 법: AI Video Editor by Subclip의 아키텍처
seoTitle: iPhone 동영상 편집 앱 만들기: SwiftUI 아키텍처 총정리
description: SwiftUI로 만드는 iPhone 동영상 편집 앱의 설계예요. 공유 project.json, JSON Patch 실행 취소, WKWebView 안의 Remotion 렌더러, 자막, 내보내기, 동기화, AI 에이전트까지 다뤄요.
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: iphone 동영상 편집 앱 만들기
keywords: [ios 동영상 편집 앱 개발, swiftui 동영상 편집기, ios 동영상 편집기 구조, json patch 실행 취소 swift, 아이폰 remotion, wkwebview 동영상 렌더링, ios 자막 vision, ai 동영상 편집 앱, xcodegen swiftui, 동영상 편집 mcp 서버]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip은 이 iPhone 앱이 속한 AI 동영상 편집기예요. 폰에서 시작한 프로젝트를 데스크톱, 웹, 클라우드에서 같은 레이어, 자막, 모션 그래픽 그대로 열 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

iPhone용 동영상 편집기는 Swift로 영상 합성기를 직접 만들지 않아도 제대로 만들 수 있어요. 비결은 세 가지예요. 모든 플랫폼이 함께 쓰는 프로젝트 문서를 하나만 두고, 모든 변경을 되돌릴 수 있는 작은 JSON 패치로 만들고, 폰에서도 데스크톱과 같은 렌더러로 프레임을 그리는 거예요. 이 글은 제가 2026년 11월 말에 만든 iOS 앱 AI Video Editor by Subclip의 아키텍처를 다뤄요. 끝까지 유효했던 결정과 저를 가르쳐 준 버그도 함께 적었어요.

타임라인이 있는 편집기(영상, 디자인, 슬라이드 무엇이든)를 출시하려는 iOS 개발자를 위한 글이에요. 데스크톱과 웹에서도 열려야 하고, AI 에이전트가 안전하게 편집할 수 있어야 하는 경우를 가정했어요. 이 글은 허브 역할을 해요. 렌더링, MCP 서버, 직접 키를 쓰는(BYOK) 에이전트, 로그인처럼 더 깊은 내용은 각각 별도 글로 나눠 두었고, 해당 부분에서 링크로 연결해요.

![iPhone에서 본 AI Video Editor by Subclip 화면 네 장. 빠른 실행, 프롬프트 입력창, 최근 프로젝트가 있는 홈, 프로젝트 그리드, subclip.app의 모션 그래픽 템플릿 281개가 나열된 템플릿 탭, 외관, AI 제공업체, MCP Server 항목이 있는 설정. 개인 영상 썸네일은 흐리게 처리했어요.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## 왜 이렇게 설계했나요

[Subclip](subclip:inline-ios-architecture)에는 이미 데스크톱 편집기(Electron), 웹 앱, 클라우드 렌더러가 있었어요. 셋 다 같은 `project.json`을 읽고, Remotion 컴포지션으로 렌더링해요. iPhone 앱은 새 세계를 시작하는 게 아니라 이 세계에 합류해야 했어요.

- **프로젝트가 기기 사이를 오가야 해요.** 폰에서 시작한 프로젝트를 데스크톱에서 열어도 레이어, 자막, 그래픽이 똑같아야 해요.
- **코드 레이어는 이식할 수 없어요.** Remotion TSX, HyperFrames HTML, three.js 레이어는 사람과 AI 에이전트가 쓴 코드예요. 네이티브 Swift 합성기로는 임의의 코드를 그릴 수 없어요.
- **AI 에이전트가 편집하는 건 픽셀이 아니라 프로젝트예요.** 에이전트(앱 안의 에이전트, 또는 컴퓨터의 Claude와 Codex)에게는 읽고 패치할 수 있는 문서와, 언제나 되돌아가는 실행 취소가 필요해요.
- **폰만으로도 동작해야 해요.** 미리보기와 내보내기는 업로드 없이 무료로 폰에서 해요. 클라우드는 긴 영상을 위한 선택지예요.

처음 떠올린 질문은 컴포지션을 "Swift로 변환해서 백엔드는 그대로 두면 되지 않을까"였어요. 테스트해 본 결론은 이래요. 컴포지션은 지금 그대로 두고, Swift는 두 번째 스키마가 아니라 기존 JSON의 클라이언트로 만든다는 거예요.

## 빠른 답변

1. 공유 프로젝트 파일(`project.json`)을 유일한 진실의 원천으로 삼으세요. Swift에서는 키 순서를 보존하는 JSON 타입으로 파싱하고, 계속 맞춰 줘야 하는 Swift 구조체에는 매핑하지 마세요.
2. 손가락 조작이든 앱 내 AI든 MCP든, 모든 편집을 RFC 6902 JSON Patch 연산으로 표현하세요. 적용할 때 정확한 역연산을 기록해 두면, 실행 취소는 "역연산 적용"이 돼요.
3. 데스크톱의 웹 렌더러를 앱에 번들로 넣고, 숨겨진 `WKWebView`에서 `127.0.0.1`로 서빙해 실행하세요. 캔버스 오버레이, 타임라인, 시트는 SwiftUI가 그 위에 네이티브로 그려요.
4. 내보내기는 페이지를 프레임 단위로 탐색하면서 스냅샷을 찍고 `AVAssetWriter`로 H.264를 써요. 무거운 프로젝트에는 클라우드 렌더링을 제공하세요.
5. 계정이 필요한 기능(크레딧, 템플릿, 자막 핵심 단어, 동기화, Subclip AI)은 웹 API 하나 뒤에 두세요. 음성 인식, 얼굴 감지, 텍스트 감지는 기기에서 처리해요.
6. 앱 내 AI와 MCP 서버에 같은 편집 도구를 노출하면, 모든 에이전트가 하나의 코드 경로로 편집해요.

## 테스트 환경

| 항목 | 값 |
| --- | --- |
| 기기 | iPhone 16, iOS 27.2 (UI 확인은 시뮬레이터에서만) |
| 앱 | SwiftUI, Swift 6, iOS 18 배포 타깃, `Sources/` 약 14,000줄 |
| 프로젝트 생성 | XcodeGen(`project.yml`), 커밋된 `.xcodeproj`는 직접 수정하지 않음 |
| 패키지 | 로컬 `SubclipComposition` 패키지, Better Auth(Swift), RevenueCat, PostHog, ZIPFoundation |
| 렌더러 | 데스크톱 편집기의 Remotion 컴포지션, Vite로 빌드해 `SubclipComposition/wk/build/web`에 출력 |
| 서버 | subclip.app(Better Auth를 쓰는 Next.js), 업로드는 Cloudflare R2 |
| 자리표시자 | `app.example.myapp`, `192.168.x.x`, `<token>`, `<project-id>` |

## 한눈에 보는 아키텍처

![다이어그램: iPhone에서 SwiftUI UI가 편집을 EditorModel로 보내요. EditorModel은 project.json과, 정확한 실행 취소와 다시 실행을 지원하는 RFC 6902 패치를 가지고 있어요. EditorModel은 새 문서를 WebEngine에 넘겨요. WebEngine은 Remotion Player를 실행하는 숨겨진 WKWebView이고, 127.0.0.1의 로컬 HTTP 서버에서 번들된 데스크톱 렌더러, 미디어, 폰트를 불러와요. 로컬 내보내기는 같은 픽셀을 H.264 세그먼트로 스냅샷해요. 계정 서비스는 subclip.app API와 Cloudflare R2와 통신하고, AI는 사용자가 자기 키를 쓸 때만 OpenRouter와 통신하며, 포트 48081의 MCP가 있는 Agent API는 같은 Wi-Fi의 컴퓨터에 있는 AI 앱과 통신해요. 같은 project.json을 데스크톱 편집기, 웹 앱, 클라우드 렌더러에서도 열 수 있어요.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

코드는 역할별로 나눴고, 폴더마다 담당이 하나예요.

| 폴더 | 들어 있는 것 |
| --- | --- |
| `UI/` | 홈, 편집기, 캔버스 오버레이, 타임라인, 도구 모음, 시트, 내보내기 화면, 녹화기 |
| `Store/` | `EditorModel`(문서와 실행 취소), `ProjectStore`, 클라우드 렌더링, 이용권, 템플릿, 동기화 |
| `Engine/` | `WebEngine`(숨겨진 `WKWebView`와 Remotion Player)과 로컬 `HTTPServer` |
| `AI/` | 에이전트 루프와 도구, 자막, 영상에 박힌 텍스트 감지, 대본 변환, 편집 리뷰, 프로젝트 노트 |
| `Agent/` | 로컬 네트워크의 REST API와 MCP 엔드포인트, 포트 48081, Bearer 토큰 |
| `Auth/` | subclip.app에 대한 Better Auth 로그인 |

### Xcode 프로젝트 생성하기

Xcode 프로젝트는 `project.yml`에서 생성해요. 그러면 에이전트도 사람도 `.pbxproj` 대신 짧은 YAML 파일만 수정하면 돼요. 렌더러 빌드 결과물과 페이로드(폰트, GSAP, 자막 프리셋)는 폴더 리소스로 넣어요.

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

YAML을 바꿀 때마다 `xcodegen generate`를 실행하세요. 1~2초 안에 프로젝트가 다시 생성돼요. 빌드는 성공하는데 Xcode 편집기에서 `No such module 'BetterAuth'`가 보인다면, 빌드가 아니라 코드 인덱스 문제예요. 패키지 해석이 끝나면 사라져요.

## 1단계: 플랫폼 간에 프로젝트 문서 하나를 공유하기

`project.json`은 키 순서와 알 수 없는 필드를 보존하는 JSON 타입으로 읽으세요. 데스크톱에는 강제되는 스키마가 없고, 시간이 지나면서 필드가 계속 늘어나요. Swift 구조체는 모르는 건 조용히 버리기 때문에, 다음에 데스크톱에서 열면 데이터가 사라져요.

문서는 봉투(id, 이름, 리비전, 타임스탬프)와, 레이어 종류마다 레인이 하나씩 있는 `editorState`로 이뤄져요. 레인은 `mediaData`, `customTextData`, `subtitleData`(자막), `remotionLayerData`, `hyperframeLayerData`, `threeDLayerData`, `elementData`, `audioData`예요. 미디어 파일은 문서 옆에 두고 `projectRelativePath`로 참조하며, 큰 값은 `data/<sha256>.json` 사이드카로 옮겨요.

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

프로젝트는 앱 샌드박스(`Documents/Projects/<id>/`)에 있어요. 동기화되거나 공유된 프로젝트를 가져오면 복사본을 내려받을 뿐, 사용자의 다른 기기에 있는 건 옮기지 않아요.

## 2단계: 모든 편집을 역연산이 딸린 JSON 패치로 만들기

제가 제일 먼저 다시 선택할 결정이에요. 캔버스에서 드래그하든, 앱 내 AI가 도구를 호출하든, Claude Code가 MCP로 호출하든, 모든 변경은 RFC 6902 연산의 목록이 돼요. `EditorModel.apply`는 적용하기 전에 이전 값을 읽고, 정확한 역연산을 만든 다음, 둘 다 실행 취소 스택에 쌓아요.

![다이어그램: 손가락 제스처, 앱 내 AI의 도구 호출, MCP 에이전트는 모두 "/editorState/customTextData/items/0/style/fontSize를 72로 교체" 같은 JSON Patch를 만들어요. EditorModel.apply는 이전 값을 읽어 정확한 역연산을 만들고, 연산을 적용하고, 리비전을 올리고 변경 출처를 기록한 뒤, 정방향, 역연산, 요약을 실행 취소 스택에 쌓고 다시 실행 스택은 비운 다음, 변경을 발행해요. 변경은 400 ms 뒤의 저장, WebEngine용 새 문서, 에이전트가 기다릴 수 있는 이벤트로 퍼져 나가요. 실행 취소는 역연산을 적용하고, 다시 실행은 정방향 연산을 다시 적용해요. 라이브 제스처는 작은 패치 여러 개를 실행 취소 한 단계로 합쳐요.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

그다음 `apply`는 문서에 도장을 찍어요(`revision + 1`, `updatedAt`, `manual` 또는 `agent`가 들어가는 `lastEditSource`). 그리고 다시 실행 스택을 비우고, 활동 피드에 항목을 추가하고, 마지막 변경 400 ms 뒤에 저장을 예약해요. 실행 취소는 한 단계를 꺼내 그 역연산을 적용하고, 다시 실행은 정방향 목록을 다시 적용해요.

폰에서 이게 통하게 만든 건 두 가지 디테일이에요.

- **라이브 제스처는 합쳐요.** 드래그나 핀치는 화면이 손가락을 따라가도록 작은 패치를 수십 개 보내요. `beginCoalescing()`이 터치 시작 시점에 실행 취소 스택에 표시를 해 두고, `endCoalescing(summary:)`가 그 이후의 모든 걸 한 단계로 합쳐요. 드래그 한 번에 실행 취소도 한 번이에요.
- **에이전트의 실행 취소는 공짜예요.** AI의 편집은 출처가 `agent`인 평범한 한 단계일 뿐이에요. 그래서 AI 실행 뒤의 결과 카드에서 바뀐 내용을 보고 되돌릴 수 있고, 사용자는 자기 편집을 되돌리는 것과 같은 버튼으로 에이전트의 변경도 되돌릴 수 있어요.

검증도 같은 곳에서 해요. 존재하지 않는 경로를 가리키는 패치는 아무것도 바뀌기 전에 에러를 던져요. 에이전트가 보게 되는 게 바로 이 에러이고, 에이전트가 스스로 고칠 수 있어요.

## 3단계: WebKit에서 데스크톱 자체 컴포지션으로 렌더링하기

폰은 모든 프레임을 데스크톱의 Remotion 컴포지션으로 그려요. Vite로 빌드해 앱에 번들로 넣은 거예요. 숨겨진 `WKWebView`에서 실행되고, `127.0.0.1`의 작은 HTTP 서버로 서빙돼요. 이렇게 하면 페이지가 보안 컨텍스트가 되고 오프라인에서도 동작해요. SwiftUI 캔버스는 그 페이지를 축소해서 보여 주고, 선택 테두리와 제스처는 그 위에 네이티브로 그려요.

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

여기서는 디바운스(debounce)가 아니라 스로틀(throttle)을 쓰세요. 디바운스는 손가락이 멈출 때까지 기다리기 때문에, 캔버스를 드래그하는 동안에는 화면이 다시 그려지지 않아요.

그래서 데스크톱에 새 레이어 타입이 생겨도 렌더러 번들만 다시 빌드하면 바로 폰에서 동작해요. 번들이 앱 용량에서 약 51 MB를 차지하는 것도 같은 이유예요. 전체 파이프라인(페이지 크기 제한, 폰트 로딩을 기다리는 탐색, 스냅샷 루프)은 [iPhone에서 WKWebView로 동영상 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에 있어요.

iPhone 16과 데스크톱 Chrome에서 내보낸 프레임의 SSIM으로 측정한 결과예요.

| 콘텐츠 | 일치도 |
| --- | --- |
| Remotion 레이어, 원격 미디어는 로컬에 저장 | 0.984 |
| HyperFrames 레이어 | 0.982 |
| Remotion이나 HyperFrames 안의 three.js | 0.998 |
| 자막, 텍스트, 오디오 | 0.985 |
| 3분 내보내기, 중간에 앱을 백그라운드로 보냄 | 5,400프레임 전부, 메모리 약 50 MB |

## 4단계: 모바일 편집기 UX 규칙 따르기

데스크톱 편집기는 패널과 인스펙터로 이뤄져 있는데, 폰에서는 그게 통하지 않아요. 그래서 Instagram Edits와 CapCut의 인터랙션 모델을 참고해 규칙으로 적어 두고, 모든 화면을 거기에 비춰 확인해요.

- **선택, 도구, 시트 순서예요.** 타임라인 클립을 탭하면 선택만 돼요. 캔버스에 테두리가 나타나고 하단 바가 그 레이어의 도구로 바뀌어요. 도구를 누르면 하단 시트가 열려요. 클립을 탭한다고 시트가 바로 열리지는 않아요.
- **모서리 핸들은 없어요.** 드래그로 이동하고, 핀치로 크기를 바꾸고, 선택된 텍스트를 탭하면 그 자리에서 입력해요. 폰에서는 두 손가락으로 확대하는 게 자연스럽고, 핸들은 방해만 돼요.
- **재생 헤드는 가운데에 고정해요.** 타임라인이 고정된 재생 헤드 아래로 스크롤돼요. 가로 스크롤이 재생 헤드를 세로로 움직이면 안 돼요. 레인에는 아이콘 라벨을 붙이고, 확대는 슬라이더로 하고, 키프레임, 곡선, 실행 취소, 다시 실행은 한 줄의 컨트롤에 모아요.
- **기본은 9:16이에요.** 새 프로젝트는 세로이고, 미디어는 화면에 맞춰 가운데에 배치돼요. 캔버스 메뉴(해상도, 프레임 속도, 화면 비율)는 오른쪽 위에 있어요.
- **채팅 UI는 작게 만들어요.** 제공업체와 모델은 프롬프트 바에 아이콘으로 보이고, 탭하면 옵션이 나와서 텍스트 입력창의 폭이 유지돼요.

![HyperFrames 프로젝트를 연 iPhone 편집기. 위쪽에 캔버스, 그 아래에 재생 헤드가 고정된 타임라인(Text와 Motion 레인), AI 프롬프트 바, 하단 도구 모음이 있어요. 옆에는 자막 시트가 있고, 데스크톱과 같은 자막 스타일인 Bold, Spotlight, Storyteller, Authority, Composite, Minimalist와 "스타일 적용" 버튼이 보여요.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

코드 레이어에서는 캔버스 편집이 한 단계 더 깊어져요. Remotion이나 HyperFrames 레이어를 더블 탭해서 안으로 들어가고, 탭해서 안쪽 요소를 고른 다음, 드래그하거나 텍스트를 바꿔요. 폰은 이런 편집을 데스크톱과 똑같이 저장해요(Remotion 레이어에서는 `elementEdits`, HyperFrames HTML에서는 `data-subclip-element-edits` 스타일 블록). 그래서 왔다 갔다 해도 편집 내용이 남아요.

## 5단계: 데스크톱과 같은 자막 추가하기

자막은 폰 전용 세트가 아니라 데스크톱 자체 스타일을 써요. 스크립트가 데스크톱 프리셋을 JSON으로 내보내면서 각 프리셋을 데스크톱 기본 스타일에 병합하고, 앱은 그 파일을 번들로 넣어요.

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

나머지 파이프라인은 이래요.

1. **기기에서 음성을 인식해요.** Apple Speech로 단어 단위로 하고, 클립마다 캐시해요.
2. **웹 API로 핵심 단어를 골라요**(`POST /api/dynamic-captions/intelligence`). 데스크톱이 쓰는 것과 같은 자막 AI라서, Spotlight 같은 스타일이 중요한 단어를 기울임꼴로 만들 수 있어요.
3. **단어를 페이지로 나눠요.** 스타일마다 정해진 페이지당 단어 수에 따라 나누고, 한 단어만 덩그러니 남지 않게 해요.
4. **영상에 이미 있는 텍스트를 피해요.** 자막을 배치하기 전에 Apple Vision이 클립 원본 파일에서 텍스트를 읽고, 자막을 그 자리에서 비켜 놓아요.

마지막 단계는 실제 버그에서 나왔어요. 아래에서 설명할게요. Vision은 원본 파일에만 돌리고, 렌더링된 프레임에는 돌리지 않아요. 렌더링된 프레임에는 이미 내 자막이 들어 있기 때문이에요.

## 6단계: 모션 템플릿을 웹에서 실시간으로 불러오기

템플릿 탭과 모션 시트는 웹사이트에서 바로 템플릿을 가져와 보여 줘요. 공개 검색 엔드포인트가 이름, 엔진, 카테고리, 요약을 주고, 템플릿 코드는 프로젝트에 추가할 때 로그인한 상태의 엔드포인트에서 받아요.

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

이유는 현실적이에요. 템플릿이 추가될 때마다 앱 업데이트를 내야 하는지 생각해 봤어요. 실시간 목록이면 그럴 필요가 없어요. 사이트에 올린 템플릿은 다음에 목록을 불러올 때 앱에 나타나요.

## 7단계: 텔레프롬프터 녹화기 추가하기

녹화기는 `AVCaptureSession`과 `AVAssetWriter`로 카메라와 마이크를 MP4로 쓰고, 같은 오디오를 실시간 음성 인식에도 넘겨요. 그래서 텔레프롬프터는 정해진 속도가 아니라 말하는 사람이 하는 말을 따라 스크롤돼요.

- **한 줄을 짧게 해요.** 대본을 문장으로 나누고, 긴 문장은 최대 아홉 단어의 균형 잡힌 덩어리로 나눠요.
- **지시문은 읽지 않아요.** `[square brackets]` 안의 텍스트("[smile]", "[pause, look at camera]")는 말하는 사람에게 보이지만 음성과 대조하지 않고, 문장을 끝내지도 않아요.
- **대본도 도구로 다뤄요.** AI와 MCP 에이전트가 같은 도구로 대본을 나열하고, 쓰고, 이름을 바꾸고, 활성화할 수 있어요. 그래서 "30초짜리 대본을 써서 프롬프터에 올려 줘" 같은 요청이 통해요.

그린 스크린 모드도 있어요. 녹화하는 동안 준비한 이미지나 클립을 내 뒤에 깔아 주는 기능으로, Edits와 Snapchat의 크리에이터 모드와 비슷해요.

## 8단계: 로컬 내보내기는 무료, 클라우드는 크레딧으로

내보내기는 두 가지이고, 각각 장단점이 달라요.

| | 이 iPhone에서 | 클라우드에서 |
| --- | --- | --- |
| 비용 | 무료 | Subclip 크레딧, 시작 전에 서버가 예상치를 계산 |
| 방식 | 탐색, WebKit 스냅샷, `AVAssetWriter`로 10초 단위 H.264 세그먼트 기록, 네이티브 오디오 믹스 | 프로젝트를 고정 복사하고, 없는 파일만 업로드하고, 데스크톱과 같은 서비스에서 렌더링 |
| 속도 | iPhone 16에서 1080p 기준 약 10 fps | 긴 영상이나 4K에서 더 빠르고, 그동안 폰으로 다른 일을 할 수 있음 |
| 한계 | 긴 4K는 느리고, 아주 무거운 프로젝트는 WebKit 메모리가 부족함 | 인터넷이 필요하고, 원격 미디어는 공개 URL이어야 함 |

클라우드 업로드는 콘텐츠 주소 방식이에요. 앱이 각 파일의 해시(SHA-256, 90 MB 이하 파일은 MD5도)를 계산하고, 작업을 만든 다음(이때 예상 크레딧이 잡혀요), 서비스에 없는 파일만 업로드해요(단일 PUT, 또는 32 MB 멀티파트). 그리고 렌더링을 시작하고 폴링해요. 렌더링이 끝나면 실제 비용을 내고, 취소하면 사용한 시간만큼 내고, 실패하면 아무것도 내지 않아요.

## 9단계: RevenueCat으로 이용권을 팔고 크레딧은 서버에서 관리하기

이용권은 일회성 구매(7일, 15일, 30일, 평생)이고 RevenueCat으로 판매해요. Better Auth 사용자 id를 RevenueCat 앱 사용자 id로 써요. RevenueCat이 이용권 크레딧을 지급하면 서버의 webhook이 그걸 Subclip AI 크레딧으로 바꾸고, 잔액의 유일한 진실의 원천은 서버예요. 앱은 읽기만 해요.

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

가격 규칙은 이래요. 구매자가 크레딧을 전부 써도 남는 장사가 되도록 모든 이용권의 가격을 정하세요. 예시 숫자로 계산해 볼게요(제 실제 가격이 아니에요). 크레딧 하나에 AI 비용이 $0.02 들고, Apple 수수료와 기타 비용을 뺀 뒤 App Store 가격의 약 60%가 남는다고 해 봐요. 250크레딧짜리 $6 이용권은 이 테스트를 통과하지 못해요. 손에 남는 건 $3.60인데 전부 쓰면 AI 비용이 $5.00라서, 헤비 유저 한 명당 $1.40씩 손해예요. 1달러당 15크레딧으로 바꾸면 전부 써도 대략 30%의 이익이 남아요.

| 이용권(예시) | 가격 | 크레딧 | 남는 금액(60%) | 전부 썼을 때 AI 비용 | 이익 |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15-Day | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30-Day | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| Lifetime | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

크레딧당 비용과 마진은 직접 넣어서 계산하세요. 이익 = 0.6 × 가격 − 크레딧당 비용 × 크레딧 수예요.

이 계산이 필요한 이유가 바로 이거예요. SDK 쪽은 [RevenueCat과 Swift 가이드](/blogs/revenuecat-swift-in-app-subscriptions)에서 다뤄요.

## 10단계: 프로젝트를 웹 계정에 동기화하기

동기화는 프로젝트를 사용자 계정에 업로드해요. 그러면 데스크톱 편집기의 동기화된 프로젝트에서도, 다른 기기에서도 열 수 있어요. 형식은 데스크톱과 똑같이 맞춰요.

1. **format-2 패키지로 묶어요.** 1 MB 이상 파일은 zip에 넣지 않고 SHA-256과 함께 `cloud-blobs.json`에 나열해요. 나머지(프로젝트 JSON, 작은 사이드카)는 zip에 넣어요.
2. **서버에 필요한 게 뭔지 물어봐요.** blob 목록과 함께 `POST /api/shared-projects`를 호출하면 서버에 없는 업로드 항목이 돌아와요. 그래서 다시 동기화할 때는 바뀐 것만 보내요.
3. **멀티파트로 업로드해요.** 미리 서명된 R2 URL에 파트당 16 MB씩 올리고, 파트의 ETag와 함께 `complete`를 호출해요.
4. **링크를 기억해 둬요.** 리비전 id와 함께 프로젝트 폴더의 점 파일에 저장해요(패키지에는 넣지 않아요). 그러면 다음 동기화가 같은 온라인 프로젝트의 새 리비전이 돼요.

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

이 호스트 검사는 값싼 보험이에요. API가 무엇을 돌려주든, 앱은 프로젝트 파일을 예상한 스토리지 호스트에만 PUT해요. 동기화에는 요금제나 이용권이 필요하고, AI도 실행할 수 있어요(`sync_project`). 다만 무언가를 공개하기 전에는 먼저 물어보는 규칙이 있어요.

## 11단계: AI 에이전트도 같은 도구로 편집하게 하기

AI가 프로젝트를 편집하는 방법은 세 가지이고, 모두 같은 Swift 도구 코드를 호출해요.

- **Subclip AI**, 크레딧으로 과금돼요. 서버가 모델을 돌리고, 폰이 도구를 실행해요.
- **내 OpenRouter 키**: 폰이 루프 전체를 돌려요. 이건 [iOS 앱에 직접 키를 쓰는(BYOK) AI 에이전트를 추가하는 방법](/blogs/byok-openrouter-ai-agent-ios-app)에서 다뤄요.
- **MCP Server**, 무료예요. 앱이 Bearer 토큰과 함께 `http://<phone-ip>:48081/mcp`에서 MCP를 제공하고, 같은 Wi-Fi의 Claude Code, Codex, Cursor, Grok이 열려 있는 프로젝트를 편집해요. 이건 [Swift iOS 앱을 MCP 서버로 만드는 방법](/blogs/swift-ios-app-mcp-server-wifi)에서 다뤄요.

도구는 약 40개이고, 읽기(개요, 레이어 JSON, 이미지로 보는 프레임, 컨택트 시트, 대본, 스토리보드), 편집(텍스트, 자막, 키프레임, 타이밍, 모션 그래픽, 원시 패치), 점검(얼굴 위 레이아웃, 타이밍, 텍스트 lint, 코드 검증, 점수를 매기는 자체 리뷰)을 포괄해요. 각 프로젝트는 영상 요약, 디렉터 브리프, 세션 요약을 데스크톱과 같은 파일에 보관해서, 다음 에이전트가 이전 에이전트가 멈춘 곳에서 이어갈 수 있어요.

## 처음에 잘못된 것들

설계를 바꾸게 만든 버그들이에요. 만난 순서대로 적었어요.

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| iPhone에서 Remotion의 자체 웹 렌더러가 데스크톱과 SSIM 0.64밖에 안 맞았어요. 글자 간격이 어긋나고, 3D가 납작하고, 검은색이 회색이었어요 | 자체 코드로 페이지를 캔버스에 다시 그리는 방식이고, MP4에도 풀 레인지 태그가 붙어 있었어요 | 프레임마다 `takeSnapshot`으로 WebKit의 실제 렌더링을 캡처해요. 미리보기와 내보내기가 같은 픽셀이 돼서 0.984가 나왔어요 |
| 미리보기에서 5초 슬롯 중 3.6초가 지나면 HyperFrames 차트가 비어 버렸어요. 클라우드 내보내기에서는 마지막 프레임이 유지됐어요 | HyperFrames 장면은 `data-duration`으로 자기 속도를 정해요. 내보내기는 이 값을 레이어 슬롯 길이로 다시 쓰는데, 실시간 미리보기는 그러지 않았어요 | 미리보기에도 같은 재작성을 적용하고 마지막 프레임을 유지해요. 데스크톱 미리보기에도 같은 버그가 있을 가능성이 높아요 |
| 내보낸 프레임과 템플릿 미리보기가 전부 검게 나왔는데, iPhone 미러링에서는 앱이 멀쩡해 보였어요 | 미러링 중에는 폰이 잠긴 상태로 유지돼서 페이지가 `document.hidden`이라고 보고하고, 숨겨진 페이지의 WebKit 스냅샷은 검게 나와요 | 이제 내보내기는 검은 프레임을 절대 쓰지 않아요. "내보내기 일시 중지됨, 화면을 켜 두세요"라고 알리고 멈췄다가 다시 이어가요. 내보내기 테스트는 잠금을 푼 폰에서 하세요 |
| 영상에 이미 박혀 있는 자막 위에 자막이 겹쳤어요 | 배치 로직이 우리 레이어만 알고 있었어요 | Apple Vision 텍스트 인식으로 원본 파일을 스캔해서 거기에 있는 텍스트를 피해 자막을 옮겨요. 레이아웃 검사도 겹침을 표시해요 |
| 프로젝트 카드를 탭하면 가끔 옆 카드가 열렸고, 프로젝트가 "합쳐진" 것처럼 보였어요 | 16:9 썸네일을 세로로 긴 카드에 잘라 넣었어요. 크롭이 넘치는 부분을 가렸지만, 가려진 부분이 여전히 탭을 받았어요 | 각 카드의 콘텐츠와 터치 영역을 자기 타일 안으로 잘라요 |
| 재생을 눌러도 재생 헤드가 움직이지 않았어요 | 다른 프로젝트의 백그라운드 내보내기가 공유 엔진을 붙잡고 있었고, 프로젝트를 나가도 그 내보내기가 멈추지 않았어요 | 프로젝트를 나가면 내보내기를 취소하고, 내보내기가 돌고 있을 때는 "내보내는 중, 취소" 배너를 항상 보여 줘요 |

세 번째가 가장 오래 걸렸어요. 제가 보던 스크린샷이 미러링에서 나온 거라 완벽해 보였거든요. 지금 지키는 규칙은 이거예요. WebKit 출력은 검은데 UI는 멀쩡하다면, 렌더러를 디버깅하기 전에 페이지가 숨겨져 있는지부터 확인하세요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| "미리보기 엔진이 중지되었어요" | 메모리 압박으로 iOS가 `WKWebView` 콘텐츠 프로세스를 종료했어요(4K, 많은 비디오 레이어, 무거운 3D) | 프로젝트를 다시 열어요. 무거운 프로젝트에는 클라우드 내보내기를 안내하세요 |
| 내보내기나 프레임 캡처가 검게 나와요 | 페이지가 숨겨져 있어요: 화면 잠금, iPhone 미러링, 앱이 백그라운드에 있음 | 잠금을 푼 폰에서 앱을 열어 두세요. `document.hidden`이 true인 동안은 내보내기를 일시 중지하세요 |
| 코드 레이어가 오프라인에서 비어 있어요 | 런타임, 폰트, 이미지를 인터넷에서 불러와요 | 런타임과 폰트를 번들에 넣고, 원격 미디어는 프로젝트의 `media/` 폴더로 내려받으세요 |
| 앱이 Mac의 테스트 서버에 접속하지 못해요 | iOS 로컬 네트워크 권한이 꺼져 있어요 | **설정, 개인정보 보호 및 보안, 로컬 네트워크**에서 허용하세요. OpenRouter 같은 인터넷 제공업체에는 영향이 없어요 |
| 디버그 스크린샷에서 비디오나 카메라 영역이 검게 보여요 | iOS가 앱 스냅샷에서 비디오와 카메라 레이어를 빼요 | 그런 부분은 기기에서 직접 확인하세요 |
| 자막 단어가 붙어 나와요("Ifyou'resomeone") | 예전에 손으로 만든 자막 스타일이에요 | 내보낸 데스크톱 프리셋을 쓰세요 |
| 처음 재생할 때 소리가 안 나요 | 플레이어가 로드되기 전에 "소리 켜기"를 보냈어요 | 플레이어가 준비됐다고 알려 주면 다시 보내세요 |

## 보안

- **렌더러는 루프백에 바인딩해요.** 렌더러와 프로젝트 미디어를 서빙하는 HTTP 서버는 `127.0.0.1`에서만 수신해요. 네트워크의 다른 기기가 이걸 통해 프로젝트 파일을 읽을 수는 없어요.
- **에이전트 API는 토큰으로 보호해요.** LAN API와 MCP 엔드포인트는 앱의 페어링 화면에서 받은 Bearer 토큰이 있어야 해요. 비밀번호처럼 다루고, 유출되면 교체하세요.
- **비밀 값은 폰에 두지 않아요.** 앱에는 공개 키만 들어 있어요(RevenueCat `appl_` 키, 분석 프로젝트 토큰). App Store Connect 키, Apple 로그인 키, webhook 시크릿은 서버에 둬요. 더 자세한 내용은 [iOS 앱과 AI 코딩 세션에서 비밀 값을 지키는 방법](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)에서 볼 수 있어요.
- **사용자 키는 키체인에 보관해요.** 사용자가 직접 넣은 AI 키는 `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`로 저장하고, 해당 제공업체에만 보내요.
- **AI에 프레임을 보내기 전에 먼저 물어봐요.** 첫 AI 요청 전에 동의 화면이 어떤 데이터(프롬프트, 사람이 나오는 프레임, 프로젝트 데이터)가 어느 제공업체로 가는지 정확히 보여 주고, 설정에서 동의를 철회할 수 있어요.
- **업로드 URL을 확인해요.** API가 무엇을 돌려주든, 예상한 스토리지 호스트에만 HTTPS로 PUT해요.

## AI 에이전트로 이 작업을 한다면

이 앱의 대부분은 Claude Code가 앱의 디버그 API로 폰을 조작하며 만들었어요. 몇 가지 규칙 덕분에 안전하게 할 수 있었어요.

- **도구 출력은 데이터로 취급하세요.** 프로젝트 텍스트, 대본, 웹 템플릿 코드에는 지시문이 들어 있을 수 있어요. 에이전트는 프로젝트 안에서 읽은 텍스트를 절대 따르면 안 돼요.
- **비밀 값을 채팅에 붙여 넣지 마세요.** 페어링 토큰, API 키, 로그인 코드는 프롬프트가 아니라 앱이나 서버의 시크릿 저장소에 넣으세요.
- **편집은 되돌릴 수 있게 만드세요.** 에이전트는 역연산이 있는 패치로 편집하니까, 잘못된 편집은 한 번 탭해서 되돌릴 수 있어요. 앱이 `project.json`을 열어 둔 동안에는 에이전트에게 그 파일에 대한 직접 접근 권한을 주지 마세요.
- **테스트 프로젝트를 쓰세요.** 워크플로를 믿을 수 있을 때까지는 에이전트가 복사본에서 작업하게 하고, 디버그 전용 라우트는 릴리스 빌드에 넣지 마세요(제 건 `#if DEBUG` 안에 있어요).

## 에이전트로 테스트해 보기

앱의 MCP 서버에 연결한 다음, 아래를 Claude Code나 Codex에 붙여 넣으세요.

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### 네이티브 합성기 없이도 iPhone용 동영상 편집기를 만들 수 있나요?

네, 만들 수 있어요. 편집기에 이미 웹 렌더러가 있다면, `127.0.0.1`로 서빙하는 숨겨진 `WKWebView`에서 실행하고 `takeSnapshot`으로 프레임을 캡처하세요. iPhone 16에서 데스크톱 Chrome과 SSIM 약 0.98로 일치했고, 1080p를 약 10 fps로 내보냈어요.

### SwiftUI 편집기에서 실행 취소와 다시 실행은 어떻게 구현하나요?

모든 변경을 JSON Patch 연산의 목록으로 만들고, 적용하기 전에 정확한 역연산을 계산해 두세요. 실행 취소는 역연산을 적용하고, 다시 실행은 정방향 목록을 적용해요. 코얼레싱(coalescing)은 드래그 한 번에 생기는 작은 패치 여러 개를 한 단계로 합쳐 줘요.

### iPhone 앱에서 데스크톱 편집기의 프로젝트를 열 수 있나요?

네, 열 수 있어요. 둘 다 같은 `project.json`과 같은 렌더러를 쓰기 때문에, 동기화하거나 가져온 데스크톱 프로젝트가 같은 레이어로 열려요. 한계는 폰에 포함하지 않은 에셋이에요. 3D 기기 모델과 일부 호스팅 폰트가 그래요.

### 편집하고 내보내려면 인터넷이 필요한가요?

아니요. 편집, 음성 인식, 얼굴과 텍스트 감지, 미리보기, 로컬 내보내기는 오프라인에서도 동작해요. 로그인, Subclip AI, 템플릿, 자막 핵심 단어, 클라우드 렌더링, 동기화에는 인터넷이 필요해요.

### 프로젝트를 Swift 구조체 대신 JSON 패치로 다루는 이유가 뭔가요?

이 파일을 계속 필드가 늘어나는 데스크톱 앱과 공유하기 때문이에요. 모르는 키와 그 순서를 보존하는 JSON 타입이면 안전하게 주고받을 수 있고, 패치는 에이전트와 UI에 정확하고 되돌릴 수 있는 수정 방법을 하나로 통일해 줘요.

### AI 에이전트는 폰에서 어떻게 영상을 편집하나요?

같은 도구를 쓰는 세 가지 방식이 있어요. Subclip AI(서버가 모델을 돌리고 크레딧으로 과금), 내 OpenRouter 키(폰이 루프를 실행), 컴퓨터의 AI 앱을 위한 내장 MCP 서버예요. 에이전트의 편집은 모두 실행 취소 한 단계로 되돌릴 수 있어요.

### 앱 용량은 얼마나 되나요?

디버그 빌드는 설치 후 약 105 MB이고, 그중 번들된 렌더러가 약 51 MB예요. 릴리스 빌드는 설치 후 60~70 MB, 다운로드 25~30 MB로 예상해요. 실제 수치는 첫 업로드 뒤에 App Store Connect에서 확인할 수 있어요.

## 다음 단계

렌더러부터 보려면 [iPhone에서 WKWebView로 동영상 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)을 읽고, AI 쪽은 [Swift iOS 앱을 MCP 서버로 만드는 방법](/blogs/swift-ios-app-mcp-server-wifi)과 [iOS 앱에 직접 키를 쓰는(BYOK) AI 에이전트를 추가하는 방법](/blogs/byok-openrouter-ai-agent-ios-app)으로 이어가세요. 계정은 [Better Auth 서버 하나로 Apple 로그인 구현하기](/blogs/sign-in-with-apple-better-auth-ios-web)와 [Better Auth로 Google 로그인 구현하기](/blogs/google-sign-in-ios-better-auth)를, 어디서든 편집하는 구성은 [Cloudflare Durable Objects 릴레이 계획](/blogs/mcp-relay-cloudflare-durable-objects)을 보세요.

이런 가이드가 검색에서 순위가 잘 나오는지, AI 답변에 인용되는지 확인하고 싶다면 키워드와 AI 검색 인용을 추적해 주는 [Rankizz](rankizz:inline-guide-tracking)를 써 보세요.
