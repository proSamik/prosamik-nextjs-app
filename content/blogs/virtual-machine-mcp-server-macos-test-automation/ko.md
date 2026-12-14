---
title: 가상 머신 MCP 서버로 macOS 테스트를 자동화하는 방법
seoTitle: 가상 머신 MCP 서버로 macOS 테스트 자동화하기
description: macOS 게스트용으로 UTM, Tart, Parallels, VMware Fusion, Lume을 비교하고, MCP 서버를 쓰는 에이전트를 위해 반복 가능한 골든 이미지와 테스트 흐름을 만들어요.
category: VM 테스트 자동화
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: 가상 머신 mcp 서버
keywords: [tart macos vm, macos vm 골든 이미지, lume macos vm, parallels macos vm mcp, macos ci 가상 머신, ai 에이전트 macos 테스트 자동화]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기고 macOS 앱도 있어서, 테스트가 실패했을 때 녹화한 에이전트 실행 화면을 증거 클립으로 잘라 두기 좋아요.
rankizzBlurb: Rankizz는 이 글 같은 가이드의 키워드 순위와 AI 검색 인용을 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

이 글에서는 AI 에이전트용으로 반복 가능한 macOS 테스트 환경을 만드는 방법을 알려 드려요. 하이퍼바이저를 고르고, macOS MCP 서버를 넣은 골든 이미지를 준비하고, 실행할 때마다 새 VM을 복제하고, 증거까지 모으는 과정이에요. VM 하나를 사람이 직접 다루는 [UTM 따라 하기](/blogs/utm-mcp-server-macos-test-automation) 글의 CI 버전이라고 보면 돼요.

아직 이 구성을 직접 돌려 보지는 않았어요. 명령어와 제품 정보는 업스트림 문서를 근거로 했고, 2026-11-17에 확인했어요. 자료에 언급이 없거나 서로 엇갈리는 부분은 그렇다고 적어 뒀어요.

![다이어그램: 골든 VM에는 macOS, 일회용 사용자, 원격 로그인, macos-mcp가 있고 손쉬운 사용과 화면 기록 권한도 한 번 허용해 뒀어요. 실행할 때마다 tart clone으로 복사하고, tart run으로 부팅하고, tart ip로 IP를 얻고, 포트 8000으로 SSH 터널을 연 뒤 macos-vm 서버로 에이전트 테스트를 돌리고, tart stop과 tart delete로 클론을 지워요. 골든 VM은 그대로 둬요.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## 바로 결론부터

1. Apple Silicon에서 macOS 게스트를 지원하는 하이퍼바이저를 골라요. 스크립트로 다루기 가장 편한 건 Tart고, GUI로 쓰기 가장 쉬운 건 UTM이에요.
2. 골든 VM을 하나 만들어요. macOS, 쓰고 버릴 사용자, SSH, macOS MCP 서버를 설치해 둬요.
3. 게스트 GUI에서 손쉬운 사용과 화면 기록 권한을 한 번만 허용한 뒤, 그 VM을 골든 이미지로 저장해요.
4. 실행할 때마다 골든 이미지를 복제해서 부팅하고, IP를 알아낸 다음 SSH 터널로 에이전트를 연결해요.
5. 범위를 좁힌 테스트 프롬프트를 실행하고, 스크린샷을 증거로 저장한 뒤 복제본을 삭제해요.

## 모든 macOS 게스트에 적용되는 제약부터 알아 두기

어떤 하이퍼바이저를 골라도 이 제약은 똑같아요. 도구가 아니라 Apple에서 정한 거라서요.

- **호스트는 Apple Silicon이어야 해요.** UTM 문서에는 macOS 게스트에 Apple Silicon 호스트가 필요하다고 나와 있어요. Tart도 요구 사항으로 Apple Silicon(macOS 13 이상)을 적어 둬요.
- **Mac 한 대에서 동시에 돌릴 수 있는 macOS VM은 2개예요.** Apple DTS 엔지니어가 개발자 포럼에서 Virtualization 프레임워크에 2개라는 하드 제한이 있고, 세 번째 게스트는 시작에 실패한다고 말했어요. 그래서 한 대에서 병렬로 돌릴 수 있는 에이전트 실행은 2개까지예요. 규모를 키울 때는 최신 라이선스를 확인하세요.
- **라이선스의 용도.** macOS 라이선스는 소프트웨어 개발, 개발 중 테스트, macOS Server, 개인 용도로 가상 복사본을 쓰는 걸 허용해요. 최신 조항은 제가 직접 읽어 보지 못했고, 상업적 사용은 애매하다는 자료도 있어요. 사용하는 macOS 버전의 Apple 라이선스를 확인하세요.
- **권한은 수동으로 줘야 해요.** 아래 골든 이미지 부분을 보세요.

## 하이퍼바이저 고르기

macOS 게스트로 현실적인 선택지는 4개고, 피하는 게 좋은 도구가 하나 더 있어요. 제가 확인한 내용은 이래요.

| 도구 | Apple Silicon의 macOS 게스트 | 자동화 방법 | 비용과 라이선스 메모 |
|---|---|---|---|
| UTM | 지원(Apple Virtualization 사용, Apple Silicon 호스트와 macOS 12 이상 필요) | GUI 중심. macOS 게스트의 스냅샷과 일회용 모드는 macOS 27 이상 필요 | 여기서는 확인하지 못했어요. UTM 사이트를 확인하세요 |
| Tart (cirruslabs/tart) | 지원. 레지스트리의 OCI 이미지를 써요 | `tart clone`, `tart run`, `tart ip`. 설치는 `brew install openai/tools/tart` | 라이선스가 바뀌었어요. 예전 Fair Source 조건에는 100코어 제한이 있었어요. 새 라이선스가 나왔다는 얘기도 있지만 확인하지 못했어요. 저장소의 LICENSE를 읽어 보세요 |
| Parallels Desktop | 지원 | 명령줄 도구 `prlctl`은 Pro 또는 Business 에디션 필요 | 유료 구독 |
| VMware Fusion | 약함. Broadcom 지식 베이스에 따르면 VMware는 새 macOS 릴리스를 게스트로 지원하겠다고 약속하지 않아요 | macOS 게스트에는 추천하지 않아요 | 개인 사용은 무료라는 보도가 있지만 확인하지 못했어요 |
| Lume (trycua/cua) | 지원. Apple의 Virtualization.Framework 기반 | macOS VM을 만들고, 실행하고, SSH로 접속하는 CLI | 저장소 README에 따르면 Lume은 MIT |

작업 방식에 따라 이렇게 고르면 돼요.

- **로컬에서 가끔, GUI로:** UTM.
- **반복 가능하고, 스크립트로 돌리는 CI 같은 방식:** Tart 또는 Lume.
- **이미 Parallels를 쓰고 있고 `prlctl`을 쓰고 싶다면:** Parallels Pro.
- **Fusion:** 다른 종류의 게스트가 필요할 때만 써요. macOS 게스트는 기대하지 마세요.

## 아키텍처 설계하기

에이전트는 호스트에 두고, macOS MCP 서버는 게스트에서 돌려요. 둘은 SSH 터널로 연결해요.

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

서버는 게스트 안에서 `localhost`에만 바인딩해 두세요. 들어오는 길은 터널 하나뿐이에요. [Windows용 가상 머신 MCP 서버](/blogs/virtual-machine-mcp-server-windows-test-automation) 글과 같은 방식이에요. 다만 거기서는 서버가 VM 주소로 바로 접근되어서 접근을 잠그는 게 중요했어요.

## 골든 이미지 만들기

골든 이미지는 필요한 걸 전부 설치하고 권한도 이미 허용해 둔 macOS VM이에요. 이렇게 하면 매번 같은 상태에서 실행을 시작할 수 있어요.

Tart에서 문서에 나온 순서는 이래요.

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

README의 예제 이미지는 약 25 GB예요. Tart 문서에 따르면 모든 이미지가 GUI와 SSH 로그인에 사용자 `admin`, 비밀번호 `admin`을 써요. 이 자격 증명은 공개되어 있으니, 계속 쓸 이미지라면 꼭 바꾸세요.

게스트 안에서 원격 로그인을 켜고(시스템 설정 > 일반 > 공유), 서버를 설치해요.

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

`tart ip`는 게스트가 실행 중이고 SSH를 받을 수 있을 때 그 주소를 돌려줘요. `ssh admin@$(tart ip tahoe-base)`는 Tart 퀵스타트에 나오는 방식이에요.

### 미리 허용할 수 있는 것과 없는 것

손쉬운 사용과 화면 기록은 게스트 GUI에서 한 번 직접 승인해야 해요. VM 창이나 화면 공유로 접속해서 시스템 설정 > 개인정보 보호 및 보안을 열고, MCP 서버를 실행하는 앱에 두 가지를 모두 켜 주세요.

제가 확인한 내용은 이래요.

- macOS는 이 권한을 TCC에 저장하고, 앱의 서명과 식별 정보에 묶어요.
- MDM 개인정보 보호 프로필(PPPC)로 손쉬운 사용 같은 일부 서비스는 미리 승인할 수 있어요. 화면 기록은 제가 찾은 자료에 따르면 "일반 사용자 승인"만 허용해서, 조용히 허용해 줄 수는 없어요.
- 두 권한 모두 명령줄로 허용하는 공식 방법은 찾지 못했어요. `tccutil`은 초기화만 해요.
- 스크립트로 TCC 데이터베이스를 고치는 방법은 카메라와 마이크에서는 보고되지만 화면 기록에서는 보고되지 않아요. 저라면 그 위에 구성을 쌓지 않을 거예요.

그래서 현실적인 방법은 한 번 수동으로 허용하고 VM을 저장하는 거예요. 그러면 복제본이 모두 그 권한을 물려받아요. 서버를 실행하는 앱을 바꾸면(다른 터미널이나 다시 서명한 바이너리 등) 권한이 더는 적용되지 않을 수 있어서, 골든 이미지를 새로 만들어야 해요.

Tart FAQ에 헤드리스 관련 함정도 있어요. macOS 15부터는 잠금이 풀린 로그인 키체인이 없으면 VM이 시작되지 않아요. 해결 방법은 두 가지예요. GUI로(화면 공유를 통해) 한 번 로그인하거나, 터미널에서 `security` 명령으로 키체인을 만들고 잠금을 푸는 거예요.

## 테스트마다 복제본 하나씩 쓰기

복제, 부팅, 터널, 테스트, 삭제. 스크립트로 만들 반복 흐름이에요.

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

그다음 게스트에서 서버를 시작하고, 에이전트에 등록해요.

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

제가 가져온 페이지에서는 Tart 문서에 헤드리스 플래그 설명이 없었어요. 디스플레이가 없는 서버에서 실행하기 전에 `tart run --help`로 그래픽 옵션을 확인하세요. 고정된 `sleep`은 임시 값이에요. 대신 `tart ip`를 폴링하세요.

실행이 끝나면 이렇게 해요.

```bash
tart stop run-001
tart delete run-001
```

복제본은 사라지고 골든 이미지는 그대로 남아 있어야 해요. 제가 읽은 페이지에는 `stop`과 `delete` 설명이 없었으니, `tart --help`로 확인하세요.

## 에이전트가 실행할 수 있는 테스트 설계하기

좋은 에이전트 테스트는 짧고, 범위가 좁고, 통과 조건이 분명해요. 길고 자유로운 테스트일수록 불안정해지기 쉬워요.

- 테스트 하나에 목표 하나. "앱을 둘러보기"가 아니라 "프로젝트를 만들고 성공 배너가 뜨는지 확인하기"처럼 써요.
- 프롬프트에 서버 이름을 적어서, 에이전트가 호스트를 건드리지 않게 해요.
- 통과 신호는 UI에 실제로 나오는 문구로 적어요("Project saved라고 적힌 배너" 같은 식으로요).
- 마지막에만 찍지 말고, 검증마다 스크린샷을 찍게 해요.
- 비밀번호나 인증 대화상자가 나오면 멈추라고 알려 줘요. 이런 MCP 서버는 그걸 조작할 수 없어요.

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## 증거 남기기

스크린샷과 에이전트의 단계별 로그가 테스트 산출물이에요. VM을 지우기 전에 VM 밖에 저장해 두세요. `scp`로 파일을 꺼내거나, 에이전트가 쓸 수 있는 호스트 디렉터리에 쓰게 하면 돼요.

영상이 필요하면 호스트에서 VM 창을 녹화하세요. [Subclip](subclip:inline-test-recording)은 MCP 서버를 연결할 수 있는 AI 영상 편집기고 macOS 앱도 있어서, 녹화한 실행 화면에서 실패한 단계만 잘라 낼 수 있어요.

## 불안정성 줄이기

에이전트 테스트가 불안정한 건 대부분 모델이 아니라 타이밍과 상태 때문이에요.

- 항상 새 복제본에서 시작하고, 재사용하지 마세요.
- 고정된 지연 대신 텍스트를 기다리세요. 동작하기 전에 요소가 있는지 확인하라고 에이전트에게 시키세요.
- 골든 이미지의 macOS 버전과 앱 빌드를 고정하세요.
- 디스플레이 해상도를 고정하세요. 좌표 기반 클릭은 해상도에 좌우되니까요.
- 게스트의 화면 보호기와 잠자기를 꺼 두세요.
- 실패하면 회귀라고 판단하기 전에 새 복제본에서 한 번 더 실행해 보세요.

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 방법 |
|---|---|---|
| 세 번째 macOS VM이 시작되지 않아요 | Virtualization 프레임워크의 VM 2개 제한 | 복제본을 동시에 최대 2개만 실행하세요 |
| `tart ip`가 아무것도 돌려주지 않아요 | VM이 아직 부팅 중이거나 원격 로그인이 꺼져 있어요 | 부팅을 기다리고, 게스트에서 원격 로그인을 켜세요 |
| SSH에서 `Permission denied` | 사용자나 비밀번호가 틀렸어요 | Tart 이미지는 `admin` / `admin`이에요. 직접 만든 이미지에는 키를 쓰세요 |
| macOS 15 이상에서 헤드리스로 VM이 시작되지 않아요 | 잠금이 풀린 로그인 키체인이 없어요 | GUI로 한 번 로그인하거나 `security`로 키체인 잠금을 푸세요(Tart FAQ) |
| 복제본에서 스크린샷이 비어 있거나 클릭이 무시돼요 | 이미지를 저장하기 전에 권한을 주지 않았어요 | 게스트 GUI에서 권한을 주고 골든 이미지를 다시 저장하세요 |
| 서버를 업데이트하고 나니 권한이 사라졌어요 | 실행하는 앱이나 서명이 바뀌었어요 | 권한을 다시 주고 이미지를 새로 만드세요 |
| 서버에서 `permission_denied`가 나와요 | OS 권한이 빠졌어요 | 권한을 복구하고 서버를 재시작하세요 |
| Fusion 게스트가 새 macOS를 지원하지 않아요 | Broadcom이 새 macOS 게스트 지원을 약속하지 않아요 | UTM, Tart, Parallels, Lume을 쓰세요 |

## 보안

복제본은 버리면 되지만 골든 이미지와 호스트는 그렇지 않으니, 잘 지켜 주세요.

- 골든 이미지에는 Apple ID, 실제 계정, 비밀 정보를 절대 넣지 마세요.
- 계속 쓸 이미지는 기본 `admin` 비밀번호를 바꾸세요.
- 게스트에서 MCP 서버를 `localhost`에 바인딩하고 SSH 터널을 쓰세요. 포트를 외부에 노출하지 마세요.
- 테스트에 꼭 필요하지 않다면 호스트 폴더나 클립보드는 공유하지 마세요.
- 원격 로그인은 사용자 한 명으로 제한하고 키 인증을 쓰세요.
- 실행이 끝날 때마다 복제본을 삭제해서 테스트 데이터가 남지 않게 하세요.
- 에이전트의 서버 목록은 좁게 유지해서, 프롬프트가 호스트에 닿지 않게 하세요.

## 자주 묻는 질문

### macOS 테스트 자동화에는 어떤 하이퍼바이저를 써야 하나요?
스크립트로 반복 실행하려면 Tart나 Lume, GUI로 진행하려면 UTM, 이미 Pro 에디션을 쓰고 있어서 `prlctl`을 쓰고 싶다면 Parallels예요. VMware Fusion은 macOS 게스트로는 좋은 선택이 아니에요.

### 골든 이미지에 손쉬운 사용과 화면 기록 권한을 미리 줄 수 있나요?
게스트 GUI에서 한 번 직접 허용하고 이미지를 저장하면, 복제본이 그 권한을 물려받아요. 명령줄로 허용하는 공식 방법은 찾지 못했고, MDM 프로필로도 화면 기록은 조용히 허용할 수 없어요.

### Mac 한 대에서 macOS VM을 몇 개까지 병렬로 돌릴 수 있나요?
2개예요. 개발자 포럼의 Apple DTS 엔지니어 말에 따르면, Virtualization 프레임워크는 세 번째 VM을 받아 주지 않아요.

### macOS 버전마다 골든 이미지가 따로 필요한가요?
네. 테스트할 macOS 버전과 앱 빌드마다 하나씩 만들고, 각각 권한을 다시 줘야 해요.

### 같은 구성으로 Windows나 Linux 앱도 테스트할 수 있나요?
구조는 같고, 게스트마다 쓰는 MCP 서버만 달라요. [Windows 버전](/blogs/virtual-machine-mcp-server-windows-test-automation)과 [Linux 버전](/blogs/virtual-machine-mcp-server-linux-test-automation)을 보세요.

## 다음 단계

먼저 [UTM](/blogs/utm-mcp-server-macos-test-automation)에서 VM 하나로 시작하고, 그걸 골든 이미지로 키워 보세요. 서버 자체는 [macOS MCP 서버 설정 방법](/blogs/macos-mcp-server-computer-use)을 참고하세요. 직접 쓴 글이 공개되면 [Rankizz](rankizz:inline-guide-tracking)로 순위와 AI 검색 인용 여부를 추적할 수 있어요.
