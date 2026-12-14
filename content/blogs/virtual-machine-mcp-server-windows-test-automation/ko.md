---
title: 가상 머신 MCP 서버로 Windows 테스트를 자동화하는 방법
seoTitle: 가상 머신 MCP 서버로 Windows 앱 테스트 자동화하기
description: 하이퍼바이저에 상관없이 에이전트로 Windows 앱을 테스트하는 방법이에요. 구조 설계, 테스트 케이스 작성, 골든 이미지, 실행 위치, GUI 에이전트의 한계까지 정리했어요.
category: VM 테스트 자동화
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: 가상 머신 MCP 서버
keywords: [가상 머신 MCP 서버, Windows VM 테스트 자동화, AI 에이전트 GUI 테스트, 골든 이미지, Parallels UTM VMware Fusion 비교, Hyper-V MCP]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기라서, 에이전트 테스트가 실패하면 그 장면을 짧은 클립으로 만들어 버그 리포트에 첨부할 수 있어요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP 서버로 내가 올린 가이드가 검색에서 순위를 얻고 AI 검색에 인용되는지 추적해 줘요.
---

이 글은 특정 도구를 설치하는 방법이 아니라 테스트 환경을 설계하는 방법을 다뤄요. 끝까지 따라 하면 어떤 하이퍼바이저에서든 쓸 수 있는 구성이 나와요. 에이전트는 호스트에서 돌고, HTTP로 Windows VM 안의 서버와 MCP로 통신해요. 실행할 때마다 정상 상태의 이미지로 되돌리고, 스크린샷을 증거로 붙인 통과/실패 리포트를 만들어요. 제가 실제로 설치해서 돌려 본 건 Mac의 UTM에 올린 Windows-MCP 하나뿐이에요. 그 과정은 [설치 가이드](/blogs/windows-mcp-server-for-mac-utm-vm)에, UTM 전용 조작은 [UTM 글](/blogs/utm-mcp-server-windows-test-automation)에 있어요. 여기서는 Parallels, VMware Fusion, Hyper-V, 클라우드 VM에도 그대로 적용되는 수준까지만 다뤄요.

![다이어그램: 에이전트 호스트(Mac이나 CI 러너)에는 에이전트와 모델 자격 증명, 테스트 프롬프트와 기대 결과, 리포트, 하이퍼바이저 제어가 있어요. 호스트는 Windows VM 안의 Windows-MCP 서버와 HTTP로 MCP 통신을 하고, 서버는 테스트 대상 앱과 입력 파일을 다루며 스크린샷을 돌려줘요. 실행할 때마다 호스트가 골든 이미지를 복원해요. 자동 로그인, 로그인 시 서버 시작, 업데이트 일시 중지, 비밀 정보 없음 상태예요.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## 먼저 결론부터

1. 시작, 중지, 스냅샷을 CLI로 할 수 있고 호스트에서 접근 가능한 네트워크를 가진 하이퍼바이저를 골라요.
2. Windows 골든 이미지를 하나 만들어요. OS, 테스트할 앱, 로그인 때 자동으로 뜨는 MCP 서버, 일회용 사용자를 넣고 스냅샷을 찍어요.
3. 에이전트는 VM이 아니라 호스트에서 돌려요. 접속 주소는 `http://<vm-ip>:<port>/mcp`예요.
4. 실행할 때마다 골든 이미지를 복원하고, 부팅하고, 서버가 응답할 때까지 기다린 다음, 정해진 프롬프트를 돌려요. 그리고 리포트와 스크린샷을 저장하고 VM을 꺼요.
5. 실패는 판정이 아니라 사람이 확인해야 하는 결과로 봐요. 믿기 전에 한 번 더 돌려 봐요.

## 전체 구조

에이전트 호스트가 스트리머블 HTTP로 MCP를 호출하고, VM 안의 서버가 실제로 클릭해요.

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

에이전트를 호스트에 두는 이유는 자격 증명, 저장소, 모델 접근 권한이 모두 호스트에 있기 때문이에요. VM에는 이런 게 없어야 해요. VM에는 앱과 데스크톱만 있어요. 에이전트는 MCP 도구 말고는 VM에 로그인할 일이 없어요.

저는 정확히 이 구성으로 돌렸어요. 호스트는 MacBook, 하이퍼바이저는 UTM, 게스트는 Windows 11 ARM이고 UTM의 Shared Network(`192.168.x.x` 주소)를 썼어요. 서버는 8000번 포트의 `windows-mcp 0.8.9`였고, `/mcp`로 GET을 보내면 `400 Bad Request: Missing session ID`가 돌아왔어요. 호스트에서 VM까지 경로가 열려 있다는 걸 이걸로 확인했어요. 아래에서 다른 하이퍼바이저에 대해 쓴 내용은 일반적인 지식과 벤더 문서에서 가져온 거라 제가 직접 돌려 본 건 아니에요.

## 하이퍼바이저 고르기

브랜드가 아니라 무엇을 자동화할지, 호스트가 무엇인지를 기준으로 골라요.

| 선택지 | 잘 맞는 경우 | 주의할 점 |
|---|---|---|
| UTM (Mac) | 무료예요. Apple Silicon에서 Windows 11 ARM을 돌릴 수 있고 `utmctl`로 스크립트도 짤 수 있어요 | x86 Windows는 에뮬레이션이라 느려요. 제가 쓴 건 UTM이에요. |
| Parallels Desktop (Mac) | 완성도가 높고 Windows 지원이 좋아요. 커맨드라인 도구가 있어요 | 유료예요. 이 용도로는 안 써 봤어요. |
| VMware Fusion (Mac) | 익숙한 VM 워크플로예요. 커맨드라인 도구가 있어요 | 라이선스를 확인해야 해요. 이 용도로는 안 써 봤어요. |
| Hyper-V (Windows 호스트) | Windows 호스트나 CI 러너에 맞아요. 체크포인트를 쓸 수 있어요 | Windows 호스트가 필요해요. 직접 테스트하지 않았어요. |
| 클라우드 Windows VM | 재현하기 쉽고 로컬 자원이 필요 없고 CI에서도 돌아가요 | 돌아가는 동안 비용이 들고, 네트워크도 제대로 잠가야 해요. 직접 테스트하지 않았어요. |

무엇을 고르든, 정하기 전에 문서에서 네 가지를 확인하세요. 스크립트로 시작과 중지를 할 수 있나요? 스크립트로 스냅샷을 찍고 복원할 수 있나요? 호스트에서 게스트의 포트에 닿을 수 있나요? 내 앱에 필요한 Windows 아키텍처를 돌릴 수 있나요? 이 중 하나라도 "GUI에서만 가능"이라면, 사람 없이 돌아가는 구성은 만들 수 없어요.

## 골든 이미지 설계하기

골든 이미지는 그 안에서는 절대 테스트하지 않는 스냅샷이에요. 실행할 때마다 이 이미지의 복사본으로 시작하니까 신경 써서 만들고 작게 유지해요.

- 새로 설치한 Windows에 테스트할 앱을 설치해요. 첫 실행을 테스트하는 게 아니라면 한 번도 실행하지 않은 상태로 둬요.
- Windows MCP 서버는 로그인 때 자동으로 시작하도록 설정해요. 제 VM에서는 `windows-mcp install`로 했고, 이러면 `windows-mcp-server`라는 예약 작업이 만들어져요.
- 일회용 로컬 사용자는 자동 로그인으로 설정해요. 안 그러면 콜드 부팅 뒤에 로그인 작업이 실행되지 않아요.
- 업데이트를 일시 중지해서 테스트 도중에 Windows 업데이트가 시작되지 않게 해요.
- 개인 계정, 브라우저 로그인, 비밀 값은 넣지 않아요.

그다음 스냅샷을 찍거나 내보내고, 이름에 날짜를 붙여요. 앱이나 서버 버전이 바뀌면 기존 이미지를 패치하지 말고 새 이미지를 만들어요.

## VM에서 돌릴 것과 호스트에서 돌릴 것

Windows 데스크톱을 직접 봐야 하는 것만 VM 안에 넣어요.

| VM 안 | 호스트 |
|---|---|
| 테스트할 앱 | 에이전트와 모델 자격 증명 |
| MCP 서버 | 테스트 프롬프트와 기대 결과 |
| 앱이 여는 테스트 입력 파일 | 리포트, 스크린샷, 로그 |
| 그 외에는 아무것도 없음 | 하이퍼바이저 제어(시작, 중지, 복원) |

이 서버는 VM 안에서 PowerShell을 실행하거나 레지스트리를 수정할 수도 있어요. Windows-MCP에는 `PowerShell`, `FileSystem`, `Registry` 같은 도구가 있어요. UI 테스트에서는 거의 필요 없고, 업스트림 문서에는 도구를 끄는 `--exclude-tools`가 나와 있어요. 이 플래그는 제가 실행해 보지 않았으니 의지하기 전에 먼저 테스트해 보세요. 도구가 적을수록 에이전트가 딴 길로 새는 일도 줄어요.

## 에이전트가 실행할 수 있는 테스트 케이스 쓰기

좋은 에이전트 테스트는 목표가 아니라 체크가 들어간 스크립트예요. 목표가 모호하면 실행할 때마다 결과가 달라져요.

- 번호를 붙인 단계로 써요. "파일 저장"보다 "Save 클릭"이 나아요.
- 각 단계마다 화면에서 확인할 수 있는 말로 기대 결과를 적어요. 제목 표시줄 문구, 메시지, 파일 이름 같은 것들이에요.
- 중요한 단계마다, 그리고 마지막 상태에서 스크린샷을 찍으라고 해요.
- 하면 안 되는 일도 알려 줘요. PowerShell 사용 금지, 소프트웨어 설치 금지, 앱 밖 클릭 금지 같은 거예요.
- 결과는 구조화해서 받아요. 단계, 기대, 실제, PASS 또는 FAIL을 담은 표예요.
- 첫 번째 실패에서 멈추고 오류 문구를 보고하라고 해요.

스크린샷이 증거예요. 스크린샷 없는 에이전트의 PASS는 주장일 뿐이에요. 성공 메시지가 찍힌 스크린샷이 붙은 PASS는 사람이 5초면 확인할 수 있어요.

## 실행 루프

루프는 어떤 하이퍼바이저에서든 같아요. 바뀌는 건 하이퍼바이저 관련 세 줄뿐이에요.

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

`400` 확인이 준비 완료 판정이에요. 제 서버는 정상일 때 단순한 GET에 이 값을 돌려줬어요. 쓰는 서버 버전이 다르게 응답한다면 그 빌드가 돌려주는 값을 쓰세요. 하이퍼바이저 관련 줄은 직접 채워 넣어야 해요. Parallels, VMware Fusion, Hyper-V는 각각 스냅샷용 커맨드라인 도구나 cmdlet을 제공하지만 저는 실행해 보지 않았으니, 정확한 명령은 문서를 읽어 보세요. UTM은 문서에 `utmctl snapshot restore`가 나와 있고, [UTM 글](/blogs/utm-mcp-server-windows-test-automation)에서 다뤄요.

## 한계와 불안정성

GUI를 조작하는 에이전트는 단위 테스트보다 느리고 덜 확실해요. 그만큼 여유를 두고 계획하세요.

- 화면을 잘못 읽거나 엉뚱한 곳을 클릭할 수 있어요. 중요한 체크는 실패를 믿기 전에 두 번 돌려 봐요.
- 모달 대화상자, 토스트, 업데이트 알림 때문에 실행이 틀어질 수 있어요. 골든 이미지에서 끌 수 있는 건 꺼 둬요.
- 화면 해상도와 배율이 달라지면 에이전트가 보는 화면도 달라져요. VM 디스플레이는 고정해요.
- 타이밍은 들쭉날쭉해요. 고정된 sleep 대신 상태를 기다리게 해요("Save 대화상자가 뜰 때까지 기다리기"). Windows-MCP에는 `Wait`와 `WaitFor` 도구가 있어요.
- 찾으라고 하지 않은 버그는 찾지 못해요. 탐색적 QA를 대신하지는 않아요.
- 스크린샷이 늘수록 비용과 시간이 늘어나니, 케이스 하나는 짧게 유지해요.

어떤 앱에서든 이게 얼마나 불안정한지 저는 측정해 보지 않았고, 숫자를 지어내지도 않을 거예요. 직접 재 보세요. 같은 케이스를 열 번 돌려서 실패한 횟수를 세면 돼요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 준비 확인 루프가 끝까지 `400`을 보지 못해요 | VM이 아직 부팅 중이거나, 서버 작업이 시작되지 않았거나, 포트가 막혀 있어요 | `windows-mcp-server` 작업, 방화벽 규칙, 자동 로그인을 확인해요. |
| `pyyaml`을 빌드할 때 `Microsoft Visual C++ 14.0 or greater is required`가 떠요 | ARM64 Windows에 미리 빌드된 패키지가 없어요 | `uvx --python 3.12 --no-build-package cryptography ...`를 써요. |
| 같은 테스트가 통과했다가 실패해요 | UI 타이밍이 불안정하거나 팝업이 떠요 | 상태를 기다리는 단계로 바꾸고, 한 번 다시 돌리고, 이미지를 고쳐요. |
| 에이전트가 건드리면 안 되는 파일을 수정해요 | 도구 범위가 너무 넓어요 | `PowerShell`과 `Registry`를 제외하고 골든 이미지를 복원해요. |
| 실행 후 앱이 이상한 상태로 남아요 | 복원을 건너뛰었어요 | 복원은 항상 실행 전에 해요. 실행 후에만 하면 안 돼요. |

## 보안

MCP 포트는 VM 전체의 리모컨이에요. 저는 `--allow-insecure-remote`를 붙여서 서버를 시작했는데, 인증이 없다는 뜻이라 네트워크 격리가 유일한 보호 장치예요. CI나 클라우드 구성에서는 이 포트를 인터넷에 노출하지 마세요. VM은 에이전트 호스트만 접근할 수 있는 사설 네트워크에 두고, 일회용 사용자를 쓰고, 실행할 때마다 골든 이미지를 복원하고, 비밀 값은 넣지 마세요. 업스트림 문서에는 `--auth-key`, IP 허용 목록, TLS 옵션이 있는데 저는 실행해 보지 않았어요. 여럿이 함께 쓰는 환경이라면 Windows-MCP README를 읽고, 믿기 전에 직접 테스트해 보세요. 서버를 멈추려면 예약 작업을 중지하거나 `windows-mcp uninstall`을 실행해요.

## 에이전트로 테스트하기

이 내용을 `tests/save-file.md`로 저장하고 앱 이름에 맞게 고쳐 쓰세요. 복원한 골든 이미지에서 쓰도록 쓴 거예요.

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

케이스가 실패했을 때 증거는 녹화 영상으로 남길 수도 있어요. [Subclip](subclip:inline-failing-step-clip)은 MCP 서버를 연결할 수 있는 AI 영상 편집기라서, 녹화한 실행 영상을 실패한 단계만 남기도록 잘라 낼 수 있어요.

## 자주 묻는 질문

### 가상 머신 MCP 서버가 뭔가요?

VM 안에서 돌아가는 MCP 서버예요. VM 밖의 에이전트가 도구로 게스트 OS의 데스크톱을 제어할 수 있어요. VM에는 앱이 들어 있고, 에이전트는 호스트에 남아요.

### 어떤 하이퍼바이저가 가장 좋아요?

스크립트로 시작, 중지, 복원을 할 수 있고 게스트의 포트에 닿을 수 있는 것이면 돼요. 저는 Mac에서 UTM을 썼어요. Parallels, VMware Fusion, Hyper-V, 클라우드 VM도 같은 구조로 쓸 수 있지만 이 용도로는 테스트하지 않았어요.

### 에이전트를 VM 안에서 돌려야 하나요?

아니요. 에이전트는 호스트에 둬서 자격 증명이 VM에 들어가지 않게 하고, HTTP로 VM의 MCP 서버에 연결해요.

### CI에서도 돌릴 수 있나요?

구조상으로는 가능해요. 이미지 복원, 부팅, 대기, 실행, 리포트 순서예요. 다만 저는 Mac에서 손으로만 돌려 봤어요. CI 러너에는 제어할 수 있는 VM과 그 VM까지 이어지는 사설 네트워크가 필요해요.

### 에이전트 GUI 테스트는 얼마나 믿을 만해요?

스크립트로 짠 테스트보다는 덜 믿을 만해요. 실패는 확인이 필요한 결과로 보고, 중요한 케이스는 다시 돌리고, 증거를 남기세요. 제겐 수치가 없으니 내 앱에서 직접 재 보세요.

## 다음 단계

하이퍼바이저 하나에서 이 구성을 한 번 만들어 보세요. Windows 설치는 [Mac에서 Windows MCP 서버 설정하는 방법](/blogs/windows-mcp-server-for-mac-utm-vm)에, UTM 세부 내용은 [UTM 글](/blogs/utm-mcp-server-windows-test-automation)에 있어요. 앱이 다른 플랫폼에도 나간다면 같은 구조를 [Linux VM](/blogs/virtual-machine-mcp-server-linux-test-automation)과 [macOS VM](/blogs/virtual-machine-mcp-server-macos-test-automation)에도 쓸 수 있어요.
