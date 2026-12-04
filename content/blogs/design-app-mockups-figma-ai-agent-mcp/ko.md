---
title: AI 에이전트로 Figma에서 앱 목업 디자인하는 법 (Talk to Figma MCP)
seoTitle: AI 에이전트로 Figma 앱 목업 디자인하는 법 (MCP)
description: Claude Code와 Talk to Figma MCP로 Figma에서 iPhone 앱 목업을 만드는 방법. 채널, 섹션, 이미지 채우기, 스스로 점검하기, 서브 에이전트, 플러그인의 한계까지 정리했어요.
category: MCP 서버
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, ai figma 목업 생성, figma mcp 디자인, claude code figma, figma mcp set_image_fill, figma mcp 이미지 내보내기, 앱 온보딩 목업 ai, figma mcp 한계, ai 에이전트 ui 디자인 figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip은 이 목업을 만들어 준 AI 영상 편집기예요. iPhone 앱과 Viral Captions 화면은 에이전트가 Figma에서 만든 디자인을 바탕으로 해요.
rankizzBlurb: Rankizz는 Figma와 AI 디자인 가이드가 Google에서 순위에 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

AI 에이전트는 Figma에서 진짜 앱 화면을 디자인할 수 있어요. 프레임, 텍스트, 이미지, 플로우까지 열어서 고치고 그대로 개발자에게 넘길 수 있는 결과물이에요. 이 글에서는 Claude Code와 무료 Talk to Figma MCP 서버로 환경을 만드는 방법, 에이전트가 공유 파일을 망가뜨리지 않게 막는 법, 에이전트가 스스로 결과를 점검하는 방식, 그리고 플러그인이 어디서 한계에 부딪히는지 알려드려요.

제 iPhone 앱용 Figma 파일에서 한 두 번의 디자인 작업을 바탕으로 쓴 글이에요. 첫 번째로 Claude Code가 AI Video Editor by Subclip의 온보딩 플로우를 만들었고, 나중에는 서브 에이전트가 Viral Captions v2의 화면 16개를 디자인했어요. 두 작업 모두 몇 차례 수정을 거쳤는데, 그 수정 내용이 가장 쓸모 있는 부분이라 아래에 전부 적었어요.

![에이전트가 Figma에서 만든 Viral Captions v2 섹션. 윗줄에는 온보딩 화면 8개(환영, 어디에 올리나요, 자막 스타일, 사용 언어, 내 스타일, 로그인, 결제 화면, 사진 접근 안내)가, 아랫줄에는 핵심 앱 화면(홈, 가져오기, 자막 편집기, iPhone에서 내보내기, 클라우드 렌더링과 완료)이 있고, 각 화면 위에 한 줄 설명이 붙어 있다.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## 왜 에이전트로 디자인하나요

- **지루한 부분이 빨라져요.** 실제 문구, 실제 가격, 실제 상태가 들어간 일관된 iPhone 프레임 12개가 서브 에이전트 한 번 실행으로 끝났어요. 하루 종일 사각형을 옮길 필요가 없어요.
- **디자인을 계속 고칠 수 있어요.** 이미지 생성기와 달리 결과물이 Figma 레이어예요. 단어 하나 고치거나 사진을 바꾸는 건 제가 직접 할 수 있어요.
- **에이전트가 코드를 알아요.** 그리기 전에 앱의 SwiftUI 파일과 가격표를 읽어서, 목업이 앱이 실제로 할 수 있는 일과 맞아요.
- **늘 쓰던 곳에서 검토해요.** 시안, 플로우, 아이콘 라운드가 모두 같은 Figma 파일에 들어가서, 코드를 바꾸기 전에 거기서 승인하거나 반려해요.

단점도 있어요. 고쳐 주기 전까지 에이전트의 감각은 평범하고, 플러그인에는 폰트, 효과, 파일 관리 같은 실제 한계가 있어요. 검토 라운드를 여러 번 돌 거라고 생각하세요.

## 빠른 답

1. Talk to Figma MCP 서버와 Figma 플러그인([제가 만든 무료 포크](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin))을 설치하고, `claude mcp add -s user`로 Claude Code에 서버를 추가한 뒤, 가벼운 디자인 파일에서 플러그인을 실행해요.
2. 플러그인의 채널 이름을 에이전트에게 알려 주고 먼저 `join_channel`을 하게 해요.
3. 어디서 작업할지 정확히 말해요. 정해진 위치에 새 섹션 하나만 만들고, 기존 섹션은 절대 옮기지 말라고요.
4. `create_frame`, `create_text`, `set_image_fill`(로컬 파일 경로를 받아요)로 프레임을 만들게 해요. 에이전트가 쓸 진짜 에셋을 알려 주세요.
5. 보고하기 전에 `export_node_as_image`로 프레임마다 내보내고, 그 PNG를 직접 보게 해요.
6. Figma에서 검토하고, 고칠 점을 규칙으로 적어 두고, 다음 라운드를 돌려요.

## 사용한 환경

| 항목 | 값 |
|---|---|
| 에이전트 | macOS의 Claude Code, 긴 디자인 작업에는 서브 에이전트 |
| MCP 서버 | Talk to Figma([제 무료 포크](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin), 원본은 [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), Bun으로 실행), stdio, user 스코프 |
| Figma | Figma 데스크톱 앱, 파일 안에서 플러그인 실행 |
| 파일 | 프로젝트별로 섹션을 나눈 디자인 파일 하나, 끝날 무렵 높이 약 20,000 px |
| 프레임 | iPhone 393 x 852 |
| 에셋 | 앱 로고, 실제 자막 프리셋 썸네일, PNG로 렌더링한 브랜드 아이콘 |

## 1단계: 에이전트를 Figma에 연결하기

Talk to Figma 구성은 세 부분이에요. 에이전트가 실행하는 MCP 서버, 작은 WebSocket 릴레이, 열려 있는 파일 안에서 명령을 실행하는 Figma 플러그인이에요. 플러그인이 연결되면 채널 이름이 나오는데, 에이전트는 다른 어떤 호출보다 먼저 그 채널에 들어가야 해요.

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

그다음 에이전트 세션에서 이렇게 말해요.

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

채널 이름은 플러그인을 다시 실행할 때마다 바뀌어요. 플러그인을 다시 연 뒤에 호출이 `Request to Figma timed out`으로 실패하기 시작하면, 에이전트가 아직 예전 채널에 있는 거예요. 새 이름을 알려 주세요. 스코프와 서버가 로드됐는지 확인하는 방법은 [Claude Code에 MCP 서버 추가하기](/blogs/claude-mcp-add-claude-code-scopes)를 보세요. Figma와 플러그인을 서버에서 24시간 돌리려면 [헤드리스 Figma MCP 설정](/blogs/figma-mcp-server-linux-vps-headless)을 보세요.

## 2단계: 템플릿 더미 말고 가벼운 파일에서 시작하기

처음에는 App Store 스크린샷 템플릿이 500개 넘게 들어 있는 커뮤니티 파일 사본에서 시도했어요. 에이전트가 큰 템플릿 프레임의 상세 정보를 `get_node_info`로 요청하자 플러그인이 멈췄어요. 그 뒤로는 `get_pages`도 타임아웃이 났고, 채널에 다시 들어가도 소용없었어요.

해결법은 비어 있는 새 디자인 파일을 만들고 플러그인을 다시 실행하는 거였어요. 그 뒤로는 계속 빨랐어요. 배운 점이 두 가지예요.

- **작업 파일은 가볍게 유지하세요.** 무거운 중첩 인스턴스는 읽기만 해도 플러그인이 멈출 만큼 느려져요. 필요한 프레임만 복사하세요.
- **큰 노드를 에이전트가 무작정 읽게 두지 마세요.** 먼저 `get_document_info`를 부르고, 그다음 작고 구체적인 노드에 `get_node_info`를 쓰세요.

플러그인은 파일을 만들거나 이름을 바꾸지도 못해요. 에이전트가 Mac의 Figma 앱을 직접 조작해서 새 파일을 열었고, 나중에 파일 이름은 직접 바꿔 달라고 부탁했어요.

## 3단계: 에이전트에게 섹션과 금지 목록 주기

공유 보드에서 가장 중요한 지시는 어디를 건드리면 안 되는지예요. 첫날 이후에 제가 준 모든 브리프는 이렇게 시작해요.

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

이 규칙은 실제 사고에서 나왔어요. 에이전트가 "App icon options" 섹션에 아이콘 줄을 추가했는데, 섹션이 커지면서 다른 프레임 위를 덮었고, 자리를 만들려고 프로그램이 그 섹션을 옮겨 버렸어요. 그래서 제가 직접 원하는 위치로 다시 끌어다 놓고 Claude에게 기억하라고 했고, 저장된 메모리 규칙이 됐어요. **사용자가 배치한 섹션 안에는 줄만 추가하고 높이만 늘린다. `move_node`는 절대 부르지 않는다.** 이후의 에이전트들은 이 규칙을 읽고 섹션을 옮기는 대신 크기를 조절했어요.

## 4단계: 진짜 에셋으로 만들기

플러그인은 프레임, 사각형, 텍스트, 섹션을 만들고, 채우기, 선, 모서리 반경, 오토 레이아웃, 패딩을 설정하고, 노드를 이미지로 채울 수 있어요. 마지막 기능이 목업을 진짜처럼 보이게 해 줘요. `set_image_fill`은 로컬 파일 경로를 받으니까, 에이전트는 디스크에 있는 PNG나 JPG를 어떤 것이든 넣을 수 있어요.

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

Viral Captions v2를 디자인한 서브 에이전트는 화면마다 이런 순서로 만들었어요.

1. 섹션 안에 393 x 852 화면용 `create_frame`을 만든다.
2. 카드, 버튼, 이미지 자리를 위해 `parentId`를 지정한 `create_frame`이나 `create_rectangle` 자식을 만든다.
3. 모든 라벨에 실제 문구로 `create_text`를 쓴다.
4. 사진, 로고, 아이콘에는 `set_image_fill`을 쓴다.
5. 완성한 화면에 `clone_node`를 해서 다음 화면의 시작점으로 삼고, 여백과 글자 크기 체계를 일관되게 유지한다.

**아이콘은 이미지여야 해요.** Figma에는 SF Symbols가 없고 플러그인은 SVG를 가져오지 못해요. 서브 에이전트는 simple-icons에서 브랜드 마크를, Lucide에서 UI 아이콘을(둘 다 오픈 라이선스예요) 가져와 헤드리스 Chrome으로 PNG로 렌더링하고 작은 프레임을 그걸로 채웠어요. 로그인 버튼의 Google G와 Apple 로고도 같은 방식으로 만들었어요.

![Figma 파일의 Viral Captions v2 온보딩 화면 세 개. 9:16 자막 프리셋 카드 세 장, Subclip 로고, "Captions people stop for." 제목이 있는 환영 화면. 실제 TikTok, Instagram, Shorts, YouTube, LinkedIn, X, Facebook, Snapchat 마크를 2열 촘촘한 그리드로 보여 주는 "Where do you post?" 화면. Bold Clean, Spotlight, Kinetic Yellow 같은 실제 프리셋 썸네일 6개가 있는 "Pick your caption style" 화면.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## 5단계: 에이전트가 자기 프레임을 점검하게 하기

도구 결과는 노드가 만들어졌다는 것만 알려 줘요. 보기에 괜찮은지는 알려 주지 않아요. 제가 주는 모든 브리프는 이 규칙으로 끝나요.

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

이 덕분에 진짜 문제를 잡았어요. 첫 번째 편집기 화면에서는 내보낸 이미지를 보니 도구 트레이 라벨이 홈 인디케이터에 닿아 있었고, 영상 스틸 아래쪽에 번인된 글자 띠가 남아 있었어요. 다른 라운드에서는 어떤 화면이 칩 바와 키보드의 자식 요소를 조용히 잃어버렸는데, 빈 컨테이너는 내보낸 이미지에서만 보였어요. 에이전트가 다시 만들었어요.

알아 둘 Figma의 특이한 동작이 하나 있어요. 같은 노드에 `set_image_fill`을 새로 했는데, 플러그인은 새 이미지 해시를 보고했지만 Figma는 계속 예전 이미지를 그렸어요. 같은 해시를 가진 다른 노드에서는 새 이미지가 보였고요. 새 사각형을 채워서 같은 레이어 인덱스에 두고 낡은 것을 지우니 해결됐어요.

## 6단계: 플로우를 분기 보드로 그리기

온보딩은 화면을 한 줄로 늘어놓는 것만으로는 부족해요. 선택 뒤에 무슨 일이 일어나는지 보고 싶었어요. 진짜 커넥터는 FigJam에만 있어서 `set_default_connector`가 "No connector found in the current page"로 실패했어요. 에이전트는 4 px짜리 얇은 프레임으로 화살표를 그리고 선택지마다("Subclip AI", "Claude / ChatGPT", "Own API key", "Not now") 텍스트 라벨을 붙였어요.

![Figma에서 분기 플로우로 그린 AI Video Editor 온보딩 다이어그램. 환영, 무엇을 만들까요, 권한, "How should AI edit for you?"가 한 줄로 이어지고, 그 뒤로 라벨이 붙은 분기 셋이 갈라진다. Subclip AI는 곧바로 홈 화면으로, Claude 또는 ChatGPT는 연결 화면, 패스 화면, 로그인, 이메일 코드로, 직접 입력하는 API 키는 키 화면을 거쳐 홈으로 간다. 이메일 입력란은 흐리게 처리했다.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

첫 버전에는 모든 선 위에 "arrow"라는 단어가 떠 있었어요. Figma는 프레임 이름을 캔버스에 보여 주는데, 화살표 프레임이 전부 "arrow"라는 이름이었거든요. 이름을 비우니 보드가 깔끔해졌어요.

이 보드는 제품도 바꿔 놓았어요. 분기를 보니 로그인이 권한 바로 다음에 오면 안 되고, Subclip AI를 고르면 곧바로 편집기로 들어가야 하며, 패스와 이메일 화면은 첫 프롬프트를 보낼 때만 나와야 한다는 걸 깨달았어요. 화면 목록만 봐서는 내리지 못했을 결정이에요.

## 편집 가능한 레이어 vs 렌더링한 화면

한번은 다크와 라이트 두 테마로 화면 24개를 요청했어요. 플러그인 호출로 레이어 약 2,000개를 만드는 건 현실적이지 않아서, 에이전트가 HTML 키트로 화면을 만들고 헤드리스 Chrome으로 PNG로 렌더링해 이미지 채우기로 올렸어요. 빨랐지만 프레임은 평평한 그림일 뿐이었어요.

| 방식 | 잘하는 일 | 약한 점 |
|---|---|---|
| 플러그인으로 만드는 편집 가능한 레이어 | Figma에서 다듬을 최종 화면, 개발 전달 | 복잡한 화면 수십 개에는 느려요. 폰트와 효과가 제한적이에요 |
| HTML 키트를 PNG로 렌더링해 Figma에 배치 | 많은 화면, 색상 토큰 하나로 두 테마, 빠른 탐색 | Figma에서 글자 하나 못 고쳐요. HTML을 고치고 다시 렌더링해야 해요 |

지금의 제 규칙은 이래요. 탐색은 렌더링한 화면으로 하고, 고른 방향은 편집 가능한 레이어로 다시 만든다.

## 제 수정 내용을 규칙으로

두 작업에서 제가 준 수정 내용이에요. 에이전트는 같은 실수를 반복하기 때문에 이제 제가 쓰는 모든 디자인 브리프에 들어가 있어요.

| 에이전트가 한 일 | 제가 한 말 | 규칙 |
|---|---|---|
| 테스트 영상 속 제 스틸 사진을 모든 프레임의 "크리에이터"로 씀 | 제 사진은 쓰지 마 | 개인 사진 금지. 진짜 제품 에셋이나 라이선스가 명확하거나 생성한 인물을 쓴다 |
| 일반 스톡 사진으로 바꿨다가, 다시 생성한 아바타로 바꿈 | 우리 실제 자막 프리셋 썸네일을 써 | 제품 자체의 에셋을 우선한다. 진짜 기능을 보여 준다 |
| 플랫폼 로고를 단순한 글리프 모양으로 그림 | 로고가 틀렸어, 디자인이 별로야 | 이미지로 렌더링한 진짜 브랜드 마크를 쓴다 |
| "Subclip AI · Claude · Own key" 식의 라벨을 씀 | 단어 사이 점 빼 줘, AI가 만든 티가 나 | 가운뎃점 구분자 금지. 줄바꿈, 쉼표, 별도의 칩을 쓴다 |
| 플랫폼 선택기를 긴 목록으로 펼침 | 전체적으로 컴팩트하게 해 줘 | 선택기는 2열 그리드와 촘촘한 간격으로 한다 |
| 첫 화면부터 패스 배지를 보여 줌 | 입구에서 패스를 보여 주지 마 | 사용자가 아무것도 하기 전에는 결제 화면이나 로그인을 띄우지 않는다 |
| 임시 로고를 씀 | 제대로 된 Subclip 로고를 써 | 진짜 로고 파일만 쓴다 |

서브 에이전트는 마지막 수정을 이렇게 반영했어요. 텍스트 노드 176개를 전부 훑어서 가운뎃점을 찾고, 제 사진을 쓴 이미지 채우기를 모두 교체하고, 프레임마다 다시 내보냈어요. 자기가 내린 판단("30-Day Pass"에 붙인 "Recommended", "260 credits" 같은 지어낸 예시 숫자)도 스스로 보고해 줘서 검토가 빨라졌어요.

## 플러그인의 한계

| 한계 | 어떻게 되나 | 우회법 |
|---|---|---|
| 폰트 | 전부 Inter로 나왔고, 플러그인이 다른 폰트 패밀리를 고르지 못했어요 | 특수한 폰트는 이미지로 보여 주세요(세리프 스타일은 프리셋 썸네일에 담겨 있었어요) |
| 그라데이션, 블러, 회전 | 도구로는 쓸 수 없어요 | 단색 채우기를 쓰거나 효과를 PNG로 렌더링하세요 |
| 모서리별 반경 | 이 플러그인 빌드에서는 지원하지 않아요 | 균일한 반경을 쓰고, 부모 프레임이 모서리를 잘라 내게 하세요 |
| 커넥터 | FigJam에서만 가능해요 | 얇은 프레임을 선으로 쓰고, 텍스트 라벨을 붙이고, 프레임 이름을 비우세요 |
| 파일 | 파일을 만들거나 이름을 바꿀 수 없어요 | 직접 하거나 Figma 앱을 조작하세요 |
| 무거운 파일 | 큰 `get_node_info` 읽기가 플러그인을 멈추게 할 수 있어요 | 가벼운 파일에서 작업하고, 플러그인을 다시 실행해 채널에 다시 들어가세요 |
| SVG 가져오기 | 안 돼요 | SVG를 PNG로 렌더링해서 `set_image_fill`을 쓰세요 |

## 긴 디자인 작업은 서브 에이전트에게

Viral Captions v2 디자인은 제가 메인 세션에서 로그인 코드를 만지는 동안 서브 에이전트에서 돌렸어요. 덕분에 수백 번의 Figma 호출이 제 메인 컨텍스트에 쌓이지 않았어요. 수정 사항은 실행 중간에 메시지로 전달됐고, 서브 에이전트는 보고하기 전에 반영했어요. 잘 돌아가게 한 건 세 가지예요.

- **빠짐없는 브리프.** 채널, 섹션 위치, 금지 목록, 제품 사실(바꾸면 안 되는 가격, 브랜드 색상, 로그인 버튼 사양), 프레임 목록, 에셋 경로.
- **브리프 안의 자기 점검.** 프레임을 전부 내보내서 보고 나서 보고한다.
- **구조화된 보고.** 프레임 ID, 각 화면이 보여 주는 것, 수정 후 바뀐 것, 그리고 자기가 내린 모든 판단.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 호출마다 `Request to Figma timed out` | 플러그인이 닫혔거나 멈췄거나, 에이전트가 예전 채널에 있음 | 플러그인을 다시 실행하고 에이전트에게 새 채널을 알려 주세요 |
| 읽기 한 번에 플러그인이 멈춤 | 거대한 템플릿 프레임에 `get_node_info` | 가벼운 새 파일로 옮기고, 큰 노드는 읽지 마세요 |
| `Failed to find a connector` | 디자인 파일에서 `set_default_connector` 실행 | 화살표는 프레임으로 그리세요. 커넥터는 FigJam에서만 돼요 |
| 모든 선 위에 "arrow" 글자 | Figma가 프레임 이름을 캔버스에 보여 줌 | 선 프레임의 이름을 비우세요 |
| 새 이미지로 채웠는데 예전 그림이 계속 보임 | Figma가 그 노드의 예전 렌더링을 유지함 | 새 사각형을 채워 같은 인덱스에 두고 예전 것을 지우세요 |
| 프레임의 자식 요소가 사라짐 | 원인 불명, 작업 중간에 한 번 일어남 | 배치마다 다시 내보내서 빠진 걸 다시 만드세요 |
| 파일 이름을 못 바꿈 | 플러그인에 파일 도구가 없음 | Figma에서 직접 바꾸세요 |

## 보안

- **릴레이는 로컬에만 두세요.** MCP 서버와 플러그인 사이의 릴레이는 `127.0.0.1`에서만 받아야 해요. 접근할 수 있는 사람은 누구나 열려 있는 파일을 고칠 수 있어요.
- **개인 사진은 넣지 마세요.** `set_image_fill`에 넘긴 이미지는 Figma 파일에 남고, 파일 링크는 공유돼요.
- **에이전트가 읽는 내용을 살피세요.** 커뮤니티 파일에는 에이전트를 조종하려고 쓴 글이 들어 있을 수 있어요. 노드 안의 텍스트는 데이터로 다루세요.
- **삭제 도구는 조심하세요.** `delete_node`와 `delete_multiple_nodes`는 호출 한 번이면 끝나요. 먼저 삭제할 목록을 보여 달라고 하고, 되돌리기는 Figma 버전 기록이라는 점을 기억하세요.

## AI 에이전트에게 맡긴다면

- 작업 영역(섹션 하나)과 절대 옮기거나 고치면 안 되는 노드 목록을 주세요.
- 보고하기 전에 모든 프레임을 내보내서 직접 보게 하세요.
- 수정 내용을 규칙으로 적어 두고 다음 브리프에 붙여 넣으세요.
- 자기가 내린 판단과 임시 숫자를 목록으로 달라고 해서 확인하세요.
- 에이전트가 일하는 동안 플러그인을 열어 두고, 다시 실행했다면 새 채널을 알려 주세요.

## 에이전트로 테스트하기

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## 자주 묻는 질문

### Claude Code가 Figma에서 디자인할 수 있나요?

네. Talk to Figma MCP 서버와 플러그인을 쓰면 Claude Code가 열려 있는 파일에 프레임, 텍스트, 이미지, 섹션을 만들어요. 결과물은 편집 가능한 Figma 레이어예요.

### Talk to Figma MCP는 이미지를 지원하나요?

네. `set_image_fill`은 로컬 파일 경로의 이미지로 노드를 채워요. SVG 가져오기는 안 되기 때문에 아이콘과 로고도 이미지로 넣어야 해요.

### Figma MCP가 계속 타임아웃되는 이유가 뭔가요?

플러그인이 닫혔거나, 무거운 파일에서 멈췄거나, 새 채널 이름으로 다시 실행된 경우예요. 가벼운 파일에서 플러그인을 다시 열고 에이전트에게 새 채널을 알려 주세요.

### AI 에이전트가 Figma 디자인 파일에 플로우 화살표를 그릴 수 있나요?

진짜 커넥터로는 안 돼요. 커넥터는 FigJam에만 있거든요. 얇은 프레임으로 선을 그리고 텍스트 라벨을 붙인 다음, Figma가 캔버스에 이름을 표시하지 않도록 프레임 이름을 비우세요.

### Figma MCP에서는 어떤 폰트를 쓸 수 있나요?

제가 돌려 본 환경에서는 Inter뿐이었어요. 플러그인이 폰트 패밀리를 고르지 못해서, 다른 폰트가 필요한 스타일은 이미지로 보여 줬어요.

### AI 에이전트가 제 Figma 레이아웃을 옮기지 못하게 하려면 어떻게 하나요?

작업할 새 섹션 하나를 주고, 절대 옮기면 안 되는 노드 목록을 알려 주세요. 섹션 위치를 바꾸지 말고 높이를 늘리라고 말해 두세요.

## 다음 단계

같은 Figma 파일의 아이콘 이야기는 [Codex CLI로 앱 아이콘 시안을 만들고 Figma에서 검토하기](/blogs/generate-app-icon-codex-cli-figma)를 읽어 보세요. 에이전트용 Figma를 서버에서 돌리려면 [헤드리스 Figma MCP 서버 가이드](/blogs/figma-mcp-server-linux-vps-headless)를, 스토어 이미지는 [Figma로 App Store 스크린샷 만들기](/blogs/how-to-create-app-store-screenshots-figma)를 보세요. 여기 나온 화면은 [Subclip](subclip:inline-figma-mockups)의 iPhone 앱용이에요.
