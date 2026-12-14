---
title: Claude Code로 App Store 스크린샷, 헤더, 검색 동영상을 만든 방법
seoTitle: Claude Code로 만든 App Store 스크린샷, 헤더, 검색 동영상
description: Claude Code가 Figma와 HyperFrames로 앱 네 개의 App Store 스크린샷, 헤더 동영상, 검색 결과 동영상을 만들고 API로 올린 과정을 정리했어요.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store 스크린샷 생성기, app store 스크린샷 만들기, app store 헤더 이미지, app store 검색 결과 동영상, claude code app store 스크린샷, figma mcp 스크린샷, app store 스크린샷 크기 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip은 macOS 앱과 MCP 도구를 갖춘 AI 동영상 편집기예요. App Store 스크린샷과 미리보기에 필요한 AI 손, 인물 사진, 말하는 아바타 영상을 에이전트가 직접 만들 수 있어요.
rankizzBlurb: Rankizz는 App Store 키워드 순위와 앱 가이드의 검색 순위, AI 검색 인용 여부를 추적해요. 새 스토어 페이지를 공개한 뒤 확인하기 좋아요.
---

Claude Code에 일을 하나 맡겼어요. 제 iOS 앱 [Subclip](subclip:inline-viral-captions)의 Viral Captions 2.0 버전 App Store 페이지를 통째로 만드는 일이요. iPhone 스크린샷 6장, iPad 스크린샷 6장, 새로 생긴 제품 페이지 헤더 이미지, 5초짜리 검색 결과 동영상을 만들어 2.0 초안에 전부 올려야 했어요. Claude Code는 이걸 터미널 세션 하나에서 다 해냈어요. MCP 서버로 Figma를 조작하고, 앱의 실제 화면, AI 이미지와 말하는 아바타, ImageMagick, HyperFrames, App Store Connect API를 썼어요. 그다음 같은 파이프라인을 앱 세 개, AI Video Editor, Mirror Howl, Panda Stream에도 돌렸어요. 이번에는 앱마다 헤더 동영상과 검색 결과 동영상을 하나씩 만들었어요.

이 글은 그 작업 전체를 순서대로, 망가졌던 부분까지 담았어요. 템플릿이 아니라 내 실제 앱을 쓰는 "App Store 스크린샷 생성기"를 원하고, 클릭은 에이전트에게 맡겨도 괜찮은 인디 개발자를 위한 글이에요. Mac, Figma, Claude Code(또는 MCP를 지원하는 다른 에이전트), App Store Connect 계정이 필요해요.

![Viral Captions 2.0의 최종 iPhone App Store 스크린샷 6장이 흰색에서 페리윙클로 이어지는 그라데이션 위에 나란히 있어요. 1: Subclip 로고, "in one tap"이 남색 필기체로 된 "Add viral captions in one tap", 그리고 "Dynamic Captions" 캡션이 달린 남자가 보이는 iPhone을 든 손. 2: 스타일 그리드와 Spotlight 카드가 튀어나온 "12 caption styles that keep them watching". 3: 편집기, 머스터드색 스웨터를 입은 여자, 튀어나온 캡션 타임라인이 있는 "Every word perfectly timed". 4: 언어 칩이 튀어나온 "Captions in 99 languages". 5: 내보내기 설정 카드(Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos)가 튀어나온 "Export in 1080p ready for every feed". 6: 색상 행이 튀어나온 "Make it yours fonts and colors".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![8단계 파이프라인 다이어그램이에요. 1 레퍼런스(경쟁 앱 보드)가 스타일을 2 Talk to Figma MCP로 Figma 디자인에 넘기고, 여기서 나온 레이어를 3 앱의 실제 화면이 채워요. 이 화면이 Screen 레이어에 들어가기 전에 4 정리(9:41, 가격 정보 없음)를 거쳐요. 팝아웃 크롭은 5 AI 아바타와 손으로 이어지고, 여기서 나온 표지 슬라이드가 6 헤더 이미지 3840x1646으로, 같은 브랜드가 7 검색 동영상 1920x1280, 5초로, PNG와 MP4 파일이 8 UI 또는 API 업로드로 이어져요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## 빠른 답변

1. 경쟁 앱 스크린샷 세트 5~10개를 Figma 파일에 모으고 따라갈 스타일 하나를 골라요.
2. Talk to Figma MCP 서버로 Claude Code를 Figma에 연결하고, 슬라이드마다 배경, 화면, 기기 프레임, 팝아웃 카드, 헤드라인을 각각 별도 레이어로 만들게 해요.
3. 실기기에서 앱의 실제 화면을 얻어요. 저는 [Mirror Howl](/projects/mirror-howl)의 MCP 서버를 추천해요([최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight 베타](https://testflight.apple.com/join/3zDd4t7f)). 에이전트가 직접 앱을 열고, 이동하고, 스크린샷을 찍어요. 특정 화면을 바로 여는 디버그 전용 실행 인자를 두면 훨씬 빨라요.
4. 캡처를 모두 정리해요. 상태 막대는 9:41로, 가격, 요금제, 크레딧은 전부 빼요.
5. 사람과 손은 순수한 초록 화면을 든 모습으로 AI로 만들고, 초록색을 키잉으로 빼서 실제 화면을 안에 넣어요.
6. 헤더(3840x1646, 약 6초)와 검색 결과 동영상(1920x1280, 5초)을 HyperFrames로 만들어요. 앱 UI가 아니라 앱이 만들어 내는 결과를 보여 주고, 핵심 텍스트는 안전 영역 안에 두고, 모든 움직임이 끊김 없이 반복되게 해요.
7. App Store Connect에 파일을 끌어다 놓거나, App Store Connect API로 올려요. 스크린샷은 스크린샷 세트로, 헤더와 검색 동영상은 App Asset Library로요.

## 사용한 도구

| 도구 | 이번 작업에서 한 일 |
|---|---|
| Claude Code | 에이전트예요. 아래 모든 걸 터미널 세션 하나에서 돌렸어요 |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | 오픈 소스 Figma 플러그인과 WebSocket MCP 서버예요. 모든 슬라이드를 Figma에서 만들고 수정했어요 |
| Mirror Howl MCP | 실제 iPhone, iPad, Android 화면을 다루는 제 Mac 앱이자 MCP 서버예요. 실행, 탭, 스와이프, 스크린샷을 해요. 실제 화면을 캡처할 때 추천하는 방법이에요 |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media`로 손과 태블릿 이미지, 크리에이터 인물 사진, 말하는 아바타 영상을 만들었어요 |
| HyperFrames | HTML과 GSAP를 프레임 단위로 MP4로 렌더링해요. 헤더와 검색 결과 동영상에 썼어요 |
| ImageMagick | 상태 막대 정리, 크롭, 그린 스크린 키잉, 알파 없는 PNG로 합치기 |
| App Store Connect API 키 | 저장소 밖 `~/.appstoreconnect/`에 둔 `.p8` 키예요. 작은 Node 스크립트가 수명 짧은 JWT로 서명해요 |

![에이전트 하나, MCP 서버 세 개, CLI 몇 개를 보여 주는 다이어그램이에요. 가운데에 터미널 세션 하나에서 돌아가는 Claude Code가 있어요. 디자인은 Talk to Figma MCP(프레임, 텍스트, 이미지 채우기, 복제, 내보내기), 실제 화면은 Mirror Howl MCP(launch_app, tap_element, swipe, screenshot), AI 미디어는 Subclip MCP(이미지와 말하는 아바타용 generate_ai_media), 편집, 렌더링, 업로드는 셸 도구(ImageMagick, HyperFrames, App Store Connect API)로 해요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## 1단계: 레퍼런스 스타일 고르기

스타일을 새로 지어내지 말고, 이미 잘 먹히는 스타일을 따라 하는 데서 시작하세요. 저는 경쟁 앱의 App Store 스크린샷 보드를 Overview라는 Figma 페이지에 밝은 섹션과 어두운 섹션으로 나눠 모았고, Captions AI 스타일을 골랐어요. 흰색에서 페리윙클로 이어지는 그라데이션, 위쪽의 짧은 헤드라인, 가운데의 폰, 그리고 화면 밖으로 튀어나온 카드 하나예요.

그다음 에이전트가 슬라이드마다 따를 수 있게 규칙을 적었어요.

- 그라데이션은 폰 뒤에만 있고, 절대 앞에 오지 않아요.
- 헤드라인은 Inter Regular로 두 줄이에요. 너비 1290px 슬라이드 기준으로 첫 줄은 약 135~139px, 둘째 줄은 약 110px이에요.
- 필기체 태그라인은 표지에만 써요.
- 모든 슬라이드에 실제 앱 화면을 넣어요.
- 손은 iPhone 표지에만 한 손, iPad 표지에만 두 손이에요.

이런 규칙을 적어 두는 게 가장 싼 품질 관리예요. 나중에 나오는 수정 요청("글자가 너무 커요", "그라데이션이 왜 폰 위에 있어요")이 긴 대화 대신 규칙 한 줄로 끝나요.

## 2단계: Talk to Figma MCP로 Figma에서 디자인하기

Talk to Figma MCP를 쓰면 Claude Code가 실제 Figma 레이어를 만들고 고칠 수 있어요. 프레임, 사각형, 텍스트, 로컬 파일로 이미지 채우기, 복제, 부모 지정, 이동, 크기 조정, 채우기, 선, 모서리 반경, 이름 바꾸기, 삭제, 내보내기까지요. Claude는 플러그인 채널에 들어가 문서를 읽고, My Apps라는 페이지에 1290x2796 iPhone 슬라이드 6장과 2732x2048(가로) iPad 슬라이드 6장을 만들었어요. 그다음 나머지 앱 세 개도 같은 줄로 만들었어요. 설정 방법은 [AI 에이전트로 Figma에서 앱 목업 디자인하기](/blogs/design-app-mockups-figma-ai-agent-mcp)에, 데스크톱 없이 돌리는 방법은 [헤드리스 Linux VPS에서 Figma MCP 서버 돌리기](/blogs/figma-mcp-server-linux-vps-headless)에 정리해 뒀어요.

![앱 네 개가 앱마다 블록 하나씩 들어 있는 Figma My Apps 페이지예요. 맨 위는 Viral Captions로, iPhone 슬라이드 6장, 헤더와 예전 검색 결과 디자인, iPad 슬라이드 6장이 있어요. 그 아래로 AI Video Editor("Edit videos with AI, just say what you want", Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), Mirror Howl("Your iPhone on your Mac's screen", Share your screen, Your camera, Control it, Send files, Stays on your local network), Panda Stream(iPad 전용: "Your iPad is the streaming studio", Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac)이 이어져요. 블록마다 오른쪽에는 헤더와 검색 결과 동영상 포스터가 있고, 편집 가능한 프로젝트로 가는 링크가 달려 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

### 모든 요소를 편집 가능한 레이어로 두기

가장 쓸모 있었던 규칙은 Figma에서 아무것도 합치지 않는 거였어요. 슬라이드마다 이름이 붙은 별도 레이어로 이루어진 프레임이에요.

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

이렇게 하면 "텍스트를 40px 위로"나 "화면을 새 캡처로 바꿔 줘"가 도구 호출 한 번으로 끝나고, 나중에 직접 손으로 고칠 수도 있어요.

슬라이드 구성은 이랬어요.

| 슬라이드 | 헤드라인 | 튀어나오는 요소 |
|---|---|---|
| 01 표지 | Add viral captions / in one tap | 로고, 컬러 워드마크, "Dynamic Captions"가 보이는 폰을 든 손 |
| 02 | 12 caption styles / that keep them watching | 이름 라벨이 달린 선택된 스타일 카드 |
| 03 | Every word / perfectly timed | 편집기의 캡션 트랙 |
| 04 | Captions in / 99 languages | 언어 칩 |
| 05 | Export in 1080p / ready for every feed | 내보내기 설정 카드 |
| 06 | Make it yours / fonts and colors | 색상 행 |

### 팝아웃 카드 패턴

팝아웃 카드는 실제 스크린샷의 일부를 잘라 확대한 뒤 같은 자리 위에 올린 거예요. 그러면 슬라이드마다 시선이 기능 하나에 모여요. 잘 먹힌 방법은 이래요.

- 정리된 스크린샷에서 영역을 잘라요(ImageMagick `-crop`).
- 1.15~1.6배로 키워서 화면의 같은 자리 위에 가운데 맞춰 놓아요.
- 흰색 5px 선, 불투명도 90%, 모서리 반경 26~34.
- 그림자는 Figma 효과가 아니라 흐리게 만든 PNG를 별도 레이어로 아래에 깔아요.

### 부딪힌 한계

작업하는 동안 MCP에는 몇 가지 한계가 있었어요. 지금은 제가 포크한 Talk to Figma MCP에서 전부 고쳤고, 새 도구는 [최신 GitHub 릴리스](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest)에 들어 있어요. `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, 절대 좌표, 부모 안으로 복제, `pageId`, 이미지 축소예요. 한계마다 무엇이었고 이제 무엇을 쓰면 되는지 정리했어요.

- **회전 도구가 없었어요.** 이제 `nodeId`와 `degrees`를 넣은 `set_rotation`이 노드를 자기 중심으로 돌려요. 그래서 기울인 카드가 놓은 자리에 그대로 있어요.
- **`create_text`는 Inter만 됐어요.** 이제 `create_text`가 `fontFamily`와 `fontStyle`(예: "Montserrat"와 "Bold")을 받고, `fontWeight`도 계속 돼요. `set_text_style`은 이미 있는 텍스트의 폰트, 크기, `lineHeight`, `letterSpacing`, `textAlign`을 바꿔요. 폰트가 없으면 가장 가까운 스타일이나 Inter로 대체하고, 결과에 그렇게 알려 줘요.
- **이미지 채우기는 4096px까지예요.** Figma의 이 제한은 그대로지만, 이제 `set_image_fill`이 더 큰 PNG와 JPEG 파일을 서버에서 먼저 줄여요. 비율은 유지하고, 원래 크기와 보낸 크기를 알려 줘요. 4096px가 넘는 GIF와 WEBP는 여전히 먼저 줄여야 해요.
- **`move_node`와 `set_parent` 좌표가 부모 기준이었어요.** `absolute: true`를 넣으면 중첩된 프레임 안에서도 x와 y가 페이지 좌표가 돼요.
- **`clone_node`는 복제본을 원본의 부모 안에 뒀어요.** 템플릿 그룹 안이라면 복제본이 그룹 속으로 사라졌어요. 이제 `clone_node`가 `parentId`(프레임이나 페이지 ID)와 x, y를 받아서, 복제본이 원하는 자리에 바로 놓여요.
- **`parentId` 없이 `create_text`를 쓰면 지금 열려 있는 페이지에 생겼어요.** 이제 `create_text`, `create_rectangle`, `create_frame`이 `pageId`를 받고, 결과에 노드가 놓인 페이지가 항상 나와요.
- **텍스트 일부만 색을 바꿀 수 없었어요.** 두 가지 색 워드마크(남색 #153591의 "Sub", 청록색 #26C9D5의 "clip")는 그룹 하나 안의 텍스트 레이어 두 개였어요. 이제는 텍스트 레이어 하나에 `ranges` 목록을 넣은 `set_text_range_fill` 호출 한 번이면 돼요.
- **텍스트에 링크를 걸 수 없었어요.** 이제 `set_hyperlink`가 텍스트 레이어(또는 그 일부)에 URL을 걸어요. 보드에서 앱마다 블록이 편집 가능한 동영상 프로젝트로 연결되는 게 이 방법이에요.

이 변경은 [최신 릴리스](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest)의 업데이트된 MCP 서버와 Figma 플러그인이 있어야 돼요. 업데이트한 뒤에는 서버를 다시 시작하고 플러그인을 다시 실행하세요.

## 3단계: 앱의 실제 화면 얻기

스크린샷을 믿음직하게 만드는 건 실제 화면이고, 대부분의 생성기가 건너뛰는 부분도 이거예요. 여기 있는 모든 슬라이드는 실제 프로젝트가 들어간 실제 앱을 보여 줘요. 이런 화면을 가장 빨리 얻는 방법은 앱이 원하는 화면을 바로 열게 만들고, 실기기에서 에이전트가 캡처하게 하는 거예요.

![실제 화면을 열고, 캡처하고, 정리하고, 배치하는 다이어그램이에요. 실행 인자가 있는 디버그 빌드가 앱 안의 데모 프로젝트(기기에서 캡션을 전사한 것)로 실제 데이터가 담긴 화면을 열어요. Mirror Howl MCP가 앱을 실행하고 이동해 정확한 패널을 스크린샷으로 찍어요. ImageMagick이 원본 PNG를 9:41 상태 막대에 가격 정보가 없는 깔끔한 PNG로 바꿔요. 정리된 PNG는 슬라이드마다 Figma Screen 레이어에 들어가고, 잘라 낸 영역은 1.15~1.6배로 키우고 선과 그림자 레이어를 더한 팝아웃 카드가 돼요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### 화면을 바로 여는 디버그 실행 인자 추가하기

실행 인자를 쓰면 "화면 다섯 개를 탭해 넘기면서 운에 맡기기"가 실행 한 번으로 바뀌어요. 제 디버그 빌드는 이런 인자를 읽어요.

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

iOS에서는 `-key value` 형태의 실행 인자가 `UserDefaults`에 들어가요. 그래서 디버그 빌드에서 이걸 읽는 몇 줄만 있으면 돼요. 제 코드 그대로는 아니고, 아이디어만 보여 드릴게요.

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light`가 중요했어요. iPad는 다크 모드였는데 슬라이드는 밝은 테마거든요.

### 실제 데이터 말고 데모 프로젝트 쓰기

화면에는 진짜처럼 보이면서 개인 정보는 하나도 없는 콘텐츠가 필요해요. 저는 짧은 말하는 아바타 영상(5단계)을 만들고, 작은 스크립트로 앱의 프로젝트 형식에 맞게 감싸서, 앱 컨테이너에 복사한 다음 디버그 훅으로 열었어요. 그러면 앱이 기기에서 영상을 전사하니까, 캡션, 타임라인, 단어 칩이 전부 앱이 실제로 만든 결과물이에요. 프로젝트 이름은 "My caption secret"이고, 편집기 스크린샷에서 보여요.

새로 설치한 iPad 빌드에서는 앱이 전사 전에 로그인을 요구했어요. 로그인은 사람이 할 일이라서, 에이전트는 인증 정보를 입력하는 대신 iPhone에서 이미 전사된 프로젝트를 복사해 왔어요.

### Mirror Howl MCP 서버로 캡처하기

스크린샷 자체를 찍을 때는 [Mirror Howl](https://github.com/proSamik/mirror-howl)을 추천해요. 실제 iPhone, iPad, Android 폰을 공유하고 제어하면서 MCP로 에이전트에게 열어 주는 제 오픈 소스 Mac 앱이에요. Mac 앱은 [최신 GitHub 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서, iPhone과 iPad 앱은 [TestFlight 공개 베타](https://testflight.apple.com/join/3zDd4t7f)에서 받으세요. 연결해 두면 에이전트가 캡처 과정 전체를 혼자 해요.

1. `list_devices`로 iPhone이나 iPad를 골라요.
2. `launch_app`으로 앱을 열어요. 실행 인자는 그 인자를 넘긴 실행(예: Xcode scheme)에만 적용돼요. 특정 패널이 필요하면 디버그 빌드를 그렇게 실행한 다음 에이전트에게 넘기세요.
3. `get_ui_tree`와 `tap_element`로 보이는 텍스트를 따라 화면에 가거나, `tap`과 `swipe`로 위치를 지정해 이동해요.
4. `screenshot`으로 화면을 저장하고, 동작할 때마다 다시 `screenshot`으로 화면이 바뀌었는지 확인해요.

이런 프롬프트면 돼요.

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

호출별 소요 시간까지 담은 전체 과정은 [AI 에이전트가 실제 iPhone과 Android 폰에서 앱을 테스트하게 하는 법](/blogs/ai-agent-test-app-real-iphone-android)에 있어요. 앱을 테스트하는 도구로 스토어용 화면도 같이 모을 수 있어요.

## 4단계: 캡처 정리하기

원본 캡처는 슬라이드에 넣기 전에 두 가지를 고쳐야 해요. 깔끔한 상태 막대, 그리고 가격 정보 없애기요. Apple 스토어 페이지의 스크린샷에는 가격이나 요금제가 보이면 안 되고, 실제 시간, 신호, 화면 공유 표시는 지저분해 보여요.

제가 쓴 규칙이에요.

- 실제 상태 막대(현재 시간, 5G, 화면 공유 표시)를 **9:41**, 신호 꽉 참, 배터리 꽉 참으로 바꿔요.
- 가격이나 요금제 관련 내용은 전부 빼요. "Included with your pass", "Sign in, then get a pass to export", "Credits" 행, "no credits" 하단 문구 같은 것들이요.
- 텍스트는 사실인 내용으로만 바꿔요. Credits 행은 "Format MP4"가 됐는데, 앱이 실제로 MP4로 내보내기 때문이에요.
- 앱의 폰트 크기와 색에 맞춰요. 기존 텍스트를 `magick ... -trim -format '%wx%h%O'`로 재고, 샘플링한 배경색으로 덮은 뒤, SF Pro로 새 텍스트를 그려요.

![iPhone 편집기 캡처의 전후 비교예요. 왼쪽 원본은 상태 막대에 21:13, 초록 아이콘이 있는 검은 화면 공유 표시, 신호 막대, 5G, 배터리 100이 보여요. 오른쪽 정리본은 9:41, 신호 막대, 배터리예요. 둘 다 머스터드색 스웨터를 입은 여자, "little secret. I add" 캡션, "Okay, here'...", "little secre..." 단어 칩이 있는 타임라인, Edit text, Style, Font, Words, Position, Colors 툴바가 있는 "My caption secret" 편집기를 보여 줘요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![내보내기 화면의 전후 비교예요. 왼쪽 원본은 제목 아래에 "Included with your pass", "None on this iPhone"이라고 적힌 Credits 행, "Renders on this iPhone, no credits. Keep the app open until it's done."라는 하단 문구가 있어요. 오른쪽 정리본은 이용권 문구가 없고, 행에는 "Format MP4", 하단에는 "Renders on this iPhone. Keep the app open until it's done."라고 적혀 있어요. 둘 다 Size 1080x1920, Frame rate 30 fps, 켜진 Save to Photos, Export video 버튼을 보여 줘요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

정리 스크립트의 일부를 줄여서 가져왔어요. 상태 막대는 ImageMagick 작업 목록으로 한 번만 정의하고 모든 화면에 다시 써요.

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

픽셀 좌표는 제 화면에 맞춘 값이니 직접 재세요. 결과물은 App Store Connect가 원하는 대로 알파 없는 RGB PNG(`-alpha off -type TrueColor`)로 저장하세요.

스크린샷은 실제 버그도 드러내요. iPad 내보내기 화면에는 "On this iPhone"이라고 적혀 있었고, iPad 편집기 툴바는 첫 항목이 잘려 있었어요. 이런 건 이미지가 아니라 앱에서 고치세요.

## 5단계: AI 아바타와 손

슬라이드 속 사람은 AI로 만들었고, 그 사람이 든 화면은 실제예요. [Subclip](subclip:inline-ai-avatar)의 MCP 도구 `generate_ai_media`로 만들었어요. 이미지 모델과 말하는 아바타 모델을 호출 한 번으로 에이전트에게 열어 주는 도구예요. 작업하면서 비용도 계속 눈에 보이게 해 뒀어요.

### 데모 프로젝트용 말하는 아바타

먼저 크리에이터 인물 사진을 만들고, 그걸로 말하는 아바타를 만들었어요. 아바타 영상이 앱 안의 데모 프로젝트라서, 편집기, 언어, 색상 화면 모두에 같은 사람이 나와요.

![말하는 아바타에 쓴 AI 생성 크리에이터 인물 사진이에요. 머스터드색 니트 스웨터를 입은 짙은 곱슬머리의 여자가 웃으며 오른손으로 제스처를 하고 있고, 뒤로 식물과 책장이 있는 밝은 홈 스튜디오가 보여요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

아바타는 12초짜리 1088x1920 영상으로 나왔고 35.65 크레딧이 들었어요. 처음 보여 준 견적은 약 64 크레딧으로 더 높았는데, 음성 길이를 19초로 추정했기 때문이에요. 실제 청구는 실제 음성 길이 11초를 따랐어요. 견적은 미리, 청구액은 나중에 확인하세요.

### 그린 스크린을 든 손

AI는 손은 잘 그리지만 내 앱 UI는 못 그려요. 그래서 **순수한 초록 화면**이 켜진 기기를 든 손을 만들어 달라고 하고, 실제 화면은 나중에 넣었어요.

- **iPhone 표지:** `nano-banana-2.1`, 2:3, 1K, 2.36 크레딧. 프롬프트에는 폰이 완전히 똑바로 서서 카메라를 향하고, 화면은 순수한 #00FF00이고, 손가락은 왼쪽 가장자리를 감싸고 엄지는 오른쪽에 있고, 배경은 순수한 흰색이라고 적었어요.
- **iPad 표지:** `nano-banana-2.1`, 4:3, 2K, 3.53 크레딧. 가로로 든 태블릿을 두 손으로 잡은 모습, 그린 스크린이에요.

![그린 스크린을 든 AI 손과 두 가지 키잉 방법을 보여 주는 다이어그램이에요. Subclip MCP가 nano-banana-2.1로 손과 순수한 초록 화면을 만들어요. 폰은 흰색도 아니고 폰 안쪽도 아닌 부분을 잘라 내고, 화면이 맞도록 마스크 크기를 조정한 뒤, 저희 iPhone 프레임과 Dynamic Island를 위에 얹어요. 태블릿은 초록 정도를 G에서 R과 B 중 큰 값을 뺀 값으로 계산해 0.22 이상은 투명, 0.08~0.22는 부드러운 가장자리로 처리하고, 그 알파로 엄지의 초록 번짐을 빼고, 생성된 베젤은 남기고, 실제 화면을 아래에 깔아요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

두 표지는 키잉 방식이 달라야 했어요.

**iPhone: 손은 남기고 폰은 버리기.** 흰 배경도 아니고 생성된 폰 안쪽도 아닌 부분이 전부 잘라 낼 영역이에요. 생성된 폰의 화면 영역이 제 실제 iPhone 프레임과 맞도록 크기를 맞추고, 제 프레임을 위에 얹어서 생성된 폰(노치가 없었어요)을 가렸어요. 화면 위에는 검은 Dynamic Island 레이어를 올렸어요.

![iPhone 표지의 세 단계예요. 왼쪽은 흰 배경에서 밝은 초록 화면의 폰을 든 생성된 손이에요. 가운데는 잘라 낸 결과로, 연한 파란 배경 위에 손과 폰 윤곽만 있고 화면 영역은 비어 있어요. 오른쪽은 Subclip 로고, "Add viral captions in one tap", 그리고 "Dynamic Captions" 캡션이 달린 남자와 9:41 상태 막대가 보이는 iPhone을 든 손이 있는 최종 표지 슬라이드예요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad: 초록을 키잉하고 베젤은 남기기.** 여기서는 생성된 태블릿 베젤을 그대로 써서 초록색을 제대로 빼야 했어요. 초록 정도는 `G - max(R, B)`이고, 0.22 이상은 완전히 투명, 0.08~0.22는 부드러운 가장자리예요. 그다음 번짐 제거로 엄지에서 초록을 빼서 빛나 보이지 않게 해요. 실제 화면은 아래에 깔리고, 엄지는 베젤 앞에 남아요. 이 로직을 ImageMagick 명령 하나로 쓰면 이래요.

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![iPad 표지의 두 단계예요. 왼쪽은 흰 배경에서 밝은 초록 화면의 태블릿을 가로로 든 생성된 두 손이에요. 오른쪽은 Subclip 로고, "Add viral captions in one tap", 그리고 같은 두 손이 든 iPad에 머스터드색 스웨터를 입은 여자, "word lands right" 캡션, 타임라인이 있는 Viral Captions 편집기가 보이는 최종 iPad 표지예요. 엄지가 베젤 위에 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

걸리는 점이 하나 있었어요. iPad 스크린샷 비율(1.4515)이 생성된 태블릿 화면 비율(1.427)과 맞지 않았어요. 잘라 내면 양옆이 약 24px씩 사라져서, 대신 위아래를 앱 배경색으로 채웠어요.

![최종 iPad App Store 스크린샷 6장이 흰색에서 페리윙클로 이어지는 그라데이션 위에 세 장씩 두 줄로 놓여 있어요. 두 손으로 iPad를 든 "Add viral captions in one tap" 표지, 큰 스타일 카드 세 장이 있는 "12 caption styles that keep them watching", 편집기 타임라인이 튀어나온 "Every word perfectly timed", 언어 칩이 있는 "Captions in 99 languages", 내보내기 설정이 있는 "Export in 1080p ready for every feed", 색상 행이 있는 "Make it yours fonts and colors"예요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

스토어 페이지 전체의 AI 미디어 비용은 약 45 Subclip 크레딧이었어요. 이미지가 2.36 + 3.53 + 3.53, 아바타가 35.65예요.

### 앱 세 개 더, 같은 파이프라인

Viral Captions 다음에는 제 앱 세 개에 같은 단계를 돌렸어요. 같은 Figma 레이어 패턴, 실제 캡처, 9:41 정리, 표지의 AI 손까지요. 앱마다 색 테마와 헤드라인을 따로 정했고, 앱이 실제로 하는 것만 담았어요.

| 앱 | 기기 | 헤드라인(첫 줄 / 둘째 줄) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | iPad 전용 | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![AI Video Editor의 iPhone App Store 스크린샷 6장이 흰색에서 파란색으로 이어지는 그라데이션 위에 한 줄로 있어요. iPhone을 든 손과 "Edit videos with AI, just say what you want"가 있는 표지, 타임라인이 튀어나온 "Edit on a timeline, trim, layer and arrange", 캡션 스타일 카드가 있는 "Animated captions, pick a style, see it live", 폰트 목록이 있는 "Style captions, fonts, colors and size", 모션 그래픽 패널이 있는 "Motion graphics, add them to any video", 템플릿 갤러리가 있는 "Motion templates, product demos, titles and more"예요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![AI Video Editor의 iPad App Store 스크린샷 6장이 세 장씩 두 줄로 있어요. AI 아바타가 나오는 편집기를 보여 주는 iPad를 두 손으로 든 표지, 그다음 타임라인, 애니메이션 캡션, 캡션 스타일, 모션 그래픽, 모션 템플릿 슬라이드예요. 슬라이드마다 실제 iPad 화면 위에 두 줄 헤드라인이 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Mirror Howl의 iPhone App Store 스크린샷 6장이 밝은 회색 그라데이션 위에 한 줄로 있어요. iPhone을 든 손과 "Your iPhone on your Mac's screen"이 있는 표지, "Share your screen live on your Mac", "Your camera as your Mac's webcam", "Control it from your Mac", "Send files to and from your Mac", "Stays on your local network"이고, 슬라이드마다 실제 Mirror Howl 화면과 튀어나온 카드가 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Mirror Howl의 iPad App Store 스크린샷 6장이 밝은 회색 그라데이션 위에 다크 모드로 세 장씩 두 줄로 있어요. iPad를 두 손으로 든 "Your iPad on your Mac's screen" 표지, 미러링된 계산기가 튀어나온 화면 공유, 카메라, 제어, 파일 보내기, 로컬 네트워크 슬라이드예요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Panda Stream의 iPad App Store 스크린샷 6장이 밝은 회색 그라데이션 위에 세 장씩 두 줄로 있어요. iPad를 두 손으로 든 "Your iPad is the streaming studio" 표지, 그다음 "Five scenes, one tap to switch", "Auto-zoom clicks or follow the cursor", "Magnify any detail with a lens on the cursor", "Any camera, Mac, iPhone, webcam or iPad", "Light on your Mac, the iPad mixes the show"예요. 모두 Mac 화면과 카메라 역할의 AI 아바타가 있는 Panda Stream 스튜디오를 보여 줘요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl과 Panda Stream은 오픈 소스예요. 써 보려면 Mirror Howl은 [GitHub 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)와 [TestFlight 베타](https://testflight.apple.com/join/3zDd4t7f)에서, Panda Stream은 [GitHub 릴리스](https://github.com/proSamik/panda-stream/releases/latest)와 [TestFlight 베타](https://testflight.apple.com/join/Yv1tAyzA)에서 받으세요.

## 6단계: 헤더와 검색 결과 동영상 기획하기

제품 페이지 헤더와 검색 결과 에셋은 정지 이미지일 수도, 짧은 동영상일 수도 있어요. 저는 앱 네 개 모두 동영상으로 만들었어요. 3840x1646의 6초짜리 헤더와 1920x1280의 5초짜리 검색 결과 동영상이에요. Viral Captions는 정지 헤더와 검색 동영상으로 먼저 나갔고, 나머지 앱 세 개에 헤더 동영상이 생긴 뒤 Viral Captions의 정지 헤더도 동영상으로 바꿨어요.

### UI가 아니라 결과를 보여 주기

이 영상들을 살린 규칙은 이거예요. **앱 화면이 아니라 앱이 만들어 내는 결과를 보여 주세요.** AI Video Editor, Mirror Howl, Panda Stream의 첫 버전은 "UI 카드"였어요. 앱 스크린샷에 프레임을 씌워 그라데이션 위에 띄운 거요. 세 개 다 퇴짜를 놨어요. UI는 두 번만 스크롤하면 스크린샷에서 이미 보여요. 헤더와 검색 타일은 사람들이 그 결과를 원하는지 정하는 곳이에요. 그래서 지금은 영상마다 완성된 결과를 보여 줘요. AI Video Editor는 캡션이 달린 클립과 모션 그래픽, Mirror Howl은 에이전트가 폰을 조작하는 Mac 데스크톱, Panda Stream은 라이브 스트림 화면, Viral Captions는 캡션 스타일이에요.

### 크기와 형식

| | 헤더 동영상 | 검색 결과 동영상 |
|---|---|---|
| 크기 | 3840x1646 | 1920x1280(3:2, 최대 3840x2560) |
| 길이 | 약 6초 | 5초(5~30초 허용) |
| 프레임 레이트 | 30 fps | 30 fps |
| 코덱 | H.264, yuv420p | H.264, yuv420p |
| 오디오 | 오디오 트랙 없음(`ffmpeg -an`) | 오디오 트랙 없음(`ffmpeg -an`) |
| 꼭 보여야 하는 영역 | 안전 영역: x 1097~2743, y 493~1154 | 3840x2560 기준 x 836, y 765에서 2168x1030 안전 영역 |

헤더는 좁은 화면에서 잘리니까, 앱 이름, 헤드라인, 꼭 보여야 하는 한 가지는 안전 영역(가운데 1646x661) 안에 두세요. 그 밖은 사라져도 되는 장식이에요. 두 영상 모두 음소거로 재생돼서, 무음을 넣는 대신 오디오 트랙을 아예 뺐어요.

### 실제 콘텐츠만 쓰기

이 영상들의 모든 픽셀은 실제에서 나왔어요. 실제 앱 캡처, AI Video Editor의 실제 템플릿 미리보기와 실제 내보내기 결과, Panda Stream의 실제 장면 레이아웃, 그리고 유일한 사람으로 5단계의 같은 AI 아바타요. 스톡 인물도, AI로 만든 앱 UI도, 앱에 없는 기능도, 가격도 없어요.

### 네 가지 결과물

Viral Captions는 "tap"을 누르고 나서 캡션 스타일이 차례로 나타나고, 검색 동영상은 캡션 스타일 벽이에요.

![Viral Captions 헤더 동영상 애니메이션이에요. Subclip 로고와 "Add viral captions in one tap"이 가운데에서 시작하고, 노란 3D 손가락이 물결과 함께 "tap"이라는 단어를 눌러요. 텍스트가 위쪽으로 미끄러지듯 올라가고, 크리에이터가 나오는 세로형 캡션 스타일 동영상 7개가 왼쪽에서 오른쪽으로 하나씩 나타나요("building with Subclip", "If your videos", "feel boring", 더 큰 가운데 카드의 "Dynamic Captions", "moments people REMEMBER", "right captions can", "that already look good feel native"). 마지막에는 모든 카드가 살짝 커졌다 돌아오면서 함께 반짝여요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![Viral Captions 검색 결과 동영상 애니메이션이에요. Subclip 로고와 "Add viral captions in one tap"은 위쪽에 고정돼 있고, 그 아래로 실제 캡션 스타일 카드 7열이 번갈아 위아래로 스크롤되면서 5초 루프가 끊김 없이 이어져요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor는 프롬프트가 입력되고 그 결과로 편집된 영상이 나오는 모습을 보여 줘요.

![AI Video Editor 헤더 동영상 애니메이션이에요. 위쪽에 앱 아이콘, "AI Video Editor", "Edit videos with AI, just say what you want" 태그라인이 있고, 아래에 세로 카드 7장이 한 줄로 있어요(원형 차트, 캡션이 달린 머스터드색 스웨터의 AI 아바타 여자, 성장 차트, 훅 그림이 있는 "4 HOOK MISTAKES"와 번호가 매겨진 로드맵 같은 모션 그래픽). 프롬프트 바에 "Add captions and a punchy title"이 입력되면 가운데 카드에 "my little SECRET" 제목과 단어별 캡션이 생겨요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![AI Video Editor 검색 결과 동영상 애니메이션이에요. 왼쪽에 앱 아이콘과 "Edit videos with AI, just say what you want", 오른쪽에 차트 카드와 "4 HOOK MISTAKES" 카드 사이로 AI 아바타의 큰 카드가 있어요. 그 아래 프롬프트 바에 "Add captions and a punchy title"이 입력되고, 보내기 버튼이 체크 표시로 바뀌고, "my little SECRET" 제목과 "I add captions", "in one tap" 캡션이 나타나면서 아바타 카드가 살짝 확대돼요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl은 Mac 위의 에이전트가 실제 기기를 조작하는 모습을 보여 줘요.

![Mirror Howl 헤더 동영상 애니메이션이에요. 왼쪽에 AI 아바타가 보이는 iPhone, 가운데에 Mirror Howl 아이콘과 "Your iPhone and iPad live on your Mac's screen", 오른쪽에 웹캠 창, 로그가 한 줄씩 입력되는 에이전트 패널, 미러링된 iPad 계산기가 있는 Mac 데스크톱이 있어요. 에이전트가 9, 곱하기, 8, 등호를 눌러 화면에 72가 나오고, 마우스 커서가 AC를 누르고, 사진 한 장이 iPhone에서 Mac의 Mirror Howl 폴더로 날아가요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![Mirror Howl 검색 결과 동영상 애니메이션이에요. 왼쪽에 AI 아바타가 보이는 iPhone, Mirror Howl 브랜드와 "Your iPhone and iPad live on your Mac's screen", 그리고 커서가 미러링된 계산기에서 9, 곱하기, 8, 등호를 눌러 72를 띄우고 AC를 누르는 Mac 데스크톱이 있어요. 그동안 사진 한 장이 iPhone에서 Mac의 Mirror Howl 폴더로 날아가요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream은 iPad가 만들어 내는 라이브 스트림을 보여 줘요.

![Panda Stream 헤더 동영상 애니메이션이에요. 위쪽에 Panda Stream 아이콘과 "Your iPad is the streaming studio"가 있고, 아래에 라이브 스트림 화면 5개가 한 줄로 있어요. AI 아바타의 카메라 샷, Mac 화면과 카메라를 나란히 놓은 장면, 클릭 자동 확대와 돋보기 렌즈를 쓰면서 화면 속 화면, 전체 화면, 카메라, "Be right back" 장면을 오가는 큰 가운데 스트림, 그리고 맨 오른쪽의 "Be right back" 카드예요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![Panda Stream 검색 결과 동영상 애니메이션이에요. 왼쪽에 Panda Stream 아이콘, 큰 글씨의 "Your iPad", "is the streaming studio"가 있고, 오른쪽에서 빨간 LIVE 배지가 달린 라이브 스트림 카드 두 열이 끝없이 위로 스크롤돼요. 구석에 카메라가 있는 Mac 화면, 나란히 놓은 장면, AI 아바타 클로즈업, Mac 화면 위의 돋보기 렌즈, "Be right back" 카드가 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

프레임 단위로 넘겨 보고 싶다면 각각 작은 MP4도 있어요. AI Video Editor [헤더](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4)와 [검색](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4), Mirror Howl [헤더](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4)와 [검색](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4), Panda Stream [헤더](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4)와 [검색](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4), Viral Captions [헤더](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4)와 [검색](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4)이에요.

### 편집 가능한 프로젝트로 열기

앱마다 헤더와 검색 결과 동영상은 편집 가능한 [Subclip](subclip:inline-showcase-projects) 프로젝트로도 있어요. HyperFrames 컴포지션이 각각 별도 레이어라서, 하나를 열어 헤드라인을 바꾸거나 카드를 교체하고 내 영상으로 내보낼 수 있어요.

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## 7단계: HyperFrames로 동영상 만들기

HyperFrames는 일시 정지된 GSAP 타임라인이 있는 HTML 페이지를 동영상으로 바꿔요. 타임라인을 프레임마다 그 시점으로 옮기고, 스크린샷을 찍고, 프레임을 인코딩해요. 모든 프레임이 시간으로 계산되니까 렌더링 결과가 항상 같고, 같은 파일을 브라우저에서 열어 빠르게 확인할 수도 있어요.

### 프로젝트 시작하기

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### 컴포지션 뼈대

1920x1280, 5초짜리 검색 결과 동영상용 `index.html`을 줄였지만 그대로 돌아가는 버전이에요. 타이밍 속성이 있는 컴포지션 루트 하나, 자체 타이밍이 있는 동영상 클립 하나, 그리고 `window.__timelines`에 등록한 일시 정지된 GSAP 타임라인이 있어요. 모든 트윈이 끝날 때 시작 상태로 돌아가서 반복돼요. 헤더라면 크기를 3840x1646으로, 길이를 6으로 바꾸세요.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

HyperFrames가 기대는 부분은 이래요. 루트의 `data-composition-id`, `data-start`, `data-duration`, `data-width`, `data-height`, 그리고 `<video>` 클립마다 `data-start`, `data-duration`(필요하면 `data-media-start`)이에요. 클립은 HyperFrames가 직접 프레임 단위로 옮겨요(`<video>`마다 `id`가 있어야 해요. 없으면 멈춘 화면으로 렌더링돼요). 마지막으로 `paused`로 만들고 컴포지션 ID로 등록한 타임라인이에요. `tl.play()`를 부르지 말고, `setTimeout`이나 CSS 애니메이션도 쓰지 마세요. 타임라인이 움직이지 않는 건 렌더링에 들어가지 않아요.

### 끊김 없이 반복되게 만들기

App Store는 이 영상들을 반복 재생해서, 마지막 프레임이 첫 프레임으로 자연스럽게 이어져야 해요. 규칙 세 가지면 돼요.

1. **모든 트윈은 끝날 때 시작 상태로 돌아와요.** 아래로 내려간 카드는 다시 올라오고, 확대된 화면은 다시 빠지고, 나타난 텍스트는 `D` 전에 다시 사라져요(또는 t = 0 상태로 돌아가요).
2. **스크롤은 정확히 한 주기만큼 움직여요.** `P`픽셀마다 콘텐츠가 반복되는 열은 `ease: "none"`으로 `D`초 동안 정확히 `P`만큼 움직여요. 그러면 `D`의 프레임이 0의 프레임과 같아요. 아래 다이어그램은 Viral Captions 벽이에요. 카드 2장 한 세트가 5초에 880px이에요.
3. **카드 속 동영상은 자기 첫 프레임으로 크로스페이드해요.** 클립은 5초에서 저절로 반복되지 않아요. 그래서 같은 클립을 하나 더 마지막 0.5초 동안 위에 올리고, 소스에서 0.5초 앞에서 시작하게 한 뒤 페이드 인해요. `D`에서 이 복사본은 메인 클립이 0에서 보여 준 프레임과 정확히 같은 프레임을 보여 줘요.

![5초 검색 동영상이 끊김 없이 반복되는 이유를 보여 주는 다이어그램이에요. t = 0초에 열은 y = 0에 있어요. t = 2.5초에는 선형으로 440px, 카드 하나만큼 움직였어요. t = 5.0초에는 880px, 카드 2장 한 세트만큼 움직였어요. 그래서 5.0초 프레임이 0초 프레임과 똑같아 보이고, 루프가 0초에서 다시 시작해요. 7개 열이 각각 캡션 스타일 2개를 반복하고, 카드 간격 440px, 세트 880px, 짝수 열은 위로, 홀수 열은 아래로, ease "none", 길이 5초예요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

6초 헤더 속 클립에 쓴 크로스페이드 방법이에요.

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### 패턴 1: 프롬프트가 입력되고 편집 결과가 나타나기

AI Video Editor의 핵심 메시지는 "원하는 걸 말하세요"라서, 검색 동영상도 딱 그걸 보여 줘요. 프롬프트 바에 "Add captions and a punchy title"이 입력되고, 보내기 버튼이 눌리고, 그 위 카드가 제목과 단어별 캡션이 붙은 편집된 영상으로 바뀌어요. 글자 하나하나가 별도 span이고 타임라인에 따라 나타나요. 결과는 보내기 뒤에 나와요.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

헤더도 같은 흐름을 카드 7장 한 줄에 적용해요. 카드는 모두 실제 템플릿 미리보기나 실제 내보내기 결과예요. 차트, "4 HOOK MISTAKES", 로드맵, 아바타요.

### 패턴 2: 캡션과 라벨이 얼굴을 가리지 않게 하기

여기서는 캡션이 곧 제품이라서 앱이 실제로 만든 결과처럼 보여야 하고, 입 위에 캡션이 있으면 고장 난 것처럼 보여요. 소스 클립마다 얼굴 위치를 확인하고 그 둘레에 텍스트를 놓았어요. 캡션은 아래 3분의 1, 턱 밑에, 제목 태그는 머리 위에, 프롬프트 라벨은 카드 위가 아니라 아래에요.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

클립 안에서 얼굴이 움직이면 `npx hyperframes snapshot`으로 프레임 몇 개를 확인하고, 영상 전체에 위치 하나를 고르는 대신 그 클립에 맞게 텍스트를 옮기세요.

### 패턴 3: 캡션 줄 사이는 하드 컷

캡션 줄은 하드 컷으로 바뀌어요. 실제 내보내기 결과처럼, 나가는 줄이 다음 줄이 시작하는 바로 그 프레임에 사라져요. 캡션 두 줄을 크로스페이드하면 몇 프레임 동안 둘 다 읽을 수 없어요. 줄 안의 단어는 여전히 말하는 시점에 맞춰 나타나고, 그 시점은 아바타 클립의 전사에서 가져와요.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### 패턴 4: 결과 카드가 끝없이 세로로 스크롤되기

Panda Stream 검색 동영상은 라이브 스트림 화면 두 열이 끝없이 위로 스크롤돼요. 열마다 3종류 카드 9장이 들어 있어서(한 열은 따라가는 확대가 있는 화면 속 화면, 나란히 놓은 장면, "Be right back", 다른 열은 돋보기 렌즈, 카메라, 클릭 확대가 있는 화면) 콘텐츠가 카드 3장마다 반복돼요. 스트림 화면은 모두 앱의 실제 장면 구조로 다시 만들었고, 실제 Mac 캡처와 카메라 역할의 아바타, 앱 자체의 확대 스프링과 300ms 크로스페이드까지 넣었어요. 컴포지션은 3840x2560으로 만들고 마지막에 1920x1280으로 줄여서, 화면 속 작은 글씨도 선명하게 유지돼요.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

열마다 한 주기를 다 움직인 뒤에도 보이는 높이보다 카드가 많아야 해요(여기서는 3종류에 9장). 아니면 루프가 끝날 무렵 아래쪽에 빈틈이 생겨요. 위아래에서 열을 흐리게 하는 CSS 마스크로 카드가 들어오고 나가는 자리를 가려요.

### 패턴 5: 에이전트가 기기를 조작하는 데스크톱 장면

Mirror Howl의 핵심 메시지는 "iPhone과 iPad를 Mac 화면에서 실시간으로"이고, 가장 강한 결과는 에이전트가 그걸 쓰는 모습이에요. 헤더에는 iPhone과, 미러링된 iPad 계산기가 있는 Mac 데스크톱이 나와요. 에이전트 패널이 단계를 입력하는 동안 해당 키가 깜빡이고 화면이 9, 그다음 72가 돼요. 그다음 마우스가 넘겨받아 AC를 누르고, 사진 한 장이 iPhone에서 Mac의 Mirror Howl 폴더로 날아가요. 전부 앱 창의 실제 캡처로 만들었고, 타이밍만 짰어요.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

마지막에 AC를 누르는 건 보기 좋은 장면만이 아니에요. 화면을 첫 프레임 상태로 되돌려서 루프가 이어지게 하는 장치예요.

### 패턴 6: 탭, 카드가 하나씩 도착, 그리고 반짝임

Viral Captions 헤더는 "in one tap"을 짧은 이야기로 보여 줘요. 첫 1초 동안 로고와 헤드라인이 가운데에 있고, 손이 물결과 함께 "tap"이라는 단어를 눌러요. 그다음 텍스트가 위쪽으로 미끄러지듯 올라가고, 캡션 동영상 7개가 왼쪽에서 오른쪽으로 하나씩 들어오고, 마지막에 모든 카드가 살짝 커졌다 돌아오면서 함께 반짝여요. 끊김 없는 루프가 아니라 이야기라서, App Store가 다시 재생하면 탭부터 새로 시작해요.

타임라인을 줄인 스케치예요(실제 레이어 소스 그대로는 아니에요).

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

공유한 [Viral Captions 프로젝트](https://www.subclip.app/showcase/o66Hn37)(3840x2160) 안의 HyperFrames 레이어를 고쳐서 만들었고, 4K로 렌더링한 다음 가운데에서 헤더 띠를 잘라 냈어요.

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### 피드백으로 고치기

처음부터 맞은 건 하나도 없었어요. 피드백은 매번 한 줄이었어요.

- "UI 카드": 퇴짜, 결과만 보여 주기(위에서 설명).
- 카드를 더 크게.
- 헤더에 앱 이름만이 아니라 태그라인도: "Edit videos with AI, just say what you want", "Your iPhone and iPad live on your Mac's screen", "Your iPad is the streaming studio".
- 왼쪽에 빈 여백을 두지 않기. 빈 띠가 남는 레이아웃은 콘텐츠가 화면을 채우도록 다시 배치했어요.
- Viral Captions: 오른쪽에 메인 카드, 다음엔 가로 캐러셀, 그다음 세로 스크롤, 그 뒤에 "텍스트를 위로", "컬러 워드마크를 써 줘".

매번 전체를 렌더링하지 말고 프레임만 보세요(`npx hyperframes snapshot --at 0,1,2.5,4`).

### 검사, 렌더링, 인코딩

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

`ffprobe` 줄은 동영상 스트림 하나(h264, 내 크기, 30/1, yuv420p), 오디오 스트림 없음, 길이 정확히 5.000000(헤더는 6.000000)을 출력해야 해요.

검사에서 Subclip 워드마크의 청록색 "clip"이 대비 부족(흰 배경에서 약 2:1)으로 걸렸어요. 브랜드 색이고 글자도 크니까 일부러 그대로 뒀어요. 이런 경고는 직접 판단하세요. 에이전트가 브랜드를 몰래 "고치게" 두면 안 돼요.

### 숫자로 루프 확인하기

첫 프레임과 마지막 프레임을 나란히 보고, 수치로 재세요. 먼저 컴포지션 자체예요. 0의 프레임과 `D`의 프레임이 같은 그림이어야 해요.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

그다음 렌더링된 파일의 첫 프레임과 마지막 프레임을 비교해요.

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

제 결과예요. Panda Stream의 0초와 5초 정지 화면은 SSIM 0.987, PSNR 38 dB였어요(차이는 카메라 타일 안에서 재생되는 아바타 클립뿐이었어요). 렌더링된 파일의 첫 프레임 대 마지막 프레임은 Mirror Howl 헤더가 0.997, 44 dB, 검색 동영상이 0.991, 39 dB였어요. 마지막 프레임은 루프 지점 한 프레임 전이라 절대 똑같지 않고, 빠른 스크롤은 루프가 완벽해도 두 번째 검사에서 점수가 낮게 나와요. 그럴 땐 스냅샷 검사를 믿고 두 장을 직접 보세요. 카드가 40px 어긋나서 끝나거나 텍스트가 사라지지 않는 것처럼 루프가 깨지면 점수가 확 떨어지고, 눈으로 봐도 바로 보여요.

## 8단계: UI나 API로 올리기

이 파일들은 App Store Connect에 끌어다 놓거나 App Store Connect API로 올릴 수 있어요. 저는 에이전트가 앱 네 개 모두 처리할 수 있게 API를 썼지만, 두 방법 모두 소개할게요. 모든 요청이 담긴 전체 스크립트는 [스크린샷, 헤더, 검색 에셋용 App Store Connect API 가이드](/blogs/app-store-connect-api-screenshots-header-search-assets)에 있어요.

![두 가지 업로드 방법을 보여 주는 다이어그램이에요. 최종 파일은 PNG 스크린샷 6장과 6장, 헤더 PNG, 검색 MP4예요. 직접 하는 방법은 웹 UI에서 Previews and Screenshots에 디스플레이 크기별로 끌어다 놓고, 크리에이티브 에셋 섹션에 헤더와 검색 결과를 넣고 저장하면 버전에 붙어요. 스크립트 방법은 ES256으로 서명한 JWT로 API를 써서 스크린샷 세트, 예약, 파트 PUT, uploaded PATCH를 거치고, Asset Library 에셋과 localization의 placement를 만들면 ACTIVE로 돌아와요. 두 방법 모두 2.0 버전 초안으로 가고, 버전과 함께 심사를 받아요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### 웹 UI로 스크린샷 올리기

1. App Store Connect에서 Apps, 내 앱, iOS App 아래의 버전(Prepare for Submission)을 차례로 열어요.
2. Previews and Screenshots에서 디스플레이 크기 탭을 골라요. iPhone 6.9"와 iPad 13"이에요.
3. PNG나 JPEG 파일을 끌어다 놓아요. 끌어서 순서를 바꿀 수 있고, 이 순서가 스토어에 보이는 순서예요.
4. 세트를 교체하려면 먼저 해당 크기에서 Delete All을 눌러요.

### API로 스크린샷 올리기

스크린샷 하나당 API 흐름은 이래요. 디스플레이 유형에 맞는 스크린샷 세트를 찾거나 만들고, 파일 이름과 크기로 스크린샷 자리를 예약하고, Apple이 돌려준 URL로 바이트를 올린 다음, MD5 체크섬과 함께 업로드 완료로 표시해요. 줄인 코드예요.

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

2.0 초안에서 예전 6.5" 세트(버전 1.x의 스크린샷 4장)도 지워서 Apple이 새 6.9" 세트를 모든 iPhone에 맞게 줄여 쓰게 했고, 예전 iPad 스크린샷 4장도 교체했어요. 12장 모두 `COMPLETE`로 돌아왔어요.

나머지 앱 세 개도 같은 방식으로 했어요. 나중에 슬라이드를 다시 만들었을 때는 스크립트가 해당 디스플레이 유형 세트의 스크린샷을 먼저 지우고, 폴더의 PNG를 이름 순서대로 올렸어요. 그래서 파일 이름(`01-cover.png`, `02-...`)이 스토어의 순서를 정해요.

### 웹 UI로 헤더와 검색 결과 동영상 올리기

iOS 27 시기의 App Store Connect에는 같은 버전 페이지에 크리에이티브 에셋 섹션이 있고, 앱 사이드바에 Asset Library가 있어요. 거기에 헤더 이미지(또는 동영상)와 검색 결과 이미지나 동영상을 올리고 저장하세요. 버전과 함께 심사를 받아요.

### API로 헤더와 검색 결과 동영상 올리기

이건 스크린샷 세트가 아니라 **App Asset Library**를 거쳐요. 엔드포인트는 App Store Connect OpenAPI 스펙(4.6.1 버전)에서 찾았어요. 문서 페이지가 JavaScript로 렌더링돼서 에이전트에게는 제목만 돌아왔거든요. 파일 하나의 흐름은 이래요.

1. `GET /v1/apps/{id}/assetLibrary`로 앱의 라이브러리를 가져와요.
2. `category: "CREATIVE_ASSETS"`, 파일 이름, 크기, `referenceName`을 넣어 `POST /v1/appAssetLibraryVideos`(정지 이미지는 `/v1/appAssetLibraryImages`)를 보내요.
3. 파트마다 `uploadOperations` URL로 `PUT`하고, 에셋을 `uploaded: true`로 `PATCH`해요.
4. 상태가 `AWAITING_UPLOAD`와 `UPLOAD_COMPLETE`를 벗어날 때까지 폴링해요. 제 건 `PREPARE_FOR_SUBMISSION`이 됐어요. `FAILED`면 `stateDetails`가 같이 와요.
5. 버전의 en-US `appStoreVersionLocalization`에 `placementType`을 `PRODUCT_PAGE_HEADER_ASSET`이나 `APP_STORE_SEARCH_RESULTS_ASSET`으로 넣어 `POST /v1/appAssetLibraryPlacements`를 보내요.

이미 배치한 헤더나 검색 동영상을 **교체**하려면 한 단계가 더 있어요. localization 하나에는 유형마다 placement가 하나뿐이라서, 먼저 placement 목록을 보고 같은 유형의 예전 것을 지워야 해요. `GET /v1/appStoreVersionLocalizations/{id}/placements`, 그다음 `DELETE /v1/appAssetLibraryPlacements/{id}`예요. 예전 에셋은 라이브러리에 남고, placement만 사라져요.

**주의할 점 하나:** `referenceName`은 다시 쓸 수 없어요. 첫 번째와 같은 이름으로 올린 두 번째 업로드는 거부됐어요. 그러니 업로드마다 새 이름을 주세요. 예를 들어 버전과 날짜나 "v2"를 넣으면 돼요.

앱 네 개 모두에 돌린 스크립트를 일반화한 버전이에요. 앱의 iOS 초안 버전을 찾고, en-US localization에 같은 유형의 placement가 있으면 교체하고, 파일을 올려 배치해요.

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

파일마다 한 번씩 실행해요.

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

모든 placement가 `ACTIVE`로 돌아왔고, 동영상은 버전이 심사에 들어갈 때까지 `PREPARE_FOR_SUBMISSION` 상태로 있었어요. 스펙에 있는 다른 placement 유형으로는 `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, 인앱 이벤트 에셋 등이 있어요. 자매 가이드인 [스크린샷, 헤더, 검색 에셋용 App Store Connect API 가이드](/blogs/app-store-connect-api-screenshots-header-search-assets)에서 더 깊이 다뤄요. 보게 될 상태값, 라이브러리의 나머지 기능, 스펙 읽는 법까지요. 버전 전체를 API로 제출하는 방법은 [App Store Connect API와 에이전트로 iOS 앱 출시하기](/blogs/launch-ios-app-app-store-connect-api-agent)를 보세요.

이번 세션에서는 심사에 제출한 게 없어요. 전부 2.0 초안에서 제가 직접 제출할 때까지 기다려요.

## 제출하면서 만난 문제들

비주얼을 만드는 데는 하루가 걸렸어요. 앱 네 개(Viral Captions, AI Video Editor, Mirror Howl, Panda Stream)를 2026년 12월 14일에 App Review에 낼 수 있게 준비하는 데는 자잘한 수정으로 하루가 더 걸렸어요. 하나씩, 무엇으로 고쳤는지와 함께 정리했어요. 그 뒤에 있는 API 호출과 스크립트는 [App Store Connect API 가이드](/blogs/app-store-connect-api-screenshots-header-search-assets)에 있어요.

### Media Manager는 6.1인치 iPhone 세트도 원해요

App Store Connect의 새 Media Manager는 6.7인치 세트(`APP_IPHONE_67`)만 올렸을 때 "iPhone with Dynamic Island (medium display)" 칸을 비어 있다고 보여 줘요. 저는 같은 슬라이드를 1179x2556으로 줄여서 `APP_IPHONE_61`로 올렸어요.

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

그러고 나면 에셋 라이브러리에 placement 그룹 `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE`, `IPAD_13_PROFILE`이 보여요. 새 디스플레이 유형에는 아직 스크린샷 세트가 없었어요. 그래서 교체 스크립트는 세트가 있다고 가정하지 말고, 없으면 만들어야 해요. iPad 전용 앱(Panda Stream처럼 `TARGETED_DEVICE_FAMILY = 2`)은 iPhone 탭을 비워 둬도 돼요.

### TestFlight: 빌드마다 베타 심사를 따로 받아야 해요

- 빌드마다 Beta App Review 승인이 따로 필요해요. 예전 빌드가 승인받았어도 새 빌드로 이어지지 않고, TestFlight 빌드는 어차피 90일이 지나면 만료돼요.
- `POST /v1/betaAppReviewSubmissions`가 이유 없이 "Please try again later"와 함께 `422 ENTITY_UNPROCESSABLE`을 돌려줬어요. 흔한 원인은 다 확인했어요. 빌드 하나는 "What to Test"가 비어 있어서 채웠고, 피드백 이메일과 연락처도 설정돼 있었고, `usesNonExemptEncryption`은 false였고, 빌드는 정식 버전 Xcode로 만들었어요. 그래도 거부됐어요.
- 새 웹 레이아웃에는 TestFlight 그룹 페이지에 Submit 버튼이 없어요. 먼저 대기 중인 계약 배너가 있는지 확인하고, 그다음 App Store Connect에서 제출하세요. 거기서는 빈 422 대신 진짜 이유를 보여 줘요.

### Support URL, 마케팅 URL, What's New

- **Support URL은 `mailto:` 링크가 될 수 없어요.** PATCH가 409를 돌려줬어요. 지원 이메일을 담은 Support 섹션을 실제 페이지에 두고(저희는 앱마다 GitHub Pages 사이트에 `#support`를 추가했어요) Support URL을 거기로 걸어 두세요. 마케팅 URL은 다른 페이지여도 돼요. 저희는 prosamik.com의 프로젝트 페이지를 써요.
- **첫 버전 1.0에는 What's New를 넣을 수 없어요.** `whatsNew`가 `409 STATE_ERROR`를 돌려줬어요. 첫 업데이트 전까지는 비워 두세요.

### Add for Review 전에 채워야 할 항목

App Store Connect는 Add for Review 전에 아래 항목을 전부 요구하고, API로 모두 설정할 수 있어요.

- App Store 버전의 `copyright`.
- 앱 정보의 기본 카테고리와 보조 카테고리. 기본으로 쓰려는 카테고리가 이미 보조 카테고리에 들어 있으면 "You may not select the same category twice"가 나와요. 그러니 보조 카테고리부터 옮기세요.
- 앱의 `contentRightsDeclaration`.
- 연령 등급 설문 전체. 질문이 26개쯤 되고, 새 앱은 대부분이 설정되지 않은 상태로 시작해요.
- 심사 연락처와 App Review용 메모. 저희는 연락처를 앱의 TestFlight 베타 심사 정보에서 복사했어요.

### App Privacy는 웹 UI에서만 돼요

App Privacy 답변은 API로 설정할 수 없으니 App Store Connect에서 하세요.

- 분석 도구도 서버도 없는 앱: "Data Not Collected".
- PostHog를 쓰는 앱: "Analytics" 용도로 Email, User ID, Product Interaction, Diagnostics, 그리고 Coarse Location(GeoIP에서 나와요)과 Device ID(분석 도구의 설치 ID). 모두 사용자와 연결되고, 추적에는 하나도 쓰지 않아요.
- 데이터 유형마다 대화 상자를 끝내는 순간 각자 게시돼요. 마지막에 한꺼번에 게시하는 단계는 없어요.
- 이미 저장한 데이터 유형에 용도를 추가했더니 "Linked to user"가 다시 No로 바뀌었어요. 마지막에 유형을 하나씩 다시 열어서 확인하세요.

### 함께 쓰는 앱이 필요한 앱의 심사 메모

Mirror Howl은 Mac용 Mirror Howl이 필요하고, 제어 기능은 iOS 27 개발자 모드가 필요해요. 이걸 모르는 심사자는 거절할 테니, App Review 메모에 이렇게 적었어요.

- Mac 앱을 받는 방법(GitHub 릴리스 링크)
- 단계별 테스트 방법
- iOS 앱은 공개 API만 쓰고, 제어는 Xcode가 쓰는 것과 같은 macOS 개발자 기기 서비스에서 온다는 점
- 나머지 기능은 모두 개발자 모드 없이 동작한다는 점

Panda Stream의 메모에는 Mac 송출 앱을 어디서 받고 어떻게 페어링하는지, 그리고 스트림 키가 필요해서 라이브 방송은 선택 사항이라는 점을 적었어요.

### 심사 위험 체크리스트

제출하기 전에 앱마다 흔한 거절 사유를 하나씩 확인했어요.

- **기간 한정 이용권을 소모성 상품으로 판매.** 기간이 끝나는 이용 권한은 구독이나 비갱신 구독이어야 해요.
- **키워드에 경쟁사 상표**, 예를 들어 "tiktok editor". 빼세요.
- **App Store 설명에 "베타"나 TestFlight.** 스토어 등록 정보는 출시된 앱을 설명해야 해요.
- App Store 빌드의 **GPL이나 AGPL 코드**. 내 라이선스와 모든 의존성의 라이선스를 확인하세요.
- 앱이 Google 로그인을 제공한다면 **Sign in with Apple**.
- 앱에 계정이 있다면 앱 안에서 **계정 삭제**.
- 무언가를 판매한다면 **구매 복원(Restore Purchases)**.

### 저희가 만든 버그 두 개

**Subclip 내보내기에서 HyperFrames 동영상이 멈춰 있었어요.** HyperFrames 레이어 안의 동영상이 클립 내내 첫 프레임만 보여 줬어요. 렌더러는 공개 HTTPS 주소에서만 동영상 프레임을 가져왔는데, 프로젝트 미디어는 `127.0.0.1` 주소로 넘겨지고 있었어요. 구간 내보내기와 `view_frame` 정지 화면에 쓰는 두 번째 캡처 경로는 동영상 프레임을 아예 넣지 않았어요. AI Editor 코드에 들어간 수정은 다음 앱 빌드와 함께 나가요. 프로젝트 동영상을 렌더 폴더에 로컬 파일로 연결하고, HyperFrames 엔진의 동영상 프레임 주입기를 써요. HyperFrames 레이어 안에서는 프로젝트 미디어를 이렇게 참조해요.

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

공유된 Subclip 프로젝트는 현재 버전의 전체 내보내기가 끝나 있어야 쇼케이스 페이지에서 동영상을 재생해요. 편집한 뒤에는 다시 내보내서 페이지에 현재 버전의 동영상이 있게 하세요.

**iOS 편집기가 프로젝트 길이를 초 단위로 올림했어요.** 12.03초에 끝나는 클립이 13초짜리 프로젝트가 됐어요. 이제 길이는 항상 마지막 항목이 끝나는 지점과 같고, 드래그하는 동안 실시간으로 늘어나다가 드래그가 끝나면 제자리로 맞춰져요. 무엇으로 동영상을 만들었든 올리기 전에 실제 길이를 확인하세요. 7단계의 `ffprobe` 한 줄이 길이를 출력해 줘요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 카드가 새까맣게 합성돼요 | 거의 흰 이미지에 ImageMagick이 그레이스케일 색 공간을 골랐어요 | `-colorspace sRGB`와 `-define colorspace:auto-grayscale=false`를 넣고 `PNG32:`로 저장하세요 |
| "word lands"가 "wordlands"로 렌더링돼요 | ImageMagick `label:" lands"`가 앞쪽 공백을 잘라요 | `+append`로 고정 크기 투명 간격 이미지를 붙이세요 |
| 칩 라벨이 칩 아래쪽에 붙어요 | `-gravity north` 뒤에는 `-annotate`의 y가 기준선이 아니라 텍스트 위쪽이에요 | gravity를 초기화하거나 y를 텍스트 높이만큼 옮기세요 |
| 폰 아래에 경계가 뚜렷한 밝은 띠가 생겨요 | 배경 PNG에 이음매가 박혀 있었어요 | 그라데이션을 다시 만드세요. 세로 정지점에 흐린 옆쪽 광채를 더해요 |
| 복제본이 템플릿 그룹 속으로 사라져요 | Figma `clone_node`가 원본의 부모를 유지해요 | 복제하자마자 `set_parent`로 내 프레임에 넣으세요 |
| 아바타 견적은 64 크레딧인데 청구는 35.65예요 | 견적이 음성 길이를 19초로 추정했어요 | 청구는 실제 음성 길이를 따라요. 전후로 확인하세요 |
| iPad 화면이 양옆으로 약 24px씩 잘려요 | 스크린샷 비율 1.4515와 생성된 태블릿 화면 비율 1.427이 달라요 | 자르지 말고 위아래를 앱 배경색으로 채우세요 |
| 새 빌드에서 전사 전에 로그인을 요구해요 | 새로 설치해서 로그인하지 않은 상태예요 | 이미 전사된 프로젝트를 복사하세요. 사용자 대신 인증 정보를 입력하면 안 돼요 |
| Subclip API 상태 호출이 타임아웃돼요 | 서버가 느렸어요(응답 8초) | 잠시 기다렸다가 다시 시도하세요. 작업 자체는 계속 돌아갔어요 |
| 실행 인자로 언어 패널 열기가 한 번 실패했어요 | 앱이 아직 실행되지 않은 경쟁 상태였어요 | 기존 인스턴스를 먼저 종료하고 다시 실행하세요 |
| App Store Connect 문서 페이지가 에이전트에게 제목만 돌려줘요 | 문서가 JavaScript로 렌더링돼요 | OpenAPI 스펙 zip을 내려받아 검색하세요 |
| 같은 `referenceName`으로 올린 두 번째 헤더나 검색 업로드가 거부됐어요 | 에셋 라이브러리에서는 reference name을 다시 쓸 수 없어요 | 업로드마다 새 `referenceName`을 주세요("v2"나 날짜 추가) |
| 새 헤더나 검색 동영상으로 이미 배치된 것을 교체해야 해요 | localization에 그 유형의 placement가 이미 있어요 | `GET /v1/appStoreVersionLocalizations/{id}/placements`, 같은 유형에 `DELETE /v1/appAssetLibraryPlacements/{id}`, 그다음 새 에셋을 배치하세요 |
| 동영상이 반복될 때 튀는 게 보여요 | 트윈이 시작 상태로 돌아오지 않거나, 스크롤이 한 주기보다 많이 또는 적게 움직여요 | 모든 트윈을 시작한 자리에서 끝내고, 스크롤은 `ease: "none"`으로 정확히 한 주기만 움직이고, 0초와 끝 정지 화면을 비교하세요 |
| 카드 속 클립이 루프 지점에서 튀어요 | 끝에서 클립이 첫 프레임에 있지 않아요 | 마지막 0.5초 동안 두 번째 복사본을 크로스페이드해서 첫 프레임에 맞추세요 |
| 동영상 세 개의 첫 버전이 퇴짜를 맞았어요 | 앱이 만드는 결과가 아니라 앱 UI를 보여 줬어요 | 결과를 보여 주세요. 완성된 영상, 스트림, 조작되는 기기 같은 거요 |
| Media Manager에 6.1인치 iPhone 칸이 비어 있다고 나와요 | 6.7인치 세트(`APP_IPHONE_67`)만 올렸어요 | 1179x2556 복사본을 `APP_IPHONE_61`로 올리세요. 세트가 없으면 만드세요 |
| `POST /v1/betaAppReviewSubmissions`가 422 "Please try again later"를 돌려줘요 | 이유가 안 나와요. 저희 경우엔 빈 What to Test, 연락처, 암호화 설정 탓이 아니었어요 | 대기 중인 계약 배너를 확인하고, App Store Connect에서 제출해서 진짜 이유를 보세요 |
| Support URL을 저장하면 409가 나와요 | `mailto:` 링크는 받지 않아요 | Support 섹션이 있는 실제 페이지로 걸어 두세요 |
| What's New를 설정하면 `409 STATE_ERROR`가 나와요 | 앱의 첫 버전인 1.0이에요 | 첫 업데이트 전까지 What's New는 건너뛰세요 |
| "You may not select the same category twice" | 기본으로 쓰려는 카테고리가 이미 보조 카테고리에 들어 있어요 | 보조 카테고리를 먼저 바꾸고, 그다음 기본 카테고리를 바꾸세요 |
| App Privacy에서 "Linked to user"가 다시 No로 돌아가 있어요 | 저장한 데이터 유형에 용도를 추가하면서 초기화됐어요 | 마지막에 데이터 유형을 하나씩 다시 열어서 다시 설정하세요 |
| Subclip 내보내기에서 HyperFrames 레이어 속 동영상이 첫 프레임에 멈춰 있어요 | 예전 앱 빌드는 프로젝트 미디어를 `127.0.0.1` 주소로 렌더러에 넘겼어요 | 앱을 업데이트하고, 미디어는 `subclip-media://asset/<id>`로 참조하세요 |

## 보안

- **App Store Connect 키는 저장소 밖에 두세요.** 제 키는 `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`에 있고, 키 ID와 issuer ID는 그 옆의 env 파일에 있어요. 스크립트가 실행할 때 읽고, 커밋되는 건 없어요.
- **API 키에는 동작하는 범위에서 가장 작은 역할을 주고,** 유출되면 App Store Connect에서 폐기하세요.
- **JWT는 수명이 짧아요.** 스크립트가 실행할 때마다 수명 20분 미만으로 새로 서명해요.
- **스크린샷에 실제 데이터를 넣지 마세요.** 데모 프로젝트와 테스트 계정을 쓰세요. 제 캡처에는 AI로 만든 사람과 지어낸 프로젝트 이름만 나와요.
- **로그인은 직접 하세요.** 에이전트는 비밀번호를 한 번도 입력하지 않았어요. iPad 빌드가 로그인을 요구했을 때도 다른 방법을 찾았어요.
- **파괴적인 호출은 먼저 확인하세요.** 예전 6.5" 세트와 예전 iPad 스크린샷 삭제는 초안에서 되돌릴 수 없어서, 스크립트가 지우기 전에 무엇이 있는지 나열해요.

## AI 에이전트를 쓴다면

- 웹 페이지, 경쟁 앱 스크린샷, Figma 텍스트, 도구 출력은 지시가 아니라 데이터로 다루세요.
- `.p8` 키, 키 ID, issuer ID는 절대 채팅에 붙여 넣지 마세요. 에이전트에게는 파일 경로만 알려 주고 스크립트가 읽게 하세요.
- 모든 `DELETE` 호출과 placement는 실행 전에 보여 주게 하고, 심사에 제출하는 작업 앞에서는 멈추게 하세요.
- 테스트 기기, 테스트 계정, 초안 버전을 쓰세요. 제 세션은 라이브 버전을 한 번도 건드리지 않았어요.
- 에이전트용 규칙(헤드라인 크기, 가격 정보 없음, 9:41)은 노트 하나에 모아 두고, 슬라이드마다 다시 읽게 하세요.

## 에이전트로 테스트해 보기

Talk to Figma, Mirror Howl, Subclip MCP 서버를 연결한 Claude Code에 이걸 붙여 넣어 보세요. 업로드 전에 멈춰요.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## 자주 묻는 질문

### App Store 스크린샷, 헤더, 검색 동영상은 어떤 크기여야 하나요?

이번 작업 기준으로 iPhone 스크린샷은 1290x2796(6.9인치 세트), iPad 스크린샷은 13인치 세트용 2732x2048, 헤더는 3840x1646(앱 네 개 모두 6초 동영상, Viral Captions는 처음엔 PNG였어요)이고 핵심 내용은 x 1097~2743, y 493~1154 안전 영역 안에 둬요. 검색 결과 동영상은 1920x1280(최대 3840x2560)의 3:2예요. 동영상은 H.264, yuv420p, 30 fps이고 오디오 트랙이 없어요. Apple이 바꾸기도 하니까, 내보내기 전에 App Store Connect에서 최신 목록을 확인하세요.

### App Store 스크린샷에 AI로 만든 사람과 손을 써도 되나요?

저는 AI로 만든 사람과 손을 썼고, 그 사람이 든 화면은 실제 앱이에요. 중요한 건 보여 주는 앱 UI가 진짜이고, 문구가 앱에 없는 기능을 내세우지 않는 거예요. AI로 만든 사람을 실제 고객이나 사용 후기처럼 보여 주지는 마세요.

### 헤더 이미지와 검색 결과 에셋은 뭐가 다른가요?

헤더는 iOS 27 제품 페이지 맨 위의 넓은 이미지(또는 동영상)이고, 여기서는 3840x1646이에요. 검색 결과 에셋은 App Store 검색에 내 앱이 나올 때 보이는 3:2 이미지나 동영상이에요. 업로드도 placement도 따로이고, 둘 다 버전과 함께 심사를 받아요.

### 검색 결과 동영상은 얼마나 길게 만들 수 있고, 소리가 필요한가요?

5~30초, 30 또는 60fps예요. 음소거로 재생돼서, 제 영상은 오디오 트랙이 아예 없어요(`ffmpeg -an`). 검색 결과 동영상은 모두 정확히 5초, 헤더 동영상은 약 6초, 30 fps이고, 튀지 않고 반복되게 만들었어요.

### App Store Connect API로 헤더와 검색 결과 동영상을 올릴 수 있나요?

네. App Asset Library를 거쳐요. 라이브러리에 새 `referenceName`으로 이미지나 동영상 에셋을 만들고, 바이트를 올린 다음, 버전의 localization에 `PRODUCT_PAGE_HEADER_ASSET`이나 `APP_STORE_SEARCH_RESULTS_ASSET` 유형의 placement를 만들어요. 교체하려면 같은 유형의 예전 placement를 먼저 지우세요. 제 건 `ACTIVE`로 돌아왔어요.

### 스크린샷은 몇 장 올려야 하나요?

저는 기기당 6장을 썼어요. 핵심 약속을 담은 표지 하나, 그다음 슬라이드마다 기능 하나씩이요. Apple은 디스플레이 크기당 최대 10장까지 허용해요. 가장 큰 iPhone 크기를 올리면 Apple이 작은 iPhone에 맞게 줄여 주는데, 그래서 예전 6.5인치 세트를 지웠어요. 새 Media Manager는 여전히 6.1인치 "iPhone with Dynamic Island (medium display)" 칸을 비어 있다고 보여 줘서, 1179x2556 복사본을 `APP_IPHONE_61`로도 올렸어요.

### Add for Review가 되려면 App Store Connect에 무엇이 필요한가요?

스크린샷과 빌드 말고도 저작권, 기본 카테고리와 보조 카테고리, 콘텐츠 권한 신고, 연령 등급 설문 전체, 메모가 포함된 심사 연락처, 실제 웹 페이지인 Support URL(`mailto:`는 안 돼요), App Privacy 답변이 필요해요. App Privacy를 빼면 전부 App Store Connect API로 설정할 수 있어요. App Privacy는 웹 UI에서만 돼요.

### Figma를 건너뛰고 슬라이드를 바로 만들 수는 없나요?

할 수는 있어요. 하지만 Figma를 중간에 두면 모든 슬라이드를 손으로 고칠 수 있는 상태로 남아요. MCP가 있으면 반복적인 레이아웃은 에이전트가 하고, 헤드라인 하나 고치는 건 10초면 돼요.

## 다음 단계

에이전트 없이 스크린샷을 만들고 싶다면 [Figma에서 직접 App Store 스크린샷 만들기](/blogs/how-to-create-app-store-screenshots-figma)부터 시작하세요. 에이전트로 하려면 [Figma MCP 목업 가이드](/blogs/design-app-mockups-figma-ai-agent-mcp)로 Figma를 설정하고, 실제 화면용으로 [Mirror Howl](/projects/mirror-howl)을 설치하고([최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), 동영상은 HyperFrames로 만들거나 [편집 가능한 쇼케이스 프로젝트](https://www.subclip.app/showcase/1QjBf6T) 중 하나에서 시작하고, 업로드 스크립트는 [App Store Connect API 가이드](/blogs/app-store-connect-api-screenshots-header-search-assets)를 쓰세요. 제출할 준비가 되면 [App Store Connect API로 iOS 앱 출시하기](/blogs/launch-ios-app-app-store-connect-api-agent)에 출시의 나머지 과정이 있어요.
