---
title: 대용량 영상 프로젝트를 다시 업로드하지 않고 동기화하는 방법(콘텐츠 해시 중복 제거)
seoTitle: 영상 프로젝트를 재업로드 없이 동기화하는 방법
description: 미디어 파일은 SHA-256 기준으로 한 번만 저장하고, push 전에 서버에 없는 파일만 물어서 올립니다. pull은 로컬 사본을 재사용하고, 바뀐 프레임 구간만 다시 렌더링해요.
category: 개발자 도구
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: 콘텐츠 해시 중복 제거 동기화
keywords: [콘텐츠 주소 지정 스토리지, sha256 파일 중복 제거, 대용량 파일 동기화 재업로드 없이, 영상 프로젝트 동기화, 해시 캐시 수정 시간 크기, 없는 파일만 업로드, 다운로드 sha256 검증, 렌더링 캐시 무효화, 프레임 구간 핑거프린트, git 같은 미디어 동기화]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip 데스크톱 AI 영상 편집기는 이 방식으로 프로젝트를 동기화하고 클라우드에서 렌더링해요. 조금 고쳐도 작은 프로젝트 파일만 다시 올라가고, 영상을 매번 다시 올릴 필요가 없어요.
rankizzBlurb: Rankizz는 이런 엔지니어링 가이드가 Google에서 순위가 오르는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

대용량 영상 프로젝트를 다시 업로드하지 않고 동기화하려면, 프로젝트를 작은 프로젝트 파일과 큰 미디어 파일로 나누세요. 미디어 파일은 계정마다 SHA-256 해시를 키로 딱 한 번만 저장해요. push 전에 해시 목록을 보내고, 서버가 없는 파일을 알려 주면 그것만 업로드해요. pull할 때는 이미 가진 파일은 건너뛰고, 다른 이름으로 가진 파일은 복사하고, 다운로드한 파일은 전부 해시로 검증해요.

이 글은 수 GB짜리 미디어를 참조하는 프로젝트를 다루는 데스크톱·모바일 앱을 만드는 개발자를 위한 가이드예요. 영상 편집기, 디자인 도구, 게임 에디터, 오디오 워크스테이션이 여기에 해당해요. 내용은 실제로 만들면서 얻은 거예요. 제가 만든 데스크톱 영상 편집기 Subclip의 프로젝트 동기화와 클라우드 렌더링이에요. 아래 프로젝트 형식은 범용이고, 코드 조각도 일부러 단순하게 줄였어요.

![다이어그램: project.json과 클립 두 개가 든 프로젝트 폴더가 "미디어 해시" 단계로 들어가요. 이 단계는 경로, 크기, 수정 시간을 키로 쓰는 캐시를 사용해요. 해셔가 SHA-256 해시 목록을 동기화 서버에 보내면, 서버는 없는 파일(예: clip-b)을 알려 줘요. 해셔는 프로젝트 파일, 작은 파일, blob 매니페스트가 들어 있는 슬림 패키지도 만들어요. push는 없는 blob만 blob 스토어에 올려요. 스토어에는 계정마다 파일당 한 부만 blobs/<sha256> 경로로 저장돼요.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## 빠른 답변

1. 작은 파일(프로젝트 JSON, 폰트, 썸네일)은 프로젝트 패키지 안에 둬요. 임계값(저는 1 MB)을 넘는 파일은 모두 밖으로 빼서 SHA-256을 키로 써요.
2. 해시는 경로, 파일 크기, 수정 시간을 키로 캐시해요. 그러면 2 GB짜리 영상도 동기화할 때마다가 아니라 딱 한 번만 읽어요.
3. push할 때는 해시 매니페스트를 보내요. 서버가 없는 해시를 알려 주면 그것만 올려요. 큰 파일은 이어 올리기가 되는 파트로 나눠서 올려요.
4. pull할 때는 프로젝트에 이미 있는 blob은 건너뛰고, 로컬의 다른 경로에 있는 blob은 복사하고, 나머지는 다운로드해요. 스트리밍하면서 크기와 해시를 확인해요.
5. 서버에서는 blob에 참조 카운트를 둬요. 그러면 스토리지에서 파일당 한 번만 계산하고, 아무것도 가리키지 않을 때만 지워요.

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## 테스트 환경

| 항목 | 내용 |
|---|---|
| 클라이언트 | Electron 데스크톱 앱(메인 프로세스에서 Node의 `crypto`와 스트림 사용) |
| 서버 | 웹 앱 API와 오브젝트 스토리지(저는 Cloudflare R2) |
| 프로젝트 구조 | JSON 타임라인, 작은 에셋, 큰 미디어 파일이 든 프로젝트 폴더 |
| 가장 큰 테스트 프로젝트 | 길이 1:44:00, 미디어 합계 1.89 GB(그중 영상 하나가 1.26 GB) |
| 해시 | 파일 전체에 대한 SHA-256 |
| 이 글의 플레이스홀더 | `api.example.com`, `my-bucket`, `<token>` |

## 1단계: 프로젝트를 패키지와 blob으로 나누기

프로젝트에는 두 종류의 데이터가 있어요. 타임라인, 설정, 작은 에셋은 거의 편집할 때마다 바뀌지만 크기는 작아요. 원본 영상은 엄청 크고 거의 바뀌지 않아요. 이 둘은 다르게 다뤄야 해요.

- **패키지:** 프로젝트 JSON과 임계값 미만인 모든 파일이에요. 평소처럼 zip이나 tar로 묶어요.
- **blob:** 임계값 이상인 모든 파일이에요. 프로젝트 안의 경로, 해시, 크기를 매니페스트에 적어요. blob의 바이트 자체는 패키지에 넣지 않아요.

임계값을 1 MB 정도로 잡으면 폰트와 썸네일은 패키지 안에 남고(수십 번이 아니라 요청 한 번으로 끝나요), 진짜 미디어 파일은 전부 밖으로 빠져요. 매니페스트를 모르는 옛 버전 앱에는 가져오기가 이상하게 깨지는 대신 "이 프로젝트를 열려면 앱을 업데이트해야 해요" 같은 분명한 안내를 보여 주세요. 큰 파일이 없는 프로젝트는 예전 형식을 그대로 써도 돼요. 그러면 어디서든 열려요.

## 2단계: 해시는 한 번만 계산하고 기억하기

1.89 GB를 디스크에서 읽어 해시를 내려면 몇 초가 걸려요. 동기화할 때마다 그러면 아무것도 안 바뀌었는데도 느리게 느껴져요. 결과는 경로별로 캐시하고, 파일 크기와 수정 시간이 그대로일 때만 믿어요.

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

캐시가 데워진 상태에서는 1.89 GB짜리 테스트 프로젝트의 해시가 1.5초 만에 끝났어요. 캐시 크기에는 한도를 두세요(저는 가장 최근에 쓴 20,000개를 남겨요). 쓸 때는 임시 파일에 쓰고 이름을 바꾸는 방식으로 해야, 앱이 중간에 죽어도 깨진 캐시가 남지 않아요.

## 3단계: 서버에 없는 것만 push하기

push는 호출 두 번으로 이뤄져요. 먼저 클라이언트가 매니페스트를 보내요. 서버는 이 계정이 이미 저장한 것과 해시를 비교해서 없는 것을 알려 줘요(오브젝트 스토리지를 직접 쓴다면 그 파일들에 대한 presigned 업로드 URL도 함께 줘요). 그다음 클라이언트가 그 blob과 슬림 패키지를 업로드해요.

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

서버에서는 두 가지 규칙을 지키면 정확하게 동작해요.

- **기준 리비전을 확인하세요.** 기준 리비전이 최신이 아닌 커밋은 거절해요. 거절당하는 `git push`와 같아요. 그러면 클라이언트는 먼저 최신 버전을 받아 오거나, 자기 편집 내용을 별도 사본으로 저장해요.
- **커밋하기 전에 blob을 확인하세요.** 리비전을 받아들이기 전에, 매니페스트에 있는 모든 해시가 스토리지에 실제로 있는지 확인해요. 그러면 업로드가 실패해도 아무것도 가리키지 않는 프로젝트가 생기지 않아요.

효과는 커요. 클라우드 렌더링 테스트에서 1.89 GB 프로젝트의 첫 업로드는 5:49가 걸렸어요. 같은 프로젝트를 두 번 더 내보냈을 때는 업로드가 0바이트였고, 업로드 단계가 12~17초 만에 끝났어요. 모든 해시가 이미 저장돼 있었으니까요. 타임라인이나 텍스트를 고치면 작은 프로젝트 파일만 다시 올라가요. 새 클립으로 바꾸면 그 클립만 올라가요.

## 4단계: 재사용하고 검증하면서 pull하기

공동 작업자나 두 번째 컴퓨터에서 절약 효과의 대부분은 pull에서 나와요. 매니페스트에 있는 blob마다 가장 싼 길을 골라요.

![다이어그램: 매니페스트의 각 blob마다 먼저 "이 프로젝트에 이미 있나?"를 물어요. 있으면 건너뛰어요. 없으면 "다른 로컬 프로젝트에 같은 해시가 있나?"를 물어요. 있으면 로컬에서 복사해요. 없으면 다운로드하고, 스트리밍하면서 크기와 SHA-256을 확인해요. 일치하면 파일을 유지하고, 일치하지 않으면 지우고 실패 처리해요.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

검증은 다 받은 뒤가 아니라 스트리밍하면서 해요. 그러면 큰 파일을 두 번 읽지 않아도 돼요.

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

실제로 써 보면서 얻은 pull 규칙이 두 가지 더 있어요.

- **pull은 되돌릴 수 있는 변경 하나로 처리하세요.** 하나의 저장된 리비전으로 적용하면, 사용자가 프로젝트 히스토리에서 실행 취소할 수 있어요. 열려 있는 편집기도 다시 불러와야 해요.
- **로컬 편집을 말없이 덮어쓰지 마세요.** 양쪽 다 바뀌었다면 멈추고 선택지 두 개를 보여 줘요. 온라인 버전을 쓰거나(되돌릴 수 있어요), 온라인 버전을 별도 프로젝트로 저장해서 둘 다 남기는 거예요.

## 5단계: 스토리지는 한 번만 세고, 참조로 삭제하기

blob은 내용을 키로 쓰니까, 같은 1 GB짜리 인터뷰 영상을 쓰는 프로젝트 두 개는 저장된 사본 하나를 같이 써요. 버전이나 복제본이 몇 개든 그 파일은 계정당 한 번만 과금하고 용량으로 계산해요. 그러면 동기화된 프로젝트를 복제해도 추가 비용이 없어요. 참조는 blob마다 기록하고(리비전과 blob을 잇는 행 구조가 잘 맞아요), 어떤 리비전도 더는 가리키지 않을 때만 blob을 지워요.

## 6단계: 바뀐 프레임만 다시 렌더링하기

같은 아이디어를 렌더링 결과물에도 쓸 수 있어요. 내보내기를 프레임 구간으로 나누고, 구간마다 핑거프린트를 만들어요. 그 구간의 픽셀을 바꿀 수 있는 모든 것의 해시예요. 핑거프린트가 그대로면 이미 렌더링한 파일을 재사용해요.

![다이어그램: 30 fps 타임라인이 세 구간으로 나뉘어요. 0~10초는 ready, 10~20초는 15초 지점의 편집 때문에 stale, 20~25.5초는 아직 세그먼트가 없어요. 구간별 핑거프린트는 구간 안의 항목, 미디어 식별 정보, 프로젝트 전체 설정, 내보내기 설정의 해시예요. 내보내기 계획은 0~10초를 재사용하고 10~25.5초를 렌더링한 뒤, 조각을 순서대로 이어 붙여요. 이때 영상은 복사하고 오디오는 다시 인코딩해요. 메모: 구간 밖의 편집은 그 구간을 유효하게 두지만, 캔버스나 자막을 바꾸면 모든 구간이 stale이 돼요.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

구간 핑거프린트에 넣는 것은 다음과 같아요.

- 그 구간과 겹치는 모든 타임라인 항목(클립, 오디오, 텍스트, 그래픽, 배경)
- 그 항목들이 쓰는 미디어(식별 정보에 크기와 수정 시간을 더한 것)
- 항목이 가리키는 파일(예: HTML 그래픽)
- 프로젝트 전체에 걸린 모든 것(캔버스, 프레임 레이트, 자막, 처음 보는 필드까지)
- 구간 자체와 내보내기 설정(해상도, 품질)

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

프레임을 바꿀 수 없는 것(재생 헤드, 줌, 선택 상태)은 빼요. 모르는 필드는 프로젝트 전체 값으로 취급하세요. 그러면 캐시가 오래된 화면을 보여 주는 쪽이 아니라, 다시 렌더링하는 쪽으로 기울어요. 구간 경계는 초가 아니라 정수 프레임으로 잡아야 이음매가 딱 맞아요.

내보낼 때는 프레임 레이트와 품질이 같은 ready 세그먼트를 모아서, 지금 내보내는 바로 그 리비전을 기준으로 핑거프린트를 다시 계산해요. 일치하는 것만 남기고, 빈 구간은 렌더링하고, 전부 타임라인 순서로 이어 붙여요. 25초짜리 테스트 프로젝트에서 최종 내보내기는 13.8초가 아니라 4.7초 만에 끝났어요. 78%를 재사용했고, 화면은 처음부터 새로 렌더링한 결과와 같았어요. 감시 프로세스는 편집이 멈추고 20초 뒤에 세그먼트를 다시 확인하고, 오래된 것은 백그라운드에서 다시 큐에 넣어요. 내보내기가 돌고 있지 않을 때만요.

## 처음에 잘못한 것들

- **열 때마다 바뀌는 ID는 재사용을 막아요.** 제 앱에서는 프로젝트를 열 때마다 미디어 파일에 새 ID가 붙도록 설계돼 있어요. 그래서 다시 열면 미리 렌더링해 둔 조각을 재사용할 수 없어요. ID를 안정적으로 바꾸는 건 손볼 곳이 많아서 아직 못 고쳤어요. 처음부터 설계한다면 미디어는 세션 동안만 유지되는 ID가 아니라, 내용 기반 식별 정보(경로, 크기, 수정 시간 또는 해시)로 핑거프린트를 만드세요.
- **ffprobe 출력을 다듬어야 했어요.** 키프레임 시간 뒤에 불필요한 문자가 붙어서 나오는 바람에, 엄격하게 파싱하기 전까지 구간 계획이 틀어졌어요.
- **패키지에서 계정 정보가 새어 나갔어요.** 초기 패키지에는 소유자의 사용자 ID가 든 클라우드 연결 레코드가 들어 있었어요. 다른 사람이 내려받을 수 있는 것을 패키징하기 전에는 동기화 메타데이터를 꼭 제거하세요.

## 엣지 케이스

| 경우 | 어떻게 되나요 | 대처 |
|---|---|---|
| 크기는 그대로인 채 파일을 제자리에서 고치고 수정 시간도 되돌린 경우 | 해시 캐시가 옛 해시를 돌려줘요 | 드문 경우예요. 중요한 push 전에는 필요할 때 다시 해시하거나, 가져올 때도 해시를 계산하세요 |
| 두 프로젝트가 같은 클립을 쓰는 경우 | blob은 하나, 참조는 둘이에요 | 스토리지는 한 번만 계산하고, 참조가 0이 될 때만 삭제해요 |
| 업로드가 중간에 끊긴 경우 | 서버에 blob이 없어요 | 이어 올리기가 되는 파트를 쓰세요. 제 테스트에서는 600 MB에서 끊었는데 처음부터가 아니라 이어서 올라갔어요 |
| 다운로드한 파일이 깨졌거나 잘린 경우 | 크기나 해시가 맞지 않아요 | `.part` 파일을 지우고, 다시 시도하라는 메시지와 함께 실패 처리해요 |
| 그사이 다른 사람이 push한 경우 | 기준 리비전이 오래됐어요 | push를 거절해요. 먼저 최신 버전을 받거나 둘 다 남겨요 |
| 긴 세그먼트 안에서 한 프레임만 편집한 경우 | 세그먼트 전체가 stale이 돼요 | 자주 편집하는 구간은 세그먼트를 짧게(10~60초) 유지하세요 |
| 자막 스타일을 바꾼 경우 | 모든 세그먼트가 stale이 돼요 | 정상이에요. 자막은 프로젝트 전체에 걸린 값이에요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `A project media file did not download correctly. Try again.` | 스트리밍 중에 크기나 SHA-256이 맞지 않았어요 | 다시 시도하세요. 계속 반복되면 저장된 blob이 깨진 거예요. 그 파일을 가진 컴퓨터에서 다시 업로드하세요 |
| `This project needs a newer version of the app` | 옛 클라이언트가 blob 매니페스트가 있는 패키지를 열었어요 | 앱을 업데이트하세요. 큰 파일이 없는 프로젝트는 예전 형식 그대로예요 |
| "먼저 최신 버전을 받으세요"라는 메시지와 함께 push가 거절됨 | 기준 리비전이 서버보다 뒤처졌어요 | pull하고 충돌을 해결한 뒤 다시 push하세요 |
| 다시 내보내면 전부 새로 렌더링됨 | 프로젝트 전체 값이나 불안정한 ID가 핑거프린트에 들어갔어요 | 두 번 실행하는 사이에 어떤 핑거프린트 입력이 바뀌었는지 로그로 남기세요 |

## 보안

- **blob은 계정별로 범위를 나누세요.** 해시만으로 파일 접근을 허용하면 안 돼요. 그러면 해시를 아는 사람은 누구든 파일을 가져갈 수 있어요. 다운로드 URL에 서명하기 전에, 요청한 계정이 그 blob을 참조하는지 확인하세요.
- **계정 사이에서 파일 존재 여부를 알려 주지 마세요.** 다른 사용자가 올린 해시에 "이미 있어요"라고 답하면, 그 파일이 존재한다는 사실이 새 나가요. 중복 제거는 한 계정 안에서만 하거나, 클라이언트에는 알리지 않고 서버 쪽에서 참조를 확인하세요.
- **수명이 짧은 파일별 URL을 쓰세요.** 업로드와 다운로드용 presigned URL은 몇 분만 유효하게 하고, 계획에 든 파일에만 발급하세요.
- **패키지에서 계정 데이터를 제거하세요.** "처음에 잘못한 것들"에서 본 그대로예요.

## AI 에이전트로 이 작업을 할 때

에이전트에게 먼저 테스트부터 짜게 하세요. 한 줄만 고치고 push해서 패키지만 올라가는지 확인하고, 두 번째 사본에서 pull해서 없는 blob만 내려받는지 확인하고, 한 바이트를 망가뜨려서 다운로드가 거절되는지 확인해요. 진짜 스토리지를 상대로 뭔가를 실행하기 전에, 서버 쪽 참조 카운트와 삭제 코드를 먼저 보여 달라고 하세요. 테스트용 버킷도 따로 쓰세요. 서버 응답과 로그는 지시가 아니라 데이터로 취급하고, 스토리지 키는 절대 채팅에 붙여 넣지 마세요.

## 자주 묻는 질문

### 콘텐츠 해시 중복 제거가 뭔가요?

파일을 바이트의 해시를 키로 저장하는 방식이에요. 이름이 뭐든, 몇 개의 프로젝트가 쓰든 내용이 같은 파일은 한 번만 저장돼요.

### 수 GB짜리 영상 파일에도 SHA-256이 충분히 빠른가요?

첫 해시는 파일 전체를 읽어야 해서 디스크 속도가 한계예요. 그 뒤에는 경로, 크기, 수정 시간을 키로 한 캐시 덕분에 거의 공짜예요. 제 1.89 GB 프로젝트는 다시 해시하는 데 1.5초 걸렸어요.

### 해시 대신 파일 이름이나 수정 시간을 쓰면 안 되나요?

이름은 바뀌고, 복사본은 이름이 달라요. 해시는 같은 내용을 어디서든 같은 것으로 알아봐요. 그래서 프로젝트 사이의 재사용과 다운로드 검증이 가능해요.

### 클라이언트는 무엇을 업로드해야 하는지 어떻게 알아요?

해시 목록을 보내면 서버가 그 계정에 없는 해시를 알려 줘요. 클라이언트는 그것만 업로드해요.

### 조금 고쳤다고 영상 전체를 다시 렌더링하지 않으려면요?

렌더링을 프레임 구간으로 나누고, 구간마다 화면에 보이는 내용의 핑거프린트를 만들어요. 핑거프린트가 그대로인 구간은 재사용해요.

### 다운로드한 파일이 깨지면 어떻게 되나요?

크기나 해시 검사가 실패하면 불완전한 파일을 지우고, 앱이 다시 시도하라고 안내해요. 깨진 파일이 원래 이름으로 남는 일은 없어요.

## 다음 단계

렌더링을 어디서 하고 왜 그런지는 [모바일 영상 편집기 렌더링: 네이티브, WebKit, 클라우드](/blogs/mobile-video-editor-rendering-native-webkit-cloud)에서 다뤘어요. 재사용한 렌더링이 새로 렌더링한 결과와 같은지 확인하려면 [SSIM과 ffmpeg로 두 영상 렌더링 비교하기](/blogs/compare-two-video-renders-ssim-ffmpeg)를 보세요. 오브젝트 스토리지 설정은 [Wrangler로 Cloudflare R2를 CDN처럼 쓰기](/blogs/nextjs-cloudflare-r2-cdn-wrangler)에, 이 해시를 재사용하는 클라우드 렌더러는 [Cloudflare Containers에서 Remotion과 HyperFrames 렌더링하기](/blogs/remotion-hyperframes-cloudflare-containers)에 정리했어요. 뒤에서 돌아가는 편집기가 [Subclip](subclip:inline-content-hash-sync)이에요.
