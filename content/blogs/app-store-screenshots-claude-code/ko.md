---
title: Claude Code로 App Store 스크린샷, 헤더, 검색 동영상을 만든 방법
seoTitle: Claude Code로 만든 App Store 스크린샷, 헤더, 검색 동영상
description: Claude Code가 Figma와 HyperFrames로 App Store 스크린샷 12장, 제품 페이지 헤더, 검색 결과 동영상을 만들고 UI나 API로 올린 과정을 정리했어요.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store 스크린샷 생성기, app store 스크린샷 만들기, app store 헤더 이미지, app store 검색 결과 동영상, claude code app store 스크린샷, figma mcp 스크린샷, app store 스크린샷 크기 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip은 macOS 앱과 MCP 도구를 갖춘 AI 동영상 편집기예요. App Store 스크린샷과 미리보기에 필요한 AI 손, 인물 사진, 말하는 아바타 영상을 에이전트가 직접 만들 수 있어요.
rankizzBlurb: Rankizz는 App Store 키워드 순위와 앱 가이드의 검색 순위, AI 검색 인용 여부를 추적해요. 새 스토어 페이지를 공개한 뒤 확인하기 좋아요.
---

Claude Code에 일을 하나 맡겼어요. 제 iOS 앱 [Subclip](subclip:inline-viral-captions)의 Viral Captions 2.0 버전 App Store 페이지를 통째로 만드는 일이요. iPhone 스크린샷 6장, iPad 스크린샷 6장, 새로 생긴 제품 페이지 헤더 이미지, 5초짜리 검색 결과 동영상을 만들어 2.0 초안에 전부 올려야 했어요. Claude Code는 이걸 터미널 세션 하나에서 다 해냈어요. MCP 서버로 Figma를 조작하고, 앱의 실제 화면, AI 이미지와 말하는 아바타, ImageMagick, HyperFrames, App Store Connect API를 썼어요.

이 글은 그 작업 전체를 순서대로, 망가졌던 부분까지 담았어요. 템플릿이 아니라 내 실제 앱을 쓰는 "App Store 스크린샷 생성기"를 원하고, 클릭은 에이전트에게 맡겨도 괜찮은 인디 개발자를 위한 글이에요. Mac, Figma, Claude Code(또는 MCP를 지원하는 다른 에이전트), App Store Connect 계정이 필요해요.

![Viral Captions 2.0의 최종 iPhone App Store 스크린샷 6장이 흰색에서 페리윙클로 이어지는 그라데이션 위에 나란히 있어요. 1: Subclip 로고, "in one tap"이 남색 필기체로 된 "Add viral captions in one tap", 그리고 "Dynamic Captions" 캡션이 달린 남자가 보이는 iPhone을 든 손. 2: 스타일 그리드와 Spotlight 카드가 튀어나온 "12 caption styles that keep them watching". 3: 편집기, 머스터드색 스웨터를 입은 여자, 튀어나온 캡션 타임라인이 있는 "Every word perfectly timed". 4: 언어 칩이 튀어나온 "Captions in 99 languages". 5: 내보내기 설정 카드(Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos)가 튀어나온 "Export in 1080p ready for every feed". 6: 색상 행이 튀어나온 "Make it yours fonts and colors".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![8단계 파이프라인 다이어그램이에요. 1 레퍼런스(경쟁 앱 보드)가 스타일을 2 Talk to Figma MCP로 Figma 디자인에 넘기고, 여기서 나온 레이어를 3 앱의 실제 화면이 채워요. 이 화면이 Screen 레이어에 들어가기 전에 4 정리(9:41, 가격 정보 없음)를 거쳐요. 팝아웃 크롭은 5 AI 아바타와 손으로 이어지고, 여기서 나온 표지 슬라이드가 6 헤더 이미지 3840x1646으로, 같은 브랜드가 7 검색 동영상 1920x1280, 5초로, PNG와 MP4 파일이 8 UI 또는 API 업로드로 이어져요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## 빠른 답변

1. 경쟁 앱 스크린샷 세트 5~10개를 Figma 파일에 모으고 따라갈 스타일 하나를 골라요.
2. Talk to Figma MCP 서버로 Claude Code를 Figma에 연결하고, 슬라이드마다 배경, 화면, 기기 프레임, 팝아웃 카드, 헤드라인을 각각 별도 레이어로 만들게 해요.
3. 실기기에서 앱의 실제 화면을 얻어요. 저는 [Mirror Howl](/projects/mirror-howl)의 MCP 서버를 추천해요. 에이전트가 직접 앱을 열고, 이동하고, 스크린샷을 찍어요. 특정 화면을 바로 여는 디버그 전용 실행 인자를 두면 훨씬 빨라요.
4. 캡처를 모두 정리해요. 상태 막대는 9:41로, 가격·요금제·크레딧은 전부 빼요.
5. 사람과 손은 순수한 초록 화면을 든 모습으로 AI로 만들고, 초록색을 키잉으로 빼서 실제 화면을 안에 넣어요.
6. 3840x1646 헤더 이미지와 1920x1280 검색 결과 동영상(HyperFrames, 5초, 끊김 없는 루프)을 만들어요.
7. App Store Connect에 파일을 끌어다 놓거나, App Store Connect API로 올려요. 스크린샷은 스크린샷 세트로, 헤더와 검색 동영상은 App Asset Library로요.

## 사용한 도구

| 도구 | 이번 작업에서 한 일 |
|---|---|
| Claude Code | 에이전트예요. 아래 모든 걸 터미널 세션 하나에서 돌렸어요 |
| Talk to Figma MCP | 오픈 소스 Figma 플러그인과 WebSocket MCP 서버예요. 모든 슬라이드를 Figma에서 만들고 수정했어요 |
| Mirror Howl MCP | 실제 iPhone, iPad, Android 화면을 다루는 제 Mac 앱이자 MCP 서버예요. 실행, 탭, 스와이프, 스크린샷을 해요. 실제 화면을 캡처할 때 추천하는 방법이에요 |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media`로 손과 태블릿 이미지, 크리에이터 인물 사진, 말하는 아바타 영상을 만들었어요 |
| HyperFrames | HTML과 GSAP를 MP4로 렌더링해요. 검색 결과 동영상에 썼어요 |
| ImageMagick | 상태 막대 정리, 크롭, 그린 스크린 키잉, 알파 없는 PNG로 합치기 |
| App Store Connect API 키 | 저장소 밖 `~/.appstoreconnect/`에 둔 `.p8` 키예요. 작은 Node 스크립트가 수명 짧은 JWT로 서명해요 |

![에이전트 하나, MCP 서버 세 개, CLI 몇 개를 보여 주는 다이어그램이에요. 가운데에 터미널 세션 하나에서 돌아가는 Claude Code가 있어요. 디자인은 Talk to Figma MCP(프레임, 텍스트, 이미지 채우기, 복제, 내보내기), 실제 화면은 Mirror Howl MCP(launch_app, tap_element, swipe, screenshot), AI 미디어는 Subclip MCP(이미지와 말하는 아바타용 generate_ai_media), 편집·렌더링·업로드는 셸 도구(ImageMagick, HyperFrames, App Store Connect API)로 해요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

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

Talk to Figma MCP를 쓰면 Claude Code가 실제 Figma 레이어를 만들고 고칠 수 있어요. 프레임, 사각형, 텍스트, 로컬 파일로 이미지 채우기, 복제, 부모 지정, 이동, 크기 조정, 채우기, 선, 모서리 반경, 이름 바꾸기, 삭제, 내보내기까지요. Claude는 플러그인 채널에 들어가 문서를 읽고, My Apps라는 페이지에 1290x2796 iPhone 슬라이드 6장과 2732x2048(가로) iPad 슬라이드 6장을 만들었어요. 설정 방법은 [AI 에이전트로 Figma에서 앱 목업 디자인하기](/blogs/design-app-mockups-figma-ai-agent-mcp)에, 데스크톱 없이 돌리는 방법은 [헤드리스 Linux VPS에서 Figma MCP 서버 돌리기](/blogs/figma-mcp-server-linux-vps-headless)에 정리해 뒀어요.

![Claude Code가 작업을 마친 Figma My Apps 페이지예요. 위쪽에는 iPhone 슬라이드 6장이 한 줄로, 가운데에는 헤더 이미지와 검색 결과 디자인의 예전 정지 화면이, 아래에는 iPad 슬라이드 6장이 두 줄로 있어요. 슬라이드마다 헤드라인과 실제 Viral Captions 화면을 보여 주는 기기가 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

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

MCP는 강력하지만 한계도 있어요. 미리 알아 두면 재시도가 많이 줄어요.

- **회전 도구가 없어요.** 기울어진 건 가져오기 전에 미리 회전해 둬야 해요.
- **`create_text`는 Inter만 돼요.** 굵기는 되지만 다른 폰트는 안 돼요.
- **이미지 채우기는 4096px까지예요.** 더 큰 이미지는 먼저 줄이세요.
- **`move_node`와 `set_parent` 좌표는 페이지가 아니라 부모 기준이에요.**
- **`clone_node`는 복제본을 원본의 부모 안에 둬요.** 템플릿 그룹 안이라면 복제본이 그룹 속으로 사라져요. 복제하자마자 `set_parent`로 꺼내세요.
- **`parentId` 없이 `create_text`를 쓰면 지금 열려 있는 페이지에 생겨요.**
- **텍스트 일부만 색을 바꿀 수 없어요.** 두 가지 색 워드마크(남색 #153591의 "Sub", 청록색 #26C9D5의 "clip")는 그룹 하나 안의 텍스트 레이어 두 개예요.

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

스크린샷 자체를 찍을 때는 [Mirror Howl](https://github.com/proSamik/mirror-howl)을 추천해요. 실제 iPhone, iPad, Android 폰을 공유하고 제어하면서 MCP로 에이전트에게 열어 주는 제 오픈 소스 Mac 앱이에요. 연결해 두면 에이전트가 캡처 과정 전체를 혼자 해요.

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

## 6단계: 제품 페이지 헤더 이미지

헤더는 iOS 27 제품 페이지 맨 위의 넓은 이미지예요. 제 헤더는 3840x1646, 알파 없는 PNG(유니버설 앱은 PNG만 돼요)이고, 중요한 내용은 App Store Connect가 안내하는 안전 영역 안에 있어요. x 1097, y 493에서 1646x661이에요. 그 밖은 기기에 따라 잘릴 수 있으니 텍스트와 로고는 가운데에 두세요.

들어간 요소예요.

- Subclip 로고와 두 가지 색 워드마크.
- "Add viral captions in one tap" 헤드라인.
- 실제 캡션 스타일 카드 7장. 가운데 카드는 너비 560px이에요.
- 동심원 물결 두 개와 함께 "tap"이라는 단어를 누르는 3D 손가락 이모지(Microsoft의 Fluent Emoji, MIT 라이선스).

![3840x1646 헤더 이미지를 축소해 보여 줘요. 위쪽 가운데에 Subclip 로고와 워드마크, 그 아래 "Add viral captions in one tap", 동심원 물결 두 개와 함께 "tap"을 누르는 노란 3D 손가락, 그리고 크리에이터가 나오는 캡션 스타일 카드 7장이 있어요. 카드에는 "building with Subclip", "If your videos", "feel boring", 더 큰 가운데 카드의 "Dynamic Captions", "moments people REMEMBER", "right captions can", "that already look good feel native" 같은 캡션이 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## 7단계: 검색 결과 동영상

검색 결과 에셋은 App Store 검색에서 음소거로 재생되는 짧은 3:2 동영상이에요. 제한은 최소 1920x1280, 최대 3840x2560, 5~30초, 30 또는 60fps이고, 최대 크기 기준으로 x 836, y 765에서 2168x1030이 안전 영역이에요. 제 영상은 1920x1280, 30fps, 정확히 5.0초이고 오디오 트랙이 없어요.

위쪽에 로고와 헤드라인이 있고, 아래에는 실제 캡션 스타일 카드 7열이 벽처럼 세로로 스크롤돼요. 열마다 번갈아 위아래로 움직여요. 카드 벽은 CSS 마스크로 텍스트 아래에서 서서히 나타나요. 여기까지 세 번을 고쳤어요. 처음엔 오른쪽에 메인 카드 하나, 다음엔 가로 캐러셀, 그다음 세로 스크롤이었고, 그 뒤에 "텍스트를 위로", "컬러 워드마크를 써 줘"가 이어졌어요.

![검색 결과 동영상의 0초, 1.25초, 2.5초 프레임 세 장이에요. Subclip 로고와 "Add viral captions in one tap"은 위쪽에 고정돼 있고, 그 아래 캡션 스타일 카드 7열이 번갈아 위아래로 움직였어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![1920x1280 검색 결과 동영상의 전체 프레임 하나예요. Subclip 로고와 컬러 워드마크, 크고 검은 글씨의 "Add viral captions in one tap", 그리고 그 아래 헤드라인 밑에서 서서히 나타나는 둥근 크리에이터 카드 7열이 있어요. 카드에는 "moments people REMEMBER", "Dynamic Captions", "building with Subclip", "right captions can", "normal talking video", "Ive been thinking", "should" 같은 캡션이 있어요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### 루프가 끊김 없는 이유

각 열이 영상 길이와 정확히 같은 시간 동안 콘텐츠 한 주기만큼만 움직이기 때문이에요. 열마다 스타일 두 개를 한 쌍으로 반복해요. 카드 하나와 간격을 합치면 440px이라서 한 쌍은 880px이에요. 5초 동안 선형으로 모든 열이 880px씩 움직이니까, 5.0초 프레임에는 0초 프레임과 같은 카드가 같은 자리에 보여요. App Store가 반복 재생해도 튀는 부분이 없어요.

![5초 검색 동영상이 끊김 없이 반복되는 이유를 보여 주는 다이어그램이에요. t = 0초에 열은 y = 0에 있어요. t = 2.5초에는 선형으로 440px, 카드 하나만큼 움직였어요. t = 5.0초에는 880px, 카드 2장 한 세트만큼 움직였어요. 그래서 5.0초 프레임이 0초 프레임과 똑같아 보이고, 루프가 0초에서 다시 시작해요. 7개 열이 각각 캡션 스타일 2개를 반복하고, 카드 간격 440px, 세트 880px, 짝수 열은 위로, 홀수 열은 아래로, ease "none", 길이 5초예요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

이걸 처리하는 HyperFrames 컴포지션 부분이에요.

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

핵심은 두 가지예요. `ease: "none"`(이징이 조금이라도 있으면 끝에서 카드가 느려져서 이음매가 보여요), 그리고 열마다 카드 7장을 넣어서 한 세트를 다 움직인 뒤에도 열이 보이는 영역보다 항상 길게 유지하는 거예요. 아래로 움직이는 열이 한 세트만큼 더 위에서(`- SET`) 시작하는 것도 같은 이유예요.

검사하고, 프레임을 보고, 렌더링해요.

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

검사에서 워드마크의 청록색 "clip"이 대비 부족(흰 배경에서 약 2:1)으로 걸렸어요. 브랜드 색이고 글자도 크니까 일부러 그대로 뒀어요. 이런 경고는 직접 판단하세요. 에이전트가 브랜드를 몰래 "고치게" 두면 안 돼요.

## 8단계: UI나 API로 올리기

이 파일들은 App Store Connect에 끌어다 놓거나 App Store Connect API로 올릴 수 있어요. 저는 에이전트가 할 수 있게 API를 썼지만, 두 방법 모두 소개할게요. 모든 요청이 담긴 전체 스크립트는 [스크린샷, 헤더, 검색 에셋용 App Store Connect API 가이드](/blogs/app-store-connect-api-screenshots-header-search-assets)에 있어요.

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

### 웹 UI로 헤더와 검색 결과 동영상 올리기

iOS 27 시기의 App Store Connect에는 같은 버전 페이지에 크리에이티브 에셋 섹션이 있고, 앱 사이드바에 Asset Library가 있어요. 거기에 헤더 이미지(또는 동영상)와 검색 결과 이미지나 동영상을 올리고 저장하세요. 버전과 함께 심사를 받아요.

### API로 헤더와 검색 결과 동영상 올리기

이건 스크린샷 세트가 아니라 **App Asset Library**를 거쳐요. 엔드포인트는 App Store Connect OpenAPI 스펙(4.6.1 버전)에서 찾았어요. 문서 페이지가 JavaScript로 렌더링돼서 에이전트에게는 제목만 돌아왔거든요. 흐름은 이래요.

1. `GET /v1/apps/{id}/assetLibrary`로 라이브러리를 가져와요.
2. `category: "CREATIVE_ASSETS"`, 파일 이름, 크기를 넣어 `POST /v1/appAssetLibraryImages`(또는 `/v1/appAssetLibraryVideos`)를 보내요.
3. `uploadOperations`의 URL마다 바이트를 `PUT`하고, `uploaded: true`로 `PATCH`해요.
4. 상태가 `AWAITING_UPLOAD`와 `UPLOAD_COMPLETE`를 벗어날 때까지 폴링해요(제 건 `PREPARE_FOR_SUBMISSION`이 됐어요).
5. `POST /v1/appAssetLibraryPlacements`로 버전의 localization에 배치해요.

새로운 부분은 placement 호출이에요.

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

두 placement 모두 `ACTIVE`로 돌아왔어요. 스펙에 있는 다른 placement 유형으로는 `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, 인앱 이벤트 에셋 등이 있어요. 버전 전체를 API로 제출하는 방법은 [App Store Connect API와 에이전트로 iOS 앱 출시하기](/blogs/launch-ios-app-app-store-connect-api-agent)를 보세요.

이번 세션에서는 심사에 제출한 게 없어요. 전부 2.0 초안에서 제가 직접 제출할 때까지 기다려요.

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

이번 작업 기준으로 iPhone 스크린샷은 1290x2796(6.9인치 세트), iPad 스크린샷은 13인치 세트용 2732x2048, 헤더는 가운데에 안전 영역이 있는 3840x1646 PNG, 검색 결과 동영상은 1920x1280에서 3840x2560 사이의 3:2예요. Apple이 바꾸기도 하니까, 내보내기 전에 App Store Connect에서 최신 목록을 확인하세요.

### App Store 스크린샷에 AI로 만든 사람과 손을 써도 되나요?

저는 AI로 만든 사람과 손을 썼고, 그 사람이 든 화면은 실제 앱이에요. 중요한 건 보여 주는 앱 UI가 진짜이고, 문구가 앱에 없는 기능을 내세우지 않는 거예요. AI로 만든 사람을 실제 고객이나 사용 후기처럼 보여 주지는 마세요.

### 헤더 이미지와 검색 결과 에셋은 뭐가 다른가요?

헤더는 iOS 27 제품 페이지 맨 위의 넓은 이미지(또는 동영상)이고, 여기서는 3840x1646이에요. 검색 결과 에셋은 App Store 검색에 내 앱이 나올 때 보이는 3:2 이미지나 동영상이에요. 업로드도 placement도 따로이고, 둘 다 버전과 함께 심사를 받아요.

### 검색 결과 동영상은 얼마나 길게 만들 수 있고, 소리가 필요한가요?

5~30초, 30 또는 60fps예요. 검색에서는 음소거로 재생돼서, 제 영상은 오디오 트랙이 아예 없고 끊김 없이 반복되도록 정확히 5초로 만들었어요.

### App Store Connect API로 헤더와 검색 결과 동영상을 올릴 수 있나요?

네. App Asset Library를 거쳐요. 라이브러리에 이미지나 동영상 에셋을 만들고, 바이트를 올린 다음, 버전의 localization에 `PRODUCT_PAGE_HEADER_ASSET`이나 `APP_STORE_SEARCH_RESULTS_ASSET` 유형의 placement를 만들어요. 제 건 `ACTIVE`로 돌아왔어요.

### 스크린샷은 몇 장 올려야 하나요?

저는 기기당 6장을 썼어요. 핵심 약속을 담은 표지 하나, 그다음 슬라이드마다 기능 하나씩이요. Apple은 디스플레이 크기당 최대 10장까지 허용해요. 가장 큰 iPhone 크기를 올리면 Apple이 작은 iPhone에 맞게 줄여 주는데, 그래서 예전 6.5인치 세트를 지웠어요.

### Figma를 건너뛰고 슬라이드를 바로 만들 수는 없나요?

할 수는 있어요. 하지만 Figma를 중간에 두면 모든 슬라이드를 손으로 고칠 수 있는 상태로 남아요. MCP가 있으면 반복적인 레이아웃은 에이전트가 하고, 헤드라인 하나 고치는 건 10초면 돼요.

## 다음 단계

에이전트 없이 스크린샷을 만들고 싶다면 [Figma에서 직접 App Store 스크린샷 만들기](/blogs/how-to-create-app-store-screenshots-figma)부터 시작하세요. 에이전트로 하려면 [Figma MCP 목업 가이드](/blogs/design-app-mockups-figma-ai-agent-mcp)로 Figma를 설정하고, 실제 화면용으로 [Mirror Howl](/projects/mirror-howl)을 설치하고, 업로드 스크립트는 [App Store Connect API 가이드](/blogs/app-store-connect-api-screenshots-header-search-assets)를 쓰세요. 제출할 준비가 되면 [App Store Connect API로 iOS 앱 출시하기](/blogs/launch-ios-app-app-store-connect-api-agent)에 출시의 나머지 과정이 있어요.
