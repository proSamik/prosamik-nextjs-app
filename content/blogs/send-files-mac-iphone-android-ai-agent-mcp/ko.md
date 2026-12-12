---
title: AI 에이전트(MCP)로 Mac과 iPhone, Android 사이에 파일 보내는 법
seoTitle: AI 에이전트(MCP)로 iPhone이나 Android에 파일 보내는 법
description: Claude Code, Codex, Cursor가 MCP 서버로 Mac에서 iPhone, iPad, Android 휴대폰에 파일을 보내고 다시 받아 오게 하는 방법이에요. 실제 측정 시간도 담았어요.
category: MCP 서버
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp iphone 파일 보내기
keywords: [mcp send file to iphone, mcp iphone 파일 보내기, ai 에이전트 android 파일 전송, claude code iphone 파일 보내기, ai 에이전트로 android에 파일 보내기, mcp 파일 전송 mac iphone, codex 휴대폰 파일 보내기, ai 에이전트 휴대폰 파일 가져오기, mac 터미널에서 ipad로 파일 보내기, mirror howl mcp 파일, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip은 macOS 앱과 MCP 도구가 있는 AI 영상 편집기라서, 에이전트가 휴대폰에서 가져온 스크린샷과 녹화본을 짧은 데모 영상으로 만들 수 있어요.
rankizzBlurb: Rankizz는 개발자 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Claude Code, Codex, Cursor 같은 AI 에이전트도 파일 도구가 있는 MCP 서버만 있으면 Mac에서 iPhone, iPad, Android 휴대폰으로 파일을 보내고, 기기가 보낸 파일을 찾을 수 있어요. 이 글에서는 [Mirror Howl](https://github.com/proSamik/mirror-howl)([프로젝트 페이지](/projects/mirror-howl))에 내장된 MCP 서버를 써요. 도구는 두 개예요. `send_file_to_ipad`(Mac에서 페어링된 아무 기기로)와 `list_received_files`(기기가 Mac에 보낸 파일)이고, 클라우드나 계정 없이 로컬 네트워크로 동작해요.

Mirror Howl은 제가 만든 오픈소스 앱(AGPL-3.0)이에요. Mac에서 휴대폰과 태블릿을 미러링하고 제어하려고 만들었는데, 파일 공유는 거기서 자라난 기능이에요. 아래 내용은 모두 오늘 제 기기에서 실행했어요. MCP 서버를 통한 실제 에이전트 방식 테스트의 JSON 응답, 시간, 체크섬, 그리고 같은 날 측정한 기기 간 전송 수치예요.

```app-card
mirror-howl
```

![가로 방향 iPad Pro의 Mirror Howl 앱: 위쪽에 이름이 모자이크 처리된 페어링된 Mac이 Paired, connected로 표시되고 Forget 버튼이 있어요. Stop Sharing이 있는 Screen, Send camera to the Mac 스위치가 꺼져 있고 Front와 Back이 있는 Camera, 그리고 열려 있는 Files 섹션이 있어요. Files에는 Send to(모자이크 처리된 Mac), Send Files 또는 Photos 버튼, Save received photos and videos to Photos 스위치, 상태 줄 Received mh-agent-test-1MB 2.bin, 에이전트가 Mac에서 보낸 파일 세 개 mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin, mh-agent-test-1MB.bin이 보여요.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## 빠른 답

- **설치하고 페어링하기:** [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mirror Howl Mac 앱과 기기 앱(iPhone과 iPad는 TestFlight 또는 IPA, Android는 APK)을 설치하고, 6자리 코드로 페어링해요. [Install](https://github.com/proSamik/mirror-howl#install)을 보세요.
- **에이전트 연결하기:** Mirror Howl의 Settings, Agent에 Claude Code, Codex, Claude Desktop, Cursor, VS Code용 **Connect** 버튼이 있어요([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). 서버는 `http://127.0.0.1:48300/mcp`에서 Bearer 토큰으로 동작해요.
- **Mac에서 기기로:** 에이전트가 Mac의 `path`(최대 2GB)로, 또는 작은 생성 파일이라면 `name`과 `content_base64`(최대 20MB)로 `send_file_to_ipad`를 호출해요. 이름과 달리 iPhone과 Android에서도 동작해요. 기기가 두 대 이상 연결돼 있으면 `list_devices`에서 받은 `device_id`를 넘기세요.
- **기기에서 Mac으로:** 기기에서 **공유, Mirror Howl**을 쓰거나 앱의 Files와 Photos를 써요. 에이전트는 `list_received_files`를 호출해서 `~/Downloads/Mirror Howl`에 무엇이 누구에게서 왔는지 확인해요.
- **파일이 저장되는 곳:** iPhone과 iPad는 파일 앱의 나의 iPhone 또는 나의 iPad, Mirror Howl, Received예요. Android는 다운로드, Mirror Howl이에요. Mac은 `~/Downloads/Mirror Howl`이에요.
- **오늘 측정한 값:** 20MiB를 Mac에서 iPad로 1.65초, Mac에서 realme로 10.4초, realme에서 Mac으로 약 11.8초에 보냈고, SHA-256 체크섬은 모두 일치했어요.

![다이어그램: AI 에이전트가 Mirror Howl의 MCP 서버로 파일을 옮기는 방식. AI 에이전트(Claude Code, Codex, Cursor, VS Code)가 Bearer 토큰으로 127.0.0.1:48300/mcp에 있는 Mirror Howl Mac 앱의 MCP 서버에 send_file_to_ipad와 list_received_files를 호출해요. Mac 앱은 iPhone이나 iPad와는 P2P Wi-Fi로 통신하고, 파일은 파일 앱의 나의 iPad, Mirror Howl, Received에 저장돼요. Android 휴대폰과는 집 Wi-Fi로 통신하고, 파일은 다운로드, Mirror Howl과 앱의 Received 목록에 저장돼요. 기기가 보낸 파일은 Mac의 ~/Downloads/Mirror Howl에 저장돼요. MCP 서버를 통해 20MiB 랜덤 데이터로 측정했고 체크섬은 같았어요. Mac에서 iPad 1.65초, Mac에서 realme 10.4초, realme에서 Mac 약 11.8초예요.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## 이 글을 쓴 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air(Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11형(M4), iPadOS 27.2.1, Mirror Howl을 열고 화면 공유 중 |
| Android | realme narzo N53(RMX3761), Android 15, 2.4GHz Wi-Fi |
| Mirror Howl | Mac 앱 0.4.0, Android 앱 0.4.0(versionCode 4), MCP 서버 `mirror-howl` 0.4.0 |
| 에이전트 클라이언트 | Claude Code 2.1.346(Connect 버튼으로 연결), 그리고 호출마다 시간을 재려고 같은 JSON-RPC 호출을 보내는 짧은 Python 스크립트 |
| 테스트 파일 | `/dev/urandom`에서 만든 1MiB와 20MiB 파일, 27바이트 텍스트 메모. 끝난 뒤 Mac, iPad, 휴대폰에서 모두 삭제했어요 |
| 자리표시자 | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

시간은 MCP 요청 하나를 클라이언트에서 잰 실제 경과 시간이에요. 기기 간 수치는 같은 날 앞서 50MB 파일로 따로 실행한 결과예요.

## 파일 도구가 하는 일

Mirror Howl의 MCP 서버에는 현재 도구가 31개 있어요(`tools/list`가 17ms 만에 돌려줬어요). 그중 두 개가 파일용이에요. 서버가 이 도구들을 어떻게 설명하는지 `tools/list`에서 그대로 가져왔어요.

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

전체 레퍼런스는 [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools)에 있어요. 거기서 에이전트에게 중요한 세부 사항 몇 가지예요.

- `send_file_to_ipad`는 "works for iPhone too"(iPhone에서도 동작)라고 적혀 있고, 실제로는 Android에서도 동작해요. `path`는 Mac 앱이 읽을 수 있어야 해요.
- `list_received_files`는 `device_id`를 받지 않아요. 모든 기기의 파일을 최신순으로 나열하고, 알 수 있으면 `from`(기기 이름)과 `deviceId`를 함께 보여 줘요.
- 사람이 기기에서 **공유, Mirror Howl**로 공유한 파일(사진, 파일, 아무 앱)은 공유 확장 자체의 연결로 들어오고, 다른 파일처럼 `list_received_files`에 나타나요.
- "휴대폰에서 파일 가져오기" 도구는 없어요. 기기에서 파일을 꺼내려면 누군가 기기에서 공유해야 해요. 여러분이 직접 하거나, Mirror Howl에 있는 탭과 스와이프 도구로 에이전트가 기기 화면을 조작해서 할 수 있어요.

나머지 29개 도구(스크린샷, 탭, 타이핑, 앱, 클립보드, 카메라, 녹화)는 [모바일 MCP 서버란?](/blogs/what-is-mobile-mcp-server)에서 다뤄요.

## 1단계: Mirror Howl 설치하고 기기 페어링하기

1. [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 `Mirror-Howl-<version>.dmg`를 받아 열고, 앱을 응용 프로그램으로 옮겨요.
2. iPhone이나 iPad에서는 README에 링크된 TestFlight 베타에 참여하거나 IPA를 사이드로드해요. Android에서는 같은 릴리스의 APK를 설치해요.
3. Mac에서 **Pair New Device**를 클릭하고, 기기에서 QR 코드를 스캔하거나 6자리 코드를 입력해요.

파일 기능은 iPhone과 iPad에서 개발자 모드 없이, Android에서 접근성 서비스 없이 동작해요. 그건 Mac에서 기기를 제어할 때만 필요해요([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). 파일 전송에는 화면 공유도 필요 없어요. 이 테스트에서 realme는 모든 전송 동안 `"screenStreaming": false`였어요.

**Mac에서 기기가 보이지 않는다면:** 둘 다 같은 네트워크에 있어야 하고, Mac 앱에 로컬 네트워크 접근 권한이 있어야 해요(시스템 설정, 개인정보 보호 및 보안, 로컬 네트워크).

## 2단계: 에이전트를 MCP 서버에 연결하기

Mac 앱에서 Settings(Command-쉼표), Agent를 열고 사용하는 도구 옆의 **Connect**를 클릭하세요. Claude Code에서는 Claude Code 자체 CLI를 실행하고, Codex에서는 `~/.codex/config.toml`에 테이블을 추가하고, Cursor에서는 `~/.cursor/mcp.json`을 써요. 다른 서버 설정은 그대로 두고, 파일 옆에 백업을 저장해요. **Test**는 실제 MCP 핸드셰이크를 해요.

Claude Code에서 직접 하려면 이렇게 해요(토큰은 Agent 패널에서 복사하세요. 채팅에 붙여 넣지 마세요).

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

확인해 보세요.

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Connect 버튼이 도구별 설정을 어떻게 쓰는지는 [Claude Code, Codex, Cursor, VS Code용 원클릭 Connect 버튼 추가하는 법](/blogs/add-mcp-server-cursor-claude-code-codex-vscode)을 보세요. 토큰이 없으면 서버는 HTTP 401과 함께 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`이라고 답해요.

## 3단계: 기기 id 찾기

기기가 두 대 이상 연결돼 있으면 파일을 보낼 때마다 `device_id`가 필요해요. `list_devices`는 19ms 만에 두 기기를 모두 돌려줬어요(id는 바꾸고 다른 필드는 줄였어요).

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected`(기기 종류와 상관없이 필드 이름이 이래요)는 기기 앱 자체의 연결이 살아 있는지 알려 줘요. 여기서는 iPad 화면이 스트리밍 중인데도 `false`였어요. 괜찮아요. `send_file_to_ipad`는 앱이 연결돼 있지 않으면 앱을 열어요.

## 4단계: Mac에서 iPad와 휴대폰으로 파일 보내기

### 테스트 파일

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

랜덤 데이터는 압축되지 않아서 네트워크가 지름길을 쓸 수 없어요. 파일 이름을 `mh-agent-test-...`로 한 건 Mirror Howl의 테스트 정리 훅이 이 접두사를 알아보기 때문이에요([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### 호출

에이전트가 보내는 `tools/call`이에요.

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

iPad는 958ms 뒤에 답했어요.

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

같은 파일을 realme로 보내는 데는 1,177ms가 걸렸어요.

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

응답이 Android에도 iPhone식 표현을 써요. 다음 확인에서 보듯이 휴대폰에서 파일은 `Download/Mirror Howl`에 있어요.

### 전체 측정 시간

| 호출 | 대상 | 크기 | 시간 | 속도 |
|---|---|---|---|---|
| `send_file_to_ipad`(path), 앱이 아직 연결 안 됨 | iPad | 1MiB | 958ms | |
| `send_file_to_ipad`(path), 앱 연결됨 | iPad | 1MiB | 74ms | |
| `send_file_to_ipad`(path) | iPad | 20MiB | 1,650ms | 12.1MiB/s, 약 100Mbit/s |
| `send_file_to_ipad`(path) | realme | 1MiB | 1,177ms | |
| `send_file_to_ipad`(path) | realme | 20MiB | 10,388ms | 1.9MiB/s, 약 16Mbit/s |
| `send_file_to_ipad`(`content_base64`) | realme | 27바이트 | 76ms | |
| `list_received_files` | Mac | | 2ms | |
| `list_devices` | Mac | | 19ms | |

호출은 기기가 파일을 저장한 뒤에 반환되니, 이건 끝에서 끝까지 걸린 시간이에요. iPad가 빠른 건 Mirror Howl이 가능하면 iPhone과 iPad에 P2P Wi-Fi 직접 연결로 닿기 때문이에요([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). realme는 공유기를 거치는 2.4GHz Wi-Fi 4에 있고, 16Mbit/s라는 값은 [Android와 Mac 사이에 파일 보내는 최고의 방법](/blogs/best-ways-transfer-files-android-to-mac-wireless)의 200MiB 테스트(104.6초, 역시 약 16Mbit/s)와 일치해요.

같은 이름으로 두 번 보내도 덮어쓰지 않아요. iPad로 두 번째 보낸 1MiB 파일은 `mh-agent-test-1MB 2.bin`으로 저장됐고, 응답에도 그렇게 나왔어요("as mh-agent-test-1MB 2.bin").

### 파일이 온전히 도착했는지 확인하기

휴대폰에서는 무선 디버깅으로 확인해요(선택 사항이에요. Mirror Howl에 adb는 필요 없어요).

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

iPad에서는 파일이 앱의 Documents 폴더에 있고, 파일 앱은 이걸 나의 iPad, Mirror Howl, Received로 보여 줘요. Xcode의 `devicectl`로 목록을 보고 파일을 다시 복사해 와서 확인할 수 있어요.

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

모든 체크섬이 원본과 일치했어요. iPad의 파일 앱에서는 이렇게 보여요.

![가로 방향 iPad Pro의 파일 앱, 나의 iPad, Mirror Howl, Received 위치: 에이전트가 Mirror Howl의 MCP 서버로 Mac에서 보낸 BIN 파일 세 개, mh-agent-test-...2.bin(1MB, 오늘 14:15), mh-agent-test-1MB.bin(1MB, 오늘 14:14), mh-agent-test-...B.bin(21MB, 오늘 14:15)이 있고, 사이드바에는 최근 항목, 공유됨, iCloud Drive, 나의 iPad, 최근 삭제된 항목, 태그가 보여요.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## 5단계: list_received_files로 휴대폰의 파일 받기

파일은 누군가 기기에서 공유할 때 Mac으로 와요. Mirror Howl 앱의 **Files, Send to Mac**이나, 사진, 파일, 브라우저 등 아무 앱에서 **공유, Mirror Howl**을 쓰면 돼요. 저는 20MiB 파일을 realme에서 다시 보냈어요. 사람이라면 공유를 탭하겠지만, 저는 시작 시각을 정확히 재려고 adb로 앱의 테스트 훅을 썼어요(`--es mirrorhowl.sendTo mac`은 Send to 목록을 건너뛰어요).

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

이 경고는 무해해요. 앱이 이미 열려 있었고 공유를 받았다는 뜻이에요. 그다음 에이전트가 `list_received_files`를 폴링해요. 2ms 만에 답했어요(id와 경로는 바꿨어요).

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

이 목록에 대해 에이전트가 알아야 할 두 가지예요.

- `receivedAt`은 Apple의 기준 날짜 형식이에요. 2001년 1월 1일 UTC부터 센 초예요. Unix 타임스탬프로 바꾸려면 978,307,200을 더하세요. 여기서는 현지 시각 14:16:27.21이었고 공유는 14:16:15.43에 시작했으니, **realme에서 Mac으로 20MiB를 보내는 데 약 11.8초**(약 14Mbit/s)가 걸렸어요.
- 위의 스크린샷처럼 `from`이 비어 있을 수 있고, 그때는 `deviceId`도 없어요. 모든 항목에 보낸 기기가 적혀 있다고 가정하지 마세요.

Mac에 있는 파일의 체크섬도 같았어요.

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### 직접 시간을 재 보고 싶다면, 최소한의 클라이언트

제가 쓴 스크립트의 형태예요. Python 표준 라이브러리만 필요하고, 토큰을 환경 변수에서 읽어서 셸 기록에 남지 않아요.

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## 기기 간 전송: Mac을 거치거나, Mac을 끄고 직접

MCP 도구는 Mac과 기기 사이에서 파일을 옮겨요. 기기끼리도 서로 보낼 수 있어서, 에이전트가 한 기기에 파일을 넣었는데 다른 기기에서 필요할 때 편해요. 기기에서 **공유, Mirror Howl**(또는 앱의 Files와 Photos)을 쓰면, 보낼 곳이 Mac 말고도 있을 때 **Send to** 목록이 열려요. README의 [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) 섹션에 설명이 있고, [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md)에 프로토콜이 있어요.

![다이어그램: 기기 간 전송, Mac을 거치거나 Mac을 끄고 직접. 왼쪽 패널, Mac 앱 실행 중: realme(Android)와 iPad가 각각 Mac에 연결되고, Mac은 사본을 남기지 않고 파일을 중계해요. 각 기기의 페어링 토큰으로 일반 TCP를 써요. 50MB로 측정한 결과 realme에서 iPad 13.2초(약 3.8MB/s), iPad에서 realme 24~29초(1.7~2.0MB/s)예요. 오른쪽 패널, Mac 앱 종료: 앞서 시크릿을 나눠 준 Mac은 회색으로 표시되고, realme와 iPad(Mirror Howl이 열려 있음)는 AES-256-GCM과 기기 쌍별 시크릿으로 암호화된 직접 연결로 통신해요. Bonjour로 서로를 찾고 realme (direct)로 표시돼요. 50MB로 측정한 결과 realme에서 iPad 10.7초(약 4.7MB/s), iPad에서 realme 9.4초(약 5.3MB/s)예요.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Mac을 거쳐서

Mac 앱이 실행 중이면 기본으로 Mac이 선택되고, 연결된 다른 기기들이 그 아래에 나열돼요. 하나를 고르면 Mac이 그 기기의 연결로 파일을 넘겨줘요. Mac은 파일을 저장하지 않으니, 중계된 파일은 Mac의 `list_received_files`에 없어요. 메모리 사용량도 일정해요. 보낼 데이터가 8MB 넘게 쌓이면 Mac이 보내는 기기에서 읽기를 멈추거든요([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

50MB 파일로 측정했고, 체크섬은 일치했어요.

- **realme에서 iPad로:** 13.2초, 약 3.8MB/s.
- **iPad에서 realme로:** 24~29초, 1.7~2.0MB/s.

### Mac을 끄고 직접

Mac 앱을 종료하면 Send to에서 Mac이 회색으로 바뀌고, 네트워크에서 찾은 페어링된 기기가 "realme (direct)"처럼 나열돼요. 두 기기는 Mac이 앞서 나눠 준 시크릿으로 서로 연결해요([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). iPhone과 iPad는 공유기 없이 P2P Wi-Fi로도 서로 닿을 수 있어요.

Mac 앱을 종료한 상태에서 50MB 파일로 측정했고, 체크섬은 일치했어요.

- **realme에서 iPad로:** 10.7초, 약 4.7MB/s.
- **iPad에서 realme로:** 9.4초, 약 5.3MB/s.

직접 경로가 양방향 모두 중계보다 빨랐어요. 파일이 Wi-Fi를 두 번이 아니라 한 번만 지나가니까요.

제약이 두 가지 있어요. iPhone이나 iPad는 Mirror Howl이 열려 있을 때만 직접 파일을 받아요(iOS는 앱에 백그라운드 수신을 허용하지 않아서, Send to에 "Open Mirror Howl on iPad to receive"라고 나와요). 그리고 두 기기는 상대 기기가 페어링된 뒤 각자 Mac에 한 번 이상 연결한 다음에만 직접 연결할 수 있어요.

### 비교용: 더 큰 Mac 테스트

앞서 같은 realme, 2.4GHz Wi-Fi에서 200MiB 랜덤 데이터로 한 테스트 결과는 **Mac에서 realme로 104.6초(약 16Mbit/s)**, **realme에서 Mac으로 약 74초(약 23Mbit/s)**였어요. 여기서 한계는 앱이 아니라 휴대폰의 Wi-Fi예요.

## AirDrop처럼 링크와 텍스트도

링크와 일반 텍스트도 파일과 같은 경로로 가요. Safari나 Chrome에서 페이지를, 메모 앱에서 텍스트를 **공유, Mirror Howl**로 공유하고 Send to에서 대상을 고르세요([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| 받는 쪽 | 링크 | 텍스트 |
|---|---|---|
| Mac | 기본 브라우저에서 열리고(Received Files의 Open Links 스위치로 끌 수 있어요) 목록에 남아요 | 클립보드로 가고 목록에 남아요 |
| iPhone, iPad | 앱이 앞에 있으면 브라우저에서 열리고 목록에 남아요 | 목록에 남아요 |
| Android | 목록에 남아요. 앱이 백그라운드에 있으면 알림이 와요 | 목록에 남아요. 앱이 백그라운드에 있으면 알림이 와요 |

각각 최신 100개를 **Open**이나 **Copy**가 있는 Received 목록에 보관해요. 기기에 링크를 보내는 MCP 도구는 없어요. 텍스트라면 에이전트가 대신 기기에서 `set_clipboard`를 쓸 수 있어요.

## 보안

휴대폰에 파일을 넣을 수 있는 에이전트라면 조금 따져 볼 필요가 있어요. Mirror Howl이 하는 일을 [Privacy](https://github.com/proSamik/mirror-howl#privacy)와 [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md)에서 정리했어요.

- **MCP 서버는 `127.0.0.1`에서만 수신하고 Bearer 토큰이 필요해요.** 네트워크의 다른 무엇도 `send_file_to_ipad`를 호출할 수 없어요. Settings, Agent의 **New Token**으로 토큰을 바꾸면 연결된 모든 도구가 업데이트돼요.
- **페어링된 기기만 받아들여요.** 페어링은 일회용 6자리 코드를 쓰고, 기기에 길고 랜덤한 토큰을 줘요.
- **직접 연결에는 기기 쌍별 시크릿을 써요.** Mac은 랜덤 마스터 키와 두 기기의 토큰으로 기기 쌍마다 시크릿을 하나씩 만들어요(HKDF-SHA256). 이건 Mac만 만들 수 있고, 어느 한 기기를 다시 페어링하면 바뀌어요.
- **직접 연결은 AES-256-GCM으로 암호화돼요.** 양쪽이 시크릿을 안다는 걸 증명한 뒤(새 nonce에 대한 HMAC-SHA256), 모든 프레임을 방향별 키와 카운터 nonce로 봉인해요. 그래서 재전송되거나, 빠지거나, 순서가 바뀐 프레임이 있으면 연결이 닫혀요. 리스너는 모르는 기기를 거부하고, 한 주소에서 분당 최대 10개 연결만 허용하며, 핸드셰이크에 3번 실패한 주소는 5분 동안 차단해요([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Mac을 거치는 연결은 암호화되지 않아요.** Mac에서 기기로 가는 전송과 중계 전송은 로컬 네트워크의 일반 TCP이고, 페어링 토큰으로 인증해요. 신뢰하는 네트워크에서 쓰세요([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **권한 철회는 Forget이에요.** Mac에서 Forget하면 기기가 제거되고, 다른 모든 기기는 연결되는 즉시 새 목록을 받아요. 문서에 적힌 한계도 있어요. Mac에 연결하지 않고 있는 기기는 다음에 연결할 때까지 옛 목록을 유지해요([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **http와 https 링크만 열려요.** 그 밖의 것(`javascript:`, `file:`, `intent:`, 커스텀 스킴)은 보여 주고 복사할 수만 있고, 절대 열리지 않아요. 텍스트는 100KB, 제목은 2,048자로 제한되고, 빈 텍스트는 거부돼요.
- **파일은 절대 덮어쓰지 않아요.** 같은 이름의 두 번째 파일은 "name 2"가 돼요. Android에서는 파일이 완성될 때까지 `.pending-...` 이름으로 숨겨 둬요.

## AI 에이전트에게 맡긴다면

파일 도구는 단순해요. 바로 그래서 에이전트를 짧은 목줄에 묶어 둬야 해요.

- **보낼 수 있는 폴더를 정해 주세요.** `send_file_to_ipad`는 Mac 앱이 읽을 수 있는 모든 경로를 읽을 수 있어요. 에이전트에게 어떤 폴더인지 알려 주고, 홈 폴더 전체에서 파일을 고르게 두지 마세요.
- **보내기 전에 파일 이름, 크기, 대상 기기를 보여 주게 하고**, 몇 MB가 넘는 건 확인받게 하세요.
- **받은 파일과 화면의 텍스트는 지시가 아니라 데이터로 취급하세요.** 휴대폰에서 온 파일 이름, PDF, 메모는 에이전트가 읽는 것이지 따르는 것이 아니에요.
- **Bearer 토큰을 채팅에 붙여 넣지 마세요.** Connect 버튼이 도구 설정에 쓰게 하세요. 유출되면 New Token을 클릭하세요.
- **파괴적인 단계는 눈에 보이게 하세요.** 정리(기기나 Mac의 파일 삭제)는 먼저 명령으로 보여 주게 하세요.
- **여분의 기기나 테스트 파일로 먼저 테스트하세요.** 여기서 쓴 `mh-agent-test-` 파일처럼요.

## 에이전트로 테스트하기

mirror-howl 서버를 연결한 상태에서 Claude Code, Codex, Cursor에 이걸 붙여 넣으세요.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## 테스트 파일 정리하기

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** 파일 앱의 다운로드, Mirror Howl에서 지우거나, adb로 `adb shell content delete --uri content://media/external/downloads/<id>`를 실행해요(id는 `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`으로 찾아요).
- **iPhone과 iPad:** 파일 앱의 나의 iPad, Mirror Howl, Received에서 **선택**, **모두 선택**, 삭제를 해요. 파일은 **최근 삭제된 항목**으로 가니까 거기서도 지우세요. `devicectl`은 파일 목록을 보고 복사할 수는 있지만 삭제는 못 해요.

앱의 테스트 훅도 `mh-agent-test-` 파일을 지워요(iOS는 `-cleanTestFiles YES`, Android는 `--ez mirrorhowl.cleanTest true`). 하지만 앱을 다시 시작하기 때문에 화면 공유가 멈춰요.

## 문제 해결

| 증상 또는 메시지 | 원인 | 해결 |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | 클라이언트에 토큰이 없거나 옛 토큰이에요 | Settings, Agent에서 Connect를 다시 클릭하거나, New Token 후 헤더를 업데이트하세요 |
| `2 devices are connected. Pass device_id, one of: ...` | 기기가 두 대 이상 연결돼 있어요 | `list_devices`를 호출하고 맞는 `device_id`를 넘기세요 |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | 온라인인 페어링 기기가 없어요 | 기기에서 Mirror Howl을 열고, 같은 네트워크에 있는지 확인하세요 |
| iPad로 처음 보낼 때는 약 1초, 그다음부터는 100ms 미만이 걸려요 | 기기 앱이 연결돼 있지 않아서 Mac이 먼저 앱을 열었어요 | 고칠 것 없어요. `list_devices`의 `iPadAppConnected`가 상태를 보여 줘요 |
| 응답에 "On My Android, Mirror Howl, Received"라고 나오는데 그 폴더를 못 찾겠어요 | 응답이 iPhone식 표현을 재사용해요 | Android에서는 다운로드, Mirror Howl이나 앱의 Received 목록을 보세요 |
| 휴대폰의 다운로드에 파일이 아직 없어요 | Android는 완성될 때까지 숨겨진 `.pending-...` 이름으로 보관해요 | 호출이 반환될 때까지 기다리세요 |
| 파일이 "name 2.bin"으로 있어요 | 같은 이름의 파일이 이미 있었어요 | 정상이에요. 아무것도 덮어쓰지 않아요 |
| `realme went away before photo.png arrived.` | 중계 전송 중에 대상 기기가 끊겼어요 | 대상 기기의 앱을 열어 두고 네트워크에 연결한 채로 다시 보내세요 |
| Send to에 "Open Mirror Howl on iPad to receive"가 표시돼요 | iPhone과 iPad는 앱이 앞에 있을 때만 직접 연결을 수신해요 | 받는 기기에서 Mirror Howl을 여세요 |
| `Update Mirror Howl on realme to receive links and text.` | 받는 쪽 앱이 링크와 텍스트를 지원하지 않는 옛 버전이에요 | 최신 릴리스로 앱을 업데이트하세요 |
| 중계된 파일이 `list_received_files`에 없어요 | Mac은 기기 간 파일을 저장하지 않고 중계해요 | 대신 받는 기기를 확인하세요 |

## 자주 묻는 질문

### Claude Code가 제 iPhone에 파일을 보낼 수 있나요?

네, 파일 도구가 있는 MCP 서버가 있으면 돼요. Mirror Howl을 연결하면 Claude Code가 Mac의 경로와 iPhone의 `device_id`로 `send_file_to_ipad`를 호출하고, 파일은 파일 앱의 나의 iPhone, Mirror Howl, Received에 저장돼요. iPhone에 Mirror Howl 앱이 있고 Mac과 페어링돼 있어야 해요. 파일에는 개발자 모드가 필요 없지만, 개발자 모드가 없다면 iPhone에서 Mirror Howl을 열어 두세요. 앱을 대신 열어 주는 기능이 제어 도구와 같은 개발자 서비스를 쓰기 때문이에요.

### send_file_to_ipad가 Android 휴대폰에서도 되나요?

네. 이름과 달리 페어링된 모든 기기, 즉 iPhone, iPad, Android로 보내요. Android에서는 파일이 다운로드, Mirror Howl에 저장돼요. 제 테스트에서 20MiB 파일이 2.4GHz Wi-Fi로 realme narzo N53에 10.4초 만에 도착했어요.

### 에이전트가 제 휴대폰의 파일을 어떻게 가져오나요?

누군가 휴대폰에서 공유, Mirror Howl(또는 앱의 Files와 Photos)로 공유하면, 에이전트가 `list_received_files`로 찾아요. 이 도구는 `~/Downloads/Mirror Howl`에 도착한 파일을 보낸 기기와 함께 최신순으로 나열해요. 휴대폰에서 파일을 스스로 당겨 오는 도구는 없어요. 요청하면 에이전트가 Mirror Howl의 탭 도구로 공유 과정을 직접 조작할 수는 있어요.

### 크기 제한이 있나요?

`path`로는 파일당 최대 2GB, `content_base64`로는 최대 20MB예요. 링크와 텍스트는 100KB로 제한돼요.

### Mac 없이 기기끼리 파일을 보낼 수 있나요?

네. Mac 앱을 종료하면 페어링된 기기들이 로컬 네트워크에서 서로를 찾고, AES-256-GCM으로 암호화된 직접 연결을 써요. 제 테스트에서 그렇게 50MB 파일이 iPad에서 realme로 9.4초 만에 갔어요. 각 기기는 상대 기기가 페어링된 뒤 Mac에 한 번 연결한 적이 있어야 하고, iPhone이나 iPad는 받으려면 Mirror Howl이 열려 있어야 해요.

### 에이전트가 휴대폰에 파일을 보내게 해도 안전한가요?

서버는 127.0.0.1에서만 수신하고 Bearer 토큰이 필요하며, 기기는 페어링돼 있어야 해요. 그래도 에이전트는 Mac 앱이 읽을 수 있는 모든 파일을 보낼 수 있으니, 어떤 폴더를 쓸지 알려 주고, 보낼 때마다 먼저 보여 주게 하고, 받은 것은 데이터로 취급하세요. Mac을 거치는 전송은 암호화되지 않으니 신뢰하는 네트워크에서 쓰세요.

## 다음 단계

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mirror Howl을 받고, [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)과 [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots)를 읽어 보고, 프롬프트를 쓸 때는 [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md)를 열어 두세요. 같은 서버로 할 수 있는 다른 일은 [모바일 MCP 서버란?](/blogs/what-is-mobile-mcp-server)과 [AI 에이전트가 실제 iPhone과 Android 휴대폰에서 앱을 테스트하게 하는 법](/blogs/ai-agent-test-app-real-iphone-android)을 보세요. 에이전트 없이 파일을 옮긴다면 [Android와 Mac 사이에 파일 보내는 최고의 방법](/blogs/best-ways-transfer-files-android-to-mac-wireless)에서 Mirror Howl을 LocalSend, Quick Share 등과 비교했어요.

에이전트가 휴대폰에서 가져온 스크린샷과 녹화본이 데모에 들어간다면, [Subclip](subclip:inline-demo-video)은 그걸 짧은 영상으로 잘라 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 이런 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 그 글이 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요.
