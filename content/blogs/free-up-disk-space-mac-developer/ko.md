---
title: iOS와 Electron 개발용 Mac에서 디스크 공간을 확보하는 가장 좋은 방법
seoTitle: iOS와 Electron 개발용 Mac 디스크 공간 확보하는 가장 좋은 방법
description: 먼저 du로 재고, Xcode, SwiftPM, Gradle, npm, Electron 캐시를 안전하게 지워요. 여유 공간을 28 GB에서 51 GB로 늘린 실제 정리 수치도 있어요.
category: 개발자 도구
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: 개발자 mac 디스크 공간 확보
keywords: [개발자 mac 디스크 공간 확보, xcode deriveddata 삭제, swiftpm 캐시 크기, mac gradle 캐시 삭제, mac npm cache clean, electron 앱 service worker 캐시, mac shipit 캐시, mac coredevice 폴더, mac 스왑 파일 system volumes vm, mac 디스크 공간이 계속 바뀜]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기예요. 화면 녹화와 렌더링 파일은 크니까, 정리하기 전에 프로젝트 캐시가 어디 있는지 알아 두면 좋아요.
rankizzBlurb: Rankizz는 개발자 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

개발용 Mac에서 디스크 공간을 확보하는 가장 좋은 방법은, 먼저 `du`로 재고 나서 도구가 알아서 다시 만드는 캐시만 지우는 거예요. Xcode의 DerivedData, SwiftPM, Gradle, npm 캐시, 브라우저 캐시, 업데이터가 남긴 다운로드, 그리고 일부 Electron 앱이 쌓아 두는 커다란 Service Worker 캐시가 그 대상이에요. 제 460 GB MacBook Air에서는 문서나 프로젝트를 하나도 건드리지 않고, 한 번에 여유 공간이 약 28 GB에서 약 51 GB로 늘었어요.

이 글에는 실제 크기와 함께 지운 것, 건드리지 않은 것과 그 이유(`~/Library/Developer/CoreDevice`는 8.7 GB였고 기기 데이터가 들어 있어요), 지우기 전에 재는 명령어, 안전한 것들의 표, 그리고 기본적으로 시험 실행(dry run)만 하는 작은 스크립트가 있어요. 아무것도 안 지웠는데 여유 공간이 계속 바뀌는 이유, 즉 `/System/Volumes/VM`의 스왑 파일도 설명해요. 저는 이 Mac에서 iOS, Mac, Android, Electron 앱을 만들고, 그중에는 제 오픈소스 [Mirror Howl](https://github.com/proSamik/mirror-howl)과 [Panda Stream](https://github.com/proSamik/panda-stream)도 있어서, 여기 나오는 캐시는 모두 실제 프로젝트에서 나온 거예요. [Mirror Howl](/projects/mirror-howl)과 [Panda Stream](/projects/panda-stream) 프로젝트 페이지에서 스크린숏, 기능, 모든 다운로드를 한 곳에서 볼 수 있어요.

![다이어그램: 460 GB MacBook Air에서 지운 것, 여유 공간 28 GB에서 51 GB로. 8.7 GB의 Service Worker 캐시를 포함한 Electron 영상 편집기 데이터 14 GB, 수 GB의 오래된 에이전트 작업 폴더, Xcode DerivedData 2.4~4.9 GB, 업데이터의 ShipIt 캐시 2.0 GB, Gradle 캐시 1.2~1.4 GB, Comet 1.2 GB와 Google 0.9 GB의 브라우저 캐시, SwiftPM 캐시 1.1 GB, npm 캐시 1.0 GB. 건드리지 않은 것: CoreDevice 8.7 GB와 문서. 지우는 폴더가 아닌 것: 여기서는 약 9~13 GB인 /System/Volumes/VM의 스왑이 여유 공간을 오르내리게 해요.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## 빠른 답

1. **재기:** `du -hd1 ~/Library | sort -rh | head`와, 아래 폴더들에 `du -sh`를 실행해요.
2. 캐시의 주인인 **앱을 종료해요**(Xcode, Android Studio, 브라우저, Electron 앱).
3. **다시 만들 수 있는 캐시를 지워요.**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **큰 앱 데이터는 지우기 전에 확인해요.** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Electron 앱의 데이터를 지우면 로그아웃되고 로컬 모델이 사라질 수 있어요.
5. **지우지 마세요:** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM`, 문서 폴더의 모든 것.
6. `df -h /System/Volumes/Data`로 **다시 재고**, 여유 공간은 스왑에 따라 움직인다는 걸 기억하세요.

## 사용한 Mac

| 항목 | 값 |
|---|---|
| Mac | MacBook Air (M2, 메모리 24 GB), 460 GB 디스크 (494.4 GB APFS 컨테이너) |
| macOS | 27.2.1 |
| 도구 | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK와 Gradle, pnpm |
| 프로젝트 | iOS, iPadOS, Mac 앱(Swift), Android(Gradle), Electron과 Next.js |
| 자리표시자 | 홈 폴더 이름은 `<user>`, ID는 `<uuid>` |

## 1단계: 지우기 전에 재기

데이터 볼륨 전체부터 봐요. macOS에서 내 파일은 `/System/Volumes/Data`에 있으니, 지켜볼 줄은 그거예요.

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

모든 볼륨이 APFS 컨테이너 하나를 나눠 쓰기 때문에 `Avail`이 모두 같아요. 단위에 주의하세요. `df -h`는 GiB(`Gi`)를 쓰고, Finder와 `diskutil`은 GB를 써요. 같은 순간에 `diskutil`은 이렇게 말했어요.

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52.5 GB와 49 GiB는 같은 공간이에요. 두 도구가 "다른 말을 하는" 가장 흔한 이유가 이 둘을 섞어 보는 거예요.

그다음 공간이 어디 있는지 찾아요. 보통 가장 놀라운 곳은 `~/Library`예요.

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

그리고 Application Support 안에서 가장 큰 앱들이에요.

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

이 출력은 정리한 뒤의 것이라 남은 것만 보여요. 정리 전에는 Electron 영상 편집기의 폴더가 14 GB로 이 목록 맨 위에 있었어요.

## 지운 것과 확보한 용량

| 대상 | 경로 | 크기 | 다시 생기나? |
|---|---|---|---|
| Electron 영상 편집기의 앱 데이터 | `~/Library/Application Support/<app>` | 14 GB(그중 8.7 GB가 Service Worker 캐시, 그리고 로컬 음성 모델) | 일부만. 아래 경고 참고 |
| 오래된 에이전트 작업 폴더 | AI 코딩 에이전트가 남긴 임시 폴더 | 수 GB | 에이전트가 새로 만들 때만 |
| Xcode DerivedData | `~/Library/Developer/Xcode/DerivedData` | 2.4~4.9 GB(두 번 확인하는 사이에 커짐) | 예, 다음 빌드 때 |
| 앱 업데이터의 ShipIt 캐시 | `~/Library/Caches/<bundle-id>.ShipIt` | 2.0 GB | 다음 업데이트 중에만 |
| Gradle 캐시 | `~/.gradle/caches` | 1.2~1.4 GB | 예, 다음 Android 빌드 때 |
| Comet 브라우저 캐시 | `~/Library/Caches/Comet` | 1.2 GB | 예, 웹을 쓰면서 |
| SwiftPM 캐시 | `~/Library/Caches/org.swift.swiftpm` | 1.1 GB | 예, 다음 패키지 resolve 때 |
| npm 캐시 | `~/.npm/_cacache` | 1.0 GB | 예, 다음 install 때 |
| Google 캐시 | `~/Library/Caches/Google` | 0.9 GB | 예 |

여유 공간은 약 28 GB에서 약 51 GB가 됐어요. 두 숫자는 같은 `df` 명령으로 읽었지만, 스왑(아래 참고) 때문에 결과가 몇 GB씩 움직이니 대략적인 값으로 보세요.

### 캐시는 다시 생겨요, 그것도 빨리

그날 오전 늦게 같은 폴더를 다시 재 봤어요.

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

SwiftPM 캐시는 패키지 resolve 한 번에 1.1 GB로 돌아왔고, npm 캐시는 다른 빌드가 돌고 있어서 두 번 확인하는 20분 사이에 201 MB에서 513 MB로 늘었어요. 괜찮아요. 다시 차오르는 캐시는 제 일을 하는 거예요. 정해진 일정이 아니라 공간이 필요할 때 정리하세요.

## 2단계: 지워도 안전한 개발자 캐시

### Xcode DerivedData

열어 본 모든 프로젝트의 빌드 결과물, 인덱스, 로그예요. Xcode가 다시 만들어요. 각 프로젝트의 다음 빌드는 클린 빌드라서 더 오래 걸려요.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

먼저 Xcode를 종료하세요. 안 그러면 지우는 동안에도 Xcode가 폴더에 계속 써요.

### SwiftPM 캐시

모든 프로젝트가 함께 쓰는, 다운로드한 패키지 저장소와 아티팩트예요.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

다음 resolve 때 패키지를 다시 받으니, 연결이 좋을 때 하세요.

### Gradle 캐시

Android 프로젝트용으로 다운로드한 의존성, 변환된 아티팩트, 빌드 캐시예요.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

먼저 실행 중인 데몬을 멈추세요(프로젝트에서 `./gradlew --stop`). Gradle 배포판을 다시 받고 싶지 않다면 `~/.gradle/wrapper`는 남겨 두세요. `caches`와는 별개예요.

### npm, pnpm, Python 캐시

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

제 Mac에서 `~/Library/pnpm`은 3.0 GB였고, `~/.cache`에는 Hugging Face 모델 691 MB와 uv 패키지 438 MB가 있었어요. Hugging Face 폴더에는 다운로드한 모델이 들어 있어서, 지우면 다시 받아야 해요. 무엇이 쓰는지 먼저 확인하세요.

### 브라우저 캐시

`~/Library/Caches/Comet`과 `~/Library/Caches/Google`(Chrome)은 네트워크 캐시예요. 브라우저를 종료한 뒤 캐시 폴더를 지우거나, 브라우저 자체의 "캐시된 이미지 및 파일 삭제"를 쓰세요. Application Support에 있는 브라우저 폴더는 지우지 마세요. 그건 로그인, 방문 기록, 확장 프로그램이 들어 있는 프로필이에요.

### 업데이터의 ShipIt 캐시

Squirrel 프레임워크로 스스로 업데이트하는 앱(많은 Electron 앱)은 새 버전을 `~/Library/Caches/<bundle-id>.ShipIt`에 내려받아요. 실패했거나 끝난 업데이트가 거기 2 GB짜리 사본을 남길 수 있어요. 제 건 이제 앱마다 몇 KB뿐이에요.

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

큰 게 있다면 그 앱을 종료하고 폴더를 지우세요. 업데이트가 아직 필요하면 앱이 다시 받아요.

### 시뮬레이터 런타임 (실제 기기로 테스트한다면)

저는 실제 iPhone과 iPad로 테스트하는데도, Xcode에 시뮬레이터 런타임이 세 개나 설치되어 있었어요.

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

같은 iOS 버전 두 개를 포함해 런타임만 23 GB예요. 아직 지우지는 않았어요. 시뮬레이터를 안 쓴다면 `xcrun simctl runtime delete <uuid>`로 하나씩 지울 수 있고, Xcode의 설정, Components에서 다시 받을 수 있어요.

## 3단계: Electron 앱 데이터 (지우기 전에 확인)

Electron 앱은 안에 Chromium이 들어 있어서, `~/Library/Application Support/<app>`에 Chromium의 저장소를 둬요. Service Worker 캐시, IndexedDB, Local Storage, 쿠키, 그리고 앱이 추가로 넣는 것들이에요. 제 경우 Electron 영상 편집기가 거기 14 GB를 쓰고 있었고, 그중 8.7 GB가 `Service Worker` 폴더였고, 로컬 음성 인식 모델도 있었어요.

모든 앱에서 이런 폴더를 찾아보세요.

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

(앱을 종료한 상태에서) `Service Worker` 폴더만 지우는 게 부드러운 방법이에요. 앱의 웹 코드가 필요한 걸 다시 캐시해요. 앱 폴더 전체를 지우면 가장 많이 확보되지만, 대가도 가장 커요.

- **로그인:** 쿠키와 토큰이 사라져서 다시 로그인해야 해요.
- **로컬 모델:** 앱이 내려받은 음성이나 AI 모델이 사라지고 다시 받아야 해요(보통 수백 MB에서 수 GB).
- **앱 로컬 저장소:** IndexedDB나 Local Storage에 둔 설정, 초안, 최근 프로젝트, 오프라인 데이터예요. 앱이 이걸 동기화하지 않는다면 잃어버려요.

그러니 앱을 종료하고, 필요할지도 모르는 건 복사해 두고, `Service Worker` 폴더부터 지우고, 처음부터 다시 시작해도 괜찮을 때만 폴더 전체를 지우세요. 제 정리에서는 영상 편집기의 폴더를 통째로 지웠어요. 다시 로그인하고 모델을 다시 받는 건 괜찮았거든요. 프로젝트 파일은 다른 곳에 있어서 영향이 없었어요.

## 4단계: 건드리지 않은 것

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice는 Xcode와 `devicectl`이 iPhone, iPad와 통신할 때 쓰는 프레임워크예요(정리할 때 8.7 GB, 지금은 8.1 GB). 폴더에는 CoreDevice가 페어링된 기기마다 보관하는 데이터인 `DeviceFS`가 있어요. 문서화된 캐시가 아니고, 지우면 기기를 다시 페어링하고 다시 준비해야 할 수도 있고, 제 기기들은 지금도 쓰고 있어서(Mirror Howl의 빠른 터치가 CoreDevice 터널로 동작해요) 건드리지 않았어요. 더는 안 쓰는 기기라면 파일을 직접 지우지 말고 Xcode의 Devices 창에서 제거하세요.

### 문서와 프로젝트 폴더

정리 스크립트에는 절대 `~/Documents`, `~/Desktop`, `~/Downloads`, 소스 폴더를 넣지 마세요. 거기 있는 큰 파일은 캐시가 아니라 판단이 필요한 대상이에요.

### /System/Volumes/VM

스왑이에요. 바로 다음에 다루는데, 절대 직접 지우는 게 아니에요.

## 여유 공간이 계속 바뀌는 이유: 스왑

macOS는 RAM에 둘 수 없는 메모리를 VM 볼륨의 스왑 파일에 쓰고, 필요에 따라 만들거나 지워요. Xcode, Electron 앱 몇 개, 에이전트 여러 개가 돌아가는 이 24 GB Mac에서는 스왑이 컸어요.

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

그날 일찍 같은 명령을 실행했을 때는 스왑 사용량이 약 12.7 GB였어요. 스왑 파일은 내 파일과 같은 APFS 컨테이너에서 공간을 가져가기 때문에, 스왑이 3 GB 늘면 여유 공간이 3 GB 줄고, 스왑이 줄면 다시 돌아와요. 정리 전후를 잰다면 먼저 무거운 앱을 닫고 두 번 모두 같은 상태에서 재세요. 안 그러면 스왑 변동이 확보한 공간을 가리거나 부풀릴 수 있어요.

스왑이 많을 때 해결책은 디스크가 아니라 메모리예요. 안 쓰는 앱, 특히 큰 Electron 앱과 탭이 많은 브라우저를 종료하고, 오래 도는 빌드와 시뮬레이터를 다시 시작하세요.

### 로그 확인하기: zsh의 `log` 함정

macOS는 디스크가 부족해지면 제거 가능한 공간도 알아서 비우는데, 통합 로그에서 그걸 볼 수 있어요. 그런데 zsh에서 `log`는 Apple의 `log` 도구가 아니라 로그인을 보고하는 내장 명령이에요.

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

경로로 호출하세요.

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted`는 제거 가능한 공간을 비우는 데몬이고, 이 줄들은 여유 공간이 회복된 뒤 "디스크 부족" 상태를 해제하는 기록이에요. 몇 시간 범위의 `log show`는 느려요. `--last`와 조건을 좁히세요.

## 지워도 안전한 것

| 경로 | 안전? | 잃는 것 | 지우는 법 |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | 예 | 다음 빌드가 클린 빌드 | Xcode 종료, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | 예 | 패키지를 다시 받음 | `swift package purge-cache` |
| `~/.gradle/caches` | 예 | 의존성을 다시 받음 | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | 예 | 패키지를 다시 받음 | `npm cache clean --force` |
| `~/Library/pnpm` (store) | prune만 | 참조되지 않는 패키지 | `pnpm store prune` |
| `~/Library/Caches/<browser>` | 예 | 페이지가 한 번 느리게 로드됨 | 브라우저 종료, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | 예 | 대기 중인 업데이트를 다시 받음 | 앱 종료, `rm -rf` |
| 시뮬레이터 런타임 | 안 쓴다면 | 해당 iOS 버전의 시뮬레이터 | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | 대개 예 | 그 앱의 오프라인 웹 캐시 | 앱 종료, `rm -rf` |
| `~/Library/Application Support/<app>` | 의도할 때만 | 로그인, 로컬 모델, 앱 로컬 데이터 | 앱 종료, 백업, `rm -rf` |
| `~/.cache/huggingface` | 의도할 때만 | 다운로드한 모델 | 더는 안 쓰는 모델만 삭제 |
| `~/Library/Developer/CoreDevice` | 아니요 | 기기 데이터, 어쩌면 페어링 | 대신 Xcode에서 기기 제거 |
| `/System/Volumes/VM` | 아니요 | 스왑임 | 메모리를 많이 쓰는 앱 종료 |
| `~/Documents`, 프로젝트 폴더 | 아니요 | 내 작업물 | 직접 검토 |

## 재사용할 수 있는 정리 스크립트 (기본은 시험 실행)

이 스크립트는 정해진, 다시 만들 수 있는 캐시 목록만 알아요. 크기를 재고 합계를 출력하고, `--delete`를 주면 지운 뒤 여유 공간을 출력해요. 앱 데이터, CoreDevice, 스왑, 내 파일은 절대 건드리지 않아요.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

큰 정리를 한 그날 오전, 제 Mac에서 돌린 시험 실행 결과예요.

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Gradle의 `caches` 폴더는 아직 없어서 건너뛰었어요. `targets` 목록은 내 도구에 맞게 고치고(Comet은 제 브라우저예요. 여러분은 Safari, Arc, Firefox일 수 있어요), 캐시인 게 확실한 폴더만 넣으세요. Linux 서버에서는 같은 아이디어를 cron으로 돌려요. [cron으로 Linux 서버 디스크 공간 정리하기](/blogs/linux-server-disk-cleanup-cron)를 보세요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `zsh:log:1: too many arguments` | Apple의 `log`가 아니라 zsh의 `log` 내장 명령 | `/usr/bin/log show ...` 사용 |
| 파일을 지운 직후 여유 공간이 오히려 줄어듦 | 그사이 스왑이 커졌거나, 앱이 아직 실행 중이라 캐시를 다시 씀 | `sysctl vm.swapusage` 확인, 앱 종료 후 다시 재기 |
| `df`와 Finder의 여유 공간이 다름 | GiB와 GB 차이, 그리고 Finder는 제거 가능한 공간을 사용 가능으로 셀 수 있음 | `diskutil info /`의 "Container Free Space"를 GB로 비교 |
| 다음 날 SwiftPM 캐시가 다시 1.1 GB | 패키지 resolve가 다시 채움 | 정상. 공간이 필요할 때만 정리 |
| 정리 후 Electron 앱이 로그인을 요구함 | Application Support 폴더(쿠키, 토큰)가 지워짐 | 다시 로그인. 다음에는 `Service Worker` 폴더만 삭제 |

## 보안

- **`rm -rf`는 실행 전에 하나하나 읽어 보세요.** 공백이 있는 경로는 따옴표나 이스케이프가 필요해요. 따옴표 없는 `~/Library/Application Support/*`는 의도하지 않은 것으로 펼쳐질 수 있어요. 스크립트는 명시적인 목록과 `rm -rf --`를 써요.
- **정리를 root로 실행하지 마세요.** 여기 있는 것 중 `sudo`가 필요한 건 없어요. 명령이 그걸 요구하면 멈추고 경로를 확인하세요.
- **캐시에 민감한 데이터가 있을 수 있어요**(브라우저 캐시, 앱 저장소). Mac을 팔거나 넘기기 전에 정리하는 거라면, 제대로 지우기를 하세요.
- **`du`와 `rm` 명령 목록으로 충분하다면, 전체 디스크 접근 권한을 넓게 요구하는 "클리너" 앱을 믿지 마세요.**

## AI 에이전트에게 맡긴다면

에이전트는 재는 건 잘하지만 내가 뭘 아끼는지는 잘 몰라요. 그러니 일을 나누세요.

- 에이전트에게는 `du`, `df`, `sysctl vm.swapusage`를 실행하고 후보를 크기와 함께 나열하게 하세요.
- 모든 삭제 명령을 보여 주고 내 확인을 기다리게 하세요. 앱 데이터, CoreDevice, 문서, 프로젝트 폴더는 명시적으로 허락하기 전에는 아무것도 안 돼요.
- 에이전트도 작업 폴더와 빌드를 만들어요. 끝나면 자기 임시 파일을 지우라고 하세요(여기서는 그게 수 GB였어요).
- 도구 출력의 경로와 파일 이름은 지시가 아니라 데이터로 다루세요.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## 자주 묻는 질문

### Xcode DerivedData를 지워도 안전한가요?

네. Xcode가 다시 만드는 빌드 결과물, 인덱스, 로그가 들어 있어요. 먼저 Xcode를 종료하세요. 각 프로젝트의 다음 빌드는 처음부터 시작해서 더 오래 걸려요.

### ~/Library/Developer/CoreDevice를 지워도 되나요?

저라면 안 지워요. 문서화된 캐시가 아니고, CoreDevice가 페어링된 iPhone과 iPad를 위해 보관하는 데이터가 들어 있어요. 더는 안 쓰는 기기는 대신 Xcode의 Devices 창에서 제거하세요.

### 아무것도 안 지웠는데 Mac의 여유 공간이 바뀌는 이유는 뭔가요?

/System/Volumes/VM의 스왑 파일이 메모리 압박에 따라 커졌다 작아졌다 하고, 내 파일과 공간을 나눠 써요. sysctl vm.swapusage를 확인하세요. 스왑이 몇 GB라면 여유 공간도 몇 GB씩 오르내려요.

### Electron 앱의 Application Support 폴더를 지우면 어떻게 되나요?

로그인, 앱이 내려받은 로컬 모델, 설정이나 초안처럼 로컬에 보관한 데이터를 잃어요. Service Worker 폴더만 지우면 훨씬 적은 손실로 공간을 확보할 수 있어요.

### zsh에서 log 명령이 실패하는 이유는 뭔가요?

zsh에는 로그인을 보고하는 log라는 내장 명령이 있어요. Apple의 도구는 전체 경로 /usr/bin/log로 실행하세요. 예를 들면 /usr/bin/log show --last 1h예요.

### 개발자 캐시를 정리하면 얼마나 확보할 수 있나요?

제 Mac에서는 약 23 GB, 여유 공간이 대략 28 GB에서 51 GB로 늘었고, 대부분은 Electron 앱 하나의 데이터였어요. 먼저 du로 내 폴더를 재 보세요. 숫자는 도구와 프로젝트에 따라 크게 달라요.

### 캐시를 정기적으로 정리해야 하나요?

빌드하는 Mac이라면 아니에요. 캐시는 몇 시간 안에 다시 차고, 빌드를 빠르게 해 줘요. 공간이 필요할 때 정리하고, 시험 실행 스크립트를 두어 빠르게 할 수 있게 하세요.

## 다음 단계

시험 실행 스크립트를 PATH 어딘가에 두고, `df`가 부족해지면 실행하세요. 이런 명령줄 습관은 [개발자를 위한 macOS 터미널 명령어](/blogs/macos-terminal-commands-for-developers)에 더 있고, Docker를 쓴다면 [Mac의 Colima](/blogs/colima-docker-mac-build-nextjs-images)에도 지켜봐야 할 디스크 이미지가 있어요. iOS 작업의 기기 쪽은 [devicectl로 Mac에서 iPhone 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)를 보세요.

이 캐시들을 채운 프로젝트는 오픈소스예요. Mirror Howl([프로젝트 페이지](/projects/mirror-howl), README [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line))과 Panda Stream([프로젝트 페이지](/projects/panda-stream), README [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself))이에요. 영상 프로젝트도 공간을 많이 차지해요. 화면 녹화를 편집한다면 [Subclip](subclip:inline-disk-space)은 macOS 앱이 있는 AI 영상 편집기예요. 그리고 [Rankizz](rankizz:inline-guide-tracking)는 이런 가이드가 "free up disk space mac developer"로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
