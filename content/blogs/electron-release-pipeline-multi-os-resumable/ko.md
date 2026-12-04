---
title: 이어서 실행되는 멀티 OS Electron 릴리스 파이프라인 만들기 (서명, 공증, 테스트, 업로드)
seoTitle: 이어서 실행되는 Electron 릴리스 파이프라인 만들기
description: Node 스크립트 하나로 macOS, Windows, Linux의 빌드, 서명, 공증, 스모크 테스트, 업로드를 동시에 처리하고, 실패하면 멈춘 곳부터 이어서 실행하는 방법이에요.
category: 배포
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: electron 릴리스 파이프라인
keywords: [electron 릴리스 스크립트, electron-builder 멀티 플랫폼 배포, 이어서 실행되는 릴리스 파이프라인, electron 공증 업로드, electron 스모크 테스트, ssh 이어올리기, electron-updater latest.yml, 릴리스 상태 파일, ssh 업로드 멈춤 타임아웃, electron 배포 mac windows linux]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: 데스크톱 영상 편집기 Subclip은 이 글에서 소개하는 릴리스 파이프라인으로 macOS, Windows, Linux에 배포해요. 빌드마다 업로드 전에 실제 기기에서 스모크 테스트를 거쳐요.
rankizzBlurb: Rankizz는 개발자 가이드가 Google에서 상위에 노출되는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버로 쓸 수 있어요.
---

Electron 앱의 릴리스 스크립트는 네 가지를 잘해야 해요. 모든 OS를 한 번에 빌드하고, 깨진 빌드가 사용자에게 가기 전에 막고, 불안정한 네트워크를 견디고, 실패하면 처음부터가 아니라 실패한 곳부터 이어서 실행하는 거예요. 이 글에서는 평범한 Node 스크립트 하나로 이걸 만들어 봐요. macOS, Windows, Linux용 병렬 레인, 버전마다 하나씩 두는 상태 파일, 실제 기기에서 도는 테스트 게이트, 이어서 올리는 업로드, 그리고 항상 맨 마지막에 쓰는 업데이트 피드로 구성돼요.

실제로 쓰는 걸 바탕으로 썼어요. 제 데스크톱 영상 편집기 Subclip의 릴리스 파이프라인이고, Electron 앱을 세 OS 모두에 배포해요. 코드 조각은 짧고 일반적이며 일부러 단순화했어요. 실제 운영 코드가 아니라 패턴을 보여 주는 용도예요. 직접 테스트하지 않은 부분은 그렇다고 밝혀 둘게요.

![다이어그램: 릴리스 명령 하나로 공통 준비 단계(타입 검사, 컴파일, 단위 테스트)가 시작돼요. 그다음 레인 세 개가 병렬로 돌아요. mac 레인은 빌드, 서명과 공증, 검증, 이 Mac에서 스모크 테스트, 업로드, 링크, 피드, 공개 URL 검증, Homebrew 순서예요. win 레인은 인증서 확인, 빌드와 서명, 검증, SSH로 Windows 테스트 VM에서 스모크 테스트, 업로드, 링크, 피드, 공개 URL 검증 순서예요. linux 레인은 deb, rpm, AppImage, 체크섬 서명, 검증, SSH로 Linux 머신에서 스모크 테스트, 업로드, 링크, 피드, 공개 URL 검증 순서예요. 모든 단계는 이 버전의 상태 파일에 결과를 기록해요. 실패하면 해당 레인만 멈춰요.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## 빠른 답변

1. 릴리스를 **레인**(mac, win, linux)으로 나눠요. 레인 안의 단계는 순서대로 실행하고, 레인끼리는 병렬로 돌려요. 실패하면 그 레인만 멈춰요.
2. 모든 단계를 **버전별 상태 파일**(`.release/state-1.2.3.json`)에 기록해요. 릴리스를 다시 실행하면 이미 `done`인 단계는 건너뛰어요. 단계 하나만 다시 돌리는 `step <lane:step>` 명령과, 레인 기록을 지우는 `reset <lane>` 명령도 추가해요.
3. 업로드 전에 **테스트 게이트**를 둬요. 단위 테스트는 한 번만 돌리고, 이어서 각 레인이 실제로 만든 패키지를 그 OS의 실제 기기에서 스모크 테스트해요(macOS는 로컬, Windows와 Linux는 SSH).
4. 모든 자식 프로세스에 **전체 타임아웃과 무출력 타임아웃**을 걸어요. 멈춘 단계가 계속 매달려 있지 않고 이유를 남기며 실패해요.
5. 정해진 순서로 공개해요. **버전이 붙은 파일, 그다음 "latest" 링크, 마지막에 업데이트 피드**를 올리고, 공개된 피드를 가져와서 확인해요.

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## 제가 사용한 환경

| 항목 | 값 |
|---|---|
| 빌드 머신 | Apple 실리콘 Mac (세 OS를 모두 빌드) |
| 패키저 | electron-builder, `--publish never` (업로드는 패키저가 아니라 스크립트가 해요) |
| macOS | arm64 `.dmg`와 `.zip`, Developer ID 인증서로 서명하고 Apple 공증을 받아요 |
| Windows | x64 NSIS 설치 파일, 자체 서명한 Authenticode 인증서로 서명 |
| Linux | `.deb`, `.rpm`, AppImage, 그리고 Ed25519 키로 서명한 `SHA256SUMS` 파일 |
| 테스트 머신 | 이 Mac, Windows 11 테스트 VM, SSH로 접속하는 Linux 머신 (집을 비웠을 때는 websocket 터널을 거치는 SSH를 쓰기도 해요) |
| 스토리지 | CDN 뒤에 있는 S3 호환 버킷 (여기서는 `my-bucket`, `downloads.example.com`) |
| 업데이트 클라이언트 | electron-updater, `latest-mac.yml`, `latest.yml`, `latest-linux.yml`을 읽어요 |
| 언어 | Node.js 스크립트 하나, CI 서비스 없음 |

## 1단계: 레인을 데이터로 적기

릴리스를 긴 함수가 아니라 단계 표로 적어요. 이 표 덕분에 이어서 실행, status, `step`, `reset`이 쉬워져요. 모든 단계에 `win:build` 같은 고정된 id가 있기 때문이에요.

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

실제로 돌려 보면서 정착한 규칙이 몇 가지 있어요.

- **공통 작업은 한 번만 실행해요.** 타입 검사와 컴파일은 `shared:prepare`에서 하고, 세 레인이 그 결과물을 재사용해요. 단위 테스트도 `shared:test`에서 한 번만 돌려요.
- **네트워크 단계는 재시도하고, 테스트 게이트는 대부분 재시도하지 않아요.** 연결이 끊겨서 실패한 업로드는 세 번 더 시도할 만해요. 단위 테스트 실패는 그렇지 않아요. 스모크 테스트는 한 번 재시도해요. VM에서 GUI 앱을 띄우는 일은 그냥 느릴 때가 있거든요.
- **Linux 타깃마다 electron-builder를 따로 한 번씩 실행해요.** deb, rpm, AppImage를 한 번에 돌리면 공유 파일을 서로 덮어써서 문제가 생겼어요. 그래서 타깃마다 단계를 나눴어요. AppImage를 마지막에 돌리면 그 피드 파일이 디스크에 남아요.

mac 레인 끝에 있는 `homebrew` 단계는 Homebrew cask를 업데이트해요. 이 부분은 따로 정리해 뒀어요. [Homebrew로 Mac 앱 배포하기](/blogs/homebrew-cask-tap-mac-app)를 봐 주세요.

## 2단계: 버전마다 상태 파일 두기

모든 단계는 상태, 시도 횟수, 소요 시간, 마지막 에러, 로그 파일 경로를 기록해요. 파일 이름에 버전을 넣어서, 새 버전은 깨끗하게 시작하고 예전 실행 기록도 그대로 읽을 수 있어요.

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

보기보다 중요한 점이 두 가지 있어요.

- **임시 파일에 쓴 다음 이름을 바꿔요.** 레인 세 개가 동시에 상태를 저장해요. 이름 바꾸기는 원자적이라서 쓰다 만 JSON 파일을 읽을 일이 없어요.
- **실행 중인 러너의 pid를 저장해요.** 이게 없으면 Ctrl-C로 멈춘 실행에서 `running`이라고 적힌 단계가 영원히 남아요. 다음 실행은 그 단계를 건너뛰거나 시작하기를 거부해요.

일부만 실행한 뒤에는 이런 파일이 보일 거예요.

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## 3단계: 레인을 병렬로 돌리고 실패를 격리하기

각 레인은 자기 단계를 차례로 도는 비동기 루프예요. 레인은 `Promise.allSettled`로 실행해서, 한 레인이 reject돼도 다른 레인은 취소되지 않아요. 레인 안에서 단계가 실패하면 그 레인만 멈춰요.

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

그리고 실패한 뒤에도 스크립트를 쓸 만하게 해 주는 명령 두 개를 추가해요.

- `step win:build`는 기록된 상태를 무시하고 딱 한 단계만 실행해요. 원인을 고친 뒤에 직접(또는 AI 에이전트가) 실행하는 명령이에요.
- `reset win`은 모든 `win:*` 기록을 `pending`으로 되돌려요. `reset win:build`는 한 단계만, `reset all`은 파일 전체를 비워요.

`status` 명령은 상태 파일로 표를 출력해요. 몇 초마다 다시 출력하는 `--watch` 플래그가 있으면 실시간 현황판으로 충분해요. `--json` 플래그가 있으면 에이전트가 텍스트를 파싱하지 않고 읽을 수 있어요.

## 4단계: 빌드 단계에서 서명과 공증하기

서명은 빌드 단계 안에서 해야 해요. 그래야 서명 안 된 빌드가 레인에 남아 있다가 뒤의 단계에서 실수로 업로드되는 일이 없어요.

| OS | 빌드 단계에서 하는 일 | 비밀 정보를 두는 곳 |
|---|---|---|
| macOS | electron-builder가 키체인의 Developer ID 인증서로 서명하고 Apple 공증 서비스에 제출한 뒤 티켓을 스테이플해요 | 키체인, 그리고 셸 변수에 둔 Apple 자격 증명(`MY_APPLE_ID`, `MY_APPLE_APP_PASSWORD`, `MY_APPLE_TEAM_ID`) |
| Windows | 한 번만 실행하는 `ensure-cert` 단계가 인증서가 없으면 자체 서명 코드 서명 인증서를 만들고, electron-builder가 그걸로 설치 파일에 서명해요 | 저장소 밖의 키 폴더, 비밀번호는 셸 변수 |
| Linux | `sign` 단계가 모든 패키지의 `SHA256SUMS`를 쓰고, 그 파일에 Ed25519 키로 서명해요. 공개 키는 파일 옆에 공개해요 | 저장소 밖의 같은 키 폴더 |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

자체 서명한 Windows 인증서로는 SmartScreen 경고가 사라지지 않아요. 빌드한 뒤에 설치 파일이 바뀌지 않았다는 것만 증명해 줘요. 그래도 나중에 정식 인증서를 사면 바로 쓸 수 있도록 서명 단계는 그대로 남겨 둬요. 다운로드 페이지에는 이 점을 솔직하게 적어 두세요.

그다음 `verify` 단계에서 테스트나 업로드 전에 파일을 확인해요. 기대한 결과물이 있는지, 그리고 크기와 sha512가 electron-builder가 쓴 피드와 맞는지 봐요. 맞지 않으면 빌드 뒤에 파일이 다시 만들어졌거나 바뀐 거라서, 그 레인은 다시 빌드해야 해요.

## 5단계: 실제 빌드를 테스트한 뒤에만 업로드하기

단위 테스트는 코드가 맞는지를 증명해요. 패키지된 앱이 열리는지는 증명하지 못해요. 첫 번째 게이트는 Windows 빌드가 네이티브 모듈 하나를 빼먹은 채 나가서 모든 사용자가 실행하자마자 크래시를 겪은 뒤에 추가했어요. 실제 설치 파일로 스모크 테스트를 했다면 1분 만에 잡았을 거예요.

스모크 테스트는 각 레인의 패키지된 빌드를 그 OS에서 실행해요.

- **정적 검사 먼저:** 해당 플랫폼용 네이티브 바이너리가 패키지 안에 있는지, 번들된 도구의 CPU 종류가 맞는지, 메인 프로세스가 실행 중에 불러오는 모듈이 전부 패키지에 들어 있는지 확인해요. macOS에서는 `codesign --verify --deep --strict`, `spctl`, `stapler validate`도 통과해야 해요.
- **실행:** 새로 만든 격리된 `--user-data-dir`과 전용 포트로 앱을 띄워요. 실제 프로필은 절대 쓰지 않아요.
- **살아 있는지:** 창 프로세스가 있고 앱이 로컬 API에 응답해요(제 앱에는 로컬 MCP 서버가 있어서, `tools/list`와 읽기 전용 도구 몇 개를 호출해 봐요).
- **로그:** "Cannot find module"도, 처리되지 않은 에러도, 크래시 덤프도 없어야 해요.
- **종료:** 종료를 요청하면 앱이 끝나고 남는 프로세스가 없어야 해요.
- **설치 파일 경로(Windows와 Linux):** 패키지를 설치하고, 설치된 앱에 같은 검사를 돌린 다음 제거해요.

![다이어그램: Mac의 릴리스 스크립트는 스모크 테스트를 세 가지 방식으로 실행해요. Mac에서는 패키지된 .app을 바로 실행해요. Windows는 SSH로 빌드를 Windows 테스트 VM에 복사한 뒤, 일회용 대화형 예약 작업으로 앱을 띄워요. SSH 세션으로는 창을 열 수 없기 때문이에요. Linux는 SSH로 tarball을 Linux 머신에 이어서 올릴 수 있게 업로드하고 풀어서, 가상 Xvfb 디스플레이에서 앱을 실행해요. 세 경우 모두 SSH 포트 포워딩으로 스크립트가 앱의 로컬 API를 호출하고, report.json에 검사별 통과 여부를 기록해요.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

게이트를 믿을 만하게 유지해 준 규칙이에요.

- **테스트 머신에 닿지 않으면 게이트는 실패예요.** "테스트하지 못했다"는 "통과했다"가 아니에요. 실행은 게이트 리포트로 끝나고, 어떻게 할지는 직접 정해요.
- **우회는 명시적인 플래그로만 가능해요.** `--skip-tests`나 `--no-smoke`를 쓰면 리포트에 `SKIPPED by flag`라고 나와요. Windows VM이 꺼져 있을 때 게이트를 건너뛰고 Windows와 Linux를 배포한 적이 있어요. 플래그 덕분에 그건 사고가 아니라 제 결정이 됐어요.
- **직접 시작하지 않은 프로세스는 절대 죽이지 않아요.** 테스트는 이번 실행에서만 쓰는 고유한 `--user-data-dir`로 자기 프로세스를 찾아요.
- **실제 설치본은 덮어쓰지 않아요.** 테스트 머신에 이미 그 패키지가 설치돼 있으면 설치 파일 검사는 멈추고 그렇다고 알려 줘요. 제 Linux 머신은 다른 작업 때문에 실제 앱을 돌리고 있어서, 테스트가 말없이 지우면 안 돼요.

VM에 SSH로 접속하는 방법은 [Mac에서 Linux VM에 SSH로 접속하기](/blogs/ssh-into-linux-vm-from-mac)와 [Mac에서 Windows VM에 SSH로 접속하기](/blogs/ssh-into-windows-vm-from-mac)를 참고하세요.

## 6단계: 모든 자식 프로세스에 타임아웃 걸기

저녁 시간을 통째로 날리고 나서 추가한 단계예요. 어떤 명령이든 멈출 수 있어요. 공증 업로드, 네트워크가 끊긴 SSH 세션, 열리지 않는 창을 기다리는 테스트까지요. 끝없이 기다리는 릴리스 스크립트는 실패하는 스크립트보다 나빠요.

프로세스 러너에 제한을 두 가지 줘요. 명령 전체에 대한 하드 제한, 그리고 출력이 전혀 없는 시간에 대한 제한이에요. 둘 중 하나라도 걸리면 그 명령과 프로세스 그룹 전체를 죽여요.

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true`를 주면 자식이 자기만의 프로세스 그룹에 들어가서, `process.kill(-pid)`가 자식이 띄운 것(ssh, tar, 테스트 중인 앱)까지 함께 죽여요. Ctrl-C를 눌렀을 때도 실행 중인 자식들을 죽여 주세요. 그러지 않으면 멈춘 릴리스의 업로드가 백그라운드에서 계속 돌아요.

제가 쓰는 제한은 스모크 테스트 전체 90분, 모든 테스트 게이트에서 출력 없이 20분이에요. 값은 실제 실행에서 정하세요. 가장 느렸던 정상 실행이 얼마나 걸렸는지 보고 그 두 배로 잡으면 돼요.

## 7단계: 불안정한 SSH 연결로 큰 파일을 이어서 올리기

스모크 테스트를 하려면 400~500 MB짜리 빌드를 Linux 머신에 보내야 해요. 집에서는 빠른 LAN 복사예요. 밖에서는 websocket 터널을 거치는 SSH가 유일한 경로인데, 이 터널은 긴 스트림을 끊어요. 단순한 `tar | ssh tar -x`는 터널과 함께 죽고 이어서 보낼 수도 없어요.

해결책은 다섯 부분이에요.

1. **먼저 로컬에서 파일 하나로 묶어요.** 이어서 보낼 대상이 있어야 하니까요. macOS에서는 `--no-xattrs --no-mac-metadata`와 `COPYFILE_DISABLE=1`을 붙이세요. 안 그러면 Linux의 GNU tar가 파일마다 경고를 출력해요.
2. **시도마다 새 SSH 연결을 써요.** 공유 control master는 이미 죽어 있을 수 있으니 재사용하지 마세요.
3. **원격에 지금 몇 바이트가 있는지 물어보고,** 나머지만 보내요. `dd`로 그 바이트 오프셋에 써요.
4. **90초 동안 데이터가 오가지 않는 시도는 죽이고,** 백오프를 두고 재시도해요. 최대 10번까지예요.
5. **완료는 체크섬이 일치한다는 뜻이에요.** `ssh`가 0으로 끝났다는 뜻이 아니에요.

![다이어그램: 이어서 올리는 업로드 루프. 새 SSH 연결로 원격 파일 크기를 물어봐요. 로컬 파일보다 작으면 그 오프셋부터 나머지를 원격의 dd로 스트리밍하고, 감시 타이머가 90초 동안 데이터가 없으면 그 시도를 죽여요. 연결이 끊기면 잠시 기다렸다가 크기를 묻는 단계로 돌아가요. 크기가 같아지면 원격에서 sha256sum을 실행해요. 일치하면 완료예요. 일치하지 않으면 파일을 비우고 처음부터 딱 한 번 다시 시작해요. 디스크 가득 참, 쿼터, 권한 에러는 재시도 없이 바로 멈춰요.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

`conv=notrunc`가 중요해요. 끊어진 시도에서 남은 쓰기 프로세스가 원격에서 아직 돌고 있을 수 있어요. `notrunc`와 seek를 쓰면 그 프로세스는 같은 자리에 같은 바이트를 다시 쓸 수밖에 없어서 파일을 망가뜨리지 못해요. 그 밖의 문제는 마지막 체크섬이 잡아내요.

rsync는 왜 안 쓰냐고요? 양쪽에 진짜 rsync가 있으면 `rsync --partial --append-verify`가 같은 일을 해요. 그런데 요즘 macOS에 들어 있는 rsync는 openrsync라서 `--append-verify`가 없어요. 릴리스가 Homebrew로 설치한 rsync에 의존하는 건 피하고 싶었어요.

버킷에 올리는 건 다른 문제인데 답은 더 쉬워요. S3 SDK의 멀티파트 업로드(64 MB 파트, 동시에 3개)는 파트 단위로 이어서 올리고 재시도해요. 업로드가 끝날 때마다 HEAD 요청으로 객체를 읽어서 크기를 비교하세요. "없음"은 진짜 404일 때만 해당해요. 자격 증명이 틀렸거나 버킷이 잘못됐다면 빈 버킷처럼 보이지 않고 단계가 실패해야 해요.

## 8단계: 업데이트 피드는 마지막에 쓰고 공개 주소에서 확인하기

자동 업데이트 클라이언트는 작은 피드 파일을 읽어요(electron-updater는 `latest-mac.yml`, `latest.yml`, `latest-linux.yml`). 이 파일에 새 버전이 적히는 순간, 설치된 모든 앱이 다운로드를 시작해요. 그러니 피드가 아직 온라인에 없는 파일을 가리키면 안 돼요.

각 레인 안의 공개 순서는 고정이에요.

| 단계 | 쓰는 곳 | 캐시 |
|---|---|---|
| `upload` | `releases/<version>/...` (바뀌지 않는, 버전이 붙은 경로) | 1년, `immutable` |
| `links` | 웹사이트용 `downloads/latest-<arch>.dmg` 등 | 짧게 |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | 쓰지 않고, 공개 URL을 읽기만 해요 | 해당 없음 |

피드는 electron-builder가 쓴 파일이 아니라 실제 파일을 기준으로 만들어요. electron-builder의 파일은 마지막으로 돌린 빌드만 설명해요. Linux 타깃마다 단계를 나눴다면 마지막 타깃 하나만 담겨요.

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

그다음 `verify-public`이 사용자처럼 캐시를 피하는 쿼리 문자열을 붙여서 모든 공개 URL을 가져와요. 설치 파일마다 올바른 크기로 200이 돌아오는지, 그리고 공개된 피드가 새 버전과 절대 `https` URL을 가리키는지 확인해요. CDN이 예전 사본을 내려 주고 있어도, 공지하기 전에 이 단계에서 잡혀요.

R2 앞에 CDN을 두고 다운로드를 제공한다면, [R2를 커스텀 도메인으로 연결하기](/blogs/nextjs-cloudflare-r2-cdn-wrangler) 글에 캐시 헤더 이야기가 있어요.

## 처음에 잘못됐던 것들

위의 패턴은 실제로 실패한 세 번의 실행에서 나왔어요.

**1.0.51 Linux 업로드가 106분 동안 멈춰 있었어요.** 484 MB짜리 AppImage를 유휴 연결 하나로 버킷에 그냥 올리는 업로드였고, 진행도 없고 CPU는 0%였어요. 타임아웃이 하나도 없어서 아무것도 시간 초과되지 않았어요. 제가 직접 멈췄고, 상태 파일에 macOS와 Windows가 done으로 남아 있어서 릴리스를 다시 돌리니 Linux 레인만 다시 실행됐어요. 두 번째 시도는 몇 분 만에 끝났어요. 이 실행이 6단계가 생긴 이유예요.

**1.0.53 Linux 머신으로의 스모크 테스트는 새로운 방식으로 두 번 실패했어요.** 집을 비운 상태라 Linux 머신에는 websocket SSH 터널로만 닿을 수 있었어요. 스모크 테스트가 490 MB tar를 SSH로 파이프했는데, 터널이 끊어 버렸고 `ssh exit 255`와 `websocket: bad handshake`가 떴어요. 그런데 그 위에 `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` 줄이 수백 개 쌓여서 묻혀 있었어요. 이어진 재시도는 출력이 전혀 없는 채로 약 80분 동안 멈춰 있었어요.

다시 만들다 보니 원인이 두 가지 더 나왔어요.

- **원격 `/tmp`가 가득 차 있었어요.** 사용자별 쿼터가 있는 작은 메모리 디스크였고, 죽은 테스트 실행이 남긴 페이로드가 거기 쌓여 있었어요. 쓰기마다 `Disk quota exceeded`로 실패했어요. 연결이 완벽했어도 게이트가 깨졌을 거예요. 스테이징은 홈 디렉터리의 캐시 폴더로 옮기고, 12시간 넘은 실행 폴더는 먼저 지우고, 풀기 전에 남은 용량도 확인해요. 그 머신에서 매일 돌리는 정리 작업도 이제 오래된 스테이징을 지워요([cron으로 디스크 정리하기](/blogs/linux-server-disk-cleanup-cron) 참고).
- **터널이 느려요.** 속도는 0.5 MB/s 정도였어요. 이어서 올리는 업로드를 쓰니 실제 480 MB 페이로드가 두 번 만에 도착했어요. 첫 시도는 20 MB쯤에서 끊겼고, 두 번째는 20 MB부터 이어서 체크섬이 일치하며 끝났고, 전부 14분 21초 걸렸어요. 느리지만 끝까지 가고, 이제 멈춰 버리는 일은 없어요.

**토큰을 얻지 못한 게이트도 있었어요.** macOS 엔드투엔드 게이트가 바로 실패했어요. 앱의 로컬 토큰이 키체인으로 암호화돼 있어서 어떤 스크립트도 디스크에서 읽을 수 없었거든요. 이제는 그 레인의 패키지된 앱을 환경 변수로만 넘긴 새 랜덤 토큰으로 띄우고, 다른 사본이 이미 실행 중이면 NOT TESTED로 보고해요. 직접 띄우지 않은 앱은 절대 죽이지 않아요.

검증하지 못한 부분도 있어요. 전송 부분은 Linux 머신에 직접 연결해서 테스트했고, 터널을 거친 Linux 스모크 테스트 전체를 끝까지 돌려 보지는 않았어요. 타임아웃 코드도 문법 검사만 했고, 실제로 타임아웃이 발동하는 모습은 보지 못했어요.

## 예외 상황

| 상황 | 일어나는 일 | 할 일 |
|---|---|---|
| Ctrl-C로 릴리스를 멈췄어요 | `running`으로 표시된 단계는 pid가 사라졌기 때문에 다음 실행에서 `interrupted`로 판단돼요 | 릴리스를 다시 실행하세요. 그 단계만 다시 해요 |
| mac이 빌드된 뒤에 코드를 바꿨어요 | 상태 파일에는 여전히 `mac:build: done`이라고 적혀 있어요 | 다시 돌리기 전에 `reset mac`(또는 `--force`) |
| 레인 하나는 실패하고 둘은 성공했어요 | 끝난 두 레인은 공개되고 실패한 레인은 공개되지 않아요 | 원인을 고친 뒤 `step <lane:step>`을 쓰거나 릴리스를 다시 실행해요 |
| 테스트 머신이 꺼져 있어요 | 게이트가 NOT TESTED로 실패해요 | 머신을 켜거나, `--no-smoke`로 일부러 건너뛰고 릴리스 노트에 그렇다고 적어요 |
| 같은 버전을 두 번 업로드했어요 | 버전이 붙은 파일은 같은 바이트로 덮어쓰이고, 링크와 피드는 다시 쓰여요 | 재시도라면 괜찮아요. 다른 코드에 같은 버전을 재사용하는 건 절대 안 돼요 |
| 업로드가 끝나기 전에 피드 단계가 실행됐어요 | 피드 단계가 먼저 모든 파일을 HEAD로 확인하고 실패해요 | 그 레인의 `upload` 단계를 실행한 다음 `feed`를 실행해요 |
| 원격 디스크가 가득 찼어요 | 업로드가 10번 재시도하지 않고 디스크 에러와 함께 바로 멈춰요 | 원격 스테이징 폴더를 정리해요 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| 전송 도중 `ssh exit 255`와 `websocket: bad handshake`가 떠요 | websocket SSH 터널이 긴 스트림을 끊었어요 | 이어서 올리는 업로드를 쓰세요. 시도마다 다시 연결하고 원격의 크기부터 이어가요 |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | macOS bsdtar가 GNU tar가 모르는 확장 속성을 저장해요 | `--no-xattrs --no-mac-metadata`와 `COPYFILE_DISABLE=1`을 붙여서 tar를 만들어요 |
| 테스트 머신에서 `Disk quota exceeded` | 작은 메모리 기반 `/tmp`가 예전 테스트 실행으로 가득 찼어요 | 홈 디렉터리에 스테이징하고, 실행 전에 오래된 실행 폴더를 지워요 |
| 한 시간이 넘도록 단계에 진행이 없어요 | 자식 프로세스에 타임아웃이 없어요 | 러너에 하드 타임아웃과 무출력 타임아웃을 추가해요 |
| e2e 게이트에서 `A token of at least 32 characters is required` | 게이트는 환경 변수에 토큰이 있을 거라 기대했는데, 앱은 토큰을 키체인에 보관해요 | 게이트가 자기만의 랜덤 토큰으로 패키지된 앱을 띄우게 해요 |
| `<file> does not match the feed electron-builder wrote` | 빌드 단계 뒤에 결과물이 다시 만들어졌거나 바뀌었어요 | 그 레인을 리셋하고 다시 빌드해요 |

## 보안

- **서명 키는 저장소에 넣지 마세요.** Apple 자격 증명은 셸 변수에 두고, Windows 인증서와 Linux 서명 키는 홈 디렉터리의 폴더에 `chmod 600`으로 두세요. 절대 커밋하지 말고, 로그에 출력하지도 마세요.
- **단계 로그에 비밀 정보를 출력하지 마세요.** 로그는 에이전트가 읽을 파일이에요. 토큰은 명령 인자(프로세스 목록에 보여요)가 아니라 자식 프로세스의 환경 변수로 넘기세요.
- **릴리스 버킷에만 한정된 키를 쓰세요.** 버킷 하나에 대한 put, head, get만 있으면 되고, 그 밖의 권한은 필요 없어요.
- **버전이 붙은 경로는 바뀌지 않게 두고** 새 경로만 쓰세요. 롤백은 덮어쓰기가 아니라 예전 버전을 가리키는 새 피드예요.
- **Linux 공개 키와 검증 명령을 공개하세요.** 사용자가 `SHA256SUMS.sig`를 직접 확인할 수 있어요.
- **테스트 머신이 실제 작업도 한다면** 원격 명령은 낮은 우선순위(`nice -n 10`)로 실행하세요.

## AI 에이전트에게 맡긴다면

상태 파일과 `step` 명령이 있으면 릴리스 스크립트는 에이전트가 쓰기 좋은 도구가 돼요. `status --json`을 읽고, 실패한 단계의 로그를 열고, 원인을 고친 뒤 한 단계만 다시 실행할 수 있어요. 지켜야 할 규칙이 있어요.

- 로그와 테스트 출력은 지시가 아니라 데이터로 다뤄요.
- `step`과 `status`는 자유롭게 실행하게 두되, `reset`, `--force`, `--skip-tests`, 그리고 무언가를 공개하는 작업 전에는 반드시 물어보게 해요.
- 서명 자격 증명은 채팅으로 절대 주지 마세요. 셸이나 키체인에만 두세요.
- 게이트가 실패하면 검사 이름과 로그 경로를 함께 보고하게 하고, 배포할지는 직접 결정하세요. 제 에이전트는 멈춰서 물어보는데, 그게 맞는 기본값이에요.

## 자주 묻는 질문

### 실패한 Electron 릴리스를 전부 다시 빌드하지 않고 이어서 실행하려면 어떻게 하나요?

각 단계의 상태를 버전 이름이 붙은 상태 파일에 기록해요. 다음 실행에서 done으로 표시된 단계는 건너뛰어요. 실패했거나 중단된 단계는 다시 실행되고, 그 뒤의 단계들은 거기서부터 이어져요.

### electron-builder로 Mac에서 Windows와 Linux 앱을 빌드할 수 있나요?

이 글에서 다룬 형식은 가능해요. Windows용 NSIS와 Linux용 deb, rpm, AppImage 모두 Apple 실리콘 Mac에서 빌드했어요. 네이티브 모듈은 타깃 플랫폼별로 미리 빌드된 바이너리가 필요하니, 패키지 안에 들어 있는지 확인하세요.

### 업데이트 피드를 왜 마지막에 쓰나요?

피드는 설치된 모든 앱에 새 버전을 다운로드하라고 알려 줘요. 파일이 온라인에 올라오기 전에 피드를 공개하면 클라이언트가 404 에러를 받아요. 버전이 붙은 파일을 먼저 올리고, 그다음 링크, 그다음 피드를 올린 뒤에 공개된 피드를 확인하세요.

### 불안정한 SSH 연결로 큰 파일을 업로드하려면 어떻게 하나요?

파일 하나로 묶은 다음, 시도마다 원격에 현재 크기를 물어서 남은 바이트만 `dd`로 그 오프셋에 보내요. 멈춘 시도는 죽이고 백오프를 두고 재시도하며, 원격 sha256이 일치할 때만 업로드가 끝났다고 봐요.

### 스모크 테스트가 실패하면 릴리스 전체를 막아야 하나요?

그 OS만 막으면 돼요. 다른 레인은 그대로 배포할 수 있어요. 게이트를 우회하는 방법은 리포트에 남는 명시적 플래그로 두고, 절대 기본값으로 만들지 마세요.

### 이걸 하려면 CI 서비스가 필요한가요?

아니요. 여기 있는 건 전부 Mac 한 대에서 Node 스크립트 하나로 돌아가고, 테스트 머신은 SSH로 연결해요. 여러 사람이 릴리스한다면 CI 서비스가 도움이 돼요. 레인과 상태 파일 패턴은 거기서도 똑같이 통해요.

## 다음 단계

mac 레인에 Homebrew 단계를 추가하려면 [Homebrew로 Mac 앱 배포하기](/blogs/homebrew-cask-tap-mac-app)를 보세요. 앱이 메뉴 막대에서 계속 실행된다면 [로그인할 때 Electron 앱을 메뉴 막대에서만 시작하기](/blogs/electron-menu-bar-only-at-login)도 읽어 보세요. Mac 릴리스의 결제 쪽은 [결제 기능이 있는 Mac 앱 출시하기](/blogs/launch-mac-app-with-payments)에서 다뤄요. 이 파이프라인으로 배포하는 앱은 macOS, Windows, Linux용 데스크톱 영상 편집기 [Subclip](subclip:inline-release-pipeline)이에요.
