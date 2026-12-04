---
title: Codex CLI로 앱 아이콘 시안을 만들고 Figma에서 골라보는 방법
seoTitle: Codex CLI로 앱 아이콘 만들고 Figma에서 비교해 고르기
description: codex exec와 내장 이미지 도구로 iOS 앱 아이콘 시안을 만들고, 여러 번 고쳐 가며 Figma에서 비교한 뒤, 고른 아이콘을 Xcode에 넣는 과정을 정리했어요.
category: AI 에이전트
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: AI 앱 아이콘 만들기
keywords: [AI 앱 아이콘 만들기, codex cli 이미지 생성, codex exec 이미지, 앱 아이콘 아이디어, ios 앱 아이콘 1024, AI 앱 아이콘 프롬프트, figma 앱 아이콘 비교, appiconset 단일 사이즈, 앱 아이콘 홈 화면 크기]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: iPhone용 Subclip AI Video Editor의 아이콘은 이 글에 나오는 앉아 있는 펭귄이에요. Codex로 여러 라운드 시안을 만들고 Figma에서 비교해 골랐어요.
rankizzBlurb: Rankizz는 앱과 AI 도구 가이드가 구글에서 몇 위인지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Codex CLI는 글로 쓴 브리프와 참고 이미지만으로 앱 아이콘 시안을 만들어 줘요. 에이전트에게 시키면 모든 시안을 Figma에 펼쳐 놓고 비교할 수도 있고요. 이 글을 읽고 나면 브리프 작성, `codex exec`로 생성, Figma에서 검토, 마음에 드는 시안 수정, 홈 화면 크기로 확인, Xcode에 넣기까지 반복해서 쓸 수 있는 흐름이 생겨요.

Subclip의 AI Video Editor를 만들 때 실제로 쓴 흐름이에요. 오후 한나절 동안 A부터 T까지 라운드별 시안이 나왔어요. 추상적인 재생 마크, 여러 포즈의 펭귄 마스코트, "Sub" 로고 변형들, 그리고 마지막으로 휘어진 비디오 타임라인 뒤에 앉아 있는 펭귄이 나왔는데, 지금 앱 아이콘이 바로 이거예요. Claude Code가 Codex와 Figma를 돌렸고, 저는 고르고 고쳐 달라고만 했어요.

![Figma의 "App icon options" 섹션. 추상적인 재생 마크와 헤드셋을 쓴 초기 펭귄부터 재생 버튼이나 "AI" 삼각형을 든 펭귄, "Sub" 로고 6종, Sub 로고를 든 전신 펭귄, 폰에 에디터를 띄운 펭귄, 휘어진 타임라인 뒤에 앉은 T1~T3 펭귄, 흰 배경의 T3W, 둥근 3D 레이어 마크 3개까지 아이콘 후보가 줄마다 놓여 있다.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## 왜 아이콘 하나가 아니라 여러 시안을 만들까요

- **본 적 없는 아이콘은 말로 설명할 수 없어요.** 처음 브리프도 나쁘지 않았는데 결과는 틀렸어요. 시안 열 개를 한꺼번에 보고 나서야 원하는 게 뭔지 말할 수 있었어요("4번째 거, 근데 재생 버튼은 단순하게").
- **수정이 싸요.** Codex는 첨부한 이미지를 편집할 수 있어서, "같은 펭귄인데 배경만 흰색으로"는 한 번 더 돌리면 끝이에요. 디자인을 새로 할 필요가 없어요.
- **Figma에 기록이 남아요.** 모든 라운드가 보드에 그대로 남아서 세 라운드 전 시안으로 돌아갈 수 있어요(K가 K2, K3이 되고 T 시리즈로 이어졌어요).
- **보지 않은 건 내보내지 않아요.** 에이전트에게 정한 규칙은 "앱에 넣기 전에 항상 Figma에서 시안을 먼저 보여 줘"였어요.

## 빠른 답

1. 브리프를 파일(`BRIEF.md`)에 써요. 무엇을 그릴지, 정확한 파일 이름, 1024 x 1024, 꽉 찬 정사각형, 투명 없음, 금지 목록이에요.
2. `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`을 실행해요. 프롬프트는 `-i`보다 앞에 두고 stdin은 닫아요.
3. 각 PNG를 `sips`로 확인하고(너비 1024, `hasAlpha: no`) 눈으로도 봐요.
4. 모든 시안을 Figma의 한 섹션에 캡션이 붙은 450 x 450 이미지 프레임으로 놓아요. 로컬 경로와 함께 `set_image_fill`을 써요.
5. 하나를 고르고, 그 시안을 첨부해 Codex를 한 번 더 돌려 수정한 뒤 60~180 px로 확인해요.
6. 최종안을 `AppIcon.appiconset/AppIcon-1024.png`로 복사하고 다시 빌드해요.

## 사용한 환경

| 항목 | 내용 |
|---|---|
| 이미지 생성 | Codex CLI 0.172(`codex exec`)와 내장 이미지 생성 도구(내장 도구는 `OPENAI_API_KEY`가 필요 없어요) |
| 진행 | Claude Code가 Codex를 백그라운드로 돌리고 결과를 Figma에 배치 |
| Figma | Talk to Figma MCP와 플러그인, "App icon options" 섹션 하나 |
| 앱 | SwiftUI iPhone 앱, 에셋 카탈로그에 1024 x 1024 앱 아이콘 하나 |
| 브랜드 | 청록색 `#26C9D6`, 네이비 `#153592`, 흰색, 그리고 웹사이트 404 페이지의 펭귄 마스코트 |

## 1단계: 브리프를 파일로 쓰기

긴 프롬프트를 명령줄에 바로 넣으면 따옴표 때문에 깨지고 로그에서도 잘려요. 그래서 라운드마다 브리프를 출력 폴더의 파일로 쓰고 Codex에게 그대로 따르라고 했어요. 첫 펭귄 라운드는 이런 모양이었어요(줄임).

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

브리프가 잘 먹힌 이유예요.

- **정확한 파일 이름.** 에이전트가 파일이 생길 때까지 기다리고, 추측 없이 배치할 수 있어요.
- **"꽉 찬 정사각형, 모서리 둥글게 하지 않기, 투명 없음."** 모서리는 iOS가 알아서 마스크로 처리하고, App Store 아이콘에는 알파 채널이 있으면 안 돼요.
- **"STRICT" 금지 목록.** 목록의 항목은 모두 이전 라운드에서 제가 준 수정 의견이에요.
- **"60px에서도 읽힐 것".** 크고 단순한 형태로 가도록 유도해요.
- **"파일이 다 생길 때까지 멈추지 말 것".** 이게 없으면 계획만 설명하고 끝나는 때가 있었어요.

## 2단계: 함정 두 개를 피해서 codex exec 실행하기

브리프와 참고 이미지가 있는 폴더에서 이 명령이 잘 됐어요.

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

가면서 함정 두 개에 걸렸어요.

| 증상 | 원인 | 해결 |
|---|---|---|
| Codex가 바로 종료되고 `Reading prompt from stdin...`과 `No prompt provided via stdin.`이 나와요 | `-i`는 파일 목록을 받아요(`-i, --image <FILE>...`). `-i ref.png "prompt"`로 쓰면 프롬프트가 두 번째 이미지로 읽혀서 Codex에 프롬프트가 없었어요 | 프롬프트를 `-i` 앞에 두기 |
| `Reading additional input from stdin...` 뒤로 계속 멈춰 있고 이미지가 안 나와요 | 백그라운드에서 돌리면 `codex exec`가 stdin의 추가 입력을 기다려요 | `< /dev/null`로 stdin 닫기 |

그다음엔 시간을 짐작하지 말고 파일이 생길 때까지 기다려요.

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

파일마다 `pixelWidth: 1024`와 `hasAlpha: no`가 보여야 해요. 알파 채널이 있다면 "투명 없음"을 강조해서 다시 만들게 하거나 배경색 위에 합쳐서 평탄화하세요.

로그에는 Codex 시작 시점의 MCP 오류도 있었어요(제 Codex 설정에 있는, 로그인이 필요한 서버들이에요). 이미지 생성에는 영향이 없었지만, Codex 설정을 가볍게 해 두면 로그 읽기가 편해요.

## 3단계: 처음부터 다시 하지 말고 마음에 드는 시안을 수정하기

하나를 고르면 다음 브리프에 그 이미지를 첨부하고 한 가지만 바꿔요. 이렇게 하면 라운드가 지나도 캐릭터와 화풍이 안정적으로 유지돼요.

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

핵심은 "…만 빼고 전부 그대로"라는 표현이에요. 라운드별 진행과 그때 제가 한 말이에요.

| 라운드 | 시도한 것 | 제 피드백 |
|---|---|---|
| A~D | 추상적인 재생 마크와 첫 마스코트 | D를 한동안 적용했어요 |
| I | 헤드셋을 쓴 펭귄 | "헤드셋은 쓰지 마" |
| K~N | 폰, 안경, 말풍선, 신경망 재생 버튼을 든 펭귄 | "4번째가 좋아, 근데 재생 버튼은 단순하게" |
| N2~N6 | 단순한 재생 버튼, 안에 "AI", 가운데 배치, 흰색과 그라데이션 배경 | "펭귄은 가운데, 카메라를 보게"; "흰 배경으로" |
| S1~S6 | 펭귄 없는 "Sub" 로고 | "펭귄 말고 다른 것도 보여 줘" |
| P1~P3 | Sub 로고를 든 전신 펭귄 | 후보로 남김 |
| K2, K3 | K로 돌아가 폰 화면에 실제 에디터 넣기 | "이 이미지로, 근데 우리 에디터 화면으로" |
| T1~T3 | 마음에 들었던 썸네일에서 따온, 휘어진 타임라인 뒤에 앉은 펭귄 | T3 적용 |
| T3W | 흰 배경의 T3 | 후보로 남김 |

여기서 규칙 두 가지가 나왔어요. "AI"를 나타내려고 별이나 반짝이를 쓰지 않기(다른 AI 앱들과 똑같아 보여요). 그리고 이미지는 앱에 넣기 전에 항상 먼저 보기예요.

## 4단계: 모든 라운드를 Figma에 펼쳐 놓기

파일이 든 폴더보다 시안 그리드가 훨씬 나아요. Claude Code에게 Talk to Figma MCP로 모든 라운드를 Figma 섹션 하나에, 라운드마다 한 줄씩 배치하게 했어요.

- 450 x 450 프레임을 600 px 간격으로, 줄은 700 px 간격으로 놓아요.
- 각 프레임은 `set_image_fill`과 로컬 `imagePath`로 채워요. base64는 필요 없어요.
- 프레임 아래에 캡션("T3 Timeline, close crop"), 줄마다 제목("Full penguin holding Sub logo")을 Inter 28로 붙여요.
- 추상 마크에는 iOS 마스크를 미리 보려고 모서리를 둥글게 하고, 펭귄 이미지에는 하지 않아요.
- 한 줄을 놓을 때마다 섹션을 0.25배로 내보내서 확인해요.

배치보다 중요한 규칙이 하나 있어요. **에이전트가 섹션을 절대 옮기지 않기.** 섹션은 제가 손으로 놓았으니 새 줄은 마지막 줄 아래에 추가하고, 섹션은 세로로만 길어져요. 에이전트가 한 번 위치를 바꿔 버린 뒤에 생긴 규칙이에요. 에이전트가 Figma에서 일하는 방식 전반은 [AI 에이전트로 Figma에서 앱 목업 디자인하기](/blogs/design-app-mockups-figma-ai-agent-mcp)에 정리했어요.

## 5단계: 홈 화면 크기로 확인하기

1024 px에서는 안 보이던 문제가 60 px에서 드러나요. 세션 중에는 이 확인을 안 했고, 이 글을 쓰면서 ImageMagick과 iOS 스타일 둥근 마스크로 아래 비교를 만들었어요.

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![최종 후보를 밝은 배경과 어두운 배경에서 180, 120, 60픽셀로 나란히 놓은 비교. K3(폰을 든 펭귄), T1, T2, T3(적용됨), T3W. 60픽셀에서도 T1과 T3의 펭귄 얼굴과 색색의 타임라인 막대는 읽히지만, K3의 폰 화면은 노이즈로 뭉개진다.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

결과예요. T 시리즈는 60 px에서도 얼굴과 색 막대가 읽히지만, K3의 폰 화면은 얼룩이 돼요. T3은 더 가깝게 자르다 보니 얼굴이 가장 크고, 그래서 가장 잘 읽혀요. T3W의 흰 배경은 밝은 홈 화면에서 묻혀 버려요. 이 확인은 고른 뒤가 아니라 고르기 전에 하세요.

## 6단계: 최종안 넣기

최근 Xcode는 1024 x 1024 앱 아이콘 하나만 받고 작은 크기는 알아서 만들어 줘요. 제 `Contents.json`에는 항목이 하나뿐이에요.

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

넣는 건 복사 한 번이고, 이전 아이콘은 백업해 둬요.

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

앱 헤더의 로고용으로 256 px 복사본도 별도 이미지 세트에 넣었어요(`sips -Z 256`). 앱 안의 마스코트가 홈 화면 아이콘과 같아지도록 하려는 거예요. 다시 빌드해서 설치하면 기기에 새 아이콘이 보여요. 안 보이면 폰에서 앱을 한 번 삭제하세요. 홈 화면이 아이콘을 캐시하거든요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `No prompt provided via stdin.` | 프롬프트가 `-i` 뒤에 있어서 이미지로 읽혔어요 | 프롬프트를 먼저, 그다음 `-i file.png` |
| `Reading additional input from stdin...`에서 멈춰요 | stdin이 열려 있어요 | `< /dev/null` 추가 |
| 요청한 것보다 파일이 적어요 | 이미지 한두 장 만들고 실행이 멈췄어요 | "N개 파일이 다 생길 때까지 멈추지 말 것"을 추가하고 파일 개수로 기다리기 |
| `hasAlpha: yes` | 배경이 투명해요 | "투명 없음"을 요청하거나 배경색 위에 합쳐 평탄화 |
| 별이나 반짝이가 계속 나와요 | 모델이 "AI"를 표현하는 기본 방식이에요 | 매 브리프의 STRICT에 적기 |
| 라운드마다 캐릭터가 바뀌어요 | 참고 이미지 없이 새 프롬프트를 썼어요 | 마음에 드는 시안을 `-i`로 첨부하고 "…만 빼고 전부 그대로"라고 쓰기 |
| 폰에 옛날 아이콘이 그대로예요 | 홈 화면 아이콘 캐시 | 앱 삭제 후 재설치 |

## 보안

- **비공개 이미지를 클라우드 모델에 첨부하지 마세요.** 참고 이미지는 이미지 서비스로 전송돼요. 내가 권리를 가진 브랜드 자산을 쓰고, 사람 사진은 피하세요.
- **다른 회사의 로고는 빼세요.** 제 타임라인 아이디어는 편집 앱 브랜드 로고가 붙은 썸네일에서 나왔어요. 브리프에는 레이아웃만 가져오라고 적었어요. App Review도 상표법도 이런 걸 봐요.
- **Codex는 좁은 샌드박스에서 돌리세요.** `-s workspace-write`와 아이콘 폴더를 가리키는 `-C`를 쓰면 다른 곳에는 쓰지 못해요. 이미지 작업에 우회 플래그는 쓰지 마세요.
- **이전 아이콘을 남겨 두세요.** 설치 전에 매번 백업해 두면 복사 한 번으로 되돌릴 수 있어요.

## AI 에이전트로 할 때는

- 브리프를 파일로 쓰게 하고, Codex를 돌리기 전에 그 파일을 보여 달라고 하세요.
- 모든 시안을 Figma에 올리게 하고 내 선택을 기다리게 하세요. 안 본 아이콘을 설치하는 건 빌드 낭비예요.
- 라운드마다 이전 피드백으로 만든 금지 목록을 넘겨 주세요.
- Figma 섹션의 위치는 내 것이라고 알려 주세요. 줄만 추가하고 높이만 늘어나게요.
- 보고하기 전에 크기, 알파, 60 px 미리보기를 확인하게 하세요.

## 에이전트로 테스트해 보기

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## 자주 묻는 질문

### Codex CLI로 이미지를 만들 수 있나요?

네. `codex exec`는 Codex에 내장된 이미지 생성 도구를 쓸 수 있어요. 제 환경에서는 별도 API 키가 필요 없었고, `-i`로 첨부한 이미지를 편집할 수도 있었어요.

### codex exec에서 "No prompt provided via stdin"이 나오는 이유는 뭔가요?

프롬프트가 `-i` 뒤에 있어서예요. 이 플래그는 파일 목록을 받기 때문에 프롬프트가 또 다른 이미지로 읽혀요. 프롬프트를 앞에 두세요.

### 스크립트에서 codex exec가 멈추는 이유는 뭔가요?

stdin으로 입력을 기다리고 있어서예요. 백그라운드나 다른 에이전트에서 실행할 때는 명령에 `< /dev/null`을 붙이세요.

### AI로 만든 iOS 앱 아이콘은 어떤 크기여야 하나요?

1024 x 1024 픽셀 정사각형이고, 모서리는 둥글게 하지 않고 투명도 없어야 해요. 둥근 마스크는 iOS가 씌우고, 작은 크기는 요즘 Xcode가 이미지 한 장으로 만들어 줘요.

### 팀과 앱 아이콘 시안을 어떻게 검토하나요?

모든 시안을 캡션과 함께 Figma 섹션 하나에, 라운드마다 한 줄씩 놓으세요. 나란히 비교하고 댓글을 달 수 있고, 라운드 기록도 계속 보여요.

### AI로 만든 아이콘이 홈 화면에서 잘 읽히게 하려면요?

"60px에서도 읽히는" 크고 단순한 형태를 요청하세요. 그리고 고르기 전에 둥근 마스크를 씌워서 밝은 배경과 어두운 배경에서 60~180 px 미리보기를 직접 확인하세요.

## 다음 단계

같은 파일에서 하는 나머지 디자인 작업은 [AI 에이전트로 Figma에서 앱 목업 디자인하기](/blogs/design-app-mockups-figma-ai-agent-mcp)를 읽어 보세요. Codex를 다른 도구와 같이 쓰려면 [Codex CLI에 MCP 서버 추가하기](/blogs/codex-mcp-server-setup), 스토어용 이미지는 [Figma로 App Store 스크린샷 만들기](/blogs/how-to-create-app-store-screenshots-figma)를 보세요. 이 펭귄은 iPhone용 [Subclip](subclip:inline-app-icon) AI Video Editor에 있어요.
